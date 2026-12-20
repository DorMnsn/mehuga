/* מחוגה — vector and geometry helpers (world units, y axis up) */
(function () {
  'use strict';
  const MG = (globalThis.MG = globalThis.MG || {});
  const TAU = Math.PI * 2;

  const G = {
    TAU,
    DEG: Math.PI / 180,
    sub: (a, b) => ({ x: a.x - b.x, y: a.y - b.y }),
    add: (a, b) => ({ x: a.x + b.x, y: a.y + b.y }),
    mul: (a, s) => ({ x: a.x * s, y: a.y * s }),
    dot: (a, b) => a.x * b.x + a.y * b.y,
    cross: (a, b) => a.x * b.y - a.y * b.x,
    len: (a) => Math.hypot(a.x, a.y),
    dist: (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
    mid: (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }),
    lerp: (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }),
    perp: (a) => ({ x: -a.y, y: a.x }),
    angle: (a) => Math.atan2(a.y, a.x),
    norm(a) {
      const l = Math.hypot(a.x, a.y) || 1;
      return { x: a.x / l, y: a.y / l };
    },
    rot(a, ang) {
      const c = Math.cos(ang), s = Math.sin(ang);
      return { x: a.x * c - a.y * s, y: a.x * s + a.y * c };
    },
    wrapPi(a) {
      a = (a + Math.PI) % TAU;
      if (a < 0) a += TAU;
      return a - Math.PI;
    },
    wrap2Pi(a) {
      a %= TAU;
      if (a < 0) a += TAU;
      return a;
    },
    /** Projection of p on the infinite line ab; t is the parameter along ab. */
    project(p, a, b) {
      const dx = b.x - a.x, dy = b.y - a.y;
      const L2 = dx * dx + dy * dy || 1e-18;
      const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / L2;
      return { t, x: a.x + dx * t, y: a.y + dy * t };
    },
    distToSeg(p, a, b) {
      const pr = G.project(p, a, b);
      const t = Math.max(0, Math.min(1, pr.t));
      return Math.hypot(p.x - (a.x + (b.x - a.x) * t), p.y - (a.y + (b.y - a.y) * t));
    },
    distToLine(p, a, b) {
      const L = Math.hypot(b.x - a.x, b.y - a.y) || 1e-18;
      return Math.abs((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / L;
    },
    signedDist(p, a, b) {
      const L = Math.hypot(b.x - a.x, b.y - a.y) || 1e-18;
      return ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / L;
    },
    /** Intersection of the infinite lines ab and cd, or null when parallel. */
    intersect(a, b, c, d) {
      const rx = b.x - a.x, ry = b.y - a.y, sx = d.x - c.x, sy = d.y - c.y;
      const den = rx * sy - ry * sx;
      const scale = Math.hypot(rx, ry) * Math.hypot(sx, sy) || 1;
      if (Math.abs(den) < 1e-9 * scale) return null;
      const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / den;
      return { x: a.x + rx * t, y: a.y + ry * t };
    },
    /** Interior angle (radians, 0..π) at vertex v between rays v→a and v→b. */
    angleAt(v, a, b) {
      const ux = a.x - v.x, uy = a.y - v.y, wx = b.x - v.x, wy = b.y - v.y;
      return Math.abs(Math.atan2(ux * wy - uy * wx, ux * wx + uy * wy));
    },
    polygonArea(pts) {
      let s = 0;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        s += a.x * b.y - b.x * a.y;
      }
      return s / 2;
    },
    pointInPolygon(p, pts) {
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const a = pts[i], b = pts[j];
        if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
      }
      return inside;
    },
    /** Number for people: rounded, trailing zeros trimmed, no "-0". */
    fmt(v, digits) {
      if (!isFinite(v)) return '—';
      const d = digits == null ? 2 : digits;
      const f = Math.pow(10, d);
      let s = (Math.round(v * f) / f).toFixed(d);
      if (s.indexOf('.') >= 0) s = s.replace(/0+$/, '').replace(/\.$/, '');
      if (s === '-0') s = '0';
      return s;
    },
  };

  MG.G = G;
})();
