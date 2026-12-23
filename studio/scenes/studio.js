/* Shared scene helpers. No animation clocks: every visual is set from t (seconds)
   by the scene's renderAt(t), so frames are deterministic at 30 fps. */

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (k) => { k = clamp(k); return k * k * (3 - 2 * k); };
const easeOut = (k) => { k = clamp(k); return 1 - Math.pow(1 - k, 3); };
const ramp = (t, start, dur) => clamp((t - start) / dur);
const inOut = (t, start, dur, fadeIn = 0.45, fadeOut = 0.4) => {
  const a = ramp(t, start, fadeIn);
  const b = 1 - ramp(t, start + dur - fadeOut, fadeOut);
  return ease(a) * ease(b);
};
const pad = (n, w = 5) => String(n).padStart(w, "0");

const STUDIO = {
  clips: {},
  data: {},
  icons: {},
  _iconReady: null,
  async boot(iconNames = []) {
    // Inline Primer Octicons so currentColor applies.
    this._iconReady = Promise.all(iconNames.map(async (name) => {
      const res = await fetch(`/assets/octicons/${name}-16.svg`);
      if (!res.ok) throw new Error(`missing octicon ${name}`);
      const text = await res.text();
      const doc = new DOMParser().parseFromString(text, "image/svg+xml");
      const svg = doc.documentElement;
      svg.setAttribute("class", "octicon octicon-" + name);
      svg.setAttribute("width", "16");
      svg.setAttribute("height", "16");
      svg.setAttribute("aria-hidden", "true");
      this.icons[name] = svg;
    }));
    await this._iconReady;
    for (const el of document.querySelectorAll("[data-icon]")) {
      const name = el.dataset.icon;
      if (!this.icons[name]) throw new Error("icon not loaded: " + name);
      // fetch fresh copy per use (SVG nodes cannot be reused in two places)
      const res = await fetch(`/assets/octicons/${name}-16.svg`);
      const doc = new DOMParser().parseFromString(await res.text(), "image/svg+xml");
      const svg = doc.documentElement;
      svg.setAttribute("class", "octicon octicon-" + name);
      svg.setAttribute("width", "16"); svg.setAttribute("height", "16"); svg.setAttribute("aria-hidden", "true");
      el.replaceChildren(document.importNode(svg, true));
    }
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
  },
  async loadJSON(url) {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) throw new Error(`cannot load ${url}: ${res.status}`);
    return res.json();
  },
  async loadClip(id) {
    const meta = await this.loadJSON(`/clips/${id}/clip.json`);
    this.clips[id] = meta;
    return meta;
  },
  clip(id) {
    const c = this.clips[id];
    if (!c) throw new Error("clip not loaded: " + id);
    return c;
  },
  frameSrc(id, frame) {
    const c = this.clip(id);
    const n = ((frame % c.frameCount) + c.frameCount) % c.frameCount;
    return `/clips/${id}/frames/f_${pad(n, 5)}.jpg`;
  },
  // Set a clip frame on an <img>. Awaits decode so the compositor never grabs a stale frame.
  async setFrame(el, id, frame) {
    const c = this.clip(id);
    let n = Math.floor(frame);
    if (c.loop) n = ((n % c.frameCount) + c.frameCount) % c.frameCount;
    else n = Math.max(0, Math.min(c.frameCount - 1, n));
    const src = `/clips/${id}/frames/f_${pad(n, 5)}.jpg`;
    if (el.dataset.src === src) return;
    await new Promise((resolve, reject) => {
      const done = () => { el.dataset.src = src; resolve(); };
      el.onload = done;
      el.onerror = () => reject(new Error("frame missing: " + src));
      el.src = src;
    });
    if (el.decode) { try { await el.decode(); } catch (e) { /* onload already resolved */ } }
  },
  frameAt(id, t, { loop = false, fps = 30, speed = 1, start = 0 } = {}) {
    const c = this.clip(id);
    let f = Math.floor((t - start) * fps * speed);
    if (loop) f = ((f % c.frameCount) + c.frameCount) % c.frameCount;
    return Math.max(0, Math.min(c.frameCount - 1, f));
  },
  // Position the pointer overlay from recorded real input events (seconds in clip time).
  pointerAt(events, t, clipStart = 0) {
    const local = t - clipStart;
    if (!events || !events.length) return null;
    if (local < events[0].t - 0.3) return null;
    if (local > events[events.length - 1].t + 1.3) return null;
    let lo = 0, hi = events.length - 1, found = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (events[mid].t <= local + 0.12) { found = mid; lo = mid + 1; } else hi = mid - 1;
    }
    if (found < 0) return null;
    const e = events[found];
    const vis = ease(ramp(local, events[0].t - 0.3, 0.3)) * (1 - ease(ramp(local, events[events.length - 1].t + 0.5, 0.6)));
    return { x: e.x, y: e.y, tap: !!e.tap, opacity: vis };
  },
  setPointer(el, p, transform = null) {
    if (!p) { el.style.opacity = "0"; return; }
    el.style.opacity = String(p.opacity);
    if (transform) { const q = transform(p.x, p.y); el.style.transform = `translate(${q.x}px, ${q.y}px)`; }
    else el.style.transform = `translate(${p.x}px, ${p.y}px)`;
    el.classList.toggle("tap", p.tap);
  },
  // Display helper for scene visibility + eased entrance. Returns local time.
  showScene(id, t, start, end, enter = 0.45, exit = 0.35) {
    const el = document.getElementById(id);
    const on = t >= start && t < end;
    if (!on) { if (el.classList.contains("on")) el.classList.remove("on"); return { on: false, local: -1, a: 0 }; }
    el.classList.add("on");
    const local = t - start;
    const a = ease(ramp(local, 0, enter)) * (1 - ease(ramp(local, end - start - exit, exit)));
    el.style.opacity = String(a);
    return { on: true, local, a, dur: end - start };
  },
  enter(el, a, dy = 26) {
    if (!el) return;
    el.style.opacity = String(a);
    el.style.transform = `translateY(${(1 - a) * dy}px)`;
  },
  setHTML(el, html) { if (el && el.dataset.v !== html) { el.innerHTML = html; el.dataset.v = html; } },
  setText(el, text) { if (el && el.textContent !== text) el.textContent = text; },
  countUp(target, local, start, dur) {
    return Math.round(target * easeOut(ramp(local, start, dur)));
  },
};

