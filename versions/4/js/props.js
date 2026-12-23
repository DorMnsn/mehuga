/* מחוגה — little pictures behind a sketch: a river, a tent, a wall. They belong to the story, not to the geometry. */
(function () {
  'use strict';
  const MG = (globalThis.MG = globalThis.MG || {});
  const G = MG.G;

  const poly = (c, pts) => {
    c.beginPath();
    pts.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
    c.closePath();
  };
  const at = (q, x, y) => ({ x: q.x + x, y: q.y + y });

  const draw = {
    /** water along the x axis */
    river(c, p, { S, s, V, C }) {
      const y = S({ x: 0, y: 0 }).y, h = 11 * s;
      c.fillStyle = C.fill[6];
      c.fillRect(0, y, V.W, h);
      c.strokeStyle = C.pen[6];
      c.globalAlpha = 0.45;
      c.lineWidth = 2.4;
      const x0 = S({ x: 0, y: 0 }).x % 46;
      for (const [row, off] of [[0.36, 0], [0.72, 23]]) {
        c.beginPath();
        for (let x = x0 - 92 + off; x < V.W + 46; x += 46) { c.moveTo(x, y + h * row); c.quadraticCurveTo(x + 6, y + h * row - 6, x + 12, y + h * row); c.quadraticCurveTo(x + 18, y + h * row + 6, x + 24, y + h * row); }
        c.stroke();
      }
    },
    tent(c, p, { S, M, C, K }) {
      const o = M.pt(p.at);
      if (!o) return;
      const q = at(S(o), 0, -10 * K), w = 27 * K, h = 40 * K;
      poly(c, [at(q, -w, 0), at(q, 0, -h), at(q, w, 0)]);
      c.fillStyle = C.pen[2];
      c.fill();
      poly(c, [at(q, -w * 0.34, 0), at(q, 0, -h * 0.72), at(q, w * 0.34, 0)]);
      c.fillStyle = C.ink;
      c.fill();
      c.strokeStyle = C.ink;
      c.lineWidth = 2.4 * K;
      c.beginPath();
      c.moveTo(q.x - 4 * K, q.y - h - 5 * K);
      c.lineTo(q.x + 3 * K, q.y - h + 5 * K);
      c.moveTo(q.x + 4 * K, q.y - h - 5 * K);
      c.lineTo(q.x - 3 * K, q.y - h + 5 * K);
      c.stroke();
    },
    fire(c, p, { S, M, C, K }) {
      const o = M.pt(p.at);
      if (!o) return;
      const q = at(S(o), 0, -10 * K), flame = (w, h, col) => {
        c.beginPath();
        c.moveTo(q.x, q.y - h);
        c.bezierCurveTo(q.x + w * 0.5, q.y - h * 0.62, q.x + w, q.y - h * 0.5, q.x + w * 0.86, q.y - h * 0.16);
        c.quadraticCurveTo(q.x + w * 0.6, q.y, q.x, q.y);
        c.quadraticCurveTo(q.x - w * 0.6, q.y, q.x - w * 0.86, q.y - h * 0.2);
        c.bezierCurveTo(q.x - w, q.y - h * 0.55, q.x - w * 0.2, q.y - h * 0.55, q.x, q.y - h);
        c.fillStyle = col;
        c.fill();
      };
      flame(18 * K, 42 * K, C.pen[1]);
      flame(10 * K, 24 * K, C.sun);
      c.strokeStyle = C.ink;
      c.lineWidth = 5 * K;
      for (const d of [-1, 1]) { c.beginPath(); c.moveTo(q.x - 16 * K, q.y - 2 * d * K + K); c.lineTo(q.x + 16 * K, q.y + 2 * d * K + K); c.stroke(); }
    },
    /** a brick wall on the y axis, and the floor on the x axis */
    wall(c, p, { S, s, V, C }) {
      const o = S({ x: 0, y: 0 }), w = 11 * s, h = Math.max(13, 5.5 * s);
      c.fillStyle = C.fill[1];
      c.fillRect(o.x - w, 0, w, o.y);
      c.strokeStyle = C.paper;
      c.lineWidth = 2.4;
      c.beginPath();
      for (let y = o.y, i = 0; y > -h; y -= h, i++) {
        c.moveTo(o.x - w, y);
        c.lineTo(o.x, y);
        const x = o.x - w * (i % 2 ? 0.32 : 0.68);
        c.moveTo(x, y);
        c.lineTo(x, y - h);
      }
      c.stroke();
      c.fillStyle = C.dot;
      c.fillRect(o.x - w, o.y, V.W, 9 * s);
    },
    /** flat ground, or a railway */
    ground(c, p, { S, s, V, C }) {
      const y = S({ x: 0, y: p.y }).y;
      c.fillStyle = C.dot;
      c.fillRect(0, y, V.W, 200 * s);
    },
    rail(c, p, { S, s, V, C }) {
      const y = S({ x: 0, y: p.y }).y, x0 = S({ x: 0, y: 0 }).x % (16 * s);
      c.strokeStyle = C.pen[1];
      c.lineWidth = 5 * s;
      c.beginPath();
      for (let x = x0 - 16 * s; x < V.W + 16 * s; x += 16 * s) { c.moveTo(x, y + 6 * s); c.lineTo(x + 4 * s, y + 6 * s); }
      c.stroke();
      c.strokeStyle = C.ink;
      c.lineWidth = 2.4 * s;
      c.beginPath();
      c.moveTo(0, y + 2 * s);
      c.lineTo(V.W, y + 2 * s);
      c.stroke();
    },
    /** a waffle cone between the point and the two places where its lines touch the ball */
    cone(c, p, { S, M, C, K }) {
      const [q, a, b] = [p.at, ...p.t].map((id) => M.pt(id)).map((x) => x && S(x));
      if (!q || !a || !b) return;
      c.save();
      poly(c, [q, a, b]);
      c.fillStyle = C.fill[1];
      c.fill();
      c.clip();
      c.strokeStyle = C.pen[1];
      c.globalAlpha = 0.5;
      c.lineWidth = 2 * K;
      const far = Math.max(G.dist(q, a), G.dist(q, b)) * 1.3;
      const u = G.norm(G.sub(a, q)), v = G.norm(G.sub(b, q));
      for (let t = 18 * K; t < far * 2; t += 18 * K) {
        for (const [d, e] of [[u, v], [v, u]]) { c.beginPath(); c.moveTo(q.x + d.x * t, q.y + d.y * t); c.lineTo(q.x + d.x * t + e.x * far, q.y + d.y * t + e.y * far); c.stroke(); }
      }
      c.restore();
    },
  };

  MG.Props = {
    draw(c, list, env) {
      for (const p of list) if (draw[p.k]) { c.save(); draw[p.k](c, p, env); c.restore(); }
    },
  };
})();
