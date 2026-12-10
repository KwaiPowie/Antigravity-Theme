/**
 * Antigravity Theme Studio — In-App Live Customizer (Shadow DOM isolated).
 * Injected on demand by patch/pixelTheme.js; communicates with Electron main process
 * via console bridge ("__KN_STUDIO__") + window.__knStudioReceive.
 */
(() => {
  "use strict";
  if (window.top !== window.self) return "not-top";
  const HOST_ID = "kn-studio-host";
  if (document.getElementById(HOST_ID) || window.__knStudio) return "already-present";

  const AUTOSAVE_STORAGE_KEY = "kn-studio-autosave";
  const MAX_DROP_FILE_BYTES = 15 * 1024 * 1024;
  const MAX_DATA_URL_CHARS = 22 * 1024 * 1024;
  const ALLOWED_IMAGE_EXT_RE = /\.(png|jpe?g|webp|avif|gif|bmp|svg|ico)$/i;

  const PRESET_SWATCHES = {
    "kanagawa-wave": { label: "Kanagawa Wave", colors: ["#131720", "#E6C384", "#7AA89F", "#7E9CD8", "#D27E99"] },
    "kanagawa-dragon": { label: "Kanagawa Dragon", colors: ["#151412", "#C4B28A", "#8EA4A2", "#8BA4B0", "#C4746E"] },
    "sakura-dusk": { label: "Sakura Dusk", colors: ["#171421", "#E6A9BD", "#9CD5C9", "#A3B8EF", "#D27E99"] },
    "midnight-aqua": { label: "Midnight Aqua", colors: ["#0D1520", "#73DACA", "#7DCFFF", "#7AA2F7", "#F7768E"] },
    "tokyo-night": { label: "Tokyo Night", colors: ["#16161E", "#7AA2F7", "#7DCFFF", "#BB9AF7", "#9ECE6A"] },
    "nordic-frost": { label: "Nordic Frost", colors: ["#242933", "#88C0D0", "#8FBCBB", "#81A1C1", "#A3BE8C"] },
  };

  const SURFACE_QUICK_PRESETS = [
    {
      nameVi: "Sắc nét (Mặc định)",
      nameEn: "Crisp (Default)",
      surfaces: { sidebarOpacity: 64, panelOpacity: 42, chatOpacity: 66, userBubbleOpacity: 58, composerOpacity: 44, codeOpacity: 72, editorOpacity: 64, overlayOpacity: 96, titlebarOpacity: 74, glassBlur: 0, glassSaturate: 130 },
    },
    {
      nameVi: "Kính mờ (Frosted)",
      nameEn: "Frosted Glass",
      surfaces: { sidebarOpacity: 42, panelOpacity: 28, chatOpacity: 46, userBubbleOpacity: 44, composerOpacity: 36, codeOpacity: 58, editorOpacity: 50, overlayOpacity: 84, titlebarOpacity: 52, glassBlur: 14, glassSaturate: 155 },
    },
    {
      nameVi: "Siêu trong suốt",
      nameEn: "Ultra Translucent",
      surfaces: { sidebarOpacity: 28, panelOpacity: 16, chatOpacity: 40, userBubbleOpacity: 38, composerOpacity: 28, codeOpacity: 52, editorOpacity: 42, overlayOpacity: 80, titlebarOpacity: 38, glassBlur: 6, glassSaturate: 135 },
    },
    {
      nameVi: "Đậm dễ đọc",
      nameEn: "Solid High-Contrast",
      surfaces: { sidebarOpacity: 86, panelOpacity: 82, chatOpacity: 88, userBubbleOpacity: 82, composerOpacity: 76, codeOpacity: 90, editorOpacity: 88, overlayOpacity: 98, titlebarOpacity: 90, glassBlur: 0, glassSaturate: 110 },
    },
  ];

  const UI_FONTS = ["", "Segoe UI", "Inter", "Be Vietnam Pro", "Roboto", "Noto Sans"];
  const MONO_FONTS = ["", "JetBrains Mono", "Cascadia Code", "Fira Code", "Consolas", "Source Code Pro"];
  const POS_GRID = [
    ["left top", "↖"], ["center top", "↑"], ["right top", "↗"],
    ["left center", "←"], ["center center", "•"], ["right center", "→"],
    ["left bottom", "↙"], ["center bottom", "↓"], ["right bottom", "↘"],
  ];

  // --- Tiny DOM Builder (zero innerHTML, TrustedTypes safe) ---
  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v === undefined || v === null) continue;
        if (k === "style" && typeof v === "object") Object.assign(node.style, v);
        else if (k === "class") node.className = v;
        else if (k === "text") node.textContent = v;
        else if (k === "disabled") node.disabled = Boolean(v);
        else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2).toLowerCase(), v);
        else node.setAttribute(k, String(v));
      }
    }
    if (children !== undefined) {
      const list = Array.isArray(children) ? children : [children];
      for (const c of list) {
        if (c === null || c === undefined || c === false) continue;
        node.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
      }
    }
    return node;
  }

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function clamp(val, min, max, fallback) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  }

  function sanitizeCssFont(val) {
    return String(val || "").replace(/\/\*|\*\/|[{};<>\\\r\n]/g, "").trim();
  }

  function isNoneAsset(val) {
    return /^(NONE|off|false)$/i.test(String(val || "").trim());
  }

  function normalizeHex(val) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(val || "").trim());
    return m ? `#${m[1].toUpperCase()}` : null;
  }

  function hexToRgbStr(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || "").trim());
    if (!m) return null;
    const n = parseInt(m[1], 16);
    return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
  }

  function mixHex(hexA, hexB, weightB) {
    const a = /^#?([0-9a-f]{6})$/i.exec(String(hexA || "").trim());
    const b = /^#?([0-9a-f]{6})$/i.exec(String(hexB || "").trim());
    if (!a) return b ? `#${b[1].toUpperCase()}` : "#000000";
    if (!b) return `#${a[1].toUpperCase()}`;
    const na = parseInt(a[1], 16);
    const nb = parseInt(b[1], 16);
    const t = clamp(weightB, 0, 1, 0.5);
    const r = Math.round(((na >> 16) & 255) * (1 - t) + ((nb >> 16) & 255) * t);
    const g = Math.round(((na >> 8) & 255) * (1 - t) + ((nb >> 8) & 255) * t);
    const bl = Math.round((na & 255) * (1 - t) + (nb & 255) * t);
    return `#${[r, g, bl].map((x) => clamp(x, 0, 255, 0).toString(16).padStart(2, "0")).join("").toUpperCase()}`;
  }

  function countCssBraces(css) {
    let open = 0, close = 0, inComment = false, quote = null;
    for (let i = 0; i < css.length; i++) {
      const ch = css[i];
      const next = css[i + 1];
      if (inComment) {
        if (ch === "*" && next === "/") { inComment = false; i++; }
        continue;
      }
      if (quote) {
        if (ch === "\\") { i++; continue; }
        if (ch === quote) quote = null;
        continue;
      }
      if (ch === "/" && next === "*") { inComment = true; i++; continue; }
      if (ch === '"' || ch === "'") { quote = ch; continue; }
      if (ch === "{") open++;
      else if (ch === "}") close++;
    }
    return { open, close };
  }

  function loadAutoSavePref() {
    try {
      const v = localStorage.getItem(AUTOSAVE_STORAGE_KEY);
      return v === null ? true : v !== "false";
    } catch {
      return true;
    }
  }

  function saveAutoSavePref(val) {
    try {
      localStorage.setItem(AUTOSAVE_STORAGE_KEY, val ? "true" : "false");
    } catch {}
  }

  function isPlainObject(v) {
    return Boolean(v) && typeof v === "object" && !Array.isArray(v);
  }

  function syncPlainInPlace(target, source) {
    if (!isPlainObject(target) || !isPlainObject(source)) return clone(source);
    for (const key of Object.keys(target)) {
      if (!(key in source)) delete target[key];
    }
    for (const [key, val] of Object.entries(source)) {
      if (isPlainObject(val) && isPlainObject(target[key])) {
        syncPlainInPlace(target[key], val);
      } else if (Array.isArray(val) && Array.isArray(target[key])) {
        target[key].splice(0, target[key].length, ...clone(val));
      } else {
        target[key] = isPlainObject(val) || Array.isArray(val) ? clone(val) : val;
      }
    }
    return target;
  }

  function syncDraftFromConfig(nextCfg) {
    if (!nextCfg) return false;
    const prevJson = state.draft ? JSON.stringify(state.draft) : "";
    if (!state.draft || !isPlainObject(state.draft)) {
      state.draft = clone(nextCfg);
    } else {
      syncPlainInPlace(state.draft, nextCfg);
    }
    return JSON.stringify(state.draft) !== prevJson;
  }

  function mergeImportedConfig(base, rawImported) {
    const next = clone(base);
    const objKeys = ["wallpaperEffects", "surfaces", "avatars", "composer", "typography", "dark", "light", "loading", "studio"];
    for (const [k, v] of Object.entries(rawImported)) {
      if (k === "schemaVersion") continue;
      if (k === "agentAvatar" && isPlainObject(v)) {
        next.agentAvatar = {
          ...(next.agentAvatar || {}),
          ...v,
          bgStops: Array.isArray(v.bgStops) && v.bgStops.length >= 3 ? v.bgStops.slice(0, 3) : (next.agentAvatar && next.agentAvatar.bgStops) || ["#FAF7E6", "#F6ECC9", "#EBE3CC"],
          iconStops: Array.isArray(v.iconStops) && v.iconStops.length >= 3 ? v.iconStops.slice(0, 3) : (next.agentAvatar && next.agentAvatar.iconStops) || ["#1F6E97", "#285C84", "#0E3252"],
        };
      } else if (objKeys.includes(k) && isPlainObject(v)) {
        next[k] = { ...(next[k] || {}), ...v };
      } else if (!objKeys.includes(k) && k !== "agentAvatar") {
        next[k] = v;
      }
    }
    return next;
  }

  // --- Bridge to Electron Main Process ---
  function isEn() {
    const d = state.draft || state.config;
    return Boolean(d && d.studio && d.studio.language === "en");
  }
  function t(vi, en) {
    return isEn() ? en : vi;
  }

  let reqSeq = 1;
  const pending = new Map();
  let draftRevision = 0;
  let inFlightSave = false;
  let queuedSave = false;
  let activeDragCount = 0;
  let pendingDeferredRender = false;
  let pickingImage = false;
  let lastRenderedTab = null;

  let userEditedModeTabs = false;
  let initialWorkbenchModeSynced = false;

  function isLightDomMode() {
    const b = document.body;
    if (b && b.classList.contains("theme-light")) return true;
    const wb = document.querySelector(".monaco-workbench");
    return Boolean(wb && ((wb.classList.contains("vs") && !wb.classList.contains("vs-dark")) || wb.classList.contains("hc-light")));
  }

  const initialModeIsLight = isLightDomMode();
  const state = {
    config: null,
    draft: null,
    profiles: [],
    library: [],
    thumbs: {},
    thumbAttempted: {},
    savedCustomCss: "",
    customCss: "",
    customCssDirty: false,
    dirty: false,
    autoSave: loadAutoSavePref(),
    activeTab: "profiles",
    wpModeTab: initialModeIsLight ? "light" : "dark",
    colorModeTab: initialModeIsLight ? "light" : "dark",
    avatarLibTarget: "userAvatar",
    wpUrlInput: "",
    avUrlInput: "",
    importingUrl: false,
    wpOnline: { open: false, query: "anime", page: 1, loading: false, items: [], hasMore: false, error: "", previewItem: null, liveBg: false },
    avOnline: { open: false, source: "nekos", query: "neko", page: 1, loading: false, items: [], hasMore: false, error: "", previewItem: null },
    newProfileName: "",
    aiStylePrompt: "",
    aiBusy: false,
    showPreview: true,
    peeking: false,
    confirmResetUntil: 0,
    confirmDeleteProfileId: "",
    confirmDeleteProfileUntil: 0,
    statusText: "",
    statusKind: "ok",
  };

  function sendCommand(action, payload = {}, timeoutMs = 20000) {
    const id = "kn-" + (reqSeq++);
    return new Promise((resolve, reject) => {
      let timer = null;
      if (timeoutMs > 0) {
        timer = setTimeout(() => {
          if (pending.has(id)) {
            pending.delete(id);
            reject(new Error(t("Hết thời gian chờ phản hồi từ ứng dụng", "Timeout waiting for main process")));
          }
        }, timeoutMs);
      }
      pending.set(id, { resolve, reject, timer });
      try {
        console.log("__KN_STUDIO__" + JSON.stringify({ ...payload, id, action }));
      } catch (e) {
        if (timer) clearTimeout(timer);
        pending.delete(id);
        reject(e);
      }
    });
  }

  window.__knStudioReceive = (msg) => {
    if (!msg || typeof msg !== "object") return;
    if (msg.id && pending.has(msg.id)) {
      const entry = pending.get(msg.id);
      if (entry.timer) clearTimeout(entry.timer);
      pending.delete(msg.id);
      if (msg.ok === false) entry.reject(new Error(msg.error || t("Lỗi không xác định", "Unknown error")));
      else entry.resolve(msg.data);
      return;
    }
    if (msg.event === "state-updated" && msg.data) {
      applyReceivedState(msg.data, { external: Boolean(msg.external) });
    }
  };

  function pruneThumbsToLibrary() {
    const validById = new Map(state.library.map((x) => [x.id, x]));
    for (const key of Object.keys(state.thumbs)) {
      if (!validById.has(key)) delete state.thumbs[key];
    }
    for (const [key, mtime] of Object.entries(state.thumbAttempted)) {
      const item = validById.get(key);
      if (!item || item.mtimeMs !== mtime) delete state.thumbAttempted[key];
    }
  }

  function applyReceivedState(data, opts = {}) {
    if (!data || typeof data !== "object") return;
    const isExternal = Boolean(opts.external);
    const force = Boolean(opts.force);

    if (Array.isArray(data.profiles)) state.profiles = data.profiles;
    if (Array.isArray(data.library)) {
      state.library = data.library;
      pruneThumbsToLibrary();
    }
    if (data.thumbs && typeof data.thumbs === "object") {
      state.thumbs = { ...state.thumbs, ...data.thumbs };
    }
    if (typeof data.customCss === "string") {
      state.savedCustomCss = data.customCss;
      if (!state.customCssDirty || force) {
        state.customCss = data.customCss;
        state.customCssDirty = false;
      }
    }

    if (data.config) {
      state.config = clone(data.config);
      if (force || (!state.dirty && activeDragCount === 0)) {
        syncDraftFromConfig(data.config);
        state.dirty = false;
        applyLivePreview(state.draft);
      } else {
        setStatus(t("Cấu hình trên đĩa vừa thay đổi (đang giữ bản nháp chưa lưu)", "Config on disk changed (keeping unsaved draft)"), "busy");
      }
    }

    if (activeDragCount > 0 && !force) {
      pendingDeferredRender = true;
      updateBadgesAndButtons();
      return;
    }
    if (force && activeDragCount > 0) {
      activeDragCount = 0;
      pendingDeferredRender = false;
    }
    renderAll();
  }

  // --- Pure CSS-Variable 60FPS Preview Overrides on document.documentElement ---
  const LIVE_VAR_NAMES = [
    "--kn-wp-pos", "--kn-wp-pos-light", "--kn-wp-size", "--kn-wp-filter", "--kn-wp-opacity", "--kn-wp-scale", "--kn-wp-transform",
    "--kn-scrim-opacity", "--kn-scrim-image-dark", "--kn-scrim-image-light",
    "--kn-sidebar-a", "--kn-sidebar-top-a", "--kn-sidebar-mid-a",
    "--kn-panel-a", "--kn-panel-max-a", "--kn-chat-a", "--kn-card-a", "--kn-ub-a", "--kn-comp-a",
    "--kn-code-a", "--kn-editor-a", "--kn-editor-side-a", "--kn-overlay-a", "--kn-titlebar-a",
    "--kn-backdrop", "--kn-panel-radius", "--kn-card-radius", "--kn-composer-radius", "--kn-bubble-radius",
    "--kn-ui-font", "--kn-mono-font", "--kn-chat-font-size", "--kn-code-font-size", "--kn-line-height",
    "--kn-user-av-display", "--kn-user-av-size", "--kn-user-av-top", "--kn-user-av-radius",
    "--kn-user-av-rotate", "--kn-user-av-mt", "--kn-user-av-mr",
    "--kn-agent-av-display", "--kn-agent-av-size", "--kn-agent-av-top", "--kn-agent-av-radius",
    "--kn-agent-av-rotate", "--kn-agent-av-mt", "--kn-agent-av-ml",
    "--kn-d-surf-rgb", "--kn-d-side-rgb", "--kn-d-over-rgb", "--kn-d-scrim-rgb", "--kn-d-chrome-rgb",
    "--kn-d-blue-rgb", "--kn-d-aqua-rgb", "--kn-d-sel-rgb", "--kn-d-pri-rgb",
    "--kn-l-surf-rgb", "--kn-l-side-rgb", "--kn-l-over-rgb", "--kn-l-scrim-rgb", "--kn-l-chrome-rgb", "--kn-l-pri-rgb",
    "--kn-comp-rim-1-rgb", "--kn-comp-rim-2-rgb", "--kn-comp-rim-3-rgb",
    "--kn-comp-bg-1-rgb", "--kn-comp-bg-2-rgb", "--kn-comp-bg-3-rgb",
    "--kn-ub-bg-1-rgb", "--kn-ub-bg-2-rgb", "--kn-ub-border-rgb",
    "--kw-sumiInk0", "--kw-sumiInk1", "--kw-sumiInk2", "--kw-sumiInk3", "--kw-sumiInk4", "--kw-waveBlue1",
    "--kw-fujiWhite", "--kw-oldWhite", "--kw-fujiGray", "--kw-waveBlue2", "--kw-crystalBlue",
    "--kw-carpYellow", "--kw-waveAqua", "--kw-springGreen", "--kw-sakuraPink", "--kw-oniViolet", "--kw-surimiOrange",
    "--kl-white0", "--kl-white1", "--kl-white2", "--kl-white3", "--kl-ink1", "--kl-ink2", "--kl-gray2",
    "--px-chrome-dark-bg", "--px-chrome-dark-fg", "--px-chrome-light-bg", "--px-chrome-light-fg",
  ];

  function buildScrimImage(rgbVar, isLight, style) {
    const s = String(style || "directional").trim().toLowerCase();
    if (s === "none") return "none";
    if (s === "solid" || s === "uniform") {
      return `linear-gradient(180deg, rgba(${rgbVar}, 1) 0%, rgba(${rgbVar}, 1) 100%)`;
    }
    if (s === "gradient") {
      return isLight
        ? `linear-gradient(180deg, rgba(${rgbVar}, 0.42) 0%, rgba(${rgbVar}, 0.68) 55%, rgba(${rgbVar}, 0.90) 100%)`
        : `linear-gradient(180deg, rgba(${rgbVar}, 0.34) 0%, rgba(${rgbVar}, 0.62) 55%, rgba(${rgbVar}, 0.88) 100%)`;
    }
    if (s === "vignette") {
      return isLight
        ? `radial-gradient(65% 65% at 50% 48%, rgba(${rgbVar}, 0.25) 0%, rgba(${rgbVar}, 0.84) 100%)`
        : `radial-gradient(65% 65% at 50% 48%, rgba(${rgbVar}, 0.18) 0%, rgba(${rgbVar}, 0.82) 100%)`;
    }
    return isLight
      ? `radial-gradient(52% 48% at 86% 18%, rgba(${rgbVar}, 0.36) 0%, rgba(${rgbVar}, 0.78) 100%), linear-gradient(180deg, rgba(${rgbVar}, 0.58) 0%, rgba(${rgbVar}, 0.76) 100%)`
      : `radial-gradient(48% 46% at 86% 18%, rgba(${rgbVar}, 0.18) 0%, rgba(${rgbVar}, 0.72) 100%), linear-gradient(108deg, rgba(${rgbVar}, 0.72) 0%, rgba(${rgbVar}, 0.52) 56%, rgba(${rgbVar}, 0.28) 100%)`;
  }

  function buildGeminiStarSvgUrl(bgStops, iconStops) {
    const defBg = ["#FAF7E6", "#F6ECC9", "#EBE3CC"];
    const defIcon = ["#1F6E97", "#285C84", "#0E3252"];
    const [b0, b1, b2] = [0, 1, 2].map((i) => normalizeHex(bgStops && bgStops[i]) || defBg[i]);
    const [i0, i1, i2] = [0, 1, 2].map((i) => normalizeHex(iconStops && iconStops[i]) || defIcon[i]);
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36" width="36" height="36">` +
      `<defs>` +
      `<linearGradient id="kbg" x1="0%" y1="0%" x2="100%" y2="100%">` +
      `<stop offset="0%" stop-color="${b0}"/><stop offset="55%" stop-color="${b1}"/><stop offset="100%" stop-color="${b2}"/>` +
      `</linearGradient>` +
      `<linearGradient id="kgem" x1="15%" y1="15%" x2="85%" y2="85%">` +
      `<stop offset="0%" stop-color="${i0}"/><stop offset="52%" stop-color="${i1}"/><stop offset="100%" stop-color="${i2}"/>` +
      `</linearGradient>` +
      `</defs>` +
      `<rect width="36" height="36" fill="url(#kbg)"/>` +
      `<path d="M18 5.5 C18.35 13.6 22.4 17.65 30.5 18 C22.4 18.35 18.35 22.4 18 30.5 C17.65 22.4 13.6 18.35 5.5 18 C13.6 17.65 17.65 13.6 18 5.5 Z" fill="url(#kgem)"/>` +
      `</svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  }

  function clearLiveDomOverrides() {
    const docEl = document.documentElement;
    const rs = docEl.style;
    for (const k of LIVE_VAR_NAMES) rs.removeProperty(k);
    if (docEl.dataset) {
      delete docEl.dataset.knUiFont;
      delete docEl.dataset.knMonoFont;
      delete docEl.dataset.knChatSize;
      delete docEl.dataset.knCodeSize;
    }
    if (typeof docEl.removeAttribute === "function") {
      docEl.removeAttribute("data-kn-ui-font");
      docEl.removeAttribute("data-kn-mono-font");
      docEl.removeAttribute("data-kn-chat-size");
      docEl.removeAttribute("data-kn-code-size");
    }
    const legacySt = document.getElementById("kn-studio-live-style");
    if (legacySt) legacySt.remove();
  }

  function applyLivePreview(cfg) {
    if (!cfg) return;
    const rs = document.documentElement.style;
    const fx = cfg.wallpaperEffects || {};
    const sf = cfg.surfaces || {};
    const av = cfg.avatars || {};
    const comp = cfg.composer || {};
    const d = cfg.dark || {};
    const l = cfg.light || {};
    const typo = cfg.typography || {};

    const wpBlur = clamp(fx.blur, 0, 40, 0);
    const wpBright = clamp(fx.brightness, 20, 200, 100);
    const wpContrast = clamp(fx.contrast, 30, 200, 100);
    const wpSat = clamp(fx.saturate, 0, 250, 100);
    const wpOpacity = (clamp(fx.opacity, 0, 100, 100) / 100).toFixed(2);
    const rawScale = clamp(fx.scale, 100, 200, 100) / 100;
    const wpScale = Math.max(rawScale, wpBlur > 0 ? 1 + wpBlur * 0.004 : 1).toFixed(3);
    const wpFit = /^(cover|contain|auto|100% 100%)$/.test(String(cfg.wallpaperFit || "")) ? cfg.wallpaperFit : "cover";
    const wpPos = String(cfg.wallpaperPosition || "right top").replace(/[;{}<>\r\n]/g, "").trim() || "right top";
    const wpPosLight = !cfg.wallpaperPositionLight || cfg.wallpaperPositionLight === "SAME"
      ? wpPos
      : (String(cfg.wallpaperPositionLight).replace(/[;{}<>\r\n]/g, "").trim() || wpPos);

    rs.setProperty("--kn-wp-pos", wpPos);
    rs.setProperty("--kn-wp-pos-light", wpPosLight);
    rs.setProperty("--kn-wp-size", wpFit);
    rs.setProperty(
      "--kn-wp-filter",
      wpBlur === 0 && wpBright === 100 && wpContrast === 100 && wpSat === 100
        ? "none"
        : `blur(${wpBlur}px) brightness(${wpBright}%) contrast(${wpContrast}%) saturate(${wpSat}%)`
    );
    rs.setProperty("--kn-wp-opacity", wpOpacity);
    rs.setProperty("--kn-wp-scale", wpScale);
    rs.setProperty("--kn-wp-transform", Math.abs(Number(wpScale) - 1) < 0.001 ? "none" : `scale(${wpScale})`);

    const scrimStyle = fx.scrimStyle || "directional";
    rs.setProperty("--kn-scrim-opacity", (clamp(fx.scrimOpacity, 0, 100, 75) / 100).toFixed(2));
    rs.setProperty("--kn-scrim-image-dark", buildScrimImage("var(--kn-d-scrim-rgb)", false, scrimStyle));
    rs.setProperty("--kn-scrim-image-light", buildScrimImage("var(--kn-l-scrim-rgb)", true, scrimStyle));

    const sideA = clamp(sf.sidebarOpacity, 0, 100, 64) / 100;
    rs.setProperty("--kn-sidebar-a", sideA.toFixed(2));
    rs.setProperty("--kn-sidebar-top-a", Math.min(1, sideA + 0.08).toFixed(2));
    rs.setProperty("--kn-sidebar-mid-a", Math.max(0, sideA - 0.10).toFixed(2));
    const panA = clamp(sf.panelOpacity, 0, 100, 42) / 100;
    rs.setProperty("--kn-panel-a", panA.toFixed(2));
    rs.setProperty("--kn-panel-max-a", Math.min(1, panA + 0.14).toFixed(2));
    const chatA = (clamp(sf.chatOpacity, 0, 100, 66) / 100).toFixed(2);
    rs.setProperty("--kn-chat-a", chatA);
    rs.setProperty("--kn-card-a", chatA);
    rs.setProperty("--kn-ub-a", (clamp(sf.userBubbleOpacity, 0, 100, 58) / 100).toFixed(2));
    rs.setProperty("--kn-comp-a", (clamp(sf.composerOpacity, 0, 100, 44) / 100).toFixed(2));
    rs.setProperty("--kn-code-a", (clamp(sf.codeOpacity, 0, 100, 72) / 100).toFixed(2));
    const edA = clamp(sf.editorOpacity, 0, 100, 64) / 100;
    rs.setProperty("--kn-editor-a", edA.toFixed(2));
    rs.setProperty("--kn-editor-side-a", Math.max(0, edA * 0.55).toFixed(2));
    rs.setProperty("--kn-overlay-a", (clamp(sf.overlayOpacity, 45, 100, 96) / 100).toFixed(2));
    rs.setProperty("--kn-titlebar-a", (clamp(sf.titlebarOpacity, 0, 100, 74) / 100).toFixed(2));

    const gb = clamp(sf.glassBlur, 0, 32, 0);
    const gs = clamp(sf.glassSaturate, 80, 220, 130);
    rs.setProperty("--kn-backdrop", gb > 0 ? `blur(${gb}px) saturate(${gs}%)` : "none");
    rs.setProperty("--kn-panel-radius", `${clamp(sf.panelRadius, 0, 32, 14)}px`);
    rs.setProperty("--kn-card-radius", `${clamp(sf.cardRadius, 0, 32, 12)}px`);
    rs.setProperty("--kn-composer-radius", `${clamp(sf.composerRadius, 0, 32, 16)}px`);
    rs.setProperty("--kn-bubble-radius", `${clamp(sf.bubbleRadius, 0, 32, 16)}px`);

    const uiFont = sanitizeCssFont(typo.uiFont);
    const monoFont = sanitizeCssFont(typo.monoFont);
    const chatFontSize = clamp(typo.chatFontSize, 0, 26, 0);
    const codeFontSize = clamp(typo.codeFontSize, 0, 24, 0);
    const uiFontStack = uiFont ? `${uiFont}, "Segoe UI", system-ui, sans-serif` : "none";
    const monoFontStack = monoFont ? `${monoFont}, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` : "none";
    const chatSizePx = chatFontSize > 0 ? `${clamp(chatFontSize, 10, 26, 14)}px` : "none";
    const codeSizePx = codeFontSize > 0 ? `${clamp(codeFontSize, 9, 24, 13)}px` : "none";
    const lineHeightVal = clamp(typo.lineHeight, 1.15, 2.2, 1.62).toFixed(2);
    rs.setProperty("--kn-ui-font", uiFontStack);
    rs.setProperty("--kn-mono-font", monoFontStack);
    rs.setProperty("--kn-chat-font-size", chatSizePx);
    rs.setProperty("--kn-code-font-size", codeSizePx);
    rs.setProperty("--kn-line-height", lineHeightVal);

    const docEl = document.documentElement;
    const setDataFlag = (camelKey, attrName, active) => {
      const val = active ? "1" : "0";
      if (docEl.dataset) docEl.dataset[camelKey] = val;
      if (typeof docEl.setAttribute === "function") docEl.setAttribute(attrName, val);
    };
    setDataFlag("knUiFont", "data-kn-ui-font", Boolean(uiFont));
    setDataFlag("knMonoFont", "data-kn-mono-font", Boolean(monoFont));
    setDataFlag("knChatSize", "data-kn-chat-size", chatFontSize > 0);
    setDataFlag("knCodeSize", "data-kn-code-size", codeFontSize > 0);

    const userAvNone = isNoneAsset(cfg.userAvatar);
    const uVis = av.userVisible !== false && !userAvNone;
    const uSz = clamp(av.userSize, 18, 64, 36);
    rs.setProperty("--kn-user-av-display", uVis ? "block" : "none");
    rs.setProperty("--kn-user-av-size", `${uSz}px`);
    rs.setProperty("--kn-user-av-top", `${Math.round(-uSz * 0.66)}px`);
    rs.setProperty("--kn-user-av-radius", `${clamp(av.userRadius, 0, 50, 18)}%`);
    rs.setProperty("--kn-user-av-rotate", `${clamp(av.userRotate, -45, 45, 18)}deg`);
    rs.setProperty("--kn-user-av-mt", `${uVis ? Math.round(uSz * 0.72) : 0}px`);
    rs.setProperty("--kn-user-av-mr", `${uVis ? Math.max(14, Math.round(uSz * 0.39)) : 0}px`);

    const agentAvNone = isNoneAsset(cfg.agentAvatar && cfg.agentAvatar.image);
    const aVis = av.agentVisible !== false && !agentAvNone;
    const aSz = clamp(av.agentSize, 18, 64, 36);
    rs.setProperty("--kn-agent-av-display", aVis ? "block" : "none");
    rs.setProperty("--kn-agent-av-size", `${aSz}px`);
    rs.setProperty("--kn-agent-av-top", `${Math.round(-aSz * 0.55)}px`);
    rs.setProperty("--kn-agent-av-radius", `${clamp(av.agentRadius, 0, 50, 18)}%`);
    rs.setProperty("--kn-agent-av-rotate", `${clamp(av.agentRotate, -45, 45, -18)}deg`);
    rs.setProperty("--kn-agent-av-mt", `${aVis ? Math.round(aSz * 0.64) : 0}px`);
    rs.setProperty("--kn-agent-av-ml", `${aVis ? Math.max(6, Math.round(aSz * 0.17)) : 0}px`);

    const rgbPairs = [
      ["--kn-d-surf-rgb", d.surfaceBase], ["--kn-d-side-rgb", d.sidebarBase], ["--kn-d-over-rgb", d.overlayBase],
      ["--kn-d-scrim-rgb", d.scrimBase], ["--kn-d-chrome-rgb", d.chromeBg], ["--kn-d-blue-rgb", d.accentBlue],
      ["--kn-d-aqua-rgb", d.accentAqua], ["--kn-d-sel-rgb", d.selection], ["--kn-d-pri-rgb", d.primary],
      ["--kn-l-surf-rgb", l.surfaceBase], ["--kn-l-side-rgb", l.sidebarBase], ["--kn-l-over-rgb", l.overlayBase],
      ["--kn-l-scrim-rgb", l.scrimBase], ["--kn-l-chrome-rgb", l.chromeBg], ["--kn-l-pri-rgb", l.primary],
      ["--kn-comp-rim-1-rgb", comp.rimStart], ["--kn-comp-rim-2-rgb", comp.rimMid], ["--kn-comp-rim-3-rgb", comp.rimEnd],
      ["--kn-comp-bg-1-rgb", comp.innerStart], ["--kn-comp-bg-2-rgb", comp.innerMid], ["--kn-comp-bg-3-rgb", comp.innerEnd],
      ["--kn-ub-bg-1-rgb", comp.userBubbleStart], ["--kn-ub-bg-2-rgb", comp.userBubbleEnd], ["--kn-ub-border-rgb", comp.userBubbleBorder],
    ];
    for (const [k, hex] of rgbPairs) {
      const rgb = hexToRgbStr(hex);
      if (rgb) rs.setProperty(k, rgb);
    }

    const sumiInk4 = mixHex(d.overlayBase || "#0F141D", d.textSubtle || "#8A8980", 0.35);
    const waveBlue1 = mixHex(d.surfaceBase || "#11161F", d.selection || "#2D4F67", 0.55);
    const directVars = [
      ["--kw-sumiInk0", d.scrimBase], ["--kw-sumiInk1", d.sidebarBase], ["--kw-sumiInk2", d.chromeBg],
      ["--kw-sumiInk3", d.surfaceBase], ["--kw-sumiInk4", sumiInk4], ["--kw-waveBlue1", waveBlue1],
      ["--kw-fujiWhite", d.text], ["--kw-oldWhite", d.textMuted], ["--kw-fujiGray", d.textSubtle],
      ["--kw-waveBlue2", d.selection], ["--kw-crystalBlue", d.accentBlue], ["--kw-carpYellow", d.primary],
      ["--kw-waveAqua", d.accentAqua], ["--kw-springGreen", d.accentGreen], ["--kw-sakuraPink", d.accentPink],
      ["--kw-oniViolet", d.accentViolet], ["--kw-surimiOrange", d.accentOrange],
      ["--kl-white0", l.paper0], ["--kl-white1", l.paper1], ["--kl-white2", l.paper2],
      ["--kl-white3", l.paper3], ["--kl-ink1", l.text], ["--kl-ink2", l.primary], ["--kl-gray2", l.textMuted],
      ["--px-chrome-dark-bg", d.chromeBg], ["--px-chrome-dark-fg", d.chromeFg],
      ["--px-chrome-light-bg", l.chromeBg], ["--px-chrome-light-fg", l.chromeFg],
    ];
    for (const [k, v] of directVars) {
      const hex = normalizeHex(v);
      if (hex) rs.setProperty(k, hex);
    }

    const liveRules = [];
    const preBodySel = 'pre :not(:where(button, button *, [role="button"], [role="button"] *, [class*="material-symbols"], [class*="codicon"], [data-icon], div[class*="rounded-xl"] > div:first-child, div[class*="rounded-xl"] > div:first-child *, div[class*="rounded-lg"] > div:first-child, div[class*="rounded-lg"] > div:first-child *))';
    const codeBodySel = 'code :not(:where([class*="material-symbols"], [class*="codicon"], [data-icon], button, button *, [role="button"], [role="button"] *))';
    const chatTextSel = 'body :is([data-markdown-root], [data-markdown-root] :is(p, li, ul, ol, blockquote, td, th), [data-testid="user-message-bubble"], [data-testid="user-message-bubble"] *, .agy-user-bubble, .agy-user-bubble *, .leading-relaxed:not(:where([role="menu"] *, [role="listbox"] *, [role="dialog"] *, [role="tooltip"] *, [data-mention-menu] *, .surface-composer *, .gettingStartedContainer *, .extension-editor *, .settings-editor *, .monaco-hover *, .notification-list-item *, .antigravity-welcome-container *, [id="kn-studio-host"] *)))';
    if (uiFont) {
      liveRules.push(
        `html, body { --font-sans: ${uiFontStack} !important; font-family: ${uiFontStack} !important; }`,
        `body :not(:where(pre, pre *, code, code *, kbd, samp, .font-mono, .font-mono *, .monaco-editor, .monaco-editor *, .xterm, .xterm *, [class*="material-symbols"], [class*="codicon"], [data-icon], .predefined-file-icon, .element-decoration.bubble, .outline-element-decoration.bubble, [class*="theme-icon"], [id="kn-studio-host"], [id="kn-studio-host"] *)) { font-family: ${uiFontStack} !important; }`
      );
    }
    if (monoFont) {
      liveRules.push(
        `html, body { --font-mono: ${monoFontStack} !important; }`,
        `body :is(pre, ${preBodySel}, code, ${codeBodySel}, kbd, samp, .font-mono, .font-mono :not(:where([class*="material-symbols"], [class*="codicon"], [data-icon])), .monaco-editor .view-lines, .monaco-editor .view-line, .monaco-editor .view-line *, .xterm, .xterm-rows) { --font-mono: ${monoFontStack} !important; font-family: ${monoFontStack} !important; }`
      );
    }
    if (chatFontSize > 0) {
      liveRules.push(`${chatTextSel} { font-size: ${chatSizePx} !important; }`);
    }
    if (codeFontSize > 0) {
      liveRules.push(
        `body :is(${preBodySel}, code, ${codeBodySel}, kbd, samp, .monaco-editor .view-lines, .monaco-editor .view-line, .monaco-editor .view-line *, .xterm-rows) { font-size: ${codeSizePx} !important; }`
      );
    }
    liveRules.push(`${chatTextSel} { line-height: ${lineHeightVal} !important; }`);
    if (cfg.agentAvatar && cfg.agentAvatar.image === "SVG_STAR") {
      const starUrl = buildGeminiStarSvgUrl(cfg.agentAvatar.bgStops, cfg.agentAvatar.iconStops);
      liveRules.push(
        `:root { --kn-gemini-avatar: ${starUrl}; }`,
        `html body :is([data-testid="agent-response"] div:has(> [data-markdown-root]), [data-testid="agent-response"] div[class~="px-2"][class~="py-1"]:has(> [data-markdown-root]), .agy-agent-bubble-frame)::before { background-image: ${starUrl} !important; }`
      );
    }
    let liveStyle = document.getElementById("kn-studio-live-style");
    const styleTarget = document.head || document.documentElement;
    if (!liveStyle && styleTarget) {
      liveStyle = document.createElement("style");
      liveStyle.id = "kn-studio-live-style";
      styleTarget.appendChild(liveStyle);
    } else if (liveStyle && styleTarget) {
      try { styleTarget.appendChild(liveStyle); } catch {}
    }
    if (liveStyle) liveStyle.textContent = liveRules.join("\n");
  }

  let saveDebounce = null;

  async function flushConfigSave() {
    if (!state.dirty || !state.draft) return true;
    if (inFlightSave) {
      queuedSave = true;
      return true;
    }
    inFlightSave = true;
    let ok = false;
    try {
      do {
        queuedSave = false;
        const sentRev = draftRevision;
        const payloadCfg = clone(state.draft);
        setStatus(t("Đang lưu & áp dụng...", "Saving & applying..."), "busy");
        const data = await sendCommand("apply-config", { config: payloadCfg });
        if (data && data.config) {
          state.config = clone(data.config);
          if (Array.isArray(data.profiles)) state.profiles = data.profiles;
          if (Array.isArray(data.library)) {
            state.library = data.library;
            pruneThumbsToLibrary();
          }
          if (sentRev === draftRevision) {
            const normalizedChanged = syncDraftFromConfig(data.config);
            state.dirty = false;
            applyLivePreview(state.draft);
            updateBadgesAndButtons();
            if (normalizedChanged && panel.classList.contains("open")) {
              if (activeDragCount > 0) {
                pendingDeferredRender = true;
              } else {
                renderBody();
              }
            }
          } else if (state.autoSave) {
            queuedSave = true;
          }
        }
        ok = true;
      } while (queuedSave);
      if (!state.dirty) {
        setStatus(t("Đã lưu & đồng bộ live!", "Saved & synced live!"), "ok");
      }
    } catch (e) {
      setStatus(t("Lỗi lưu: ", "Save error: ") + e.message, "err");
      ok = false;
    } finally {
      inFlightSave = false;
      updateBadgesAndButtons();
    }
    return ok;
  }

  async function saveCustomCssNow(reRender = false) {
    const braces = countCssBraces(state.customCss || "");
    if (braces.open !== braces.close) {
      setStatus(t(`Lỗi CSS: ngoặc { (${braces.open}) ≠ } (${braces.close})`, `CSS error: braces { (${braces.open}) ≠ } (${braces.close})`), "err");
      return false;
    }
    try {
      setStatus(t("Đang áp dụng custom.css...", "Applying custom.css..."), "busy");
      const data = await sendCommand("save-custom-css", { customCss: state.customCss || "" });
      state.customCssDirty = false;
      if (data && typeof data.customCss === "string") {
        state.savedCustomCss = data.customCss;
        state.customCss = data.customCss;
      } else {
        state.savedCustomCss = state.customCss || "";
      }
      if (data && data.config) {
        state.config = clone(data.config);
        if (!state.dirty) {
          const changed = syncDraftFromConfig(data.config);
          applyLivePreview(state.draft);
          if (changed && !reRender && panel.classList.contains("open")) {
            if (activeDragCount > 0) pendingDeferredRender = true;
            else renderBody();
          }
        }
      }
      updateBadgesAndButtons();
      if (reRender && panel.classList.contains("open")) {
        if (activeDragCount > 0) pendingDeferredRender = true;
        else renderBody();
      }
      setStatus(t("Đã áp dụng custom.css!", "Applied custom.css!"), "ok");
      return true;
    } catch (e) {
      setStatus(t("Lỗi CSS: ", "CSS error: ") + e.message, "err");
      return false;
    }
  }

  async function saveAllPending() {
    clearTimeout(saveDebounce);
    let ok = true;
    if (state.dirty) ok = await flushConfigSave();
    if (ok && state.customCssDirty) ok = await saveCustomCssNow(true);
    return ok;
  }

  function commitDraft(options = false) {
    const opts = typeof options === "boolean"
      ? { isCommit: options, forceDisk: false }
      : { isCommit: true, forceDisk: false, ...options };
    draftRevision++;
    state.dirty = true;
    applyLivePreview(state.draft);
    updateBadgesAndButtons();

    if (opts.forceDisk) {
      clearTimeout(saveDebounce);
      saveDebounce = setTimeout(() => { void flushConfigSave(); }, 10);
      return;
    }
    if (!state.autoSave) return;
    clearTimeout(saveDebounce);
    saveDebounce = setTimeout(() => { void flushConfigSave(); }, opts.isCommit ? 30 : 380);
  }

  // --- Host & Shadow DOM Setup ---
  const host = document.createElement("div");
  host.id = HOST_ID;
  host.style.cssText = "position:fixed;inset:0;z-index:2147483630;pointer-events:none;";
  const shadow = host.attachShadow({ mode: "open" });

  const STUDIO_CSS = `
    :host { all: initial; font-family: "Segoe UI", system-ui, -apple-system, sans-serif; font-size: 12px; color: #EAE6D3; }
    * { box-sizing: border-box; }
    ::-webkit-scrollbar { width: 6px; height: 6px; }
    ::-webkit-scrollbar-track { background: transparent; }
    ::-webkit-scrollbar-thumb { background: rgba(126,156,216,0.32); border-radius: 999px; }
    ::-webkit-scrollbar-thumb:hover { background: rgba(230,195,132,0.55); }

    .pill {
      position: fixed; bottom: 16px; right: 20px; z-index: 2;
      pointer-events: auto; display: flex; align-items: center; gap: 6px;
      padding: 7px 13px; border-radius: 999px;
      border: 1px solid rgba(122,168,159,0.45);
      background: rgba(15, 20, 29, 0.86);
      backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);
      color: #EAE6D3; font-size: 12px; font-weight: 600;
      cursor: pointer; box-shadow: 0 8px 24px rgba(0,0,0,0.42);
      transition: transform 140ms ease, border-color 140ms ease, background 140ms ease;
    }
    .pill:hover { transform: translateY(-1px) scale(1.03); border-color: #E6C384; background: rgba(20, 28, 42, 0.94); }
    .pill.pos-bottom-left { right: auto; left: 20px; }
    .pill.pos-top-right { bottom: auto; top: 40px; right: 20px; }
    .pill.hidden { display: none; }

    .panel {
      position: fixed; bottom: 18px; right: 20px; z-index: 3;
      width: 460px; max-width: calc(100vw - 24px); max-height: 84vh;
      pointer-events: auto; display: none; flex-direction: column;
      border-radius: 16px; border: 1px solid rgba(126,156,216,0.28);
      background: rgba(14, 18, 27, 0.93);
      backdrop-filter: blur(22px) saturate(140%); -webkit-backdrop-filter: blur(22px) saturate(140%);
      box-shadow: 0 24px 64px rgba(0,0,0,0.65), inset 0 1px 0 rgba(255,255,255,0.08);
      overflow: hidden;
    }
    .panel.open { display: flex; }

    .header {
      display: flex; align-items: center; justify-content: space-between; gap: 8px;
      padding: 10px 14px; border-bottom: 1px solid rgba(126,156,216,0.16);
      background: rgba(10, 14, 22, 0.55); cursor: grab; user-select: none;
    }
    .header:active { cursor: grabbing; }
    .title-wrap { display: flex; align-items: center; gap: 6px; min-width: 0; }
    .title { font-size: 13px; font-weight: 700; color: #EAE6D3; letter-spacing: 0.2px; white-space: nowrap; }
    .badge {
      font-size: 10px; padding: 2px 7px; border-radius: 999px;
      background: rgba(122,168,159,0.18); border: 1px solid rgba(122,168,159,0.35);
      color: #7AA89F; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 112px;
    }
    .hbtns { display: flex; align-items: center; gap: 5px; flex-shrink: 0; }
    .icon-btn {
      border: 1px solid rgba(255,255,255,0.12); background: rgba(255,255,255,0.05);
      color: #CFC8A3; border-radius: 7px; padding: 4px 8px; font-size: 11px; font-weight: 600;
      cursor: pointer; transition: all 120ms ease;
    }
    .icon-btn:hover { background: rgba(255,255,255,0.12); color: #fff; border-color: rgba(230,195,132,0.45); }
    .icon-btn.primary { background: rgba(230,195,132,0.20); color: #E6C384; border-color: rgba(230,195,132,0.45); }
    .icon-btn.primary.dirty { background: rgba(230,195,132,0.88); color: #131720; }
    .icon-btn.danger:hover { background: rgba(228,104,118,0.22); color: #ff8e99; border-color: rgba(228,104,118,0.45); }

    .tabs {
      display: flex; gap: 4px; padding: 7px 10px;
      border-bottom: 1px solid rgba(126,156,216,0.14);
      background: rgba(12, 16, 24, 0.55); overflow-x: auto;
    }
    .tab {
      flex: 1; text-align: center; padding: 6px 4px; border-radius: 8px;
      border: 1px solid transparent; background: transparent; color: #9c9888;
      font-size: 10.5px; font-weight: 600; cursor: pointer; white-space: nowrap;
      transition: all 120ms ease;
    }
    .tab:hover { color: #EAE6D3; background: rgba(255,255,255,0.05); }
    .tab.active { color: #E6C384; background: rgba(45,79,103,0.45); border-color: rgba(122,168,159,0.35); }

    .body {
      flex: 1; overflow-y: auto; padding: 12px 14px; display: flex; flex-direction: column; gap: 12px;
    }

    .footer {
      display: flex; align-items: center; justify-content: space-between; gap: 8px;
      padding: 7px 14px; border-top: 1px solid rgba(126,156,216,0.14);
      background: rgba(10, 14, 22, 0.55); font-size: 11px; color: #8A8980;
    }
    .status-ok { color: #98BB6C; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .status-busy { color: #E6C384; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .status-err { color: #E46876; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

    .sec {
      background: rgba(20, 26, 38, 0.56); border: 1px solid rgba(126,156,216,0.14);
      border-radius: 12px; padding: 10px 12px; display: flex; flex-direction: column; gap: 9px;
    }
    .sec-title {
      font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em;
      color: #7AA89F; display: flex; align-items: center; justify-content: space-between; gap: 6px;
    }
    .hint { font-size: 10.5px; color: #9c9888; font-weight: 400; text-transform: none; letter-spacing: 0; }

    .row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .col { display: flex; flex-direction: column; gap: 4px; }
    .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .grid3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }

    .slider-row { display: flex; flex-direction: column; gap: 3px; }
    .slider-head { display: flex; justify-content: space-between; font-size: 11.5px; color: #CFC8A3; }
    .slider-val { color: #E6C384; font-weight: 600; font-variant-numeric: tabular-nums; }
    input[type="range"] {
      -webkit-appearance: none; appearance: none; width: 100%; height: 5px;
      background: rgba(126,156,216,0.22); border-radius: 999px; outline: none; cursor: pointer;
    }
    input[type="range"]::-webkit-slider-thumb {
      -webkit-appearance: none; appearance: none; width: 14px; height: 14px; border-radius: 50%;
      background: #E6C384; border: 2px solid #131720; box-shadow: 0 1px 4px rgba(0,0,0,0.5);
      cursor: pointer; transition: transform 100ms ease;
    }
    input[type="range"]::-webkit-slider-thumb:hover { transform: scale(1.15); }

    .btn {
      padding: 6px 10px; border-radius: 8px; border: 1px solid rgba(126,156,216,0.24);
      background: rgba(34, 50, 73, 0.55); color: #EAE6D3; font-size: 11.5px; font-weight: 600;
      cursor: pointer; transition: all 120ms ease; display: inline-flex; align-items: center; justify-content: center; gap: 5px;
    }
    .btn:hover:not(:disabled) { background: rgba(45, 79, 103, 0.85); border-color: rgba(230,195,132,0.5); }
    .btn:disabled { opacity: 0.45; cursor: not-allowed; }
    .btn.accent { background: rgba(122,168,159,0.22); border-color: rgba(122,168,159,0.5); color: #9cd5c9; }
    .btn.accent:hover:not(:disabled) { background: rgba(122,168,159,0.38); color: #fff; }
    .btn.gold { background: rgba(230,195,132,0.2); border-color: rgba(230,195,132,0.48); color: #E6C384; }
    .btn.danger { background: rgba(228,104,118,0.22); border-color: rgba(228,104,118,0.55); color: #ff9aa4; }
    .btn.active { background: rgba(230,195,132,0.26); border-color: #E6C384; color: #fff; }
    .btn.sm { padding: 4px 8px; font-size: 11px; }

    input[type="text"], textarea, select {
      width: 100%; padding: 6px 8px; border-radius: 8px;
      border: 1px solid rgba(126,156,216,0.24); background: rgba(11, 15, 23, 0.78);
      color: #EAE6D3; font-size: 11.5px; outline: none; font-family: inherit;
    }
    input[type="text"]:focus, textarea:focus, select:focus { border-color: #E6C384; }
    textarea.code { font-family: Consolas, "Cascadia Code", monospace; font-size: 11px; min-height: 140px; resize: vertical; line-height: 1.45; }

    .seg { display: flex; background: rgba(11,15,23,0.7); padding: 2px; border-radius: 9px; border: 1px solid rgba(126,156,216,0.16); gap: 2px; }
    .seg button {
      flex: 1; border: none; background: transparent; color: #9c9888; padding: 5px 8px;
      border-radius: 7px; font-size: 11px; font-weight: 600; cursor: pointer;
    }
    .seg button.active { background: rgba(45,79,103,0.75); color: #EAE6D3; }

    .profile-card {
      border: 1px solid rgba(126,156,216,0.18); background: rgba(13, 18, 27, 0.72);
      border-radius: 10px; padding: 8px 9px; cursor: pointer; display: flex; flex-direction: column; gap: 5px;
      transition: all 120ms ease; position: relative; min-width: 0;
    }
    .profile-card:hover { border-color: rgba(230,195,132,0.55); transform: translateY(-1px); }
    .profile-card.active { border-color: #E6C384; background: rgba(45, 79, 103, 0.35); box-shadow: 0 0 0 1px rgba(230,195,132,0.25); }
    .pname { font-weight: 700; font-size: 12px; color: #EAE6D3; padding-right: 24px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .pdesc { font-size: 10.5px; color: #8A8980; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .swatches { display: flex; gap: 4px; align-items: center; }
    .dot { width: 12px; height: 12px; border-radius: 50%; border: 1px solid rgba(255,255,255,0.22); }
    .pdel {
      position: absolute; top: 6px; right: 6px; border: none; background: transparent;
      color: #8A8980; cursor: pointer; font-size: 10px; font-weight: 700; padding: 2px 5px; border-radius: 4px;
    }
    .pdel:hover, .pdel.confirming { color: #ff8e99; background: rgba(228,104,118,0.22); }

    .dropzone {
      border: 1.5px dashed rgba(122,168,159,0.45); border-radius: 10px; padding: 12px;
      text-align: center; color: #CFC8A3; background: rgba(122,168,159,0.06);
      cursor: pointer; transition: all 140ms ease; font-size: 11.5px;
    }
    .dropzone.dragover { border-color: #E6C384; background: rgba(230,195,132,0.14); color: #fff; }

    .lib-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; max-height: 170px; overflow-y: auto; }
    .lib-item {
      position: relative; aspect-ratio: 16/10; border-radius: 8px; overflow: hidden;
      border: 1.5px solid rgba(126,156,216,0.2); background: #0e121a; cursor: pointer;
    }
    .lib-item.active { border-color: #E6C384; box-shadow: 0 0 0 1px #E6C384; }
    .lib-item img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .lib-item .lib-fallback {
      width: 100%; height: 100%; display: flex; align-items: center; justify-content: center;
      font-size: 10px; color: #CFC8A3; padding: 4px; text-align: center; word-break: break-all;
    }
    .lib-del {
      position: absolute; top: 3px; right: 3px; width: 18px; height: 18px; border-radius: 50%;
      border: none; background: rgba(11,15,23,0.78); color: #EAE6D3; font-size: 10px; cursor: pointer;
      display: none; align-items: center; justify-content: center;
    }
    .lib-item:hover .lib-del { display: flex; }
    .lib-del:hover { background: #E46876; }

    .pos-grid { display: grid; grid-template-columns: repeat(3, 28px); gap: 3px; }
    .pos-cell {
      width: 28px; height: 24px; border-radius: 5px; border: 1px solid rgba(126,156,216,0.24);
      background: rgba(11,15,23,0.7); color: #9c9888; cursor: pointer; font-size: 11px;
      display: flex; align-items: center; justify-content: center;
    }
    .pos-cell.active { background: rgba(230,195,132,0.28); border-color: #E6C384; color: #E6C384; }

    .color-item {
      display: flex; align-items: center; justify-content: space-between; gap: 5px;
      padding: 4px 6px; border-radius: 7px; background: rgba(11,15,23,0.55); border: 1px solid rgba(126,156,216,0.14);
      min-width: 0;
    }
    .color-item label { font-size: 11px; color: #CFC8A3; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 1; min-width: 0; }
    .color-right { display: flex; align-items: center; gap: 4px; flex-shrink: 0; }
    .color-hex-inp {
      width: 56px !important; padding: 2px 3px !important; border-radius: 4px !important;
      border: 1px solid transparent !important; background: transparent !important;
      font-family: Consolas, monospace !important; font-size: 10px !important; color: #8A8980 !important;
      text-align: right; text-transform: uppercase;
    }
    .color-hex-inp:focus { border-color: rgba(230,195,132,0.5) !important; background: rgba(11,15,23,0.9) !important; color: #EAE6D3 !important; }
    input[type="color"] {
      -webkit-appearance: none; appearance: none; width: 22px; height: 20px; border: none;
      background: transparent; padding: 0; cursor: pointer;
    }
    input[type="color"]::-webkit-color-swatch-wrapper { padding: 0; }
    input[type="color"]::-webkit-color-swatch { border: 1px solid rgba(255,255,255,0.25); border-radius: 5px; }

    .av-card {
      display: flex; align-items: center; gap: 8px; padding: 6px 8px; border-radius: 8px;
      background: rgba(11,15,23,0.55); border: 1px solid rgba(126,156,216,0.14);
    }
    .av-thumb {
      width: 30px; height: 30px; border-radius: 6px; flex-shrink: 0; overflow: hidden;
      border: 1px solid rgba(255,255,255,0.18); background: rgba(20,26,38,0.85);
      display: flex; align-items: center; justify-content: center; font-size: 11px; color: #9c9888;
    }
    .av-thumb img, .av-thumb svg { width: 100%; height: 100%; object-fit: cover; display: block; }
    .av-meta { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 1px; }
    .av-label { font-size: 10.5px; color: #9c9888; }
    .av-val { font-size: 11px; color: #EAE6D3; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

    .toggle {
      display: inline-flex; align-items: center; gap: 6px; cursor: pointer; font-size: 11.5px; color: #CFC8A3;
    }
    .toggle input { accent-color: rgb(var(--kn-d-pri-rgb, 115, 218, 202)); cursor: pointer; }

    /* ---- Native Theme-Synced Full-Page Mode (matches Antigravity Automations / Plugins) ---- */
    .peek-exit-btn { display: none; }

    .panel.page-mode {
      --st-accent: rgb(var(--kn-d-pri-rgb, 115, 218, 202));
      --st-accent-a: rgba(var(--kn-d-pri-rgb, 115, 218, 202), 0.16);
      --st-accent-b: rgba(var(--kn-d-pri-rgb, 115, 218, 202), 0.42);
      --st-glass: rgba(var(--kn-d-side-rgb, 11, 18, 28), 0.48);
      --st-glass-strong: rgba(var(--kn-d-side-rgb, 11, 18, 28), 0.62);
      --st-card: rgba(255, 255, 255, 0.045);
      --st-card-hover: rgba(255, 255, 255, 0.09);
      --st-border: rgba(255, 255, 255, 0.10);
      --st-ink: var(--kw-fujiWhite, #ECF3F7);
      --st-muted: var(--kw-fujiGray, #A8B8C7);
      max-width: none; max-height: none;
      border-radius: 0;
      border: none;
      background: transparent;
      backdrop-filter: none; -webkit-backdrop-filter: none;
      box-shadow: none;
      color: var(--st-ink);
    }
    .panel.page-mode .header,
    .panel.page-mode .tabs,
    .panel.page-mode .body,
    .panel.page-mode .footer {
      transition: opacity 180ms ease;
    }
    .panel.page-mode.peeking .header,
    .panel.page-mode.peeking .tabs,
    .panel.page-mode.peeking .body,
    .panel.page-mode.peeking .footer {
      opacity: 0;
      pointer-events: none;
    }
    .panel.page-mode.peeking .peek-exit-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      position: fixed;
      left: 50%;
      bottom: 24px;
      transform: translateX(-50%);
      z-index: 20;
      padding: 8px 16px;
      border-radius: 999px;
      border: 1px solid var(--st-accent-b);
      background: var(--st-glass-strong);
      backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px);
      color: var(--st-ink);
      font-size: 12.5px;
      font-weight: 500;
      cursor: pointer;
      box-shadow: 0 8px 28px rgba(0, 0, 0, 0.42);
    }
    .panel.page-mode.peeking .peek-exit-btn:hover {
      background: var(--st-accent-a);
      border-color: var(--st-accent);
      color: #fff;
    }

    .panel.page-mode .header {
      cursor: default;
      width: 100%;
      max-width: none;
      margin: 0;
      padding: 14px 24px 8px;
      background: transparent;
      border-bottom: none;
      box-sizing: border-box;
    }
    .panel.page-mode .header:active { cursor: default; }
    .panel.page-mode .title {
      font-size: 19px;
      font-weight: 500;
      color: var(--st-ink);
      letter-spacing: -0.015em;
      text-shadow: 0 1px 12px rgba(0, 0, 0, 0.5);
    }
    .panel.page-mode .badge {
      font-size: 11px; padding: 3px 9px;
      background: var(--st-glass);
      backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
      border: 1px solid var(--st-border);
      color: var(--st-muted);
    }
    .panel.page-mode .icon-btn {
      padding: 6px 12px; font-size: 12px; font-weight: 500; border-radius: 9px;
      background: var(--st-glass);
      backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
      border: 1px solid var(--st-border);
      color: var(--st-ink);
    }
    .panel.page-mode .icon-btn:hover { background: var(--st-glass-strong); border-color: rgba(255, 255, 255, 0.22); }
    .panel.page-mode .icon-btn.primary { background: var(--st-glass); border-color: var(--st-accent-b); color: var(--st-accent); }
    .panel.page-mode .icon-btn.primary.dirty { background: var(--st-accent); border-color: var(--st-accent); color: #0B121C; font-weight: 600; }

    /* Segmented pill tabs pinned cleanly over Left Wing so center wallpaper stays open */
    .panel.page-mode .tabs {
      width: calc(100% - 48px);
      max-width: 452px;
      margin: 0 0 12px 24px;
      padding: 4px;
      gap: 3px;
      border-radius: 11px;
      background: var(--st-glass);
      backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);
      border: 1px solid var(--st-border);
      box-sizing: border-box;
    }
    .panel.page-mode .tab {
      flex: 1;
      padding: 6px 8px;
      border-radius: 8px;
      border: 1px solid transparent;
      font-size: 12px;
      font-weight: 500;
      color: var(--st-muted);
      white-space: nowrap;
    }
    .panel.page-mode .tab:hover { color: var(--st-ink); background: rgba(255, 255, 255, 0.06); }
    .panel.page-mode .tab.active {
      color: var(--st-ink);
      background: rgba(255, 255, 255, 0.13);
      border-color: rgba(255, 255, 255, 0.14);
      font-weight: 600;
    }

    /* Two-Wing Split Stage: Controls on Left, Open Wallpaper Showcase in Center, Sticky Live Preview on Right */
    .page-stage { display: contents; }
    .preview-wing { display: none; }

    .panel.page-mode .page-stage {
      display: flex;
      justify-content: space-between;
      align-items: stretch;
      gap: 24px;
      flex: 1;
      min-height: 0;
      padding: 0 24px 10px;
      box-sizing: border-box;
      pointer-events: none;
    }
    .panel.page-mode .body {
      flex: 0 1 452px;
      width: 452px;
      max-width: 100%;
      min-height: 0;
      padding: 0 4px 16px 0;
      gap: 12px;
      align-items: stretch;
      pointer-events: auto;
    }
    .panel.page-mode .preview-wing {
      display: flex;
      flex-direction: column;
      align-items: stretch;
      gap: 12px;
      flex: 0 1 404px;
      width: 404px;
      max-height: 100%;
      padding: 0 4px 16px 0;
      overflow-y: auto;
      pointer-events: auto;
      scrollbar-width: thin;
      scrollbar-color: rgba(255, 255, 255, 0.16) transparent;
    }
    .panel.page-mode .preview-wing::-webkit-scrollbar { width: 5px; }
    .panel.page-mode .preview-wing::-webkit-scrollbar-thumb { background: rgba(255, 255, 255, 0.16); border-radius: 99px; }
    .panel.page-mode.peeking .page-stage {
      opacity: 0;
      pointer-events: none;
    }
    .panel.page-mode .page-stage { transition: opacity 180ms ease; }

    /* Live Interactive Preview Card (docked in Right Wing, always visible while scrolling left controls) */
    .pv-hero {
      width: 100%;
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding: 14px;
      border-radius: 14px;
      background: var(--st-glass);
      backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);
      border: 1px solid var(--st-border);
      box-sizing: border-box;
    }
    .pv-hero.collapsed {
      width: fit-content;
      flex-direction: row;
      align-items: center;
      gap: 10px;
      padding: 7px 12px;
      border-radius: 999px;
    }
    .pv-canvas {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 12px;
      border-radius: var(--kn-panel-radius, 12px);
      background: rgba(var(--kn-d-side-rgb, 11, 18, 28), var(--kn-panel-a, 0.42));
      backdrop-filter: var(--kn-backdrop, blur(14px) saturate(135%));
      -webkit-backdrop-filter: var(--kn-backdrop, blur(14px) saturate(135%));
      border: 1px solid rgba(var(--kn-d-blue-rgb, 122, 162, 247), 0.18);
      min-height: 124px;
      justify-content: space-between;
    }
    .pv-msg-row {
      display: flex;
      align-items: flex-start;
      gap: 8px;
    }
    .pv-msg-row.user { justify-content: flex-end; }
    .pv-av {
      width: 24px; height: 24px;
      flex-shrink: 0;
      overflow: hidden;
      border: 1px solid rgba(255, 255, 255, 0.22);
      background: rgba(var(--kn-d-sel-rgb, 30, 66, 94), 0.72);
      display: flex; align-items: center; justify-content: center;
      font-size: 11px; color: var(--st-ink);
    }
    .pv-av img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .pv-user-bubble {
      padding: 6px 10px;
      border-radius: var(--kn-card-radius, 10px);
      background: rgba(var(--kn-d-sel-rgb, 30, 66, 94), var(--kn-user-a, 0.62));
      border: 1px solid rgba(var(--kn-d-pri-rgb, 115, 218, 202), 0.24);
      font-size: 11.5px;
      color: var(--st-ink);
    }
    .pv-ai-card {
      flex: 1;
      padding: 8px 10px;
      border-radius: var(--kn-card-radius, 10px);
      background: rgba(var(--kn-d-surf-rgb, 15, 25, 38), var(--kn-chat-a, 0.65));
      border: 1px solid rgba(var(--kn-d-blue-rgb, 122, 162, 247), 0.16);
      font-size: 11.5px;
      color: var(--st-ink);
      display: flex;
      flex-direction: column;
      gap: 5px;
    }
    .pv-code {
      padding: 4px 7px;
      border-radius: 6px;
      background: rgba(var(--kn-d-side-rgb, 11, 18, 28), var(--kn-code-a, 0.78));
      border: 1px solid rgba(255, 255, 255, 0.08);
      font-family: ui-monospace, Consolas, monospace;
      font-size: 10.5px;
      color: var(--st-accent);
    }
    .pv-composer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 6px 10px;
      border-radius: 10px;
      background: rgba(var(--kn-d-surf-rgb, 15, 25, 38), var(--kn-comp-a, 0.68));
      border: 1px solid rgba(255, 255, 255, 0.12);
      font-size: 11px;
      color: var(--st-muted);
    }
    .pv-send {
      padding: 2px 8px;
      border-radius: 6px;
      background: var(--st-accent);
      color: #0B121C;
      font-weight: 600;
      font-size: 10.5px;
    }
    .pv-meta {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 8px;
      padding: 4px 2px;
    }
    .pv-kicker { font-size: 10.5px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.06em; color: var(--st-muted); }
    .pv-heading { font-size: 16px; font-weight: 600; color: var(--st-ink); line-height: 1.25; }
    .pv-sub { font-size: 11.5px; color: var(--st-muted); line-height: 1.4; }
    .pv-actions { display: flex; gap: 6px; flex-wrap: wrap; }

    /* Content Sections — airy single-layer glass cards inside Left Wing */
    .panel.page-mode .sec {
      width: 100%;
      max-width: none;
      padding: 14px 15px;
      gap: 10px;
      background: var(--st-glass);
      backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);
      border: 1px solid var(--st-border);
      border-radius: 14px;
      box-sizing: border-box;
    }
    .panel.page-mode .sec-title {
      font-size: 12px;
      font-weight: 600;
      letter-spacing: 0.02em;
      text-transform: none;
      color: var(--st-ink);
    }
    .panel.page-mode .hint { font-size: 11.5px; color: var(--st-muted); }

    .panel.page-mode .prof-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
    }
    .panel.page-mode .profile-card {
      padding: 10px 11px;
      gap: 5px;
      border-radius: 11px;
      background: var(--st-card);
      border: 1px solid rgba(255, 255, 255, 0.08);
    }
    .panel.page-mode .profile-card:hover {
      border-color: rgba(255, 255, 255, 0.20);
      background: var(--st-card-hover);
    }
    .panel.page-mode .profile-card.active {
      border-color: var(--st-accent);
      background: var(--st-accent-a);
      box-shadow: none;
    }
    .panel.page-mode .pname { font-size: 12.5px; font-weight: 600; color: var(--st-ink); }
    .panel.page-mode .pdesc { font-size: 10.5px; color: var(--st-muted); }

    .panel.page-mode .lib-grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px;
      max-height: 280px;
    }

    @media (max-width: 960px) {
      .panel.page-mode .page-stage { flex-direction: column; overflow-y: auto; }
      .panel.page-mode .body { width: 100%; flex: 0 0 auto; overflow-y: visible; }
      .panel.page-mode .preview-wing { width: 100%; flex: 0 0 auto; align-items: stretch; overflow-y: visible; }
      .panel.page-mode .tabs { max-width: none; margin: 0 24px 12px; }
    }
    .panel.page-mode .lib-item {
      border-radius: 10px;
      border-color: rgba(255, 255, 255, 0.12);
      background: var(--st-card);
    }
    .panel.page-mode .lib-item.active {
      border-color: var(--st-accent);
      box-shadow: 0 0 0 1px var(--st-accent);
    }

    .panel.page-mode .btn {
      padding: 7px 12px; font-size: 12px; font-weight: 500; border-radius: 9px;
      background: rgba(255, 255, 255, 0.07);
      border-color: rgba(255, 255, 255, 0.11);
      color: var(--st-ink);
    }
    .panel.page-mode .btn:hover:not(:disabled) {
      background: rgba(255, 255, 255, 0.13);
      border-color: rgba(255, 255, 255, 0.22);
    }
    .panel.page-mode .btn.accent,
    .panel.page-mode .btn.gold,
    .panel.page-mode .btn.active {
      background: var(--st-accent-a);
      border-color: var(--st-accent-b);
      color: var(--st-accent);
    }
    .panel.page-mode .btn.accent:hover:not(:disabled),
    .panel.page-mode .btn.gold:hover:not(:disabled) {
      background: rgba(var(--kn-d-pri-rgb, 115, 218, 202), 0.28);
      color: #fff;
    }
    .panel.page-mode .btn.sm { padding: 5px 10px; font-size: 11.5px; }

    .panel.page-mode input[type="text"],
    .panel.page-mode textarea,
    .panel.page-mode select {
      padding: 8px 11px; font-size: 12.5px; border-radius: 9px;
      background: rgba(0, 0, 0, 0.26);
      border-color: rgba(255, 255, 255, 0.12);
      color: var(--st-ink);
    }
    .panel.page-mode input[type="text"]:focus,
    .panel.page-mode textarea:focus,
    .panel.page-mode select:focus { border-color: var(--st-accent); }

    .panel.page-mode .slider-head { font-size: 12.5px; color: var(--st-ink); }
    .panel.page-mode .slider-val { color: var(--st-accent); }
    .panel.page-mode input[type="range"] { background: rgba(255, 255, 255, 0.14); }
    .panel.page-mode input[type="range"]::-webkit-slider-thumb { background: var(--st-accent); border-color: #0B121C; }

    .panel.page-mode .seg {
      background: rgba(0, 0, 0, 0.24);
      border-color: rgba(255, 255, 255, 0.09);
      padding: 3px;
    }
    .panel.page-mode .seg button { font-size: 12px; padding: 6px 10px; color: var(--st-muted); }
    .panel.page-mode .seg button.active { background: rgba(255, 255, 255, 0.13); color: var(--st-ink); }

    /* Floating compact status pill instead of heavy full-width footer bar */
    .panel.page-mode .footer {
      width: fit-content;
      max-width: 812px;
      margin: 0 auto 12px;
      padding: 5px 14px;
      gap: 14px;
      border-radius: 999px;
      background: var(--st-glass-strong);
      backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
      border: 1px solid var(--st-border);
      font-size: 11px;
      color: var(--st-muted);
    }

    :host-context(body.theme-light) .panel.page-mode,
    :host-context(html[data-kn-light]) .panel.page-mode {
      --st-accent: rgb(var(--kn-l-pri-rgb, 28, 107, 120));
      --st-accent-a: rgba(var(--kn-l-pri-rgb, 28, 107, 120), 0.13);
      --st-accent-b: rgba(var(--kn-l-pri-rgb, 28, 107, 120), 0.36);
      --st-glass: rgba(var(--kn-l-over-rgb, 237, 246, 248), 0.66);
      --st-glass-strong: rgba(var(--kn-l-over-rgb, 237, 246, 248), 0.84);
      --st-card: rgba(255, 255, 255, 0.50);
      --st-card-hover: rgba(255, 255, 255, 0.76);
      --st-border: rgba(var(--kn-l-pri-rgb, 28, 107, 120), 0.18);
      --st-ink: var(--kl-ink1, #1F3240);
      --st-muted: var(--kl-ink2, #4E6676);
    }
    :host-context(body.theme-light) .panel.page-mode .title,
    :host-context(html[data-kn-light]) .panel.page-mode .title { text-shadow: none; }
    :host-context(body.theme-light) .panel.page-mode .pv-canvas,
    :host-context(html[data-kn-light]) .panel.page-mode .pv-canvas {
      background: rgba(var(--kn-l-over-rgb, 237, 246, 248), var(--kn-panel-a, 0.42));
    }
    :host-context(body.theme-light) .panel.page-mode .pv-ai-card,
    :host-context(html[data-kn-light]) .panel.page-mode .pv-ai-card {
      background: rgba(var(--kn-l-surf-rgb, 243, 250, 251), var(--kn-chat-a, 0.65));
    }
    :host-context(body.theme-light) .panel.page-mode .pv-composer,
    :host-context(html[data-kn-light]) .panel.page-mode .pv-composer {
      background: rgba(var(--kn-l-surf-rgb, 243, 250, 251), var(--kn-comp-a, 0.68));
    }
    :host-context(body.theme-light) .panel.page-mode input[type="text"],
    :host-context(html[data-kn-light]) .panel.page-mode input[type="text"],
    :host-context(body.theme-light) .panel.page-mode textarea,
    :host-context(html[data-kn-light]) .panel.page-mode textarea,
    :host-context(body.theme-light) .panel.page-mode select,
    :host-context(html[data-kn-light]) .panel.page-mode select {
      background: rgba(255, 255, 255, 0.65);
      border-color: rgba(var(--kn-l-pri-rgb, 28, 107, 120), 0.22);
    }
    :host-context(body.theme-light) .panel.page-mode .tab.active,
    :host-context(html[data-kn-light]) .panel.page-mode .tab.active {
      background: rgba(255, 255, 255, 0.82);
      color: var(--st-ink);
    }
  `;

  shadow.appendChild(el("style", { text: STUDIO_CSS }));

  // Trigger Pill
  const pill = el("button", { type: "button", class: "pill", title: t("Mở Theme Studio (Ctrl+Alt+K)", "Open Theme Studio (Ctrl+Alt+K)") }, ["🎨 Theme Studio"]);
  shadow.appendChild(pill);

  // Main Panel
  const panel = el("div", { class: "panel" });
  const titleBadge = el("span", { class: "badge", text: "kanagawa-wave" });
  const modeBadge = el("span", { class: "badge", text: initialModeIsLight ? "☀️ Light" : "🌙 Dark" });
  const langBtn = el("button", {
    type: "button",
    class: "icon-btn",
    text: isEn() ? "🌐 EN" : "🌐 VI",
    title: t("Chuyển sang English (EN)", "Switch to Tiếng Việt (VI)"),
    onClick: () => {
      const d = state.draft;
      if (!d) return;
      d.studio = d.studio || {};
      d.studio.language = d.studio.language === "en" ? "vi" : "en";
      commitDraft({ isCommit: true, forceDisk: true });
      renderAll();
    },
  });
  const peekBtn = el("button", {
    type: "button",
    class: "icon-btn",
    text: t("👁 Xem nền", "👁 Peek"),
    title: t("Ẩn tạm giao diện để xem hình nền trực tiếp", "Temporarily hide controls to inspect live wallpaper"),
    onClick: () => {
      state.peeking = !state.peeking;
      panel.classList.toggle("peeking", state.peeking);
    },
  });
  const peekExitBtn = el("button", {
    type: "button",
    class: "peek-exit-btn",
    text: t("↩ Quay lại Theme Studio", "↩ Back to Theme Studio"),
    onClick: () => {
      state.peeking = false;
      panel.classList.remove("peeking");
    },
  });
  const saveBtn = el("button", { type: "button", class: "icon-btn primary", text: t("Lưu", "Save") });
  const revertBtn = el("button", { type: "button", class: "icon-btn", text: t("↺ Hoàn tác", "↺ Revert"), title: t("Hủy thay đổi chưa lưu", "Discard unsaved changes") });
  const closeBtn = el("button", { type: "button", class: "icon-btn danger", text: "✕" });

  const header = el("div", { class: "header" }, [
    el("div", { class: "title-wrap" }, [
      el("span", { class: "title", text: "Theme Studio" }),
      titleBadge,
      modeBadge,
    ]),
    el("div", { class: "hbtns" }, [peekBtn, langBtn, revertBtn, saveBtn, closeBtn]),
  ]);

  const TABS = [
    ["profiles", "Hồ sơ", "Profiles"],
    ["wallpaper", "Hình nền", "Wallpaper"],
    ["surfaces", "Kính & Mờ", "Surfaces"],
    ["colors", "Màu & Avatar", "Colors & Avatars"],
    ["advanced", "Nâng cao", "Advanced"],
  ];
  const tabsBar = el("div", { class: "tabs" });
  const tabBtns = {};
  for (const [id, labelVi, labelEn] of TABS) {
    const b = el("button", {
      type: "button",
      class: "tab" + (state.activeTab === id ? " active" : ""),
      text: t(labelVi, labelEn),
      onClick: () => {
        state.activeTab = id;
        for (const [k, btn] of Object.entries(tabBtns)) btn.classList.toggle("active", k === id);
        if (id === "wallpaper" || id === "colors") void ensureLibraryThumbs();
        renderBody();
      },
    });
    tabBtns[id] = b;
    tabsBar.appendChild(b);
  }

  const body = el("div", { class: "body" });
  const previewWing = el("div", { class: "preview-wing" });
  const pageStage = el("div", { class: "page-stage" }, [body, previewWing]);
  function appendRightOrBody(node) {
    if (panel.classList.contains("page-mode")) previewWing.appendChild(node);
    else body.appendChild(node);
  }
  const statusSpan = el("span", { class: "status-ok", text: t("Sẵn sàng (Ctrl+Alt+K)", "Ready (Ctrl+Alt+K)") });
  const shortcutHint = el("span", { text: t("Phím tắt: Ctrl+Alt+K", "Shortcut: Ctrl+Alt+K") });
  const footer = el("div", { class: "footer" }, [statusSpan, shortcutHint]);

  panel.appendChild(header);
  panel.appendChild(tabsBar);
  panel.appendChild(pageStage);
  panel.appendChild(footer);
  panel.appendChild(peekExitBtn);
  shadow.appendChild(panel);
  (document.body || document.documentElement).appendChild(host);

  function setStatus(text, kind = "ok") {
    state.statusText = text;
    state.statusKind = kind;
    statusSpan.textContent = text;
    statusSpan.className = "status-" + kind;
  }

  function updateBadgesAndButtons() {
    const d = state.draft;
    if (d) {
      titleBadge.textContent = d.activeProfile || d.preset || "custom";
    }
    modeBadge.textContent = isLightDomMode() ? "☀️ Light" : "🌙 Dark";
    const anyDirty = state.dirty || state.customCssDirty;
    saveBtn.classList.toggle("dirty", anyDirty);
    saveBtn.textContent = anyDirty ? t("Lưu*", "Save*") : t("Lưu", "Save");
    peekBtn.textContent = t("👁 Xem nền", "👁 Peek");
    peekExitBtn.textContent = t("↩ Quay lại Theme Studio", "↩ Back to Theme Studio");
    revertBtn.textContent = t("↺ Hoàn tác", "↺ Revert");
    revertBtn.title = t("Hủy thay đổi chưa lưu", "Discard unsaved changes");
    revertBtn.style.display = anyDirty ? "inline-flex" : "none";
    langBtn.textContent = isEn() ? "🌐 EN" : "🌐 VI";
    langBtn.title = t("Chuyển sang English (EN)", "Switch to Tiếng Việt (VI)");
    pill.title = t("Mở Theme Studio (Ctrl+Alt+K)", "Open Theme Studio (Ctrl+Alt+K)");
    shortcutHint.textContent = t("Phím tắt: Ctrl+Alt+K", "Shortcut: Ctrl+Alt+K");
    if (!state.statusText || state.statusText === "Sẵn sàng (Ctrl+Alt+K)" || state.statusText === "Ready (Ctrl+Alt+K)") {
      statusSpan.textContent = t("Sẵn sàng (Ctrl+Alt+K)", "Ready (Ctrl+Alt+K)");
    }
    for (const [id, labelVi, labelEn] of TABS) {
      if (tabBtns[id]) tabBtns[id].textContent = t(labelVi, labelEn);
    }
  }

  // --- Dragging Panel ---
  let dragging = false, dX = 0, dY = 0, pLeft = 0, pTop = 0, savedPos = null, dragPointerId = null;

  function applyPos(left, top) {
    const w = panel.offsetWidth || 460;
    const h = panel.offsetHeight || 500;
    const maxLeft = Math.max(8, window.innerWidth - w - 8);
    const maxTop = Math.max(8, window.innerHeight - h - 8);
    const cl = Math.max(8, Math.min(maxLeft, left));
    const ct = Math.max(8, Math.min(maxTop, top));
    panel.style.left = cl + "px";
    panel.style.top = ct + "px";
    panel.style.right = "auto";
    panel.style.bottom = "auto";
    savedPos = { left: cl, top: ct };
  }

  function stopHeaderDrag() {
    if (!dragging) return;
    dragging = false;
    if (dragPointerId !== null) {
      try { header.releasePointerCapture(dragPointerId); } catch {}
      dragPointerId = null;
    }
  }

  header.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || panel.classList.contains("page-mode")) return;
    if (e.target && typeof e.target.closest === "function" && e.target.closest("button")) return;
    dragging = true;
    dragPointerId = e.pointerId;
    dX = e.clientX;
    dY = e.clientY;
    const r = panel.getBoundingClientRect();
    pLeft = r.left;
    pTop = r.top;
    try { header.setPointerCapture(e.pointerId); } catch {}
    e.preventDefault();
  });

  const onPointerMove = (e) => {
    if (!dragging) return;
    applyPos(pLeft + (e.clientX - dX), pTop + (e.clientY - dY));
  };
  const onPointerUp = () => {
    stopHeaderDrag();
    endControlDrag();
  };
  const onPointerCancel = () => {
    stopHeaderDrag();
    endControlDrag();
  };
  const onWindowBlur = () => {
    stopHeaderDrag();
    endControlDrag();
  };
  let pageResizeObserver = null;
  let observedMainEl = null;

  function findMainPageContainer() {
    const el = document.querySelector('[data-main-content-body]');
    if (!el || !el.isConnected) return null;
    const r = el.getBoundingClientRect();
    return (r.width > 300 && r.height > 240) ? el : null;
  }

  function syncPageBounds() {
    if (!panel.classList.contains("open")) return;
    const mainEl = findMainPageContainer();
    if (!mainEl) {
      panel.classList.remove("page-mode");
      document.documentElement.toggleAttribute("data-kn-studio-open", false);
      panel.style.width = "";
      panel.style.height = "";
      if (savedPos) applyPos(savedPos.left, savedPos.top);
      return;
    }
    const r = mainEl.getBoundingClientRect();
    panel.classList.add("page-mode");
    document.documentElement.toggleAttribute("data-kn-studio-open", true);
    panel.style.left = Math.round(r.left) + "px";
    panel.style.top = Math.round(r.top) + "px";
    panel.style.width = Math.round(r.width) + "px";
    panel.style.height = Math.round(r.height) + "px";
    panel.style.right = "auto";
    panel.style.bottom = "auto";
    if (typeof ResizeObserver === "function") {
      if (!pageResizeObserver) {
        pageResizeObserver = new ResizeObserver(() => syncPageBounds());
      }
      if (observedMainEl !== mainEl) {
        if (observedMainEl) {
          try { pageResizeObserver.unobserve(observedMainEl); } catch {}
        }
        try { pageResizeObserver.observe(mainEl); } catch {}
        observedMainEl = mainEl;
      }
    }
  }

  function detachPageObserver() {
    if (pageResizeObserver) {
      pageResizeObserver.disconnect();
      pageResizeObserver = null;
      observedMainEl = null;
    }
  }

  const onWindowResize = () => {
    if (!panel.classList.contains("open")) return;
    if (panel.classList.contains("page-mode")) syncPageBounds();
    else if (savedPos) applyPos(savedPos.left, savedPos.top);
  };

  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", onPointerUp);
  window.addEventListener("pointercancel", onPointerCancel);
  window.addEventListener("blur", onWindowBlur);
  window.addEventListener("resize", onWindowResize);

  // --- Open / Close / Hotkey ---
  async function openPanel() {
    panel.classList.add("open");
    host.style.zIndex = "2147483636";
    pill.classList.add("hidden");
    syncPageBounds();
    updatePillVisibility();
    if (!state.config) {
      await refreshState();
    } else {
      renderAll();
      if (state.activeTab === "wallpaper" || state.activeTab === "colors") {
        void ensureLibraryThumbs();
      }
    }
  }

  function closePanel() {
    stopHeaderDrag();
    clearLiveOnlineWallpaperPreview();
    detachPageObserver();
    state.peeking = false;
    panel.classList.remove("open", "page-mode", "peeking");
    document.documentElement.toggleAttribute("data-kn-studio-open", false);
    panel.style.width = "";
    panel.style.height = "";
    host.style.zIndex = "2147483630";
    updatePillVisibility();
  }

  const SIDEBAR_BTN_ID = "kn-studio-sidebar-btn";
  const sidebarMountTimers = [];

  function findNewConversationAnchor() {
    const sidebars = document.querySelectorAll('[data-testid="conversation-list-sidebar"], div[role="navigation"][aria-label="Sidebar"]');
    for (const sb of sidebars) {
      if (!sb || !sb.isConnected) continue;
      const byTestId = sb.querySelector('[data-testid*="new-conversation"], [data-testid*="new-chat"]');
      if (byTestId) return byTestId;
      const btns = sb.querySelectorAll('button, a, [role="button"]');
      for (const b of btns) {
        const txt = String(b.textContent || "").replace(/\s+/g, " ").trim();
        if (/^(?:\+\s*)?(new conversation|new chat|cuộc trò chuyện mới)$/i.test(txt)) {
          return b;
        }
      }
    }
    return null;
  }

  function createSidebarStudioButton() {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", "15");
    svg.setAttribute("height", "15");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.8");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    svg.style.flexShrink = "0";
    svg.style.opacity = "0.86";
    const p1 = document.createElementNS(ns, "path");
    p1.setAttribute("d", "M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z");
    svg.appendChild(p1);
    for (const [cx, cy] of [["13.5", "6.5"], ["17.5", "10.5"], ["6.5", "12.5"], ["8.5", "7.5"]]) {
      const c = document.createElementNS(ns, "circle");
      c.setAttribute("cx", cx);
      c.setAttribute("cy", cy);
      c.setAttribute("r", ".9");
      c.setAttribute("fill", "currentColor");
      svg.appendChild(c);
    }
    const label = document.createElement("span");
    label.textContent = "Theme Studio";
    const btn = document.createElement("button");
    btn.id = SIDEBAR_BTN_ID;
    btn.type = "button";
    btn.title = "Theme Studio (Ctrl+Alt+K)";
    btn.appendChild(svg);
    btn.appendChild(label);
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (panel.classList.contains("open")) closePanel();
      else openPanel();
    });
    return btn;
  }

  function ensureSidebarStudioButton() {
    const anchor = findNewConversationAnchor();
    if (!anchor) return false;
    let insertAfter = anchor;
    try {
      const parent = anchor.parentElement;
      if (parent) {
        const ps = getComputedStyle(parent);
        if (ps.display.includes("flex") && ps.flexDirection === "row") {
          insertAfter = parent;
        }
      }
    } catch {}
    let btn = document.getElementById(SIDEBAR_BTN_ID);
    if (btn && insertAfter.nextElementSibling === btn) return true;
    if (!btn) btn = createSidebarStudioButton();
    try {
      insertAfter.insertAdjacentElement("afterend", btn);
      return true;
    } catch {
      return false;
    }
  }

  function updatePillVisibility() {
    const cfg = state.draft || state.config;
    const show = !cfg || !cfg.studio || cfg.studio.showTriggerPill !== false;
    const mountedInSidebar = ensureSidebarStudioButton();
    const sbBtn = document.getElementById(SIDEBAR_BTN_ID);
    if (sbBtn) {
      sbBtn.style.display = show ? "" : "none";
      sbBtn.classList.toggle("active", panel.classList.contains("open"));
    }
    pill.classList.toggle("hidden", !show || mountedInSidebar || panel.classList.contains("open"));
    pill.classList.remove("pos-bottom-left", "pos-top-right");
    const pos = cfg && cfg.studio && cfg.studio.pillPosition;
    if (pos === "bottom-left") pill.classList.add("pos-bottom-left");
    else if (pos === "top-right") pill.classList.add("pos-top-right");
  }

  const onDocumentSidebarClick = (e) => {
    const target = e && e.target;
    if (!target || !target.closest) return;
    if (target.closest('[data-testid="sidebar-toggle"]')) {
      sidebarMountTimers.push(setTimeout(() => {
        updatePillVisibility();
        syncPageBounds();
      }, 150));
      return;
    }
    // Switching to any other sidebar navigation item / conversation closes Theme Studio page natively
    if (panel.classList.contains("open") && panel.classList.contains("page-mode")) {
      const inSidebar = target.closest('[data-testid="conversation-list-sidebar"], div[role="navigation"][aria-label="Sidebar"]');
      if (inSidebar && !target.closest("#" + SIDEBAR_BTN_ID)) {
        const navItem = target.closest('a, button, [role="button"], [role="listitem"], [data-project-card="true"]');
        if (navItem) {
          closePanel();
        }
      }
    }
  };
  document.addEventListener("click", onDocumentSidebarClick, { passive: true, capture: true });
  for (const delay of [0, 350, 1000, 2200]) {
    sidebarMountTimers.push(setTimeout(() => updatePillVisibility(), delay));
  }

  pill.addEventListener("click", openPanel);
  closeBtn.addEventListener("click", closePanel);
  saveBtn.addEventListener("click", () => { void saveAllPending(); });
  revertBtn.addEventListener("click", () => {
    if (!state.config) return;
    clearTimeout(saveDebounce);
    draftRevision++;
    syncDraftFromConfig(state.config);
    state.dirty = false;
    if (state.customCssDirty) {
      state.customCss = state.savedCustomCss;
      state.customCssDirty = false;
    }
    applyLivePreview(state.draft);
    renderAll();
    setStatus(t("Đã hoàn tác thay đổi", "Reverted unsaved changes"), "ok");
  });

  const APP_POPUP_SELECTOR =
    '[data-mention-menu], #typeahead-menu:not(:empty), [role="listbox"]:not(:empty), [role="menu"]:not(:empty), [role="dialog"], [role="alertdialog"]';

  function isPopupVisible(node) {
    if (!node || node.isConnected === false) return false;
    if (typeof node.getClientRects === "function" && node.getClientRects().length === 0) return false;
    if (typeof window.getComputedStyle === "function") {
      const cs = window.getComputedStyle(node);
      if (cs && (cs.display === "none" || cs.visibility === "hidden")) return false;
    }
    if (typeof node.getBoundingClientRect === "function") {
      const r = node.getBoundingClientRect();
      if (r && (r.width <= 0 || r.height <= 0)) return false;
    }
    return true;
  }

  function hasVisibleAppPopup() {
    if (typeof document.querySelectorAll === "function") {
      const nodes = document.querySelectorAll(APP_POPUP_SELECTOR);
      if (nodes && typeof nodes.length === "number" && nodes.length > 0) {
        for (let i = 0; i < nodes.length; i++) {
          if (isPopupVisible(nodes[i])) return true;
        }
        return false;
      }
    }
    if (typeof document.querySelector === "function") {
      const fallback = document.querySelector(APP_POPUP_SELECTOR);
      return Boolean(fallback && isPopupVisible(fallback));
    }
    return false;
  }

  const onKeyDown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.altKey && (e.key === "k" || e.key === "K" || e.code === "KeyK")) {
      e.preventDefault();
      if (panel.classList.contains("open")) closePanel();
      else openPanel();
    } else if (e.key === "Escape" && panel.classList.contains("open")) {
      if (e.defaultPrevented) return;
      if (hasVisibleAppPopup()) return;
      closePanel();
    }
  };
  window.addEventListener("keydown", onKeyDown);

  async function refreshState() {
    try {
      setStatus(t("Đang tải cấu hình...", "Loading configuration..."), "busy");
      const data = await sendCommand("get-state");
      applyReceivedState(data, { force: true });
      if (state.activeTab === "wallpaper" || state.activeTab === "colors") {
        void ensureLibraryThumbs();
      }
      setStatus(t("Đã đồng bộ", "Synced"), "ok");
    } catch (e) {
      setStatus(t("Lỗi kết nối: ", "Connection error: ") + e.message, "err");
    }
  }

  let thumbsLoading = false;
  let thumbsNeedRecheck = false;
  async function ensureLibraryThumbs() {
    if (!state.library.length) return;
    if (thumbsLoading) {
      thumbsNeedRecheck = true;
      return;
    }
    const missing = state.library.filter(
      (x) => !state.thumbs[x.id] && state.thumbAttempted[x.id] !== x.mtimeMs
    );
    if (!missing.length) return;
    thumbsLoading = true;
    try {
      const batch = missing.slice(0, 80);
      const ids = batch.map((x) => x.id);
      const data = await sendCommand("get-library-thumbs", { ids });
      const returned = (data && data.thumbs) || {};
      for (const item of batch) {
        if (!returned[item.id]) {
          state.thumbAttempted[item.id] = item.mtimeMs;
        }
      }
      state.thumbs = { ...state.thumbs, ...returned };
      if ((state.activeTab === "wallpaper" || state.activeTab === "colors") && activeDragCount === 0) {
        renderBody();
      }
      if (missing.length > 80) thumbsNeedRecheck = true;
    } catch {} finally {
      thumbsLoading = false;
      if (thumbsNeedRecheck) {
        thumbsNeedRecheck = false;
        void ensureLibraryThumbs();
      }
    }
  }

  // --- Drag Tracking for Sliders / Color Pickers ---
  function beginControlDrag() {
    activeDragCount++;
  }
  function endControlDrag() {
    if (activeDragCount > 0) activeDragCount = 0;
    if (pendingDeferredRender) {
      pendingDeferredRender = false;
      renderAll();
    }
  }

  // --- Shared UI Controls ---
  function slider(label, value, min, max, step, unit, onInput) {
    const valSpan = el("span", { class: "slider-val", text: `${value}${unit}` });
    const inp = el("input", {
      type: "range", min, max, step, value,
      onPointerdown: beginControlDrag,
      onPointerup: endControlDrag,
      onBlur: endControlDrag,
      onInput: (e) => {
        const v = Number(e.target.value);
        valSpan.textContent = `${v}${unit}`;
        onInput(v, false);
      },
      onChange: (e) => {
        const v = Number(e.target.value);
        valSpan.textContent = `${v}${unit}`;
        endControlDrag();
        onInput(v, true);
      },
    });
    return el("div", { class: "slider-row" }, [
      el("div", { class: "slider-head" }, [el("span", { text: label }), valSpan]),
      inp,
    ]);
  }

  function colorPicker(label, hexValue, onChange) {
    const initialHex = normalizeHex(hexValue) || "#000000";
    const hexInp = el("input", {
      type: "text",
      class: "color-hex-inp",
      value: initialHex,
      maxlength: "7",
      title: t("Nhập mã màu #RRGGBB", "Enter hex color #RRGGBB"),
      onInput: (e) => {
        const parsed = normalizeHex(e.target.value);
        if (parsed) {
          colorInp.value = parsed;
          onChange(parsed, false);
        }
      },
      onChange: (e) => {
        const parsed = normalizeHex(e.target.value);
        if (parsed) {
          e.target.value = parsed;
          colorInp.value = parsed;
          onChange(parsed, true);
        } else {
          e.target.value = colorInp.value.toUpperCase();
        }
      },
    });
    const colorInp = el("input", {
      type: "color",
      value: initialHex,
      onPointerdown: beginControlDrag,
      onBlur: endControlDrag,
      onInput: (e) => {
        const v = e.target.value.toUpperCase();
        hexInp.value = v;
        onChange(v, false);
      },
      onChange: (e) => {
        const v = e.target.value.toUpperCase();
        hexInp.value = v;
        endControlDrag();
        onChange(v, true);
      },
    });
    return el("div", { class: "color-item" }, [
      el("label", { text: label, title: label }),
      el("div", { class: "color-right" }, [hexInp, colorInp]),
    ]);
  }

  async function pickNativeImage(target) {
    if (pickingImage) return;
    pickingImage = true;
    try {
      setStatus(t("Đang mở hộp thoại chọn ảnh...", "Opening image picker..."), "busy");
      const data = await sendCommand("pick-image", { target, config: state.draft }, 0);
      if (data && data.canceled) {
        setStatus(t("Đã hủy chọn ảnh", "Image selection canceled"), "ok");
        return;
      }
      if (data) {
        draftRevision++;
        applyReceivedState(data, { force: true });
      }
      setStatus(t("Đã cập nhật ảnh!", "Image updated!"), "ok");
    } catch (e) {
      setStatus(t("Lỗi chọn ảnh: ", "Image picker error: ") + e.message, "err");
    } finally {
      pickingImage = false;
    }
  }

  async function uploadDroppedFile(file, target) {
    if (!file) return;
    const fileType = String(file.type || "").toLowerCase();
    const fileName = String(file.name || "drop.png");
    if (fileType ? !fileType.startsWith("image/") : !ALLOWED_IMAGE_EXT_RE.test(fileName)) {
      setStatus(t("Chỉ hỗ trợ file ảnh (.png, .jpg, .webp, .avif, .gif, .svg, .bmp)", "Only image files supported (.png, .jpg, .webp, .avif, .gif, .svg, .bmp)"), "err");
      return;
    }
    if (!file.size) {
      setStatus(t("File ảnh rỗng hoặc không hợp lệ", "Image file is empty or invalid"), "err");
      return;
    }
    if (file.size > MAX_DROP_FILE_BYTES) {
      setStatus(t("Ảnh vượt quá giới hạn 15 MB (", "Image exceeds 15 MB limit (") + (file.size / (1024 * 1024)).toFixed(1) + " MB)", "err");
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => setStatus(t("Không thể đọc file ảnh (thư mục hoặc file bị khóa)", "Could not read image file (locked or inaccessible)"), "err");
    reader.onabort = () => setStatus(t("Đã hủy đọc file ảnh", "Image read aborted"), "err");
    reader.onload = async () => {
      try {
        const dataUrl = String(reader.result || "");
        if (!dataUrl || !/^data:image\//i.test(dataUrl)) {
          setStatus(t("Dữ liệu file không phải ảnh hợp lệ", "File data is not a valid image"), "err");
          return;
        }
        if (dataUrl.length > MAX_DATA_URL_CHARS) {
          setStatus(t("Ảnh sau mã hóa vượt quá giới hạn dung lượng (22 MB)", "Encoded image exceeds 22 MB limit"), "err");
          return;
        }
        const chunkSize = Math.max(49152, Math.ceil(dataUrl.length / 400));
        const total = Math.max(1, Math.ceil(dataUrl.length / chunkSize));
        const uploadId = "up-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
        setStatus(t(`Đang tải ảnh (${Math.round(file.size / 1024)} KB)...`, `Uploading image (${Math.round(file.size / 1024)} KB)...`), "busy");
        let lastRes = null;
        for (let i = 0; i < total; i++) {
          if (total > 1) setStatus(t(`Đang tải ảnh (${i + 1}/${total})...`, `Uploading image (${i + 1}/${total})...`), "busy");
          const payload = {
            uploadId,
            filename: fileName,
            target,
            index: i,
            total,
            data: dataUrl.slice(i * chunkSize, (i + 1) * chunkSize),
          };
          if (i === 0 || i === total - 1) payload.config = state.draft;
          lastRes = await sendCommand("upload-chunk", payload);
        }
        if (lastRes && lastRes.complete !== false) {
          draftRevision++;
          applyReceivedState(lastRes, { force: true });
          setStatus(t("Đã áp dụng ảnh kéo-thả!", "Dropped image applied!"), "ok");
        } else {
          setStatus(t("Tải ảnh chưa hoàn tất", "Image upload incomplete"), "err");
        }
      } catch (e) {
        setStatus(t("Lỗi tải ảnh: ", "Upload error: ") + e.message, "err");
      }
    };
    reader.readAsDataURL(file);
  }

  function clearLiveOnlineWallpaperPreview() {
    state.wpOnline.liveBg = false;
    const st = document.getElementById("kn-studio-online-preview");
    if (st) st.remove();
  }

  function setLiveOnlineWallpaperPreview(thumbDataUrl) {
    if (!thumbDataUrl || !/^data:image\//i.test(thumbDataUrl)) {
      clearLiveOnlineWallpaperPreview();
      return;
    }
    let st = document.getElementById("kn-studio-online-preview");
    if (!st) {
      st = document.createElement("style");
      st.id = "kn-studio-online-preview";
      (document.head || document.documentElement).appendChild(st);
    }
    const safeUrl = thumbDataUrl.replace(/["\\\r\n]/g, "");
    st.textContent = `html::before, html[data-kn-light]::before { background-image: url("${safeUrl}") !important; opacity: 1 !important; }`;
    state.wpOnline.liveBg = true;
  }

  async function importImageUrl(rawUrl, target) {
    const cleanUrl = String(rawUrl || "").trim();
    if (!cleanUrl) {
      setStatus(t("Hãy dán link ảnh (hoặc link Pin Pinterest)", "Paste an image URL (or Pinterest Pin link)"), "err");
      return;
    }
    if (state.importingUrl) return;
    state.importingUrl = true;
    setStatus(t("Đang tải ảnh từ URL về thư viện...", "Downloading image from URL..."), "busy");
    try {
      const data = await sendCommand("import-url", { url: cleanUrl, target, config: state.draft });
      draftRevision++;
      clearLiveOnlineWallpaperPreview();
      state.wpOnline.previewItem = null;
      state.avOnline.previewItem = null;
      applyReceivedState(data, { force: true });
      if (target === "userAvatar" || target === "agentAvatar") state.avUrlInput = "";
      else state.wpUrlInput = "";
      setStatus(t("Đã tải ảnh & áp dụng thành công!", "Image downloaded & applied!"), "ok");
      renderBody();
    } catch (e) {
      setStatus(t("Lỗi tải URL: ", "URL import error: ") + e.message, "err");
    } finally {
      state.importingUrl = false;
    }
  }

  async function runOnlineSearch(bucketKey, source, query, page = 1) {
    const bucket = state[bucketKey];
    if (!bucket || bucket.loading) return;
    bucket.open = true;
    if (source) bucket.source = source;
    bucket.query = String(query !== undefined ? query : bucket.query || "");
    bucket.page = Math.max(1, Number(page) || 1);
    bucket.loading = true;
    bucket.error = "";
    renderBody();
    try {
      const data = await sendCommand("search-online", {
        source: source || bucket.source || "wallhaven",
        query: bucket.query,
        page: bucket.page,
      });
      bucket.items = (data && Array.isArray(data.items)) ? data.items : [];
      bucket.hasMore = Boolean(data && data.hasMore);
      if (!bucket.items.length) {
        bucket.error = t("Không tìm thấy ảnh phù hợp.", "No matching images found.");
      }
    } catch (e) {
      bucket.error = t("Lỗi kết nối kho online: ", "Online search error: ") + e.message;
    } finally {
      bucket.loading = false;
      renderBody();
    }
  }

  function formatAssetLabel(val) {
    if (!val || isNoneAsset(val)) return t("Đã tắt", "Disabled");
    if (val === "SAME") return t("Dùng chung Dark", "Same as Dark");
    if (val === "KEEP_EMBEDDED") return t("Ảnh nhúng mặc định", "Built-in embedded");
    if (val === "SVG_STAR") return t("Sao 4 cánh SVG", "4-Point Star SVG");
    if (/^(wallpaper:|avatar:|library:)/.test(String(val))) return String(val).replace(/^(wallpaper:|avatar:|library:)/, "");
    return String(val);
  }

  function makeStarPreviewSvg(agentAv) {
    const ns = "http://www.w3.org/2000/svg";
    const bg = (agentAv && Array.isArray(agentAv.bgStops) && agentAv.bgStops.length >= 3)
      ? agentAv.bgStops : ["#FAF7E6", "#F6ECC9", "#EBE3CC"];
    const ic = (agentAv && Array.isArray(agentAv.iconStops) && agentAv.iconStops.length >= 3)
      ? agentAv.iconStops : ["#1F6E97", "#285C84", "#0E3252"];
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 36 36");
    const defs = document.createElementNS(ns, "defs");
    const g1 = document.createElementNS(ns, "linearGradient");
    g1.setAttribute("id", "knPreviewBg");
    g1.setAttribute("x1", "0%"); g1.setAttribute("y1", "0%"); g1.setAttribute("x2", "100%"); g1.setAttribute("y2", "100%");
    [["0%", bg[0]], ["55%", bg[1]], ["100%", bg[2]]].forEach(([off, col]) => {
      const s = document.createElementNS(ns, "stop");
      s.setAttribute("offset", off);
      s.setAttribute("stop-color", col);
      g1.appendChild(s);
    });
    const g2 = document.createElementNS(ns, "linearGradient");
    g2.setAttribute("id", "knPreviewIcon");
    g2.setAttribute("x1", "15%"); g2.setAttribute("y1", "15%"); g2.setAttribute("x2", "85%"); g2.setAttribute("y2", "85%");
    [["0%", ic[0]], ["52%", ic[1]], ["100%", ic[2]]].forEach(([off, col]) => {
      const s = document.createElementNS(ns, "stop");
      s.setAttribute("offset", off);
      s.setAttribute("stop-color", col);
      g2.appendChild(s);
    });
    defs.appendChild(g1);
    defs.appendChild(g2);
    const rect = document.createElementNS(ns, "rect");
    rect.setAttribute("width", "36");
    rect.setAttribute("height", "36");
    rect.setAttribute("fill", "url(#knPreviewBg)");
    const path = document.createElementNS(ns, "path");
    path.setAttribute("d", "M18 5.5 C18.35 13.6 22.4 17.65 30.5 18 C22.4 18.35 18.35 22.4 18 30.5 C17.65 22.4 13.6 18.35 5.5 18 C13.6 17.65 17.65 13.6 18 5.5 Z");
    path.setAttribute("fill", "url(#knPreviewIcon)");
    svg.appendChild(defs);
    svg.appendChild(rect);
    svg.appendChild(path);
    return svg;
  }

  // --- Tab Renderers ---
  // --- Auto-Theme Engine: Wallpaper Color Extractor + Style Prompt Parser + Antigravity AI Prompt ---
  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s = 0;
    const l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
      else if (max === g) h = ((b - r) / d + 2) / 6;
      else h = ((r - g) / d + 4) / 6;
    }
    return [h * 360, s * 100, l * 100];
  }

  function hslToHex(h, s, l) {
    h = ((Number(h) % 360) + 360) % 360;
    s = clamp(s, 0, 100, 50) / 100;
    l = clamp(l, 0, 100, 50) / 100;
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l - c / 2;
    let r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; }
    else if (h < 120) { r = x; g = c; }
    else if (h < 180) { g = c; b = x; }
    else if (h < 240) { g = x; b = c; }
    else if (h < 300) { r = x; b = c; }
    else { r = c; b = x; }
    const toHex = (v) => clamp(Math.round((v + m) * 255), 0, 255, 0).toString(16).padStart(2, "0");
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
  }

  function hueDistance(a, b) {
    const d = Math.abs(a - b) % 360;
    return d > 180 ? 360 - d : d;
  }

  function extractWallpaperPalette(dataUrl) {
    return new Promise((resolve) => {
      if (!dataUrl || typeof dataUrl !== "string") { resolve(null); return; }
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        try {
          const w = 96, h = 54;
          const cv = document.createElement("canvas");
          cv.width = w; cv.height = h;
          const ctx = cv.getContext("2d", { willReadFrequently: true });
          ctx.drawImage(img, 0, 0, w, h);
          const data = ctx.getImageData(0, 0, w, h).data;
          const buckets = new Float64Array(36);
          const vibrantBuckets = new Float64Array(36);
          let lumaSum = 0, satSum = 0, count = 0;
          for (let i = 0; i < data.length; i += 4) {
            if (data[i + 3] < 128) continue;
            const r = data[i], g = data[i + 1], b = data[i + 2];
            const [hue, sat, lig] = rgbToHsl(r, g, b);
            const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
            lumaSum += luma;
            satSum += sat;
            count++;
            const bi = Math.floor(((hue % 360) + 360) % 360 / 10) % 36;
            const baseW = 0.25 + (sat / 100) * 1.4;
            buckets[bi] += baseW;
            if (sat >= 22 && lig >= 22 && lig <= 84) {
              const midBoost = 1 - Math.abs(lig - 56) / 60;
              vibrantBuckets[bi] += (sat / 100) * (sat / 100) * Math.max(0.2, midBoost);
            }
          }
          if (!count) { resolve(null); return; }
          let domIdx = 0;
          for (let i = 1; i < 36; i++) if (buckets[i] > buckets[domIdx]) domIdx = i;
          let priIdx = 0;
          for (let i = 1; i < 36; i++) if (vibrantBuckets[i] > vibrantBuckets[priIdx]) priIdx = i;
          const domHue = domIdx * 10 + 5;
          const priHue = vibrantBuckets[priIdx] > 0.5 ? (priIdx * 10 + 5) : domHue;
          let secIdx = -1, secScore = -1;
          for (let i = 0; i < 36; i++) {
            const candHue = i * 10 + 5;
            if (hueDistance(candHue, priHue) >= 40 && vibrantBuckets[i] > secScore) {
              secScore = vibrantBuckets[i];
              secIdx = i;
            }
          }
          const secHue = (secIdx >= 0 && secScore > 0.3) ? (secIdx * 10 + 5) : ((priHue + 150) % 360);
          resolve({
            avgLuma: lumaSum / count,
            avgSat: satSum / count,
            domHue,
            priHue,
            secHue,
          });
        } catch {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = dataUrl;
    });
  }

  function parseStylePrompt(raw) {
    const s = String(raw || "").toLowerCase();
    const has = (re) => re.test(s);
    const glass = has(/trong suốt|trong|kính|frosted|glass|thấy nền|rõ nền|mỏng/)
      ? "glassy"
      : (has(/đục|đặc|solid|minimal|tối giản|dễ đọc|rõ chữ|đọc chữ/) ? "solid" : "balanced");
    const mood = has(/neon|cyber|rực|nổi bật|sắc nét|gaming/)
      ? "neon"
      : (has(/pastel|dịu|nhẹ|mềm|cute|dễ thương|ngọt/)
        ? "pastel"
        : (has(/ấm|warm|vàng|hoàng hôn|cam|sunset|cổ điển/)
          ? "warm"
          : (has(/lạnh|cool|băng|frost|xanh|biển|đêm|midnight/) ? "cool" : "auto")));
    const radius = has(/tròn|bo mạnh|mềm mại|pill|bo tròn/)
      ? "round"
      : (has(/vuông|sắc cạnh|sharp|gọn|thẳng/) ? "sharp" : "balanced");
    const wpBlur = has(/mờ nền|blur nền|làm mờ nền/) ? 6 : 0;
    const darker = has(/tối|dark|huyền bí|dịu mắt|ban đêm|night/);
    return { glass, mood, radius, wpBlur, darker };
  }

  async function applyAutoThemeFromWallpaper(d, promptText) {
    if (!d || state.aiBusy) return;
    state.aiBusy = true;
    setStatus(t("✨ Đang phân tích màu hình nền & yêu cầu...", "✨ Analyzing wallpaper colors & prompt..."), "busy");
    try {
      const wpVal = (state.wpModeTab === "light" && d.wallpaperLight && d.wallpaperLight !== "SAME")
        ? d.wallpaperLight
        : d.wallpaper;
      let thumb = wpVal && !isNoneAsset(wpVal) && wpVal !== "KEEP_EMBEDDED" ? state.thumbs[wpVal] : null;
      if (!thumb && wpVal && (wpVal.startsWith("wallpaper:") || wpVal.startsWith("library:"))) {
        try {
          const res = await sendCommand("get-library-thumbs", { ids: [wpVal] });
          if (res && res.thumbs && res.thumbs[wpVal]) {
            state.thumbs[wpVal] = res.thumbs[wpVal];
            thumb = res.thumbs[wpVal];
          }
        } catch {}
      }
      const palInfo = await extractWallpaperPalette(thumb);
      const intent = parseStylePrompt(promptText);

      let domHue = palInfo ? palInfo.domHue : (intent.mood === "warm" ? 28 : (intent.mood === "pastel" ? 330 : 210));
      let priHue = palInfo ? palInfo.priHue : (intent.mood === "warm" ? 38 : (intent.mood === "neon" ? 185 : 195));
      let secHue = palInfo ? palInfo.secHue : ((priHue + 145) % 360);
      if (intent.mood === "warm") { priHue = palInfo ? (priHue * 0.4 + 36 * 0.6) : 36; }
      else if (intent.mood === "cool") { domHue = palInfo ? (domHue * 0.5 + 212 * 0.5) : 212; }

      const priSat = intent.mood === "neon" ? 90 : (intent.mood === "pastel" ? 64 : 76);
      const priLig = intent.mood === "pastel" ? 80 : (intent.mood === "neon" ? 66 : 72);
      const secSat = intent.mood === "neon" ? 84 : (intent.mood === "pastel" ? 56 : 68);
      const secLig = intent.mood === "pastel" ? 78 : 70;
      const baseSat = intent.mood === "pastel" ? 24 : (intent.mood === "neon" ? 38 : 30);

      const sidebarBase = hslToHex(domHue, baseSat, intent.darker ? 7 : 9);
      const surfaceBase = hslToHex(domHue, baseSat + 2, intent.darker ? 10 : 12);
      const overlayBase = hslToHex(domHue, baseSat + 1, 10);
      const scrimBase = hslToHex(domHue, baseSat, 6);
      const chromeBg = hslToHex(domHue, baseSat, 9);
      const selection = hslToHex(domHue, Math.min(54, baseSat + 16), 24);
      const primary = hslToHex(priHue, priSat, priLig);
      const accentBlue = hslToHex(secHue, secSat, secLig);
      const accentAqua = hslToHex((priHue + 32) % 360, Math.max(48, priSat - 10), priLig);
      const accentPink = hslToHex((secHue + 35) % 360, Math.max(52, secSat - 6), 74);
      const accentViolet = hslToHex((domHue + 55) % 360, 58, 72);
      const accentGreen = hslToHex(138, 46, 68);
      const accentOrange = hslToHex(28, 82, 70);
      const text = hslToHex(domHue, 24, 94);
      const textMuted = hslToHex(domHue, 18, 76);
      const textSubtle = hslToHex(domHue, 14, 56);

      d.dark = {
        ...d.dark,
        chromeBg, chromeFg: text, primary, accentBlue, accentAqua,
        accentGreen, accentPink, accentViolet, accentOrange,
        text, textMuted, textSubtle,
        surfaceBase, sidebarBase, overlayBase, scrimBase, selection,
      };
      d.composer = {
        ...d.composer,
        rimStart: primary,
        rimMid: text,
        rimEnd: accentBlue,
        innerStart: hslToHex(domHue, baseSat + 12, 18),
        innerMid: surfaceBase,
        innerEnd: hslToHex(priHue, Math.min(40, baseSat + 6), 16),
        userBubbleStart: hslToHex(domHue, baseSat + 14, 21),
        userBubbleEnd: hslToHex(domHue, baseSat + 10, 15),
        userBubbleBorder: primary,
      };

      const avgLuma = palInfo ? palInfo.avgLuma : 0.42;
      const autoScrim = clamp(Math.round(28 + avgLuma * 44 + (intent.darker ? 10 : 0) - (intent.glass === "glassy" ? 8 : 0)), 22, 72, 46);
      const autoBright = clamp(Math.round(102 - Math.max(0, avgLuma - 0.45) * 32 - (intent.darker ? 8 : 0)), 76, 105, 94);
      d.wallpaperEffects = {
        ...d.wallpaperEffects,
        blur: intent.wpBlur,
        brightness: autoBright,
        contrast: intent.mood === "neon" ? 108 : 104,
        saturate: intent.mood === "neon" ? 116 : (intent.mood === "pastel" ? 96 : 106),
        scrimOpacity: autoScrim,
        scrimStyle: "vignette",
      };

      const sf = d.surfaces;
      if (intent.glass === "glassy") {
        sf.sidebarOpacity = 50; sf.panelOpacity = 26; sf.chatOpacity = 58; sf.userBubbleOpacity = 52; sf.composerOpacity = 46; sf.codeOpacity = 70; sf.glassBlur = 14;
      } else if (intent.glass === "solid") {
        sf.sidebarOpacity = 78; sf.panelOpacity = 62; sf.chatOpacity = 82; sf.userBubbleOpacity = 74; sf.composerOpacity = 72; sf.codeOpacity = 86; sf.glassBlur = 10;
      } else {
        sf.sidebarOpacity = 60; sf.panelOpacity = 34; sf.chatOpacity = 64; sf.userBubbleOpacity = 58; sf.composerOpacity = 52; sf.codeOpacity = 76; sf.glassBlur = 12;
      }
      sf.glassSaturate = intent.mood === "neon" ? 150 : 135;
      if (intent.radius === "round") {
        sf.panelRadius = 20; sf.cardRadius = 16; sf.composerRadius = 22; sf.bubbleRadius = 22;
      } else if (intent.radius === "sharp") {
        sf.panelRadius = 6; sf.cardRadius = 6; sf.composerRadius = 8; sf.bubbleRadius = 8;
      } else {
        sf.panelRadius = 14; sf.cardRadius = 12; sf.composerRadius = 16; sf.bubbleRadius = 16;
      }

      commitDraft({ isCommit: true, forceDisk: false });
      renderAll();
      setStatus(
        palInfo
          ? t("✨ Đã tự phối màu từ hình nền! Bấm Lưu hoặc Lưu hồ sơ nếu ưng ý.", "✨ Auto-styled from wallpaper! Save or create a profile if you like it.")
          : t("✨ Đã phối màu theo mô tả (chưa có ảnh nền để lấy màu).", "✨ Styled from prompt (no wallpaper image to sample)."),
        "ok"
      );
    } finally {
      state.aiBusy = false;
    }
  }

  function buildAntigravityAiPrompt(d, userDesc) {
    const wpVal = (d && d.wallpaper) ? String(d.wallpaper) : "NONE";
    let wpRel = wpVal;
    if (wpVal.startsWith("wallpaper:")) wpRel = "kanagawa-theme/assets/wallpapers/" + wpVal.slice("wallpaper:".length);
    else if (wpVal.startsWith("library:")) wpRel = "kanagawa-theme/assets/library/" + wpVal.slice("library:".length);
    const desc = String(userDesc || "").trim() || "phối màu hài hòa với hình nền, kính mờ vừa phải, chữ dễ đọc";
    return [
      `Hãy thiết kế cho tôi 1 bộ hồ sơ (profile) mới trong Antigravity-Theme dựa trên hình nền hiện tại:`,
      `- Đường dẫn ảnh nền: ${wpRel}`,
      `- Yêu cầu phong cách của tôi: ${desc}`,
      ``,
      `Nhờ bạn:`,
      `1. Đọc & xem trực tiếp ảnh nền bằng read_file để trích xuất bảng màu hài hòa nhất.`,
      `2. Tạo 1 file profile JSON mới trong \`kanagawa-theme/profiles/\` (đặt \`preserveWallpaper: false\`, \`preserveAvatars: true\`, gắn \`wallpaper: "${wpVal}"\`, căn chỉnh đầy đủ \`dark\`, \`composer\`, \`surfaces\`, \`wallpaperEffects\`).`,
      `3. Chạy \`.\\switch-theme.ps1\` để đồng bộ live vào Theme Studio cho tôi dùng luôn.`,
    ].join("\n");
  }

  function buildAutoStyleCard(d) {
    const promptInp = el("input", {
      type: "text",
      class: "txt",
      value: state.aiStylePrompt,
      placeholder: t("Mô tả phong cách (vd: kính trong mờ, neon nổi bật, dễ đọc, bo góc tròn)...", "Describe style (e.g. frosted glass, neon, cozy pastel, sharp corners)..."),
      onInput: (e) => { state.aiStylePrompt = e.target.value; },
      onKeydown: (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          void applyAutoThemeFromWallpaper(d, state.aiStylePrompt);
        }
      },
    });
    const quickChips = [
      [t("Kính trong rõ nền", "Clear Glass"), "kính trong suốt rõ nền"],
      [t("Dịu mắt dễ đọc", "Easy Read"), "dịu mắt dễ đọc"],
      [t("Neon nổi bật", "Vibrant Neon"), "cyberpunk neon nổi bật"],
      [t("Pastel nhẹ nhàng", "Soft Pastel"), "pastel nhẹ nhàng bo tròn"],
    ];
    const chipRow = el("div", { class: "row", style: { flexWrap: "wrap", gap: "4px" } }, quickChips.map(([label, val]) =>
      el("button", {
        type: "button",
        class: "btn sm",
        style: { flex: "0 0 auto", padding: "3px 8px", fontSize: "10.5px" },
        text: label,
        onClick: () => {
          state.aiStylePrompt = val;
          void applyAutoThemeFromWallpaper(d, val);
        },
      })
    ));
    const genBtn = el("button", {
      type: "button",
      class: "btn accent",
      disabled: state.aiBusy,
      text: state.aiBusy ? t("⏳ Đang phối...", "⏳ Styling...") : t("✨ Phối màu tức thì", "✨ Auto-Style Now"),
      onClick: () => void applyAutoThemeFromWallpaper(d, state.aiStylePrompt),
    });
    const saveGenBtn = el("button", {
      type: "button",
      class: "btn",
      text: t("💾 Lưu thành hồ sơ", "💾 Save as Profile"),
      onClick: async () => {
        const rawLabel = String(state.aiStylePrompt || "").trim();
        const baseName = rawLabel ? rawLabel.slice(0, 26) : ("AI Custom " + new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
        try {
          setStatus(t(`Đang lưu hồ sơ "${baseName}"...`, `Saving profile "${baseName}"...`), "busy");
          const data = await sendCommand("save-profile", {
            name: baseName,
            description: rawLabel || t("Tự phối màu từ hình nền", "Auto-styled from wallpaper"),
            preserveWallpaper: false,
            preserveAvatars: true,
            config: d,
          });
          draftRevision++;
          applyReceivedState(data, { force: true });
          setStatus(t(`Đã lưu hồ sơ "${baseName}"!`, `Saved profile "${baseName}"!`), "ok");
        } catch (e) {
          setStatus(t("Lỗi lưu hồ sơ: ", "Save error: ") + e.message, "err");
        }
      },
    });
    const aiAgentBtn = el("button", {
      type: "button",
      class: "btn sm",
      text: t("🤖 Copy Prompt gửi Antigravity AI thiết kế sâu hơn", "🤖 Copy Prompt for Antigravity AI Designer"),
      title: t("Copy prompt kèm ảnh nền hiện tại & mô tả để dán vào khung chat Antigravity", "Copy prompt with active wallpaper path & description to paste in Antigravity chat"),
      onClick: () => {
        const promptText = buildAntigravityAiPrompt(d, state.aiStylePrompt);
        navigator.clipboard.writeText(promptText)
          .then(() => setStatus(t("🤖 Đã copy Prompt! Dán (Ctrl+V) vào chat Antigravity để AI xem ảnh & thiết kế.", "🤖 Copied! Paste (Ctrl+V) in Antigravity chat for bespoke AI design."), "ok"))
          .catch((e) => setStatus(t("Không thể copy clipboard: ", "Clipboard error: ") + e.message, "err"));
      },
    });
    return el("div", { class: "sec" }, [
      el("div", { class: "sec-title" }, [
        t("✨ Tự thiết kế hồ sơ theo hình nền", "✨ Auto-Design Profile from Wallpaper"),
        el("span", { class: "hint", text: t("Offline 0ms + AI", "Instant + AI") }),
      ]),
      promptInp,
      chipRow,
      el("div", { class: "grid2" }, [genBtn, saveGenBtn]),
      aiAgentBtn,
    ]);
  }

  function renderProfilesTab(d) {
    const now = Date.now();
    const list = el("div", { class: "grid2 prof-grid" });
    for (const p of state.profiles) {
      const active = d.activeProfile === p.id;
      const card = el("div", {
        class: "profile-card" + (active ? " active" : ""),
        onClick: async () => {
          try {
            setStatus(t(`Đang chuyển sang "${p.name}"...`, `Switching to "${p.name}"...`), "busy");
            const data = await sendCommand("load-profile", { profileId: p.id });
            draftRevision++;
            applyReceivedState(data, { force: true });
            setStatus(t(`Đã bật hồ sơ "${p.name}"`, `Activated "${p.name}"`), "ok");
          } catch (e) {
            setStatus(t("Lỗi tải hồ sơ: ", "Failed to load profile: ") + e.message, "err");
          }
        },
      }, [
        el("div", { class: "pname", text: (active ? "✓ " : "") + p.name }),
        el("div", { class: "pdesc", text: p.description || (p.wallpaper === "NONE" ? t("Nền trơn", "Solid background") : t("Có hình nền", "With wallpaper")) }),
        el("div", { class: "swatches" }, (p.swatch || []).map((c) => el("span", { class: "dot", style: { background: c } }))),
      ]);
      if (!p.builtIn) {
        const isConfirming = state.confirmDeleteProfileId === p.id && state.confirmDeleteProfileUntil > now;
        card.appendChild(el("button", {
          type: "button",
          class: "pdel" + (isConfirming ? " confirming" : ""),
          text: isConfirming ? t("Xóa?", "Del?") : "✕",
          title: isConfirming ? t("Bấm lần nữa để xác nhận xóa", "Click again to confirm delete") : t("Xóa hồ sơ", "Delete profile"),
          onClick: async (e) => {
            e.stopPropagation();
            if (state.confirmDeleteProfileId !== p.id || Date.now() > state.confirmDeleteProfileUntil) {
              state.confirmDeleteProfileId = p.id;
              state.confirmDeleteProfileUntil = Date.now() + 3500;
              renderBody();
              setStatus(t(`Bấm lại nút Xóa để xóa "${p.name}"`, `Click Delete again to remove "${p.name}"`), "busy");
              return;
            }
            state.confirmDeleteProfileId = "";
            state.confirmDeleteProfileUntil = 0;
            try {
              const data = await sendCommand("delete-profile", { profileId: p.id });
              applyReceivedState(data, { force: !state.dirty });
              setStatus(t(`Đã xóa hồ sơ "${p.name}"`, `Deleted "${p.name}"`), "ok");
            } catch (err) {
              setStatus(t("Lỗi xóa hồ sơ: ", "Delete error: ") + err.message, "err");
            }
          },
        }));
      }
      list.appendChild(card);
    }

    const nameInput = el("input", {
      type: "text",
      value: state.newProfileName || "",
      placeholder: t("Tên hồ sơ mới (vd: Anime Glass)...", "New profile name (e.g. Anime Glass)..."),
      onInput: (e) => { state.newProfileName = e.target.value; },
    });
    const saveNewBtn = el("button", {
      type: "button", class: "btn accent", text: t("+ Lưu thành hồ sơ mới", "+ Save as New Profile"),
      onClick: async () => {
        const name = nameInput.value.trim();
        if (!name) { setStatus(t("Hãy nhập tên hồ sơ trước", "Please enter a profile name first"), "err"); return; }
        const slugAttempt = name.toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
        const builtInCollision = state.profiles.find(
          (p) => p.builtIn && (p.id === slugAttempt || String(p.name || "").toLowerCase() === name.toLowerCase())
        );
        if (builtInCollision) {
          setStatus(t(`Tên trùng hồ sơ mặc định "${builtInCollision.name}" — hãy đặt tên khác`, `Name conflicts with built-in "${builtInCollision.name}" — choose another`), "err");
          return;
        }
        try {
          setStatus(t(`Đang lưu hồ sơ "${name}"...`, `Saving "${name}"...`), "busy");
          const data = await sendCommand("save-profile", { name, config: d });
          state.newProfileName = "";
          nameInput.value = "";
          draftRevision++;
          applyReceivedState(data, { force: true });
          setStatus(t(`Đã lưu hồ sơ "${name}"`, `Saved profile "${name}"`), "ok");
        } catch (e) {
          setStatus(t("Lỗi lưu hồ sơ: ", "Save profile error: ") + e.message, "err");
        }
      },
    });

    const curMeta = d.activeProfile ? state.profiles.find((x) => x.id === d.activeProfile) : null;
    const canUpdateCurrent = Boolean(curMeta);
    const updateCurBtn = el("button", {
      type: "button",
      class: "btn gold",
      disabled: !canUpdateCurrent,
      text: canUpdateCurrent ? t("⟳ Cập nhật hồ sơ hiện tại", "⟳ Update Current Profile") : t("⟳ Chưa chọn hồ sơ", "⟳ No Profile Selected"),
      title: canUpdateCurrent ? t(`Cập nhật "${curMeta.name}"`, `Update "${curMeta.name}"`) : t("Hãy chọn hoặc tạo hồ sơ trước", "Select or create a profile first"),
      onClick: async () => {
        if (!curMeta) {
          setStatus(t("Không có hồ sơ đang chọn — hãy dùng 'Lưu thành hồ sơ mới'", "No active profile — use 'Save as New Profile'"), "err");
          return;
        }
        try {
          setStatus(t(`Đang cập nhật "${curMeta.name}"...`, `Updating "${curMeta.name}"...`), "busy");
          const data = await sendCommand("save-profile", {
            profileId: curMeta.id,
            name: curMeta.name,
            builtIn: Boolean(curMeta.builtIn),
            preserveWallpaper: false,
            preserveAvatars: false,
            config: d,
          });
          draftRevision++;
          applyReceivedState(data, { force: true });
          setStatus(t(`Đã cập nhật "${curMeta.name}"`, `Updated "${curMeta.name}"`), "ok");
        } catch (e) {
          setStatus(t("Lỗi cập nhật hồ sơ: ", "Update error: ") + e.message, "err");
        }
      },
    });

    const exportBtn = el("button", {
      type: "button", class: "btn sm", text: t("📋 Copy JSON hồ sơ", "📋 Copy Profile JSON"),
      onClick: () => {
        navigator.clipboard.writeText(JSON.stringify(d, null, 2))
          .then(() => setStatus(t("Đã copy JSON cấu hình!", "Copied config JSON!"), "ok"))
          .catch((e) => setStatus(t("Không thể copy clipboard: ", "Clipboard copy failed: ") + e.message, "err"));
      },
    });
    const importBtn = el("button", {
      type: "button", class: "btn sm", text: t("📥 Dán JSON từ Clipboard", "📥 Paste JSON from Clipboard"),
      onClick: async () => {
        try {
          const txt = await navigator.clipboard.readText();
          const parsed = JSON.parse(txt);
          if (!isPlainObject(parsed)) throw new Error("Not an object");
          const candidate = isPlainObject(parsed.config) ? parsed.config : parsed;
          const knownKeys = ["schemaVersion", "preset", "wallpaper", "wallpaperEffects", "surfaces", "avatars", "composer", "typography", "dark", "light", "loading", "studio"];
          if (!knownKeys.some((k) => k in candidate)) {
            setStatus(t("JSON không đúng định dạng cấu hình Kanagawa Studio", "Invalid Kanagawa Studio JSON"), "err");
            return;
          }
          syncDraftFromConfig(mergeImportedConfig(state.draft, candidate));
          commitDraft({ isCommit: true, forceDisk: true });
          renderBody();
          setStatus(t("Đã nhập JSON cấu hình!", "Imported config JSON!"), "ok");
        } catch (e) {
          setStatus(t("Clipboard không phải JSON cấu hình hợp lệ", "Clipboard does not contain valid config JSON"), "err");
        }
      },
    });

    body.appendChild(el("div", { class: "sec" }, [
      el("div", { class: "sec-title" }, [t("Chuyển nhanh 1 click", "1-Click Switch"), el("span", { text: t(`${state.profiles.length} hồ sơ`, `${state.profiles.length} profiles`) })]),
      list,
    ]));
    appendRightOrBody(el("div", { class: "sec" }, [
      el("div", { class: "sec-title", text: t("Lưu & Chia sẻ Combo", "Save & Share Combo") }),
      nameInput,
      el("div", { class: "grid2" }, [saveNewBtn, updateCurBtn]),
      el("div", { class: "grid2" }, [exportBtn, importBtn]),
    ]));
    appendRightOrBody(buildAutoStyleCard(d));
  }

  function renderWallpaperTab(d) {
    const isLightTab = state.wpModeTab === "light";
    const seg = el("div", { class: "seg" }, [
      el("button", {
        type: "button", class: !isLightTab ? "active" : "", text: t("🌙 Dark Mode (Chính)", "🌙 Dark Mode (Primary)"),
        onClick: () => { userEditedModeTabs = true; state.wpModeTab = "dark"; renderBody(); },
      }),
      el("button", {
        type: "button", class: isLightTab ? "active" : "", text: t("☀️ Light Mode (Riêng)", "☀️ Light Mode (Custom)"),
        onClick: () => { userEditedModeTabs = true; state.wpModeTab = "light"; renderBody(); },
      }),
    ]);

    const targetField = isLightTab ? "wallpaperLight" : "wallpaper";
    const currentVal = d[targetField];

    const dropzone = el("div", {
      class: "dropzone",
      text: t("📂 Kéo thả ảnh (.png, .jpg, .webp, .avif, .gif) ≤15MB vào đây hoặc bấm để chọn", "📂 Drag & drop image (.png, .jpg, .webp, .avif, .gif) ≤15MB or click to browse"),
      onClick: () => pickNativeImage(targetField),
    });
    dropzone.addEventListener("dragover", (e) => { e.preventDefault(); dropzone.classList.add("dragover"); });
    dropzone.addEventListener("dragleave", () => dropzone.classList.remove("dragover"));
    dropzone.addEventListener("drop", (e) => {
      e.preventDefault();
      dropzone.classList.remove("dragover");
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) void uploadDroppedFile(file, targetField);
    });

    const wpBtns = [
      el("button", { type: "button", class: "btn accent", text: t("📁 Chọn ảnh", "📁 Pick Image"), onClick: () => pickNativeImage(targetField) }),
      el("button", {
        type: "button", class: "btn" + (currentVal === "NONE" ? " active" : ""), text: t("🚫 Tắt hình nền", "🚫 Disable Wallpaper"),
        onClick: () => { d[targetField] = "NONE"; commitDraft({ isCommit: true, forceDisk: true }); renderBody(); },
      }),
    ];
    if (isLightTab) {
      wpBtns.push(el("button", {
        type: "button", class: "btn" + (currentVal === "SAME" ? " active" : ""), text: t("🔗 Dùng chung Dark", "🔗 Same as Dark"),
        onClick: () => { d.wallpaperLight = "SAME"; commitDraft({ isCommit: true, forceDisk: true }); renderBody(); },
      }));
    }

    // Wallpaper Library Grid (strictly wallpapers, separated from avatar icons)
    const wpLibrary = state.library.filter((x) => x.kind !== "avatar");
    const libGrid = el("div", { class: "lib-grid" });
    if (!wpLibrary.length) {
      libGrid.appendChild(el("div", { style: { gridColumn: "1 / -1", color: "#8A8980", textAlign: "center", padding: "8px" }, text: t("Chưa có hình nền nào trong thư viện.", "No wallpapers in library yet.") }));
    } else {
      for (const item of wpLibrary) {
        const thumbUrl = state.thumbs[item.id];
        const card = el("div", {
          class: "lib-item" + (currentVal === item.id ? " active" : ""),
          title: `${item.filename} (${Math.round(item.size / 1024)} KB)`,
          onClick: () => {
            d[targetField] = item.id;
            commitDraft({ isCommit: true, forceDisk: true });
            renderBody();
          },
        }, [
          thumbUrl
            ? el("img", { src: thumbUrl, alt: item.filename })
            : el("div", { class: "lib-fallback", text: item.filename }),
          el("button", {
            type: "button", class: "lib-del", text: "✕", title: t("Xóa khỏi thư viện", "Remove from library"),
            onClick: async (e) => {
              e.stopPropagation();
              try {
                const data = await sendCommand("delete-library-asset", { assetId: item.id, config: state.draft });
                draftRevision++;
                applyReceivedState(data, { force: true });
                setStatus(t("Đã xóa ảnh khỏi thư viện", "Removed image from library"), "ok");
              } catch (err) {
                setStatus(t("Lỗi xóa ảnh: ", "Delete error: ") + err.message, "err");
              }
            },
          }),
        ]);
        libGrid.appendChild(card);
      }
    }

    // Position & Fit
    const posKey = isLightTab ? "wallpaperPositionLight" : "wallpaperPosition";
    const isPosSame = isLightTab && (!d.wallpaperPositionLight || d.wallpaperPositionLight === "SAME");
    const curPos = isPosSame ? d.wallpaperPosition : d[posKey];
    const posGrid = el("div", { class: "pos-grid" }, POS_GRID.map(([val, icon]) =>
      el("button", {
        type: "button",
        class: "pos-cell" + (curPos === val ? " active" : ""),
        text: icon,
        title: val,
        onClick: () => {
          d[posKey] = val;
          commitDraft(true);
          renderBody();
        },
      })
    ));

    const posColChildren = [
      el("span", { style: { fontSize: "11px", color: "#CFC8A3" }, text: isLightTab ? t("Vị trí Light", "Light Position") : t("Vị trí", "Position") }),
      posGrid,
    ];
    if (isLightTab) {
      posColChildren.push(el("button", {
        type: "button",
        class: "btn sm" + (isPosSame ? " active" : ""),
        text: t("🔗 Theo Dark", "🔗 Follow Dark"),
        style: { marginTop: "3px", width: "90px" },
        onClick: () => {
          d.wallpaperPositionLight = "SAME";
          commitDraft(true);
          renderBody();
        },
      }));
    }

    const fitSelect = el("select", {
      onChange: (e) => { d.wallpaperFit = e.target.value; commitDraft(true); },
    }, [
      el("option", { value: "cover", text: t("Cover (Phủ kín, giữ tỉ lệ)", "Cover (Fill & crop)") }),
      el("option", { value: "contain", text: t("Contain (Hiện toàn bộ ảnh)", "Contain (Show full image)") }),
      el("option", { value: "100% 100%", text: t("Stretch (Kéo giãn vừa màn hình)", "Stretch (100% × 100%)") }),
      el("option", { value: "auto", text: t("Auto (Kích thước gốc)", "Auto (Original size)") }),
    ]);
    fitSelect.value = d.wallpaperFit || "cover";

    const fx = d.wallpaperEffects;
    const scrimSel = el("select", {
      onChange: (e) => { fx.scrimStyle = e.target.value; commitDraft(true); },
    }, [
      el("option", { value: "directional", text: t("Sáng góc phải (Kanagawa)", "Directional (Bright top-right)") }),
      el("option", { value: "gradient", text: t("Chuyển sắc dọc (Gradient)", "Vertical Gradient") }),
      el("option", { value: "solid", text: t("Tối đều toàn màn hình (Solid)", "Uniform Solid") }),
      el("option", { value: "vignette", text: t("Tối viền (Vignette)", "Vignette (Edge darken)") }),
      el("option", { value: "none", text: t("Không phủ tối", "None (No scrim)") }),
    ]);
    const normalizedScrim = fx.scrimStyle === "uniform" ? "solid" : (fx.scrimStyle || "directional");
    scrimSel.value = normalizedScrim;

    // URL / Pinterest quick import for wallpaper
    const wpUrlInp = el("input", {
      type: "text",
      class: "txt",
      value: state.wpUrlInput,
      placeholder: t("Dán link ảnh / Pinterest (i.pinimg.com, pin.it)...", "Paste image / Pinterest URL..."),
      onInput: (e) => { state.wpUrlInput = e.target.value; },
      onKeydown: (e) => { if (e.key === "Enter") { e.preventDefault(); void importImageUrl(state.wpUrlInput, targetField); } },
    });
    const wpUrlRow = el("div", { class: "row", style: { marginTop: "2px" } }, [
      wpUrlInp,
      el("button", {
        type: "button",
        class: "btn accent sm",
        text: t("⬇️ Tải URL", "⬇️ Import"),
        onClick: () => void importImageUrl(state.wpUrlInput, targetField),
      }),
    ]);

    // Online Wallpaper Explorer (Wallhaven 4K)
    const wpOnline = state.wpOnline;
    const wpOnlineSectionChildren = [
      el("div", { class: "sec-title" }, [
        t("🌐 Kho ảnh nền Online (Wallhaven 4K)", "🌐 Online Wallpapers (Wallhaven 4K)"),
        el("button", {
          type: "button",
          class: "btn sm" + (wpOnline.open ? " active" : ""),
          text: wpOnline.open ? t("Thu gọn", "Hide") : t("Mở kho", "Browse"),
          onClick: () => {
            wpOnline.open = !wpOnline.open;
            if (wpOnline.open && !wpOnline.items.length && !wpOnline.loading) {
              void runOnlineSearch("wpOnline", "wallhaven", wpOnline.query, 1);
            } else {
              renderBody();
            }
          },
        }),
      ]),
    ];
    if (wpOnline.open) {
      const qInp = el("input", {
        type: "text",
        class: "txt",
        value: wpOnline.query,
        placeholder: t("Từ khóa (anime, sakura, cyberpunk, minimal)...", "Search (anime, sakura, cyberpunk)..."),
        onInput: (e) => { wpOnline.query = e.target.value; },
        onKeydown: (e) => { if (e.key === "Enter") { e.preventDefault(); void runOnlineSearch("wpOnline", "wallhaven", wpOnline.query, 1); } },
      });
      const wpTags = ["anime", "sakura", "cyberpunk", "minimal", "lo-fi", "pixel art"];
      const tagRow = el("div", { class: "row", style: { flexWrap: "wrap", gap: "4px" } }, wpTags.map((tag) =>
        el("button", {
          type: "button",
          class: "btn sm" + (wpOnline.query.toLowerCase() === tag ? " active" : ""),
          style: { flex: "0 0 auto", padding: "3px 7px", fontSize: "10.5px" },
          text: tag,
          onClick: () => void runOnlineSearch("wpOnline", "wallhaven", tag, 1),
        })
      ));
      const onlineGrid = el("div", { class: "lib-grid" });
      if (wpOnline.loading) {
        onlineGrid.appendChild(el("div", { style: { gridColumn: "1 / -1", color: "#A3B8EF", textAlign: "center", padding: "10px" }, text: t("⏳ Đang tải ảnh từ Wallhaven...", "⏳ Loading from Wallhaven...") }));
      } else if (wpOnline.error) {
        onlineGrid.appendChild(el("div", { style: { gridColumn: "1 / -1", color: "#E46876", textAlign: "center", padding: "8px", fontSize: "11px" }, text: wpOnline.error }));
      } else if (wpOnline.items.length) {
        for (const item of wpOnline.items) {
          const isSelected = Boolean(wpOnline.previewItem && wpOnline.previewItem.id === item.id);
          onlineGrid.appendChild(el("div", {
            class: "lib-item" + (isSelected ? " active" : ""),
            title: `${item.title} — ${t("Bấm để xem trước", "Click to preview")}`,
            onClick: () => {
              wpOnline.previewItem = item;
              if (wpOnline.liveBg && item.thumb) setLiveOnlineWallpaperPreview(item.thumb);
              renderBody();
            },
          }, [
            item.thumb
              ? el("img", { src: item.thumb, alt: item.title })
              : el("div", { class: "lib-fallback", text: item.title }),
          ]));
        }
      }
      wpOnlineSectionChildren.push(
        el("div", { class: "row" }, [
          qInp,
          el("button", {
            type: "button",
            class: "btn accent sm",
            text: t("🔍 Tìm", "🔍 Search"),
            onClick: () => void runOnlineSearch("wpOnline", "wallhaven", wpOnline.query, 1),
          }),
        ]),
        tagRow
      );
      if (wpOnline.previewItem) {
        const pItem = wpOnline.previewItem;
        wpOnlineSectionChildren.push(el("div", {
          style: {
            border: "1px solid rgba(163, 184, 239, 0.35)",
            borderRadius: "10px",
            padding: "8px",
            background: "rgba(15, 25, 38, 0.72)",
            display: "flex",
            flexDirection: "column",
            gap: "6px",
          },
        }, [
          el("div", { class: "row", style: { justifyContent: "space-between" } }, [
            el("span", { style: { fontSize: "11px", color: "#E1EEF4", fontWeight: "600" }, text: t("👁️ Xem trước hình nền", "👁️ Wallpaper Preview") + (pItem.title ? ` (${pItem.title})` : "") }),
            el("button", {
              type: "button",
              class: "btn sm",
              style: { flex: "0 0 auto", padding: "2px 7px" },
              text: "✕",
              onClick: () => {
                wpOnline.previewItem = null;
                clearLiveOnlineWallpaperPreview();
                renderBody();
              },
            }),
          ]),
          pItem.thumb
            ? el("img", {
                src: pItem.thumb,
                alt: pItem.title,
                style: { width: "100%", maxHeight: "170px", objectFit: "cover", borderRadius: "8px", border: "1px solid rgba(255,255,255,0.12)" },
              })
            : el("div", { class: "hint", text: pItem.url }),
          el("div", { class: "grid2" }, [
            el("button", {
              type: "button",
              class: "btn sm" + (wpOnline.liveBg ? " active" : ""),
              text: wpOnline.liveBg ? t("↩️ Tắt xem thử nền", "↩️ Stop Live Preview") : t("👁️ Ướm thử lên app", "👁️ Try Live on App"),
              onClick: () => {
                if (wpOnline.liveBg) clearLiveOnlineWallpaperPreview();
                else if (pItem.thumb) setLiveOnlineWallpaperPreview(pItem.thumb);
                renderBody();
              },
            }),
            el("button", {
              type: "button",
              class: "btn accent sm",
              text: t("⬇️ Tải bản nét & Lưu", "⬇️ Download & Apply"),
              onClick: () => void importImageUrl(pItem.url, targetField),
            }),
          ]),
        ]));
      }
      wpOnlineSectionChildren.push(onlineGrid);
      if (wpOnline.items.length && !wpOnline.loading) {
        wpOnlineSectionChildren.push(el("div", { class: "grid2" }, [
          el("button", {
            type: "button",
            class: "btn sm",
            disabled: wpOnline.page <= 1,
            text: t("← Trang trước", "← Prev"),
            onClick: () => void runOnlineSearch("wpOnline", "wallhaven", wpOnline.query, Math.max(1, wpOnline.page - 1)),
          }),
          el("button", {
            type: "button",
            class: "btn sm",
            disabled: !wpOnline.hasMore,
            text: t(`Trang ${wpOnline.page + 1} →`, `Page ${wpOnline.page + 1} →`),
            onClick: () => void runOnlineSearch("wpOnline", "wallhaven", wpOnline.query, wpOnline.page + 1),
          }),
        ]));
      }
    }

    body.appendChild(el("div", { class: "sec" }, [
      seg,
      el("div", { class: "row" }, [
        el("span", { class: "hint", text: isLightTab ? t("Đang dùng (Light):", "Active (Light):") : t("Đang dùng (Dark):", "Active (Dark):") }),
        el("span", { class: "badge", text: formatAssetLabel(currentVal), style: { maxWidth: "240px" } }),
      ]),
      dropzone,
      el("div", { class: isLightTab ? "grid3" : "grid2" }, wpBtns),
      wpUrlRow,
      el("div", { class: "hint", text: t("💡 Mẹo: Copy ảnh trên Pinterest/web rồi bấm Ctrl+V ngay tại đây để dán nền tức thì.", "💡 Tip: Copy any image on Pinterest/web and press Ctrl+V here to apply instantly.") }),
    ]));

    body.appendChild(el("div", { class: "sec" }, [
      el("div", { class: "sec-title" }, [t("Thư viện hình nền", "Wallpaper Library"), el("span", { text: t(`${wpLibrary.length} ảnh`, `${wpLibrary.length} items`) })]),
      libGrid,
    ]));

    body.appendChild(el("div", { class: "sec" }, wpOnlineSectionChildren));

    appendRightOrBody(buildAutoStyleCard(d));

    appendRightOrBody(el("div", { class: "sec" }, [
      el("div", { class: "sec-title" }, [
        t("Canh vị trí & Hiệu ứng", "Position & Effects"),
        el("span", { class: "hint", text: t("Hiệu ứng áp dụng chung Dark & Light", "Shared across Dark & Light") }),
      ]),
      el("div", { class: "row", style: { alignItems: "flex-start" } }, [
        el("div", { class: "col" }, posColChildren),
        el("div", { class: "col", style: { flex: "1" } }, [
          el("span", { style: { fontSize: "11px", color: "#CFC8A3" }, text: t("Kiểu hiển thị (Fit)", "Image Fit") }),
          fitSelect,
          el("span", { style: { fontSize: "11px", color: "#CFC8A3", marginTop: "4px" }, text: t("Kiểu lớp phủ tối (Scrim)", "Scrim Overlay Style") }),
          scrimSel,
        ]),
      ]),
      slider(t("Độ mờ nền (Blur)", "Wallpaper Blur"), fx.blur, 0, 40, 1, "px", (v, done) => { fx.blur = v; commitDraft(done); }),
      slider(t("Độ sáng (Brightness)", "Brightness"), fx.brightness, 20, 200, 2, "%", (v, done) => { fx.brightness = v; commitDraft(done); }),
      slider(t("Độ tương phản (Contrast)", "Contrast"), fx.contrast, 30, 200, 2, "%", (v, done) => { fx.contrast = v; commitDraft(done); }),
      slider(t("Bão hòa màu (Saturate)", "Saturation"), fx.saturate, 0, 250, 5, "%", (v, done) => { fx.saturate = v; commitDraft(done); }),
      slider(t("Độ rõ ảnh nền (Opacity)", "Wallpaper Opacity"), fx.opacity, 0, 100, 2, "%", (v, done) => { fx.opacity = v; commitDraft(done); }),
      slider(t("Phóng to (Scale)", "Zoom Scale"), fx.scale, 100, 200, 1, "%", (v, done) => { fx.scale = v; commitDraft(done); }),
      slider(t("Độ tối lớp phủ đọc chữ (Scrim)", "Readability Scrim Opacity"), fx.scrimOpacity, 0, 100, 2, "%", (v, done) => { fx.scrimOpacity = v; commitDraft(done); }),
    ]));
  }

  function renderSurfacesTab(d) {
    const sf = d.surfaces;
    const isPresetActive = (qp) => Object.entries(qp.surfaces).every(([k, v]) => Number(sf[k]) === Number(v));

    const quickRow = el("div", { class: "grid2" }, SURFACE_QUICK_PRESETS.map((qp) =>
      el("button", {
        type: "button",
        class: "btn sm" + (isPresetActive(qp) ? " active" : ""),
        text: t(qp.nameVi, qp.nameEn),
        onClick: () => {
          d.surfaces = { ...d.surfaces, ...qp.surfaces };
          commitDraft(true);
          renderBody();
        },
      })
    ));

    appendRightOrBody(el("div", { class: "sec" }, [
      el("div", { class: "sec-title", text: t("Kiểu bề mặt nhanh", "Quick Surface Presets") }),
      quickRow,
    ]));

    appendRightOrBody(el("div", { class: "sec" }, [
      el("div", { class: "sec-title", text: t("Hiệu ứng Kính mờ (Glassmorphism)", "Glassmorphism Backdrop") }),
      slider(t("Độ mờ kính nền (Glass Blur)", "Backdrop Blur"), sf.glassBlur, 0, 32, 1, "px", (v, done) => { sf.glassBlur = v; commitDraft(done); }),
      slider(t("Độ rực màu kính (Saturate)", "Backdrop Saturate"), sf.glassSaturate, 80, 220, 5, "%", (v, done) => { sf.glassSaturate = v; commitDraft(done); }),
    ]));

    body.appendChild(el("div", { class: "sec" }, [
      el("div", { class: "sec-title", text: t("Độ mờ đục từng khu vực (Opacity)", "Per-Region Opacity") }),
      slider(t("Sidebar trái", "Left Sidebar"), sf.sidebarOpacity, 0, 100, 2, "%", (v, done) => { sf.sidebarOpacity = v; commitDraft(done); }),
      slider(t("Khung nền chính & Side Panel", "Main Canvas & Side Panel"), sf.panelOpacity, 0, 100, 2, "%", (v, done) => { sf.panelOpacity = v; commitDraft(done); }),
      slider(t("Khung tin nhắn AI", "Agent Response Cards"), sf.chatOpacity, 0, 100, 2, "%", (v, done) => { sf.chatOpacity = v; commitDraft(done); }),
      slider(t("Bong bóng tin nhắn User", "User Message Bubble"), sf.userBubbleOpacity, 0, 100, 2, "%", (v, done) => { sf.userBubbleOpacity = v; commitDraft(done); }),
      slider(t("Khung nhập Chat (Composer)", "Chat Composer"), sf.composerOpacity, 0, 100, 2, "%", (v, done) => { sf.composerOpacity = v; commitDraft(done); }),
      slider(t("Khối Code Block", "Code Blocks"), sf.codeOpacity, 0, 100, 2, "%", (v, done) => { sf.codeOpacity = v; commitDraft(done); }),
      slider(t("Trình sửa Code (Monaco) & Terminal", "Monaco Editor & Terminal"), sf.editorOpacity, 0, 100, 2, "%", (v, done) => { sf.editorOpacity = v; commitDraft(done); }),
      slider(t("Thanh tiêu đề (Titlebar)", "Titlebar"), sf.titlebarOpacity, 0, 100, 2, "%", (v, done) => { sf.titlebarOpacity = v; commitDraft(done); }),
      slider(t("Popup / Menu / Dialog", "Popups / Menus / Dialogs"), sf.overlayOpacity, 45, 100, 1, "%", (v, done) => { sf.overlayOpacity = v; commitDraft(done); }),
    ]));

    appendRightOrBody(el("div", { class: "sec" }, [
      el("div", { class: "sec-title", text: t("Bo góc (Border Radius)", "Corner Radius") }),
      slider(t("Bo góc Panel lớn", "Main Panel Radius"), sf.panelRadius, 0, 32, 1, "px", (v, done) => { sf.panelRadius = v; commitDraft(done); }),
      slider(t("Bo góc Card & Tin nhắn AI", "Card & AI Message Radius"), sf.cardRadius, 0, 32, 1, "px", (v, done) => { sf.cardRadius = v; commitDraft(done); }),
      slider(t("Bo góc Khung nhập Composer", "Composer Radius"), sf.composerRadius, 0, 32, 1, "px", (v, done) => { sf.composerRadius = v; commitDraft(done); }),
      slider(t("Bo góc Bong bóng User", "User Bubble Radius"), sf.bubbleRadius, 0, 32, 1, "px", (v, done) => { sf.bubbleRadius = v; commitDraft(done); }),
    ]));
  }

  function renderColorsTab(d) {
    // 1. Quick Palette Presets (keeps current wallpaper & opacity)
    const presetRow = el("div", { class: "grid2" }, Object.entries(PRESET_SWATCHES).map(([id, p]) =>
      el("button", {
        type: "button",
        class: "btn sm" + (d.preset === id ? " active" : ""),
        onClick: async () => {
          try {
            setStatus(t(`Đang đổi bảng màu ${p.label}...`, `Applying palette ${p.label}...`), "busy");
            const res = await sendCommand("apply-preset-colors", { presetId: id, config: d });
            draftRevision++;
            applyReceivedState(res, { force: true });
            setStatus(t(`Đã đổi bảng màu ${p.label}`, `Applied palette ${p.label}`), "ok");
          } catch (e) {
            setStatus(t("Lỗi đổi preset: ", "Preset error: ") + e.message, "err");
          }
        },
      }, [
        el("span", { class: "dot", style: { background: p.colors[1], width: "10px", height: "10px" } }),
        p.label,
      ])
    ));

    // 2. Color pickers (Dark vs Light)
    const isLightC = state.colorModeTab === "light";
    const cSeg = el("div", { class: "seg" }, [
      el("button", { type: "button", class: !isLightC ? "active" : "", text: t("🌙 Bảng màu Dark", "🌙 Dark Palette"), onClick: () => { userEditedModeTabs = true; state.colorModeTab = "dark"; renderBody(); } }),
      el("button", { type: "button", class: isLightC ? "active" : "", text: t("☀️ Bảng màu Light", "☀️ Light Palette"), onClick: () => { userEditedModeTabs = true; state.colorModeTab = "light"; renderBody(); } }),
    ]);

    const colorKeys = isLightC
      ? [
          ["chromeBg", t("Nền Chrome", "Chrome Bg")], ["chromeFg", t("Chữ Chrome", "Chrome Text")], ["primary", t("Nhấn chính", "Primary")], ["text", t("Chữ chính", "Text")],
          ["textMuted", t("Chữ phụ", "Muted Text")], ["surfaceBase", t("Nền Card", "Surface")], ["sidebarBase", t("Nền Sidebar", "Sidebar")], ["overlayBase", t("Nền Popup", "Overlay")],
          ["scrimBase", t("Màu phủ Scrim", "Scrim")], ["paper0", "Paper 0"], ["paper1", "Paper 1"], ["paper2", "Paper 2"], ["paper3", "Paper 3"],
        ]
      : [
          ["chromeBg", t("Nền Chrome", "Chrome Bg")], ["chromeFg", t("Chữ Chrome", "Chrome Text")], ["primary", t("Nhấn chính", "Primary")], ["accentBlue", t("Xanh Blue", "Blue")],
          ["accentAqua", t("Ngọc Aqua", "Aqua")], ["accentGreen", t("Xanh lá", "Green")], ["accentPink", t("Hồng Pink", "Pink")], ["accentViolet", t("Tím Violet", "Violet")],
          ["accentOrange", t("Cam Orange", "Orange")], ["text", t("Chữ chính", "Text")], ["textMuted", t("Chữ phụ", "Muted Text")], ["textSubtle", t("Chữ mờ", "Subtle Text")],
          ["surfaceBase", t("Nền Card", "Surface")], ["sidebarBase", t("Nền Sidebar", "Sidebar")], ["overlayBase", t("Nền Popup", "Overlay")], ["scrimBase", t("Màu phủ Scrim", "Scrim")],
          ["selection", t("Vùng chọn", "Selection")],
        ];

    const palGrid = el("div", { class: "grid2" }, colorKeys.map(([key, label]) =>
      colorPicker(label, d[state.colorModeTab][key], (val, done) => {
        d[state.colorModeTab][key] = val;
        commitDraft(done);
      })
    ));

    // 3. Composer & User Bubble Gradients (Dark Mode)
    const comp = d.composer;
    const compGrid = el("div", { class: "grid2" }, [
      colorPicker(t("Viền Composer 1", "Composer Rim 1"), comp.rimStart, (v, done) => { comp.rimStart = v; commitDraft(done); }),
      colorPicker(t("Viền Composer 2", "Composer Rim 2"), comp.rimMid, (v, done) => { comp.rimMid = v; commitDraft(done); }),
      colorPicker(t("Viền Composer 3", "Composer Rim 3"), comp.rimEnd, (v, done) => { comp.rimEnd = v; commitDraft(done); }),
      colorPicker(t("Nền Composer 1", "Composer Bg 1"), comp.innerStart, (v, done) => { comp.innerStart = v; commitDraft(done); }),
      colorPicker(t("Nền Composer 2", "Composer Bg 2"), comp.innerMid, (v, done) => { comp.innerMid = v; commitDraft(done); }),
      colorPicker(t("Nền Composer 3", "Composer Bg 3"), comp.innerEnd, (v, done) => { comp.innerEnd = v; commitDraft(done); }),
      colorPicker(t("Bong bóng User 1", "User Bubble 1"), comp.userBubbleStart, (v, done) => { comp.userBubbleStart = v; commitDraft(done); }),
      colorPicker(t("Bong bóng User 2", "User Bubble 2"), comp.userBubbleEnd, (v, done) => { comp.userBubbleEnd = v; commitDraft(done); }),
      colorPicker(t("Viền Bong bóng", "Bubble Border"), comp.userBubbleBorder, (v, done) => { comp.userBubbleBorder = v; commitDraft(done); }),
    ]);

    // 4. Avatars
    const av = d.avatars;
    const userAvSpec = String(d.userAvatar || "");
    const agentAvSpec = String((d.agentAvatar && d.agentAvatar.image) || "");
    const userIsNone = isNoneAsset(userAvSpec);
    const agentIsNone = isNoneAsset(agentAvSpec);

    const makeAvPreview = (spec, isAgent) => {
      const box = el("div", { class: "av-thumb" });
      if (isNoneAsset(spec)) {
        box.textContent = "—";
      } else if (isAgent && spec === "SVG_STAR") {
        box.appendChild(makeStarPreviewSvg(d.agentAvatar));
      } else if (state.thumbs[spec]) {
        box.appendChild(el("img", { src: state.thumbs[spec], alt: "avatar" }));
      } else {
        box.textContent = spec === "KEEP_EMBEDDED" ? "🖼️" : "✦";
      }
      return box;
    };

    const userAvToggle = el("label", { class: "toggle" }, [
      el("input", {
        type: "checkbox",
        ...(av.userVisible !== false && !userIsNone ? { checked: "checked" } : {}),
        onChange: (e) => {
          if (e.target.checked && userIsNone) {
            e.target.checked = false;
            setStatus(t("Chưa có ảnh Avatar User — hãy bấm 'Đổi Avatar User'", "No User Avatar image — click 'Change User Avatar'"), "err");
            return;
          }
          av.userVisible = e.target.checked;
          commitDraft(true);
        },
      }),
      t("Hiện Avatar User", "Show User Avatar"),
    ]);
    const agentAvToggle = el("label", { class: "toggle" }, [
      el("input", {
        type: "checkbox",
        ...(av.agentVisible !== false && !agentIsNone ? { checked: "checked" } : {}),
        onChange: (e) => {
          if (e.target.checked && agentIsNone) {
            d.agentAvatar = d.agentAvatar || {};
            d.agentAvatar.image = "SVG_STAR";
            av.agentVisible = true;
            commitDraft({ isCommit: true, forceDisk: true });
            renderBody();
            return;
          }
          av.agentVisible = e.target.checked;
          commitDraft(true);
        },
      }),
      t("Hiện Avatar Agent", "Show Agent Avatar"),
    ]);

    const userAvThumbBox = makeAvPreview(userAvSpec, false);
    const agentAvThumbBox = makeAvPreview(agentAvSpec, true);
    const refreshAgentStarThumb = () => {
      if (agentAvSpec !== "SVG_STAR") return;
      while (agentAvThumbBox.firstChild) agentAvThumbBox.removeChild(agentAvThumbBox.firstChild);
      agentAvThumbBox.appendChild(makeStarPreviewSvg(d.agentAvatar));
    };

    const avChildren = [
      el("div", { class: "sec-title", text: t("Tùy chỉnh Avatar User & Agent", "User & Agent Avatars") }),
      el("div", { class: "grid2" }, [
        el("div", { class: "av-card" }, [
          userAvThumbBox,
          el("div", { class: "av-meta" }, [
            el("span", { class: "av-label", text: t("Avatar User", "User Avatar") }),
            el("span", { class: "av-val", text: formatAssetLabel(userAvSpec), title: userAvSpec }),
          ]),
        ]),
        el("div", { class: "av-card" }, [
          agentAvThumbBox,
          el("div", { class: "av-meta" }, [
            el("span", { class: "av-label", text: t("Avatar Agent", "Agent Avatar") }),
            el("span", { class: "av-val", text: formatAssetLabel(agentAvSpec), title: agentAvSpec }),
          ]),
        ]),
      ]),
      el("div", { class: "row" }, [userAvToggle, agentAvToggle]),
      el("div", { class: "grid2" }, [
        el("button", { type: "button", class: "btn accent sm", text: t("🖼️ Đổi Avatar User", "🖼️ Change User Avatar"), onClick: () => pickNativeImage("userAvatar") }),
        el("button", { type: "button", class: "btn accent sm", text: t("🖼️ Đổi Avatar Agent", "🖼️ Change Agent Avatar"), onClick: () => pickNativeImage("agentAvatar") }),
      ]),
      el("div", { class: "grid2" }, [
        el("button", {
          type: "button", class: "btn sm" + (userIsNone ? " active" : ""), text: t("🚫 Tắt ảnh User", "🚫 Hide User Avatar"),
          onClick: () => {
            d.userAvatar = "NONE";
            av.userVisible = false;
            commitDraft({ isCommit: true, forceDisk: true });
            renderBody();
          },
        }),
        el("button", {
          type: "button", class: "btn sm" + (agentIsNone ? " active" : ""), text: t("🚫 Tắt ảnh Agent", "🚫 Hide Agent Avatar"),
          onClick: () => {
            d.agentAvatar = d.agentAvatar || {};
            d.agentAvatar.image = "NONE";
            av.agentVisible = false;
            commitDraft({ isCommit: true, forceDisk: true });
            renderBody();
          },
        }),
      ]),
      el("div", { class: "grid2" }, [
        el("button", {
          type: "button", class: "btn sm" + (agentAvSpec === "SVG_STAR" ? " active" : ""), text: t("✦ Agent: Sao 4 cánh SVG", "✦ Agent: 4-Point Star SVG"),
          onClick: () => {
            d.agentAvatar = d.agentAvatar || {};
            d.agentAvatar.image = "SVG_STAR";
            av.agentVisible = true;
            commitDraft({ isCommit: true, forceDisk: true });
            renderBody();
          },
        }),
        el("button", {
          type: "button", class: "btn sm", text: t("📐 Xoay 0° (Thẳng cả 2)", "📐 Reset 0° Rotation"),
          onClick: () => { av.userRotate = 0; av.agentRotate = 0; commitDraft(true); renderBody(); },
        }),
      ]),
    ];

    // Avatar / Icon Library Grid (separated from Wallpapers)
    const avLibrary = state.library.filter((x) => x.kind === "avatar");
    const activeAvSpec = state.avatarLibTarget === "agentAvatar" ? agentAvSpec : userAvSpec;
    const avTargetSeg = el("div", { class: "seg", style: { marginTop: "4px" } }, [
      el("button", {
        type: "button",
        class: state.avatarLibTarget === "userAvatar" ? "active" : "",
        text: t("👤 Gắn cho User", "👤 Apply to User"),
        onClick: () => { state.avatarLibTarget = "userAvatar"; renderBody(); },
      }),
      el("button", {
        type: "button",
        class: state.avatarLibTarget === "agentAvatar" ? "active" : "",
        text: t("✦ Gắn cho Agent", "✦ Apply to Agent"),
        onClick: () => { state.avatarLibTarget = "agentAvatar"; renderBody(); },
      }),
    ]);
    const avLibGrid = el("div", { class: "lib-grid" });
    if (!avLibrary.length) {
      avLibGrid.appendChild(el("div", {
        style: { gridColumn: "1 / -1", color: "#8A8980", textAlign: "center", padding: "8px" },
        text: t("Chưa có ảnh icon/avatar nào.", "No avatar/icon images yet."),
      }));
    } else {
      for (const item of avLibrary) {
        const thumbUrl = state.thumbs[item.id];
        const avCard = el("div", {
          class: "lib-item" + (activeAvSpec === item.id ? " active" : ""),
          title: `${item.filename} (${Math.round(item.size / 1024)} KB)`,
          onClick: () => {
            if (state.avatarLibTarget === "agentAvatar") {
              d.agentAvatar = d.agentAvatar || {};
              d.agentAvatar.image = item.id;
              av.agentVisible = true;
            } else {
              d.userAvatar = item.id;
              av.userVisible = true;
            }
            commitDraft({ isCommit: true, forceDisk: true });
            renderBody();
          },
        }, [
          thumbUrl
            ? el("img", { src: thumbUrl, alt: item.filename })
            : el("div", { class: "lib-fallback", text: item.filename }),
          el("button", {
            type: "button",
            class: "lib-del",
            text: "✕",
            title: t("Xóa khỏi thư viện icon", "Remove from icon library"),
            onClick: async (e) => {
              e.stopPropagation();
              try {
                const data = await sendCommand("delete-library-asset", { assetId: item.id, config: state.draft });
                draftRevision++;
                applyReceivedState(data, { force: true });
                setStatus(t("Đã xóa icon khỏi thư viện", "Removed icon from library"), "ok");
              } catch (err) {
                setStatus(t("Lỗi xóa icon: ", "Delete error: ") + err.message, "err");
              }
            },
          }),
        ]);
        avLibGrid.appendChild(avCard);
      }
    }
    const avUrlInp = el("input", {
      type: "text",
      class: "txt",
      value: state.avUrlInput,
      placeholder: t("Dán link icon/avatar hoặc link Pinterest...", "Paste avatar / Pinterest URL..."),
      onInput: (e) => { state.avUrlInput = e.target.value; },
      onKeydown: (e) => { if (e.key === "Enter") { e.preventDefault(); void importImageUrl(state.avUrlInput, state.avatarLibTarget); } },
    });
    const avUrlRow = el("div", { class: "row", style: { marginTop: "2px" } }, [
      avUrlInp,
      el("button", {
        type: "button",
        class: "btn accent sm",
        text: t("⬇️ Tải URL", "⬇️ Import"),
        onClick: () => void importImageUrl(state.avUrlInput, state.avatarLibTarget),
      }),
    ]);

    // Online Cute Avatar / Icon Explorer (Nekos.best & Iconify Fluent Emoji)
    const avOnline = state.avOnline;
    const avOnlineNodes = [
      el("div", { class: "sec-title", style: { marginTop: "6px" } }, [
        t("🌐 Kho Icon / Avatar Cute Online", "🌐 Online Cute Avatars & Icons"),
        el("button", {
          type: "button",
          class: "btn sm" + (avOnline.open ? " active" : ""),
          text: avOnline.open ? t("Thu gọn", "Hide") : t("Mở kho", "Browse"),
          onClick: () => {
            avOnline.open = !avOnline.open;
            if (avOnline.open && !avOnline.items.length && !avOnline.loading) {
              void runOnlineSearch("avOnline", avOnline.source, avOnline.query, 1);
            } else {
              renderBody();
            }
          },
        }),
      ]),
    ];
    if (avOnline.open) {
      const srcSeg = el("div", { class: "seg" }, [
        el("button", {
          type: "button",
          class: avOnline.source === "nekos" ? "active" : "",
          text: t("🐱 Anime Cute (Nekos)", "🐱 Cute Anime (Nekos)"),
          onClick: () => void runOnlineSearch("avOnline", "nekos", "neko", 1),
        }),
        el("button", {
          type: "button",
          class: avOnline.source === "iconify" ? "active" : "",
          text: t("✨ Emoji Cute (Iconify)", "✨ Cute Emoji (Iconify)"),
          onClick: () => void runOnlineSearch("avOnline", "iconify", avOnline.source === "iconify" ? avOnline.query : "cat", 1),
        }),
      ]);
      const avQInp = el("input", {
        type: "text",
        class: "txt",
        value: avOnline.query,
        placeholder: avOnline.source === "nekos"
          ? t("Loại: neko, kitsune, waifu, husbando", "Category: neko, kitsune, waifu")
          : t("Tìm emoji: cat, sakura, star, ghost, bunny...", "Search emoji: cat, sakura, star, ghost..."),
        onInput: (e) => { avOnline.query = e.target.value; },
        onKeydown: (e) => { if (e.key === "Enter") { e.preventDefault(); void runOnlineSearch("avOnline", avOnline.source, avOnline.query, 1); } },
      });
      const avTags = avOnline.source === "nekos"
        ? ["neko", "kitsune", "waifu", "husbando"]
        : ["cat", "sakura", "star", "ghost", "rabbit", "sparkle", "heart"];
      const avTagRow = el("div", { class: "row", style: { flexWrap: "wrap", gap: "4px" } }, avTags.map((tag) =>
        el("button", {
          type: "button",
          class: "btn sm" + (avOnline.query.toLowerCase() === tag ? " active" : ""),
          style: { flex: "0 0 auto", padding: "3px 7px", fontSize: "10.5px" },
          text: tag,
          onClick: () => void runOnlineSearch("avOnline", avOnline.source, tag, 1),
        })
      ));
      const avOnlineGrid = el("div", { class: "lib-grid" });
      if (avOnline.loading) {
        avOnlineGrid.appendChild(el("div", { style: { gridColumn: "1 / -1", color: "#A3B8EF", textAlign: "center", padding: "10px" }, text: t("⏳ Đang tải icon/avatar cute...", "⏳ Loading cute icons...") }));
      } else if (avOnline.error) {
        avOnlineGrid.appendChild(el("div", { style: { gridColumn: "1 / -1", color: "#E46876", textAlign: "center", padding: "8px", fontSize: "11px" }, text: avOnline.error }));
      } else if (avOnline.items.length) {
        for (const item of avOnline.items) {
          const isSelected = Boolean(avOnline.previewItem && avOnline.previewItem.id === item.id);
          avOnlineGrid.appendChild(el("div", {
            class: "lib-item" + (isSelected ? " active" : ""),
            title: `${item.title} — ${t("Bấm để xem trước", "Click to preview")}`,
            onClick: () => {
              avOnline.previewItem = item;
              renderBody();
            },
          }, [
            item.thumb
              ? el("img", { src: item.thumb, alt: item.title, style: avOnline.source === "iconify" ? { objectFit: "contain", padding: "6px" } : {} })
              : el("div", { class: "lib-fallback", text: item.title }),
          ]));
        }
      }
      avOnlineNodes.push(
        srcSeg,
        el("div", { class: "row" }, [
          avQInp,
          el("button", {
            type: "button",
            class: "btn accent sm",
            text: avOnline.source === "nekos" ? t("🎲 Đổi mẫu", "🎲 Refresh") : t("🔍 Tìm", "🔍 Search"),
            onClick: () => void runOnlineSearch("avOnline", avOnline.source, avOnline.query, avOnline.page + 1),
          }),
        ]),
        avTagRow
      );
      if (avOnline.previewItem) {
        const pItem = avOnline.previewItem;
        avOnlineNodes.push(el("div", {
          style: {
            border: "1px solid rgba(163, 184, 239, 0.35)",
            borderRadius: "10px",
            padding: "8px",
            background: "rgba(15, 25, 38, 0.72)",
            display: "flex",
            flexDirection: "column",
            gap: "6px",
          },
        }, [
          el("div", { class: "row", style: { justifyContent: "space-between" } }, [
            el("span", { style: { fontSize: "11px", color: "#E1EEF4", fontWeight: "600" }, text: t("👁️ Xem trước Icon / Avatar", "👁️ Icon / Avatar Preview") + (pItem.title ? ` (${pItem.title})` : "") }),
            el("button", {
              type: "button",
              class: "btn sm",
              style: { flex: "0 0 auto", padding: "2px 7px" },
              text: "✕",
              onClick: () => {
                avOnline.previewItem = null;
                renderBody();
              },
            }),
          ]),
          el("div", { style: { display: "flex", alignItems: "center", justifyContent: "center", gap: "12px", padding: "4px 0" } }, [
            pItem.thumb
              ? el("img", {
                  src: pItem.thumb,
                  alt: pItem.title,
                  style: {
                    width: "96px",
                    height: "96px",
                    objectFit: avOnline.source === "iconify" ? "contain" : "cover",
                    borderRadius: "16px",
                    border: "1px solid rgba(255,255,255,0.16)",
                    background: "rgba(0,0,0,0.22)",
                    padding: avOnline.source === "iconify" ? "8px" : "0",
                  },
                })
              : el("div", { class: "hint", text: pItem.title }),
            pItem.thumb
              ? el("img", {
                  src: pItem.thumb,
                  alt: pItem.title,
                  style: {
                    width: "44px",
                    height: "44px",
                    objectFit: avOnline.source === "iconify" ? "contain" : "cover",
                    borderRadius: "50%",
                    border: "1.5px solid rgba(115, 218, 202, 0.65)",
                    background: "rgba(0,0,0,0.22)",
                    padding: avOnline.source === "iconify" ? "4px" : "0",
                  },
                })
              : null,
          ]),
          el("div", { class: "grid2" }, [
            el("button", {
              type: "button",
              class: "btn accent sm",
              text: t("⬇️ Gắn cho User", "⬇️ Apply to User"),
              onClick: () => void importImageUrl(pItem.url, "userAvatar"),
            }),
            el("button", {
              type: "button",
              class: "btn accent sm",
              text: t("⬇️ Gắn cho Agent", "⬇️ Apply to Agent"),
              onClick: () => void importImageUrl(pItem.url, "agentAvatar"),
            }),
          ]),
        ]));
      }
      avOnlineNodes.push(avOnlineGrid);
    }

    avChildren.push(
      el("div", { class: "sec-title", style: { marginTop: "6px" } }, [
        t("Thư viện Icon / Avatar", "Avatar & Icon Library"),
        el("span", { text: t(`${avLibrary.length} ảnh`, `${avLibrary.length} items`) }),
      ]),
      avTargetSeg,
      avUrlRow,
      avLibGrid,
      ...avOnlineNodes
    );

    if (agentAvSpec === "SVG_STAR") {
      d.agentAvatar.bgStops = Array.isArray(d.agentAvatar.bgStops) && d.agentAvatar.bgStops.length >= 3
        ? d.agentAvatar.bgStops : ["#FAF7E6", "#F6ECC9", "#EBE3CC"];
      d.agentAvatar.iconStops = Array.isArray(d.agentAvatar.iconStops) && d.agentAvatar.iconStops.length >= 3
        ? d.agentAvatar.iconStops : ["#1F6E97", "#285C84", "#0E3252"];
      avChildren.push(
        el("div", { class: "hint", text: t("Màu Sao 4 cánh SVG (hiển thị live ngay khi kéo):", "4-Point Star SVG Colors (live preview):") }),
        el("div", { class: "grid2" }, [
          colorPicker(t("Nền Sao 1", "Star Bg 1"), d.agentAvatar.bgStops[0], (v, done) => { d.agentAvatar.bgStops[0] = v; refreshAgentStarThumb(); commitDraft({ isCommit: done, forceDisk: done && state.autoSave }); }),
          colorPicker(t("Nền Sao 2", "Star Bg 2"), d.agentAvatar.bgStops[1], (v, done) => { d.agentAvatar.bgStops[1] = v; refreshAgentStarThumb(); commitDraft({ isCommit: done, forceDisk: done && state.autoSave }); }),
          colorPicker(t("Nền Sao 3", "Star Bg 3"), d.agentAvatar.bgStops[2], (v, done) => { d.agentAvatar.bgStops[2] = v; refreshAgentStarThumb(); commitDraft({ isCommit: done, forceDisk: done && state.autoSave }); }),
          colorPicker(t("Sao 1", "Star Icon 1"), d.agentAvatar.iconStops[0], (v, done) => { d.agentAvatar.iconStops[0] = v; refreshAgentStarThumb(); commitDraft({ isCommit: done, forceDisk: done && state.autoSave }); }),
          colorPicker(t("Sao 2", "Star Icon 2"), d.agentAvatar.iconStops[1], (v, done) => { d.agentAvatar.iconStops[1] = v; refreshAgentStarThumb(); commitDraft({ isCommit: done, forceDisk: done && state.autoSave }); }),
          colorPicker(t("Sao 3", "Star Icon 3"), d.agentAvatar.iconStops[2], (v, done) => { d.agentAvatar.iconStops[2] = v; refreshAgentStarThumb(); commitDraft({ isCommit: done, forceDisk: done && state.autoSave }); }),
        ])
      );
    }

    avChildren.push(
      slider(t("Kích thước Avatar User", "User Avatar Size"), av.userSize, 18, 64, 1, "px", (v, done) => { av.userSize = v; commitDraft(done); }),
      slider(t("Bo góc Avatar User (50% = Tròn)", "User Avatar Radius (50% = Circle)"), av.userRadius, 0, 50, 1, "%", (v, done) => { av.userRadius = v; commitDraft(done); }),
      slider(t("Góc nghiêng Avatar User", "User Avatar Tilt"), av.userRotate, -45, 45, 1, "°", (v, done) => { av.userRotate = v; commitDraft(done); }),
      slider(t("Kích thước Avatar Agent", "Agent Avatar Size"), av.agentSize, 18, 64, 1, "px", (v, done) => { av.agentSize = v; commitDraft(done); }),
      slider(t("Bo góc Avatar Agent (50% = Tròn)", "Agent Avatar Radius (50% = Circle)"), av.agentRadius, 0, 50, 1, "%", (v, done) => { av.agentRadius = v; commitDraft(done); }),
      slider(t("Góc nghiêng Avatar Agent", "Agent Avatar Tilt"), av.agentRotate, -45, 45, 1, "°", (v, done) => { av.agentRotate = v; commitDraft(done); })
    );

    body.appendChild(el("div", { class: "sec" }, [
      el("div", { class: "sec-title", text: t("Bảng màu nhanh (Giữ nguyên hình nền)", "Quick Palette Presets (Keep Wallpaper)") }),
      presetRow,
    ]));

    body.appendChild(el("div", { class: "sec" }, [
      cSeg,
      palGrid,
    ]));

    body.appendChild(el("div", { class: "sec" }, [
      el("div", { class: "sec-title" }, [
        t("Gradient Khung nhập & Bong bóng User", "Composer & User Bubble Gradients"),
        el("span", { class: "hint", text: t("Áp dụng Dark Mode", "Dark Mode") }),
      ]),
      compGrid,
    ]));

    appendRightOrBody(el("div", { class: "sec" }, avChildren));
  }

  function renderAdvancedTab(d) {
    const typo = d.typography;
    const ld = d.loading;
    const st = d.studio || {};

    const uiFontInp = el("input", {
      type: "text",
      value: typo.uiFont || "",
      placeholder: t("Hoặc nhập tên font cài trên máy...", "Or enter installed font name..."),
      onInput: (e) => {
        typo.uiFont = e.target.value;
        uiFontSel.value = UI_FONTS.includes(typo.uiFont) ? typo.uiFont : "";
        commitDraft(false);
      },
      onChange: (e) => { typo.uiFont = e.target.value; commitDraft(true); },
    });
    const uiFontSel = el("select", {
      onChange: (e) => {
        typo.uiFont = e.target.value;
        uiFontInp.value = e.target.value;
        commitDraft(true);
      },
    }, UI_FONTS.map((f) => el("option", { value: f, text: f || t("Mặc định / Tùy chỉnh", "Default / Custom") })));
    uiFontSel.value = UI_FONTS.includes(typo.uiFont) ? typo.uiFont : "";

    const monoFontInp = el("input", {
      type: "text",
      value: typo.monoFont || "",
      placeholder: t("Hoặc nhập tên mono font...", "Or enter mono font name..."),
      onInput: (e) => {
        typo.monoFont = e.target.value;
        monoFontSel.value = MONO_FONTS.includes(typo.monoFont) ? typo.monoFont : "";
        commitDraft(false);
      },
      onChange: (e) => { typo.monoFont = e.target.value; commitDraft(true); },
    });
    const monoFontSel = el("select", {
      onChange: (e) => {
        typo.monoFont = e.target.value;
        monoFontInp.value = e.target.value;
        commitDraft(true);
      },
    }, MONO_FONTS.map((f) => el("option", { value: f, text: f || t("Mặc định / Tùy chỉnh", "Default / Custom") })));
    monoFontSel.value = MONO_FONTS.includes(typo.monoFont) ? typo.monoFont : "";

    body.appendChild(el("div", { class: "sec" }, [
      el("div", { class: "sec-title", text: t("Kiểu chữ & Cỡ chữ (Typography)", "Typography & Sizing") }),
      el("div", { class: "grid2" }, [
        el("div", { class: "col" }, [el("span", { style: { fontSize: "11px", color: "#CFC8A3" }, text: t("Font giao diện", "UI Font") }), uiFontSel, uiFontInp]),
        el("div", { class: "col" }, [el("span", { style: { fontSize: "11px", color: "#CFC8A3" }, text: t("Font Code", "Code Font") }), monoFontSel, monoFontInp]),
      ]),
      slider(t("Cỡ chữ Chat (0 = Mặc định)", "Chat Font Size (0 = Default)"), typo.chatFontSize, 0, 26, 1, "px", (v, done) => { typo.chatFontSize = v; commitDraft(done); }),
      slider(t("Cỡ chữ Code (0 = Mặc định)", "Code Font Size (0 = Default)"), typo.codeFontSize, 0, 24, 1, "px", (v, done) => { typo.codeFontSize = v; commitDraft(done); }),
      slider(t("Giãn dòng Chat (Line Height)", "Chat Line Height"), typo.lineHeight, 1.15, 2.2, 0.02, "", (v, done) => { typo.lineHeight = v; commitDraft(done); }),
    ]));

    // Loading Screen
    const ldStyleSel = el("select", { onChange: (e) => { ld.style = e.target.value; commitDraft(true); } }, [
      el("option", { value: "kanagawa-wave", text: t("Kanagawa Wave (Biểu tượng sóng)", "Kanagawa Wave (Wave Emblem)") }),
      el("option", { value: "minimal", text: t("Tối giản (Minimal Ring)", "Minimal Ring") }),
      el("option", { value: "terminal", text: t("Terminal (Dấu nhắc >_)", "Terminal (Prompt >_)") }),
    ]);
    ldStyleSel.value = ld.style || "kanagawa-wave";

    body.appendChild(el("div", { class: "sec" }, [
      el("div", { class: "sec-title", text: t("Màn hình khởi động (Loading Screen)", "Startup Loading Screen") }),
      el("div", { class: "grid2" }, [
        el("input", {
          type: "text", value: ld.title || "", placeholder: t("Tiêu đề...", "Title..."),
          onInput: (e) => { ld.title = e.target.value; commitDraft(false); },
          onChange: (e) => { ld.title = e.target.value; commitDraft(true); },
        }),
        ldStyleSel,
      ]),
      el("input", {
        type: "text", value: ld.subtitle || "", placeholder: t("Dòng chữ phụ...", "Subtitle..."),
        onInput: (e) => { ld.subtitle = e.target.value; commitDraft(false); },
        onChange: (e) => { ld.subtitle = e.target.value; commitDraft(true); },
      }),
      el("div", { class: "row" }, [
        el("label", { class: "toggle" }, [
          el("input", { type: "checkbox", ...(ld.showEmblem !== false ? { checked: "checked" } : {}), onChange: (e) => { ld.showEmblem = e.target.checked; commitDraft(true); } }),
          t("Hiện biểu tượng", "Show Emblem"),
        ]),
        el("label", { class: "toggle" }, [
          el("input", { type: "checkbox", ...(ld.showProgress !== false ? { checked: "checked" } : {}), onChange: (e) => { ld.showProgress = e.target.checked; commitDraft(true); } }),
          t("Hiện thanh tiến trình", "Show Progress Bar"),
        ]),
      ]),
    ]));

    // Custom CSS editor
    const cssStatusHint = el("span", { class: "hint" });
    const updateCssHint = () => {
      const b = countCssBraces(state.customCss || "");
      if (b.open !== b.close) {
        cssStatusHint.textContent = t(`⚠️ Lệch ngoặc { ${b.open} / } ${b.close}`, `⚠️ Unbalanced { ${b.open} / } ${b.close}`);
        cssStatusHint.style.color = "#E46876";
      } else if (state.customCssDirty) {
        cssStatusHint.textContent = t("Chưa áp dụng • Ctrl+S để lưu", "Unsaved • Ctrl+S to apply");
        cssStatusHint.style.color = "#E6C384";
      } else {
        cssStatusHint.textContent = t("Đã đồng bộ • Tab thụt lề", "Synced • Tab indents");
        cssStatusHint.style.color = "#98BB6C";
      }
    };
    updateCssHint();

    const cssArea = el("textarea", {
      class: "code",
      placeholder: t("/* Nhập CSS tùy biến riêng tại đây... */", "/* Enter custom CSS overrides here... */"),
      onInput: (e) => {
        state.customCss = e.target.value;
        state.customCssDirty = state.customCss !== state.savedCustomCss;
        updateCssHint();
        updateBadgesAndButtons();
      },
    });
    cssArea.value = state.customCss || "";
    cssArea.addEventListener("keydown", (e) => {
      if (e.key === "Tab") {
        e.preventDefault();
        const start = cssArea.selectionStart;
        const end = cssArea.selectionEnd;
        cssArea.setRangeText("  ", start, end, "end");
        state.customCss = cssArea.value;
        state.customCssDirty = state.customCss !== state.savedCustomCss;
        updateCssHint();
        updateBadgesAndButtons();
      } else if ((e.ctrlKey || e.metaKey) && (e.key === "s" || e.key === "S" || e.code === "KeyS")) {
        e.preventDefault();
        void saveCustomCssNow(false).then(() => updateCssHint());
      }
    });

    appendRightOrBody(el("div", { class: "sec" }, [
      el("div", { class: "sec-title" }, ["Custom CSS (custom.css)", cssStatusHint]),
      cssArea,
      el("button", {
        type: "button", class: "btn accent", text: t("✨ Áp dụng Custom CSS ngay", "✨ Apply Custom CSS Now"),
        onClick: async () => {
          await saveCustomCssNow(false);
          updateCssHint();
        },
      }),
    ]));

    // Studio Options & Tools
    const langSel = el("select", {
      onChange: (e) => {
        d.studio = d.studio || {};
        d.studio.language = e.target.value === "en" ? "en" : "vi";
        commitDraft({ isCommit: true, forceDisk: true });
        renderAll();
      },
    }, [
      el("option", { value: "vi", text: "🇻🇳 Tiếng Việt" }),
      el("option", { value: "en", text: "🇺🇸 English" }),
    ]);
    langSel.value = st.language === "en" ? "en" : "vi";

    const pillPosSel = el("select", {
      onChange: (e) => {
        d.studio = d.studio || {};
        d.studio.pillPosition = e.target.value;
        updatePillVisibility();
        commitDraft(true);
      },
    }, [
      el("option", { value: "bottom-right", text: t("Góc dưới phải", "Bottom Right") }),
      el("option", { value: "bottom-left", text: t("Góc dưới trái", "Bottom Left") }),
      el("option", { value: "top-right", text: t("Góc trên phải", "Top Right") }),
    ]);
    pillPosSel.value = st.pillPosition || "bottom-right";

    const resetConfirming = state.confirmResetUntil > Date.now();
    const resetBtn = el("button", {
      type: "button",
      class: "btn sm" + (resetConfirming ? " danger" : ""),
      text: resetConfirming ? t("⚠️ Bấm lại để Reset?", "⚠️ Click again to Reset?") : t("↺ Reset mặc định", "↺ Reset Default"),
      title: t("Khôi phục cấu hình mặc định và xóa custom.css", "Restore defaults and clear custom.css"),
      onClick: async () => {
        if (Date.now() > state.confirmResetUntil) {
          state.confirmResetUntil = Date.now() + 4000;
          renderBody();
          setStatus(t("Bấm lại lần nữa để xác nhận Reset mặc định (sẽ xóa custom.css)", "Click again to confirm Reset (clears custom.css)"), "busy");
          return;
        }
        state.confirmResetUntil = 0;
        try {
          setStatus(t("Đang khôi phục mặc định...", "Resetting to defaults..."), "busy");
          const data = await sendCommand("reset-default");
          draftRevision++;
          state.customCssDirty = false;
          applyReceivedState(data, { force: true });
          setStatus(t("Đã khôi phục mặc định!", "Restored default settings!"), "ok");
        } catch (e) {
          setStatus(t("Lỗi reset: ", "Reset error: ") + e.message, "err");
        }
      },
    });

    appendRightOrBody(el("div", { class: "sec" }, [
      el("div", { class: "sec-title", text: t("Cài đặt Studio & Tiện ích", "Studio Settings & Tools") }),
      el("div", { class: "row" }, [
        el("label", { class: "toggle" }, [
          el("input", {
            type: "checkbox",
            ...(state.autoSave ? { checked: "checked" } : {}),
            onChange: (e) => {
              state.autoSave = e.target.checked;
              saveAutoSavePref(state.autoSave);
              if (state.autoSave && state.dirty) void flushConfigSave();
            },
          }),
          t("Tự động lưu khi kéo", "Auto-save while dragging"),
        ]),
        el("label", { class: "toggle" }, [
          el("input", {
            type: "checkbox",
            ...(st.showTriggerPill !== false ? { checked: "checked" } : {}),
            onChange: (e) => {
              d.studio = d.studio || {};
              d.studio.showTriggerPill = e.target.checked;
              updatePillVisibility();
              commitDraft(true);
            },
          }),
          t("Hiện nút nổi (Ctrl+Alt+K)", "Show floating pill (Ctrl+Alt+K)"),
        ]),
      ]),
      el("div", { class: "row" }, [el("span", { style: { fontSize: "11px", color: "#CFC8A3" }, text: t("Ngôn ngữ (Language)", "Language") }), el("div", { style: { width: "160px" } }, [langSel])]),
      el("div", { class: "row" }, [el("span", { style: { fontSize: "11px", color: "#CFC8A3" }, text: t("Vị trí nút nổi", "Floating Pill Position") }), el("div", { style: { width: "160px" } }, [pillPosSel])]),
      el("div", { class: "grid3" }, [
        el("button", {
          type: "button", class: "btn sm", text: t("📂 Mở thư mục", "📂 Open Folder"),
          onClick: async () => {
            try {
              await sendCommand("open-folder");
            } catch (e) {
              setStatus(t("Lỗi mở thư mục: ", "Open folder error: ") + e.message, "err");
            }
          },
        }),
        el("button", {
          type: "button", class: "btn sm", text: t("🔄 Reload app", "🔄 Reload App"),
          onClick: async () => {
            try {
              await sendCommand("reload-window");
            } catch (e) {
              setStatus(t("Lỗi reload: ", "Reload error: ") + e.message, "err");
            }
          },
        }),
        resetBtn,
      ]),
    ]));
  }

  function buildLivePreviewHero(d) {
    if (!panel.classList.contains("page-mode")) return null;
    const isLight = isLightDomMode();
    const pal = isLight ? (d.light || {}) : (d.dark || {});
    const av = d.avatars || {};
    const avRad = av.shape === "circle" ? "999px" : (av.shape === "square" ? "4px" : "7px");
    const uThumb = d.userAvatar && !isNoneAsset(d.userAvatar) ? state.thumbs[d.userAvatar] : null;
    const aThumb = d.agentAvatar && d.agentAvatar.image && !isNoneAsset(d.agentAvatar.image) ? state.thumbs[d.agentAvatar.image] : null;
    const profObj = (state.profiles || []).find((p) => p.id === d.activeProfile);
    const profName = profObj ? profObj.name : (d.activeProfile || d.preset || "Custom");

    if (!state.showPreview) {
      return el("div", { class: "pv-hero collapsed" }, [
        el("span", { class: "hint", text: t(`Xem trước trực tiếp đang thu gọn (${profName})`, `Live preview collapsed (${profName})`) }),
        el("button", {
          type: "button",
          class: "btn sm",
          text: t("Hiện xem trước", "Show Preview"),
          onClick: () => { state.showPreview = true; renderBody(); },
        }),
      ]);
    }

    const userAvNode = el("div", { class: "pv-av", style: { borderRadius: avRad } }, [
      uThumb ? el("img", { src: uThumb, alt: "User" }) : "U",
    ]);
    const aiAvNode = el("div", { class: "pv-av", style: { borderRadius: avRad } }, [
      aThumb ? el("img", { src: aThumb, alt: "AI" }) : "A",
    ]);

    const swatches = el("div", { class: "swatches" }, [
      pal.sidebarBg || pal.bg || "#0B121C",
      pal.surface || "#0F1926",
      pal.primary || "#73DACA",
      pal.blue || "#7AA2F7",
      pal.accent || "#F7768E",
    ].map((c) => el("span", { class: "sw", style: { background: c } })));

    return el("div", { class: "pv-hero" }, [
      el("div", { class: "pv-canvas" }, [
        el("div", { class: "pv-msg-row user" }, [
          el("div", { class: "pv-user-bubble", text: t("Kéo thanh trượt để xem khung chat đổi theo!", "Drag sliders to see live chat surfaces!") }),
          userAvNode,
        ]),
        el("div", { class: "pv-msg-row" }, [
          aiAvNode,
          el("div", { class: "pv-ai-card" }, [
            el("span", { text: t("Đây là xem trước trực tiếp kính mờ, bo góc, màu nhấn & avatar.", "Live preview of glass blur, radius, accent & avatars.") }),
            el("div", { class: "pv-code", text: "theme.apply({ glass: 'live', sync: 60fps });" }),
          ]),
        ]),
        el("div", { class: "pv-composer" }, [
          el("span", { text: t("Khung nhập tin nhắn (Composer)...", "Chat composer preview...") }),
          el("span", { class: "pv-send", text: "Send" }),
        ]),
      ]),
      el("div", { class: "pv-meta" }, [
        el("div", { style: { display: "flex", flexDirection: "column", gap: "4px" } }, [
          el("span", { class: "pv-kicker", text: t("Xem trước trực tiếp", "Live Preview") }),
          el("span", { class: "pv-heading", text: profName }),
          el("span", { class: "pv-sub", text: t("Hình nền hiển thị trực tiếp phía sau trang. Mọi thay đổi kính mờ, bo góc & màu sắc cập nhật ngay ở khung bên trái.", "Wallpaper shows live behind this page. Glass, radius & color edits update instantly on the left.") }),
        ]),
        swatches,
        el("div", { class: "pv-actions" }, [
          el("button", {
            type: "button",
            class: "btn sm accent",
            text: t("👁 Xem nền trống", "👁 Peek Wallpaper"),
            onClick: () => {
              state.peeking = true;
              panel.classList.add("peeking");
            },
          }),
          el("button", {
            type: "button",
            class: "btn sm",
            text: t("Thu gọn", "Hide"),
            onClick: () => { state.showPreview = false; renderBody(); },
          }),
        ]),
      ]),
    ]);
  }

  function renderBody() {
    const sameTab = lastRenderedTab === state.activeTab;
    const prevScroll = sameTab ? body.scrollTop : 0;
    const prevRightScroll = sameTab ? previewWing.scrollTop : 0;
    const prevLibGrid = sameTab ? (body.querySelector(".lib-grid") || previewWing.querySelector(".lib-grid")) : null;
    const prevLibScroll = prevLibGrid ? prevLibGrid.scrollTop : 0;
    lastRenderedTab = state.activeTab;

    while (body.firstChild) body.removeChild(body.firstChild);
    while (previewWing.firstChild) previewWing.removeChild(previewWing.firstChild);
    const d = state.draft;
    if (!d) {
      body.appendChild(el("div", { style: { textAlign: "center", padding: "30px", color: "#CFC8A3" }, text: t("Đang tải dữ liệu Theme Studio...", "Loading Theme Studio...") }));
      return;
    }
    const hero = buildLivePreviewHero(d);
    if (hero) previewWing.appendChild(hero);
    if (state.activeTab === "profiles") renderProfilesTab(d);
    else if (state.activeTab === "wallpaper") renderWallpaperTab(d);
    else if (state.activeTab === "surfaces") renderSurfacesTab(d);
    else if (state.activeTab === "colors") renderColorsTab(d);
    else renderAdvancedTab(d);

    if (sameTab) {
      body.scrollTop = prevScroll;
      previewWing.scrollTop = prevRightScroll;
      if (prevLibScroll > 0) {
        const nextLibGrid = body.querySelector(".lib-grid") || previewWing.querySelector(".lib-grid");
        if (nextLibGrid) nextLibGrid.scrollTop = prevLibScroll;
      }
    } else {
      body.scrollTop = 0;
      previewWing.scrollTop = 0;
    }

    if (savedPos && panel.classList.contains("open")) {
      applyPos(savedPos.left, savedPos.top);
    }
  }

  function renderAll() {
    updateBadgesAndButtons();
    updatePillVisibility();
    if (panel.classList.contains("open")) renderBody();
  }

  // Watch body & Antigravity IDE .monaco-workbench class changes (dark <-> light toggle)
  let bodyObserver = null;
  let workbenchObserver = null;
  let observedWorkbench = null;

  function hasWorkbenchThemeClass(wb) {
    return Boolean(
      wb &&
      (wb.classList.contains("vs") || wb.classList.contains("vs-dark") || wb.classList.contains("hc-light") || wb.classList.contains("hc-black"))
    );
  }

  function attachWorkbenchObserver() {
    const wb = typeof document.querySelector === "function" ? document.querySelector(".monaco-workbench") : null;
    if (wb === observedWorkbench && (!wb || wb.isConnected !== false)) return Boolean(wb);
    if (workbenchObserver) {
      workbenchObserver.disconnect();
      workbenchObserver = null;
    }
    observedWorkbench = wb;
    if (wb) {
      workbenchObserver = new MutationObserver(() => syncDomThemeMode());
      workbenchObserver.observe(wb, { attributes: true, attributeFilter: ["class"] });
      return true;
    }
    return false;
  }

  function syncDomThemeMode() {
    const hasWb = attachWorkbenchObserver();
    const isLight = isLightDomMode();
    const docEl = document.documentElement;
    if (docEl && typeof docEl.toggleAttribute === "function") {
      docEl.toggleAttribute("data-kn-light", isLight);
      docEl.toggleAttribute("data-kn-ide", hasWb);
    }
    modeBadge.textContent = isLight ? "☀️ Light" : "🌙 Dark";
    if (hasWb && !initialWorkbenchModeSynced && hasWorkbenchThemeClass(observedWorkbench)) {
      initialWorkbenchModeSynced = true;
      if (!userEditedModeTabs) {
        const nextMode = isLight ? "light" : "dark";
        const changed = state.wpModeTab !== nextMode || state.colorModeTab !== nextMode;
        state.wpModeTab = nextMode;
        state.colorModeTab = nextMode;
        if (changed && panel.classList.contains("open")) renderBody();
      }
    }
  }

  // --- Browser-Hole Cutout Observer (keeps embedded WebContentsView visible) ---
  let holeResizeObserver = null;
  let observedHoleEl = null;
  let holeRaf = 0;

  function updateBrowserHoleClip() {
    holeRaf = 0;
    const docEl = document.documentElement;
    if (!docEl || !document.body) return;
    const hasHole = document.body.getAttribute("data-has-browser-hole") === "true";
    if (typeof docEl.toggleAttribute === "function") {
      docEl.toggleAttribute("data-kn-hole", hasHole);
    }
    if (!hasHole) {
      if (observedHoleEl && holeResizeObserver) {
        try { holeResizeObserver.unobserve(observedHoleEl); } catch {}
        observedHoleEl = null;
      }
      docEl.style.removeProperty("--kn-hole-clip");
      return;
    }

    const holeEl = document.querySelector('[data-browser-hole]:not([data-browser-hole="false"])');
    if (!holeEl) {
      docEl.style.removeProperty("--kn-hole-clip");
      return;
    }

    if (typeof ResizeObserver === "function") {
      if (!holeResizeObserver) {
        holeResizeObserver = new ResizeObserver(scheduleBrowserHoleClip);
      }
      if (observedHoleEl !== holeEl) {
        if (observedHoleEl) {
          try { holeResizeObserver.unobserve(observedHoleEl); } catch {}
        }
        try { holeResizeObserver.observe(holeEl); } catch {}
        observedHoleEl = holeEl;
      }
    }

    const rect = holeEl.getBoundingClientRect();
    if (rect.width > 1 && rect.height > 1) {
      const l = Math.max(0, Math.round(rect.left));
      const t = Math.max(0, Math.round(rect.top));
      const r = Math.max(l, Math.round(rect.right));
      const b = Math.max(t, Math.round(rect.bottom));
      docEl.style.setProperty(
        "--kn-hole-clip",
        `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${l}px ${t}px, ${r}px ${t}px, ${r}px ${b}px, ${l}px ${b}px, ${l}px ${t}px)`
      );
    } else {
      docEl.style.removeProperty("--kn-hole-clip");
    }
  }

  function scheduleBrowserHoleClip() {
    if (holeRaf) return;
    holeRaf = requestAnimationFrame(updateBrowserHoleClip);
  }

  window.addEventListener("resize", scheduleBrowserHoleClip, { passive: true });
  updateBrowserHoleClip();

  if (document.body) {
    syncDomThemeMode();
    if (observedWorkbench && hasWorkbenchThemeClass(observedWorkbench)) initialWorkbenchModeSynced = true;
    bodyObserver = new MutationObserver((muts) => {
      let needThemeSync = false;
      let needHoleSync = false;
      for (const m of muts) {
        if (m.type === "attributes") {
          if (m.attributeName === "class") needThemeSync = true;
          else if (m.attributeName === "data-has-browser-hole") needHoleSync = true;
        } else if (m.type === "childList" && !observedWorkbench) {
          for (const n of m.addedNodes) {
            if (n && n.nodeType === 1 && n.classList && n.classList.contains("monaco-workbench")) {
              needThemeSync = true;
              break;
            }
          }
        }
      }
      if (needThemeSync) syncDomThemeMode();
      if (needHoleSync) scheduleBrowserHoleClip();
    });
    // .monaco-workbench is always a direct child of <body>, and data-has-browser-hole is on <body> itself — NEVER use subtree:true here!
    bodyObserver.observe(document.body, {
      attributes: true,
      attributeFilter: ["class", "data-has-browser-hole"],
      childList: true,
    });
  }

  // Global Ctrl+V image paste support while Studio panel is open (e.g. Copy image on Pinterest -> Ctrl+V)
  const onWindowPaste = (e) => {
    if (!panel.classList.contains("open")) return;
    const dt = e.clipboardData;
    if (!dt || !dt.items) return;
    let imgFile = null;
    for (const item of dt.items) {
      if (item && item.kind === "file" && String(item.type || "").startsWith("image/")) {
        imgFile = item.getAsFile();
        if (imgFile) break;
      }
    }
    if (!imgFile) return;
    e.preventDefault();
    const target = state.activeTab === "colors"
      ? state.avatarLibTarget
      : (state.wpModeTab === "light" ? "wallpaperLight" : "wallpaper");
    void uploadDroppedFile(imgFile, target);
  };
  window.addEventListener("paste", onWindowPaste);

  // Initial sync of pill visibility
  sendCommand("get-state").then((data) => applyReceivedState(data, { force: true })).catch(() => {});

  window.__knStudio = {
    open: openPanel,
    close: closePanel,
    toggle: () => (panel.classList.contains("open") ? closePanel() : openPanel()),
    stop: () => {
      clearTimeout(saveDebounce);
      for (const entry of pending.values()) {
        if (entry.timer) clearTimeout(entry.timer);
        try { entry.reject(new Error("Studio stopped")); } catch {}
      }
      pending.clear();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("paste", onWindowPaste);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerCancel);
      window.removeEventListener("blur", onWindowBlur);
      window.removeEventListener("resize", onWindowResize);
      window.removeEventListener("resize", scheduleBrowserHoleClip);
      if (holeRaf) {
        cancelAnimationFrame(holeRaf);
        holeRaf = 0;
      }
      if (holeResizeObserver) {
        holeResizeObserver.disconnect();
        holeResizeObserver = null;
        observedHoleEl = null;
      }
      try {
        document.documentElement.style.removeProperty("--kn-hole-clip");
        document.documentElement.removeAttribute("data-kn-light");
        document.documentElement.removeAttribute("data-kn-ide");
        document.documentElement.removeAttribute("data-kn-hole");
      } catch {}
      if (workbenchObserver) {
        workbenchObserver.disconnect();
        workbenchObserver = null;
        observedWorkbench = null;
      }
      if (bodyObserver) {
        bodyObserver.disconnect();
        bodyObserver = null;
      }
      clearLiveOnlineWallpaperPreview();
      detachPageObserver();
      clearLiveDomOverrides();
      document.removeEventListener("click", onDocumentSidebarClick, { capture: true });
      while (sidebarMountTimers.length) clearTimeout(sidebarMountTimers.pop());
      try {
        const sbBtn = document.getElementById(SIDEBAR_BTN_ID);
        if (sbBtn) sbBtn.remove();
      } catch {}
      try { host.remove(); } catch {}
      delete window.__knStudio;
      delete window.__knStudioReceive;
    },
  };
  return "installed";
})();
