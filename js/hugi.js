/* מחוגה — חוגי, the pair of compasses that keeps you company: a round red head, a needle foot and a pencil foot */
(function () {
  'use strict';
  const MG = (globalThis.MG = globalThis.MG || {});
  const G = MG.G;
  const HEAD = '#FF5147', DARK = '#D93A31', WHITE = '#FFFFFF', INK = '#211A3F', SUN = '#FFC933', SKY = '#2B62F0', STEEL = '#AEB6CC', WOOD = '#FFD9A3';

  /** a leg from the hip to the foot: thick at the top, with the tool at its end */
  function leg(c, hip, foot, r, pencil, col) {
    const len = G.dist(hip, foot), a = Math.atan2(foot.y - hip.y, foot.x - hip.x), w = r * 0.36;
    const tool = Math.min(len * 0.55, r * (pencil ? 1.75 : 0.95));
    c.save();
    c.translate(hip.x, hip.y);
    c.rotate(a);
    c.strokeStyle = col;
    c.lineCap = 'round';
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(Math.max(0, len - tool - w * 0.2), 0);
    c.stroke();
    const x0 = len - tool;
    if (pencil) {
      const h = r * 0.27, tip = r * 0.62;
      c.fillStyle = SKY;
      c.fillRect(x0 - h * 0.2, -h, tool - tip + h * 0.25, h * 2);
      c.fillStyle = WHITE;
      c.globalAlpha = 0.35;
      c.fillRect(x0 - h * 0.2, -h * 0.34, tool - tip + h * 0.25, h * 0.5);
      c.globalAlpha = 1;
      c.fillStyle = WOOD;
      c.beginPath();
      c.moveTo(len - tip, -h);
      c.lineTo(len, 0);
      c.lineTo(len - tip, h);
      c.closePath();
      c.fill();
      c.fillStyle = SKY;
      c.beginPath();
      c.moveTo(len - tip * 0.38, -h * 0.38);
      c.lineTo(len, 0);
      c.lineTo(len - tip * 0.38, h * 0.38);
      c.closePath();
      c.fill();
    } else {
      c.fillStyle = STEEL;
      c.beginPath();
      c.moveTo(x0, -r * 0.13);
      c.lineTo(len, 0);
      c.lineTo(x0, r * 0.13);
      c.closePath();
      c.fill();
    }
    c.restore();
  }

  function eye(c, x, y, r, o, wide) {
    if (o.mood === 'happy' && !wide) {
      c.beginPath();
      c.arc(x, y + r * 0.12, r * 0.22, Math.PI * 1.08, Math.PI * 1.92);
      c.stroke();
      return;
    }
    const open = Math.max(0.06, 1 - (o.blink || 0)), k = wide ? 1.16 : 1;
    c.save();
    c.translate(x, y);
    c.scale(1, open);
    c.fillStyle = WHITE;
    c.beginPath();
    c.ellipse(0, 0, r * 0.27 * k, r * 0.33 * k, 0, 0, G.TAU);
    c.fill();
    const l = o.look || { x: 0, y: 0 };
    c.fillStyle = INK;
    c.beginPath();
    c.arc(l.x * r * 0.1, l.y * r * 0.13, r * 0.155, 0, G.TAU);
    c.fill();
    c.fillStyle = WHITE;
    c.beginPath();
    c.arc(l.x * r * 0.1 + r * 0.05, l.y * r * 0.13 - r * 0.06, r * 0.05, 0, G.TAU);
    c.fill();
    c.restore();
  }

  function mouth(c, r, mood) {
    const y = r * 0.42;
    c.beginPath();
    if (mood === 'happy') {
      c.moveTo(-r * 0.32, y - r * 0.1);
      c.quadraticCurveTo(0, y - r * 0.02, r * 0.32, y - r * 0.1);
      c.quadraticCurveTo(r * 0.26, y + r * 0.34, 0, y + r * 0.34);
      c.quadraticCurveTo(-r * 0.26, y + r * 0.34, -r * 0.32, y - r * 0.1);
      c.closePath();
      c.fillStyle = INK;
      c.fill();
      return;
    }
    if (mood === 'oh') { c.ellipse(0, y + r * 0.06, r * 0.12, r * 0.16, 0, 0, G.TAU); c.fillStyle = INK; c.fill(); return; }
    if (mood === 'hmm') { c.moveTo(-r * 0.16, y + r * 0.08); c.quadraticCurveTo(r * 0.04, y - r * 0.02, r * 0.24, y - r * 0.02); }
    else if (mood === 'oops') { c.moveTo(-r * 0.28, y + r * 0.08); c.quadraticCurveTo(-r * 0.14, y - r * 0.1, 0, y + r * 0.06); c.quadraticCurveTo(r * 0.14, y + r * 0.2, r * 0.28, y + r * 0.02); }
    else { c.moveTo(-r * 0.27, y - r * 0.06); c.quadraticCurveTo(0, y + r * 0.27, r * 0.27, y - r * 0.06); }
    c.stroke();
  }

  /** a prize for every world that is finished */
  const HATS = {
    party(c, r) {
      c.beginPath();
      c.moveTo(-r * 0.52, -r * 0.8);
      c.lineTo(r * 0.06, -r * 2.05);
      c.lineTo(r * 0.6, -r * 0.74);
      c.quadraticCurveTo(0, -r * 1.02, -r * 0.52, -r * 0.8);
      c.fillStyle = '#7C4DFF';
      c.fill();
      c.fillStyle = SUN;
      for (const [x, y] of [[-0.12, -1.12], [0.26, -1.08], [0.06, -1.5]]) { c.beginPath(); c.arc(x * r, y * r, r * 0.1, 0, G.TAU); c.fill(); }
      c.fillStyle = WHITE;
      c.beginPath();
      c.arc(r * 0.06, -r * 2.05, r * 0.17, 0, G.TAU);
      c.fill();
    },
    crown(c, r) {
      c.beginPath();
      c.moveTo(-r * 0.66, -r * 0.72);
      for (const [x, y] of [[-0.76, -1.56], [-0.34, -1.18], [0, -1.78], [0.34, -1.18], [0.76, -1.56], [0.66, -0.72]]) c.lineTo(x * r, y * r);
      c.quadraticCurveTo(0, -r * 1.02, -r * 0.66, -r * 0.72);
      c.fillStyle = SUN;
      c.fill();
      c.fillStyle = SKY;
      c.beginPath();
      c.arc(0, -r * 1.14, r * 0.12, 0, G.TAU);
      c.fill();
    },
    cap(c, r) {
      c.beginPath();
      c.arc(0, -r * 0.62, r * 0.74, Math.PI, 0);
      c.closePath();
      c.fillStyle = SKY;
      c.fill();
      c.fillStyle = INK;
      c.fillRect(-r * 0.05, -r * 1.62, r * 0.1, r * 0.3);
      c.fillStyle = SUN;
      for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * r * 0.36, -r * 1.64, r * 0.36, r * 0.12, 0, 0, G.TAU); c.fill(); }
    },
    scholar(c, r) {
      c.fillStyle = INK;
      c.beginPath();
      c.moveTo(-r * 0.6, -r * 0.68);
      c.lineTo(-r * 0.6, -r * 1.12);
      c.lineTo(r * 0.6, -r * 1.12);
      c.lineTo(r * 0.6, -r * 0.68);
      c.quadraticCurveTo(0, -r * 0.98, -r * 0.6, -r * 0.68);
      c.fill();
      c.beginPath();
      for (const [x, y] of [[0, -1.62], [1.12, -1.2], [0, -0.82], [-1.12, -1.2]]) c.lineTo(x * r, y * r);
      c.closePath();
      c.fillStyle = SKY;
      c.fill();
      c.strokeStyle = SUN;
      c.lineWidth = r * 0.09;
      c.beginPath();
      c.moveTo(0, -r * 1.22);
      c.lineTo(r * 0.86, -r * 1.12);
      c.lineTo(r * 0.88, -r * 0.62);
      c.stroke();
    },
  };

  /**
   * hx, hy: the middle of the head, r: its size, n and p: where the needle and the pencil stand,
   * leg: the colour of the legs, mood: smile, happy, oh, hmm, oops.
   */
  function draw(c, o) {
    const r = o.r, tilt = o.tilt || 0;
    c.save();
    c.lineJoin = 'round';
    const at = (x, y) => { const q = G.rot({ x: x * r, y: y * r }, tilt); return { x: o.hx + q.x, y: o.hy + q.y }; };
    const n = o.n, p = o.p, side = p.x >= n.x ? 1 : -1;
    const hn = at(-0.3 * side, 0.72), hp = at(0.3 * side, 0.72);
    // the bow that holds the legs open
    const t = Math.min(0.42, (1.5 * r) / Math.max(1, G.dist(hn, n))), a = G.lerp(hn, n, t), b = G.lerp(hp, p, t);
    c.strokeStyle = SUN;
    c.lineCap = 'round';
    c.lineWidth = r * 0.17;
    c.beginPath();
    c.moveTo(a.x, a.y);
    c.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 + r * 0.42, b.x, b.y);
    c.stroke();
    leg(c, hn, n, r, false, o.leg);
    leg(c, hp, p, r, true, o.leg);
    c.translate(o.hx, o.hy);
    c.rotate(tilt);
    if (!o.hat) {
      c.fillStyle = DARK;
      c.beginPath();
      c.arc(0, -r * 1.08, r * 0.27, 0, G.TAU);
      c.fill();
    }
    c.fillStyle = HEAD;
    c.beginPath();
    c.arc(0, 0, r, 0, G.TAU);
    c.fill();
    if (HATS[o.hat]) HATS[o.hat](c, r);
    c.fillStyle = DARK;
    c.globalAlpha = 0.5;
    for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * r * 0.62, r * 0.3, r * 0.17, r * 0.12, 0, 0, G.TAU); c.fill(); }
    c.globalAlpha = 1;
    c.strokeStyle = INK;
    c.lineWidth = r * 0.12;
    const wide = o.mood === 'oh' || o.mood === 'oops';
    for (const s of [-1, 1]) eye(c, s * r * 0.36, -r * 0.1, r, o, wide);
    mouth(c, r, o.mood || 'smile');
    c.restore();
  }

  /** a hat alone. x, y: the middle of the head it would sit on, r: the size of that head */
  function hat(c, name, x, y, r) {
    if (!HATS[name]) return;
    c.save();
    c.lineCap = c.lineJoin = 'round';
    c.translate(x, y);
    HATS[name](c, r);
    c.restore();
  }

  /** a small חוגי in a canvas of its own: blinks, looks at the pointer, hops, and changes its mood for a while */
  class View {
    constructor(canvas, opts) {
      this.cv = canvas;
      this.o = Object.assign({ mood: 'smile', hat: null }, opts);
      this.mood = this.o.mood;
      this.look = { x: 0, y: 0 };
      this.blink = 0;
      this.hopAt = -1e9;
      this.next();
      this.paint();
    }
    next() {
      clearTimeout(this.timer);
      if (MG.Fx && MG.Fx.calm()) return;
      this.timer = setTimeout(() => {
        if (!this.cv.isConnected) return;
        if (document.hidden || !this.cv.offsetWidth) { this.next(); return; }
        this.blinkAt = performance.now();
        this.wake();
        this.next();
      }, 2200 + Math.random() * 3800);
    }
    feel(mood, ms) {
      this.mood = mood;
      clearTimeout(this.back);
      if (ms) this.back = setTimeout(() => { this.mood = this.o.mood; this.wake(); }, ms);
      this.wake();
    }
    hop() {
      if (MG.Fx && MG.Fx.calm()) return;
      this.hopAt = performance.now();
      this.wake();
    }
    /** x, y: a place on the screen */
    watch(x, y) {
      const b = this.cv.getBoundingClientRect();
      if (!b.width) return;
      const d = { x: x - b.left - b.width / 2, y: y - b.top - b.height * 0.35 }, l = Math.hypot(d.x, d.y) || 1, k = Math.min(1, l / 90);
      const to = { x: (d.x / l) * k, y: (d.y / l) * k };
      if (Math.hypot(to.x - this.look.x, to.y - this.look.y) < 0.04) return;
      this.look = to;
      this.wake();
    }
    hat(name) { if (name !== this.o.hat) { this.o.hat = name; this.wake(); } }
    wake() { if (!this.raf) this.raf = requestAnimationFrame((t) => { this.raf = 0; this.paint(t); }); }
    paint(now) {
      now = now || performance.now();
      const cv = this.cv, W = cv.clientWidth, H = cv.clientHeight, d = Math.min(window.devicePixelRatio || 1, 2);
      if (!W || !H) return;
      if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); }
      const c = cv.getContext('2d');
      c.setTransform(d, 0, 0, d, 0, 0);
      c.clearRect(0, 0, W, H);
      const b = this.blinkAt ? (now - this.blinkAt) / 190 : 1, h = (now - this.hopAt) / 420;
      this.blink = b < 1 ? Math.sin(Math.PI * b) : 0;
      const up = h >= 0 && h < 1 ? Math.sin(Math.PI * h) : 0, r = Math.min(W * 0.27, H * 0.215), lift = up * H * 0.14;
      const y = H - 1 - lift, spread = W * (0.27 - 0.05 * up);
      draw(c, { hx: W / 2, hy: H * 0.4 - lift + r * 0.12, r, n: { x: W / 2 + spread, y }, p: { x: W / 2 - spread, y }, mood: this.mood, look: this.look, blink: this.blink, hat: this.o.hat, leg: this.o.leg || MG.Render.C.ink });
      if (b < 1 || (h >= 0 && h < 1)) this.wake();
    }
  }

  MG.Hugi = { draw, hat, View };
})();
