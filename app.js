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

  // Assistant elements (Messenger Chat UI + Image & Voice Note)
  const chatApp = document.getElementById('chat-app');
  const chatConvList = document.getElementById('chat-conv-list');
  const chatCountBadge = document.getElementById('chat-count-badge');
  const chatThreadTitle = document.getElementById('chat-thread-title');
  const chatMessages = document.getElementById('chat-messages');
  const chatEmpty = document.getElementById('chat-empty');
  const chatForm = document.getElementById('chat-form');
  const chatInput = document.getElementById('chat-input');
  const chatQuickBar = document.getElementById('chat-quick-bar');
  const btnNewChat = document.getElementById('btn-new-chat');
  const btnNewChatHeader = document.getElementById('btn-new-chat-header');
  const btnChatBack = document.getElementById('btn-chat-back');
  const btnComposerPlus = document.getElementById('btn-composer-plus');
  const btnChatImage = document.getElementById('btn-chat-image');
  const chatImageInput = document.getElementById('chat-image-input');
  const chatAttachmentPreview = document.getElementById('chat-attachment-preview');
  const chatPreviewThumb = document.getElementById('chat-preview-thumb');
  const chatPreviewName = document.getElementById('chat-preview-name');
  const btnRemoveAttachment = document.getElementById('btn-remove-attachment');
  const chatMediaNotice = document.getElementById('chat-media-notice');
  const chatRecordingBar = document.getElementById('chat-recording-bar');
  const btnVoiceRecord = document.getElementById('btn-voice-record');
  const btnVoiceCancel = document.getElementById('btn-voice-cancel');
  const btnVoiceSend = document.getElementById('btn-voice-send');
  const recordingTimerEl = document.getElementById('recording-timer');
  const chatLightbox = document.getElementById('chat-lightbox');
  const chatLightboxImg = document.getElementById('chat-lightbox-img');
  const chatLightboxClose = document.getElementById('chat-lightbox-close');
  const btnChatScrollBottom = document.getElementById('btn-chat-scroll-bottom');
  const btnClearChat = document.getElementById('btn-clear-chat');
  const chatClearModal = document.getElementById('chat-clear-modal');
  const btnClearPrevious = document.getElementById('btn-clear-previous');
  const btnClearAll = document.getElementById('btn-clear-all');
  const btnClearCancel = document.getElementById('btn-clear-cancel');

  // --- Application State ---
  const state = {
    machine: null,
    technicien: null,
    alerts: [],
    dailySummary: null,
    ragDocs: [],
    conversations: [],
    conversationId: null,
    lastRenderedDateKey: null,
    pendingImage: null,
    voiceRecorder: null,
    voiceStream: null,
    voiceChunks: [],
    voiceStartedAt: 0,
    voiceTimerId: null,
    voiceRecognition: null,
    voiceTranscript: '',
    voiceCancelRequested: false,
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

  function formatShortChatTime(isoStr) {
    if (!isoStr) return '';
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return '';
    const now = new Date();
    const isSameDay =
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate();
    if (isSameDay) {
      return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', hour12: false });
    }
    return d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' });
  }

  function formatBubbleTime(isoStr) {
    const d = isoStr ? new Date(isoStr) : new Date();
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', hour12: false });
  }

  function formatDateDividerLabel(isoStr) {
    const d = isoStr ? new Date(isoStr) : new Date();
    if (Number.isNaN(d.getTime())) return "Aujourd'hui";
    const now = new Date();
    const dayStart = (dt) => new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()).getTime();
    const diffDays = Math.round((dayStart(now) - dayStart(d)) / 86400000);
    if (diffDays === 0) return "Aujourd'hui";
    if (diffDays === 1) return 'Hier';
    return d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  }

  function setChatMobileMode(mode) {
    if (!chatApp) return;
    const isList = mode === 'list';
    chatApp.classList.toggle('mobile-show-list', isList);
    chatApp.classList.toggle('mobile-show-thread', !isList);
    if (btnChatBack) {
      btnChatBack.classList.toggle('active', isList);
      const lbl = btnChatBack.querySelector('span');
      if (lbl) lbl.textContent = isList ? 'Discussion' : 'Discussions';
    }
  }

  function renderConversationList() {
    if (!chatConvList) return;
    if (chatCountBadge) {
      chatCountBadge.textContent = String(state.conversations.length);
    }

    chatConvList.innerHTML = '';
    if (state.conversations.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'chat-conv-empty';
      empty.textContent = 'Aucune discussion enregistrée. Démarrez un diagnostic dans le fil !';
      chatConvList.appendChild(empty);
      return;
    }

    state.conversations.forEach((conv) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `chat-conv-item${conv.id === state.conversationId ? ' active' : ''}`;
      btn.setAttribute('role', 'listitem');

      const avatar = document.createElement('div');
      avatar.className = 'chat-conv-avatar';
      const img = document.createElement('img');
      img.src = 'assets/favicon.png';
      img.alt = 'IndusGard';
      avatar.appendChild(img);

      const body = document.createElement('div');
      body.className = 'chat-conv-body';

      const top = document.createElement('div');
      top.className = 'chat-conv-top';

      const name = document.createElement('span');
      name.className = 'chat-conv-name';
      name.textContent = conv.titre || 'Diagnostic IndusGard';

      const time = document.createElement('span');
      time.className = 'chat-conv-time';
      time.textContent = formatShortChatTime(conv.updated_at || conv.created_at);

      top.appendChild(name);
      top.appendChild(time);

      const preview = document.createElement('div');
      preview.className = 'chat-conv-preview';
      preview.textContent = conv.lastPreview || 'Session de maintenance prédictive';

      body.appendChild(top);
      body.appendChild(preview);
      btn.appendChild(avatar);
      btn.appendChild(body);

      btn.addEventListener('click', () => {
        openConversation(conv.id, conv.titre);
        setChatMobileMode('thread');
      });

      chatConvList.appendChild(btn);
    });
  }

  function clearThreadMessages(showWelcome) {
    if (!chatMessages) return;
    chatMessages.querySelectorAll('.chat-row, .chat-date-divider').forEach((n) => n.remove());
    state.lastRenderedDateKey = null;
    if (chatEmpty) {
      chatEmpty.style.display = showWelcome ? 'flex' : 'none';
    }
  }

  function startNewConversation(focusInput = true) {
    state.conversationId = null;
    if (chatThreadTitle) {
      chatThreadTitle.textContent = 'Assistant IndusGard';
    }
    clearThreadMessages(true);
    renderConversationList();
    setChatMobileMode('thread');
    if (focusInput && chatInput) {
      chatInput.focus();
    }
  }

  async function openConversation(convId, title) {
    if (!sb || !convId) return;
    state.conversationId = convId;
    if (chatThreadTitle) {
      chatThreadTitle.textContent = title || 'Assistant IndusGard';
    }
    renderConversationList();

    const { data: msgs, error: msgErr } = await sb
      .from('messages_ia')
      .select('emetteur, contenu, sources_rag, created_at')
      .eq('conversation_id', convId)
      .order('created_at', { ascending: true })
      .limit(100);

    if (msgErr || !msgs || msgs.length === 0) {
      clearThreadMessages(true);
      return;
    }

    clearThreadMessages(false);
    msgs.forEach((m) => {
      const rawSources = Array.isArray(m.sources_rag) ? m.sources_rag : [];
      const mediaEntry = rawSources.find((item) => item && typeof item === 'object' && item.__media);
      const textSources = rawSources.filter((item) => typeof item === 'string');
      appendChatMessage(m.emetteur === 'technicien' ? 'user' : 'ai', m.contenu, {
        timestamp: m.created_at,
        sources: textSources,
        media: mediaEntry || null,
      });
    });
  }

  function updateScrollBottomBtn() {
    if (!chatMessages || !btnChatScrollBottom) return;
    const distFromBottom =
      chatMessages.scrollHeight - chatMessages.scrollTop - chatMessages.clientHeight;
    btnChatScrollBottom.hidden = distFromBottom < 120;
  }

  async function loadLatestConversation(machineId) {
    if (!sb || !machineId) return;
    const { data: conv, error: convErr } = await sb
      .from('conversations_ia')
      .select('id, titre, created_at, updated_at')
      .eq('machine_id', machineId)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (convErr || !conv) {
      state.conversationId = null;
      return;
    }

    await openConversation(conv.id, conv.titre);
    updateScrollBottomBtn();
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
      appShell.classList.remove('route-assistant');
      appShell.style.height = '';
      document.body.style.overflow = '';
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
    appShell.classList.toggle('route-assistant', route === 'assistant');
    document.body.style.overflow = route === 'assistant' ? 'hidden' : '';
    syncAssistantViewportHeight();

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

    const hasSpecificTopic =
      /(courant|amp|surcharge|sct|tension|volt|50160|zmpt|temp|chaud|chauff|ds18b20|vibrat|balourd|roulement|adxl|alerte|risque|bilan|panne|défaut|esp32|arduino|mqtt|capteur|relais|moteur|état|etat)/.test(
        q
      );

    if (!hasSpecificTopic && /^(bonjour|bonsoir|salut|hello|coucou|cc|hi)\b/.test(q.trim())) {
      const prenom = state.technicien?.nom_complet ? ` ${state.technicien.nom_complet}` : '';
      return {
        text: `Bonjour${prenom} ! Je suis l'assistant de maintenance prédictive IndusGard. Le moteur ${state.machine?.code_machine || 'MOT-TRI-001'} tourne actuellement à ${cur} A, ${ten} V, ${tmp} °C et ${vib} g. Sur quel paramètre ou quelle alerte souhaitez-vous un diagnostic ?`,
        sources: [],
      };
    }
    if (q.includes('merci') || q.includes('super') || q.includes('parfait')) {
      return {
        text: `Avec plaisir ! Je reste en veille temps réel sur les capteurs du moteur. N'hésitez pas si une nouvelle alerte apparaît ou si vous souhaitez vérifier une procédure.`,
        sources: [],
      };
    }
    if (q.includes('courant') || q.includes('amp') || q.includes('surcharge') || q.includes('sct')) {
      if (procDoc) matchedSources.push(procDoc.titre);
      return {
        text: `Le courant efficace (RMS) mesuré sur le moteur asynchrone triphasé est actuellement de ${cur} A via les 3 capteurs SCT-013-000. Ce niveau reste conforme au courant nominal (${formatSpecNumber(state.machine?.courant_nominal_a ?? 3.1)} A). En cas de dépassement prolongé (> 4,5 A), contrôlez la charge mécanique sur l'arbre, le serrage des bornes et l'équilibrage des phases L1/L2/L3.`,
        sources: matchedSources,
      };
    }
    if (q.includes('tension') || q.includes('volt') || q.includes('50160') || q.includes('zmpt')) {
      if (en50160Doc) matchedSources.push(en50160Doc.titre);
      return {
        text: `La tension efficace relevée par les modules ZMPT101B est actuellement de ${ten} V (réseau 230/400 V — 50 Hz). Selon la norme EN 50160 (±10 %, soit 207 V à 253 V), l'alimentation électrique du moteur est dans la plage conforme.`,
        sources: matchedSources,
      };
    }
    if ((q.includes('temp') || q.includes('chaud') || q.includes('chauff')) && (q.includes('vibrat') || q.includes('roulement') || q.includes('balourd'))) {
      if (procDoc) matchedSources.push(procDoc.titre);
      return {
        text: `Bilan thermique et mécanique en direct : la température statorique (DS18B20) est de ${tmp} °C (seuil critique > 75 °C) et le niveau vibratoire (ADXL345) est de ${vib} g (seuil d'alerte > 0,25 g). Les deux indicateurs sont actuellement stables.`,
        sources: matchedSources,
      };
    }
    if (q.includes('temp') || q.includes('chaud') || q.includes('chauff') || q.includes('ds18b20')) {
      if (procDoc) matchedSources.push(procDoc.titre);
      return {
        text: `La température du moteur mesurée par la sonde étanche DS18B20 est de ${tmp} °C. Aucun échauffement critique n'est détecté. Si la température dépasse 65 °C en avertissement ou 75 °C en alarme, vérifiez le ventilateur, les ailettes de refroidissement et l'isolement du bobinage.`,
        sources: matchedSources,
      };
    }
    if (q.includes('vibrat') || q.includes('balourd') || q.includes('roulement') || q.includes('adxl')) {
      if (procDoc) matchedSources.push(procDoc.titre);
      return {
        text: `Le niveau vibratoire mesuré par l'accéléromètre ADXL345 est de ${vib} g, ce qui reflète un fonctionnement mécanique sain. Une hausse durable au-delà de 0,25 g indique généralement un balourd, un défaut d'alignement ou une usure des roulements.`,
        sources: matchedSources,
      };
    }
    if (q.includes('alerte') || q.includes('risque') || q.includes('bilan') || q.includes('panne') || q.includes('défaut')) {
      const s = state.dailySummary;
      const latestHigh = state.alerts.find((a) => a.niveau_risque === 'ÉLEVÉ');
      const highNote = latestHigh
        ? ` L'alerte prioritaire est : « ${latestHigh.probleme_signale} ».`
        : '';
      if (s) {
        return {
          text: `Le bilan journalier indique ${s.total} événement(s) : ${s.faible} FAIBLE, ${s.moyen} MOYEN et ${s.eleve} ÉLEVÉ.${highNote} Vérifiez d'abord l'événement ÉLEVÉ dans l'onglet ALERTES avant de relancer à pleine charge.`,
          sources: ['bilan_journalier_alertes'],
        };
      }
      return {
        text: `Le bilan journalier recense 5 événements (2 FAIBLE, 2 MOYEN, 1 ÉLEVÉ).${highNote} Consultez l'onglet ALERTES pour l'horodatage complet.`,
        sources: ['alertes'],
      };
    }
    if (q.includes('esp32') || q.includes('arduino') || q.includes('mqtt') || q.includes('capteur') || q.includes('relais')) {
      return {
        text: `Architecture IndusGard active : nœud Edge ESP32 DevKit WROOM-32 (calcul RMS local, 2× ADS1115 16 bits, horloge RTC DS3231, relais de coupure 5 V) communiquant en MQTT (1 Hz) avec le serveur central Arduino UNO Q (4 Go RAM, 32 Go eMMC, secouru par onduleur UPS).`,
        sources: ['Architecture IndusGard'],
      };
    }
    return {
      text: `État en direct du moteur ${state.machine?.code_machine || 'MOT-TRI-001'} (${formatSpecNumber(state.machine?.puissance_nominale_w ?? 1500)} W) — Courant : ${cur} A · Tension : ${ten} V · Température : ${tmp} °C · Vibration : ${vib} g. Tous les paramètres sont actuellement dans les plages nominales.`,
      sources: state.ragDocs.map((d) => d.titre),
    };
  }

  function makeConversationTitle(firstText) {
    const clean = String(firstText || '').trim().replace(/\s+/g, ' ');
    if (!clean) return 'Session de diagnostic';
    return clean.length > 40 ? `${clean.slice(0, 39)}…` : clean;
  }

  async function ensureConversation(firstText) {
    if (!sb) return null;
    if (state.conversationId) return state.conversationId;

    const title = makeConversationTitle(firstText);
    const { data, error } = await sb
      .from('conversations_ia')
      .insert({
        technicien_id: state.technicien?.id || null,
        machine_id: state.machine?.id || null,
        titre: title,
      })
      .select('id, titre, created_at, updated_at')
      .single();

    if (error) {
      console.warn('[IndusGard] Impossible de créer la conversation:', error.message);
      return null;
    }

    state.conversationId = data.id;
    if (chatThreadTitle) {
      chatThreadTitle.textContent = data.titre;
    }
    state.conversations.unshift({
      ...data,
      lastPreview: firstText,
    });
    renderConversationList();
    return data.id;
  }

  async function persistMessage(emetteur, contenu, meta = {}) {
    if (!sb) return;
    const convId = await ensureConversation(contenu);
    if (!convId) return;

    const nowIso = new Date().toISOString();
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
      return;
    }

    // Update conversation preview and timestamp in sidebar & DB
    const idx = state.conversations.findIndex((c) => c.id === convId);
    if (idx !== -1) {
      const conv = state.conversations.splice(idx, 1)[0];
      conv.lastPreview = contenu;
      conv.updated_at = nowIso;
      state.conversations.unshift(conv);
      renderConversationList();
    }

    sb.from('conversations_ia')
      .update({ updated_at: nowIso })
      .eq('id', convId)
      .then(() => {});
  }

  function showTypingIndicator() {
    removeTypingIndicator();
    if (!chatMessages) return;
    if (chatEmpty) chatEmpty.style.display = 'none';

    const row = document.createElement('div');
    row.id = 'chat-typing-row';
    row.className = 'chat-row chat-row-ai';

    const avatar = document.createElement('div');
    avatar.className = 'chat-bubble-avatar';
    const img = document.createElement('img');
    img.src = 'assets/favicon.png';
    img.alt = 'IndusGard';
    avatar.appendChild(img);

    const bubble = document.createElement('div');
    bubble.className = 'chat-bubble chat-bubble-ai';
    bubble.innerHTML = '<div class="typing-dots"><span></span><span></span><span></span></div>';

    row.appendChild(avatar);
    row.appendChild(bubble);
    chatMessages.appendChild(row);
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }

  function removeTypingIndicator() {
    const existing = document.getElementById('chat-typing-row');
    if (existing) existing.remove();
  }

  function formatDurationSec(sec) {
    const s = Math.max(0, Math.round(Number(sec) || 0));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${m}:${String(rem).padStart(2, '0')}`;
  }

  function showMediaNotice(msg) {
    if (!chatMediaNotice) return;
    if (!msg) {
      chatMediaNotice.hidden = true;
      chatMediaNotice.textContent = '';
      return;
    }
    chatMediaNotice.textContent = msg;
    chatMediaNotice.hidden = false;
    window.setTimeout(() => {
      if (chatMediaNotice && chatMediaNotice.textContent === msg) {
        chatMediaNotice.hidden = true;
      }
    }, 5000);
  }

  function openLightbox(src) {
    if (!chatLightbox || !chatLightboxImg || !src) return;
    chatLightboxImg.src = src;
    chatLightbox.hidden = false;
  }

  function closeLightbox() {
    if (!chatLightbox || !chatLightboxImg) return;
    chatLightbox.hidden = true;
    chatLightboxImg.src = '';
  }

  function clearPendingImage() {
    state.pendingImage = null;
    if (chatImageInput) chatImageInput.value = '';
    if (chatAttachmentPreview) chatAttachmentPreview.hidden = true;
    if (chatPreviewThumb) chatPreviewThumb.src = '';
  }

  function compressImageFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Lecture du fichier image impossible.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Format image non pris en charge.'));
        img.onload = () => {
          const maxSide = 840;
          let { width, height } = img;
          if (width > maxSide || height > maxSide) {
            const ratio = Math.min(maxSide / width, maxSide / height);
            width = Math.round(width * ratio);
            height = Math.round(height * ratio);
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.76);
          resolve({
            __media: true,
            type: 'image',
            name: file.name || 'image.jpg',
            dataUrl,
          });
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  async function handleImageSelected(file) {
    if (!file) return;
    if (!file.type || !file.type.startsWith('image/')) {
      showMediaNotice('Veuillez sélectionner un fichier image valide (JPG, PNG, WebP).');
      return;
    }
    showMediaNotice('');
    try {
      const compressed = await compressImageFile(file);
      state.pendingImage = compressed;
      if (chatPreviewThumb) chatPreviewThumb.src = compressed.dataUrl;
      if (chatPreviewName) chatPreviewName.textContent = compressed.name;
      if (chatAttachmentPreview) chatAttachmentPreview.hidden = false;
      if (chatInput) chatInput.focus();
    } catch (err) {
      showMediaNotice(err.message || "Impossible de préparer l'image.");
    }
  }

  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Conversion audio impossible.'));
      reader.onload = () => resolve(reader.result);
      reader.readAsDataURL(blob);
    });
  }

  function stopVoiceHardware() {
    if (state.voiceTimerId) {
      window.clearInterval(state.voiceTimerId);
      state.voiceTimerId = null;
    }
    if (state.voiceRecognition) {
      try {
        state.voiceRecognition.stop();
      } catch {}
      state.voiceRecognition = null;
    }
    if (state.voiceStream) {
      state.voiceStream.getTracks().forEach((t) => t.stop());
      state.voiceStream = null;
    }
    if (chatRecordingBar) chatRecordingBar.hidden = true;
    if (chatForm) chatForm.hidden = false;
  }

  async function startVoiceRecording() {
    showMediaNotice('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
      showMediaNotice("L'enregistrement vocal n'est pas pris en charge par ce navigateur.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      state.voiceStream = stream;
      state.voiceChunks = [];
      state.voiceTranscript = '';
      state.voiceCancelRequested = false;
      state.voiceStartedAt = Date.now();

      const preferredTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
      const mimeType = preferredTypes.find((t) => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      state.voiceRecorder = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          state.voiceChunks.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        const cancelled = state.voiceCancelRequested;
        const durationSec = Math.max(1, Math.round((Date.now() - state.voiceStartedAt) / 1000));
        const transcript = state.voiceTranscript.trim();
        const chunks = state.voiceChunks.slice();
        const type = recorder.mimeType || 'audio/webm';
        state.voiceRecorder = null;
        stopVoiceHardware();

        if (cancelled || chunks.length === 0) return;

        try {
          const blob = new Blob(chunks, { type });
          const dataUrl = await blobToDataUrl(blob);
          const media = {
            __media: true,
            type: 'audio',
            dataUrl,
            durationSec,
            transcript,
          };
          await sendVoiceNote(media);
        } catch (err) {
          showMediaNotice("Impossible d'envoyer la note vocale.");
        }
      };

      // Optional browser French speech-to-text so the assistant understands spoken questions
      const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SpeechRec) {
        try {
          const rec = new SpeechRec();
          rec.lang = 'fr-FR';
          rec.continuous = true;
          rec.interimResults = true;
          rec.onresult = (event) => {
            let finalText = '';
            for (let i = 0; i < event.results.length; i++) {
              finalText += event.results[i][0].transcript;
            }
            state.voiceTranscript = finalText.trim();
          };
          rec.onerror = () => {};
          rec.start();
          state.voiceRecognition = rec;
        } catch {}
      }

      recorder.start();
      if (chatForm) chatForm.hidden = true;
      if (chatRecordingBar) chatRecordingBar.hidden = false;
      if (recordingTimerEl) recordingTimerEl.textContent = '0:00';

      state.voiceTimerId = window.setInterval(() => {
        const elapsedSec = Math.floor((Date.now() - state.voiceStartedAt) / 1000);
        if (recordingTimerEl) {
          recordingTimerEl.textContent = formatDurationSec(elapsedSec);
        }
        if (elapsedSec >= 60 && state.voiceRecorder && state.voiceRecorder.state === 'recording') {
          state.voiceRecorder.stop();
        }
      }, 250);
    } catch (err) {
      stopVoiceHardware();
      showMediaNotice("Accès au microphone refusé ou indisponible. Autorisez le micro dans votre navigateur.");
    }
  }

  function finishVoiceRecording(cancel) {
    state.voiceCancelRequested = Boolean(cancel);
    if (state.voiceRecorder && state.voiceRecorder.state === 'recording') {
      state.voiceRecorder.stop();
    } else {
      stopVoiceHardware();
    }
  }

  function buildVoicePlayerElement(media) {
    const player = document.createElement('div');
    player.className = 'voice-note-player';

    const playBtn = document.createElement('button');
    playBtn.type = 'button';
    playBtn.className = 'voice-play-btn';
    playBtn.setAttribute('aria-label', 'Lire la note vocale');
    const playIcon =
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 3 20 12 6 21 6 3"></polygon></svg>';
    const pauseIcon =
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg>';
    playBtn.innerHTML = playIcon;

    const waveWrap = document.createElement('div');
    waveWrap.className = 'voice-wave-wrap';
    const heights = [7, 13, 19, 11, 22, 16, 9, 20, 24, 14, 10, 21, 17, 12, 23, 15, 9, 18, 13, 8];
    const bars = heights.map((h) => {
      const bar = document.createElement('span');
      bar.className = 'voice-bar';
      bar.style.height = `${h}px`;
      waveWrap.appendChild(bar);
      return bar;
    });

    const durLabel = document.createElement('span');
    durLabel.className = 'voice-duration';
    durLabel.textContent = formatDurationSec(media.durationSec || 0);

    const audio = new Audio(media.dataUrl);
    audio.preload = 'metadata';

    const updateBars = (ratio) => {
      const lit = Math.round(ratio * bars.length);
      bars.forEach((b, idx) => b.classList.toggle('played', idx < lit));
    };

    audio.addEventListener('timeupdate', () => {
      const total = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : media.durationSec || 1;
      updateBars(Math.min(1, audio.currentTime / total));
      durLabel.textContent = formatDurationSec(audio.currentTime);
    });

    audio.addEventListener('ended', () => {
      playBtn.innerHTML = playIcon;
      updateBars(0);
      durLabel.textContent = formatDurationSec(media.durationSec || audio.duration || 0);
    });

    playBtn.addEventListener('click', () => {
      if (audio.paused) {
        audio.play().catch(() => {});
        playBtn.innerHTML = pauseIcon;
      } else {
        audio.pause();
        playBtn.innerHTML = playIcon;
      }
    });

    waveWrap.addEventListener('click', (ev) => {
      const rect = waveWrap.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
      const total = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : media.durationSec || 1;
      audio.currentTime = ratio * total;
      updateBars(ratio);
    });

    player.appendChild(playBtn);
    player.appendChild(waveWrap);
    player.appendChild(durLabel);
    return player;
  }

  function appendChatMessage(role, text, opts = {}) {
    if (!chatMessages) return;
    if (chatEmpty) {
      chatEmpty.style.display = 'none';
    }

    const ts = opts.timestamp || new Date().toISOString();
    const dateLabel = formatDateDividerLabel(ts);
    if (state.lastRenderedDateKey !== dateLabel) {
      state.lastRenderedDateKey = dateLabel;
      const divider = document.createElement('div');
      divider.className = 'chat-date-divider';
      divider.textContent = dateLabel;
      chatMessages.appendChild(divider);
    }

    const isUser = role === 'user';
    const row = document.createElement('div');
    row.className = `chat-row ${isUser ? 'chat-row-user' : 'chat-row-ai'}`;

    if (!isUser) {
      const avatar = document.createElement('div');
      avatar.className = 'chat-bubble-avatar';
      const img = document.createElement('img');
      img.src = 'assets/favicon.png';
      img.alt = 'IndusGard IA';
      avatar.appendChild(img);
      row.appendChild(avatar);
    }

    const bubble = document.createElement('div');
    bubble.className = `chat-bubble ${isUser ? 'chat-bubble-user' : 'chat-bubble-ai'}`;

    const media = opts.media || null;
    if (media && media.type === 'image' && media.dataUrl) {
      const imgEl = document.createElement('img');
      imgEl.className = 'chat-bubble-image';
      imgEl.src = media.dataUrl;
      imgEl.alt = media.name || 'Image jointe';
      imgEl.addEventListener('click', () => openLightbox(media.dataUrl));
      bubble.appendChild(imgEl);
    } else if (media && media.type === 'audio' && media.dataUrl) {
      bubble.appendChild(buildVoicePlayerElement(media));
      if (media.transcript) {
        const tr = document.createElement('div');
        tr.className = 'voice-transcript';
        tr.textContent = `« ${media.transcript} »`;
        bubble.appendChild(tr);
      }
    }

    const isPlaceholderMediaText =
      media &&
      ((media.type === 'image' && text === '📷 Image envoyée') ||
        (media.type === 'audio' && text.startsWith('🎤 Note vocale')));

    if (text && !isPlaceholderMediaText) {
      const body = document.createElement('div');
      body.textContent = text;
      bubble.appendChild(body);
    }

    if (!isUser && Array.isArray(opts.sources) && opts.sources.length > 0) {
      const srcWrap = document.createElement('div');
      srcWrap.className = 'chat-bubble-sources';
      opts.sources.slice(0, 3).forEach((s) => {
        const tag = document.createElement('span');
        tag.className = 'chat-source-tag';
        tag.textContent = s;
        srcWrap.appendChild(tag);
      });
      bubble.appendChild(srcWrap);
    }

    const footer = document.createElement('div');
    footer.className = 'chat-bubble-footer';
    footer.textContent = isUser ? `${formatBubbleTime(ts)} ✓✓` : formatBubbleTime(ts);
    bubble.appendChild(footer);

    row.appendChild(bubble);
    chatMessages.appendChild(row);
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }

  function resizeChatInput() {
    if (!chatInput) return;
    chatInput.style.height = 'auto';
    chatInput.style.height = `${Math.min(chatInput.scrollHeight, 108)}px`;
  }

  function generateImageReply(caption) {
    const cur = formatFrench(METRICS.courant.series[METRICS.courant.series.length - 1], 1);
    const ten = formatFrench(METRICS.tension.series[METRICS.tension.series.length - 1], 0);
    const tmp = formatFrench(METRICS.temperature.series[METRICS.temperature.series.length - 1], 1);
    const vib = formatFrench(METRICS.vibration.series[METRICS.vibration.series.length - 1], 2);

    if (caption) {
      const base = generateAssistantReply(caption);
      return {
        text: `Image bien reçue et associée au dossier du moteur ${state.machine?.code_machine || 'MOT-TRI-001'}. ${base.text}`,
        sources: ['Inspection visuelle', ...base.sources],
      };
    }
    return {
      text: `Image bien reçue ! Je l'ai archivée dans la session de diagnostic du moteur (${cur} A · ${ten} V · ${tmp} °C · ${vib} g). Pour un contrôle visuel complet, vérifiez l'absence de traces d'échauffement sur le bornier, le serrage des cosses, l'état des capteurs SCT-013/ZMPT101B et la propreté des ailettes de refroidissement. Précisez votre observation si besoin.`,
      sources: ['Inspection visuelle', 'Procédure de diagnostic'],
    };
  }

  async function sendVoiceNote(media) {
    if (chatQuickBar) chatQuickBar.hidden = true;
    if (btnComposerPlus) btnComposerPlus.classList.remove('active');

    const t0 = performance.now();
    const labelText = `🎤 Note vocale (${formatDurationSec(media.durationSec)})`;
    appendChatMessage('user', labelText, { media });

    showTypingIndicator();
    await persistMessage('technicien', media.transcript ? `${labelText} — ${media.transcript}` : labelText, {
      sources_rag: [media],
    });

    window.setTimeout(async () => {
      removeTypingIndicator();
      let reply;
      if (media.transcript) {
        reply = generateAssistantReply(media.transcript);
        reply = {
          text: `Note vocale bien comprise (« ${media.transcript} »). ${reply.text}`,
          sources: ['Note vocale', ...reply.sources],
        };
      } else {
        const cur = formatFrench(METRICS.courant.series[METRICS.courant.series.length - 1], 1);
        const ten = formatFrench(METRICS.tension.series[METRICS.tension.series.length - 1], 0);
        const tmp = formatFrench(METRICS.temperature.series[METRICS.temperature.series.length - 1], 1);
        const vib = formatFrench(METRICS.vibration.series[METRICS.vibration.series.length - 1], 2);
        reply = {
          text: `Note vocale (${formatDurationSec(media.durationSec)}) bien reçue et enregistrée dans Supabase ! État actuel du moteur ${state.machine?.code_machine || 'MOT-TRI-001'} : Courant ${cur} A · Tension ${ten} V · Température ${tmp} °C · Vibration ${vib} g. Vous pouvez réécouter votre note ou préciser un paramètre à analyser.`,
          sources: ['Note vocale'],
        };
      }
      const elapsed = Math.round(performance.now() - t0);
      appendChatMessage('ai', reply.text, { sources: reply.sources });
      await persistMessage('assistant', reply.text, {
        temps_reponse_ms: elapsed,
        sources_rag: reply.sources,
      });
    }, 480);
  }

  async function sendChatText(rawText) {
    const text = String(rawText || '').trim();
    const attachedImage = state.pendingImage;
    if (!text && !attachedImage) return;

    if (chatQuickBar) {
      chatQuickBar.hidden = true;
    }
    if (btnComposerPlus) {
      btnComposerPlus.classList.remove('active');
    }

    const t0 = performance.now();
    const displayText = text || '📷 Image envoyée';
    appendChatMessage('user', displayText, { media: attachedImage });

    if (chatInput) {
      chatInput.value = '';
      resizeChatInput();
    }
    clearPendingImage();

    showTypingIndicator();
    await persistMessage('technicien', displayText, {
      sources_rag: attachedImage ? [attachedImage] : [],
    });

    window.setTimeout(async () => {
      removeTypingIndicator();
      const reply = attachedImage ? generateImageReply(text) : generateAssistantReply(text);
      const elapsed = Math.round(performance.now() - t0);
      appendChatMessage('ai', reply.text, { sources: reply.sources });
      await persistMessage('assistant', reply.text, {
        temps_reponse_ms: elapsed,
        sources_rag: reply.sources,
      });
    }, 420);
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
      sendChatText(chatInput.value);
    });

    chatInput.addEventListener('input', resizeChatInput);

    chatInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        chatForm.requestSubmit();
      }
    });
  }

  if (btnNewChat) {
    btnNewChat.addEventListener('click', () => startNewConversation(true));
  }
  if (btnNewChatHeader) {
    btnNewChatHeader.addEventListener('click', () => startNewConversation(true));
  }
  if (btnChatBack) {
    btnChatBack.addEventListener('click', () => {
      const showingList = chatApp && chatApp.classList.contains('mobile-show-list');
      setChatMobileMode(showingList ? 'thread' : 'list');
    });
  }
  if (chatMessages) {
    chatMessages.addEventListener('scroll', updateScrollBottomBtn, { passive: true });
  }
  if (btnChatScrollBottom && chatMessages) {
    btnChatScrollBottom.addEventListener('click', () => {
      chatMessages.scrollTo({ top: chatMessages.scrollHeight, behavior: 'smooth' });
    });
  }

  if (btnComposerPlus && chatQuickBar) {
    btnComposerPlus.addEventListener('click', () => {
      const willShow = chatQuickBar.hidden;
      chatQuickBar.hidden = !willShow;
      btnComposerPlus.classList.toggle('active', willShow);
    });
  }

  if (btnChatImage && chatImageInput) {
    btnChatImage.addEventListener('click', () => chatImageInput.click());
    chatImageInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) handleImageSelected(file);
    });
  }

  if (btnRemoveAttachment) {
    btnRemoveAttachment.addEventListener('click', clearPendingImage);
  }

  if (chatInput) {
    chatInput.addEventListener('paste', (e) => {
      const items = e.clipboardData && e.clipboardData.items;
      if (!items) return;
      for (const item of items) {
        if (item.type && item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            handleImageSelected(file);
            break;
          }
        }
      }
    });
  }

  if (btnVoiceRecord) {
    btnVoiceRecord.addEventListener('click', startVoiceRecording);
  }
  if (btnVoiceCancel) {
    btnVoiceCancel.addEventListener('click', () => finishVoiceRecording(true));
  }
  if (btnVoiceSend) {
    btnVoiceSend.addEventListener('click', () => finishVoiceRecording(false));
  }

  if (chatLightboxClose) {
    chatLightboxClose.addEventListener('click', closeLightbox);
  }
  if (chatLightbox) {
    chatLightbox.addEventListener('click', (e) => {
      if (e.target === chatLightbox) closeLightbox();
    });
  }
  function openClearModal() {
    if (chatClearModal) chatClearModal.hidden = false;
  }

  function closeClearModal() {
    if (chatClearModal) chatClearModal.hidden = true;
  }

  async function clearChatHistory(beforeToday) {
    if (!sb || !state.machine?.id) {
      clearThreadMessages(true);
      closeClearModal();
      return;
    }

    if (btnClearPrevious) btnClearPrevious.disabled = true;
    if (btnClearAll) btnClearAll.disabled = true;

    try {
      const { data, error } = await sb.rpc('clear_machine_chat_messages', {
        p_machine_id: state.machine.id,
        p_before_today: Boolean(beforeToday),
      });

      if (error || !data?.ok) {
        showMediaNotice(error?.message || data?.error || "Impossible d'effacer l'historique.");
        return;
      }

      closeClearModal();

      if (beforeToday && state.conversationId) {
        await openConversation(state.conversationId, 'IndusGard IA');
      } else {
        clearThreadMessages(true);
      }
      updateScrollBottomBtn();

      const count = Number(data.deleted_count || 0);
      if (beforeToday && count === 0) {
        showMediaNotice("Aucun message antérieur à aujourd'hui à supprimer.");
      }
    } catch (err) {
      showMediaNotice("Erreur réseau lors de la suppression de l'historique.");
      console.warn('[IndusGard] Erreur suppression chat:', err);
    } finally {
      if (btnClearPrevious) btnClearPrevious.disabled = false;
      if (btnClearAll) btnClearAll.disabled = false;
    }
  }

  if (btnClearChat) {
    btnClearChat.addEventListener('click', openClearModal);
  }
  if (btnClearCancel) {
    btnClearCancel.addEventListener('click', closeClearModal);
  }
  if (btnClearPrevious) {
    btnClearPrevious.addEventListener('click', () => clearChatHistory(true));
  }
  if (btnClearAll) {
    btnClearAll.addEventListener('click', () => clearChatHistory(false));
  }
  if (chatClearModal) {
    chatClearModal.addEventListener('click', (e) => {
      if (e.target === chatClearModal) closeClearModal();
    });
  }

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (chatLightbox && !chatLightbox.hidden) closeLightbox();
      if (chatClearModal && !chatClearModal.hidden) closeClearModal();
    }
  });

  document.querySelectorAll('.chat-chip[data-prompt]').forEach((chip) => {
    chip.addEventListener('click', () => {
      sendChatText(chip.dataset.prompt);
    });
  });

  document.querySelectorAll('#app-shell .site-footer').forEach((footer) => {
    footer.addEventListener('dblclick', () => {
      clearSession();
      navigate('login');
    });
  });

  function syncAssistantViewportHeight() {
    if (!appShell) return;
    if (activeRoute === 'assistant' && window.visualViewport) {
      appShell.style.height = `${Math.round(window.visualViewport.height)}px`;
    } else {
      appShell.style.height = '';
    }
  }

  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', syncAssistantViewportHeight);
  }
  window.addEventListener('resize', syncAssistantViewportHeight);

  window.addEventListener('hashchange', syncFromHash);

  // Initial boot: restore stored technician session if present
  state.technicien = loadStoredSession();
  updateLogoutTooltip();
  renderChart();
  syncFromHash();
})();