// Terminal playback from a real PTY transcript.
// transcript: { events: [{t, text}], ... } where t is seconds after Enter. Output is
// replayed at its real sequence; optional lineDelay slows line blanks for readability.
STUDIO.term = {
  // Build visible terminal rows up to local time for one command block.
  // rows: [{text, html?, at, wrap?, cls?}]. Prompt typed separately.
  rows(block, local, { slowdown = 1, holdBlank = true } = {}) {
    const out = [];
    const cmdT = block.cmdAt ?? 0;
    const cmd = block.cmd;
    // typed characters: 22 chars/s, capped so commands feel typed but stay brisk
    const typeStart = block.typeStart ?? 0.12;
    const typed = clamp(Math.floor((local - typeStart) * 26), 0, cmd.length);
    if (local >= typeStart) {
      const caret = typed < cmd.length && Math.floor(local * 4) % 2 === 0 ? "▋" : "";
      out.push({ html: `<span class="p">${block.prompt || "velith-v0.65.0 $"} </span><span class="c">${esc(cmd.slice(0, typed))}</span><span class="dim">${caret}</span>`, cls: "" });
    }
    if (typed >= cmd.length && local >= cmdT + 0.14) {
      for (const l of block.lines) {
        const at = cmdT + 0.14 + (l.at ?? 0) * slowdown;
        if (local >= at) out.push(l);
      }
      if (block.caretAfter !== false && local >= cmdT + 0.35) {
        const doneAt = cmdT + 0.14 + (block.doneAt || 0) * slowdown;
        if (local >= doneAt) out.push({ html: `<span class="p">${block.prompt || "velith-v0.65.0 $"} </span><span class="dim">${Math.floor(local * 3) % 2 === 0 ? "▋" : ""}</span>`, cls: "" });
      }
    }
    return out;
  },
};
function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }
function termHTML(rows) {
  return rows.map((r) => r.html ? `<span class="term-line ${r.wrap ? "wrap" : ""} ${r.cls || ""}">${r.html}</span>` : `<span class="term-line ${r.wrap ? "wrap" : ""} ${r.cls || ""}">${esc(r.text)}</span>`).join("");
}

window.STUDIO = STUDIO;
window.S = { clamp, lerp, ease, easeOut, ramp, inOut, pad, esc, termHTML };
