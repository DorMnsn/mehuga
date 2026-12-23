/* מחוגה — ready-made sketches: small building helpers, and the machines that challenges, wonders and cards share */
(function () {
  'use strict';
  const MG = (globalThis.MG = globalThis.MG || {});
  const G = MG.G;
  const K = {};

  /** a formula inside a Hebrew sentence: it is read from left to right */
  K.ltr = (s) => '\u2066' + s + '\u2069';

  K.pt = (M, x, y, extra) => M.addPoint(x, y, extra).id;

  /** a closed shape through points given as [x, y] or as ids → {p: point ids, l: line ids} */
  K.shape = function (M, pts, col) {
    const p = pts.map((q) => (typeof q === 'string' ? q : K.pt(M, q[0], q[1])));
    const l = p.map((id, i) => M.addLine(id, p[(i + 1) % p.length]));
    if (col != null) for (const e of l) e.col = col;
    return { p, l: l.map((e) => e.id) };
  };

  /** a rule that comes with the sketch: it works like any other, but shows no icon */
  K.rule = (M, spec) => M.addConstraint(Object.assign({ quiet: true }, spec)).id;
  K.pin = function (M, ...ids) { for (const p of ids) K.rule(M, { type: 'fix', p }); };

  /** a rod: a segment of fixed length that encloses no colour. show: with its number */
  K.bar = function (M, a, b, show) {
    const l = M.addLine(a, b);
    l.col = -1;
    l.look = 'rod';
    const c = { type: 'dim', kind: 'dist', a, b, ent: l.id, driving: true, value: M.len(l), off: { x: 0, y: 0 } };
    if (!show) c.quiet = true;
    M.addConstraint(c);
    return l.id;
  };

  /** colour the area between points that are joined in a ring */
  K.face = function (M, pts, col) {
    M.fills.set(M.regionKey({ edges: pts.map((p, i) => M.lineBetween(p, pts[(i + 1) % pts.length]).id) }), col);
  };

  /** a point held in the middle of a line */
  K.mid = function (M, l, extra) {
    const e = M.ent(l), m = G.mid(M.pt(e.p1), M.pt(e.p2)), p = K.pt(M, m.x, m.y, extra);
    K.rule(M, { type: 'midpoint', p, l });
    return p;
  };

  /** measure the angle between two lines at the corner they share */
  K.angle = function (M, l1, l2, r) {
    const a = M.ent(l1), b = M.ent(l2), v = [a.p1, a.p2].find((p) => p === b.p1 || p === b.p2);
    const c = M.pt(v), dir = (e) => G.norm(G.sub(M.pt(e.p1 === v ? e.p2 : e.p1), c));
    const u = G.norm(G.add(dir(a), dir(b)));
    return M.addDim(M.dimSpec([{ t: 'e', id: l1 }, { t: 'e', id: l2 }], G.add(c, u)), G.mul(u, r || 16), true).c.id;
  };

  /** measure a segment; k: how far to put the number, and on which side */
  K.length = function (M, l, k) {
    const e = M.ent(l), n = G.norm(G.perp(M.dir(e)));
    return M.addDim(M.dimSpec([{ t: 'e', id: l }]), G.mul(n, k || 8), true).c.id;
  };

  /** where two circles meet; side 1 is to the left of the way from p to q */
  K.meet = function (p, r1, q, r2, side) {
    const d = G.dist(p, q), x = (d * d + r1 * r1 - r2 * r2) / (2 * d), h = Math.sqrt(Math.max(0, r1 * r1 - x * x));
    const u = G.norm(G.sub(q, p)), n = G.perp(u);
    return G.add(p, G.add(G.mul(u, x), G.mul(n, (side || 1) * h)));
  };

  /* ---------- machines ---------- */

  /** a ladder against the axes: its top slides on y, its foot on x */
  K.ladder = function (M, len, foot, show) {
    const P = K.pt(M, 0, Math.sqrt(len * len - foot * foot)), Q = K.pt(M, foot, 0);
    const l = K.bar(M, P, Q, show);
    M.ent(l).look = 'ladder';
    K.rule(M, { type: 'pointOnLine', p: P, l: 'AY' });
    K.rule(M, { type: 'pointOnLine', p: Q, l: 'AX' });
    return { P, Q, l };
  };

  /** a pantograph that doubles: the small pen is always halfway from the origin to the big one */
  K.pantograph = function (M, x, y) {
    const L = 40, p = { x, y }, up = G.norm(G.perp(p));
    const d = G.add(p, G.mul(up, Math.sqrt(4 * L * L - G.dot(p, p)))), q = G.mul(p, 2);
    const D = K.pt(M, d.x, d.y), Q = K.pt(M, q.x, q.y, { trace: true });
    const arm1 = K.bar(M, 'O', D), arm2 = K.bar(M, D, Q);
    const A = K.mid(M, arm1), C = K.mid(M, arm2), P = K.pt(M, x, y, { trace: true });
    K.bar(M, A, P);
    K.bar(M, C, P);
    return { P, Q, D, A, C };
  };

  /** Peaucellier's linkage: B goes round a circle through the origin, and D moves on a straight line */
  K.straightLine = function (M, deg) {
    const r = 35, long = 80, s = 35, a = (deg == null ? 40 : deg) * G.DEG;
    const E = K.pt(M, r, 0), b = { x: r + r * Math.cos(a), y: r * Math.sin(a) };
    const o = { x: 0, y: 0 }, pa = K.meet(o, long, b, s, 1), pc = K.meet(o, long, b, s, -1), d = G.sub(G.add(pa, pc), b);
    const B = K.pt(M, b.x, b.y), A = K.pt(M, pa.x, pa.y), C = K.pt(M, pc.x, pc.y), D = K.pt(M, d.x, d.y, { trace: true });
    K.pin(M, E);
    K.bar(M, E, B);
    K.bar(M, 'O', A);
    K.bar(M, 'O', C);
    for (const [p, q] of [[A, B], [B, C], [C, D], [D, A]]) K.bar(M, p, q);
    K.face(M, [A, B, C, D], 1);
    return { E, B, A, C, D };
  };

  /** Theo Jansen's walking leg (his "holy numbers"), and its mirror image on the same crank */
  K.walker = function (M) {
    const X = K.pt(M, 15, 0), x = M.pt(X), feet = [];
    K.bar(M, 'O', X);
    for (const m of [1, -1]) {
      const at = (q) => K.pt(M, q.x, q.y), y = { x: -38 * m, y: -7.8 };
      const w = K.meet(y, 41.5, x, 50, m), v = K.meet(y, 40.1, w, 55.8, m), u = K.meet(y, 39.3, x, 61.9, -m);
      const t = K.meet(v, 39.4, u, 36.7, -m), s = K.meet(t, 65.7, u, 49, -m);
      const Y = at(y), W = at(w), V = at(v), U = at(u), T = at(t), S = K.pt(M, s.x, s.y, { trace: true });
      K.pin(M, Y);
      for (const [a, b] of [[X, W], [X, U], [Y, W], [Y, V], [W, V], [Y, U], [V, T], [T, U], [T, S], [U, S]]) K.bar(M, a, b);
      feet.push(S);
      K.face(M, [Y, W, V], m > 0 ? 5 : 1);
      K.face(M, [U, T, S], m > 0 ? 2 : 0);
    }
    return { X, feet };
  };

  /** a square standing on a line, on the side away from point `off` */
  K.squareOn = function (M, l, off, col) {
    const e = M.ent(l), a = M.pt(e.p1), b = M.pt(e.p2), v = G.sub(b, a);
    let n = G.perp(v);
    if (G.dot(n, G.sub(M.pt(off), a)) > 0) n = G.mul(n, -1);
    const R = K.pt(M, b.x + n.x, b.y + n.y), S = K.pt(M, a.x + n.x, a.y + n.y);
    const l1 = M.addLine(e.p2, R), top = M.addLine(R, S), l2 = M.addLine(S, e.p1);
    for (const x of [l1, top, l2]) x.col = col;
    K.rule(M, M.relSpec('perpendicular', e, l1));
    K.rule(M, M.relSpec('perpendicular', e, l2));
    K.rule(M, { type: 'equalLength', l1: l, l2: l1.id });
    K.rule(M, { type: 'equalLength', l1: l, l2: l2.id });
    return [e.p1, e.p2, R, S];
  };

  MG.Kit = K;
})();
