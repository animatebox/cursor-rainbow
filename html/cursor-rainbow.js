/**
 * AnimateBox.dev — Cursor Rainbow (HTML/JS)
 * https://animatebox.dev
 *
 * Fine pixel grid trail: cells snap on under the pointer, hold, then fade.
 * Hue advances along the path so the dissolving tail reads as a rainbow.
 * Coalesced pointer samples + half-cell walk keep the trail continuous.
 * Caption can difference-blend against the trail as it passes.
 * Zero dependencies.
 * © AnimateBox.dev — free / licensed use per product terms.
 */

const MAX_CELLS = 7200;
const FADE_EASING = "linear";
const WALK_FRACTION = 0.5;
const MAX_WALK_STEPS = 96;
const REFERENCE_WIDTH = 1200;
const TEXT_SCALE_MIN = 0.34;
const TEXT_SCALE_MAX = 1.9;

const DEFAULTS = {
  /** Caption paragraph (browser wraps) */
  text: "LEAVE A RAINBOW\nIN YOUR WAKE",
  /** Host background */
  background: "#0b0b0c",
  /** Caption color */
  textColor: "#ffffff",
  /** Authored font size at REFERENCE_WIDTH; scales with host width */
  fontSize: 76,
  fontWeight: 700,
  letterSpacing: "-0.03em",
  lineHeight: 1.04,
  /** Difference-blend caption against the trail */
  invert: true,
  /** Cells across; rows follow from square cells (higher = finer grid) */
  columns: 56,
  /** Fallback fill when rainbow is off */
  pixelColor: "#ffffff",
  /** Cycle HSL hues along the trail */
  rainbow: true,
  /** Hue degrees advanced per pixel of pointer travel */
  hueSpeed: 0.42,
  /** HSL saturation % for rainbow cells */
  saturation: 100,
  /** HSL lightness % for rainbow cells */
  lightness: 58,
  /** Gap between cells (px) */
  pixelGap: 0,
  /** Cell corner radius (px) */
  pixelRadius: 0,
  /** Seconds at full opacity before fade */
  hold: 0.3,
  /** Seconds to fade out */
  fade: 0.45,
  /** Extra cells lit around the cursor (soft falloff) */
  reach: 0,
};

/**
 * @param {HTMLElement | string} target Host element or selector
 * @param {Partial<typeof DEFAULTS>} options
 * @returns {{
 *   destroy: () => void;
 *   setOptions: (next: object) => void;
 *   traceAt: (x: number, y: number) => void;
 *   resetTrail: () => void;
 * }}
 */
