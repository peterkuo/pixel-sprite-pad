'use strict';

(function () {
  const el = id => document.getElementById(id);
  const LANG_KEY = 'pixel-sprite-pad.language';
  const PROJECT_KEY = 'pixel-sprite-pad.project';
  const MAX_HISTORY = 40;
  const MAX_LAYERS = 8;
  const MAX_FRAMES = 24;
  const MAX_COLORS = 32;
  const VALID_SIZES = [8, 16, 24, 32, 48, 64];
  const MAX_EXPORT_DIM = 2048;

  // Language state
  let langChoice = matchLanguage(new URLSearchParams(location.search).get('lang'));
  try { langChoice ||= matchLanguage(localStorage.getItem(LANG_KEY)); } catch {}
  let currentLang = langChoice || detectLanguage(navigator.languages, navigator.language);

  const t = (key, vars) => getUiText(currentLang, key, vars);
  const coreT = key => messages[currentLang]?.[key] || messages.en[key] || key;

  // Error recovery banner
  let errorShown = false;
  function showFatalBanner() {
    if (errorShown) return;
    errorShown = true;
    const banner = el('errorBanner');
    if (!banner) return;
    el('errorBannerText').textContent = t('errorReload');
    el('errorReloadBtn').textContent = t('reloadBtn');
    el('errorResetBtn').textContent = t('resetAppBtn');
    banner.hidden = false;
  }
  window.addEventListener('error', showFatalBanner);
  window.addEventListener('unhandledrejection', showFatalBanner);

  // Toast with Top Layer popover + optional Undo action
  const toast = el('toast');
  let toastTimer = 0;
  function hideToast() {
    clearTimeout(toastTimer);
    if (!toast) return;
    toast.classList.remove('show');
    if (typeof toast.hidePopover === 'function') {
      try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
    }
  }
  function showToast(message, options = {}) {
    if (!toast) return;
    clearTimeout(toastTimer);
    const { durationMs = 2000, actionLabel = '', onAction = null } = options;
    toast.replaceChildren();
    const span = document.createElement('span');
    span.textContent = String(message ?? '');
    toast.append(span);
    if (actionLabel && typeof onAction === 'function') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = actionLabel;
      btn.onclick = () => {
        hideToast();
        onAction();
      };
      toast.append(btn);
    }
    if (typeof toast.showPopover === 'function') {
      try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
      try { toast.showPopover(); } catch {}
    }
    toast.classList.add('show');
    toastTimer = setTimeout(hideToast, durationMs);
  }

  // Safe confirmation modal
  const confirmDialog = el('confirmDialog');
  let confirmResolver = null;
  function askConfirm(title, message) {
    return new Promise(resolve => {
      confirmResolver = resolve;
      el('confirmTitle').textContent = title;
      el('confirmMessage').textContent = message;
      confirmDialog.showModal();
    });
  }
  function finishConfirm(result) {
    if (confirmDialog.open) confirmDialog.close();
    if (confirmResolver) {
      const fn = confirmResolver;
      confirmResolver = null;
      fn(result);
    }
  }
  el('confirmCancel').onclick = () => finishConfirm(false);
  el('confirmOk').onclick = () => finishConfirm(true);
  el('closeConfirm').onclick = () => finishConfirm(false);
  confirmDialog.addEventListener('cancel', () => {
    if (confirmResolver) {
      const fn = confirmResolver;
      confirmResolver = null;
      fn(false);
    }
  });

  // Safe bold text renderer for help paragraphs (**bold**)
  function setRichText(node, raw) {
    if (!node) return;
    node.replaceChildren();
    const parts = String(raw || '').split(/(\*\*[^*]+\*\*)/g);
    for (const part of parts) {
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        const strong = document.createElement('strong');
        strong.textContent = part.slice(2, -2);
        node.append(strong);
      } else if (part) {
        node.append(document.createTextNode(part));
      }
    }
  }

  // Color utilities
  function normalizeHex(val) {
    if (typeof val !== 'string') return null;
    const s = val.trim().toLowerCase();
    if (/^#[0-9a-f]{6}$/.test(s)) return s;
    if (/^#[0-9a-f]{3}$/.test(s)) return '#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3];
    return null;
  }

  function hexToRgb(hex) {
    const n = parseInt((normalizeHex(hex) || '#000000').slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function nearestPaletteColor(hex, palette) {
    if (!palette.length) return hex;
    const [r, g, b] = hexToRgb(hex);
    let best = palette[0];
    let bestD = Infinity;
    for (const c of palette) {
      const [cr, cg, cb] = hexToRgb(c);
      const d = (r - cr) * (r - cr) + (g - cg) * (g - cg) + (b - cb) * (b - cb);
      if (d < bestD) { bestD = d; best = c; }
    }
    return best;
  }

  // Project validation & serialization
  let nextLayerSeq = 10;
  let nextFrameSeq = 10;

  function freshId(kind) {
    const entries = kind === 'frame' ? project.frames : project.layers;
    let id;
    do {
      id = kind + '-' + (kind === 'frame' ? ++nextFrameSeq : ++nextLayerSeq);
    } while (entries.some(entry => entry.id === id));
    return id;
  }

  function makeEmptyPixels(size) {
    return new Array(size * size).fill(null);
  }

  function cloneProjectData(p) {
    return {
      schemaVersion: 1,
      size: p.size,
      fps: p.fps,
      paletteId: p.paletteId,
      palette: p.palette.slice(),
      paletteLocked: Boolean(p.paletteLocked),
      activeLayerId: p.activeLayerId,
      activeFrameIndex: p.activeFrameIndex,
      layers: p.layers.map(l => ({ ...l })),
      frames: p.frames.map(f => {
        const data = {};
        for (const l of p.layers) {
          const srcData = f.data[l.id];
          data[l.id] = Array.isArray(srcData) ? srcData.slice() : makeEmptyPixels(p.size);
        }
        return { id: f.id, data };
      })
    };
  }

  function validateProject(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const size = Number(raw.size);
    if (!VALID_SIZES.includes(size)) return null;
    const total = size * size;
    if (!Array.isArray(raw.layers) || raw.layers.length < 1 || raw.layers.length > MAX_LAYERS) return null;
    if (!Array.isArray(raw.frames) || raw.frames.length < 1 || raw.frames.length > MAX_FRAMES) return null;

    const palette = Array.isArray(raw.palette)
      ? raw.palette.map(normalizeHex).filter(Boolean).slice(0, MAX_COLORS)
      : [];
    if (palette.length < 1) palette.push('#345747', '#fffef9');

    const layers = [];
    const seenLayerIds = new Set();
    for (const l of raw.layers) {
      if (!l || typeof l.id !== 'string' || !l.id.trim() || seenLayerIds.has(l.id)) return null;
      seenLayerIds.add(l.id);
      layers.push({
        id: l.id.slice(0, 40),
        name: String(l.name || 'Layer').slice(0, 28),
        visible: l.visible !== false,
        locked: Boolean(l.locked),
        opacity: Math.max(10, Math.min(100, Number(l.opacity) || 100))
      });
    }

    const frames = [];
    const seenFrameIds = new Set();
    for (let fi = 0; fi < raw.frames.length; fi++) {
      const f = raw.frames[fi];
      if (!f || typeof f !== 'object' || !f.data || typeof f.data !== 'object') return null;
      let id = typeof f.id === 'string' && f.id.trim() ? f.id.slice(0, 40) : 'frame-imp-' + fi;
      if (seenFrameIds.has(id)) id += '-' + fi;
      seenFrameIds.add(id);
      const data = {};
      for (const l of layers) {
        const arr = f.data[l.id];
        if (Array.isArray(arr) && arr.length === total) {
          data[l.id] = arr.map(px => (px === null || px === '' ? null : normalizeHex(px)));
        } else {
          data[l.id] = makeEmptyPixels(size);
        }
      }
      frames.push({ id, data });
    }

    const fps = Math.max(1, Math.min(24, Math.round(Number(raw.fps) || 6)));
    const activeLayerId = seenLayerIds.has(raw.activeLayerId) ? raw.activeLayerId : layers[layers.length - 1].id;
    const activeFrameIndex = Math.max(0, Math.min(frames.length - 1, Math.floor(Number(raw.activeFrameIndex) || 0)));
    return {
      schemaVersion: 1,
      size,
      fps,
      paletteId: typeof raw.paletteId === 'string' ? raw.paletteId : 'custom',
      palette,
      paletteLocked: Boolean(raw.paletteLocked),
      layers,
      frames,
      activeLayerId,
      activeFrameIndex
    };
  }

  // Load initial project (safe fallback to default Sprout Slime sample)
  let project;
  let baseRaw = null;
  let storageAvailable = true;
  let recoveredCorrupt = false;
  let dirtyFlag = false;
  window.isProjectClean = () => !dirtyFlag;

  try {
    const raw = localStorage.getItem(PROJECT_KEY);
    baseRaw = raw;
    if (raw) {
      const parsed = JSON.parse(raw);
      const valid = validateProject(parsed);
      if (valid) {
        project = valid;
      } else {
        recoveredCorrupt = true;
        project = PixelSamples.createSampleProject();
      }
    } else {
      project = PixelSamples.createSampleProject();
    }
  } catch {
    storageAvailable = false;
    recoveredCorrupt = false;
    project = PixelSamples.createSampleProject();
  }
  if (!project) project = PixelSamples.createSampleProject();

  let saveTimer = 0;
  let savePending = false;
  let unsaved = false;
  let stale = false;
  let lastWrite = null;
  const settle = () => new Promise(resolve => setTimeout(resolve, 15));

  function warnStorage() {
    unsaved = true;
    showToast(t('storageWarn'), { durationMs: 5200 });
  }

  function showCopies() {
    const box = el('conflictCopies');
    box.replaceChildren();
    try {
      const raw = localStorage.getItem(PROJECT_KEY);
      const copies = raw ? JSON.parse(raw).conflicts : null;
      box.hidden = !Array.isArray(copies) || !copies.length;
      if (box.hidden) return;
      const note = document.createElement('p');
      note.textContent = t('copyHint');
      box.append(note);
      for (const [i, copy] of copies.entries()) {
        const data = validateProject(copy);
        if (!data) continue;
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'btn-soft full-btn';
        button.textContent = t('copyBackup', { n: i + 1, frames: data.frames.length, layers: data.layers.length });
        button.onclick = () => {
          const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
          triggerDownload(blob, 'pixel-art-conflict-' + (i + 1) + '.json');
        };
        box.append(button);
      }
    } catch { showToast(t('storageWarn')); }
  }

  function saveSnapshot() {
    try {
      const raw = localStorage.getItem(PROJECT_KEY);
      if (!raw && (baseRaw || stale)) { warnStorage(); return; }
      const disk = raw ? JSON.parse(raw) : null;
      const previous = disk && validateProject(disk);
      if (disk && !previous) { warnStorage(); return; }
      const copies = Array.isArray(disk?.conflicts) ? disk.conflicts.slice() : [];
      const changed = raw !== baseRaw && previous &&
        JSON.stringify(previous) !== JSON.stringify(validateProject(project));
      // A frame and its layer planes are one unit. Keep both complete
      // projects instead of combining incompatible layer and frame indices.
      if (changed) copies.unshift(previous);
      const revision = crypto.randomUUID();
      const parent = disk?.revision || '';
      const next = JSON.stringify({ ...project, revision, parent, conflicts: copies });
      localStorage.setItem(PROJECT_KEY, next);
      lastWrite = { revision, parent, base: baseRaw };
      baseRaw = next;
      unsaved = stale = false;
      if (changed) {
        showToast(t('copySaved'), { durationMs: 5000 });
        if (exportDialog.open) showCopies();
      }
    } catch { warnStorage(); }
  }

  async function flushProject() {
    clearTimeout(saveTimer);
    saveTimer = 0;
    if (savePending) return;
    if (!navigator.locks?.request || !storageAvailable) { warnStorage(); return; }
    savePending = true;
    try {
      await navigator.locks.request(PROJECT_KEY, async () => {
        // Renderer storage events can trail the Web Lock handoff.
        await settle();
        saveSnapshot();
        await settle();
      });
    } catch { warnStorage(); }
    finally {
      savePending = false;
      if (unsaved && !saveTimer && retryPending) {
        retryPending = false;
        scheduleSave();
      }
    }
  }

  let retryPending = false;
  function scheduleSave() {
    dirtyFlag = unsaved = true;
    retryPending = savePending;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flushProject, 350);
  }

  window.addEventListener('storage', event => {
    if (event.key !== PROJECT_KEY && event.key !== null) return;
    try {
      if (event.newValue !== localStorage.getItem(PROJECT_KEY) || event.newValue === baseRaw) return;
      const own = lastWrite;
      lastWrite = null;
      stale = true;
      if (exportDialog.open) showCopies();
      showToast(t('tabChanged'), { durationMs: 4200 });
      if (!own || !event.newValue) return;
      const incoming = JSON.parse(event.newValue);
      if (incoming.revision && incoming.revision !== own.revision && incoming.parent === own.parent) {
        baseRaw = own.base;
        scheduleSave();
      }
    } catch { warnStorage(); }
  });

  window.addEventListener('beforeunload', event => {
    if (!unsaved) return;
    event.preventDefault();
    event.returnValue = true;
  });

  // Undo / Redo stack
  let undoStack = [];
  let redoStack = [];
  function pushUndo() {
    undoStack.push(cloneProjectData(project));
    if (undoStack.length > MAX_HISTORY) undoStack.shift();
    redoStack = [];
    updateHistoryButtons();
  }
  function updateHistoryButtons() {
    el('undoBtn').disabled = undoStack.length === 0;
    el('redoBtn').disabled = redoStack.length === 0;
  }
  function doUndo() {
    if (!undoStack.length) return;
    redoStack.push(cloneProjectData(project));
    project = undoStack.pop();
    if (!project.palette.includes(activeColor)) activeColor = project.palette[0] || '#2c382f';
    renderAll();
    updateHistoryButtons();
    scheduleSave();
  }
  function doRedo() {
    if (!redoStack.length) return;
    undoStack.push(cloneProjectData(project));
    project = redoStack.pop();
    if (!project.palette.includes(activeColor)) activeColor = project.palette[0] || '#2c382f';
    renderAll();
    updateHistoryButtons();
    scheduleSave();
  }

  // Tool & UI state
  let activeTool = 'pencil';
  let activeColor = project.palette[2] || project.palette[0] || '#345747';
  let symmetry = 'off'; // off | h | v | hv
  let showGrid = true;
  let showOnion = false;
  let rectFilled = false;
  let previewBgMode = 0; // 0 checker, 1 white, 2 dark
  const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let isPlaying = !prefersReduced;
  let previewFrameIdx = 0;
  let lastFrameTime = 0;
  let mobileTab = 'palette';

  // Canvas & contexts
  const mainCanvas = el('mainCanvas');
  const mainCtx = mainCanvas.getContext('2d');
  const previewCanvas = el('previewCanvas');
  const previewCtx = previewCanvas.getContext('2d');
  const miniPreviewCanvas = el('miniPreviewCanvas');
  const miniPreviewCtx = miniPreviewCanvas.getContext('2d');
  const exportPreviewCanvas = el('exportPreviewCanvas');
  const exportPreviewCtx = exportPreviewCanvas.getContext('2d');

  // Offscreen compositing canvas
  const offCanvas = document.createElement('canvas');
  const offCtx = offCanvas.getContext('2d', { willReadFrequently: true });

  function getActiveFrame() {
    return project.frames[project.activeFrameIndex] || project.frames[0];
  }
  function getActiveLayer() {
    return project.layers.find(l => l.id === project.activeLayerId) || project.layers[project.layers.length - 1];
  }
  function ensureActivePixels() {
    const f = getActiveFrame();
    const l = getActiveLayer();
    if (!f.data[l.id] || f.data[l.id].length !== project.size * project.size) {
      f.data[l.id] = makeEmptyPixels(project.size);
    }
    return f.data[l.id];
  }

  // Composite a single frame to RGBA Uint8ClampedArray (size x size)
  function compositeFrameRgba(frame, bgHex = null) {
    const n = project.size;
    if (offCanvas.width !== n || offCanvas.height !== n) {
      offCanvas.width = n;
      offCanvas.height = n;
    }
    offCtx.clearRect(0, 0, n, n);
    if (bgHex) {
      offCtx.fillStyle = bgHex;
      offCtx.fillRect(0, 0, n, n);
    }
    for (const layer of project.layers) {
      if (!layer.visible) continue;
      const pixels = frame.data[layer.id];
      if (!pixels) continue;
      offCtx.globalAlpha = Math.max(0.05, Math.min(1, (layer.opacity ?? 100) / 100));
      for (let y = 0; y < n; y++) {
        const row = y * n;
        for (let x = 0; x < n; x++) {
          const hex = pixels[row + x];
          if (!hex) continue;
          offCtx.fillStyle = hex;
          offCtx.fillRect(x, y, 1, 1);
        }
      }
    }
    offCtx.globalAlpha = 1;
    return offCtx.getImageData(0, 0, n, n).data;
  }

  function drawFrameCrisp(ctx, width, height, frame, bgHex = null) {
    const n = project.size;
    const rgba = compositeFrameRgba(frame, bgHex);
    const cellW = width / n;
    const cellH = height / n;
    ctx.clearRect(0, 0, width, height);
    if (bgHex) {
      ctx.fillStyle = bgHex;
      ctx.fillRect(0, 0, width, height);
    }
    ctx.imageSmoothingEnabled = false;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const i = (y * n + x) * 4;
        const a = rgba[i + 3];
        if (a === 0) continue;
        ctx.fillStyle = `rgba(${rgba[i]},${rgba[i + 1]},${rgba[i + 2]},${(a / 255).toFixed(3)})`;
        const px = Math.floor(x * cellW);
        const py = Math.floor(y * cellH);
        const pw = Math.ceil((x + 1) * cellW) - px;
        const ph = Math.ceil((y + 1) * cellH) - py;
        ctx.fillRect(px, py, pw, ph);
      }
    }
  }

  // Geometry helpers
  function symmetricPoints(x, y) {
    const n = project.size;
    const pts = [[x, y]];
    const mx = n - 1 - x;
    const my = n - 1 - y;
    if (symmetry === 'h' || symmetry === 'hv') pts.push([mx, y]);
    if (symmetry === 'v' || symmetry === 'hv') pts.push([x, my]);
    if (symmetry === 'hv') pts.push([mx, my]);
    const seen = new Set();
    return pts.filter(([px, py]) => {
      if (px < 0 || py < 0 || px >= n || py >= n) return false;
      const k = py * n + px;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }

  function bresenhamLine(x0, y0, x1, y1) {
    const pts = [];
    let dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1;
    let dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    let cx = x0, cy = y0;
    while (true) {
      pts.push([cx, cy]);
      if (cx === x1 && cy === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; cx += sx; }
      if (e2 <= dx) { err += dx; cy += sy; }
    }
    return pts;
  }

  function rectPoints(x0, y0, x1, y1, filled) {
    const minX = Math.min(x0, x1), maxX = Math.max(x0, x1);
    const minY = Math.min(y0, y1), maxY = Math.max(y0, y1);
    const pts = [];
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        if (filled || x === minX || x === maxX || y === minY || y === maxY) pts.push([x, y]);
      }
    }
    return pts;
  }

  function floodFill(pixels, startX, startY, newColor) {
    const n = project.size;
    if (startX < 0 || startY < 0 || startX >= n || startY >= n) return;
    const target = pixels[startY * n + startX] || null;
    if (target === newColor) return;
    const stack = [[startX, startY]];
    const visited = new Uint8Array(n * n);
    while (stack.length) {
      const [x, y] = stack.pop();
      const idx = y * n + x;
      if (visited[idx]) continue;
      visited[idx] = 1;
      if ((pixels[idx] || null) !== target) continue;
      pixels[idx] = newColor;
      if (x > 0) stack.push([x - 1, y]);
      if (x + 1 < n) stack.push([x + 1, y]);
      if (y > 0) stack.push([x, y - 1]);
      if (y + 1 < n) stack.push([x, y + 1]);
    }
  }

  // Drawing preview overlay (for line / rect drag)
  let dragPreviewPoints = null;
  let pointerState = null;

  function renderMainCanvas() {
    const rect = el('canvasFrame').getBoundingClientRect();
    const cssSize = Math.max(200, Math.round(rect.width || 480));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const targetPx = Math.round(cssSize * dpr);
    if (mainCanvas.width !== targetPx || mainCanvas.height !== targetPx) {
      mainCanvas.width = targetPx;
      mainCanvas.height = targetPx;
    }
    const n = project.size;
    const cell = targetPx / n;
    mainCtx.clearRect(0, 0, targetPx, targetPx);
    mainCtx.imageSmoothingEnabled = false;

    // Onion skin (previous frame ghost)
    if (showOnion && project.frames.length > 1) {
      const prevIdx = (project.activeFrameIndex - 1 + project.frames.length) % project.frames.length;
      const prevRgba = compositeFrameRgba(project.frames[prevIdx], null);
      for (let y = 0; y < n; y++) {
        for (let x = 0; x < n; x++) {
          const i = (y * n + x) * 4;
          if (prevRgba[i + 3] < 20) continue;
          mainCtx.fillStyle = `rgba(176, 92, 82, ${((prevRgba[i + 3] / 255) * 0.28).toFixed(3)})`;
          mainCtx.fillRect(Math.floor(x * cell), Math.floor(y * cell), Math.ceil(cell), Math.ceil(cell));
        }
      }
    }

    // Current frame composite
    drawFrameCrisp(mainCtx, targetPx, targetPx, getActiveFrame(), null);

    // Shape drag preview
    if (dragPreviewPoints && dragPreviewPoints.length) {
      mainCtx.fillStyle = activeColor;
      mainCtx.globalAlpha = 0.85;
      for (const [x, y] of dragPreviewPoints) {
        for (const [sx, sy] of symmetricPoints(x, y)) {
          mainCtx.fillRect(Math.floor(sx * cell), Math.floor(sy * cell), Math.ceil(cell), Math.ceil(cell));
        }
      }
      mainCtx.globalAlpha = 1;
    }

    // Pixel grid
    if (showGrid && n <= 48) {
      mainCtx.strokeStyle = 'rgba(44, 56, 47, 0.14)';
      mainCtx.lineWidth = Math.max(1, dpr * 0.75);
      mainCtx.beginPath();
      for (let i = 1; i < n; i++) {
        const p = Math.round(i * cell) + 0.5;
        mainCtx.moveTo(p, 0);
        mainCtx.lineTo(p, targetPx);
        mainCtx.moveTo(0, p);
        mainCtx.lineTo(targetPx, p);
      }
      mainCtx.stroke();
    }

    // Symmetry guide lines
    if (symmetry !== 'off') {
      mainCtx.save();
      mainCtx.strokeStyle = 'rgba(52, 87, 71, 0.65)';
      mainCtx.lineWidth = Math.max(1.5, dpr * 1.4);
      mainCtx.setLineDash([5 * dpr, 4 * dpr]);
      mainCtx.beginPath();
      if (symmetry === 'h' || symmetry === 'hv') {
        const midX = Math.round(targetPx / 2) + 0.5;
        mainCtx.moveTo(midX, 0); mainCtx.lineTo(midX, targetPx);
      }
      if (symmetry === 'v' || symmetry === 'hv') {
        const midY = Math.round(targetPx / 2) + 0.5;
        mainCtx.moveTo(0, midY); mainCtx.lineTo(targetPx, midY);
      }
      mainCtx.stroke();
      mainCtx.restore();
    }
  }

  function canvasCellFromEvent(ev) {
    const rect = mainCanvas.getBoundingClientRect();
    const n = project.size;
    const x = Math.floor(((ev.clientX - rect.left) / rect.width) * n);
    const y = Math.floor(((ev.clientY - rect.top) / rect.height) * n);
    return [
      Math.max(0, Math.min(n - 1, x)),
      Math.max(0, Math.min(n - 1, y))
    ];
  }

  function canDrawActiveLayer() {
    const l = getActiveLayer();
    if (!l.visible) {
      showToast(t('layerHiddenWarn'), { durationMs: 1800 });
      return false;
    }
    if (l.locked) {
      showToast(t('layerLockedWarn'), { durationMs: 1800 });
      return false;
    }
    return true;
  }

  function applyColorPoints(pts, color) {
    const pixels = ensureActivePixels();
    const n = project.size;
    for (const [x, y] of pts) {
      for (const [sx, sy] of symmetricPoints(x, y)) {
        pixels[sy * n + sx] = color;
      }
    }
  }

  function pickColorAt(x, y) {
    const n = project.size;
    const rgba = compositeFrameRgba(getActiveFrame(), null);
    const i = (y * n + x) * 4;
    if (rgba[i + 3] < 20) return;
    const hex = '#' + [rgba[i], rgba[i + 1], rgba[i + 2]]
      .map(v => v.toString(16).padStart(2, '0')).join('');
    activeColor = project.paletteLocked ? nearestPaletteColor(hex, project.palette) : hex;
    el('colorPicker').value = activeColor;
    el('activeColorChip').style.background = activeColor;
    renderPalette();
  }

  mainCanvas.addEventListener('pointerdown', ev => {
    if (ev.button !== 0 && ev.pointerType === 'mouse') return;
    const [x, y] = canvasCellFromEvent(ev);
    el('coordBadge').textContent = `${x}, ${y}`;

    if (activeTool === 'eyedropper') {
      pickColorAt(x, y);
      setTool('pencil');
      return;
    }
    if (!canDrawActiveLayer()) return;

    mainCanvas.setPointerCapture(ev.pointerId);
    const strokeColor = project.paletteLocked
      ? nearestPaletteColor(activeColor, project.palette)
      : activeColor;

    if (activeTool === 'fill') {
      pushUndo();
      const pixels = ensureActivePixels();
      for (const [sx, sy] of symmetricPoints(x, y)) {
        floodFill(pixels, sx, sy, strokeColor);
      }
      renderMainCanvas();
      renderFrameStrip();
      renderPreviewFrame(project.activeFrameIndex);
      scheduleSave();
      return;
    }

    pointerState = { id: ev.pointerId, startX: x, startY: y, lastX: x, lastY: y, strokeColor };
    if (activeTool === 'pencil' || activeTool === 'eraser') {
      pushUndo();
      applyColorPoints([[x, y]], activeTool === 'eraser' ? null : strokeColor);
      renderMainCanvas();
    } else if (activeTool === 'line' || activeTool === 'rect') {
      dragPreviewPoints = [[x, y]];
      renderMainCanvas();
    }
  });

  mainCanvas.addEventListener('pointermove', ev => {
    const [x, y] = canvasCellFromEvent(ev);
    el('coordBadge').textContent = `${x}, ${y}`;
    if (!pointerState || ev.pointerId !== pointerState.id) return;
    if (x === pointerState.lastX && y === pointerState.lastY) return;

    if (activeTool === 'pencil' || activeTool === 'eraser') {
      const pts = bresenhamLine(pointerState.lastX, pointerState.lastY, x, y);
      applyColorPoints(pts, activeTool === 'eraser' ? null : pointerState.strokeColor);
      pointerState.lastX = x;
      pointerState.lastY = y;
      renderMainCanvas();
    } else if (activeTool === 'line') {
      dragPreviewPoints = bresenhamLine(pointerState.startX, pointerState.startY, x, y);
      pointerState.lastX = x;
      pointerState.lastY = y;
      renderMainCanvas();
    } else if (activeTool === 'rect') {
      dragPreviewPoints = rectPoints(pointerState.startX, pointerState.startY, x, y, rectFilled);
      pointerState.lastX = x;
      pointerState.lastY = y;
      renderMainCanvas();
    }
  });

  function finishStroke(ev) {
    if (!pointerState || (ev && ev.pointerId !== pointerState.id)) return;
    if ((activeTool === 'line' || activeTool === 'rect') && dragPreviewPoints) {
      pushUndo();
      applyColorPoints(dragPreviewPoints, pointerState.strokeColor);
      dragPreviewPoints = null;
    }
    pointerState = null;
    renderMainCanvas();
    renderFrameStrip();
    renderPreviewFrame(project.activeFrameIndex);
    scheduleSave();
  }
  mainCanvas.addEventListener('pointerup', finishStroke);
  mainCanvas.addEventListener('pointercancel', finishStroke);
  mainCanvas.addEventListener('pointerleave', () => {
    if (!pointerState) el('coordBadge').textContent = t('coordsReady');
  });

  // Tool switching
  function setTool(tool) {
    activeTool = tool;
    for (const btn of document.querySelectorAll('[data-tool]')) {
      const active = btn.dataset.tool === tool;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
    el('rectFillToggle').hidden = tool !== 'rect';
  }
  for (const btn of document.querySelectorAll('[data-tool]')) {
    btn.onclick = () => setTool(btn.dataset.tool);
  }
  el('rectFillToggle').onclick = () => {
    rectFilled = !rectFilled;
    el('rectFillToggle').textContent = rectFilled ? t('rectFilled') : t('rectOutline');
    el('rectFillToggle').setAttribute('aria-pressed', rectFilled ? 'true' : 'false');
  };

  el('undoBtn').onclick = doUndo;
  el('redoBtn').onclick = doRedo;

  const symCycle = ['off', 'h', 'v', 'hv'];
  function updateSymUI() {
    const keyMap = { off: 'symNone', h: 'symH', v: 'symV', hv: 'symHV' };
    el('symLabel').textContent = t(keyMap[symmetry]);
    el('symToggle').setAttribute('aria-pressed', symmetry !== 'off' ? 'true' : 'false');
    el('symToggle').classList.toggle('active', symmetry !== 'off');
  }
  el('symToggle').onclick = () => {
    symmetry = symCycle[(symCycle.indexOf(symmetry) + 1) % symCycle.length];
    updateSymUI();
    renderMainCanvas();
  };

  el('gridToggle').onclick = () => {
    showGrid = !showGrid;
    el('gridToggle').classList.toggle('active', showGrid);
    el('gridToggle').setAttribute('aria-pressed', showGrid ? 'true' : 'false');
    renderMainCanvas();
  };
  el('onionToggle').onclick = () => {
    showOnion = !showOnion;
    el('onionToggle').classList.toggle('active', showOnion);
    el('onionToggle').setAttribute('aria-pressed', showOnion ? 'true' : 'false');
    renderMainCanvas();
  };

  // Mobile Tabs
  function setMobileTab(tab) {
    mobileTab = tab;
    el('workspace').dataset.mobileTab = tab;
    for (const btn of document.querySelectorAll('[data-tab]')) {
      const active = btn.dataset.tab === tab;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    }
  }
  for (const btn of document.querySelectorAll('[data-tab]')) {
    btn.onclick = () => setMobileTab(btn.dataset.tab);
  }
  setMobileTab('palette');

  // Palette rendering & logic
  function renderPalettePresets() {
    const select = el('palettePreset');
    select.replaceChildren();
    for (const pal of PixelSamples.PRESET_PALETTES) {
      const label = currentLang === 'zh-TW' ? pal.nameZh : pal.nameEn;
      select.add(new Option(label, pal.id));
    }
    select.value = PixelSamples.PRESET_PALETTES.some(p => p.id === project.paletteId)
      ? project.paletteId : PixelSamples.PRESET_PALETTES[0].id;
    select.disabled = project.paletteLocked;
  }

  function renderPalette() {
    const grid = el('swatchGrid');
    grid.replaceChildren();
    el('colorPicker').value = normalizeHex(activeColor) || '#345747';
    el('activeColorChip').style.background = activeColor;
    el('paletteLockBtn').setAttribute('aria-pressed', project.paletteLocked ? 'true' : 'false');
    el('paletteLockBtn').classList.toggle('active', project.paletteLocked);
    el('paletteLockLabel').textContent = project.paletteLocked ? t('paletteLocked') : t('paletteUnlocked');
    el('paletteLockPath').setAttribute('d', project.paletteLocked
      ? 'M8 11V8a4 4 0 0 1 8 0v3'
      : 'M8 11V8a4 4 0 0 1 7.6-1.7');
    el('palettePreset').disabled = project.paletteLocked;
    el('addColorBtn').disabled = project.paletteLocked;
    el('replaceColorBtn').disabled = project.paletteLocked;
    el('removeColorBtn').disabled = project.paletteLocked || project.palette.length <= 1;

    project.palette.forEach(hex => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'swatch' + (hex.toLowerCase() === activeColor.toLowerCase() ? ' selected' : '');
      btn.style.background = hex;
      btn.setAttribute('aria-label', hex);
      btn.setAttribute('aria-pressed', hex.toLowerCase() === activeColor.toLowerCase() ? 'true' : 'false');
      btn.onclick = () => {
        activeColor = hex;
        if (activeTool === 'eraser') setTool('pencil');
        renderPalette();
      };
      grid.append(btn);
    });
  }

  el('paletteLockBtn').onclick = () => {
    project.paletteLocked = !project.paletteLocked;
    if (project.paletteLocked && !project.palette.includes(activeColor)) {
      activeColor = nearestPaletteColor(activeColor, project.palette);
    }
    renderPalette();
    scheduleSave();
  };

  el('palettePreset').onchange = () => {
    if (project.paletteLocked) {
      showToast(t('paletteLockWarn'));
      renderPalettePresets();
      return;
    }
    const chosen = PixelSamples.PRESET_PALETTES.find(p => p.id === el('palettePreset').value);
    if (!chosen) return;
    pushUndo();
    project.paletteId = chosen.id;
    project.palette = chosen.colors.slice();
    activeColor = project.palette[0];
    renderPalette();
    scheduleSave();
  };

  el('colorPicker').oninput = () => {
    const hex = normalizeHex(el('colorPicker').value);
    if (!hex) return;
    activeColor = project.paletteLocked ? nearestPaletteColor(hex, project.palette) : hex;
    el('activeColorChip').style.background = activeColor;
  };

  el('addColorBtn').onclick = () => {
    if (project.paletteLocked) return showToast(t('paletteLockWarn'));
    if (project.palette.length >= MAX_COLORS) return showToast(t('maxColors'));
    const hex = normalizeHex(el('colorPicker').value);
    if (!hex) return;
    if (!project.palette.includes(hex)) {
      pushUndo();
      project.palette.push(hex);
      project.paletteId = 'custom';
      activeColor = hex;
      renderPalette();
      scheduleSave();
    }
  };

  el('replaceColorBtn').onclick = () => {
    if (project.paletteLocked) return showToast(t('paletteLockWarn'));
    const newHex = normalizeHex(el('colorPicker').value);
    const oldHex = normalizeHex(activeColor);
    const idx = project.palette.findIndex(c => c.toLowerCase() === oldHex?.toLowerCase());
    if (!newHex || idx === -1 || newHex === oldHex) return;
    pushUndo();
    const targetOld = project.palette[idx];
    project.palette[idx] = newHex;
    project.paletteId = 'custom';
    // Update every frame & layer using that swatch (Indexed Palette feel)
    for (const f of project.frames) {
      for (const l of project.layers) {
        const arr = f.data[l.id];
        if (!arr) continue;
        for (let i = 0; i < arr.length; i++) {
          if (arr[i] && arr[i].toLowerCase() === targetOld.toLowerCase()) arr[i] = newHex;
        }
      }
    }
    activeColor = newHex;
    renderAll();
    scheduleSave();
  };

  el('removeColorBtn').onclick = () => {
    if (project.paletteLocked) return showToast(t('paletteLockWarn'));
    if (project.palette.length <= 1) return;
    const idx = project.palette.findIndex(c => c.toLowerCase() === activeColor.toLowerCase());
    if (idx === -1) return;
    pushUndo();
    project.palette.splice(idx, 1);
    project.paletteId = 'custom';
    activeColor = project.palette[Math.max(0, idx - 1)];
    renderPalette();
    scheduleSave();
  };

  // Layers panel (top visual = highest z-order = end of project.layers array)
  function createSvg(pathD, extra = '') {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('class', 'icon icon-sm');
    svg.setAttribute('aria-hidden', 'true');
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', pathD);
    svg.append(p);
    if (extra) {
      const p2 = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      p2.setAttribute('cx', '12'); p2.setAttribute('cy', '12'); p2.setAttribute('r', '2.6');
      svg.append(p2);
    }
    return svg;
  }

  function renderLayers() {
    const list = el('layerList');
    list.replaceChildren();
    for (let i = project.layers.length - 1; i >= 0; i--) {
      const layer = project.layers[i];
      const item = document.createElement('div');
      item.className = 'layer-item' +
        (layer.id === project.activeLayerId ? ' active' : '') +
        (!layer.visible ? ' hidden-layer' : '');
      item.setAttribute('role', 'listitem');

      const visBtn = document.createElement('button');
      visBtn.type = 'button';
      visBtn.className = 'layer-toggle' + (layer.visible ? ' on' : '');
      visBtn.setAttribute('aria-label', t('layerVisible'));
      visBtn.setAttribute('aria-pressed', layer.visible ? 'true' : 'false');
      visBtn.append(layer.visible
        ? createSvg('M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6Z', 'eye')
        : createSvg('M3 3l18 18M10.6 10.6A2.5 2.5 0 0 0 14 14M6.5 6.5C3.9 8.2 2 12 2 12s4 6 10 6c1.9 0 3.6-.5 5-1.3M15.4 6.5A10.7 10.7 0 0 1 22 12s-1.2 1.8-3 3.4'));
      visBtn.onclick = () => {
        layer.visible = !layer.visible;
        renderLayers();
        renderMainCanvas();
        renderFrameStrip();
        renderPreviewFrame(previewFrameIdx);
        scheduleSave();
      };

      const nameBtn = document.createElement('button');
      nameBtn.type = 'button';
      nameBtn.className = 'layer-name-btn';
      nameBtn.textContent = layer.name;
      nameBtn.setAttribute('aria-pressed', layer.id === project.activeLayerId ? 'true' : 'false');
      nameBtn.onclick = () => {
        project.activeLayerId = layer.id;
        renderLayers();
      };
      nameBtn.ondblclick = () => {
        const input = document.createElement('input');
        input.type = 'text';
        input.value = layer.name;
        input.maxLength = 28;
        input.style.width = '100%';
        input.style.minHeight = '28px';
        input.style.font = 'inherit';
        input.setAttribute('aria-label', t('renameLayer'));
        const commit = () => {
          const val = input.value.trim();
          if (val) layer.name = val;
          renderLayers();
          scheduleSave();
        };
        input.onblur = commit;
        input.onkeydown = e => {
          if (e.key === 'Enter') commit();
          if (e.key === 'Escape') renderLayers();
        };
        nameBtn.replaceWith(input);
        input.focus();
        input.select();
      };

      const lockBtn = document.createElement('button');
      lockBtn.type = 'button';
      lockBtn.className = 'layer-toggle' + (layer.locked ? ' on' : '');
      lockBtn.setAttribute('aria-label', t('layerLock'));
      lockBtn.setAttribute('aria-pressed', layer.locked ? 'true' : 'false');
      lockBtn.append(layer.locked
        ? createSvg('M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z')
        : createSvg('M7 11V8a5 5 0 0 1 9.3-2.5M5 11h14v10H5z'));
      lockBtn.onclick = () => {
        layer.locked = !layer.locked;
        renderLayers();
        scheduleSave();
      };

      item.append(visBtn, nameBtn, lockBtn);
      list.append(item);
    }

    const active = getActiveLayer();
    el('layerOpacity').value = String(active.opacity ?? 100);
    el('layerOpacityVal').textContent = (active.opacity ?? 100) + '%';
    const idx = project.layers.findIndex(l => l.id === active.id);
    el('layerUpBtn').disabled = idx >= project.layers.length - 1;
    el('layerDownBtn').disabled = idx <= 0;
    el('mergeLayerBtn').disabled = idx <= 0;
    el('delLayerBtn').disabled = project.layers.length <= 1;
    el('addLayerBtn').disabled = project.layers.length >= MAX_LAYERS;
    el('dupLayerBtn').disabled = project.layers.length >= MAX_LAYERS;
  }

  el('addLayerBtn').onclick = () => {
    if (project.layers.length >= MAX_LAYERS) return showToast(t('maxLayers'));
    pushUndo();
    const id = freshId('layer');
    const layer = { id, name: t('layerDefault', { n: project.layers.length + 1 }), visible: true, locked: false, opacity: 100 };
    project.layers.push(layer);
    for (const f of project.frames) f.data[id] = makeEmptyPixels(project.size);
    project.activeLayerId = id;
    renderLayers();
    scheduleSave();
  };

  el('dupLayerBtn').onclick = () => {
    if (project.layers.length >= MAX_LAYERS) return showToast(t('maxLayers'));
    pushUndo();
    const srcIdx = project.layers.findIndex(l => l.id === project.activeLayerId);
    const srcLayer = project.layers[srcIdx];
    const id = freshId('layer');
    const copy = { ...srcLayer, id, name: (srcLayer.name + ' copy').slice(0, 28), locked: false };
    project.layers.splice(srcIdx + 1, 0, copy);
    for (const f of project.frames) f.data[id] = (f.data[srcLayer.id] || makeEmptyPixels(project.size)).slice();
    project.activeLayerId = id;
    renderAll();
    scheduleSave();
  };

  el('layerUpBtn').onclick = () => {
    const idx = project.layers.findIndex(l => l.id === project.activeLayerId);
    if (idx >= project.layers.length - 1) return;
    pushUndo();
    [project.layers[idx], project.layers[idx + 1]] = [project.layers[idx + 1], project.layers[idx]];
    renderAll();
    scheduleSave();
  };

  el('layerDownBtn').onclick = () => {
    const idx = project.layers.findIndex(l => l.id === project.activeLayerId);
    if (idx <= 0) return;
    pushUndo();
    [project.layers[idx], project.layers[idx - 1]] = [project.layers[idx - 1], project.layers[idx]];
    renderAll();
    scheduleSave();
  };

  el('mergeLayerBtn').onclick = () => {
    const idx = project.layers.findIndex(l => l.id === project.activeLayerId);
    if (idx <= 0) return;
    pushUndo();
    const upper = project.layers[idx];
    const lower = project.layers[idx - 1];
    for (const f of project.frames) {
      const dst = f.data[lower.id] || makeEmptyPixels(project.size);
      const srcPixels = f.data[upper.id] || [];
      for (let i = 0; i < dst.length; i++) {
        if (srcPixels[i]) dst[i] = srcPixels[i];
      }
      f.data[lower.id] = dst;
      delete f.data[upper.id];
    }
    project.layers.splice(idx, 1);
    project.activeLayerId = lower.id;
    renderAll();
    scheduleSave();
  };

  el('delLayerBtn').onclick = () => {
    if (project.layers.length <= 1) return showToast(t('minOneLayer'));
    const backup = cloneProjectData(project);
    pushUndo();
    const idx = project.layers.findIndex(l => l.id === project.activeLayerId);
    const removed = project.layers[idx];
    project.layers.splice(idx, 1);
    for (const f of project.frames) delete f.data[removed.id];
    project.activeLayerId = project.layers[Math.max(0, idx - 1)].id;
    renderAll();
    scheduleSave();
    showToast(t('deletedLayer'), {
      durationMs: 4000,
      actionLabel: t('undo'),
      onAction: () => { project = backup; renderAll(); scheduleSave(); }
    });
  };

  el('layerOpacity').oninput = () => {
    const active = getActiveLayer();
    active.opacity = Number(el('layerOpacity').value);
    el('layerOpacityVal').textContent = active.opacity + '%';
    renderMainCanvas();
    renderFrameStrip();
    renderPreviewFrame(previewFrameIdx);
    scheduleSave();
  };

  // Timeline / Frames
  function renderFrameStrip() {
    const strip = el('frameStrip');
    strip.replaceChildren();
    project.frames.forEach((frame, idx) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'frame-card' + (idx === project.activeFrameIndex ? ' active' : '');
      card.setAttribute('role', 'listitem');
      card.setAttribute('aria-pressed', idx === project.activeFrameIndex ? 'true' : 'false');
      card.setAttribute('aria-label', t('frameLabel', { n: idx + 1 }));

      const thumb = document.createElement('canvas');
      thumb.width = 64;
      thumb.height = 64;
      drawFrameCrisp(thumb.getContext('2d'), 64, 64, frame, null);

      const label = document.createElement('span');
      label.className = 'frame-num';
      label.textContent = String(idx + 1);

      card.append(thumb, label);
      card.onclick = () => {
        project.activeFrameIndex = idx;
        renderMainCanvas();
        renderFrameStrip();
        if (!isPlaying) renderPreviewFrame(idx);
      };
      strip.append(card);
    });

    el('moveFrameLeftBtn').disabled = project.activeFrameIndex <= 0;
    el('moveFrameRightBtn').disabled = project.activeFrameIndex >= project.frames.length - 1;
    el('delFrameBtn').disabled = project.frames.length <= 1;
    el('addFrameBtn').disabled = project.frames.length >= MAX_FRAMES;
    el('dupFrameBtn').disabled = project.frames.length >= MAX_FRAMES;
  }

  el('addFrameBtn').onclick = () => {
    if (project.frames.length >= MAX_FRAMES) return showToast(t('maxFrames'));
    pushUndo();
    const id = freshId('frame');
    const data = {};
    for (const l of project.layers) data[l.id] = makeEmptyPixels(project.size);
    project.frames.splice(project.activeFrameIndex + 1, 0, { id, data });
    project.activeFrameIndex += 1;
    renderMainCanvas();
    renderFrameStrip();
    scheduleSave();
  };

  el('dupFrameBtn').onclick = () => {
    if (project.frames.length >= MAX_FRAMES) return showToast(t('maxFrames'));
    pushUndo();
    const srcFrame = getActiveFrame();
    const id = freshId('frame');
    const data = {};
    for (const l of project.layers) data[l.id] = (srcFrame.data[l.id] || makeEmptyPixels(project.size)).slice();
    project.frames.splice(project.activeFrameIndex + 1, 0, { id, data });
    project.activeFrameIndex += 1;
    renderMainCanvas();
    renderFrameStrip();
    scheduleSave();
  };

  el('moveFrameLeftBtn').onclick = () => {
    const i = project.activeFrameIndex;
    if (i <= 0) return;
    pushUndo();
    [project.frames[i - 1], project.frames[i]] = [project.frames[i], project.frames[i - 1]];
    project.activeFrameIndex = i - 1;
    renderFrameStrip();
    scheduleSave();
  };

  el('moveFrameRightBtn').onclick = () => {
    const i = project.activeFrameIndex;
    if (i >= project.frames.length - 1) return;
    pushUndo();
    [project.frames[i + 1], project.frames[i]] = [project.frames[i], project.frames[i + 1]];
    project.activeFrameIndex = i + 1;
    renderFrameStrip();
    scheduleSave();
  };

  el('delFrameBtn').onclick = () => {
    if (project.frames.length <= 1) return showToast(t('minOneFrame'));
    const backup = cloneProjectData(project);
    pushUndo();
    project.frames.splice(project.activeFrameIndex, 1);
    project.activeFrameIndex = Math.min(project.activeFrameIndex, project.frames.length - 1);
    previewFrameIdx = Math.min(previewFrameIdx, project.frames.length - 1);
    renderMainCanvas();
    renderFrameStrip();
    renderPreviewFrame(previewFrameIdx);
    scheduleSave();
    showToast(t('deletedFrame'), {
      durationMs: 4000,
      actionLabel: t('undo'),
      onAction: () => { project = backup; renderAll(); scheduleSave(); }
    });
  };

  // Animation preview loop
  function renderPreviewFrame(idx) {
    const frame = project.frames[idx % project.frames.length] || project.frames[0];
    drawFrameCrisp(previewCtx, previewCanvas.width, previewCanvas.height, frame, null);
    drawFrameCrisp(miniPreviewCtx, miniPreviewCanvas.width, miniPreviewCanvas.height, frame, null);
  }

  function updatePlayUI() {
    el('playPauseBtn').setAttribute('aria-pressed', isPlaying ? 'true' : 'false');
    el('playPauseLabel').textContent = isPlaying ? t('pause') : t('play');
    el('playPauseIcon').setAttribute('d', isPlaying
      ? 'M8 5h3v14H8zM14 5h3v14h-3z'
      : 'M8 5v14l11-7Z');
  }
  el('playPauseBtn').onclick = () => {
    isPlaying = !isPlaying;
    updatePlayUI();
  };
  el('miniPlayBtn').onclick = () => {
    if (mobileTab !== 'frames') setMobileTab('frames');
    else { isPlaying = !isPlaying; updatePlayUI(); }
  };
  el('fpsSlider').oninput = () => {
    project.fps = Number(el('fpsSlider').value);
    el('fpsValue').textContent = String(project.fps);
    scheduleSave();
  };
  el('previewBgBtn').onclick = () => {
    previewBgMode = (previewBgMode + 1) % 3;
    const stage = el('previewStage');
    stage.classList.toggle('bg-white', previewBgMode === 1);
    stage.classList.toggle('bg-dark', previewBgMode === 2);
  };

  function animate(ts) {
    if (isPlaying && project.frames.length > 0) {
      const interval = 1000 / Math.max(1, project.fps);
      if (ts - lastFrameTime >= interval) {
        previewFrameIdx = (previewFrameIdx + 1) % project.frames.length;
        renderPreviewFrame(previewFrameIdx);
        lastFrameTime = ts;
      }
    }
    requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);

  // Help & Settings actions
  const helpDialog = el('helpDialog');
  el('help').onclick = () => helpDialog.showModal();

  el('canvasSizeSelect').onchange = async () => {
    const newSize = Number(el('canvasSizeSelect').value);
    if (!VALID_SIZES.includes(newSize) || newSize === project.size) return;
    const ok = await askConfirm(t('canvasSize'), t('resizeConfirm', { size: newSize }));
    if (!ok) {
      el('canvasSizeSelect').value = String(project.size);
      return;
    }
    pushUndo();
    project.size = newSize;
    for (const f of project.frames) {
      for (const l of project.layers) f.data[l.id] = makeEmptyPixels(newSize);
    }
    project.frames = [project.frames[0]];
    project.activeFrameIndex = 0;
    renderAll();
    scheduleSave();
  };

  el('loadSampleBtn').onclick = async () => {
    const ok = await askConfirm(t('loadSample'), t('sampleConfirm'));
    if (!ok) return;
    pushUndo();
    project = PixelSamples.createSampleProject();
    activeColor = project.palette[2] || project.palette[0];
    renderAll();
    scheduleSave();
    helpDialog.close();
  };

  el('clearLayerBtn').onclick = () => {
    if (!canDrawActiveLayer()) return;
    const backup = cloneProjectData(project);
    pushUndo();
    const f = getActiveFrame();
    f.data[project.activeLayerId] = makeEmptyPixels(project.size);
    renderMainCanvas();
    renderFrameStrip();
    renderPreviewFrame(project.activeFrameIndex);
    scheduleSave();
    helpDialog.close();
    showToast(t('clearedLayer'), {
      durationMs: 4000,
      actionLabel: t('undo'),
      onAction: () => { project = backup; renderAll(); scheduleSave(); }
    });
  };

  // Export & Backup
  const exportDialog = el('exportDialog');
  function getExportConfig() {
    const requested = Number(el('exportScaleSelect').value) || 16;
    const maxAllowed = Math.max(1, Math.floor(MAX_EXPORT_DIM / project.size));
    const scale = Math.min(requested, maxAllowed);
    const bgChoice = el('exportBgSelect').value;
    const bgHex = bgChoice === 'white' ? '#fffef9' : bgChoice === 'dark' ? '#222925' : null;
    return { scale, bgHex };
  }
  function updateExportPreview() {
    const { scale, bgHex } = getExportConfig();
    const dim = project.size * scale;
    el('exportDimLabel').textContent = `${dim} × ${dim} px`;
    drawFrameCrisp(exportPreviewCtx, exportPreviewCanvas.width, exportPreviewCanvas.height, getActiveFrame(), bgHex);
  }
  el('openExport').onclick = () => {
    updateExportPreview();
    showCopies();
    exportDialog.showModal();
  };
  el('exportScaleSelect').onchange = updateExportPreview;
  el('exportBgSelect').onchange = updateExportPreview;

  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.setAttribute('href', url);
    a.download = filename;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(t('exportDone', { name: filename }));
  }

  function renderScaledFrameCanvas(frame, scale, bgHex) {
    const n = project.size;
    const w = n * scale;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = w;
    const ctx = c.getContext('2d');
    const rgba = compositeFrameRgba(frame, bgHex);
    if (bgHex) { ctx.fillStyle = bgHex; ctx.fillRect(0, 0, w, w); }
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const i = (y * n + x) * 4;
        const a = rgba[i + 3];
        if (a === 0) continue;
        ctx.fillStyle = `rgba(${rgba[i]},${rgba[i + 1]},${rgba[i + 2]},${(a / 255).toFixed(3)})`;
        ctx.fillRect(x * scale, y * scale, scale, scale);
      }
    }
    return c;
  }

  el('exportPngBtn').onclick = () => {
    try {
      const { scale, bgHex } = getExportConfig();
      const c = renderScaledFrameCanvas(getActiveFrame(), scale, bgHex);
      c.toBlob(blob => {
        if (!blob) return showToast(t('exportFailed'));
        triggerDownload(blob, `pixel-art-${project.size}x${project.size}-${scale}x.png`);
      }, 'image/png');
    } catch { showToast(t('exportFailed')); }
  };

  el('exportSheetBtn').onclick = () => {
    try {
      const { scale, bgHex } = getExportConfig();
      const frameDim = project.size * scale;
      const safeScale = frameDim * project.frames.length > 4096
        ? Math.max(1, Math.floor(4096 / (project.size * project.frames.length)))
        : scale;
      const sDim = project.size * safeScale;
      const sheet = document.createElement('canvas');
      sheet.width = sDim * project.frames.length;
      sheet.height = sDim;
      const sCtx = sheet.getContext('2d');
      project.frames.forEach((f, idx) => {
        const fc = renderScaledFrameCanvas(f, safeScale, bgHex);
        sCtx.drawImage(fc, idx * sDim, 0);
      });
      sheet.toBlob(blob => {
        if (!blob) return showToast(t('exportFailed'));
        triggerDownload(blob, `pixel-sheet-${project.frames.length}f-${safeScale}x.png`);
      }, 'image/png');
    } catch { showToast(t('exportFailed')); }
  };

  el('exportGifBtn').onclick = () => {
    try {
      const { scale, bgHex } = getExportConfig();
      const safeScale = Math.min(scale, Math.max(1, Math.floor(512 / project.size)));
      const outDim = project.size * safeScale;
      const framesRgba = project.frames.map(f => {
        const fc = renderScaledFrameCanvas(f, safeScale, bgHex);
        return fc.getContext('2d').getImageData(0, 0, outDim, outDim).data;
      });
      const bytes = GifEncoder.encode({
        width: outDim,
        height: outDim,
        frames: framesRgba,
        delayCs: Math.round(100 / Math.max(1, project.fps)),
        transparent: bgHex === null,
        bgHex: bgHex || '#fffef9',
        paletteHex: project.palette
      });
      const blob = new Blob([bytes], { type: 'image/gif' });
      triggerDownload(blob, `pixel-sprite-${project.size}x${project.size}.gif`);
    } catch { showToast(t('exportFailed')); }
  };

  el('exportJsonBtn').onclick = () => {
    try {
      const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
      triggerDownload(blob, `pixel-art-project-${project.size}x${project.size}.json`);
    } catch { showToast(t('exportFailed')); }
  };

  el('importJsonBtn').onclick = () => el('importJsonInput').click();
  el('importJsonInput').onchange = async () => {
    const file = el('importJsonInput').files?.[0];
    el('importJsonInput').value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const valid = validateProject(parsed);
      if (!valid) return showToast(t('importInvalid'), { durationMs: 3200 });
      pushUndo();
      project = valid;
      activeColor = project.palette[0] || '#345747';
      renderAll();
      scheduleSave();
      showToast(t('importDone'));
    } catch {
      showToast(t('importInvalid'), { durationMs: 3200 });
    }
  };

  // Share summary + optional PNG file (R053 / R102)
  el('shareBtn').onclick = async () => {
    const summary = t('shareText', {
      size: project.size,
      frames: project.frames.length,
      layers: project.layers.length,
      fps: project.fps
    });
    const shareUrl = location.protocol === 'https:'
      ? location.origin + location.pathname
      : 'https://peterkuo.github.io/pixel-sprite-pad/';
    const fullText = `${summary}\n${shareUrl}`;

    if (typeof navigator.share === 'function') {
      try {
        const payload = { title: coreT('appTitle'), text: summary, url: shareUrl };
        if (typeof navigator.canShare === 'function') {
          const { scale, bgHex } = getExportConfig();
          const c = renderScaledFrameCanvas(getActiveFrame(), Math.min(scale, 16), bgHex);
          const blob = await new Promise(r => c.toBlob(r, 'image/png'));
          if (blob) {
            const file = new File([blob], 'pixel-art.png', { type: 'image/png' });
            if (navigator.canShare({ files: [file] })) payload.files = [file];
          }
        }
        await navigator.share(payload);
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(fullText);
      showToast(t('copied'));
    } catch {
      showToast(summary, { durationMs: 3500 });
    }
  };

  // PWA install prompt
  let deferredInstall = null;
  window.addEventListener('beforeinstallprompt', ev => {
    ev.preventDefault();
    deferredInstall = ev;
    el('installPromptBtn').hidden = false;
  });
  el('installPromptBtn').onclick = async () => {
    if (!deferredInstall) return;
    deferredInstall.prompt();
    try { await deferredInstall.userChoice; } catch {}
    deferredInstall = null;
    el('installPromptBtn').hidden = true;
  };

  // Error banner buttons
  el('errorReloadBtn').onclick = () => location.replace(location.href);
  el('errorResetBtn').onclick = async () => {
    if (!navigator.locks?.request) { warnStorage(); return; }
    try {
      await navigator.locks.request(PROJECT_KEY, async () => {
        await settle();
        if (localStorage.getItem(PROJECT_KEY) !== baseRaw) {
          showToast(t('tabChanged'));
          return;
        }
        clearTimeout(saveTimer);
        retryPending = unsaved = false;
        localStorage.removeItem(PROJECT_KEY);
        location.replace(location.href);
      });
    } catch { warnStorage(); }
  };

  // Keyboard shortcuts
  document.addEventListener('keydown', ev => {
    if (ev.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(ev.target.tagName)) return;
    if (document.querySelector('dialog[open]')) return;
    const mod = ev.ctrlKey || ev.metaKey;
    const k = ev.key.toLowerCase();
    if (mod && k === 'z') {
      ev.preventDefault();
      if (ev.shiftKey) doRedo();
      else doUndo();
      return;
    }
    if (mod && k === 'y') {
      ev.preventDefault();
      doRedo();
      return;
    }
    if (mod) return;
    if (k === 'b') setTool('pencil');
    else if (k === 'e') setTool('eraser');
    else if (k === 'g') setTool('fill');
    else if (k === 'i') setTool('eyedropper');
    else if (k === 'l') setTool('line');
    else if (k === 'r') setTool('rect');
    else if (k === '?') helpDialog.showModal();
    else if (ev.code === 'Space') {
      ev.preventDefault();
      isPlaying = !isPlaying;
      updatePlayUI();
    }
  });

  // Language initialization & translation
  const langSelect = el('language');
  langSelect.add(new Option('', 'auto'));
  for (const [code, info] of Object.entries(messages)) langSelect.add(new Option(info.name, code));

  function translate() {
    currentLang = langChoice || detectLanguage(navigator.languages, navigator.language);
    const core = messages[currentLang] || messages.en;
    document.documentElement.lang = currentLang;
    document.documentElement.dir = currentLang === 'ar' ? 'rtl' : 'ltr';
    document.title = core.appTitle;
    el('appTitle').textContent = core.appTitle;
    el('version').textContent = RELEASE + ' · Beta';
    langSelect.options[0].textContent = core.auto;
    langSelect.value = langChoice || 'auto';

    for (const id of ['language', 'help', 'close']) {
      if (el(id)) el(id).setAttribute('aria-label', core[id]);
    }
    if (el('closeExport')) el('closeExport').setAttribute('aria-label', core.close);
    if (el('closeConfirm')) el('closeConfirm').setAttribute('aria-label', core.close);
    for (const node of document.querySelectorAll('[data-text]')) {
      node.textContent = core[node.dataset.text] || messages.en[node.dataset.text] || '';
    }
    for (const node of document.querySelectorAll('[data-ui]')) {
      node.textContent = t(node.dataset.ui);
    }
    setRichText(el('helpDraw'), t('helpDraw'));
    setRichText(el('helpPalette'), t('helpPalette'));
    setRichText(el('helpAnimate'), t('helpAnimate'));
    setRichText(el('helpExport'), t('helpExport'));
    setRichText(el('helpShortcuts'), t('helpShortcuts'));
    el('rectFillToggle').textContent = rectFilled ? t('rectFilled') : t('rectOutline');
    updateSymUI();
    updatePlayUI();
    renderPalettePresets();
    renderPalette();
    renderLayers();
    renderFrameStrip();
    el('coordBadge').textContent = t('coordsReady');

    const fb = el('feedback');
    if (fb) {
      const params = new URLSearchParams({ app: 'pixel-sprite-pad', v: RELEASE, lang: currentLang });
      fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
    }
  }

  langSelect.onchange = () => {
    langChoice = matchLanguage(langSelect.value);
    try {
      if (langChoice) localStorage.setItem(LANG_KEY, langChoice);
      else localStorage.removeItem(LANG_KEY);
    } catch {}
    if (location.protocol !== 'file:') {
      const url = new URL(location.href);
      url.searchParams.delete('lang');
      history.replaceState(null, '', url);
    }
    translate();
  };
  window.addEventListener('languagechange', () => { if (!langChoice) translate(); });

  function renderAll() {
    el('canvasSizeBadge').textContent = `${project.size}×${project.size}`;
    el('canvasSizeSelect').value = String(project.size);
    el('fpsSlider').value = String(project.fps);
    el('fpsValue').textContent = String(project.fps);
    renderPalettePresets();
    renderPalette();
    renderLayers();
    renderFrameStrip();
    renderMainCanvas();
    renderPreviewFrame(previewFrameIdx);
    updateHistoryButtons();
  }

  // Keep canvas crisp on resize
  if (typeof ResizeObserver === 'function') {
    new ResizeObserver(() => renderMainCanvas()).observe(el('canvasFrame'));
  } else {
    window.addEventListener('resize', renderMainCanvas);
  }

  translate();
  renderAll();
  if (baseRaw && !recoveredCorrupt) {
    try { if (JSON.parse(baseRaw).conflicts?.length) showToast(t('copySaved'), { durationMs: 5000 }); } catch {}
  }
  if (recoveredCorrupt) {
    showToast(t('corruptRecovered'), { durationMs: 3600 });
  }
})();
