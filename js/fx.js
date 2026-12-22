/* מחוגה — confetti of little shapes, on a layer above everything that never takes a click */
(function () {
  'use strict';
  const MG = (globalThis.MG = globalThis.MG || {});
  const G = MG.G;
  const calm = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  let cv = null, ctx = null, raf = 0, last = 0, bits = [];

  function size() {
    const d = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(innerWidth * d);
    cv.height = Math.round(innerHeight * d);
    ctx.setTransform(d, 0, 0, d, 0, 0);
  }
  function shape(kind, r) {
    ctx.beginPath();
    if (kind === 0) ctx.arc(0, 0, r * 0.8, 0, G.TAU);
    else if (kind === 1) ctx.rect(-r * 0.75, -r * 0.75, r * 1.5, r * 1.5);
    else {
      const n = kind === 2 ? 3 : 10;
      for (let i = 0; i < n; i++) {
        const a = (i * G.TAU) / n - Math.PI / 2, k = kind === 3 && i % 2 ? r * 0.5 : r * 1.1;
        ctx.lineTo(k * Math.cos(a), k * Math.sin(a));
      }
      ctx.closePath();
    }
  }
  function frame(now) {
    const dt = Math.min(0.04, (now - last) / 1000 || 0.016);
    last = now;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    bits = bits.filter((b) => (b.t += dt) < b.life && b.y < innerHeight + 40);
    for (const b of bits) {
      const left = b.life - b.t;
      ctx.save();
      ctx.globalAlpha = Math.min(1, left / 0.35);
      if (b.ring) {
        const k = b.t / b.life;
        ctx.strokeStyle = b.col;
        ctx.lineWidth = 5 * (1 - k) + 0.5;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.ring * (1 - Math.pow(1 - k, 3)), 0, G.TAU);
        ctx.stroke();
        ctx.restore();
        continue;
      }
      if (b.t < 0) { ctx.restore(); continue; }
      const drag = Math.pow(b.drag, dt * 60);
      b.vx *= drag;
      b.vy = b.vy * drag + b.g * dt;
      b.x += b.vx * dt + Math.sin(b.t * b.sway + b.a) * b.flut * dt;
      b.y += b.vy * dt;
      b.a += b.spin * dt;
      ctx.translate(b.x, b.y);
      ctx.rotate(b.a);
      ctx.scale(1, b.flat ? Math.cos(b.t * b.sway) : 1); // paper that tumbles
      ctx.fillStyle = b.col;
      shape(b.kind, b.r);
      ctx.fill();
      ctx.restore();
    }
    raf = bits.length ? requestAnimationFrame(frame) : 0;
    if (!raf) { ctx.clearRect(0, 0, innerWidth, innerHeight); cv.hidden = true; }
  }
  function add(list) {
    if (!cv || calm()) return;
    if (!raf) { cv.hidden = false; size(); last = performance.now(); raf = requestAnimationFrame(frame); }
    bits.push(...list);
    if (bits.length > 500) bits.splice(0, bits.length - 500);
  }
  const color = () => { const P = MG.Render.C.pen; return P[Math.floor(Math.random() * P.length)]; };
  const kind = () => Math.floor(Math.random() * 4);

  MG.Fx = {
    init(canvas) {
      cv = canvas;
      ctx = cv.getContext('2d');
      cv.hidden = true;
      window.addEventListener('resize', () => { if (raf) size(); });
    },
    /** pieces that jump out of a place on the screen */
    burst(x, y, n, power) {
      power = power || 1;
      add(Array.from({ length: n || 16 }, () => {
        const a = Math.random() * G.TAU, v = (140 + Math.random() * 260) * power;
        return { x, y, vx: v * Math.cos(a), vy: v * Math.sin(a) - 90 * power, g: 620, drag: 0.965, r: 4 + Math.random() * 5, a, spin: (Math.random() - 0.5) * 12, sway: 9, flut: 0, kind: kind(), col: color(), t: 0, life: 0.7 + Math.random() * 0.5 };
      }));
    },
    ring(x, y, r, col) { add([{ x, y, ring: r || 60, col: col || MG.Render.C.sun, t: 0, life: 0.55 }]); },
    /** two showers from the lower corners */
    confetti() {
      const W = innerWidth, H = innerHeight, k = Math.min(1.25, Math.max(0.75, H / 720));
      const list = [];
      for (const side of [0, 1]) {
        for (let i = 0; i < 70; i++) {
          const a = (side ? Math.PI + 0.95 : -0.95) + (Math.random() - 0.5) * 0.75, v = (620 + Math.random() * 760) * k;
          list.push({ x: side ? W + 10 : -10, y: H * 0.86, vx: v * Math.cos(a) * (side ? 1 : 1), vy: -Math.abs(v * Math.sin(a)), g: 640, drag: 0.978, r: 5 + Math.random() * 6, a: Math.random() * 6, spin: (Math.random() - 0.5) * 9, sway: 4 + Math.random() * 5, flut: 40, flat: Math.random() < 0.7, kind: kind(), col: color(), t: -Math.random() * 0.25, life: 2.2 + Math.random() * 1.4 });
        }
      }
      add(list);
    },
    calm,
  };
})();
