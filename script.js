
(function() {
    'use strict';

    const PANEL_VERSION = '6.2.4';
    const ADDON_ID = 'darksad-addon-menu';
    const STORAGE_KEY = 'darksad-addon-settings-v3';

    // okno strony (Engine, _g itd.) – przez loader dostajemy unsafeWindow
    const PAGE = (typeof unsafeWindow !== 'undefined' && unsafeWindow) ? unsafeWindow : window;

    const state = {
        menuOpen: false,
        menuSearch: '',
        openSettings: {},
        notifierEnabled: false,
        notifierPosition: null,
        timersCollectorEnabled: false,
        pilnowaczEnabled: false,
        pilnowaczInterval: null,
        hugeMessageEnabled: false,
        hugeMessagePosition: null,
        hugeMyNick: '',
        hugeBgColor: '#0B1224',
        hugeBorderColor: 'rgba(255,77,90,.28)',
        hugeBoxShadow: '0 10px 40px rgba(0,0,0,.55), inset 0 0 0 1px rgba(255,77,90,.12)',
        hugeTextColor: '#FFD84D',
        hugeAutoCloseSeconds: 0,
        titanEnabled: false,
        titanTooltips: true,
        titanWindow: true,
        titanHighlightOwn: true,
        titanPosition: null,
        // --- nowe ---
        berserkEnabled: false,
        berserkFreePos: null,         // pozycja, gdy brak „Rozwiń”
        berserkRozwinOffset: null,    // {left, top} względem przycisku „Rozwiń”
        whoResizeEnabled: false,
        whoSize: null,                // {w, h}
        buildsEnabled: false,
        buildsPosition: null,
        buildsBox: null,
        buildsHeroCfg: {},            // heroId -> { prof: {idZestawu: 'mt'}, ai }
        buildsProf: {},               // (stare, wspólne – przenoszone na postać)
        buildsAI: false,
        buildsAIRange: 12,
        buildsAIEnemiesOnly: false,              // {w, h} – rozmiar okienka zestawów
        buildsCompact: false,
        buildsCache: {},              // heroId -> {list:[{id,name}], currentId}
        mmEnabled: false,
        mmSize: 90,                   // % wysokości ekranu (30–100)
        mmOpacity: 100,
        mmHotkey: '',
        mmShowOthers: true,
        mmShowMobs: true,
        mmShowNpcs: true,
        mmShowSpawns: true,
        mmFog: true,                  // „mgła wojny” – ramka z zasięgiem widzenia
        mmSpawnRange: 10,             // zasięg wykrywania herosa ze respu (kratki)
        mmChaseAttack: true,
        mmGwAvail: false,             // tylko przejścia, do których da się dojść
        mmPos: null,
        mmSideHidden: false,
        mmColors: {},                 // własne kolory elementów Nowej mapy (rodzaj -> #rrggbb)
        themeAccent: '',              // '' = auto (z motywu gry)
        themeGlass: true,
        // motyw gry (BETA)
        ptEnabled: false,
        ptPreset: 'karmazyn',         // id palety albo 'custom'
        ptCustom: {},                 // {bg, panel, accent, text}
        ptShWin: true,
        ptShBtn: true,
        ptShFrame: true,
        ptShTips: true,
        // szansa na łup (BETA)
        lcEnabled: false,
        // koszty ulepszeń
        ucEnabled: false,
        // godzina zdobycia przedmiotu
        ltEnabled: false,
        // aktywności w oknie przelogowywania
        acEnabled: false,
        acShowDone: true,
        acSort: 'none',
        // wróg na mapie
        eaEnabled: false,
        eaSound: false,              // powiadomienie dźwiękowe
        eaSoundId: 'sword',
        eaSoundVol: 70,
        eaToast: true,
        // łączenie przedmiotów po wyjęciu z depozytu
        mgEnabled: false,
        mgToast: true,               // sortowanie postaci w oknie przelogowywania: none / desc / asc
        lcPulse: true,
        lcFx: 'rays',                 // rodzaj efektu legendy
        lcFxScope: 'game',            // zasięg efektu: 'game' = okno gry (#GAME_CANVAS), 'page' = całe okno przeglądarki
    };

    const collapsedGroups = {
        t: false,
        h: false,
        e2: false,
    };

    let toastTimeout = null;
    let timersFinderObserver = null;
    let timersRenderLock = false;
    let hugeMessageObserver = null;
    const hugeSeenMessageIds = new Set();

    const SAVED_KEYS = [
        'notifierEnabled', 'notifierPosition', 'timersCollectorEnabled', 'pilnowaczEnabled',
        'hugeMessageEnabled', 'hugeMessagePosition', 'hugeMyNick', 'hugeBgColor', 'hugeBorderColor',
        'hugeBoxShadow', 'hugeTextColor', 'hugeAutoCloseSeconds',
        'titanEnabled', 'titanTooltips', 'titanWindow', 'titanHighlightOwn', 'titanPosition',
        'berserkEnabled', 'berserkRozwinOffset', 'berserkFreePos', 'whoResizeEnabled', 'whoSize',
        'buildsEnabled', 'buildsPosition', 'buildsBox', 'buildsCompact', 'buildsHeroCfg', 'buildsProf', 'buildsAI', 'buildsAIRange', 'buildsAIEnemiesOnly', 'buildsCache',
        'mmEnabled', 'mmSize', 'mmOpacity', 'mmHotkey', 'mmShowOthers', 'mmShowMobs', 'mmShowNpcs', 'mmShowSpawns', 'mmSpawnRange', 'mmChaseAttack', 'mmGwAvail', 'mmPos', 'mmSideHidden', 'mmFog', 'mmColors',
        'themeAccent', 'themeGlass',
        'ptEnabled', 'ptPreset', 'ptCustom', 'ptShWin', 'ptShBtn', 'ptShFrame', 'ptShTips',
        'lcEnabled', 'lcPulse', 'lcFx', 'lcFxScope', 'ucEnabled', 'ltEnabled', 'acEnabled', 'acShowDone', 'acSort', 'eaEnabled', 'eaToast', 'eaSound', 'eaSoundId', 'eaSoundVol',
        'mgEnabled', 'mgToast',
    ];

    function loadSettings() {
        try {
            const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
            SAVED_KEYS.forEach((key) => {
                if (saved[key] !== undefined && saved[key] !== null) state[key] = saved[key];
            });
            // wartości domyślne / typy
            state.titanTooltips = saved.titanTooltips !== false;
            state.titanWindow = saved.titanWindow !== false;
            state.titanHighlightOwn = saved.titanHighlightOwn !== false;
            state.themeGlass = saved.themeGlass !== false;
            ['ptShWin', 'ptShBtn', 'ptShFrame', 'ptShTips'].forEach((k) => { state[k] = saved[k] !== false; });
            if (!state.ptCustom || typeof state.ptCustom !== 'object') state.ptCustom = {};
            if (!state.mmColors || typeof state.mmColors !== 'object' || Array.isArray(state.mmColors)) state.mmColors = {};
            state.lcPulse = saved.lcPulse !== false;
            state.mgToast = saved.mgToast !== false;
            state.mmShowOthers = saved.mmShowOthers !== false;
            state.mmShowMobs = saved.mmShowMobs !== false;
            state.mmShowNpcs = saved.mmShowNpcs !== false;
            state.mmShowSpawns = saved.mmShowSpawns !== false;
            state.mmFog = saved.mmFog !== false;
            // jednorazowo: respy herosów stały się domyślnie włączone – włącz też u osób, które miały stary domyślny „wyłączony”
            try {
                if (!localStorage.getItem('pa_mm_spawns_default_v2')) {
                    localStorage.setItem('pa_mm_spawns_default_v2', '1');
                    if (saved.mmShowSpawns === false) {
                        state.mmShowSpawns = true;
                        setTimeout(saveSettings, 0);
                    }
                }
            } catch (_) {}
            state.mmChaseAttack = saved.mmChaseAttack !== false;
            state.hugeAutoCloseSeconds = Number(state.hugeAutoCloseSeconds || 0);
            if (!state.buildsCache || typeof state.buildsCache !== 'object') state.buildsCache = {};
            if (!state.buildsProf || typeof state.buildsProf !== 'object') state.buildsProf = {};
            if (!state.buildsHeroCfg || typeof state.buildsHeroCfg !== 'object') state.buildsHeroCfg = {};

            if (saved.collapsedGroups) {
                collapsedGroups.t = Boolean(saved.collapsedGroups.t);
                collapsedGroups.h = Boolean(saved.collapsedGroups.h);
                collapsedGroups.e2 = Boolean(saved.collapsedGroups.e2);
            }
        } catch (_) {}
    }

    function saveSettings() {
        const out = { collapsedGroups };
        SAVED_KEYS.forEach((key) => { out[key] = state[key]; });
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(out));
        } catch (error) {
            console.warn('[darksad-addon] Nie udało się zapisać ustawień', error);
        }
    }

    // CSS starszych modułów (timery, huge message, titan helper)
    const OLD_CSS_TAIL = `
    .tc-header {
      grid-column: 1 / -1;
      width: 100%;
      margin: 4px 0 2px;
      padding: 4px 6px;
      border-radius: 4px;
      background: rgba(250,204,21,0.14);
      border: 1px solid rgba(250,204,21,0.35);
      color: #facc15;
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: .3px;
      cursor: pointer;
      user-select: none;
      box-sizing: border-box;
    }

    .tc-header:hover {
      background: rgba(250,204,21,0.22);
    }

.pa-huge-message.pa-visible {
  display: block;
}


.pa-huge-text {
  color: #FFD84D;
  font-size: 13px;
  line-height: 1.45;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  text-shadow: 0 0 8px rgba(255,216,77,.35);
}

.pa-huge-message {
  position: fixed !important;
  left: 50%;
  top: 120px;
  width: min(520px, calc(100vw - 24px));
  display: none;
  z-index: 2147483647 !important;
  color: #E8ECFF;
  user-select: text;

  background: linear-gradient(180deg, rgba(11,18,36,.96), rgba(11,18,36,.90)) !important;
  border: 1px solid rgba(255,77,90,.28) !important;
  border-radius: 14px !important;
  overflow: visible;
}

.pa-huge-row-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.pa-huge-gear {
  width: 22px;
  height: 22px;
  border: 1px solid rgba(255,77,90,.28);
  border-radius: 7px;
  background: linear-gradient(180deg, #101B34, #0B1224);
  color: #FFD84D;
  cursor: pointer;
  font-size: 12px;
  box-shadow: 0 0 10px rgba(110,140,255,.18);
}

.pa-huge-settings {
  display: none;
  margin-top: 6px;
  padding: 8px;
  border: 1px solid rgba(255,77,90,.28);
  border-radius: 10px;
  background: rgba(7,11,22,.75);
  box-shadow: inset 0 0 10px rgba(0,0,0,.35);
}

.pa-huge-settings.pa-open {
  display: block;
}

.pa-huge-settings label {
  display: block;
  margin: 6px 0 3px;
  font-size: 10px;
  color: #B8C2E6;
}

.pa-huge-settings input {
  width: 100%;
  padding: 5px 6px;
  border: 1px solid rgba(255,77,90,.28);
  border-radius: 7px;
  background: rgba(7,11,22,.65);
  color: #FFD84D;
  font-size: 11px;
  outline: none;
}

.pa-huge-settings button {
  margin-top: 8px;
  width: 100%;
  padding: 6px;
  border: 1px solid rgba(255,77,90,.28);
  border-radius: 8px;
  background: linear-gradient(180deg, #101B34, #0B1224);
  color: #FFD84D;
  cursor: pointer;
  font-weight: 700;
}

.pa-huge-message {
  position: fixed !important;
  left: 50%;
  top: 120px;
  width: min(520px, calc(100vw - 24px));
  display: none;
  z-index: 2147483647 !important;
  color: #E8ECFF;
  user-select: text;
  background: linear-gradient(180deg, rgba(11,18,36,.96), rgba(11,18,36,.90));
  border: 1px solid rgba(255,77,90,.28);
  border-radius: 14px;
  box-shadow: 0 10px 40px rgba(0,0,0,.55), inset 0 0 0 1px rgba(255,77,90,.12);
  overflow: visible;
}

.pa-huge-message.pa-visible {
  display: block;
  background-clip: padding-box;
}

.pa-huge-title {
  padding: 8px 12px;
  border-bottom: 1px solid rgba(255,77,90,.28);
  border-radius: 14px 14px 0 0;
  background: linear-gradient(180deg, rgba(193,18,31,.18), rgba(193,18,31,.05)), linear-gradient(180deg, #101B34, #0B1224);
  color: #E8ECFF;
  font-weight: 700;
  cursor: grab;
  user-select: none;
}

.pa-huge-title:active {
  cursor: grabbing;
}

.pa-huge-content {
  padding: 10px 12px;
  max-height: min(45vh, 360px);
  overflow: auto;
  background: linear-gradient(180deg, #101B34, #0B1224);
  color: #FFD84D;
}

.pa-huge-buttons {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 10px 12px 12px;
  border-top: 1px solid rgba(255,77,90,.28);
  background: linear-gradient(180deg, rgba(7,11,22,.35), rgba(0,0,0,0));
}

.pa-huge-ok {
  all: unset;
  cursor: pointer;
  padding: 7px 11px;
  border-radius: 10px;
  font-weight: 700;
  font-size: 12.5px;
  border: 1px solid rgba(255,77,90,.28);
  box-shadow: 0 2px 10px rgba(0,0,0,.35);
  background: linear-gradient(180deg, #101B34, #0B1224);
  color: #FFD84D;
  text-shadow: 0 0 8px rgba(255,216,77,.35);
}

.pa-huge-ok:hover {
  box-shadow: 0 6px 18px rgba(0,0,0,.55), 0 0 18px rgba(110,140,255,.32);
}

/* === TITAN HELPER === */
.pa-thp-settings label.pa-thp-check {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 6px 0;
  font-size: 11px;
  color: #E8ECFF;
  cursor: pointer;
}

.pa-thp-settings label.pa-thp-check input {
  width: auto;
  margin: 0;
}

.pa-thp-window {
  position: fixed;
  right: 12px;
  top: 120px;
  width: 230px;
  height: auto !important;
  min-width: 150px;
  max-width: 90vw;
  display: none;
  flex-direction: column;
  resize: horizontal;
  box-sizing: border-box;
  z-index: 2147483000;
  font-family: Arial, sans-serif;
  font-size: 11px;
  color: #E8ECFF;
  background: linear-gradient(180deg, rgba(11,18,36,.95), rgba(11,18,36,.88));
  border: 1px solid rgba(255,77,90,.28);
  border-radius: 10px;
  box-shadow: 0 10px 28px rgba(0,0,0,.55);
  overflow: hidden;
}

.pa-thp-window.pa-visible {
  display: flex;
}

.pa-thp-title {
  padding: 5px 8px;
  font-weight: 700;
  font-size: 11px;
  color: #FFD84D;
  text-transform: uppercase;
  background: rgba(255,255,255,.04);
  border-bottom: 1px solid rgba(255,255,255,.08);
  cursor: move;
  user-select: none;
}

.pa-thp-body {
  flex: 0 0 auto;
  padding: 6px 8px 10px;
  overflow: visible;
}

.pa-thp-section {
  margin-top: 6px;
}

.pa-thp-section strong {
  display: block;
  margin-bottom: 2px;
  color: #B8C2E6;
}

.pa-thp-positive { color: #7CFC7C; }
.pa-thp-negative { color: #ff8383; }
.pa-thp-own { color: #FFD84D; font-weight: 700; }
.pa-thp-alert { color: #ff4d5a; font-weight: 700; }
.pa-thp-empty { color: #8a93b5; }

.pa-thp-shout-highlight {
  filter: drop-shadow(0 0 4px #ff4d5a) !important;
}

.pa-thp-si-hp span {
  color: #FFD84D;
}

div[data-chat-message-id],
div[data-chat-message-id] * {
  user-select: text !important;
  -webkit-user-select: text !important;
}

div[data-chat-message-id] a {
  pointer-events: auto !important;
}
`;

    // ------------------------------------------------------------------
    //  MOTYW – kolory wspólne dla wszystkich okienek panelu.
    //  --pa-accent można ustawić ręcznie albo pobrać automatycznie z motywu gry.
    // ------------------------------------------------------------------
    function detectGameAccent() {
        const probes = [
            '.border-window .header-label .text',
            '.c-window .header-label .text',
            '.interface-layer .header-label .text',
        ];
        for (const sel of probes) {
            const el = document.querySelector(sel);
            if (!el) continue;
            const color = getComputedStyle(el).color;
            const m = color && color.match(/\d+(\.\d+)?/g);
            if (!m) continue;
            const [r, g, b] = m.map(Number);
            // pomijamy biały/szary – nic nie mówi o motywie
            if (Math.max(r, g, b) - Math.min(r, g, b) < 25) continue;
            return `rgb(${r}, ${g}, ${b})`;
        }
        return '#e8b04a';
    }

    function applyTheme() {
        const rootStyle = document.documentElement.style;
        // z włączonym motywem gry panel bierze akcent z palety motywu
        rootStyle.setProperty('--pa-accent', state.ptEnabled ? ptTheme.palette().accentHi : detectGameAccent());
    }

    function injectStyles() {
        if (document.getElementById(`${ADDON_ID}-styles`)) return;

        const style = document.createElement('style');
        style.id = `${ADDON_ID}-styles`;
        style.textContent = `
    :root {
      --pa-accent: #e8b04a;
      --pa-bg: rgba(17, 19, 27, .86);
      --pa-bg-solid: #12141c;
      --pa-surface: rgba(255, 255, 255, .045);
      --pa-surface-2: rgba(255, 255, 255, .08);
      --pa-border: rgba(255, 255, 255, .10);
      --pa-border-strong: rgba(255, 255, 255, .18);
      --pa-text: #eceef4;
      --pa-muted: #9aa1b4;
      --pa-ok: #3ecf8e;
      --pa-danger: #ff5d6c;
      --pa-radius: 12px;
      --pa-shadow: 0 18px 50px rgba(0,0,0,.55), 0 2px 6px rgba(0,0,0,.35);
      --pa-font: "Segoe UI", "Inter", Arial, sans-serif;
      --pa-blur: blur(10px) saturate(1.2);
    }
    :root.pa-no-glass { --pa-bg: #12141c; --pa-blur: none; }

    #${ADDON_ID} {
      position: fixed;
      left: 12px;
      bottom: 12px;
      z-index: 10;
      font-family: var(--pa-font);
      color: var(--pa-text);
      user-select: none;
    }

    #${ADDON_ID} *, .pa-modal *, .pa-win *, .pa-berserk-icon { box-sizing: border-box; }

    /* ---------- główny przycisk ---------- */
    .pa-main-button {
      width: 38px;
      height: 38px;
      border: 1px solid var(--pa-border-strong);
      border-radius: 50%;
      background: radial-gradient(circle at 30% 25%, rgba(255,255,255,.14), transparent 60%), var(--pa-bg-solid);
      box-shadow: 0 6px 18px rgba(0,0,0,.45), 0 0 0 2px color-mix(in srgb, var(--pa-accent) 35%, transparent);
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      color: var(--pa-accent);
      transition: transform .15s ease, box-shadow .15s ease;
    }
    .pa-main-button:hover {
      transform: rotate(30deg);
      box-shadow: 0 6px 18px rgba(0,0,0,.45), 0 0 0 2px var(--pa-accent), 0 0 18px color-mix(in srgb, var(--pa-accent) 45%, transparent);
    }
    .pa-main-button svg { width: 20px; height: 20px; }

    /* ---------- switch ---------- */
    .pa-switch {
      position: relative;
      flex: 0 0 auto;
      width: 40px;
      height: 22px;
      border: 1px solid var(--pa-border);
      border-radius: 999px;
      background: rgba(255,255,255,.08);
      cursor: pointer;
      transition: background .18s ease, border-color .18s ease;
      padding: 0;
    }
    .pa-switch::after {
      content: '';
      position: absolute;
      top: 2px;
      left: 2px;
      width: 16px;
      height: 16px;
      border-radius: 50%;
      background: #d7dae3;
      box-shadow: 0 1px 3px rgba(0,0,0,.5);
      transition: transform .18s ease, background .18s ease;
    }
    .pa-switch.pa-active {
      background: color-mix(in srgb, var(--pa-accent) 70%, transparent);
      border-color: var(--pa-accent);
    }
    .pa-switch.pa-active::after { transform: translateX(18px); background: #fff; }

    /* ---------- modal z dodatkami ---------- */
    .pa-modal {
      position: fixed;
      inset: 0;
      z-index: 2147483500;
      display: none;
      align-items: center;
      justify-content: center;
      padding: 16px;
      background: rgba(5, 6, 10, .55);
      backdrop-filter: blur(2px);
      font-family: var(--pa-font);
      color: var(--pa-text);
      user-select: none;
    }
    .pa-modal.pa-open { display: flex; animation: pa-fade .16s ease-out; }
    @keyframes pa-fade { from { opacity: 0; } to { opacity: 1; } }
    @keyframes pa-pop { from { transform: translateY(8px) scale(.985); opacity: 0; } to { transform: none; opacity: 1; } }

    .pa-dialog {
      width: min(820px, 100%);
      max-height: min(86vh, 900px);
      display: flex;
      flex-direction: column;
      border: 1px solid var(--pa-border-strong);
      border-radius: 16px;
      background: var(--pa-bg);
      backdrop-filter: var(--pa-blur);
      box-shadow: var(--pa-shadow), inset 0 1px 0 rgba(255,255,255,.06);
      overflow: hidden;
      animation: pa-pop .18s ease-out;
    }
    .pa-dialog-head {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 14px 16px 12px;
      border-bottom: 1px solid var(--pa-border);
      background: linear-gradient(180deg, color-mix(in srgb, var(--pa-accent) 14%, transparent), transparent);
    }
    .pa-dialog-title { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
    .pa-dialog-title b { font-size: 15px; letter-spacing: .2px; }
    .pa-dialog-title small { font-size: 11px; color: var(--pa-muted); }
    .pa-dialog-head .pa-search {
      margin-left: auto;
      width: min(240px, 40%);
      padding: 7px 10px;
      border: 1px solid var(--pa-border);
      border-radius: 9px;
      background: rgba(0,0,0,.25);
      color: var(--pa-text);
      font: 12px var(--pa-font);
      outline: none;
    }
    .pa-dialog-head .pa-search:focus { border-color: var(--pa-accent); }
    .pa-icon-btn {
      width: 30px;
      height: 30px;
      flex: 0 0 auto;
      border: 1px solid var(--pa-border);
      border-radius: 9px;
      background: var(--pa-surface);
      color: var(--pa-text);
      cursor: pointer;
      font-size: 14px;
      line-height: 1;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .pa-icon-btn:hover { background: var(--pa-surface-2); border-color: var(--pa-border-strong); }
    .pa-icon-btn.pa-on { color: var(--pa-accent); border-color: var(--pa-accent); }

    .pa-dialog-body {
      flex: 1 1 auto;
      min-height: 0;
      padding: 14px 16px 16px;
      overflow-y: auto;
      overscroll-behavior: contain;
      scrollbar-width: thin;
      scrollbar-color: rgba(255,255,255,.2) transparent;
    }
    .pa-section-title {
      margin: 6px 2px 8px;
      font-size: 10.5px;
      font-weight: 700;
      letter-spacing: 1px;
      text-transform: uppercase;
      color: var(--pa-muted);
    }
    .pa-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(330px, 1fr));
      gap: 10px;
      margin-bottom: 14px;
    }
    .pa-card {
      display: flex;
      flex-direction: column;
      border: 1px solid var(--pa-border);
      border-radius: var(--pa-radius);
      background: var(--pa-surface);
      transition: border-color .15s ease, background .15s ease;
    }
    .pa-card:hover { border-color: var(--pa-border-strong); }
    .pa-card.pa-enabled { border-color: color-mix(in srgb, var(--pa-accent) 45%, transparent); background: color-mix(in srgb, var(--pa-accent) 6%, var(--pa-surface)); }
    .pa-card.pa-hidden { display: none; }
    .pa-card-main { display: flex; gap: 11px; padding: 12px; align-items: flex-start; }
    .pa-card-icon {
      width: 34px;
      height: 34px;
      flex: 0 0 auto;
      border-radius: 10px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 17px;
      background: rgba(0,0,0,.28);
      border: 1px solid var(--pa-border);
    }
    .pa-card.pa-enabled .pa-card-icon { border-color: color-mix(in srgb, var(--pa-accent) 55%, transparent); }
    .pa-card-text { flex: 1; min-width: 0; }
    .pa-card-name { display: flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 700; }
    .pa-tag {
      font-size: 9.5px;
      font-weight: 600;
      padding: 1px 6px;
      border-radius: 999px;
      color: var(--pa-muted);
      border: 1px solid var(--pa-border);
      text-transform: uppercase;
      letter-spacing: .4px;
    }
    .pa-tag.pa-new { color: var(--pa-accent); border-color: color-mix(in srgb, var(--pa-accent) 55%, transparent); }
    .pa-card-desc { margin: 4px 0 0; font-size: 11.5px; line-height: 1.45; color: var(--pa-muted); user-select: text; }
    .pa-card-side { display: flex; flex-direction: column; align-items: flex-end; gap: 8px; }
    .pa-gear {
      border: 0;
      background: none;
      color: var(--pa-muted);
      font: 600 11px var(--pa-font);
      cursor: pointer;
      padding: 2px 0;
    }
    .pa-gear:hover, .pa-gear.pa-on { color: var(--pa-accent); }
    .pa-card-settings {
      display: none;
      padding: 10px 12px 12px;
      border-top: 1px dashed var(--pa-border);
      font-size: 11.5px;
    }
    .pa-card-settings.pa-open { display: block; }
    .pa-field { display: flex; flex-direction: column; gap: 4px; margin-bottom: 8px; }
    .pa-field > span, .pa-field-label { font-size: 10.5px; color: var(--pa-muted); }
    .pa-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .pa-row > .pa-field { flex: 1 1 120px; }
    .pa-input, .pa-card-settings input[type="text"], .pa-card-settings input[type="number"], .pa-card-settings select {
      width: 100%;
      padding: 6px 8px;
      border: 1px solid var(--pa-border);
      border-radius: 8px;
      background: rgba(0,0,0,.28);
      color: var(--pa-text);
      font: 12px var(--pa-font);
      outline: none;
    }
    .pa-card-settings input:focus, .pa-card-settings select:focus { border-color: var(--pa-accent); }
    .pa-card-settings input[type="range"] { width: 100%; margin: 4px 0; accent-color: var(--pa-accent); cursor: pointer; }
    .pa-card-settings select option { background: #14161d; color: var(--pa-text); }
    .pa-check { display: flex; align-items: center; gap: 7px; margin: 5px 0; cursor: pointer; color: var(--pa-text); }
    .pa-check input { accent-color: var(--pa-accent); margin: 0; }
    .pa-btn {
      padding: 6px 12px;
      border: 1px solid var(--pa-border-strong);
      border-radius: 8px;
      background: var(--pa-surface-2);
      color: var(--pa-text);
      font: 600 11.5px var(--pa-font);
      cursor: pointer;
    }
    .pa-btn:hover { border-color: var(--pa-accent); color: var(--pa-accent); }
    .pa-btn.pa-primary { background: color-mix(in srgb, var(--pa-accent) 80%, #000); border-color: var(--pa-accent); color: #fff; }
    .pa-btn.pa-primary:hover { filter: brightness(1.1); color: #fff; }
    .pa-sub { margin: 10px 0 4px; font-size: 11px; font-weight: 700; color: var(--pa-text); }
    .pa-hint { margin: 4px 0 0; font-size: 10.5px; color: var(--pa-muted); line-height: 1.4; }
    .pa-split { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    @media (max-width: 520px) { .pa-split { grid-template-columns: 1fr; } .pa-grid { grid-template-columns: 1fr; } }
    .pa-tag.pa-beta { color: #ffb347; border-color: rgba(255,179,71,.55); }
    .pa-section-title.pa-beta-title { color: #ffb347; }
    .pa-section-title.pa-beta-title span { text-transform: none; letter-spacing: 0; font-weight: 500; color: var(--pa-muted); }
    .pa-pt-carousel { display: flex; align-items: stretch; gap: 4px; }
    .pa-pt-track {
      flex: 1 1 auto; min-width: 0; display: flex; gap: 6px; overflow-x: auto; overflow-y: hidden;
      scroll-snap-type: x proximity; padding: 2px 1px 6px;
      scrollbar-width: thin; scrollbar-color: rgba(255,255,255,.2) transparent;
    }
    .pa-pt-track::-webkit-scrollbar { height: 6px; }
    .pa-pt-track::-webkit-scrollbar-thumb { background: rgba(255,255,255,.2); border-radius: 6px; }
    .pa-pt-track .pa-pt-preset { flex: 0 0 86px; scroll-snap-align: start; }
    .pa-pt-arrow {
      flex: 0 0 22px; border: 1px solid var(--pa-border); border-radius: 8px; background: rgba(0,0,0,.22);
      color: var(--pa-text); font: 700 16px var(--pa-font); cursor: pointer; padding: 0;
    }
    .pa-pt-arrow:hover { border-color: var(--pa-accent); color: var(--pa-accent); }
    .pa-pt-preset {
      display: flex; flex-direction: column; align-items: center; gap: 5px;
      padding: 7px 4px; border: 1px solid var(--pa-border); border-radius: 9px;
      background: rgba(0,0,0,.22); color: var(--pa-text); font: 600 11px var(--pa-font); cursor: pointer;
    }
    .pa-pt-preset:hover { border-color: var(--pa-border-strong); }
    .pa-pt-preset.pa-on { border-color: var(--pa-accent); background: color-mix(in srgb, var(--pa-accent) 12%, rgba(0,0,0,.22)); }
    .pa-pt-dots { display: flex; gap: 3px; min-height: 14px; }
    .pa-pt-dots i { width: 14px; height: 14px; border-radius: 50%; border: 1px solid rgba(255,255,255,.25); display: block; }
    .pa-pt-custom { display: none; margin-top: 8px; padding: 8px; border: 1px dashed var(--pa-border); border-radius: 9px; }
    .pa-pt-custom.pa-open { display: block; }
    .pa-pt-colors { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
    .pa-pt-color { display: flex; flex-direction: column; align-items: center; gap: 4px; font-size: 10.5px; color: var(--pa-muted); cursor: pointer; }
    .pa-pt-color input[type="color"] { width: 100%; height: 28px; padding: 0; border: 1px solid var(--pa-border); border-radius: 7px; background: none; cursor: pointer; }
    /* ---------- szansa na łup ---------- */
    .pa-lc-badge {
      position: absolute; left: 50%; top: -15px; transform: translateX(-50%);
      z-index: 50; pointer-events: auto; cursor: default;
      padding: 0 4px; border-radius: 6px; white-space: nowrap;
      font: 700 10px/13px "Segoe UI", Arial, sans-serif; letter-spacing: .2px;
      background: rgba(10,12,18,.88); border: 1px solid rgba(255,255,255,.18);
      text-shadow: 0 1px 1px #000;
    }
    .pa-lc-badge.pa-lc-hi { color: #5be38a; border-color: rgba(91,227,138,.55); }
    .pa-lc-badge.pa-lc-mid { color: #ffd84d; border-color: rgba(255,216,77,.55); }
    .pa-lc-badge.pa-lc-low { color: #ff6b6b; border-color: rgba(255,107,107,.55); }
    .pa-lc-badge.pa-lc-off { color: #8a90a0; }
    .pa-lc-badge:hover { filter: brightness(1.25); box-shadow: 0 0 0 1px currentColor; }
    .pa-lc-tip { min-width: 220px; max-width: 280px; }
    .pa-lc-rows { display: flex; flex-direction: column; gap: 5px; padding: 7px 8px 8px 10px; max-height: 300px; overflow-y: auto; overscroll-behavior: contain; }
    .pa-lc-rows::-webkit-scrollbar { width: 6px; }
    .pa-lc-rows::-webkit-scrollbar-track { background: rgba(255,255,255,.04); border-radius: 6px; margin: 4px 0; }
    .pa-lc-rows::-webkit-scrollbar-thumb { background: color-mix(in srgb, var(--pa-accent) 60%, transparent); border-radius: 6px; }
    .pa-lc-rows::-webkit-scrollbar-thumb:hover { background: var(--pa-accent); }
    .pa-lc-rows::-webkit-scrollbar-button { display: none; height: 0; }
    @supports not selector(::-webkit-scrollbar) { .pa-lc-rows { scrollbar-width: thin; scrollbar-color: color-mix(in srgb, var(--pa-accent) 60%, transparent) transparent; } }
    .pa-lc-row { padding: 5px 7px 6px; border-radius: 7px; border: 1px solid var(--pa-border); background: rgba(255,255,255,.025); }
    .pa-lc-row.pa-lc-me { border-color: color-mix(in srgb, var(--pa-accent) 60%, transparent); background: color-mix(in srgb, var(--pa-accent) 10%, transparent); }
    .pa-lc-row.pa-lc-zero { opacity: .55; }
    .pa-lc-row-top { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
    .pa-lc-row-top b { font-variant-numeric: tabular-nums; font-size: 12px; }
    .pa-lc-nick { font-weight: 700; color: var(--pa-text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .pa-lc-nick em { font-style: normal; font-weight: 600; color: var(--pa-muted); font-size: 10.5px; }
    .pa-lc-row-sub { font-size: 10px; color: var(--pa-muted); margin-top: 1px; }
    .pa-lc-bar { height: 3px; border-radius: 3px; background: rgba(255,255,255,.07); margin-top: 4px; overflow: hidden; }
    .pa-lc-bar i { display: block; height: 100%; border-radius: 3px; transition: width .2s; }
    /* ---------- efekty legendy ---------- */
    @keyframes paLcLegPulse {
      0%, 100% { scale: 1; filter: drop-shadow(0 0 3px rgba(255,190,60,.6)); }
      50% { scale: 1.2; filter: drop-shadow(0 0 10px rgba(255,200,70,1)); }
    }
    @keyframes paLcPulseSoft { 0%, 100% { scale: 1; } 50% { scale: 1.12; } }
    @keyframes paLcThump { 0%, 100% { scale: 1; } 8% { scale: 1.28; } 25% { scale: 1; } }
    @keyframes paLcStormItem { 0%, 100% { scale: 1; filter: drop-shadow(0 0 3px rgba(140,190,255,.7)); } 50% { scale: 1.18; filter: drop-shadow(0 0 10px rgba(190,220,255,1)); } }
    .pa-lc-leg { animation: paLcLegPulse 1.4s ease-in-out infinite; transform-origin: 50% 50%; will-change: scale; z-index: 2; }
    .pa-lc-fx-stars .pa-lc-leg, .pa-lc-fx-runes .pa-lc-leg { animation: paLcPulseSoft 2s ease-in-out infinite; }
    .pa-lc-fx-wave .pa-lc-leg { animation: paLcThump 2.1s cubic-bezier(.2,.6,.3,1) infinite; }
    .pa-lc-fx-storm .pa-lc-leg { animation: paLcStormItem 1.2s ease-in-out infinite; }
    .pa-lc-fx-fire .pa-lc-leg { animation-duration: 1.1s; }

    /* świecąca ramka okna łupów */
    @keyframes paLcWndGlow {
      0%, 100% { box-shadow: 0 0 0 2px rgba(255,170,40,.85), 0 0 18px 6px rgba(255,120,20,.55), 0 0 40px 14px rgba(255,190,60,.30); }
      50% { box-shadow: 0 0 0 3px rgba(255,214,90,1), 0 0 28px 10px rgba(255,140,30,.80), 0 0 70px 24px rgba(255,200,80,.45); }
    }
    @keyframes paLcFireGlow { 0%, 100% { box-shadow: 0 0 0 2px #ff5a1f, 0 0 20px 6px rgba(255,80,20,.6); } 50% { box-shadow: 0 0 0 2px #ffb23c, 0 0 34px 12px rgba(255,120,30,.8); } }
    @keyframes paLcRuneGlow { 0%, 100% { box-shadow: 0 0 0 2px rgba(255,110,40,.7), 0 0 16px 4px rgba(255,90,30,.4); } 50% { box-shadow: 0 0 0 2px rgba(255,170,80,1), 0 0 26px 8px rgba(255,120,40,.7); } }
    @keyframes paLcStormGlow { 0%, 100% { box-shadow: 0 0 0 2px rgba(130,180,255,.8), 0 0 18px 5px rgba(80,140,255,.45); } 50% { box-shadow: 0 0 0 2px rgba(200,225,255,1), 0 0 28px 9px rgba(110,170,255,.7); } }
    @keyframes paLcHit { 0% { translate: 0 0; } 25% { translate: -2px 1px; } 50% { translate: 2px -1px; } 75% { translate: -1px 0; } 100% { translate: 0 0; } }
    .loot-wnd.pa-lc-legwnd { animation: paLcWndGlow 1.4s ease-in-out infinite; border-radius: 8px; }
    .loot-wnd.pa-lc-fx-fire { animation: paLcFireGlow 1.1s ease-in-out infinite; }
    .loot-wnd.pa-lc-fx-stars { animation: none; box-shadow: 0 0 0 2px rgba(255,214,120,.8), 0 0 26px 6px rgba(255,190,80,.35); }
    .loot-wnd.pa-lc-fx-wave { animation-duration: 2.1s; }
    .loot-wnd.pa-lc-fx-runes { animation: paLcRuneGlow 2.4s ease-in-out infinite; }
    .loot-wnd.pa-lc-fx-shine { animation: none; }
    .loot-wnd.pa-lc-fx-spot { animation-duration: 1.6s; }
    .loot-wnd.pa-lc-fx-storm { animation: paLcStormGlow 2.4s ease-in-out infinite; }
    .loot-wnd.pa-lc-fx-storm.pa-lc-hit { animation: paLcStormGlow 2.4s ease-in-out infinite, paLcHit .3s ease-out; }

    /* warstwy efektów: środek = środek okna, rozmiar okna w --w / --h */
    .pa-lc-fxb, .pa-lc-fxf { position: absolute; width: 0; height: 0; pointer-events: none; }
    .pa-lc-fxb > *, .pa-lc-fxf > * { pointer-events: none; }
    .pa-lc-fxf { width: var(--w, 0px); height: var(--h, 0px); margin-left: calc(var(--w, 0px) / -2); margin-top: calc(var(--h, 0px) / -2); }
    @keyframes paLcSpin { to { transform: rotate(360deg); } }
    @keyframes paLcFadeIn { from { opacity: 0; } }

    /* 1. promienie */
    .pa-lc-rays-spin, .pa-lc-rays-glow { position: absolute; left: 50%; top: 50%; border-radius: 50%; }
    .pa-lc-rays-spin {
      width: 900px; height: 900px; margin: -450px 0 0 -450px;
      background: repeating-conic-gradient(from 0deg, rgba(255,205,90,.55) 0deg 7deg, rgba(255,205,90,0) 7deg 20deg);
      -webkit-mask: radial-gradient(circle, #000 12%, rgba(0,0,0,.6) 32%, transparent 62%);
      mask: radial-gradient(circle, #000 12%, rgba(0,0,0,.6) 32%, transparent 62%);
      animation: paLcSpin 22s linear infinite, paLcFadeIn .2s ease-out;
    }
    .pa-lc-rays-glow {
      width: 520px; height: 520px; margin: -260px 0 0 -260px;
      background: radial-gradient(circle, rgba(255,215,110,.55) 0%, rgba(255,150,40,.25) 35%, transparent 70%);
      animation: paLcGlowPulse 1.4s ease-in-out infinite, paLcFadeIn .2s ease-out;
    }
    @keyframes paLcGlowPulse { 0%, 100% { opacity: .75; scale: 1; } 50% { opacity: 1; scale: 1.08; } }

    /* 2. płomienie – na całe okno gry */
    .pa-lc-screen { position: absolute; left: calc(var(--sx, 0px) - var(--vx, 50vw)); top: calc(var(--sy, 0px) - var(--vy, 50vh)); width: var(--sw, 100vw); height: var(--sh, 100vh); overflow: hidden; }
    .pa-lc-tscreen { animation: paLcFadeIn .5s ease-out both; }
    .pa-lc-cv { position: absolute; left: 0; top: 0; display: block; pointer-events: none; }
    @keyframes paLcTitanGlow {
      0%, 100% { box-shadow: 0 0 0 2px var(--pa-lc-edge, #ffb000), 0 0 18px 5px color-mix(in srgb, var(--pa-lc-edge, #ffb000) 55%, transparent); }
      50% { box-shadow: 0 0 0 3px var(--pa-lc-edge, #ffb000), 0 0 32px 11px color-mix(in srgb, var(--pa-lc-edge, #ffb000) 75%, transparent); }
    }
    .loot-wnd.pa-lc-fx-titan { animation: paLcTitanGlow 1.6s ease-in-out infinite; }
    .pa-lc-fire-screen { animation: paLcFadeIn .6s ease-out both; }
    .pa-lc-fire-vig {
      position: absolute; inset: 0;
      background: radial-gradient(ellipse 75% 70% at 50% 45%, transparent 55%, rgba(255,70,10,.18) 75%, rgba(255,40,0,.38) 100%),
                  linear-gradient(0deg, rgba(255,90,20,.35), transparent 32%);
      animation: paLcVig 1.6s ease-in-out infinite;
    }
    @keyframes paLcVig { 0%, 100% { opacity: .8; } 50% { opacity: 1; } }
    .pa-lc-fire-row { position: absolute; left: -4%; right: -4%; bottom: -5vh; height: 32vh; filter: blur(9px); opacity: .7; mix-blend-mode: screen; }
    .pa-lc-fire-row span {
      position: absolute; bottom: 0; width: 8vw; height: var(--fh, 100%); margin-left: -4vw; border-radius: 50% 50% 35% 35%;
      background: radial-gradient(ellipse at 50% 90%, #fff3a0 0%, #ffb23c 25%, #ff5a1f 55%, rgba(255,40,0,0) 72%);
      transform-origin: 50% 100%; scale: var(--fs); animation: paLcFlame 1.2s ease-in-out infinite;
    }
    @keyframes paLcFlame { 0%, 100% { transform: scaleY(1) skewX(0deg); } 25% { transform: scaleY(1.15) skewX(4deg); } 50% { transform: scaleY(.88) skewX(-3deg); } 75% { transform: scaleY(1.08) skewX(2deg); } }
    .pa-lc-ember { position: absolute; bottom: 4vh; width: 4px; height: 4px; border-radius: 50%; background: #ffcf5a; box-shadow: 0 0 6px 2px #ff7a1a; opacity: 0; animation: paLcEmber 4s linear infinite; }
    @keyframes paLcEmber { 0% { transform: translate(0,0); opacity: 0; } 10% { opacity: 1; } 80% { opacity: .8; } 100% { transform: translate(var(--dx, 10px), var(--dy, -40vh)); opacity: 0; } }

    /* 3. gwiezdny pył */
    .pa-lc-spark {
      position: absolute; width: 12px; height: 12px; margin: -6px 0 0 -6px; background: #fff6cf; opacity: 0;
      clip-path: polygon(50% 0, 60% 40%, 100% 50%, 60% 60%, 50% 100%, 40% 60%, 0 50%, 40% 40%);
      filter: drop-shadow(0 0 5px #ffd75a); animation: paLcTwinkle 1.8s ease-in-out infinite;
    }
    @keyframes paLcTwinkle { 0%, 100% { opacity: 0; transform: scale(.3) rotate(0deg); } 50% { opacity: 1; transform: scale(1) rotate(45deg); } }
    .pa-lc-orbit { position: absolute; left: 50%; top: 50%; width: 56px; height: 56px; margin: -28px 0 0 -28px; animation: paLcSpin 3.2s linear infinite; pointer-events: none; z-index: 4; }
    .pa-lc-orbit b {
      position: absolute; left: 50%; top: -4px; width: 8px; height: 8px; margin-left: -4px; background: #fff6cf;
      clip-path: polygon(50% 0, 62% 38%, 100% 50%, 62% 62%, 50% 100%, 38% 62%, 0 50%, 38% 38%); filter: drop-shadow(0 0 4px #ffd75a);
    }
    .pa-lc-orbit b + b { top: auto; bottom: -4px; transform: scale(.7); }

    /* 4. fala uderzeniowa */
    .pa-lc-ring {
      position: absolute; left: -22px; top: -22px; width: 44px; height: 44px; border-radius: 50%; opacity: 0;
      border: 3px solid rgba(255,190,60,.9); box-shadow: 0 0 14px rgba(255,150,40,.8), inset 0 0 10px rgba(255,150,40,.6);
      animation: paLcWave 2.1s cubic-bezier(.2,.6,.3,1) infinite;
    }
    @keyframes paLcWave { 0% { transform: scale(.6); opacity: .95; } 100% { transform: scale(7); opacity: 0; } }
    .pa-lc-flash { position: absolute; inset: -40%; background: radial-gradient(circle, rgba(255,230,150,.75), transparent 60%); opacity: 0; animation: paLcFlashOnce .9s ease-out 1 both; }
    @keyframes paLcFlashOnce { 0% { opacity: 1; } 100% { opacity: 0; } }

    /* 5. krąg runiczny */
    /* krąg runiczny na całe okno gry: duże, prześwitujące kręgi wyśrodkowane na oknie łupów */
    .pa-lc-rune { position: absolute; width: 125vmax; height: 125vmax; left: -62.5vmax; top: -62.5vmax; opacity: .38; animation: paLcSpin 60s linear infinite, paLcRuneIn .8s ease-out; }
    .pa-lc-rune.pa-lc-rune-rev { width: 80vmax; height: 80vmax; left: -40vmax; top: -40vmax; opacity: .5; animation-direction: reverse, normal; animation-duration: 40s, .8s; }
    .pa-lc-rune.pa-lc-rune-near { width: calc(var(--d) * 1.5); height: calc(var(--d) * 1.5); left: calc(var(--d) * -.75); top: calc(var(--d) * -.75); opacity: .85; animation-duration: 24s, .8s; }
    @keyframes paLcRuneIn { from { opacity: 0; scale: .85; } }
    .pa-lc-rune { will-change: transform; }
    .pa-lc-rune svg { width: 100%; height: 100%; overflow: visible; }
    .pa-lc-rune.pa-lc-rune-near svg { filter: drop-shadow(0 0 6px rgba(255,120,40,.85)); }

    /* 6. błysk i biegnąca ramka */
    .pa-lc-frame {
      position: absolute; width: calc(var(--w) + 12px); height: calc(var(--h) + 12px);
      left: calc(var(--w) / -2 - 6px); top: calc(var(--h) / -2 - 6px); border-radius: 12px; overflow: hidden;
    }
    .pa-lc-frame::before { content: ""; position: absolute; inset: -60%; background: conic-gradient(from 0deg, transparent 0 60%, #ffcf5a 75%, #ff5a1f 85%, transparent 100%); animation: paLcSpin 2.4s linear infinite; }
    .pa-lc-sweep { position: absolute; inset: 0; border-radius: inherit; overflow: hidden; pointer-events: none; z-index: 50; }
    .pa-lc-sweep::after { content: ""; position: absolute; inset: 0; background: linear-gradient(105deg, transparent 35%, rgba(255,240,190,.45) 48%, transparent 60%); transform: translateX(-120%); animation: paLcSweep 2.6s ease-in-out infinite; }
    @keyframes paLcSweep { 0%, 15% { transform: translateX(-120%); } 55%, 100% { transform: translateX(120%); } }

    /* 7. reflektor */
    .pa-lc-dim { position: absolute; width: 4000px; height: 4000px; left: -2000px; top: -2000px; background: radial-gradient(circle at 50% 50%, transparent 0 calc(var(--s) * .6), rgba(0,0,0,.6) calc(var(--s) * 1.1)); animation: paLcFadeIn .8s ease-out both; }
    .pa-lc-beam {
      position: absolute; width: calc(var(--w) * 1.25); left: calc(var(--w) * -.625); top: calc(var(--h) / -2 - 170px); height: calc(var(--h) + 170px);
      background: linear-gradient(180deg, rgba(255,226,150,.5), rgba(255,226,150,0)); clip-path: polygon(40% 0, 60% 0, 100% 100%, 0 100%);
      filter: blur(2px); animation: paLcBeam 3s ease-in-out infinite;
    }
    @keyframes paLcBeam { 0%, 100% { opacity: .7; } 50% { opacity: 1; } }

    /* 8. burza */
    .pa-lc-sky { position: absolute; width: calc(var(--s) * 3); height: calc(var(--s) * 2.4); left: calc(var(--s) * -1.5); top: calc(var(--s) * -1.5); background: radial-gradient(ellipse at 50% 30%, rgba(40,60,120,.55), rgba(5,8,20,.5) 55%, transparent 72%); animation: paLcFadeIn .5s ease-out both; }
    .pa-lc-bolts { position: absolute; left: -400px; top: -350px; width: 800px; height: 700px; overflow: visible; }
    .pa-lc-bolts path { fill: none; stroke-linecap: round; stroke-linejoin: round; }
    .pa-lc-bglow { stroke: rgba(140,190,255,.55); stroke-width: 7; filter: blur(3px); }
    .pa-lc-bcore { stroke: #f4f8ff; stroke-width: 2; }
    .pa-lc-bolts g { animation: paLcBolt .45s ease-out both; }
    @keyframes paLcBolt { 0% { opacity: 1; } 30% { opacity: .35; } 45% { opacity: 1; } 100% { opacity: 0; } }
    .pa-lc-zap { position: absolute; inset: 0; border-radius: 8px; background: rgba(200,225,255,.35); opacity: 0; }
    .pa-lc-zap.pa-on { animation: paLcFlashOnce .35s ease-out; }

    /* testowe okno łupów */
    #pa-lc-testbox { position: fixed; inset: 0; z-index: 2147483600; pointer-events: none; }
    #pa-lc-testbox .pa-lc-test {
      position: absolute; left: calc(50% - 90px); top: calc(45% - 80px); width: 180px; border-radius: 8px;
      background: linear-gradient(180deg, #3b2717, #24170e); border: 2px solid #6b4a2a; color: #f3e6d2; font: 12px "Segoe UI", Arial, sans-serif;
    }
    #pa-lc-testbox .pa-lc-test-head { text-align: center; font-weight: 700; padding: 4px 0 3px; border-bottom: 1px solid rgba(255,255,255,.08); }
    #pa-lc-testbox .loot-window { display: flex; justify-content: center; padding: 26px 0 10px; }
    #pa-lc-testbox .loot-item-wrapper { display: flex; flex-direction: column; align-items: center; gap: 6px; }
    #pa-lc-testbox .pa-lc-test-slot { position: relative; width: 44px; height: 44px; border-radius: 4px; background: #15100b; border: 1px solid #6b4a2a; display: grid; place-items: center; }
    #pa-lc-testbox .pa-lc-test-item { width: 34px; height: 34px; border-radius: 3px; background: radial-gradient(circle at 50% 38%, #ffe7a0 0 14%, transparent 15%), linear-gradient(160deg, #c9772a 0%, #7a2c0e 60%, #3d1206 100%); box-shadow: 0 0 0 1px #ff3b3b inset; }
    #pa-lc-testbox .pa-lc-test-foot { text-align: center; padding: 5px 8px; border-top: 1px solid rgba(255,255,255,.08); color: #b39f86; font-size: 11px; }

    /* wybór efektu w ustawieniach */
    .pa-lcfx-carousel { display: flex; align-items: stretch; gap: 4px; }
    .pa-lcfx-carousel.pa-off, .pa-lcscope.pa-off { opacity: .4; pointer-events: none; }
    .pa-lcscope { display: inline-flex; border: 1px solid var(--pa-border-strong); border-radius: 8px; overflow: hidden; margin-bottom: 4px; }
    .pa-lcscope button { border: 0; background: transparent; color: var(--pa-muted); font: 600 11px var(--pa-font); padding: 5px 12px; cursor: pointer; }
    .pa-lcscope button + button { border-left: 1px solid var(--pa-border); }
    .pa-lcscope button:hover { color: var(--pa-text); }
    .pa-lcscope button.pa-on { background: color-mix(in srgb, var(--pa-accent) 70%, #000); color: #fff; }
    .pa-lcfx-thumb.pa-lcfx-titan { background: radial-gradient(circle at 50% 50%, #161922 32%, color-mix(in srgb, var(--tc) 55%, #000) 100%); }
    .pa-lcfx-titan i { left: 32px; top: 18px; width: 16px; height: 16px; border-radius: 50%; border: 2px solid var(--te); box-shadow: 0 0 6px var(--tc); animation: paLcThumbWave 2s ease-out infinite; }
    .pa-lcfx-titan i + i { animation-delay: 1s; }
    .pa-lcfx-titan b { position: absolute; inset: 0; box-shadow: inset 0 0 14px 2px var(--tc); border-radius: 6px; animation: paLcBeam 1.6s ease-in-out infinite; }
    .pa-lcfx-track { flex: 1 1 auto; min-width: 0; display: flex; gap: 6px; overflow-x: auto; overflow-y: hidden; scroll-snap-type: x proximity; padding: 2px 1px 6px; scrollbar-width: thin; scrollbar-color: rgba(255,255,255,.2) transparent; }
    .pa-lcfx-track::-webkit-scrollbar { height: 6px; }
    .pa-lcfx-track::-webkit-scrollbar-thumb { background: rgba(255,255,255,.2); border-radius: 6px; }
    .pa-lcfx {
      flex: 0 0 92px; scroll-snap-align: start; display: flex; flex-direction: column; align-items: center; gap: 5px;
      padding: 5px 4px 6px; border: 1px solid var(--pa-border); border-radius: 9px; background: rgba(0,0,0,.22);
      color: var(--pa-text); font: 600 10.5px var(--pa-font); cursor: pointer; text-align: center;
    }
    .pa-lcfx:hover { border-color: var(--pa-border-strong); }
    .pa-lcfx.pa-on { border-color: var(--pa-accent); background: color-mix(in srgb, var(--pa-accent) 12%, rgba(0,0,0,.22)); }
    .pa-lcfx-thumb { position: relative; width: 80px; height: 52px; border-radius: 6px; overflow: hidden; background: repeating-linear-gradient(45deg, #2b3a1f 0 8px, #263419 8px 16px); }
    .pa-lcfx-thumb::after { content: ""; position: absolute; left: 30px; top: 15px; width: 20px; height: 22px; border-radius: 3px; background: linear-gradient(#3b2717, #24170e); box-shadow: 0 0 0 1px #c98a3a, 0 0 8px 2px rgba(255,170,40,.6); z-index: 2; }
    .pa-lcfx-thumb i { position: absolute; display: block; pointer-events: none; }
    .pa-lcfx-rays i { inset: -40px; background: repeating-conic-gradient(rgba(255,205,90,.6) 0 8deg, transparent 8deg 22deg); -webkit-mask: radial-gradient(circle, #000 10%, transparent 45%); mask: radial-gradient(circle, #000 10%, transparent 45%); animation: paLcSpin 10s linear infinite; }
    .pa-lcfx-fire i { left: 18px; right: 18px; bottom: 6px; height: 40px; border-radius: 50% 50% 40% 40%; background: radial-gradient(ellipse at 50% 85%, #fff3a0, #ffb23c 30%, #ff5a1f 60%, transparent 75%); filter: blur(3px); transform-origin: 50% 100%; animation: paLcFlame 1s ease-in-out infinite; }
    .pa-lcfx-stars i { width: 7px; height: 7px; background: #fff6cf; clip-path: polygon(50% 0, 60% 40%, 100% 50%, 60% 60%, 50% 100%, 40% 60%, 0 50%, 40% 40%); animation: paLcTwinkle 1.6s ease-in-out infinite; }
    .pa-lcfx-stars i:nth-child(1) { left: 14px; top: 8px; } .pa-lcfx-stars i:nth-child(2) { left: 60px; top: 10px; animation-delay: .5s; } .pa-lcfx-stars i:nth-child(3) { left: 18px; top: 38px; animation-delay: 1s; } .pa-lcfx-stars i:nth-child(4) { left: 58px; top: 36px; animation-delay: .3s; }
    .pa-lcfx-wave i { left: 32px; top: 18px; width: 16px; height: 16px; border-radius: 50%; border: 2px solid rgba(255,190,60,.9); animation: paLcThumbWave 1.8s ease-out infinite; }
    .pa-lcfx-wave i + i { animation-delay: .9s; }
    @keyframes paLcThumbWave { 0% { transform: scale(.5); opacity: 1; } 100% { transform: scale(4.5); opacity: 0; } }
    .pa-lcfx-runes i { left: 14px; top: 0; width: 52px; height: 52px; border-radius: 50%; border: 1.5px dashed #ff8a3a; box-shadow: 0 0 6px rgba(255,120,40,.8); animation: paLcSpin 8s linear infinite; }
    .pa-lcfx-shine i { left: 27px; top: 12px; width: 26px; height: 28px; border-radius: 5px; overflow: hidden; z-index: 3; }
    .pa-lcfx-shine i::before { content: ""; position: absolute; inset: -80%; background: conic-gradient(transparent 0 60%, #ffcf5a 75%, #ff5a1f 85%, transparent 100%); animation: paLcSpin 1.6s linear infinite; }
    .pa-lcfx-shine i::after { content: ""; position: absolute; inset: 3px; border-radius: 3px; background: linear-gradient(#3b2717, #24170e); }
    .pa-lcfx-spot { background: #0c0f08; }
    .pa-lcfx-spot i { left: 24px; top: -4px; width: 32px; height: 44px; background: linear-gradient(rgba(255,226,150,.6), transparent); clip-path: polygon(40% 0, 60% 0, 100% 100%, 0 100%); animation: paLcBeam 2s ease-in-out infinite; }
    .pa-lcfx-storm { background: radial-gradient(ellipse at 50% 0, #2a3a6a, #0a0d18 70%); }
    .pa-lcfx-storm i { left: 36px; top: 0; width: 12px; height: 16px; background: #f4f8ff; clip-path: polygon(40% 0, 100% 0, 60% 45%, 100% 45%, 20% 100%, 45% 55%, 0 55%); filter: drop-shadow(0 0 3px #9cc4ff); animation: paLcThumbBolt 1.4s steps(1) infinite; }
    @keyframes paLcThumbBolt { 0%, 60%, 100% { opacity: 0; } 62%, 70% { opacity: 1; } 66% { opacity: .3; } }
    @media (prefers-reduced-motion: reduce) {
      .pa-lc-fxb *, .pa-lc-fxf *, .pa-lcfx-thumb i, .pa-lc-leg, .loot-wnd.pa-lc-legwnd { animation-duration: .01ms !important; animation-iteration-count: 1 !important; }
    }
    .pa-empty-search { display: none; padding: 30px 0; text-align: center; color: var(--pa-muted); font-size: 12px; }
    .pa-coffee-footer { flex: 0 0 auto; display: flex; justify-content: center; padding: 10px 16px; border-top: 1px solid var(--pa-border); background: rgba(0,0,0,.18); }
    .pa-coffee-btn { display: inline-flex; align-items: center; gap: 6px; padding: 7px 16px; border-radius: 999px; background: var(--pa-accent); color: #1a1408 !important; font: 600 12px var(--pa-font); text-decoration: none !important; box-shadow: 0 2px 8px rgba(0,0,0,.35); transition: transform .15s, filter .15s; }
    .pa-coffee-btn:hover { transform: translateY(-1px); filter: brightness(1.08); }

    /* ---------- toast ---------- */
    .pa-toast {
      position: fixed;
      left: 50%;
      bottom: 64px;
      transform: translateX(-50%) translateY(10px);
      max-width: min(420px, calc(100vw - 32px));
      padding: 9px 14px;
      border-radius: 10px;
      background: var(--pa-bg);
      backdrop-filter: var(--pa-blur);
      border: 1px solid var(--pa-border-strong);
      border-left: 3px solid var(--pa-accent);
      color: var(--pa-text);
      font: 12px var(--pa-font);
      box-shadow: var(--pa-shadow);
      opacity: 0;
      pointer-events: none;
      transition: opacity .18s ease, transform .18s ease;
      z-index: 2147483600;
    }
    .pa-toast.pa-visible { opacity: 1; transform: translateX(-50%); }

    /* ---------- notyfikator ---------- */
    .pa-notifier {
      position: fixed;
      left: 60px;
      bottom: 12px;
      padding: 6px;
      border: 1px solid var(--pa-border-strong);
      border-radius: 12px;
      background: var(--pa-bg);
      backdrop-filter: var(--pa-blur);
      box-shadow: var(--pa-shadow);
      display: none;
      gap: 6px;
      cursor: move;
      z-index: 1;
    }
    .pa-notifier.pa-visible { display: flex; }
    .pa-notify-button {
      min-width: 58px;
      height: 32px;
      padding: 0 10px;
      border: 1px solid var(--pa-border);
      border-radius: 8px;
      background: var(--pa-surface);
      color: #fff;
      cursor: pointer;
      font: 700 11.5px var(--pa-font);
      transition: background .15s ease, border-color .15s ease;
    }
    .pa-notify-button.pa-go { color: #86efac; }
    .pa-notify-button.pa-go:hover { background: rgba(62,207,142,.16); border-color: rgba(62,207,142,.55); }
    .pa-notify-button.pa-no-go { color: #fca5a5; }
    .pa-notify-button.pa-no-go:hover { background: rgba(255,93,108,.14); border-color: rgba(255,93,108,.5); }

    /* ---------- wspólne okienko (.pa-win) ---------- */
    .pa-win {
      position: fixed;
      display: none;
      flex-direction: column;
      min-width: 150px;
      border: 1px solid var(--pa-border-strong);
      border-radius: 12px;
      background: var(--pa-bg);
      backdrop-filter: var(--pa-blur);
      box-shadow: var(--pa-shadow);
      font: 12px var(--pa-font);
      color: var(--pa-text);
      z-index: 400;
      overflow: hidden;
    }
    .pa-win.pa-visible { display: flex; }
    .pa-win-head {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 6px 8px 6px 10px;
      border-bottom: 1px solid var(--pa-border);
      background: linear-gradient(180deg, color-mix(in srgb, var(--pa-accent) 16%, transparent), transparent);
      cursor: move;
      user-select: none;
    }
    .pa-win-head b { flex: 1; font-size: 11px; letter-spacing: .6px; text-transform: uppercase; color: var(--pa-accent); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .pa-win-head .pa-icon-btn { width: 22px; height: 22px; border-radius: 6px; font-size: 11px; }
    .pa-win-body { flex: 1; min-height: 0; padding: 8px 8px 12px; overflow: auto; scrollbar-width: thin; }
    .pa-win .pa-win-grip { border-bottom-right-radius: 11px; }

    /* ---------- zmieniacz zestawów ---------- */
    .pa-builds-win { min-width: 0; z-index: 10; }
    .pa-builds-win .pa-win-head { padding: 2px 3px 2px 7px; gap: 3px; }
    .pa-builds-win .pa-win-head b { font-size: 9.5px; letter-spacing: .5px; }
    .pa-builds-win .pa-win-head .pa-icon-btn { width: 16px; height: 16px; font-size: 9px; border-radius: 4px; }
    .pa-builds-win .pa-win-body { padding: 6px; display: flex; flex-direction: column; }
    .pa-builds-grid { display: grid; gap: 4px; --pa-bfs: 10px; }
    .pa-build {
      position: relative;
      display: flex;
      align-items: center;
      gap: .45em;
      min-width: 0;
      height: 100%;
      padding: 0 .5em 0 .25em;
      border: 1px solid var(--pa-border);
      border-radius: 6px;
      background: var(--pa-surface);
      color: var(--pa-text);
      font: 600 var(--pa-bfs) var(--pa-font);
      text-align: left;
      cursor: pointer;
      overflow: hidden;
      transition: border-color .15s ease, background .15s ease;
    }
    .pa-build:hover { border-color: var(--pa-border-strong); background: var(--pa-surface-2); }
    .pa-build .pa-build-no {
      flex: 0 0 auto;
      min-width: 1.45em;
      height: 1.45em;
      border-radius: 4px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: .9em;
      background: rgba(0,0,0,.35);
      color: var(--pa-muted);
    }
    .pa-build .pa-build-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .pa-build.pa-current { border-color: var(--pa-accent); background: color-mix(in srgb, var(--pa-accent) 16%, transparent); }
    .pa-build.pa-current .pa-build-no { background: var(--pa-accent); color: #111; }
    .pa-build.pa-pending { border-color: #f5c451; animation: pa-pulse 1.1s ease-in-out infinite; }
    @keyframes pa-pulse { 0%,100% { box-shadow: 0 0 0 0 rgba(245,196,81,.0); } 50% { box-shadow: 0 0 0 2px rgba(245,196,81,.35); } }
    .pa-builds-compact .pa-build { padding: 0; justify-content: center; }
    .pa-builds-compact .pa-build .pa-build-no { background: none; min-width: 0; }
    .pa-builds-compact .pa-build.pa-current .pa-build-no { background: none; color: var(--pa-accent); }
    .pa-builds-compact .pa-build .pa-build-name { display: none; }
    .pa-builds-status { margin-top: 4px; font-size: 9.5px; color: var(--pa-muted); }
    .pa-builds-status:empty { display: none; }
    .pa-builds-status { white-space: pre-line; }
    .pa-build .pa-build-prof {
      flex: 0 0 auto;
      padding: 0 .3em;
      border-radius: 3px;
      font-size: .8em;
      background: rgba(255,255,255,.12);
      color: var(--pa-text);
    }
    .pa-builds-compact .pa-build .pa-build-prof { display: none; }
    .pa-builds-win .pa-win-head .pa-b-ai { width: auto; padding: 0 4px; font-weight: 700; font-size: 8.5px; }
    .pa-bprof-grid { display: flex; flex-direction: column; gap: 5px; margin-bottom: 8px; }
    .pa-bprof-row {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 5px 6px 5px 9px;
      border: 1px solid var(--pa-border);
      border-radius: 8px;
      background: rgba(0,0,0,.28);
    }
    .pa-bprof-name { flex: 1; min-width: 0; font-size: 11.5px; font-weight: 600; color: var(--pa-text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .pa-bprof-chips { display: flex; flex-wrap: wrap; gap: 3px; justify-content: flex-end; }
    .pa-chip {
      min-width: 34px;
      padding: 3px 6px;
      border: 1px solid rgba(255,255,255,.14);
      border-radius: 6px;
      background: #1a1c25;
      color: #c9cdd8;
      font: 600 10.5px var(--pa-font);
      cursor: pointer;
    }
    .pa-chip:hover { border-color: var(--pa-border-strong); color: #fff; }
    .pa-chip.pa-on { background: color-mix(in srgb, var(--pa-accent) 75%, #000); border-color: var(--pa-accent); color: #fff; }
    .pa-chip.pa-chip-kolos { margin-left: 4px; border-style: dashed; }
    .pa-chip.pa-chip-kolos.pa-on { background: linear-gradient(180deg, #8fa31c, #5d6b0f); border-color: #b6d22a; border-style: solid; color: #fff; }
    .pa-builds-status.pa-warn { color: #f5c451; }
    .pa-builds-empty { padding: 4px 2px; color: var(--pa-muted); font-size: 10.5px; line-height: 1.4; max-width: 200px; }

    /* ---------- Nowa mapa ---------- */
    .pa-mm {
      position: absolute;
      display: none;
      z-index: 13;
      font-family: var(--pa-font);
      color: var(--pa-text);
      user-select: none;
    }
    .pa-mm.pa-mm-fixed { position: fixed; z-index: 2147483400; }
    /* mapa + lista graczy w jednym panelu, z rozmyciem tła */
    .pa-mm.pa-visible {
      display: flex;
      align-items: stretch;
      animation: pa-pop .16s ease-out;
      border: 1px solid var(--pa-border-strong);
      border-radius: 14px;
      background: rgba(14, 16, 23, .72);
      backdrop-filter: blur(14px) saturate(1.25);
      -webkit-backdrop-filter: blur(14px) saturate(1.25);
      box-shadow: var(--pa-shadow), inset 0 1px 0 rgba(255,255,255,.06);
      overflow: hidden;
    }
    .pa-mm-col { flex: 0 0 auto; padding: 6px; align-self: flex-start; }
    .pa-mm-side { align-self: flex-start; box-sizing: border-box; }
    .pa-mm-side {
      display: none;
      flex-direction: column;
      gap: 6px;
      width: 240px;
      padding: 10px;
      overflow-y: auto;
      overscroll-behavior: contain;
      border-left: 1px solid var(--pa-border);
      background: rgba(255,255,255,.02);
    }
    .pa-mm-side.pa-visible { display: flex; }
    /* ładny pasek przewijania w panelu bocznym */
    .pa-mm-side::-webkit-scrollbar { width: 8px; }
    .pa-mm-side::-webkit-scrollbar-track { background: transparent; margin: 6px 0; }
    .pa-mm-side::-webkit-scrollbar-thumb {
      background: color-mix(in srgb, var(--pa-accent) 45%, transparent);
      border-radius: 8px;
      border: 2px solid transparent;
      background-clip: padding-box;
    }
    .pa-mm-side:hover::-webkit-scrollbar-thumb { background-color: color-mix(in srgb, var(--pa-accent) 70%, transparent); }
    .pa-mm-side::-webkit-scrollbar-thumb:hover { background-color: var(--pa-accent); border-width: 1px; }
    .pa-mm-side::-webkit-scrollbar-thumb:active { background-color: var(--pa-accent); border-width: 1px; }
    .pa-mm-side::-webkit-scrollbar-button { display: none; height: 0; }
    .pa-mm-side::-webkit-scrollbar-corner { background: transparent; }
    @supports not selector(::-webkit-scrollbar) {
      .pa-mm-side { scrollbar-width: thin; scrollbar-color: color-mix(in srgb, var(--pa-accent) 55%, transparent) transparent; }
    }
    .pa-mm-stip {
      max-width: 280px; min-width: 190px; padding: 0; overflow: hidden;
      border-radius: 10px; font: 11.5px/1.35 var(--pa-font);
      box-shadow: 0 12px 32px rgba(0,0,0,.55), 0 0 0 1px rgba(255,255,255,.04) inset;
      opacity: 0; transform: translateX(-4px); transition: opacity .08s ease, transform .08s ease;
    }
    .pa-mm-stip.pa-show { opacity: 1; transform: none; }
    .pa-mm-stip.pa-left { transform: translateX(4px); }
    .pa-mm-stip.pa-left.pa-show { transform: none; }
    .pa-st-head { display: flex; align-items: center; gap: 8px; padding: 8px 10px 7px; border-left: 3px solid var(--st-c, var(--pa-accent)); background: linear-gradient(90deg, color-mix(in srgb, var(--st-c, var(--pa-accent)) 18%, transparent), transparent 85%); }
    .pa-st-dot { flex: 0 0 auto; width: 10px; height: 10px; border-radius: 50%; background: var(--st-c); box-shadow: 0 0 0 1px #000, 0 0 8px var(--st-c); }
    .pa-st-name { font-weight: 700; font-size: 12.5px; color: var(--pa-text); word-break: break-word; }
    .pa-st-tags { display: flex; flex-wrap: wrap; gap: 4px; padding: 6px 10px 0; }
    .pa-st-tag { font: 700 9.5px/1 var(--pa-font); letter-spacing: .4px; text-transform: uppercase; padding: 3px 6px; border-radius: 5px; background: var(--pa-surface-2, rgba(255,255,255,.06)); color: var(--pa-muted); border: 1px solid var(--pa-border); }
    .pa-st-tag.pa-st-bad { color: #ff6b75; border-color: rgba(255,77,90,.45); background: rgba(255,77,90,.12); }
    .pa-st-tag.pa-st-good { color: #7dff8a; border-color: rgba(8,173,0,.45); background: rgba(8,173,0,.12); }
    .pa-st-tag.pa-st-acc { color: var(--pa-accent); border-color: color-mix(in srgb, var(--pa-accent) 45%, transparent); }
    .pa-st-grid { display: grid; grid-template-columns: auto 1fr; gap: 3px 12px; padding: 7px 10px 8px; }
    .pa-st-grid span { color: var(--pa-muted); }
    .pa-st-grid b { text-align: right; font-variant-numeric: tabular-nums; color: var(--pa-text); }
    .pa-st-hint { display: flex; flex-direction: column; gap: 3px; padding: 6px 10px 8px; border-top: 1px solid var(--pa-border); color: var(--pa-muted); font-size: 10.5px; }
    .pa-st-hint kbd { display: inline-block; min-width: 26px; text-align: center; margin-right: 6px; padding: 1px 4px; border-radius: 4px; font: 700 9.5px/1.3 var(--pa-font); color: var(--pa-text); background: rgba(255,255,255,.07); border: 1px solid var(--pa-border-strong); border-bottom-width: 2px; }
    .pa-st-simple { padding: 6px 10px; }
    .pa-mm-side-title { font: 700 10.5px var(--pa-font); letter-spacing: .6px; text-transform: uppercase; color: var(--pa-accent); padding: 0 2px 6px; border-bottom: 1px solid var(--pa-border); margin-bottom: 2px; }
    .pa-mm-row {
      display: flex;
      align-items: center;
      gap: 7px;
      padding: 6px 6px 6px 8px;
      border: 1px solid var(--pa-border);
      border-radius: 9px;
      background: var(--pa-surface);
      cursor: pointer;
    }
    .pa-mm-row:hover { border-color: var(--pa-border-strong); background: var(--pa-surface-2); }
    .pa-mm-row-dot { flex: 0 0 auto; width: 10px; height: 10px; border-radius: 50%; box-shadow: 0 0 0 1px #000, 0 0 6px currentColor; }
    .pa-mm-row-text { flex: 1; min-width: 0; display: flex; flex-direction: column; }
    .pa-mm-row-text b { font-size: 11.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .pa-mm-row-text small { font-size: 10px; color: var(--pa-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .pa-mm-go {
      flex: 0 0 auto;
      padding: 4px 8px;
      border: 1px solid var(--pa-accent);
      border-radius: 7px;
      background: color-mix(in srgb, var(--pa-accent) 22%, transparent);
      color: var(--pa-text);
      font: 700 10.5px var(--pa-font);
      cursor: pointer;
    }
    .pa-mm-go:hover { background: var(--pa-accent); color: #111; }
    .pa-mm-row-text b em { font-style: normal; font-weight: 600; color: var(--pa-muted); font-size: .92em; }
    /* dużo graczy – ciaśniej */
    .pa-mm-side.pa-mm-dense { gap: 3px; }
    .pa-mm-dense .pa-mm-row { padding: 3px 5px 3px 7px; border-radius: 7px; gap: 6px; }
    .pa-mm-dense .pa-mm-row-text b { font-size: 11px; }
    .pa-mm-dense .pa-mm-row-text small { font-size: 9.5px; }
    .pa-mm-dense .pa-mm-go { padding: 2px 7px; font-size: 10px; }
    .pa-mm-xdense .pa-mm-row { padding: 2px 4px 2px 6px; }
    .pa-mm-xdense .pa-mm-row-text { flex-direction: row; align-items: baseline; gap: 6px; }
    .pa-mm-xdense .pa-mm-row-text b { flex: 1 1 auto; min-width: 0; }
    .pa-mm-xdense .pa-mm-kind, .pa-mm-xdense .pa-mm-xy { display: none; }
    .pa-mm-xdense .pa-mm-row-text small { flex: 0 0 auto; }
    .pa-mm-xdense .pa-mm-row-dot { width: 8px; height: 8px; }
    .pa-mm-xdense .pa-mm-go { padding: 1px 6px; }
    .pa-mm-go.pa-mm-stop { border-color: var(--pa-danger); background: rgba(255,93,108,.25); }
    .pa-mm-go.pa-mm-stop:hover { background: var(--pa-danger); color: #fff; }
    .pa-mm-row.pa-mm-chasing { border-color: var(--pa-danger); box-shadow: 0 0 0 1px rgba(255,93,108,.35); }
    .pa-mm-side-title + .pa-mm-row ~ .pa-mm-side-title { margin-top: 6px; }
    /* aktywności w oknie przelogowywania */
    .pa-act-host { position: relative; overflow: visible !important; }
    .relogger-window .relogger__char-group { overflow: visible; }
    /* miejsce na badge nad awatarami – kontener postaci ucina to, co wystaje */
    .relogger-window.pa-act-on .relogger__characters { padding-top: 9px !important; padding-right: 6px !important; box-sizing: border-box; }
    .pa-act-badge {
      position: absolute; top: -7px; right: -7px; z-index: 5; pointer-events: none;
      min-width: 17px; height: 17px; padding: 0 4px; box-sizing: border-box; border-radius: 9px;
      display: flex; align-items: center; justify-content: center;
      font: 800 10px/1 var(--pa-font, sans-serif); color: #fff;
      background: linear-gradient(180deg, #ff5a68, #d81f33);
      border: 1px solid rgba(0,0,0,.6);
      box-shadow: 0 0 0 1px rgba(255,255,255,.18) inset, 0 2px 6px rgba(0,0,0,.6), 0 0 8px rgba(255,77,90,.55);
      animation: paActPop .18s ease-out;
    }
    .pa-act-badge.pa-act-done { background: linear-gradient(180deg, #3ed16a, #129a3e); box-shadow: 0 0 0 1px rgba(255,255,255,.18) inset, 0 2px 6px rgba(0,0,0,.6); font-size: 9px; }
    @keyframes paActPop { from { transform: scale(.4); opacity: 0; } to { transform: scale(1); opacity: 1; } }
    .pa-act-tip { max-width: 300px; }
    .pa-act-list { padding: 6px 10px 8px; max-height: 320px; overflow-y: auto; overscroll-behavior: contain; position: relative;
      -webkit-mask-image: none; mask-image: none; }
    .pa-act-list.pa-fade-b { -webkit-mask-image: linear-gradient(180deg, #000 85%, transparent); mask-image: linear-gradient(180deg, #000 85%, transparent); }
    .pa-act-list.pa-fade-t { -webkit-mask-image: linear-gradient(0deg, #000 85%, transparent); mask-image: linear-gradient(0deg, #000 85%, transparent); }
    .pa-act-list.pa-fade-t.pa-fade-b { -webkit-mask-image: linear-gradient(180deg, transparent, #000 12%, #000 85%, transparent); mask-image: linear-gradient(180deg, transparent, #000 12%, #000 85%, transparent); }
    .pa-act-list::-webkit-scrollbar { width: 6px; }
    .pa-act-list::-webkit-scrollbar-track { background: transparent; margin: 4px 0; }
    .pa-act-list::-webkit-scrollbar-thumb { background: color-mix(in srgb, var(--pa-accent) 55%, transparent); border-radius: 6px; }
    .pa-act-list::-webkit-scrollbar-button { display: none; height: 0; }
    @supports not selector(::-webkit-scrollbar) { .pa-act-list { scrollbar-width: thin; scrollbar-color: color-mix(in srgb, var(--pa-accent) 55%, transparent) transparent; } }
    .pa-act-foot { flex-direction: row !important; justify-content: space-between; align-items: center; }
    .pa-act-foot kbd { min-width: 0 !important; margin-right: 4px !important; }
    .pa-act-item i { color: var(--pa-muted); font-style: italic; }
    .pa-act-cat { font: 700 9.5px var(--pa-font); letter-spacing: .5px; text-transform: uppercase; color: var(--pa-accent); margin: 6px 0 3px; }
    .pa-act-cat:first-child { margin-top: 0; }
    .pa-act-item { position: relative; padding: 2px 0 2px 12px; color: var(--pa-text); }
    .pa-act-item::before { content: ''; position: absolute; left: 2px; top: 8px; width: 5px; height: 5px; border-radius: 50%; background: var(--pa-accent); box-shadow: 0 0 5px var(--pa-accent); }
    .pa-mm-side-title.pa-mm-title-row { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
    .pa-mm-avail { display: inline-flex; align-items: center; gap: 5px; cursor: pointer; user-select: none; text-transform: none; letter-spacing: 0; font: 600 10.5px var(--pa-font); color: var(--pa-muted); }
    .pa-mm-avail:hover { color: var(--pa-text); }
    .pa-mm-avail input { appearance: none; -webkit-appearance: none; margin: 0; width: 13px; height: 13px; border-radius: 4px; border: 1px solid var(--pa-border-strong); background: rgba(255,255,255,.04); display: grid; place-items: center; cursor: pointer; transition: background .12s, border-color .12s; }
    .pa-mm-avail input:checked { background: var(--pa-accent); border-color: var(--pa-accent); }
    .pa-mm-avail input:checked::after { content: ''; width: 3px; height: 7px; border: solid #fff; border-width: 0 2px 2px 0; transform: translateY(-1px) rotate(45deg); }
    .pa-mm-avail.pa-on { color: var(--pa-accent); }
    .pa-mm-avail.pa-nodata { opacity: .5; }
    .pa-mm-empty { font-size: 10.5px; color: var(--pa-muted); padding: 4px 2px; }
    .pa-mm-map {
      position: relative;
      overflow: hidden;
      border-radius: 9px;
      background-color: #1b1d26;
      background-repeat: no-repeat;
      box-shadow: inset 0 0 0 1px rgba(0,0,0,.6);
      cursor: crosshair;
    }
    .pa-mm-objects { position: absolute; inset: 0; pointer-events: none; }
    .pa-mm-obj {
      position: absolute;
      left: 0;
      top: 0;
      will-change: transform;
      border-radius: 50%;
      box-shadow: 0 0 0 1px rgba(0,0,0,.55);
      pointer-events: none;
    }
    .pa-mm-obj.pa-mm-anim { transition: transform .45s linear; }
    .pa-mm-obj.pa-mm-quest { overflow: visible; }
    .pa-mm-obj.pa-mm-quest:not(.pa-mm-pulse)::after {
        content: '?'; position: absolute; left: 50%; bottom: 100%; transform: translateX(-50%);
        font: bold 11px/1 Arial, sans-serif; color: #ffd700; pointer-events: none;
        text-shadow: 0 0 2px #000, 0 0 2px #000, 1px 1px 0 #000, -1px -1px 0 #000;
    }
    .pa-mm-obj.pa-mm-quest-daily:not(.pa-mm-pulse)::after { color: #4fc3ff; }
    .pa-mm-obj.pa-mm-grave { box-shadow: 0 0 0 1.5px #000, 0 0 4px rgba(0,0,0,.8); }
    .pa-mm-obj.pa-mm-mob { box-shadow: 0 0 0 1px rgba(255,255,255,.85), 0 0 0 2px rgba(0,0,0,.5); }
    .pa-mm-obj.pa-mm-gw { border-radius: 3px; box-shadow: 0 0 0 1px rgba(255,255,255,.35); }
    .pa-mm-obj.pa-mm-player { box-shadow: 0 0 0 1px rgba(0,0,0,.8); }
    .pa-mm-obj.pa-mm-pulse {
      overflow: visible;
      box-shadow: 0 0 0 2px #000, 0 0 10px 2px currentColor;
      animation: pa-mm-glow .9s ease-in-out infinite;
    }
    .pa-mm-obj.pa-mm-pulse::before, .pa-mm-obj.pa-mm-pulse::after {
      content: '';
      position: absolute;
      inset: -2px;
      border: 2px solid currentColor;
      border-radius: 50%;
      animation: pa-mm-ring 1.6s ease-out infinite;
      pointer-events: none;
    }
    .pa-mm-obj.pa-mm-pulse::after { animation-delay: .8s; }
    @keyframes pa-mm-ring { 0% { transform: scale(1); opacity: .95; } 100% { transform: scale(3.4); opacity: 0; } }
    .pa-mm-obj.pa-mm-resp, .pa-mm-obj.pa-mm-respEvent { background: transparent !important; border: 2px solid var(--mm-c-resp, #c6ba35); box-shadow: none; }
    .pa-mm-obj.pa-mm-respEvent { border-color: var(--mm-c-respEvent, #00bfff); }
    .pa-mm-obj.pa-mm-resp.pa-mm-near {
      border: 3px solid #fff36b;
      background: rgba(255, 236, 80, .45) !important;
      box-shadow: 0 0 0 1px #000, 0 0 10px 3px rgba(255, 236, 80, .8);
      z-index: 150 !important;
    }
    /* resp, przy którym stoi inny gracz – wygląda jak heros (może tam być) */
    .pa-mm-obj.pa-mm-resp.pa-mm-suspect, .pa-mm-obj.pa-mm-respEvent.pa-mm-suspect {
      border: 0 !important; background: var(--mm-c-heros, #ffd23f) !important; color: var(--mm-c-heros, #ffd23f) !important;
      box-shadow: 0 0 0 1.5px #000, 0 0 10px 3px var(--mm-c-heros, #ffd23f); z-index: 160 !important;
    }
    .pa-mm-obj.pa-mm-respEvent.pa-mm-suspect { background: var(--mm-c-herosEvent, #ff4dd2) !important; color: var(--mm-c-herosEvent, #ff4dd2) !important; box-shadow: 0 0 0 1.5px #000, 0 0 10px 3px var(--mm-c-herosEvent, #ff4dd2); }
    .pa-mm-obj.pa-mm-marker { animation: pa-mm-flash .5s steps(2) infinite; border-radius: 3px; }
    @keyframes pa-mm-flash { 50% { filter: invert(1); } }
    @keyframes pa-mm-glow { 50% { box-shadow: 0 0 0 2px #fff, 0 0 18px 6px currentColor; filter: brightness(1.2); } }
    .pa-mm-hero {
      position: absolute;
      z-index: 300;
      left: 0;
      top: 0;
      border-radius: 3px;
      background: var(--mm-c-hero, #ff2a2a);
      box-shadow: 0 0 0 1.5px #fff, 0 0 8px var(--mm-c-hero, #ff2a2a);
      pointer-events: none;
      will-change: transform;
    }
    .pa-mm-view {
      position: absolute;
      z-index: 250;
      left: 0;
      top: 0;
      border: 1px solid rgba(255,230,90,.9);
      border-radius: 3px;
      background: rgba(255,230,90,.06);
      box-sizing: border-box;
      pointer-events: none;
      will-change: transform;
    }
    .pa-mm-coords {
      position: absolute;
      left: 6px;
      bottom: 6px;
      z-index: 400;
      padding: 2px 7px;
      border-radius: 999px;
      font: 700 11px var(--pa-font);
      color: #fff;
      background: rgba(10,11,16,.72);
      border: 1px solid rgba(255,255,255,.14);
      pointer-events: none;
    }
    .pa-mm-msg { display: none; position: absolute; inset: 0; padding: 30px 16px; text-align: center; color: var(--pa-muted); font-size: 12px; }
    .pa-mm-col { box-sizing: border-box; }
    .pa-mm-bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px 8px;
      padding: 6px 2px 0 4px;
      font: 11px var(--pa-font);
      white-space: nowrap;
      min-width: 0;
    }
    .pa-mm-bar label { flex: 1 1 110px; min-width: 0; }
    .pa-mm-head {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 1px 4px 6px 2px;
      cursor: move;
      user-select: none;
      white-space: nowrap;
      overflow: hidden;
    }
    .pa-mm-head:active { cursor: grabbing; }
    .pa-mm-grip { color: var(--pa-muted); font-size: 11px; letter-spacing: -2px; opacity: .7; }
    .pa-mm-head .pa-mm-name { font-size: 11px; }
    .pa-mm-sidetoggle {
      margin-left: auto; flex: 0 0 auto; width: 22px; height: 20px; padding: 0;
      display: inline-flex; align-items: center; justify-content: center;
      border: 0; border-radius: 6px; background: transparent;
      color: var(--pa-muted); cursor: pointer; outline: none;
      transition: color .12s ease, background .12s ease;
    }
    .pa-mm-sidetoggle:hover { color: var(--pa-text); background: rgba(255,255,255,.08); }
    .pa-mm-sidetoggle:focus-visible { box-shadow: 0 0 0 1px var(--pa-accent); }
    .pa-mm-sidetoggle svg { display: block; }
    .pa-mm-sidetoggle .pa-mm-st-arrow { transition: transform .15s ease; transform-origin: 6.5px 8px; transform: rotate(180deg); }
    .pa-mm-sidetoggle.pa-mm-st-hidden .pa-mm-st-arrow { transform: none; }
    .pa-mm-sidetoggle.pa-mm-st-hidden .pa-mm-st-col { opacity: .35; }
    .pa-mm-tools { display: flex; align-items: center; gap: 6px; flex: 0 0 auto; margin-left: auto; }
    .pa-mm-col { position: relative; }
    .pa-mm-gear.pa-mm-gear-on { border-color: var(--pa-accent); color: var(--pa-accent); }
    .pa-mm-cfg {
      display: none; position: absolute; right: 6px; bottom: 36px; z-index: 400;
      width: 250px; max-height: calc(100% - 70px); overflow-y: auto; overscroll-behavior: contain;
      padding: 10px; box-sizing: border-box;
      border: 1px solid var(--pa-border-strong); border-radius: 10px;
      background: rgba(12, 14, 20, .96); box-shadow: var(--pa-shadow);
      font: 11px var(--pa-font); color: var(--pa-text); user-select: none;
    }
    .pa-mm-cfg.pa-open { display: block; animation: pa-pop .14s ease-out; }
    .pa-mm-cfg-title { display: flex; align-items: center; gap: 6px; margin: 0 0 8px; font-weight: 700; font-size: 10.5px; letter-spacing: .6px; text-transform: uppercase; color: var(--pa-accent); }
    .pa-mm-cfg-title button { margin-left: auto; }
    .pa-mm-cfg-sub { margin: 8px 0 4px; color: var(--pa-muted); font-size: 10px; text-transform: uppercase; letter-spacing: .4px; }
    .pa-mm-cfg-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 3px 8px; }
    .pa-mm-cfg-row { display: flex; align-items: center; gap: 6px; min-width: 0; cursor: pointer; padding: 2px 3px; border-radius: 5px; }
    .pa-mm-cfg-row:hover { background: rgba(255,255,255,.06); }
    .pa-mm-cfg-row span { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .pa-mm-cfg-row input[type=color] { flex: 0 0 auto; width: 20px; height: 18px; padding: 0; border: 1px solid rgba(255,255,255,.25); border-radius: 4px; background: none; cursor: pointer; }
    .pa-mm-cfg-row input[type=color]::-webkit-color-swatch-wrapper { padding: 0; }
    .pa-mm-cfg-row input[type=color]::-webkit-color-swatch { border: 0; border-radius: 3px; }
    .pa-mm-cfg-row.pa-mm-cfg-changed span { color: var(--pa-accent); }
    .pa-mm-cfg-foot { display: flex; gap: 6px; margin-top: 10px; }
    .pa-mm-cfg-foot button { flex: 1 1 0; height: 24px; border: 1px solid var(--pa-border); border-radius: 7px; background: var(--pa-surface); color: var(--pa-text); font: 11px var(--pa-font); cursor: pointer; }
    .pa-mm-cfg-foot button:hover { border-color: var(--pa-accent); }
    .pa-mm-brand { font-weight: 700; font-size: 10.5px; letter-spacing: .6px; text-transform: uppercase; color: var(--pa-accent); }
    .pa-mm-sep { display: none; }
    .pa-mm-name { flex: 1 1 60px; min-width: 0; overflow: hidden; text-overflow: ellipsis; color: var(--pa-muted); }
    .pa-mm-bar label { display: flex; align-items: center; gap: 4px; color: transparent; font-size: 0; }
    .pa-mm-bar input {
      width: 100%;
      min-width: 0;
      height: 22px;
      padding: 0 9px;
      border: 1px solid var(--pa-border);
      border-radius: 7px;
      background: rgba(0,0,0,.3);
      color: var(--pa-text);
      font: 11.5px var(--pa-font);
      outline: none;
    }
    .pa-mm-bar input:focus { border-color: var(--pa-accent); }
    .pa-mm-bar input::placeholder { color: var(--pa-muted); }
    .pa-mm-gear {
      width: 22px;
      height: 22px;
      padding: 0;
      border: 1px solid var(--pa-border);
      border-radius: 7px;
      background: var(--pa-surface);
      color: var(--pa-muted);
      font-size: 12px;
      line-height: 20px;
      cursor: pointer;
    }
    .pa-mm-gear:hover { color: var(--pa-accent); border-color: var(--pa-accent); }
    .pa-mm-close:hover { color: var(--pa-danger); border-color: var(--pa-danger); }
    .pa-mm-zoom { display: inline-flex; align-items: center; gap: 4px; }
    .pa-mm-zoom [data-mm-zoom-val] { min-width: 30px; text-align: center; font: 600 10.5px var(--pa-font); color: var(--pa-muted); }
    .pa-mm-zoom .pa-mm-gear { font-size: 14px; line-height: 19px; }

    html.pa-mm-replace .c-window.handheld-window {
      visibility: hidden !important;
      opacity: 0 !important;
      pointer-events: none !important;
    }

    /* ---------- berserker ---------- */
    .pa-berserk-icon {
      position: absolute;
      width: 24px;
      height: 24px;
      border-radius: 6px;
      border: 1px solid rgba(255,93,108,.7);
      background: radial-gradient(circle at 50% 40%, rgba(255,93,108,.4), rgba(20,8,10,.95) 75%);
      box-shadow: 0 0 7px rgba(255,60,60,.5);
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      z-index: 50;
      color: #ffd1d1;
      transition: filter .15s ease, box-shadow .15s ease, transform .1s ease;
      touch-action: none;
    }
    .pa-berserk-icon svg { width: 16px; height: 16px; pointer-events: none; }
    .pa-berserk-icon:hover { transform: scale(1.12); }
    .pa-berserk-icon.pa-off {
      border-color: rgba(255,255,255,.2);
      background: rgba(18,19,26,.92);
      box-shadow: none;
      color: #8d93a5;
    }
    .pa-berserk-icon.pa-off::after {
      content: '';
      position: absolute;
      width: 20px;
      height: 2px;
      background: rgba(255,93,108,.85);
      transform: rotate(-45deg);
      border-radius: 2px;
    }
    .pa-berserk-icon .pa-berserk-badge {
      position: absolute;
      right: -5px;
      bottom: -5px;
      padding: 0 2px;
      border-radius: 4px;
      background: #111;
      border: 1px solid var(--pa-border-strong);
      font: 700 8px/1.2 var(--pa-font);
      color: var(--pa-muted);
      pointer-events: none;
    }
    .pa-berserk-icon.pa-fixed { position: fixed; }
    .pa-tip {
      position: fixed;
      z-index: 2147483600;
      padding: 6px 9px;
      border-radius: 8px;
      background: var(--pa-bg-solid);
      border: 1px solid var(--pa-border-strong);
      color: var(--pa-text);
      font: 11.5px/1.4 var(--pa-font);
      pointer-events: none;
      box-shadow: var(--pa-shadow);
      display: none;
      max-width: 260px;
    }

    /* ---------- gracze na mapie: rozmiar ---------- */
    .pa-who-grip {
      position: absolute;
      right: 1px;
      bottom: 1px;
      width: 16px;
      height: 16px;
      cursor: nwse-resize;
      z-index: 30;
      touch-action: none;
      background:
        linear-gradient(135deg, transparent 0 50%, color-mix(in srgb, var(--pa-accent) 85%, transparent) 50% 58%, transparent 58% 68%, color-mix(in srgb, var(--pa-accent) 85%, transparent) 68% 76%, transparent 76%);
      opacity: .65;
      border-bottom-right-radius: 6px;
    }
    .pa-who-grip:hover { opacity: 1; }
    .whoishere-window.pa-who-resizable .who-is-here { width: 100% !important; }
    .whoishere-window.pa-who-resizable .scroll-wrapper { max-height: none !important; }
    .whoishere-window.pa-who-resizing { user-select: none; }
    .whoishere-window .player-list { width: auto !important; max-width: 100% !important; box-sizing: border-box; }
    .whoishere-window .player-list > * { min-width: 0; max-width: 100% !important; box-sizing: border-box !important; }
    .whoishere-window .player-list > .pa-who-row { padding-right: 4px !important; overflow: hidden; }
    .whoishere-window .pa-who-nickwrap { display: flex !important; align-items: baseline; white-space: nowrap; }
    .whoishere-window .pa-who-nickwrap { width: 100%; }
    .whoishere-window .pa-who-nk { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; pointer-events: none; }
    .whoishere-window .pa-who-lv { flex: 0 0 auto; min-width: 46px; margin-left: 6px; text-align: right; white-space: nowrap; pointer-events: none; opacity: .95; }

`;

        style.textContent += OLD_CSS_TAIL + `

    /* ---------- odświeżone okienka (Titan Helper) / Hide and seek ---------- */
    .pa-thp-window {
      background: var(--pa-bg) !important;
      backdrop-filter: var(--pa-blur);
      border: 1px solid var(--pa-border-strong) !important;
      border-radius: 12px !important;
      box-shadow: var(--pa-shadow) !important;
      font-family: var(--pa-font) !important;
    }
    .pa-thp-title {
      color: var(--pa-accent) !important;
      letter-spacing: .6px;
      background: linear-gradient(180deg, color-mix(in srgb, var(--pa-accent) 16%, transparent), transparent) !important;
      border-bottom: 1px solid var(--pa-border) !important;
      padding: 7px 10px !important;
    }
    /* Hide and seek – kolory z motywu panelu */
    #pilnowacz-box {
      background: var(--pa-bg) !important;
      backdrop-filter: var(--pa-blur) !important;
      color: var(--pa-text) !important;
      border: 1px solid var(--pa-border-strong) !important;
      border-left: 3px solid var(--pa-accent) !important;
      border-radius: 10px !important;
      box-shadow: var(--pa-shadow), 0 0 14px color-mix(in srgb, var(--pa-accent) 30%, transparent) !important;
      font: 12px/1.55 var(--pa-font) !important;
      padding: 7px 11px 7px 9px !important;
    }
    #pilnowacz-box > div { display: flex; align-items: center; gap: 6px; white-space: nowrap; }
    #pilnowacz-box .pa-hns-dot { width: 6px; height: 6px; border-radius: 50%; flex: 0 0 auto; background: var(--pa-accent); box-shadow: 0 0 6px var(--pa-accent); }
    #pilnowacz-box .pa-hns-label { color: var(--pa-muted); }
    #pilnowacz-box .pilnowacz-count { margin-left: auto; padding-left: 8px; font-variant-numeric: tabular-nums; }
    #pilnowacz-box .pilnowacz-count.pa-hns-mid { color: #ffd84d !important; }
    #pilnowacz-box .pilnowacz-count.pa-hns-high { color: var(--pa-danger) !important; text-shadow: 0 0 6px color-mix(in srgb, var(--pa-danger) 60%, transparent); }
    #pilnowacz-tooltip {
      background: var(--pa-bg-solid) !important;
      color: var(--pa-text) !important;
      border: 1px solid var(--pa-border-strong) !important;
      border-top: 2px solid var(--pa-accent) !important;
      border-radius: 8px !important;
      box-shadow: var(--pa-shadow) !important;
      font: 11.5px/1.45 var(--pa-font) !important;
      padding: 7px 10px !important;
    }
  `;

        document.head.appendChild(style);
    }

    // ------------------------------------------------------------------
    //  MOTYW GRY (BETA) – przekolorowanie interfejsu Margonem.
    //  5 gotowych palet + własna (4 kolory: tło, panel, akcent, tekst).
    //  Kolory tipów przedmiotów są stałe. Cienie (box-shadow) można wyłączać grupami.
    // ------------------------------------------------------------------
    const ptTheme = (function () {
        const STYLE_ID = 'pa-theme-style';
        const VARS_ID = 'pa-theme-vars';
        const SHADOW_ID = 'pa-theme-shadows';

        const PRESETS = [
            { id: 'karmazyn', name: 'Karmazyn', bg: '#070B16', panel: '#0B1224', accent: '#C1121F', text: '#E8ECFF', hl: '#FFD84D', panel2: '#101B34' },
            { id: 'lazur', name: 'Lazur', bg: '#050A14', panel: '#0A1526', accent: '#1F6FE0', text: '#E6F0FF', hl: '#7FE3FF' },
            { id: 'szmaragd', name: 'Szmaragd', bg: '#040E0B', panel: '#0A1914', accent: '#13A36C', text: '#E4FFF3', hl: '#D9FF6B' },
            { id: 'ametyst', name: 'Ametyst', bg: '#0A0613', panel: '#140C24', accent: '#8B3FD9', text: '#F1E9FF', hl: '#FF9BE6' },
            { id: 'bursztyn', name: 'Bursztyn', bg: '#0C0A07', panel: '#17120C', accent: '#D9820F', text: '#FFF3E0', hl: '#FFE07A' },
            { id: 'grafit', name: 'Grafit', bg: '#0B0C0E', panel: '#15171B', accent: '#7C8597', text: '#ECEFF4', hl: '#C9D3E6' },
            { id: 'sakura', name: 'Sakura', bg: '#10070C', panel: '#1C0D16', accent: '#E0457B', text: '#FFE9F1', hl: '#FFC2D6' },
            { id: 'turkus', name: 'Turkus', bg: '#04100F', panel: '#0A1C1B', accent: '#0FB3A8', text: '#E3FFFC', hl: '#9CFFF0' },
            { id: 'zloto', name: 'Złoto', bg: '#0D0B05', panel: '#18140A', accent: '#C9A227', text: '#FFF8E1', hl: '#FFE38A' },
            { id: 'mroz', name: 'Mróz', bg: '#070C12', panel: '#0E1824', accent: '#4FA9E8', text: '#EAF6FF', hl: '#BDF0FF' },
            { id: 'krew', name: 'Krew', bg: '#140203', panel: '#240407', accent: '#FF0A1E', text: '#FFE8EA', hl: '#FFD24D', accentHi: '#FF3B4A' },
            { id: 'szafir', name: 'Szafir', bg: '#01040F', panel: '#040C26', accent: '#0A4BFF', text: '#E8EEFF', hl: '#5CE1FF', accentHi: '#3D7BFF' },
            { id: 'cyberpunk', name: 'Cyberpunk', bg: '#07070A', panel: '#121218', accent: '#F5E000', text: '#FCF8D2', hl: '#00F0FF', accentHi: '#FFEE33', panel2: '#1A1A22' },
            { id: 'neonroz', name: 'Neon róż', bg: '#14010D', panel: '#260519', accent: '#FF1FA9', text: '#FFE6F6', hl: '#FFB3E6', accentHi: '#FF5CC4', panel2: '#330A22' },
        ];
        const CUSTOM_KEYS = [
            ['bg', 'Tło'],
            ['panel', 'Panel'],
            ['accent', 'Akcent'],
            ['text', 'Tekst'],
        ];

        // kolory tipów przedmiotów – zawsze takie same, niezależnie od palety
        const TIP_VARS = `
  --pt-tip-red-glow:rgba(255,77,90,.65);
  --pt-tip-red-border:rgba(255,77,90,.90);
  --pt-tip-blue-glow:rgba(110,140,255,.55);
  --pt-tip-blue-border:rgba(110,140,255,.80);
  --pt-tip-gold-glow:rgba(255,216,77,.60);
  --pt-tip-gold-border:rgba(255,216,77,.85);
  --pt-tip-pink-glow:rgba(193,18,31,.55);
  --pt-tip-pink-border:rgba(193,18,31,.85);
  --pt-tip-silver-glow:rgba(232,236,255,.45);
  --pt-tip-silver-border:rgba(232,236,255,.70);`;

        // grupy cieni: klucz w state -> klasa na <body>, gdy cienie są WYŁĄCZONE
        const SHADOW_GROUPS = [
            { key: 'ptShWin', cls: 'pa-ns-win', label: 'Cienie i poświaty okien oraz paneli' },
            { key: 'ptShBtn', cls: 'pa-ns-btn', label: 'Poświaty przycisków, slotów, pasków i kart czatu' },
            { key: 'ptShFrame', cls: 'pa-ns-frame', label: 'Poświata wokół ramki gry' },
            { key: 'ptShTips', cls: 'pa-ns-tips', label: 'Poświata tipów przedmiotów (kolory zostają)' },
        ];

        const CSS = `

.border-window.ui-draggable.window-on-peak .item-section .grid{
  background-image:linear-gradient(to right, var(--pt-blue-line) 1px, transparent 1px),linear-gradient(to bottom, var(--pt-blue-line) 1px, transparent 1px)!important;
  background-size:33px 33px!important;
  background-color:var(--pt-bg-a05)!important;
}
.interface-element-table-3 td{border-color:var(--pt-blue-line)!important;}

.scroll-pane:has(.shop-item){
  background-image:linear-gradient(to right, var(--pt-blue-line) 1px, transparent 1px),linear-gradient(to bottom, var(--pt-blue-line) 1px, transparent 1px)!important;
  background-size:33px 33px!important;
  background-color:var(--pt-bg-a35)!important;
}

.sell-items .interface-element-item-slot-grid-stretch{
  background-image:linear-gradient(to right, var(--pt-blue-line) 1px, transparent 1px),linear-gradient(to bottom, var(--pt-blue-line) 1px, transparent 1px)!important;
  background-size:33px 33px!important;
  background-color:var(--pt-bg-a25)!important;
}
.sell-items.interface-element-grid-border.items-grid{
  background:linear-gradient(180deg, var(--pt-panel-a90), var(--pt-bg-a40))!important;
  border:1px solid var(--pt-blue-line)!important;
  border-radius:10px!important;
  box-shadow:inset 0 0 0 1px var(--pt-blue-line-soft);
}

.buy-items .interface-element-item-slot-grid-stretch{
  background-image:linear-gradient(to right, var(--pt-blue-line) 1px, transparent 1px),linear-gradient(to bottom, var(--pt-blue-line) 1px, transparent 1px)!important;
  background-size:33px 33px!important;
  background-color:var(--pt-bg-a25)!important;
}
.buy-items.interface-element-grid-border.items-grid{
  background:linear-gradient(180deg, var(--pt-panel-a90), var(--pt-bg-a40))!important;
  border:1px solid var(--pt-blue-line)!important;
  border-radius:10px!important;
  box-shadow:inset 0 0 0 1px var(--pt-blue-line-soft);
}

body.pa-theme{background:var(--pt-bg)!important;color:var(--pt-text);}

.left-column,.chat-message-wrapper,.scroll-wrapper.chat-message-wrapper,.left-panel,.chat-wrapper,.chat-input-wrapper,.magic-input,.menu-card,.chat-config-wrapper{
  background:var(--pt-grad-panel-glass)!important;
  border:1px solid var(--pt-blue-line)!important;
  box-shadow:0 8px 26px var(--pt-blue-line),inset 0 0 0 1px var(--pt-blue-line-soft)!important;
  border-radius:12px!important;
}

.chat-input-wrapper .magic-input-wrapper{
  border-top: 1px solid var(--pt-blue-line)!important;
  border-bottom: 1px solid var(--pt-blue-line)!important;
}

right-column .inner-wrapper,
.right-column .stats-wrapper,
.right-column .inventory-grid-bg,
.right-column .bags-navigation-bg,
.right-column .currency-light-mode,
.right-column .location-wrapper-light-mode,
.right-column .world-wrapper-light-mode,
.right-column .stats-light-mode,
.right-column .interface-element-equipment-with-additional-bag{
  background:var(--pt-grad-panel-glass)!important;
  border:1px solid var(--pt-blue-line)!important;
  box-shadow:0 8px 26px var(--pt-black-a45),inset 0 0 0 1px var(--pt-blue-line-soft)!important;
  border-radius:12px!important;
}

.interface-element-item-slot-grid-stretch,
.inventory-grid-bg,
.inventory-grid .inner-grid{
  background-image:linear-gradient(to right, var(--pt-blue-line-soft) 1px, transparent 1px),linear-gradient(to bottom, var(--pt-blue-line-soft) 1px, transparent 1px)!important;
  background-size:33px 33px,33px 33px!important;
}

.widget-in-interface-bar.widget-button{
  background:var(--pt-grad-panel);
  border:1px solid var(--pt-blue-line);
  border-radius:12px;
  box-shadow:0 4px 18px var(--pt-black-a45),0 0 14px var(--pt-accent-a18);
}
.widget-in-interface-bar.widget-button:hover{
  box-shadow:0 6px 22px var(--pt-black-a55),0 0 18px var(--pt-accent-a35);
  transform:translateY(-1px);
}
.widget-in-interface-bar.widget-button .icon{filter:drop-shadow(0 0 6px var(--pt-accent-a35));}


body.pa-theme .cll-alert{
  background:var(--pt-grad-header);
  border:1px solid var(--pt-btn-border);

  box-shadow:
    0 10px 40px var(--pt-msg-focus-ring),
    inset 0 1px 0 var(--pt-white-a03);

  border-radius:14px;
  overflow:hidden;
  padding:0!important;
  color:var(--pt-text);
  opacity:.9;
}

body.pa-theme .cll-alert [class^="cll-alert-container"]{padding:0!important;}
body.pa-theme .cll-alert .cll-alert-header{
  background:var(--pt-grad-header);
  color:var(--pt-text);font-weight:700;letter-spacing:.5px;
  padding:4px 6px;border-bottom:1px solid var(--pt-blue-line);
}
.cll-alert-content{margin:0!important;}
body.pa-theme .cll-alert .cll-alert-content{
  display:block;width:100%;
  background:var(--pt-grad-panel)!important;
  color:var(--pt-text-yellow)!important;
  border:1px solid var(--pt-blue-line)!important;
  border-radius:10px;
  padding:10px 12px;
  line-height:1.3;box-shadow:inset 0 0 10px var(--pt-black-a45);
  box-sizing:border-box;
}
body.pa-theme .cll-alert .cll-alert-content:not(textarea){
  height:auto!important;min-height:unset!important;max-height:70vh;overflow:auto;
}
body.pa-theme .cll-alert textarea.cll-alert-content{
  min-height:36px;max-height:84px;overflow:auto;resize:vertical;
}
body.pa-theme .cll-alert .cll-hot-img{
  max-width:100%;height:auto;border-radius:8px;
  display:block;margin:2px auto 8px auto;
  box-shadow:0 6px 20px var(--pt-black-a45),0 0 16px var(--pt-accent-a25);
  border:1px solid var(--pt-accent-hi-a25);
}
body.pa-theme .cll-alert .cll-min-lvl,
body.pa-theme .cll-alert .cll-max-lvl{
  background:var(--pt-bg-a45);color:var(--pt-text);
  border:1px solid var(--pt-blue-line);border-radius:8px;
  padding:2px 6px;outline:none;
}
body.pa-theme .cll-alert .cll-alert-buttons{
  display:flex;gap:8px;padding:4px 6px 6px 4px;border-top:1px solid var(--pt-blue-line);
  background:linear-gradient(180deg, var(--pt-bg-a35), rgba(0,0,0,0));
}
body.pa-theme .cll-alert .cll-alert-buttons>button{
  all:unset;
  cursor:pointer;
  padding:7px 11px;
  border-radius:10px;
  font-weight:700;
  font-size:12.5px;

  border:1px solid var(--pt-btn-border);
  box-shadow:
    0 2px 10px var(--pt-black-a35),
    0 0 14px var(--pt-btn-glow);

  color:var(--pt-accent-hi);
  background:var(--pt-grad-panel);
  transition: box-shadow .12s ease, border-color .12s ease, transform .12s ease;
}
body.pa-theme .cll-alert .cll-alert-buttons>button:hover{
  border-color:var(--pt-btn-border-hover);
  box-shadow:
    0 6px 18px var(--pt-black-a55),
    0 0 18px var(--pt-btn-glow-strong);
  transform:translateY(-1px);
}

body.pa-theme .cll-alert .cll-alert-buttons>button:focus-visible{
  outline:none;
  border-color:var(--pt-btn-border-focus);
  box-shadow:
    0 0 0 2px var(--pt-btn-border-focus),
    0 0 22px var(--pt-btn-glow-strong);
}

body.pa-theme .cll-alert .cll-alert-buttons>button:active{
  transform:translateY(0);
  box-shadow:
    0 2px 10px var(--pt-black-a55),
    0 0 12px var(--pt-btn-glow);
}
body.pa-theme #cll-ok{color:var(--pt-text-yellow);text-shadow:0 0 8px var(--pt-green-a35);}
body.pa-theme #cll-notify,body.pa-theme #cll-reply{color:var(--pt-accent-hi);text-shadow:0 0 8px var(--pt-accent-a45);}

.character-bars-light-mode .hero-hp-top-progress-bar-light-mode .inner,
.hero-hp-progress-bar.hero-progress-bar-light-mode .inner{
  background:linear-gradient(90deg, var(--pt-accent-a25), var(--pt-accent-hi))!important;
  box-shadow:inset 0 0 6px var(--pt-black-a45),0 0 10px var(--pt-accent-a45)!important;
}
.character-bars-light-mode .hero-exp-top-progress-bar-light-mode .inner,
.hero-exp-progress-bar.hero-progress-bar-light-mode .inner{
  background:linear-gradient(90deg, var(--pt-green-a18), var(--pt-green-a55))!important;
  box-shadow:inset 0 0 6px var(--pt-black-a45),0 0 8px var(--pt-green-a32)!important;
}
.character-bars-light-mode .value,
.hero-progress-bar-light-mode .value{color:var(--pt-text)!important;text-shadow:0 0 6px var(--pt-black-a60);}

.hp-indicator-wrapper .hpp .value{
  color:var(--pt-accent-hi)!important;
  text-shadow:0 0 10px var(--pt-accent-a60),0 0 2px var(--pt-black);
  font-weight:800;
}
.hp-indicator-wrapper .glass{
  background:radial-gradient(120% 100% at 50% 20%, var(--pt-accent-a22), var(--pt-accent-a06))!important;
  border:1px solid var(--pt-blue-line)!important;border-radius:50%!important;
  box-shadow:inset 0 8px 20px var(--pt-black-a45),0 0 20px var(--pt-accent-a45)!important;
}

.equipment-wrapper{position:relative!important;border:none!important;padding:0!important;box-shadow:none!important;}
.equipment-wrapper .equipment-wrapper-outline,.equipment-wrapper .equipment-outline{display:none!important;}
.equipment-wrapper::before{
  content:"";position:absolute;inset:0;
  border:1px solid var(--pt-blue-line);border-radius:12px;
  box-shadow:inset 0 0 10px var(--pt-blue-line-soft),0 6px 20px var(--pt-black-a45);
  pointer-events:none;
}
.equipment-wrapper .eq-slot{
  background:repeating-linear-gradient(to right, var(--pt-blue-line-soft) 0 1px, transparent 1px 32px),repeating-linear-gradient(to bottom, var(--pt-blue-line-soft) 0 1px, transparent 1px 32px)!important;
  box-shadow:inset 0 0 8px var(--pt-blue-soft-a10),0 0 0 1px var(--pt-blue-line-soft);
  border-radius:8px;
}
.equipment-wrapper .eq-slot .item{border-radius:6px;}

.interface-layer{
  border:5px solid var(--pt-blue-line)!important;
  box-shadow:0 0 20px var(--pt-navy-glow-soft),0 0 40px var(--pt-navy-glow-mid),0 0 70px var(--pt-navy-glow-strong)!important;
}
.game-window-positioner .inventory_wrapper .inventory-grid-bg,
.game-window-positioner .character_wrapper .equipment-wrapper{position:relative!important;left:10px!important;}

.border{background:none!important;background-color:transparent!important;background-image:none!important;}

body.pa-theme .slots.left,
body.pa-theme .slots.right{
  background:var(--pt-grad-panel-glass)!important;
  border:1px solid var(--pt-blue-line)!important;
  box-shadow:0 8px 26px var(--pt-black-a45),inset 0 0 0 1px var(--pt-blue-line-soft)!important;
  border-radius:12px!important;
}
body.pa-theme .slots .usable-slot{
  box-sizing:border-box!important;
  border-radius:8px!important;
  background:repeating-linear-gradient(to right, var(--pt-blue-line-soft) 0 1px, transparent 1px 32px),repeating-linear-gradient(to bottom, var(--pt-blue-line-soft) 0 1px, transparent 1px 32px)!important;
  box-shadow:inset 0 0 8px var(--pt-blue-soft-a10),0 0 0 1px var(--pt-blue-line-soft)!important;
  border:1px solid var(--pt-blue-line)!important;
  transition:box-shadow .15s ease,transform .15s ease,border-color .15s ease!important;
  cursor:pointer;
}
body.pa-theme .slots .usable-slot:hover{
  box-shadow:inset 0 0 10px rgba(0,0,0,.35),0 0 0 1px var(--pt-blue-line),0 0 16px var(--pt-accent-hi-a25)!important;
  transform:none!important;
}
body.pa-theme .slots .usable-slot:focus{
  outline:none!important;
  box-shadow:inset 0 0 10px var(--pt-black-a35),0 0 0 2px var(--pt-accent-hi),0 0 18px var(--pt-accent-a45)!important;
}
body.pa-theme .slots .usable-slot.ui-droppable-active{
  border-color:var(--pt-accent-hi)!important;
  box-shadow:inset 0 0 10px var(--pt-black-a35),0 0 0 2px var(--pt-accent-hi-a55)!important;
}
body.pa-theme .slots .usable-slot.ui-droppable-hover{
  border-color:var(--pt-accent-hi)!important;
  box-shadow:inset 0 0 12px rgba(0,0,0,.45),0 0 0 2px var(--pt-accent-hi),0 0 24px var(--pt-accent-a45)!important;
  transform:none!important;
}
body.pa-theme .slots .usable-slot .item{border-radius:6px!important;box-shadow:0 0 0 1px var(--pt-white-a06);}

.layer.interface-layer .positioner.top .bg,
.layer.interface-layer .positioner.bottom .bg,
.top-positioner .bg,
.bottom-positioner .bg,
.top .positioner .bg,
.bottom .positioner .bg{
  background-image:none!important;
  background:var(--pt-grad-panel)!important;
}
.layer.interface-layer .positioner.top .bg,
.top-positioner .bg{border-bottom:1px solid var(--pt-blue-line)!important;}
.layer.interface-layer .positioner.bottom .bg,
.bottom-positioner .bg{border-top:1px solid var(--pt-blue-line)!important;}

.layer.interface-layer .main-column.right-column{
  background-image:none!important;
  background:var(--pt-grad-panel)!important;
  border-left:1px solid var(--pt-blue-line)!important;
  box-shadow:inset 1px 0 0 var(--pt-blue-line-soft)!important;
}

.chat-message-wrapper .link{color:var(--pt-accent-hi)!important;text-decoration:underline;}
.chat-message-wrapper .scrollbar-wrapper .background{background:var(--pt-white-a06)!important;}

.tip-wrapper[data-item-type="t-leg"]{box-shadow:0 0 15px 6px var(--pt-tip-red-glow);border:1px solid var(--pt-tip-red-border);}
.tip-wrapper[data-item-type="t-her"]{box-shadow:0 0 15px 6px var(--pt-tip-blue-glow);border:1px solid var(--pt-tip-blue-border);}
.tip-wrapper[data-item-type="t-uniupg"]{box-shadow:0 0 15px 6px var(--pt-tip-gold-glow);border:1px solid var(--pt-tip-gold-border);}
.tip-wrapper[data-item-type="t-upgraded"]{box-shadow:0 0 15px 6px var(--pt-tip-pink-glow);border:1px solid var(--pt-tip-pink-border);}
.tip-wrapper[data-item-type="t-norm"]{box-shadow:0 0 15px 6px var(--pt-tip-silver-glow);border:1px solid var(--pt-tip-silver-border);}

body.pa-theme .cll-modal{
  border:1px solid var(--pt-blue-line)!important;
  box-shadow:0 10px 40px var(--pt-black-a55),inset 0 0 0 1px var(--pt-blue-line-soft)!important;
  background:linear-gradient(180deg, var(--pt-panel-a96), var(--pt-panel-a90))!important;
  border-radius:14px!important;
}
body.pa-theme .cll-modal .cll-modal-title{
  color:var(--pt-text)!important;font-weight:700!important;padding:8px 12px!important;
  border-bottom:1px solid var(--pt-blue-line)!important;
}
.cll-modal-content{
overflow-y:auto!important;
}
body.pa-theme .cll-modal .cll-modal-content{padding:10px 12px!important;}
body.pa-theme .cll-modal #cll-message-textarea{
  width:100%!important;
  min-height:90px!important;
  resize:vertical!important;

  background:var(--pt-bg-a65)!important;
  border:1px solid var(--pt-blue-line)!important;
  border-radius:10px!important;

  color:var(--pt-flash)!important;
  caret-color:var(--pt-flash)!important;
  padding:10px 12px!important;

  box-shadow:
    inset 0 0 10px var(--pt-black-a45),
    0 0 16px var(--pt-msg-glow)!important;

  transition: box-shadow .12s ease, border-color .12s ease;
}
body.pa-theme .cll-modal #cll-message-textarea:focus{
  outline:none!important;
  border-color:var(--pt-msg-focus-ring)!important;
  box-shadow:
    inset 0 0 10px var(--pt-black-a45),
    0 0 22px var(--pt-msg-glow-strong),
    0 0 0 2px var(--pt-msg-focus-ring)!important;
}
body.pa-theme .cll-modal .cll-modal-buttons{
  display:flex!important;gap:8px!important;padding:10px 12px 12px 12px!important;
  border-top:1px solid var(--pt-blue-line)!important;justify-content:flex-end!important;
  background:linear-gradient(180deg, var(--pt-bg-a35), rgba(0,0,0,0))!important;
}
body.pa-theme .cll-modal #cll-message-send,
body.pa-theme .cll-modal #cll-message-cancel{
  all:unset;cursor:pointer;padding:7px 11px;border-radius:10px;font-weight:700;font-size:12.5px;
  border:1px solid var(--pt-blue-line);box-shadow:0 2px 10px var(--pt-black-a35);
  background:var(--pt-grad-panel);color:var(--pt-accent-hi);
}
body.pa-theme .cll-modal #cll-message-send{color:var(--pt-text-yellow);}


.header-title{
  display:flex !important;
  align-items:center !important;
  justify-content:space-between !important;
  gap:10px !important;
  padding:4px 8px !important;
  background-color:var(--pt-panel2) !important;
  border:1px solid var(--pt-text-yellow) !important;
  border-radius:5px !important;
  color:var(--pt-text-yellow) !important;
  line-height:1 !important;
}

.stats-button{display:inline-block;position:relative;z-index:2;}

.stats-button .button.small.green.stats-expand{
  --btn-radius:10px;
  --btn-border:var(--pt-blue-line);
  --btn-bg1:linear-gradient(180deg, var(--pt-panel-a96), var(--pt-panel-a88));
  --btn-bg2:linear-gradient(180deg, var(--pt-green-a25), var(--pt-green-a10));
  --btn-glow:0 6px 18px var(--pt-black-a45),0 0 14px var(--pt-green-a18);
  position:relative;
  display:inline-flex;
  align-items:center;
  justify-content:center;
  gap:8px;
  padding:6px 12px;
  min-height:28px;
  border-radius:var(--btn-radius);
  border:1px solid var(--btn-border);
  box-shadow:var(--btn-glow);
  cursor:pointer;
  user-select:none;
  -webkit-tap-highlight-color:transparent;
  transition:transform .12s ease,box-shadow .12s ease,border-color .12s ease;
  background:var(--btn-bg1),var(--btn-bg2);
}
.stats-button .button.small.green.stats-expand .background{
  position:absolute;inset:0;border-radius:inherit;pointer-events:none;
  background:radial-gradient(120% 120% at 50% 0%, var(--pt-green-a16), rgba(0,0,0,0) 60%),linear-gradient(180deg, var(--pt-accent-a10), rgba(0,0,0,0));
  box-shadow:inset 0 0 0 1px var(--pt-green-a15);
}
.stats-button .button.small.green.stats-expand .label{
  position:relative;z-index:1;color:var(--pt-text-yellow);
  font-weight:700;font-size:12.5px;letter-spacing:.3px;
  text-shadow:0 0 8px var(--pt-green-a35);line-height:1;padding-right:14px;
}
.stats-button .button.small.green.stats-expand .label::after{
  content:"▸";position:absolute;right:0;top:50%;transform:translateY(-50%) rotate(0deg);
  font-weight:900;opacity:.9;transition:transform .15s ease,opacity .15s ease;
}
.stats-button .button.small.green.stats-expand:hover{
  transform:translateY(-1px);
  box-shadow:0 8px 22px var(--pt-black-a55),0 0 18px var(--pt-green-a32);
  border-color:var(--pt-green-a55);
}
.stats-button .button.small.green.stats-expand:focus-visible{
  outline:none;
  box-shadow:0 0 0 2px var(--pt-accent-hi-a45),0 0 22px var(--pt-green-a45);
}
.stats-button .button.small.green.stats-expand:active{
  transform:translateY(0);
  box-shadow:0 4px 12px var(--pt-black-a55),0 0 10px var(--pt-green-a25);
}
.stats-button .button.small.green.stats-expand.is-open .label::after,
.stats-button .button.small.green.stats-expand[aria-expanded="true"] .label::after{
  transform:translateY(-50%) rotate(90deg);opacity:1;
}
.stats-button .button.small.green.stats-expand.is-open,
.stats-button .button.small.green.stats-expand[aria-expanded="true"]{
  border-color:var(--pt-green-a70);
  box-shadow:0 8px 22px var(--pt-black-a55),0 0 22px var(--pt-green-a38);
}
.stats-button .button.small.green.stats-expand.is-disabled,
.stats-button .button.small.green.stats-expand[aria-disabled="true"]{
  opacity:.55;filter:grayscale(.25);pointer-events:none;box-shadow:none;
}

.chat-channel-card-wrapper.tabs-nav{
  border:none!important;
  box-shadow:inset 0 0 0 1px var(--pt-blue-line),0 8px 26px var(--pt-black-a45),inset 0 0 0 1px var(--pt-blue-line-soft);
}
.chat-channel-card.card{
  border:none!important;
  --ringW:1px;
  --ringC:var(--pt-channel-ring);
  box-shadow:
    inset 0 0 0 var(--ringW) var(--ringC),
    0 4px 14px var(--pt-black-a45),
    inset 0 0 0 1px var(--pt-blue-line-soft);
  transition:box-shadow .12s ease,background .12s ease,transform .12s ease;
}

.chat-channel-card.card:hover{
  --ringW:1.5px;
  --ringC:var(--pt-btn-border-hover);
  box-shadow:
    inset 0 0 0 var(--ringW) var(--ringC),
    0 8px 22px var(--pt-black-a55),
    0 0 18px var(--pt-btn-glow-strong);
  transform:translateY(-1px);
}

.chat-channel-card.card:focus-visible{
  outline:none;
  --ringW:2px;
  --ringC:var(--pt-btn-border-focus);
  box-shadow:
    inset 0 0 0 var(--ringW) var(--ringC),
    0 0 0 2px var(--pt-accent-hi-a25),
    0 0 22px var(--pt-btn-glow-strong);
}

.chat-channel-card.card.active{
  --ringW:2px;
  --ringC:var(--pt-channel-ring-active);
  box-shadow:
    inset 0 0 0 var(--ringW) var(--ringC),
    0 10px 26px var(--pt-black-a55),
    0 0 22px var(--pt-channel-glow-active);
}

.chat-channel-card .chat-channel-not-read-counter{
  border:none!important;
  box-shadow:
    inset 0 0 0 1px var(--pt-white-a25),
    0 6px 16px var(--pt-black-a45),
    0 0 12px var(--pt-channel-unread-glow);
}
`;

        // ---------- kolory ----------
        function hexToRgb(hex) {
            let h = String(hex || '').trim().replace('#', '');
            if (h.length === 3) h = h.split('').map((x) => x + x).join('');
            if (!/^[0-9a-f]{6}$/i.test(h)) return [0, 0, 0];
            return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
        }
        function rgbToHex(rgb) {
            return '#' + rgb.map((n) => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, '0')).join('').toUpperCase();
        }
        function rgba(hex, a) {
            const [r, g, b] = hexToRgb(hex);
            return `rgba(${r},${g},${b},${a})`;
        }
        function mix(a, b, t) {
            const x = hexToRgb(a);
            const y = hexToRgb(b);
            return rgbToHex(x.map((v, i) => v + (y[i] - v) * t));
        }
        function toHsl(hex) {
            const [r, g, b] = hexToRgb(hex).map((v) => v / 255);
            const max = Math.max(r, g, b);
            const min = Math.min(r, g, b);
            const l = (max + min) / 2;
            let h = 0;
            let s = 0;
            if (max !== min) {
                const d = max - min;
                s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
                if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
                else if (max === g) h = (b - r) / d + 2;
                else h = (r - g) / d + 4;
                h *= 60;
            }
            return [h, s * 100, l * 100];
        }
        function fromHsl(h, s, l) {
            h = ((h % 360) + 360) % 360;
            s /= 100;
            l /= 100;
            const k = (n) => (n + h / 30) % 12;
            const a = s * Math.min(l, 1 - l);
            const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
            return rgbToHex([f(0) * 255, f(8) * 255, f(4) * 255]);
        }
        const isHex = (v) => /^#[0-9a-f]{6}$/i.test(String(v || ''));

        // ---------- paleta ----------
        function basePalette() {
            if (state.ptPreset === 'custom') {
                const c = state.ptCustom || {};
                const def = PRESETS[0];
                return {
                    bg: isHex(c.bg) ? c.bg : def.bg,
                    panel: isHex(c.panel) ? c.panel : def.panel,
                    accent: isHex(c.accent) ? c.accent : def.accent,
                    text: isHex(c.text) ? c.text : def.text,
                };
            }
            return PRESETS.find((p) => p.id === state.ptPreset) || PRESETS[0];
        }

        function palette() {
            const p = basePalette();
            const [h, s, l] = toHsl(p.accent);
            return {
                bg: p.bg,
                panel: p.panel,
                panel2: p.panel2 || mix(p.panel, p.text, 0.06),
                accent: p.accent,
                accentHi: p.accentHi || fromHsl(h, Math.min(100, s + 17), Math.min(78, Math.max(55, l + 24))),
                text: p.text,
                hl: p.hl || fromHsl(h + 50, 100, 65),
            };
        }

        function buildVars(p) {
            const v = [];
            const add = (name, val) => v.push(`  --pt-${name}:${val};`);
            add('bg', p.bg);
            add('panel', p.panel);
            add('panel2', p.panel2);
            add('accent', p.accent);
            add('accent-hi', p.accentHi);
            add('text', p.text);
            add('text-yellow', p.hl);
            add('flash', '#FFFFFF');
            add('black', '#000000');
            [35, 45, 55, 60].forEach((a) => add(`black-a${a}`, `rgba(0,0,0,.${a})`));
            [['03', '.03'], ['06', '.06'], ['25', '.25']].forEach(([n, a]) => add(`white-a${n}`, `rgba(255,255,255,${a})`));
            add('blue-line', rgba(p.accentHi, 0.28));
            add('blue-line-soft', rgba(p.accentHi, 0.12));
            add('blue-soft-a10', rgba(p.accentHi, 0.10));
            [['05', 0.05], ['25', 0.25], ['35', 0.35], ['40', 0.40], ['45', 0.45], ['55', 0.55], ['65', 0.65]]
                .forEach(([n, a]) => add(`bg-a${n}`, rgba(p.bg, a)));
            [78, 88, 90, 92, 96].forEach((a) => add(`panel-a${a}`, rgba(p.panel, a / 100)));
            [95, 96].forEach((a) => add(`panel2-a${a}`, rgba(p.panel2, a / 100)));
            [['05', 0.05], ['06', 0.06], ['10', 0.10], ['18', 0.18], ['22', 0.22], ['25', 0.25], ['35', 0.35], ['45', 0.45], ['60', 0.60]]
                .forEach(([n, a]) => add(`accent-a${n}`, rgba(p.accent, a)));
            [25, 45, 55].forEach((a) => add(`accent-hi-a${a}`, rgba(p.accentHi, a / 100)));
            [10, 15, 16, 18, 25, 32, 35, 38, 45, 55, 70].forEach((a) => add(`green-a${a}`, rgba(p.hl, a / 100)));
            add('navy-glow-strong', rgba(p.accentHi, 0.65));
            add('navy-glow-mid', rgba(p.accentHi, 0.40));
            add('navy-glow-soft', rgba(p.accentHi, 0.20));
            add('btn-border', 'var(--pt-blue-line)');
            add('btn-border-hover', rgba(p.accentHi, 0.65));
            add('btn-border-focus', rgba(p.accentHi, 0.85));
            add('btn-glow', rgba(p.accentHi, 0.18));
            add('btn-glow-strong', rgba(p.accentHi, 0.32));
            add('msg-glow', rgba(p.accentHi, 0.22));
            add('msg-glow-strong', rgba(p.accentHi, 0.38));
            add('msg-focus-ring', rgba(p.accentHi, 0.55));
            add('channel-ring', rgba(p.accentHi, 0.40));
            add('channel-ring-active', rgba(p.accentHi, 0.70));
            add('channel-glow-active', rgba(p.accentHi, 0.35));
            add('channel-unread-glow', rgba(p.accentHi, 0.35));
            add('grad-panel', 'linear-gradient(180deg, var(--pt-panel2), var(--pt-panel))');
            add('grad-panel-glass', 'linear-gradient(180deg, var(--pt-panel-a92), var(--pt-panel-a78))');
            add('grad-header', 'linear-gradient(180deg, var(--pt-accent-a18), var(--pt-accent-a05)), linear-gradient(180deg, var(--pt-panel2), var(--pt-panel))');
            return `:root{\n${v.join('\n')}${TIP_VARS}\n}`;
        }

        // ---------- cienie: reguły wyłączające box-shadow, budowane z CSS motywu ----------
        function groupForSelector(sel) {
            if (sel.includes('.tip-wrapper')) return 'pa-ns-tips';
            if (sel.trim() === '.interface-layer') return 'pa-ns-frame';
            if (/button|btn|slot|card|stats-expand|\.item\b|glass|\.inner\b|counter|textarea|cll-min-lvl|cll-max-lvl|cll-hot-img/.test(sel)) return 'pa-ns-btn';
            return 'pa-ns-win';
        }
        function prefixSelector(sel, cls) {
            sel = sel.trim();
            if (sel.startsWith('body.pa-theme')) return sel.replace('body.pa-theme', `body.pa-theme.${cls}`);
            return `body.${cls} ${sel}`;
        }
        let shadowCssCache = '';
        function buildShadowCss() {
            if (shadowCssCache) return shadowCssCache;
            const out = [];
            const re = /([^{}]+)\{([^{}]*)\}/g;
            let m;
            while ((m = re.exec(CSS))) {
                const body = m[2];
                if (!/(^|[;{\s])box-shadow\s*:/.test(body)) continue;
                const sels = m[1].split(',').map((x) => x.trim()).filter(Boolean);
                sels.forEach((sel) => {
                    const cls = groupForSelector(sel);
                    out.push(`${prefixSelector(sel, cls)}{box-shadow:none!important;}`);
                });
            }
            out.push('body.pa-ns-btn .widget-in-interface-bar.widget-button .icon{filter:none!important;}');
            shadowCssCache = out.join('\n');
            return shadowCssCache;
        }

        function ensureStyle(id, text) {
            let el = document.getElementById(id);
            if (!el) {
                el = document.createElement('style');
                el.id = id;
                (document.head || document.documentElement).appendChild(el);
            }
            if (el.textContent !== text) el.textContent = text;
        }

        function apply() {
            const body = document.body;
            if (!state.ptEnabled) {
                [STYLE_ID, VARS_ID, SHADOW_ID].forEach((id) => document.getElementById(id)?.remove());
                if (body) {
                    body.classList.remove('pa-theme');
                    SHADOW_GROUPS.forEach((g) => body.classList.remove(g.cls));
                }
                return;
            }
            ensureStyle(VARS_ID, buildVars(palette()));
            ensureStyle(STYLE_ID, CSS);
            ensureStyle(SHADOW_ID, buildShadowCss());
            if (body) {
                body.classList.add('pa-theme');
                SHADOW_GROUPS.forEach((g) => body.classList.toggle(g.cls, state[g.key] === false));
            }
        }

        // ---------- ustawienia w karcie dodatku ----------
        function settingsHtml() {
            const swatch = (p) => `
                <button type="button" class="pa-pt-preset" data-pa-pt-preset="${p.id}" title="${p.name}">
                  <span class="pa-pt-dots">${[p.bg, p.panel, p.accent, p.text].map((c) => `<i style="background:${c}"></i>`).join('')}</span>
                  <span>${p.name}</span>
                </button>`;
            const custom = `
                <button type="button" class="pa-pt-preset" data-pa-pt-preset="custom" title="Własna paleta">
                  <span class="pa-pt-dots" data-pa-pt-custom-dots></span>
                  <span>Własny</span>
                </button>`;
            return `
              <div class="pa-sub">Paleta kolorów</div>
              <div class="pa-pt-carousel">
                <button type="button" class="pa-pt-arrow" data-pa-pt-scroll="-1" title="Poprzednie">‹</button>
                <div class="pa-pt-track" data-pa-pt-track>${PRESETS.map(swatch).join('')}${custom}</div>
                <button type="button" class="pa-pt-arrow" data-pa-pt-scroll="1" title="Następne">›</button>
              </div>
              <div class="pa-pt-custom" data-pa-pt-custom>
                <div class="pa-pt-colors">
                  ${CUSTOM_KEYS.map(([k, label]) => `<label class="pa-pt-color"><input type="color" data-pa-pt-color="${k}"><span>${label}</span></label>`).join('')}
                </div>
                <p class="pa-hint">Jaśniejszy akcent, linie, poświaty i kolor wyróżnień są wyliczane automatycznie z tych 4 kolorów. Zmiany widać od razu.</p>
              </div>
              <div class="pa-sub">Cienie (box-shadow)</div>
              ${SHADOW_GROUPS.map((g) => `<label class="pa-check"><input type="checkbox" data-pa-opt="${g.key}"> ${g.label}</label>`).join('')}
              <p class="pa-hint">Kolory ramek i poświat tipów przedmiotów (legendarne, heroiczne, unikatowe, ulepszone, zwykłe) są zawsze zachowane.</p>`;
        }

        function renderSettings(modal) {
            if (!modal) return;
            const active = state.ptPreset || PRESETS[0].id;
            modal.querySelectorAll('[data-pa-pt-preset]').forEach((b) => {
                b.classList.toggle('pa-on', b.getAttribute('data-pa-pt-preset') === active);
            });
            const box = modal.querySelector('[data-pa-pt-custom]');
            if (box) box.classList.toggle('pa-open', active === 'custom');
            const c = state.ptCustom || {};
            const def = PRESETS[0];
            modal.querySelectorAll('[data-pa-pt-color]').forEach((input) => {
                const k = input.getAttribute('data-pa-pt-color');
                const val = isHex(c[k]) ? c[k] : def[k];
                if (document.activeElement !== input) input.value = val.toLowerCase();
            });
            const dots = modal.querySelector('[data-pa-pt-custom-dots]');
            if (dots) {
                dots.innerHTML = CUSTOM_KEYS.map(([k]) => `<i style="background:${isHex(c[k]) ? c[k] : def[k]}"></i>`).join('');
            }
        }

        function setPreset(id) {
            if (id === 'custom') {
                const c = state.ptCustom || {};
                // pierwszy raz: własna paleta startuje od aktualnie wybranej
                if (!CUSTOM_KEYS.every(([k]) => isHex(c[k]))) {
                    const from = basePalette();
                    state.ptCustom = {};
                    CUSTOM_KEYS.forEach(([k]) => { state.ptCustom[k] = from[k]; });
                }
            } else if (!PRESETS.some((p) => p.id === id)) {
                return;
            }
            state.ptPreset = id;
            saveSettings();
            apply();
            applyTheme();
        }

        function setCustomColor(key, value) {
            if (!isHex(value) || !CUSTOM_KEYS.some(([k]) => k === key)) return;
            state.ptCustom = Object.assign({}, state.ptCustom || {}, { [key]: value.toUpperCase() });
            state.ptPreset = 'custom';
            saveSettings();
            apply();
            applyTheme();
        }

        return { apply, palette, settingsHtml, renderSettings, setPreset, setCustomColor };
    })();

    // ------------------------------------------------------------------
    //  SZANSA NA ŁUP (BETA) – % nad przedmiotami w oknie łupów + puls legend.
    //  Odczyt prosto z okna łupów (.loot-wnd): decyzja z data-state, rzadkość
    //  z data-item-type. Szansa = 100% / liczba chętnych w grupie z najwyższym
    //  priorytetem. Gracze z profesją przedmiotu zawsze liczeni jako „Chcę bardzo”.
    // ------------------------------------------------------------------
    const lootChance = (function () {
        const MUST = 1;
        const WANT = 0;
        const NOT = -1;

        const lootItems = {};        // id -> { reqp } – z pakietów „item” (loc: l)
        let fightWarriors = {};      // id -> { id, prof, team }
        let partyMembers = {};       // id -> { id, prof }
        let pollTimer = null;

        function heroId() {
            return Number(PAGE.Engine?.hero?.d?.id || PAGE.hero?.id || 0);
        }
        function heroProf() {
            return String(PAGE.Engine?.hero?.d?.prof || PAGE.hero?.prof || fightWarriors[heroId()]?.prof || '');
        }
        function parseStat(stat) {
            const out = {};
            String(stat || '').split(';').forEach((part) => {
                if (!part) return;
                const i = part.indexOf('=');
                if (i < 0) out[part] = true;
                else out[part.slice(0, i)] = part.slice(i + 1);
            });
            return out;
        }

        // wymagana profesja przedmiotu: z pakietu, a awaryjnie z magazynu przedmiotów gry
        function itemReqp(id) {
            if (lootItems[id]) return lootItems[id].reqp;
            try {
                const it = PAGE.Engine?.items?.getItemById?.(id) || PAGE.g?.item?.[id];
                const stat = it?.stat ?? it?.d?.stat;
                if (stat) return String(parseStat(stat).reqp || '');
                const cached = it?._cachedStats?.reqp;
                if (cached) return String(cached);
            } catch (_) {}
            return '';
        }

        function readEngineParty() {
            try {
                const src = PAGE.Engine?.party;
                const members = src?.getMembers?.() || src?.members || src?.d?.members;
                if (!members || typeof members !== 'object') return;
                Object.keys(members).forEach((key) => {
                    const m = members[key] || {};
                    const d = m.d || m;
                    const id = Number(d.id ?? key);
                    if (!id || partyMembers[id]) return;
                    partyMembers[id] = { id, prof: d.prof || '', nick: d.nick || d.name || '', lvl: d.lvl };
                });
            } catch (_) {}
        }

        // gracze w losowaniu: drużyna, a gdy jej brak – moja strona ostatniej walki
        function participants() {
            const me = heroId();
            // walka solo (po mojej stronie tylko ja) – nikt z dawnej drużyny nie bierze udziału w losowaniu
            const myTeam = fightWarriors[me]?.team;
            if (myTeam !== undefined) {
                const allies = Object.values(fightWarriors).filter((w) => w.id > 0 && w.team === myTeam);
                if (allies.length === 1 && allies[0].id === me) {
                    const hd0 = PAGE.Engine?.hero?.d || PAGE.hero || {};
                    return [{ id: me, prof: heroProf(), nick: hd0.nick || '', lvl: hd0.lvl }];
                }
            }
            if (Object.keys(partyMembers).length < 2) readEngineParty();
            let list = Object.values(partyMembers).map((m) => ({ id: m.id, prof: m.prof || fightWarriors[m.id]?.prof || '', nick: m.nick || fightWarriors[m.id]?.nick || '', lvl: m.lvl || fightWarriors[m.id]?.lvl }));
            if (list.length < 2) {
                list = myTeam === undefined ? [] : Object.values(fightWarriors)
                    .filter((w) => w.id > 0 && w.team === myTeam)
                    .map((w) => ({ id: w.id, prof: w.prof || '', nick: w.nick || '', lvl: w.lvl }));
            }
            const mine = list.find((p) => p.id === me);
            const hd = PAGE.Engine?.hero?.d || PAGE.hero || {};
            if (mine) {
                if (!mine.prof) mine.prof = heroProf();
                if (!mine.nick) mine.nick = hd.nick || '';
                if (!mine.lvl) mine.lvl = hd.lvl;
            } else list.push({ id: me, prof: heroProf(), nick: hd.nick || '', lvl: hd.lvl });
            return list;
        }

        const profFits = (reqp, prof) => !reqp || (Boolean(prof) && reqp.includes(prof));

        function readDecision(wrapper) {
            const st = String(wrapper.getAttribute('data-state') || '').toLowerCase();
            if (st) {
                if (st.includes('not') || st.includes('no')) return NOT;
                if (st.includes('must') || st.includes('very') || st.includes('need')) return MUST;
                if (st.includes('want')) return WANT;
            }
            const text = (wrapper.querySelector('.text-info')?.textContent || '').toLowerCase();
            if (text.includes('nie chc')) return NOT;
            if (text.includes('bardzo')) return MUST;
            return WANT;
        }

        function wrapperItemId(wrapper) {
            const attr = wrapper.getAttribute('loot-id');
            if (attr) return attr;
            const cls = Array.from(wrapper.querySelector('.item')?.classList || []).find((c) => c.startsWith('item-id-'));
            return cls ? cls.slice(8) : '';
        }

        let playersSnap = null;

        // kolos: pod przedmiotem zamiast decyzji jest nick właściciela (albo pakiet z own)
        function colossusOwner(wrapper, id) {
            const me = heroId();
            const info = lootItems[id];
            if (info && info.loc === 'k' && info.own) return { mine: Number(info.own) === me, name: '' };
            const txt = (wrapper.querySelector('.text-info')?.textContent || '').trim();
            if (!txt || /chc|potrzeb/i.test(txt)) return null;
            const myNick = String(PAGE.Engine?.hero?.d?.nick || PAGE.hero?.nick || '').trim().toLowerCase();
            const short = txt.replace(/(\.\.\.|…)$/, '').trim().toLowerCase();
            const mine = Boolean(myNick) && (short === myNick || (txt.length !== short.length && myNick.startsWith(short)));
            return { mine, name: txt };
        }

        function chanceFor(reqp, decision, players) {
            if (decision === NOT) return 0;
            // przedmiot bez profesji: „Chcę bardzo” nic nie daje – dzielimy na całą drużynę
            if (!reqp) return 100 / players.length;
            const me = heroId();
            const myProf = players.find((p) => p.id === me)?.prof || '';
            // „Chcę bardzo” działa tylko przy pasującej profesji (nieznana profesja = ufamy wyborowi)
            const myMust = decision === MUST && (!myProf || profFits(reqp, myProf));
            // pozostali z profesją przedmiotu zawsze liczeni jako „Chcę bardzo”
            const othersMust = reqp ? players.filter((p) => p.id !== me && profFits(reqp, p.prof)).length : 0;
            const mustCount = othersMust + (myMust ? 1 : 0);
            if (mustCount > 0) return myMust ? 100 / mustCount : 0;
            return 100 / players.length;
        }

        // szanse wszystkich graczy: moja decyzja znana, pozostali z profesją przedmiotu = „Chcę bardzo”, reszta = „Chcę”
        function distribute(reqp, decision, players) {
            const me = heroId();
            const rows = players.map((p) => {
                let dec;
                if (p.id === me) {
                    dec = decision;
                    if (dec === MUST && reqp && p.prof && !profFits(reqp, p.prof)) dec = WANT;
                } else dec = reqp && profFits(reqp, p.prof) ? MUST : WANT;
                if (!reqp && dec === MUST) dec = WANT;
                return { p, dec, pct: 0 };
            });
            const must = rows.filter((r) => r.dec === MUST);
            const pool = must.length ? must : rows.filter((r) => r.dec === WANT);
            pool.forEach((r) => { r.pct = 100 / pool.length; });
            return rows;
        }

        function pctClass(pct, decision) {
            if (decision === NOT) return 'pa-lc-off';
            if (pct >= 50) return 'pa-lc-hi';
            if (pct >= 20) return 'pa-lc-mid';
            return 'pa-lc-low';
        }

        // ---------- tip po najechaniu na % ----------
        const PROF_NAME = { w: 'Wojownik', p: 'Paladyn', b: 'Tancerz ostrzy', m: 'Mag', t: 'Tropiciel', h: 'Łowca' };
        let lcTip = null;
        let lcTipFor = null;

        function fmtPct(v) {
            const r = Math.round(v * 10) / 10;
            return `${Number.isInteger(r) ? r : r.toFixed(1)}%`;
        }

        function tipHtml(info) {
            const me = heroId();
            const e = escapeHtmlPa;
            const name = info.name ? `<span class="pa-st-name">${e(info.name)}</span>` : '<span class="pa-st-name">Kto może zdobyć</span>';
            // kolor kropki = rzadkość przedmiotu: zwykły szary, unikat żółty, heroik niebieski, legenda czerwona
            const RARITY_COL = { 't-norm': '#9aa0ad', 't-uniupg': '#ffd23f', 't-uni': '#ffd23f', 't-her': '#3d8bff', 't-leg': '#ff3b3b', 't-upgraded': '#ff54d7', 't-art': '#ff7a1a' };
            const color = RARITY_COL[info.rarity] || '#9aa0ad';
            const head = `<div class="pa-st-head" style="--st-c:${color}"><span class="pa-st-dot"></span>${name}</div>`;
            if (info.owner) {
                return head + `<div class="pa-st-simple">Łup z kolosa – bez losowania.<br>Właściciel: <b style="color:${info.owner.mine ? '#5be38a' : 'var(--pa-text)'}">${info.owner.mine ? 'ty' : e(info.owner.name || '?')}</b></div>`;
            }
            const profs = info.reqp ? info.reqp.split('').map((c) => PROF_NAME[c] || c).join(', ') : 'każda';
            const rows = info.rows.slice().sort((a, b) => b.pct - a.pct || (a.p.id === me ? -1 : 0));
            const decLabel = (r) => r.p.id === me
                ? (r.dec === NOT ? 'Nie chcę' : r.dec === MUST ? 'Chcę bardzo' : 'Chcę')
                : (r.dec === MUST ? 'Chcę bardzo*' : 'Chcę*');
            const list = rows.map((r) => {
                const mine = r.p.id === me;
                const c = r.pct >= 50 ? '#5be38a' : r.pct >= 20 ? '#ffd84d' : r.pct > 0 ? '#ff6b6b' : '#8a90a0';
                const nick = r.p.nick || (mine ? 'ty' : `#${r.p.id}`);
                const lvl = r.p.lvl ? ` <em>${r.p.lvl}${e(r.p.prof || '')}</em>` : (r.p.prof ? ` <em>${e(r.p.prof)}</em>` : '');
                return `<div class="pa-lc-row${mine ? ' pa-lc-me' : ''}${r.pct ? '' : ' pa-lc-zero'}">
                    <div class="pa-lc-row-top"><span class="pa-lc-nick">${e(nick)}${lvl}</span><b style="color:${c}">${fmtPct(r.pct)}</b></div>
                    <div class="pa-lc-row-sub"><span>${decLabel(r)}</span></div>
                    <div class="pa-lc-bar"><i style="width:${Math.max(0, Math.min(100, r.pct))}%;background:${c}"></i></div>
                  </div>`;
            }).join('');
            return head +
                `<div class="pa-st-tags"><span class="pa-st-tag">Profesja: ${e(profs)}</span><span class="pa-st-tag">Graczy: ${rows.length}</span></div>` +
                `<div class="pa-lc-rows">${list}</div>` +
                '<div class="pa-st-hint">* decyzje innych nieznane – z profesją przedmiotu liczeni jako „Chcę bardzo”, pozostali jako „Chcę”.</div>';
        }

        function showLcTip(badge) {
            const info = badge.__paLc;
            if (!info) return hideLcTip();
            if (!lcTip) {
                lcTip = document.createElement('div');
                lcTip.className = 'pa-tip pa-mm-stip pa-lc-tip';
                document.body.appendChild(lcTip);
            }
            // przy odświeżaniu zachowujemy przewinięcie listy graczy
            const prevScroll = lcTipFor === badge ? (lcTip.querySelector('.pa-lc-rows')?.scrollTop || 0) : 0;
            lcTipFor = badge;
            lcTip.innerHTML = tipHtml(info);
            const rowsBox = lcTip.querySelector('.pa-lc-rows');
            if (rowsBox && prevScroll) rowsBox.scrollTop = prevScroll;
            lcTip.style.display = 'block';
            const r = badge.getBoundingClientRect();
            const w = lcTip.offsetWidth;
            const h = lcTip.offsetHeight;
            let top = r.top - h - 8;
            if (top < 6) top = r.bottom + 8;
            const left = Math.max(6, Math.min(window.innerWidth - w - 6, r.left + r.width / 2 - w / 2));
            lcTip.style.left = `${left}px`;
            lcTip.style.top = `${Math.max(6, Math.min(window.innerHeight - h - 6, top))}px`;
            lcTip.classList.add('pa-show');
        }

        function hideLcTip() {
            lcTipFor = null;
            if (!lcTip) return;
            lcTip.classList.remove('pa-show');
            lcTip.style.display = 'none';
        }

        // kółko myszy nad % przewija listę graczy w dymku
        window.addEventListener('wheel', (e) => {
            if (!lcTipFor || !e.target.closest?.('.pa-lc-badge')) return;
            const rowsBox = lcTip?.querySelector('.pa-lc-rows');
            if (!rowsBox) return;
            e.preventDefault();
            e.stopPropagation();
            const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? rowsBox.clientHeight : 1;
            rowsBox.scrollTop += e.deltaY * unit;
        }, { capture: true, passive: false });

        document.addEventListener('mouseover', (e) => {
            const b = e.target.closest?.('.pa-lc-badge');
            if (b) {
                if (b !== lcTipFor) showLcTip(b);
            } else if (lcTipFor) hideLcTip();
        }, true);

        function render() {
            if (!state.lcEnabled) return clearDom();
            const wrappers = document.querySelectorAll('.loot-wnd .loot-item-wrapper, .loot-window .loot-item-wrapper');
            if (!wrappers.length || !Array.from(wrappers).some((w) => w.offsetParent !== null)) {
                playersSnap = null;
                return updateLegendFx();
            }
            // skład drużyny zamrażamy na czas jednego okna łupów – procenty nie skaczą w trakcie losowania
            // (lista może tylko urosnąć, gdy dane drużyny dojdą później – nigdy nie maleje)
            const current = participants();
            if (!playersSnap || current.length > playersSnap.length) playersSnap = current;
            const players = playersSnap;
            wrappers.forEach((wrapper) => {
                const itemEl = wrapper.querySelector('.item');
                if (!itemEl) return;
                const id = wrapperItemId(wrapper);
                const reqp = itemReqp(id);
                const decision = readDecision(wrapper);
                // łupy z kolosa: bez losowania, przedmiot przypisany od razu (pod nim nick właściciela)
                const owner = colossusOwner(wrapper, id);
                const rows = owner !== null ? null : distribute(reqp, decision, players);
                const pct = owner !== null
                    ? (owner.mine ? 100 : 0)
                    : (rows.find((r) => r.p.id === heroId())?.pct ?? chanceFor(reqp, decision, players));

                const slot = itemEl.parentElement || itemEl;
                if (getComputedStyle(slot).position === 'static') slot.style.position = 'relative';
                let badge = slot.querySelector(':scope > .pa-lc-badge');
                if (!badge) {
                    badge = document.createElement('div');
                    badge.className = 'pa-lc-badge';
                    slot.appendChild(badge);
                }
                const rounded = Math.round(pct * 10) / 10;
                const text = `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}%`;
                if (badge.textContent !== text) badge.textContent = text;
                const cls = `pa-lc-badge ${owner !== null ? (owner.mine ? 'pa-lc-hi' : 'pa-lc-off') : pctClass(pct, decision)}`;
                if (badge.className !== cls) badge.className = cls;
                badge.removeAttribute('title');
                badge.__paLc = { owner, rows, reqp, cls, rarity: itemEl.getAttribute('data-item-type') || '', name: lootItems[id]?.name || itemEl.getAttribute('data-name') || '' };
                if (lcTipFor === badge) showLcTip(badge);

                const isLeg = itemEl.getAttribute('data-item-type') === 't-leg' || Boolean(itemEl.querySelector('.highlight.t-leg'));
                itemEl.classList.toggle('pa-lc-leg', state.lcPulse && isLeg);
            });
            updateLegendFx();
        }

        // ---------- efekty legendy w oknie łupów ----------
        // warstwa „za” oknem (sibling przed oknem) + warstwa „przed” oknem (sibling po oknie)
        // + warstwa w środku okna (odblask). Obie warstwy zewnętrzne podążają za oknem co klatkę.
        const LC_FX_BASE = ['rays', 'fire', 'stars', 'wave', 'runes', 'shine', 'spot', 'storm'];
        const LC_FX_TITANS = ['orlica', 'krolik', 'baulus', 'arcymag', 'zoons', 'lowczyni', 'przyzywacz', 'magua', 'tezca', 'barbatos', 'tanroth'];
        const LC_FX = [...LC_FX_BASE, ...LC_FX_TITANS];
        const LC_FX_NAMES = {
            rays: 'Złote promienie', fire: 'Płomienie', stars: 'Gwiezdny pył', wave: 'Fala uderzeniowa',
            runes: 'Krąg runiczny', shine: 'Błysk i biegnąca ramka', spot: 'Reflektor', storm: 'Burza z piorunami',
            orlica: 'Dziewicza Orlica', krolik: 'Zabójczy Królik', baulus: 'Renegat Baulus', arcymag: 'Piekielny Arcymag',
            zoons: 'Versus Zoons', lowczyni: 'Łowczyni Wspomnień', przyzywacz: 'Przyzywacz Demonów', magua: 'Maddok Magua',
            tezca: 'Tezcatlipoca', barbatos: 'Barbatos', tanroth: 'Tanroth',
        };
        const scopeId = () => (state.lcFxScope === 'page' ? 'page' : 'game');

        // obszar efektu w układzie ekranu: okno gry (canvas) albo całe okno przeglądarki
        function scopeRect() {
            if (scopeId() === 'game') {
                const c = document.getElementById('GAME_CANVAS');
                if (c && c.offsetWidth > 50 && c.offsetHeight > 50) {
                    const r = c.getBoundingClientRect();
                    return { left: r.left, top: r.top, width: r.width, height: r.height, game: true };
                }
            }
            return { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight, game: false };
        }
        const RUNES = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ';
        let testUntil = 0;
        const fxId = () => (LC_FX.includes(state.lcFx) ? state.lcFx : 'rays');

        function runeSvg(r, count, size) {
            let t = '';
            for (let i = 0; i < count; i++) {
                const a = (i / count) * Math.PI * 2;
                const x = 50 + Math.cos(a) * r;
                const y = 50 + Math.sin(a) * r;
                const rot = (a * 180 / Math.PI) + 90;
                t += `<text x="${x.toFixed(2)}" y="${y.toFixed(2)}" font-size="${size}" fill="#ffb060" text-anchor="middle" dominant-baseline="central" transform="rotate(${rot.toFixed(1)} ${x.toFixed(2)} ${y.toFixed(2)})">${RUNES[i % RUNES.length]}</text>`;
            }
            return `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="${r + 6}" fill="none" stroke="#ff8a3a" stroke-width=".8" opacity=".9"/><circle cx="50" cy="50" r="${r - 6}" fill="none" stroke="#ff8a3a" stroke-width=".5" stroke-dasharray="2 2" opacity=".8"/>${t}</svg>`;
        }

        // ---------- motywy tytanów: rysowane na <canvas> (w obszarze okna gry albo całej przeglądarki) ----------
        const TITAN_FX = {
            orlica: { n: 'Dziewicza Orlica', edge: '#f3d68a', em: 'halo', ec: '#ffe7a3', p: [{ t: 'fall', s: 'bigfeather', c: ['#f6e3b0', '#e9cf8a', '#fff3d6'], n: 9 }, { t: 'wind', s: 'streak', c: ['#ffffff'], n: 8 }] },
            krolik: { n: 'Zabójczy Królik', edge: '#ff3355', em: 'eyes', ec: '#ff2240', p: [{ t: 'float', s: 'fur', c: ['#ffffff', '#ffe6ee', '#f2d4dc'], n: 30 }] },
            baulus: { n: 'Renegat Baulus', edge: '#ff8a1e', em: 'gear', ec: '#ffb347', p: [{ t: 'rise', s: 'spark', c: ['#ffd27a', '#ff8a1e', '#ff5a00'], n: 70 }] },
            arcymag: { n: 'Piekielny Arcymag', edge: '#ff5a00', em: 'fireballs', ec: '#ffb000', p: [] },
            zoons: { n: 'Versus Zoons', edge: '#c8a05a', em: 'gears', ec: '#d9b36a', p: [{ t: 'rise', s: 'smoke', c: ['#8a8a8a', '#b0b0b0'], n: 14 }] },
            lowczyni: { n: 'Łowczyni Wspomnień', edge: '#6fd4ff', em: 'moon', ec: '#bfeaff', p: [{ t: 'float', s: 'wisp', c: ['#6fd4ff', '#bfeaff', '#9b8cff'], n: 28 }, { t: 'float', s: 'shard', c: ['#cfefff', '#8fb8ff'], n: 18 }] },
            przyzywacz: { n: 'Przyzywacz Demonów', edge: '#ff2a00', em: 'pentacandle', ec: '#ff3b1f', p: [{ t: 'fall', s: 'ash', c: ['#555555', '#888888', '#ff5a2a'], n: 40 }] },
            magua: { n: 'Maddok Magua', edge: '#7dff3a', em: 'poison', ec: '#a6ff3d', p: [{ t: 'rise', s: 'vbubble', c: ['#7dff3a', '#a6ff3d'], n: 26 }, { t: 'rise', s: 'vbubble', c: ['#3dff7a', '#a6ff3d'], n: 22 }, { t: 'rise', s: 'smoke', c: ['#1f8a3f', '#2faa4a'], n: 16 }] },
            tezca: { n: 'Tezcatlipoca', edge: '#c0001a', em: 'slashes', ec: '#ff1a33', p: [{ t: 'fall', s: 'drop', c: ['#b3001b', '#ff2240'], n: 22 }] },
            barbatos: { n: 'Barbatos', edge: '#ff4a10', em: 'cornerfire', ec: '#ff7a1f', p: [] },
            tanroth: { n: 'Tanroth', edge: '#9fe6ff', em: 'icerain', ec: '#dff7ff', p: [] },
        };
        const BEHIND = ['gear', 'gears', 'moon', 'pentacandle', 'fireballs', 'cornerfire'];

        function titanRenderer(st, def) {
            const cv = st.back.querySelector('.pa-lc-cv');
            const x = cv.getContext('2d');
            let W = 0;
            let H = 0;
            let k = 1;
            let C = { x: 0, y: 0 };
            let parts = [];
            let slash = [];
            let cf = [];
            let ice = [];
            let icicles = [];
            let shards = [];
            let raf = 0;
            let alive = true;
            const t0 = performance.now();
            const rnd = (a, b) => a + Math.random() * (b - a);
            const R = () => ({ x: 0, y: 0, w: W, h: H });

            function mk(cfg, init) {
                const c = cfg.c[Math.floor(Math.random() * cfg.c.length)];
                const p = { cfg, c, s: cfg.s, a: rnd(0, 6.28), va: rnd(-0.03, 0.03), z: rnd(0.6, 1.4) * Math.min(1.5, k), life: 1, ph: rnd(0, 6.28) };
                if (cfg.t === 'fall') {
                    p.x = rnd(0, W); p.y = init ? rnd(0, H) : -10; p.vx = rnd(-0.3, 0.3); p.vy = rnd(0.6, 1.8);
                    if (cfg.s === 'bigfeather') { p.vy = rnd(0.25, 0.5); p.z = rnd(1.2, 2) * Math.min(1.5, k); }
                    if (cfg.s === 'tox') p.vy = rnd(1.5, 2.5);
                } else if (cfg.t === 'rise') {
                    p.x = rnd(0, W); p.y = init ? rnd(0, H) : H + 10; p.vx = rnd(-0.3, 0.3); p.vy = -rnd(0.6, 1.8) * (cfg.s === 'smoke' ? 0.4 : 1);
                } else if (cfg.t === 'wind') {
                    p.x = init ? rnd(0, W) : -30; p.y = rnd(0, H); p.vx = rnd(3, 5); p.vy = rnd(-0.2, 0.2);
                } else {
                    p.x = rnd(0, W); p.y = rnd(0, H); p.vx = rnd(-0.25, 0.25); p.vy = rnd(-0.25, 0.25);
                }
                return p;
            }
            function mkIce() {
                ice = [];
                [[95, 60, 0.55, 7], [135, 85, -0.38, 9], [175, 112, 0.27, 11]].forEach(([rx, ry, sp, n], ri) => {
                    for (let i = 0; i < n; i++) ice.push({ rx: rx * k, ry: ry * k, sp, a: i * 6.283 / n + ri, sz: rnd(5, 10) * k * (1 - ri * 0.12), rot: rnd(0, 6.28), vr: rnd(-0.04, 0.04), tw: rnd(0, 6.28) });
                });
            }
            function mkIcicle(init) {
                const z = rnd(0.6, 1.4);
                return {
                    x: rnd(-40, W), y: init ? rnd(-60, H) : -rnd(20, 120), vx: rnd(0.8, 1.4) * z, vy: rnd(5, 8) * z * Math.min(1.5, k),
                    len: rnd(14, 30) * z * Math.min(1.6, k), wd: rnd(2.5, 4.5) * z * Math.min(1.6, k), z, tw: rnd(0, 6.28),
                };
            }
            function spawnAll() {
                parts = [];
                shards = [];
                icicles = [];
                if (def.em === 'icerain') {
                    const m = Math.max(0.6, Math.min(2.6, (W * H) / (380 * 300)));
                    for (let i = 0; i < Math.round(34 * m); i++) icicles.push(mkIcicle(true));
                }
                const mult = Math.max(0.6, Math.min(2.6, (W * H) / (380 * 300)));
                def.p.forEach((cfg) => { for (let i = 0; i < Math.round(cfg.n * mult); i++) parts.push(mk(cfg, true)); });
                mkIce();
                setupCrosses();
            }
            function resize() {
                const w = Math.max(1, Math.round(parseFloat(st.back.style.getPropertyValue('--sw')) || window.innerWidth));
                const h = Math.max(1, Math.round(parseFloat(st.back.style.getPropertyValue('--sh')) || window.innerHeight));
                const cx = (parseFloat(st.back.style.getPropertyValue('--vx')) || w / 2) - (parseFloat(st.back.style.getPropertyValue('--sx')) || 0);
                const cy = (parseFloat(st.back.style.getPropertyValue('--vy')) || h / 2) - (parseFloat(st.back.style.getPropertyValue('--sy')) || 0);
                C = { x: cx, y: cy };
                if (w === W && h === H) return;
                W = w; H = h;
                const dpr = Math.min(2, window.devicePixelRatio || 1);
                cv.width = Math.round(W * dpr);
                cv.height = Math.round(H * dpr);
                cv.style.width = `${W}px`;
                cv.style.height = `${H}px`;
                x.setTransform(dpr, 0, 0, dpr, 0, 0);
                k = Math.max(0.8, Math.min(2.2, Math.min(W, H) / 300));
                spawnAll();
            }
            function gearShape(r, n, t) {
                x.beginPath();
                for (let i = 0; i < n; i++) {
                    const a0 = i * 6.283 / n;
                    const a1 = (i + 0.5) * 6.283 / n;
                    x.arc(0, 0, i % 2 ? r : r - t, a0, a1);
                }
                x.closePath();
                x.stroke();
            }
            function vignette(tt) {
                const r = R();
                const g = x.createRadialGradient(C.x, C.y, Math.min(r.w, r.h) * 0.3, C.x, C.y, Math.max(r.w, r.h) * 0.72);
                g.addColorStop(0, 'rgba(0,0,0,0)');
                g.addColorStop(1, def.edge);
                x.globalAlpha = 0.28 + 0.08 * Math.sin(tt * 2);
                x.fillStyle = g;
                x.fillRect(0, 0, r.w, r.h);
                x.globalAlpha = 1;
            }
            function screenFx(tt) {
                const r = R();
                const e = def.em;
                x.save();
                if (e === 'halo') {
                    x.globalCompositeOperation = 'lighter';
                    const g = x.createRadialGradient(C.x, -40, 10, C.x, -40, r.h * 0.9);
                    g.addColorStop(0, 'rgba(255,231,163,.35)');
                    g.addColorStop(1, 'rgba(255,231,163,0)');
                    x.fillStyle = g;
                    x.fillRect(0, 0, r.w, r.h);
                    for (let i = -3; i <= 3; i++) {
                        x.globalAlpha = 0.07 + 0.04 * Math.sin(tt * 1.2 + i);
                        x.fillStyle = '#ffe7a3';
                        x.beginPath();
                        x.moveTo(C.x + i * 8, 0);
                        x.lineTo(C.x + i * 70 * k - 26 * k, r.h);
                        x.lineTo(C.x + i * 70 * k + 26 * k, r.h);
                        x.fill();
                    }
                } else if (e === 'eyes') {
                    x.fillStyle = 'rgba(0,0,0,.35)';
                    x.fillRect(0, 0, r.w, r.h);
                    [[0.12, 0.2], [0.85, 0.18], [0.1, 0.78], [0.88, 0.72], [0.5, 0.08], [0.3, 0.9], [0.7, 0.92]].forEach(([sx, sy], i) => {
                        const bl = Math.sin(tt * 1.3 + i * 2.1);
                        if (bl < -0.2) return;
                        const ex = sx * r.w;
                        const ey = sy * r.h;
                        x.globalAlpha = Math.min(1, (bl + 0.2) * 1.5);
                        x.fillStyle = '#ff2240';
                        x.shadowColor = '#ff2240';
                        x.shadowBlur = 10;
                        [-7, 7].forEach((dx) => {
                            x.beginPath();
                            x.ellipse(ex + dx * k, ey, 3.2 * k, Math.max(0.6, 3.2 * k * Math.min(1, Math.abs(Math.sin(tt * 6 + i)) * 3)), 0, 0, 7);
                            x.fill();
                        });
                    });
                    x.shadowBlur = 0;
                    const ph = (tt * 0.45) % 1;
                    if (ph < 0.35) {
                        x.globalAlpha = 1 - ph / 0.35;
                        x.strokeStyle = '#ff2240';
                        x.lineWidth = 3;
                        for (let i = 0; i < 4; i++) {
                            x.beginPath();
                            x.arc(C.x + 95 * k + i * 8, C.y - 60 * k + Math.abs(i - 1.5) * 5, 5, 0, Math.PI);
                            x.stroke();
                        }
                    }
                } else if (e === 'poison') {
                    const fh = 90 * k;
                    const g = x.createLinearGradient(0, r.h, 0, r.h - fh);
                    g.addColorStop(0, 'rgba(60,200,80,.45)');
                    g.addColorStop(1, 'rgba(60,200,80,0)');
                    x.globalAlpha = 0.8 + 0.2 * Math.sin(tt);
                    x.fillStyle = g;
                    x.fillRect(0, r.h - fh, r.w, fh);
                } else if (e === 'slashes') {
                    if (Math.random() < 0.035) {
                        const ang = rnd(-0.9, -0.3) * (Math.random() < 0.5 ? 1 : -1);
                        slash.push({ t: tt, cx: rnd(0.15, 0.85) * r.w, cy: rnd(0.15, 0.85) * r.h, ang, L: rnd(140, 240) * k });
                    }
                    slash = slash.filter((s) => tt - s.t < 1.6);
                    slash.forEach((s) => {
                        const age = tt - s.t;
                        const draw = Math.min(1, age / 0.12);
                        x.save();
                        x.translate(s.cx, s.cy);
                        x.rotate(s.ang);
                        x.globalAlpha = Math.max(0, 1 - age / 1.6);
                        x.fillStyle = '#d1001f';
                        x.shadowColor = '#ff1a33';
                        x.shadowBlur = 8;
                        x.beginPath();
                        x.moveTo(-s.L / 2, 0);
                        x.quadraticCurveTo(0, -5, -s.L / 2 + s.L * draw, 0);
                        x.quadraticCurveTo(0, 3, -s.L / 2, 0);
                        x.fill();
                        if (age > 0.12) for (let i = 0; i < 4; i++) x.fillRect(-s.L / 2 + s.L * (i + 0.5) / 4, 0, 1.6, Math.min(30 * k, (age - 0.12) * 40 * (1 + i % 2)));
                        x.restore();
                    });
                    x.globalAlpha = 0.35;
                    const g = x.createLinearGradient(0, 0, 0, 40 * k);
                    g.addColorStop(0, '#8a0012');
                    g.addColorStop(1, 'rgba(138,0,18,0)');
                    x.fillStyle = g;
                    x.fillRect(0, 0, r.w, 40 * k);
                } else if (e === 'cornerfire') {
                    x.restore();
                    barbatosFx(tt);
                    x.save();
                } else if (e === 'icerain') {
                    const fg = x.createRadialGradient(C.x, C.y, Math.min(r.w, r.h) * 0.3, C.x, C.y, Math.max(r.w, r.h) * 0.72);
                    fg.addColorStop(0, 'rgba(190,235,255,0)');
                    fg.addColorStop(1, 'rgba(190,235,255,.5)');
                    x.fillStyle = fg;
                    x.fillRect(0, 0, r.w, r.h);
                    for (const c of icicles) {
                        c.x += c.vx;
                        c.y += c.vy;
                        c.tw += 0.15;
                        if (c.y > r.h - 4) {
                            const n = 4 + Math.floor(Math.random() * 4);
                            for (let i = 0; i < n; i++) shards.push({ x: c.x, y: r.h - 3, vx: rnd(-2.2, 2.2), vy: -rnd(1.5, 3.6), life: 0, max: rnd(22, 38), s: rnd(1.2, 2.6) * c.z });
                            Object.assign(c, mkIcicle(false));
                            continue;
                        }
                        const L = c.len;
                        const w = c.wd;
                        x.save();
                        x.translate(c.x, c.y);
                        x.rotate(Math.atan2(c.vy, c.vx) - Math.PI / 2);
                        const g = x.createLinearGradient(0, -L, 0, L * 0.35);
                        g.addColorStop(0, 'rgba(170,225,255,0)');
                        g.addColorStop(0.25, 'rgba(200,240,255,.55)');
                        g.addColorStop(1, 'rgba(255,255,255,.98)');
                        x.fillStyle = g;
                        x.beginPath();
                        x.moveTo(-w, -L * 0.55); x.lineTo(w, -L * 0.55); x.lineTo(w * 0.55, L * 0.15);
                        x.lineTo(0, L * 0.5); x.lineTo(-w * 0.55, L * 0.15);
                        x.closePath();
                        x.fill();
                        x.strokeStyle = 'rgba(255,255,255,.85)';
                        x.lineWidth = 0.7;
                        x.beginPath(); x.moveTo(-w * 0.25, -L * 0.5); x.lineTo(0, L * 0.45); x.stroke();
                        x.globalAlpha = 0.25;
                        x.strokeStyle = '#cfefff';
                        x.lineWidth = w * 0.8;
                        x.beginPath(); x.moveTo(0, -L * 0.6); x.lineTo(0, -L * 2.2); x.stroke();
                        const sp = Math.sin(c.tw);
                        if (sp > 0.92) {
                            x.globalCompositeOperation = 'lighter';
                            x.globalAlpha = (sp - 0.92) * 12;
                            x.fillStyle = '#ffffff';
                            x.beginPath(); x.moveTo(0, L * 0.5 - 7); x.lineTo(1, L * 0.5); x.lineTo(0, L * 0.5 + 7); x.lineTo(-1, L * 0.5); x.fill();
                            x.beginPath(); x.moveTo(-7, L * 0.5); x.lineTo(0, L * 0.5 - 1); x.lineTo(7, L * 0.5); x.lineTo(0, L * 0.5 + 1); x.fill();
                        }
                        x.restore();
                    }
                    if (shards.length > 600) shards.splice(0, shards.length - 600);
                    shards = shards.filter((q) => q.life < q.max);
                    x.fillStyle = '#e6f8ff';
                    for (const q of shards) {
                        q.life++;
                        q.x += q.vx;
                        q.y += q.vy;
                        q.vy += 0.18;
                        x.globalAlpha = 1 - q.life / q.max;
                        x.save();
                        x.translate(q.x, q.y);
                        x.rotate(q.life * 0.3);
                        x.beginPath(); x.moveTo(0, -q.s * 1.5); x.lineTo(q.s, q.s); x.lineTo(-q.s, q.s * 0.6); x.closePath(); x.fill();
                        x.restore();
                    }
                    x.globalAlpha = 1;
                    const bh = 26 * Math.min(1.6, k);
                    const bg = x.createLinearGradient(0, r.h, 0, r.h - bh);
                    bg.addColorStop(0, 'rgba(220,245,255,.55)');
                    bg.addColorStop(1, 'rgba(220,245,255,0)');
                    x.fillStyle = bg;
                    x.fillRect(0, r.h - bh, r.w, bh);
                } else if (e === 'icering') {
                    const fg = x.createRadialGradient(C.x, C.y, Math.min(r.w, r.h) * 0.35, C.x, C.y, Math.max(r.w, r.h) * 0.7);
                    fg.addColorStop(0, 'rgba(200,240,255,0)');
                    fg.addColorStop(1, 'rgba(200,240,255,.4)');
                    x.fillStyle = fg;
                    x.fillRect(0, 0, r.w, r.h);
                    x.translate(C.x, C.y);
                    x.globalAlpha = 0.25;
                    x.strokeStyle = '#dff7ff';
                    x.lineWidth = 1;
                    [95, 135, 175].forEach((rx) => { x.beginPath(); x.ellipse(0, 0, rx * k, rx * 0.66 * 0.75 * k, 0, 0, 7); x.stroke(); });
                    ice.forEach((c) => {
                        c.a += c.sp * 0.012;
                        c.rot += c.vr;
                        c.tw += 0.06;
                        const px = Math.cos(c.a) * c.rx;
                        const py = Math.sin(c.a) * c.ry * 0.75;
                        const dep = 0.7 + 0.3 * Math.sin(c.a);
                        const s = c.sz;
                        x.save();
                        x.translate(px, py);
                        x.rotate(c.rot);
                        x.scale(dep, dep);
                        x.globalAlpha = 0.9;
                        const g = x.createLinearGradient(-s, -s * 1.6, s, s * 1.6);
                        g.addColorStop(0, '#ffffff');
                        g.addColorStop(0.5, '#9fe6ff');
                        g.addColorStop(1, '#3fa8e0');
                        x.fillStyle = g;
                        x.beginPath();
                        x.moveTo(0, -s * 1.7); x.lineTo(s * 0.8, -s * 0.5); x.lineTo(s * 0.8, s * 0.5);
                        x.lineTo(0, s * 1.7); x.lineTo(-s * 0.8, s * 0.5); x.lineTo(-s * 0.8, -s * 0.5);
                        x.closePath();
                        x.fill();
                        x.strokeStyle = 'rgba(255,255,255,.8)';
                        x.lineWidth = 0.8;
                        x.beginPath(); x.moveTo(0, -s * 1.7); x.lineTo(0, s * 1.7); x.stroke();
                        const sp = Math.max(0, Math.sin(c.tw));
                        if (sp > 0.85) {
                            x.globalCompositeOperation = 'lighter';
                            x.globalAlpha = (sp - 0.85) * 6;
                            x.fillStyle = '#ffffff';
                            x.beginPath(); x.moveTo(0, -s * 2.6); x.lineTo(1.2, 0); x.lineTo(0, s * 2.6); x.lineTo(-1.2, 0); x.fill();
                            x.beginPath(); x.moveTo(-s * 2.6, 0); x.lineTo(0, 1.2); x.lineTo(s * 2.6, 0); x.lineTo(0, -1.2); x.fill();
                        }
                        x.restore();
                    });
                }
                x.restore();
            }
            // ---------- realistyczny ogień: cząsteczki płomieni (sprite + mieszanie „lighter”), dym i iskry ----------
            function sprite(stops, sz) {
                const c = document.createElement('canvas');
                c.width = c.height = sz;
                const g = c.getContext('2d');
                const gr = g.createRadialGradient(sz / 2, sz / 2, 0, sz / 2, sz / 2, sz / 2);
                stops.forEach(([o, col]) => gr.addColorStop(o, col));
                g.fillStyle = gr;
                g.fillRect(0, 0, sz, sz);
                return c;
            }
            let FS = null;
            let SMK = null;
            let FP = [];
            let FSm = [];
            let FE = [];
            let smokeRate = 0.35;          // ile wygasłych płomieni zamienia się w dym
            function fireInit() {
                if (FS) return;
                FS = [
                    sprite([[0, 'rgba(255,255,235,1)'], [0.25, 'rgba(255,230,140,.9)'], [0.6, 'rgba(255,170,50,.35)'], [1, 'rgba(255,120,0,0)']], 64),
                    sprite([[0, 'rgba(255,200,90,.95)'], [0.35, 'rgba(255,130,30,.7)'], [0.7, 'rgba(220,60,10,.25)'], [1, 'rgba(180,30,0,0)']], 64),
                    sprite([[0, 'rgba(230,80,20,.8)'], [0.45, 'rgba(170,30,5,.45)'], [1, 'rgba(90,10,0,0)']], 64),
                ];
                SMK = sprite([[0, 'rgba(40,34,32,.55)'], [0.5, 'rgba(35,30,28,.3)'], [1, 'rgba(30,26,24,0)']], 64);
            }
            const fnoise = (x0, y0, t) => Math.sin(x0 * 0.031 + t * 1.7) * Math.cos(y0 * 0.027 - t * 1.3) + 0.5 * Math.sin((x0 + y0) * 0.05 + t * 2.3);
            const flameP = (px, py, vx, vy, sz, life) => FP.push({ x: px, y: py, vx, vy, sz, life: 0, max: life });
            const smokeP = (px, py, vx, vy, sz, life) => FSm.push({ x: px, y: py, vx, vy, sz, life: 0, max: life });
            const emberP = (px, py, vx, vy) => FE.push({ x: px, y: py, vx, vy, life: 0, max: rnd(40, 90) });
            function fireStepDraw(tt) {
                for (const s of FSm) {
                    s.life++;
                    s.vx += fnoise(s.x, s.y, tt) * 0.03;
                    s.vy -= 0.012;
                    s.vx *= 0.985;
                    s.vy *= 0.985;
                    s.x += s.vx;
                    s.y += s.vy;
                }
                FSm = FSm.filter((s) => s.life < s.max);
                for (const p of FP) {
                    p.life++;
                    p.vx += fnoise(p.x, p.y, tt) * 0.09;
                    p.vy -= 0.05;
                    p.vx *= 0.97;
                    p.vy *= 0.97;
                    p.x += p.vx;
                    p.y += p.vy;
                }
                FP = FP.filter((p) => {
                    if (p.life >= p.max) {
                        if (Math.random() < smokeRate) smokeP(p.x, p.y, p.vx * 0.5, p.vy * 0.5 - 0.2, p.sz * 1.3, rnd(50, 90));
                        return false;
                    }
                    return true;
                });
                for (const e2 of FE) {
                    e2.life++;
                    e2.vx += fnoise(e2.x, e2.y, tt) * 0.05;
                    e2.vy -= 0.02;
                    e2.x += e2.vx;
                    e2.y += e2.vy;
                }
                FE = FE.filter((e2) => e2.life < e2.max);
                // limity – żeby na dużym ekranie nie przybywało bez końca
                if (FP.length > 1400) FP.splice(0, FP.length - 1400);
                if (FSm.length > 500) FSm.splice(0, FSm.length - 500);
                if (FE.length > 300) FE.splice(0, FE.length - 300);
                x.globalCompositeOperation = 'source-over';
                for (const s of FSm) {
                    const q = s.life / s.max;
                    const z = s.sz * (1 + q * 2.2);
                    x.globalAlpha = Math.min(1, q * 4) * (1 - q) * 0.85;
                    x.drawImage(SMK, s.x - z, s.y - z, z * 2, z * 2);
                }
                x.globalCompositeOperation = 'lighter';
                for (const p of FP) {
                    const q = p.life / p.max;
                    const spr = q < 0.3 ? FS[0] : q < 0.65 ? FS[1] : FS[2];
                    const z = p.sz * (1 - q * 0.55);
                    x.globalAlpha = (1 - q) * 0.9;
                    x.drawImage(spr, p.x - z, p.y - z * 1.15, z * 2, z * 2.3);
                }
                for (const e2 of FE) {
                    const q = e2.life / e2.max;
                    x.globalAlpha = (1 - q) * (0.6 + 0.4 * Math.random());
                    x.fillStyle = q < 0.5 ? '#ffe7a0' : '#ff8a2a';
                    x.fillRect(e2.x, e2.y, 1.6, 1.6);
                }
                x.globalAlpha = 1;
                x.globalCompositeOperation = 'source-over';
            }
            function arcymagFx(tt) {
                fireInit();
                const r = R();
                const rr = 110 * k;
                const n = 36;
                for (let i = 0; i < n; i++) {
                    if (Math.random() < 0.33) {
                        const a = i / n * 6.283 + tt * 0.15;
                        flameP(C.x + Math.cos(a) * rr, C.y + Math.sin(a) * rr * 0.62, rnd(-0.2, 0.2), -rnd(0.4, 1), rnd(5, 9) * k, rnd(14, 24));
                    }
                }
                x.save();
                x.globalCompositeOperation = 'lighter';
                x.strokeStyle = 'rgba(255,120,30,.35)';
                x.lineWidth = 2;
                x.beginPath(); x.ellipse(C.x, C.y, rr, rr * 0.62, 0, 0, 7); x.stroke();
                x.strokeStyle = 'rgba(255,200,90,.25)';
                x.setLineDash([3, 9]);
                x.lineDashOffset = -tt * 20;
                x.beginPath(); x.ellipse(C.x, C.y, rr * 1.22, rr * 0.62 * 1.22, 0, 0, 7); x.stroke();
                x.restore();
                const balls = [];
                for (let i = 0; i < 4; i++) {
                    const a = tt * 1.25 + i * Math.PI / 2;
                    const ox = C.x + Math.cos(a) * rr * 1.35;
                    const oy = C.y + Math.sin(a) * rr * 0.85;
                    const va = a + Math.PI / 2;
                    const sp = 1.25 * rr * 1.35 / 60;
                    for (let j = 0; j < 3; j++) flameP(ox + rnd(-3, 3), oy + rnd(-3, 3), -Math.cos(va) * sp * 0.35 + rnd(-0.4, 0.4), -Math.sin(va) * sp * 0.35 - rnd(0.2, 0.8), rnd(9, 14) * k, rnd(16, 28));
                    if (Math.random() < 0.3) emberP(ox, oy, rnd(-1, 1), -rnd(0.5, 1.5));
                    balls.push([ox, oy, i]);
                }
                if (Math.random() < 0.4) emberP(rnd(0, r.w), r.h, rnd(-0.5, 0.5), -rnd(1, 2.2));
                fireStepDraw(tt);
                x.save();
                x.globalCompositeOperation = 'lighter';
                for (const [ox, oy, i] of balls) {
                    const z = 13 * k * (1 + 0.08 * Math.sin(tt * 17 + i));
                    x.drawImage(FS[0], ox - z * 1.6, oy - z * 1.6, z * 3.2, z * 3.2);
                    x.drawImage(FS[0], ox - z * 0.8, oy - z * 0.8, z * 1.6, z * 1.6);
                }
                x.restore();
            }
            // Barbatos: stonowany ogień wzdłuż dolnej krawędzi + spadające, płonące meteoryty z uderzeniem przy ziemi
            let MET = [];
            let FLASH = [];
            let nextMet = 0;
            function barbatosFx(tt) {
                fireInit();
                smokeRate = 0.1;
                const r = R();
                const glow = x.createLinearGradient(0, r.h, 0, r.h - 110 * k);
                glow.addColorStop(0, `rgba(255,90,20,${(0.38 + 0.08 * Math.sin(tt * 3)).toFixed(3)})`);
                glow.addColorStop(1, 'rgba(255,60,0,0)');
                x.fillStyle = glow;
                x.fillRect(0, r.h - 110 * k, r.w, 110 * k);
                // dolny ogień – rzadkie, niewysokie płomienie
                const step = 16 * Math.min(1.6, k);
                for (let fx0 = 0; fx0 < r.w; fx0 += step) {
                    if (Math.random() < 0.28) flameP(fx0 + rnd(-6, 6), r.h + 4, rnd(-0.3, 0.3), -rnd(0.8, 1.8) * Math.min(1.5, k), rnd(8, 14) * k, rnd(18, 34));
                }
                if (Math.random() < 0.12) smokeP(rnd(0, r.w), r.h, rnd(-0.3, 0.3), -rnd(0.5, 1), rnd(14, 22) * k, rnd(80, 130));
                if (Math.random() < 0.3) emberP(rnd(0, r.w), r.h - 4, rnd(-0.6, 0.6), -rnd(1, 2.4));
                // meteoryty
                if (tt > nextMet) {
                    nextMet = tt + rnd(0.5, 1.3) / Math.min(1.8, Math.max(0.8, r.w / 500));
                    const dir = Math.random() < 0.5 ? 1 : -1;
                    const ang = Math.PI / 2 - dir * rnd(0.35, 0.6);
                    const sp = rnd(5, 8) * Math.min(1.6, k);
                    MET.push({ x: rnd(-0.1, 1.1) * r.w - dir * r.h * 0.35, y: -30, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, sz: rnd(4, 8) * Math.min(1.6, k), rot: rnd(0, 6.28) });
                }
                MET = MET.filter((m) => {
                    m.x += m.vx;
                    m.y += m.vy;
                    m.rot += 0.08;
                    for (let j = 0; j < 3; j++) flameP(m.x + rnd(-m.sz * 0.5, m.sz * 0.5), m.y + rnd(-m.sz * 0.5, m.sz * 0.5), -m.vx * 0.15 + rnd(-0.3, 0.3), -m.vy * 0.15 + rnd(-0.3, 0.3), m.sz * rnd(1.4, 2.2), rnd(14, 26));
                    if (Math.random() < 0.1) smokeP(m.x, m.y, -m.vx * 0.1, -m.vy * 0.1, m.sz * 1.4, rnd(40, 70));
                    if (Math.random() < 0.4) emberP(m.x, m.y, -m.vx * 0.2 + rnd(-1, 1), -m.vy * 0.2 + rnd(-1, 1));
                    if (m.y >= r.h - 6) {
                        for (let j = 0; j < 14; j++) {
                            const a = -Math.PI / 2 + rnd(-1.2, 1.2);
                            const v = rnd(1.5, 4.5) * Math.min(1.5, k);
                            flameP(m.x, r.h - 4, Math.cos(a) * v, Math.sin(a) * v, rnd(8, 15) * k, rnd(16, 30));
                        }
                        for (let j = 0; j < 10; j++) {
                            const a = -Math.PI / 2 + rnd(-1.3, 1.3);
                            const v = rnd(2, 6);
                            emberP(m.x, r.h - 4, Math.cos(a) * v, Math.sin(a) * v);
                        }
                        smokeP(m.x, r.h - 6, 0, -0.8, m.sz * 3.5, rnd(90, 140));
                        FLASH.push({ x: m.x, y: r.h, t: tt, s: m.sz });
                        return false;
                    }
                    return m.x > -200 && m.x < r.w + 200;
                });
                fireStepDraw(tt);
                x.save();
                x.globalCompositeOperation = 'lighter';
                FLASH = FLASH.filter((f) => tt - f.t < 0.5);
                for (const f of FLASH) {
                    const q = (tt - f.t) / 0.5;
                    const z = f.s * (8 + q * 10);
                    x.globalAlpha = (1 - q) * 0.9;
                    x.drawImage(FS[0], f.x - z, f.y - z, z * 2, z * 2);
                }
                for (const m of MET) {
                    const z = m.sz * 2.6;
                    x.globalAlpha = 1;
                    x.drawImage(FS[0], m.x - z, m.y - z, z * 2, z * 2);
                }
                x.restore();
                for (const m of MET) {
                    x.save();
                    x.translate(m.x, m.y);
                    x.rotate(m.rot);
                    x.fillStyle = '#3a1a0c';
                    x.beginPath();
                    x.moveTo(-m.sz * 0.7, -m.sz * 0.4); x.lineTo(0, -m.sz * 0.75); x.lineTo(m.sz * 0.7, -m.sz * 0.2);
                    x.lineTo(m.sz * 0.5, m.sz * 0.6); x.lineTo(-m.sz * 0.4, m.sz * 0.65);
                    x.closePath();
                    x.fill();
                    x.strokeStyle = 'rgba(255,170,60,.85)';
                    x.lineWidth = 1;
                    x.stroke();
                    x.restore();
                }
            }
            // świeca: woskowy korpus z zaciekami, knot, dwuwarstwowy migoczący płomień (niebieska podstawa), poświata i smużka dymu
            function candle(tt, i, sc) {
                const fl = Math.sin(tt * 9 + i * 2.3) * 0.5 + Math.sin(tt * 23 + i * 5.1) * 0.3 + Math.sin(tt * 41 + i) * 0.2;
                const sway = Math.sin(tt * 3.1 + i * 1.7) * 0.9 + fl * 0.5;
                x.save();
                x.scale(sc, sc);
                x.globalAlpha = 1;
                x.globalCompositeOperation = 'lighter';
                const halo = x.createRadialGradient(0, -24, 0, 0, -24, 34);
                halo.addColorStop(0, `rgba(255,170,60,${(0.32 + 0.06 * fl).toFixed(3)})`);
                halo.addColorStop(0.5, 'rgba(255,90,20,.10)');
                halo.addColorStop(1, 'rgba(255,60,0,0)');
                x.fillStyle = halo;
                x.beginPath(); x.arc(0, -24, 34, 0, 7); x.fill();
                x.globalCompositeOperation = 'source-over';
                x.fillStyle = 'rgba(0,0,0,.35)';
                x.beginPath(); x.ellipse(0, 10, 9, 2.6, 0, 0, 7); x.fill();
                const wg = x.createLinearGradient(-6, 0, 6, 0);
                wg.addColorStop(0, '#7a1d14'); wg.addColorStop(0.35, '#b83224'); wg.addColorStop(0.6, '#d24a36'); wg.addColorStop(1, '#5e140d');
                x.fillStyle = wg;
                x.beginPath();
                x.moveTo(-5.5, 10); x.lineTo(-5, -9); x.quadraticCurveTo(0, -11.5, 5, -9); x.lineTo(5.5, 10); x.quadraticCurveTo(0, 12, -5.5, 10);
                x.fill();
                x.fillStyle = '#e0604a';
                x.beginPath(); x.ellipse(0, -9.3, 5, 1.6, 0, 0, 7); x.fill();
                x.fillStyle = '#9e2a1d';
                [[-3.6, -8, 5], [1.5, -8.6, 8], [4, -8, 3.5]].forEach(([dx, dy, l]) => {
                    x.beginPath();
                    x.moveTo(dx - 1.1, dy); x.lineTo(dx - 1, dy + l); x.arc(dx, dy + l, 1.05, Math.PI, 0, true); x.lineTo(dx + 1.1, dy);
                    x.fill();
                });
                x.strokeStyle = 'rgba(255,200,180,.35)';
                x.lineWidth = 0.8;
                x.beginPath(); x.moveTo(-2.2, -7); x.lineTo(-2.4, 8); x.stroke();
                x.strokeStyle = '#1a0f0a';
                x.lineWidth = 1;
                x.beginPath(); x.moveTo(0, -9.5); x.quadraticCurveTo(sway * 0.2, -11.5, sway * 0.35, -13); x.stroke();
                x.fillStyle = 'rgba(255,120,40,.9)';
                x.beginPath(); x.arc(sway * 0.35, -13, 0.8, 0, 7); x.fill();
                const fh = 13 + 2.2 * fl;
                const fx = sway;
                x.save();
                x.translate(sway * 0.3, -13.5);
                x.globalCompositeOperation = 'lighter';
                const og = x.createRadialGradient(0, -fh * 0.35, 0, 0, -fh * 0.35, fh * 0.75);
                og.addColorStop(0, 'rgba(255,190,80,.85)'); og.addColorStop(0.6, 'rgba(255,110,20,.45)'); og.addColorStop(1, 'rgba(255,60,0,0)');
                x.fillStyle = og;
                x.beginPath(); x.moveTo(0, 1.5); x.bezierCurveTo(-4.6, 0, -3.8, -fh * 0.55, fx * 0.6, -fh); x.bezierCurveTo(3.8, -fh * 0.55, 4.6, 0, 0, 1.5); x.fill();
                const ig = x.createLinearGradient(0, 0, 0, -fh * 0.7);
                ig.addColorStop(0, 'rgba(90,140,255,.85)'); ig.addColorStop(0.22, 'rgba(255,250,225,1)'); ig.addColorStop(1, 'rgba(255,220,120,0)');
                x.fillStyle = ig;
                x.beginPath(); x.moveTo(0, 0.6); x.bezierCurveTo(-2.2, -0.5, -1.9, -fh * 0.4, fx * 0.4, -fh * 0.72); x.bezierCurveTo(1.9, -fh * 0.4, 2.2, -0.5, 0, 0.6); x.fill();
                x.restore();
                const sph = (tt * 0.35 + i * 0.21) % 1;
                x.globalCompositeOperation = 'source-over';
                x.globalAlpha = 0.18 * (1 - sph);
                x.strokeStyle = '#888888';
                x.lineWidth = 1.2;
                x.beginPath();
                x.moveTo(fx * 0.6, -13.5 - fh);
                x.bezierCurveTo(fx + 4 * Math.sin(tt + i), -21.5 - fh - sph * 10, -4 * Math.sin(tt * 1.3 + i), -29.5 - fh - sph * 14, 2 * Math.sin(tt * 0.7 + i), -39.5 - fh - sph * 18);
                x.stroke();
                x.restore();
            }
            function emblem(tt) {
                if (def.em === 'fireballs') {
                    arcymagFx(tt);
                    return;
                }
                const rr = 105 * k;
                const e = def.em;
                x.save();
                x.translate(C.x, C.y);
                x.strokeStyle = def.ec;
                x.fillStyle = def.ec;
                x.lineWidth = 1.6;
                if (e === 'gear') {
                    x.globalAlpha = 0.75;
                    x.rotate(tt * 0.25);
                    gearShape(rr, 24, 12 * k);
                    x.beginPath(); x.arc(0, 0, rr - 26 * k, 0, 7); x.stroke();
                } else if (e === 'gears') {
                    x.globalAlpha = 0.85;
                    x.lineWidth = 2.4;
                    [[0, 0, rr, 26, 1], [rr * 1.05, -rr * 0.62, rr * 0.42, 12, -2.4], [-rr * 1.08, rr * 0.5, rr * 0.5, 14, -2], [rr * 0.95, rr * 0.72, rr * 0.3, 10, 3.2], [-rr * 0.9, -rr * 0.78, rr * 0.32, 10, 3]].forEach(([gx, gy, gr, n, sp]) => {
                        x.save();
                        x.translate(gx, gy);
                        x.rotate(tt * 0.35 * sp * (26 / n) / 2.6);
                        gearShape(gr, n * 2, Math.max(6, gr * 0.12));
                        x.beginPath(); x.arc(0, 0, gr * 0.35, 0, 7); x.stroke();
                        for (let i = 0; i < 4; i++) { x.rotate(Math.PI / 2); x.beginPath(); x.moveTo(gr * 0.35, 0); x.lineTo(gr * 0.78, 0); x.stroke(); }
                        x.restore();
                    });
                } else if (e === 'moon') {
                    x.beginPath(); x.arc(0, 0, rr, 0, 7);
                    x.globalAlpha = 0.25 + 0.15 * Math.sin(tt * 1.5);
                    x.lineWidth = 8;
                    x.stroke();
                    x.globalAlpha = 0.6;
                    x.lineWidth = 1;
                    x.beginPath(); x.arc(0, 0, rr + 12, tt * 0.5, tt * 0.5 + 2.2); x.stroke();
                } else if (e === 'pentacandle') {
                    x.rotate(tt * 0.15);
                    x.globalAlpha = 0.85;
                    x.lineWidth = 2;
                    x.shadowColor = '#ff3b1f';
                    x.shadowBlur = 10;
                    x.beginPath(); x.arc(0, 0, rr + 6, 0, 7); x.stroke();
                    x.beginPath();
                    for (let i = 0; i <= 5; i++) { const a = -Math.PI / 2 + i * 4 * Math.PI / 5; x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
                    x.stroke();
                    x.shadowBlur = 0;
                    const cs = Math.min(2, k * 1.4);
                    for (let i = 0; i < 5; i++) {
                        const a = -Math.PI / 2 + i * 2 * Math.PI / 5;
                        x.save();
                        x.translate(Math.cos(a) * (rr + 6), Math.sin(a) * (rr + 6));
                        x.rotate(-tt * 0.15);
                        candle(tt, i, cs);
                        x.restore();
                    }
                }
                x.restore();
            }
            function drawP(p) {
                x.save();
                x.translate(p.x, p.y);
                x.rotate(p.a);
                x.fillStyle = p.c;
                x.strokeStyle = p.c;
                const z = p.z;
                switch (p.s) {
                    case 'bigfeather':
                        x.globalAlpha = 0.85;
                        x.beginPath(); x.ellipse(0, 0, 13 * z, 3.6 * z, 0, 0, 7); x.fill();
                        x.strokeStyle = 'rgba(120,90,30,.6)'; x.lineWidth = 0.8;
                        x.beginPath(); x.moveTo(-14 * z, 0); x.lineTo(13 * z, 0); x.stroke();
                        break;
                    case 'fur':
                        x.globalAlpha = 0.7;
                        for (let i = 0; i < 5; i++) { x.rotate(1.25); x.beginPath(); x.ellipse(2 * z, 0, 4 * z, 1 * z, 0, 0, 7); x.fill(); }
                        break;
                    case 'drop':
                    case 'tox':
                        x.rotate(-p.a);
                        x.globalAlpha = 0.88;
                        x.beginPath(); x.arc(0, 0, 2.5 * z, 0, 7); x.fill();
                        x.beginPath(); x.moveTo(-1.9 * z, 0); x.lineTo(0, -7.5 * z); x.lineTo(1.9 * z, 0); x.fill();
                        break;
                    case 'spark':
                        x.globalCompositeOperation = 'lighter';
                        x.globalAlpha = 0.6 + 0.4 * Math.random();
                        x.beginPath(); x.arc(0, 0, 1.6 * z, 0, 7); x.fill();
                        break;
                    case 'flame':
                        x.globalCompositeOperation = 'lighter';
                        x.globalAlpha = 0.35 * p.life + 0.1;
                        x.beginPath(); x.ellipse(0, 0, 6 * z, 12 * z * p.life + 2, 0, 0, 7); x.fill();
                        break;
                    case 'smoke':
                        x.globalAlpha = 0.16;
                        x.beginPath(); x.arc(0, 0, 18 * z, 0, 7); x.fill();
                        break;
                    case 'wisp':
                        x.globalCompositeOperation = 'lighter';
                        x.globalAlpha = 0.25 + 0.25 * Math.sin(p.ph);
                        x.beginPath(); x.arc(0, 0, 9 * z, 0, 7); x.fill();
                        x.globalAlpha = 0.8;
                        x.beginPath(); x.arc(0, 0, 2 * z, 0, 7); x.fill();
                        break;
                    case 'shard':
                        x.globalAlpha = 0.85;
                        x.beginPath(); x.moveTo(0, -7 * z); x.lineTo(4 * z, 4 * z); x.lineTo(-3 * z, 5 * z); x.closePath(); x.fill();
                        break;
                    case 'ash':
                        x.globalAlpha = 0.7;
                        x.fillRect(-1.5 * z, -1.5 * z, 3 * z, 3 * z);
                        break;
                    case 'bubble':
                        x.globalAlpha = 0.7; x.lineWidth = 1.2;
                        x.beginPath(); x.arc(0, 0, 4 * z, 0, 7); x.stroke();
                        break;
                    case 'vbubble': {
                        // bąbel jadu: półprzezroczysty środek, jasna obwódka, odblask; lekko się kołysze
                        x.rotate(-p.a);
                        x.translate(Math.sin(p.ph * 1.7) * 2.2 * z, 0);
                        const br = (3 + (p.z % 0.5) * 6) * z;
                        if (p.pop) {
                            // pęknięcie: rozchodzący się krąg i kilka kropelek
                            const q = p.pop;
                            x.globalAlpha = 0.9 * (1 - q);
                            x.strokeStyle = 'rgba(220,255,160,.9)';
                            x.lineWidth = 1.2;
                            x.beginPath(); x.arc(0, 0, br * (1 + q * 1.3), 0, 7); x.stroke();
                            x.fillStyle = 'rgba(190,255,110,.9)';
                            for (let i = 0; i < 6; i++) {
                                const a = i * 1.047 + p.ph;
                                const d = br * (0.9 + q * 1.8);
                                x.beginPath(); x.arc(Math.cos(a) * d, Math.sin(a) * d + q * q * 6 * z, Math.max(0.6, 1.4 * z * (1 - q)), 0, 7); x.fill();
                            }
                            break;
                        }
                        x.globalAlpha = 0.85 * Math.min(1, (p.life ?? 1) * 3);
                        x.fillStyle = 'rgba(160,240,80,.22)';
                        x.strokeStyle = 'rgba(210,255,150,.8)';
                        x.lineWidth = 1.2;
                        x.beginPath(); x.arc(0, 0, br, 0, 7); x.fill(); x.stroke();
                        x.fillStyle = 'rgba(255,255,230,.75)';
                        x.beginPath(); x.arc(-br * 0.35, -br * 0.35, br * 0.24, 0, 7); x.fill();
                        break;
                    }
                    case 'snow':
                        x.globalAlpha = 0.6; x.lineWidth = 0.8;
                        for (let i = 0; i < 3; i++) { x.rotate(Math.PI / 3); x.beginPath(); x.moveTo(-2.5 * z, 0); x.lineTo(2.5 * z, 0); x.stroke(); }
                        break;
                    case 'streak':
                        x.rotate(-p.a);
                        x.globalAlpha = 0.25; x.lineWidth = 1;
                        x.beginPath(); x.moveTo(-40 * z, 0); x.lineTo(0, 0); x.stroke();
                        break;
                    default:
                }
                x.restore();
            }
            function step(p) {
                // bąbel jadu: losowo pęka (krótka animacja), potem wraca od dołu
                if (p.s === 'vbubble') {
                    if (p.pop) {
                        p.pop += 0.07;
                        if (p.pop >= 1) Object.assign(p, mk(p.cfg, false), { pop: 0 });
                        return;
                    }
                    if (p.y < H * 0.92 && Math.random() < 0.0045) { p.pop = 0.001; return; }
                }
                p.x += p.vx;
                p.y += p.vy;
                p.a += p.va;
                p.ph += 0.05;
                const t = p.cfg.t;
                if (t === 'fall') {
                    if (p.s !== 'tox') p.x += Math.sin(p.y * 0.03 + p.ph) * (p.s === 'bigfeather' ? 0.9 : 0.4);
                    if (p.s === 'bigfeather') p.a = Math.sin(p.ph * 0.6) * 0.8;
                    if (p.y > H + 12) Object.assign(p, mk(p.cfg, false));
                } else if (t === 'rise') {
                    p.life = Math.max(0, p.y / H);
                    if (p.y < -12) Object.assign(p, mk(p.cfg, false));
                } else if (t === 'wind') {
                    if (p.x > W + 40) Object.assign(p, mk(p.cfg, false));
                } else {
                    if (p.x < 0 || p.x > W) p.vx *= -1;
                    if (p.y < 0 || p.y > H) p.vy *= -1;
                }
            }
            // ---------- Przyzywacz: gotyckie krzyże – drżą, rozżarzają się i odwracają (zostają odwrócone) ----------
            let crosses = [];
            let crossEmbers = [];
            let crossStart = -1;
            function setupCrosses() {
                crosses = [];
                crossEmbers = [];
                crossStart = -1;
                if (def.em !== 'pentacandle') return;
                const m = Math.min(W, H);
                const count = Math.max(3, Math.min(7, Math.round((W * H) / 110000)));
                const avoidR = 105 * k + 60;
                let tries = 0;
                while (crosses.length < count && tries++ < 500) {
                    const s0 = m * rnd(0.12, 0.2);
                    const cx = rnd(s0 * 0.5, W - s0 * 0.5);
                    const cy = rnd(s0 * 0.6, H - s0 * 0.6);
                    if (Math.hypot(cx - C.x, cy - C.y) < avoidR + s0 * 0.5) continue;
                    if (crosses.some((c) => Math.hypot(c.x - cx, c.y - cy) < (c.s + s0) * 0.6)) continue;
                    crosses.push({ x: cx, y: cy, s: s0, tilt: rnd(-0.18, 0.18), at: 0, burst: false });
                }
                const order = crosses.map((_, i) => i).sort(() => Math.random() - 0.5);
                let t = 0.8;
                order.forEach((ci) => { crosses[ci].at = t; t += rnd(0.45, 0.95); });
            }
            function crossPath(s) {
                const bw = s * 0.085;
                const top = -s * 0.5;
                const bot = s * 0.5;
                const cy = -s * 0.2;
                const arm = s * 0.3;
                const tip = s * 0.07;
                x.beginPath();
                x.moveTo(0, top - tip);
                x.lineTo(bw * 1.5, top + tip * 0.6); x.lineTo(bw, top + tip * 1.2); x.lineTo(bw, cy - bw);
                x.lineTo(arm - tip, cy - bw); x.lineTo(arm - tip * 0.4, cy - bw * 1.5); x.lineTo(arm + tip, cy);
                x.lineTo(arm - tip * 0.4, cy + bw * 1.5); x.lineTo(arm - tip, cy + bw); x.lineTo(bw, cy + bw);
                x.lineTo(bw, bot - tip * 1.2); x.lineTo(bw * 1.5, bot - tip * 0.6); x.lineTo(0, bot + tip);
                x.lineTo(-bw * 1.5, bot - tip * 0.6); x.lineTo(-bw, bot - tip * 1.2); x.lineTo(-bw, cy + bw);
                x.lineTo(-arm + tip, cy + bw); x.lineTo(-arm + tip * 0.4, cy + bw * 1.5); x.lineTo(-arm - tip, cy);
                x.lineTo(-arm + tip * 0.4, cy - bw * 1.5); x.lineTo(-arm + tip, cy - bw); x.lineTo(-bw, cy - bw);
                x.lineTo(-bw, top + tip * 1.2); x.lineTo(-bw * 1.5, top + tip * 0.6);
                x.closePath();
            }
            function drawCross(s, glow, alpha) {
                const cy = -s * 0.2;
                x.save();
                x.globalAlpha = alpha;
                x.shadowColor = '#ff2a00';
                x.shadowBlur = 4 + glow * 24;
                const g = x.createLinearGradient(-s * 0.12, -s * 0.5, s * 0.12, s * 0.5);
                g.addColorStop(0, `rgb(${Math.round(38 + glow * 90)},${Math.round(30 + glow * 10)},${Math.round(30 - glow * 10)})`);
                g.addColorStop(0.5, `rgb(${Math.round(64 + glow * 120)},${Math.round(44 + glow * 20)},40)`);
                g.addColorStop(1, `rgb(${Math.round(26 + glow * 70)},${Math.round(20 + glow * 6)},20)`);
                x.fillStyle = g;
                crossPath(s);
                x.fill();
                x.shadowBlur = 0;
                x.strokeStyle = `rgba(${Math.round(120 + glow * 135)},${Math.round(70 + glow * 60)},60,${(0.55 + glow * 0.4).toFixed(2)})`;
                x.lineWidth = Math.max(1, s * 0.018);
                crossPath(s);
                x.stroke();
                x.lineWidth = Math.max(1.2, s * 0.03);
                x.beginPath(); x.arc(0, cy, s * 0.16, 0, 7); x.stroke();
                if (glow > 0.2) {
                    x.globalCompositeOperation = 'lighter';
                    x.strokeStyle = `rgba(255,${Math.round(150 + glow * 80)},90,${(glow * 0.95).toFixed(2)})`;
                    x.lineWidth = Math.max(1, s * 0.022);
                    x.shadowColor = '#ff6a1a';
                    x.shadowBlur = 8 * glow;
                    x.beginPath();
                    x.moveTo(0, -s * 0.44); x.lineTo(s * 0.012, -s * 0.3); x.lineTo(-s * 0.01, cy - s * 0.03);
                    x.lineTo(s * 0.015, cy + s * 0.12); x.lineTo(-s * 0.012, s * 0.25); x.lineTo(0, s * 0.44);
                    x.moveTo(-s * 0.26, cy); x.lineTo(-s * 0.12, cy + s * 0.012); x.lineTo(s * 0.12, cy - s * 0.01); x.lineTo(s * 0.26, cy);
                    x.stroke();
                }
                x.restore();
            }
            const easeBack = (t) => 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2);
            function crossesFx(tt) {
                if (!crosses.length) return;
                if (crossStart < 0) crossStart = tt;
                const lt = tt - crossStart;
                const SHAKE = 0.6;
                const IGNITE = 0.35;
                const FLIP = 0.7;
                for (const c of crosses) {
                    const p = lt - c.at;
                    let dx = 0;
                    let dy = 0;
                    let rot = c.tilt;
                    let glow = 0.05;
                    let alpha = 0.28;
                    let flip = 0;
                    if (p > 0 && p < SHAKE) {
                        const q = p / SHAKE;
                        const amp = q * c.s * 0.035;
                        dx = Math.sin(p * 90) * amp;
                        dy = Math.cos(p * 70) * amp * 0.6;
                        rot += Math.sin(p * 60) * 0.07 * q;
                        glow = 0.05 + 0.25 * q;
                        alpha = 0.3 + 0.2 * q;
                    } else if (p >= SHAKE) {
                        const ig = Math.min(1, (p - SHAKE) / IGNITE);
                        const fp = Math.min(1, Math.max(0, (p - SHAKE - IGNITE * 0.5) / FLIP));
                        flip = easeBack(fp);
                        glow = 0.3 + 0.7 * ig;
                        alpha = 0.5 + 0.45 * ig;
                        if (!c.burst) {
                            c.burst = true;
                            for (let i = 0; i < 18; i++) crossEmbers.push({ x: c.x, y: c.y, vx: rnd(-2.4, 2.4), vy: rnd(-3, 0.4), life: 1 });
                        }
                        if (fp >= 1) glow = 0.75 + 0.25 * Math.sin(tt * 6 + c.x);
                    }
                    x.save();
                    x.translate(c.x + dx, c.y + dy);
                    x.rotate(rot + flip * Math.PI);
                    if (glow > 0.35) {
                        x.globalCompositeOperation = 'lighter';
                        const fg = x.createRadialGradient(0, 0, 0, 0, 0, c.s * 0.7);
                        fg.addColorStop(0, `rgba(255,70,20,${(0.28 * glow).toFixed(3)})`);
                        fg.addColorStop(1, 'rgba(255,40,0,0)');
                        x.fillStyle = fg;
                        x.beginPath(); x.arc(0, 0, c.s * 0.7, 0, 7); x.fill();
                        x.globalCompositeOperation = 'source-over';
                    }
                    drawCross(c.s, glow, alpha);
                    x.restore();
                }
                if (crossEmbers.length) {
                    x.save();
                    x.globalCompositeOperation = 'lighter';
                    x.fillStyle = '#ff7a2a';
                    crossEmbers = crossEmbers.filter((e) => e.life > 0);
                    for (const e of crossEmbers) {
                        e.x += e.vx; e.y += e.vy; e.vy += 0.05; e.life -= 0.016;
                        x.globalAlpha = Math.max(0, e.life);
                        x.beginPath(); x.arc(e.x, e.y, 1.8, 0, 7); x.fill();
                    }
                    x.restore();
                }
            }
            function frame(now) {
                raf = 0;
                if (!alive || !cv.isConnected) return;
                resize();
                const tt = (now - t0) / 1000;
                x.clearRect(0, 0, W, H);
                vignette(tt);
                if (def.em === 'pentacandle') crossesFx(tt);
                const behind = BEHIND.includes(def.em);
                if (behind) { screenFx(tt); emblem(tt); }
                for (const p of parts) { step(p); drawP(p); }
                if (!behind) { screenFx(tt); emblem(tt); }
                raf = requestAnimationFrame(frame);
            }
            raf = requestAnimationFrame(frame);
            return { stop() { alive = false; if (raf) cancelAnimationFrame(raf); } };
        }

        function buildFx(wnd, fx) {
            const back = document.createElement('div');
            back.className = `pa-lc-fxb pa-lc-fxb-${fx}`;
            const front = document.createElement('div');
            front.className = `pa-lc-fxf pa-lc-fxf-${fx}`;
            let inner = null;
            if (fx === 'rays') back.innerHTML = '<div class="pa-lc-rays-spin"></div><div class="pa-lc-rays-glow"></div>';
            if (fx === 'fire') {
                // ogień na całe okno gry: płomienie wzdłuż dołu ekranu, żarzące się brzegi i iskry lecące w górę
                let row = '';
                const n = 24;
                for (let i = 0; i < n; i++) {
                    const x = (i / (n - 1)) * 100 + (Math.random() - 0.5) * 3;
                    row += `<span style="left:${x.toFixed(1)}%;--fs:${(0.7 + Math.random() * 0.6).toFixed(2)};--fh:${Math.round(45 + Math.random() * 55)}%;animation-delay:${(Math.random() * 1.2).toFixed(2)}s;animation-duration:${(1 + Math.random() * 0.5).toFixed(2)}s"></span>`;
                }
                let embers = '';
                for (let i = 0; i < 34; i++) {
                    embers += `<i class="pa-lc-ember" style="left:${(Math.random() * 100).toFixed(1)}%;--dx:${Math.round(Math.random() * 80 - 40)}px;--dy:${Math.round(-35 - Math.random() * 55)}vh;animation-delay:${(Math.random() * 4).toFixed(2)}s;animation-duration:${(3 + Math.random() * 2.5).toFixed(2)}s"></i>`;
                }
                back.innerHTML = `<div class="pa-lc-screen pa-lc-fire-screen"><div class="pa-lc-fire-vig"></div><div class="pa-lc-fire-row">${row}</div>${embers}</div>`;
            }
            if (fx === 'stars') {
                [[-8, -10], [104, -12], [-12, 45], [108, 50], [-6, 104], [102, 102], [50, -16], [25, 110], [78, 112]].forEach(([x, y], i) => {
                    front.insertAdjacentHTML('beforeend', `<i class="pa-lc-spark" style="left:${x}%;top:${y}%;animation-delay:${(i * 0.23).toFixed(2)}s"></i>`);
                });
            }
            if (fx === 'wave') {
                back.innerHTML = '<div class="pa-lc-ring"></div><div class="pa-lc-ring" style="animation-delay:.7s"></div><div class="pa-lc-ring" style="animation-delay:1.4s"></div>';
                front.innerHTML = '<div class="pa-lc-flash"></div>';
            }
            if (fx === 'runes') {
                back.innerHTML = `<div class="pa-lc-rune">${runeSvg(40, 36, 3.2)}</div>` +
                    `<div class="pa-lc-rune pa-lc-rune-rev">${runeSvg(38, 24, 4)}</div>` +
                    `<div class="pa-lc-rune pa-lc-rune-near">${runeSvg(38, 18, 6)}</div>`;
            }
            if (fx === 'shine') {
                back.innerHTML = '<div class="pa-lc-frame"></div>';
                inner = document.createElement('div');
                inner.className = 'pa-lc-sweep';
                wnd.appendChild(inner);
            }
            if (fx === 'spot') back.innerHTML = '<div class="pa-lc-dim"></div><div class="pa-lc-beam"></div>';
            if (fx === 'storm') {
                back.innerHTML = '<div class="pa-lc-sky"></div><svg class="pa-lc-bolts"></svg>';
                front.innerHTML = '<div class="pa-lc-zap"></div>';
            }
            const tdef = TITAN_FX[fx];
            if (tdef) back.innerHTML = '<div class="pa-lc-screen pa-lc-tscreen"><canvas class="pa-lc-cv"></canvas></div>';
            wnd.parentElement.insertBefore(back, wnd);
            wnd.after(front);
            const st = { fx, back, front, inner, timer: null, scope: scopeId() };
            wnd.__paFx = st;
            wnd.classList.add('pa-lc-legwnd', `pa-lc-fx-${fx}`);
            if (tdef) {
                wnd.classList.add('pa-lc-fx-titan');
                wnd.style.setProperty('--pa-lc-edge', tdef.edge);
            }
            positionFx(wnd, st);
            if (tdef && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) st.titan = titanRenderer(st, tdef);
            if (fx === 'storm' && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) stormLoop(wnd, st, 300);
            return st;
        }

        function teardownFx(wnd) {
            const st = wnd.__paFx;
            if (st) {
                clearTimeout(st.timer);
                st.titan?.stop();
                st.back.remove();
                st.front.remove();
                st.inner?.remove();
            }
            wnd.__paFx = null;
            LC_FX.forEach((f) => wnd.classList.remove(`pa-lc-fx-${f}`));
            wnd.classList.remove('pa-lc-legwnd', 'pa-lc-fx-titan');
            wnd.style.removeProperty('--pa-lc-edge');
            wnd.querySelectorAll('.pa-lc-orbit').forEach((o) => o.remove());
        }

        function positionFx(wnd, st) {
            const w = wnd.offsetWidth;
            const h = wnd.offsetHeight;
            const cx = `${wnd.offsetLeft + w / 2}px`;
            const cy = `${wnd.offsetTop + h / 2}px`;
            const z = wnd.style.zIndex || getComputedStyle(wnd).zIndex;
            // środek okna w układzie ekranu – warstwy „na cały ekran” wyrównują się do okna przeglądarki
            const r = wnd.getBoundingClientRect();
            const vx = `${Math.round(r.left + r.width / 2)}px`;
            const vy = `${Math.round(r.top + r.height / 2)}px`;
            if (st.vx !== vx || st.vy !== vy) {
                st.vx = vx;
                st.vy = vy;
                st.back.style.setProperty('--vx', vx);
                st.back.style.setProperty('--vy', vy);
            }
            // obszar efektu (okno gry / przeglądarka) – warstwy pełnoekranowe dopasowują się do niego,
            // a w trybie „okno gry” wszystko, co wychodzi poza canvas gry, jest przycinane
            const sr = scopeRect();
            const sk = `${Math.round(sr.left)},${Math.round(sr.top)},${Math.round(sr.width)},${Math.round(sr.height)}`;
            if (st.sk !== sk) {
                st.sk = sk;
                st.back.style.setProperty('--sx', `${Math.round(sr.left)}px`);
                st.back.style.setProperty('--sy', `${Math.round(sr.top)}px`);
                st.back.style.setProperty('--sw', `${Math.round(sr.width)}px`);
                st.back.style.setProperty('--sh', `${Math.round(sr.height)}px`);
            }
            for (const layer of [st.back, st.front]) {
                let clip = '';
                if (sr.game) {
                    const lr = layer.getBoundingClientRect();
                    const l = Math.round(sr.left - lr.left);
                    const t = Math.round(sr.top - lr.top);
                    const rr = l + Math.round(sr.width);
                    const b = t + Math.round(sr.height);
                    clip = `polygon(${l}px ${t}px, ${rr}px ${t}px, ${rr}px ${b}px, ${l}px ${b}px)`;
                }
                if (layer.__paClip !== clip) {
                    layer.__paClip = clip;
                    layer.style.clipPath = clip;
                }
            }
            for (const layer of [st.back, st.front]) {
                if (layer.style.left !== cx) layer.style.left = cx;
                if (layer.style.top !== cy) layer.style.top = cy;
                if (layer.style.zIndex !== z) layer.style.zIndex = z;
            }
            const size = `${w}px,${h}px`;
            if (st.size !== size) {
                st.size = size;
                for (const layer of [st.back, st.front]) {
                    layer.style.setProperty('--w', `${w}px`);
                    layer.style.setProperty('--h', `${h}px`);
                    layer.style.setProperty('--s', `${Math.max(w, h)}px`);
                    layer.style.setProperty('--d', `${Math.round(Math.hypot(w, h))}px`);
                }
            }
        }

        // pioruny: losowa łamana od góry do górnej krawędzi okna, z odgałęzieniem
        function boltPath(x0, y0, x1, y1, jag) {
            const steps = 9;
            const pts = [[x0, y0]];
            let d = `M${x0.toFixed(1)},${y0.toFixed(1)}`;
            for (let i = 1; i < steps; i++) {
                const t = i / steps;
                const x = x0 + (x1 - x0) * t + (Math.random() - 0.5) * jag;
                const y = y0 + (y1 - y0) * t + (Math.random() - 0.5) * jag * 0.35;
                pts.push([x, y]);
                d += ` L${x.toFixed(1)},${y.toFixed(1)}`;
            }
            return { d: `${d} L${x1.toFixed(1)},${y1.toFixed(1)}`, pts };
        }
        function strike(wnd, st) {
            const svg = st.back.querySelector('.pa-lc-bolts');
            if (!svg) return;
            const w = wnd.offsetWidth;
            const h = wnd.offsetHeight;
            // układ svg: środek okna = (400, 350)
            const tx = 400 + (Math.random() - 0.5) * w * 0.8;
            const ty = 350 - h / 2 + 2;
            const sx = tx + (Math.random() - 0.5) * 240;
            const main = boltPath(sx, Math.max(0, ty - 260), tx, ty, 34);
            const from = main.pts[3 + Math.floor(Math.random() * 3)];
            const br = boltPath(from[0], from[1], from[0] + (Math.random() < 0.5 ? -1 : 1) * (40 + Math.random() * 50), from[1] + 40 + Math.random() * 40, 18);
            const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
            g.innerHTML = `<path class="pa-lc-bglow" d="${main.d}"/><path class="pa-lc-bcore" d="${main.d}"/>` +
                `<path class="pa-lc-bglow" style="stroke-width:4" d="${br.d}"/><path class="pa-lc-bcore" style="stroke-width:1.2" d="${br.d}"/>`;
            svg.appendChild(g);
            setTimeout(() => g.remove(), 480);
            const zap = st.front.querySelector('.pa-lc-zap');
            if (zap) { zap.classList.remove('pa-on'); void zap.offsetWidth; zap.classList.add('pa-on'); }
            wnd.classList.remove('pa-lc-hit'); void wnd.offsetWidth; wnd.classList.add('pa-lc-hit');
        }
        function stormLoop(wnd, st, delay) {
            st.timer = setTimeout(() => {
                if (wnd.__paFx !== st || !wnd.isConnected) return;
                strike(wnd, st);
                if (Math.random() < 0.35) setTimeout(() => wnd.__paFx === st && strike(wnd, st), 130);
                stormLoop(wnd, st, 700 + Math.random() * 1100);
            }, delay);
        }

        function updateLegendFx() {
            const fx = fxId();
            const testing = Date.now() < testUntil;
            document.querySelectorAll('.loot-wnd').forEach((wnd) => {
                const visible = wnd.isConnected && wnd.offsetParent !== null && getComputedStyle(wnd).display !== 'none';
                const legItems = wnd.querySelectorAll('.pa-lc-leg');
                const hasLeg = state.lcPulse && visible && (legItems.length > 0 || (testing && wnd.classList.contains('pa-lc-test')));
                let st = wnd.__paFx;
                if (!hasLeg || (st && st.fx !== fx) || (st && st.scope !== scopeId()) || (st && !st.back.isConnected)) {
                    teardownFx(wnd);
                    st = null;
                }
                if (!hasLeg) return;
                if (!st) st = buildFx(wnd, fx);
                // gwiazdy krążące wokół legendy
                legItems.forEach((it) => {
                    const slot = it.parentElement;
                    const orbit = slot?.querySelector(':scope > .pa-lc-orbit');
                    if (fx === 'stars' && slot && !orbit) slot.insertAdjacentHTML('beforeend', '<div class="pa-lc-orbit"><b></b><b></b></div>');
                    if (fx !== 'stars' && orbit) orbit.remove();
                });
                positionFx(wnd, st);
            });
            if (document.querySelector('.pa-lc-legwnd')) startFollow();
            // warstwy po zamkniętych oknach
            document.querySelectorAll('.pa-lc-fxb').forEach((b) => {
                const w = b.nextElementSibling;
                if (!w || !w.__paFx || w.__paFx.back !== b) b.remove();
            });
            document.querySelectorAll('.pa-lc-fxf').forEach((f) => {
                const w = f.previousElementSibling;
                if (!w || !w.__paFx || w.__paFx.front !== f) f.remove();
            });
        }

        let followRaf = 0;
        function startFollow() {
            if (followRaf) return;
            const loop = () => {
                followRaf = 0;
                const wnds = document.querySelectorAll('.pa-lc-legwnd');
                if (!wnds.length) return;
                let alive = false;
                wnds.forEach((wnd) => {
                    const visible = wnd.isConnected && wnd.offsetParent !== null && wnd.style.display !== 'none';
                    if (!visible) {
                        // okno łupów zamknięte – sprzątamy od razu
                        teardownFx(wnd);
                        return;
                    }
                    alive = true;
                    if (wnd.__paFx) positionFx(wnd, wnd.__paFx);
                });
                if (alive) followRaf = requestAnimationFrame(loop);
                else updateLegendFx();
            };
            followRaf = requestAnimationFrame(loop);
        }

        // „Testuj” – na kilka sekund pokazuje wybrany efekt na sztucznym oknie łupów
        function testFx() {
            document.getElementById('pa-lc-testbox')?.remove();
            const box = document.createElement('div');
            box.id = 'pa-lc-testbox';
            box.innerHTML = `
              <div class="c-window border-window loot-wnd pa-lc-test">
                <div class="pa-lc-test-head">Łupy (test)</div>
                <div class="loot-window"><div class="loot-item-wrapper" data-state="want" loot-id="pa-test">
                  <div class="slot pa-lc-test-slot"><div class="item item-id-pa-test pa-lc-test-item" data-item-type="t-leg"></div></div>
                  <div class="text-info">Chcę</div>
                </div></div>
                <div class="pa-lc-test-foot">${escapeHtmlPa(LC_FX_NAMES[fxId()])}</div>
              </div>`;
            document.body.appendChild(box);
            testUntil = Date.now() + 6000;
            render();
            clearTimeout(testFx.t);
            testFx.t = setTimeout(() => {
                testUntil = 0;
                const w = box.querySelector('.loot-wnd');
                if (w) teardownFx(w);
                box.remove();
                render();
            }, 6000);
        }

        function clearDom() {
            document.querySelectorAll('.pa-lc-badge').forEach((b) => b.remove());
            hideLcTip();
            document.querySelectorAll('.pa-lc-leg').forEach((el) => el.classList.remove('pa-lc-leg'));
            document.querySelectorAll('.loot-wnd').forEach((w) => teardownFx(w));
            document.querySelectorAll('.pa-lc-fxb, .pa-lc-fxf, .pa-lc-sweep').forEach((r) => r.remove());
        }

        // okno łupów sprawdzane co pół sekundy, dopóki dodatek jest włączony
        // szybki, tani podgląd co 100 ms: pełne przeliczenie tylko gdy okno łupów się zmieniło
        // (pojawiło / zniknęło / inne przedmioty lub decyzje), a poza tym co pół sekundy
        let lastSig = '';
        let lastFull = 0;
        function lootSignature() {
            const wnds = document.querySelectorAll('.loot-wnd');
            if (!wnds.length) return '';
            let sig = '';
            wnds.forEach((w) => {
                sig += (w.offsetParent !== null && w.style.display !== 'none') ? 'V' : 'H';
                w.querySelectorAll('.loot-item-wrapper').forEach((it) => {
                    sig += `${it.getAttribute('loot-id')}:${it.getAttribute('data-state')};`;
                });
            });
            return sig;
        }
        function tick() {
            const sig = lootSignature();
            const now = Date.now();
            if (sig !== lastSig || (sig && now - lastFull > 500)) {
                lastSig = sig;
                lastFull = now;
                render();
            }
        }
        function startPoll() {
            if (pollTimer) return;
            pollTimer = setInterval(tick, 100);
        }
        function stopPoll() {
            if (pollTimer) clearInterval(pollTimer);
            pollTimer = null;
        }

        function onPacket(data) {
            if (data.f && typeof data.f === 'object') {
                if (data.f.init) fightWarriors = {};
                const w = data.f.w;
                if (w && typeof w === 'object') {
                    Object.keys(w).forEach((key) => {
                        const src = w[key] || {};
                        const id = Number(src.id ?? key);
                        const prev = fightWarriors[id] || { id };
                        fightWarriors[id] = { id, prof: src.prof ?? prev.prof, team: src.team ?? prev.team, nick: src.name ?? src.nick ?? prev.nick, lvl: src.lvl ?? prev.lvl };
                    });
                }
            }
            // opuszczenie / rozwiązanie drużyny może przyjść jako pusty obiekt, null, false albo 0
            if ('party' in data && (!data.party || typeof data.party !== 'object')) partyMembers = {};
            if (data.party && typeof data.party === 'object') {
                const members = data.party.members;
                if (members && typeof members === 'object') {
                    partyMembers = {};
                    Object.keys(members).forEach((key) => {
                        const m = members[key] || {};
                        const id = Number(m.id ?? key);
                        partyMembers[id] = { id, prof: m.prof || '', nick: m.nick || m.name || '', lvl: m.lvl };
                    });
                } else if (!Object.keys(data.party).length) {
                    partyMembers = {};
                }
            }
            if (data.item && typeof data.item === 'object') {
                Object.keys(data.item).forEach((id) => {
                    const it = data.item[id] || {};
                    if (it.del) { delete lootItems[id]; return; }
                    if (it.loc === 'l' || it.loc === 'k') lootItems[id] = { reqp: String(parseStat(it.stat).reqp || ''), loc: it.loc, own: it.own, name: it.name || '' };
                    else if (it.loc && lootItems[id]) delete lootItems[id];
                });
            }
            if (data.loot && state.lcEnabled) setTimeout(render, 30);
        }

        function init() {
            net.onAny(onPacket);
            document.addEventListener('click', (event) => {
                if (state.lcEnabled && event.target.closest?.('.loot-wnd')) setTimeout(render, 120);
            }, true);
            if (state.lcEnabled) startPoll();
        }

        function setEnabled(on) {
            if (on) { render(); startPoll(); } else { stopPoll(); clearDom(); }
        }

        function renderSettings(modal) {
            const id = fxId();
            modal.querySelectorAll('[data-pa-lcfx]').forEach((b) => b.classList.toggle('pa-on', b.getAttribute('data-pa-lcfx') === id));
            modal.querySelectorAll('[data-pa-lcfx-carousel], [data-pa-lcfx-scopes]').forEach((c) => c.classList.toggle('pa-off', !state.lcPulse));
            modal.querySelectorAll('[data-pa-lcfx-scope]').forEach((b) => b.classList.toggle('pa-on', b.getAttribute('data-pa-lcfx-scope') === scopeId()));
        }

        function setScope(sc) {
            state.lcFxScope = sc === 'page' ? 'page' : 'game';
            saveSettings();
            updateLegendFx();
            if (Date.now() < testUntil) testFx();
        }

        function settingsFxHtml() {
            const thumbs = { rays: 1, fire: 1, stars: 4, wave: 2, runes: 1, shine: 1, spot: 1, storm: 1 };
            const card = (f) => {
                const t = TITAN_FX[f];
                const thumb = t
                    ? `<span class="pa-lcfx-thumb pa-lcfx-titan" style="--tc:${t.edge};--te:${t.ec}"><i></i><i></i><b></b></span>`
                    : `<span class="pa-lcfx-thumb pa-lcfx-${f}">${'<i></i>'.repeat(thumbs[f])}</span>`;
                return `
                  <button type="button" class="pa-lcfx" data-pa-lcfx="${f}" title="${LC_FX_NAMES[f]}">
                    ${thumb}
                    <span>${LC_FX_NAMES[f]}</span>
                  </button>`;
            };
            const carousel = (list) => `
              <div class="pa-lcfx-carousel" data-pa-lcfx-carousel>
                <button type="button" class="pa-pt-arrow" data-pa-lcfx-scroll="-1" title="Poprzednie">‹</button>
                <div class="pa-lcfx-track" data-pa-lcfx-track>${list.map(card).join('')}</div>
                <button type="button" class="pa-pt-arrow" data-pa-lcfx-scroll="1" title="Następne">›</button>
              </div>`;
            return `
              <div class="pa-sub">Zasięg efektu</div>
              <div class="pa-lcscope" data-pa-lcfx-scopes>
                <button type="button" data-pa-lcfx-scope="game" title="Efekty tylko w obrębie okna gry – panele dookoła zostają czyste">Okno gry</button>
                <button type="button" data-pa-lcfx-scope="page" title="Efekty na całym oknie przeglądarki">Okno przeglądarki</button>
              </div>
              <div class="pa-sub">Rodzaj efektu</div>
              ${carousel(LC_FX_BASE)}
              <div class="pa-sub">Motywy tytanów</div>
              ${carousel(LC_FX_TITANS)}
              <div class="pa-row"><button type="button" class="pa-btn" data-pa-action="lc-test">Testuj efekt</button></div>`;
        }

        function setFx(id) {
            if (!LC_FX.includes(id)) return;
            state.lcFx = id;
            saveSettings();
            updateLegendFx();
            if (Date.now() < testUntil) testFx();
        }

        return { init, render, setEnabled, renderSettings, settingsFxHtml, setFx, setScope, test: testFx };
    })();

    // ------------------------------------------------------------------
    //  KOSZTY ULEPSZEŃ – w tipie legendarnego przedmiotu pokazuje koszt
    //  ulepszeń +1…+5 (pkt. ulepszenia), sumę, złoto do +5 i esencję.
    // ------------------------------------------------------------------
    const upgradeCosts = (function () {
        let bodyObs = null;

        function calcCosts(level) {
            const lvl = Number(level);
            if (!lvl || lvl <= 0) return null;
            const base = (lvl + 180) * 1000;
            const pts = [1.0, 1.1, 1.3, 1.6, 2.0].map((m) => Math.round(base * m));
            return {
                pts,
                sum: pts.reduce((a, b) => a + b, 0),
                gold: Math.round((10 * lvl + 1300) * lvl * 60),
                ess: Math.round((lvl / 10 + 10) * 3),
            };
        }

        const fmt = (num) => Number(num).toLocaleString('pl-PL', { useGrouping: true }).replace(/\s/g, ' ');

        function extractLevel(content) {
            const node = content.querySelector('.tip-item-stat-lvl.level-required span');
            const m = node && node.textContent.match(/poziom:\s*(\d+)/i);
            return m ? Number(m[1]) : null;
        }

        function isLegendary(content) {
            const wrapper = content.closest('.tip-wrapper');
            if (wrapper && wrapper.getAttribute('data-item-type') === 't-leg') return true;
            const rarity = content.querySelector('.tip-item-stat-rarity.item-rarity');
            if (!rarity) return false;
            return rarity.classList.contains('legendary') || /legendarny/i.test(rarity.textContent);
        }

        function findInsertBefore(content) {
            for (const sec of content.querySelectorAll('.item-tip-section')) {
                if (sec.querySelector('.tip-item-stat-permbound, .tip-item-stat-soulbound, .tip-item-stat-lvl.level-required') ||
                    /Wymagana profesja|Wymagany poziom|Związany z właścicielem/i.test(sec.textContent)) return sec;
            }
            return null;
        }

        function buildSection(c) {
            const sec = document.createElement('div');
            sec.className = 'item-tip-section s-ulepa-costs';
            const row = (i) => `<div><span style="color:#55aaff;font-weight:bold;">+${i + 1}: ${fmt(c.pts[i])}</span> pkt. ulepszenia</div>`;
            sec.innerHTML =
                '<div style="border-top:1px solid #444;margin-top:4px;padding-top:3px;text-align:center;font-weight:bold;color:#ff4444;">Koszt ulepszeń</div>' +
                [0, 1, 2, 3, 4].map(row).join('') +
                `<div style="margin-top:3px;">Suma pkt. od +0 do +5: <span style="color:#55aaff;font-weight:bold;">${fmt(c.sum)}</span></div>` +
                `<div>Koszt złota +5: <span style="color:#ffd740;font-weight:bold;">${fmt(c.gold)}</span></div>` +
                `<div>Esencja: <span style="color:#9cff9c;font-weight:bold;">${fmt(c.ess)}</span></div>`;
            return sec;
        }

        function processContent(content) {
            if (!content || !state.ucEnabled) return;
            const existing = content.querySelector('.item-tip-section.s-ulepa-costs');
            if (!isLegendary(content)) {
                existing?.remove();
                return;
            }
            if (existing) return;
            const costs = calcCosts(extractLevel(content));
            if (!costs) return;
            const sec = buildSection(costs);
            const before = findInsertBefore(content);
            if (before && before.parentNode === content) content.insertBefore(sec, before);
            else content.appendChild(sec);
        }

        function attach(wrapper) {
            const content = wrapper?.querySelector('.content');
            if (!content) return;
            if (!content.__paUcObs) {
                content.__paUcObs = new MutationObserver(() => processContent(content));
                content.__paUcObs.observe(content, { childList: true, subtree: true, characterData: true });
            }
            processContent(content);
        }

        const TIP_SEL = '.tip-wrapper[data-type="t_item"]';

        function enable() {
            document.querySelectorAll(TIP_SEL).forEach(attach);
            if (bodyObs) return;
            bodyObs = new MutationObserver((mutations) => {
                for (const m of mutations) {
                    for (const node of m.addedNodes) {
                        if (node.nodeType !== 1) continue;
                        if (node.matches(TIP_SEL)) attach(node);
                        else if (node.firstElementChild) node.querySelectorAll(TIP_SEL).forEach(attach);
                    }
                }
            });
            bodyObs.observe(document.body, { childList: true, subtree: true });
        }

        function disable() {
            bodyObs?.disconnect();
            bodyObs = null;
            document.querySelectorAll(TIP_SEL).forEach((w) => {
                const content = w.querySelector('.content');
                if (content?.__paUcObs) {
                    content.__paUcObs.disconnect();
                    content.__paUcObs = null;
                }
            });
            document.querySelectorAll('.s-ulepa-costs').forEach((sec) => sec.remove());
        }

        function setEnabled(on) {
            if (on) enable();
            else disable();
        }

        return { setEnabled, init: () => { if (state.ucEnabled) enable(); } };
    })();

    // ------------------------------------------------------------------
    //  AKTYWNOŚCI – w oknie przelogowywania kółko z liczbą aktywności
    //  do zrobienia nad każdą postacią + lista po najechaniu.
    //  Lista postaci: public-api …/account/charlist, aktywności:
    //  zapytanie „activities&action=show&targetId=…” (przechwytywane,
    //  żeby gra nie otwierała swojego okna).
    // ------------------------------------------------------------------
    const activities = (function () {
        const CACHE_KEY = 'pa_activities_cache_v1';
        const FRESH_MS = 90 * 1000;
        let chars = null;
        let charsAt = 0;
        let charsLoading = null;
        let cache = {};             // charId -> { at, nick, list:[{name, cat}] , total }
        let queue = [];
        let busy = false;
        let bodyObs = null;
        let tip = null;
        let tipFor = null;
        let renderQueued = false;
        let heroRefreshT = null;
        // przelogowanie: po kliknięciu postaci w oknie przelogowania nic nie wysyłamy przez 20 s,
        // żeby zapytania o aktywności innych postaci nie wpadły w trakcie zmiany postaci
        let pausedUntil = 0;
        // nie pytamy też, gdy karta jest w tle (przeglądarka spowalnia timery i odpowiedź przychodzi po czasie)
        // ani zanim panel podłączy się do komunikacji gry – wtedy odpowiedzi nie dałoby się przechwycić
        const isPaused = () => Date.now() < pausedUntil || document.hidden || !net.isHooked() || !PAGE.Engine?.hero?.d?.id;
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden && state.acEnabled) setTimeout(() => { if (queue.length) pump(); else refresh(); }, 3000);
        });
        document.addEventListener('mousedown', (e) => {
            if (!e.target.closest?.('.relogger-window .relogger__one-character, .relogger-window [class*="relogger__char"]')) return;
            pausedUntil = Date.now() + 20000;
            queue.length = 0;
            clearTimeout(heroRefreshT);
        }, true);

        try { cache = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}') || {}; } catch (_) { cache = {}; }
        const saveCache = () => { try { localStorage.setItem(CACHE_KEY, JSON.stringify(cache)); } catch (_) {} };

        const worldName = () => String(location.hostname.split('.')[0] || '').toLowerCase();
        const normWorld = (w) => String(w || '').toLowerCase().replace(/^#/, '').replace(/\..*$/, '');

        // reset aktywności: o północy i po przerwie o 5:25 – dane sprzed tego są nieaktualne
        function lastReset() {
            const now = new Date();
            const r = new Date(now);
            r.setHours(5, 25, 0, 0);
            if (now < r) r.setHours(0, 0, 0, 0);
            return r.getTime();
        }
        const isValid = (c) => c && c.at >= lastReset();

        function getCookie(name) {
            const m = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
            return m ? decodeURIComponent(m[1]) : '';
        }

        async function loadChars() {
            if (chars && Date.now() - charsAt < 10 * 60 * 1000) return chars;
            if (charsLoading) return charsLoading;
            const host = /margonem\.com$/.test(location.hostname) ? 'https://public-api.margonem.com' : 'https://public-api.margonem.pl';
            charsLoading = (async () => {
                try {
                    const r = await fetch(`${host}/account/charlist?hs3=${encodeURIComponent(getCookie('hs3'))}`, { credentials: 'include' });
                    const list = await r.json();
                    if (Array.isArray(list) && list.length) {
                        chars = list;
                        charsAt = Date.now();
                    }
                } catch (error) {
                    console.warn('[darksad-addon] aktywności: charlist', error);
                }
                charsLoading = null;
                return chars;
            })();
            return charsLoading;
        }

        function activeFrom(show) {
            const cats = {};
            for (const c of show.categories || []) cats[c.id] = c.name;
            const all = Array.isArray(show.activities) ? show.activities : Object.values(show.activities || {});
            const todo = all.filter((a) => a && !a.isDone && a.isAvailable !== false)
                .map((a) => ({ name: a.name || a.title || `Aktywność ${a.id}`, cat: cats[a.category] || '' }));
            return { list: todo, total: all.length };
        }

        function fetchOne(id) {
            return new Promise((resolve) => {
                let done = false;
                const finish = (v) => { if (!done) { done = true; resolve(v); } };
                const off = net.intercept('activities', (val) => {
                    if (!val || !val.show) return false;
                    if (val.show.targetId !== undefined && String(val.show.targetId) !== String(id)) return false;
                    finish(val.show);
                    delete val.show;       // gra nie dostaje tej odpowiedzi – nie otwiera okna
                    return true;
                });
                if (isPaused()) {
                    off();
                    finish(null);
                    return;
                }
                if (!net.send(`activities&action=show&targetId=${id}`)) {
                    off();
                    finish(null);
                    return;
                }
                // na wynik czekamy 6 s, ale spóźnioną odpowiedź dalej połykamy jeszcze przez minutę,
                // żeby gra nie otworzyła swojego panelu aktywności
                setTimeout(() => finish(null), 6000);
                setTimeout(off, 60000);
            });
        }

        async function pump() {
            if (busy) return;
            busy = true;
            while (queue.length && !isPaused()) {
                const ch = queue.shift();
                const show = await fetchOne(ch.id);
                if (show) {
                    cache[ch.id] = Object.assign({ at: Date.now(), nick: ch.nick }, activeFrom(show));
                    saveCache();
                    queueRender();
                }
                await new Promise((r) => setTimeout(r, 350));
            }
            busy = false;
        }

        async function refresh(force = false) {
            if (!state.acEnabled || isPaused()) return;
            const list = await loadChars();
            if (!list) return;
            const w = worldName();
            for (const ch of list) {
                if (normWorld(ch.world) !== w) continue;
                const c = cache[ch.id];
                if (!force && c && isValid(c) && Date.now() - c.at < FRESH_MS) continue;
                if (!queue.some((q) => q.id === ch.id)) queue.push({ id: ch.id, nick: ch.nick });
            }
            queueRender();
            pump();
        }

        // ---------- dopasowanie awatarów okna do postaci ----------
        function avatarIcon(av) {
            const img = av.querySelector('.img-avatar-correct');
            const m = img && (img.style.backgroundImage || '').match(/url\(["']?(.*?)["']?\)/);
            return m ? m[1] : '';
        }

        // nauczone przypisania awatar → postać (z nicku w tipie gry), klucz: świat|pozycja|grafika
        const MAP_KEY = 'pa_act_avmap_v1';
        let learned = {};
        try { learned = JSON.parse(localStorage.getItem(MAP_KEY) || '{}') || {}; } catch (_) { learned = {}; }
        const iconBase = (url) => String(url || '').split('/').pop();
        const avKey = (world, idx, av) => `${world}|${idx}|${iconBase(avatarIcon(av))}`;
        // pozycja awatara w kolejności gry (zapamiętana przed sortowaniem, bo sortowanie przestawia elementy)
        function origIndex(grp, av) {
            if (av.dataset.paIdx === undefined) {
                Array.from(grp.querySelectorAll('.relogger__one-character')).forEach((a, i) => {
                    if (a.dataset.paIdx === undefined) a.dataset.paIdx = String(i);
                });
            }
            return Number(av.dataset.paIdx);
        }

        function matchAvatars(win) {
            const out = [];
            if (!chars) return out;
            for (const grp of win.querySelectorAll('.relogger__char-group')) {
                const world = normWorld(grp.getAttribute('data-world'));
                const pool = chars.filter((c) => normWorld(c.world) === world);
                const used = new Set();
                const avs = Array.from(grp.querySelectorAll('.relogger__one-character'));
                const pending = [];
                const left = [];
                // 1) to, co już wiemy na pewno (sprawdzone po nicku w tipie gry)
                avs.forEach((av) => {
                    const id = learned[avKey(world, origIndex(grp, av), av)];
                    const ch = id !== undefined && pool.find((c) => String(c.id) === String(id) && !used.has(c.id));
                    if (ch) {
                        used.add(ch.id);
                        out.push([av, ch]);
                    } else left.push(av);
                });
                for (const av of left) {
                    const url = avatarIcon(av).replace(/\/{2,}/g, '/');
                    const hit = pool.filter((c) => !used.has(c.id) && c.icon && url.endsWith(String(c.icon).replace(/^\/+/, '').replace(/\/{2,}/g, '/')));
                    if (hit.length === 1) {
                        used.add(hit[0].id);
                        out.push([av, hit[0]]);
                    } else pending.push(av);
                }
                // reszta (np. kilka postaci z tym samym wyglądem) – po kolejności
                const rest = pool.filter((c) => !used.has(c.id));
                pending.forEach((av, i) => { if (rest[i]) out.push([av, rest[i]]); });
            }
            return out;
        }

        function queueRender() {
            if (renderQueued) return;
            renderQueued = true;
            requestAnimationFrame(() => {
                renderQueued = false;
                render();
            });
        }

        function render() {
            const win = document.querySelector('.relogger-window');
            if (!win || !state.acEnabled) return;
            win.classList.add('pa-act-on');
            for (const [av, ch] of matchAvatars(win)) {
                av.dataset.paActChar = ch.id;
                av.classList.add('pa-act-host');
                const c = cache[ch.id];
                let badge = av.querySelector('.pa-act-badge');
                const ok = c && isValid(c);
                if (!ok || (!c.list.length && !state.acShowDone)) {
                    badge?.remove();
                    continue;
                }
                if (!badge) {
                    badge = document.createElement('span');
                    badge.className = 'pa-act-badge';
                    av.appendChild(badge);
                }
                const n = c.list.length;
                badge.classList.toggle('pa-act-done', n === 0);
                badge.textContent = n ? String(n) : '✓';
            }
            applySort(win);
            if (tipFor && tipFor.isConnected) showTip(tipFor);
        }

        // sortowanie postaci w oknie przelogowywania po poziomie – przestawiamy same awatary
        // (albo ich bezpośrednie opakowania) w obrębie jednego świata; „Jak w grze” = kolejność z gry
        function sortItem(container, av) {
            let el = av;
            while (el && el.parentElement !== container) el = el.parentElement;
            return el;
        }
        function applySort(win) {
            const mode = state.acSort === 'asc' || state.acSort === 'desc' ? state.acSort : 'none';
            const lvlOf = new Map();
            if (mode !== 'none') for (const [av, ch] of matchAvatars(win)) lvlOf.set(av, Number(ch.lvl ?? ch.level) || 0);
            for (const grp of win.querySelectorAll('.relogger__char-group')) {
                const avs = Array.from(grp.querySelectorAll('.relogger__one-character'));
                if (avs.length < 2) continue;
                avs.forEach((av) => origIndex(grp, av));
                // najniższy wspólny kontener awatarów tej grupy
                let container = avs[0].parentElement;
                while (container && !avs.every((av) => container.contains(av))) container = container.parentElement;
                if (!container) continue;
                const items = avs.map((av) => ({ av, el: sortItem(container, av), i: Number(av.dataset.paIdx), lvl: lvlOf.has(av) ? lvlOf.get(av) : null }));
                if (new Set(items.map((it) => it.el)).size !== items.length) continue;   // dwa awatary w jednym opakowaniu – nie ruszamy
                const sorted = items.slice().sort((a, b) => {
                    if (mode === 'none') return a.i - b.i;
                    if (a.lvl === null && b.lvl === null) return a.i - b.i;
                    if (a.lvl === null) return 1;
                    if (b.lvl === null) return -1;
                    return (mode === 'desc' ? b.lvl - a.lvl : a.lvl - b.lvl) || a.i - b.i;
                });
                const current = Array.from(container.children).filter((c) => items.some((it) => it.el === c));
                if (current.every((c, n) => c === sorted[n].el)) continue;          // już w dobrej kolejności
                // wstawiamy w to samo miejsce, w którym zaczynała się lista awatarów
                const anchor = current[0].previousSibling;
                const frag = document.createDocumentFragment();
                sorted.forEach((it) => frag.appendChild(it.el));
                if (anchor) anchor.after(frag);
                else container.prepend(frag);
            }
        }

        // ---------- tip ----------
        function tipHtml(ch, c) {
            const head = `<div class="pa-st-head" style="--st-c:var(--pa-accent)"><span class="pa-st-dot"></span><span class="pa-st-name">${escapeHtmlPa(ch.nick || c?.nick || '?')}${ch.lvl ? ` <span style="color:var(--pa-muted);font-weight:600">(${ch.lvl}${escapeHtmlPa(ch.prof || '')})</span>` : ''}</span></div>`;
            if (!c || !isValid(c)) {
                const other = normWorld(ch.world) !== worldName();
                return head + `<div class="pa-st-simple" style="color:var(--pa-muted)">${other ? 'Postać z innego świata – aktywności pojawią się po wejściu na jej świat.' : 'Wczytuję aktywności…'}</div>`;
            }
            if (!c.list.length) return head + '<div class="pa-st-simple" style="color:#7dff8a">Wszystkie aktywności zrobione ✓</div>';
            const byCat = {};
            for (const a of c.list) (byCat[a.cat] = byCat[a.cat] || []).push(a.name);
            const body = Object.keys(byCat).map((cat) =>
                (cat ? `<div class="pa-act-cat">${escapeHtmlPa(cat)}</div>` : '') +
                byCat[cat].map((n) => `<div class="pa-act-item">${bb(n)}</div>`).join('')).join('');
            const ago = Math.max(0, Math.round((Date.now() - c.at) / 60000));
            return head + `<div class="pa-st-tags"><span class="pa-st-tag pa-st-acc">Do zrobienia: ${c.list.length}</span></div><div class="pa-act-list">${body}</div><div class="pa-st-hint pa-act-foot"><span>${ago ? `Stan sprzed ${ago} min` : 'Stan aktualny'}</span>${c.list.length > 8 ? '<span><kbd>🖱</kbd>kółko – przewijaj</span>' : ''}</div>`;
        }

        // [i]…[/i], [b]…[/b] z opisów gry – reszta znaczników wycinana
        function bb(text) {
            return escapeHtmlPa(text)
                .replace(/\[(\/?)(i|b|u)\]/gi, '<$1$2>')
                .replace(/\[br\]/gi, ' ')
                .replace(/\[\/?[a-z]+(=[^\]]*)?\]/gi, '');
        }

        function showTip(av) {
            const id = av.dataset.paActChar;
            const ch = chars?.find((c) => String(c.id) === String(id));
            if (!ch) return hideTip();
            if (!tip) {
                tip = document.createElement('div');
                tip.className = 'pa-tip pa-mm-stip pa-act-tip';
                document.body.appendChild(tip);
            }
            const keep = tipFor === av ? (tip.querySelector('.pa-act-list')?.scrollTop || 0) : 0;
            tipFor = av;
            tip.innerHTML = tipHtml(ch, cache[id]);
            const listEl = tip.querySelector('.pa-act-list');
            if (listEl && keep) listEl.scrollTop = keep;
            updateFade(listEl);
            tip.style.display = 'block';
            const r = av.getBoundingClientRect();
            const w = tip.offsetWidth;
            const h = tip.offsetHeight;
            let left = r.left + r.width / 2 - w / 2;
            let top = r.top - h - 10;
            if (top < 6) top = r.bottom + 10;
            left = Math.max(6, Math.min(window.innerWidth - w - 6, left));
            tip.style.left = `${left}px`;
            tip.style.top = `${Math.max(6, Math.min(window.innerHeight - h - 6, top))}px`;
            tip.classList.add('pa-show');
        }

        // cień u dołu/góry listy, gdy jest co przewijać
        function updateFade(listEl) {
            if (!listEl) return;
            const max = listEl.scrollHeight - listEl.clientHeight;
            listEl.classList.toggle('pa-fade-b', max > 2 && listEl.scrollTop < max - 2);
            listEl.classList.toggle('pa-fade-t', listEl.scrollTop > 2);
        }

        // kółko myszy nad postacią przewija listę w tipie
        function onWheel(e) {
            if (!tipFor || !tip || tip.style.display === 'none') return;
            if (!tipFor.contains(e.target)) return;
            const listEl = tip.querySelector('.pa-act-list');
            if (!listEl || listEl.scrollHeight <= listEl.clientHeight) return;
            e.preventDefault();
            e.stopPropagation();
            const step = e.deltaMode === 1 ? e.deltaY * 18 : e.deltaY;
            listEl.scrollBy({ top: step, behavior: Math.abs(step) > 60 ? 'smooth' : 'auto' });
            setTimeout(() => updateFade(listEl), 180);
        }

        function hideTip() {
            tipFor = null;
            if (!tip) return;
            tip.classList.remove('pa-show');
            tip.style.display = 'none';
        }

        // tip gry nad awatarem pokazuje nick – po nim sprawdzamy, czy przypisanie jest dobre, i je zapamiętujemy
        function verifyFromGameTip(av) {
            if (!chars || !av.isConnected) return;
            const grp = av.closest('.relogger__char-group');
            if (!grp) return;
            const world = normWorld(grp.getAttribute('data-world'));
            const pool = chars.filter((c) => normWorld(c.world) === world && c.nick);
            let text = '';
            for (const t of document.querySelectorAll('.tip-wrapper')) {
                if (t.classList.contains('pa-tip') || t.offsetParent === null || getComputedStyle(t).display === 'none') continue;
                text += ' ' + (t.textContent || '');
            }
            text = text.toLowerCase();
            if (!text.trim()) return;
            const hits = pool.filter((c) => text.includes(String(c.nick).toLowerCase()))
                .sort((a, b) => String(b.nick).length - String(a.nick).length);
            const ch = hits[0];
            if (!ch || String(av.dataset.paActChar) === String(ch.id)) {
                if (ch) learned[avKey(world, origIndex(grp, av), av)] = ch.id;
                return;
            }
            const idx = origIndex(grp, av);
            // ta postać mogła być przypisana do innego awatara – zdejmujemy to przypisanie
            for (const k of Object.keys(learned)) if (k.startsWith(`${world}|`) && String(learned[k]) === String(ch.id)) delete learned[k];
            learned[avKey(world, idx, av)] = ch.id;
            try { localStorage.setItem(MAP_KEY, JSON.stringify(learned)); } catch (_) {}
            av.dataset.paActChar = ch.id;
            render();
            if (tipFor === av) showTip(av);
            if (!cache[ch.id] || !isValid(cache[ch.id])) refresh();
        }

        function onOver(e) {
            if (!state.acEnabled) return;
            const av = e.target.closest?.('.relogger-window .relogger__one-character[data-pa-act-char]');
            if (!av) {
                if (tipFor) hideTip();
                return;
            }
            if (av !== tipFor) {
                showTip(av);
                setTimeout(() => { if (tipFor === av) verifyFromGameTip(av); }, 80);
                setTimeout(() => { if (tipFor === av) verifyFromGameTip(av); }, 300);
            }
        }

        let lastSeenWin = null;
        function checkWindow() {
            const win = document.querySelector('.relogger-window');
            if (win && win !== lastSeenWin) {
                lastSeenWin = win;
                refresh();
            }
            if (!win) {
                lastSeenWin = null;
                hideTip();
                return;
            }
            queueRender();
        }

        function enable() {
            if (!bodyObs) {
                bodyObs = new MutationObserver((muts) => {
                    for (const m of muts) {
                        const t = m.target;
                        if (t.nodeType === 1 && (t.closest?.('.relogger-window') || Array.from(m.addedNodes).some((n) => n.nodeType === 1 && (n.matches?.('.relogger-window, .relogger__one-character') || n.querySelector?.('.relogger__one-character'))))) {
                            if (Array.from(m.addedNodes).some((n) => n.nodeType === 1 && n.classList?.contains('pa-act-badge'))) continue;
                            checkWindow();
                            return;
                        }
                    }
                });
                bodyObs.observe(document.body, { childList: true, subtree: true });
                document.addEventListener('mouseover', onOver, true);
                document.addEventListener('wheel', onWheel, { capture: true, passive: false });
            }
            checkWindow();
        }

        function disable() {
            bodyObs?.disconnect();
            bodyObs = null;
            document.removeEventListener('mouseover', onOver, true);
            document.removeEventListener('wheel', onWheel, { capture: true });
            hideTip();
            document.querySelectorAll('.pa-act-badge').forEach((b) => b.remove());
            document.querySelectorAll('.relogger-window.pa-act-on').forEach((w) => {
                const keep = state.acSort;
                state.acSort = 'none';
                applySort(w);
                state.acSort = keep;
                w.classList.remove('pa-act-on');
            });
        }

        function init() {
            // zmiana stanu aktywności na bieżącej postaci – dane do odświeżenia
            net.on('activities', (val) => {
                if (val && !val.show && state.acEnabled) {
                    const id = net.heroId();
                    if (cache[id]) cache[id].at = 0;
                    clearTimeout(heroRefreshT);
                    heroRefreshT = setTimeout(() => {
                        if (isPaused()) return;
                        if (!queue.some((q) => String(q.id) === id)) queue.push({ id, nick: cache[id]?.nick });
                        pump();
                    }, 1500);
                }
            });
            // w tle co 2 min – badge są aktualne od razu po otwarciu okna
            setInterval(() => { if (state.acEnabled) refresh(); }, 2 * 60 * 1000);
            if (state.acEnabled) {
                enable();
                setTimeout(() => refresh(), 8000);
            }
        }

        return {
            init,
            render: queueRender,
            setEnabled(on) { if (on) { enable(); refresh(true); } else disable(); },
            setSort(mode) {
                state.acSort = mode === 'asc' || mode === 'desc' ? mode : 'none';
                saveSettings();
                const win = document.querySelector('.relogger-window');
                if (win && state.acEnabled) applySort(win);
            },
            renderSettings(modal) {
                const mode = state.acSort === 'asc' || state.acSort === 'desc' ? state.acSort : 'none';
                modal.querySelectorAll('[data-pa-acsort]').forEach((b) => b.classList.toggle('pa-on', b.getAttribute('data-pa-acsort') === mode));
            },
        };
    })();

    // ------------------------------------------------------------------
    //  WRÓG NA MAPIE – gdy na mapie pojawi się wróg, wysyła na czat klanowy
    //  „Wróg nick lvlprof na mapie - nazwa mapy”. O tym samym graczu na tej
    //  samej mapie najwyżej raz na minutę; po zmianie mapy licznik od nowa.
    // ------------------------------------------------------------------
    const enemyAlert = (function () {
        const REPEAT_MS = 60 * 1000;
        const GAP_MS = 2200;              // gra nie lubi wiadomości częściej niż co ~2 s
        const MAX_QUEUE = 8;
        let present = {};                 // gracze widoczni teraz na mapie (id -> true)
        let reported = {};                // id -> czas ostatniej wiadomości (na tej mapie)
        let mapId = null;
        let mapPvp = null;                // tryb PvP mapy z pakietu „town”: 0 bez PvP (zielona), 1 za zgodą (pomarańczowa), 2 PvP (czerwona)
        const queue = [];
        let sending = false;
        let lastSent = 0;

        function isEnemy(o) {
            const rel = String(o.relation ?? '').toLowerCase();
            if (rel && isNaN(Number(rel))) return /en/.test(rel);
            return [3, 6, 8].includes(Number(o.relation));
        }
        function inClan() {
            const c = PAGE.Engine?.hero?.d?.clan ?? PAGE.hero?.clan;
            if (c && typeof c === 'object') return Boolean(Number(c.id));
            return Number(c) > 0;
        }
        function mapName() {
            return String(PAGE.Engine?.map?.d?.name || PAGE.map?.name || '?');
        }
        // działamy tylko na mapach pomarańczowych (PvP za zgodą) i czerwonych (PvP);
        // zielone (bez PvP), instancje i arena są pomijane
        function pvpAllowed() {
            const v = mapPvp ?? PAGE.Engine?.map?.d?.pvp ?? PAGE.map?.pvp;
            if (v === undefined || v === null || v === '') return true;   // brak danych – nie blokujemy
            const n = Number(v);
            return n === 1 || n === 2;
        }

        function pump() {
            if (sending || !queue.length) return;
            sending = true;
            const wait = Math.max(0, lastSent + GAP_MS - Date.now());
            setTimeout(() => {
                sending = false;
                const msg = queue.shift();
                if (!msg || !state.eaEnabled || !inClan() || !pvpAllowed()) { queue.length = 0; return; }
                try {
                    if (typeof PAGE._g === 'function') {
                        PAGE._g('chat&channel=clan', null, { c: msg });
                        lastSent = Date.now();
                        if (state.eaToast) showToast(msg);
                    }
                } catch (error) {
                    console.warn('[darksad-addon] wróg na mapie:', error);
                }
                pump();
            }, wait);
        }

        // ---------- dźwięk (syntezowany w przeglądarce, bez plików) ----------
        const SOUNDS = [
            { id: 'sword', name: 'Dobycie miecza' },
            { id: 'ping', name: 'Ping' },
            { id: 'drop', name: 'Kropla' },
        ];
        let audioCtx = null;
        let lastSound = 0;
        function soundId() {
            return SOUNDS.some((x) => x.id === state.eaSoundId) ? state.eaSoundId : SOUNDS[0].id;
        }
        function getCtx() {
            try {
                const AC = window.AudioContext || window.webkitAudioContext || PAGE.AudioContext;
                if (!AC) return null;
                if (!audioCtx) audioCtx = new AC();
                if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
                return audioCtx;
            } catch (_) {
                return null;
            }
        }
        // jeden ton: typ fali, częstotliwość (albo [od, do]), start, długość, głośność, narastanie
        function tone(ctx, out, type, freq, start, dur, gain, attack = 0.008) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = type;
            const t0 = ctx.currentTime + start;
            if (Array.isArray(freq)) {
                osc.frequency.setValueAtTime(freq[0], t0);
                osc.frequency.exponentialRampToValueAtTime(freq[1], t0 + dur * 0.6);
            } else {
                osc.frequency.setValueAtTime(freq, t0);
            }
            g.gain.setValueAtTime(0.0001, t0);
            g.gain.exponentialRampToValueAtTime(gain, t0 + attack);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
            osc.connect(g).connect(out);
            osc.start(t0);
            osc.stop(t0 + dur + 0.05);
        }
        // szum przez filtr pasmowy, którego częstotliwość przesuwa się [od, do] – świst, furkot, iskry
        let noiseBuf = null;
        function noise(ctx, out, start, dur, gain, f0, f1, q, attack = 0.01) {
            if (!noiseBuf) {
                noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 1.5), ctx.sampleRate);
                const d = noiseBuf.getChannelData(0);
                for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
            }
            const src = ctx.createBufferSource();
            src.buffer = noiseBuf;
            const bp = ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.Q.value = q;
            const t0 = ctx.currentTime + start;
            bp.frequency.setValueAtTime(f0, t0);
            bp.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
            const g = ctx.createGain();
            g.gain.setValueAtTime(0.0001, t0);
            g.gain.exponentialRampToValueAtTime(gain, t0 + attack);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
            src.connect(bp).connect(g).connect(out);
            src.start(t0);
            src.stop(t0 + dur + 0.05);
        }
        function playSound(id) {
            const ctx = getCtx();
            if (!ctx) return;
            const out = ctx.createGain();
            out.gain.value = Math.max(0.05, Math.min(1, (Number(state.eaSoundVol) || 70) / 100));
            out.connect(ctx.destination);
            if (id === 'ping') {
                // krótki, czysty ton
                tone(ctx, out, 'sine', 988, 0, 0.18, 0.4);
            } else if (id === 'drop') {
                // krótkie „blup” opadające w dół
                tone(ctx, out, 'sine', [1400, 700], 0, 0.12, 0.45);
            } else {
                // dobycie miecza: dłuższy świst metalu + dzwoniące wysokie alikwoty
                noise(ctx, out, 0, 0.5, 0.45, 7500, 2200, 6);
                [[2637, 0.12, 1.1], [3520, 0.08, 0.9], [4699, 0.05, 0.7]]
                    .forEach(([f, g, d]) => tone(ctx, out, 'sine', f, 0.05, d, g, 0.004));
            }
        }
        function soundAlert() {
            if (!state.eaSound) return;
            const now = Date.now();
            if (now - lastSound < 1500) return;      // kilku wrogów naraz = jeden dźwięk
            lastSound = now;
            playSound(soundId());
        }

        function report(id, o) {
            if (!state.eaEnabled || !pvpAllowed()) return;
            const clan = inClan();
            if (!clan && !state.eaSound) return;
            const now = Date.now();
            if (reported[id] && now - reported[id] < REPEAT_MS) return;
            reported[id] = now;
            soundAlert();
            if (!clan) return;
            const who = `${o.nick || '?'}${o.lvl ? ` ${o.lvl}${o.prof || ''}` : ''}`;
            if (queue.length < MAX_QUEUE) queue.push(`Wróg ${who} na mapie - ${mapName()}`);
            pump();
        }

        function onPacket(data) {
            if (data.town) {
                const id = data.town.id !== undefined ? String(data.town.id) : mapId;
                if (id !== mapId) {
                    mapId = id;
                    mapPvp = null;
                    present = {};
                    reported = {};
                    queue.length = 0;
                }
                if (data.town.pvp !== undefined) mapPvp = data.town.pvp;
            }
            if (!data.other || typeof data.other !== 'object') return;
            for (const id in data.other) {
                const o = data.other[id];
                if (!o) continue;
                if (o.del || o.action === 'DELETE' || o.action === 'delete') { delete present[id]; continue; }
                // nowe pojawienie się gracza – pakiet z nickiem, a nie samo przesunięcie
                if (o.nick === undefined || present[id]) continue;
                present[id] = true;
                if (isEnemy(o)) report(id, o);
            }
        }

        function init() {
            net.onAny(onPacket);
        }

        return { init, setEnabled(on) { if (!on) queue.length = 0; }, SOUNDS, soundId, playSound };
    })();

    // ------------------------------------------------------------------
    //  GODZINA ZDOBYCIA – w tipie przedmiotu przy „W dniu … został(a)
    //  pokonany(a) …” dopisuje dokładną godzinę i (jeśli gra ją zapisuje)
    //  liczbę osób w drużynie. Dane ze statystyki „loot” przedmiotu.
    // ------------------------------------------------------------------
    const lootTime = (function () {
        const cache = {};          // id przedmiotu -> surowy „loot”
        let bodyObs = null;
        let lastItemId = null;
        let tipHooked = false;

        const pad = (n) => String(n).padStart(2, '0');

        function lootFromItem(it) {
            if (!it || typeof it !== 'object') return '';
            const st = it.stats || it._cachedStats || it.d?.stats;
            if (st && typeof st === 'object' && st.loot) return String(st.loot);
            const raw = typeof it.stat === 'string' ? it.stat : (typeof it.d?.stat === 'string' ? it.d.stat : '');
            const m = raw && raw.match(/(?:^|;)loot=([^;]*)/);
            return m ? m[1] : '';
        }

        // loot = nick,płeć,…,timestamp,nazwa potwora – szukamy pól po wyglądzie, nie po pozycji
        function parseLoot(raw) {
            if (!raw) return null;
            const parts = String(raw).split(',');
            const tsIdx = parts.findIndex((p) => /^\d{9,11}$/.test(p.trim()));
            if (tsIdx < 0) return null;
            const d = new Date(Number(parts[tsIdx]) * 1000);
            if (Number.isNaN(d.getTime())) return null;
            let grp = 0;
            for (let i = 1; i < tsIdx; i++) {
                const v = parts[i].trim();
                if (/^\d{1,2}$/.test(v) && Number(v) >= 2) grp = Number(v);
            }
            return { time: `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`, grp };
        }

        const timeHtml = (info) => `<span class="pa-loot-time" style="color:#ffd84d;font-weight:bold;">, godz. ${info.time}</span>`;
        const grpHtml = (info) => `<span class="pa-loot-grp" style="color:#7fd3ff;font-weight:bold;"> (${info.grp} os.)</span>`;

        function getItem(id) {
            if (id == null) return null;
            if (cache[id]) return { stat: `loot=${cache[id]}` };
            const items = PAGE.Engine?.items;
            try {
                return items?.getItemById?.(id) || items?.getItem?.(id) || null;
            } catch (_) {
                return null;
            }
        }

        // 1) tip budowany przez grę – dopisujemy od razu do HTML-a
        function hookTipParser() {
            if (tipHooked) return true;
            const P = PAGE.MargoTipsParser;
            if (!P || typeof P.getTip !== 'function') return false;
            const orig = P.getTip;
            P.getTip = function (item) {
                let html = orig.apply(this, arguments);
                try {
                    if (state.ltEnabled && typeof html === 'string' && !html.includes('pa-loot-time')) {
                        const info = parseLoot(lootFromItem(item));
                        if (info) html = injectHtml(html, info);
                    }
                } catch (_) {}
                return html;
            };
            tipHooked = true;
            return true;
        }

        function injectHtml(html, info) {
            const m = html.match(/W dniu \d{1,2}\.\d{1,2}\.\d{4}/);
            if (!m) return html;
            const at = m.index + m[0].length;
            let rest = html.slice(at);
            if (info.grp) rest = rest.replace(/(drużyną|drużynę)/, `$1${grpHtml(info)}`);
            return html.slice(0, at) + timeHtml(info) + rest;
        }

        // 2) zapas: tip już w DOM – szukamy linijki z datą i dopisujemy
        function processContent(content) {
            if (!content || !state.ltEnabled || content.querySelector('.pa-loot-time')) return;
            const walker = document.createTreeWalker(content, NodeFilter.SHOW_TEXT);
            let node = null;
            let m = null;
            while ((node = walker.nextNode())) {
                m = node.nodeValue.match(/W dniu \d{1,2}\.\d{1,2}\.\d{4}/);
                if (m) break;
            }
            if (!node || !m) return;
            const info = parseLoot(lootFromItem(getItem(lastItemId)));
            if (!info) return;
            const after = node.splitText(m.index + m[0].length);
            const span = document.createElement('span');
            span.innerHTML = timeHtml(info);
            node.parentNode.insertBefore(span.firstChild, after);
            if (info.grp) {
                const w2 = document.createTreeWalker(content, NodeFilter.SHOW_TEXT);
                let n2 = null;
                let seen = false;
                while ((n2 = w2.nextNode())) {
                    if (n2 === after) seen = true;
                    if (!seen) continue;
                    const g = n2.nodeValue.match(/drużyną|drużynę/);
                    if (!g) continue;
                    const tail = n2.splitText(g.index + g[0].length);
                    const gs = document.createElement('span');
                    gs.innerHTML = grpHtml(info);
                    tail.parentNode.insertBefore(gs.firstChild, tail);
                    break;
                }
            }
        }

        function attach(wrapper) {
            const content = wrapper?.querySelector('.content');
            if (!content) return;
            if (!content.__paLtObs) {
                content.__paLtObs = new MutationObserver(() => processContent(content));
                content.__paLtObs.observe(content, { childList: true, subtree: true });
            }
            processContent(content);
        }

        function itemIdFromEl(el) {
            const it = el?.closest?.('[data-itemid], .item');
            if (!it) return null;
            if (it.dataset.itemid) return Number(it.dataset.itemid);
            const cls = Array.from(it.classList).find((c) => c.startsWith('item-id-'));
            if (cls) return Number(cls.slice(8));
            const idAttr = it.id && it.id.match(/^item(\d+)$/);
            return idAttr ? Number(idAttr[1]) : null;
        }

        const TIP_SEL = '.tip-wrapper[data-type="t_item"]';

        function enable() {
            hookTipParser();
            document.querySelectorAll(TIP_SEL).forEach(attach);
            if (bodyObs) return;
            bodyObs = new MutationObserver((mutations) => {
                for (const mu of mutations) {
                    for (const n of mu.addedNodes) {
                        if (n.nodeType !== 1) continue;
                        if (n.matches(TIP_SEL)) attach(n);
                        else if (n.firstElementChild) n.querySelectorAll(TIP_SEL).forEach(attach);
                    }
                }
            });
            bodyObs.observe(document.body, { childList: true, subtree: true });
        }

        function disable() {
            bodyObs?.disconnect();
            bodyObs = null;
            document.querySelectorAll('.pa-loot-time, .pa-loot-grp').forEach((n) => n.remove());
        }

        function init() {
            // przedmioty z pakietów serwera – zapamiętujemy „loot” po id
            net.on('item', (items) => {
                if (!items || typeof items !== 'object') return;
                for (const id in items) {
                    const raw = lootFromItem(items[id]);
                    if (raw) cache[id] = raw;
                }
            });
            document.addEventListener('mouseover', (e) => {
                const id = itemIdFromEl(e.target);
                if (id != null) lastItemId = id;
            }, true);
            // parser tipów gry może pojawić się chwilę po starcie
            let tries = 0;
            const t = setInterval(() => {
                if (hookTipParser() || ++tries > 60) clearInterval(t);
            }, 1000);
            if (state.ltEnabled) enable();
        }

        // podgląd w konsoli: paLoot(idPrzedmiotu)
        PAGE.paLoot = (id) => {
            const raw = lootFromItem(getItem(id ?? lastItemId));
            return { raw, parsed: parseLoot(raw) };
        };

        return {
            init,
            setEnabled(on) { if (on) enable(); else disable(); },
        };
    })();

    // ------------------------------------------------------------------
    //  KATALOG DODATKÓW (karty w modalu)
    // ------------------------------------------------------------------
    const ADDONS = [
        {
            key: 'minimap',
            stateKey: 'mmEnabled',
            icon: '🗺️',
            name: 'Nowa mapa',
            tag: 'Interfejs',
            desc: 'Nowa mapa podręczna zamiast tej z gry: cała lokacja z zaznaczonymi mobami, elitami, herosami, NPC, graczami (sojusznicy, wrogowie) i przejściami, prostokąt widoku, współrzędne pod kursorem i wyszukiwarka (nazwa albo „x,y”). Kliknięcie na mapie = idź tam. Otwiera się zamiast mapy podręcznej z gry.',
            settings: () => `
              <div class="pa-row">
                <label class="pa-field"><span>Rozmiar (% ekranu, 30–100)</span><input type="number" min="30" max="100" step="5" data-pa-opt-num="mmSize"></label>
                <label class="pa-field"><span>Krycie (%)</span><input type="number" min="30" max="100" step="5" data-pa-opt-num="mmOpacity"></label>
                <label class="pa-field"><span>Własny klawisz (opcjonalnie)</span><input type="text" maxlength="1" placeholder="np. n" data-pa-mm-hotkey></label>
              </div>
              <label class="pa-check"><input type="checkbox" data-pa-opt="mmShowMobs"> Pokazuj zwykłe moby</label>
              <label class="pa-check"><input type="checkbox" data-pa-opt="mmShowNpcs"> Pokazuj NPC</label>
              <label class="pa-check"><input type="checkbox" data-pa-opt="mmShowOthers"> Pokazuj innych graczy</label>
              <label class="pa-check"><input type="checkbox" data-pa-opt="mmChaseAttack"> Przycisk przy graczu: goń i atakuj (wyłączone = tylko goń)</label>
              <label class="pa-check"><input type="checkbox" data-pa-opt="mmShowSpawns"> Pokazuj respy herosów (kółka z obwódką)</label>
              <label class="pa-check"><input type="checkbox" data-pa-opt="mmFog"> Mgła wojny – ramka z zasięgiem widzenia postaci</label>
              <div class="pa-row"><label class="pa-field"><span>Zasięg wykrywania respu (kratki) – sprawdzony resp zostaje podświetlony</span><input type="number" min="1" max="60" step="1" data-pa-opt-num="mmSpawnRange"></label></div>
              <p class="pa-hint">Kolory elementów (moby, elity, herosi, gracze, przejścia, respy…) zmienisz trybikiem ⚙ w prawym dolnym rogu Nowej mapy. Tytani, herosi i E3 pulsują.</p>
              <div class="pa-row"><button type="button" class="pa-btn" data-pa-action="mm-open">Otwórz Nową mapę</button><button type="button" class="pa-btn" data-pa-action="mm-reset-pos">Przywróć pozycję mapy</button></div>
              <p class="pa-hint">Mapę przesuwasz, łapiąc za jej górny pasek z nazwą.</p>`,
        },
        {
            key: 'builds',
            stateKey: 'buildsEnabled',
            icon: '🎽',
            name: 'Zmieniacz zestawów',
            tag: 'Ekwipunek',
            desc: 'Okienko z zestawami ekwipunku – nazwy pobierane prosto z gry. Kliknięcie zakłada zestaw. Jeśli trwa walka, zmiana jest kolejkowana i wykonywana od razu po jej zakończeniu (ponowne kliknięcie anuluje). PPM na zestawie – zmiana nazwy. Tryb AI sam zakłada zestaw przypisany do profesji najbliższego wroga. Okienko można przesuwać i rozciągać za prawy dolny róg.',
            settings: () => `
              <p class="pa-hint" data-pa-b-hero style="color:var(--pa-accent)"></p>
              <div class="pa-sub">Profesje zestawów (dla AI) – można zaznaczyć kilka</div>
              <div class="pa-bprof-grid" data-pa-b-profs></div>
              <div class="pa-sub">AI zestawów</div>
              <label class="pa-check"><input type="checkbox" data-pa-b-aiopt> Włącz AI – zakładaj zestaw pod profesję najbliższego wroga</label>
              <label class="pa-check"><input type="checkbox" data-pa-opt="buildsAIEnemiesOnly"> Tylko gracze oznaczeni jako wrogowie (bez neutralnych)</label>
              <div class="pa-row"><label class="pa-field"><span>Zasięg wykrywania (kratki)</span><input type="number" min="3" max="80" step="1" data-pa-opt-num="buildsAIRange"></label></div>
              <p class="pa-hint">Klan, sojusznicy i znajomi są pomijani. W walce zmiana czeka do jej końca. AI możesz też przełączać przyciskiem „AI” w okienku zestawów.</p>
              <label class="pa-check"><input type="checkbox" data-pa-opt="buildsCompact"> Tryb kompaktowy (same numery)</label>
              <div class="pa-row"><button type="button" class="pa-btn" data-pa-action="builds-reset-pos">Przywróć pozycję i rozmiar okienka</button></div>`,
        },
        {
            key: 'berserk',
            stateKey: 'berserkEnabled',
            icon: '⚔️',
            name: 'Berserker',
            tag: 'Walka',
            desc: 'Mała ikonka między tarczą a przyciskiem „Rozwiń” przy ekwipunku, która jednym kliknięciem włącza lub wyłącza automatyczne atakowanie mobów (berserk z ustawień gry). W grupie przełącza berserk drużynowy. Ikonkę można przeciągnąć w inne miejsce.',
            settings: () => `
              <div class="pa-split">
                <div data-pa-bers-side="solo"></div>
                <div data-pa-bers-side="group"></div>
              </div>
              <p class="pa-hint">Ustawienia zapisują się w grze (te same co w opcjach Margonem). Poziomy są względne do twojego poziomu.</p>
              <div class="pa-row"><button type="button" class="pa-btn" data-pa-action="berserk-reset-pos">Przywróć pozycję ikonki</button></div>`,
        },
        {
            key: 'who',
            stateKey: 'whoResizeEnabled',
            icon: '↔️',
            name: 'Gracze na mapie – rozmiar',
            tag: 'Interfejs',
            desc: 'Pozwala dowolnie zmieniać szerokość i wysokość okna „Gracze na mapie” – złap uchwyt w prawym dolnym rogu okna. Rozmiar jest zapamiętywany.',
            settings: () => `
              <p class="pa-hint" data-pa-who-size></p>
              <div class="pa-row"><button type="button" class="pa-btn" data-pa-action="who-reset">Przywróć domyślny rozmiar</button></div>`,
        },
        {
            key: 'titan',
            stateKey: 'titanEnabled',
            icon: '🛡️',
            name: 'Titan Helper',
            tag: 'Walka',
            desc: 'Podczas walki pokazuje aktywne efekty i aury na postaciach, punkty kombinacji, szał, użycia leków itp. – w osobnym okienku i/lub w dymkach postaci.',
            settings: () => `
              <label class="pa-check"><input type="checkbox" data-pa-opt="titanWindow"> Okno z efektami podczas walki</label>
              <label class="pa-check"><input type="checkbox" data-pa-opt="titanTooltips"> Efekty w dymkach postaci</label>
              <label class="pa-check"><input type="checkbox" data-pa-opt="titanHighlightOwn"> Podświetlaj moje efekty</label>`,
        },
        {
            key: 'notifier',
            stateKey: 'notifierEnabled',
            icon: '📣',
            name: 'Notificator',
            tag: 'Klan',
            desc: 'Przesuwany panel z przyciskami „idę” / „nie idę”, które od razu wysyłają wiadomość na czat. Dodaje też przycisk „idę” przy powiadomieniach lootloga (z nazwą moba).',
        },
        {
            key: 'timers',
            stateKey: 'timersCollectorEnabled',
            icon: '⏱️',
            name: 'Timers-Collector',
            tag: 'Klan',
            desc: 'Grupuje timery w oknie timerów na zwijane sekcje: Tytani, Herosi i E2. Kliknij nagłówek grupy, by ją zwinąć lub rozwinąć.',
        },
        {
            key: 'pilnowacz',
            stateKey: 'pilnowaczEnabled',
            icon: '👁️',
            name: 'Hide and seek',
            tag: 'Klan',
            desc: 'Okienko z liczbą graczy online spoza sojuszniczych klanów w przedziałach poziomów pod konkretne tytany. Najedź na liczbę, by zobaczyć nicki. Odświeża się co 5 s.',
        },
        {
            key: 'huge',
            stateKey: 'hugeMessageEnabled',
            icon: '💬',
            name: 'Huge message',
            tag: 'Czat',
            desc: 'Nowe wiadomości od innych graczy z czatu lootloga wyskakują w dużym, przesuwanym oknie, żeby niczego nie przegapić.',
            settings: () => `
              <div class="pa-row">
                <label class="pa-field"><span>Twój nick (twoje wiadomości są pomijane)</span><input type="text" data-pa-huge-nick placeholder="nick z DC / lootloga"></label>
              </div>
              <div class="pa-row">
                <label class="pa-field"><span>Kolor tła</span><input type="text" data-pa-huge-bg placeholder="#0B1224"></label>
                <label class="pa-field"><span>Kolor wiadomości</span><input type="text" data-pa-huge-text-color placeholder="#FFD84D"></label>
              </div>
              <div class="pa-row">
                <label class="pa-field"><span>Obramówka</span><input type="text" data-pa-huge-border placeholder="rgba(255,77,90,.28)"></label>
                <label class="pa-field"><span>Znikanie po (s, 0 = nigdy)</span><input type="number" min="0" data-pa-huge-auto-close placeholder="0"></label>
              </div>
              <label class="pa-field"><span>Box shadow okna</span><input type="text" data-pa-huge-box-shadow placeholder="0 10px 40px rgba(0,0,0,.55)"></label>
              <div class="pa-row"><button type="button" class="pa-btn pa-primary" data-pa-huge-save>Zapisz</button></div>`,
        },
        {
            key: 'theme',
            stateKey: 'ptEnabled',
            icon: '🎨',
            name: 'Motyw',
            tag: 'Interfejs',
            desc: 'Przekolorowuje interfejs gry: panele, czat, ekwipunek, sloty, paski życia i doświadczenia, okna sklepu i ramkę gry. 14 gotowych palet (przewijane) albo własna z 4 kolorów. Cienie można wyłączać grupami, a kolory tipów przedmiotów zostają bez zmian.',
            settings: () => ptTheme.settingsHtml(),
        },
        {
            key: 'upgradecosts',
            stateKey: 'ucEnabled',
            icon: '💎',
            name: 'Koszty ulepszeń',
            tag: 'Ekwipunek',
            desc: 'W tipie legendarnego przedmiotu dopisuje koszt ulepszeń: punkty ulepszenia na +1…+5, ich sumę od +0 do +5, koszt złota na +5 i potrzebną esencję – liczone z wymaganego poziomu przedmiotu.',
        },
        {
            key: 'enemyalert',
            stateKey: 'eaEnabled',
            icon: '⚔️',
            name: 'Wróg na mapie',
            tag: 'Klan',
            isNew: true,
            desc: 'Gdy na twojej mapie pojawi się wróg, wysyła na czat klanowy wiadomość „Wróg nick poziom+profesja na mapie - nazwa mapy”. Wiadomość idzie tylko, gdy jesteś w klanie; opcjonalnie gra też dźwięk. Działa tylko na mapach z PvP (czerwonych i pomarańczowych) – na zielonych milczy. O tym samym graczu na tej samej mapie pisze najwyżej raz na minutę, a po zmianie mapy liczy od nowa.',
            settings: () => `
              <label class="pa-check"><input type="checkbox" data-pa-opt="eaToast"> Pokazuj też u mnie komunikat z wysłaną wiadomością</label>
              <label class="pa-check"><input type="checkbox" data-pa-opt="eaSound"> Powiadomienie dźwiękowe, gdy na mapie pojawi się wróg</label>
              <div class="pa-row">
                <label class="pa-field"><span>Dźwięk</span><select data-pa-ea-sound>${enemyAlert.SOUNDS.map((x) => `<option value="${x.id}">${x.name}</option>`).join('')}</select></label>
                <label class="pa-field"><span>Głośność <b data-pa-ea-vol-val></b></span><input type="range" min="5" max="100" step="5" data-pa-ea-vol></label>
              </div>
              <div class="pa-row"><button type="button" class="pa-btn" data-pa-action="ea-test">▶ Odtwórz dźwięk</button></div>
              <p class="pa-hint">Dźwięk gra u ciebie także wtedy, gdy nie jesteś w klanie (wiadomość na czat klanowy idzie tylko z klanem). Tak samo jak wiadomości – tylko na mapach z PvP i najwyżej raz na minutę o tym samym graczu.</p>
              <p class="pa-hint">Za wroga uznawany jest gracz z relacją „wróg” (wróg, wrogi klan, wroga frakcja) – tak jak czerwone kropki na Nowej mapie. Wiadomości idą co najmniej co 2 s, żeby gra ich nie blokowała.</p>`,
        },
        {
            key: 'activities',
            stateKey: 'acEnabled',
            icon: '📋',
            name: 'Aktywności',
            tag: 'Interfejs',
            desc: 'W oknie przelogowywania nad każdą postacią z tego świata pokazuje kółko z liczbą aktywności do zrobienia (dostępnych i jeszcze nieukończonych), np. „Pokonaj kolosa”. Po najechaniu na postać – lista tych aktywności. Dane z panelu aktywności gry, odświeżane przy otwarciu okna.',
            settings: () => `
              <label class="pa-check"><input type="checkbox" data-pa-opt="acShowDone"> Pokazuj zielony ✓, gdy postać ma wszystko zrobione</label>
              <div class="pa-sub">Kolejność postaci w oknie przelogowywania</div>
              <div class="pa-lcscope">
                <button type="button" data-pa-acsort="none" title="Kolejność taka jak w grze">Jak w grze</button>
                <button type="button" data-pa-acsort="desc" title="Najwyższy poziom pierwszy">Poziom malejąco</button>
                <button type="button" data-pa-acsort="asc" title="Najniższy poziom pierwszy">Poziom rosnąco</button>
              </div>
              <p class="pa-hint">Gra pokazuje aktywności tylko postaci z aktualnego świata. Postacie z innych światów dostaną kółko, gdy wejdziesz na ich świat (dane z dzisiaj są zapamiętywane).</p>`,
        },
        {
            key: 'itemmerge',
            stateKey: 'mgEnabled',
            icon: '🧲',
            name: 'Łączenie przedmiotów',
            tag: 'Ekwipunek',
            isNew: true,
            desc: 'Gdy wyjmiesz z depozytu przedmiot, który można dzielić (np. mikstury, strzały, waluty), a w torbach masz już taki sam niepełny stos, dodatek od razu dokłada go do tego stosu – tak jakbyś przeciągnął go ręcznie.',
            settings: () => `
              <label class="pa-check"><input type="checkbox" data-pa-opt="mgToast"> Pokazuj komunikat po połączeniu</label>
              <div class="pa-row"><button type="button" class="pa-btn" data-pa-action="mg-all">🧲 Połącz teraz wszystkie takie same stosy w torbach</button></div>
              <p class="pa-hint">Łączone są tylko identyczne przedmioty (ten sam przedmiot i te same właściwości, np. związanie). Gdy stos jest pełny, reszta trafia do kolejnego niepełnego stosu albo zostaje osobno.</p>`,
        },
        {
            key: 'loottime',
            stateKey: 'ltEnabled',
            icon: '🕒',
            name: 'Godzina zdobycia',
            tag: 'Ekwipunek',
            isNew: true,
            desc: 'W tipie przedmiotu przy „W dniu … został(a) pokonany(a) …” dopisuje dokładną godzinę zdobycia, a jeśli gra zapisuje to w przedmiocie – także liczbę osób w drużynie.',
        },
        {
            key: 'lootchance',
            stateKey: 'lcEnabled',
            icon: '🎲',
            name: 'Szansa na łup',
            tag: 'Łupy',
            section: 'wyglad',
            desc: 'W oknie łupów po walce pokazuje nad każdym przedmiotem szacowaną szansę (%) na to, że trafi do ciebie – czyli 100% podzielone przez liczbę chętnych: przy „Chcę bardzo” przez liczbę graczy w drużynie z profesją przedmiotu, przy „Chcę” i przy przedmiotach bez profesji przez całą drużynę. Gdy wypadnie legenda, okno łupów dostaje wybrany efekt (promienie, płomienie, pioruny i inne), a legenda pulsuje.',
            settings: () => `
              <label class="pa-check"><input type="checkbox" data-pa-opt="lcPulse"> Efekt legendy w oknie łupów (pulsująca legenda + wybrany efekt)</label>
              ${lootChance.settingsFxHtml()}
              <p class="pa-hint">Gracze z drużyny z profesją przedmiotu są zawsze liczeni jako „Chcę bardzo”, pozostali jako „Chcę”. Kolory: <b style="color:#5be38a">≥50%</b> · <b style="color:#ffd84d">20–49%</b> · <b style="color:#ff6b6b">&lt;20%</b>. Najedź na % po szczegóły.</p>`,
        },
    ];

    // sekcje menu dodatków
    const MENU_SECTIONS = [
        { id: 'wyglad', name: 'Wygląd' },
        { id: 'klan', name: 'Klan' },
        { id: 'walka', name: 'Walka' },
        { id: 'czat', name: 'Czat' },
        { id: 'beta', name: 'Beta' },
    ];
    const TAG_SECTION = { Interfejs: 'wyglad', Ekwipunek: 'walka', Walka: 'walka', 'Łupy': 'walka', Klan: 'klan', Czat: 'czat' };
    function addonSection(addon) {
        if (addon.beta) return 'beta';
        return addon.section || TAG_SECTION[addon.tag] || 'wyglad';
    }

    const GEAR_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>';

    function renderAddonCard(addon) {
        const tag = addon.beta
            ? '<span class="pa-tag pa-beta">Beta</span>'
            : `<span class="pa-tag${addon.isNew ? ' pa-new' : ''}">${addon.isNew ? 'Nowy' : addon.tag}</span>`;
        const gear = addon.settings ? `<button type="button" class="pa-gear" data-pa-gear="${addon.key}">Ustawienia ▾</button>` : '';
        const settings = addon.settings
            ? `<div class="pa-card-settings" data-pa-settings="${addon.key}">${addon.settings()}</div>`
            : '';
        const search = `${addon.name} ${addon.tag} ${addon.desc}`.toLowerCase().replace(/"/g, '');
        return `
          <div class="pa-card" data-pa-card="${addon.key}" data-pa-search="${search}">
            <div class="pa-card-main">
              <div class="pa-card-icon">${addon.icon}</div>
              <div class="pa-card-text">
                <div class="pa-card-name">${addon.name} ${tag}</div>
                <p class="pa-card-desc">${addon.desc}</p>
              </div>
              <div class="pa-card-side">
                <button class="pa-switch" type="button" data-pa-toggle="${addon.key}" title="Włącz / wyłącz"></button>
                ${gear}
              </div>
            </div>
            ${settings}
          </div>`;
    }

    function createRoot() {
        const existing = document.getElementById(ADDON_ID);
        if (existing) existing.remove();

        const root = document.createElement('div');
        root.id = ADDON_ID;
        root.innerHTML = `
    <div class="pa-toast" data-pa-toast></div>

    <div class="pa-notifier" data-pa-notifier>
      <button class="pa-notify-button pa-go" type="button" data-pa-send="ide">idę</button>
      <button class="pa-notify-button pa-no-go" type="button" data-pa-send="nie ide">nie idę</button>
    </div>

    <div class="pa-huge-message" data-pa-huge-message>
      <div class="pa-huge-title" data-pa-huge-drag>Nowa wiadomość</div>
      <div class="pa-huge-content">
        <div class="pa-huge-meta" data-pa-huge-meta></div>
        <div class="pa-huge-text" data-pa-huge-text></div>
      </div>
      <div class="pa-huge-buttons">
        <button class="pa-huge-ok" type="button" data-pa-huge-ok>OK</button>
        <button class="pa-huge-ok" type="button" data-pa-huge-close-all>Zamknij wszystkie</button>
      </div>
    </div>

    <button class="pa-main-button" type="button" data-pa-main title="Panel dodatków">${GEAR_SVG}</button>
  `;
        document.body.appendChild(root);

        // modal – osobno w <body>, żeby był nad oknami gry
        document.getElementById(`${ADDON_ID}-modal`)?.remove();
        const modal = document.createElement('div');
        modal.id = `${ADDON_ID}-modal`;
        modal.className = 'pa-modal';
        modal.setAttribute('data-pa-menu', '');
        modal.innerHTML = `
      <div class="pa-dialog" role="dialog" aria-label="Panel dodatków">
        <div class="pa-dialog-head">
          <div class="pa-card-icon" style="color:var(--pa-accent)">${GEAR_SVG.replace('<svg ', '<svg width="18" height="18" ')}</div>
          <div class="pa-dialog-title">
            <b>Panel dodatków</b>
            <small>Dark-Sad · v${PANEL_VERSION} · <span data-pa-count></span></small>
          </div>
          <input class="pa-search" type="text" placeholder="Szukaj dodatku…" data-pa-search-input>
          <button type="button" class="pa-icon-btn" data-pa-close title="Zamknij (Esc)">✕</button>
        </div>
        <div class="pa-dialog-body">
          ${MENU_SECTIONS.map((sec) => {
              const items = ADDONS.filter((a) => addonSection(a) === sec.id);
              if (!items.length) return '';
              const title = sec.id === 'beta'
                  ? `<div class="pa-section-title pa-beta-title" data-pa-section-title="beta">Beta <span>– dodatki w fazie testów, mogą jeszcze zawierać błędy</span></div>`
                  : `<div class="pa-section-title" data-pa-section-title="${sec.id}">${sec.name}</div>`;
              return `${title}<div class="pa-grid" data-pa-section="${sec.id}">${items.map(renderAddonCard).join('')}</div>`;
          }).join('')}
          <div class="pa-empty-search" data-pa-empty>Brak dodatków pasujących do wyszukiwania.</div>
        </div>
        <div class="pa-coffee-footer">
          <a class="pa-coffee-btn" href="https://buycoffee.to/darksad" target="_blank" rel="noopener noreferrer">☕ Postaw kawę</a>
        </div>
      </div>`;
        document.body.appendChild(modal);

        return root;
    }

    function getModal() {
        return document.getElementById(`${ADDON_ID}-modal`);
    }

    function showToast(message) {
        const toast = document.querySelector(`#${ADDON_ID} [data-pa-toast]`);
        if (!toast) return;

        toast.textContent = message;
        toast.classList.add('pa-visible');

        clearTimeout(toastTimeout);
        toastTimeout = setTimeout(() => {
            toast.classList.remove('pa-visible');
        }, 2200);
    }

    function getChatInput() {
        return document.querySelector('[data-slot="chat-input"][contenteditable="true"]');
    }

    function selectChatContent(input) {
        const selection = window.getSelection();
        const range = document.createRange();

        range.selectNodeContents(input);
        selection.removeAllRanges();
        selection.addRange(range);
    }

    function typeIntoChat(input, text) {
        input.focus();
        input.click();
        selectChatContent(input);

        const ok = document.execCommand('insertText', false, text);

        if (!ok) {
            input.textContent = text;
            input.dispatchEvent(new InputEvent('input', {
                bubbles: true,
                cancelable: true,
                composed: true,
                inputType: 'insertText',
                data: null,
            }));
        }
    }

    function pressEnter(input) {
        const options = {
            key: 'Enter',
            code: 'Enter',
            keyCode: 13,
            which: 13,
            bubbles: true,
            cancelable: true,
            composed: true,
        };

        input.focus();
        input.dispatchEvent(new KeyboardEvent('keydown', options));
        input.dispatchEvent(new KeyboardEvent('keypress', options));
        input.dispatchEvent(new KeyboardEvent('keyup', options));
    }

    function forceEmptyChatInput(input, expectedText) {
        const currentText = input.textContent.trim();
        if (currentText !== expectedText.trim()) return;

        input.textContent = '';
        input.innerHTML = '';

        input.dispatchEvent(new InputEvent('input', {
            bubbles: true,
            cancelable: true,
            composed: true,
            inputType: 'deleteContentBackward',
            data: null,
        }));

        input.dispatchEvent(new Event('change', {
            bubbles: true,
            cancelable: true,
            composed: true,
        }));

        input.blur();
    }

    function cleanupStuckCommand(input, message) {
        [150, 350, 700].forEach((delay) => {
            setTimeout(() => forceEmptyChatInput(input, message), delay);
        });
    }

    function sendChatMessage(message) {
        try {
            const input = getChatInput();

            if (!input) {
                showToast('Nie znaleziono pola chatu.');
                return;
            }

            typeIntoChat(input, message);

            setTimeout(() => {
                pressEnter(input);
                cleanupStuckCommand(input, message);
            }, 60);

            showToast(`Próba wysłania: ${message}`);
        } catch (error) {
            console.error('[darksad-addon] Błąd wysyłania wiadomości:', error);
            showToast('Błąd wysyłania.');
        }
    }

    function applyNotifierPosition(notifier) {
        if (!state.notifierPosition) return;

        notifier.style.left = `${state.notifierPosition.left}px`;
        notifier.style.top = `${state.notifierPosition.top}px`;
        notifier.style.bottom = 'auto';
    }

    function syncUi(root) {
        root = root || document.getElementById(ADDON_ID);
        const modal = getModal();
        if (!root || !modal) return;

        modal.classList.toggle('pa-open', state.menuOpen);

        let activeCount = 0;
        ADDONS.forEach((addon) => {
            const on = Boolean(state[addon.stateKey]);
            if (on) activeCount++;
            const card = modal.querySelector(`[data-pa-card="${addon.key}"]`);
            if (!card) return;
            card.classList.toggle('pa-enabled', on);
            card.querySelector(`[data-pa-toggle="${addon.key}"]`)?.classList.toggle('pa-active', on);
            const open = Boolean(state.openSettings[addon.key]);
            card.querySelector(`[data-pa-settings="${addon.key}"]`)?.classList.toggle('pa-open', open);
            const gear = card.querySelector(`[data-pa-gear="${addon.key}"]`);
            if (gear) {
                gear.classList.toggle('pa-on', open);
                gear.textContent = open ? 'Ustawienia ▴' : 'Ustawienia ▾';
            }
        });
        const count = modal.querySelector('[data-pa-count]');
        if (count) count.textContent = `aktywne: ${activeCount}/${ADDONS.length}`;

        // ustawienia proste (checkboxy / liczby)
        modal.querySelectorAll('[data-pa-opt]').forEach((input) => {
            input.checked = Boolean(state[input.getAttribute('data-pa-opt')]);
        });
        modal.querySelectorAll('[data-pa-opt-num]').forEach((input) => {
            if (document.activeElement !== input) input.value = state[input.getAttribute('data-pa-opt-num')];
        });
        modal.querySelectorAll('[data-pa-ea-sound]').forEach((sel) => { sel.value = enemyAlert.soundId(); });
        modal.querySelectorAll('[data-pa-ea-vol]').forEach((r) => {
            if (document.activeElement !== r) r.value = state.eaSoundVol;
            const out = r.closest('.pa-field')?.querySelector('[data-pa-ea-vol-val]');
            if (out) out.textContent = `${state.eaSoundVol}%`;
        });

        // huge message
        const setVal = (sel, val) => {
            const el = modal.querySelector(sel);
            if (el && document.activeElement !== el) el.value = val;
        };
        setVal('[data-pa-huge-auto-close]', state.hugeAutoCloseSeconds);
        setVal('[data-pa-huge-nick]', state.hugeMyNick);
        setVal('[data-pa-huge-bg]', state.hugeBgColor);
        setVal('[data-pa-huge-border]', state.hugeBorderColor);
        setVal('[data-pa-huge-box-shadow]', state.hugeBoxShadow);
        setVal('[data-pa-huge-text-color]', state.hugeTextColor);
        applyHugeMessagePosition(root.querySelector('[data-pa-huge-message]'));

        const mmKey = modal.querySelector('[data-pa-mm-hotkey]');
        if (mmKey && document.activeElement !== mmKey) mmKey.value = state.mmHotkey || '';

        // sekcje nowych dodatków
        berserk.renderSettings(modal);
        builds.renderSettings(modal);
        whoResize.renderSettings(modal);
        ptTheme.renderSettings(modal);
        lootChance.renderSettings(modal);
        activities.renderSettings(modal);

        // notyfikator
        const notifier = root.querySelector('[data-pa-notifier]');
        notifier.classList.toggle('pa-visible', state.notifierEnabled);
        applyNotifierPosition(notifier);
    }

    function toHexColor(color) {
        const c = String(color || '').trim();
        if (/^#[0-9a-f]{6}$/i.test(c)) return c;
        if (/^#[0-9a-f]{3}$/i.test(c)) return '#' + c.slice(1).split('').map((x) => x + x).join('');
        const m = c.match(/\d+/g);
        if (m && m.length >= 3) return '#' + m.slice(0, 3).map((n) => Number(n).toString(16).padStart(2, '0')).join('');
        return '#e8b04a';
    }

    function makeNotifierDraggable(root) {
        const notifier = root.querySelector('[data-pa-notifier]');

        let isDragging = false;
        let startX = 0;
        let startY = 0;
        let startLeft = 0;
        let startTop = 0;

        notifier.addEventListener('mousedown', (event) => {
            if (event.button !== 0) return;
            if (event.target.closest('button')) return;

            const rect = notifier.getBoundingClientRect();

            isDragging = true;
            startX = event.clientX;
            startY = event.clientY;
            startLeft = rect.left;
            startTop = rect.top;

            notifier.style.left = `${rect.left}px`;
            notifier.style.top = `${rect.top}px`;
            notifier.style.bottom = 'auto';

            event.preventDefault();
        });

        window.addEventListener('mousemove', (event) => {
            if (!isDragging) return;

            const nextLeft = Math.max(0, Math.min(window.innerWidth - notifier.offsetWidth, startLeft + event.clientX - startX));
            const nextTop = Math.max(0, Math.min(window.innerHeight - notifier.offsetHeight, startTop + event.clientY - startY));

            notifier.style.left = `${nextLeft}px`;
            notifier.style.top = `${nextTop}px`;
            notifier.style.bottom = 'auto';
        });

        window.addEventListener('mouseup', () => {
            if (!isDragging) return;

            isDragging = false;

            const rect = notifier.getBoundingClientRect();

            state.notifierPosition = {
                left: Math.round(rect.left),
                top: Math.round(rect.top),
            };

            saveSettings();
        });
    }

    function getMobType(text) {
        if (text.includes('[T]')) return 't';
        if (text.includes('[H]')) return 'h';
        if (text.includes('[E2]')) return 'e2';
        return null;
    }

    function getTimersGrid() {
        const timersWindow = document.querySelector('#ll-timers');
        if (!timersWindow) return null;

        const candidates = [...timersWindow.querySelectorAll('span')];

        let best = null;
        let bestCount = 0;

        candidates.forEach((el) => {
            const className = String(el.className || '');
            if (!className.includes('grid')) return;

            const children = [...el.children];
            const count = children.filter((child) => getMobType(child.textContent || '')).length;

            if (count > bestCount) {
                best = el;
                bestCount = count;
            }
        });

        return best;
    }

    function createTimerHeader(type, title) {
        const header = document.createElement('div');
        header.className = 'tc-header';
        header.dataset.tcHeader = '1';
        header.dataset.tcGroup = type;

        if (type === 't') header.style.order = '0';
        if (type === 'h') header.style.order = '1000';
        if (type === 'e2') header.style.order = '2000';

        header.addEventListener('click', (event) => {
            event.preventDefault();
            event.stopPropagation();

            collapsedGroups[type] = !collapsedGroups[type];
            saveSettings();
            updateTimerVisibility();
        });

        return header;
    }

    function updateTimerVisibility() {
        const grid = getTimersGrid();
        if (!grid) return;

        const counts = {
            t: 0,
            h: 0,
            e2: 0,
        };

        [...grid.children].forEach((el) => {
            if (el.dataset.tcHeader) return;

            const type = getMobType(el.textContent || '');
            if (!type) return;

            counts[type]++;

            el.dataset.tcMobType = type;

            if (type === 't') el.style.order = '10';
            else if (type === 'h') el.style.order = '1010';
            else if (type === 'e2') el.style.order = '2010';
            else el.style.order = '9999';

            el.style.display = collapsedGroups[type] ? 'none' : '';
        });

        const headers = {
            t: grid.querySelector('[data-tc-group="t"]'),
            h: grid.querySelector('[data-tc-group="h"]'),
            e2: grid.querySelector('[data-tc-group="e2"]'),
        };

        if (headers.t) {
            headers.t.textContent = `${collapsedGroups.t ? '▶' : '▼'} Tytani (${counts.t})`;
            headers.t.style.display = counts.t ? '' : 'none';
        }

        if (headers.h) {
            headers.h.textContent = `${collapsedGroups.h ? '▶' : '▼'} Herosi (${counts.h})`;
            headers.h.style.display = counts.h ? '' : 'none';
        }

        if (headers.e2) {
            headers.e2.textContent = `${collapsedGroups.e2 ? '▶' : '▼'} E2 (${counts.e2})`;
            headers.e2.style.display = counts.e2 ? '' : 'none';
        }
    }

    function ensureHeaders(grid) {
        if (grid.querySelector('[data-tc-header="1"]')) return;

        const tHeader = createTimerHeader('t', 'Tytani');
        const hHeader = createTimerHeader('h', 'Herosi');
        const e2Header = createTimerHeader('e2', 'E2');

        tHeader.style.order = '0';
        hHeader.style.order = '1000';
        e2Header.style.order = '2000';

        grid.appendChild(tHeader);
        grid.appendChild(hHeader);
        grid.appendChild(e2Header);
    }
    const TC_TIMER_COL_WIDTH = 145;
    const TC_MIN_TIMERS_HEIGHT = 120;

    function fixTimersGridWidth() {
        const grid = getTimersGrid();
        if (!grid) return;
    }

    function applyTimersWindowSize(win) {
        if (!win) return;

        const savedWidth = Number(localStorage.getItem('tc_timers_width'));
        const savedHeight = Number(localStorage.getItem('tc_timers_height'));

        if (savedWidth) win.style.width = `${savedWidth}px`;
        if (savedHeight) win.style.height = `${Math.max(TC_MIN_TIMERS_HEIGHT, savedHeight)}px`;

        //win.style.setProperty('min-width', `${TC_MIN_TIMERS_WIDTH}px`, 'important');

        fixTimersGridWidth();
    }

    function restoreTimersWindowSize() {
        const win = document.querySelector('#ll-timers[data-ll-draggable-window="timers"]');
        if (!win || win.dataset.tcSizeRestored) return;

        applyTimersWindowSize(win);
        win.dataset.tcSizeRestored = '1';
    }

    function patchTimersResizeHandle() {
        const win = document.querySelector('#ll-timers[data-ll-draggable-window="timers"]');
        if (!win || win.dataset.tcResizePatched) return;

        const handle = win.querySelector('[data-ll-window-resize-handle]');
        if (!handle) return;

        win.dataset.tcResizePatched = '1';
        applyTimersWindowSize(win);

        const grid = getTimersGrid();

        handle.addEventListener('mousedown', (event) => {
            event.preventDefault();
            event.stopPropagation();

            const startX = event.clientX;
            const startY = event.clientY;
            const startWidth = win.offsetWidth;
            const startHeight = win.offsetHeight;

            function onMove(moveEvent) {
                const nextWidth = startWidth + moveEvent.clientX - startX;
                const nextHeight = Math.max(TC_MIN_TIMERS_HEIGHT, startHeight + moveEvent.clientY - startY);

                win.style.width = `${nextWidth}px`;
                win.style.height = `${nextHeight}px`;

                localStorage.setItem('tc_timers_width', String(nextWidth));
                localStorage.setItem('tc_timers_height', String(nextHeight));

                fixTimersGridWidth();
            }

            function onUp() {
                document.removeEventListener('mousemove', onMove, true);
                document.removeEventListener('mouseup', onUp, true);
            }

            document.addEventListener('mousemove', onMove, true);
            document.addEventListener('mouseup', onUp, true);
        }, true);
    }

    function renderTimersGroups() {
        if (!state.timersCollectorEnabled) return;
        if (timersRenderLock) return;

        const grid = getTimersGrid();
        if (!grid) return;

        restoreTimersWindowSize();
        patchTimersResizeHandle();
        fixTimersGridWidth();
        timersRenderLock = true;

        ensureHeaders(grid);
        updateTimerVisibility();

        timersRenderLock = false;
    }

    let timersGridObserver = null;
    let timersRenderQueued = false;

    function scheduleTimersRender() {
        if (!state.timersCollectorEnabled) return;
        if (timersRenderQueued) return;

        timersRenderQueued = true;

        requestAnimationFrame(() => {
            timersRenderQueued = false;

            const grid = getTimersGrid();

            if (grid && observedTimersGrid !== grid) {
                observedTimersGrid = grid;

                if (timersGridObserver) {
                    timersGridObserver.disconnect();
                }

                const timersWindow = document.querySelector('#ll-timers');
                if (timersWindow) {
                    restoreTimersWindowSize();
                }

                timersGridObserver = new MutationObserver(() => {
                    scheduleTimersRender();
                });

                timersGridObserver.observe(grid, {
                    childList: true,
                });
            }

            renderTimersGroups();
        });
    }

    let observedTimersGrid = null;

    function observeTimersWindow() {
        if (timersFinderObserver) return;

        timersFinderObserver = new MutationObserver(() => {
            if (!state.timersCollectorEnabled) return;
            const win = document.querySelector('#ll-timers[data-ll-draggable-window="timers"]');

            if (win && !win.dataset.tcSizeApplied) {
                applyTimersWindowSize(win);
                win.dataset.tcSizeApplied = '1';
            }
            const grid = getTimersGrid();
            if (!grid) return;

            if (observedTimersGrid !== grid) {
                observedTimersGrid = grid;

                if (timersGridObserver) {
                    timersGridObserver.disconnect();
                }

                timersGridObserver = new MutationObserver(() => {
                    scheduleTimersRender();
                });

                timersGridObserver.observe(grid, {
                    childList: true,
                });
            }

            scheduleTimersRender();
        });

        timersFinderObserver.observe(document.body, {
            childList: true,
            subtree: true,
        });

        scheduleTimersRender();
    }

    function removeTimerHeaders() {
        const grid = getTimersGrid();
        if (!grid) return;

        [...grid.children].forEach((el) => {
            if (el.dataset.tcHeader) {
                el.remove();
                return;
            }

            el.style.order = '';
            el.style.display = '';
            delete el.dataset.tcMobType;
        });
    }

    // co się dzieje po włączeniu / wyłączeniu dodatku
    const TOGGLE_HANDLERS = {
        notifier(on) {
            if (on) scanNotifications();
            showToast(on ? 'Notyfikator włączony' : 'Notyfikator wyłączony');
        },
        timers(on) {
            if (on) {
                scheduleTimersRender();
                showToast('Timers-Collector włączony');
            } else {
                removeTimerHeaders();
                showToast('Timers-Collector wyłączony');
            }
        },
        async pilnowacz(on) {
            if (on) {
                showToast('Hide and seek włączony');
                await startPilnowacz();
            } else {
                stopPilnowacz();
                showToast('Hide and seek wyłączony');
            }
        },
        huge(on, root) {
            if (on) markExistingHugeMessagesSeen();
            else hideHugeMessage(root);
            showToast(on ? 'Huge message włączony' : 'Huge message wyłączony');
        },
        titan(on) {
            if (on) titanHelper.enable();
            else titanHelper.disable();
            showToast(on ? 'Titan Helper włączony' : 'Titan Helper wyłączony');
        },
        berserk(on) {
            berserk.setEnabled(on);
            showToast(on ? 'Berserker: ikonka dodana obok ekwipunku' : 'Berserker wyłączony');
        },
        upgradecosts(on) {
            upgradeCosts.setEnabled(on);
            showToast(on ? 'Koszty ulepszeń włączone' : 'Koszty ulepszeń wyłączone');
        },
        activities(on) {
            activities.setEnabled(on);
            showToast(on ? 'Aktywności włączone – otwórz okno przelogowywania' : 'Aktywności wyłączone');
        },
        loottime(on) {
            lootTime.setEnabled(on);
            showToast(on ? 'Godzina zdobycia włączona' : 'Godzina zdobycia wyłączona');
        },
        itemmerge(on) {
            itemMerge.setEnabled(on);
            showToast(on ? 'Łączenie przedmiotów włączone' : 'Łączenie przedmiotów wyłączone');
        },
        enemyalert(on) {
            enemyAlert.setEnabled(on);
            showToast(on ? 'Wróg na mapie włączony' : 'Wróg na mapie wyłączony');
        },
        lootchance(on) {
            lootChance.setEnabled(on);
            showToast(on ? 'Szansa na łup włączona' : 'Szansa na łup wyłączona');
        },
        theme(on) {
            ptTheme.apply();
            applyTheme();
            showToast(on ? 'Motyw włączony' : 'Motyw wyłączony');
        },
        who(on) {
            whoResize.setEnabled(on);
            showToast(on ? 'Złap prawy dolny róg okna „Gracze na mapie”' : 'Zmiana rozmiaru okna graczy wyłączona');
        },
        minimap(on) {
            miniMap.setEnabled(on);
            showToast(on ? 'Nowa mapa włączona – otwórz podręczną mapę w grze' : 'Nowa mapa wyłączona');
        },
        builds(on) {
            builds.setEnabled(on);
            showToast(on ? 'Zmieniacz zestawów włączony' : 'Zmieniacz zestawów wyłączony');
        },
    };

    function setMenuOpen(open, focusKey) {
        state.menuOpen = open;
        if (open && focusKey) state.openSettings[focusKey] = true;
        syncUi();
        const modal = getModal();
        if (open && modal) {
            applyTheme();
            if (focusKey) {
                setTimeout(() => modal.querySelector(`[data-pa-card="${focusKey}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 30);
            }
        }
    }

    function filterAddonCards(modal, query) {
        const q = query.trim().toLowerCase();
        let visible = 0;
        modal.querySelectorAll('.pa-grid [data-pa-card]').forEach((card) => {
            const hit = !q || card.getAttribute('data-pa-search').includes(q);
            card.classList.toggle('pa-hidden', !hit);
            if (hit) visible++;
        });
        // nagłówki sekcji bez pasujących dodatków chowamy
        modal.querySelectorAll('[data-pa-section]').forEach((grid) => {
            const any = grid.querySelectorAll('[data-pa-card]:not(.pa-hidden)').length > 0;
            grid.style.display = any ? '' : 'none';
            const title = modal.querySelector(`[data-pa-section-title="${grid.getAttribute('data-pa-section')}"]`);
            if (title) title.style.display = any ? '' : 'none';
        });
        modal.querySelector('[data-pa-empty]').style.display = visible ? 'none' : 'block';
    }

    function bindEvents(root) {
        const modal = getModal();

        root.querySelector('[data-pa-main]').addEventListener('click', (event) => {
            event.preventDefault();
            event.stopPropagation();
            setMenuOpen(!state.menuOpen);
        });

        // --- modal: zamykanie ---
        modal.addEventListener('mousedown', (event) => {
            if (event.target === modal) setMenuOpen(false);
        });
        modal.querySelector('[data-pa-close]').addEventListener('click', () => setMenuOpen(false));
        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape' && state.menuOpen) {
                event.stopPropagation();
                setMenuOpen(false);
            }
        }, true);

        // klawisze wpisywane w polach modala nie trafiają do gry
        ['keydown', 'keyup', 'keypress'].forEach((type) => {
            modal.addEventListener(type, (event) => {
                if (event.key === 'Escape') return;
                if (event.target.matches('input, textarea, select')) event.stopPropagation();
            });
        });

        modal.querySelector('[data-pa-search-input]').addEventListener('input', (event) => {
            filterAddonCards(modal, event.target.value);
        });

        // --- przełączniki i przyciski (delegacja) ---
        modal.addEventListener('click', async (event) => {
            const toggle = event.target.closest('[data-pa-toggle]');
            if (toggle) {
                event.preventDefault();
                const key = toggle.getAttribute('data-pa-toggle');
                const addon = ADDONS.find((a) => a.key === key);
                if (!addon) return;
                state[addon.stateKey] = !state[addon.stateKey];
                saveSettings();
                syncUi(root);
                try {
                    await TOGGLE_HANDLERS[key]?.(state[addon.stateKey], root);
                } catch (error) {
                    console.error(`[darksad-addon] Błąd dodatku ${key}:`, error);
                }
                return;
            }

            const gear = event.target.closest('[data-pa-gear]');
            if (gear) {
                event.preventDefault();
                const key = gear.getAttribute('data-pa-gear');
                state.openSettings[key] = !state.openSettings[key];
                syncUi(root);
                return;
            }

            const lcfxScroll = event.target.closest('[data-pa-lcfx-scroll]');
            if (lcfxScroll) {
                event.preventDefault();
                const track = lcfxScroll.parentElement.querySelector('[data-pa-lcfx-track]');
                if (track) track.scrollBy({ left: Number(lcfxScroll.getAttribute('data-pa-lcfx-scroll')) * track.clientWidth * 0.8, behavior: 'smooth' });
                return;
            }
            const acSortBtn = event.target.closest('[data-pa-acsort]');
            if (acSortBtn) {
                event.preventDefault();
                activities.setSort(acSortBtn.getAttribute('data-pa-acsort'));
                syncUi(root);
                return;
            }
            const lcScope = event.target.closest('[data-pa-lcfx-scope]');
            if (lcScope) {
                event.preventDefault();
                lootChance.setScope(lcScope.getAttribute('data-pa-lcfx-scope'));
                syncUi(root);
                return;
            }
            const lcfxBtn = event.target.closest('[data-pa-lcfx]');
            if (lcfxBtn) {
                event.preventDefault();
                lootChance.setFx(lcfxBtn.getAttribute('data-pa-lcfx'));
                syncUi(root);
                return;
            }

            const ptScroll = event.target.closest('[data-pa-pt-scroll]');
            if (ptScroll) {
                event.preventDefault();
                const track = ptScroll.parentElement.querySelector('[data-pa-pt-track]');
                if (track) track.scrollBy({ left: Number(ptScroll.getAttribute('data-pa-pt-scroll')) * track.clientWidth * 0.8, behavior: 'smooth' });
                return;
            }

            const ptPreset = event.target.closest('[data-pa-pt-preset]');
            if (ptPreset) {
                event.preventDefault();
                ptTheme.setPreset(ptPreset.getAttribute('data-pa-pt-preset'));
                if (!state.ptEnabled) showToast('Paleta zapisana – włącz Motyw, żeby ją zobaczyć');
                syncUi(root);
                return;
            }

            const kChip = event.target.closest('[data-pa-bkolos-id]');
            if (kChip) {
                event.preventDefault();
                builds.toggleKolos(kChip.getAttribute('data-pa-bkolos-id'));
                builds.renderSettings(modal, true);
                return;
            }

            const chip = event.target.closest('[data-pa-bprof-id]');
            if (chip) {
                event.preventDefault();
                builds.toggleProf(chip.getAttribute('data-pa-bprof-id'), chip.getAttribute('data-pa-bprof-p'));
                builds.renderSettings(modal, true);
                return;
            }

            const action = event.target.closest('[data-pa-action]');
            if (action) {
                event.preventDefault();
                const name = action.getAttribute('data-pa-action');
                if (name === 'builds-reset-pos') builds.resetPosition();
                if (name === 'berserk-reset-pos') berserk.resetPosition();
                if (name === 'who-reset') whoResize.reset();
                if (name === 'mm-reset-pos') miniMap.resetPosition();
                if (name === 'ea-test') enemyAlert.playSound(enemyAlert.soundId());
                if (name === 'mg-all') itemMerge.mergeAll();
                if (name === 'lc-test') {
                    if (!state.lcEnabled) showToast('Najpierw włącz dodatek „Szansa na łup”');
                    else if (!state.lcPulse) showToast('Najpierw zaznacz „Efekt legendy”');
                    else lootChance.test();
                }
                if (name === 'mm-open') {
                    setMenuOpen(false);
                    miniMap.toggle(true);
                }
                syncUi(root);
                return;
            }

            if (event.target.closest('[data-pa-huge-save]')) {
                event.preventDefault();
                state.hugeMyNick = modal.querySelector('[data-pa-huge-nick]').value.trim();
                state.hugeBgColor = modal.querySelector('[data-pa-huge-bg]').value.trim() || '#0B1224';
                state.hugeBorderColor = modal.querySelector('[data-pa-huge-border]').value.trim() || 'rgba(255,77,90,.28)';
                state.hugeBoxShadow = modal.querySelector('[data-pa-huge-box-shadow]').value.trim() ||
                    '0 10px 40px rgba(0,0,0,.55), inset 0 0 0 1px rgba(255,77,90,.12)';
                state.hugeTextColor = modal.querySelector('[data-pa-huge-text-color]').value.trim() || '#FFD84D';
                state.hugeAutoCloseSeconds = Math.max(0, Number(modal.querySelector('[data-pa-huge-auto-close]').value || 0));
                saveSettings();
                showToast('Ustawienia Huge message zapisane');
            }
        });

        // --- motyw: kolory własnej palety (podgląd na żywo) ---
        modal.addEventListener('input', (event) => {
            const input = event.target;
            if (input.matches('[data-pa-ea-vol]')) {
                const out = input.closest('.pa-field')?.querySelector('[data-pa-ea-vol-val]');
                if (out) out.textContent = `${input.value}%`;
                return;
            }
            if (!input.matches('[data-pa-pt-color]')) return;
            ptTheme.setCustomColor(input.getAttribute('data-pa-pt-color'), input.value);
            ptTheme.renderSettings(modal);
        });

        // --- proste opcje ---
        modal.addEventListener('change', (event) => {
            const input = event.target;

            if (input.matches('[data-pa-opt]')) {
                const key = input.getAttribute('data-pa-opt');
                state[key] = input.checked;
                saveSettings();
                if (key.startsWith('titan')) titanHelper.setOptions(getTitanOptions());
                if (key.startsWith('builds')) builds.render();
                if (key.startsWith('mm')) miniMap.refresh();
                if (key.startsWith('pt')) ptTheme.apply();
                if (key.startsWith('lc')) lootChance.render();
                return;
            }

            if (input.matches('[data-pa-opt-num]')) {
                const key = input.getAttribute('data-pa-opt-num');
                const min = Number(input.min || 0);
                const max = Number(input.max || 9999);
                state[key] = Math.min(max, Math.max(min, Number(input.value) || min));
                input.value = state[key];
                saveSettings();
                if (key.startsWith('builds')) builds.render();
                if (key.startsWith('mm')) miniMap.refresh();
                return;
            }

            if (input.matches('[data-pa-ea-sound]')) {
                state.eaSoundId = input.value;
                saveSettings();
                enemyAlert.playSound(input.value);
                return;
            }

            if (input.matches('[data-pa-ea-vol]')) {
                state.eaSoundVol = Math.max(5, Math.min(100, Number(input.value) || 70));
                saveSettings();
                syncUi();
                enemyAlert.playSound(enemyAlert.soundId());
                return;
            }

            if (input.matches('[data-pa-b-aiopt]')) {
                builds.setAI(input.checked);
                return;
            }

            if (input.matches('[data-pa-bprof]')) {
                const id = input.getAttribute('data-pa-bprof');
                if (!state.buildsProf) state.buildsProf = {};
                if (input.value) state.buildsProf[id] = input.value;
                else delete state.buildsProf[id];
                saveSettings();
                builds.render();
                return;
            }

            if (input.matches('[data-pa-mm-hotkey]')) {
                state.mmHotkey = (input.value || '').trim().slice(0, 1).toLowerCase();
                input.value = state.mmHotkey;
                saveSettings();
                return;
            }

            if (input.matches('[data-pa-bers]')) {
                berserk.onSettingsInput(input);
            }
        });

        // --- notyfikator ---
        root.querySelectorAll('[data-pa-send]').forEach((button) => {
            button.addEventListener('mousedown', (event) => {
                event.preventDefault();
                event.stopPropagation();
            });

            button.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();

                sendChatMessage(button.getAttribute('data-pa-send'));
            });
        });

        root.querySelector('[data-pa-huge-ok]').addEventListener('click', (event) => {
            event.preventDefault();
            event.stopPropagation();

            hideHugeMessage(root);
        });
    }

    function getNotificationMobName(notificationRow) {
        // nowy layout: kolumna info -> [autor · czas · mapa], [nazwa moba (lvl)], [lokacja (x,y)]
        const info = notificationRow.querySelector('.ll\\:flex-col');
        const nameEl = info?.children?.[1]?.querySelector('.ll\\:font-semibold');
        if (nameEl) return nameEl.textContent.trim();

        // fallback: stary sposób
        const names = [...notificationRow.querySelectorAll('.ll\\:font-semibold')];
        return names[1] ? names[1].textContent.trim() : '';
    }

    function addGoButtonToNotification(notificationRow) {
        if (notificationRow.querySelector('[data-pa-notification-go]')) return;

        const actions =
            notificationRow.querySelector('[aria-label="Opcje wyciszenia"]')?.parentElement ||
            notificationRow.querySelector('div.ll\\:flex.ll\\:shrink-0.ll\\:items-center.ll\\:gap-1') ||
            notificationRow.querySelector('div.ll\\:relative.ll\\:flex.ll\\:shrink-0.ll\\:items-center');

        if (!actions) return;

        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = 'idę';
        button.dataset.paNotificationGo = '1';
        button.className = 'll:text-[11px] ll:border ll:rounded-sm ll:transition-colors ll:flex ll:items-center ll:justify-center ll:border-gray-400/50 ll:bg-transparent ll:hover:bg-white/8 ll:px-0 ll-custom-cursor-pointer';
        button.style.color = 'white';
        button.style.width = '28px';
        button.style.height = '24px';
        button.style.marginRight = '2px';
        button.style.fontSize = '11px';
        button.addEventListener('mousedown', (event) => {
            event.preventDefault();
            event.stopPropagation();
        });

        button.addEventListener('click', (event) => {
            event.preventDefault();
            event.stopPropagation();

            const mobName = getNotificationMobName(notificationRow);

            if (!mobName) {
                sendChatMessage(`ide`);
            } else {
                sendChatMessage(`ide ${mobName}`);
            }
        });

        actions.prepend(button);
    }

    function scanNotifications() {
        if (!state.notifierEnabled) return;

        // nowy layout: każdy wiersz ma data-lootlog-notification-id
        let rows = document.querySelectorAll('[data-lootlog-notification-id]');

        if (!rows.length) {
            const notificationsWindow = document.querySelector('#ll-notifications');
            if (!notificationsWindow) return;
            rows = notificationsWindow.querySelectorAll('.ll\\:relative.ll\\:flex.ll\\:items-center.ll\\:gap-2');
        }

        if (state.notifierEnabled) {
            rows.forEach(addGoButtonToNotification);
        }
    }

    function observeNotificationsWindow() {
        const observer = new MutationObserver(() => {
            scanNotifications();
        });

        observer.observe(document.body, {
            childList: true,
            subtree: true,
        });

        scanNotifications();
    }

    async function startPilnowacz() {
        if (document.getElementById('pilnowacz-box')) return;

        createTooltip();
        setupTooltipEvents();

        const box = createUI();

        await fetchGuildCharIds();
        await loop(box);

        state.pilnowaczInterval = setInterval(() => loop(box), 5000);
    }

    function stopPilnowacz() {
        clearInterval(state.pilnowaczInterval);
        state.pilnowaczInterval = null;

        document.getElementById('pilnowacz-box')?.remove();
        document.getElementById('pilnowacz-tooltip')?.remove();
    }

    const LEVEL_RANGES = [{
            min: 141,
            max: 144,
            label: "Arcy"
        },
        {
            min: 163,
            max: 167,
            label: "Zoons"
        },
        {
            min: 173,
            max: 190,
            label: "Ruda"
        },
        {
            min: 204,
            max: 217,
            label: "Przyzyw"
        },
        {
            min: 227,
            max: 244,
            label: "Magua"
        },
        {
            min: 258,
            max: 271,
            label: "Tezica"
        },
        {
            min: 300,
            max: Infinity,
            label: "Tanro"
        }
    ];

    const GUILD_IDS = [1458, 14683, 4109, 3352, 16552];

    let guildCharIds = [];

    async function fetchGuildCharIds() {
        let ids = [];

        const requests = GUILD_IDS.map(id => {
            return new Promise((resolve) => {
                GM_xmlhttpRequest({
                    method: "GET",
                    url: `https://www.margonem.pl/guilds/view,lelwani,${id}`,
                    onload: function(response) {
                        const text = response.responseText;

                        const regex = /char_(\d+)/g;
                        let match;

                        while ((match = regex.exec(text)) !== null) {
                            ids.push(match[1]);
                        }

                        resolve();
                    },
                    onerror: function() {
                        console.error("Guild fetch error:", id);
                        resolve();
                    }
                });
            });
        });

        await Promise.all(requests);
        guildCharIds = [...new Set(ids)];
    }

    async function fetchOnlinePlayers() {
        const res = await fetch("https://public-api.margonem.pl/info/online/lelwani.json");
        let players = await res.json();

        return players.filter(p => !guildCharIds.includes(String(p.c)));
    }

    function countPlayers(players) {
        const result = {};

        LEVEL_RANGES.forEach(range => {
            const filtered = players.filter(p => {
                const lvl = parseInt(p.l);
                return lvl >= range.min && lvl <= range.max;
            });

            result[range.label] = {
                count: filtered.length,
                players: filtered
            };
        });

        return result;
    }

    function createTooltip() {
        const tooltip = document.createElement("div");
        tooltip.id = "pilnowacz-tooltip";

        tooltip.style.position = "fixed";
        tooltip.style.background = "rgba(38,18,52,0.95)";
        tooltip.style.color = "#e9dbff";
        tooltip.style.padding = "8px";
        tooltip.style.border = "1px solid #9a59ff";
        tooltip.style.borderRadius = "8px";
        tooltip.style.fontSize = "11px";
        tooltip.style.pointerEvents = "none";
        tooltip.style.zIndex = 10000;
        tooltip.style.display = "none";
        tooltip.style.whiteSpace = "pre-line";
        tooltip.style.boxShadow = "0 0 10px rgba(154,89,255,.45)";

        document.body.appendChild(tooltip);
    }

    function createUI() {
        const box = document.createElement("div");
        box.id = "pilnowacz-box";

        const savedX = localStorage.getItem("pilnowacz_x");
        const savedY = localStorage.getItem("pilnowacz_y");

        box.style.position = "fixed";
        box.style.top = savedY ? savedY + "px" : "100px";
        box.style.left = savedX ? savedX + "px" : "20px";
        box.style.background = "rgba(27,15,36,0.2)";
        box.style.backdropFilter = "blur(2px)";
        box.style.color = "#e9dbff";
        box.style.padding = "10px";
        box.style.border = "1px solid rgba(192,140,255,.25)";
        box.style.borderRadius = "10px";
        box.style.zIndex = 10;
        box.style.fontSize = "12px";
        box.style.minWidth = "80px";
        box.style.cursor = "move";
        box.style.boxShadow = "0 0 15px rgba(154,89,255,.45)";

        box.innerHTML = "Ładowanie...";

        document.body.appendChild(box);

        let isDragging = false,
            offsetX, offsetY;

        box.addEventListener("mousedown", (e) => {
            isDragging = true;
            offsetX = e.clientX - box.offsetLeft;
            offsetY = e.clientY - box.offsetTop;
        });

        document.addEventListener("mousemove", (e) => {
            if (isDragging) {
                const newX = Math.max(0, Math.min(window.innerWidth - box.offsetWidth, e.clientX - offsetX));
                const newY = Math.max(0, Math.min(window.innerHeight - box.offsetHeight, e.clientY - offsetY));

                box.style.left = newX + "px";
                box.style.top = newY + "px";
            }
        });

        document.addEventListener("mouseup", () => {
            if (isDragging) {
                isDragging = false;
                localStorage.setItem("pilnowacz_x", box.offsetLeft);
                localStorage.setItem("pilnowacz_y", box.offsetTop);
            }
        });

        return box;
    }

    function updateUI(box, data) {
        let html = "";

        for (const [label, obj] of Object.entries(data)) {
            const {
                count,
                players
            } = obj;

            const lvlCls = count > 8 ? ' pa-hns-high' : (count >= 5 ? ' pa-hns-mid' : '');

            const tooltipData = players.map(p =>
                `${p.n} (${p.l}${p.p})`
            ).join("|");

            html += `
            <div>
                <span class="pa-hns-dot"></span><span class="pa-hns-label">${label}</span>
                <b class="pilnowacz-count${lvlCls}"
                   data-tooltip="${escapeHtmlPa(tooltipData)}"
                   style="cursor:pointer;">${count}</b>
            </div>
        `;
        }

        box.innerHTML = html;
        // element pod kursorem mógł zostać podmieniony – sprawdź dymek od nowa
        pilRecheckTooltip();
    }

    // dymek z nickami: pokazujemy/chowamy na podstawie tego, co faktycznie jest pod kursorem.
    // (lista odświeża się co 5 s i podmienia elementy – wtedy „mouseout” nie przychodzi
    // i dymek zostawał przy kursorze)
    let pilLastMouse = null;
    function pilUpdateTooltip(x, y, ev) {
        const tooltip = document.getElementById("pilnowacz-tooltip");
        if (!tooltip) return;
        const el = document.elementFromPoint(x, y);
        const target = el && el.closest ? el.closest(".pilnowacz-count") : null;
        const data = target && target.getAttribute("data-tooltip");
        if (!data) {
            tooltip.style.display = "none";
            return;
        }
        const text = data.split("|").join("\n");
        if (tooltip.innerText !== text) tooltip.innerText = text;
        if (tooltip.style.display !== "block") {
            tooltip.style.visibility = "hidden";
            tooltip.style.display = "block";
        }
        positionTooltip(ev || { clientX: x, clientY: y }, tooltip);
        tooltip.style.visibility = "visible";
    }

    function pilRecheckTooltip() {
        if (pilLastMouse) pilUpdateTooltip(pilLastMouse.x, pilLastMouse.y);
    }

    function setupTooltipEvents() {
        if (window.__paPilTipEvents) return;
        window.__paPilTipEvents = true;
        document.addEventListener("mousemove", (e) => {
            pilLastMouse = { x: e.clientX, y: e.clientY };
            const tooltip = document.getElementById("pilnowacz-tooltip");
            if (!tooltip) return;
            const over = e.target && e.target.closest && e.target.closest(".pilnowacz-count");
            if (!over && tooltip.style.display !== "block") return;
            pilUpdateTooltip(e.clientX, e.clientY, e);
        }, true);
        document.addEventListener("mouseleave", () => {
            const tooltip = document.getElementById("pilnowacz-tooltip");
            if (tooltip) tooltip.style.display = "none";
        });
        window.addEventListener("blur", () => {
            const tooltip = document.getElementById("pilnowacz-tooltip");
            if (tooltip) tooltip.style.display = "none";
        });
    }

    function positionTooltip(e, tooltip) {
        const padding = 15;

        const tooltipWidth = tooltip.offsetWidth;
        const tooltipHeight = tooltip.offsetHeight;

        let x = e.clientX + padding;
        let y = e.clientY + padding;

        if (x + tooltipWidth > window.innerWidth) {
            x = e.clientX - tooltipWidth - padding;
        }

        if (y + tooltipHeight > window.innerHeight) {
            y = e.clientY - tooltipHeight - padding;
        }

        if (x < 0) x = 5;
        if (y < 0) y = 5;

        tooltip.style.left = x + "px";
        tooltip.style.top = y + "px";
    }

    async function loop(box) {
        try {
            const players = await fetchOnlinePlayers();
            const counts = countPlayers(players);
            updateUI(box, counts);
        } catch (e) {
            box.innerHTML = "❌ Błąd pobierania";
            console.error(e);
        }
    }


    // === HUGE MESSAGE START ===

    function applyHugeMessagePosition(box) {
        if (!box || !state.hugeMessagePosition) return;

        box.style.left = `${state.hugeMessagePosition.left}px`;
        box.style.top = `${state.hugeMessagePosition.top}px`;
        box.style.transform = 'none';
    }

    function makeHugeMessageDraggable(root) {
        const box = root.querySelector('[data-pa-huge-message]');
        const handle = root.querySelector('[data-pa-huge-drag]');
        if (!box || !handle) return;

        let isDragging = false;
        let startX = 0;
        let startY = 0;
        let startLeft = 0;
        let startTop = 0;

        handle.addEventListener('mousedown', (event) => {
            if (event.button !== 0) return;

            const rect = box.getBoundingClientRect();

            isDragging = true;
            startX = event.clientX;
            startY = event.clientY;
            startLeft = rect.left;
            startTop = rect.top;

            box.style.left = `${rect.left}px`;
            box.style.top = `${rect.top}px`;
            box.style.transform = 'none';

            event.preventDefault();
            event.stopPropagation();
        });

        window.addEventListener('mousemove', (event) => {
            if (!isDragging) return;

            const nextLeft = Math.max(0, Math.min(window.innerWidth - box.offsetWidth, startLeft + event.clientX - startX));
            const nextTop = Math.max(0, Math.min(window.innerHeight - box.offsetHeight, startTop + event.clientY - startY));

            box.style.left = `${nextLeft}px`;
            box.style.top = `${nextTop}px`;
            box.style.transform = 'none';
        });

        window.addEventListener('mouseup', () => {
            if (!isDragging) return;

            isDragging = false;

            const rect = box.getBoundingClientRect();

            state.hugeMessagePosition = {
                left: Math.round(rect.left),
                top: Math.round(rect.top),
            };

            saveSettings();
        });
    }

    function hideHugeMessage(root) {
        root.querySelector('[data-pa-huge-message]')?.classList.remove('pa-visible');
        document.querySelectorAll('[data-pa-huge-message-instance]').forEach((box) => box.remove());
    }

    function showHugeMessage(root, data) {
        const template = root.querySelector('[data-pa-huge-message]');
        if (!template) return;

        const box = template.cloneNode(true);
        box.removeAttribute('data-pa-huge-message');
        box.dataset.paHugeMessageInstance = '1';

        const meta = box.querySelector('[data-pa-huge-meta]');
        const text = box.querySelector('[data-pa-huge-text]');
        const ok = box.querySelector('[data-pa-huge-ok]');
        const closeAll = box.querySelector('[data-pa-huge-close-all]');
        const drag = box.querySelector('[data-pa-huge-drag]');

        if (!meta || !text || !ok || !closeAll || !drag) return;

        meta.innerHTML = '';
        text.textContent = data.message;

        const time = document.createElement('span');
        time.className = 'll:text-[11px] ll:select-text';
        time.textContent = data.time ? `[${data.time}] ` : '';

        const author = document.createElement('span');
        author.className = 'pa-huge-author ll:font-bold ll:select-text';
        author.textContent = data.author ? `${data.author}:` : 'Wiadomość:';
        if (data.authorColor) author.style.color = data.authorColor;

        meta.appendChild(time);
        meta.appendChild(author);

        const offset = document.querySelectorAll('[data-pa-huge-message-instance]').length * 22;
        const saved = state.hugeMessagePosition;

        box.style.background = `linear-gradient(180deg, ${state.hugeBgColor}, ${state.hugeBgColor})`;
        box.style.borderColor = state.hugeBorderColor;
        text.style.color = state.hugeTextColor;

        box.style.left = `${saved?.left ?? 420 + offset}px`;
        box.style.top = `${saved?.top ?? 120 + offset}px`;
        box.style.transform = 'none';

        box.classList.add('pa-visible');
        document.body.appendChild(box);

        requestAnimationFrame(() => {
            box.style.setProperty('box-shadow', state.hugeBoxShadow, 'important');
        });

        ok.addEventListener('click', (event) => {
            event.preventDefault();
            event.stopPropagation();
            box.remove();
        });

        closeAll.addEventListener('click', (event) => {
            event.preventDefault();
            event.stopPropagation();

            document.querySelectorAll('[data-pa-huge-message-instance]').forEach((win) => win.remove());
        });

        makeHugeSingleWindowDraggable(box, drag);

        if (state.hugeAutoCloseSeconds > 0) {
            setTimeout(() => {
                box.remove();
            }, state.hugeAutoCloseSeconds * 1000);
        }
    }

    function makeHugeSingleWindowDraggable(box, handle) {
        let isDragging = false;
        let startX = 0;
        let startY = 0;
        let startLeft = 0;
        let startTop = 0;

        handle.addEventListener('mousedown', (event) => {
            if (event.button !== 0) return;

            const rect = box.getBoundingClientRect();

            isDragging = true;
            startX = event.clientX;
            startY = event.clientY;
            startLeft = rect.left;
            startTop = rect.top;

            box.style.left = `${rect.left}px`;
            box.style.top = `${rect.top}px`;
            box.style.transform = 'none';

            event.preventDefault();
            event.stopPropagation();
        });

        window.addEventListener('mousemove', (event) => {
            if (!isDragging) return;

            const nextLeft = Math.max(0, Math.min(window.innerWidth - box.offsetWidth, startLeft + event.clientX - startX));
            const nextTop = Math.max(0, Math.min(window.innerHeight - box.offsetHeight, startTop + event.clientY - startY));

            box.style.left = `${nextLeft}px`;
            box.style.top = `${nextTop}px`;
            box.style.transform = 'none';
        });

        window.addEventListener('mouseup', () => {
            if (!isDragging) return;

            isDragging = false;

            const rect = box.getBoundingClientRect();

            state.hugeMessagePosition = {
                left: Math.round(rect.left),
                top: Math.round(rect.top),
            };

            saveSettings();
        });
    }

    function isHugeChatMessageRow(row) {
        if (!row || !(row instanceof HTMLElement)) return false;
        if (!row.matches('div[data-chat-message-id]')) return false;

        const messageText = getHugeBubble(row);
        const authorEl = getHugeAuthorEl(row);
        const author = (authorEl?.textContent || '').replace(/:$/, '').trim();

        if (state.hugeMyNick && author === state.hugeMyNick) return false;
        if (!authorEl || !messageText) return false;

        // ignoruje E2/info z obrazkiem/badge
        if (row.closest('[data-chat-row-key^="npc-group"]')) return false;
        if (row.querySelector('img')) return false;
        if (row.querySelector('.ll\\:bg-red-600')) return false;
        if (row.querySelector('.ll\\:bg-gray-700\\/80')) return false;

        return true;
    }

    function getHugeBubble(row) {
        return row.querySelector(':scope > [data-slot="bubble"]') ||
            row.querySelector(':scope > .ll\\:whitespace-pre-wrap');
    }

    function getHugeAuthorEl(row) {
        // autor to pierwszy tooltip-trigger poza cytatem odpowiedzi i poza bąbelkiem
        return [...row.querySelectorAll('[data-slot="tooltip-trigger"], .ll\\:font-bold')]
            .find((el) => !el.closest('button') && !el.closest('[data-slot="bubble"]')) || null;
    }

    function parseHugeChatMessage(row) {
        const timeEl = [...row.querySelectorAll('span')]
            .find((el) => !el.closest('[data-slot="bubble"]') && /^\[\d{1,2}:\d{2}\]$/.test(el.textContent.trim()));
        const authorEl = getHugeAuthorEl(row);
        const textEl = getHugeBubble(row);

        return {
            time: (timeEl?.textContent || '').replace(/^\[|\]$/g, '').trim(),
            author: (authorEl?.textContent || '').replace(/:$/, '').trim(),
            authorColor: authorEl?.style?.color || '',
            message: (textEl?.textContent || '').trim(),
        };
    }

    function markExistingHugeMessagesSeen() {
        document.querySelectorAll('div[data-chat-message-id]').forEach((row) => {
            const id = row.getAttribute('data-chat-message-id');
            if (id) hugeSeenMessageIds.add(id);
            row.dataset.paHugeSeen = '1';
        });
    }

    function observeHugeMessages(root) {
        if (hugeMessageObserver) hugeMessageObserver.disconnect();

        markExistingHugeMessagesSeen();

        hugeMessageObserver = new MutationObserver((mutations) => {
            if (!state.hugeMessageEnabled) return;

            mutations.forEach((mutation) => {
                mutation.addedNodes.forEach((node) => {
                    if (!(node instanceof HTMLElement)) return;

                    const rows = [];

                    if (node.matches?.('div[data-chat-message-id]')) {
                        rows.push(node);
                    }

                    node.querySelectorAll?.('div[data-chat-message-id]').forEach((row) => {
                        rows.push(row);
                    });

                    rows.forEach((row) => {
                        const id = row.getAttribute('data-chat-message-id');
                        if (!id) return;
                        if (hugeSeenMessageIds.has(id)) return;

                        hugeSeenMessageIds.add(id);
                        row.dataset.paHugeSeen = '1';

                        if (!isHugeChatMessageRow(row)) return;

                        const data = parseHugeChatMessage(row);
                        if (!data.message) return;

                        showHugeMessage(root, data);
                    });
                });
            });
        });

        hugeMessageObserver.observe(document.body, {
            childList: true,
            subtree: true,
        });
    }

    function getHugeChatRows() {
        return [...document.querySelectorAll('div[data-chat-message-id]')];
    }

    function waitForHugeChatReady(root) {
        const interval = setInterval(() => {
            const rows = getHugeChatRows();

            if (!rows.length) return;

            clearInterval(interval);

            markExistingHugeMessagesSeen();

            setTimeout(() => {
                markExistingHugeMessagesSeen();
                observeHugeMessages(root);
            }, 100);
        }, 500);
    }

    function linkifyChatMessages() {
    document.querySelectorAll('div[data-chat-message-id]').forEach((row) => {
        if (row.dataset.paLinkified === '1') return;

        row.style.userSelect = 'text';
        row.style.cursor = 'text';

        row.querySelectorAll('*').forEach((el) => {
            el.style.userSelect = 'text';
            el.style.webkitUserSelect = 'text';
        });

        const textWrap = row.querySelector(':scope > [data-slot="bubble"]') ||
            row.querySelector('.ll\\:whitespace-pre-wrap');
        if (!textWrap) return;

        const urlRegex = /(https?:\/\/[^\s<]+)/g;

        [...textWrap.childNodes].forEach((node) => {
            if (node.nodeType !== Node.TEXT_NODE && node.nodeType !== Node.ELEMENT_NODE) return;

            const text = node.textContent || '';
            if (!urlRegex.test(text)) return;

            const frag = document.createDocumentFragment();
            text.split(urlRegex).forEach((part) => {
                if (/^https?:\/\//.test(part)) {
                    const a = document.createElement('a');
                    a.href = part;
                    a.textContent = part;
                    a.target = '_blank';
                    a.rel = 'noopener noreferrer';
                    a.style.color = '#7dd3fc';
                    a.style.textDecoration = 'underline';
                    a.style.userSelect = 'text';
                    a.addEventListener('mousedown', (e) => e.stopPropagation());
                    a.addEventListener('click', (e) => e.stopPropagation());
                    frag.appendChild(a);
                } else {
                    frag.appendChild(document.createTextNode(part));
                }
            });

            node.replaceWith(frag);
        });

        row.dataset.paLinkified = '1';
    });
}

function observeChatLinks() {
    linkifyChatMessages();

    const observer = new MutationObserver(() => {
        linkifyChatMessages();
    });

    observer.observe(document.body, {
        childList: true,
        subtree: true,
    });
}

    // === HUGE MESSAGE END ===

    // === TITAN HELPER START ===
    // efekty/aury, punkty kombinacji, szał, użycia leków itd.
    const titanHelper = (function () {
        const window = (typeof unsafeWindow !== 'undefined') ? unsafeWindow : globalThis.window;
        const document = window.document;

        const a0 = {
            get isNew() { return typeof window.Engine !== 'undefined'; },
            get isOld() { return typeof window.Engine === 'undefined' && typeof window.g !== 'undefined'; },
        };
        const noop = () => {};
        const ez = { child: () => ({ debug: noop, log: noop, info: noop, warn: noop, error: (...a) => console.warn('[TitanHelper]', ...a) }) };
        const oe = (msg) => console.warn('[TitanHelper]', msg);
        const rm = (e) => Object.assign({}, e);
        const rf = (e) => JSON.parse(JSON.stringify(e));
        // martwy kod (pobieranie listy umiejętności z API) – nie jest wywoływany
        const lI = () => false, lO = /<(![a-zA-Z\s]+)>/, lA = () => [], n6 = (x) => x, o9 = () => [], th = {};

        const eZ = {
            get() {
                if (a0.isNew) return window.Engine?.hero?.d || {};
                return window.hero || {};
            },
        };

        const oS = {
            handlers: {},
            add(key, fn) { (this.handlers[key] ||= []).push(fn); },
            addBefore(key, fn) { this.add(`before-${key}`, fn); },
            remove(key, fn) { const l = this.handlers[key]; if (l) { const i = l.indexOf(fn); if (i > -1) l.splice(i, 1); } },
            fire(key, data) {
                const l = this.handlers[key];
                if (!l) return;
                for (const fn of l.slice()) {
                    try { fn(data); } catch (err) { console.warn(`[TitanHelper] błąd w '${key}':`, err); }
                }
            },
            update(packet, before) {
                if (!packet || typeof packet !== 'object') return;
                for (const key in packet) this.fire(`${before ? 'before-' : ''}${key}`, packet[key]);
            },
        };

        const eQ = (function () {
            let n = null;
            const fix = (e) => { for (const t in e.w) e.w[t].id = parseInt(t); };
            oS.addBefore('f', (e) => {
                if (e.init == '1' && e.close) { n = null; }
                else if (e.init == '1') { n = rf(e); fix(n); }
                else if (n || e.close) {
                    if (e.close) n = null;
                    else {
                        for (const i in e.w) {
                            if (n.w[i]) Object.assign(n.w[i], rf(e.w[i]));
                        }
                        for (const t in e) if (t != 'w') n[t] = e[t];
                    }
                }
            });
            const isActive = () => n != null;
            const getOwnTeam = () => (n ? n.myteam : 0);
            return {
                get: () => n,
                isActive,
                getWarriorByID: (id) => (isActive() ? n.w[id] : null),
                getOwnTeam,
                getEnemyTeam: () => (getOwnTeam() == 1 ? 2 : 1),
            };
        })();

        const thpSettings = { highlightOwnEffects: true, siShowExactHealth: true };
        let tf, tm, tg, ty, tv, tw, tb, tk;
        const tE = { storage: { get: (k) => thpSettings[k] } };

        let lN={w:[[23,72,204,234,263,271],[22,29,39,168,188,205],[61,73,130,206,207,208],[20,24,31,36,106,184],[27,30,109,120,183,203],[32,34,42,43,110,119],[37,268,269,270,278,300]],b:[[82,84,94,209,213,263],[129,168,210,216,222,236],[61,125,127,214,219,223],[65,106,111,211,237,259],[66,120,212,225,229,230],[100,119,221,224,227,272],[228,267,268,269,270,279]],h:[[71,85,97,232,245,263],[96,168,218,235,241,264],[61,62,64,88,113,220],[81,106,173,178,179,253],[41,87,98,120,181,265],[67,75,119,180,217,256],[8,238,268,269,270,304]],m:[[11,12,21,58,70,263],[69,78,79,168,246,247],[61,107,123,167,258,277],[7,9,59,106,131,182],[46,49,54,120,262,302],[47,50,53,55,119,166],[56,101,266,268,269,270]],p:[[38,86,99,112,185,263],[25,108,168,186,187,198],[44,61,76,191,200,249],[18,106,199,250,251,252],[33,120,189,196,197,202],[45,92,119,201,273,276],[77,190,268,269,270,301]],t:[[14,26,68,239,243,263],[89,95,168,215,231,255],[61,90,105,192,240,248],[15,106,193,194,195,226],[120,233,244,254,257,274],[102,103,119,174,260,261],[242,268,269,270,275,303]]},l_=[25,35,50,80,120,170,230],lR={};for(let e in lN)for(let t=0;t<l_.length;++t){let n=l_[t];for(let i of lN[e][t])lR[i]=n}let lC=[{id:7,attrs:0,name:"Potęga błyskawic",desc:"Wyspecjalizowanie magii błyskawic prowadzi do zwiększenia twoich obrażeń krytycznych oraz wzmocnieniu bariery ochronnej, która szybciej się odnawia i zwiększa twoją odporność na ogłuszenie.",stats:{critmval_l:[{value:1,duration:1},{value:2,duration:1},{value:3,duration:1},{value:4,duration:1},{value:5,duration:1},{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1}],absagain_per:[{value:1.1,duration:1},{value:1.2,duration:1},{value:1.3,duration:1},{value:1.4,duration:1},{value:1.5,duration:1},{value:1.6,duration:1},{value:1.7,duration:1},{value:1.8,duration:1},{value:1.9,duration:1},{value:2,duration:1}],redstun:[{value:7,duration:1},{value:9,duration:1},{value:11,duration:1},{value:13,duration:1},{value:15,duration:1},{value:17,duration:1},{value:19,duration:1},{value:21,duration:1},{value:23,duration:1},{value:25,duration:1}],lightbon:[{value:.05,duration:1},{value:.06,duration:1},{value:.06,duration:1},{value:.07,duration:1},{value:.07,duration:1},{value:.08,duration:1},{value:.08,duration:1},{value:.09,duration:1},{value:.09,duration:1},{value:.1,duration:1}]},reqs:{reqp:"m",reqw:"light"}},{id:8,attrs:5,name:"Zdradziecki grot",desc:"Jeżeli przeciwnik zbytnio się do ciebie zbliży, atakujesz go z zaskoczenia niszcząc tym samym jego manę i energię.",stats:{manaendest:[{value:40,duration:1},{value:45,duration:1},{value:50,duration:1},{value:55,duration:1},{value:60,duration:1},{value:65,duration:1},{value:70,duration:1},{value:75,duration:1},{value:80,duration:1},{value:85,duration:1}],"dmg-target_absolute":[{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1}],cooldown:[{value:16,duration:1}]},reqs:{reqp:"h"}},{id:9,attrs:0,name:"Potęga zimna",desc:"Wyspecjalizowanie magii zimna prowadzi do zadawania obrażeń krytycznych częściej i o większej mocy oraz szybszego odnawiania twojej bariery ochronnej. Dodatkowo umożliwia niszczenie odporności przeciwnika wraz z każdym ciosem.",stats:{critmval_c:[{value:1,duration:1},{value:2,duration:1},{value:3,duration:1},{value:4,duration:1},{value:5,duration:1},{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1}],absagain_per:[{value:1.1,duration:1},{value:1.2,duration:1},{value:1.3,duration:1},{value:1.4,duration:1},{value:1.5,duration:1},{value:1.6,duration:1},{value:1.7,duration:1},{value:1.8,duration:1},{value:1.9,duration:1},{value:2,duration:1}],frostbon:[{value:.06,duration:1},{value:.07,duration:1},{value:.08,duration:1},{value:.09,duration:1},{value:.1,duration:1},{value:.11,duration:1},{value:.12,duration:1},{value:.13,duration:1},{value:.14,duration:1},{value:.15,duration:1}]},reqs:{reqp:"m",reqw:"frost"}},{id:11,attrs:0,name:"Koncentracja many",desc:"Umiejętność pozyskiwania i cyklicznego przywracania magicznej energii, która pozwala rzucać czary.",stats:{manabon:[{value:55,duration:1},{value:60,duration:1},{value:65,duration:1},{value:70,duration:1},{value:75,duration:1},{value:80,duration:1},{value:85,duration:1},{value:90,duration:1},{value:95,duration:1},{value:100,duration:1}],manastr:[{value:.05,duration:1},{value:.08,duration:1},{value:.1,duration:1},{value:.12,duration:1},{value:.14,duration:1},{value:.16,duration:1},{value:.18,duration:1},{value:.2,duration:1},{value:.22,duration:1},{value:.24,duration:1}],managain:[{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1},{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1},{value:15,duration:1}]},reqs:{reqp:"m"}},{id:12,attrs:0,name:"Zwiększenie absorpcji",desc:"Potrafisz skutecznie skupiać moc magiczną, której nadmiarowe zasoby poświęcasz na wzmocnienie swojej bariery ochronnej. Każdy zadany cios przywraca ci część absorpcji oraz absorpcji magicznej.",stats:{absorbm_per:[{value:37,duration:1},{value:44,duration:1},{value:51,duration:1},{value:58,duration:1},{value:65,duration:1},{value:72,duration:1},{value:79,duration:1},{value:86,duration:1},{value:93,duration:1},{value:100,duration:1}],absorb_per:[{value:37,duration:1},{value:44,duration:1},{value:51,duration:1},{value:58,duration:1},{value:65,duration:1},{value:72,duration:1},{value:79,duration:1},{value:86,duration:1},{value:93,duration:1},{value:100,duration:1}],absagain_per:[{value:1.3,duration:1},{value:1.6,duration:1},{value:1.9,duration:1},{value:2.2,duration:1},{value:2.5,duration:1},{value:2.8,duration:1},{value:3.1,duration:1},{value:3.4,duration:1},{value:3.7,duration:1},{value:4,duration:1}]},reqs:{reqp:"m"}},{id:14,attrs:3,name:"Lodowa strzała",desc:"Za pomocą magii zaklinasz strzałę żywiołem zimna, która spowalnia wroga oraz ma szansę go zamrozić. Dodatkowe spowolnienie, jakie oferuje ta umiejętność, nie jest redukowane przez odporności.",stats:{slowfreeze_per:[{value:45,duration:2},{value:50,duration:2},{value:55,duration:2},{value:60,duration:2},{value:65,duration:2},{value:70,duration:2},{value:75,duration:2},{value:80,duration:2},{value:85,duration:2},{value:90,duration:2}],freeze:[{value:10,duration:1},{value:11,duration:1},{value:11,duration:1},{value:12,duration:1},{value:12,duration:1},{value:13,duration:1},{value:13,duration:1},{value:14,duration:1},{value:14,duration:1},{value:15,duration:1}],frostbon:[{value:.3,duration:1}],"combo-skill":[{value:1,duration:1}],mana:[{value:22,duration:1},{value:24,duration:1},{value:26,duration:1},{value:28,duration:1},{value:30,duration:1},{value:32,duration:1},{value:34,duration:1},{value:36,duration:1},{value:38,duration:1},{value:40,duration:1}]},reqs:{reqp:"t",reqw:"dis,frost"}},{id:15,attrs:0,name:"Krytyczne trafienie",desc:"Odpowiednie wyszkolenie w używaniu broni dystansowej daje ci zwiększone obrażenia krytyczne oraz 25% szansy na przyspieszenie się po krytycznym uderzeniu w przeciwnika.",stats:{critval:[{value:2,duration:1},{value:4,duration:1},{value:6,duration:1},{value:8,duration:1},{value:10,duration:1},{value:12,duration:1},{value:14,duration:1},{value:16,duration:1},{value:18,duration:1},{value:20,duration:1}],critsa_per:[{value:1,duration:1},{value:1.5,duration:1},{value:2,duration:1},{value:2.5,duration:1},{value:3,duration:1},{value:3.5,duration:1},{value:4,duration:1},{value:4.5,duration:1},{value:5,duration:1},{value:5.5,duration:1}],agi:[{value:.05,duration:1},{value:.06,duration:1},{value:.06,duration:1},{value:.07,duration:1},{value:.07,duration:1},{value:.08,duration:1},{value:.08,duration:1},{value:.09,duration:1},{value:.09,duration:1},{value:.1,duration:1}]},reqs:{reqp:"t",reqw:"dis"}},{id:18,attrs:0,name:"Krytyczne uderzenie",desc:"Wieloletni trening uskutecznił obrażenia fizyczne zadawane podczas ciosów krytycznych oraz wszelkie obrażenia zadawane potworom.",stats:{critval:[{value:2,duration:1},{value:4,duration:1},{value:6,duration:1},{value:8,duration:1},{value:10,duration:1},{value:12,duration:1},{value:14,duration:1},{value:16,duration:1},{value:18,duration:1},{value:20,duration:1}],dmg_to_npc_per:[{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1},{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1},{value:15,duration:1}],str1h:[{value:.05,duration:1},{value:.06,duration:1},{value:.06,duration:1},{value:.07,duration:1},{value:.07,duration:1},{value:.08,duration:1},{value:.08,duration:1},{value:.09,duration:1},{value:.09,duration:1},{value:.1,duration:1}]},reqs:{reqp:"p",reqw:"sw"}},{id:20,attrs:0,name:"Kontratak",desc:"Po przyjęciu ciosu krytycznego zwiększasz swoje obrażenia fizyczne o 10% oraz masz szansę wykonać skuteczną kontrę wymierzoną w atakującego cię przeciwnika. Nauka tej umiejętności zapewnia premię do odporności na żywioły.",stats:{contra:[{value:22,duration:1},{value:24,duration:1},{value:26,duration:1},{value:28,duration:1},{value:30,duration:1},{value:32,duration:1},{value:34,duration:1},{value:36,duration:1},{value:38,duration:1},{value:40,duration:1}],rage:[{value:0,duration:1},{value:0,duration:1},{value:0,duration:1},{value:0,duration:1},{value:0,duration:1},{value:0,duration:1},{value:0,duration:1},{value:0,duration:1},{value:0,duration:1},{value:1,duration:1}],resfire:[{value:5,duration:1},{value:6,duration:1},{value:6,duration:1},{value:7,duration:1},{value:7,duration:1},{value:8,duration:1},{value:8,duration:1},{value:9,duration:1},{value:9,duration:1},{value:10,duration:1}],resfrost:[{value:5,duration:1},{value:6,duration:1},{value:6,duration:1},{value:7,duration:1},{value:7,duration:1},{value:8,duration:1},{value:8,duration:1},{value:9,duration:1},{value:9,duration:1},{value:10,duration:1}],reslight:[{value:5,duration:1},{value:6,duration:1},{value:6,duration:1},{value:7,duration:1},{value:7,duration:1},{value:8,duration:1},{value:8,duration:1},{value:9,duration:1},{value:9,duration:1},{value:10,duration:1}],str2h:[{value:.05,duration:1},{value:.06,duration:1},{value:.06,duration:1},{value:.07,duration:1},{value:.07,duration:1},{value:.08,duration:1},{value:.08,duration:1},{value:.09,duration:1},{value:.09,duration:1},{value:.1,duration:1}]},reqs:{reqp:"w",reqw:"2h"}},{id:21,attrs:3,name:"Kula ognia",desc:"Atak magiczny z broni zaklętej żywiołem ognia, skupiony w niszczycielskiej kuli, podpalającej przy zetknięciu z celem.",stats:{"adddmg_fire-perw":[{value:15,duration:1},{value:20,duration:1},{value:25,duration:1},{value:30,duration:1},{value:35,duration:1},{value:39,duration:1},{value:43,duration:1},{value:47,duration:1},{value:51,duration:1},{value:55,duration:1}],"dmg-target_fire-perw":[{value:15,duration:2},{value:16,duration:2},{value:17,duration:2},{value:18,duration:2},{value:19,duration:2},{value:20,duration:3},{value:21,duration:3},{value:22,duration:3},{value:23,duration:4},{value:24,duration:4}],"combo-skill":[{value:1,duration:1}],mana:[{value:27,duration:1},{value:34,duration:1},{value:41,duration:1},{value:48,duration:1},{value:55,duration:1},{value:62,duration:1},{value:69,duration:1},{value:76,duration:1},{value:83,duration:1},{value:90,duration:1}],cooldown:[{value:1,duration:1},{value:1,duration:1},{value:1,duration:1},{value:1,duration:1},{value:1,duration:1},{value:2,duration:1},{value:2,duration:1},{value:2,duration:1},{value:2,duration:1},{value:2,duration:1}],firebon:[{value:.2,duration:1}]},reqs:{reqp:"m",reqw:"fire"}},{id:22,attrs:7,name:"Ogłuszający cios",desc:"Zadajesz atak w głowę, który zmniejsza obrażenia przeciwnika i ma szanse go ogłuszyć. Odpowiednia kombinacja pozwoli na zadanie dodatkowych nieuchronnych obrażeń.",stats:{stun:[{value:30,duration:1},{value:35,duration:1},{value:35,duration:1},{value:40,duration:1},{value:40,duration:1},{value:45,duration:1},{value:45,duration:1},{value:50,duration:1},{value:50,duration:1},{value:55,duration:1}],active_decblock_per:[{value:1,duration:1},{value:2,duration:1},{value:3,duration:1},{value:4,duration:1},{value:5,duration:1},{value:7,duration:1},{value:9,duration:1},{value:11,duration:1},{value:13,duration:1},{value:15,duration:1}],"adddmg_physical-perw":[{value:14,duration:1},{value:18,duration:1},{value:22,duration:1},{value:26,duration:1},{value:30,duration:1},{value:34,duration:1},{value:38,duration:1},{value:42,duration:1},{value:46,duration:1},{value:50,duration:1}],"combo_dmg_hpp-target":[{value:3.8,duration:1},{value:4,duration:1},{value:4.2,duration:1},{value:4.4,duration:1},{value:4.6,duration:1},{value:4.7,duration:1},{value:4.8,duration:1},{value:4.9,duration:1},{value:5,duration:1},{value:5.1,duration:1}],"combo-max":[{value:3,duration:1}],str2h:[{value:.1,duration:1}],cooldown:[{value:2,duration:1},{value:2,duration:1},{value:2,duration:1},{value:1,duration:1},{value:1,duration:1},{value:1,duration:1},{value:1,duration:1},{value:1,duration:1},{value:1,duration:1},{value:1,duration:1}],energy:[{value:18,duration:1},{value:22,duration:1},{value:26,duration:1},{value:30,duration:1},{value:34,duration:1},{value:40,duration:1},{value:45,duration:1},{value:50,duration:1},{value:55,duration:1},{value:60,duration:1}]},reqs:{reqp:"w",reqw:"2h"}},{id:23,attrs:7,name:"Niszczycielski cios",desc:"Skupiasz swoje uderzenie na pancerzu przeciwnika, starając się skruszyć jego pancerz. Celny cios chwilowo dekoncentruje przeciwnika sprawiając, że jego następny cios zada mniej obrażeń.",stats:{"active_acdmg_physical-perw":[{value:2.2,duration:1},{value:2.4,duration:1},{value:2.6,duration:1},{value:2.8,duration:1},{value:3,duration:1},{value:3.2,duration:1},{value:3.4,duration:1},{value:3.6,duration:1},{value:3.8,duration:1},{value:4,duration:1}],active_acdmg_per:[{value:2.1,duration:1},{value:2.2,duration:1},{value:2.3,duration:1},{value:2.4,duration:1},{value:2.5,duration:1},{value:2.6,duration:1},{value:2.7,duration:1},{value:2.8,duration:1},{value:2.9,duration:1},{value:3,duration:1}],lowdmg_enemy:[{value:10,duration:1},{value:11,duration:1},{value:11,duration:1},{value:12,duration:1},{value:12,duration:1},{value:13,duration:1},{value:13,duration:1},{value:14,duration:1},{value:14,duration:1},{value:15,duration:1}],"combo-skill":[{value:1,duration:1}],energy:[{value:16,duration:1},{value:18,duration:1},{value:20,duration:1},{value:22,duration:1},{value:24,duration:1},{value:26,duration:1},{value:28,duration:1},{value:30,duration:1},{value:32,duration:1},{value:34,duration:1}],str2h:[{value:.2,duration:1}]},reqs:{reqp:"w",reqw:"2h"}},{id:24,attrs:0,name:"Wytrzymałość",desc:"Dzięki ciężkiemu treningowi zwiększasz swoją ilość punktów życia, w zależności od ilości siły.",stats:{hpbon:[{value:1.2,duration:1},{value:1.4,duration:1},{value:1.6,duration:1},{value:1.8,duration:1},{value:2,duration:1},{value:2.2,duration:1},{value:2.4,duration:1},{value:2.6,duration:1},{value:2.8,duration:1},{value:3,duration:1}]},reqs:{reqp:"w"}},{id:25,attrs:1,name:"Prowokujący okrzyk",desc:"Wykonujesz zawołanie bitewne, które prowokuje przeciwników do atakowania tylko ciebie przez najbliższe tury. Podczas okrzyku zyskujesz większy pancerz ze swojej tarczy i odporność na ogłuszenie, a twoi kompani z pierwszej linii uzyskują większe obrażenia od broni białej.\n# shout to ilość przeciwników (randomowych) których zmusza się do ataku na siebie",stats:{shout:[{value:6,duration:3},{value:7,duration:3},{value:7,duration:3},{value:8,duration:3},{value:8,duration:3},{value:9,duration:3},{value:9,duration:3},{value:10,duration:3},{value:10,duration:3},{value:10,duration:3}],acshield_per:[{value:105,duration:1},{value:110,duration:1},{value:115,duration:1},{value:120,duration:1},{value:125,duration:1},{value:130,duration:1},{value:135,duration:1},{value:140,duration:1},{value:145,duration:1},{value:150,duration:1}],active_redstun:[{value:23,duration:2},{value:26,duration:2},{value:29,duration:2},{value:32,duration:2},{value:35,duration:2},{value:38,duration:2},{value:41,duration:2},{value:44,duration:2},{value:47,duration:2},{value:50,duration:2}],"aura-adddmg2_per-meele_physical":[{value:5,duration:2}],energy:[{value:5,duration:1},{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1},{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1}]},reqs:{reqp:"p",reqw:"sh"}},{id:26,attrs:3,name:"Płonąca strzała",desc:"Podpalasz strzałę i wysyłasz ją w stronę wroga, siejąc spustoszenie. Dodatkowo przeciwnik będzie otrzymywał obrażenia od ognia przez kilka tur. Efektu podpalenia nie można uniknąć.",stats:{"adddmg_fire-perw":[{value:20,duration:1},{value:25,duration:1},{value:30,duration:1},{value:35,duration:1},{value:40,duration:1},{value:45,duration:1},{value:49,duration:1},{value:53,duration:1},{value:57,duration:1},{value:61,duration:1}],"dmg-target_fire-perw":[{value:25,duration:2},{value:29,duration:2},{value:33,duration:2},{value:37,duration:2},{value:41,duration:2},{value:45,duration:2},{value:49,duration:2},{value:53,duration:2},{value:57,duration:2},{value:61,duration:2}],active_decevade_per:[{value:10,duration:1},{value:11,duration:1},{value:11,duration:1},{value:12,duration:1},{value:12,duration:1},{value:13,duration:1},{value:13,duration:1},{value:14,duration:1},{value:14,duration:1},{value:15,duration:1}],doublecastcost_per:[{value:100,duration:1}],firebon:[{value:.3,duration:1}],"combo-skill":[{value:1,duration:1}],mana:[{value:30,duration:1},{value:40,duration:1},{value:50,duration:1},{value:60,duration:1},{value:70,duration:1},{value:80,duration:1},{value:90,duration:1},{value:100,duration:1},{value:110,duration:1},{value:120,duration:1}]},reqs:{reqp:"t",reqw:"fire,dis"}},{id:27,attrs:12,name:"Odbicie ciosu",desc:"Potrafisz sparować ciosy przeciwników walczących w zwarciu bronią białą, przez co nie zadają ci one obrażeń.\n# parowanie to 100% obrony, jak unik",stats:{parry:[{value:2.5,duration:1},{value:3,duration:1},{value:3.5,duration:1},{value:4,duration:1},{value:4.5,duration:1},{value:5,duration:1},{value:5.5,duration:1},{value:6,duration:1},{value:6.5,duration:1},{value:7,duration:1}],str1h:[{value:.05,duration:1},{value:.06,duration:1},{value:.06,duration:1},{value:.07,duration:1},{value:.07,duration:1},{value:.08,duration:1},{value:.08,duration:1},{value:.09,duration:1},{value:.09,duration:1},{value:.1,duration:1}]},reqs:{reqp:"w",reqw:"1h"}},{id:29,attrs:0,name:"Twarda głowa",desc:"Dzięki swojej wyjątkowej wytrwałości, lepiej wykorzystujesz ochronę, jaką oferuje zgromadzony przez ciebie pancerz, zarazem skracając czas, w którym pozostajesz w stanie obezwładnienia. Spowolnienia z przedmiotów przeciwnika oraz trucizny i magii zimna zostają zmniejszone.\n#redstun procentowa redukcja ogłuszeń (nawet tych od e2: poparzenia, porażenia, itp.); redslow procentowa redukcja slowa, nie redukuje slow'ów z UM",stats:{redstun:[{value:16,duration:1},{value:17,duration:1},{value:18,duration:1},{value:19,duration:1},{value:20,duration:1},{value:21,duration:1},{value:22,duration:1},{value:23,duration:1},{value:24,duration:1},{value:25,duration:1}],redslow:[{value:22,duration:1},{value:24,duration:1},{value:26,duration:1},{value:28,duration:1},{value:30,duration:1},{value:32,duration:1},{value:34,duration:1},{value:36,duration:1},{value:38,duration:1},{value:40,duration:1}],ac2_per:[{value:19,duration:1},{value:20,duration:1},{value:21,duration:1},{value:22,duration:1},{value:23,duration:1},{value:24,duration:1},{value:24.5,duration:1},{value:25,duration:1},{value:25.5,duration:1},{value:26,duration:1}]},reqs:{reqp:"w"}},{id:30,attrs:0,name:"Berserk",desc:"Skoncentrowanie gniewu na przeciwniku powoduje obniżenie jego szybkości ataku. Przyjęcie ciosu krytycznego podczas niskiego poziomu zdrowia, zwiększa obrażenia fizyczne twojej broni.",stats:{critrage_perw:[{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1},{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1},{value:15,duration:1}],slow:[{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1}],str2h:[{value:.05,duration:1},{value:.06,duration:1},{value:.06,duration:1},{value:.07,duration:1},{value:.07,duration:1},{value:.08,duration:1},{value:.08,duration:1},{value:.09,duration:1},{value:.09,duration:1},{value:.1,duration:1}]},reqs:{reqp:"w",reqw:"2h"}},{id:31,attrs:0,name:"Krwawa jatka",desc:"Wzmacnia obrażenia zadawane od głębokiej rany oraz niszczenie pancerza podczas ataku.",stats:{wounddmgbon_perw:[{value:1,duration:1},{value:2,duration:1},{value:3,duration:1},{value:6,duration:1},{value:9,duration:1},{value:12,duration:1},{value:15,duration:1},{value:18,duration:1},{value:19,duration:1},{value:20,duration:1}],acdmg:[{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1}]},reqs:{reqp:"w",reqw:"wound"}},{id:32,attrs:0,name:"Ciężka rana",desc:"Uderzając krytycznie w szale walki masz szansę na zadanie przeciwnikowi obrażeń o sile 10% wykonanego ataku, które będą trwały 3 tury.\n# 3 tury, 10% obrażeń, przynajmniej 30% obrażeń musi wejść",stats:{critwound:[{value:26,duration:1},{value:32,duration:1},{value:38,duration:1},{value:44,duration:1},{value:50,duration:1},{value:56,duration:1},{value:62,duration:1},{value:68,duration:1},{value:74,duration:1},{value:80,duration:1}],str1h:[{value:.05,duration:1},{value:.06,duration:1},{value:.06,duration:1},{value:.07,duration:1},{value:.07,duration:1},{value:.08,duration:1},{value:.08,duration:1},{value:.09,duration:1},{value:.09,duration:1},{value:.1,duration:1}],str2h:[{value:.05,duration:1},{value:.06,duration:1},{value:.06,duration:1},{value:.07,duration:1},{value:.07,duration:1},{value:.08,duration:1},{value:.08,duration:1},{value:.09,duration:1},{value:.09,duration:1},{value:.1,duration:1}]},reqs:{reqp:"w"}},{id:33,attrs:4,name:"Przeszywające uderzenie",desc:"Za każdym razem gdy zaatakujesz przeciwnika uderzeniem krytycznym, przeszywa go ból, który powoduje spowolnienie jego następnego ataku.",stats:{critslow_per:[{value:1,duration:1},{value:2,duration:1},{value:3,duration:1},{value:4,duration:1},{value:5,duration:1},{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1}],str1h:[{value:.05,duration:1},{value:.06,duration:1},{value:.06,duration:1},{value:.07,duration:1},{value:.07,duration:1},{value:.08,duration:1},{value:.08,duration:1},{value:.09,duration:1},{value:.09,duration:1},{value:.1,duration:1}]},reqs:{reqp:"p",reqw:"1h"}},{id:34,attrs:9,name:"Kamienna skóra",desc:"Twoja skóra staje się twarda jak kamień wzmacniając początkową wartość pancerza postaci w zależności od utraconego życia. Dodatkowo wzmacniana jest twoja odporność na magię.\n# redukcja procentowa",stats:{resfire_per:[{value:30,duration:8}],resfrost_per:[{value:30,duration:8}],reslight_per:[{value:40,duration:8}],antidote:[{value:15,duration:8}],achpp_per:[{value:5.7,duration:8},{value:5.4,duration:8},{value:5.1,duration:8},{value:4.8,duration:8},{value:4.5,duration:8},{value:4.2,duration:8},{value:3.9,duration:8},{value:3.6,duration:8},{value:3.3,duration:8},{value:3,duration:8}],energy:[{value:27,duration:1},{value:28,duration:1},{value:29,duration:1},{value:30,duration:1},{value:31,duration:1},{value:32,duration:1},{value:33,duration:1},{value:34,duration:1},{value:35,duration:1},{value:36,duration:1}],"red-sa":[{value:1,duration:1},{value:2,duration:1},{value:3,duration:1},{value:4,duration:1},{value:5,duration:1},{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1}],cooldown:[{value:8,duration:1}]},reqs:{reqp:"w",reqw:"1h"}},{id:36,attrs:4,name:"Celny cios",desc:"Doświadczenie przy władaniu bronią jednoręczną zwiększa szansę na trafienie w przeciwnika.",stats:{decevade_per:[{value:2.5,duration:1},{value:3,duration:1},{value:3.5,duration:1},{value:4,duration:1},{value:4.5,duration:1},{value:5,duration:1},{value:5.5,duration:1},{value:6,duration:1},{value:6.5,duration:1},{value:7,duration:1}],str1h:[{value:.05,duration:1},{value:.06,duration:1},{value:.06,duration:1},{value:.07,duration:1},{value:.07,duration:1},{value:.08,duration:1},{value:.08,duration:1},{value:.09,duration:1},{value:.09,duration:1},{value:.1,duration:1}]},reqs:{reqp:"w",reqw:"1h"}},{id:37,attrs:4,name:"Wytrącenie z równowagi",desc:"Potrafisz wytrącić przeciwnika z równowagi przez co straci najbliższą turę. Wytrącenia mogą się sumować i działają kolejno jedno po drugim.",stats:{distract:[{value:7,duration:1},{value:9,duration:1},{value:11,duration:1},{value:13,duration:1},{value:15,duration:1},{value:16,duration:1},{value:17,duration:1},{value:18,duration:1},{value:19,duration:1},{value:20,duration:1}]},reqs:{reqp:"w",reqw:"1h"}},{id:38,attrs:7,name:"Szybki atak",desc:"Uderzasz we wroga z niespotykaną dotąd siłą i szybkością kosztem utraty części energii.",stats:{sa_per:[{value:13,duration:1},{value:16,duration:1},{value:19,duration:1},{value:22,duration:1},{value:25,duration:1},{value:28,duration:1},{value:31,duration:1},{value:34,duration:1},{value:37,duration:1},{value:40,duration:1}],"adddmg_physical-perw":[{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1},{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1},{value:15,duration:1}],energy:[{value:19,duration:1},{value:22,duration:1},{value:25,duration:1},{value:28,duration:1},{value:31,duration:1},{value:34,duration:1},{value:37,duration:1},{value:40,duration:1},{value:43,duration:1},{value:46,duration:1}],"combo-skill":[{value:1,duration:1}],str1h:[{value:.2,duration:1}]},reqs:{reqp:"p",reqw:"sw"}},{id:39,attrs:7,name:"Zdruzgotanie",desc:"Twoje następne ataki zostaną wykonane zarówno mieczem jak i tarczą, co spowoduje zadanie zwiększonych obrażeń. Wzmacniane są również ciosy krytyczne. Odpowiednia kombinacja pozwoli na zadanie podczas ataku inicjującego dodatkowych nieuchronnych obrażeń.",stats:{perdmg:[{value:5,duration:3},{value:6,duration:3},{value:7,duration:3},{value:8,duration:3},{value:9,duration:3},{value:10,duration:3},{value:11,duration:3},{value:12,duration:3},{value:13,duration:3},{value:14,duration:3}],"combo_dmg_hpp-target":[{value:2.1,duration:1},{value:2.2,duration:1},{value:2.3,duration:1},{value:2.4,duration:1},{value:2.5,duration:1},{value:2.6,duration:1},{value:2.7,duration:1},{value:2.8,duration:1},{value:2.9,duration:1},{value:3,duration:1}],"combo-max":[{value:3,duration:1}],energy:[{value:15,duration:1},{value:16,duration:1},{value:17,duration:1},{value:18,duration:1},{value:20,duration:1},{value:22,duration:1},{value:24,duration:1},{value:26,duration:1},{value:28,duration:1},{value:30,duration:1}],cooldown:[{value:3,duration:1}],str1h:[{value:.1,duration:1}]},reqs:{reqp:"w",reqw:"sh"}},{id:41,attrs:3,name:"Rozpraszająca strzała",desc:"Wyprowadzasz zaskakujący strzał, który obniża przeciwnikowi szanse na cios krytyczny i przebicie. Strzał nie wymaga celnego ataku do zadziałania.\n# obniżenie szansy na cios krytyczny, dla przebicia działa 2x mocniej",stats:{disturb_crit:[{value:5.5,duration:1},{value:6,duration:1},{value:6.5,duration:1},{value:7,duration:1},{value:7.5,duration:1},{value:8,duration:1},{value:8.5,duration:1},{value:9,duration:1},{value:9.5,duration:1},{value:10,duration:1}],disturb_pierce:[{value:5.5,duration:1},{value:6,duration:1},{value:6.5,duration:1},{value:7,duration:1},{value:7.5,duration:1},{value:8,duration:1},{value:8.5,duration:1},{value:9,duration:1},{value:9.5,duration:1},{value:10,duration:1}],energy:[{value:12,duration:1},{value:14,duration:1},{value:16,duration:1},{value:18,duration:1},{value:20,duration:1},{value:23,duration:1},{value:26,duration:1},{value:29,duration:1},{value:32,duration:1},{value:35,duration:1}]},reqs:{reqp:"h",reqw:"dis"}},{id:42,attrs:4,name:"Ostatnie uderzenie",desc:"Widok przegrywającego przeciwnika sprawia, że wstępują w ciebie nowe siły. Szansa na trafienie krytyczne wzrasta gdy przeciwnik posiada mniej niż 20% punktów życia. Efektu nie da się osłabić poprzez inne czary lub przewagę poziomową przeciwnika.",stats:{lastcrit:[{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1},{value:15,duration:1},{value:16,duration:1},{value:17,duration:1},{value:18,duration:1},{value:19,duration:1},{value:20,duration:1}]},reqs:{reqp:"w"}},{id:43,attrs:7,name:"Krwiożerczy szał",desc:"Zatracasz się w krwiożerczym szale, co sprawia, że leczysz się za część zadanych obrażeń. Dodatkowo stajesz się bardziej odporny na magię żywiołów.",stats:{vamp_time_per:[{value:10.5,duration:8},{value:11,duration:8},{value:11.5,duration:8},{value:12,duration:8},{value:12.5,duration:8},{value:13,duration:8},{value:13.5,duration:8},{value:14,duration:8},{value:14.5,duration:8},{value:15,duration:8}],resfire_per:[{value:6,duration:8},{value:7,duration:8},{value:8,duration:8},{value:9,duration:8},{value:10,duration:8},{value:11,duration:8},{value:12,duration:8},{value:13,duration:8},{value:14,duration:8},{value:15,duration:8}],resfrost_per:[{value:6,duration:8},{value:7,duration:8},{value:8,duration:8},{value:9,duration:8},{value:10,duration:8},{value:11,duration:8},{value:12,duration:8},{value:13,duration:8},{value:14,duration:8},{value:15,duration:8}],reslight_per:[{value:6,duration:8},{value:7,duration:8},{value:8,duration:8},{value:9,duration:8},{value:10,duration:8},{value:11,duration:8},{value:12,duration:8},{value:13,duration:8},{value:14,duration:8},{value:15,duration:8}],energy:[{value:24,duration:1},{value:26,duration:1},{value:28,duration:1},{value:30,duration:1},{value:32,duration:1},{value:34,duration:1},{value:36,duration:1},{value:38,duration:1},{value:40,duration:1},{value:42,duration:1}],cooldown:[{value:8,duration:1}]},reqs:{reqp:"w",reqw:"2h"}},{id:44,attrs:0,name:"Strażnik boskich mocy",desc:"Twój miecz powoduje odzyskiwanie energii wraz z każdym wykonanym ciosem krytycznym, a twoja tarcza otrzymuje większą szansę na blok.",stats:{engback:[{value:7,duration:1},{value:9,duration:1},{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1},{value:15,duration:1},{value:16,duration:1},{value:17,duration:1},{value:18,duration:1}],blok_per:[{value:1,duration:1},{value:1.5,duration:1},{value:2,duration:1},{value:2.5,duration:1},{value:3,duration:1},{value:3.5,duration:1},{value:4,duration:1},{value:4.5,duration:1},{value:5,duration:1},{value:5.5,duration:1}]},reqs:{reqp:"p"}},{id:45,attrs:0,name:"Splot odporności",desc:"Znajomość magii pozwala ci lepiej zrozumieć naturę żywiołu. Otrzymywane obrażenia magiczne zostają zmniejszone.",stats:{resfire:[{value:3,duration:1},{value:6,duration:1},{value:9,duration:1},{value:12,duration:1},{value:15,duration:1},{value:18,duration:1},{value:21,duration:1},{value:24,duration:1},{value:27,duration:1},{value:30,duration:1}],resfrost:[{value:1,duration:1},{value:2,duration:1},{value:3,duration:1},{value:4,duration:1},{value:5,duration:1},{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1}],reslight:[{value:2,duration:1},{value:4,duration:1},{value:6,duration:1},{value:8,duration:1},{value:10,duration:1},{value:12,duration:1},{value:14,duration:1},{value:16,duration:1},{value:18,duration:1},{value:20,duration:1}]},reqs:{reqp:"p"}},{id:46,attrs:0,name:"Stopiona skóra",desc:"Moc ognia uodparnia twoją skórę magmową ochroną, która potrafi zablokować nadciągające w twoją stronę pociski oraz zmniejsza zdolności przeciwnika do niszczenia twojej absorpcji.",stats:{arrowblock:[{value:1,duration:1},{value:1,duration:1},{value:1,duration:1},{value:1,duration:1},{value:2,duration:1},{value:2,duration:1},{value:2,duration:1},{value:2,duration:1},{value:3,duration:1},{value:3,duration:1}],redabdest_per:[{value:40,duration:1},{value:45,duration:1},{value:50,duration:1},{value:55,duration:1},{value:60,duration:1},{value:65,duration:1},{value:70,duration:1},{value:75,duration:1},{value:80,duration:1},{value:85,duration:1}],firebon:[{value:.05,duration:1},{value:.06,duration:1},{value:.06,duration:1},{value:.07,duration:1},{value:.07,duration:1},{value:.08,duration:1},{value:.08,duration:1},{value:.09,duration:1},{value:.09,duration:1},{value:.1,duration:1}]},reqs:{reqp:"m",reqw:"fire"}},{id:47,attrs:0,name:"Wytrwałość elementalisty",desc:"Liczne stoczone boje uodparniają cię na obrażenia od magii żywiołów.",stats:{resfire:[{value:12,duration:1},{value:14,duration:1},{value:16,duration:1},{value:18,duration:1},{value:20,duration:1},{value:22,duration:1},{value:24,duration:1},{value:26,duration:1},{value:28,duration:1},{value:30,duration:1}],firebon:[{value:.05,duration:1},{value:.06,duration:1},{value:.06,duration:1},{value:.07,duration:1},{value:.07,duration:1},{value:.08,duration:1},{value:.08,duration:1},{value:.09,duration:1},{value:.09,duration:1},{value:.1,duration:1}],resfrost:[{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1},{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1},{value:15,duration:1}],frostbon:[{value:.05,duration:1},{value:.06,duration:1},{value:.06,duration:1},{value:.07,duration:1},{value:.07,duration:1},{value:.08,duration:1},{value:.08,duration:1},{value:.09,duration:1},{value:.09,duration:1},{value:.1,duration:1}],reslight:[{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1},{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1},{value:15,duration:1}],lightbon:[{value:.05,duration:1},{value:.06,duration:1},{value:.06,duration:1},{value:.07,duration:1},{value:.07,duration:1},{value:.08,duration:1},{value:.08,duration:1},{value:.09,duration:1},{value:.09,duration:1},{value:.1,duration:1}]},reqs:{reqp:"m"}},{id:49,attrs:0,name:"Wyładowanie energii",desc:"Koncentrujesz wysoki ładunek magiczny, który może eksplodować jeżeli otrzymasz obrażenia krytyczne.",stats:{contra:[{value:3,duration:1},{value:4,duration:1},{value:5,duration:1},{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1},{value:11,duration:1},{value:12,duration:1}],manabon:[{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1}],lightbon:[{value:.05,duration:1},{value:.06,duration:1},{value:.06,duration:1},{value:.07,duration:1},{value:.07,duration:1},{value:.08,duration:1},{value:.08,duration:1},{value:.09,duration:1},{value:.09,duration:1},{value:.1,duration:1}]},reqs:{reqp:"m",reqw:"light"}},{id:50,attrs:25,name:"Lodowa bariera",desc:"W wyniku zaklęcia tworzy się lodowa bariera, która utrzymuje się przez kilka tur. Każdy atakujący, który trafi postać z nałożoną magiczną barierą, zostaje spowolniony na 1 turę oraz otrzymuje od 6% do 14% obrażeń zwrotnych od własnej broni. Posiadacz ma również zwiększoną odporność na ogłuszenia. Spowolnienie nie łączy się z Płonącą barierą, Elektryczną barierą i Porażającą tarczą i Szadzią.",stats:{lightshield_per:[{value:6,duration:8},{value:7,duration:8},{value:8,duration:8},{value:9,duration:8},{value:10,duration:8},{value:11,duration:8},{value:12,duration:8},{value:13,duration:8},{value:14,duration:8},{value:15,duration:8}],active_redstun:[{value:30,duration:8}],"red-sa":[{value:8,duration:1}],mana:[{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1}],cooldown:[{value:8,duration:1}]},reqs:{reqp:"m",reqw:"frost"}},{id:53,attrs:25,name:"Elektryczna bariera",desc:"W wyniku zaklęcia tworzy się elektryczna bariera, która utrzymuje się przez kilka tur. Każdy atakujący, który trafi postać z nałożoną magiczną barierą, zostaje spowolniony na 1 turę oraz otrzymuje od 6% do 14% obrażeń zwrotnych od własnej broni. Posiadacz ma również zwiększony pancerz. Spowolnienie nie łączy się z Płonącą barierą, Lodową barierą i Porażającą tarczą i Szadzią.\n\n#Sprawność ruchowa przeciwnika zostaje zmniejszona, przez co na kilka tur maleje jego szansa na cios krytyczny i przebicie. Dodatkowo czas trwania rzucania czaru jest krótszy na jedną turę.\n#przebicie osłabiane jest o wartość x2",stats:{lightshield_per:[{value:6,duration:8},{value:7,duration:8},{value:8,duration:8},{value:9,duration:8},{value:10,duration:8},{value:11,duration:8},{value:12,duration:8},{value:13,duration:8},{value:14,duration:8},{value:15,duration:8}],ac_per:[{value:8,duration:8}],"red-sa":[{value:5,duration:1},{value:6,duration:1},{value:6,duration:1},{value:7,duration:1},{value:7,duration:1},{value:8,duration:1},{value:8,duration:1},{value:9,duration:1},{value:9,duration:1},{value:10,duration:1}],mana:[{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1}],cooldown:[{value:8,duration:1}]},reqs:{reqp:"m",reqw:"light"}},{id:54,attrs:0,name:"Apogeum",desc:"Widok przegrywającego przeciwnika sprawia, że wstępują w ciebie nowe siły. Szansa na trafienie krytyczne postaci wzrasta gdy przeciwnik posiada mniej niż 20% punktów życia. Umiejętności nie da się osłabić poprzez inne czary lub przewagę poziomową przeciwnika.\n\n#procent leczenia turowego przeciwników",stats:{lastcrit:[{value:6,duration:1},{value:8,duration:1},{value:10,duration:1},{value:12,duration:1},{value:14,duration:1},{value:16,duration:1},{value:18,duration:1},{value:20,duration:1},{value:22,duration:1},{value:24,duration:1}]},reqs:{reqp:"m"}},{id:55,attrs:25,name:"Płonąca bariera",desc:"W wyniku zaklęcia tworzy się płonąca bariera, która utrzymuje się przez kilka tur. Każdy atakujący, który trafi postać z nałożoną magiczną barierą, zostaje spowolniony na 1 turę oraz otrzymuje od 6% do 14% obrażeń zwrotnych od własnej broni. Posiadacz ma również zwiększoną odporność na truciznę. Spowolnienie nie łączy się z Lodową barierą, Elektryczną barierą i Porażającą tarczą i Szadzią.",stats:{lightshield_per:[{value:6,duration:8},{value:7,duration:8},{value:8,duration:8},{value:9,duration:8},{value:10,duration:8},{value:11,duration:8},{value:12,duration:8},{value:13,duration:8},{value:14,duration:8},{value:15,duration:8}],antidote:[{value:15,duration:8}],"red-sa":[{value:8,duration:1}],mana:[{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1}],cooldown:[{value:8,duration:1}]},reqs:{reqp:"m",reqw:"fire"}},{id:56,attrs:3,name:"Klątwa",desc:"Kombinacja czarów powoduje nałożenie na przeciwnika klątwy, redukującej obrażenia jego następnego ataku oraz szansę na przebicie pancerza na następne tury. Zaklęcie zwiększa twoje obrażenia magiczne. Wzmacniane są również dodatkowe obrażenia krytyczne. Umiejętność aktywuje się z atakiem.",stats:{perdmg:[{value:8,duration:3},{value:8.5,duration:3},{value:9,duration:3},{value:9.5,duration:3},{value:10,duration:3},{value:11,duration:3},{value:12,duration:3},{value:13,duration:3},{value:14,duration:3},{value:15,duration:3}],disturb_pierce:[{value:10,duration:3},{value:11,duration:3},{value:11,duration:3},{value:12,duration:3},{value:12,duration:3},{value:13,duration:3},{value:13,duration:3},{value:14,duration:3},{value:14,duration:3},{value:15,duration:3}],combo_lowdmg_enemy:[{value:8,duration:1}],"combo-max":[{value:4,duration:1}],mana:[{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1}],cooldown:[{value:5,duration:1}]},reqs:{reqp:"m"}},{id:58,attrs:3,name:"Lodowy pocisk",desc:"Wzmocnienie kryształu energii zimna w broni wzmacnia magiczne spowolnienie i powoduje obniżenie absorpcji przeciwnika. Lodowy pocisk ma szansę zamrozić celu czaru. Dodatkowe spowolnienie, jakie oferuje ta umiejętność, nie jest redukowane przez odporności.",stats:{slowfreeze_per:[{value:45,duration:2},{value:50,duration:2},{value:55,duration:2},{value:60,duration:2},{value:65,duration:2},{value:70,duration:2},{value:75,duration:2},{value:80,duration:2},{value:85,duration:2},{value:90,duration:2}],freeze:[{value:10,duration:1},{value:11,duration:1},{value:11,duration:1},{value:12,duration:1},{value:12,duration:1},{value:13,duration:1},{value:13,duration:1},{value:14,duration:1},{value:14,duration:1},{value:15,duration:1}],active_absorbdest_per:[{value:5,duration:1},{value:6,duration:1},{value:6,duration:1},{value:7,duration:1},{value:7,duration:1},{value:8,duration:1},{value:8,duration:1},{value:9,duration:1},{value:9,duration:1},{value:10,duration:1}],mana:[{value:23,duration:1},{value:26,duration:1},{value:29,duration:1},{value:32,duration:1},{value:35,duration:1},{value:38,duration:1},{value:41,duration:1},{value:44,duration:1},{value:47,duration:1},{value:50,duration:1}],"combo-skill":[{value:1,duration:1}],frostbon:[{value:.15,duration:1}]},reqs:{reqp:"m",reqw:"frost"}},{id:59,attrs:0,name:"Potęga ognia",desc:"Wyspecjalizowanie magii ognia prowadzi do zwiększenia twoich obrażeń krytycznych oraz wzmocnieniu bariery ochronnej, która wzmacnia twój pancerz oraz redukuje obrażenia od pocisków.",stats:{critmval_f:[{value:1,duration:1},{value:2,duration:1},{value:3,duration:1},{value:4,duration:1},{value:5,duration:1},{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1}],absagain_per:[{value:1.1,duration:1},{value:1.2,duration:1},{value:1.3,duration:1},{value:1.4,duration:1},{value:1.5,duration:1},{value:1.6,duration:1},{value:1.7,duration:1},{value:1.8,duration:1},{value:1.9,duration:1},{value:2,duration:1}],absorbd:[{value:15,duration:1},{value:16,duration:1},{value:16,duration:1},{value:17,duration:1},{value:17,duration:1},{value:18,duration:1},{value:18,duration:1},{value:19,duration:1},{value:19,duration:1},{value:20,duration:1}],ac:[{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1}],firebon:[{value:.05,duration:1},{value:.06,duration:1},{value:.06,duration:1},{value:.07,duration:1},{value:.07,duration:1},{value:.08,duration:1},{value:.08,duration:1},{value:.09,duration:1},{value:.09,duration:1},{value:.1,duration:1}]},reqs:{reqp:"m",reqw:"fire"}},{id:61,attrs:0,name:"Wrodzona szybkość",desc:"Opanowanie techniki zwinności, umożliwia zadawanie większej ilości ciosów w walce.",stats:{sa1:[{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1}]},reqs:{}},{id:62,attrs:0,name:"Zwinność",desc:"Twoje unikalne umiejętności pozwalają ci osiągnąć większa szybkość ataków z bonusów posiadanych przedmiotów.\n# bonus dt. tylko zakładanych przedmiotów, których SA jest mnożone o dany procent",stats:{"sa-clothes":[{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1},{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1},{value:15,duration:1}]},reqs:{reqp:"h"}},{id:64,attrs:0,name:"Przebijanie pancerza",desc:"Groty twoich strzał stają się ostrzejsze niż kiedykolwiek. Pozwala to na przebicie pancerza z jeszcze większą efektywnością.",stats:{pierce:[{value:5.5,duration:1},{value:6,duration:1},{value:6.5,duration:1},{value:7,duration:1},{value:7.5,duration:1},{value:8,duration:1},{value:8.5,duration:1},{value:9,duration:1},{value:9.5,duration:1},{value:10,duration:1}]},reqs:{reqp:"h",reqw:"dis"}},{id:65,attrs:0,name:"Krytyczne cięcie",desc:"Broń pomocnicza staje się przedłużeniem twojej dłoni, dzięki czemu trafiasz krytycznie znacznie częściej i mocniej.",stats:{"of-crit":[{value:1,duration:1},{value:2,duration:1},{value:3,duration:1},{value:4,duration:1},{value:4.5,duration:1},{value:5,duration:1},{value:5.5,duration:1},{value:6,duration:1},{value:6.5,duration:1},{value:7,duration:1}],"of-critval":[{value:5,duration:1},{value:10,duration:1},{value:15,duration:1},{value:20,duration:1},{value:25,duration:1},{value:30,duration:1},{value:35,duration:1},{value:40,duration:1},{value:45,duration:1},{value:50,duration:1}],"of-str":[{value:.15,duration:1},{value:.16,duration:1},{value:.16,duration:1},{value:.17,duration:1},{value:.17,duration:1},{value:.18,duration:1},{value:.18,duration:1},{value:.19,duration:1},{value:.19,duration:1},{value:.2,duration:1}]},reqs:{reqp:"b",reqw:"h"}},{id:66,attrs:0,name:"Bezlitosny arsenał",desc:"Potrafisz posługiwać się każdym typem ostrza, co zwiększa szansę na zadanie głębokiej, niezależnie w której ręce dzierżysz broń. Głębokie rany zaaplikowane przez broń główną zadają przeciwnikowi jeszcze więcej obrażeń.",stats:{woundchance:[{value:1,duration:1},{value:1,duration:1},{value:1,duration:1},{value:2,duration:1},{value:2,duration:1},{value:2,duration:1},{value:3,duration:1},{value:3,duration:1},{value:3,duration:1},{value:4,duration:1}],wounddmgbon_perw:[{value:47,duration:1},{value:49,duration:1},{value:51,duration:1},{value:53,duration:1},{value:55,duration:1},{value:57,duration:1},{value:59,duration:1},{value:61,duration:1},{value:63,duration:1},{value:65,duration:1}]},reqs:{reqp:"b",reqw:"wound"}},{id:67,attrs:0,name:"Łatwy cel",desc:"Widząc słaniającego się na nogach przeciwnika, zadajesz mu większe obrażenia fizyczne, jeżeli jego ilość punktów życia spadła poniżej 20%.",stats:{vulture_perw:[{value:3,duration:1},{value:6,duration:1},{value:9,duration:1},{value:12,duration:1},{value:15,duration:1},{value:18,duration:1},{value:21,duration:1},{value:24,duration:1},{value:27,duration:1},{value:30,duration:1}]},reqs:{reqp:"h",reqw:"poison"}},{id:68,attrs:3,name:"Porażająca strzała",desc:"Za pomocą magii zaklinasz strzałę żywiołem błyskawic, który niszczy pancerz przeciwnika oraz aplikuje porażenie na kilka tur.",stats:{active_acdmg_per:[{value:.9,duration:1},{value:1,duration:1},{value:1.1,duration:1},{value:1.2,duration:1},{value:1.3,duration:1},{value:1.4,duration:1},{value:1.5,duration:1},{value:1.6,duration:1},{value:1.7,duration:1},{value:1.8,duration:1}],"dmg_evade_hpp-target_light":[{value:1.3,duration:3},{value:1.5,duration:3},{value:1.7,duration:3},{value:1.9,duration:3},{value:2.1,duration:3},{value:2.3,duration:3},{value:2.5,duration:3},{value:2.7,duration:3},{value:2.9,duration:3},{value:3.1,duration:3}],"combo-skill":[{value:1,duration:1}],mana:[{value:30,duration:1},{value:35,duration:1},{value:40,duration:1},{value:45,duration:1},{value:50,duration:1},{value:55,duration:1},{value:60,duration:1},{value:65,duration:1},{value:70,duration:1},{value:75,duration:1}],doublecastcost_per:[{value:100,duration:1}],lightbon:[{value:.3,duration:1}]},reqs:{reqp:"t",reqw:"light,dis"}},{id:69,attrs:9,name:"Chwila skupienia",desc:"Chwila silnego skupienia pozwalająca przywrócić część punktów many. Każde kolejne użycie jest 10% słabsze od poprzedniego.",stats:{manarestore_per:[{value:24,duration:1},{value:28,duration:1},{value:32,duration:1},{value:36,duration:1},{value:40,duration:1},{value:44,duration:1},{value:48,duration:1},{value:52,duration:1},{value:56,duration:1},{value:60,duration:1}]},reqs:{reqp:"m"}},{id:70,attrs:3,name:"Porażenie",desc:"Czar porażenia pozwala lepiej kontrolować obrażenia broni zaklętej żywiołem błyskawic.",stats:{"dmg_evade_hpp-target_light":[{value:1.8,duration:3},{value:1.9,duration:3},{value:2,duration:3},{value:2.1,duration:3},{value:2.2,duration:3},{value:2.3,duration:3},{value:2.4,duration:3},{value:2.5,duration:3},{value:2.6,duration:3},{value:2.7,duration:3}],active_acdmg_per:[{value:2.1,duration:1},{value:2.2,duration:1},{value:2.3,duration:1},{value:2.4,duration:1},{value:2.5,duration:1},{value:2.6,duration:1},{value:2.7,duration:1},{value:2.8,duration:1},{value:2.9,duration:1},{value:3,duration:1}],"combo-skill":[{value:1,duration:1}],active_add_light_cumulaction:[{value:1,duration:1}],mana:[{value:25,duration:1},{value:28,duration:1},{value:31,duration:1},{value:34,duration:1},{value:37,duration:1},{value:40,duration:1},{value:43,duration:1},{value:46,duration:1},{value:49,duration:1},{value:52,duration:1}],doublecastcost_per:[{value:100,duration:1}],lightbon:[{value:.15,duration:1}]},reqs:{reqp:"m",reqw:"light"}},{id:71,attrs:0,name:"Wzmocnienie wigoru",desc:"Sprawność w działaniu pozwala ci zwiększyć ilość energii i przywracać co turę jej część.",stats:{energybon:[{value:24,duration:1},{value:28,duration:1},{value:32,duration:1},{value:36,duration:1},{value:40,duration:1},{value:44,duration:1},{value:48,duration:1},{value:52,duration:1},{value:56,duration:1},{value:60,duration:1}],energygain:[{value:2,duration:1},{value:3,duration:1},{value:3,duration:1},{value:4,duration:1},{value:4,duration:1},{value:5,duration:1},{value:5,duration:1},{value:6,duration:1},{value:6,duration:1},{value:7,duration:1}]},reqs:{reqp:"h"}},{id:72,attrs:0,name:"Okaleczenie",desc:"Umiejętność odczytywania ruchów przeciwnika sprawia, że rośnie szansa na zadanie mu głębokich obrażeń o jeszcze większej sile.",stats:{woundchance:[{value:15,duration:1},{value:16,duration:1},{value:16,duration:1},{value:17,duration:1},{value:17,duration:1},{value:18,duration:1},{value:18,duration:1},{value:19,duration:1},{value:19,duration:1},{value:20,duration:1}],wounddmgbon_perw:[{value:32,duration:1},{value:34,duration:1},{value:36,duration:1},{value:38,duration:1},{value:40,duration:1},{value:42,duration:1},{value:44,duration:1},{value:46,duration:1},{value:48,duration:1},{value:50,duration:1}]},reqs:{reqp:"w",reqw:"wound"}},{id:73,attrs:9,name:"Przemożenie zmęczenia",desc:"Hart ducha pozwala ci w krótkim czasie odzyskać część utraconej energii. Każde kolejne użycie jest 10% słabsze od poprzedniego.",stats:{energyrestore_per:[{value:23,duration:1},{value:26,duration:1},{value:29,duration:1},{value:32,duration:1},{value:35,duration:1},{value:38,duration:1},{value:41,duration:1},{value:44,duration:1},{value:47,duration:1},{value:50,duration:1}]},reqs:{reqp:"w"}},{id:75,attrs:0,name:"Wilczy instynkt",desc:"W obawie przed utratą życia wzrasta szansa na wykonanie uniku.\n\n#adrenalin_evade_threshold_per to próg od jakiego działa adrenalina",stats:{adrenalin_evade_per:[{value:25,duration:1},{value:30,duration:1},{value:35,duration:1},{value:40,duration:1},{value:45,duration:1},{value:50,duration:1},{value:55,duration:1},{value:60,duration:1},{value:65,duration:1},{value:70,duration:1}],adrenalin_evade_threshold_per:[{value:30,duration:1}]},reqs:{reqp:"h"}},{id:76,attrs:25,name:"Aura ochrony",desc:"Boska energia wokół ciebie zwiększa na kilka tur obronę magiczną twoich kompanów. Sam uzyskujesz z niej tylko połowę mocy.",stats:{"aura-ac_per":[{value:11,duration:8},{value:12,duration:8},{value:13,duration:8},{value:14,duration:8},{value:15,duration:8},{value:16,duration:8},{value:17,duration:8},{value:18,duration:8},{value:19,duration:8},{value:20,duration:8}],"aura-resall":[{value:6,duration:8},{value:7,duration:8},{value:8,duration:8},{value:9,duration:8},{value:10,duration:8},{value:11,duration:8},{value:12,duration:8},{value:13,duration:8},{value:14,duration:8},{value:15,duration:8}],mana:[{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1}],cooldown:[{value:8,duration:1}]},reqs:{reqp:"p"}},{id:77,attrs:0,name:"Płonąca przychylność",desc:"Błogosławisz swoją broń, która zapewnia dodatkową penetrację odporności, manę i obrażenia krytyczne.",stats:{critmval_f:[{value:1,duration:1},{value:2,duration:1},{value:3,duration:1},{value:4,duration:1},{value:5,duration:1},{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1}],manabon:[{value:10,duration:1},{value:20,duration:1},{value:30,duration:1},{value:40,duration:1},{value:50,duration:1},{value:60,duration:1},{value:70,duration:1},{value:80,duration:1},{value:90,duration:1},{value:100,duration:1}],resdmg:[{value:1,duration:1}]},reqs:{reqp:"p",reqw:"fire"}},{id:78,attrs:25,name:"Leczenie ran",desc:"Skupienie magicznej esencji pozwala ci na leczenie własnych ran lub ran wybranego sojusznika. Każde kolejne uleczenie jest słabsze, malejąc o 25% wartości początkowej.",stats:{heal_per:[{value:23,duration:1},{value:26,duration:1},{value:29,duration:1},{value:32,duration:1},{value:35,duration:1},{value:38,duration:1},{value:41,duration:1},{value:44,duration:1},{value:47,duration:1},{value:50,duration:1}],mana:[{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1}],cooldown:[{value:8,duration:1}]},reqs:{reqp:"m"}},{id:79,attrs:25,name:"Zdrowa atmosfera",desc:"Skupienie many pod postacią życiodajnej energii leczącej wszystkich kompanów w drużynie. Każde kolejne uleczenie jest słabsze malejąc o 25% wartości początkowej. Użycie umiejętności podczas samotnej walki sprawia, że jest ona o połowę słabsza.",stats:{healall_per:[{value:12,duration:1},{value:14,duration:1},{value:16,duration:1},{value:18,duration:1},{value:20,duration:1},{value:22,duration:1},{value:24,duration:1},{value:26,duration:1},{value:28,duration:1},{value:30,duration:1}],mana:[{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1}]},reqs:{reqp:"m"}},{id:81,attrs:9,name:"Bandażowanie ran",desc:"Leczysz samego siebie poprzez zabandażowanie ran. Przez chwilę uodparnia cię to na działanie efektów obezwładnienia. Każde kolejne uleczenie jest słabsze malejąc o 25% wartości początkowej.",stats:{bandage_per:[{value:16,duration:1},{value:17,duration:1},{value:18,duration:1},{value:19,duration:1},{value:20,duration:1},{value:21,duration:1},{value:22,duration:1},{value:23,duration:1},{value:24,duration:1},{value:25,duration:1}],active_redstun:[{value:12,duration:2},{value:14,duration:2},{value:16,duration:2},{value:18,duration:2},{value:20,duration:2},{value:22,duration:2},{value:24,duration:2},{value:26,duration:2},{value:28,duration:2},{value:30,duration:2}],cooldown:[{value:6,duration:1}],energy:[{value:40,duration:1},{value:42,duration:1},{value:44,duration:1},{value:46,duration:1},{value:48,duration:1},{value:50,duration:1},{value:52,duration:1},{value:54,duration:1},{value:56,duration:1},{value:58,duration:1}]},reqs:{reqp:"h"}},{id:82,attrs:7,name:"Trujące pchnięcie",desc:"Wiedza o różnych rodzajach toksyn, pozwala zwiększyć obrażenia zadawane przez truciznę oraz osłabić siłę ciosu przeciwnika w następnej turze. Wzmocniona trucizna działa przez 5 tur. Efekt aplikuje się po trafieniu przeciwnika.",stats:{"poisonbon_poison-perw":[{value:90,duration:1},{value:95,duration:1},{value:100,duration:1},{value:105,duration:1},{value:110,duration:1},{value:115,duration:1},{value:120,duration:1},{value:125,duration:1},{value:130,duration:1},{value:135,duration:1}],sa_per:[{value:16,duration:1},{value:17,duration:1},{value:18,duration:1},{value:19,duration:1},{value:20,duration:1},{value:21,duration:1},{value:22,duration:1},{value:23,duration:1},{value:24,duration:1},{value:25,duration:1}],lowdmg_enemy:[{value:3,duration:1},{value:3,duration:1},{value:3,duration:1},{value:4,duration:1},{value:4,duration:1},{value:4,duration:1},{value:5,duration:1},{value:5,duration:1},{value:5,duration:1},{value:5,duration:1}],"combo-skill":[{value:1,duration:1}],energy:[{value:19,duration:1},{value:20,duration:1},{value:21,duration:1},{value:22,duration:1},{value:23,duration:1},{value:25,duration:1},{value:27,duration:1},{value:29,duration:1},{value:31,duration:1},{value:33,duration:1}]},reqs:{reqp:"b",reqw:"poison"}},{id:84,attrs:0,name:"Przenikliwa rana",desc:"Odpowiednie przygotowanie pozwala zwiększyć twoją skuteczność w aplikowaniu głębokich ran oraz zwiększa ich obrażenia jeżeli zostały zaaplikowane bronią pomocniczą.",stats:{"of-wounddmgbon_perw":[{value:74,duration:1},{value:78,duration:1},{value:82,duration:1},{value:86,duration:1},{value:90,duration:1},{value:94,duration:1},{value:98,duration:1},{value:102,duration:1},{value:106,duration:1},{value:110,duration:1}],woundchance:[{value:5,duration:1}]},reqs:{reqp:"b",reqw:"wound"}},{id:85,attrs:3,name:"Błyskawiczny strzał",desc:"Nie zważając na włożony w to wysiłek, natychmiast wystrzeliwujesz strzałę w swoich wrogów, której bardzo trudno uniknąć. Jeżeli wykonałeś kombinację, przywracasz sobie część energii.",stats:{"red-sa":[{value:16,duration:1},{value:17,duration:1},{value:18,duration:1},{value:19,duration:1},{value:20,duration:1},{value:21,duration:1},{value:22,duration:1},{value:23,duration:1},{value:24,duration:1},{value:25,duration:1}],active_decevade_per:[{value:100,duration:1}],combo_energyrestore_per:[{value:5,duration:1}],"combo-max":[{value:3,duration:1}],cooldown:[{value:5,duration:1}]},reqs:{reqp:"h",reqw:"dis"}},{id:86,attrs:7,name:"Pchnięcie mrozu",desc:"Po uderzeniu bronią mrozu, spowalniasz przeciwnika i masz szansę na to, żeby go zamrozić. Zaklęta broń dodatkowo kruszy absorpcję przeciwnika. Dodatkowe spowolnienie, jakie oferuje ta umiejętność, nie jest redukowane przez odporności.",stats:{slowfreeze_per:[{value:80,duration:2},{value:85,duration:2},{value:90,duration:2},{value:95,duration:2},{value:100,duration:2},{value:105,duration:2},{value:110,duration:2},{value:115,duration:2},{value:120,duration:2},{value:125,duration:2}],freeze:[{value:10,duration:1},{value:11,duration:1},{value:11,duration:1},{value:12,duration:1},{value:12,duration:1},{value:13,duration:1},{value:13,duration:1},{value:14,duration:1},{value:14,duration:1},{value:15,duration:1}],active_absorbdest_per:[{value:5,duration:1},{value:6,duration:1},{value:6,duration:1},{value:7,duration:1},{value:7,duration:1},{value:8,duration:1},{value:8,duration:1},{value:9,duration:1},{value:9,duration:1},{value:10,duration:1}],"combo-skill":[{value:1,duration:1}],mana:[{value:22,duration:1},{value:24,duration:1},{value:26,duration:1},{value:28,duration:1},{value:30,duration:1},{value:32,duration:1},{value:34,duration:1},{value:36,duration:1},{value:38,duration:1},{value:40,duration:1}],frostbon:[{value:.3,duration:1}]},reqs:{reqp:"p",reqw:"frost"}},{id:87,attrs:0,name:"Jadowy grot",desc:"Uderzenie w punkt witalny przeciwnika zmniejsza jego odporność na truciznę oraz ma 25% szansy na osłabienie najbliższego leczenia turowego przeciwnika.",stats:{critpoison_per:[{value:25,duration:1},{value:30,duration:1},{value:35,duration:1},{value:40,duration:1},{value:45,duration:1},{value:50,duration:1},{value:55,duration:1},{value:60,duration:1},{value:65,duration:1},{value:70,duration:1}],actdmg:[{value:1,duration:1}]},reqs:{reqp:"h",reqw:"dis,poison"}},{id:88,attrs:0,name:"Szybka strzała",desc:"Potrafisz wykonywać szybką strzałę, która skraca czas wykonywania twojej tury o 75%.",stats:{fastarrow:[{value:5.5,duration:1},{value:6,duration:1},{value:6.5,duration:1},{value:7,duration:1},{value:7.5,duration:1},{value:8,duration:1},{value:8.5,duration:1},{value:9,duration:1},{value:9.5,duration:1},{value:10,duration:1}]},reqs:{reqp:"h"}},{id:89,attrs:25,name:"Podwójny dech",desc:"Pozwala na zwiększenie szybkości całej drużyny na kilka tur. Sam uzyskujesz tylko połowę mocy.",stats:{"aura-sa_per":[{value:11,duration:8},{value:12,duration:8},{value:13,duration:8},{value:14,duration:8},{value:15,duration:8},{value:16,duration:8},{value:17,duration:8},{value:18,duration:8},{value:19,duration:8},{value:20,duration:8}],mana:[{value:30,duration:1},{value:35,duration:1},{value:40,duration:1},{value:45,duration:1},{value:50,duration:1},{value:55,duration:1},{value:60,duration:1},{value:65,duration:1},{value:70,duration:1},{value:75,duration:1}],cooldown:[{value:6,duration:1}]},reqs:{reqp:"t"}},{id:90,attrs:0,name:"Wzmocnienie absorpcji",desc:"Pozwala na zwiększenie absorpcji z posiadanych przedmiotów oraz odnowę jej zasobów przy każdym celnym ataku.",stats:{absorb_per:[{value:10,duration:1},{value:20,duration:1},{value:30,duration:1},{value:40,duration:1},{value:50,duration:1},{value:60,duration:1},{value:70,duration:1},{value:80,duration:1},{value:90,duration:1},{value:100,duration:1}],absorbm_per:[{value:30,duration:1},{value:35,duration:1},{value:40,duration:1},{value:45,duration:1},{value:50,duration:1},{value:55,duration:1},{value:60,duration:1},{value:65,duration:1},{value:70,duration:1},{value:75,duration:1}],absagain_per:[{value:2,duration:1},{value:2,duration:1},{value:3,duration:1},{value:3,duration:1},{value:4,duration:1},{value:4,duration:1},{value:5,duration:1},{value:5,duration:1},{value:6,duration:1},{value:6,duration:1}]},reqs:{reqp:"t"}},{id:92,attrs:9,name:"Tarcza słońca",desc:"Twoja tarcza emanuje świętą energią, która zwiększa obronę, szansę na cios krytyczny oraz przywracane życie przez 5 tur. Co każdą turę dodatkowy pancerz oraz przywracane życie maleją o 20%.",stats:{sunshield_per:[{value:30,duration:5},{value:32,duration:5},{value:34,duration:5},{value:36,duration:5},{value:38,duration:5},{value:40,duration:5},{value:42,duration:5},{value:44,duration:5},{value:46,duration:5},{value:48,duration:5}],active_crit:[{value:10,duration:5}],mana:[{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1}],"red-sa":[{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1},{value:15,duration:1},{value:16,duration:1},{value:17,duration:1},{value:18,duration:1},{value:19,duration:1},{value:20,duration:1}],cooldown:[{value:16,duration:1}]},reqs:{reqp:"p"}},{id:94,attrs:0,name:"Potrójne uderzenie",desc:"Ogromna zręczność w używaniu broni głównej, pozwala uderzyć nią dwa razy podczas jednej tury. Bonusy nie są brane pod uwagę.",stats:{"of-thirdatt":[{value:4,duration:1},{value:6,duration:1},{value:8,duration:1},{value:10,duration:1},{value:12,duration:1},{value:14,duration:1},{value:16,duration:1},{value:18,duration:1},{value:19,duration:1},{value:20,duration:1}],"of-str":[{value:.2,duration:1}]},reqs:{reqp:"b",reqw:"h"}},{id:95,attrs:3,name:"Strzała z niespodzianką",desc:"Używanie głównych umiejętności danego żywiołu wzmacnia efekt strzały z niespodzianką, która w zależności od zebranych punktów kombinacji osłabia atak przeciwnika. Osłabienie nie łączy się z Emanującą strzałą.",stats:{perdmg:[{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1},{value:15,duration:1},{value:16,duration:1},{value:17,duration:1},{value:18,duration:1},{value:19,duration:1},{value:20,duration:1}],combo_lowdmg_enemy:[{value:10,duration:1}],"combo-max":[{value:3,duration:1}],mana:[{value:12,duration:1},{value:14,duration:1},{value:16,duration:1},{value:18,duration:1},{value:20,duration:1},{value:22,duration:1},{value:24,duration:1},{value:26,duration:1},{value:28,duration:1},{value:30,duration:1}],cooldown:[{value:3,duration:1}]},reqs:{reqp:"t"}},{id:96,attrs:3,name:"Wyniszczające rany",desc:"Wiedza o technice zadawania głębokich ran pozwala ci łatwiej aplikować ich pierwszą kumulację oraz dodatkowo ranić przeciwnika nieuchronnymi obrażeniami zależnymi od jego maksymalnego zdrowia.",stats:{active_wound_per:[{value:44,duration:1},{value:48,duration:1},{value:52,duration:1},{value:56,duration:1},{value:60,duration:1},{value:64,duration:1},{value:68,duration:1},{value:72,duration:1},{value:76,duration:1},{value:80,duration:1}],"combo_dmg_hpp-target":[{value:2.1,duration:1},{value:2.2,duration:1},{value:2.3,duration:1},{value:2.4,duration:1},{value:2.5,duration:1},{value:2.6,duration:1},{value:2.7,duration:1},{value:2.8,duration:1},{value:2.9,duration:1},{value:3,duration:1}],"combo-max":[{value:3,duration:1}],cooldown:[{value:5,duration:1}],energy:[{value:26,duration:1},{value:28,duration:1},{value:30,duration:1},{value:32,duration:1},{value:34,duration:1},{value:36,duration:1},{value:38,duration:1},{value:40,duration:1},{value:42,duration:1},{value:44,duration:1}]},reqs:{reqp:"h",reqw:"wound"}},{id:97,attrs:3,name:"Podwójny strzał",desc:"Wystrzeliwujesz dwie strzały, jednak ich siła ciosu jest mniejsza.",stats:{energy:[{value:23,duration:1},{value:24,duration:1},{value:25,duration:1},{value:26,duration:1},{value:27,duration:1},{value:28,duration:1},{value:29,duration:1},{value:30,duration:1},{value:31,duration:1},{value:32,duration:1}],lowdmg_self:[{value:25,duration:1},{value:24,duration:1},{value:23,duration:1},{value:22,duration:1},{value:21,duration:1},{value:20,duration:1},{value:18,duration:1},{value:16,duration:1},{value:14,duration:1},{value:12,duration:1}],add_attacks:[{value:1,duration:1}],"combo-skill":[{value:1,duration:1}],cooldown:[{value:3,duration:1}],agi:[{value:.2,duration:1}]},reqs:{reqp:"h",reqw:"dis"}},{id:98,attrs:0,name:"Bolesne uderzenie",desc:"Kiedy strzała trafi w czuły punkt przeciwnika powodując uderzenie krytyczne, następny cios przeciwnika będzie wolniejszy.\n# critslow=3 oznacza SA-0.3, SA nie może spaść poniżej 1.0",stats:{critslow_per:[{value:1,duration:1},{value:1,duration:1},{value:2,duration:1},{value:2,duration:1},{value:3,duration:1},{value:4,duration:1},{value:5,duration:1},{value:6,duration:1},{value:7,duration:1},{value:8,duration:1}],agi:[{value:.05,duration:1},{value:.06,duration:1},{value:.06,duration:1},{value:.07,duration:1},{value:.07,duration:1},{value:.08,duration:1},{value:.08,duration:1},{value:.09,duration:1},{value:.09,duration:1},{value:.1,duration:1}]},reqs:{reqp:"h",reqw:"dis"}},{id:99,attrs:7,name:"Gorące uderzenie",desc:"Błogosławieństwo Ermosa zaklina twoją broń żywiołem ognia, przez co zadaje ona dodatkowe obrażenia oraz zwiększa celność podczas tego ataku. Podmuch płomieni sprawia, że przeciwnik zostaje podpalony. Efektu podpalenia nie można uniknąć.",stats:{"adddmg_fire-perw":[{value:10,duration:1},{value:20,duration:1},{value:30,duration:1},{value:40,duration:1},{value:45,duration:1},{value:50,duration:1},{value:55,duration:1},{value:60,duration:1},{value:65,duration:1},{value:70,duration:1}],"dmg-target_fire-perw":[{value:32,duration:2},{value:34,duration:2},{value:36,duration:2},{value:38,duration:2},{value:40,duration:2},{value:42,duration:2},{value:44,duration:2},{value:46,duration:2},{value:48,duration:2},{value:50,duration:2}],active_decevade_per:[{value:10,duration:1}],"combo-skill":[{value:1,duration:1}],mana:[{value:30,duration:1},{value:36,duration:1},{value:42,duration:1},{value:48,duration:1},{value:54,duration:1},{value:61,duration:1},{value:68,duration:1},{value:75,duration:1},{value:82,duration:1},{value:89,duration:1}],doublecastcost_per:[{value:100,duration:1},{value:90,duration:1},{value:80,duration:1},{value:70,duration:1},{value:60,duration:1},{value:50,duration:1},{value:40,duration:1},{value:30,duration:1},{value:20,duration:1},{value:10,duration:1}],firebon:[{value:.3,duration:1}]},reqs:{reqp:"p",reqw:"fire"}},{id:100,attrs:4,name:"Riposta",desc:"Potrafisz parować oraz kontrować sparowane ataki przeciwnika. Sparować można jedynie ciosy wykonane bronią białą.",stats:{parry:[{value:3.5,duration:1},{value:4,duration:1},{value:4.5,duration:1},{value:5,duration:1},{value:5.5,duration:1},{value:6,duration:1},{value:6.5,duration:1},{value:7,duration:1},{value:7.5,duration:1},{value:8,duration:1}],pcontra:[{value:28,duration:1},{value:36,duration:1},{value:44,duration:1},{value:52,duration:1},{value:60,duration:1},{value:68,duration:1},{value:76,duration:1},{value:84,duration:1},{value:92,duration:1},{value:100,duration:1}]},reqs:{reqp:"b",reqw:"1h"}},{id:101,attrs:0,name:"Magiczna osłona",desc:"Magiczny pancerz staje się trudniejszy w penetracji.",stats:{pierceb:[{value:2,duration:1},{value:4,duration:1},{value:6,duration:1},{value:8,duration:1},{value:10,duration:1},{value:12,duration:1},{value:14,duration:1},{value:16,duration:1},{value:18,duration:1},{value:20,duration:1}]},reqs:{reqp:"m"}},{id:102,attrs:1,name:"Śmierdzący ładunek",desc:"Rzucasz w przeciwnika taktycznym ładunkiem, przez co na kilka tur maleje jego szansa na cios krytyczny i przebicie. Przeciwnik staje się znacznie bardziej podatny na obrażenia, wobec czego ty oraz twoi sojusznicy atakujecie go z większą siłą. Dodatkowe obrażenia są nieuchronne.",stats:{stinkbomb_crit:[{value:6.5,duration:8},{value:7,duration:8},{value:7.5,duration:8},{value:8,duration:8},{value:8.5,duration:8},{value:9,duration:8},{value:9.5,duration:8},{value:10,duration:8},{value:10.5,duration:8},{value:11,duration:8}],stinkbomb_pierce:[{value:6.5,duration:8},{value:7,duration:8},{value:7.5,duration:8},{value:8,duration:8},{value:8.5,duration:8},{value:9,duration:8},{value:9.5,duration:8},{value:10,duration:8},{value:10.5,duration:8},{value:11,duration:8}],taken_dmg_per:[{value:5,duration:8},{value:5,duration:8},{value:5,duration:8},{value:5,duration:8},{value:6,duration:8},{value:6,duration:8},{value:6,duration:8},{value:6,duration:8},{value:6,duration:8},{value:7,duration:8}],mana:[{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1}],cooldown:[{value:16,duration:1}]},reqs:{reqp:"t"}},{id:103,attrs:0,name:"Energetyzujący wstrząs",desc:"Twoja szansa na unik zwiększa się, gdy poziom życia spadnie poniżej progu adrenalinowego.\n\n#adrenalin_evade_threshold_per to próg od jakiego działa adrenalina",stats:{adrenalin_evade_per:[{value:33,duration:1},{value:36,duration:1},{value:39,duration:1},{value:42,duration:1},{value:45,duration:1},{value:48,duration:1},{value:51,duration:1},{value:54,duration:1},{value:57,duration:1},{value:60,duration:1}],adrenalin_evade_threshold_per:[{value:30,duration:1}],agi:[{value:.05,duration:1},{value:.06,duration:1},{value:.06,duration:1},{value:.07,duration:1},{value:.07,duration:1},{value:.08,duration:1},{value:.08,duration:1},{value:.09,duration:1},{value:.09,duration:1},{value:.1,duration:1}]},reqs:{reqp:"t"}},{id:105,attrs:3,name:"Zaklęty grot",desc:"Wystrzeliwane przez ciebie pociski zostają zaklęte magią, kierując się same w stronę przeciwnika przez co mają większą szansę na trafienie krytyczne.",stats:{active_crit:[{value:5,duration:1},{value:6,duration:1},{value:6,duration:1},{value:7,duration:1},{value:7,duration:1},{value:8,duration:1},{value:8,duration:1},{value:9,duration:1},{value:9,duration:1},{value:10,duration:1}],active_decevade_per:[{value:16,duration:1},{value:22,duration:1},{value:28,duration:1},{value:34,duration:1},{value:40,duration:1},{value:46,duration:1},{value:52,duration:1},{value:58,duration:1},{value:64,duration:1},{value:70,duration:1}],mana:[{value:13,duration:1},{value:15,duration:1},{value:17,duration:1},{value:19,duration:1},{value:21,duration:1},{value:23,duration:1},{value:25,duration:1},{value:27,duration:1},{value:29,duration:1},{value:31,duration:1}],cooldown:[{value:4,duration:1}]},reqs:{reqp:"t",reqw:"dis"}},{id:106,attrs:0,name:"Przetrwanie",desc:"Obrażenia wyprowadzane przez przeciwników stają się mniejsze.",stats:{dmg_from_npc_per:[{value:-5.5,duration:1},{value:-6,duration:1},{value:-6.5,duration:1},{value:-7,duration:1},{value:-7.5,duration:1},{value:-8,duration:1},{value:-8.5,duration:1},{value:-9,duration:1},{value:-9.5,duration:1},{value:-10,duration:1}],dmg_from_player_per:[{value:-1,duration:1}]},reqs:{}},{id:107,attrs:0,name:"Moc leczenia",desc:"Nauka o tworzeniu przedmiotów magicznych pozwala uzyskać większą moc przywracanego życia z twojego ekwipunku.",stats:{heal1_per:[{value:2,duration:1},{value:4,duration:1},{value:6,duration:1},{value:8,duration:1},{value:10,duration:1},{value:12,duration:1},{value:14,duration:1},{value:16,duration:1},{value:18,duration:1},{value:20,duration:1}]},reqs:{reqp:"m"}},{id:108,attrs:7,name:"Gniew bogów",desc:"Potrafisz kumulować siłę swojego ciosu poprzez blokowanie ataków przeciwnika. W zależności od ilości posiadanych punktów kombinacji potrafisz ściągnąć gniew bogów w stronę wroga, zadając im nieuchronne obrażenia oraz zmniejszając ich zdolność do blokowania ciosów.",stats:{"combo_dmg_hpp-target":[{value:1.6,duration:1},{value:1.7,duration:1},{value:1.8,duration:1},{value:1.9,duration:1},{value:2,duration:1},{value:2.2,duration:1},{value:2.4,duration:1},{value:2.6,duration:1},{value:2.8,duration:1},{value:3,duration:1}],sa_per:[{value:2,duration:1},{value:4,duration:1},{value:6,duration:1},{value:8,duration:1},{value:10,duration:1},{value:12,duration:1},{value:14,duration:1},{value:16,duration:1},{value:18,duration:1},{value:20,duration:1}],active_decblock_per:[{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1},{value:15,duration:1},{value:16,duration:1},{value:17,duration:1},{value:18,duration:1},{value:19,duration:1},{value:20,duration:1}],"combo-max":[{value:3,duration:1}],"combo-block":[{value:1,duration:1}],str1h:[{value:.1,duration:1}],energy:[{value:18,duration:1},{value:19,duration:1},{value:20,duration:1},{value:21,duration:1},{value:22,duration:1},{value:23,duration:1},{value:24,duration:1},{value:25,duration:1},{value:26,duration:1},{value:27,duration:1}],cooldown:[{value:2,duration:1}]},reqs:{reqp:"p",reqw:"sw"}},{id:109,attrs:4,name:"Bolesny uraz",desc:"Twoje ostrze ma szansę zranić przeciwnika obrażeniami o wartości 15% przyjętych przez niego obrażeń przez 3 tury.",stats:{injure:[{value:7,duration:1},{value:9,duration:1},{value:11,duration:1},{value:13,duration:1},{value:15,duration:1},{value:17,duration:1},{value:19,duration:1},{value:21,duration:1},{value:23,duration:1},{value:25,duration:1}]},reqs:{reqp:"w"}},{id:110,attrs:7,name:"Paraliżujący cios",desc:"Błyskawiczne uderzenie w konkretne miejsce na ciele przeciwnika obniża jego zdolności bojowe w postaci zadawanych obrażeń, ciosów krytycznych oraz przebić. Obniżenie szansy na cios krytyczny i przebicie nie wymaga celnego ataku.\n#przebicie to 2x wartość, zm. krytyka to 1x",stats:{disturb_crit:[{value:5,duration:3}],disturb_pierce:[{value:5,duration:3},{value:6,duration:3},{value:6,duration:3},{value:7,duration:3},{value:7,duration:3},{value:8,duration:3},{value:8,duration:3},{value:9,duration:3},{value:9,duration:3},{value:10,duration:3}],lowdmg_enemy:[{value:9,duration:3},{value:9,duration:3},{value:10,duration:3},{value:10,duration:3},{value:11,duration:3},{value:11,duration:3},{value:12,duration:3},{value:12,duration:3},{value:13,duration:3},{value:13,duration:3}],"red-sa":[{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1},{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1},{value:15,duration:1}],energy:[{value:25,duration:1},{value:27,duration:1},{value:29,duration:1},{value:31,duration:1},{value:33,duration:1},{value:35,duration:1},{value:37,duration:1},{value:39,duration:1},{value:41,duration:1},{value:43,duration:1}],cooldown:[{value:3,duration:1}]},reqs:{reqp:"w",reqw:"sw"}},{id:111,attrs:9,name:"Odetchnięcie",desc:"Poświęcasz chwilę na odzyskanie swoich zasobów energii. Każde kolejne użycie jest 10% słabsze od poprzedniego.",stats:{energyrestore_per:[{value:32,duration:1},{value:34,duration:1},{value:36,duration:1},{value:38,duration:1},{value:40,duration:1},{value:42,duration:1},{value:44,duration:1},{value:46,duration:1},{value:48,duration:1},{value:50,duration:1}]},reqs:{reqp:"b"}},{id:112,attrs:7,name:"Porażający cios",desc:"Używasz broni zaklętej żywiołem błyskawic, przez co niszczysz pancerz przeciwnika oraz porażasz go na kilka tur. Trafienie przeciwnika zmniejsza jego szansę na zablokowanie ataku.",stats:{active_acdmg_per:[{value:1.4,duration:1},{value:1.7,duration:1},{value:2,duration:1},{value:2.3,duration:1},{value:2.6,duration:1},{value:2.9,duration:1},{value:3.2,duration:1},{value:3.5,duration:1},{value:3.8,duration:1},{value:4.1,duration:1}],"dmg_evade_hpp-target_light":[{value:1.5,duration:3},{value:1.65,duration:3},{value:1.8,duration:3},{value:1.95,duration:3},{value:2.1,duration:3},{value:2.25,duration:3},{value:2.4,duration:3},{value:2.55,duration:3},{value:2.7,duration:3},{value:2.85,duration:3}],active_decblock_per:[{value:4,duration:1},{value:4,duration:1},{value:5,duration:1},{value:5,duration:1},{value:6,duration:1},{value:6,duration:1},{value:7,duration:1},{value:7,duration:1},{value:8,duration:1},{value:8,duration:1}],"combo-skill":[{value:1,duration:1}],active_add_light_cumulaction:[{value:1,duration:1}],mana:[{value:30,duration:1},{value:34,duration:1},{value:38,duration:1},{value:42,duration:1},{value:46,duration:1},{value:50,duration:1},{value:54,duration:1},{value:58,duration:1},{value:62,duration:1},{value:66,duration:1}],doublecastcost_per:[{value:100,duration:1},{value:90,duration:1},{value:80,duration:1},{value:70,duration:1},{value:60,duration:1},{value:50,duration:1},{value:40,duration:1},{value:30,duration:1},{value:20,duration:1},{value:10,duration:1}],lightbon:[{value:.3,duration:1}]},reqs:{reqp:"p",reqw:"light"}},{id:113,attrs:3,name:"Krytyczne wzmocnienie",desc:"Dzięki skupieniu się na celu, zwiększasz szanse na zadanie ciosu krytycznego.",stats:{active_crit:[{value:6,duration:2},{value:7,duration:2},{value:8,duration:2},{value:9,duration:2},{value:10,duration:2},{value:11,duration:2},{value:12,duration:2},{value:13,duration:2},{value:14,duration:2},{value:15,duration:2}],energy:[{value:16,duration:1},{value:18,duration:1},{value:20,duration:1},{value:23,duration:1},{value:26,duration:1},{value:29,duration:1},{value:33,duration:1},{value:37,duration:1},{value:41,duration:1},{value:45,duration:1}],"combo-crit":[{value:1,duration:1}],cooldown:[{value:2,duration:1}]},reqs:{reqp:"h",reqw:"dis"}},{id:119,attrs:0,name:"Trwałość mocy",desc:"Trwałość energii i many zostaje wzmożona, przez co zwiększa się jej odporność na zniszczenie.",stats:{reddest_per:[{value:2,duration:1},{value:4,duration:1},{value:6,duration:1},{value:8,duration:1},{value:10,duration:1},{value:12,duration:1},{value:14,duration:1},{value:16,duration:1},{value:18,duration:1},{value:20,duration:1}],dmg_from_player_per:[{value:-3,duration:1}]},reqs:{}},{id:120,attrs:0,name:"Wzmocniony pancerz",desc:"Nauka płatnerstwa pozwala udoskonalić swój pancerz, dzięki czemu staje się on bardziej odporny na zniszczenie.",stats:{redacdmg_per:[{value:-3,duration:1},{value:-6,duration:1},{value:-9,duration:1},{value:-12,duration:1},{value:-15,duration:1},{value:-18,duration:1},{value:-21,duration:1},{value:-24,duration:1},{value:-27,duration:1},{value:-30,duration:1}],dmg_from_player_per:[{value:-2,duration:1}]},reqs:{}},{id:123,attrs:1,name:"Szadź",desc:"Wykonujesz zaklęcie przyzwania magicznego mrozu, który spowalnia twoich przeciwników.\n#obniżanie % bazowego SA każdego z przeciwników",stats:{allslow_per:[{value:9.5,duration:8},{value:10,duration:8},{value:10.5,duration:8},{value:11,duration:8},{value:11.5,duration:8},{value:12,duration:8},{value:12.5,duration:8},{value:13,duration:8},{value:13.5,duration:8},{value:14,duration:8}],mana:[{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1}]},reqs:{reqp:"m"}},{id:125,attrs:0,name:"Krytyczne przyspieszenie",desc:"Trafienie krytyczne pozwala pokonać swoje ograniczenia, przez co masz 25% szans na przyspieszenie ruchów na 3 tury.",stats:{critsa_per:[{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1},{value:15,duration:1},{value:16,duration:1},{value:17,duration:1},{value:18,duration:1},{value:19,duration:1},{value:20,duration:1}],"of-str":[{value:.1,duration:1}]},reqs:{reqp:"b",reqw:"h"}},{id:127,attrs:7,name:"Wirujące ostrze",desc:'Rozpoczynasz wirujący taniec ostrzy, podczas którego wykonujesz atak na przeciwnika oraz ranisz do 3 losowych przeciwników w obrębie linii atakowanego i atakującego. Pasywnie, twoje ataki podstawowe mają szansę na zranienie stojących przy sobie przeciwników jednym ciosem. Dodatkowo potwory zadają przeciw tobie zmniejszone obrażenia.\n\n#dotyczy linii na której stoi gracz oraz na której stoi atakowany; działa na wybranym przeciwniku oraz dwóch innych losowych; UM jest podobna jak u wojownika "Szeroki zamach" z tym, że tutaj będzie aktywna i kosztować energię dotyczy linii na której stoi gracz oraz na której stoi atakowany, udana akcja to atak z siłą 90, 80 i 70% na losowo wybrane osoby',stats:{"dmg-swing_absolute-perw":[{value:72,duration:1},{value:74,duration:1},{value:76,duration:1},{value:78,duration:1},{value:80,duration:1},{value:82,duration:1},{value:84,duration:1},{value:86,duration:1},{value:88,duration:1},{value:90,duration:1}],swing:[{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1},{value:15,duration:1},{value:16,duration:1},{value:17,duration:1},{value:18,duration:1},{value:19,duration:1},{value:20,duration:1}],dmg_from_npc_per:[{value:-1,duration:1},{value:-2,duration:1},{value:-3,duration:1},{value:-4,duration:1},{value:-5,duration:1},{value:-6,duration:1},{value:-7,duration:1},{value:-8,duration:1},{value:-9,duration:1},{value:-10,duration:1}],energy:[{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1},{value:15,duration:1},{value:16,duration:1},{value:17,duration:1},{value:18,duration:1},{value:19,duration:1},{value:20,duration:1}],cooldown:[{value:2,duration:1}]},reqs:{reqp:"b",reqw:"1h"}},{id:129,attrs:7,name:"Podstępne uderzenie",desc:"Wykonanie prawidłowej kombinacji powoduje zadanie dodatkowych nieuchronnych obrażeń. Umiejętność ułatwia aplikację pierwszej kumulacji głębokiej rany, a wytrenowanie jej w stopniu mistrzowskim sprawia, że chybienie nią będzie niemożliwe.",stats:{energy:[{value:23,duration:1},{value:26,duration:1},{value:29,duration:1},{value:32,duration:1},{value:35,duration:1},{value:38,duration:1},{value:41,duration:1},{value:44,duration:1},{value:47,duration:1},{value:50,duration:1}],cooldown:[{value:4,duration:1}],"combo-max":[{value:3,duration:1}],active_decevade_per:[{value:0,duration:1},{value:0,duration:1},{value:0,duration:1},{value:0,duration:1},{value:0,duration:1},{value:0,duration:1},{value:0,duration:1},{value:0,duration:1},{value:0,duration:1},{value:100,duration:1}],"combo_dmg_hpp-target":[{value:2.4,duration:1},{value:2.6,duration:1},{value:2.8,duration:1},{value:3,duration:1},{value:3.2,duration:1},{value:3.4,duration:1},{value:3.6,duration:1},{value:3.8,duration:1},{value:4,duration:1},{value:4.2,duration:1}],active_wound_per:[{value:44,duration:1},{value:48,duration:1},{value:52,duration:1},{value:56,duration:1},{value:60,duration:1},{value:64,duration:1},{value:68,duration:1},{value:72,duration:1},{value:76,duration:1},{value:80,duration:1}]},reqs:{reqp:"b",reqw:"wound"}},{id:130,attrs:7,name:"Szarża",desc:"Dokonujesz widowiskowej szarży zwiększając swoją szybkość podczas kilku następnych ataków.",stats:{sa2_per:[{value:9.5,duration:8},{value:10,duration:8},{value:10.5,duration:8},{value:11,duration:8},{value:11.5,duration:8},{value:12,duration:8},{value:12.5,duration:8},{value:13,duration:8},{value:13.5,duration:8},{value:14,duration:8}],cooldown:[{value:8,duration:1}],energy:[{value:null,duration:1}]},reqs:{reqp:"w"}},{id:131,attrs:0,name:"Determinacja",desc:"Szybka nauka pozwala ci zgłębić znacznie wiele dziedzin, dzięki czemu poznajesz w jaki sposób wrogowie mogą wyrządzać ci szkodę przy użyciu trucizn i głębokich ran.",stats:{act:[{value:8,duration:1},{value:11,duration:1},{value:14,duration:1},{value:17,duration:1},{value:20,duration:1},{value:23,duration:1},{value:26,duration:1},{value:29,duration:1},{value:32,duration:1},{value:35,duration:1}],woundred:[{value:12,duration:1},{value:14,duration:1},{value:16,duration:1},{value:18,duration:1},{value:20,duration:1},{value:22,duration:1},{value:24,duration:1},{value:26,duration:1},{value:28,duration:1},{value:30,duration:1}]},reqs:{reqp:"m"}},{id:166,attrs:0,name:"Osłabienie",desc:"Ledwie wyczuwalna fala magicznego zaburzenia zakłóca przepływ przywracania zdrowia przeciwników.",stats:{"heal_per-enemies":[{value:-6,duration:1},{value:-7,duration:1},{value:-8,duration:1},{value:-9,duration:1},{value:-10,duration:1},{value:-11,duration:1},{value:-12,duration:1},{value:-13,duration:1},{value:-14,duration:1},{value:-15,duration:1}]},reqs:{reqp:"m"}},{id:167,attrs:0,name:"Spowalniające uderzenie",desc:"Twoje uderzenia krytyczne spowalniają kolejny atak przeciwnika.",stats:{critslow_per:[{value:1,duration:1},{value:2,duration:1},{value:3,duration:1},{value:4,duration:1},{value:5,duration:1},{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1}]},reqs:{reqp:"m"}},{id:168,attrs:0,name:"Cios krytyczny",desc:"Rozwija umiejętność celowania w punkty witalne przeciwnika, przez co zwiększa szanse na zadanie krytycznych obrażeń.",stats:{crit:[{value:4,duration:1},{value:4.5,duration:1},{value:5,duration:1},{value:5.5,duration:1},{value:6,duration:1},{value:6.5,duration:1},{value:7,duration:1},{value:7.5,duration:1},{value:8,duration:1},{value:8.5,duration:1}]},reqs:{}},{id:173,attrs:0,name:"Zranienie",desc:"Zwiększasz szansę na powstawanie dodatkowych ran u przeciwnika. Umiejętność ta przez 3 tury zabiera przeciwnikowi życie o wartości 15% przyjętych przez niego obrażeń.",stats:{injure:[{value:3,duration:1},{value:6,duration:1},{value:9,duration:1},{value:12,duration:1},{value:15,duration:1},{value:18,duration:1},{value:21,duration:1},{value:24,duration:1},{value:27,duration:1},{value:30,duration:1}]},reqs:{reqp:"h"}},{id:174,attrs:0,name:"Niewrażliwość na zimno",desc:"Znajomość magii pozwala ci lepiej zrozumieć naturę żywiołu zimna. Obrażenia otrzymywane od tego żywiołu zostają zmniejszone, a zaklinane przez ciebie strzały przeszywają wrogów chłodem.",stats:{resfrost:[{value:1,duration:1},{value:1,duration:1},{value:2,duration:1},{value:2,duration:1},{value:3,duration:1},{value:3,duration:1},{value:4,duration:1},{value:4,duration:1},{value:5,duration:1},{value:5,duration:1}],pierce:[{value:1,duration:1},{value:1,duration:1},{value:1,duration:1},{value:1,duration:1},{value:2,duration:1},{value:2,duration:1},{value:2,duration:1},{value:2,duration:1},{value:3,duration:1},{value:3,duration:1}],frostbon:[{value:.05,duration:1},{value:.06,duration:1},{value:.06,duration:1},{value:.07,duration:1},{value:.07,duration:1},{value:.08,duration:1},{value:.08,duration:1},{value:.09,duration:1},{value:.09,duration:1},{value:.1,duration:1}]},reqs:{reqp:"t",reqw:"frost"}},{id:178,attrs:3,name:"Diamentowa strzała",desc:"Stosujesz strzały z bardzo twardym grotem, które zwiększają obrażenia ataku. Diamentowa strzała jest trudna do uniknięcia oraz zablokowania.",stats:{"adddmg_physical-perw":[{value:5,duration:1},{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1},{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1}],active_decevade_per:[{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1},{value:15,duration:1},{value:16,duration:1},{value:17,duration:1},{value:18,duration:1},{value:19,duration:1},{value:20,duration:1}],active_decblock_per:[{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1},{value:15,duration:1},{value:16,duration:1},{value:17,duration:1},{value:18,duration:1},{value:19,duration:1},{value:20,duration:1}],energy:[{value:24,duration:1},{value:25,duration:1},{value:26,duration:1},{value:27,duration:1},{value:28,duration:1},{value:29,duration:1},{value:30,duration:1},{value:31,duration:1},{value:32,duration:1},{value:33,duration:1}],"combo-skill":[{value:1,duration:1}],cooldown:[{value:4,duration:1}]},reqs:{reqp:"h",reqw:"dis"}},{id:179,attrs:0,name:"Remedium",desc:"Pozwala częściowo uodpornić się na obrażenia magiczne.",stats:{resfire:[{value:1,duration:1},{value:2,duration:1},{value:3,duration:1},{value:4,duration:1},{value:5,duration:1},{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1}],resfrost:[{value:1,duration:1},{value:2,duration:1},{value:3,duration:1},{value:4,duration:1},{value:5,duration:1},{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1}],reslight:[{value:1,duration:1},{value:2,duration:1},{value:3,duration:1},{value:4,duration:1},{value:5,duration:1},{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1}]},reqs:{reqp:"h"}},{id:180,attrs:0,name:"Przypływ gniewu",desc:"Będąc zaatakowanym krytycznie, wzmacniasz siłę swojego następnego ataku o 10%. Dodatkowo jeżeli twoje zdrowie spadnie poniżej progu adrenaliny, wszelkie efekty niszczenia energii stają się przeciw tobie mniej skuteczne.",stats:{rage:[{value:1,duration:1},{value:1,duration:1},{value:1,duration:1},{value:1,duration:1},{value:1,duration:1},{value:2,duration:1},{value:2,duration:1},{value:2,duration:1},{value:2,duration:1},{value:2,duration:1}],adrenalin_reddest_threshold_per:[{value:50,duration:1}],adrenalin_reddest_per_sum:[{value:32,duration:1},{value:34,duration:1},{value:36,duration:1},{value:38,duration:1},{value:40,duration:1},{value:42,duration:1},{value:44,duration:1},{value:46,duration:1},{value:48,duration:1},{value:50,duration:1}]},reqs:{reqp:"h",reqw:"wound"}},{id:181,attrs:0,name:"Szkoła przetrwania",desc:"Dzięki temu szkoleniu uodparniasz się na trucizny i głębokie rany.",stats:{act:[{value:7,duration:1},{value:9,duration:1},{value:11,duration:1},{value:13,duration:1},{value:15,duration:1},{value:17,duration:1},{value:19,duration:1},{value:21,duration:1},{value:23,duration:1},{value:25,duration:1}],woundred:[{value:16,duration:1},{value:17,duration:1},{value:18,duration:1},{value:19,duration:1},{value:20,duration:1},{value:21,duration:1},{value:22,duration:1},{value:23,duration:1},{value:24,duration:1},{value:25,duration:1}]},reqs:{reqp:"h"}},{id:182,attrs:3,name:"Krytyczna potęga",desc:"Wykonujesz atak zwiększający twoje szanse na cios krytyczny w kilku najbliższych turach.",stats:{active_crit:[{value:10,duration:3},{value:11,duration:3},{value:12,duration:3},{value:13,duration:3},{value:14,duration:3},{value:15,duration:3},{value:16,duration:3},{value:17,duration:3},{value:18,duration:3},{value:19,duration:3}],mana:[{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1}],cooldown:[{value:4,duration:1}]},reqs:{reqp:"m"}},{id:183,attrs:4,name:"Krytyczne spowolnienie",desc:"Mistrzostwo w trafianiu w punkty witalne, sprawia że uderzenia krytyczne spowalniają kolejny atak przeciwnika.\n#critslow_per obniżenie bazowego sa przeciwnika po otrzymaniu przez niego krytyka",stats:{critslow_per:[{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1},{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1},{value:15,duration:1}]},reqs:{reqp:"w",reqw:"sw"}},{id:184,attrs:0,name:"Adaptacja",desc:"Wielokrotne zwalczanie trucizn i głębokich ran w swoim organizmie, pozwala uodpornić się na ich rodzaj obrażeń.",stats:{act:[{value:12,duration:1},{value:14,duration:1},{value:16,duration:1},{value:18,duration:1},{value:20,duration:1},{value:22,duration:1},{value:24,duration:1},{value:26,duration:1},{value:28,duration:1},{value:30,duration:1}],woundred:[{value:3,duration:1},{value:6,duration:1},{value:9,duration:1},{value:12,duration:1},{value:15,duration:1},{value:18,duration:1},{value:21,duration:1},{value:24,duration:1},{value:27,duration:1},{value:30,duration:1}]},reqs:{reqp:"w"}},{id:185,attrs:0,name:"Moc sprawiedliwych",desc:"Czujesz moc niebiańskiej siły, która pozwala ci zwiększyć ilość energii i many oraz ich turowe odnawianie.",stats:{energybon:[{value:5,duration:1},{value:10,duration:1},{value:15,duration:1},{value:20,duration:1},{value:25,duration:1},{value:30,duration:1},{value:35,duration:1},{value:40,duration:1},{value:45,duration:1},{value:50,duration:1}],energygain:[{value:2,duration:1},{value:3,duration:1},{value:3,duration:1},{value:4,duration:1},{value:4,duration:1},{value:5,duration:1},{value:5,duration:1},{value:6,duration:1},{value:6,duration:1},{value:7,duration:1}],manabon:[{value:15,duration:1},{value:30,duration:1},{value:45,duration:1},{value:55,duration:1},{value:65,duration:1},{value:75,duration:1},{value:85,duration:1},{value:90,duration:1},{value:95,duration:1},{value:100,duration:1}],manastr:[{value:.05,duration:1},{value:.08,duration:1},{value:.1,duration:1},{value:.12,duration:1},{value:.14,duration:1},{value:.16,duration:1},{value:.18,duration:1},{value:.2,duration:1},{value:.22,duration:1},{value:.24,duration:1}],managain:[{value:2,duration:1},{value:4,duration:1},{value:6,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1},{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1}]},reqs:{reqp:"p"}},{id:186,attrs:6,name:"Skupienie na celu",desc:"Twoja broń uderza przeciwnika z idealną celnością, dzięki czemu jego szansa na unik zostaje zmniejszona.",stats:{decevade_per:[{value:2,duration:1},{value:2.5,duration:1},{value:3,duration:1},{value:3.5,duration:1},{value:4,duration:1},{value:4.5,duration:1},{value:5,duration:1},{value:6,duration:1},{value:7,duration:1},{value:8,duration:1}]},reqs:{reqp:"p",reqw:"1h"}},{id:187,attrs:0,name:"Błogosławiona ochrona",desc:"Twoja zbroja zostaje pobłogosławiona w imię świętej sprawy, zwiększającym tym samym redukcję obrażeń od głębokich ran i trucizn.",stats:{act:[{value:12,duration:1},{value:14,duration:1},{value:16,duration:1},{value:18,duration:1},{value:20,duration:1},{value:22,duration:1},{value:24,duration:1},{value:26,duration:1},{value:28,duration:1},{value:30,duration:1}],woundred:[{value:12,duration:1},{value:14,duration:1},{value:16,duration:1},{value:18,duration:1},{value:20,duration:1},{value:22,duration:1},{value:24,duration:1},{value:26,duration:1},{value:28,duration:1},{value:30,duration:1}]},reqs:{reqp:"p"}},{id:188,attrs:1,name:"Wyzywający okrzyk",desc:"Wydajesz prowokujący okrzyk, który ściąga na ciebie uwagę przeciwników na najbliższe tury. Sprowokowani przeciwnicy mają mniejszą skuteczność ataku oraz obrony.",stats:{shout:[{value:6,duration:3},{value:7,duration:3},{value:7,duration:3},{value:8,duration:3},{value:8,duration:3},{value:9,duration:3},{value:9,duration:3},{value:10,duration:3},{value:10,duration:3},{value:10,duration:3}],"active_decblock_per-enemies":[{value:5,duration:5},{value:6,duration:5},{value:6,duration:5},{value:7,duration:5},{value:7,duration:5},{value:8,duration:5},{value:8,duration:5},{value:9,duration:5},{value:9,duration:5},{value:10,duration:5}],alllowdmg:[{value:1,duration:5},{value:1,duration:5},{value:2,duration:5},{value:2,duration:5},{value:3,duration:5},{value:3,duration:5},{value:4,duration:5},{value:4,duration:5},{value:5,duration:5},{value:5,duration:5}],"red-sa":[{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1},{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1},{value:15,duration:1}],energy:[{value:5,duration:1},{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1},{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1}]},reqs:{reqp:"w",reqw:"sh"}},{id:189,attrs:12,name:"Parowanie",desc:"Twoja obrona znacznie wzrasta dzięki umiejętności parowania ataków. Sparować można tylko ataki zadane przez broń białą.\n# parowanie to 100% obrony, jak unik",stats:{parry:[{value:.5,duration:1},{value:1,duration:1},{value:1.5,duration:1},{value:2,duration:1},{value:2.5,duration:1},{value:3,duration:1},{value:3.5,duration:1},{value:4,duration:1},{value:4.5,duration:1},{value:5,duration:1}]},reqs:{reqp:"p",reqw:"1h"}},{id:190,attrs:0,name:"Mroźna parada",desc:"Ataki mrozem pozwalają spowolnić przeciwnika do końca trwania walki.",stats:{critmval_c:[{value:1,duration:1},{value:2,duration:1},{value:3,duration:1},{value:4,duration:1},{value:5,duration:1},{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1}],slow:[{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1}]},reqs:{reqp:"p",reqw:"frost"}},{id:191,attrs:9,name:"Srebrzysty blask",desc:"Uleczasz się za każdy zgromadzony punkt kombinacji. Magia czaru wywołuje chwilowy wzrost zadawanych obrażeń oraz przywracanie energii. Dodatkowe obrażenia wzmacniają również ciosy krytyczne.",stats:{perdmg:[{value:10,duration:8},{value:10,duration:8},{value:10,duration:8},{value:10,duration:8},{value:10,duration:8},{value:10,duration:8},{value:10,duration:8},{value:10,duration:8},{value:10,duration:8},{value:10,duration:8}],"en-regen":[{value:2,duration:8},{value:2,duration:8},{value:2,duration:8},{value:2,duration:8},{value:2,duration:8},{value:3,duration:8},{value:3,duration:8},{value:4,duration:8},{value:4,duration:8},{value:5,duration:8}],combo_heal_per:[{value:5,duration:1},{value:5.5,duration:1},{value:6,duration:1},{value:6.5,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1},{value:11,duration:1},{value:12,duration:1}],"combo-max":[{value:3,duration:1}],cooldown:[{value:8,duration:1}],mana:[{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1}]},reqs:{reqp:"p"}},{id:192,attrs:9,name:"Przywracanie mocy",desc:"Unikalna umiejętność regeneracyjna przywraca część utraconych punktów many i energii. Każde kolejne użycie jest 10% słabsze od poprzedniego.",stats:{manarestore_per:[{value:23,duration:1},{value:26,duration:1},{value:29,duration:1},{value:32,duration:1},{value:35,duration:1},{value:38,duration:1},{value:41,duration:1},{value:44,duration:1},{value:47,duration:1},{value:50,duration:1}],energyrestore_per:[{value:23,duration:1},{value:26,duration:1},{value:29,duration:1},{value:32,duration:1},{value:35,duration:1},{value:38,duration:1},{value:41,duration:1},{value:44,duration:1},{value:47,duration:1},{value:50,duration:1}]},reqs:{reqp:"t"}},{id:193,attrs:0,name:"Strzelecka moc ognia",desc:"Tchnięcie magii w broń dystansową zwiększa obrażenia uderzenia krytycznego od ognia oraz zwiększa skuteczność absorbowania obrażeń dystansowych. Dodatkowo zwiększa obrażenia od żywiołu ognia w zależności od intelektu, a przywracane życie z twojego ekwipunku zostaje wzmocnione.",stats:{critmval_f:[{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1},{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1},{value:15,duration:1}],heal1_per:[{value:5,duration:1},{value:6,duration:1},{value:6,duration:1},{value:7,duration:1},{value:7,duration:1},{value:8,duration:1},{value:8,duration:1},{value:9,duration:1},{value:9,duration:1},{value:10,duration:1}],absorbd:[{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1},{value:15,duration:1},{value:16,duration:1},{value:17,duration:1},{value:18,duration:1},{value:19,duration:1},{value:20,duration:1}],firebon:[{value:.1,duration:1},{value:.12,duration:1},{value:.12,duration:1},{value:.14,duration:1},{value:.14,duration:1},{value:.16,duration:1},{value:.16,duration:1},{value:.18,duration:1},{value:.18,duration:1},{value:.2,duration:1}]},reqs:{reqw:"fire",reqp:"t"}},{id:194,attrs:0,name:"Strzelecka moc błyskawic",desc:"Tchnięcie magii w broń dystansową zwiększa obrażenia uderzenia krytycznego od błyskawic oraz zwiększa niszczony pancerz podczas wystąpienia ciosu krytycznego wraz z przebiciem. Dodatkowo zwiększa obrażenia od żywiołu błyskawic w zależności od intelektu.",stats:{critmval_l:[{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1},{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1},{value:15,duration:1}],critpierce_per:[{value:35,duration:1},{value:40,duration:1},{value:45,duration:1},{value:50,duration:1},{value:55,duration:1},{value:60,duration:1},{value:65,duration:1},{value:70,duration:1},{value:75,duration:1},{value:80,duration:1}],lightbon:[{value:.1,duration:1},{value:.12,duration:1},{value:.12,duration:1},{value:.14,duration:1},{value:.14,duration:1},{value:.16,duration:1},{value:.16,duration:1},{value:.18,duration:1},{value:.18,duration:1},{value:.2,duration:1}]},reqs:{reqp:"t",reqw:"light"}},{id:195,attrs:0,name:"Strzelecka moc zimna",desc:"Tchnięcie magii w broń dystansową zwiększa obrażenia uderzenia krytycznego od zimna oraz zwiększa ich częstotliwość występowania. Dodatkowo zwiększa obrażenia od żywiołu zimna w zależności od intelektu, a przywracane życie z twojego ekwipunku zostaje wzmocnione.",stats:{critmval_c:[{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1},{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1},{value:15,duration:1}],crit:[{value:1,duration:1},{value:1,duration:1},{value:2,duration:1},{value:2,duration:1},{value:3,duration:1},{value:3,duration:1},{value:4,duration:1},{value:4,duration:1},{value:5,duration:1},{value:5,duration:1}],heal1_per:[{value:5,duration:1}],frostbon:[{value:.1,duration:1},{value:.12,duration:1},{value:.12,duration:1},{value:.14,duration:1},{value:.14,duration:1},{value:.16,duration:1},{value:.16,duration:1},{value:.18,duration:1},{value:.18,duration:1},{value:.2,duration:1}]},reqs:{reqp:"t",reqw:"frost"}},{id:196,attrs:0,name:"Witalność",desc:"Rozwijanie swojej siły sprawia, że możesz przyjąć więcej obrażeń od przeciwników.",stats:{hpbon:[{value:.5,duration:1},{value:.8,duration:1},{value:1.1,duration:1},{value:1.4,duration:1},{value:1.7,duration:1},{value:2,duration:1},{value:2.3,duration:1},{value:2.6,duration:1},{value:2.9,duration:1},{value:3.2,duration:1}]},reqs:{reqp:"p"}},{id:197,attrs:7,name:"Rozpraszający cios",desc:"Uderzasz przeciwnika z niespotykaną dotąd siłą zmniejszając jego zdolności bojowe w postaci zadawanych obrażeń, ciosów krytycznych oraz przebić. Obniżenie szansy na cios krytyczny i przebicie nie wymaga celnego ataku.\n#przebicie to 2x wartość, zm. krytyka to 1x",stats:{disturb_crit:[{value:5,duration:1},{value:6,duration:1},{value:6,duration:1},{value:7,duration:1},{value:7,duration:1},{value:8,duration:1},{value:8,duration:1},{value:9,duration:1},{value:9,duration:1},{value:10,duration:1}],disturb_pierce:[{value:15,duration:1},{value:16,duration:1},{value:16,duration:1},{value:17,duration:1},{value:17,duration:1},{value:18,duration:1},{value:18,duration:1},{value:19,duration:1},{value:19,duration:1},{value:20,duration:1}],lowdmg_enemy:[{value:14,duration:2},{value:14,duration:2},{value:15,duration:2},{value:15,duration:2},{value:16,duration:2},{value:16,duration:2},{value:17,duration:2},{value:17,duration:2},{value:18,duration:2},{value:18,duration:2}],"adddmg_physical-perw":[{value:20,duration:1},{value:23,duration:1},{value:25,duration:1},{value:27,duration:1},{value:29,duration:1},{value:31,duration:1},{value:33,duration:1},{value:35,duration:1},{value:37,duration:1},{value:39,duration:1}],energy:[{value:22,duration:1},{value:23,duration:1},{value:24,duration:1},{value:25,duration:1},{value:26,duration:1},{value:28,duration:1},{value:30,duration:1},{value:32,duration:1},{value:34,duration:1},{value:36,duration:1}],"combo-skill":[{value:1,duration:1}]},reqs:{reqp:"p",reqw:"sw"}},{id:198,attrs:0,name:"Hart ducha",desc:"Stajesz się bardziej wytrwały, co pozwala ci redukować spowolnienia, których źródłem są przedmioty przeciwnika, magia zimna i trucizna oraz skraca czas przebywania w stanie obezwładnienia wywołanym ogłuszeniem lub zamrożeniem.",stats:{redslow:[{value:23,duration:1},{value:26,duration:1},{value:29,duration:1},{value:32,duration:1},{value:35,duration:1},{value:38,duration:1},{value:41,duration:1},{value:44,duration:1},{value:47,duration:1},{value:50,duration:1}],redstun:[{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1},{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1},{value:15,duration:1}],ac2_per:[{value:3,duration:1}]},reqs:{reqp:"p"}},{id:199,attrs:25,name:"Fala leczenia",desc:"Wysyłasz przed siebie falę świętego światła, która leczy sojuszników w drużynie. Każde kolejne uleczenie jest słabsze malejąc o 25% wartości początkowej. Użycie umiejętności podczas samotnej walki sprawia, że jest ona o połowę słabsza.",stats:{healall_per:[{value:12,duration:1},{value:14,duration:1},{value:16,duration:1},{value:18,duration:1},{value:20,duration:1},{value:22,duration:1},{value:24,duration:1},{value:26,duration:1},{value:28,duration:1},{value:30,duration:1}],mana:[{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1}]},reqs:{reqp:"p"}},{id:200,attrs:0,name:"Łaska Gerdeth",desc:"Błogosławieństwo bogini Gerdeth zwiększa przywracane życie z twojego ekwipunku i zmniejsza skuteczność wystrzeliwanych w ciebie pocisków.",stats:{heal1_per:[{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1},{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1},{value:15,duration:1}],arrowblock:[{value:3,duration:1}]},reqs:{reqp:"p"}},{id:201,attrs:0,name:"Niebiańska ochrona",desc:"Łaska niebios interweniuje podczas przyjmowanych przez ciebie ciosów krytycznych, zwiększając twoje obrażenia fizyczne na 3 tury.",stats:{rage_3turns:[{value:16,duration:1},{value:17,duration:1},{value:18,duration:1},{value:19,duration:1},{value:20,duration:1},{value:21,duration:1},{value:22,duration:1},{value:23,duration:1},{value:24,duration:1},{value:25,duration:1}],decevade_per:[{value:1,duration:1},{value:1,duration:1},{value:2,duration:1},{value:2,duration:1},{value:3,duration:1},{value:3,duration:1},{value:4,duration:1},{value:4,duration:1},{value:5,duration:1},{value:5,duration:1}],str1h:[{value:.05,duration:1},{value:.06,duration:1},{value:.06,duration:1},{value:.07,duration:1},{value:.07,duration:1},{value:.08,duration:1},{value:.08,duration:1},{value:.09,duration:1},{value:.09,duration:1},{value:.1,duration:1}]},reqs:{reqp:"p"}},{id:202,attrs:25,name:"Porażająca tarcza",desc:"Osłaniasz się porażającą tarczą, odbijając część przyjętych obrażeń (od 6% do 14%) w kierunku wroga i spowalniając go na jedną turę. Spowolnienie nie łączy się z Płonącą barierą, Lodową barierą oraz Elektryczną barierą. Moc porażającej tarczy dodatkowo uodparnia na działanie trucizn.\n# spowolnienie SA jest parametrem",stats:{lightshield_per:[{value:6,duration:8},{value:6,duration:8},{value:7,duration:8},{value:7,duration:8},{value:8,duration:8},{value:8,duration:8},{value:9,duration:8},{value:9,duration:8},{value:10,duration:8},{value:10,duration:8}],antidote:[{value:5,duration:8},{value:6,duration:8},{value:6,duration:8},{value:7,duration:8},{value:7,duration:8},{value:8,duration:8},{value:8,duration:8},{value:9,duration:8},{value:9,duration:8},{value:10,duration:8}],energy:[{value:30,duration:1},{value:32,duration:1},{value:34,duration:1},{value:36,duration:1},{value:38,duration:1},{value:40,duration:1},{value:42,duration:1},{value:44,duration:1},{value:46,duration:1},{value:48,duration:1}],cooldown:[{value:8,duration:1}]},reqs:{reqp:"p"}},{id:203,attrs:7,name:"Agresywny atak",desc:"Wyprowadzasz bardzo silny cios wzmacniający zadawane obrażenia oraz powodujący nieuchronne obrażenia rozłożone w czasie.",stats:{"adddmg_physical-perw":[{value:12,duration:1},{value:14,duration:1},{value:16,duration:1},{value:18,duration:1},{value:20,duration:1},{value:22,duration:1},{value:24,duration:1},{value:26,duration:1},{value:28,duration:1},{value:30,duration:1}],"dmg_evade_hpp-target":[{value:1.1,duration:8},{value:1.2,duration:8},{value:1.3,duration:8},{value:1.4,duration:8},{value:1.5,duration:8},{value:1.6,duration:8},{value:1.7,duration:8},{value:1.8,duration:8},{value:1.9,duration:8},{value:2,duration:8}],"combo-skill":[{value:1,duration:1}],cooldown:[{value:16,duration:1}],energy:[{value:15,duration:1},{value:17,duration:1},{value:19,duration:1},{value:21,duration:1},{value:23,duration:1},{value:25,duration:1},{value:27,duration:1},{value:29,duration:1},{value:31,duration:1},{value:33,duration:1}]},reqs:{reqp:"w"}},{id:204,attrs:7,name:"Błyskawiczny atak",desc:"Gnasz przed siebie, wykonując przy tym znacznie szybszy i mocniejszy atak.",stats:{sa_per:[{value:13,duration:1},{value:16,duration:1},{value:19,duration:1},{value:22,duration:1},{value:25,duration:1},{value:28,duration:1},{value:31,duration:1},{value:34,duration:1},{value:37,duration:1},{value:40,duration:1}],"adddmg_physical-perw":[{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1},{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1},{value:15,duration:1}],energy:[{value:16,duration:1},{value:18,duration:1},{value:20,duration:1},{value:22,duration:1},{value:24,duration:1},{value:26,duration:1},{value:28,duration:1},{value:30,duration:1},{value:32,duration:1},{value:34,duration:1}],"combo-skill":[{value:1,duration:1}],str1h:[{value:.2,duration:1}]},reqs:{reqp:"w",reqw:"sw"}},{id:205,attrs:0,name:"Żądza krwi",desc:"Rzucasz się w wir walki, przez co z każdym uderzeniem krytycznym odzyskujesz część energii. \n#procentowo",stats:{engback:[{value:8,duration:1},{value:9,duration:1},{value:10,duration:1},{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1},{value:15,duration:1},{value:16,duration:1},{value:17,duration:1}]},reqs:{reqp:"w",reqw:"sw"}},{id:206,attrs:9,name:"Osłona tarczą",desc:"Szybkie schronienie się za tarczą pozwala uleczyć się w zależności od zgromadzonych punktów kombinacji, a pancerz i blok zyskiwany za pośrednictwem tarczy zostaje zwiększony na jedną turę. Zwiększasz również swoją odporność na zostanie ogłuszonym. Twoi sojusznicy stają się bardziej zmotywowani do twojej obrony i zyskują zwiększoną szansę na cios krytyczny. Efekt nie zwiększa szansy na cios krytyczny pomocniczy. Sam zyskujesz tylko połowę wzrostu szansy na cios krytyczny.",stats:{acshield_per:[{value:150,duration:1},{value:160,duration:1},{value:170,duration:1},{value:180,duration:1},{value:190,duration:1},{value:200,duration:1},{value:210,duration:1},{value:220,duration:1},{value:230,duration:1},{value:240,duration:1}],active_block_per:[{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1},{value:15,duration:1},{value:16,duration:1},{value:17,duration:1},{value:18,duration:1},{value:19,duration:1},{value:20,duration:1}],active_redstun:[{value:50,duration:2}],"active_crit-allies":[{value:7,duration:2}],combo_heal_per:[{value:1.2,duration:1},{value:1.2,duration:1},{value:1.3,duration:1},{value:1.3,duration:1},{value:1.4,duration:1},{value:1.4,duration:1},{value:1.5,duration:1},{value:1.5,duration:1},{value:1.6,duration:1},{value:1.6,duration:1}],"combo-max":[{value:5,duration:1}],energy:[{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1},{value:15,duration:1},{value:16,duration:1},{value:17,duration:1},{value:18,duration:1},{value:19,duration:1},{value:20,duration:1}]},reqs:{reqp:"w",reqw:"sh"}},{id:207,attrs:0,name:"Potężne uderzenie",desc:"Wzmacnia krytyczne uderzenie bronią białą.",stats:{str1h:[{value:.05,duration:1},{value:.06,duration:1},{value:.06,duration:1},{value:.07,duration:1},{value:.07,duration:1},{value:.08,duration:1},{value:.08,duration:1},{value:.09,duration:1},{value:.09,duration:1},{value:.1,duration:1}],str2h:[{value:.05,duration:1},{value:.06,duration:1},{value:.06,duration:1},{value:.07,duration:1},{value:.07,duration:1},{value:.08,duration:1},{value:.08,duration:1},{value:.09,duration:1},{value:.09,duration:1},{value:.1,duration:1}],critval:[{value:1,duration:1},{value:2,duration:1},{value:3,duration:1},{value:4,duration:1},{value:5,duration:1},{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1}]},reqs:{reqp:"w"}},{id:208,attrs:0,name:"Mocarna ochrona",desc:"Wyostrzone zmysły pozwalają ci zwiększyć szansę na trafienie, blok tarczą oraz blok strzały. Dodatkowo gromadzisz punkty kombinacji za każdy zablokowany cios.",stats:{blok_per:[{value:1,duration:1},{value:1.5,duration:1},{value:2,duration:1},{value:2.5,duration:1},{value:3,duration:1},{value:3.5,duration:1},{value:4,duration:1},{value:4.5,duration:1},{value:5,duration:1},{value:5.5,duration:1}],arrowblock:[{value:1,duration:1},{value:1,duration:1},{value:2,duration:1},{value:2,duration:1},{value:3,duration:1},{value:3,duration:1},{value:4,duration:1},{value:4,duration:1},{value:5,duration:1},{value:5,duration:1}],"combo-block":[{value:1,duration:1}],decevade_per:[{value:3,duration:1}]},reqs:{reqp:"w",reqw:"sh"}},{id:209,attrs:7,name:"Błyskawiczny cios",desc:"Kosztem energii zadajesz mocniejszy i szybszy cios.",stats:{sa_per:[{value:13,duration:1},{value:16,duration:1},{value:19,duration:1},{value:22,duration:1},{value:25,duration:1},{value:28,duration:1},{value:31,duration:1},{value:34,duration:1},{value:37,duration:1},{value:40,duration:1}],"adddmg_physical-perw":[{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1},{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1},{value:15,duration:1}],energy:[{value:13,duration:1},{value:16,duration:1},{value:19,duration:1},{value:22,duration:1},{value:25,duration:1},{value:28,duration:1},{value:31,duration:1},{value:34,duration:1},{value:37,duration:1},{value:40,duration:1}],"combo-skill":[{value:1,duration:1}],str1h:[{value:.2,duration:1}]},reqs:{reqp:"b",reqw:"1h"}},{id:210,attrs:7,name:"Zadziorny atak",desc:"Wykonujesz szybki atak, który po trafieniu niszczy pancerz przeciwnika.",stats:{active_acdmg_per:[{value:4.2,duration:1},{value:4.4,duration:1},{value:4.6,duration:1},{value:4.8,duration:1},{value:5,duration:1},{value:5.2,duration:1},{value:5.4,duration:1},{value:5.6,duration:1},{value:5.8,duration:1},{value:6,duration:1}],sa_per:[{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1},{value:15,duration:1},{value:16,duration:1},{value:17,duration:1},{value:18,duration:1},{value:19,duration:1},{value:20,duration:1}],"combo-skill":[{value:1,duration:1}],energy:[{value:15,duration:1},{value:17,duration:1},{value:19,duration:1},{value:21,duration:1},{value:23,duration:1},{value:25,duration:1},{value:27,duration:1},{value:29,duration:1},{value:31,duration:1},{value:33,duration:1}]},reqs:{reqp:"b",reqw:"1h"}},{id:211,attrs:0,name:"Zdradzieckie cięcie",desc:"Dobrze wymierzony atak bronią główną skutkuje przyjęciem przez przeciwnika dotkliwych obrażeń od zranienia. Umiejętność ta przez 3 tury zabiera przeciwnikowi życie o wartości 15% przyjętych przez niego obrażeń.",stats:{injure:[{value:2,duration:1},{value:4,duration:1},{value:6,duration:1},{value:8,duration:1},{value:10,duration:1},{value:12,duration:1},{value:14,duration:1},{value:16,duration:1},{value:18,duration:1},{value:20,duration:1}],str1h:[{value:.05,duration:1},{value:.06,duration:1},{value:.06,duration:1},{value:.07,duration:1},{value:.07,duration:1},{value:.08,duration:1},{value:.08,duration:1},{value:.09,duration:1},{value:.09,duration:1},{value:.1,duration:1}]},reqs:{reqp:"b",reqw:"1h"}},{id:212,attrs:25,name:"Furia",desc:"W ferworze walki twój szał działa na wszystkich sojuszników, co zwiększa zadawane przez nich obrażenia oraz siłę ich ciosów krytycznych. Sam zyskujesz jedynie połowę wzmocnienia obrażeń.",stats:{"critval-allies":[{value:26,duration:8},{value:27,duration:8},{value:28,duration:8},{value:29,duration:8},{value:30,duration:8},{value:31,duration:8},{value:32,duration:8},{value:33,duration:8},{value:34,duration:8},{value:35,duration:8}],"critmval-allies":[{value:26,duration:8},{value:27,duration:8},{value:28,duration:8},{value:29,duration:8},{value:30,duration:8},{value:31,duration:8},{value:32,duration:8},{value:33,duration:8},{value:34,duration:8},{value:35,duration:8}],"perdmg-allies":[{value:5,duration:8},{value:6,duration:8},{value:6,duration:8},{value:7,duration:8},{value:7,duration:8},{value:8,duration:8},{value:8,duration:8},{value:9,duration:8},{value:9,duration:8},{value:10,duration:8}],energy:[{value:30,duration:1},{value:32,duration:1},{value:34,duration:1},{value:36,duration:1},{value:38,duration:1},{value:40,duration:1},{value:42,duration:1},{value:44,duration:1},{value:46,duration:1},{value:48,duration:1}],cooldown:[{value:8,duration:1}]},reqs:{reqp:"b"}},{id:213,attrs:0,name:"Poprawa kondycji",desc:"Dzięki wymagającemu treningowi jesteś w stanie zwiększyć swoją bazową ilość energii i co turę przywracać jej część.",stats:{energybon:[{value:24,duration:1},{value:28,duration:1},{value:32,duration:1},{value:36,duration:1},{value:40,duration:1},{value:44,duration:1},{value:48,duration:1},{value:52,duration:1},{value:56,duration:1},{value:60,duration:1}],energygain:[{value:2,duration:1},{value:3,duration:1},{value:3,duration:1},{value:4,duration:1},{value:4,duration:1},{value:5,duration:1},{value:5,duration:1},{value:6,duration:1},{value:6,duration:1},{value:7,duration:1}]},reqs:{reqp:"b"}},{id:214,attrs:0,name:"Płynność ruchów",desc:"Twoje ruchy stają się bardziej płynne, skutecznie niwelując efekty spowolnienia, których źródłem jest ekwipunek przeciwnika oraz obrażenia od magii i trucizny, co ułatwia unikanie wymierzonych w ciebie ataków.",stats:{redslow:[{value:23,duration:1},{value:26,duration:1},{value:29,duration:1},{value:32,duration:1},{value:35,duration:1},{value:38,duration:1},{value:41,duration:1},{value:44,duration:1},{value:47,duration:1},{value:50,duration:1}],evade_per:[{value:4,duration:1},{value:5,duration:1},{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1},{value:11,duration:1},{value:12,duration:1},{value:13,duration:1}]},reqs:{reqp:"b"}},{id:215,attrs:0,name:"Swobodny unik",desc:"Swoboda ruchów pozwala ci rozwinąć naturalną umiejętność unikania ciosów.",stats:{evade_per:[{value:3,duration:1},{value:4,duration:1},{value:5,duration:1},{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1},{value:11,duration:1},{value:12,duration:1}]},reqs:{reqp:"t"}},{id:216,attrs:0,name:"Zew krwi",desc:"Widząc siłę swoich krytycznych ataków, odnawiasz część energii.",stats:{engback:[{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1},{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1},{value:15,duration:1},{value:16,duration:1}],str1h:[{value:.1,duration:1}]},reqs:{reqp:"b",reqw:"1h"}},{id:217,attrs:3,name:"Dziki zapał",desc:"Gromadzisz zapał przyspieszając się na krótką chwilę, przez który naciągasz strzały z większą siłą i zwiększasz odporności na żywioły. Kolejne wystrzelone przez ciebie strzały zadadzą więcej obrażeń i będą wzmacniać również trafienia krytyczne.",stats:{sa_per:[{value:15,duration:1},{value:16,duration:1},{value:17,duration:1},{value:18,duration:1},{value:19,duration:1},{value:20,duration:1},{value:21,duration:1},{value:22,duration:1},{value:23,duration:1},{value:24,duration:1}],perdmg:[{value:3.5,duration:8},{value:4,duration:8},{value:4.5,duration:8},{value:5,duration:8},{value:5.5,duration:8},{value:6,duration:8},{value:6.5,duration:8},{value:7,duration:8},{value:7.5,duration:8},{value:8,duration:8}],resfire_per:[{value:10,duration:8}],resfrost_per:[{value:10,duration:8}],reslight_per:[{value:10,duration:8}],cooldown:[{value:8,duration:1}],energy:[{value:26,duration:1},{value:30,duration:1},{value:34,duration:1},{value:38,duration:1},{value:42,duration:1},{value:46,duration:1},{value:50,duration:1},{value:54,duration:1},{value:58,duration:1},{value:62,duration:1}]},reqs:{reqp:"h"}},{id:218,attrs:0,name:"Wyswobodzenie",desc:"Doświadczenie w boju pozwala ci instynktownie zmniejszyć poziom spowolnień (pochodzącego z przedmiotów przeciwnika, trucizny oraz magii zimna) oraz efektów obezwładnień.\n# wartość procentowa",stats:{redslow:[{value:32,duration:1},{value:34,duration:1},{value:36,duration:1},{value:38,duration:1},{value:40,duration:1},{value:42,duration:1},{value:44,duration:1},{value:46,duration:1},{value:48,duration:1},{value:50,duration:1}],agi:[{value:.1,duration:1}]},reqs:{reqp:"h"}},{id:219,attrs:1,name:"Jadowity podmuch",desc:"Wykorzystując wiedzę o toksynach potrafisz rozsiać na polu bitwy zatruty obłok powodujący osłabienie umiejętności leczących przeciwnika.",stats:{"lowheal_per-enemies":[{value:21,duration:8},{value:22,duration:8},{value:23,duration:8},{value:24,duration:8},{value:25,duration:8},{value:26,duration:8},{value:27,duration:8},{value:28,duration:8},{value:29,duration:8},{value:30,duration:8}],cooldown:[{value:8,duration:1}],energy:[{value:21,duration:1},{value:22,duration:1},{value:23,duration:1},{value:24,duration:1},{value:25,duration:1},{value:26,duration:1},{value:27,duration:1},{value:28,duration:1},{value:29,duration:1},{value:30,duration:1}]},reqs:{reqp:"b"}},{id:220,attrs:9,name:"Medytacja",desc:"Poświęcasz chwilę na odzyskanie swoich zasobów energii. Każde kolejne użycie jest 10% słabsze od poprzedniego.",stats:{energyrestore_per:[{value:23,duration:1},{value:26,duration:1},{value:29,duration:1},{value:32,duration:1},{value:35,duration:1},{value:38,duration:1},{value:41,duration:1},{value:44,duration:1},{value:47,duration:1},{value:50,duration:1}]},reqs:{reqp:"h"}},{id:221,attrs:0,name:"Zabójcze uderzenie",desc:"Morderczy instynkt pozwala ci zadawać wyższe obrażenia podczas ciosów krytycznych zadanych bronią główną.",stats:{critval:[{value:1,duration:1},{value:2,duration:1},{value:3,duration:1},{value:4,duration:1},{value:5,duration:1},{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1}],str1h:[{value:.05,duration:1},{value:.06,duration:1},{value:.06,duration:1},{value:.07,duration:1},{value:.07,duration:1},{value:.08,duration:1},{value:.08,duration:1},{value:.09,duration:1},{value:.09,duration:1},{value:.1,duration:1}]},reqs:{reqp:"b",reqw:"1h"}},{id:222,attrs:7,name:"Stłamszenie",desc:"Wykonując kombinację szybkich ciosów możesz znacznie zredukować obrażenia nadciągającego ataku przeciwnika.",stats:{sa2_per:[{value:8,duration:2},{value:9,duration:2},{value:10,duration:2},{value:11,duration:2},{value:12,duration:2},{value:13,duration:2},{value:14,duration:2},{value:15,duration:2},{value:16,duration:2},{value:17,duration:2}],combo_lowdmg_enemy:[{value:10,duration:1}],"combo-max":[{value:3,duration:1}],energy:[{value:18,duration:1},{value:20,duration:1},{value:22,duration:1},{value:24,duration:1},{value:26,duration:1},{value:28,duration:1},{value:30,duration:1},{value:32,duration:1},{value:34,duration:1},{value:36,duration:1}],cooldown:[{value:2,duration:1}]},reqs:{reqp:"b"}},{id:223,attrs:7,name:"Rozpraszający atak",desc:"Podczas ataku wydajesz z siebie przerażający krzyk, który obniża szansę przeciwnika na cios krytyczny i przebicie oraz zmniejsza jego atak. Obniżenie szansy na cios krytyczny i przebicie nie wymaga celnego ataku.\n#przebicie to 2x wartość, zm. krytyka to 1x",stats:{disturb_crit:[{value:5,duration:1},{value:6,duration:1},{value:6,duration:1},{value:7,duration:1},{value:7,duration:1},{value:8,duration:1},{value:8,duration:1},{value:9,duration:1},{value:9,duration:1},{value:10,duration:1}],disturb_pierce:[{value:5,duration:1},{value:6,duration:1},{value:6,duration:1},{value:7,duration:1},{value:7,duration:1},{value:8,duration:1},{value:8,duration:1},{value:9,duration:1},{value:9,duration:1},{value:10,duration:1}],lowdmg_enemy:[{value:12,duration:2}],sa_per:[{value:5,duration:1},{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1},{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1}],"combo-skill":[{value:1,duration:1}],energy:[{value:16,duration:1},{value:17,duration:1},{value:18,duration:1},{value:19,duration:1},{value:20,duration:1},{value:22,duration:1},{value:24,duration:1},{value:26,duration:1},{value:28,duration:1},{value:30,duration:1}]},reqs:{reqp:"b",reqw:"1h"}},{id:224,attrs:7,name:"Zamroczenie",desc:"Wykonujesz zabójcze cięcie rozpraszające skupienie przeciwnika, pozbawiając go zasobów energii.",stats:{energyout:[{value:3,duration:5},{value:3,duration:5},{value:4,duration:5},{value:4,duration:5},{value:5,duration:5},{value:5,duration:5},{value:6,duration:5},{value:6,duration:5},{value:7,duration:5},{value:7,duration:5}],"dmg-target_absolute":[{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1}],"combo-skill":[{value:1,duration:1}],cooldown:[{value:12,duration:1}]},reqs:{reqp:"b",reqw:"1h"}},{id:225,attrs:4,name:"Bolesny cios",desc:"Doskonale wiesz gdzie celować, dzięki czemu bez problemu spowalniasz kolejny atak przeciwnika przy każdym ciosie krytycznym.",stats:{critslow_per:[{value:1,duration:1},{value:2,duration:1},{value:3,duration:1},{value:4,duration:1},{value:5,duration:1},{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1}],str1h:[{value:.05,duration:1},{value:.06,duration:1},{value:.06,duration:1},{value:.07,duration:1},{value:.07,duration:1},{value:.08,duration:1},{value:.08,duration:1},{value:.09,duration:1},{value:.09,duration:1},{value:.1,duration:1}]},reqs:{reqp:"b",reqw:"1h"}},{id:226,attrs:0,name:"Znieczulica",desc:"Zwiększa naturalną odporność na truciznę i głębokie rany.",stats:{act:[{value:2,duration:1},{value:4,duration:1},{value:6,duration:1},{value:8,duration:1},{value:10,duration:1},{value:12,duration:1},{value:15,duration:1},{value:18,duration:1},{value:21,duration:1},{value:25,duration:1}],woundred:[{value:12,duration:1},{value:14,duration:1},{value:16,duration:1},{value:18,duration:1},{value:20,duration:1},{value:22,duration:1},{value:24,duration:1},{value:26,duration:1},{value:28,duration:1},{value:30,duration:1}]},reqs:{reqp:"t"}},{id:227,attrs:0,name:"Adrenalina",desc:"W przypływie obaw o własne życie, szybkość twojego ataku drastycznie wzrasta. Warunkiem działania jest posiadanie życia poniżej progu adrenaliny.",stats:{adrenalin_sa_threshold_per:[{value:30,duration:1}],adrenalin_sa_per:[{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1},{value:15,duration:1},{value:16,duration:1},{value:17,duration:1},{value:18,duration:1},{value:19,duration:1},{value:20,duration:1}],"of-str":[{value:.05,duration:1},{value:.06,duration:1},{value:.06,duration:1},{value:.07,duration:1},{value:.07,duration:1},{value:.08,duration:1},{value:.08,duration:1},{value:.09,duration:1},{value:.09,duration:1},{value:.1,duration:1}]},reqs:{reqp:"b"}},{id:228,attrs:0,name:"Wściekłość",desc:"Po otrzymaniu obrażeń od ciosu krytycznego, twoje trzy kolejne ataki zadadzą większe obrażenia fizyczne.",stats:{rage_3turns:[{value:1,duration:1},{value:2,duration:1},{value:3,duration:1},{value:4,duration:1},{value:5,duration:1},{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1}]},reqs:{reqp:"b"}},{id:229,attrs:0,name:"Czarna krew",desc:"Jeżeli na twoją broń została nałożona trucizna, masz 25% szans na osłabienie leczenia turowego przeciwnika po zadaniu ciosu krytycznego. Dodatkowo uderzając krytycznie przeciwnika, odsłaniasz jego podatność na truciznę.\n\n#osłabienie leczenia turowego przeciwnika 5% + critpoison_per",stats:{critpoison_per:[{value:5,duration:1},{value:10,duration:1},{value:15,duration:1},{value:20,duration:1},{value:25,duration:1},{value:30,duration:1},{value:35,duration:1},{value:40,duration:1},{value:45,duration:1},{value:50,duration:1}],actdmg:[{value:1,duration:1}]},reqs:{reqp:"b",reqw:"poison"}},{id:230,attrs:0,name:"Gruboskórność",desc:"Odporność na obrażenia magiczne zostaje nieznacznie zwiększona.",stats:{resfire:[{value:1,duration:1},{value:2,duration:1},{value:3,duration:1},{value:4,duration:1},{value:5,duration:1},{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1}],resfrost:[{value:1,duration:1},{value:2,duration:1},{value:3,duration:1},{value:4,duration:1},{value:5,duration:1},{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1}],reslight:[{value:1,duration:1},{value:2,duration:1},{value:3,duration:1},{value:4,duration:1},{value:5,duration:1},{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1}]},reqs:{reqp:"b"}},{id:231,attrs:3,name:"Wycieńczająca strzała",desc:"Strzała zabierająca część maksymalnego zdrowia przeciwnika.",stats:{"combo_dmg_hpp-target":[{value:2.1,duration:1},{value:2.2,duration:1},{value:2.3,duration:1},{value:2.4,duration:1},{value:2.5,duration:1},{value:2.6,duration:1},{value:2.7,duration:1},{value:2.8,duration:1},{value:2.9,duration:1},{value:3,duration:1}],"combo-max":[{value:3,duration:1}],energy:[{value:22,duration:1},{value:24,duration:1},{value:25,duration:1},{value:27,duration:1},{value:28,duration:1},{value:30,duration:1},{value:31,duration:1},{value:33,duration:1},{value:34,duration:1},{value:36,duration:1}],cooldown:[{value:5,duration:1}]},reqs:{reqp:"t"}},{id:232,attrs:3,name:"Zatruta strzała",desc:"Wzmacniasz truciznę, którą nasączona jest twoja strzała, co wzmacnia zadawane przez nie obrażenia na 5 tur. Następny atak przeciwnika, na którego nałożona jest ta toksyna, zostaje osłabiony.",stats:{"poisonbon_poison-perw":[{value:134,duration:1},{value:138,duration:1},{value:142,duration:1},{value:146,duration:1},{value:150,duration:1},{value:154,duration:1},{value:158,duration:1},{value:162,duration:1},{value:166,duration:1},{value:170,duration:1}],energy:[{value:25,duration:1},{value:27,duration:1},{value:29,duration:1},{value:31,duration:1},{value:33,duration:1},{value:35,duration:1},{value:37,duration:1},{value:39,duration:1},{value:41,duration:1},{value:43,duration:1}],lowdmg_enemy:[{value:7,duration:1},{value:7,duration:1},{value:7,duration:1},{value:8,duration:1},{value:8,duration:1},{value:8,duration:1},{value:9,duration:1},{value:9,duration:1},{value:9,duration:1},{value:10,duration:1}],"combo-skill":[{value:1,duration:1}]},reqs:{reqp:"h",reqw:"dis,poison"}},{id:233,attrs:0,name:"Rytuał ochrony żywiołów",desc:"Znajomość magii pozwala ci lepiej zrozumieć naturę żywiołu. Otrzymywane obrażenia magiczne zostają zmniejszone.",stats:{resfire:[{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1},{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1},{value:15,duration:1}],resfrost:[{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1},{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1},{value:15,duration:1}],reslight:[{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1},{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1},{value:15,duration:1}]},reqs:{reqp:"t"}},{id:234,attrs:0,name:"Wzmocnienie energii",desc:"Trening siły woli pozwala ci zwiększyć maksymalną ilość posiadanej energii i przywracać jej część po każdej turze.",stats:{energybon:[{value:15,duration:1},{value:20,duration:1},{value:25,duration:1},{value:30,duration:1},{value:35,duration:1},{value:40,duration:1},{value:45,duration:1},{value:50,duration:1},{value:55,duration:1},{value:60,duration:1}],energygain:[{value:3,duration:1},{value:4,duration:1},{value:4,duration:1},{value:5,duration:1},{value:5,duration:1},{value:6,duration:1},{value:6,duration:1},{value:7,duration:1},{value:7,duration:1},{value:8,duration:1}]},reqs:{reqp:"w"}},{id:235,attrs:0,name:"Naturalny unik",desc:"Wyostrzone zmysły pozwalają ci zwiększyć posiadany unik. \n\n#zmienna evade to ta sama co u tancerza: zmiana ze stałej na pkt procentowe",stats:{evade_per:[{value:3,duration:1},{value:4,duration:1},{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:10,duration:1},{value:11,duration:1},{value:12,duration:1},{value:14,duration:1},{value:15,duration:1}]},reqs:{reqp:"h"}},{id:236,attrs:0,name:"Toksyczne opary",desc:"Do momentu utrzymywania się toksyny w ciele twoich przeciwników, moc wszelkich zadawanych przez nich obrażeń zostaje zmniejszona.",stats:{"poison_lowdmg_per-enemies":[{value:3,duration:1},{value:4,duration:1},{value:5,duration:1},{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:8.5,duration:1},{value:9,duration:1},{value:9.5,duration:1},{value:10,duration:1}]},reqs:{reqp:"b",reqw:"poison"}},{id:237,attrs:9,name:"Opatrywanie ran",desc:"Instynkt przetrwania pozwala ci na natychmiastowe wyleczenie niegroźnych ran i chwilowe uodpornienie się na obrażenia magiczne. Każde kolejne uleczenie jest słabsze, malejąc o 25% wartości początkowej.",stats:{bandage_per:[{value:16,duration:1},{value:17,duration:1},{value:18,duration:1},{value:19,duration:1},{value:20,duration:1},{value:21,duration:1},{value:22,duration:1},{value:23,duration:1},{value:24,duration:1},{value:25,duration:1}],resfire_per:[{value:13,duration:2},{value:16,duration:2},{value:19,duration:2},{value:22,duration:2},{value:25,duration:2},{value:28,duration:2},{value:31,duration:2},{value:34,duration:2},{value:37,duration:2},{value:40,duration:2}],resfrost_per:[{value:13,duration:2},{value:16,duration:2},{value:19,duration:2},{value:22,duration:2},{value:25,duration:2},{value:28,duration:2},{value:31,duration:2},{value:34,duration:2},{value:37,duration:2},{value:40,duration:2}],reslight_per:[{value:13,duration:2},{value:16,duration:2},{value:19,duration:2},{value:22,duration:2},{value:25,duration:2},{value:28,duration:2},{value:31,duration:2},{value:34,duration:2},{value:37,duration:2},{value:40,duration:2}],cooldown:[{value:8,duration:1}],energy:[{value:40,duration:1},{value:42,duration:1},{value:44,duration:1},{value:46,duration:1},{value:48,duration:1},{value:50,duration:1},{value:52,duration:1},{value:54,duration:1},{value:56,duration:1},{value:58,duration:1}]},reqs:{reqp:"b"}},{id:238,attrs:17,name:"Oczyszczenie",desc:"Dmiesz w róg błyskawicznie oczyszczając swoich sojuszników z ogłuszeń oraz obrażeń rozłożonych w czasie.",stats:{"removestun-allies":[{value:1,duration:1}],"removedot-allies":[{value:1,duration:1}],"red-sa":[{value:2,duration:1},{value:4,duration:1},{value:6,duration:1},{value:8,duration:1},{value:10,duration:1},{value:12,duration:1},{value:14,duration:1},{value:16,duration:1},{value:18,duration:1},{value:20,duration:1}],energy:[{value:50,duration:1},{value:47,duration:1},{value:44,duration:1},{value:41,duration:1},{value:38,duration:1},{value:35,duration:1},{value:32,duration:1},{value:29,duration:1},{value:26,duration:1},{value:23,duration:1}]},reqs:{reqp:"h"}},{id:239,attrs:3,name:"Podwójne trafienie",desc:"Wystrzeliwujesz dwie strzały, jednak ich siła ciosu jest mniejsza.",stats:{energy:[{value:25,duration:1},{value:26,duration:1},{value:27,duration:1},{value:28,duration:1},{value:29,duration:1},{value:30,duration:1},{value:31,duration:1},{value:32,duration:1},{value:33,duration:1},{value:34,duration:1}],lowdmg_self:[{value:16,duration:1},{value:15,duration:1},{value:14,duration:1},{value:13,duration:1},{value:12,duration:1},{value:11,duration:1},{value:10,duration:1},{value:9,duration:1},{value:8,duration:1},{value:7,duration:1}],add_attacks:[{value:1,duration:1}],cooldown:[{value:3,duration:1}],"combo-skill":[{value:1,duration:1}],agi:[{value:.2,duration:1}]},reqs:{reqp:"t",reqw:"dis"}},{id:240,attrs:0,name:"Wygodne stroje",desc:"Dzięki unikalnej zdolności otrzymujesz więcej szybkości ataku z bonusów w przedmiotach i zyskujesz odporność na spowolnienie, którego źródłem są przedmioty przeciwnika, magia zimna i trucizna.\n# bonus dt. tylko zakładanych przedmiotów, których SA jest mnożone o dany procent",stats:{"sa-clothes":[{value:1,duration:1},{value:2,duration:1},{value:3,duration:1},{value:4,duration:1},{value:5,duration:1},{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1}],redslow:[{value:18,duration:1},{value:21,duration:1},{value:24,duration:1},{value:27,duration:1},{value:30,duration:1},{value:33,duration:1},{value:36,duration:1},{value:39,duration:1},{value:42,duration:1},{value:45,duration:1}]},reqs:{reqp:"t"}},{id:241,attrs:0,name:"Toksyczny wstrząs",desc:"Wszyscy zatruci przeciwnicy zadają mniejsze obrażenia (działa również na ataki specjalne). Efekt dotyczy wszystkich członków drużyny posiadających atak od trucizn.",stats:{"poison_lowdmg_per-enemies":[{value:3,duration:1},{value:4,duration:1},{value:5,duration:1},{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:8.5,duration:1},{value:9,duration:1},{value:9.5,duration:1},{value:10,duration:1}],"combo-pierce":[{value:1,duration:1}]},reqs:{reqp:"h",reqw:"dis,poison"}},{id:242,attrs:0,name:"Przeklinanie przedmiotów",desc:"Mroczne szepty i przeklęte symbole zakłócają magiczne atrybuty twoich przeciwników, osłabiając przywracane przez nich życie.",stats:{"heal_per-enemies":[{value:-1,duration:1},{value:-2,duration:1},{value:-3,duration:1},{value:-4,duration:1},{value:-5,duration:1},{value:-6,duration:1},{value:-7,duration:1},{value:-8,duration:1},{value:-9,duration:1},{value:-10,duration:1}]},reqs:{reqp:"t"}},{id:243,attrs:0,name:"Skupienie mocy",desc:"Ogromne skupienie woli pozwala ci na zwiększenie ilości many oraz energii i ich turowe przywracanie.",stats:{energybon:[{value:5,duration:1},{value:10,duration:1},{value:15,duration:1},{value:20,duration:1},{value:25,duration:1},{value:30,duration:1},{value:35,duration:1},{value:40,duration:1},{value:45,duration:1},{value:50,duration:1}],energygain:[{value:2,duration:1},{value:3,duration:1},{value:3,duration:1},{value:4,duration:1},{value:4,duration:1},{value:5,duration:1},{value:5,duration:1},{value:6,duration:1},{value:6,duration:1},{value:7,duration:1}],manabon:[{value:25,duration:1},{value:35,duration:1},{value:45,duration:1},{value:55,duration:1},{value:65,duration:1},{value:75,duration:1},{value:85,duration:1},{value:90,duration:1},{value:95,duration:1},{value:100,duration:1}],manastr:[{value:.05,duration:1},{value:.08,duration:1},{value:.1,duration:1},{value:.12,duration:1},{value:.14,duration:1},{value:.16,duration:1},{value:.18,duration:1},{value:.2,duration:1},{value:.22,duration:1},{value:.24,duration:1}],managain:[{value:2,duration:1},{value:4,duration:1},{value:6,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1},{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1}]},reqs:{reqp:"t"}},{id:244,attrs:1,name:"Emanujące strzały",desc:"Wystrzelenie pomiędzy przeciwników niewidzialnych strzał emanujących magią, które obniżają ataki krytyczne wszystkich przeciwników na kilka tur.",stats:{"critval-enemies":[{value:-12,duration:8},{value:-14,duration:8},{value:-16,duration:8},{value:-18,duration:8},{value:-20,duration:8},{value:-22,duration:8},{value:-24,duration:8},{value:-26,duration:8},{value:-28,duration:8},{value:-30,duration:8}],"critmval-enemies":[{value:-12,duration:8},{value:-14,duration:8},{value:-16,duration:8},{value:-18,duration:8},{value:-20,duration:8},{value:-22,duration:8},{value:-24,duration:8},{value:-26,duration:8},{value:-28,duration:8},{value:-30,duration:8}],mana:[{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1}],cooldown:[{value:8,duration:1}]},reqs:{reqp:"t",reqw:"dis"}},{id:245,attrs:0,name:"Rozdzierająca strzała",desc:"Strzały, które wystrzeliwujesz są kierowane w łączenia w zbroi przeciwnika. Zwiększa to posiadaną szansę na głęboką ranę i wzmacnia jej działanie.",stats:{wounddmgbon_perw:[{value:46,duration:1},{value:49,duration:1},{value:52,duration:1},{value:55,duration:1},{value:58,duration:1},{value:61,duration:1},{value:64,duration:1},{value:67,duration:1},{value:70,duration:1},{value:73,duration:1}],woundchance:[{value:1,duration:1},{value:2,duration:1},{value:3,duration:1},{value:4,duration:1},{value:5,duration:1},{value:5,duration:1},{value:6,duration:1},{value:6,duration:1},{value:7,duration:1},{value:7,duration:1}],"combo-wound":[{value:1,duration:1}]},reqs:{reqp:"h",reqw:"dis,wound"}},{id:246,attrs:3,name:"Fuzja żywiołów",desc:"Użycie odpowiedniej kombinacji zaklęć pozwala uwolnić moc pochodzącą z ich połączenia, aby zadać nieuchronne obrażenia przeciwnikowi.",stats:{"combo_dmg_hpp-target":[{value:2.1,duration:1},{value:2.2,duration:1},{value:2.3,duration:1},{value:2.4,duration:1},{value:2.5,duration:1},{value:2.6,duration:1},{value:2.7,duration:1},{value:2.8,duration:1},{value:2.9,duration:1},{value:3,duration:1}],"combo-max":[{value:4,duration:1}],mana:[{value:25,duration:1},{value:29,duration:1},{value:33,duration:1},{value:37,duration:1},{value:41,duration:1},{value:45,duration:1},{value:49,duration:1},{value:53,duration:1},{value:57,duration:1},{value:61,duration:1}]},reqs:{reqp:"m",reqw:"orb"}},{id:247,attrs:3,name:"Duszący pocisk",desc:"Koncentrując moc magiczną kierujesz w stronę przeciwnika pocisk zmniejszający siłę jego ataku.",stats:{lowdmg_enemy:[{value:5,duration:3},{value:5.5,duration:3},{value:6,duration:3},{value:6.5,duration:3},{value:7,duration:3},{value:7.5,duration:3},{value:8,duration:3},{value:8.5,duration:3},{value:9,duration:3},{value:9.5,duration:3}],"combo-skill":[{value:1,duration:1}],mana:[{value:24,duration:1},{value:26,duration:1},{value:28,duration:1},{value:30,duration:1},{value:33,duration:1},{value:37,duration:1},{value:41,duration:1},{value:47,duration:1},{value:53,duration:1},{value:60,duration:1}]},reqs:{reqp:"m"}},{id:248,attrs:25,name:"Kojące ochłodzenie",desc:"Podmuch magicznej energii leczy ciebie lub wybranego sojusznika. Każde kolejne uleczenie jest słabsze, malejąc o 25% wartości początkowej.",stats:{heal_per:[{value:23,duration:1},{value:26,duration:1},{value:29,duration:1},{value:32,duration:1},{value:35,duration:1},{value:38,duration:1},{value:41,duration:1},{value:44,duration:1},{value:47,duration:1},{value:50,duration:1}],cooldown:[{value:8,duration:1}],mana:[{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1}]},reqs:{reqp:"t"}},{id:249,attrs:9,name:"Odnowa mocy",desc:"Cicho recytujesz kanon, dzięki czemu przywracasz sobie część punktów many i energii. Każde kolejne użycie jest 10% słabsze od poprzedniego.",stats:{manarestore_per:[{value:23,duration:1},{value:26,duration:1},{value:29,duration:1},{value:32,duration:1},{value:35,duration:1},{value:38,duration:1},{value:41,duration:1},{value:44,duration:1},{value:47,duration:1},{value:50,duration:1}],energyrestore_per:[{value:23,duration:1},{value:26,duration:1},{value:29,duration:1},{value:32,duration:1},{value:35,duration:1},{value:38,duration:1},{value:41,duration:1},{value:44,duration:1},{value:47,duration:1},{value:50,duration:1}]},reqs:{reqp:"p"}},{id:250,attrs:0,name:"Krytyczna moc ognia",desc:"Krytyczne obrażenia od magii ognia zadają więcej obrażeń i szansa na ich wystąpienie jest zwiększona, jeżeli trafią wroga posiadającego poniżej 20% zdrowia. Efektu wzrostu szansy na cios krytyczny nie da się osłabić poprzez inne czary lub przewagę poziomową przeciwnika.",stats:{critmval_f:[{value:3,duration:1},{value:6,duration:1},{value:9,duration:1},{value:12,duration:1},{value:15,duration:1},{value:18,duration:1},{value:21,duration:1},{value:24,duration:1},{value:27,duration:1},{value:30,duration:1}],lastcrit:[{value:6,duration:1},{value:8,duration:1},{value:10,duration:1},{value:12,duration:1},{value:14,duration:1},{value:16,duration:1},{value:18,duration:1},{value:20,duration:1},{value:22,duration:1},{value:24,duration:1}],parry:[{value:2,duration:1}],firebon:[{value:.15,duration:1},{value:.18,duration:1},{value:.18,duration:1},{value:.21,duration:1},{value:.21,duration:1},{value:.24,duration:1},{value:.24,duration:1},{value:.27,duration:1},{value:.27,duration:1},{value:.3,duration:1}]},reqs:{reqw:"fire",reqp:"p"}},{id:251,attrs:0,name:"Krytyczna moc błyskawic",desc:"Krytyczne obrażenia od magii błyskawic zadają więcej obrażeń. Dodatkowo potrafisz przebijać się przez pancerz przeciwnika, a czas przebywania w stanie ogłuszenia jest krótszy.",stats:{critmval_l:[{value:3,duration:1},{value:6,duration:1},{value:9,duration:1},{value:12,duration:1},{value:15,duration:1},{value:18,duration:1},{value:21,duration:1},{value:24,duration:1},{value:27,duration:1},{value:30,duration:1}],pierce:[{value:1,duration:1},{value:1,duration:1},{value:2,duration:1},{value:2,duration:1},{value:3,duration:1},{value:3,duration:1},{value:4,duration:1},{value:4,duration:1},{value:5,duration:1},{value:5,duration:1}],lightbon:[{value:.15,duration:1},{value:.18,duration:1},{value:.18,duration:1},{value:.21,duration:1},{value:.21,duration:1},{value:.24,duration:1},{value:.24,duration:1},{value:.27,duration:1},{value:.27,duration:1},{value:.3,duration:1}]},reqs:{reqp:"p",reqw:"light"}},{id:252,attrs:0,name:"Krytyczna moc zimna",desc:"Krytyczne obrażenia od magii zimna występują częściej, zadają więcej obrażeń i mają 25% szans na obniżenie u przeciwnika efektów leczenia, których źródłem jest ich ekwipunek.",stats:{critmval_c:[{value:3,duration:1},{value:6,duration:1},{value:9,duration:1},{value:12,duration:1},{value:15,duration:1},{value:18,duration:1},{value:21,duration:1},{value:24,duration:1},{value:27,duration:1},{value:30,duration:1}],critpoison_per:[{value:45,duration:1},{value:50,duration:1},{value:55,duration:1},{value:60,duration:1},{value:65,duration:1},{value:70,duration:1},{value:75,duration:1},{value:80,duration:1},{value:85,duration:1},{value:90,duration:1}],crit:[{value:1,duration:1},{value:1,duration:1},{value:2,duration:1},{value:2,duration:1},{value:3,duration:1},{value:3,duration:1},{value:4,duration:1},{value:4,duration:1},{value:5,duration:1},{value:5,duration:1}],frostbon:[{value:.15,duration:1},{value:.18,duration:1},{value:.18,duration:1},{value:.21,duration:1},{value:.21,duration:1},{value:.24,duration:1},{value:.24,duration:1},{value:.27,duration:1},{value:.27,duration:1},{value:.3,duration:1}]},reqs:{reqp:"p",reqw:"frost"}},{id:253,attrs:0,name:"Krytyczny strzał",desc:"Częste celowanie w punkty witalne pozwoliło ci rozwinąć umiejętność zadawania większych obrażeń krytycznych z broni dystansowej. Ataki zawsze powodują zmniejszenie szybkości przeciwnika.",stats:{slow:[{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1}],critval:[{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1},{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1},{value:15,duration:1}],agi:[{value:.05,duration:1},{value:.06,duration:1},{value:.06,duration:1},{value:.07,duration:1},{value:.07,duration:1},{value:.08,duration:1},{value:.08,duration:1},{value:.09,duration:1},{value:.09,duration:1},{value:.1,duration:1}]},reqs:{reqp:"h",reqw:"dis"}},{id:254,attrs:3,name:"Gwałtowny strzał",desc:"Twój pocisk zostanie wystrzelony w znacznie krótszym czasie, co wpływa na szybkość załadowania kolejnej amunicji.",stats:{"red-sa":[{value:14,duration:1},{value:15,duration:1},{value:16,duration:1},{value:17,duration:1},{value:18,duration:1},{value:19,duration:1},{value:20,duration:1},{value:21,duration:1},{value:22,duration:1},{value:23,duration:1}],energy:[{value:30,duration:1},{value:31,duration:1},{value:32,duration:1},{value:33,duration:1},{value:34,duration:1},{value:36,duration:1},{value:38,duration:1},{value:40,duration:1},{value:42,duration:1},{value:44,duration:1}],cooldown:[{value:5,duration:1}]},reqs:{reqp:"t",reqw:"dis"}},{id:255,attrs:0,name:"Kruszące groty",desc:"Technika udoskonalania grotów sprawia, że szansa na przebicie pancerza przeciwnika zostaje zwiększona. Dodatkowo potrafisz wykonywać szybką strzałę, która skraca czas wykonywania twojej tury o 75%. Zadane przez ciebie trafienia krytyczne prowadzą do kumulacji punktów kombinacji.",stats:{fastarrow:[{value:1,duration:1},{value:1.5,duration:1},{value:2,duration:1},{value:2.5,duration:1},{value:3,duration:1},{value:3.5,duration:1},{value:4,duration:1},{value:4.5,duration:1},{value:5,duration:1},{value:5.5,duration:1}],pierce:[{value:3,duration:1},{value:4,duration:1},{value:5,duration:1},{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:8.5,duration:1},{value:9,duration:1},{value:9.5,duration:1},{value:10,duration:1}],"combo-crit":[{value:1,duration:1}],agi:[{value:.1,duration:1}]},reqs:{reqp:"t",reqw:"dis"}},{id:256,attrs:0,name:"Sztuka koncentracji",desc:"Wyjątkowe skupienie zwiększa skuteczność trafień twoich strzał oraz pozwala szybciej wydostawać się z efektu obezwładnienia.",stats:{decevade_per:[{value:1,duration:1},{value:1,duration:1},{value:2,duration:1},{value:2,duration:1},{value:3,duration:1},{value:3,duration:1},{value:4,duration:1},{value:4,duration:1},{value:5,duration:1},{value:5,duration:1}],redstun:[{value:13,duration:1},{value:16,duration:1},{value:19,duration:1},{value:22,duration:1},{value:25,duration:1},{value:28,duration:1},{value:31,duration:1},{value:34,duration:1},{value:37,duration:1},{value:40,duration:1}],agi:[{value:.05,duration:1},{value:.06,duration:1},{value:.06,duration:1},{value:.07,duration:1},{value:.07,duration:1},{value:.08,duration:1},{value:.08,duration:1},{value:.09,duration:1},{value:.09,duration:1},{value:.1,duration:1}]},reqs:{reqp:"h",reqw:"dis"}},{id:257,attrs:0,name:"Wzmożony ostrzał",desc:"Widząc słaniającego się na nogach przeciwnika, zadajesz mu większe obrażenia, jeżeli jego ilość punktów życia spadła poniżej 20%.",stats:{vulture_perw:[{value:9,duration:1},{value:10,duration:1},{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1},{value:15,duration:1},{value:16,duration:1},{value:17,duration:1},{value:18,duration:1}],agi:[{value:.05,duration:1},{value:.06,duration:1},{value:.06,duration:1},{value:.07,duration:1},{value:.07,duration:1},{value:.08,duration:1},{value:.08,duration:1},{value:.09,duration:1},{value:.09,duration:1},{value:.1,duration:1}]},reqs:{reqp:"t",reqw:"dis"}},{id:258,attrs:0,name:"Rozładowujący pocisk",desc:"Poznajesz sztukę wyprowadzania rozładowujących pocisków, które są znacznie trudniejsze do zablokowania.",stats:{decblock_per:[{value:2,duration:1},{value:3,duration:1},{value:4,duration:1},{value:5,duration:1},{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1},{value:11,duration:1}]},reqs:{reqp:"m"}},{id:259,attrs:0,name:"Uporczywość",desc:"Przyjmowanie obrażeń oraz zwalczanie trucizn i głębokich ran w swoim organizmie, pozwala się na nie uodpornić i zwiększyć skuteczność unikania pocisków.",stats:{act:[{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1},{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1},{value:15,duration:1}],woundred:[{value:2,duration:1},{value:4,duration:1},{value:6,duration:1},{value:8,duration:1},{value:10,duration:1},{value:12,duration:1},{value:14,duration:1},{value:16,duration:1},{value:18,duration:1},{value:20,duration:1}],evade_per:[{value:1,duration:1},{value:1,duration:1},{value:1,duration:1},{value:1,duration:1},{value:2,duration:1},{value:2,duration:1},{value:2,duration:1},{value:2,duration:1},{value:3,duration:1},{value:3,duration:1}]},reqs:{reqp:"b"}},{id:260,attrs:0,name:"Niewrażliwość na ogień",desc:"Znajomość magii pozwala ci lepiej zrozumieć naturę żywiołu ognia. Obrażenia otrzymywane od tego żywiołu oraz obrażenia fizyczne zostają zmniejszone, a posiadana przez ciebie absorpcja jest mniej podatna na zniszczenie.",stats:{resfire:[{value:1,duration:1},{value:1,duration:1},{value:2,duration:1},{value:2,duration:1},{value:3,duration:1},{value:3,duration:1},{value:4,duration:1},{value:4,duration:1},{value:5,duration:1},{value:5,duration:1}],redabdest_per:[{value:30,duration:1},{value:35,duration:1},{value:40,duration:1},{value:45,duration:1},{value:50,duration:1},{value:55,duration:1},{value:60,duration:1},{value:65,duration:1},{value:70,duration:1},{value:75,duration:1}],firebon:[{value:.05,duration:1},{value:.06,duration:1},{value:.06,duration:1},{value:.07,duration:1},{value:.07,duration:1},{value:.08,duration:1},{value:.08,duration:1},{value:.09,duration:1},{value:.09,duration:1},{value:.1,duration:1}]},reqs:{reqp:"t",reqw:"fire"}},{id:261,attrs:0,name:"Niewrażliwość na błyskawice",desc:"Znajomość magii pozwala ci lepiej zrozumieć naturę żywiołu błyskawic. Obrażenia otrzymywane od tego żywiołu zostają zmniejszone, a zadawane obrażenia w przeciwników zostają zwiększone jeżeli nie zostaną zredukowane.",stats:{reslight:[{value:1,duration:1},{value:1,duration:1},{value:2,duration:1},{value:2,duration:1},{value:3,duration:1},{value:3,duration:1},{value:4,duration:1},{value:4,duration:1},{value:5,duration:1},{value:5,duration:1}],crush_dmg_physical:[{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1}],lightbon:[{value:.05,duration:1},{value:.06,duration:1},{value:.06,duration:1},{value:.07,duration:1},{value:.07,duration:1},{value:.08,duration:1},{value:.08,duration:1},{value:.09,duration:1},{value:.09,duration:1},{value:.1,duration:1}]},reqs:{reqp:"t",reqw:"light"}},{id:262,attrs:0,name:"Mroźne sople",desc:"Śmiertelnie ostre pociski z lodu jakie wytwarzasz, potrafią przebić pancerz przeciwnika. Trafienia krytyczne magią lodu prowadzą do gromadzenia punktów kombinacji.",stats:{pierce:[{value:1,duration:1},{value:1,duration:1},{value:2,duration:1},{value:2,duration:1},{value:3,duration:1},{value:3,duration:1},{value:4,duration:1},{value:4,duration:1},{value:5,duration:1},{value:5,duration:1}],"combo-crit":[{value:1,duration:1}],frostbon:[{value:.05,duration:1},{value:.06,duration:1},{value:.06,duration:1},{value:.07,duration:1},{value:.07,duration:1},{value:.08,duration:1},{value:.08,duration:1},{value:.09,duration:1},{value:.09,duration:1},{value:.1,duration:1}]},reqs:{reqp:"m",reqw:"frost"}},{id:263,attrs:0,name:"Sprawność fizyczna",desc:"Zwiększona ilość punktów życia sprawia, że jesteś w stanie dłużej przyjmować ataki wroga. \n\n#hp bonus do życia; cplvl - poziom gracza do max 300",stats:{hp:[{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1}]},reqs:{}},{id:264,attrs:1,name:"Piętno bestii",desc:"Naznaczasz wszystkich twoich przeciwników, co powoduje zwiększenie przyjmowanych przez nich obrażeń. Rzucanie tej umiejętności wymaga jednak więcej czasu.",stats:{"taken_dmg_per-all":[{value:6,duration:8},{value:7,duration:8},{value:8,duration:8},{value:9,duration:8},{value:10,duration:8},{value:11,duration:8},{value:12,duration:8},{value:13,duration:8},{value:14,duration:8},{value:15,duration:8}],"red-sa":[{value:-35,duration:1}],energy:[{value:30,duration:1},{value:32,duration:1},{value:34,duration:1},{value:36,duration:1},{value:38,duration:1},{value:40,duration:1},{value:42,duration:1},{value:44,duration:1},{value:46,duration:1},{value:48,duration:1}],cooldown:[{value:8,duration:1}]},reqs:{reqp:"h"}},{id:265,attrs:0,name:"Destrukcyjne strzały",desc:"Ciosy krytyczne, które przebiły pancerz przeciwnika wzmacniają posiadane niszczenie pancerza. Masz również większą szansę zadać głęboką ranę.",stats:{critpierce_per:[{value:55,duration:1},{value:60,duration:1},{value:65,duration:1},{value:70,duration:1},{value:75,duration:1},{value:80,duration:1},{value:85,duration:1},{value:90,duration:1},{value:95,duration:1},{value:100,duration:1}],woundchance:[{value:1,duration:1},{value:1,duration:1},{value:1,duration:1},{value:2,duration:1},{value:2,duration:1},{value:2,duration:1},{value:3,duration:1},{value:3,duration:1},{value:3,duration:1},{value:3,duration:1}]},reqs:{reqp:"h",reqw:"wound"}},{id:266,attrs:9,name:"Wewnętrzny spokój",desc:"Tworzysz wokół siebie osłonę absorbującą wszystkie otrzymywane obrażenia.",stats:{immunity_to_dmg:[{value:1,duration:2}],cooldown:[{value:12,duration:1}],mana:[{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1}]},reqs:{reqp:"m",reqw:"orb"}},{id:267,attrs:0,name:"Zasadzka",desc:"Odpowiednie przygotowanie ataku sprawia, że trafienie w przeciwnika staje się prostsze.",stats:{decevade_per:[{value:.5,duration:1},{value:1,duration:1},{value:1.5,duration:1},{value:2,duration:1},{value:2.5,duration:1},{value:3,duration:1},{value:3.5,duration:1},{value:4,duration:1},{value:4.5,duration:1},{value:5,duration:1}]},reqs:{reqp:"b"}},{id:268,attrs:0,name:"Końskie zdrowie",desc:"Odpowiedni trening umożliwia zwiększenie maksymalnego zdrowia, odporności przed obrażeniami oraz zwiększenie przywracania punktów życia przez przedmioty leczące. Wzmocnienie nie działa na procentowe oraz pełne leczenie.",stats:{hp:[{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1}],healpower:[{value:5,duration:1},{value:10,duration:1},{value:15,duration:1},{value:20,duration:1},{value:25,duration:1},{value:30,duration:1},{value:35,duration:1},{value:40,duration:1},{value:45,duration:1},{value:50,duration:1}],dmg_from_player_per:[{value:-1,duration:1},{value:-1,duration:1},{value:-1,duration:1},{value:-2,duration:1},{value:-2,duration:1},{value:-2,duration:1},{value:-3,duration:1},{value:-3,duration:1},{value:-3,duration:1},{value:-4,duration:1}]},reqs:{}},{id:269,attrs:0,name:"Płatnerstwo",desc:"Nauka płatnerstwa pozwalająca zwiększać swój pancerz.",stats:{ac:[{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1}]},reqs:{}},{id:270,attrs:0,name:"Źródło potęgi",desc:"Nauka pozwalająca odnaleźć w sobie moc stanowiącą o własnej potędze.",stats:{dmg_to_npc_per:[{value:5.5,duration:1},{value:6,duration:1},{value:6.5,duration:1},{value:7,duration:1},{value:7.5,duration:1},{value:8,duration:1},{value:8.5,duration:1},{value:9,duration:1},{value:9.5,duration:1},{value:10,duration:1}]},reqs:{}},{id:271,attrs:7,name:"Okrzyk bojowy",desc:"Podczas nagłego ataku wydajesz z siebie niekontrolowany krzyk, co zwiększa szanse na zadanie ciosu krytycznego.",stats:{active_crit:[{value:9,duration:2},{value:10,duration:2},{value:11,duration:2},{value:12,duration:2},{value:13,duration:2},{value:14,duration:2},{value:15,duration:2},{value:16,duration:2},{value:17,duration:2},{value:18,duration:2}],sa_per:[{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1},{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1},{value:15,duration:1}],"combo-skill":[{value:1,duration:1}],cooldown:[{value:9,duration:1}]},reqs:{reqp:"w"}},{id:272,attrs:7,name:"Amok",desc:"Wpadasz w amok, sprawiając, że twoje ataki częściej trafiają krytycznie i leczą cię za część zadanych obrażeń.",stats:{vamp_time_per:[{value:10,duration:8},{value:11,duration:8},{value:11,duration:8},{value:12,duration:8},{value:12,duration:8},{value:13,duration:8},{value:13,duration:8},{value:14,duration:8},{value:14,duration:8},{value:15,duration:8}],active_crit:[{value:1,duration:8},{value:1,duration:8},{value:2,duration:8},{value:2,duration:8},{value:3,duration:8},{value:3,duration:8},{value:4,duration:8},{value:4,duration:8},{value:5,duration:8},{value:5,duration:8}],energy:[{value:32,duration:1},{value:34,duration:1},{value:36,duration:1},{value:38,duration:1},{value:40,duration:1},{value:42,duration:1},{value:44,duration:1},{value:46,duration:1},{value:48,duration:1},{value:50,duration:1}],cooldown:[{value:16,duration:1}]},reqs:{reqp:"b"}},{id:273,attrs:1,name:"Kula światłości",desc:"Dzięki boskiej światłości potrafisz przyzwać kulę, która zada przeciwnikowi obrażenia oraz wykradnie część jego many. Umiejętność nie wymaga walki w zwarciu.",stats:{"dmg-target_absolute":[{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1}],stealmana_per:[{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1},{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1},{value:15,duration:1}],cooldown:[{value:8,duration:1}]},reqs:{reqp:"p"}},{id:274,attrs:0,name:"Łaknienie magii",desc:"Każde wystrzelone trafienie krytyczne sprawia, że odzyskujesz część swoich zasobów.",stats:{engback:[{value:2.5,duration:1},{value:3,duration:1},{value:3.5,duration:1},{value:4,duration:1},{value:4.5,duration:1},{value:5,duration:1},{value:5.5,duration:1},{value:6,duration:1},{value:6.5,duration:1},{value:7,duration:1}]},reqs:{reqp:"t"}},{id:275,attrs:0,name:"Zaklinanie przedmiotów",desc:"Magiczne słowa i pradawne gesty nasycają ciebie i twoją drużynę tajemną mocą, zwiększając przywracane przez was życie.",stats:{"heal_per-allies":[{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1},{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1},{value:15,duration:1}]},reqs:{reqp:"t"}},{id:276,attrs:0,name:"Aura życia",desc:"Pod wpływem zdrowotnej aury, ty oraz wszyscy w drużynie, posiadacie większą pulę życia.",stats:{"hp_per-allies":[{value:1,duration:1},{value:2,duration:1},{value:3,duration:1},{value:4,duration:1},{value:5,duration:1},{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1}]},reqs:{reqp:"p"}},{id:277,attrs:0,name:"Rytualne szaty",desc:"Odpowiednie szaty chronią przed utratą skupienia podczas rzucania zaklęć oraz potrafią odbijać nadlatujące pociski. Spowolnienia z przedmiotów przeciwnika oraz trucizny i magii zimna zostają zmniejszone.",stats:{redslow:[{value:12,duration:1},{value:14,duration:1},{value:16,duration:1},{value:18,duration:1},{value:20,duration:1},{value:22,duration:1},{value:24,duration:1},{value:26,duration:1},{value:28,duration:1},{value:30,duration:1}],arrowblock:[{value:1,duration:1},{value:1,duration:1},{value:1,duration:1},{value:2,duration:1},{value:2,duration:1},{value:2,duration:1},{value:3,duration:1},{value:3,duration:1},{value:3,duration:1},{value:4,duration:1}],frostbon:[{value:.1,duration:1}],lightbon:[{value:.1,duration:1}],firebon:[{value:.1,duration:1}]},reqs:{reqp:"m"}},{id:278,attrs:0,name:"Zmiażdżenie",desc:"Jeśli duża część ataku przedostanie się przez pancerz przeciwnika, zadajesz dodatkowe obrażenia nieuchronne. Pasywnie umiejętność zapewnia dodatkową siłę ciosów krytycznych oraz szansę na osłabienie przywracania zdrowia przeciwnika trafionego krytycznie.",stats:{crush_dmg_physical:[{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1}],critpoison_per:[{value:23,duration:1},{value:26,duration:1},{value:29,duration:1},{value:32,duration:1},{value:35,duration:1},{value:38,duration:1},{value:41,duration:1},{value:44,duration:1},{value:47,duration:1},{value:50,duration:1}],critval:[{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1},{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1},{value:15,duration:1}]},reqs:{reqp:"w",reqw:"2h"}},{id:279,attrs:0,name:"Poszarpane ostrze",desc:"Drobne wypustki na broni pozwalają niszczyć i przebijać pancerz przeciwnika.",stats:{pierce:[{value:2.5,duration:1},{value:3,duration:1},{value:3.5,duration:1},{value:4,duration:1},{value:4.5,duration:1},{value:5,duration:1},{value:5.5,duration:1},{value:6,duration:1},{value:6.5,duration:1},{value:7,duration:1}],acdmg:[{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1}]},reqs:{reqp:"b",reqw:"1h"}},{id:283,attrs:3,name:"Demoniczne cięcie",desc:"Atakujesz trzykrotnie.\n# Umiejętność potwora.\n# Umiejętność wykorzystywana w: Wyznawca Ciemnych Mocy",stats:{add_attacks:[{value:2,duration:1}],energy:[{value:36,duration:1}]},reqs:{reqp:"b"}},{id:284,attrs:0,name:"Testowa 1",desc:"Inwestuj w nią punkty tylko jeśli zostałeś poproszony o jej przetestowanie.",stats:{pierceb:[{value:0,duration:1},{value:1,duration:1},{value:2,duration:1},{value:10,duration:1},{value:20,duration:1}]},reqs:{}},{id:285,attrs:1,name:"Krzyk Morskiej Furii",desc:"# Umiejętność potwora: kolos 50w Wakacje 2025 r.",stats:{"active_decblock_per-enemies":[{value:100,duration:40}]},reqs:{reqp:"w"}},{id:286,attrs:7,name:"Morski pakt",desc:"# Umiejętność potwora: kolos 170b Wakacje 2025 r.",stats:{vamp_time_per:[{value:75,duration:50}]},reqs:{reqp:"b"}},{id:287,attrs:1,name:"Opętanie",desc:"Umiejętność potwora powodująca zabicie gracza.\n# Umiejętność potwora.\n# Umiejętność wykorzystywana w: Kopalnia Krwawego Opętania",stats:{"dmg-target_physical":[{value:2e5,duration:1}],cooldown:[{value:1,duration:1}]},reqs:{reqp:"w"}},{id:288,attrs:1,name:"Wola sztormu",desc:"# Umiejętność potwora: kolos 130p Wakacje 2025 r.",stats:{active_add_light_cumulaction:[{value:5,duration:1}],"dmg-force-4_light-perw":[{value:150,duration:1}],mana:[{value:10,duration:1}]},reqs:{}},{id:289,attrs:3,name:"Uścisk wody",desc:"# Umiejętność potwora: kolos 210m Wakacje 2025 r.",stats:{slowfreeze_per:[{value:90,duration:2}],freeze:[{value:15,duration:1}],active_absorbdest_per:[{value:10,duration:1}],mana:[{value:50,duration:1}]},reqs:{reqp:"m"}},{id:290,attrs:9,name:"Morski pancerz",desc:"# Umiejętność potwora: kolos 210m Wakacje 2025 r.",stats:{lightshield_per:[{value:15,duration:14}],mana:[{value:219,duration:1}],cooldown:[{value:12,duration:1}]},reqs:{reqp:"m"}},{id:291,attrs:0,name:"Testowa 2",desc:"Inwestuj w nią punkty tylko jeśli zostałeś poproszony o jej przetestowanie.",stats:{redabdest_per:[{value:50,duration:1},{value:100,duration:1},{value:99,duration:1}]},reqs:{}},{id:292,attrs:9,name:"Burzowa ochrona",desc:"# Umiejętność dla potworów",stats:{immunity_to_dmg:[{value:1,duration:5}]},reqs:{}},{id:293,attrs:3,name:"Porażenie",desc:"Vonaros",stats:{"dmg_evade_hpp-target_light":[{value:1.8,duration:3},{value:1.9,duration:3},{value:2,duration:3},{value:2.1,duration:3},{value:2.2,duration:3},{value:2.3,duration:3},{value:2.4,duration:3},{value:2.5,duration:3},{value:2.6,duration:3},{value:2.7,duration:3}],active_acdmg_per:[{value:2.1,duration:1},{value:2.2,duration:1},{value:2.3,duration:1},{value:2.4,duration:1},{value:2.5,duration:1},{value:2.6,duration:1},{value:2.7,duration:1},{value:2.8,duration:1},{value:2.9,duration:1},{value:3,duration:1}],"combo-skill":[{value:1,duration:1}],active_add_light_cumulaction:[{value:1,duration:1}],mana:[{value:25,duration:1},{value:28,duration:1},{value:31,duration:1},{value:34,duration:1},{value:37,duration:1},{value:40,duration:1},{value:43,duration:1},{value:46,duration:1},{value:49,duration:1},{value:52,duration:1}],doublecastcost_per:[{value:100,duration:1}],lightbon:[{value:.15,duration:1}]},reqs:{}},{id:294,attrs:9,name:"Leczenie ran",desc:"Vonaros",stats:{heal_per:[{value:23,duration:1},{value:26,duration:1},{value:29,duration:1},{value:32,duration:1},{value:35,duration:1},{value:38,duration:1},{value:41,duration:1},{value:44,duration:1},{value:47,duration:1},{value:50,duration:1}],mana:[{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1}],cooldown:[{value:8,duration:1}]},reqs:{}},{id:295,attrs:7,name:"Błyskawiczny cios",desc:"Wyznawca Ciemnych Mocy",stats:{sa_per:[{value:13,duration:1},{value:16,duration:1},{value:19,duration:1},{value:22,duration:1},{value:25,duration:1},{value:28,duration:1},{value:31,duration:1},{value:34,duration:1},{value:37,duration:1},{value:40,duration:1}],"adddmg_physical-perw":[{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1},{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1},{value:15,duration:1}],energy:[{value:13,duration:1},{value:16,duration:1},{value:19,duration:1},{value:22,duration:1},{value:25,duration:1},{value:28,duration:1},{value:31,duration:1},{value:34,duration:1},{value:37,duration:1},{value:40,duration:1}],"combo-skill":[{value:1,duration:1}]},reqs:{}},{id:296,attrs:7,name:"Zadziorny atak",desc:"Wyznawca Ciemnych Mocy",stats:{active_acdmg_per:[{value:4.2,duration:1},{value:4.4,duration:1},{value:4.6,duration:1},{value:4.8,duration:1},{value:5,duration:1},{value:5.2,duration:1},{value:5.4,duration:1},{value:5.6,duration:1},{value:5.8,duration:1},{value:6,duration:1}],sa_per:[{value:11,duration:1},{value:12,duration:1},{value:13,duration:1},{value:14,duration:1},{value:15,duration:1},{value:16,duration:1},{value:17,duration:1},{value:18,duration:1},{value:19,duration:1},{value:20,duration:1}],"combo-skill":[{value:1,duration:1}],energy:[{value:15,duration:1},{value:17,duration:1},{value:19,duration:1},{value:21,duration:1},{value:23,duration:1},{value:25,duration:1},{value:27,duration:1},{value:29,duration:1},{value:31,duration:1},{value:33,duration:1}]},reqs:{}},{id:297,attrs:7,name:"Stłamszenie",desc:"Wyznawca Ciemnych Mocy",stats:{sa2_per:[{value:8,duration:2},{value:9,duration:2},{value:10,duration:2},{value:11,duration:2},{value:12,duration:2},{value:13,duration:2},{value:14,duration:2},{value:15,duration:2},{value:16,duration:2},{value:17,duration:2}],combo_lowdmg_enemy:[{value:10,duration:1}],"combo-max":[{value:3,duration:1}],energy:[{value:18,duration:1},{value:20,duration:1},{value:22,duration:1},{value:24,duration:1},{value:26,duration:1},{value:28,duration:1},{value:30,duration:1},{value:32,duration:1},{value:34,duration:1},{value:36,duration:1}],cooldown:[{value:2,duration:1}]},reqs:{}},{id:298,attrs:1,name:"Szadź",desc:"Szkielet Władcy Żywiołów",stats:{allslow_per:[{value:9.5,duration:8},{value:10,duration:8},{value:10.5,duration:8},{value:11,duration:8},{value:11.5,duration:8},{value:12,duration:8},{value:12.5,duration:8},{value:13,duration:8},{value:13.5,duration:8},{value:14,duration:8}],mana:[{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1}]},reqs:{}},{id:299,attrs:3,name:"Kula ognia",desc:"Szkielet Władcy Żywiołów",stats:{"adddmg_fire-perw":[{value:15,duration:1},{value:20,duration:1},{value:25,duration:1},{value:30,duration:1},{value:35,duration:1},{value:39,duration:1},{value:43,duration:1},{value:47,duration:1},{value:51,duration:1},{value:55,duration:1}],"dmg-target_fire-perw":[{value:15,duration:2},{value:16,duration:2},{value:17,duration:2},{value:18,duration:2},{value:19,duration:2},{value:20,duration:3},{value:21,duration:3},{value:22,duration:3},{value:23,duration:4},{value:24,duration:4}],"combo-skill":[{value:1,duration:1}],mana:[{value:27,duration:1},{value:34,duration:1},{value:41,duration:1},{value:48,duration:1},{value:55,duration:1},{value:62,duration:1},{value:69,duration:1},{value:76,duration:1},{value:83,duration:1},{value:90,duration:1}],cooldown:[{value:1,duration:1},{value:1,duration:1},{value:1,duration:1},{value:1,duration:1},{value:1,duration:1},{value:2,duration:1},{value:2,duration:1},{value:2,duration:1},{value:2,duration:1},{value:2,duration:1}]},reqs:{}},{id:300,attrs:0,name:"Niezwyciężoność",desc:"Opanowujesz sztukę zadawania obrażeń nieuchronnych.",stats:{dmgmulabsolute:[{value:.5,duration:1},{value:1,duration:1},{value:1.5,duration:1},{value:2,duration:1},{value:2.5,duration:1},{value:3,duration:1},{value:3.5,duration:1},{value:4,duration:1},{value:4.5,duration:1},{value:5,duration:1}]},reqs:{reqp:"w"}},{id:301,attrs:0,name:"Napięcie bojowe",desc:"Obrażenia od elektryczności łatwiej przechodzą przez opancerzenie przeciwnika.",stats:{critmval_l:[{value:1,duration:1},{value:2,duration:1},{value:3,duration:1},{value:4,duration:1},{value:5,duration:1},{value:6,duration:1},{value:7,duration:1},{value:8,duration:1},{value:9,duration:1},{value:10,duration:1}],acdmg:[{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1},{value:null,duration:1}]},reqs:{reqp:"p",reqw:"light"}},{id:302,attrs:0,name:"Nieuleczalne zaklęcia",desc:"Krytyczne pociski stają się trudniejsze do wyleczenia.",stats:{critpoison_per:[{value:7,duration:1},{value:9,duration:1},{value:11,duration:1},{value:13,duration:1},{value:15,duration:1},{value:17,duration:1},{value:19,duration:1},{value:21,duration:1},{value:23,duration:1},{value:25,duration:1}]},reqs:{reqp:"m"}},{id:303,attrs:0,name:"Mistrzowska kondycja",desc:"Wieloletnie treningi zapewniają dodatkowe pokłady energii i koncentracji podczas walki, co ułatwia unikanie ataków.",stats:{energybon:[{value:13,duration:1},{value:16,duration:1},{value:19,duration:1},{value:22,duration:1},{value:25,duration:1},{value:28,duration:1},{value:31,duration:1},{value:34,duration:1},{value:37,duration:1},{value:40,duration:1}],evade_per:[{value:1,duration:1},{value:1,duration:1},{value:2,duration:1},{value:2,duration:1},{value:3,duration:1},{value:3,duration:1},{value:4,duration:1},{value:4,duration:1},{value:5,duration:1},{value:5,duration:1}]},reqs:{reqp:"t"}},{id:304,attrs:0,name:"Przewaga w terenie",desc:"Wykorzystując otoczenie, celniej uderzasz w odsłonięte punkty przeciwnika. Wszelkie niezredukowane obrażenia stają się bardziej niebezpieczne.",stats:{dmgmulabsolute:[{value:.5,duration:1},{value:1,duration:1},{value:1.5,duration:1},{value:2,duration:1},{value:2.5,duration:1},{value:3,duration:1},{value:3.5,duration:1},{value:4,duration:1},{value:4.5,duration:1},{value:5,duration:1}]},reqs:{reqp:"h"}}],lx=["combo-wound","combo-pierce","combo-crit","combo-block","combo-evade"],lj={w:{},p:{},b:{},m:{},t:{},h:{}};for(let e of lC)for(let t of lx)if(e.stats[t]){let n=lR[e.id];for(let i of e.reqs.reqp)lj[i]&&(lj[i][t]=n)}

        function lL(e,t){return lj[e]?.[t]??1/0}!function(e){var t;let n=ez.child("VSkills"),i=!1;(t=e.Flag||(e.Flag={}))[t.NONE=0]="NONE",t[t.SPELL=1]="SPELL",t[t.SUM=2]="SUM",t[t.MELEE=4]="MELEE",t[t.SELF=8]="SELF",t[t.FRIEND=16]="FRIEND";let a={spl:1,sum:2,melee:4,self:8,friend:16};async function r(){let e=await fetch("https://public-api.margonem.pl/we_get/skills/"),t=(function(e){if("string"!=typeof e)throw TypeError("First argument must be a string");if(""===e)return[];var t,n=e.match(lO);return n&&n[1]&&(t=n[1]),lA(/*@__PURE__*/n6(o9)(e),null,t)})((await e.text()).split("</head>")[1]).find(e=>lI(e)&&"table"==e.name),i=t?.children.find(e=>lI(e)&&"tbody"==e.name);if(!i){n.error("fetchSkillList: did not find table in parsed HTML");return}let r=[];for(let e of i.children.filter(e=>lI(e)&&"tr"==e.name)){let[t,i,o,l,s,u,d,c]=e.children.filter(e=>lI(e)&&"td"==e.name).map(e=>e.children.filter(e=>e.type===th.Text).map(e=>e.data.trim()).join("")),p={id:parseInt(t),attrs:function(e){let t=0;for(let i of e.trim().split(" ").filter(e=>e.trim().length)){let e=a[i];void 0===e?n.warn(`invalid skill flag: ${i}`):t|=e}return t}(i),name:o,desc:l,stats:function(e){let t={};for(let n of e.split(";")){if(""==n)continue;let[e,i]=n.split("=");t[e]=i.split(",").map(e=>{let t={value:0,duration:1},n=e.split("@");return t.value=Number(n[0]),t.duration=n.length>1?Number(n[1]):1,t})}return t}(d),reqs:function(e){let t={};for(let n of e.split(";")){if(""==n)continue;let[e,i]=n.split("=");t[e]=i}return t}(c)};r.push(p)}return r}let o=!1,l=null,s=[];async function u(e){if(o){s.push(e);return}if(null!=l){e();return}for(let t of(o=!0,l=i?await r():lC,o=!1,e(),s))t()}e.onReady=u,e.getList=function(){return l};let d=null;e.getByID=function(e){if(!l.length)return null;if(!d)for(let e of(d={},l))d[e.id]=e;return d[e]??null},e.checkFlag=function(e,t){return(e.attrs&t)==t}}(tf||(tf={})),function(e){let t=ez.child("VSkillEffect");e.EffectData=[{name:"absagain_per",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"absorb_per",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"absorbd",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"absorbm_per",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"ac",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"ac_per",friendlyName:"Wzmocnienie pancerza",active:!0,appliesEffect:!0,targetAll:!1},{name:"acdmg",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"achpp_per",friendlyName:"Kamienna skóra",active:!0,appliesEffect:!0,targetAll:!1},{name:"acshield_per",friendlyName:"Osłona tarczą",active:!0,appliesEffect:!0,targetAll:!1,targetSelf:!0},{name:"act",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"actdmg",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"active_acdmg_per",friendlyName:"",active:!0,appliesEffect:!1,targetAll:!1},{name:"active_acdmg_physical-perw",friendlyName:"",active:!0,appliesEffect:!1,targetAll:!1},{name:"active_crit",friendlyName:"Zwiększenie szansy na krytyk",elapsesImmidiately:!0,active:!0,appliesEffect:!0,targetSelf:!0,targetAll:!1},{name:"active_crit-allies",stackName:"active_crit",friendlyName:"Zwiększenie szansy na krytyk",active:!0,appliesEffect:!0,targetAll:!0,targetSelf:!0},{name:"active_decevade_per",friendlyName:"",active:!0,appliesEffect:!1,targetAll:!1},{name:"active_redstun",friendlyName:"Redukcja ogłuszenia",active:!0,appliesEffect:!0,targetAll:!1,targetSelf:!0},{name:"add_attacks",friendlyName:"",active:!0,appliesEffect:!1,targetAll:!1},{name:"adddmg_fire-perw",friendlyName:"",active:!0,appliesEffect:!1,targetAll:!1},{name:"adddmg_physical-perw",friendlyName:"",active:!0,appliesEffect:!1,targetAll:!1},{name:"adrenalin_evade_per",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"adrenalin_evade_threshold_per",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"adrenalin_reddest_per_sum",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"adrenalin_reddest_threshold_per",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"adrenalin_sa_per",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"adrenalin_sa_threshold_per",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"agi",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"alllowdmg",friendlyName:"Redukcja zadawanych obrażeń",active:!0,appliesEffect:!0,targetAll:!0,targetEnemy:!0},{name:"allslow_per",friendlyName:"Spowolnienie",active:!0,appliesEffect:!0,targetAll:!0},{name:"antidote",friendlyName:"Odporność na truciznę",active:!0,appliesEffect:!0,targetAll:!1},{name:"arrowblock",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"aura-ac_per",stackName:"ac_per",friendlyName:"Wzmocnienie pancerza",active:!0,appliesEffect:!0,targetAll:!0},{name:"aura-adddmg2_per-meele",friendlyName:"Błogosławieństwo mieczy",active:!0,appliesEffect:!0,targetAll:!0,targetSelf:!0},{name:"aura-resall",friendlyName:"Wzmocnienie odporności",active:!0,appliesEffect:!0,targetAll:!0},{name:"aura-sa_per",friendlyName:"Aura SA",active:!0,appliesEffect:!0,targetAll:!0},{name:"bandage_per",friendlyName:"",active:!0,appliesEffect:!1,targetAll:!1},{name:"blok_per",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"combo-block",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"combo-crit",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"combo-max",friendlyName:"",active:!0,appliesEffect:!1,targetAll:!1},{name:"combo-pierce",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"combo-skill",friendlyName:"",active:!0,appliesEffect:!1,targetAll:!1},{name:"combo-wound",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"combo_dmg_hpp-target",friendlyName:"",active:!0,appliesEffect:!1,targetAll:!1},{name:"combo_energyrestore_per",friendlyName:"",active:!0,appliesEffect:!1,targetAll:!1},{name:"combo_heal_per",friendlyName:"",active:!0,appliesEffect:!1,targetAll:!1},{name:"combo_lowdmg_enemy",friendlyName:"",active:!0,appliesEffect:!1,targetAll:!1},{name:"contra",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"cooldown",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"crit",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"critmval-allies",friendlyName:"Siła krytyka magicznego",active:!0,appliesEffect:!0,targetAll:!0},{name:"critmval-enemies",friendlyName:"Siła krytyka magicznego",active:!0,appliesEffect:!0,targetAll:!0},{name:"critmval_c",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"critmval_f",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"critmval_l",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"critpierce_per",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"critpoison_per",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"critrage_perw",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"critsa_per",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"critslow_per",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"critval",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"critval-allies",friendlyName:"Siła krytyka fizycznego",active:!0,appliesEffect:!0,targetAll:!0},{name:"critval-enemies",friendlyName:"Siła krytyka fizycznego",active:!0,appliesEffect:!0,targetAll:!0},{name:"critwound",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"crush_dmg_per",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"crush_threshold_per",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"decevade_per",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"distract",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"disturb",friendlyName:"Rozproszenie",active:!0,appliesEffect:!0,targetAll:!1},{name:"disturb_crit",friendlyName:"Redukcja szansy na krytyka",active:!0,appliesEffect:!0,targetAll:!1},{name:"disturb_pierce",friendlyName:"Redukcja szansy na przebicie",active:!0,appliesEffect:!0,targetAll:!1},{name:"dmg-swing_physical-perw",friendlyName:"",active:!0,appliesEffect:!1,targetAll:!1},{name:"dmg-target_fire-perw",friendlyName:"",active:!0,appliesEffect:!1,targetAll:!1},{name:"dmg-target_physical",friendlyName:"",active:!0,appliesEffect:!1,targetAll:!1},{name:"dmg_evade-target_fire-perw",friendlyName:"",active:!0,appliesEffect:!1,targetAll:!1},{name:"dmg_evade_hpp-target_light",friendlyName:"",active:!0,appliesEffect:!1,targetAll:!1},{name:"dmg_from_npc_per",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"dmg_from_player_per",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"dmg_to_npc_per",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"doublecastcost_per",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"en-regen",friendlyName:"Dodatkowa regeneracja energii",active:!0,appliesEffect:!0,targetAll:!1},{name:"energy",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"energybon",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"energygain",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"energyout",friendlyName:"Zamroczenie",active:!0,appliesEffect:!0,targetAll:!1,targetSelf:!0,elapsesImmidiately:!0},{name:"energyrestore_per",friendlyName:"",active:!0,appliesEffect:!1,targetAll:!1},{name:"engback",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"evade_per",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"fastarrow",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"firebon",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"freeze",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"frostbon",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"heal1_per",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"heal_per",friendlyName:"",active:!0,appliesEffect:!1,targetAll:!1},{name:"heal_per-allies",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"heal_per-enemies",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"healall_per",friendlyName:"",active:!0,appliesEffect:!1,targetAll:!1},{name:"healpower",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"hp",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"hp_per-allies",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"hpbon",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"immunity_to_dmg",friendlyName:"Nieśmiertelność",active:!0,appliesEffect:!0,targetAll:!1},{name:"injure",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"lastcrit",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"lightbon",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"lightshield_per",friendlyName:"Porażająca tarcza",active:!0,appliesEffect:!0,targetAll:!1},{name:"lowdmg_enemy",friendlyName:"Redukcja zadawanych obrażeń",active:!0,appliesEffect:!0,targetAll:!1},{name:"lowdmg_self",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"lowheal_per-enemies",friendlyName:"Jadowity podmuch",active:!0,appliesEffect:!0,targetAll:!0,targetEnemy:!0},{name:"mana",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"manabon",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"manaendest",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"managain",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"manarestore_per",friendlyName:"",active:!0,appliesEffect:!1,targetAll:!1},{name:"manastr",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"of-crit",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"of-critval",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"of-str",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"of-thirdatt",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"of-wounddmgbon_perw",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"parry",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"pcontra",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"perdmg",friendlyName:"Zwiększenie zadawanych obrażeń",active:!0,appliesEffect:!0,targetAll:!1,targetSelf:!0},{name:"perdmg-allies",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"pierce",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"poison_lowdmg_per-enemies",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"poisonbon_poison-perw",friendlyName:"",active:!0,appliesEffect:!1,targetAll:!1},{name:"rage",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"rage_3turns",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"red-sa",friendlyName:"",active:!0,appliesEffect:!1,targetAll:!1},{name:"redabdest_per",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"redacdmg_per",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"reddest_per",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"redslow",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"redstun",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"removeslow-allies",friendlyName:"",active:!0,appliesEffect:!1,targetAll:!1},{name:"removestun-allies",friendlyName:"",active:!0,appliesEffect:!1,targetAll:!1},{name:"resdmg",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"resfire",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"resfire_per",friendlyName:"Odporność na ogień",active:!0,appliesEffect:!0,targetAll:!1},{name:"resfrost",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"resfrost_per",friendlyName:"Odporność na zimno",active:!0,appliesEffect:!0,targetAll:!1},{name:"reslight",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"reslight_per",friendlyName:"Odporność na błyskawice",active:!0,appliesEffect:!0,targetAll:!1},{name:"sa-clothes",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"sa1",friendlyName:"",active:!0,appliesEffect:!1,targetAll:!1},{name:"sa2_per",friendlyName:"Przyspieszenie",active:!0,appliesEffect:!0,targetAll:!1,targetSelf:!0},{name:"sa_per",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"shout",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"slowfreeze_per",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"stealmana_per",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"stinkbomb",friendlyName:"Śmierdzący pocisk",active:!0,appliesEffect:!0,targetAll:!1},{name:"stinkbomb_crit",friendlyName:"Redukcja szansy na krytyka",active:!0,appliesEffect:!0,targetAll:!1},{name:"stinkbomb_pierce",friendlyName:"Redukcja szansy na przebicie",active:!0,appliesEffect:!0,targetAll:!1},{name:"str1h",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"str2h",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"stun",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"sunshield_per",friendlyName:"Tarcza słońca",active:!0,appliesEffect:!0,targetAll:!1},{name:"swing",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"taken_dmg_per",friendlyName:"Piętno bestii",active:!0,appliesEffect:!0,targetAll:!1},{name:"taken_dmg_per-all",stackName:"taken_dmg_per",friendlyName:"Piętno bestii",active:!0,appliesEffect:!0,targetAll:!0},{name:"taken_dmg_per-row",stackName:"taken_dmg_per",friendlyName:"Piętno bestii",active:!0,appliesEffect:!0,targetRow:!0,targetAll:!1},{name:"vamp_time_per",friendlyName:"Krwiożerczy szał",elapsesImmidiately:!0,active:!0,appliesEffect:!0,targetSelf:!0,targetAll:!1},{name:"vulture_perw",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"woundchance",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"wounddmgbon_perw",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"woundred",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1},{name:"active_block_per",friendlyName:"Zwiększenie bloku",active:!0,appliesEffect:!0,targetAll:!1},{name:"active_decblock_per",friendlyName:"Redukcja bloku przeciwnika",active:!0,appliesEffect:!0,targetAll:!1,targetSelf:!0,elapsesImmidiately:!0},{name:"active_decblock_per-enemies",friendlyName:"Redukcja bloku",active:!0,appliesEffect:!0,targetAll:!0},{name:"active_absorbdest_per",friendlyName:"",active:!0,appliesEffect:!1,targetAll:!1},{name:"ac2_per",friendlyName:"",active:!1,appliesEffect:!1,targetAll:!1}];let n={};for(let t of e.EffectData)n[t.name]=t;function i(e,t){{let n=Number(e.get(t));return isNaN(n)?0:n}}e.getByName=function(e){return n[e]??null},e.getEffectValue=i;let a=0;function r(){return a++}e.getNextID=r,e.process=function(n,a,o,l){let s=e.getByName(a);if(!s){t.debug(`unregistered skill effect: ${a}`);return}let u=n.has("tcustom");if(s.active){switch(s.name){case"add_attacks":for(let e=0;e<l[0].value;++e)n.caster.addTempEffect(ty.TempEffect.STRIKE_IS_ADD_ATTACK);break;case"heal_per":u||n.caster.setUsedHeal();break;case"healall_per":u||n.caster.setUsedGroupHeal();break;case"bandage_per":u||n.caster.setUsedBandage();break;case"removestun-allies":for(let e of Object.values(n.battle.getWarriors()).filter(e=>e.getData().team==n.caster.getData().team))e.cleanseStun();break;case"removeslow-allies":for(let e of Object.values(n.battle.getWarriors()).filter(e=>e.getData().team==n.caster.getData().team))e.cleanseSlow();break;case"combo-skill":n.caster.addCombo();break;case"combo-max":n.caster.clearCombo()}if(s.appliesEffect){var d,c,p,h;let e=null;e=s.targetSelf?n.caster:s.targetEnemy?Object.values(n.battle.getWarriors()).find(e=>e.getData().team!=n.caster.getData().team):n.target;let t=s.targetRow?(d=n.battle,c=e,Object.values(d.getWarriors()).filter(e=>e.getData().y==c.getData().y)):s.targetAll?(p=n.battle,h=e,Object.values(p.getWarriors()).filter(e=>e.getData().team==h.getData().team)):[e],a=i(n,s.name),f={id:r(),name:s.stackName??s.name,friendlyName:s.friendlyName,value:a,elapsed:s.elapsesImmidiately&&o&&tf.checkFlag(o,tf.Flag.SUM)?1:0,minDuration:l[0].duration,maxDuration:l[l.length-1].duration,caster:n.caster};for(let e of t){let t=rm(f);e==n.caster&&s.targetAll&&!u&&(t.value=t.value/2),e.addEffect(t,u)}}}}}(tm||(tm={})),(tg||(tg={})).process=function(e,t,n){let i=void 0!==e.get("-evade"),a=parseInt(n);switch(t){case"-contra":e.target.addTempEffect(ty.TempEffect.STRIKE_IS_COUNTER);break;case"+legbon_curse":case"+mcurse":e.target.applyCurse();break;case"-legbon_glare":e.caster.applyGlare();break;case"+distract":i||e.target.applyDisturb();break;case"-legbon_cleanse":e.target.cleanseSlow(),e.target.cleanseStun(),e.target.cleanseDoT();break;case"+stun":case"+freeze":e.target.applyStun();break;case"+stun2":case"+stun2-f":case"+stun2-c":case"+stun2-l":case"+stun2-d":e.target.applyStun(2);break;case"+acdmg":e.target.destroyAc(a);break;case"+resdmg":e.target.destroyRes(a);break;case"+legbon_holytouch":e.caster.overwriteEffect({id:tm.getNextID(),name:"legbon_holytouch",friendlyName:"Dotyk anioła",minDuration:3,maxDuration:3,elapsed:0,caster:e.caster,value:0});break;case"+legbon_anguish":e.target.overwriteEffect({id:tm.getNextID(),name:"legbon_anguish",friendlyName:"Krwawa udręka",minDuration:5,maxDuration:5,elapsed:0,caster:e.caster,value:0});break;case"+legbon_frenzy_main":e.caster.setFrenzyMainHand(a);break;case"+legbon_frenzy_off":e.caster.setFrenzyOffHand(a);break;case"legbon_lastheal":{let t=n.split(",")[1].split("(")[0].trim(),i=e.battle.getWarriorByName(t);i?i.setUsedLastHeal():oe("VStrikeEffect: legbon_lastheal target not found");break}case"+superspell-dispel":e.caster.clearPreparedSupercast(),e.target.clearPreparedSupercast();break;case"shout":{let t=n.split(","),i=e.has("skillId")?Number(e.get("skillId")):-1,a=tf.getByID(i),r=a?.stats.shout?.[0]?.duration??2;for(let n of t){let t=e.battle.getWarriorByName(n.trim());t?t.applyShout(e.caster,r):oe(`VStrikeEffect: shout target not found: ${n}`)}break}case"+wound":lL(e.caster.getData().prof,"combo-wound")<=e.caster.getData().lvl&&e.caster.addCombo();break;case"+pierce":break;case"+crit":lL(e.caster.getData().prof,"combo-crit")<=e.caster.getData().lvl&&e.caster.addCombo();break;case"-blok":lL(e.target.getData().prof,"combo-block")<=e.target.getData().lvl&&e.target.addCombo();break;case"-evade":lL(e.target.getData().prof,"combo-evade")<=e.target.getData().lvl&&e.target.addCombo()}},function(e){var t;let n=ez.child("VWarrior");(t=e.TempEffect||(e.TempEffect={}))[t.STRIKE_IS_ADD_ATTACK=0]="STRIKE_IS_ADD_ATTACK",t[t.STRIKE_IS_COUNTER=1]="STRIKE_IS_COUNTER";let i={id:-1,name:"ErrorFallbackWarrior",npc:1,hpp:0,team:1,lvl:0,prof:"w",icon:"",y:0};e.Warrior=class{constructor(e,t){this.effects={},this.effectsDeduplicated=null,this.tempEffects=[],this.isDisabled=!1,this.disableSource="",this.isStunnedCount=0,this.destroyedAc=0,this.destroyedResFire=0,this.destroyedResLight=0,this.destroyedResFrost=0,this.destroyedAct=0,this.usedHealCount=0,this.usedBandageCount=0,this.usedGroupHealCount=0,this.usedLastHeal=!1,this.preparedSupercast="",this.shoutTarget=null,this.shoutTurns=0,this.frenzyMainHand=0,this.frenzyOffHand=0,this.combo=0,this.wrrTurn=0,this.remoteWrrTurn=-1,this.sa=0,this.at=0,this.dAt=0,this.d=e,this.battle=t}getId(){return this.d.id}getName(){return this.d.name}getData(){return this.d??i}getIsNpc(){return this.d.id<0}setUsedHeal(){this.usedHealCount+=1}setUsedBandage(){this.usedBandageCount+=1}setUsedGroupHeal(){this.usedGroupHealCount+=1}setUsedLastHeal(){this.usedLastHeal=!0}applyDisabled(e){this.isDisabled=!0,e?this.setDisableSource(e):this.setDisableSource("")}setDisableSource(e){this.disableSource=e}applyCurse(){this.applyDisabled("klątwa")}applyGlare(){this.applyDisabled("oślepienie")}applyDisturb(){this.applyDisabled("wytrącenie z równowagi")}applyStun(e=1){this.isStunnedCount=Math.max(this.isStunnedCount,e)}cleanseStun(){this.isStunnedCount=0}cleanseDoT(){this.removeEffect("legbon_anguish")}cleanseSlow(){this.removeEffect("allslow_per")}destroyAc(e){this.destroyedAc+=e}destroyRes(e){this.destroyedResFire+=e,this.destroyedResLight+=e,this.destroyedResFrost+=e}destroyResFire(e){this.destroyedResFire+=e}destroyResLight(e){this.destroyedResLight+=e}destroyResFrost(e){this.destroyedResFrost+=e}destroyAct(e){this.destroyedAct+=e}setPreparedSupercast(e){this.preparedSupercast=e}applyShout(e,t){this.shoutTarget=e,this.shoutTurns=t}clearPreparedSupercast(){this.setPreparedSupercast("")}addCombo(){this.combo+=1}clearCombo(){this.combo=0}setFrenzyMainHand(e){this.frenzyMainHand=e}setFrenzyOffHand(e){this.frenzyOffHand=e}getUsedHealCount(){return this.usedHealCount}getUsedBandageCount(){return this.usedBandageCount}getUsedGroupHealCount(){return this.usedGroupHealCount}getUsedLastHeal(){return this.usedLastHeal}getIsDisabled(){return this.isDisabled}getDisableSource(){return this.disableSource}getIsCursed(){return this.getIsDisabled()}getIsGlared(){return this.getIsDisabled()}getIsStunnedCount(){return this.isStunnedCount}getIsDisturbedCount(){return this.getIsDisabled()?1:0}getDestroyedAc(){return this.destroyedAc}getDestroyedResFire(){return this.destroyedResFire}getDestroyedResLight(){return this.destroyedResLight}getDestroyedResFrost(){return this.destroyedResFrost}getDestroyedAct(){return this.destroyedAct}getPreparedSupercast(){return this.preparedSupercast}getShoutTarget(){return this.shoutTurns>0?this.shoutTarget:null}getShoutTurns(){return this.shoutTurns}getCombo(){return this.combo}getFrenzyMainHand(){return this.frenzyMainHand}getFrenzyOffHand(){return this.frenzyOffHand}addTempEffect(e){this.tempEffects.push(e)}overwriteEffect(e){this.effectsDeduplicated=null,e.caster==this&&(e.elapsed-=1),this.effects[e.name]=[e]}removeEffect(e){this.effectsDeduplicated=null,delete this.effects[e]}addEffect(e,t){this.effectsDeduplicated=null,this.effects[e.name]||(this.effects[e.name]=[]);let n=this.effects[e.name];e.caster!=this||t||(e.elapsed-=1);let i=0;for(;i<n.length&&n[i].value>e.value;)++i;n.splice(i,0,e)}consumeTempEffect(e){let t=this.tempEffects.indexOf(e);return t>-1&&(this.tempEffects.splice(t,1),!0)}advanceEffects(){for(let e in this.effectsDeduplicated=null,this.shoutTurns>0&&(this.shoutTurns-=1),this.effects){let t=this.effects[e];for(let e=0;e<t.length;++e){let n=t[e];n.elapsed+=1,n.elapsed>=n.maxDuration&&(t.splice(e,1),--e)}}}updateDeduplicatedEffects(){for(let e in this.effectsDeduplicated={},this.effects){let t=this.effectsDeduplicated[e]=[],n=this.effects[e],i={};for(let e of n)i[e.caster.getId()]||(i[e.caster.getId()]=!0,t.push(e))}}getActiveEffects(){return this.effectsDeduplicated||this.updateDeduplicatedEffects(),this.effectsDeduplicated}advanceCooldowns(){}consumeDisabledLog(e){this.isDisabled=!1,this.consumeLostTurn(e)}consumeCurseLog(e){this.consumeLostTurn(e)}consumeGlareLog(e){this.consumeLostTurn(e)}consumeDisturbLog(e){this.consumeLostTurn(e)}consumeStunnedLog(e){this.isStunnedCount>0&&(this.isStunnedCount-=1),this.consumeLostTurn(e)}consumeTurnLossLog(e){this.getIsStunnedCount()>0?this.consumeStunnedLog(e):this.consumeDisabledLog(e)}consumeStepLog(e){this.consumeTurnAction(e)}consumeLostTurn(e){this.consumeTurnAction(e)}consumeTurnAction(e){if(!this.consumeTempEffect(0)){if(this.battle.getLastConsumedTSpellNpc()==this){n.debug(`${this.getName()}: deduplicating turn after tspell`),this.battle.setLastConsumedTSpellNpc(null);return}e.has("tspell")&&!e.has("skillId")?this.battle.setLastConsumedTSpellNpc(this):this.battle.setLastConsumedTSpellNpc(null),this.wrrTurn+=1,this.consumeTempEffect(1)||this.advanceCooldowns(),this.advanceEffects()}}consumeCasterLog(e){if(e.each((t,n)=>{tg.process(e,t,n)}),tb.logIsStrike(e)||this.getIsNpc()&&tb.logIsOthDmg(e))this.consumeTurnAction(e);else if(e.has("skillId")){let t=tf.getByID(parseInt(e.get("skillId")));for(let n in t.stats)tm.process(e,n,t,t.stats[n]);tf.checkFlag(t,tf.Flag.SUM)||this.consumeTurnAction(e)}else e.has("tspell")?(this.clearPreparedSupercast(),this.consumeTurnAction(e)):e.has("prepare")&&(""!=this.getPreparedSupercast()?this.consumeTurnAction(e):n.debug("skipped prepare turn action: "+e.get("prepare")),this.setPreparedSupercast(e.get("prepare")))}setRemoteWrrTurn(e){this.remoteWrrTurn=e}getRemoteWrrTurn(){return this.remoteWrrTurn}getWrrTurn(){return this.wrrTurn}setSa(e){this.sa=e}getSa(){return this.sa}getAt(){return this.at}setAt(e){this.at=e}getDeltaAt(){return this.dAt}setDeltaAt(e){this.dAt=e}}}(ty||(ty={})),function(e){var t;let n=/Turn:([0-9]+) \/ Time:(.*?) \/ WrrTurn:([0-9]+) \/ (.*) \//,i=/(.*?):(.*?),(.*)/;(t=e.InfoType||(e.InfoType={}))[t.Turn=0]="Turn",t[t.SA=1]="SA",e.tryParseLog=function(e){let t;if(!e.has("txt"))return null;let a=e.get("txt");if(t=a.match(n))return{type:0,globalTurn:Number(t[1]),globalTime:Number(t[2]),warriorName:t[4],warriorTurn:Number(t[3])};if(a.startsWith("SA, AT /")){let e={type:1,entries:[]};for(let n of a.split("/"))(t=n.match(i))&&e.entries.push({name:t[1].trim(),sa:Number(t[2]),at:Number(t[3])});return e}return null}}(tv||(tv={})),function(e){let t={"Plaga z Otchłani":{allslow_per:{value:25,duration:8}},"Świąteczna pieśń":{perdmg:{value:20,duration:8}},"Duch maszyny":{stun:{value:50,duration:8}},"Szanta z Latającego Holendra":{"critval-allies":{value:40,duration:12},"critmval-allies":{value:40,duration:12}},"Szanta samotnego rozbitka":{bandage_per:{value:75,duration:1},sa2_per:{value:40,duration:8}},"Krzyk z Otchłani":{"aura-ac_per":{value:10,duration:10},"aura-resall":{value:15,duration:10}},"Minieventowe zaklęte kastaniety":{"lowheal_per-enemies":{value:20,duration:8}},"Minieventowa fletnia opiekuna lasów":{bandage_per:{value:50,duration:1}},"Minieventowy rozkaz bojowy":{"aura-sa_per":{value:30,duration:6}},"Minieventowa elfia kołysanka":{healall_per:{value:10,duration:1}},"Minieventowe werble ochronne":{"aura-ac_per":{value:30,duration:10},"aura-resall":{value:20,duration:10}},"Minieventowe diabelskie struny":{"critval-allies":{value:25,duration:10},"critmval-allies":{value:25,duration:10}},"Minieventowa melodia wieków":{"removedot-allies":{value:1,duration:1}},"Minieventowa pieśń przebudzenia":{"removeslow-allies":{value:1,duration:1},"removestun-allies":{value:1,duration:1}},"Zaklęcie opętania":{mcurse:{value:500,duration:2}},"Przelotne zaklęte kastaniety":{"lowheal_per-enemies":{value:20,duration:8}},"Przelotna fletnia opiekuna lasów":{bandage_per:{value:50,duration:1}},"Przelotny rozkaz bojowy":{"aura-sa_per":{value:30,duration:6}},"Przelotna elfia kołysanka":{healall_per:{value:10,duration:1}},"Przelotne werble ochronne":{"aura-ac_per":{value:30,duration:10},"aura-resall":{value:20,duration:10}},"Przelotne diabelskie struny":{"critval-allies":{value:25,duration:10},"critmval-allies":{value:25,duration:10}},"Przelotna melodia wieków":{"removedot-allies":{value:1,duration:1}},"Przelotna pieśń przebudzenia":{"removeslow-allies":{value:1,duration:1},"removestun-allies":{value:1,duration:1}},"Czarna gitara":{active_crit:{value:10,duration:6},taken_dmg_per:{value:20,duration:6},sa2_per:{value:10,duration:6}},"Zaklęte kastaniety":{"lowheal_per-enemies":{value:20,duration:8}},"Fletnia opiekuna lasów":{bandage_per:{value:50,duration:1}},"Rozkaz bojowy":{"aura-sa_per":{value:30,duration:6}},"Elfia kołysanka":{healall_per:{value:10,duration:1}},"Werble ochronne":{"aura-ac_per":{value:30,duration:10},"aura-resall":{value:20,duration:10}},"Diabelskie struny":{"critval-allies":{value:25,duration:10},"critmval-allies":{value:25,duration:10}},"Melodia wieków":{"removedot-allies":{value:1,duration:1}},"Pieśń przebudzenia":{"removeslow-allies":{value:1,duration:1},"removestun-allies":{value:1,duration:1}},"Tytaniczne zdrowie":{bandage_per:{value:20,duration:1}}};e.getStatsByName=function(e){return t[e]??{}}}(tw||(tw={})),function(e){let t=ez.child("VBattle");class n{constructor(e){this.effects={},this.caster=e.caster,this.target=e.target,this.battle=e.battle}has(e){return this.getAll(e).length>0}get(e){return this.effects[e]?.[0]}getAll(e){return this.effects[e]??[]}add(e,t){let n=this.getAll(e);n.push(t),this.effects[e]=n}each(e){for(let t in this.effects)for(let n of this.effects[t])e(t,n)}}e.BattleLog=n;let i=["+dmg","-dmg","+dmgf","-dmgf","+dmgl","-dmgl","+dmgc","-dmgc","+dmgd","-dmgd"];e.logIsStrike=function(e){return i.some(t=>void 0!==e.get(t))},e.logIsOthDmg=function(e){return void 0!==e.get("+oth_dmg")};class a{getWarriorByName(e){for(let t in this.warriors)if(this.warriors[t].getName()==e)return this.warriors[t];return null}getWarriors(){return this.warriors}getWarriorFromTextLog(e){let n=e.get("txt").lastIndexOf("-"),i=e.get("txt").substring(0,n).trim();return this.getWarriorByName(i)||(t.error(`getWarriorFromTextLog failed for: ${e.get("txt")}`),oe(`getWarriorFromTextLog failed for: ${e.get("txt")}`),null)}parseLog(e){let t=new n({battle:this,caster:null,target:null});for(let n of e.split(";")){let e=n.split("=");1==e.length&&(e[1]="true");let[i,a]=e,r=parseInt(i);isNaN(r)?t.add(i,a):null==t.caster?t.caster=this.warriors[r]??null:null==t.target&&(t.target=this.warriors[r]??null)}return t.target||(t.target=t.caster),t}tryConsumeDebugLog(e){let t=tv.tryParseLog(e);t&&this.consumeDebugInfo(t)}consumeDebugInfo(e){if(this.battleDiagnosticsEnabled=!0,e.type==tv.InfoType.Turn){let t=this.getWarriorByName(e.warriorName);t?.setRemoteWrrTurn(e.warriorTurn),t?.setDeltaAt(e.globalTime),this.turn=e.globalTurn,this.time=e.globalTime}else if(e.type==tv.InfoType.SA)for(let t of e.entries){let e=this.getWarriorByName(t.name);e?.setAt(t.at),e?.setSa(t.sa)}}tryConsumeBattleStats(e){let t=e.get("tcustom").split(",")[0],n=tw.getStatsByName(t);for(let t in n)tm.process(e,t,null,[n[t]])}consumeLog(e){let t=this.parseLog(e);if(t.get("txt")?.match(/.* - utrata tury/)){let e=this.getWarriorFromTextLog(t);e?.consumeTurnLossLog(t)}else void 0!==t.get("step")?t.caster?.consumeStepLog(t):t.get("tcustom")?this.tryConsumeBattleStats(t):t.caster?t.caster.consumeCasterLog(t):t.get("txt")&&this.tryConsumeDebugLog(t)}getTurnQueue(){return Object.values(this.turnQueue).map(e=>this.warriors[e])}setLastConsumedTSpellNpc(e){this.lastConsumedTSpellNpc=e}getLastConsumedTSpellNpc(){return this.lastConsumedTSpellNpc}getBattleDiagnosticsEnabled(){return this.battleDiagnosticsEnabled}getTurn(){return this.turn}getTime(){return this.time}consume(e){for(let t in e.turns_warriors&&(this.turnQueue=e.turns_warriors),e.w){let e=parseInt(t);this.warriors[e]||(this.warriors[e]=new ty.Warrior(eQ.getWarriorByID(e),this))}if(e.m)for(let t of e.m)this.consumeLog(t)}constructor(){this.battleDiagnosticsEnabled=!1,this.warriors={},this.turnQueue={},this.turn=0,this.time=0,this.lastConsumedTSpellNpc=null}}e.Battle=a;let r=null;e.get=function(){return r},oS.addBefore("f",e=>{tf.onReady(()=>{"1"==e.init&&(r=new a),e.close&&(r=null),r?.consume(e)})})}(tb||(tb={})),function(e){function t(e){return`${e.cur}${0==e.bonus?"":"+"+e.bonus}`}e.get=function(e){let n="";if(void 0!==e.getData().ac?a0.isOld&&(n+=`<div>Pancerz: ${t(e.getData().ac)}</div>`):e.getDestroyedAc()>0&&(n+=`<div>Zniszcz. panc.: ${e.getDestroyedAc()}</div>`),void 0!==e.getData().resfire?a0.isOld&&(n+=`<div>Odp.: <span style='color:red'>${t(e.getData().resfire)}</span>/<span style='color:yellow'>${t(e.getData().reslight)}</span>/<span style='color:cyan'>${t(e.getData().resfrost)}</span>/<span style='color:lime'>${t(e.getData().act)}</span>
    </div>`):n+=0==e.getDestroyedResFire()&&0==e.getDestroyedResLight()&&0==e.getDestroyedResFrost()?"":`<div>Obni\u{17C}. odp.: <span style='color:red'>${e.getDestroyedResFire()}</span>/<span style='color:yellow'>${e.getDestroyedResLight()}</span>/<span style='color:cyan'>${e.getDestroyedResFrost()}</span>/<span style='color:lime'>${e.getDestroyedAct()}</span>
    </div>`,e.getUsedHealCount()>0&&(n+=`<div>U\u{17C}ycia lek poj.: ${e.getUsedHealCount()}</div>`),e.getUsedBandageCount()>0&&(n+=`<div>U\u{17C}ycia banda\u{17C}.: ${e.getUsedBandageCount()}</div>`),e.getUsedGroupHealCount()>0&&(n+=`<div>U\u{17C}ycia lek grp.: ${e.getUsedGroupHealCount()}</div>`),(e.getFrenzyMainHand()>0||e.getFrenzyOffHand()>0)&&(n+=`<div style='color:lime'>Sza\u{142}: ${e.getFrenzyMainHand()}/10`,e.getFrenzyOffHand()>0&&(n+=` | ${e.getFrenzyOffHand()}/10`),n+="</div>"),n+=function(e){let t="",n="",i=e.effects||e.getActiveEffects();for(let a in i){let r=i[a];if(r.length){let i=e.getData().team==r[0].caster.getData().team,a=0!=r[0].value,o="",l="";for(let e=0;e<Math.min(2,r.length);++e)e>0&&(o+="|",l+="|"),o+=tE.storage.get("highlightOwnEffects")&&r[e].caster.getData().id==eZ.get().id?`<span class="pa-thp-own">${r[e].elapsed}</span>`:r[e].elapsed,l+=r[e].value;let s=a?` (${l})`:"",u=`<div>${r[0].friendlyName}: ${o}${s}</div>`;i?t+=u:n+=u}}return t.length||n.length?`<div style='color:lime'>${t}</div><div style='color:#ff8383'>${n}</div>`:""}(e),""!=e.getPreparedSupercast()&&(n+=`<div style='color:red'>${e.getPreparedSupercast()}</div>`),e.getIsDisabled()&&(n+=`<div style='color:#ff8383'>Utrata tury (${e.getDisableSource()})</div>`),e.getIsStunnedCount()>0&&(n+=`<div style='color:#ff8383'>Stun: ${e.getIsStunnedCount()}</div>`),e.getUsedLastHeal()&&(n+="<div style='color:#ff8383'>Ostatni ratunek wykorzystany</div>"),e.getShoutTarget()&&(n+=`<div style='margin-top: 5px; color:#ff8383'>Wyzyw: ${e.getShoutTarget().getName()} (${e.getShoutTurns()})</div>`),!e.getIsNpc()){let t=Math.min(5,e.getCombo());if(t>0){n+='<div class="combo-wrapper">';for(let e=0;e<t;++e){let i=1==t?"all":0==e?"left":e==t-1?"right":"middle",a="";1==t&&a0.isNew&&(a="background-position: -890px -975px"),n+=`<div style="${a}" class="combo-point ${i} active"></div>`}n+="</div>"}}let i=tb.get();return i?.getBattleDiagnosticsEnabled()&&(n+=function(e){let t='<div class="pa-thp-debug">',n=eQ.get()?.current==e.getId(),i=e.getWrrTurn()+(n?0:-1),a=e.getRemoteWrrTurn();return i==a?t+=`<div>WrrTurn: ${i}</div>`:t+=`<div style="color:red;">WrrTurn: ${i} / ${a} mismatch (local / remote)</div>`,t+=`<div>SA: ${e.getSa()}</div><div>AT: ${e.getAt()}</div><div>\u{394}AT: ${e.getDeltaAt()}</div><div>next \u{394}AT: ${e.getDeltaAt()+e.getAt()}</div></div>`}(e)),n}}(tk||(tk={}));


        // ---------- integracja z grą ----------
        let enabled = false;
        let opts = { tooltips: true, window: true, highlightOwn: true, position: null };
        let winEl = null;
        let hooked = false;
        const TAG_RE = /<titanHelperPlus>([\s\S]*?)<\/titanHelperPlus>/g;
        const HP_RE = /<i>Życie: [0-9\.%]+/;
        function escapeHtml(v) {
            return String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
        }

        function hookCommunication() {
            if (hooked) return true;
            if (a0.isNew) {
                const comm = window.Engine?.communication;
                if (!comm || typeof comm.parseJSON !== 'function') return false;
                const original = comm.parseJSON;
                comm.parseJSON = function (data) {
                    oS.update(data, true);
                    let result;
                    try { result = original.apply(this, arguments); }
                    finally { oS.update(data, false); }
                    return result;
                };
                hooked = true;
                return true;
            }
            if (a0.isOld && typeof window.successData === 'function') {
                const original = window.successData;
                window.successData = function (raw) {
                    let data = null;
                    try { data = JSON.parse(raw); } catch (_) {}
                    if (data) oS.update(data, true);
                    let result;
                    try { result = original.apply(this, arguments); }
                    finally { if (data) oS.update(data, false); }
                    return result;
                };
                hooked = true;
                return true;
            }
            return false;
        }

        function waitForGameAndHook() {
            if (hookCommunication()) return;
            const timer = setInterval(() => {
                if (hookCommunication()) clearInterval(timer);
            }, 500);
        }

        function getWarriorEl(w) {
            if (a0.isOld) return document.querySelector(`#troop${w.getId()}`);
            if (a0.isNew) return document.querySelector(`.other-id-battle-${w.getId()} .canvas-warrior-icon`);
            return null;
        }

        function getTip(el) {
            if (!el) return '';
            if (a0.isNew) return window.$(el).getTipData?.() || '';
            return el.getAttribute('tip') || '';
        }

        function setTip(el, html) {
            if (!el) return;
            if (a0.isNew) window.$(el).tip(html);
            else window.$(el).tip(html);
        }

        function updateTooltips(battle) {
            if (!opts.tooltips) return;
            const warriors = battle.getWarriors();
            for (const id in warriors) {
                const w = warriors[id];
                const el = getWarriorEl(w);
                if (!el) continue;
                const extra = tk.get(w);
                if (extra === '') continue;
                const data = w.getData();
                let tip = getTip(el).replace(TAG_RE, '');
                if (a0.isOld && thpSettings.siShowExactHealth) {
                    tip = tip.replace(HP_RE, `<i class="pa-thp-si-hp"><span>${data.hp.cur} / ${data.hp.max}</span><br>Życie: ${data.hp.hpp}%`);
                }
                try { setTip(el, `${tip}<titanHelperPlus>${extra}</titanHelperPlus>`); } catch (_) {}
            }

            document.querySelector('.pa-thp-shout-highlight')?.classList.remove('pa-thp-shout-highlight');
            const me = warriors[eZ.get().id];
            const shoutTarget = me?.getShoutTarget?.();
            if (shoutTarget && shoutTarget.getData().hp.cur > 0) {
                getWarriorEl(shoutTarget)?.classList.add('pa-thp-shout-highlight');
            }
        }

        function clearTooltips() {
            const battle = tb?.get();
            if (!battle) return;
            const warriors = battle.getWarriors();
            for (const id in warriors) {
                const el = getWarriorEl(warriors[id]);
                const tip = getTip(el);
                if (tip && TAG_RE.test(tip)) {
                    TAG_RE.lastIndex = 0;
                    try { setTip(el, tip.replace(TAG_RE, '')); } catch (_) {}
                }
                TAG_RE.lastIndex = 0;
            }
        }

        // ----- okno z podsumowaniem efektów (odpowiednik okna titanHelper+) -----
        // odporności na ogień/zimno/błyskawice nie pokazujemy w oknie
        const HIDDEN_IN_WINDOW = new Set(['resfire_per', 'resfrost_per', 'reslight_per']);
        // efekty nakładane na jedną postać – zawsze pokazujemy, z nickiem celu (np. Krwawa udręka)
        const SHOW_TARGET = new Set(['legbon_anguish']);

        function renderTeamEffects(team) {
            const battle = tb.get();
            const effects = {};
            const heroId = eZ.get().id;
            const members = Object.values(battle.getWarriors()).filter((w) => w.getData().team == team);
            for (const w of members) {
                // surowa lista efektów (bez łączenia po rzucającym), żeby widać było
                // umiejętności nałożone 2 razy, np. 2|2
                const active = w.effects || w.getActiveEffects();
                for (const key in active) {
                    if (HIDDEN_IN_WINDOW.has(key)) continue;
                    for (const ef of active[key]) {
                        const entry = effects[ef.id];
                        if (entry) {
                            entry.count += 1;
                            if (w.getId() != heroId) entry.onlyHero = false;
                            entry.targets.push(w.getName());
                            if (ef.elapsed > entry.elapsed) entry.elapsed = ef.elapsed;
                        } else {
                            effects[ef.id] = {
                                type: ef.name,
                                count: 1,
                                onlyHero: w.getId() == heroId,
                                targets: [w.getName()],
                                elapsed: ef.elapsed,
                                maxDuration: ef.maxDuration,
                                friendlyName: ef.friendlyName,
                                casterTeam: ef.caster.getData().team,
                                castedByHero: opts.highlightOwn && ef.caster.getData().id == heroId,
                            };
                        }
                    }
                }
            }

            // jak w oryginale: pokazujemy efekty, które ma co najmniej 70% drużyny
            const byType = {};
            for (const id in effects) {
                const ef = effects[id];
                const targeted = SHOW_TARGET.has(ef.type);
                // efekty wyłącznie na mojej postaci pomijamy tylko w drużynie –
                // w walce solo (np. aury) jesteś całą drużyną, więc je pokazujemy
                if (ef.onlyHero && !targeted && members.length > 1) continue;
                if (!targeted && ef.count < Math.ceil(0.7 * members.length)) continue;
                (byType[ef.type] ||= []).push(ef);
            }

            const groups = Object.values(byType).sort((a, b) =>
                a[0].casterTeam == b[0].casterTeam ? 0 : a[0].casterTeam == team ? -1 : 1);

            const span = (ef) => `<span class="${ef.castedByHero ? 'pa-thp-own' : ''}">${ef.elapsed}</span>`;
            const rows = [];
            for (const list of groups) {
                list.sort((a, b) => a.elapsed - b.elapsed);
                // „Redukcja …” (bloku, obrażeń, kryta, przebicia) – nie pokazujemy
                if (/^\s*redukcja/i.test(String(list[0].friendlyName || ''))) continue;
                const cls = list[0].casterTeam == team ? 'pa-thp-positive' : 'pa-thp-negative';
                const name = escapeHtml(list[0].friendlyName);
                if (SHOW_TARGET.has(list[0].type)) {
                    for (const ef of list) {
                        const nick = escapeHtml([...new Set(ef.targets)].join(', '));
                        rows.push(`<div class="pa-thp-effect ${cls}">${name} (${nick}): ${span(ef)}</div>`);
                    }
                } else {
                    rows.push(`<div class="pa-thp-effect ${cls}">${name}: ${list.slice(0, 2).map(span).join('|')}</div>`);
                }
            }
            return rows.join('');
        }

        function renderCrucialInfo() {
            const battle = tb.get();
            const warriors = battle.getWarriors();
            const me = warriors[eZ.get().id];
            if (!me) return '';
            let html = '';
            let caster = null;
            for (const id in warriors) if (warriors[id].getPreparedSupercast() != '') caster = warriors[id];
            if (caster) html += `<div class="pa-thp-alert">${escapeHtml(caster.getPreparedSupercast())}</div>`;
            if (me.getIsDisabled()) html += `<div class="pa-thp-alert">Utrata tury (${escapeHtml(me.getDisableSource())})</div>`;
            if (me.getIsStunnedCount()) html += `<div class="pa-thp-alert">Stun: ${me.getIsStunnedCount()}</div>`;
            return html;
        }

        function renderWindow() {
            if (!winEl) return;
            const battle = tb?.get();
            const body = winEl.querySelector('[data-thp-body]');
            if (!battle) {
                body.innerHTML = '<div class="pa-thp-empty">Brak aktywnej walki.</div>';
                return;
            }
            const ownFx = renderTeamEffects(eQ.getOwnTeam());
            const enemyFx = renderTeamEffects(eQ.getEnemyTeam());
            body.innerHTML =
                renderCrucialInfo() +
                `<div class="pa-thp-section"><strong>Spelle na Twojej drużynie</strong>${ownFx || '<div>-</div>'}</div>` +
                `<div class="pa-thp-section"><strong>Spelle na przeciwnej drużynie</strong>${enemyFx || '<div>-</div>'}</div>`;
        }

        function applyWindowPosition() {
            if (!winEl || !opts.position) return;
            const pos = opts.position;
            if (pos.left != null && pos.top != null) {
                winEl.style.left = `${pos.left}px`;
                winEl.style.top = `${pos.top}px`;
                winEl.style.right = 'auto';
            }
            if (pos.width) winEl.style.width = `${pos.width}px`;
            // wysokość dopasowuje się do liczby efektów – zapisanej nie używamy
            winEl.style.height = '';
        }

        function createWindow(onMove) {
            if (winEl) return;
            winEl = document.createElement('div');
            winEl.className = 'pa-thp-window';
            winEl.innerHTML = `
                <div class="pa-thp-title" data-thp-drag>Titan Helper</div>
                <div class="pa-thp-body" data-thp-body></div>`;
            document.body.appendChild(winEl);
            applyWindowPosition();

            const handle = winEl.querySelector('[data-thp-drag]');
            let drag = null;
            handle.addEventListener('mousedown', (e) => {
                e.preventDefault();
                e.stopPropagation();
                const r = winEl.getBoundingClientRect();
                drag = { dx: e.clientX - r.left, dy: e.clientY - r.top };
            });
            window.addEventListener('mousemove', (e) => {
                if (!drag) return;
                winEl.style.left = `${Math.max(0, e.clientX - drag.dx)}px`;
                winEl.style.top = `${Math.max(0, e.clientY - drag.dy)}px`;
                winEl.style.right = 'auto';
            });
            window.addEventListener('mouseup', () => {
                if (!drag) return;
                drag = null;
                opts.position = { ...(opts.position || {}), left: winEl.offsetLeft, top: winEl.offsetTop };
                onMove?.(opts.position);
            });

            // zmiana rozmiaru (uchwyt w prawym dolnym rogu) – zapisujemy po puszczeniu myszy
            let resizeTimer = null;
            new ResizeObserver(() => {
                if (!winEl.classList.contains('pa-visible')) return;
                clearTimeout(resizeTimer);
                resizeTimer = setTimeout(() => {
                    const width = winEl.offsetWidth;
                    const pos = opts.position || {};
                    if (pos.width === width) return;
                    opts.position = { ...pos, width };
                    delete opts.position.height;
                    onMove?.(opts.position);
                }, 400);
            }).observe(winEl);
        }

        function updateWindowVisibility() {
            if (!winEl) return;
            winEl.classList.toggle('pa-visible', enabled && opts.window && Boolean(tb?.get()));
        }

        function onFight(f) {
            if (!enabled) return;
            const battle = tb.get();
            if (battle) {
                updateTooltips(battle);
            }
            renderWindow();
            updateWindowVisibility();
        }

        oS.add('f', onFight);

        return {
            init(options, onMove) {
                Object.assign(opts, options || {});
                thpSettings.highlightOwnEffects = opts.highlightOwn;
                createWindow(onMove);
                waitForGameAndHook();
            },
            setOptions(options) {
                const hadTooltips = opts.tooltips;
                Object.assign(opts, options || {});
                thpSettings.highlightOwnEffects = opts.highlightOwn;
                if (hadTooltips && !opts.tooltips) clearTooltips();
                renderWindow();
                updateWindowVisibility();
            },
            enable() {
                enabled = true;
                renderWindow();
                updateWindowVisibility();
            },
            disable() {
                enabled = false;
                clearTooltips();
                updateWindowVisibility();
            },
            // do testów / debugowania w konsoli
            _debug: { get battle() { return tb?.get(); }, oS },
        };
    })();
    // === TITAN HELPER END ===

    function getTitanOptions() {
        return {
            tooltips: state.titanTooltips,
            window: state.titanWindow,
            highlightOwn: state.titanHighlightOwn,
            position: state.titanPosition,
        };
    }

    function initTitanHelper() {
        try {
            titanHelper.init(getTitanOptions(), (position) => {
                state.titanPosition = position;
                saveSettings();
            });
            if (state.titanEnabled) titanHelper.enable();
        } catch (error) {
            console.error('[darksad-addon] Błąd startu Titan Helper:', error);
        }
    }

    // =================================================================
    //  KOMUNIKACJA Z GRĄ – podsłuch odpowiedzi serwera + wysyłanie zapytań
    // =================================================================
    const net = (function () {
        const handlers = {};
        const anyHandlers = [];
        let hooked = false;

        function on(key, fn) {
            (handlers[key] = handlers[key] || []).push(fn);
        }

        function onAny(fn) {
            anyHandlers.push(fn);
        }

        function dispatch(data) {
            if (!data || typeof data !== 'object') return;
            for (const fn of anyHandlers) {
                try { fn(data); } catch (error) { console.warn('[darksad-addon] handler *', error); }
            }
            for (const key in handlers) {
                if (data[key] === undefined) continue;
                for (const fn of handlers[key]) {
                    try { fn(data[key], data); } catch (error) { console.warn('[darksad-addon] handler', key, error); }
                }
            }
        }

        // przechwycenie odpowiedzi ZANIM dostanie ją gra (np. nasze zapytania, które nie mają otwierać okien)
        const interceptors = {};
        function intercept(key, fn) {
            const list = (interceptors[key] = interceptors[key] || []);
            list.push(fn);
            return () => {
                const i = list.indexOf(fn);
                if (i > -1) list.splice(i, 1);
            };
        }
        function applyInterceptors(data) {
            let keys = null;
            for (const k in interceptors) if (interceptors[k].length) (keys = keys || []).push(k);
            if (!keys) return data;
            const isStr = typeof data === 'string';
            let obj;
            try { obj = isStr ? JSON.parse(data) : data; } catch (_) { return data; }
            if (!obj || typeof obj !== 'object') return data;
            let changed = false;
            for (const k of keys) {
                if (obj[k] === undefined) continue;
                const list = interceptors[k];
                for (let i = 0; i < list.length; i++) {
                    let consumed = false;
                    try { consumed = list[i](obj[k], obj) === true; } catch (error) { console.warn('[darksad-addon] intercept', k, error); }
                    if (consumed) {
                        list.splice(i, 1);
                        changed = true;
                        // handler sam usuwa to, czego gra ma nie dostać; pusty klucz wyrzucamy w całości
                        const v = obj[k];
                        if (v && typeof v === 'object' && !Object.keys(v).length) delete obj[k];
                        break;
                    }
                }
            }
            if (!changed) return data;
            return isStr ? JSON.stringify(obj) : data;
        }

        function tryHook() {
            if (hooked) return true;
            const engine = PAGE.Engine;
            const comm = engine && engine.communication;
            if (comm && typeof comm.parseJSON === 'function') {
                const original = comm.parseJSON;
                comm.parseJSON = function (data) {
                    try {
                        const nd = applyInterceptors(data);
                        if (nd !== data) {
                            data = nd;
                            arguments[0] = nd;
                        }
                    } catch (_) {}
                    let result;
                    try {
                        result = original.apply(this, arguments);
                    } finally {
                        try { dispatch(typeof data === 'string' ? JSON.parse(data) : data); } catch (_) {}
                    }
                    return result;
                };
                hooked = true;
                return true;
            }
            // stary interfejs
            if (typeof engine === 'undefined' && typeof PAGE.successData === 'function' && typeof PAGE.g !== 'undefined') {
                const original = PAGE.successData;
                PAGE.successData = function (raw) {
                    let result;
                    try {
                        result = original.apply(this, arguments);
                    } finally {
                        try { dispatch(typeof raw === 'string' ? JSON.parse(raw) : raw); } catch (_) {}
                    }
                    return result;
                };
                hooked = true;
                return true;
            }
            return false;
        }

        // przelogowanie / wylogowanie w toku (gra odlicza ~5 s; każde inne zapytanie je przerywa)
        // po udanym przelogowaniu gra i tak się przeładowuje – blokada liczy się tylko przy anulowaniu,
        // więc trzymamy ją do skutku, ale zdejmujemy od razu, gdy postać się ruszy (ruch przerywa przelogowanie)
        let relogUntil = 0;
        let relogPos = '';
        function heroTile() {
            try {
                const h = PAGE.Engine?.hero?.d || PAGE.hero;
                return h ? `${h.x},${h.y}` : '';
            } catch (_) {
                return '';
            }
        }
        function markRelog(on) {
            relogUntil = on ? Date.now() + 10000 : 0;
            relogPos = on ? heroTile() : '';
        }
        function isRelogging() {
            if (Date.now() >= relogUntil) return false;
            const pos = heroTile();
            if (relogPos && pos && pos !== relogPos) {
                relogUntil = 0;
                return false;
            }
            return true;
        }
        let gHooked = false;
        function hookRelog() {
            if (!gHooked && typeof PAGE._g === 'function') {
                const orig = PAGE._g;
                PAGE._g = function (q) {
                    try {
                        const str = String(q || '');
                        if (/^logoff/.test(str)) markRelog(!/a=(stop|cancel)/.test(str));
                    } catch (_) {}
                    return orig.apply(this, arguments);
                };
                gHooked = true;
            }
            const cp = PAGE.Engine?.changePlayer;
            if (cp && !cp.__paRelog) {
                cp.__paRelog = true;
                ['changePlayerRequest', 'logout'].forEach((fn) => {
                    if (typeof cp[fn] !== 'function') return;
                    const o = cp[fn];
                    cp[fn] = function () {
                        markRelog(true);
                        return o.apply(this, arguments);
                    };
                });
            }
            return gHooked && Boolean(cp);
        }

        function start() {
            const rv = setInterval(() => { if (hookRelog()) clearInterval(rv); }, 500);
            setTimeout(() => clearInterval(rv), 180000);
            if (tryHook()) return;
            const iv = setInterval(() => { if (tryHook()) clearInterval(iv); }, 25);
            setTimeout(() => clearInterval(iv), 180000);
        }

        function send(query) {
            if (typeof PAGE._g === 'function') {
                PAGE._g(query);
                return true;
            }
            showToast('Gra nie jest jeszcze gotowa.');
            return false;
        }

        function heroId() {
            try {
                return String(PAGE.Engine?.hero?.d?.id || PAGE.hero?.id || 'default');
            } catch (_) {
                return 'default';
            }
        }

        function heroLvl() {
            try {
                const d = PAGE.Engine?.hero?.d || PAGE.hero || {};
                return Number(d.oplvl || d.lvl || 0);
            } catch (_) {
                return 0;
            }
        }

        return { on, onAny, intercept, start, send, heroId, heroLvl, isRelogging, isHooked: () => hooked };
    })();

    // --- Łączenie przedmiotów: po wyjęciu z depozytu dokłada przedmiot do takiego samego stosu w torbach ---
    const itemMerge = (function () {
        const DEPO_LOCS = ['d'];          // depozyt
        const DEPO_WINDOW = 10000;        // ms po aktywności depozytu, w których nowy przedmiot w torbie liczy się jako wyjęty
        const items = {};                 // id -> {id, loc, x, y, st, tpl, stat, name}
        const queue = [];                 // id przedmiotów do dołożenia
        let lastDepoAt = 0;
        let busy = false;
        let waiter = null;                // {ids:Set, resolve}
        let failToastAt = 0;

        function parseStat(stat) {
            const out = {};
            String(stat || '').split(';').forEach((part) => {
                if (!part) return;
                const i = part.indexOf('=');
                if (i < 0) out[part] = true;
                else out[part.slice(0, i)] = part.slice(i + 1);
            });
            return out;
        }

        function qtyField(stats) {
            if (stats.amount !== undefined) return 'amount';
            if (stats.ammo !== undefined) return 'ammo';
            return '';
        }

        // dane przedmiotu: z naszych pakietów, awaryjnie z magazynu gry
        function readEngineItem(id) {
            try {
                const it = PAGE.Engine?.items?.getItemById?.(id) || PAGE.g?.item?.[id];
                if (!it) return null;
                const d = it.d && typeof it.d === 'object' ? it.d : it;
                return { id: Number(id), loc: d.loc ?? it.loc, x: d.x ?? it.x, y: d.y ?? it.y, st: d.st ?? it.st, tpl: d.tpl ?? it.tpl, stat: d.stat ?? it.stat, name: d.name ?? it.name };
            } catch (_) {
                return null;
            }
        }

        function engineBagItems() {
            const out = [];
            try {
                const src = PAGE.Engine?.items?.fetchLocationItems?.('g');
                const list = Array.isArray(src) ? src : (src && typeof src === 'object' ? Object.values(src) : []);
                list.forEach((it) => {
                    const id = Number(it?.id ?? it?.d?.id);
                    if (id) { const r = readEngineItem(id); if (r) out.push(r); }
                });
            } catch (_) {}
            try {
                const g = PAGE.g?.item;
                if (!out.length && g && typeof g === 'object') {
                    Object.keys(g).forEach((id) => {
                        const r = readEngineItem(id);
                        if (r && r.loc === 'g') out.push(r);
                    });
                }
            } catch (_) {}
            return out;
        }

        function info(it) {
            if (!it) return null;
            const stats = parseStat(it.stat);
            const q = qtyField(stats);
            if (!q) return null;
            const amount = parseInt(stats[q], 10);
            const capacity = parseInt(stats.capacity, 10);
            const rest = String(it.stat || '').split(';').filter((p) => p && !/^(amount|ammo)=/.test(p)).sort().join(';');
            return {
                id: Number(it.id),
                key: `${it.tpl ?? it.name ?? ''}|${q}|${rest}`,
                amount: Number.isFinite(amount) ? amount : 1,
                capacity: Number.isFinite(capacity) && capacity > 0 ? capacity : Infinity,
                x: Number(it.x),
                y: Number(it.y),
                name: it.name || '',
            };
        }

        function inBag(it) {
            return it && it.loc === 'g' && !Number(it.st || 0) && Number.isFinite(Number(it.x)) && Number.isFinite(Number(it.y));
        }

        function bagItems() {
            const map = {};
            engineBagItems().forEach((it) => { map[it.id] = it; });
            Object.values(items).forEach((it) => { map[it.id] = Object.assign({}, map[it.id], it); });
            return Object.values(map).filter(inBag);
        }

        function getItem(id) {
            return items[id] || readEngineItem(id);
        }

        function depoOpen() {
            if (Date.now() - lastDepoAt < DEPO_WINDOW) return true;
            try {
                return Boolean(document.querySelector('.depo-window, .depo-wnd, .window-depo, #depo:not([style*="display: none"])'));
            } catch (_) {
                return false;
            }
        }

        function onPacket(data) {
            if (data.depo !== undefined) lastDepoAt = Date.now();
            const pack = data.item;
            if (!pack || typeof pack !== 'object') return;
            const touched = [];
            Object.keys(pack).forEach((key) => {
                const src = pack[key] || {};
                const id = Number(src.id ?? key);
                if (!id) return;
                touched.push(id);
                const prev = items[id];
                if (src.del) { delete items[id]; return; }
                const cur = Object.assign({ id }, prev, src);
                items[id] = cur;
                if (DEPO_LOCS.includes(cur.loc)) lastDepoAt = Date.now();
                if (!state.mgEnabled || cur.loc !== 'g') return;
                const fromDepo = prev ? DEPO_LOCS.includes(prev.loc) : depoOpen();
                if (fromDepo && info(cur)) enqueue(id);
            });
            if (waiter && touched.some((id) => waiter.ids.has(id))) {
                const w = waiter;
                waiter = null;
                setTimeout(w.resolve, 50);
            }
        }

        function enqueue(id) {
            if (!queue.includes(id)) queue.push(id);
            // chwila na resztę pakietów (np. kilka przedmiotów naraz)
            setTimeout(run, 250);
        }

        function waitFor(ids, ms) {
            return new Promise((resolve) => {
                const w = { ids: new Set(ids), resolve };
                waiter = w;
                setTimeout(() => { if (waiter === w) waiter = null; resolve(); }, ms);
            });
        }

        const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

        // przenosi source na stos target (gra łączy takie same przedmioty); zwraca true, gdy coś się zmieniło
        async function moveOnto(source, target) {
            const before = { s: source.amount, t: target.amount };
            const q = `moveitem&id=${source.id}&st=0&x=${target.x}&y=${target.y}`;
            if (typeof PAGE._g === 'function') PAGE._g(q);
            else if (!net.send(q)) return false;
            await waitFor([source.id, target.id], 2500);
            const s = info(getItem(source.id));
            const t = info(getItem(target.id));
            const srcGone = !items[source.id] && !getItem(source.id);
            if (srcGone || (t && t.amount > before.t) || (s && s.amount < before.s)) return true;
            return false;
        }

        function pickTarget(src, list) {
            return list
                .filter((x) => x.id !== src.id && x.key === src.key && x.amount < x.capacity)
                .sort((a, b) => b.amount - a.amount)[0] || null;
        }

        // dokłada jeden przedmiot do innych takich samych stosów
        async function mergeOne(id) {
            let merged = false;
            for (let guard = 0; guard < 8; guard++) {
                const it = getItem(id);
                if (!inBag(it)) break;
                const src = info(it);
                if (!src || src.amount >= src.capacity) break;
                const target = pickTarget(src, bagItems().map(info).filter(Boolean));
                if (!target) break;
                const ok = await moveOnto(src, target);
                if (!ok) { reportFail(src.name); break; }
                merged = true;
                if (state.mgToast) showToast(`Połączono: ${src.name || 'przedmiot'} (+${src.amount})`);
                await sleep(300);
            }
            return merged;
        }

        function reportFail(name) {
            if (Date.now() - failToastAt < 15000) return;
            failToastAt = Date.now();
            showToast(`Nie udało się połączyć: ${name || 'przedmiot'}`);
        }

        async function run() {
            if (busy) return;
            busy = true;
            try {
                while (queue.length && state.mgEnabled) {
                    const id = queue.shift();
                    await mergeOne(id);
                }
            } catch (error) {
                console.warn('[darksad-addon] Łączenie przedmiotów', error);
            } finally {
                busy = false;
            }
        }

        // ręcznie: łączy wszystkie niepełne, takie same stosy w torbach
        async function mergeAll() {
            if (busy) { showToast('Łączenie już trwa…'); return; }
            busy = true;
            let count = 0;
            try {
                for (let guard = 0; guard < 60; guard++) {
                    const list = bagItems().map(info).filter(Boolean);
                    const groups = {};
                    list.forEach((x) => { if (x.amount < x.capacity) (groups[x.key] = groups[x.key] || []).push(x); });
                    const group = Object.values(groups).find((g) => g.length > 1);
                    if (!group) break;
                    group.sort((a, b) => b.amount - a.amount);
                    const target = group[0];
                    const source = group[group.length - 1];
                    const ok = await moveOnto(source, target);
                    if (!ok) { reportFail(source.name); break; }
                    count++;
                    await sleep(300);
                }
            } catch (error) {
                console.warn('[darksad-addon] Łączenie przedmiotów', error);
            } finally {
                busy = false;
            }
            showToast(count ? `Połączono stosy przedmiotów (${count})` : 'Nie ma czego łączyć');
        }

        function setEnabled(on) {
            if (!on) queue.length = 0;
        }

        // podsłuch od razu, żeby złapać przedmioty z pakietu startowego
        net.onAny(onPacket);

        return { setEnabled, mergeAll };
    })();

    function escapeHtmlPa(v) {
        return String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    }

    // przeciąganie okienek .pa-win za nagłówek
    function makeWinDraggable(win, handle, onDone) {
        let drag = null;
        handle.addEventListener('pointerdown', (event) => {
            if (event.button !== 0 || event.target.closest('button')) return;
            const rect = win.getBoundingClientRect();
            drag = { x: event.clientX, y: event.clientY, left: rect.left, top: rect.top };
            handle.setPointerCapture(event.pointerId);
            event.preventDefault();
        });
        handle.addEventListener('pointermove', (event) => {
            if (!drag) return;
            const left = Math.max(0, Math.min(window.innerWidth - win.offsetWidth, drag.left + event.clientX - drag.x));
            const top = Math.max(0, Math.min(window.innerHeight - win.offsetHeight, drag.top + event.clientY - drag.y));
            win.style.left = `${left}px`;
            win.style.top = `${top}px`;
            win.style.right = 'auto';
            win.style.bottom = 'auto';
        });
        const end = () => {
            if (!drag) return;
            drag = null;
            const rect = win.getBoundingClientRect();
            onDone?.({ left: Math.round(rect.left), top: Math.round(rect.top) });
        };
        handle.addEventListener('pointerup', end);
        handle.addEventListener('pointercancel', end);
    }

    function stopGameInput(el) {
        ['mousedown', 'mouseup', 'click', 'dblclick', 'contextmenu', 'wheel', 'pointerdown'].forEach((type) => {
            el.addEventListener(type, (event) => event.stopPropagation());
        });
    }

    // kółko myszy w menu dodatków: gra przechwytuje „wheel”, więc przewijamy sami
    function installMenuWheel() {
        if (window.__paMenuWheel) return;
        window.__paMenuWheel = true;
        const scrollableFrom = (node, stop) => {
            for (let el = node; el && el !== stop.parentElement; el = el.parentElement) {
                if (el.nodeType !== 1) continue;
                const oy = getComputedStyle(el).overflowY;
                if ((oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight + 1) return el;
            }
            return null;
        };
        window.addEventListener('wheel', (event) => {
            const modal = getModal();
            if (!modal || !modal.classList.contains('pa-open') || !modal.contains(event.target)) return;
            event.stopPropagation();
            event.preventDefault();
            const track = event.target.closest?.('[data-pa-pt-track], [data-pa-lcfx-track]');
            if (track) {
                const u = event.deltaMode === 1 ? 16 : 1;
                track.scrollLeft += (Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY) * u;
                return;
            }
            const box = scrollableFrom(event.target, modal);
            if (!box) return;
            const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? box.clientHeight : 1;
            box.scrollTop += event.deltaY * unit;
        }, { capture: true, passive: false });
    }

    // uchwyt zmiany rozmiaru w prawym dolnym rogu okienka
    function addResizeGrip(win, limits, onResize, onDone) {
        const grip = document.createElement('div');
        grip.className = 'pa-who-grip pa-win-grip';
        grip.title = 'Przeciągnij, aby zmienić rozmiar';
        win.appendChild(grip);
        let drag = null;
        grip.addEventListener('pointerdown', (event) => {
            if (event.button !== 0) return;
            event.preventDefault();
            event.stopPropagation();
            drag = { x: event.clientX, y: event.clientY, w: win.offsetWidth, h: win.offsetHeight };
            grip.setPointerCapture(event.pointerId);
        });
        grip.addEventListener('pointermove', (event) => {
            if (!drag) return;
            const rect = win.getBoundingClientRect();
            const w = Math.round(Math.max(limits.minW, Math.min(window.innerWidth - rect.left - 2, drag.w + event.clientX - drag.x)));
            const h = Math.round(Math.max(limits.minH, Math.min(window.innerHeight - rect.top - 2, drag.h + event.clientY - drag.y)));
            onResize({ w, h });
        });
        const end = () => {
            if (!drag) return;
            drag = null;
            onDone?.();
        };
        grip.addEventListener('pointerup', end);
        grip.addEventListener('pointercancel', end);
        return grip;
    }

    // =================================================================
    //  BERSERKER – ikonka obok ekwipunku, przełącza auto-atak mobów
    //  Ustawienia gry: id 34 = berserk solo, id 35 = berserk w grupie
    // =================================================================
    const berserk = (function () {
        const ID_SOLO = 34;
        const ID_GROUP = 35;
        const CACHE_KEY = 'darksad-berserk-cache';

        const settings = {};
        let hasParty = null;
        let enabled = false;
        let icon = null;
        let tip = null;
        let posTimer = null;

        try {
            const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}');
            if (cached[ID_SOLO]) settings[ID_SOLO] = cached[ID_SOLO];
            if (cached[ID_GROUP]) settings[ID_GROUP] = cached[ID_GROUP];
        } catch (_) {}

        function deepMerge(target, src) {
            for (const k in src) {
                const v = src[k];
                if (v && typeof v === 'object' && !Array.isArray(v)) {
                    target[k] = deepMerge(target[k] && typeof target[k] === 'object' ? target[k] : {}, v);
                } else {
                    target[k] = v;
                }
            }
            return target;
        }

        net.on('settings', (data) => {
            let touched = false;
            for (const item of (data && data.list) || []) {
                for (const key in item) {
                    const id = Number(key);
                    if (id !== ID_SOLO && id !== ID_GROUP) continue;
                    settings[id] = deepMerge(settings[id] || {}, item[key]);
                    touched = true;
                }
            }
            if (!touched) return;
            try { localStorage.setItem(CACHE_KEY, JSON.stringify(settings)); } catch (_) {}
            update();
            const modal = getModal();
            if (modal && state.menuOpen) renderSettings(modal);
        });

        net.on('party', (party) => {
            hasParty = Boolean(party && typeof party === 'object' && Object.keys(party).length > 0);
            update();
        });

        function inParty() {
            if (hasParty !== null) return hasParty;
            try {
                const p = PAGE.Engine?.party;
                if (p && typeof p.getMembers === 'function') return Object.keys(p.getMembers() || {}).length > 0;
                return Boolean(p);
            } catch (_) {
                return false;
            }
        }

        function currentId() {
            return inParty() ? ID_GROUP : ID_SOLO;
        }

        function isOn(id) {
            return Boolean(Number(settings[id]?.v));
        }

        function toggle() {
            const id = currentId();
            const next = !isOn(id);
            if (!net.send(`settings&action=update&id=${id}&v=${next ? 1 : 0}`)) return;
            settings[id] = Object.assign(settings[id] || {}, { v: next ? 1 : 0 });
            update();
            showToast(`Berserk ${id === ID_GROUP ? '(drużyna) ' : ''}${next ? 'WŁĄCZONY – atakujesz moby' : 'wyłączony'}`);
        }

        function setKey(id, key, value) {
            const v = typeof value === 'boolean' ? (value ? 1 : 0) : value;
            if (!net.send(`settings&action=update&id=${id}&key=${key}&v=${v}`)) return;
            settings[id] = settings[id] || {};
            settings[id][key] = Object.assign(settings[id][key] || {}, { v });
        }

        const SIZE = 24;
        let rozwinEl = null;

        // przycisk „Rozwiń” w panelu statystyk (obok ekwipunku) – szukany w całej stronie
        let lastSearch = 0;
        function findRozwin() {
            if (rozwinEl && rozwinEl.isConnected && rozwinEl.getClientRects().length) return rozwinEl;
            rozwinEl = null;
            const now = Date.now();
            if (now - lastSearch < 1500) return null;
            lastSearch = now;
            const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
                acceptNode(node) {
                    return /^\s*rozwi[nń]/i.test(node.nodeValue || '') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
                },
            });
            const candidates = [];
            let node;
            while ((node = walker.nextNode())) {
                const el = node.parentElement;
                if (!el || el.closest(`#${ADDON_ID}-modal, .pa-win, #${ADDON_ID}, .pa-tip`)) continue;
                if (!el.getClientRects().length) continue;
                // wspinamy się do „przycisku” (mały element), max 3 poziomy
                let target = el;
                for (let i = 0, cur = el; i < 3 && cur.parentElement; i++) {
                    cur = cur.parentElement;
                    const r = cur.getBoundingClientRect();
                    if (r.width > 160 || r.height > 44) break;
                    target = cur;
                }
                // czy w pobliżu jest nagłówek „Statystyki”
                let score = 0;
                for (let i = 0, cur = target; i < 6 && cur && cur !== document.body; i++, cur = cur.parentElement) {
                    const cr = cur.getBoundingClientRect();
                    if (cr.width > 450 || cr.height > 350) break;
                    if (/statystyk/i.test(cur.textContent || '')) {
                        score = 10 - i;
                        break;
                    }
                }
                candidates.push({ target, score });
            }
            candidates.sort((x, y) => y.score - x.score);
            rozwinEl = candidates[0]?.target || null;
            return rozwinEl;
        }

        // prawa krawędź ikonki tarczy (szukamy na lewo od „Rozwiń”)
        function findShieldRight(r) {
            const y = r.top + r.height / 2;
            for (let x = r.left - 3; x > r.left - 80; x -= 2) {
                const el = document.elementsFromPoint(x, y).find((e) => !icon || (e !== icon && !icon.contains(e)));
                if (!el) continue;
                const er = el.getBoundingClientRect();
                if (er.width >= 10 && er.width <= 48 && er.height >= 10 && er.height <= 48 && er.right <= r.left) return er.right;
            }
            return null;
        }

        function getAnchorRect() {
            const btn = findRozwin();
            return btn ? btn.getBoundingClientRect() : null;
        }

        function place() {
            if (!icon || icon.dataset.dragging === '1') return;
            const r = getAnchorRect();
            const off = state.berserkRozwinOffset;
            let left;
            let top;
            if (r && off) {
                left = r.left + off.left;
                top = r.top + off.top;
            } else if (r) {
                // domyślnie: pośrodku między tarczą a „Rozwiń”
                const shieldRight = findShieldRight(r);
                left = shieldRight !== null ? (shieldRight + r.left) / 2 - SIZE / 2 : r.left - SIZE - 4;
                top = r.top + r.height / 2 - SIZE / 2;
            } else if (state.berserkFreePos) {
                left = state.berserkFreePos.left;
                top = state.berserkFreePos.top;
            } else {
                // nie znaleziono „Rozwiń” – obok przycisku panelu (lewy dół)
                left = 56;
                top = window.innerHeight - 40;
            }
            left = Math.max(0, Math.min(window.innerWidth - SIZE, left));
            top = Math.max(0, Math.min(window.innerHeight - SIZE, top));
            icon.style.left = `${Math.round(left)}px`;
            icon.style.top = `${Math.round(top)}px`;
        }

        // diagnostyka w konsoli: paBerserkDebug()
        try {
            PAGE.paBerserkDebug = () => {
                rozwinEl = null;
                lastSearch = 0;
                const el = findRozwin();
                const info = el ? { tag: el.tagName, cls: el.className, text: el.textContent.trim(), rect: el.getBoundingClientRect().toJSON(), html: el.outerHTML.slice(0, 300), parent: el.parentElement?.outerHTML.slice(0, 600) } : 'Nie znaleziono przycisku „Rozwiń”';
                console.log('[darksad-addon] berserk anchor:', info);
                return info;
            };
        } catch (_) {}

        const SWORDS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 17.5 3 6V3h3l11.5 11.5"/><path d="m13 19 6-6"/><path d="m16 16 4 4"/><path d="m19 21 2-2"/><path d="M14.5 6.5 18 3h3v3l-3.5 3.5"/><path d="m5 14 4 4"/><path d="m7 17-3 3"/><path d="m3 19 2 2"/></svg>';

        function createIcon() {
            if (icon) return;
            icon = document.createElement('div');
            icon.className = 'pa-berserk-icon pa-fixed pa-off';
            icon.innerHTML = `${SWORDS}<span class="pa-berserk-badge" style="display:none">G</span>`;
            document.body.appendChild(icon);

            tip = document.createElement('div');
            tip.className = 'pa-tip';
            document.body.appendChild(tip);

            stopGameInput(icon);

            let drag = null;
            icon.addEventListener('pointerdown', (event) => {
                if (event.button !== 0) return;
                const r = icon.getBoundingClientRect();
                drag = { x: event.clientX, y: event.clientY, left: r.left, top: r.top, moved: false };
                icon.setPointerCapture(event.pointerId);
                event.preventDefault();
            });
            icon.addEventListener('pointermove', (event) => {
                if (!drag) {
                    showTip(event);
                    return;
                }
                const dx = event.clientX - drag.x;
                const dy = event.clientY - drag.y;
                if (!drag.moved && Math.hypot(dx, dy) < 5) return;
                drag.moved = true;
                icon.dataset.dragging = '1';
                tip.style.display = 'none';
                icon.style.left = `${Math.max(0, Math.min(window.innerWidth - SIZE, drag.left + dx))}px`;
                icon.style.top = `${Math.max(0, Math.min(window.innerHeight - SIZE, drag.top + dy))}px`;
            });
            icon.addEventListener('pointerup', () => {
                if (!drag) return;
                const wasMoved = drag.moved;
                drag = null;
                delete icon.dataset.dragging;
                if (wasMoved) {
                    const r = icon.getBoundingClientRect();
                    const a = getAnchorRect();
                    if (!a) {
                        state.berserkFreePos = { left: Math.round(r.left), top: Math.round(r.top) };
                        saveSettings();
                        return;
                    }
                    state.berserkRozwinOffset = { left: Math.round(r.left - a.left), top: Math.round(r.top - a.top) };
                    saveSettings();
                } else {
                    toggle();
                }
            });
            icon.addEventListener('pointerleave', () => { tip.style.display = 'none'; });
            icon.addEventListener('contextmenu', (event) => {
                event.preventDefault();
                tip.style.display = 'none';
                setMenuOpen(true, 'berserk');
            });
        }

        function showTip(event) {
            const id = currentId();
            const on = isOn(id);
            const known = Boolean(settings[id]);
            tip.innerHTML = `<b>Berserk ${id === ID_GROUP ? 'w drużynie' : 'solo'}: <span style="color:${on ? 'var(--pa-ok)' : 'var(--pa-danger)'}">${on ? 'włączony' : 'wyłączony'}</span></b>` +
                (known ? '' : '<br><span style="color:var(--pa-muted)">(stan z pamięci – czekam na dane z gry)</span>') +
                '<br>Kliknij – przełącz<br>PPM – ustawienia<br>Przeciągnij – przesuń ikonkę';
            tip.style.display = 'block';
            const x = Math.min(window.innerWidth - tip.offsetWidth - 8, event.clientX + 14);
            const y = Math.min(window.innerHeight - tip.offsetHeight - 8, event.clientY + 14);
            tip.style.left = `${Math.max(4, x)}px`;
            tip.style.top = `${Math.max(4, y)}px`;
        }

        function update() {
            if (!icon) return;
            const id = currentId();
            icon.classList.toggle('pa-off', !isOn(id));
            icon.querySelector('.pa-berserk-badge').style.display = id === ID_GROUP ? '' : 'none';
        }

        function setEnabled(on) {
            enabled = on;
            if (on) {
                createIcon();
                update();
                place();
                clearInterval(posTimer);
                posTimer = setInterval(place, 1000);
                window.addEventListener('resize', place);
            } else {
                clearInterval(posTimer);
                window.removeEventListener('resize', place);
                icon?.remove();
                tip?.remove();
                icon = null;
                tip = null;
            }
        }

        function resetPosition() {
            state.berserkRozwinOffset = null;
            state.berserkFreePos = null;
            saveSettings();
            place();
            showToast('Przywrócono pozycję ikonki berserka');
        }

        function renderSide(id, title) {
            const d = settings[id];
            if (!d) {
                return `<div class="pa-sub">${title}</div><p class="pa-hint">Brak danych z gry. Dane przychodzą przy wczytaniu gry – odśwież stronę (F5), gdy panel jest zainstalowany.</p>`;
            }
            const lvl = net.heroLvl();
            const chk = (key, label) => {
                const checked = key === 'v' ? Number(d.v) : Number(d[key]?.v);
                return `<label class="pa-check"><input type="checkbox" data-pa-bers="${id}" data-pa-bers-key="${key}" ${checked ? 'checked' : ''}> ${label}</label>`;
            };
            const num = (key, label) => {
                const o = d[key];
                if (!o) return '';
                const v = Number(o.v || 0);
                const range = (o.min !== undefined && o.max !== undefined) ? `min="${o.min}" max="${o.max}"` : '';
                const abs = lvl ? ` (lvl ${lvl + v})` : '';
                return `<label class="pa-field"><span>${label}${abs}</span><input type="number" ${range} value="${v}" data-pa-bers="${id}" data-pa-bers-key="${key}"></label>`;
            };
            return `<div class="pa-sub">${title}</div>
              ${chk('v', '<b>Włączony</b>')}
              ${chk('common', 'Zwykłe potwory')}
              ${chk('elite', 'Elity i ich obstawa')}
              ${chk('elite2', 'Elity II i ich obstawa')}
              <div class="pa-row">${num('lvlmin', 'Min. poziom')}${num('lvlmax', 'Maks. poziom')}</div>`;
        }

        function renderSettings(modal) {
            const solo = modal.querySelector('[data-pa-bers-side="solo"]');
            const group = modal.querySelector('[data-pa-bers-side="group"]');
            if (!solo || !group) return;
            if (solo.contains(document.activeElement) || group.contains(document.activeElement)) return;
            solo.innerHTML = renderSide(ID_SOLO, 'Samotnie');
            group.innerHTML = renderSide(ID_GROUP, 'W drużynie');
        }

        function onSettingsInput(input) {
            const id = Number(input.getAttribute('data-pa-bers'));
            const key = input.getAttribute('data-pa-bers-key');
            if (key === 'v') {
                if (!net.send(`settings&action=update&id=${id}&v=${input.checked ? 1 : 0}`)) return;
                settings[id] = Object.assign(settings[id] || {}, { v: input.checked ? 1 : 0 });
                update();
                return;
            }
            if (input.type === 'checkbox') {
                setKey(id, key, input.checked);
            } else {
                let v = Math.round(Number(input.value) || 0);
                if (input.min !== '') v = Math.max(Number(input.min), v);
                if (input.max !== '') v = Math.min(Number(input.max), v);
                input.value = v;
                setKey(id, key, v);
            }
        }

        function init() {
            if (state.berserkEnabled) setEnabled(true);
        }

        return { init, setEnabled, resetPosition, renderSettings, onSettingsInput, toggle };
    })();

    // =================================================================
    //  ZMIENIACZ ZESTAWÓW – nazwy zestawów z gry, kolejka po walce
    // =================================================================
    const builds = (function () {
        const list = {};
        let currentId = null;
        let pendingId = null;
        let pendingAttempts = 0;
        let lastPendingSendAt = 0;
        let fightActive = false;
        let fightEnded = false;
        let win = null;
        let pollTimer = null;

        function isDefaultName(name) {
            return !name || /\[SET\.[0-9]+\]/.test(name);
        }

        function friendlyName(id) {
            const b = list[id] || cachedList().find((x) => Number(x.id) === Number(id));
            return b && !isDefaultName(b.name) ? b.name : `Zestaw ${id}`;
        }

        function cachedList() {
            return state.buildsCache[net.heroId()]?.list || [];
        }

        function saveCache() {
            const ids = Object.keys(list);
            if (!ids.length) return;
            state.buildsCache[net.heroId()] = {
                list: ids.map((id) => ({ id: Number(id), name: list[id].name || '' })),
                currentId,
            };
            saveSettings();
        }

        function mergeList(items) {
            for (const b of items || []) {
                if (b && b.id !== undefined) list[b.id] = Object.assign(list[b.id] || {}, b);
            }
        }

        net.on('builds', (data) => {
            if (!data || typeof data !== 'object') return;
            if (data.action === 'INIT') {
                for (const id in list) delete list[id];
                mergeList(data.list);
            } else if (data.list) {
                mergeList(data.list);
            }
            if (data.currentId !== undefined && data.currentId !== null) {
                const next = Number(data.currentId);
                // zestaw zmieniony w grze ręcznie (nie przez panel) – wyłącz AI
                if (data.action !== 'INIT' && next !== currentId && currentId !== null &&
                    !(lastSent && lastSent.id === next && Date.now() - lastSent.t < 10000)) {
                    disableAI('AI zestawów wyłączone – zestaw zmieniony ręcznie');
                }
                currentId = next;
            }

            if (pendingId !== null && currentId === pendingId) {
                showToast(`Założono zestaw: ${friendlyName(pendingId)}`);
                pendingId = null;
                pendingAttempts = 0;
            }
            saveCache();
            render();
        });

        net.on('f', (f) => {
            if (!f || typeof f !== 'object') return;
            const init = String(f.init) === '1';
            if (init && f.close) {
                fightActive = false;
            } else if (init) {
                fightActive = true;
                fightEnded = false;
            }
            if (f.endBattle || f.end || f.battleEnd || String(f.move) === '-1') {
                fightEnded = true;
                onBattleOver();
            }
            if (f.close) {
                fightActive = false;
                fightEnded = false;
                onBattleOver();
            }
            renderStatus();
        });

        function isFighting() {
            if (fightActive && !fightEnded) {
                try {
                    if (PAGE.Engine?.battle?.endBattle === true) return false;
                } catch (_) {}
                return true;
            }
            try {
                const b = PAGE.Engine?.battle;
                if (b && b.endBattle === true) return false;
                if (b && b.show && b.endBattle === false) return true;
            } catch (_) {}
            return false;
        }

        let lastSent = null;
        let inParty = null;
        net.on('party', (party) => {
            inParty = Boolean(party && typeof party === 'object' && Object.keys(party).length > 0);
        });
        function hasParty() {
            if (inParty !== null) return inParty;
            try {
                const p = PAGE.Engine?.party;
                if (p && typeof p.getMembers === 'function') return Object.keys(p.getMembers() || {}).length > 0;
                return Boolean(p);
            } catch (_) {
                return false;
            }
        }

        function disableAI(reason) {
            if (!aiOn()) return;
            heroCfg().ai = false;
            aiInfo = '';
            saveSettings();
            showToast(reason);
            render();
            syncUi();
        }

        function sendSwitch(id) {
            lastSent = { id: Number(id), t: Date.now() };
            const skillShop = PAGE.Engine?.skills ? '&skillshop=1' : '';
            return net.send(`builds&action=updateCurrent&id=${id}${skillShop}`);
        }

        function onBattleOver() {
            if (pendingId === null) return;
            pendingAttempts = 0;
            lastPendingSendAt = 0;
            tryFlush();
            setTimeout(tryFlush, 0);
        }

        function tryFlush() {
            if (pendingId === null) {
                stopPoll();
                return;
            }
            if (isFighting()) return;
            if (net.isRelogging()) return;
            if (pendingAttempts >= 4) return; // czekamy na zamknięcie walki
            if (Date.now() - lastPendingSendAt < 1500) return;
            pendingAttempts++;
            lastPendingSendAt = Date.now();
            sendSwitch(pendingId);
        }

        function startPoll() {
            if (pollTimer) return;
            pollTimer = setInterval(tryFlush, 150);
        }

        function stopPoll() {
            clearInterval(pollTimer);
            pollTimer = null;
        }

        function choose(id, fromAI = false) {
            id = Number(id);
            if (fromAI && net.isRelogging()) return;   // automat nie może przerwać przelogowania
            if (!fromAI) disableAI('AI zestawów wyłączone – wybrałeś zestaw ręcznie');
            if (pendingId === id) {
                pendingId = null;
                stopPoll();
                showToast('Anulowano zmianę zestawu po walce');
                render();
                return;
            }
            if (id === currentId && pendingId === null) {
                showToast(`Zestaw „${friendlyName(id)}” jest już założony`);
                return;
            }
            if (isFighting()) {
                pendingId = id;
                pendingAttempts = 0;
                startPoll();
                showToast(`Trwa walka – „${friendlyName(id)}” zostanie założony zaraz po niej`);
                render();
                return;
            }
            pendingId = null;
            if (sendSwitch(id)) showToast(`Zmieniam zestaw na: ${friendlyName(id)}`);
            render();
        }

        function rename(id) {
            const current = friendlyName(id);
            const name = prompt('Nowa nazwa zestawu:', current);
            if (name === null) return;
            const trimmed = name.trim();
            if (!trimmed || trimmed === current) return;
            if (net.send(`builds&action=update&id=${id}&name=${encodeURIComponent(trimmed)}`)) {
                showToast('Zmieniono nazwę zestawu');
            }
        }

        function createWindow() {
            if (win) return;
            win = document.createElement('div');
            win.className = 'pa-win pa-builds-win';
            win.innerHTML = `
              <div class="pa-win-head" data-pa-drag>
                <b>Zestawy</b>
                <button type="button" class="pa-icon-btn pa-b-ai" data-pa-b-ai title="AI: zakładaj zestaw pod profesję najbliższego wroga">AI</button>
                <button type="button" class="pa-icon-btn" data-pa-b-settings title="Ustawienia">⚙</button>
                <button type="button" class="pa-icon-btn" data-pa-b-close title="Ukryj (wyłącza dodatek)">✕</button>
              </div>
              <div class="pa-win-body">
                <div class="pa-builds-grid" data-pa-b-grid></div>
                <div class="pa-builds-status" data-pa-b-status></div>
              </div>`;
            document.body.appendChild(win);
            stopGameInput(win);
            applyPosition();

            makeWinDraggable(win, win.querySelector('[data-pa-drag]'), (pos) => {
                state.buildsPosition = pos;
                saveSettings();
            });

            addResizeGrip(win, { minW: 70, minH: 46 }, (size) => {
                state.buildsBox = size;
                win.style.width = `${size.w}px`;
                win.style.height = `${size.h}px`;
                layout();
            }, () => saveSettings());

            if (typeof ResizeObserver === 'function') {
                new ResizeObserver(() => layout()).observe(win.querySelector('.pa-win-body'));
            }

            win.querySelector('[data-pa-b-settings]').addEventListener('click', () => setMenuOpen(true, 'builds'));
            win.querySelector('[data-pa-b-ai]').addEventListener('click', () => {
                const cfg = heroCfg();
                cfg.ai = !cfg.ai;
                if (cfg.ai && !Object.values(cfg.prof).some(Boolean)) {
                    showToast('AI włączone – przypisz profesje do zestawów w ustawieniach (⚙)');
                    setMenuOpen(true, 'builds');
                } else {
                    showToast(cfg.ai ? 'AI zestawów włączone (dla tej postaci)' : 'AI zestawów wyłączone');
                }
                aiInfo = '';
                saveSettings();
                render();
                syncUi();
            });
            win.querySelector('[data-pa-b-close]').addEventListener('click', () => {
                state.buildsEnabled = false;
                saveSettings();
                setEnabled(false);
                syncUi();
                showToast('Zmieniacz zestawów wyłączony (włączysz go w panelu)');
            });

            const grid = win.querySelector('[data-pa-b-grid]');
            grid.addEventListener('click', (event) => {
                const btn = event.target.closest('[data-pa-build]');
                if (btn) choose(btn.getAttribute('data-pa-build'));
            });
            grid.addEventListener('contextmenu', (event) => {
                const btn = event.target.closest('[data-pa-build]');
                if (!btn) return;
                event.preventDefault();
                rename(btn.getAttribute('data-pa-build'));
            });
        }

        function applyPosition() {
            if (!win) return;
            const pos = state.buildsPosition;
            if (pos) {
                win.style.left = `${Math.min(window.innerWidth - 80, Math.max(0, pos.left))}px`;
                win.style.top = `${Math.min(window.innerHeight - 40, Math.max(0, pos.top))}px`;
                win.style.right = 'auto';
            } else {
                win.style.left = 'auto';
                win.style.right = '290px';
                win.style.top = '90px';
            }
        }

        function render() {
            if (!win) return;
            const live = Object.keys(list).map(Number).sort((a, b) => a - b);
            const ids = live.length ? live : cachedList().map((b) => Number(b.id)).sort((a, b) => a - b);
            const current = currentId ?? state.buildsCache[net.heroId()]?.currentId ?? null;
            const grid = win.querySelector('[data-pa-b-grid]');

            win.classList.toggle('pa-builds-compact', Boolean(state.buildsCompact));
            const box = state.buildsBox;
            if (box) {
                win.style.width = `${box.w}px`;
                win.style.height = `${box.h}px`;
            } else {
                win.style.height = '';
                win.style.width = state.buildsCompact ? '' : '170px';
            }

            if (!ids.length) {
                grid.style.gridTemplateColumns = '1fr';
                grid.innerHTML = '<div class="pa-builds-empty">Brak danych o zestawach. Gra wysyła je przy wczytaniu – odśwież stronę (F5), a lista pojawi się tutaj.</div>';
            } else {
                grid.innerHTML = ids.map((id) => {
                    const cls = ['pa-build'];
                    if (id === current) cls.push('pa-current');
                    if (id === pendingId) cls.push('pa-pending');
                    const name = escapeHtmlPa(friendlyName(id));
                    const profs = profsOf(id);
                    const profTag = profs.length ? `<span class="pa-build-prof">${profs.map((k) => k.toUpperCase()).join('')}</span>` : '';
                    return `<button type="button" class="${cls.join(' ')}" data-pa-build="${id}" title="${name}${id === current ? ' (założony)' : ''}${profs.length ? ` · pod: ${profs.map((k) => PROFS[k]).join(', ')}` : ''}\nLPM – załóż · PPM – zmień nazwę">
                      <span class="pa-build-no">${id}</span><span class="pa-build-name">${name}</span>${profTag}</button>`;
                }).join('');
            }
            renderStatus();
            layout();
        }

        // dopasowanie: szerzej = więcej kolumn, większe okno = większe przyciski
        function layout() {
            if (!win) return;
            const grid = win.querySelector('[data-pa-b-grid]');
            const body = win.querySelector('.pa-win-body');
            const n = grid.querySelectorAll('.pa-build').length;
            if (!n) {
                grid.style.gridTemplateColumns = '1fr';
                grid.style.gridAutoRows = '';
                return;
            }
            const compact = Boolean(state.buildsCompact);
            const gap = 4;
            const ratio = compact ? 1.15 : 4.2;   // min. szerokość przycisku / wysokość
            let cols;
            let itemH;
            if (state.buildsBox) {
                const status = win.querySelector('[data-pa-b-status]');
                const statusH = status.textContent ? status.offsetHeight + 4 : 0;
                const W = body.clientWidth - 12;
                const H = body.clientHeight - 12 - statusH;
                const MAX_H = 34;
                const sizes = [];
                let bestS = 0;
                for (let c = 1; c <= n; c++) {
                    const rows = Math.ceil(n / c);
                    const cellW = (W - gap * (c - 1)) / c;
                    const h = (H - gap * (rows - 1)) / rows;
                    sizes[c] = Math.min(h, cellW / ratio);
                    bestS = Math.max(bestS, sizes[c]);
                }
                // przyciski rosną do MAX_H, a nadmiar szerokości idzie w kolejne kolumny
                const target = Math.min(bestS, MAX_H) * 0.97;
                cols = 1;
                for (let c = n; c >= 1; c--) {
                    if (sizes[c] >= target) {
                        cols = c;
                        break;
                    }
                }
                itemH = Math.max(14, Math.min(MAX_H, Math.floor(sizes[cols])));
            } else {
                cols = compact ? Math.min(n, 5) : Math.min(n, 2);
                itemH = 20;
            }
            grid.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;
            grid.style.gridAutoRows = `${itemH}px`;
            grid.style.setProperty('--pa-bfs', `${Math.max(9, Math.min(16, Math.round(itemH * 0.48)))}px`);
        }

        function renderStatus() {
            if (!win) return;
            win.querySelector('[data-pa-b-ai]')?.classList.toggle('pa-on', aiOn());
            const status = win.querySelector('[data-pa-b-status]');
            let text = '';
            if (pendingId !== null) {
                text = isFighting()
                    ? `⚔ Walka – po niej: ${friendlyName(pendingId)}`
                    : `⏳ Zakładam: ${friendlyName(pendingId)}…`;
                status.classList.add('pa-warn');
            } else {
                text = isFighting() ? '⚔ Trwa walka – kliknięcie zakolejkuje zmianę' : '';
                status.classList.toggle('pa-warn', isFighting());
            }
            if (aiOn() && aiInfo) text = text ? `${text}\n${aiInfo}` : aiInfo;
            else if (kolos) {
                const k = `🗿 ${kolos.name} – zestaw „${friendlyName(kolosId())}”, po zbiciu wróci poprzedni`;
                text = text ? `${text}\n${k}` : k;
            }
            if (status.textContent !== text) {
                status.textContent = text;
                layout();
            }
        }

        // ---------- AI: zestaw pod profesję najbliższego wroga ----------
        const PROFS = { w: 'Wojownik', p: 'Paladyn', b: 'Tancerz ostrzy', m: 'Mag', t: 'Tropiciel', h: 'Łowca' };
        let aiTimer = null;
        let aiInfo = '';
        let aiLastSwitch = 0;

        const PROF_SHORT = { w: 'Woj', p: 'Pal', b: 'Tan', m: 'Mag', t: 'Tro', h: 'Łow' };

        // ustawienia AI / profesji są osobne dla każdej postaci
        function heroCfg() {
            const hid = net.heroId();
            if (!state.buildsHeroCfg || typeof state.buildsHeroCfg !== 'object') state.buildsHeroCfg = {};
            let cfg = state.buildsHeroCfg[hid];
            if (!cfg) {
                cfg = { prof: {}, ai: false };
                // jednorazowo przenosimy stare (wspólne) ustawienia na pierwszą postać
                if (hid !== 'default' && state.buildsProf && Object.keys(state.buildsProf).length) {
                    cfg.prof = state.buildsProf;
                    cfg.ai = Boolean(state.buildsAI);
                    state.buildsProf = {};
                    state.buildsAI = false;
                }
                state.buildsHeroCfg[hid] = cfg;
            }
            if (!cfg.prof) cfg.prof = {};
            return cfg;
        }

        function aiOn() {
            return Boolean(heroCfg().ai);
        }

        // profesje zestawu zapisane jako ciąg liter, np. "mt" = mag + tropiciel
        function profsOf(id) {
            return String(heroCfg().prof[id] || '').split('').filter((k) => PROFS[k]);
        }

        function toggleProf(id, k) {
            const map = heroCfg().prof;
            const cur = profsOf(id);
            const next = cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k];
            const ordered = Object.keys(PROFS).filter((x) => next.includes(x)).join('');
            if (ordered) map[id] = ordered;
            else delete map[id];
            saveSettings();
            render();
        }

        // zestaw „Kolos” – jeden na postać
        function kolosId() {
            const v = heroCfg().kolos;
            return v === undefined || v === null ? null : Number(v);
        }
        function toggleKolos(id) {
            const cfg = heroCfg();
            cfg.kolos = kolosId() === Number(id) ? null : Number(id);
            saveSettings();
            render();
        }

        // kolos na mapie → zakładamy zestaw „Kolos” (także w grupie); po zbiciu / wyjściu – wracamy do poprzedniego
        let kolos = null;            // { prev, name }
        function kolosStep() {
            const kid = kolosId();
            let here = null;
            try { here = miniMap.hasColossus(); } catch (_) {}
            if (kid === null) {
                kolos = null;
                return;
            }
            if (here && !kolos) {
                kolos = { prev: currentId !== kid ? currentId : (kolos?.prev ?? null), name: here };
                if (currentId !== kid && pendingId !== kid) {
                    showToast(`${here} na mapie – zakładam zestaw „${friendlyName(kid)}”`);
                    choose(kid, true);
                }
                renderStatus();
                return;
            }
            if (!here && kolos) {
                const prev = kolos.prev;
                const name = kolos.name;
                kolos = null;
                if (prev !== null && prev !== undefined && prev !== kid && currentId === kid) {
                    showToast(`${name} pokonany – wracam do zestawu „${friendlyName(prev)}”`);
                    choose(prev, true);
                }
                renderStatus();
            }
        }

        function buildForProf(prof) {
            const map = heroCfg().prof;
            const ids = Object.keys(map).filter((id) => profsOf(id).includes(prof)).map(Number).sort((a, b) => a - b);
            if (!ids.length) return null;
            // jeśli obecny zestaw pasuje – zostajemy przy nim
            if (ids.includes(currentId)) return currentId;
            return ids[0];
        }

        function aiStep() {
            if (net.isRelogging()) {
                if (win) {
                    aiInfo = '🔄 Przelogowanie – zmiany zestawów wstrzymane';
                    renderStatus();
                }
                return;
            }
            kolosStep();
            if (kolos) {
                // przy kolosie AI nie przełącza zestawów
                if (aiOn()) {
                    aiInfo = `🗿 ${kolos.name} – zestaw „${friendlyName(kolosId())}”`;
                    renderStatus();
                }
                return;
            }
            if (!win || !aiOn()) {
                if (aiInfo) {
                    aiInfo = '';
                    renderStatus();
                }
                return;
            }
            if (hasParty()) {
                aiInfo = '🤖 AI wstrzymane – jesteś w grupie';
                renderStatus();
                return;
            }
            let players = [];
            try { players = miniMap.getPlayers(); } catch (_) {}
            const range = Number(state.buildsAIRange) || 12;
            const targets = players.filter((p) => (state.buildsAIEnemiesOnly ? p.kind === 'enemy' : p.hostile) && p.dist <= range && p.prof);
            const target = targets[0];
            if (!target) {
                aiInfo = `🤖 AI: brak wroga w zasięgu ${range} kratek`;
                renderStatus();
                return;
            }
            const profName = PROFS[target.prof] || target.prof;
            const id = buildForProf(target.prof);
            if (id === null) {
                aiInfo = `🤖 ${target.nick} (${profName}) – brak zestawu pod tę profesję`;
                renderStatus();
                return;
            }
            aiInfo = `🤖 ${target.nick} (${profName}, ${Math.round(target.dist)} kr.) → ${friendlyName(id)}`;
            renderStatus();
            if (id === currentId || id === pendingId) return;
            const now = Date.now();
            if (now - aiLastSwitch < 2500) return;
            aiLastSwitch = now;
            choose(id, true);
        }

        function setAI(on) {
            heroCfg().ai = Boolean(on);
            aiInfo = '';
            saveSettings();
            render();
        }

        function renderSettings(modal, force) {
            const aiBox = modal.querySelector('[data-pa-b-aiopt]');
            if (aiBox) aiBox.checked = aiOn();
            const who = modal.querySelector('[data-pa-b-hero]');
            if (who) {
                let nick = '';
                try { nick = PAGE.Engine?.hero?.d?.nick || PAGE.hero?.nick || ''; } catch (_) {}
                who.textContent = nick ? `Ustawienia poniżej dotyczą postaci: ${nick}` : 'Ustawienia poniżej dotyczą aktualnej postaci';
            }
            const box = modal.querySelector('[data-pa-b-profs]');
            if (!box || (!force && box.contains(document.activeElement))) return;
            const live = Object.keys(list).map(Number);
            const ids = (live.length ? live : cachedList().map((b) => Number(b.id))).sort((a, b) => a - b);
            if (!ids.length) {
                box.innerHTML = '<p class="pa-hint">Brak listy zestawów – odśwież grę (F5), gdy dodatek jest włączony.</p>';
                return;
            }
            box.innerHTML = ids.map((id) => {
                const profs = profsOf(id);
                return `
              <div class="pa-bprof-row">
                <span class="pa-bprof-name">${id}. ${escapeHtmlPa(friendlyName(id))}</span>
                <span class="pa-bprof-chips">
                  ${Object.entries(PROFS).map(([k, v]) => `<button type="button" class="pa-chip${profs.includes(k) ? ' pa-on' : ''}" data-pa-bprof-id="${id}" data-pa-bprof-p="${k}" title="${v}">${PROF_SHORT[k]}</button>`).join('')}
                  <button type="button" class="pa-chip pa-chip-kolos${kolosId() === id ? ' pa-on' : ''}" data-pa-bkolos-id="${id}" title="Zakładany automatycznie, gdy na mapie stoi kolos (także w grupie). Po zbiciu kolosa wraca poprzedni zestaw.">Kolos</button>
                </span>
              </div>`;
            }).join('');
        }

        function setEnabled(on) {
            if (on) {
                createWindow();
                win.classList.add('pa-visible');
                render();
                clearInterval(aiTimer);
                aiTimer = setInterval(aiStep, 700);
            } else {
                clearInterval(aiTimer);
                aiTimer = null;
                pendingId = null;
                stopPoll();
                win?.remove();
                win = null;
            }
        }

        function resetPosition() {
            state.buildsPosition = null;
            state.buildsBox = null;
            saveSettings();
            applyPosition();
            render();
        }

        function init() {
            if (state.buildsEnabled) setEnabled(true);
        }

        return { init, setEnabled, render, resetPosition, choose, renderSettings, toggleProf, toggleKolos, setAI };
    })();

    // =================================================================
    //  GRACZE NA MAPIE – dowolny rozmiar okna (.whoishere-window)
    // =================================================================
    const whoResize = (function () {
        const MIN_W = 170;
        const MIN_H = 40;
        let enabled = false;
        let timer = null;

        function findWindow() {
            return document.querySelector('.whoishere-window');
        }

        function refreshScroll(win) {
            const $ = PAGE.$ || PAGE.jQuery;
            const wrapper = win.querySelector('.scroll-wrapper');
            if (!$ || !wrapper) return;
            try { $(wrapper).trigger('update'); } catch (_) {}
            try { $(wrapper).find('.scroll-pane').trigger('update'); } catch (_) {}
        }

        function applySize(win, size) {
            const wrapper = win.querySelector('.scroll-wrapper');
            const who = win.querySelector('.who-is-here');
            if (!size) return;
            win.style.width = `${size.w}px`;
            if (who) {
                who.style.width = '100%';
                who.style.height = 'auto';
                who.style.maxHeight = 'none';
            }
            if (wrapper) {
                wrapper.style.height = `${size.h}px`;
                wrapper.style.maxHeight = 'none';
                wrapper.style.width = '100%';
            }
            const pane = win.querySelector('.scroll-pane');
            if (pane) pane.style.maxHeight = 'none';
            refreshScroll(win);
            fixRows(win);
        }

        function clearSize(win) {
            win.style.width = '';
            ['.who-is-here', '.scroll-wrapper', '.scroll-pane'].forEach((sel) => {
                const el = win.querySelector(sel);
                if (!el) return;
                el.style.width = '';
                el.style.height = '';
                el.style.maxHeight = '';
            });
            refreshScroll(win);
        }

        // przy wąskim oknie skracamy nick („…”), a poziom zostaje zawsze widoczny
        const LVL_RE = /^\(?\s*\d+\s*[a-ząęółśżźćń]{0,3}\s*\)?$/i;
        const SPLIT_RE = /^([\s\S]*?\S)\s*(\(\s*\d+\s*[a-ząęółśżźćń]{0,3}\s*\))\s*$/i;

        // Każdy wiersz: nick skracany („musztardowy ty…”), poziom zawsze na końcu, w jednej równej kolumnie.
        function ownText(el) {
            let t = '';
            for (const n of el.childNodes) if (n.nodeType === 3) t += n.nodeValue;
            return t;
        }

        function fixRow(row) {
            if (row.dataset.paRowFix && row.dataset.paRowFix === row.textContent) return;
            const all = [row, ...row.querySelectorAll('*')].filter((e) => !e.closest('.pa-who-nk, .pa-who-lv'));
            // element z poziomem: jego własny tekst to „(123x)”
            const lvlEl = all.find((e) => e !== row && LVL_RE.test(ownText(e).trim()) && !e.querySelector('.pa-who-nk'));
            // gotowy wiersz – tylko odśwież poziom
            const done = row.querySelector('.pa-who-nickwrap');
            if (done) {
                if (lvlEl) {
                    const lv = done.querySelector('.pa-who-lv');
                    const t = ownText(lvlEl).trim();
                    if (lv && lv.textContent !== t) lv.textContent = t;
                    // gra mogła wstawić poziom na nowo – chowamy jej kopię, nasza jest przy nicku
                    if (lvlEl.style.display !== 'none') lvlEl.style.display = 'none';
                }
                row.dataset.paRowFix = row.textContent;
                return;
            }
            // element z nickiem: najdłuższy własny tekst (bez poziomu)
            let nickEl = null;
            let best = 0;
            for (const e of all) {
                if (e === lvlEl) continue;
                const len = ownText(e).trim().length;
                if (len > best) {
                    best = len;
                    nickEl = e;
                }
            }
            if (!nickEl || best < 2) {
                row.dataset.paRowFix = row.textContent;
                return;
            }
            let nickText = ownText(nickEl).trim().replace(/\s+/g, ' ');
            let lvlText = lvlEl ? ownText(lvlEl).trim() : '';
            if (!lvlEl) {
                const m = nickText.match(SPLIT_RE);
                if (!m) {
                    row.dataset.paRowFix = row.textContent;
                    return;
                }
                nickText = m[1];
                lvlText = m[2];
            }
            let lvlColor = '';
            if (lvlEl) {
                try { lvlColor = getComputedStyle(lvlEl).color; } catch (_) {}
                lvlEl.style.display = 'none';
            }

            const nk = document.createElement('span');
            nk.className = 'pa-who-nk';
            nk.textContent = nickText;
            const lv = document.createElement('span');
            lv.className = 'pa-who-lv';
            lv.textContent = lvlText;
            if (lvlColor) lv.style.color = lvlColor;
            // podmień własny tekst elementu nicka na nasze dwa kawałki
            const texts = [...nickEl.childNodes].filter((n) => n.nodeType === 3 && n.nodeValue.trim());
            texts[0].replaceWith(nk);
            texts.slice(1).forEach((n) => n.remove());
            nk.after(lv);
            if (lvlEl && lvlEl.parentElement === nickEl) nickEl.appendChild(lvlEl);

            if (nickEl !== row) {
                nickEl.classList.add('pa-who-nickwrap');
                for (let a = nickEl; a && a !== row; a = a.parentElement) {
                    a.style.minWidth = '0';
                    a.style.maxWidth = '100%';
                    a.style.width = 'auto';
                    a.style.overflow = 'hidden';
                    a.style.flex = '1 1 auto';
                    a.style.textAlign = 'left';
                }
            } else {
                // tekst bezpośrednio w wierszu – owijamy go
                const wrap = document.createElement('span');
                wrap.className = 'pa-who-nickwrap';
                wrap.style.cssText = 'flex:1 1 auto;min-width:0;overflow:hidden;pointer-events:none;';
                nk.before(wrap);
                wrap.append(nk, lv);
            }
            row.style.display = 'flex';
            row.style.alignItems = 'center';
            row.style.minWidth = '0';
            row.classList.add('pa-who-row');
            row.dataset.paRowFix = row.textContent;
        }

        function fixRows(win) {
            const list = win.querySelector('.player-list');
            if (!list) return;
            for (const row of list.children) fixRow(row);
            // wiersze nie mogą wychodzić poza widoczną część okna (pasek przewijania ~12 px)
            const wrapper = win.querySelector('.scroll-wrapper') || list.parentElement;
            const visibleRight = Math.min(wrapper.getBoundingClientRect().right, win.getBoundingClientRect().right) - 12;
            for (const row of list.children) {
                const left = row.getBoundingClientRect().left;
                const w = Math.floor(visibleRight - left);
                if (w > 40 && row.style.width !== `${w}px`) {
                    row.style.setProperty('width', `${w}px`, 'important');
                    row.style.setProperty('max-width', `${w}px`, 'important');
                }
            }
        }

        // gra w czasie walki co chwilę przebudowuje wiersze (ikonka mieczy) – poprawiamy je od razu,
        // zanim przeglądarka je narysuje, inaczej miecze skaczą na środek i wiersz mruga
        let rowObserver = null;
        let observedList = null;
        function observeList(win) {
            const list = win.querySelector('.player-list');
            if (!list || list === observedList) return;
            rowObserver?.disconnect();
            observedList = list;
            rowObserver = new MutationObserver(() => {
                if (!enabled || !list.isConnected) return;
                fixRows(win);
            });
            rowObserver.observe(list, { childList: true, subtree: true, characterData: true });
        }

        function attach(win) {
            if (!win) return;
            observeList(win);
            fixRows(win);
            if (win.querySelector(':scope > .pa-who-grip')) {
                // okno istnieje – pilnujemy, by gra nie nadpisała rozmiaru
                if (state.whoSize && win.style.width !== `${state.whoSize.w}px`) applySize(win, state.whoSize);
                return;
            }
            win.classList.add('pa-who-resizable');
            const grip = document.createElement('div');
            grip.className = 'pa-who-grip';
            grip.title = 'Przeciągnij, aby zmienić rozmiar okna';
            win.appendChild(grip);

            let drag = null;
            grip.addEventListener('pointerdown', (event) => {
                if (event.button !== 0) return;
                event.preventDefault();
                event.stopPropagation();
                const wrapper = win.querySelector('.scroll-wrapper');
                drag = {
                    x: event.clientX,
                    y: event.clientY,
                    w: win.offsetWidth,
                    h: wrapper ? wrapper.offsetHeight : 150,
                };
                win.classList.add('pa-who-resizing');
                grip.setPointerCapture(event.pointerId);
            });
            grip.addEventListener('pointermove', (event) => {
                if (!drag) return;
                event.stopPropagation();
                const rect = win.getBoundingClientRect();
                const w = Math.round(Math.max(MIN_W, Math.min(window.innerWidth - rect.left - 4, drag.w + event.clientX - drag.x)));
                const h = Math.round(Math.max(MIN_H, Math.min(window.innerHeight - 60, drag.h + event.clientY - drag.y)));
                state.whoSize = { w, h };
                applySize(win, state.whoSize);
            });
            const end = (event) => {
                if (!drag) return;
                event.stopPropagation();
                drag = null;
                win.classList.remove('pa-who-resizing');
                saveSettings();
                const modal = getModal();
                if (modal) renderSettings(modal);
            };
            grip.addEventListener('pointerup', end);
            grip.addEventListener('pointercancel', end);
            ['mousedown', 'touchstart', 'click'].forEach((type) => grip.addEventListener(type, (e) => e.stopPropagation()));

            if (state.whoSize) applySize(win, state.whoSize);
        }

        function detach() {
            rowObserver?.disconnect();
            rowObserver = null;
            observedList = null;
            const win = findWindow();
            if (!win) return;
            win.querySelector(':scope > .pa-who-grip')?.remove();
            win.classList.remove('pa-who-resizable');
            clearSize(win);
        }

        function setEnabled(on) {
            enabled = on;
            clearInterval(timer);
            if (on) {
                attach(findWindow());
                timer = setInterval(() => attach(findWindow()), 400);
            } else {
                detach();
            }
        }

        function reset() {
            state.whoSize = null;
            saveSettings();
            const win = findWindow();
            if (win) clearSize(win);
            showToast('Przywrócono domyślny rozmiar okna graczy');
        }

        function renderSettings(modal) {
            const el = modal.querySelector('[data-pa-who-size]');
            if (!el) return;
            el.textContent = state.whoSize
                ? `Zapisany rozmiar: ${state.whoSize.w} × ${state.whoSize.h} px (szerokość okna × wysokość listy).`
                : 'Rozmiar domyślny – zmień go, ciągnąc za prawy dolny róg okna.';
        }

        function init() {
            if (state.whoResizeEnabled) setEnabled(true);
        }

        return { init, setEnabled, reset, renderSettings };
    })();

    // =================================================================
    //  Nowa mapa – podręczna minimapa (zastępuje mapę podręczną z gry)
    //  Dane zbierane cały czas z pakietów serwera, rysowane gdy otwarta.
    // =================================================================
    const miniMap = (function () {
        const DEFAULT_COLORS = {
            hero: '#ff2a2a', other: '#ff3b3b', grave: '#ffffff', friend: '#08ad00', clan: '#08ad00', ally: '#9eff91', enemy: '#ff3b3b',
            npc: '#ddff00', mob: '#3a3a3a', elite: '#00ffe9', elite2: '#039689', elite3: '#ff9f1a',
            heros: '#ffd23f', herosEvent: '#ff4dd2', titan: '#b6ff1a', collosus: '#809912', item: '#f56bff', gw: '#2b3cff',
            resp: '#c6ba35', respEvent: '#00bfff', marker: '#ff00d4', party: '#b45cff',
        };
        // aktualne kolory = domyślne + własne z ustawień (trybik na mapie)
        const COLORS = Object.assign({}, DEFAULT_COLORS);
        const COLOR_GROUPS = [
            ['Gracze', [['hero', 'Ty'], ['party', 'Drużyna'], ['clan', 'Klan'], ['friend', 'Znajomi'], ['ally', 'Sojusznicy'], ['enemy', 'Wrogowie'], ['other', 'Obcy gracze']]],
            ['Potwory', [['mob', 'Moby'], ['elite', 'Elity'], ['elite2', 'Elity II'], ['elite3', 'Elity III'], ['heros', 'Herosi'], ['herosEvent', 'Herosi eventowi'], ['titan', 'Tytani'], ['collosus', 'Kolosy']]],
            ['Pozostałe', [['npc', 'NPC'], ['gw', 'Przejścia'], ['item', 'Przedmioty'], ['grave', 'Groby'], ['resp', 'Respy herosów'], ['respEvent', 'Respy eventowe'], ['marker', 'Znacznik']]],
        ];
        const HEX_RE = /^#[0-9a-f]{6}$/i;
        function applyColors() {
            const own = state.mmColors && typeof state.mmColors === 'object' ? state.mmColors : {};
            for (const k in DEFAULT_COLORS) COLORS[k] = HEX_RE.test(String(own[k] || '')) ? own[k] : DEFAULT_COLORS[k];
            if (el) for (const k in COLORS) el.style.setProperty(`--mm-c-${k}`, COLORS[k]);
        }
        const LAYERS = {
            gw: 70, item: 80, grave: 85, resp: 90, respEvent: 90, npc: 110, mob: 110, elite: 120, elite2: 130, elite3: 130,
            other: 140, friend: 140, clan: 140, ally: 140, party: 142, enemy: 145, titan: 150, collosus: 150, heros: 160, herosEvent: 160, marker: 200,
        };
        const TYPE_NAMES = {
            titan: 'tytan', collosus: 'kolos', heros: 'heros', herosEvent: 'heros eventowy', elite3: 'elita III', elite2: 'elita II', elite: 'elita',
            mob: 'potwór', npc: 'NPC', grave: 'grób', gw: 'przejście', item: 'przedmiot', resp: 'resp herosa', respEvent: 'resp (event)',
        };
        const GW_ICONS = ['mas/exit-ith.gif', 'mas/exit-ith1.gif', 'mas/exit.gif', 'mas/drzwi.gif', 'obj/drzwi.gif', 'mas/exit-h64c.gif'];
        const REL = { NONE: 1, FRIEND: 2, ENEMY: 3, CLAN: 4, CLAN_ALLY: 5, CLAN_ENEMY: 6, FRACTION_ALLY: 7, FRACTION_ENEMY: 8 };

        let town = null;
        const tpls = {};
        const icons = {};
        const npcs = {};
        const graves = {};          // groby graczy (pakiet „rip” / NPC „Ś.p.”)
        const others = {};
        let gws = [];
        let spawns = [];
        const checkedSpawns = new Set();

        let enabled = false;
        let isOpen = false;
        let el = null;
        let tip = null;
        let scale = 0;          // px na 1 kratkę
        let mapW = 0;
        let mapH = 0;
        let renderQueued = false;
        let tickTimer = null;
        let watchTimer = null;
        let hiddenGameWin = null;
        let search = { text: '', coords: null };
        let markerTimer = null;
        // migający punkt na mapie przez 4 s (kliknięcie wiersza, „Przejdź”)
        function flashMarker(x, y) {
            search = { text: search.text, coords: [x, y], temp: Date.now() + 4000 };
            clearTimeout(markerTimer);
            markerTimer = setTimeout(renderObjects, 4100);
            renderObjects();
        }
        let hoverTile = null;

        // ---------- zbieranie danych ----------
        function engineMapFile() {
            try {
                const d = PAGE.Engine?.map?.d;
                return d?.file || d?.img || '';
            } catch (_) {
                return '';
            }
        }

        // zmiana mapy wykryta po silniku (gdy pakiet nie przyszedł / był inny)
        let lastEngineMapId = null;
        function checkEngineMap() {
            let d;
            try { d = PAGE.Engine?.map?.d; } catch (_) { return; }
            if (!d || d.id === undefined) return;
            const id = String(d.id);
            if (lastEngineMapId === null) {
                lastEngineMapId = id;
                return;
            }
            if (id === lastEngineMapId) return;
            lastEngineMapId = id;
            if (town && String(town.id) === id) return;
            resetTown({ id: d.id, name: d.name, file: d.file || d.img || '', x: d.x || PAGE.Engine.map.size?.x, y: d.y || PAGE.Engine.map.size?.y, visibility: d.visibility, backgroundOffset: d.backgroundOffset });
            setTimeout(() => {
                bootstrapFromEngine();
                queueRender();
            }, 400);
        }

        function resetTown(t) {
            if (t.id !== undefined) lastEngineMapId = String(t.id);
            town = {
                id: t.id,
                name: t.name || '',
                file: t.file || '',
                w: Number(t.x) || 0,
                h: Number(t.y) || 0,
                offset: t.backgroundOffset || null,
                visibility: Number(t.visibility) || 0,
                pvp: t.pvp,
            };
            for (const k in npcs) delete npcs[k];
            for (const k in graves) delete graves[k];
            // znacznik koordów nie przechodzi na nową mapę (także ten wpisany w wyszukiwarkę)
            if (search.coords) {
                search = { text: search.text, coords: null };
                const box = el?.querySelector?.('[data-mm-search]');
                if (box && /^\s*\d+\s*[,; ]\s*\d+\s*$/.test(box.value)) box.value = '';
            }
            for (const k in others) delete others[k];
            gws = [];
            spawns = [];
            checkedSpawns.clear();
            if (isOpen) buildMap();
        }

        function npcLevel(tpl, n) {
            if (tpl && tpl.elasticLevelFactor !== undefined) {
                return Math.max(1, Math.min(300, net.heroLvl() + Number(tpl.elasticLevelFactor)));
            }
            return Number(tpl?.level ?? n.lvl ?? 0);
        }

        function assembleNpc(n) {
            const tpl = tpls[n.tpl] || null;
            const out = { id: String(n.id) };
            const set = (k, v) => { if (v !== undefined && v !== null) out[k] = v; };
            set('x', n.x);
            set('y', n.y);
            set('nick', n.nick ?? tpl?.nick);
            set('type', tpl?.type ?? n.type);
            set('wt', tpl?.warrior_type ?? n.wt);
            if (tpl || n.lvl !== undefined) out.lvl = npcLevel(tpl, n);
            set('grp', n.group ?? n.grp);
            let icon = '';
            if (n.icon && typeof n.icon === 'object') icon = n.icon.special ?? icons[n.icon.id]?.icon ?? '';
            else if (typeof n.icon === 'string') icon = n.icon;
            else if (tpl?.icon) icon = tpl.icon;
            if (icon) out.icon = icon;
            // znacznik questa – ustawiamy także „brak”, żeby po oddaniu questa pytajnik znikał
            if (n.hasOnetimeQuest !== undefined || n.hasDailyQuest !== undefined) {
                out.quest = n.hasOnetimeQuest ? 'once' : (n.hasDailyQuest ? 'daily' : '');
            }
            if (tpl?.isIconInvisible || n.isIconInvisible) out.invisible = true;
            if (tpl?.isHeroFromEvent || n.isHeroFromEvent) out.event = true;
            return out;
        }

        net.onAny((data) => {
            let changed = false;
            if (data.town && typeof data.town === 'object') {
                const t = data.town;
                const newMap = t.file !== undefined ||
                    (t.id !== undefined && town && String(t.id) !== String(town.id)) ||
                    (t.name !== undefined && town && t.name !== town.name) ||
                    (t.x !== undefined && t.y !== undefined && (!town || Number(t.x) !== town.w || Number(t.y) !== town.h));
                if (newMap) {
                    resetTown(Object.assign({}, t, { file: t.file ?? engineMapFile() }));
                } else if (town && data.town.visibility !== undefined) {
                    town.visibility = Number(data.town.visibility) || 0;
                }
                if (town && data.town.pvp !== undefined) town.pvp = data.town.pvp;
                changed = true;
            }
            if (Array.isArray(data.icons)) for (const i of data.icons) icons[i.id] = i;
            if (Array.isArray(data.npc_tpls)) for (const t of data.npc_tpls) tpls[t.id] = t;
            if (Array.isArray(data.npcs)) {
                for (const n of data.npcs) {
                    const a = assembleNpc(n);
                    npcs[a.id] = Object.assign(npcs[a.id] || {}, a);
                }
                changed = true;
            } else if (data.npcs && typeof data.npcs === 'object') {
                for (const id in data.npcs) {
                    const n = Object.assign({ id }, data.npcs[id]);
                    if (n.del) delete npcs[id];
                    else npcs[id] = Object.assign(npcs[id] || {}, assembleNpc(n));
                }
                changed = true;
            }
            // groby graczy – pakiet „rip”: płaska lista, po 9 pól na grób:
            // nick, lvl, oplvl, prof, x, y, ts (czas śmierci), opis1 („Zabity przez…”), opis2 (epitafium).
            // Grób znika z gry 5 minut po śmierci.
            if (Array.isArray(data.rip) && data.rip.length && typeof data.rip[0] !== 'object') {
                const r = data.rip;
                for (let i = 0; i + 8 < r.length; i += 9) {
                    const x = parseInt(r[i + 4], 10);
                    const y = parseInt(r[i + 5], 10);
                    const ts = parseInt(r[i + 6], 10) || Math.floor(Date.now() / 1000);
                    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
                    const id = `${r[i]}-${x}-${y}-${ts}`;
                    graves[id] = {
                        x, y, lvl: r[i + 1],
                        nick: `Ś.p. ${r[i]}${r[i + 1] ? ` (${r[i + 1]}${r[i + 3] || ''})` : ''}${r[i + 7] ? ` – ${r[i + 7]}` : ''}`,
                        expires: ts + 300,
                    };
                }
                changed = true;
            }
            // inne możliwe formaty (lista obiektów albo słownik id -> grób)
            for (const key of ['rip', 'rips', 'graves', 'grave']) {
                const g = data[key];
                if (!g || typeof g !== 'object') continue;
                if (Array.isArray(g) && g.length && typeof g[0] !== 'object') continue;
                const entries = Array.isArray(g) ? g.map((v, i) => [v?.id ?? i, v]) : Object.entries(g);
                for (const [gid, v] of entries) {
                    if (!v || typeof v !== 'object') continue;
                    const id = String(v.id ?? gid);
                    if (v.del) { delete graves[id]; continue; }
                    const x = Number(v.x);
                    const y = Number(v.y);
                    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
                    const who = v.nick ?? v.n ?? v.name ?? '';
                    graves[id] = { x, y, nick: who ? `Ś.p. ${who}` : 'Grób', lvl: v.lvl };
                }
                changed = true;
            }
            if (Array.isArray(data.npcs_del)) {
                for (const n of data.npcs_del) delete npcs[String(n.id)];
                changed = true;
            }
            if (data.other && typeof data.other === 'object') {
                for (const id in data.other) {
                    const o = data.other[id];
                    if (!o) continue;
                    if (isOtherGone(o)) delete others[id];
                    else if (others[id]) Object.assign(others[id], o);
                    else if (o.nick !== undefined) others[id] = Object.assign({ id }, o);
                }
                // silnik gry przetwarza ten sam pakiet – chwilę później sprawdzamy, kogo usunął
                scheduleOthersSync();
                changed = true;
            }
            if (Array.isArray(data.gw2) && data.townname) {
                gws = [];
                const g = data.gw2;
                for (let i = 0; i + 2 < g.length; i += 5) {
                    let name = data.townname[g[i]] || 'Przejście';
                    if (Number(g[i + 3]) === 2) name += ' (wymaga klucza)';
                    if (g[i + 4]) {
                        const v = parseInt(g[i + 4], 10);
                        const min = v & 65535;
                        const max = (v >> 16) & 65535;
                        name += ` (${min ? `od ${min}` : ''}${max && max < 1000 ? ` do ${max}` : ''} lvl)`;
                    }
                    gws.push({ id: `gw-${i}`, x: Number(g[i + 1]), y: Number(g[i + 2]), nick: name, kind: 'gw' });
                }
                gws = mergeGateways(gws);
                changed = true;
            }
            const hh = data.handheld_minimap;
            if (hh && hh.hero_localizations) {
                lastHeroLoc = hh.hero_localizations;
                spawns = parseSpawns(hh.hero_localizations);
                changed = true;
            }
            if (changed) queueRender();
        });

        // respy herosów – gra podaje je w różnych postaciach (tablica/obiekt, [x,y] albo {x,y}),
        // zwykłe herosy i eventowe bywają w innym formacie, więc czytamy wszystko, co wygląda na pozycję
        let lastHeroLoc = null;
        function parseSpawns(raw) {
            const out = [];
            const seen = new Set();
            const entries = Array.isArray(raw) ? raw : Object.values(raw || {});
            const toXY = (p) => {
                if (Array.isArray(p) && p.length >= 2) return [Number(p[0]), Number(p[1])];
                if (p && typeof p === 'object' && p.x !== undefined && p.y !== undefined) return [Number(p.x), Number(p.y)];
                return null;
            };
            for (const t of entries) {
                if (!t || typeof t !== 'object') continue;
                const event = /event/i.test(String(t.kind ?? t.type ?? ''));
                const name = t.name || t.nick || 'herosa';
                const lvl = t.lvl ?? t.level;
                let list = t.pos ?? t.positions ?? t.localizations ?? t.coords ?? t.spawns;
                if (list && !Array.isArray(list)) list = Object.values(list);
                if (!list) list = [t];
                // pojedyncza para [x,y] zamiast listy par
                if (list.length === 2 && list.every((v) => typeof v === 'number' || /^\d+$/.test(String(v)))) list = [list];
                for (const p of list) {
                    const xy = toXY(p);
                    if (!xy || !Number.isFinite(xy[0]) || !Number.isFinite(xy[1])) continue;
                    const key = `${xy[0]},${xy[1]}`;
                    if (seen.has(key)) continue;
                    seen.add(key);
                    const titan = isTitanSpawn(t, name);
                    out.push({ x: xy[0], y: xy[1], nick: `Resp ${event ? 'eventowy ' : ''}${titan ? 'tytana ' : ''}${name}${lvl ? ` (${lvl} lvl)` : ''}`, kind: event ? 'respEvent' : 'resp', titan });
                }
            }
            return out;
        }

        // resp tytana – po rodzaju z gry, typie wojownika albo nazwie tytana
        const TITAN_NAME_RE = /tytan|titan|orlica|kr[oó]lik|baulus|arcymag|zoons|[łl]owczyni|przyzywacz|magua|tezcatlipoca|barbatos|tanroth/i;
        function isTitanSpawn(t, name) {
            if (/tit|tyt/i.test(String(t.kind ?? t.type ?? ''))) return true;
            const wt = Number(t.wt ?? t.warrior_type);
            if (Number.isFinite(wt) && wt > 99) return true;
            return TITAN_NAME_RE.test(String(name || ''));
        }

        // przejścia szerokie na 2+ kratki gra podaje osobno – łączymy w jedno
        function mergeGateways(list) {
            const groups = [];
            for (const g of list) {
                const grp = groups.find((x) => x.nick === g.nick && x.items.some((i) => Math.abs(i.x - g.x) <= 1 && Math.abs(i.y - g.y) <= 1));
                if (grp) grp.items.push(g);
                else groups.push({ nick: g.nick, items: [g] });
            }
            return groups.map((grp, i) => {
                const xs = grp.items.map((t) => t.x);
                const ys = grp.items.map((t) => t.y);
                return {
                    id: `gw-${i}`, kind: 'gw', nick: grp.nick,
                    x: xs.reduce((a, b) => a + b, 0) / xs.length,
                    y: ys.reduce((a, b) => a + b, 0) / ys.length,
                    tx: grp.items[0].x, ty: grp.items[0].y,
                    spanX: Math.max(...xs) - Math.min(...xs) + 1,
                    spanY: Math.max(...ys) - Math.min(...ys) + 1,
                };
            });
        }

        // gdy panel włączono po starcie gry – próbujemy pobrać stan z silnika
        // przejścia z silnika gry – gdy po F5 pakiet z przejściami (gw2) przyszedł, zanim panel się podłączył
        function gatewaysFromEngine() {
            const E = PAGE.Engine;
            if (!E) return [];
            const out = [];
            const strip = (t) => String(t || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
            const sources = [E.map?.gateways, E.gateways, E.map?.gw, E.map?.gws];
            for (const src of sources) {
                if (!src) continue;
                let list = null;
                try {
                    list = (typeof src.getList === 'function' && src.getList()) ||
                        (typeof src.getAll === 'function' && src.getAll()) ||
                        (typeof src.check === 'function' && src.check()) ||
                        src.list || src.gateways || src.gws || src.d || src;
                } catch (_) { list = null; }
                if (!list || typeof list !== 'object') continue;
                for (const key of Object.keys(list)) {
                    const g = list[key];
                    if (!g || typeof g !== 'object') continue;
                    const d = g.d && typeof g.d === 'object' ? g.d : g;
                    const x = Number(d.x ?? g.rx ?? g.x);
                    const y = Number(d.y ?? g.ry ?? g.y);
                    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
                    const name = strip(d.townname || d.name || g.name || g.townname ||
                        (typeof g.tip === 'string' ? g.tip : '') || (typeof d.tip === 'string' ? d.tip : '')) || 'Przejście';
                    out.push({ id: `gw-e-${key}`, x, y, nick: name, kind: 'gw' });
                }
                if (out.length) break;
            }
            return out;
        }

        // podgląd w konsoli: paGw() – co panel widzi jako przejścia
        PAGE.paGw = () => ({ fromPackets: gws.length, fromEngine: gatewaysFromEngine(), engineMapKeys: Object.keys(PAGE.Engine?.map || {}) });

        let lastGwBootstrap = 0;
        function ensureGateways() {
            if (gws.length || Date.now() - lastGwBootstrap < 2000) return;
            lastGwBootstrap = Date.now();
            const list = gatewaysFromEngine();
            if (list.length) {
                gws = mergeGateways(list);
                sideSig = null;
            }
        }

        function bootstrapFromEngine() {
            const E = PAGE.Engine;
            if (!E) return;
            try { ensureGateways(); } catch (_) {}
            try {
                const d = E.map?.d;
                if (d && (!town || !town.w)) {
                    resetTown({ id: d.id, name: d.name, file: d.file || d.img || '', x: d.x || E.map.size?.x, y: d.y || E.map.size?.y, visibility: d.visibility, backgroundOffset: d.backgroundOffset });
                }
            } catch (_) {}
            try {
                if (!Object.keys(npcs).length && typeof E.npcs?.check === 'function') {
                    const list = E.npcs.check() || {};
                    for (const id in list) {
                        const d = list[id]?.d || list[id];
                        if (d && d.x !== undefined) npcs[String(d.id ?? id)] = { id: String(d.id ?? id), x: d.x, y: d.y, nick: d.nick, type: d.type, wt: d.wt, lvl: d.lvl, grp: d.grp, icon: d.icon };
                    }
                }
            } catch (_) {}
            try {
                if (!Object.keys(others).length && typeof E.others?.check === 'function') {
                    const list = E.others.check() || {};
                    for (const id in list) {
                        const d = list[id]?.d || list[id];
                        if (d && d.x !== undefined) others[String(d.id ?? id)] = Object.assign({ id: String(d.id ?? id) }, d);
                    }
                }
            } catch (_) {}
        }

        // Silnik gry jest źródłem prawdy (z niego korzysta też okno „Gracze na mapie”).
        // Co sekundę zgrywamy z nim naszą listę: dopisujemy/aktualizujemy graczy z silnika
        // i USUWAMY tych, których silnik już nie ma – pakiet z „del” nie zawsze przychodzi
        // (wylogowanie, wyjście poza zasięg widzenia itp.), przez co gracze wisieli w panelu.
        let lastOthersPull = 0;
        function refreshOthersFromEngine(force) {
            const now = Date.now();
            if (!force && now - lastOthersPull < 1000) return;
            lastOthersPull = now;
            try {
                const E = PAGE.Engine;
                if (typeof E?.others?.check !== 'function') return;
                const list = E.others.check();
                if (!list || typeof list !== 'object') return;
                const alive = new Set();
                for (const id in list) {
                    const d = list[id]?.d || list[id];
                    if (!d || d.x === undefined) continue;
                    const key = String(d.id ?? id);
                    alive.add(key);
                    if (others[key]) Object.assign(others[key], d);
                    else others[key] = Object.assign({ id: key }, d);
                }
                for (const k in others) if (!alive.has(k)) delete others[k];
            } catch (_) {}
        }

        function isOtherGone(o) {
            return Boolean(o.del) || o.action === 'DELETE' || o.action === 'delete';
        }

        // ---------- klasyfikacja ----------
        function npcKind(n) {
            if (n.invisible) return null;
            // groby graczy – rozpoznajemy po grafice albo nazwie
            if (/gr[oó]b|grave|tomb|nagrob|\brip\b/i.test(String(n.icon || '')) || /^\s*(gr[oó]b\b|[śs]\.?\s?p\.)/i.test(String(n.nick || ''))) return 'grave';
            const type = Number(n.type);
            const wt = Number(n.wt) || 0;
            if (type === 2 || type === 3) {
                if (wt > 99) return 'titan';
                if (wt >= 90) return 'collosus';
                if (wt > 79) return n.event ? 'herosEvent' : 'heros';
                if (wt > 29) return 'elite3';
                if (wt > 19) return 'elite2';
                if (wt > 9) return 'elite';
                return 'mob';
            }
            if (type === 0 || type === 5 || type === 6) {
                if (wt > 29 && wt < 80) return 'elite3';
                if (wt > 9 && wt < 20) return 'elite';
                if (n.icon && GW_ICONS.some((g) => String(n.icon).includes(g))) return 'gw';
                if (!n.nick || !String(n.nick).trim()) return null;   // dekoracje / obiekty bez nazwy
                return 'npc';
            }
            if (type === 7) return 'item';
            return null;
        }

        // członkowie drużyny – z pakietu „party”, awaryjnie z silnika gry
        const partyIds = new Set();
        net.on('party', (party) => {
            if (!party || typeof party !== 'object') return;
            const members = party.members;
            if (members && typeof members === 'object') {
                partyIds.clear();
                for (const k in members) partyIds.add(String(members[k]?.id ?? k));
            } else if (!Object.keys(party).length) partyIds.clear();
        });
        function inMyParty(id) {
            if (id === undefined || id === null) return false;
            if (partyIds.size) return partyIds.has(String(id));
            try {
                const m = PAGE.Engine?.party?.getMembers?.();
                return Boolean(m && (m[id] || Object.values(m).some((x) => String(x?.id ?? x?.d?.id) === String(id))));
            } catch (_) {
                return false;
            }
        }

        function otherKind(o) {
            if (inMyParty(o.id)) return 'party';
            // gra bywa, że podaje relację tekstem („fr”, „cl”, „en”, „cl-en”…) zamiast liczbą
            const rel = String(o.relation ?? '').toLowerCase();
            if (rel && isNaN(Number(rel))) {
                if (/en/.test(rel)) return 'enemy';
                if (rel === 'cl') return 'clan';
                if (rel === 'fr') return 'friend';
                if (/cl|fr/.test(rel)) return 'ally';
                return 'other';
            }
            switch (Number(o.relation)) {
                case REL.FRIEND: return 'friend';
                case REL.CLAN: return 'clan';
                case REL.CLAN_ALLY:
                case REL.FRACTION_ALLY: return 'ally';
                case REL.ENEMY:
                case REL.CLAN_ENEMY:
                case REL.FRACTION_ENEMY: return 'enemy';
                default: return 'other';
            }
        }

        // ktoś (sojusznik czy obcy) stoi przy respie herosa, a herosa nie widać – może tam być.
        // Gdy sami podejdziemy w zasięg wykrywania, resp wraca do zwykłego wyglądu.
        const SUSPECT_RANGE = 3;
        function suspectSpawn(sp) {
            // respy tytanów nie dostają ostrzeżenia „może tu być heros”
            if (sp.titan) return sp;
            const h = heroPos();
            const myRange = Math.max(1, Number(state.mmSpawnRange) || 10);
            if (h && Math.hypot(sp.x - (h.x ?? h.rx), sp.y - (h.y ?? h.ry)) <= myRange) return sp;
            for (const id in npcs) {
                const n = npcs[id];
                const k = n.x !== undefined ? npcKind(n) : null;
                if ((k === 'heros' || k === 'herosEvent') && Math.hypot(n.x - sp.x, n.y - sp.y) <= 8) return sp;
                // tytan przy respie = to resp tytana – bez ostrzeżenia
                if (k === 'titan' && Math.hypot(n.x - sp.x, n.y - sp.y) <= 8) return sp;
            }
            const near = [];
            for (const id in others) {
                const o = others[id];
                if (o.x === undefined || o.y === undefined) continue;
                if (Math.hypot(Number(o.x) - sp.x, Number(o.y) - sp.y) <= SUSPECT_RANGE) near.push(o.nick || '?');
            }
            if (!near.length) return sp;
            return Object.assign({}, sp, { suspect: near });
        }

        function collectObjects() {
            const list = [];
            for (const g of gws) list.push(g);
            if (state.mmShowSpawns) for (const s of spawns) list.push(suspectSpawn(s));
            for (const id in npcs) {
                const n = npcs[id];
                if (n.x === undefined || n.y === undefined) continue;
                const kind = npcKind(n);
                if (!kind) continue;
                if (kind === 'gw' && gws.some((g) => Math.abs(g.x - n.x) <= 1.5 && Math.abs(g.y - n.y) <= 1.5)) continue;
                if (kind === 'mob' && !state.mmShowMobs) continue;
                if (kind === 'npc' && !state.mmShowNpcs) continue;
                list.push({ id: `n${id}`, x: n.x, y: n.y, nick: n.nick || '', lvl: n.lvl, grp: n.grp, kind, quest: n.quest || '' });
            }
            const nowSec = Date.now() / 1000;
            for (const id in graves) {
                const g = graves[id];
                if (g.expires && nowSec > g.expires) { delete graves[id]; continue; }
                if (list.some((o) => o.kind === 'grave' && Math.abs(o.x - g.x) < 1 && Math.abs(o.y - g.y) < 1)) continue;
                list.push({ id: `g${id}`, x: g.x, y: g.y, nick: g.nick, lvl: g.lvl, kind: 'grave' });
            }
            if (state.mmShowOthers) {
                refreshOthersFromEngine();
                for (const id in others) {
                    const o = others[id];
                    if (o.x === undefined || o.y === undefined) continue;
                    list.push({
                        id: `o${id}`, x: o.x, y: o.y, nick: o.nick || '', lvl: o.lvl, prof: o.prof,
                        clan: typeof o.clan === 'object' ? o.clan?.name : '', kind: otherKind(o), player: true,
                    });
                }
            }
            if (search.temp && Date.now() > search.temp) search = { text: search.text, coords: null };
            if (search.coords) list.push({ id: 'marker', x: search.coords[0], y: search.coords[1], nick: `Koordy ${search.coords[0]},${search.coords[1]}`, kind: 'marker' });
            return list;
        }

        function matchesSearch(obj) {
            if (!search.text || obj.kind === 'marker') return true;
            const q = search.text;
            return `${obj.nick} ${obj.clan || ''} ${TYPE_NAMES[obj.kind] || ''}`.toLowerCase().includes(q);
        }

        // ---------- DOM ----------
        function getStage() {
            return document.querySelector('.game-window-positioner') || null;
        }

        function getCanvasRect() {
            const main = document.querySelector('#GAME_CANVAS');
            if (main) {
                const r = main.getBoundingClientRect();
                if (r.width > 200 && r.height > 200) return r;
            }
            // największy canvas gry (nie mapa podręczna, nie nasza)
            let best = null;
            for (const c of document.querySelectorAll('.game-window-positioner canvas, canvas')) {
                if (c.closest('.handheld-window, .c-window, .pa-mm')) continue;
                const r = c.getBoundingClientRect();
                if (!best || r.width * r.height > best.width * best.height) best = r;
            }
            if (best && best.width > 200 && best.height > 200) return best;
            const stage = getStage();
            if (stage) {
                const r = stage.getBoundingClientRect();
                if (r.width > 200 && r.height > 200) return r;
            }
            return { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
        }

        // ---------- trybik na mapie: kolory elementów ----------
        let cfgOpen = false;
        function renderCfg() {
            const box = el?.querySelector('[data-mm-cfg]');
            if (!box) return;
            const own = state.mmColors || {};
            box.innerHTML = `
              <div class="pa-mm-cfg-title">Kolory na mapie<button type="button" class="pa-mm-gear" data-mm-cfg-act="close" title="Zamknij">✕</button></div>
              ${COLOR_GROUPS.map(([title, items]) => `
                <div class="pa-mm-cfg-sub">${title}</div>
                <div class="pa-mm-cfg-grid">
                  ${items.map(([k, label]) => `<label class="pa-mm-cfg-row${own[k] ? ' pa-mm-cfg-changed' : ''}" title="${label} – kliknij, aby zmienić kolor"><input type="color" data-mm-color="${k}" value="${COLORS[k]}"><span>${label}</span></label>`).join('')}
                </div>`).join('')}
              <div class="pa-mm-cfg-foot">
                <button type="button" data-mm-cfg-act="reset">Domyślne</button>
                <button type="button" data-mm-cfg-act="more">Więcej ustawień</button>
              </div>`;
        }
        function setCfgOpen(open) {
            cfgOpen = Boolean(open) && Boolean(el);
            const box = el?.querySelector('[data-mm-cfg]');
            if (!box) return;
            if (cfgOpen) renderCfg();
            box.classList.toggle('pa-open', cfgOpen);
            el.querySelector('[data-mm-gear]')?.classList.toggle('pa-mm-gear-on', cfgOpen);
        }

        function createEl() {
            if (el) return;
            el = document.createElement('div');
            el.className = 'pa-mm';
            el.innerHTML = `
              <div class="pa-mm-col">
              <div class="pa-mm-head" data-mm-drag title="Przeciągnij, aby przesunąć mapę">
                <span class="pa-mm-grip">⋮⋮</span>
                <span class="pa-mm-brand">Nowa mapa</span>
                <span class="pa-mm-name" data-mm-name></span>
                <button type="button" class="pa-mm-sidetoggle" data-mm-side-toggle title="Schowaj panel z graczami, przejściami i mobami"><svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="1.5" y="2.5" width="13" height="11" rx="2"/><line class="pa-mm-st-col" x1="10" y1="2.8" x2="10" y2="13.2"/><polyline class="pa-mm-st-arrow" points="5.5,6 7.5,8 5.5,10"/></svg></button>
              </div>
              <div class="pa-mm-map" data-mm-map>
                <div class="pa-mm-objects" data-mm-objects></div>
                <div class="pa-mm-view" data-mm-view></div>
                <div class="pa-mm-hero" data-mm-hero></div>
                <div class="pa-mm-coords" data-mm-coords></div>
                <div class="pa-mm-msg" data-mm-msg></div>
              </div>
              <div class="pa-mm-bar">
                <label>Szukaj <input type="text" data-mm-search spellcheck="false" placeholder="Szukaj: nazwa lub x,y"></label>
                <span class="pa-mm-tools">
                <span class="pa-mm-zoom">
                  <button type="button" class="pa-mm-gear" data-mm-zoom="-1" title="Zmniejsz mapę">−</button>
                  <span data-mm-zoom-val></span>
                  <button type="button" class="pa-mm-gear" data-mm-zoom="1" title="Powiększ mapę">+</button>
                </span>
                <button type="button" class="pa-mm-gear" data-mm-gear title="Kolory i ustawienia mapy">⚙</button>
                <button type="button" class="pa-mm-gear pa-mm-close" data-mm-close title="Zamknij (Esc)">✕</button>
                </span>
              </div>
              <div class="pa-mm-cfg" data-mm-cfg></div>
              </div>
              <div class="pa-mm-side" data-mm-side></div>`;
            document.body.appendChild(el);
            el.classList.add('pa-mm-fixed');
            applyColors();

            tip = document.createElement('div');
            tip.className = 'pa-tip';
            document.body.appendChild(tip);

            stopGameInput(el);
            ['keydown', 'keyup', 'keypress'].forEach((type) => {
                el.querySelector('[data-mm-search]').addEventListener(type, (e) => {
                    if (e.key === 'Escape') {
                        e.target.blur();
                        return;
                    }
                    e.stopPropagation();
                });
            });
            el.querySelector('[data-mm-search]').addEventListener('input', (e) => {
                const v = e.target.value.trim();
                const m = v.match(/^(\d+)\s*[,; ]\s*(\d+)$/);
                search = m ? { text: '', coords: [Number(m[1]), Number(m[2])] } : { text: v.toLowerCase(), coords: null };
                renderObjects();
            });
            el.querySelector('[data-mm-gear]').addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                e.currentTarget.blur();
                setCfgOpen(!cfgOpen);
            });
            const cfgEl = el.querySelector('[data-mm-cfg]');
            ['mousedown', 'click', 'dblclick', 'contextmenu', 'wheel'].forEach((type) => cfgEl.addEventListener(type, (e) => e.stopPropagation()));
            cfgEl.addEventListener('input', (e) => {
                const k = e.target.getAttribute?.('data-mm-color');
                if (!k || !HEX_RE.test(e.target.value)) return;
                if (!state.mmColors || typeof state.mmColors !== 'object') state.mmColors = {};
                if (e.target.value.toLowerCase() === DEFAULT_COLORS[k].toLowerCase()) delete state.mmColors[k];
                else state.mmColors[k] = e.target.value.toLowerCase();
                applyColors();
                e.target.closest('.pa-mm-cfg-row')?.classList.toggle('pa-mm-cfg-changed', Boolean(state.mmColors[k]));
                sideSig = null;
                queueRender();
            });
            cfgEl.addEventListener('change', (e) => {
                if (e.target.matches?.('[data-mm-color]')) saveSettings();
            });
            cfgEl.addEventListener('click', (e) => {
                const act = e.target.closest('[data-mm-cfg-act]')?.getAttribute('data-mm-cfg-act');
                if (!act) return;
                if (act === 'close') setCfgOpen(false);
                if (act === 'reset') {
                    state.mmColors = {};
                    saveSettings();
                    applyColors();
                    renderCfg();
                    sideSig = null;
                    queueRender();
                    showToast('Przywrócono domyślne kolory mapy');
                }
                if (act === 'more') {
                    setCfgOpen(false);
                    setMenuOpen(true, 'minimap');
                }
            });
            el.querySelector('[data-mm-close]').addEventListener('click', () => close(true));
            makeWinDraggable(el, el.querySelector('[data-mm-drag]'), (pos) => {
                state.mmPos = pos;
                saveSettings();
            });
            el.querySelectorAll('[data-mm-zoom]').forEach((btn) => btn.addEventListener('click', () => {
                const step = Number(btn.getAttribute('data-mm-zoom')) * 10;
                state.mmSize = Math.max(30, Math.min(100, (Number(state.mmSize) || 90) + step));
                saveSettings();
                buildMap();
                syncUi();
            }));
            const sideEl = el.querySelector('[data-mm-side]');
            sideEl.addEventListener('change', (e) => {
                if (!e.target.matches('[data-mm-avail]')) return;
                state.mmGwAvail = e.target.checked;
                saveSettings();
                sideSig = null;
                hideSideTip();
                renderSide();
            });
            sideEl.addEventListener('mouseover', (e) => {
                const t = e.target.closest('[data-mm-tip-text], [data-mm-tip]');
                if (!t || !sideEl.contains(t)) return hideSideTip();
                if (t !== sideTipEl) showSideTip(t);
            });
            sideEl.addEventListener('mouseleave', hideSideTip);
            sideEl.addEventListener('scroll', hideSideTip, { passive: true });
            el.querySelector('[data-mm-side-toggle]').addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                state.mmSideHidden = !state.mmSideHidden;
                saveSettings();
                e.currentTarget.blur();
                sideSig = null;
                renderSide();
            });
            el.querySelector('[data-mm-side]').addEventListener('contextmenu', (e) => {
                const row = e.target.closest('[data-mm-kind]');
                if (!row || !ALERT_WORD[row.getAttribute('data-mm-kind')]) return;
                e.preventDefault();
                e.stopPropagation();
                const [x, y] = row.getAttribute('data-mm-row').split(',').map(Number);
                copyAlert({ kind: row.getAttribute('data-mm-kind'), nick: row.getAttribute('data-mm-nick'), x, y });
            });
            el.querySelector('[data-mm-side]').addEventListener('click', (e) => {
                const chaseBtn = e.target.closest('[data-mm-chase]');
                if (chaseBtn) {
                    const id = chaseBtn.getAttribute('data-mm-chase');
                    if (chase && chase.id === id) stopChase('Zatrzymano pościg');
                    else startChase(id);
                    sideSig = null;
                    renderSide();
                    return;
                }
                const gwBtn = e.target.closest('[data-mm-gw]');
                if (gwBtn) {
                    const [gx, gy] = gwBtn.getAttribute('data-mm-gw').split(',').map(Number);
                    if (gwWalk && gwWalk.x === gx && gwWalk.y === gy) stopGwWalk('Zatrzymano');
                    else {
                        startGwWalk(gx, gy, gwBtn.getAttribute('data-mm-gw-name') || 'przejście');
                        flashMarker(gx, gy);
                    }
                    sideSig = null;
                    renderSide();
                    return;
                }
                const pRow = e.target.closest('[data-mm-pid]');
                if (pRow && !e.target.closest('button')) {
                    showPlayerEq(pRow.getAttribute('data-mm-pid'));
                    return;
                }
                const btn = e.target.closest('[data-mm-approach]');
                const row = e.target.closest('[data-mm-row]');
                if (btn) {
                    const [x, y] = btn.getAttribute('data-mm-approach').split(',').map(Number);
                    approach(x, y);
                } else if (row) {
                    const [x, y] = row.getAttribute('data-mm-row').split(',').map(Number);
                    // krótkie podświetlenie miejsca (4 s); drugie kliknięcie tego samego wiersza wyłącza
                    const same = search.temp && search.coords && search.coords[0] === x && search.coords[1] === y;
                    search = same ? { text: search.text, coords: null } : { text: search.text, coords: [x, y], temp: Date.now() + 4000 };
                    clearTimeout(markerTimer);
                    if (!same) markerTimer = setTimeout(renderObjects, 4100);
                    renderObjects();
                }
            });

            const map = el.querySelector('[data-mm-map]');
            map.addEventListener('mousemove', onHover);
            map.addEventListener('mouseleave', () => {
                hoverTile = null;
                tip.style.display = 'none';
                updateCoords();
            });
            map.addEventListener('click', (e) => {
                const t = clickTarget(e);
                if (!t) return;
                if (chase) stopChase('Pościg przerwany');
                if (gwWalk) stopGwWalk('Przerwano drogę do przejścia');
                goTo(t.x, t.y);
            });
            // PPM na herosie / tytanie / kolosie – kopiuj komunikat do schowka
            map.addEventListener('contextmenu', (e) => {
                const t = tileFromEvent(e);
                if (!t) return;
                let best = null;
                for (const o of collectObjects()) {
                    if (!ALERT_WORD[o.kind]) continue;
                    const d = Math.hypot(o.x - t.x, o.y - t.y);
                    if (d <= 2 && (!best || d < best.d)) best = { o, d };
                }
                if (!best) return;
                e.preventDefault();
                e.stopPropagation();
                copyAlert(best.o);
            });
        }

        // ---------- kopiowanie komunikatu o herosie ----------
        const ALERT_WORD = { heros: 'Heros', herosEvent: 'Heros', titan: 'Tytan', collosus: 'Kolos' };

        function alertText(o) {
            const lvl = PAGE.Engine?.hero?.d?.lvl ?? PAGE.hero?.lvl ?? '';
            const nick = String(o.nick || '?').replace(/\s+/g, ' ').trim();
            return `${ALERT_WORD[o.kind] || 'Heros'}! ${nick} na mapie ${town?.name || '?'} (${o.x},${o.y}), mój poziom - ${lvl}`;
        }

        async function copyAlert(o) {
            const text = alertText(o);
            let ok = false;
            try {
                await navigator.clipboard.writeText(text);
                ok = true;
            } catch (_) {
                try {
                    const ta = document.createElement('textarea');
                    ta.value = text;
                    ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
                    document.body.appendChild(ta);
                    ta.select();
                    ok = document.execCommand('copy');
                    ta.remove();
                } catch (_) {}
            }
            showToast(ok ? `Skopiowano: ${text}` : 'Nie udało się skopiować do schowka');
        }

        function tileFromEvent(e) {
            if (!scale) return null;
            const r = el.querySelector('[data-mm-map]').getBoundingClientRect();
            const x = Math.floor((e.clientX - r.left) / scale);
            const y = Math.floor((e.clientY - r.top) / scale);
            if (x < 0 || y < 0 || x >= mapW || y >= mapH) return null;
            return { x, y };
        }

        function goTo(x, y) {
            try {
                if (PAGE.Engine?.hero?.autoGoTo) {
                    PAGE.Engine.hero.autoGoTo({ x, y });
                    return;
                }
                if (PAGE.hero?.searchPath) {
                    PAGE.hero.mx = x;
                    PAGE.hero.my = y;
                    PAGE.hero.searchPath(x, y);
                }
            } catch (error) {
                console.warn('[darksad-addon] Nowa mapa goTo', error);
            }
        }

        function onHover(e) {
            const t = tileFromEvent(e);
            hoverTile = t;
            updateCoords();
            if (!t) {
                tip.style.display = 'none';
                return;
            }
            const hits = hitObjects(e, Math.max(10, dotSize() / 2 + 8), 9);
            if (!hits.length) {
                tip.style.display = 'none';
                return;
            }
            hits.sort((a, b) => a.d - b.d || (LAYERS[b.o.kind] || 0) - (LAYERS[a.o.kind] || 0));
            tip.innerHTML = hits.slice(0, 6).map(({ o }) => {
                const type = o.player ? (o.clan ? escapeHtmlPa(o.clan) : 'bez klanu') : (o.titan ? 'resp tytana' : (TYPE_NAMES[o.kind] || ''));
                const lvl = o.lvl ? ` · ${o.lvl}${o.prof || ''} lvl` : '';
                const grp = o.grp ? ' · grupa' : '';
                const sus = o.suspect ? `<br><span style="color:#ffd23f;font-weight:700">⚠ Może tu być heros!</span><br><span style="color:var(--pa-muted)">Przy respie stoi: ${o.suspect.map(escapeHtmlPa).join(', ')}</span>` : '';
                return `<div><b style="color:${o.suspect ? (o.kind === 'respEvent' ? COLORS.herosEvent : COLORS.heros) : (COLORS[o.kind] || '#fff')}">●</b> <b>${escapeHtmlPa(o.nick)}</b><br><span style="color:var(--pa-muted)">${type}${lvl}${grp} · (${Math.round(o.tx ?? o.x)},${Math.round(o.ty ?? o.y)})</span>${sus}</div>`;
            }).join('<div style="height:4px"></div>');
            tip.style.display = 'block';
            const x = Math.min(window.innerWidth - tip.offsetWidth - 8, e.clientX + 14);
            const y = Math.min(window.innerHeight - tip.offsetHeight - 8, e.clientY + 14);
            tip.style.left = `${Math.max(4, x)}px`;
            tip.style.top = `${Math.max(4, y)}px`;
        }

        // obiekty pod kursorem: liczymy odległość i od pozycji z danych gry, i od kropki
        // na ekranie (kropki graczy płynnie dojeżdżają, więc przez chwilę są „za” pozycją)
        function hitObjects(e, reach, pad) {
            const r = el.querySelector('[data-mm-map]').getBoundingClientRect();
            const px = e.clientX - r.left;
            const py = e.clientY - r.top;
            const hits = [];
            for (const o of collectObjects()) {
                if (!matchesSearch(o)) continue;
                let d = Math.hypot((o.x + 0.5) * scale - px, (o.y + 0.5) * scale - py);
                if (d > reach) d = Infinity;
                const dot = objEls.get(o.id || `${o.kind}-${o.x}-${o.y}`);
                if (dot) {
                    const b = dot.getBoundingClientRect();
                    const dx = Math.max(b.left - e.clientX, 0, e.clientX - b.right);
                    const dy = Math.max(b.top - e.clientY, 0, e.clientY - b.bottom);
                    const dd = Math.hypot(dx, dy);
                    if (dd <= pad) d = Math.min(d, dd);
                }
                if (Number.isFinite(d)) hits.push({ o, d });
            }
            return hits;
        }

        // kliknięcie: jeśli kursor jest przy obiekcie – idź do niego
        function clickTarget(e) {
            const t = tileFromEvent(e);
            if (!t) return null;
            let best = null;
            for (const { o, d } of hitObjects(e, Math.max(8, dotSize() / 2 + 5), 6)) {
                if (o.kind === 'marker') continue;
                if (!best || d < best.d) best = { d, x: Math.round(o.tx ?? o.x), y: Math.round(o.ty ?? o.y) };
            }
            return best ? { x: best.x, y: best.y } : t;
        }

        function heroPos() {
            const h = PAGE.Engine?.hero;
            if (h) {
                return {
                    x: h.d?.x ?? h.x, y: h.d?.y ?? h.y,
                    rx: Number.isFinite(h.rx) ? h.rx : h.d?.x, ry: Number.isFinite(h.ry) ? h.ry : h.d?.y,
                };
            }
            const o = PAGE.hero;
            return o ? { x: o.x, y: o.y, rx: o.x, ry: o.y } : null;
        }

        function updateCoords() {
            if (!el) return;
            const c = el.querySelector('[data-mm-coords]');
            const h = heroPos();
            if (hoverTile) c.textContent = `(${hoverTile.x},${hoverTile.y})`;
            else c.textContent = h ? `(${h.x},${h.y})` : '';
        }

        function mapOffsetFromEngine() {
            try {
                const m = PAGE.Engine?.map;
                const o = m?.d?.backgroundOffset || m?.backgroundOffset;
                if (o && (o.x !== undefined || o.y !== undefined)) return { x: Number(o.x) || 0, y: Number(o.y) || 0 };
            } catch (_) {}
            return null;
        }

        function mapImageUrl() {
            try {
                const img = PAGE.Engine?.map?.img;
                if (img && img.src && town && (!town.file || img.src.includes(town.file))) return img.src;
            } catch (_) {}
            if (!town || !town.file) return '';
            if (/^https?:/.test(town.file)) return town.file;
            const cfg = PAGE.CFG || {};
            const base = cfg.a_mpath || cfg.mpath || '/obrazki/miasta/';
            return base + town.file;
        }

        function buildMap() {
            if (!el) return;
            if (!town || !town.w) bootstrapFromEngine();
            const msg = el.querySelector('[data-mm-msg]');
            const map = el.querySelector('[data-mm-map]');
            if (!town || !town.w || !town.h) {
                msg.textContent = 'Brak danych mapy – przejdź na inną mapę albo odśwież grę (F5).';
                msg.style.display = 'block';
                map.style.width = '300px';
                map.style.height = '120px';
                scale = 0;
                return;
            }
            msg.style.display = 'none';
            mapW = town.w;
            mapH = town.h;
            // rozmiar zależy tylko od okna przeglądarki i ustawienia (100% = cała wysokość ekranu)
            const pct = Math.max(30, Math.min(100, Number(state.mmSize) || 90)) / 100;
            const availW = Math.max(200, window.innerWidth - 300);
            const availH = Math.max(150, window.innerHeight - 130);
            const fit = Math.min(availW / mapW, availH / mapH) * pct;
            // mapa zawsze skaluje się zgodnie z ustawionym % (bez sztucznego minimum szerokości –
            // wcześniej małe mapy przestawały się zmniejszać poniżej ok. 430 px)
            let w = Math.max(120, Math.floor(mapW * fit));
            scale = w / mapW;
            w = Math.round(scale * mapW);
            const h = Math.round(scale * mapH);
            map.style.width = `${w}px`;
            const col = el.querySelector('.pa-mm-col');
            // okno = szerokość mapy + ramka, ale nie węższe niż pasek z wyszukiwarką i zoomem
            const MIN_COL = 300;
            if (col) col.style.width = `${Math.max(w + 14, MIN_COL)}px`;
            map.style.marginLeft = map.style.marginRight = w + 14 < MIN_COL ? 'auto' : '';
            map.style.height = `${h}px`;

            const url = mapImageUrl();
            map.style.backgroundImage = url ? `url("${url}")` : '';
            // obraz mapy bywa większy niż sama mapa (margines + backgroundOffset) – nie rozciągamy go
            map.style.backgroundSize = '100% 100%';
            map.style.backgroundPosition = '0 0';
            if (url) {
                const img = new Image();
                const buildScale = scale;
                img.onload = () => {
                    if (scale !== buildScale) return;
                    const k = scale / 32;
                    const tilesW = img.naturalWidth / 32;
                    const tilesH = img.naturalHeight / 32;
                    let off = town.offset || mapOffsetFromEngine();
                    if (!off && (tilesW > mapW + 0.5 || tilesH > mapH + 0.5)) {
                        off = { x: Math.max(0, (tilesW - mapW) / 2), y: Math.max(0, (tilesH - mapH) / 2) };
                    }
                    if (!off && Math.abs(tilesW - mapW) < 0.5 && Math.abs(tilesH - mapH) < 0.5) return;
                    off = off || { x: 0, y: 0 };
                    map.style.backgroundSize = `${img.naturalWidth * k}px ${img.naturalHeight * k}px`;
                    map.style.backgroundPosition = `${-off.x * 32 * k}px ${-off.y * 32 * k}px`;
                };
                img.src = url;
            }
            clearObjects();
            el.querySelector('[data-mm-zoom-val]').textContent = `${Math.round(pct * 100)}%`;
            el.querySelector('[data-mm-name]').textContent = town.name || '';
            el.style.opacity = String(state.mmOpacity / 100);
            sideSig = null;
            renderObjects();
            position();
            tick();
        }

        function position() {
            if (!el) return;
            const col = el.querySelector('.pa-mm-col');
            const w = col ? col.offsetWidth : el.offsetWidth;
            const h = col ? col.offsetHeight : el.offsetHeight;
            let left;
            let top;
            if (state.mmPos) {
                left = state.mmPos.left;
                top = state.mmPos.top;
            } else {
                // domyślnie: mapa na środku, lekko w lewo – miejsce na listę po prawej
                left = (window.innerWidth - w) / 2 - 120;
                top = (window.innerHeight - h) / 2;
            }
            left = Math.max(4, Math.min(window.innerWidth - 80, left));
            top = Math.max(4, Math.min(window.innerHeight - 60, top));
            el.style.left = `${Math.round(left)}px`;
            el.style.top = `${Math.round(top)}px`;
            el.style.right = 'auto';
            el.style.bottom = 'auto';
        }

        function resetPosition() {
            state.mmPos = null;
            saveSettings();
            position();
        }

        function dotSize() {
            // kropka = jedna kratka mapy (na małych mapach kratka jest duża, więc kropka też);
            // na dużych mapach minimum 7 px, żeby było ją widać
            return Math.max(7, Math.round(scale));
        }

        const IMPORTANT = { titan: 1, collosus: 2, herosEvent: 3, heros: 4, elite3: 5, elite2: 6 };
        const PULSE = { titan: 1, collosus: 1, heros: 1, herosEvent: 1, elite3: 1 };
        let sideSig = null;
        let lastSideHeroTile = '';
        let sideData = { list: [], players: [], gates: [] };
        let sideTip = null;
        let sideTipEl = null;

        function approach(x, y) {
            const h = heroPos();
            let tx = x;
            let ty = y;
            if (h) {
                const dx = Math.sign(h.x - x);
                const dy = Math.sign(h.y - y);
                tx = x + (dx || (dy ? 0 : 1));
                ty = y + dy;
            } else {
                tx = x + 1;
            }
            tx = Math.max(0, Math.min(mapW - 1, tx));
            ty = Math.max(0, Math.min(mapH - 1, ty));
            goTo(tx, ty);
            showToast(`Podchodzę do (${x},${y})`);
        }

        // ---------- gracze / pościg ----------
        function getPlayers() {
            refreshOthersFromEngine();
            const h = heroPos();
            const out = [];
            for (const id in others) {
                const o = others[id];
                if (o.x === undefined || o.y === undefined) continue;
                const kind = otherKind(o);
                const dist = h ? Math.hypot(o.x - h.x, o.y - h.y) : 999;
                const clan = typeof o.clan === 'object' && o.clan ? (o.clan.name || '') : (typeof o.clan === 'string' ? o.clan : '');
                out.push({ id: String(id), nick: o.nick || '?', x: Number(o.x), y: Number(o.y), lvl: o.lvl, prof: o.prof || '', clan, kind, dist, hostile: kind === 'enemy' || kind === 'other' });
            }
            return out.sort((a, b) => a.dist - b.dist);
        }

        function playerPos(id) {
            const o = others[id];
            if (o && o.x !== undefined) return { x: Number(o.x), y: Number(o.y), nick: o.nick };
            try {
                const d = PAGE.Engine?.others?.getById?.(id)?.d;
                if (d && d.x !== undefined) return { x: Number(d.x), y: Number(d.y), nick: d.nick };
            } catch (_) {}
            return null;
        }

        // podgląd ekwipunku gracza (jak „Pokaż ekwipunek” z menu gracza w grze)
        function showPlayerEq(id) {
            const E = PAGE.Engine;
            let d = null;
            try { d = E?.others?.getById?.(id)?.d || null; } catch (_) {}
            const o = others[id] || {};
            const data = Object.assign({ id: Number(id) || id, nick: o.nick, lvl: o.lvl, prof: o.prof }, d || {});
            try {
                if (E?.showEqManager?.getEqData) {
                    E.showEqManager.getEqData(data);
                    return;
                }
            } catch (err) {
                console.warn('[panel] showEqManager.getEqData', err);
            }
            showToast('Nie udało się otworzyć ekwipunku gracza');
        }

        let chase = null;
        let chaseTimer = null;

        function startChase(id) {
            const p = playerPos(id);
            if (!p) {
                showToast('Nie widzę tego gracza na mapie');
                return;
            }
            if (gwWalk) stopGwWalk();
            chase = { id, nick: p.nick || '?', target: '', lastCmd: 0, lastAttack: 0, attacks: 0, mapId: town?.id };
            clearInterval(chaseTimer);
            chaseTimer = setInterval(chaseStep, 50);
            chaseStep();
            showToast(state.mmChaseAttack ? `Gonię i atakuję: ${chase.nick}` : `Gonię: ${chase.nick}`);
        }

        function stopChase(msg) {
            if (!chase) return;
            chase = null;
            clearInterval(chaseTimer);
            chaseTimer = null;
            if (msg) showToast(msg);
            sideSig = null;
            if (isOpen) renderSide();
        }

        function chaseStep() {
            if (!chase) return;
            if (town && chase.mapId !== undefined && String(town.id) !== String(chase.mapId)) {
                stopChase('Pościg przerwany – zmiana mapy');
                return;
            }
            const p = playerPos(chase.id);
            if (!p) {
                stopChase(`${chase.nick} zniknął z mapy – koniec pościgu`);
                return;
            }
            const h = heroPos();
            if (!h) return;
            // już stoimy obok – atakujemy (albo czekamy)
            if (Math.max(Math.abs(h.x - p.x), Math.abs(h.y - p.y)) <= 1) {
                chase.target = '';
                if (state.mmChaseAttack) {
                    const t = Date.now();
                    // losowy odstęp 1–1,5 s między próbami ataku
                    if (t - chase.lastAttack >= (chase.attackDelay || 0)) {
                        chase.lastAttack = t;
                        chase.attackDelay = 1000 + Math.random() * 500;
                        net.send(`fight&a=attack&id=${chase.id}`);
                    }
                }
                return;
            }
            const key = `${p.x},${p.y}`;
            const now = Date.now();
            if (key === chase.target && now - chase.lastCmd < 1500) return;
            chase.target = key;
            chase.lastCmd = now;
            const dx = Math.sign(h.x - p.x);
            const dy = Math.sign(h.y - p.y);
            const tx = Math.max(0, Math.min((mapW || 999) - 1, p.x + (dx || (dy ? 0 : 1))));
            const ty = Math.max(0, Math.min((mapH || 999) - 1, p.y + dy));
            goTo(tx, ty);
        }

        // ---------- przejścia: dojdź i przejdź ----------
        let gwWalk = null;
        let gwTimer = null;

        // ---------- kolizje mapy (pakiet „cl”) i osiągalność ----------
        let colStr = '';
        let colMapKey = '';
        let reachCache = { key: '', set: null };

        function decodeCollisions(enc) {
            const out = [];
            for (let i = 0; i < enc.length; i++) {
                let c = enc.charCodeAt(i);
                if (c > 95 && c < 123) {
                    for (let k = 95; k < c; k++) out.push('000000');
                } else {
                    c -= 32;
                    let b = '';
                    for (let k = 0; k < 6; k++) b += (c & (1 << k)) ? '1' : '0';
                    out.push(b);
                }
            }
            return out.join('');
        }

        net.on('cl', (cl) => {
            if (typeof cl !== 'string') return;
            colStr = decodeCollisions(cl);
            colMapKey = town ? String(town.id) : '';
            reachCache.key = '';
            sideSig = null;
        });

        // zwraca funkcję (x,y) => true gdy kratka zablokowana; null gdy brak danych
        function collisionFn() {
            const w = town?.w || Number(PAGE.Engine?.map?.size?.x) || 0;
            const h = town?.h || Number(PAGE.Engine?.map?.size?.y) || 0;
            if (!w || !h) return null;
            if (colStr && colStr.length >= w * h && (!town || !colMapKey || colMapKey === String(town.id))) {
                return (x, y) => colStr[x + y * w] === '1';
            }
            try {
                const col = PAGE.Engine?.map?.col;
                if (col && typeof col.check === 'function') return (x, y) => Boolean(col.check(x, y));
                const str = typeof col === 'string' ? col : (typeof col?.c === 'string' ? col.c : '');
                if (str && str.length >= w * h) return (x, y) => str[x + y * w] === '1';
            } catch (_) {}
            try {
                const old = PAGE.map?.col;
                if (typeof old === 'string' && old.length >= w * h) return (x, y) => old[x + y * w] === '1';
            } catch (_) {}
            return null;
        }

        // kratki osiągalne pieszo z pozycji postaci (BFS, ruch w 4 kierunkach)
        function reachableSet() {
            const h = heroPos();
            const w = town?.w || Number(PAGE.Engine?.map?.size?.x) || 0;
            const hh = town?.h || Number(PAGE.Engine?.map?.size?.y) || 0;
            if (!h || !w || !hh) return null;
            const isCol = collisionFn();
            if (!isCol) return null;
            const sx = Math.round(Number(h.x));
            const sy = Math.round(Number(h.y));
            // w trakcie ładowania / teleportu pozycja bywa pusta (NaN) albo z poprzedniej mapy –
            // wtedy BFS kręciłby się w nieskończoność i zawieszał przeglądarkę
            if (!Number.isInteger(sx) || !Number.isInteger(sy) || sx < 0 || sy < 0 || sx >= w || sy >= hh) return null;
            const key = `${town?.id}|${sx},${sy}|${colStr.length}`;
            if (reachCache.key === key) return reachCache.set;
            const seen = new Uint8Array(w * hh);
            const q = [sx + sy * w];
            seen[q[0]] = 1;
            const limit = w * hh;
            for (let qi = 0; qi < q.length && qi <= limit; qi++) {
                const i = q[qi];
                const x = i % w;
                const y = (i - x) / w;
                const nb = [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]];
                for (const [nx, ny] of nb) {
                    if (nx < 0 || ny < 0 || nx >= w || ny >= hh) continue;
                    const ni = nx + ny * w;
                    if (seen[ni]) continue;
                    if (isCol(nx, ny)) {
                        seen[ni] = 2;         // ściana sąsiadująca z dostępnym terenem (np. przejście w ścianie)
                        continue;
                    }
                    seen[ni] = 1;
                    q.push(ni);
                }
            }
            reachCache = { key, set: { seen, w } };
            return reachCache.set;
        }

        function gateReachable(g, reach) {
            if (!reach) return true;
            const { seen, w } = reach;
            const at = (x, y) => (x >= 0 && y >= 0 && x < w ? seen[x + y * w] : 0);
            return at(g.x, g.y) > 0;
        }

        function getGateways() {
            const h = heroPos();
            return gws.map((g) => {
                const x = Number(g.tx ?? g.x);
                const y = Number(g.ty ?? g.y);
                return { id: g.id, nick: g.nick || 'Przejście', x, y, dist: h ? Math.hypot(x - h.x, y - h.y) : 999 };
            }).sort((a, b) => String(a.nick).localeCompare(String(b.nick), 'pl', { sensitivity: 'base', numeric: true }) || a.x - b.x || a.y - b.y);
        }

        function startGwWalk(x, y, nick) {
            stopChase();
            gwWalk = { x, y, nick, mapId: town?.id, engineMapId: engineMapId(), start: Date.now(), lastCmd: 0, walkSent: 0, tries: 0, onTileSince: 0 };
            clearInterval(gwTimer);
            gwTimer = setInterval(gwStep, 200);
            gwStep();
            showToast(`Idę do przejścia: ${nick}`);
        }

        function stopGwWalk(msg) {
            if (!gwWalk) return;
            gwWalk = null;
            clearInterval(gwTimer);
            gwTimer = null;
            if (msg) showToast(msg);
            sideSig = null;
            if (isOpen) renderSide();
        }

        function engineMapId() {
            try { return String(PAGE.Engine?.map?.d?.id ?? PAGE.map?.id ?? ''); } catch (_) { return ''; }
        }

        function gwStep() {
            if (!gwWalk) return;
            const emid = engineMapId();
            if ((town && gwWalk.mapId !== undefined && String(town.id) !== String(gwWalk.mapId)) ||
                (gwWalk.engineMapId && emid && emid !== gwWalk.engineMapId)) {
                stopGwWalk(`Przejście: ${town.name || 'nowa mapa'}`);
                return;
            }
            const now = Date.now();
            if (now - gwWalk.start > 90000) {
                stopGwWalk('Nie udało się dojść do przejścia');
                return;
            }
            const h = heroPos();
            if (!h) return;
            if (Number(h.x) === gwWalk.x && Number(h.y) === gwWalk.y) {
                // gra zwykle przenosi sama po wejściu na przejście – „walk” wysyłamy tylko awaryjnie,
                // gdy po 3 s dalej stoimy na tej samej mapie (inaczej postać wracała przez przejście z powrotem)
                if (!gwWalk.onTileSince) gwWalk.onTileSince = now;
                if (now - gwWalk.onTileSince < 3000) return;
                if (now - gwWalk.walkSent > 3000) {
                    if (gwWalk.tries >= 3) {
                        stopGwWalk('Stoję na przejściu, ale gra nie przenosi (może wymaga klucza lub poziomu)');
                        return;
                    }
                    gwWalk.walkSent = now;
                    gwWalk.tries++;
                    net.send('walk');
                }
                return;
            }
            gwWalk.onTileSince = 0;
            if (now - gwWalk.lastCmd > 2500) {
                gwWalk.lastCmd = now;
                goTo(gwWalk.x, gwWalk.y);
            }
        }

        // gracz sam rusza postacią (klawisze ruchu albo klik na mapie gry) – przerywamy automat
        const MOVE_KEYS = new Set(['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd']);
        function manualMove() {
            if (chase) stopChase('Pościg przerwany – ruszyłeś postacią');
            if (gwWalk) stopGwWalk('Przerwano drogę do przejścia – ruszyłeś postacią');
        }
        document.addEventListener('keydown', (e) => {
            if (!chase && !gwWalk) return;
            if (!MOVE_KEYS.has(String(e.key || '').toLowerCase())) return;
            const t = e.target;
            if (t && (t.isContentEditable || /^(input|textarea|select)$/i.test(t.tagName || ''))) return;
            manualMove();
        }, true);
        document.addEventListener('mousedown', (e) => {
            if (!chase && !gwWalk) return;
            if (e.button !== 0 && e.button !== 2) return;
            const t = e.target;
            if (!t || t.tagName !== 'CANVAS') return;
            if (t.closest('.pa-mm, .c-window, .border-window, [id^="darksad"]')) return;
            manualMove();
        }, true);

        // walka się zaczęła – koniec pościgu
        net.on('f', (f) => {
            if (chase && f && String(f.init) === '1' && !f.close) stopChase(`Walka z ${chase.nick}!`);
            if (gwWalk && f && String(f.init) === '1' && !f.close) stopGwWalk('Walka – przerwano drogę do przejścia');
        });

        function sidePlayerTitle(p) {
            return `${p.nick}${p.lvl ? ` (${p.lvl}${p.prof})` : ''} · ${p.kind === 'enemy' ? 'wróg · ' : ''}${p.clan || 'bez klanu'} · ${Math.round(p.dist)} kratek · (${p.x},${p.y})\nKliknij, aby zaznaczyć na mapie`;
        }

        // aktualizuje tylko odległości / współrzędne w istniejących wierszach
        function updateSidePositions(side, list, players, gates = []) {
            const rows = side.querySelectorAll('.pa-mm-row');
            if (rows.length !== list.length + players.length + gates.length) {
                sideSig = null;
                return;
            }
            list.forEach((o, i) => {
                const row = rows[i];
                const pos = `${o.x},${o.y}`;
                if (row.getAttribute('data-mm-row') === pos) return;
                row.setAttribute('data-mm-row', pos);
                const btn = row.querySelector('[data-mm-approach]');
                if (btn) btn.setAttribute('data-mm-approach', pos);
                const small = row.querySelector('.pa-mm-row-text small');
                if (small) small.textContent = `${TYPE_NAMES[o.kind]}${o.lvl ? ` · ${o.lvl} lvl` : ''}${o.grp ? ' · grp' : ''} · (${o.x},${o.y})`;
            });
            players.forEach((p, i) => {
                const row = rows[list.length + i];
                const pos = `${p.x},${p.y}`;
                const dist = String(Math.round(p.dist));
                if (row.getAttribute('data-mm-row') === pos && row.dataset.mmDist === dist) return;
                row.setAttribute('data-mm-row', pos);
                row.dataset.mmDist = dist;
                const d = row.querySelector('[data-mm-dist]');
                if (d) d.textContent = `${dist} kr.`;
                const xy = row.querySelector('.pa-mm-xy');
                if (xy) xy.textContent = ` · (${p.x},${p.y})`;
            });
            gates.forEach((g, i) => {
                const row = rows[list.length + players.length + i];
                const dist = String(Math.round(g.dist));
                if (row.dataset.mmDist === dist) return;
                row.dataset.mmDist = dist;
                const d = row.querySelector('[data-mm-dist]');
                if (d) d.textContent = `${dist} kr.`;
            });
        }

        // ---------- natychmiastowe, ładne tipy w panelu bocznym ----------
        const PROF_FULL = { w: 'Wojownik', p: 'Paladyn', b: 'Tancerz ostrzy', m: 'Mag', t: 'Tropiciel', h: 'Łowca' };
        const REL_TAG = {
            enemy: ['Wróg', 'pa-st-bad'], friend: ['Przyjaciel', 'pa-st-good'], clan: ['Klan', 'pa-st-good'], party: ['Drużyna', 'pa-st-acc'],
            ally: ['Sojusznik', 'pa-st-good'], other: ['Neutralny', ''],
        };
        const kbd = (k, t) => `<div><kbd>${k}</kbd>${t}</div>`;
        const distTxt = (d) => {
            const n = Math.round(d);
            if (!(n < 999)) return '?';
            return `${n} ${n === 1 ? 'kratka' : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)) ? 'kratki' : 'kratek'}`;
        };

        function sideTipHtml(key) {
            const [t, idx] = key.split(':');
            const e = escapeHtmlPa;
            if (t === 'g') {
                const g = sideData.gates[Number(idx)];
                if (!g) return '';
                const on = gwWalk && gwWalk.x === g.x && gwWalk.y === g.y;
                return `<div class="pa-st-head" style="--st-c:${COLORS.gw}"><span class="pa-st-dot"></span><span class="pa-st-name">${e(g.nick)}</span></div>
                  <div class="pa-st-tags"><span class="pa-st-tag">Przejście</span>${on ? '<span class="pa-st-tag pa-st-acc">Idziesz tutaj</span>' : ''}</div>
                  <div class="pa-st-grid"><span>Odległość</span><b>${distTxt(g.dist)}</b><span>Pozycja</span><b>${g.x}, ${g.y}</b></div>
                  <div class="pa-st-hint">${kbd('LPM', 'zaznacz na mapie')}${kbd('Przejdź', on ? 'zatrzymaj drogę' : 'dojdź i przejdź dalej')}</div>`;
            }
            if (t === 'p') {
                const p = sideData.players[Number(idx)];
                if (!p) return '';
                const on = chase && chase.id === p.id;
                const rel = REL_TAG[p.kind] || ['', ''];
                const c = COLORS[p.kind] || COLORS.other;
                return `<div class="pa-st-head" style="--st-c:${c}"><span class="pa-st-dot"></span><span class="pa-st-name">${e(p.nick)}</span></div>
                  <div class="pa-st-tags">${rel[0] ? `<span class="pa-st-tag ${rel[1]}">${rel[0]}</span>` : ''}${on ? '<span class="pa-st-tag pa-st-acc">Gonisz</span>' : ''}</div>
                  <div class="pa-st-grid">${p.lvl ? `<span>Poziom</span><b>${p.lvl}</b>` : ''}${p.prof ? `<span>Profesja</span><b>${PROF_FULL[p.prof] || e(p.prof)}</b>` : ''}<span>Klan</span><b>${p.clan ? e(p.clan) : '—'}</b><span>Odległość</span><b>${distTxt(p.dist)}</b><span>Pozycja</span><b>${p.x}, ${p.y}</b></div>
                  <div class="pa-st-hint">${kbd('LPM', 'pokaż ekwipunek')}${kbd('Goń', on ? 'zatrzymaj pościg' : (state.mmChaseAttack ? 'biegnij i zaatakuj' : 'biegnij za graczem'))}</div>`;
            }
            if (t === 'o') {
                const o = sideData.list[Number(idx)];
                if (!o) return '';
                const h = heroPos();
                const d = h ? Math.hypot(o.x - h.x, o.y - h.y) : 999;
                return `<div class="pa-st-head" style="--st-c:${COLORS[o.kind] || '#fff'}"><span class="pa-st-dot"></span><span class="pa-st-name">${e(o.nick)}</span></div>
                  <div class="pa-st-tags"><span class="pa-st-tag pa-st-acc">${e(TYPE_NAMES[o.kind] || o.kind)}</span>${o.grp ? '<span class="pa-st-tag">Grupa</span>' : ''}</div>
                  <div class="pa-st-grid">${o.lvl ? `<span>Poziom</span><b>${o.lvl}</b>` : ''}<span>Odległość</span><b>${distTxt(d)}</b><span>Pozycja</span><b>${o.x}, ${o.y}</b></div>
                  <div class="pa-st-hint">${kbd('LPM', 'zaznacz na mapie')}${kbd('Podejdź', 'idź do celu')}${ALERT_WORD[o.kind] ? kbd('PPM', 'skopiuj komunikat') : ''}</div>`;
            }
            return '';
        }

        function placeSideTip() {
            if (!sideTip || !sideTipEl || !sideTipEl.isConnected) return hideSideTip();
            const r = sideTipEl.getBoundingClientRect();
            const w = sideTip.offsetWidth;
            const hgt = sideTip.offsetHeight;
            let left = r.right + 10;
            const flip = left + w > window.innerWidth - 6;
            if (flip) left = r.left - w - 10;
            sideTip.classList.toggle('pa-left', flip);
            const top = Math.max(6, Math.min(window.innerHeight - hgt - 6, r.top + r.height / 2 - hgt / 2));
            sideTip.style.left = `${Math.max(6, left)}px`;
            sideTip.style.top = `${top}px`;
        }

        function showSideTip(target) {
            if (!sideTip) {
                sideTip = document.createElement('div');
                sideTip.className = 'pa-tip pa-mm-stip';
                document.body.appendChild(sideTip);
            }
            const html = target.hasAttribute('data-mm-tip-text')
                ? `<div class="pa-st-simple">${escapeHtmlPa(target.getAttribute('data-mm-tip-text'))}</div>`
                : sideTipHtml(target.getAttribute('data-mm-tip'));
            if (!html) return hideSideTip();
            const fresh = sideTipEl !== target;
            sideTipEl = target;
            sideTip.innerHTML = html;
            sideTip.style.display = 'block';
            placeSideTip();
            if (fresh) {
                sideTip.classList.remove('pa-show');
                void sideTip.offsetWidth;
            }
            sideTip.classList.add('pa-show');
        }

        function hideSideTip() {
            sideTipEl = null;
            if (!sideTip) return;
            sideTip.classList.remove('pa-show');
            sideTip.style.display = 'none';
        }

        function refreshSideTip() {
            if (sideTipEl && sideTipEl.isConnected && sideTip && sideTip.style.display !== 'none') showSideTip(sideTipEl);
        }

        function renderSide() {
            const side = el.querySelector('[data-mm-side]');
            const players = getPlayers().filter((p) => p.hostile)
                .sort((a, b) => String(a.nick).localeCompare(String(b.nick), 'pl', { sensitivity: 'base' }));
            const list = [];
            for (const id in npcs) {
                const n = npcs[id];
                if (n.x === undefined) continue;
                const kind = npcKind(n);
                if (kind && IMPORTANT[kind]) list.push({ kind, nick: n.nick || '?', lvl: n.lvl, x: n.x, y: n.y, grp: n.grp });
            }
            list.sort((a, b) => IMPORTANT[a.kind] - IMPORTANT[b.kind] || (b.lvl || 0) - (a.lvl || 0));
            // podpis bez pozycji – przy samym ruchu nie przebudowujemy listy (inaczej przycisk pod kursorem mruga)
            try { ensureGateways(); } catch (_) {}
            const allGates = getGateways();
            const reach = state.mmGwAvail ? reachableSet() : null;
            const gates = reach ? allGates.filter((g) => gateReachable(g, reach)) : allGates;
            const availNoData = state.mmGwAvail && !reach;
            sideData = { list, players, gates };
            const sig = list.map((o) => `${o.kind}${o.nick}${o.lvl}`).join('|') + '#' +
                players.map((p) => `${p.id}:${p.nick}:${p.clan}`).join('|') + '#' + (chase ? chase.id : '') + '#' + state.mmChaseAttack +
                '#' + gates.map((g) => `${g.id}:${g.nick}`).join('|') + '#' + allGates.length + '#' + state.mmGwAvail + availNoData + '#' + (gwWalk ? `${gwWalk.x},${gwWalk.y}` : '');
            if (sig === sideSig) {
                updateSidePositions(side, list, players, gates);
                refreshSideTip();
                return;
            }
            sideSig = sig;
            hideSideTip();
            side.classList.toggle('pa-visible', !state.mmSideHidden && (list.length > 0 || players.length > 0 || allGates.length > 0));
            const tgl = el.querySelector('[data-mm-side-toggle]');
            if (tgl) {
                tgl.classList.toggle('pa-mm-st-hidden', Boolean(state.mmSideHidden));
                tgl.title = state.mmSideHidden ? 'Pokaż panel z graczami, przejściami i mobami' : 'Schowaj panel z graczami, przejściami i mobami';
            }
            const rowsCount = list.length + players.length + gates.length;
            side.classList.toggle('pa-mm-dense', rowsCount > 8);
            side.classList.toggle('pa-mm-xdense', rowsCount > 16);
            side.style.height = `${el.querySelector('.pa-mm-col').offsetHeight}px`;
            const playersHtml = players.length ? `<div class="pa-mm-side-title">Gracze w pobliżu (${players.length})</div>` + players.map((p, pi) => {
                const on = chase && chase.id === p.id;
                return `
              <div class="pa-mm-row${on ? ' pa-mm-chasing' : ''}" data-mm-row="${p.x},${p.y}" data-mm-dist="${Math.round(p.dist)}" data-mm-pid="${escapeHtmlPa(p.id)}" data-mm-tip="p:${pi}">
                <span class="pa-mm-row-dot" style="background:${COLORS[p.kind]}"></span>
                <span class="pa-mm-row-text"><b>${escapeHtmlPa(p.nick)}${p.lvl ? ` <em>${p.lvl}${p.prof}</em>` : ''}</b><small><span class="pa-mm-kind">${p.kind === 'enemy' ? 'wróg · ' : ''}${p.clan ? escapeHtmlPa(p.clan) : 'bez klanu'} · </span><span data-mm-dist>${Math.round(p.dist)} kr.</span><span class="pa-mm-xy"> · (${p.x},${p.y})</span></small></span>
                <button type="button" class="pa-mm-go${on ? ' pa-mm-stop' : ''}" data-mm-chase="${p.id}" data-mm-tip-text="${state.mmChaseAttack ? 'Biegnij za graczem i zaatakuj go' : 'Biegnij za graczem'}">${on ? 'Stop' : 'Goń'}</button>
              </div>`;
            }).join('') : '';
            const availTip = availNoData ? 'Brak danych o kolizjach tej mapy – pokazuję wszystkie przejścia' : 'Pokaż tylko przejścia, do których da się dojść bez zmiany mapy';
            const gatesTitle = `<div class="pa-mm-side-title pa-mm-title-row"><span>Przejścia (${reach ? `${gates.length}/${allGates.length}` : allGates.length})</span><label class="pa-mm-avail${state.mmGwAvail ? ' pa-on' : ''}${availNoData ? ' pa-nodata' : ''}" data-mm-tip-text="${availTip}"><input type="checkbox" data-mm-avail${state.mmGwAvail ? ' checked' : ''}>Dostępne</label></div>`;
            const gatesHtml = !allGates.length ? '' : gatesTitle + (gates.length ? '' : '<div class="pa-mm-empty">Brak dostępnych przejść</div>') + (gates.length ? gates.map((g, gi) => {
                const on = gwWalk && gwWalk.x === g.x && gwWalk.y === g.y;
                return `
              <div class="pa-mm-row${on ? ' pa-mm-chasing' : ''}" data-mm-row="${g.x},${g.y}" data-mm-dist="${Math.round(g.dist)}" data-mm-tip="g:${gi}">
                <span class="pa-mm-row-dot" style="background:${COLORS.gw}"></span>
                <span class="pa-mm-row-text"><b>${escapeHtmlPa(g.nick)}</b><small><span data-mm-dist>${Math.round(g.dist)} kr.</span><span class="pa-mm-xy"> · (${g.x},${g.y})</span></small></span>
                <button type="button" class="pa-mm-go${on ? ' pa-mm-stop' : ''}" data-mm-gw="${g.x},${g.y}" data-mm-gw-name="${escapeHtmlPa(g.nick)}" data-mm-tip-text="Dojdź do przejścia i przejdź na następną mapę">${on ? 'Stop' : 'Przejdź'}</button>
              </div>`;
            }).join('') : '');
            side.innerHTML = (list.length ? `<div class="pa-mm-side-title">Wykryte (${list.length})</div>` : '') + list.map((o, oi) => `
              <div class="pa-mm-row" data-mm-row="${o.x},${o.y}" data-mm-kind="${o.kind}" data-mm-nick="${escapeHtmlPa(o.nick)}" data-mm-tip="o:${oi}">
                <span class="pa-mm-row-dot" style="background:${COLORS[o.kind]}"></span>
                <span class="pa-mm-row-text"><b>${escapeHtmlPa(o.nick)}</b><small>${TYPE_NAMES[o.kind]}${o.lvl ? ` · ${o.lvl} lvl` : ''}${o.grp ? ' · grp' : ''} · (${o.x},${o.y})</small></span>
                <button type="button" class="pa-mm-go" data-mm-approach="${o.x},${o.y}" data-mm-tip-text="Podejdź do celu">Podejdź</button>
              </div>`).join('') + playersHtml + gatesHtml;
        }

        const objEls = new Map();

        function renderObjects() {
            if (!el || !isOpen || !scale) return;
            const layer = el.querySelector('[data-mm-objects]');
            const s = dotSize();
            const off = (s - scale) / 2;
            const seen = new Set();
            for (const o of collectObjects()) {
                if (!matchesSearch(o)) continue;
                const key = o.id || `${o.kind}-${o.x}-${o.y}`;
                seen.add(key);
                let d = objEls.get(key);
                const cls = `pa-mm-obj pa-mm-${o.kind}${o.player ? ' pa-mm-player' : ''}${PULSE[o.kind] || o.suspect ? ' pa-mm-pulse' : ''}${o.suspect ? ' pa-mm-suspect' : ''}${o.quest ? ` pa-mm-quest pa-mm-quest-${o.quest}` : ''}`;
                let fresh = false;
                if (!d) {
                    d = document.createElement('div');
                    objEls.set(key, d);
                    layer.appendChild(d);
                    fresh = true;
                }
                const wantCls = cls + (d.classList.contains('pa-mm-anim') ? ' pa-mm-anim' : '') + (d.classList.contains('pa-mm-near') ? ' pa-mm-near' : '');
                if (d.className !== wantCls) d.className = wantCls;
                d.dataset.x = o.x;
                d.dataset.y = o.y;
                const big = PULSE[o.kind] || o.suspect ? Math.round(s * 1.5) : s;
                const w = o.spanX ? Math.max(s, o.spanX * scale) : big;
                const hgt = o.spanY ? Math.max(s, o.spanY * scale) : big;
                d.style.width = `${w}px`;
                d.style.height = `${hgt}px`;
                d.style.marginLeft = `${(s - w) / 2}px`;
                d.style.marginTop = `${(s - hgt) / 2}px`;
                d.style.background = COLORS[o.kind] || '#fff';
                d.style.color = COLORS[o.kind] || '#fff';
                d.style.zIndex = String(LAYERS[o.kind] || 100);
                d.style.transform = `translate(${(o.x * scale - off).toFixed(1)}px, ${(o.y * scale - off).toFixed(1)}px)`;
                // płynny ruch dopiero po pierwszym ustawieniu pozycji
                if (fresh) requestAnimationFrame(() => d.classList.add('pa-mm-anim'));
                else if (!d.classList.contains('pa-mm-anim')) d.classList.add('pa-mm-anim');
            }
            for (const [key, d] of objEls) {
                if (!seen.has(key)) {
                    d.remove();
                    objEls.delete(key);
                }
            }
            renderSide();
        }

        function clearObjects() {
            for (const d of objEls.values()) d.remove();
            objEls.clear();
        }

        function queueRender() {
            if (!isOpen || renderQueued) return;
            renderQueued = true;
            requestAnimationFrame(() => {
                renderQueued = false;
                renderObjects();
            });
        }

        // respy zwykłych herosów: gdy raz podejdziemy w zasięg wykrywania, resp zostaje podświetlony
        // (do wyjścia z mapy – po zmianie mapy i powrocie trzeba sprawdzić je od nowa)
        function highlightNearSpawns(hx, hy) {
            const r = Math.max(1, Number(state.mmSpawnRange) || 10);
            const mapKey = town?.id ?? '';
            for (const d of el.querySelectorAll('.pa-mm-resp')) {
                const x = Number(d.dataset.x);
                const y = Number(d.dataset.y);
                const key = `${mapKey}:${x},${y}`;
                if (!checkedSpawns.has(key) && Math.hypot(x - hx, y - hy) <= r) checkedSpawns.add(key);
                const on = checkedSpawns.has(key);
                if (d.classList.contains('pa-mm-near') !== on) d.classList.toggle('pa-mm-near', on);
            }
        }

        function tick() {
            checkEngineMap();
            if (!el || !isOpen || !scale) return;
            const h = heroPos();
            const hero = el.querySelector('[data-mm-hero]');
            const view = el.querySelector('[data-mm-view]');
            if (!h || h.x === undefined) {
                hero.style.display = 'none';
                view.style.display = 'none';
                return;
            }
            const s = dotSize();
            const off = (s - scale) / 2;
            hero.style.display = 'block';
            hero.style.width = `${s + 1}px`;
            hero.style.height = `${s + 1}px`;
            hero.style.transform = `translate(${(h.rx * scale - off).toFixed(2)}px, ${(h.ry * scale - off).toFixed(2)}px)`;

            // zasięg widzenia postaci (jak w miniMap+): kwadrat (2v+1) kratek wyśrodkowany na postaci
            let v = Number(town?.visibility) || 0;
            if (!v) {
                try { v = Number(PAGE.Engine?.map?.d?.visibility) || 0; } catch (_) {}
            }
            // mapa bez ograniczonej widoczności (bez PvP) – widać całą mapę, więc bez kwadratu wykrywania
            if (v > 0 && state.mmFog !== false) {
                const size = (2 * v + 1) * scale;
                const cx = (h.rx + 0.5) * scale;
                const cy = (h.ry + 0.5) * scale;
                view.style.display = 'block';
                view.style.width = `${size}px`;
                view.style.height = `${size}px`;
                view.style.transform = `translate(${(cx - size / 2).toFixed(2)}px, ${(cy - size / 2).toFixed(2)}px)`;
            } else {
                view.style.display = 'none';
            }
            highlightNearSpawns(Math.round(h.x ?? h.rx), Math.round(h.y ?? h.ry));
            if (!hoverTile) updateCoords();
            // postać zmieniła kratkę – odśwież odległości w panelu bocznym
            const heroTile = `${h.x},${h.y}`;
            if (heroTile !== lastSideHeroTile) {
                lastSideHeroTile = heroTile;
                renderSide();
            }
        }

        // ---------- okno mapy podręcznej z gry ----------
        function findGameMiniMap() {
            const direct = document.querySelector('.c-window.handheld-window');
            if (direct) return direct;
            for (const w of document.querySelectorAll('.c-window, .border-window')) {
                if (w.closest('.pa-mm') || w.closest(`#${ADDON_ID}-modal`)) continue;
                const cls = String(w.className || '');
                const title = w.querySelector('.header-label .text')?.textContent || '';
                if (/handheld|mini-?map/i.test(cls) || /podr[eę]czna mapa|mapa podr[eę]czna/i.test(title)) return w;
            }
            return null;
        }

        // okno gry jest ukrywane przez CSS (visibility) – „otwarte” = podłączone i nie display:none
        function isShown(w) {
            if (!w || !w.isConnected) return false;
            return w.style.display !== 'none' && getComputedStyle(w).display !== 'none';
        }

        let suppressUntil = 0;

        // Zgranie listy graczy z silnikiem + przerysowanie, gdy zmienił się SKŁAD listy
        // (porównujemy zbiór id, a nie samą liczbę – ktoś wyszedł i ktoś wszedł = też zmiana).
        let lastOthersSync = 0;
        let othersSyncTimer = 0;
        function othersIdsSig() {
            return Object.keys(others).sort().join(',');
        }
        function syncOthersNow() {
            lastOthersSync = Date.now();
            if (!isOpen) return;
            const before = othersIdsSig();
            refreshOthersFromEngine(true);
            if (othersIdsSig() !== before) {
                try { renderObjects(); } catch (_) {}
            }
        }
        function scheduleOthersSync() {
            if (othersSyncTimer) return;
            othersSyncTimer = setTimeout(() => {
                othersSyncTimer = 0;
                syncOthersNow();
            }, 80);
        }
        function watchGame() {
            checkEngineMap();
            // gracze mogą zniknąć bez pakietu, który rozpoznajemy – co 300 ms zgrywamy listę z silnikiem
            if (isOpen && Date.now() - lastOthersSync > 300) syncOthersNow();
            const g = findGameMiniMap();
            const shown = isShown(g);
            if (shown && g !== hiddenGameWin && Date.now() < suppressUntil) {
                // okno gry otworzyło się tuż po zamknięciu naszej mapy (ten sam klawisz) – zamknij je
                g.querySelector('.close-button-corner-decor .close-button, .close-button')?.click();
                return;
            }
            if (shown && g !== hiddenGameWin) {
                hiddenGameWin = g;
                if (!isOpen) open();
            } else if (hiddenGameWin && !isShown(hiddenGameWin)) {
                hiddenGameWin = null;
                if (isOpen) close(false);
            }
        }

        function closeGameWindow() {
            const g = hiddenGameWin;
            hiddenGameWin = null;
            if (!g || !isShown(g)) return;
            const btn = g.querySelector('.close-button-corner-decor .close-button, .close-button');
            if (btn) btn.click();
        }

        // ---------- otwieranie ----------
        function open() {
            createEl();
            isOpen = true;
            el.classList.add('pa-visible');
            buildMap();
            cancelAnimationFrame(tickTimer);
            const loop = () => {
                if (!isOpen) return;
                tick();
                tickTimer = requestAnimationFrame(loop);
            };
            tickTimer = requestAnimationFrame(loop);
        }

        function close(alsoGame = true) {
            isOpen = false;
            cancelAnimationFrame(tickTimer);
            if (el) el.classList.remove('pa-visible');
            if (tip) tip.style.display = 'none';
            hideSideTip();
            setCfgOpen(false);
            if (alsoGame) closeGameWindow();
        }

        function toggle(force) {
            if (!enabled) return;
            const next = force === undefined ? !isOpen : force;
            if (next) open();
            else close(true);
        }

        function onKey(e) {
            if (!enabled) return;
            const t = e.target;
            if (t && (t.isContentEditable || /^(input|textarea|select)$/i.test(t.tagName))) return;
            if (e.key === 'Escape' && isOpen && cfgOpen) {
                setCfgOpen(false);
                return;
            }
            if (e.key === 'Escape' && isOpen) {
                close(true);
                return;
            }
            if (state.mmHotkey && !e.ctrlKey && !e.altKey && !e.metaKey && String(e.key).toLowerCase() === state.mmHotkey) {
                if (e.repeat) return;
                const wasOpen = isOpen;
                toggle();
                // ten sam klawisz może od razu otworzyć okno gry – blokuj tylko po zamknięciu klawiszem
                if (wasOpen && !isOpen) suppressUntil = Date.now() + 400;
            }
        }

        // kliknięcie myszą (np. przycisk mapy w grze) zawsze ma działać od razu
        function onPointerDown() {
            suppressUntil = 0;
        }

        function setEnabled(on) {
            enabled = on;
            clearInterval(watchTimer);
            document.documentElement.classList.toggle('pa-mm-replace', on);
            if (on) {
                watchTimer = setInterval(watchGame, 50);
                window.addEventListener('resize', onResize);
            } else {
                close(true);
                stopChase();
                hiddenGameWin = null;
                objEls.clear();
                window.removeEventListener('resize', onResize);
                el?.remove();
                tip?.remove();
                el = null;
                tip = null;
                cfgOpen = false;
            }
        }

        function onResize() {
            if (isOpen) buildMap();
        }

        function refresh() {
            applyColors();
            if (isOpen) buildMap();
        }

        function init() {
            document.addEventListener('keydown', onKey);
            document.addEventListener('pointerdown', onPointerDown, true);
            if (state.mmEnabled) setEnabled(true);
            try {
                PAGE.paMiniMapDebug = () => {
                    const g = findGameMiniMap();
                    const wins = [...document.querySelectorAll('.c-window, .border-window')].filter(isShown)
                        .map((w) => ({ cls: String(w.className), title: w.querySelector('.header-label .text')?.textContent?.trim() }));
                    const info = {
                        town, npcs: Object.keys(npcs).length, others: Object.keys(others).length, gws: gws.length,
                        visibility: town?.visibility, pvp: town?.pvp ?? (() => { try { return PAGE.Engine?.map?.d?.pvp; } catch (_) { return undefined; } })(), spawns: spawns.length, heroLocRaw: lastHeroLoc, mapImage: mapImageUrl(), gameMiniMap: g ? String(g.className) : null, visibleWindows: wins,
                    };
                    console.log('[darksad-addon] Nowa mapa', info);
                    return info;
                };
            } catch (_) {}
        }

        function hasColossus() {
            for (const id in npcs) {
                const n = npcs[id];
                if (n && n.x !== undefined && npcKind(n) === 'collosus') return n.nick || 'Kolos';
            }
            return null;
        }

        return { init, setEnabled, toggle, refresh, getPlayers, stopChase, resetPosition, hasColossus };
    })();


    function init() {
        try {
            injectStyles();
            ptTheme.apply();
            applyTheme();

            const root = createRoot();
            installMenuWheel();

            bindEvents(root);
            makeNotifierDraggable(root);
            waitForHugeChatReady(root);
            observeTimersWindow();
            observeNotificationsWindow();
            observeChatLinks();
            initTitanHelper();
            berserk.init();
            builds.init();
            whoResize.init();
            miniMap.init();
            lootChance.init();
            upgradeCosts.init();
            lootTime.init();
            activities.init();
            enemyAlert.init();
            syncUi(root);

            // motyw gry ładuje się chwilę po starcie – dopasuj kolor jeszcze raz
            setTimeout(applyTheme, 3000);
            setTimeout(applyTheme, 10000);

            if (state.timersCollectorEnabled) {
                setTimeout(scheduleTimersRender, 500);
                setTimeout(scheduleTimersRender, 1500);
                setTimeout(scheduleTimersRender, 3000);
            }
            if (state.pilnowaczEnabled) {
                setTimeout(startPilnowacz, 500);
            }
            console.log(`[darksad-addon] Panel dodatków v${PANEL_VERSION} załadowany`);
        } catch (error) {
            console.error('[darksad-addon] Błąd startu dodatku:', error);
        }
    }

    // ustawienia i podsłuch serwera startują od razu (loader działa na document-start),
    // żeby złapać pakiety INIT z zestawami i ustawieniami berserka
    loadSettings();
    net.start();

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init, { once: true });
    } else {
        init();
    }
})();
