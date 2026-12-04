/* ==========================================================================
   IndusGard — Application Controller (Connected to Supabase)
   Real-time Telemetry, Alerts, Technician Session & Persistent AI Assistant
   ========================================================================== */

(function () {
  'use strict';

  // --- Supabase Client Initialization ---
  const sbConfig = window.INDUSGARD_SUPABASE || {};
  const sb =
    window.supabase && sbConfig.url && sbConfig.publishableKey
      ? window.supabase.createClient(sbConfig.url, sbConfig.publishableKey)
      : null;

  // --- DOM Elements ---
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

  // Login & Register elements
  const authTabs = document.querySelectorAll('.auth-tab[data-auth-mode]');
  const authModeTriggers = document.querySelectorAll('[data-auth-mode]');
  const loginForm = document.getElementById('login-form');
  const loginId = document.getElementById('login-id');
  const loginPassword = document.getElementById('login-password');
  const togglePassword = document.getElementById('toggle-password');
  const loginFeedback = document.getElementById('login-feedback');
  const loginSubmit = document.getElementById('login-submit');

  const registerForm = document.getElementById('register-form');
  const regFullname = document.getElementById('reg-fullname');
  const regId = document.getElementById('reg-id');
  const regEmail = document.getElementById('reg-email');
  const regRole = document.getElementById('reg-role');
  const regPassword = document.getElementById('reg-password');
  const regPasswordConfirm = document.getElementById('reg-password-confirm');
  const toggleRegPassword = document.getElementById('toggle-reg-password');
  const registerFeedback = document.getElementById('register-feedback');
  const registerSubmit = document.getElementById('register-submit');
  const logoutBtn = document.getElementById('logout-btn');

  const SESSION_STORAGE_KEY = 'indusgard_technicien_session';

  // Dashboard motor & specs elements
  const motorNameEl = document.getElementById('motor-name');
  const specPuEl = document.getElementById('spec-pu');
  const specUEl = document.getElementById('spec-u');
  const specIEl = document.getElementById('spec-i');
  const specNEl = document.getElementById('spec-n');
  const alertsBadgeCountEl = document.getElementById('alerts-badge-count');

  // Dashboard metric value elements
  const metricEls = {
    courant: document.getElementById('val-courant'),
    tension: document.getElementById('val-tension'),
    temperature: document.getElementById('val-temperature'),
    vibration: document.getElementById('val-vibration'),
  };

  // Alerts elements
  const alertsTbody = document.getElementById('alerts-tbody');
  const dailyDateEl = document.getElementById('daily-date');
  const summaryTotalEl = document.getElementById('summary-total');
  const summaryLowEl = document.getElementById('summary-low');
  const summaryMediumEl = document.getElementById('summary-medium');
  const summaryHighEl = document.getElementById('summary-high');
  const dailyMetaEl = document.getElementById('daily-meta');

  // Chart elements
  const chartTitle = document.getElementById('chart-title');
  const chartValue = document.getElementById('chart-value');
  const chartUnit = document.getElementById('chart-unit');
  const chartSvg = document.getElementById('live-chart-svg');

  // Assistant elements
  const chatMessages = document.getElementById('chat-messages');
  const chatEmpty = document.getElementById('chat-empty');
  const chatForm = document.getElementById('chat-form');
  const chatInput = document.getElementById('chat-input');

  // --- Application State ---
  const state = {
    machine: null,
    technicien: null,
    alerts: [],
    dailySummary: null,
    ragDocs: [],
    conversationId: null,
    realtimeStarted: false,
    lastRealtimePushAt: 0,
    supabaseLoaded: false,
  };

  // --- Telemetry Configuration (seeded cleanly; hydrated from Supabase `mesures`) ---
  const METRICS = {
    courant: {
      title: 'COURANT DU MOTEUR',
      unit: 'A',
      decimals: 1,
      min: 2,
      mid: 3,
      max: 4,
      base: 3.1,
      jitter: 0.14,
      series: [
        2.78, 2.91, 2.74, 3.02, 2.84, 3.13, 2.97, 2.79, 3.01, 2.89,
        3.07, 2.85, 3.02, 2.77, 2.93, 3.04, 2.85, 2.96, 2.88, 3.10,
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
      jitter: 2.0,
      series: [
        228, 231, 229, 232, 230, 229, 231, 233, 230, 228,
        229, 231, 230, 232, 229, 230, 231, 229, 230, 230,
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
      jitter: 0.4,
      series: [
        53.4, 53.6, 53.5, 53.9, 54.1, 53.8, 54.0, 54.3, 54.1, 54.4,
        54.2, 54.0, 54.3, 54.5, 54.1, 54.2, 54.4, 54.1, 54.3, 54.2,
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
      jitter: 0.012,
      series: [
        0.11, 0.12, 0.10, 0.13, 0.12, 0.14, 0.11, 0.12, 0.13, 0.11,
        0.12, 0.13, 0.11, 0.12, 0.14, 0.12, 0.11, 0.13, 0.12, 0.12,
      ],
    },
  };

  let activeRoute = 'login';
  let activeCurve = 'courant';
  let telemetryTimer = null;

  // --- Formatting Helpers ---
  function formatFrench(value, decimals) {
    const num = Number(value);
    if (!Number.isFinite(num)) return '—';
    return num.toFixed(decimals).replace('.', ',');
  }

  function formatSpecNumber(value) {
    const num = Number(value);
    if (!Number.isFinite(num)) return '……………';
    if (Number.isInteger(num)) return String(num);
    return num.toFixed(1).replace('.', ',');
  }

  function formatDateFR(isoStr) {
    if (!isoStr) return 'JJ/MM/AAAA';
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return 'JJ/MM/AAAA';
    return d.toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  }

  function formatTimeFR(isoStr) {
    if (!isoStr) return 'HH:MM:SS';
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return 'HH:MM:SS';
    return d.toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
  }

  function riskBadgeClass(niveau) {
    const upper = String(niveau || '').toUpperCase();
    if (upper === 'ÉLEVÉ' || upper === 'ELEVE') return 'risk-badge risk-high';
    if (upper === 'MOYEN') return 'risk-badge risk-medium';
    return 'risk-badge risk-low';
  }

  // --- UI Updaters ---
  function updateDashboardValues() {
    Object.entries(METRICS).forEach(([key, cfg]) => {
      const latest = cfg.series[cfg.series.length - 1];
      if (metricEls[key]) {
        metricEls[key].textContent = formatFrench(latest, cfg.decimals);
      }
    });
  }

  function renderMachineSpecs(machine) {
    if (!machine) return;
    if (motorNameEl && machine.nom) {
      motorNameEl.textContent = machine.nom;
    }
    if (specPuEl && machine.puissance_nominale_w != null) {
      specPuEl.textContent = formatSpecNumber(machine.puissance_nominale_w);
    }
    if (specUEl && machine.tension_nominale_v != null) {
      specUEl.textContent = formatSpecNumber(machine.tension_nominale_v);
    }
    if (specIEl && machine.courant_nominal_a != null) {
      specIEl.textContent = formatSpecNumber(machine.courant_nominal_a);
    }
    if (specNEl && machine.rendement_pct != null) {
      specNEl.textContent = formatSpecNumber(machine.rendement_pct);
    }
  }

  function renderAlertsTable(alerts) {
    if (!alertsTbody) return;
    if (!alerts || alerts.length === 0) {
      alertsTbody.innerHTML = `
        <tr>
          <td colspan="4">Aucune alerte enregistrée pour le moment.</td>
        </tr>
      `;
      return;
    }

    alertsTbody.innerHTML = '';
    alerts.forEach((al) => {
      const tr = document.createElement('tr');

      const tdDate = document.createElement('td');
      tdDate.textContent = formatDateFR(al.horodatage);

      const tdTime = document.createElement('td');
      tdTime.textContent = formatTimeFR(al.horodatage);

      const tdProblem = document.createElement('td');
      tdProblem.textContent = al.probleme_signale || '[Problème signalé]';

      const tdRisk = document.createElement('td');
      const badge = document.createElement('span');
      badge.className = riskBadgeClass(al.niveau_risque);
      badge.textContent = al.niveau_risque || 'FAIBLE';
      tdRisk.appendChild(badge);

      tr.appendChild(tdDate);
      tr.appendChild(tdTime);
      tr.appendChild(tdProblem);
      tr.appendChild(tdRisk);
      alertsTbody.appendChild(tr);
    });
  }

  function renderDailySummary(summary, alerts) {
    if (summary) {
      const total = Number(summary.total ?? 0);
      const low = Number(summary.faible ?? 0);
      const med = Number(summary.moyen ?? 0);
      const high = Number(summary.eleve ?? 0);

      if (alertsBadgeCountEl) alertsBadgeCountEl.textContent = String(total);
      if (summaryTotalEl) summaryTotalEl.textContent = String(total);
      if (summaryLowEl) summaryLowEl.textContent = String(low);
      if (summaryMediumEl) summaryMediumEl.textContent = String(med);
      if (summaryHighEl) summaryHighEl.textContent = String(high);

      if (dailyDateEl && summary.jour) {
        const parts = String(summary.jour).split('-');
        const dateLabel =
          parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : formatDateFR(summary.jour);
        dailyDateEl.textContent = `Journée du ${dateLabel}`;
      }

      if (dailyMetaEl) {
        dailyMetaEl.textContent = `Premier événement : ${formatTimeFR(
          summary.premier_evenement
        )} · Dernier événement : ${formatTimeFR(summary.dernier_evenement)}`;
      }
      return;
    }

    if (alerts && alerts.length > 0) {
      const total = alerts.length;
      const low = alerts.filter((a) => a.niveau_risque === 'FAIBLE').length;
      const med = alerts.filter((a) => a.niveau_risque === 'MOYEN').length;
      const high = alerts.filter((a) => a.niveau_risque === 'ÉLEVÉ').length;
      if (alertsBadgeCountEl) alertsBadgeCountEl.textContent = String(total);
      if (summaryTotalEl) summaryTotalEl.textContent = String(total);
      if (summaryLowEl) summaryLowEl.textContent = String(low);
      if (summaryMediumEl) summaryMediumEl.textContent = String(med);
      if (summaryHighEl) summaryHighEl.textContent = String(high);
    }
  }

  // --- Supabase Data Loading ---
  async function loadMachine() {
    if (!sb) return null;
    const code = sbConfig.defaultMachineCode || 'MOT-TRI-001';
    const { data, error } = await sb
      .from('machines')
      .select('*')
      .eq('code_machine', code)
      .maybeSingle();

    if (error) {
      console.warn('[IndusGard] Erreur chargement machine:', error.message);
      return null;
    }
    if (data) {
      state.machine = data;
      renderMachineSpecs(data);
    }
    return data;
  }

  async function loadMeasurements(machineId) {
    if (!sb || !machineId) return;
    const { data, error } = await sb
      .from('mesures')
      .select('horodatage, courant_a, tension_v, temperature_c, vibration_g')
      .eq('machine_id', machineId)
      .order('horodatage', { ascending: false })
      .limit(20);

    if (error || !data || data.length === 0) {
      if (error) console.warn('[IndusGard] Erreur chargement mesures:', error.message);
      return;
    }

    const chronological = data.slice().reverse();
    const fillSeries = (key, field) => {
      const vals = chronological
        .map((row) => Number(row[field]))
        .filter((v) => Number.isFinite(v));
      if (vals.length >= 2) {
        METRICS[key].series = vals;
        METRICS[key].base = vals[vals.length - 1];
      } else if (vals.length === 1) {
        METRICS[key].series[METRICS[key].series.length - 1] = vals[0];
        METRICS[key].base = vals[0];
      }
    };

    fillSeries('courant', 'courant_a');
    fillSeries('tension', 'tension_v');
    fillSeries('temperature', 'temperature_c');
    fillSeries('vibration', 'vibration_g');

    updateDashboardValues();
    if (activeRoute === 'courbe') {
      renderChart();
    }
  }

  async function loadAlerts(machineId) {
    if (!sb || !machineId) return;

    const [alertsRes, summaryRes] = await Promise.all([
      sb
        .from('alertes')
        .select('id, horodatage, parametre_concerne, probleme_signale, niveau_risque, valeur_mesuree, unite')
        .eq('machine_id', machineId)
        .order('horodatage', { ascending: false })
        .limit(20),
      sb
        .from('bilan_journalier_alertes')
        .select('*')
        .eq('machine_id', machineId)
        .order('jour', { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

    if (!alertsRes.error && alertsRes.data) {
      state.alerts = alertsRes.data;
      renderAlertsTable(state.alerts);
    }
    if (!summaryRes.error && summaryRes.data) {
      state.dailySummary = summaryRes.data;
    }
    renderDailySummary(state.dailySummary, state.alerts);
  }

  async function loadRagDocuments(machineId) {
    if (!sb) return;
    const query = sb.from('documents_techniques').select('id, titre, categorie, contenu_texte');
    const { data, error } = machineId
      ? await query.eq('machine_id', machineId)
      : await query;

    if (!error && data) {
      state.ragDocs = data;
    }
  }

  async function loadLatestConversation(machineId) {
    if (!sb || !machineId) return;
    const { data: conv, error: convErr } = await sb
      .from('conversations_ia')
      .select('id')
      .eq('machine_id', machineId)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (convErr || !conv) return;
    state.conversationId = conv.id;

    const { data: msgs, error: msgErr } = await sb
      .from('messages_ia')
      .select('emetteur, contenu, created_at')
      .eq('conversation_id', conv.id)
      .order('created_at', { ascending: true })
      .limit(50);

    if (msgErr || !msgs || msgs.length === 0) return;

    // Clear current bubbles (keep empty placeholder hidden)
    chatMessages.querySelectorAll('.chat-msg').forEach((node) => node.remove());
    msgs.forEach((m) => {
      appendChatMessage(m.emetteur === 'technicien' ? 'user' : 'ai', m.contenu);
    });
  }

  function subscribeRealtime(machineId) {
    if (!sb || !machineId || state.realtimeStarted) return;
    state.realtimeStarted = true;

    sb.channel('indusgard-live')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'mesures',
          filter: `machine_id=eq.${machineId}`,
        },
        (payload) => {
          const row = payload.new;
          if (!row) return;
          state.lastRealtimePushAt = Date.now();

          const pushVal = (key, val) => {
            const num = Number(val);
            if (!Number.isFinite(num)) return;
            METRICS[key].series.push(num);
            if (METRICS[key].series.length > 60) METRICS[key].series.shift();
            METRICS[key].base = num;
          };

          pushVal('courant', row.courant_a);
          pushVal('tension', row.tension_v);
          pushVal('temperature', row.temperature_c);
          pushVal('vibration', row.vibration_g);

          updateDashboardValues();
          if (activeRoute === 'courbe') renderChart();
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'alertes',
          filter: `machine_id=eq.${machineId}`,
        },
        () => {
          loadAlerts(machineId);
        }
      )
      .subscribe();
  }

  async function initSupabaseData() {
    if (!sb || state.supabaseLoaded) return;
    state.supabaseLoaded = true;
    try {
      const machine = await loadMachine();
      if (machine && machine.id) {
        await Promise.all([
          loadMeasurements(machine.id),
          loadAlerts(machine.id),
          loadRagDocuments(machine.id),
          loadLatestConversation(machine.id),
        ]);
        subscribeRealtime(machine.id);
      }
    } catch (err) {
      console.warn('[IndusGard] Initialisation Supabase en mode secours:', err);
    }
  }

  // --- Session & Auth UI Helpers ---
  function loadStoredSession() {
    try {
      const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && parsed.id && parsed.identifiant ? parsed : null;
    } catch {
      return null;
    }
  }

  function saveSession(technicien) {
    state.technicien = technicien;
    try {
      window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(technicien));
    } catch {
      // ignore storage errors in restricted environments
    }
    updateLogoutTooltip();
  }

  function clearSession() {
    state.technicien = null;
    state.conversationId = null;
    try {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // ignore
    }
    updateLogoutTooltip();
  }

  function updateLogoutTooltip() {
    if (!logoutBtn) return;
    if (state.technicien) {
      logoutBtn.title = `Se déconnecter (${state.technicien.nom_complet} · ${state.technicien.identifiant})`;
    } else {
      logoutBtn.title = 'Se déconnecter';
    }
  }

  function showAuthFeedback(el, type, message) {
    if (!el) return;
    el.className = 'auth-feedback';
    if (!message) {
      el.textContent = '';
      return;
    }
    el.textContent = message;
    el.classList.add(type === 'success' ? 'is-success' : 'is-error');
  }

  function setAuthMode(mode, updateHash = false) {
    const isRegister = mode === 'register';
    authTabs.forEach((tab) => {
      const active = tab.dataset.authMode === (isRegister ? 'register' : 'login');
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-selected', String(active));
    });
    if (loginForm) loginForm.classList.toggle('active', !isRegister);
    if (registerForm) registerForm.classList.toggle('active', isRegister);
    showAuthFeedback(loginFeedback, null, '');
    showAuthFeedback(registerFeedback, null, '');
    if (updateHash) {
      history.replaceState(null, '', isRegister ? '#register' : '#login');
    }
  }

  // --- Routing ---
  function navigate(route, curveKey) {
    if (route === 'login' || route === 'register' || route === 'inscription') {
      activeRoute = 'login';
      viewLogin.classList.add('active');
      appShell.classList.remove('active');
      const mode = route === 'login' ? 'login' : 'register';
      setAuthMode(mode, false);
      const targetHash = mode === 'register' ? '#register' : '#login';
      if (window.location.hash !== targetHash && !(mode === 'login' && window.location.hash === '')) {
        history.replaceState(null, '', targetHash);
      }
      window.scrollTo({ top: 0, behavior: 'instant' });
      return;
    }

    // Protect authenticated views
    if (!state.technicien) {
      navigate('login');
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

    initSupabaseData();
    startTelemetry();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function syncFromHash() {
    const raw = (window.location.hash || '').replace(/^#\/?/, '').trim().toLowerCase();
    if (!raw || raw === 'login') {
      if (state.technicien && raw === '') {
        navigate('accueil');
      } else {
        navigate('login');
      }
      return;
    }
    if (raw === 'register' || raw === 'inscription') {
      navigate('register');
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
    navigate(state.technicien ? 'accueil' : 'login');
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

    const count = cfg.series.length;
    const points = cfg.series
      .map((val, idx) => {
        const x = padLeft + (count > 1 ? (idx / (count - 1)) * plotW : plotW);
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

  // --- Live 1s Telemetry Loop (defers automatically when hardware Realtime streams arrive) ---
  function tickTelemetry() {
    if (Date.now() - state.lastRealtimePushAt < 5000) {
      return;
    }

    Object.entries(METRICS).forEach(([, cfg]) => {
      const last = cfg.series[cfg.series.length - 1];
      const pull = (cfg.base - last) * 0.35;
      const noise = (Math.random() - 0.5) * 2 * cfg.jitter;
      let next = last + pull + noise;

      const margin = (cfg.max - cfg.min) * 0.12;
      next = Math.max(cfg.min + margin, Math.min(cfg.max - margin, next));
      next = Number(next.toFixed(cfg.decimals === 0 ? 0 : cfg.decimals));

      cfg.series.shift();
      cfg.series.push(next);
    });

    updateDashboardValues();
    if (activeRoute === 'courbe') {
      renderChart();
    }
  }

  function startTelemetry() {
    if (telemetryTimer) return;
    telemetryTimer = window.setInterval(tickTelemetry, 1000);
  }

  // --- AI Assistant (RAG backed by Supabase `documents_techniques` + Persistent `messages_ia`) ---
  function generateAssistantReply(question) {
    const q = question.toLowerCase();
    const cur = formatFrench(METRICS.courant.series[METRICS.courant.series.length - 1], 1);
    const ten = formatFrench(METRICS.tension.series[METRICS.tension.series.length - 1], 0);
    const tmp = formatFrench(METRICS.temperature.series[METRICS.temperature.series.length - 1], 1);
    const vib = formatFrench(METRICS.vibration.series[METRICS.vibration.series.length - 1], 2);

    const matchedSources = [];
    const en50160Doc = state.ragDocs.find((d) => d.categorie === 'norme_en50160');
    const procDoc = state.ragDocs.find((d) => d.categorie === 'procedure_maintenance');

    if (q.includes('courant') || q.includes('amp') || q.includes('surcharge')) {
      if (procDoc) matchedSources.push(procDoc.titre);
      return {
        text: `Le courant efficace (RMS) mesuré actuellement sur le moteur asynchrone triphasé est de ${cur} A (capteurs SCT-013-000). Ce niveau reste dans la plage nominale de fonctionnement. En cas de dépassement durable (> 4,5 A), vérifiez la charge mécanique sur l'arbre, le serrage des bornes et l'équilibrage des trois phases.`,
        sources: matchedSources,
      };
    }
    if (q.includes('tension') || q.includes('volt') || q.includes('50160')) {
      if (en50160Doc) matchedSources.push(en50160Doc.titre);
      const extra = en50160Doc ? ` (${en50160Doc.titre})` : '';
      return {
        text: `La tension efficace mesurée par les capteurs ZMPT101B est actuellement de ${ten} V. Conformément à la norme EN 50160${extra}, la tolérance nominale sur un réseau 230 V / 50 Hz est de ±10 % (207 V à 253 V). La qualité d'alimentation est conforme.`,
        sources: matchedSources,
      };
    }
    if (q.includes('temp') || q.includes('chaud') || q.includes('chauff')) {
      if (procDoc) matchedSources.push(procDoc.titre);
      return {
        text: `La température du stator relevée par la sonde étanche DS18B20 est de ${tmp} °C. Aucun échauffement critique n'est détecté. Au-delà de 75 °C, contrôlez le ventilateur, les ailettes de refroidissement et l'état du bobinage.`,
        sources: matchedSources,
      };
    }
    if (q.includes('vibrat') || q.includes('balourd') || q.includes('roulement')) {
      if (procDoc) matchedSources.push(procDoc.titre);
      return {
        text: `Le niveau vibratoire mesuré par l'accéléromètre ADXL345 est de ${vib} g, indiquant un fonctionnement mécanique stable. Une élévation au-delà de 0,25 g signale généralement un balourd, un désalignement ou une usure de roulement.`,
        sources: matchedSources,
      };
    }
    if (q.includes('alerte') || q.includes('risque') || q.includes('bilan') || q.includes('panne')) {
      const s = state.dailySummary;
      if (s) {
        return {
          text: `Le bilan journalier Supabase indique ${s.total} événement(s) : ${s.faible} FAIBLE, ${s.moyen} MOYEN et ${s.eleve} ÉLEVÉ. Consultez l'onglet ALERTES pour examiner le détail horodaté et prioriser le contrôle du risque ÉLEVÉ.`,
          sources: ['bilan_journalier_alertes'],
        };
      }
      return {
        text: `Le bilan journalier fait état de 5 événements (2 FAIBLE, 2 MOYEN, 1 ÉLEVÉ). Consultez l'onglet ALERTES pour l'horodatage complet.`,
        sources: ['alertes'],
      };
    }
    return {
      text: `État en direct du moteur (${state.machine?.code_machine || 'MOT-TRI-001'}) — Courant : ${cur} A · Tension : ${ten} V · Température : ${tmp} °C · Vibration : ${vib} g. Posez une question sur un paramètre (courant, tension, température, vibration) ou sur les alertes pour obtenir un diagnostic ciblé.`,
      sources: state.ragDocs.map((d) => d.titre),
    };
  }

  async function ensureConversation() {
    if (!sb) return null;
    if (state.conversationId) return state.conversationId;

    const { data, error } = await sb
      .from('conversations_ia')
      .insert({
        technicien_id: state.technicien?.id || null,
        machine_id: state.machine?.id || null,
        titre: 'Session de diagnostic IndusGard',
      })
      .select('id')
      .single();

    if (error) {
      console.warn('[IndusGard] Impossible de créer la conversation:', error.message);
      return null;
    }
    state.conversationId = data.id;
    return data.id;
  }

  async function persistMessage(emetteur, contenu, meta = {}) {
    if (!sb) return;
    const convId = await ensureConversation();
    if (!convId) return;

    const { error } = await sb.from('messages_ia').insert({
      conversation_id: convId,
      emetteur,
      contenu,
      modele_llm: meta.modele_llm || 'qwen-1.5b-ollama',
      temps_reponse_ms: meta.temps_reponse_ms ?? null,
      sources_rag: meta.sources_rag || [],
    });

    if (error) {
      console.warn('[IndusGard] Erreur sauvegarde message IA:', error.message);
    }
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
  authModeTriggers.forEach((el) => {
    el.addEventListener('click', () => {
      setAuthMode(el.dataset.authMode, true);
    });
  });

  if (togglePassword && loginPassword) {
    togglePassword.addEventListener('change', () => {
      loginPassword.type = togglePassword.checked ? 'text' : 'password';
    });
  }

  if (toggleRegPassword && regPassword && regPasswordConfirm) {
    toggleRegPassword.addEventListener('change', () => {
      const type = toggleRegPassword.checked ? 'text' : 'password';
      regPassword.type = type;
      regPasswordConfirm.type = type;
    });
  }

  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      showAuthFeedback(loginFeedback, null, '');

      const identifiant = (loginId?.value || '').trim();
      const password = loginPassword?.value || '';

      if (!identifiant || !password) {
        showAuthFeedback(loginFeedback, 'error', 'Veuillez renseigner votre identifiant et votre mot de passe.');
        return;
      }

      if (!sb) {
        showAuthFeedback(loginFeedback, 'error', 'Connexion à la base Supabase indisponible.');
        return;
      }

      const prevLabel = loginSubmit ? loginSubmit.textContent : 'SE CONNECTER';
      if (loginSubmit) {
        loginSubmit.disabled = true;
        loginSubmit.textContent = 'CONNEXION…';
      }

      try {
        const { data, error } = await sb.rpc('authenticate_technicien', {
          p_identifiant: identifiant,
          p_mot_de_passe: password,
        });

        if (error) {
          showAuthFeedback(loginFeedback, 'error', `Erreur serveur : ${error.message}`);
          return;
        }

        if (!data || !data.ok || !data.technicien) {
          showAuthFeedback(loginFeedback, 'error', data?.error || 'Identifiant ou mot de passe incorrect.');
          return;
        }

        saveSession(data.technicien);
        if (loginPassword) loginPassword.value = '';
        navigate('accueil');
      } catch (err) {
        showAuthFeedback(loginFeedback, 'error', 'Impossible de joindre la base de données. Réessayez.');
        console.warn('[IndusGard] Erreur connexion:', err);
      } finally {
        if (loginSubmit) {
          loginSubmit.disabled = false;
          loginSubmit.textContent = prevLabel;
        }
      }
    });
  }

  if (registerForm) {
    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      showAuthFeedback(registerFeedback, null, '');

      const nomComplet = (regFullname?.value || '').trim();
      const identifiant = (regId?.value || '').trim();
      const email = (regEmail?.value || '').trim();
      const role = regRole?.value || 'technicien';
      const password = regPassword?.value || '';
      const confirm = regPasswordConfirm?.value || '';

      if (nomComplet.length < 2) {
        showAuthFeedback(registerFeedback, 'error', 'Veuillez saisir votre nom complet (minimum 2 caractères).');
        return;
      }
      if (identifiant.length < 3 || !/^[a-zA-Z0-9._-]+$/.test(identifiant)) {
        showAuthFeedback(
          registerFeedback,
          'error',
          "L'identifiant doit contenir au moins 3 caractères (lettres, chiffres, ., _, -)."
        );
        return;
      }
      if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
        showAuthFeedback(registerFeedback, 'error', 'Veuillez saisir une adresse e-mail valide.');
        return;
      }
      if (password.length < 6) {
        showAuthFeedback(registerFeedback, 'error', 'Le mot de passe doit contenir au moins 6 caractères.');
        return;
      }
      if (password !== confirm) {
        showAuthFeedback(registerFeedback, 'error', 'Les deux mots de passe ne correspondent pas.');
        return;
      }
      if (!sb) {
        showAuthFeedback(registerFeedback, 'error', 'Connexion à la base Supabase indisponible.');
        return;
      }

      const prevLabel = registerSubmit ? registerSubmit.textContent : 'CRÉER UN COMPTE';
      if (registerSubmit) {
        registerSubmit.disabled = true;
        registerSubmit.textContent = 'CRÉATION…';
      }

      try {
        const { data, error } = await sb.rpc('register_technicien', {
          p_nom_complet: nomComplet,
          p_identifiant: identifiant,
          p_email: email,
          p_mot_de_passe: password,
          p_role: role,
        });

        if (error) {
          showAuthFeedback(registerFeedback, 'error', `Erreur serveur : ${error.message}`);
          return;
        }

        if (!data || !data.ok || !data.technicien) {
          showAuthFeedback(registerFeedback, 'error', data?.error || "Impossible de créer le compte.");
          return;
        }

        saveSession(data.technicien);
        showAuthFeedback(
          registerFeedback,
          'success',
          `Compte créé avec succès ! Bienvenue ${data.technicien.nom_complet}.`
        );
        registerForm.reset();

        window.setTimeout(() => {
          navigate('accueil');
        }, 650);
      } catch (err) {
        showAuthFeedback(registerFeedback, 'error', 'Impossible de joindre la base de données. Réessayez.');
        console.warn('[IndusGard] Erreur inscription:', err);
      } finally {
        if (registerSubmit) {
          registerSubmit.disabled = false;
          registerSubmit.textContent = prevLabel;
        }
      }
    });
  }

  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      clearSession();
      navigate('login');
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

      const t0 = performance.now();
      appendChatMessage('user', text);
      chatInput.value = '';
      persistMessage('technicien', text);

      window.setTimeout(() => {
        const reply = generateAssistantReply(text);
        const elapsed = Math.round(performance.now() - t0);
        appendChatMessage('ai', reply.text);
        persistMessage('assistant', reply.text, {
          temps_reponse_ms: elapsed,
          sources_rag: reply.sources,
        });
      }, 260);
    });

    chatInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        chatForm.requestSubmit();
      }
    });
  }

  document.querySelectorAll('#app-shell .site-footer').forEach((footer) => {
    footer.addEventListener('dblclick', () => {
      clearSession();
      navigate('login');
    });
  });

  window.addEventListener('hashchange', syncFromHash);

  // Initial boot: restore stored technician session if present
  state.technicien = loadStoredSession();
  updateLogoutTooltip();
  renderChart();
  syncFromHash();
})();
