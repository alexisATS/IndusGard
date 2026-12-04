/* ==========================================================================
   IndusGard — Application Controller
   Navigation, Live Telemetry Curves (1s updates) & Local AI Assistant
   ========================================================================== */

(function () {
  'use strict';

  // --- Elements ---
  const viewLogin = document.getElementById('view-login');
  const appShell = document.getElementById('app-shell');
  const pageSections = {
    accueil: document.getElementById('view-accueil'),
    alertes: document.getElementById('view-alertes'),
    assistant: document.getElementById('view-assistant'),
    courbe: document.getElementById('view-courbe'),
  };

  const navButtons = document.querySelectorAll('.nav-btn[data-nav]');
  const curveTabs = document.querySelectorAll('.curve-tab[data-curve-tab]');

  // Login elements
  const loginForm = document.getElementById('login-form');
  const loginPassword = document.getElementById('login-password');
  const togglePassword = document.getElementById('toggle-password');

  // Chart elements
  const chartTitle = document.getElementById('chart-title');
  const chartValue = document.getElementById('chart-value');
  const chartUnit = document.getElementById('chart-unit');
  const chartSvg = document.getElementById('live-chart-svg');

  // Dashboard metric value elements
  const metricEls = {
    courant: document.getElementById('val-courant'),
    tension: document.getElementById('val-tension'),
    temperature: document.getElementById('val-temperature'),
    vibration: document.getElementById('val-vibration'),
  };

  // Assistant elements
  const chatMessages = document.getElementById('chat-messages');
  const chatEmpty = document.getElementById('chat-empty');
  const chatForm = document.getElementById('chat-form');
  const chatInput = document.getElementById('chat-input');

  // --- Telemetry Configuration ---
  const METRICS = {
    courant: {
      title: 'COURANT DU MOTEUR',
      unit: 'A',
      decimals: 1,
      min: 2,
      mid: 3,
      max: 4,
      base: 3.1,
      jitter: 0.16,
      // Seed shaped like the maquette curve (page 5)
      series: [
        2.78, 2.91, 2.74, 3.02, 2.84, 3.13, 2.97, 2.79, 3.01, 2.89,
        3.07, 2.85, 3.02, 2.77, 2.93, 3.04, 2.85, 2.96, 2.88, 3.10
      ],
    },
    tension: {
      title: 'TENSION DU MOTEUR',
      unit: 'V',
      decimals: 0,
      min: 210,
      mid: 230,
      max: 250,
      base: 230,
      jitter: 2.2,
      series: [
        228, 231, 229, 232, 230, 229, 231, 233, 230, 228,
        229, 231, 230, 232, 229, 230, 231, 229, 230, 230
      ],
    },
    temperature: {
      title: 'TEMPÉRATURE DU MOTEUR',
      unit: '°C',
      decimals: 1,
      min: 45,
      mid: 55,
      max: 65,
      base: 54.2,
      jitter: 0.45,
      series: [
        53.4, 53.6, 53.5, 53.9, 54.1, 53.8, 54.0, 54.3, 54.1, 54.4,
        54.2, 54.0, 54.3, 54.5, 54.1, 54.2, 54.4, 54.1, 54.3, 54.2
      ],
    },
    vibration: {
      title: 'VIBRATION DU MOTEUR',
      unit: 'g',
      decimals: 2,
      min: 0.04,
      mid: 0.12,
      max: 0.20,
      base: 0.12,
      jitter: 0.014,
      series: [
        0.11, 0.12, 0.10, 0.13, 0.12, 0.14, 0.11, 0.12, 0.13, 0.11,
        0.12, 0.13, 0.11, 0.12, 0.14, 0.12, 0.11, 0.13, 0.12, 0.12
      ],
    },
  };

  let activeRoute = 'login';
  let activeCurve = 'courant';
  let telemetryTimer = null;

  // --- Formatting helper (French decimal comma) ---
  function formatFrench(value, decimals) {
    return value.toFixed(decimals).replace('.', ',');
  }

  // --- Routing ---
  function navigate(route, curveKey) {
    if (route === 'login') {
      activeRoute = 'login';
      viewLogin.classList.add('active');
      appShell.classList.remove('active');
      if (window.location.hash !== '#login' && window.location.hash !== '') {
        history.replaceState(null, '', '#login');
      }
      window.scrollTo({ top: 0, behavior: 'instant' });
      return;
    }

    if (!pageSections[route]) {
      route = 'accueil';
    }

    activeRoute = route;
    viewLogin.classList.remove('active');
    appShell.classList.add('active');

    Object.entries(pageSections).forEach(([key, section]) => {
      section.classList.toggle('active', key === route);
    });

    // Header active button: Courbe en direct keeps ACCUEIL highlighted (matches maquette page 5)
    const activeNavKey = route === 'courbe' ? 'accueil' : route;
    navButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.nav === activeNavKey);
    });

    if (route === 'courbe') {
      if (curveKey && METRICS[curveKey]) {
        activeCurve = curveKey;
      }
      setActiveCurve(activeCurve);
      history.replaceState(null, '', `#courbe/${activeCurve}`);
    } else {
      history.replaceState(null, '', `#${route}`);
    }

    startTelemetry();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function syncFromHash() {
    const raw = (window.location.hash || '').replace(/^#\/?/, '').trim().toLowerCase();
    if (!raw || raw === 'login') {
      navigate('login');
      return;
    }
    if (raw.startsWith('courbe')) {
      const parts = raw.split('/');
      const key = parts[1] && METRICS[parts[1]] ? parts[1] : activeCurve;
      navigate('courbe', key);
      return;
    }
    if (pageSections[raw]) {
      navigate(raw);
      return;
    }
    navigate('login');
  }

  // --- Curve Rendering ---
  function setActiveCurve(key) {
    if (!METRICS[key]) return;
    activeCurve = key;

    curveTabs.forEach((tab) => {
      const isActive = tab.dataset.curveTab === key;
      tab.classList.toggle('active', isActive);
      tab.setAttribute('aria-selected', String(isActive));
    });

    renderChart();
  }

  function renderChart() {
    const cfg = METRICS[activeCurve];
    const latest = cfg.series[cfg.series.length - 1];

    chartTitle.textContent = cfg.title;
    chartValue.textContent = formatFrench(latest, cfg.decimals);
    chartUnit.textContent = cfg.unit;

    const width = 1060;
    const height = 220;
    const padLeft = 52;
    const padRight = 8;
    const padTop = 20;
    const padBottom = 20;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const yFor = (val) => {
      const clamped = Math.max(cfg.min, Math.min(cfg.max, val));
      const ratio = (clamped - cfg.min) / (cfg.max - cfg.min);
      return padTop + (1 - ratio) * plotH;
    };

    const yMax = yFor(cfg.max);
    const yMid = yFor(cfg.mid);
    const yMin = yFor(cfg.min);

    const labelDecimals = cfg.decimals === 2 ? 2 : 0;
    const lblMax = `${formatFrench(cfg.max, labelDecimals)} ${cfg.unit}`;
    const lblMid = `${formatFrench(cfg.mid, labelDecimals)} ${cfg.unit}`;
    const lblMin = `${formatFrench(cfg.min, labelDecimals)} ${cfg.unit}`;

    const points = cfg.series
      .map((val, idx) => {
        const x = padLeft + (idx / (cfg.series.length - 1)) * plotW;
        const y = yFor(val);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

    chartSvg.innerHTML = `
      <line class="chart-grid-line" x1="${padLeft}" y1="${yMax}" x2="${width - padRight}" y2="${yMax}" />
      <line class="chart-grid-line" x1="${padLeft}" y1="${yMid}" x2="${width - padRight}" y2="${yMid}" />
      <line class="chart-grid-line" x1="${padLeft}" y1="${yMin}" x2="${width - padRight}" y2="${yMin}" />

      <text class="chart-y-label" x="0" y="${yMax + 4}">${lblMax}</text>
      <text class="chart-y-label" x="0" y="${yMid + 4}">${lblMid}</text>
      <text class="chart-y-label" x="0" y="${yMin + 4}">${lblMin}</text>

      <polyline class="chart-line" points="${points}" />
    `;
  }

  // --- Live 1s Telemetry Loop ---
  function tickTelemetry() {
    Object.entries(METRICS).forEach(([key, cfg]) => {
      const last = cfg.series[cfg.series.length - 1];
      // Mean-reverting smooth oscillation around nominal operating point
      const pull = (cfg.base - last) * 0.35;
      const noise = (Math.random() - 0.5) * 2 * cfg.jitter;
      let next = last + pull + noise;

      const margin = (cfg.max - cfg.min) * 0.12;
      next = Math.max(cfg.min + margin, Math.min(cfg.max - margin, next));
      next = Number(next.toFixed(cfg.decimals === 0 ? 0 : cfg.decimals));

      cfg.series.shift();
      cfg.series.push(next);

      if (metricEls[key]) {
        metricEls[key].textContent = formatFrench(next, cfg.decimals);
      }
    });

    if (activeRoute === 'courbe') {
      renderChart();
    }
  }

  function startTelemetry() {
    if (telemetryTimer) return;
    telemetryTimer = window.setInterval(tickTelemetry, 1000);
  }

  // --- Local AI Assistant (RAG / Maintenance Prédictive Demo) ---
  function generateAssistantReply(question) {
    const q = question.toLowerCase();
    const cur = formatFrench(METRICS.courant.series[METRICS.courant.series.length - 1], 1);
    const ten = formatFrench(METRICS.tension.series[METRICS.tension.series.length - 1], 0);
    const tmp = formatFrench(METRICS.temperature.series[METRICS.temperature.series.length - 1], 1);
    const vib = formatFrench(METRICS.vibration.series[METRICS.vibration.series.length - 1], 2);

    if (q.includes('courant') || q.includes('amp') || q.includes('surcharge')) {
      return `Le courant efficace (RMS) mesuré actuellement sur le moteur asynchrone triphasé est de ${cur} A (capteurs SCT-013-000). Ce niveau reste dans la plage nominale de fonctionnement. En cas de dépassement durable, vérifiez la charge mécanique sur l'arbre et l'équilibrage des trois phases.`;
    }
    if (q.includes('tension') || q.includes('volt') || q.includes('50160')) {
      return `La tension mesurée par les capteurs ZMPT101B est actuellement de ${ten} V. Selon la norme EN 50160, la tolérance nominale sur un réseau 230 V est de ±10 % (207 V à 253 V). La qualité d'alimentation est actuellement conforme.`;
    }
    if (q.includes('temp') || q.includes('chaud') || q.includes('chauff')) {
      return `La température du stator relevée par la sonde étanche DS18B20 est de ${tmp} °C. Aucun échauffement critique n'est détecté. Si la température dépasse 75 °C, contrôlez la ventilation du moteur et l'état du bobinage.`;
    }
    if (q.includes('vibrat') || q.includes('balourd') || q.includes('roulement')) {
      return `Le niveau vibratoire mesuré par l'accéléromètre ADXL345 est de ${vib} g, ce qui indique un fonctionnement mécanique stable. Une hausse progressive des vibrations signale généralement un défaut de roulement, un désalignement ou un balourd.`;
    }
    if (q.includes('alerte') || q.includes('risque') || q.includes('bilan') || q.includes('panne')) {
      return `Le bilan journalier fait état de 5 événements (2 de niveau FAIBLE, 2 de niveau MOYEN et 1 de niveau ÉLEVÉ). Consultez l'onglet ALERTES pour examiner l'horodatage et prioriser le contrôle de l'événement de niveau ÉLEVÉ.`;
    }
    return `État actuel du moteur asynchrone triphasé — Courant : ${cur} A · Tension : ${ten} V · Température : ${tmp} °C · Vibration : ${vib} g. Tous les capteurs communiquent sur le réseau local. Posez une question précise sur un paramètre (courant, tension, température, vibration) ou sur une alerte pour un diagnostic ciblé.`;
  }

  function appendChatMessage(role, text) {
    if (chatEmpty) {
      chatEmpty.style.display = 'none';
    }
    const bubble = document.createElement('div');
    bubble.className = `chat-msg ${role === 'user' ? 'chat-msg-user' : 'chat-msg-ai'}`;

    const meta = document.createElement('span');
    meta.className = 'chat-msg-meta';
    meta.textContent = role === 'user' ? 'Technicien' : 'Assistant IndusGard';

    const body = document.createElement('div');
    body.textContent = text;

    bubble.appendChild(meta);
    bubble.appendChild(body);
    chatMessages.appendChild(bubble);
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }

  // --- Event Listeners ---
  if (togglePassword && loginPassword) {
    togglePassword.addEventListener('change', () => {
      loginPassword.type = togglePassword.checked ? 'text' : 'password';
    });
  }

  if (loginForm) {
    loginForm.addEventListener('submit', (e) => {
      e.preventDefault();
      navigate('accueil');
    });
  }

  document.querySelectorAll('[data-nav]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      navigate(el.dataset.nav);
    });
  });

  document.querySelectorAll('[data-open-curve]').forEach((btn) => {
    btn.addEventListener('click', () => {
      navigate('courbe', btn.dataset.openCurve);
    });
  });

  curveTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      setActiveCurve(tab.dataset.curveTab);
      history.replaceState(null, '', `#courbe/${tab.dataset.curveTab}`);
    });
  });

  if (chatForm && chatInput) {
    chatForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = chatInput.value.trim();
      if (!text) return;

      appendChatMessage('user', text);
      chatInput.value = '';

      window.setTimeout(() => {
        appendChatMessage('ai', generateAssistantReply(text));
      }, 280);
    });

    chatInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        chatForm.requestSubmit();
      }
    });
  }

  // Double-click footer inside app shell returns to Espace Technicien (login)
  document.querySelectorAll('#app-shell .site-footer').forEach((footer) => {
    footer.addEventListener('dblclick', () => navigate('login'));
  });

  window.addEventListener('hashchange', syncFromHash);

  // Initial boot
  renderChart();
  syncFromHash();
})();