function createCursorRainbow(target, options = {}) {
  const root =
    typeof target === "string" ? document.querySelector(target) : target;

  if (!root) {
    throw new Error("createCursorRainbow: root element not found");
  }

  const opts = { ...DEFAULTS, ...options };

  root.classList.add("ab-cursor-rainbow");
  root.dataset.animatebox = "cursor-rainbow";
  root.dataset.abBrand = "AnimateBox.dev";
  root.setAttribute("aria-hidden", "true");

  const gridEl = document.createElement("div");
  gridEl.className = "ab-cursor-rainbow__grid";

  const captionBox = document.createElement("div");
  captionBox.className = "ab-cursor-rainbow__caption";

  const captionText = document.createElement("p");
  captionText.className = "ab-cursor-rainbow__caption-text";
  captionBox.appendChild(captionText);

  root.appendChild(gridEl);
  root.appendChild(captionBox);

  /** @type {HTMLElement[]} */
  let cells = [];
  /** @type {number[]} */
  let timers = [];
  /** @type {{ x: number; y: number } | null} */
  let last = null;
  /** Running hue along the trail (degrees) */
  let hue = 0;

  let cols = 0;
  let rows = 0;
  let pitch = 0;
  let sizeW = 0;

  let reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  /**
   * @param {number} h
   * @returns {string}
   */
  function rainbowColor(h) {
    const s = Math.max(0, Math.min(100, opts.saturation));
    const l = Math.max(0, Math.min(100, opts.lightness));
    return `hsl(${((h % 360) + 360) % 360} ${s}% ${l}%)`;
  }

  function applyTheme() {
    root.style.setProperty("--ab-cr-bg", opts.background);
    root.style.setProperty("--ab-cr-pixel", opts.pixelColor);
    root.style.setProperty("--ab-cr-text", opts.textColor);
    root.style.setProperty(
      "--ab-cr-radius",
      `${Math.max(0, opts.pixelRadius)}px`
    );
    root.style.setProperty("--ab-cr-gap", `${Math.max(0, opts.pixelGap)}px`);
    root.style.setProperty(
      "--ab-cr-font-weight",
      String(opts.fontWeight)
    );
    root.style.setProperty("--ab-cr-letter-spacing", opts.letterSpacing);
    root.style.setProperty("--ab-cr-line-height", String(opts.lineHeight));
    root.dataset.abInvert = opts.invert ? "true" : "false";

    const caption = String(opts.text || "").trim();
    captionText.textContent = caption;
    captionBox.hidden = !caption;

    const scale =
      sizeW > 0
        ? Math.min(
            TEXT_SCALE_MAX,
            Math.max(TEXT_SCALE_MIN, sizeW / REFERENCE_WIDTH)
          )
        : 1;
    const size =
      Math.round(Math.max(1, Number(opts.fontSize) || DEFAULTS.fontSize) * scale * 100) /
      100;
    root.style.setProperty("--ab-cr-font-size", `${size}px`);
  }

  function clearTimers() {
    for (const t of timers) {
      if (t) window.clearTimeout(t);
    }
    timers = [];
  }

  function rebuildGrid() {
    clearTimers();
    last = null;
    hue = 0;

    const w = root.clientWidth;
    const h = root.clientHeight;
    sizeW = w;

    const gap = Math.max(0, opts.pixelGap);
    let nextCols = Math.max(2, Math.round(opts.columns));

    if (w <= 0 || h <= 0) {
      cols = nextCols;
      rows = 0;
      pitch = 0;
      gridEl.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
      gridEl.replaceChildren();
      cells = [];
      timers = [];
      applyTheme();
      return;
    }

    const measure = (c) => {
      const cell = Math.max(1, (w - gap * (c - 1)) / c);
      const nextPitch = cell + gap;
      return {
        pitch: nextPitch,
        rows: Math.max(1, Math.ceil((h + gap) / nextPitch)),
      };
    };

    let m = measure(nextCols);
    let guard = 0;
    while (nextCols * m.rows > MAX_CELLS && nextCols > 2 && guard++ < 16) {
      nextCols = Math.max(2, Math.floor(nextCols * 0.85));
      m = measure(nextCols);
    }

    cols = nextCols;
    rows = m.rows;
    pitch = m.pitch;

    const count = cols * rows;
    const frag = document.createDocumentFragment();
    cells = new Array(count);
    timers = new Array(count).fill(0);

    for (let i = 0; i < count; i += 1) {
      const cell = document.createElement("div");
      cell.className = "ab-cursor-rainbow__cell";
      frag.appendChild(cell);
      cells[i] = cell;
    }

    gridEl.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
    gridEl.replaceChildren(frag);
    applyTheme();
  }

  /**
   * @param {number} col
   * @param {number} row
   * @param {number} alpha
   * @param {number} strikeHue
   */
  function strike(col, row, alpha, strikeHue) {
    if (col < 0 || row < 0 || col >= cols || row >= rows) return;

    const i = row * cols + col;
    const el = cells[i];
    if (!el) return;

    const pending = timers[i];
    if (pending) window.clearTimeout(pending);

    const current = parseFloat(el.style.opacity) || 0;
    const next = current > alpha ? current : alpha;

    el.style.transition = "none";
    el.style.background = opts.rainbow
      ? rainbowColor(strikeHue)
      : opts.pixelColor;
    el.style.opacity = String(next);

    if (reducedMotion) {
      timers[i] = 0;
      el.style.opacity = "0";
      return;
    }

    const hold = Math.max(0, opts.hold);
    const fade = Math.max(0, opts.fade);

    timers[i] = window.setTimeout(() => {
      timers[i] = 0;
      el.style.transition = `opacity ${fade}s ${FADE_EASING}`;
      el.style.opacity = "0";
    }, hold * 1000);
  }

  /**
   * @param {number} x
   * @param {number} y
   * @param {number} strikeHue
   */
  function stamp(x, y, strikeHue) {
    if (pitch <= 0) return;

    const col = Math.floor(x / pitch);
    const row = Math.floor(y / pitch);
    const reach = Math.max(0, Math.round(opts.reach));

    if (reach <= 0) {
      strike(col, row, 1, strikeHue);
      return;
    }

    for (let dr = -reach; dr <= reach; dr += 1) {
      for (let dc = -reach; dc <= reach; dc += 1) {
        const d = Math.sqrt(dc * dc + dr * dr);
        if (d > reach + 0.5) continue;
        strike(col + dc, row + dr, 1 - d / (reach + 1), strikeHue);
      }
    }
  }

  /**
   * Trace from last point to (x, y) in host-local CSS pixels.
   * @param {number} x
   * @param {number} y
   */
  function trace(x, y) {
    const speed = Math.max(0, opts.hueSpeed);

    if (last) {
      const dx = x - last.x;
      const dy = y - last.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const steps = Math.max(
        1,
        Math.min(
          MAX_WALK_STEPS,
          Math.ceil(dist / Math.max(pitch * WALK_FRACTION, 0.001))
        )
      );
      const stepHue = (dist / steps) * speed;
      for (let i = 1; i <= steps; i += 1) {
        const t = i / steps;
        hue = (hue + stepHue) % 360;
        stamp(last.x + dx * t, last.y + dy * t, hue);
      }
    } else {
      stamp(x, y, hue);
    }

    last = { x, y };
  }

  /**
   * Public: stamp at host-local coordinates (record harness / tests).
   * @param {number} x
   * @param {number} y
   */
  function traceAt(x, y) {
    if (pitch <= 0) return;
    trace(x, y);
  }

  function resetTrail() {
    last = null;
    hue = 0;
  }

  /**
   * @param {PointerEvent} event
   */
  function onPointer(event) {
    if (pitch <= 0) return;

    const rect = root.getBoundingClientRect();
    const layoutWidth = root.offsetWidth;
    const scale = layoutWidth > 0 ? rect.width / layoutWidth : 1;
    if (!(scale > 0)) return;

    const samples =
      typeof event.getCoalescedEvents === "function"
        ? event.getCoalescedEvents()
        : [];
    const points = samples.length ? samples : [event];

    for (const p of points) {
      trace((p.clientX - rect.left) / scale, (p.clientY - rect.top) / scale);
    }
  }

  function onLeave() {
    last = null;
  }

  /**
   * @param {MediaQueryListEvent} event
   */
  function onMotionChange(event) {
    reducedMotion = event.matches;
  }

  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (media.addEventListener) {
    media.addEventListener("change", onMotionChange);
  } else if (media.addListener) {
    media.addListener(onMotionChange);
  }

  const ro = new ResizeObserver(() => {
    rebuildGrid();
  });
  ro.observe(root);

  root.addEventListener("pointermove", onPointer);
  root.addEventListener("pointerdown", onPointer);
  root.addEventListener("pointerleave", onLeave);

  rebuildGrid();

  return {
    /**
     * @param {Partial<typeof DEFAULTS>} next
     */
    setOptions(next) {
      const prevCols = opts.columns;
      const prevGap = opts.pixelGap;
      Object.assign(opts, next);

      const layoutChanged =
        opts.columns !== prevCols || opts.pixelGap !== prevGap;

      if (layoutChanged) {
        rebuildGrid();
      } else {
        applyTheme();
      }
    },

    traceAt,
    resetTrail,

    destroy() {
      root.removeEventListener("pointermove", onPointer);
      root.removeEventListener("pointerdown", onPointer);
      root.removeEventListener("pointerleave", onLeave);
      ro.disconnect();
      if (media.removeEventListener) {
        media.removeEventListener("change", onMotionChange);
      } else if (media.removeListener) {
        media.removeListener(onMotionChange);
      }
      clearTimers();
      gridEl.remove();
      captionBox.remove();
      root.classList.remove("ab-cursor-rainbow");
      delete root.dataset.animatebox;
      delete root.dataset.abBrand;
      delete root.dataset.abInvert;
      root.removeAttribute("aria-hidden");
      root.style.removeProperty("--ab-cr-bg");
      root.style.removeProperty("--ab-cr-pixel");
      root.style.removeProperty("--ab-cr-text");
      root.style.removeProperty("--ab-cr-radius");
      root.style.removeProperty("--ab-cr-gap");
      root.style.removeProperty("--ab-cr-font-size");
      root.style.removeProperty("--ab-cr-font-weight");
      root.style.removeProperty("--ab-cr-letter-spacing");
      root.style.removeProperty("--ab-cr-line-height");
    },
  };
}

globalThis.createCursorRainbow = createCursorRainbow;
