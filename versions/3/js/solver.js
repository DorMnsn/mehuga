/* מחוגה — geometric constraint solver
 *
 * Unknowns: x, y of every free point and r of every free circle.
 * Each constraint adds residual equations with analytic gradients.
 * solve()   Newton iterations with the weighted minimum-norm step, so
 *           geometry that is still free moves as little as possible.
 * analyze() Rank of the Jacobian → degrees of freedom, and which
 *           parameters are fully determined (row-reduced echelon form).
 * dependents() Which constraints are implied by the ones before them.
 */
(function () {
  'use strict';
  const MG = (globalThis.MG = globalThis.MG || {});
  const wrapPi = MG.G.wrapPi;
  const DEG = Math.PI / 180;

  const TOL = 1e-10;     // residual we aim for
  const OK_TOL = 1e-6;   // residual we accept as solved
  const RANK_TOL = 1e-8; // pivot below this (rows normalised) = dependent
  const DET_TOL = 1e-6;  // RREF entry below this = parameter determined

  /* ---------- parameters ---------- */

  function fixedSets(M) {
    const pts = new Set(), radii = new Set();
    for (const c of M.constraints.values()) {
      if (c.type !== 'fix') continue;
      if (c.p) pts.add(c.p);
      if (c.e) {
        const e = M.entities.get(c.e);
        if (!e) continue;
        if (e.type === 'line') { pts.add(e.p1); pts.add(e.p2); }
        else if (e.type === 'circle') { pts.add(e.c); radii.add(e.id); }
      }
    }
    return { pts, radii };
  }

  function indexParams(M) {
    const fx = fixedSets(M);
    const vars = [];
    for (const p of M.points.values()) {
      if (p.fixed || fx.pts.has(p.id)) { p._ix = -1; p._iy = -1; continue; }
      p._ix = vars.length; vars.push({ o: p, k: 'x' });
      p._iy = vars.length; vars.push({ o: p, k: 'y' });
    }
    for (const e of M.entities.values()) {
      if (e.type !== 'circle') continue;
      if (fx.radii.has(e.id)) { e._ir = -1; continue; }
      e._ir = vars.length; vars.push({ o: e, k: 'r' });
    }
    return vars;
  }

  /* ---------- equation building blocks ---------- */
  // Each block returns a value and, when `row` is given, adds the partial
  // derivatives (times scale s) into it. Shared points simply accumulate.

  function addP(row, p, dx, dy) {
    if (!row) return;
    if (p._ix >= 0) row[p._ix] += dx;
    if (p._iy >= 0) row[p._iy] += dy;
  }
  function addR(row, e, d) {
    if (row && e._ir >= 0) row[e._ir] += d;
  }

  /** |b − a| */
  function eqLen(row, a, b, s) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const L = Math.hypot(dx, dy);
    if (row) {
      const l = L || 1e-12;
      addP(row, b, (s * dx) / l, (s * dy) / l);
      addP(row, a, (-s * dx) / l, (-s * dy) / l);
    }
    return L;
  }

  /** radius of a circle */
  function eqRad(row, e, s) {
    addR(row, e, s);
    return e.r;
  }

  const PT = (p) => ({ x: p.x, y: p.y, add: (row, dx, dy) => addP(row, p, dx, dy) });
  const MID = (p, q) => ({
    x: (p.x + q.x) / 2,
    y: (p.y + q.y) / 2,
    add: (row, dx, dy) => { addP(row, p, dx / 2, dy / 2); addP(row, q, dx / 2, dy / 2); },
  });

  /** signed distance from P to the line ab (positive on the left of a→b) */
  function eqSD(row, P, a, b, s) {
    const wx = b.x - a.x, wy = b.y - a.y;
    const L = Math.hypot(wx, wy) || 1e-12;
    const vx = P.x - a.x, vy = P.y - a.y;
    const f = (wx * vy - wy * vx) / L;
    if (row) {
      const dpx = -wy / L, dpy = wx / L;
      const dbx = (vy - (f * wx) / L) / L, dby = (-vx - (f * wy) / L) / L;
      P.add(row, s * dpx, s * dpy);
      addP(row, b, s * dbx, s * dby);
      addP(row, a, -s * (dpx + dbx), -s * (dpy + dby));
    }
    return s * f;
  }

  /** signed angle from u = s1(b1 − a1) to v = s2(b2 − a2), in (−π, π] */
  function eqAngle(row, a1, b1, a2, b2, s1, s2) {
    const ux = s1 * (b1.x - a1.x), uy = s1 * (b1.y - a1.y);
    const vx = s2 * (b2.x - a2.x), vy = s2 * (b2.y - a2.y);
    const lu = ux * ux + uy * uy || 1e-12, lv = vx * vx + vy * vy || 1e-12;
    if (row) {
      const dux = uy / lu, duy = -ux / lu, dvx = -vy / lv, dvy = vx / lv;
      addP(row, b1, s1 * dux, s1 * duy);
      addP(row, a1, -s1 * dux, -s1 * duy);
      addP(row, b2, s2 * dvx, s2 * dvy);
      addP(row, a2, -s2 * dvx, -s2 * dvy);
    }
    return Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
  }

  /* ---------- constraint → equations ---------- */

  function buildEqs(M, c, out) {
    const P = (id) => M.points.get(id);
    const E = (id) => M.entities.get(id);
    switch (c.type) {
      case 'horizontal': {
        const a = P(c.a), b = P(c.b);
        out.push((row) => { addP(row, a, 0, 1); addP(row, b, 0, -1); return a.y - b.y; });
        break;
      }
      case 'vertical': {
        const a = P(c.a), b = P(c.b);
        out.push((row) => { addP(row, a, 1, 0); addP(row, b, -1, 0); return a.x - b.x; });
        break;
      }
      case 'pointOnLine': {
        const p = P(c.p), l = E(c.l), a = P(l.p1), b = P(l.p2);
        out.push((row) => eqSD(row, PT(p), a, b, 1));
        break;
      }
      case 'pointOnCircle': {
        const p = P(c.p), e = E(c.e), o = P(e.c);
        out.push((row) => eqLen(row, o, p, 1) - eqRad(row, e, -1));
        break;
      }
      case 'midpoint': {
        const p = P(c.p), l = E(c.l), a = P(l.p1), b = P(l.p2);
        out.push((row) => { addP(row, p, 1, 0); addP(row, a, -0.5, 0); addP(row, b, -0.5, 0); return p.x - (a.x + b.x) / 2; });
        out.push((row) => { addP(row, p, 0, 1); addP(row, a, 0, -0.5); addP(row, b, 0, -0.5); return p.y - (a.y + b.y) / 2; });
        break;
      }
      case 'parallel':
      case 'perpendicular': {
        const l1 = E(c.l1), l2 = E(c.l2);
        const a1 = P(l1.p1), b1 = P(l1.p2), a2 = P(l2.p1), b2 = P(l2.p2);
        const t = c.target;
        out.push((row) => wrapPi(eqAngle(row, a1, b1, a2, b2, 1, 1) - t));
        break;
      }
      case 'collinear': {
        // both ends of l2 on the line of l1; an end they share is there already
        const l1 = E(c.l1), l2 = E(c.l2), a = P(l1.p1), b = P(l1.p2);
        for (const q of [P(l2.p1), P(l2.p2)]) {
          if (q !== a && q !== b) out.push((row) => eqSD(row, PT(q), a, b, 1));
        }
        break;
      }
      case 'equalLength': {
        const l1 = E(c.l1), l2 = E(c.l2);
        const a1 = P(l1.p1), b1 = P(l1.p2), a2 = P(l2.p1), b2 = P(l2.p2);
        out.push((row) => eqLen(row, a1, b1, 1) - eqLen(row, a2, b2, -1));
        break;
      }
      case 'equalRadius': {
        const e1 = E(c.e1), e2 = E(c.e2);
        out.push((row) => eqRad(row, e1, 1) - eqRad(row, e2, -1));
        break;
      }
      case 'tangentLC': {
        const l = E(c.l), e = E(c.e), a = P(l.p1), b = P(l.p2), o = P(e.c), s = c.s;
        out.push((row) => eqSD(row, PT(o), a, b, s) - eqRad(row, e, -1));
        break;
      }
      case 'tangentCC': {
        const e1 = E(c.e1), e2 = E(c.e2), o1 = P(e1.c), o2 = P(e2.c);
        if (c.mode === 'ext') {
          out.push((row) => eqLen(row, o1, o2, 1) - eqRad(row, e1, -1) - eqRad(row, e2, -1));
        } else {
          const s = c.s;
          out.push((row) => eqLen(row, o1, o2, 1) - s * (eqRad(row, e1, -s) - eqRad(row, e2, s)));
        }
        break;
      }
      case 'dim': {
        if (!c.driving) break;
        switch (c.kind) {
          case 'dist': {
            const a = P(c.a), b = P(c.b);
            out.push((row) => eqLen(row, a, b, 1) - c.value);
            break;
          }
          case 'radius': {
            const e = E(c.e);
            out.push((row) => eqRad(row, e, 1) - c.value);
            break;
          }
          case 'diameter': {
            const e = E(c.e);
            out.push((row) => 2 * eqRad(row, e, 2) - c.value);
            break;
          }
          case 'angle': {
            const l1 = E(c.l1), l2 = E(c.l2);
            const a1 = P(l1.p1), b1 = P(l1.p2), a2 = P(l2.p1), b2 = P(l2.p2);
            out.push((row) => wrapPi(eqAngle(row, a1, b1, a2, b2, c.s1, c.s2) - c.orient * c.value * DEG));
            break;
          }
          case 'pointLine': {
            const p = P(c.p), l = E(c.l), a = P(l.p1), b = P(l.p2);
            out.push((row) => eqSD(row, PT(p), a, b, c.sign) - c.value);
            break;
          }
          case 'lineLine': {
            const l1 = E(c.l1), l2 = E(c.l2);
            const a = P(l1.p1), b = P(l1.p2), q1 = P(l2.p1), q2 = P(l2.p2);
            out.push((row) => eqSD(row, MID(q1, q2), a, b, c.sign) - c.value);
            break;
          }
        }
        break;
      }
      // 'fix' removes unknowns instead of adding equations
    }
  }

  function buildSystem(M, skip) {
    const vars = indexParams(M);
    const eqs = [];
    for (const c of M.constraints.values()) {
      if (skip && skip.has(c.id)) continue;
      const fns = [];
      buildEqs(M, c, fns);
      for (let i = 0; i < fns.length; i++) eqs.push({ cid: c.id, fn: fns[i] });
    }
    return { vars, eqs, n: vars.length, m: eqs.length };
  }

  function eqCount(M, c) {
    const t = [];
    buildEqs(M, c, t);
    return t.length;
  }

  /* ---------- linear algebra ---------- */

  const rows = (m, n) => Array.from({ length: m }, () => new Float64Array(n));

  function evalF(eqs, F) {
    for (let i = 0; i < eqs.length; i++) F[i] = eqs[i].fn(null);
  }
  function evalJ(eqs, J) {
    for (let i = 0; i < eqs.length; i++) {
      J[i].fill(0);
      eqs[i].fn(J[i]);
    }
  }
  function maxAbs(v) {
    let m = 0;
    for (let i = 0; i < v.length; i++) {
      const a = Math.abs(v[i]);
      if (!(a <= m)) m = a; // NaN propagates
    }
    return m;
  }
  function norm2(v) {
    let s = 0;
    for (let i = 0; i < v.length; i++) s += v[i] * v[i];
    return s;
  }
  function write(vars, x) {
    for (let k = 0; k < vars.length; k++) vars[k].o[vars[k].k] = x[k];
  }

  /** Solve A·y = b in place (partial pivoting). A is destroyed. */
  function gauss(A, b, y, m) {
    for (let i = 0; i < m; i++) y[i] = b[i];
    for (let col = 0; col < m; col++) {
      let piv = col, best = Math.abs(A[col][col]);
      for (let r = col + 1; r < m; r++) {
        const v = Math.abs(A[r][col]);
        if (v > best) { best = v; piv = r; }
      }
      if (best < 1e-300) continue;
      if (piv !== col) {
        const t = A[piv]; A[piv] = A[col]; A[col] = t;
        const u = y[piv]; y[piv] = y[col]; y[col] = u;
      }
      const Ac = A[col], d = Ac[col];
      for (let r = col + 1; r < m; r++) {
        const Ar = A[r], f = Ar[col] / d;
        if (f === 0) continue;
        for (let k = col; k < m; k++) Ar[k] -= f * Ac[k];
        y[r] -= f * y[col];
      }
    }
    for (let r = m - 1; r >= 0; r--) {
      const Ar = A[r];
      let s = y[r];
      for (let k = r + 1; k < m; k++) s -= Ar[k] * y[k];
      y[r] = Math.abs(Ar[r]) < 1e-300 ? 0 : s / Ar[r];
    }
  }

  /**
   * Row reduction in a chosen row order. A row that reduces to ~0 against
   * the rows before it is "dependent". Rows are normalised first so one
   * tolerance fits lengths and angles alike.
   */
  function reduce(J, n, order) {
    const basis = [], pivots = [];
    const dep = new Uint8Array(J.length);
    for (const i of order) {
      const r = Float64Array.from(J[i]);
      let nr = 0;
      for (let k = 0; k < n; k++) nr += r[k] * r[k];
      nr = Math.sqrt(nr);
      if (nr < 1e-12) { dep[i] = 1; continue; }
      for (let k = 0; k < n; k++) r[k] /= nr;
      for (let b = 0; b < basis.length; b++) {
        const f = r[pivots[b]];
        if (f === 0) continue;
        const B = basis[b];
        for (let k = 0; k < n; k++) r[k] -= f * B[k];
      }
      let pj = -1, pv = 0;
      for (let k = 0; k < n; k++) {
        const a = Math.abs(r[k]);
        if (a > pv) { pv = a; pj = k; }
      }
      if (pv < RANK_TOL) { dep[i] = 1; continue; }
      const inv = 1 / r[pj];
      for (let k = 0; k < n; k++) r[k] *= inv;
      basis.push(r);
      pivots.push(pj);
    }
    return { basis, pivots, dep };
  }

  /* ---------- solve ---------- */

  /**
   * A radius that comes out negative means the circle shrank to nothing and grew again
   * on the other side of what it touches. Same circle, so its radius turns positive and
   * its tangencies take the side it is on now.
   */
  function crossOver(M, vars) {
    const turned = new Set();
    for (const v of vars) if (v.k === 'r' && v.o.r < 0) { v.o.r = -v.o.r; turned.add(v.o.id); }
    if (!turned.size) return;
    for (const c of M.constraints.values()) {
      if (c.type === 'tangentLC' ? turned.has(c.e) : c.type === 'tangentCC' && (turned.has(c.e1) || turned.has(c.e2))) {
        const now = M.relSpec(c.type, M.entities.get(c.l || c.e1), M.entities.get(c.e || c.e2));
        c.s = now.s;
        if (now.mode) c.mode = now.mode;
      }
    }
  }

  /**
   * opts.drag:   Set of point ids that should keep their (new) position
   * opts.dragR:  Set of circle ids whose radius should be kept
   * opts.weight: how strongly (default 1000)
   */
  function solve(M, opts) {
    opts = opts || {};
    const sys = buildSystem(M, opts.skip);
    const { vars, eqs, n, m } = sys;
    const F = new Float64Array(m);
    evalF(eqs, F);
    let err = maxAbs(F);
    if (m === 0) return { ok: true, err: 0, iters: 0 };
    if (n === 0) return { ok: err <= OK_TOL, err, iters: 0 };

    const w = new Float64Array(n).fill(1);
    const heavy = opts.weight || 1e3;
    if (opts.drag || opts.dragR) {
      for (let k = 0; k < n; k++) {
        const v = vars[k];
        const hit = v.k === 'r' ? opts.dragR && opts.dragR.has(v.o.id) : opts.drag && opts.drag.has(v.o.id);
        if (hit) w[k] = heavy;
      }
    }

    const J = rows(m, n), A = rows(m, m);
    const y = new Float64Array(m), dx = new Float64Array(n);
    const x = new Float64Array(n), xn = new Float64Array(n), Fn = new Float64Array(m);
    for (let k = 0; k < n; k++) x[k] = vars[k].o[vars[k].k];
    let f2 = norm2(F);
    const maxIter = opts.maxIter || 50;
    const lim = opts.maxStep || 1e4;
    let it = 0;

    for (; it < maxIter && err > TOL; it++) {
      evalJ(eqs, J);
      for (let i = 0; i < m; i++) {
        const Ji = J[i];
        for (let j = 0; j <= i; j++) {
          const Jj = J[j];
          let s = 0;
          for (let k = 0; k < n; k++) s += (Ji[k] * Jj[k]) / w[k];
          A[i][j] = s;
          A[j][i] = s;
        }
      }
      let md = 0;
      for (let i = 0; i < m; i++) if (A[i][i] > md) md = A[i][i];
      const lam = 1e-10 * (md || 1);
      for (let i = 0; i < m; i++) A[i][i] += lam;
      gauss(A, F, y, m);

      let big = 0;
      for (let k = 0; k < n; k++) {
        let s = 0;
        for (let i = 0; i < m; i++) s += J[i][k] * y[i];
        dx[k] = -s / w[k];
        const a = Math.abs(dx[k]);
        if (a > big) big = a;
      }
      if (!isFinite(big)) break;

      let t = big > lim ? lim / big : 1;
      let accepted = false;
      for (let ls = 0; ls < 14; ls++) {
        for (let k = 0; k < n; k++) xn[k] = x[k] + t * dx[k];
        write(vars, xn);
        evalF(eqs, Fn);
        const fn2 = norm2(Fn);
        if (fn2 < f2 * (1 - 1e-4 * t) || fn2 < 1e-26) { accepted = true; break; }
        t *= 0.5;
      }
      if (!accepted) { write(vars, x); break; }
      x.set(xn);
      F.set(Fn);
      f2 = norm2(F);
      err = maxAbs(F);
    }

    crossOver(M, vars);
    return { ok: isFinite(err) && err <= OK_TOL, err, iters: it };
  }

  /* ---------- analysis ---------- */

  function analyze(M) {
    const sys = buildSystem(M);
    const { vars, eqs, n, m } = sys;
    const F = new Float64Array(m);
    evalF(eqs, F);
    const J = rows(m, n);
    evalJ(eqs, J);
    const red = reduce(J, n, eqs.map((_, i) => i));
    const { basis, pivots } = red;
    const rank = basis.length;

    // back substitution → reduced row echelon form
    for (let b = rank - 1; b >= 0; b--) {
      const pj = pivots[b], B = basis[b];
      for (let a = 0; a < b; a++) {
        const f = basis[a][pj];
        if (f === 0) continue;
        const R = basis[a];
        for (let k = 0; k < n; k++) R[k] -= f * B[k];
      }
    }
    const pivRow = new Int32Array(n).fill(-1);
    pivots.forEach((pj, b) => { pivRow[pj] = b; });
    const free = [];
    for (let k = 0; k < n; k++) if (pivRow[k] < 0) free.push(k);

    // a pivot parameter is determined when its row has no free-column entries
    const det = new Uint8Array(n);
    for (let k = 0; k < n; k++) {
      const b = pivRow[k];
      if (b < 0) continue;
      const R = basis[b];
      let d = 1;
      for (let f = 0; f < free.length; f++) {
        if (Math.abs(R[free[f]]) > DET_TOL) { d = 0; break; }
      }
      det[k] = d;
    }

    const pointDet = new Map(), entDet = new Map(), idx = new Map();
    for (const p of M.points.values()) {
      idx.set(p.id, [p._ix, p._iy]);
      const okx = p._ix < 0 || det[p._ix] === 1;
      const oky = p._iy < 0 || det[p._iy] === 1;
      pointDet.set(p.id, okx && oky);
    }
    for (const e of M.entities.values()) {
      let d = false;
      if (e.type === 'line') d = pointDet.get(e.p1) && pointDet.get(e.p2);
      else if (e.type === 'circle') d = pointDet.get(e.c) && (e._ir < 0 || det[e._ir] === 1);
      entDet.set(e.id, !!d);
    }
    const bad = new Set();
    for (let i = 0; i < m; i++) if (!(Math.abs(F[i]) <= OK_TOL)) bad.add(eqs[i].cid);

    return { n, m, rank, dof: n - rank, det, pointDet, entDet, bad, free, basis, pivRow, idx };
  }

  /**
   * How can point `id` still move? Projects the null space of the Jacobian
   * on the point's coordinates. → {kind:'fixed'|'line'|'free', dir}
   */
  function motionOf(A, id) {
    const ix = A.idx.get(id);
    if (!ix) return { kind: 'fixed' };
    const comp = (k, f) => {
      if (k < 0) return 0;
      const b = A.pivRow[k];
      if (b < 0) return k === f ? 1 : 0;
      return -A.basis[b][f];
    };
    let a = 0, b = 0, c = 0;
    for (const f of A.free) {
      const vx = comp(ix[0], f), vy = comp(ix[1], f);
      a += vx * vx; b += vx * vy; c += vy * vy;
    }
    const tr = a + c;
    if (tr < 1e-12) return { kind: 'fixed' };
    const disc = Math.sqrt(Math.max(0, ((a - c) * (a - c)) / 4 + b * b));
    const l1 = tr / 2 + disc, l2 = tr / 2 - disc;
    if (l2 > 1e-7 * l1) return { kind: 'free' };
    let dx = b, dy = l1 - a;
    if (Math.abs(dx) + Math.abs(dy) < 1e-12) { dx = l1 - c; dy = b; }
    if (Math.abs(dx) + Math.abs(dy) < 1e-12) { dx = 1; dy = 0; }
    const L = Math.hypot(dx, dy);
    return { kind: 'line', dir: { x: dx / L, y: dy / L } };
  }

  /**
   * Constraints whose equations are implied by those earlier in `order`.
   * → Map(cid → number of dependent equations)
   */
  function dependents(M, order) {
    const sys = buildSystem(M);
    const { eqs, n, m } = sys;
    const J = rows(m, n);
    evalJ(eqs, J);
    const byC = new Map();
    eqs.forEach((e, i) => {
      if (!byC.has(e.cid)) byC.set(e.cid, []);
      byC.get(e.cid).push(i);
    });
    const seen = new Set(order);
    const idx = [];
    for (const [cid, list] of byC) if (!seen.has(cid)) idx.push(...list);
    for (const cid of order) {
      const l = byC.get(cid);
      if (l) idx.push(...l);
    }
    const red = reduce(J, n, idx);
    const out = new Map();
    for (const i of idx) if (red.dep[i]) out.set(eqs[i].cid, (out.get(eqs[i].cid) || 0) + 1);
    return out;
  }

  MG.Solver = { solve, analyze, dependents, eqCount, motionOf, fixedSets, TOL, OK_TOL };
})();
