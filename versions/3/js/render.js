/* מחוגה — canvas rendering: grid, geometry, dimensions, relation badges, previews */
(function () {
  'use strict';
  const MG = (globalThis.MG = globalThis.MG || {});
  const G = MG.G;
  const R = { C: {}, hits: { dims: new Map(), badges: [] } };
  const C = R.C;
  const App = () => MG.App;
  let cv = null, ctx = null, dpr = 1;
  let badIds = new Set();

  const STACK = '"IBM Plex Sans Hebrew", "Segoe UI", system-ui, -apple-system, "Noto Sans Hebrew", Arial, sans-serif';
  const font = (w, px) => `${w} ${px}px ${STACK}`;
  R.font = font;

  const VARS = {
    paper: '--cv-paper', grid: '--cv-grid', gridMajor: '--cv-grid-major', axis: '--cv-axis',
    ink: '--cv-ink', free: '--cv-free', sel: '--cv-sel', selSoft: '--cv-sel-soft', hover: '--cv-hover',
    glow: '--cv-glow', danger: '--cv-danger', fillFree: '--cv-fill-free', fillDef: '--cv-fill-def',
    dim: '--cv-dim', dimText: '--cv-dim-text', dimRef: '--cv-dim-ref', label: '--cv-label',
    badge: '--cv-badge', badgeLine: '--cv-badge-line', badgeInk: '--cv-badge-ink',
    trace: '--cv-trace', guide: '--cv-guide', origin: '--cv-origin', tag: '--cv-tag', tagText: '--cv-tag-text',
  };

  R.readColors = function () {
    const cs = getComputedStyle(document.documentElement);
    for (const k in VARS) C[k] = cs.getPropertyValue(VARS[k]).trim() || '#888';
  };

  R.init = function (canvas) {
    cv = canvas;
    ctx = cv.getContext('2d');
    R.readColors();
    R.resize();
  };

  R.resize = function () {
    const r = cv.getBoundingClientRect();
    const V = App().view;
    dpr = Math.min(window.devicePixelRatio || 1, 3);
    cv.width = Math.max(1, Math.round(r.width * dpr));
    cv.height = Math.max(1, Math.round(r.height * dpr));
    V.W = r.width;
    V.H = r.height;
  };

  /* ---------- view ---------- */
  R.toS = (p) => {
    const V = App().view;
    return { x: V.W / 2 + (p.x - V.cx) * V.s, y: V.H / 2 - (p.y - V.cy) * V.s };
  };
  R.toW = (q) => {
    const V = App().view;
    return { x: V.cx + (q.x - V.W / 2) / V.s, y: V.cy - (q.y - V.H / 2) / V.s };
  };
  const S = (p) => R.toS(p);

  function niceStep(v) {
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    for (const m of [1, 2, 5, 10]) if (m * p >= v - 1e-12) return m * p;
    return 10 * p;
  }
  R.gridStep = () => niceStep(16 / App().view.s);

  /** the box around the drawing (origin always included), with or without dimension labels */
  R.bounds = function (labels) {
    const M = App().M;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const grow = (x, y) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
    for (const id of MG.Tools.visiblePointIds(M)) { const p = M.pt(id); grow(p.x, p.y); }
    for (const e of M.entities.values()) {
      if (e.type !== 'circle') continue;
      const o = M.pt(e.c);
      grow(o.x - e.r, o.y - e.r);
      grow(o.x + e.r, o.y + e.r);
    }
    if (labels) {
      for (const c of M.constraints.values()) {
        if (c.type !== 'dim') continue;
        const a = M.dimAnchor(c);
        grow(a.x + c.off.x, a.y + c.off.y);
      }
    }
    return { x0, y0, x1, y1 };
  };

  /** fit everything in view */
  R.fit = function (pad) {
    const A = App(), V = A.view, b = R.bounds(true);
    pad = pad == null ? 70 : pad;
    const least = Math.max(b.x1 - b.x0, b.y1 - b.y0) > 1e-6 ? 1e-9 : 40; // a lone point has no size of its own
    const w = Math.max(b.x1 - b.x0, least), h = Math.max(b.y1 - b.y0, least);
    const pw = Math.max(V.W - pad * 2, 60), ph = Math.max(V.H - pad * 2, 60);
    V.s = A.clampZoom(Math.min(pw / w, ph / h));
    V.cx = (b.x0 + b.x1) / 2;
    V.cy = (b.y0 + b.y1) / 2;
  };

  /** how the drawing sits on the screen: is all of it inside the margin, and how much of the view does it span? */
  R.frame = function (margin) {
    const V = App().view, b = R.bounds(false), g = margin || 0;
    const p = S({ x: b.x0, y: b.y1 }), q = S({ x: b.x1, y: b.y0 });
    return {
      seen: p.x >= g && p.y >= g && q.x <= V.W - g && q.y <= V.H - g,
      span: Math.max((q.x - p.x) / (V.W || 1), (q.y - p.y) / (V.H || 1)),
    };
  };

  /* ---------- primitives ---------- */
  function line(a, b) {
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  function circlePath(q, r) {
    ctx.beginPath();
    ctx.arc(q.x, q.y, r, 0, G.TAU);
  }
  function dot(q, r, col) {
    circlePath(q, r);
    ctx.fillStyle = col;
    ctx.fill();
  }
  /** filled arrowhead with its tip at `tip`, pointing along unit `dir` */
  function arrow(tip, dir, size) {
    const n = { x: -dir.y, y: dir.x };
    const bx = tip.x - dir.x * size, by = tip.y - dir.y * size;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.lineTo(bx + n.x * size * 0.34, by + n.y * size * 0.34);
    ctx.lineTo(bx - n.x * size * 0.34, by - n.y * size * 0.34);
    ctx.closePath();
    ctx.fill();
  }
  function rrect(x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) { ctx.roundRect(x, y, w, h, r); return; }
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  /** centred text pill; returns its rectangle */
  function pill(x, y, text, bg, fg, border) {
    ctx.font = font(600, 12.5);
    ctx.direction = 'ltr';
    const w = Math.ceil(ctx.measureText(text).width) + 12, h = 20;
    const rx = x - w / 2, ry = y - h / 2;
    rrect(rx, ry, w, h, 6);
    ctx.fillStyle = bg;
    ctx.fill();
    if (border) { ctx.strokeStyle = border; ctx.lineWidth = 1.2; ctx.stroke(); }
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 0.5);
    return { x: rx, y: ry, w, h };
  }

  /* ---------- scene ---------- */
  R.draw = function () {
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawScene(false);
  };

  function drawScene(clean) {
    const A = App(), M = A.M, V = A.view;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.fillStyle = C.paper;
    ctx.fillRect(0, 0, V.W, V.H);
    if (A.prefs.grid && !clean) drawGrid(V);
    drawAxes(A, V, clean);
    const restore = applyTween(A, M);
    badIds = new Set();
    if (A.A && A.A.bad.size) {
      for (const cid of A.A.bad) { const c = M.con(cid); if (c) for (const id of M.involved(c)) badIds.add(id); }
    }
    const hi = clean ? new Set() : highlightSet(A, M);
    drawFills(A, M, clean);
    drawTraces(A);
    drawEntities(A, M, hi, clean, true);
    drawEntities(A, M, hi, clean, false);
    drawPoints(A, M, hi, clean);
    const dims = new Map();
    for (const c of M.constraints.values()) {
      if (c.type !== 'dim') continue;
      const key = 'k:' + c.id;
      const st = clean ? null : A.sel.has(key) ? 'sel' : A.hover === key ? 'hover' : null;
      dims.set(c.id, drawDim(M, c, st));
    }
    if (!clean) {
      R.hits.dims = dims;
      R.hits.badges = [];
      if (A.prefs.relations) drawBadges(A, M);
      drawMotion(A, M);
      if (A.tool && A.tool.preview) A.tool.preview(R);
      drawSnap(A, M);
      drawBox(A);
    }
    if (restore) restore();
    ctx.restore();
  }

  function applyTween(A, M) {
    const an = A.anim;
    if (!an) return null;
    const t = Math.min(1, (performance.now() - an.t0) / an.dur);
    if (t >= 1) { A.anim = null; return null; }
    const k = 1 - Math.pow(1 - t, 3);
    const saved = M.snapshot();
    for (const [id, v] of an.from) {
      const f = saved.get(id);
      if (!f) continue;
      const p = M.points.get(id);
      if (p) { p.x = v[0] + (f[0] - v[0]) * k; p.y = v[1] + (f[1] - v[1]) * k; continue; }
      const e = M.entities.get(id);
      if (e) e.r = v[0] + (f[0] - v[0]) * k;
    }
    A.requestRender();
    return () => M.restore(saved);
  }

  function highlightSet(A, M) {
    const hi = new Set();
    const add = (key) => {
      if (!key || key[0] !== 'k') return;
      const c = M.con(key.slice(2));
      if (c) for (const id of M.involved(c)) hi.add(id);
    };
    add(A.hover);
    for (const k of A.sel) add(k);
    return hi;
  }

  function drawGrid(V) {
    const step = niceStep(16 / V.s);
    const lead = Math.round(step / Math.pow(10, Math.floor(Math.log10(step) + 1e-9)));
    const ratio = lead === 5 ? 2 : 5;
    const w0 = R.toW({ x: 0, y: V.H }), w1 = R.toW({ x: V.W, y: 0 });
    const minor = new Path2D(), major = new Path2D();
    for (let i = Math.ceil(w0.x / step); i * step <= w1.x; i++) {
      const x = Math.round(S({ x: i * step, y: 0 }).x) + 0.5;
      const p = i % ratio === 0 ? major : minor;
      p.moveTo(x, 0);
      p.lineTo(x, V.H);
    }
    for (let i = Math.ceil(w0.y / step); i * step <= w1.y; i++) {
      const y = Math.round(S({ x: 0, y: i * step }).y) + 0.5;
      const p = i % ratio === 0 ? major : minor;
      p.moveTo(0, y);
      p.lineTo(V.W, y);
    }
    ctx.lineWidth = 1;
    ctx.strokeStyle = C.grid;
    ctx.stroke(minor);
    ctx.strokeStyle = C.gridMajor;
    ctx.stroke(major);
  }

  function drawAxes(A, V, clean) {
    const o = S({ x: 0, y: 0 });
    const st = (k) => (clean ? 0 : A.sel.has(k) ? 2 : A.hover === k ? 1 : 0);
    const sx = st('e:AX'), sy = st('e:AY');
    ctx.save();
    ctx.setLineDash([]);
    ctx.lineWidth = sx ? 2 : 1;
    ctx.strokeStyle = sx === 2 ? C.sel : sx ? C.hover : C.axis;
    const yy = Math.round(o.y) + 0.5, xx = Math.round(o.x) + 0.5;
    line({ x: 0, y: yy }, { x: V.W, y: yy });
    ctx.lineWidth = sy ? 2 : 1;
    ctx.strokeStyle = sy === 2 ? C.sel : sy ? C.hover : C.axis;
    line({ x: xx, y: 0 }, { x: xx, y: V.H });
    if (!clean) {
      ctx.fillStyle = C.axis;
      ctx.font = font(600, 12);
      ctx.direction = 'ltr';
      ctx.textBaseline = 'alphabetic';
      if (yy > 14 && yy < V.H - 4) { ctx.textAlign = 'right'; ctx.fillText('x', V.W - 10, yy - 7); }
      if (xx > 4 && xx < V.W - 14) { ctx.textAlign = 'left'; ctx.fillText('y', xx + 7, 16); }
    }
    ctx.restore();
  }

  function drawFills(A, M, clean) {
    const an = A.A;
    const loops = M.loops();
    A.loops = loops;
    for (const lp of loops) {
      ctx.beginPath();
      lp.pts.forEach((id, i) => {
        const q = S(M.pt(id));
        if (i) ctx.lineTo(q.x, q.y);
        else ctx.moveTo(q.x, q.y);
      });
      ctx.closePath();
      const det = an && lp.edges.every((id) => an.entDet.get(id));
      ctx.fillStyle = det ? C.fillDef : C.fillFree;
      ctx.fill();
      if (!clean && A.hover === 'loop:' + lp.edges[0]) { ctx.fillStyle = C.glow; ctx.fill(); }
    }
    for (const e of M.entities.values()) {
      if (e.type !== 'circle' || e.aux) continue;
      const o = S(M.pt(e.c));
      circlePath(o, Math.max(0.5, e.r * A.view.s));
      ctx.fillStyle = an && an.entDet.get(e.id) ? C.fillDef : C.fillFree;
      ctx.fill();
    }
  }

  function drawTraces(A) {
    if (!A.traces.size) return;
    ctx.save();
    ctx.strokeStyle = C.trace;
    ctx.lineWidth = 2.4;
    for (const pts of A.traces.values()) {
      if (pts.length < 2) continue;
      ctx.beginPath();
      pts.forEach((p, i) => {
        const q = S(p);
        if (i) ctx.lineTo(q.x, q.y);
        else ctx.moveTo(q.x, q.y);
      });
      ctx.stroke();
    }
    ctx.restore();
  }

  function pathEntity(M, e) {
    ctx.beginPath();
    if (e.type === 'line') {
      const a = S(M.pt(e.p1)), b = S(M.pt(e.p2));
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    } else {
      const o = S(M.pt(e.c));
      ctx.arc(o.x, o.y, Math.max(0.5, e.r * App().view.s), 0, G.TAU);
    }
  }

  function drawEntities(A, M, hi, clean, auxPass) {
    const an = A.A;
    for (const e of M.entities.values()) {
      if (e.axis || !!e.aux !== auxPass) continue;
      const key = 'e:' + e.id;
      const st = clean ? null : A.sel.has(key) ? 'sel' : A.hover === key || hi.has(e.id) ? 'hover' : null;
      const det = an ? an.entDet.get(e.id) : false;
      const col = st === 'sel' ? C.sel : st === 'hover' ? C.hover : badIds.has(e.id) ? C.danger : det ? C.ink : C.free;
      if (st) {
        ctx.setLineDash([]);
        ctx.strokeStyle = st === 'sel' ? C.selSoft : C.glow;
        ctx.lineWidth = 9;
        pathEntity(M, e);
        ctx.stroke();
      }
      ctx.strokeStyle = col;
      ctx.lineWidth = e.aux ? 1.4 : 2.2;
      ctx.setLineDash(e.aux ? [7, 5] : []);
      pathEntity(M, e);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  function drawPoints(A, M, hi, clean) {
    const an = A.A;
    for (const id of MG.Tools.visiblePointIds(M)) {
      const p = M.pt(id);
      if (!p) continue;
      const q = S(p);
      const key = 'p:' + id;
      const st = clean ? null : A.sel.has(key) ? 'sel' : A.hover === key || hi.has(id) ? 'hover' : null;
      if (p.origin) {
        const col = st === 'sel' ? C.sel : st === 'hover' ? C.hover : C.origin;
        if (st) dot(q, 10, st === 'sel' ? C.selSoft : C.glow);
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.7;
        circlePath(q, 5.5);
        ctx.stroke();
        dot(q, 1.9, col);
        continue;
      }
      const det = an ? an.pointDet.get(id) : false;
      const col = st === 'sel' ? C.sel : st === 'hover' ? C.hover : badIds.has(id) ? C.danger : det ? C.ink : C.free;
      if (st) dot(q, 9, st === 'sel' ? C.selSoft : C.glow);
      if (p.standalone) {
        dot(q, 4.6, C.paper);
        ctx.strokeStyle = col;
        ctx.lineWidth = 2;
        circlePath(q, 4.6);
        ctx.stroke();
        dot(q, 2, col);
      } else {
        dot(q, st ? 4.2 : 3.3, col);
      }
      if (p.trace && !clean) {
        ctx.strokeStyle = C.trace;
        ctx.lineWidth = 1.5;
        circlePath(q, 8);
        ctx.stroke();
      }
    }
  }

  /* ---------- dimensions ---------- */

  function dimText(M, c) {
    const v = c.driving ? c.value : M.dimValue(c);
    let s;
    if (c.kind === 'radius') s = 'R' + G.fmt(v);
    else if (c.kind === 'diameter') s = 'Ø' + G.fmt(v);
    else if (c.kind === 'angle') s = G.fmt(v, 1) + '°';
    else s = G.fmt(v);
    return c.driving ? s : '(' + s + ')';
  }
  R.dimText = dimText;

  function alignedDim(a, b, L) {
    const ab = G.sub(b, a), len = G.len(ab);
    if (len < 1) return L;
    const d = G.mul(ab, 1 / len), n = G.perp(d);
    const h = G.dot(G.sub(L, a), n), t = G.dot(G.sub(L, a), d);
    const sg = h >= 0 ? 1 : -1;
    const A2 = G.add(a, G.mul(n, h)), B2 = G.add(b, G.mul(n, h));
    if (Math.abs(h) > 4) {
      line(G.add(a, G.mul(n, sg * 3)), G.add(A2, G.mul(n, sg * 5)));
      line(G.add(b, G.mul(n, sg * 3)), G.add(B2, G.mul(n, sg * 5)));
    }
    if (len > 26) {
      line(G.add(A2, G.mul(d, Math.min(0, t))), G.add(A2, G.mul(d, Math.max(len, t))));
      arrow(A2, G.mul(d, -1), 8);
      arrow(B2, d, 8);
    } else {
      line(G.add(A2, G.mul(d, Math.min(-14, t))), G.add(A2, G.mul(d, Math.max(len + 14, t))));
      arrow(A2, d, 7);
      arrow(B2, G.mul(d, -1), 7);
    }
    return G.add(A2, G.mul(d, t));
  }

  function footExt(M, l, f) {
    const a = M.pt(l.p1), b = M.pt(l.p2);
    const t = G.project(f, a, b).t;
    if (t >= 0 && t <= 1) return;
    ctx.save();
    ctx.setLineDash([3, 4]);
    line(S(t < 0 ? a : b), S(f));
    ctx.restore();
  }

  function radialDim(M, c, L) {
    const e = M.ent(c.e);
    const o = S(M.pt(e.c)), r = e.r * App().view.s;
    let u = G.sub(L, o);
    const dl = G.len(u);
    u = dl > 1e-6 ? G.mul(u, 1 / dl) : { x: 1, y: 0 };
    const tip = G.add(o, G.mul(u, r));
    if (c.kind === 'radius') {
      line(o, dl > r ? L : tip);
      arrow(tip, u, 8);
    } else {
      const t2 = G.sub(o, G.mul(u, r));
      line(t2, dl > r ? L : tip);
      arrow(tip, u, 8);
      arrow(t2, G.mul(u, -1), 8);
    }
    dot(o, 1.8, ctx.fillStyle);
    return L;
  }

  function extRay(X, u, rho, pts) {
    const ts = pts.map((p) => G.dot(G.sub(p, X), u));
    const tmax = Math.max(ts[0], ts[1]), tmin = Math.min(ts[0], ts[1]);
    ctx.save();
    ctx.setLineDash([3, 4]);
    if (rho > tmax + 3) line(G.add(X, G.mul(u, Math.max(tmax, 0))), G.add(X, G.mul(u, rho + 6)));
    else if (rho < tmin - 3) line(G.add(X, G.mul(u, rho - 6)), G.add(X, G.mul(u, tmin)));
    ctx.restore();
  }

  function angleDim(M, c, L) {
    const l1 = M.ent(c.l1), l2 = M.ent(c.l2);
    const a1 = M.pt(l1.p1), b1 = M.pt(l1.p2), a2 = M.pt(l2.p1), b2 = M.pt(l2.p2);
    const Xw = G.intersect(a1, b1, a2, b2);
    if (!Xw) return L;
    const X = S(Xw);
    const u1w = G.norm(G.mul(G.sub(b1, a1), c.s1)), u2w = G.norm(G.mul(G.sub(b2, a2), c.s2));
    const u1 = { x: u1w.x, y: -u1w.y }, u2 = { x: u2w.x, y: -u2w.y };
    const rho = Math.max(18, G.dist(L, X));
    const f1 = Math.atan2(u1.y, u1.x), f2 = Math.atan2(u2.y, u2.x);
    const delta = G.wrapPi(f2 - f1);
    ctx.beginPath();
    ctx.arc(X.x, X.y, rho, f1, f1 + delta, delta < 0);
    ctx.stroke();
    const sg = delta >= 0 ? 1 : -1;
    const tan = (f) => ({ x: -Math.sin(f), y: Math.cos(f) });
    if (Math.abs(delta) * rho > 22) {
      arrow(G.add(X, G.mul(u1, rho)), G.mul(tan(f1), -sg), 7);
      arrow(G.add(X, G.mul(u2, rho)), G.mul(tan(f1 + delta), sg), 7);
    }
    extRay(X, u1, rho, [S(a1), S(b1)]);
    extRay(X, u2, rho, [S(a2), S(b2)]);
    // keep the label on the arc, inside the angle
    const fm = f1 + delta / 2;
    const ang = Math.atan2(L.y - X.y, L.x - X.x);
    const inside = Math.abs(G.wrapPi(ang - fm)) <= Math.abs(delta) / 2 + 0.02;
    return inside ? L : G.add(X, { x: Math.cos(fm) * rho, y: Math.sin(fm) * rho });
  }

  function drawDim(M, c, st) {
    const col = st === 'sel' ? C.sel : st === 'hover' || st === 'ghost' ? C.hover : c.driving ? C.dim : C.dimRef;
    ctx.save();
    ctx.strokeStyle = col;
    ctx.fillStyle = col;
    ctx.lineWidth = 1.1;
    ctx.setLineDash([]);
    const an = M.dimAnchor(c);
    let L = S({ x: an.x + c.off.x, y: an.y + c.off.y });
    switch (c.kind) {
      case 'dist': L = alignedDim(S(M.pt(c.a)), S(M.pt(c.b)), L); break;
      case 'pointLine': {
        const l = M.ent(c.l), p = M.pt(c.p);
        const f = G.project(p, M.pt(l.p1), M.pt(l.p2));
        footExt(M, l, f);
        L = alignedDim(S(p), S(f), L);
        break;
      }
      case 'lineLine': {
        const l1 = M.ent(c.l1), l2 = M.ent(c.l2);
        const m = G.mid(M.pt(l2.p1), M.pt(l2.p2));
        const f = G.project(m, M.pt(l1.p1), M.pt(l1.p2));
        footExt(M, l1, f);
        L = alignedDim(S(m), S(f), L);
        break;
      }
      case 'radius':
      case 'diameter': L = radialDim(M, c, L); break;
      case 'angle': L = angleDim(M, c, L); break;
    }
    const text = dimText(M, c);
    const bg = st === 'sel' ? C.sel : C.label;
    const fg = st === 'sel' ? C.paper : c.driving ? C.dimText : C.dimRef;
    const rect = pill(L.x, L.y, text, bg, fg, st === 'hover' || st === 'ghost' ? C.hover : null);
    ctx.restore();
    return rect;
  }
  R.drawDimGhost = function (c) {
    ctx.save();
    ctx.globalAlpha = 0.9;
    drawDim(App().M, c, 'ghost');
    ctx.restore();
  };

  /* ---------- relation badges ---------- */

  const ICON_OF = {
    horizontal: 'horizontal', vertical: 'vertical', parallel: 'parallel', perpendicular: 'perpendicular',
    equalLength: 'equal', equalRadius: 'equal', tangentLC: 'tangent', tangentCC: 'tangent',
    midpoint: 'midpoint', pointOnLine: 'onCurve', pointOnCircle: 'onCurve', fix: 'fix',
    collinear: 'collinear', coincident: 'coincident',
  };
  R.ICON_OF = ICON_OF;

  function badgeHosts(M) {
    const out = [];
    for (const c of M.constraints.values()) {
      const icon = ICON_OF[c.type];
      if (!icon) continue;
      const push = (host) => out.push({ cid: c.id, host, icon });
      switch (c.type) {
        case 'horizontal':
        case 'vertical': push(c.ent ? 'e:' + c.ent : 'pp:' + c.a + ':' + c.b); break;
        case 'parallel':
        case 'perpendicular':
        case 'collinear':
        case 'equalLength': push('e:' + c.l1); push('e:' + c.l2); break;
        case 'equalRadius': push('e:' + c.e1); push('e:' + c.e2); break;
        case 'tangentLC': push('tl:' + c.l + ':' + c.e); break;
        case 'tangentCC': push('tc:' + c.id); break;
        case 'fix': push(c.p ? 'p:' + c.p : 'e:' + c.e); break;
        default: push('p:' + c.p);
      }
    }
    return out;
  }

  /**
   * Coincidences that show their icon now, one per point: always those made on purpose, and
   * a corner that was simply drawn joined only while it is pointed at or selected.
   */
  function jointsShown(A, M) {
    const at = new Map();
    const put = (c) => { if (c && !at.has(c.p)) at.set(c.p, c.id); };
    for (const key of [A.hover, ...A.sel]) {
      const c = key && key[0] === 'k' ? M.con(key.slice(2)) : null;
      if (c && c.p && c.type !== 'dim') put(c.type === 'coincident' ? c : M.joint(c.p));
    }
    if (A.toolId === 'select' && !A.dragging) {
      A.selJoints().forEach(put);
      if (A.hover && A.hover[0] === 'p') put(M.joint(A.hover.slice(2)));
    }
    for (const p of M.points.values()) if (p.joined) put(M.joint(p.id));
    return at;
  }

  /** the corner next to a point that is clearest of the lines leaving it; up and to the right when it makes no difference */
  function clearCorner(M, id) {
    const q = S(M.pt(id));
    const rays = M.endsAt(id).filter((x) => x.e.type === 'line').map((x) => G.angle(G.sub(S(M.pt(x.e[x.k === 'p1' ? 'p2' : 'p1'])), q)));
    let best = null;
    [[1, -1], [-1, -1], [1, 1], [-1, 1]].forEach(([x, y], i) => {
      const a = Math.atan2(y, x);
      const room = Math.min(0.7, ...rays.map((r) => Math.abs(G.wrapPi(r - a)))) - i * 0.05;
      if (!best || room > best.room) best = { room, x: q.x + x * 14, y: q.y + y * 14 };
    });
    return best;
  }

  function hostFrame(M, host) {
    const V = App().view;
    const [kind, a, b] = host.split(':');
    if (kind === 'j') return { base: clearCorner(M, a), step: { x: 19, y: 0 } };
    if (kind === 'p') {
      const q = S(M.pt(a));
      return { base: { x: q.x + 14, y: q.y - 14 }, step: { x: 19, y: 0 } };
    }
    if (kind === 'pp') {
      const q = S(G.mid(M.pt(a), M.pt(b)));
      return { base: { x: q.x, y: q.y - 15 }, step: { x: 19, y: 0 } };
    }
    if (kind === 'e') {
      const e = M.ent(a);
      if (!e || e.axis) return null;
      if (e.type === 'circle') {
        const o = S(M.pt(e.c));
        return { base: { x: o.x, y: o.y - e.r * V.s - 15 }, step: { x: 19, y: 0 } };
      }
      const p = S(M.pt(e.p1)), q = S(M.pt(e.p2));
      const m = G.mid(p, q);
      let d = G.norm(G.sub(q, p));
      if (d.x < 0 || (d.x === 0 && d.y > 0)) d = G.mul(d, -1);
      const n = G.perp(d); // points up-ish on screen for left→right lines
      const nn = n.y > 0 ? G.mul(n, -1) : n;
      return { base: G.add(m, G.mul(nn, 15)), step: G.mul(d, 19) };
    }
    if (kind === 'tl') {
      const l = M.ent(a), e = M.ent(b);
      const o = M.pt(e.c);
      const f = G.project(o, M.pt(l.p1), M.pt(l.p2));
      const q = S(f), oq = S(o);
      const out = G.norm(G.sub(q, oq));
      return { base: G.add(q, G.mul(out, 14)), step: { x: 19, y: 0 } };
    }
    if (kind === 'tc') {
      const c = M.con(a);
      const e1 = M.ent(c.e1), e2 = M.ent(c.e2);
      const o1 = M.pt(e1.c), o2 = M.pt(e2.c);
      let pt;
      if (c.mode === 'ext' || e1.r >= e2.r) pt = G.add(o1, G.mul(G.norm(G.sub(o2, o1)), e1.r));
      else pt = G.add(o2, G.mul(G.norm(G.sub(o1, o2)), e2.r));
      const q = S(pt);
      return { base: { x: q.x + 13, y: q.y - 13 }, step: { x: 19, y: 0 } };
    }
    return null;
  }

  function drawBadge(x, y, icon, state) {
    const s = 18;
    rrect(x - s / 2, y - s / 2, s, s, 5.5);
    const filled = state === 'sel' || state === 'hover' || state === 'snap';
    ctx.fillStyle = state === 'sel' ? C.sel : state === 'hover' ? C.hover : state === 'snap' ? C.tag : C.badge;
    ctx.fill();
    if (!filled) {
      ctx.strokeStyle = C.badgeLine;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.save();
    ctx.translate(x - 7, y - 7);
    ctx.scale(14 / 24, 14 / 24);
    ctx.lineWidth = 2.3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = filled ? (state === 'snap' ? C.tagText : C.paper) : C.badgeInk;
    ctx.stroke(MG.Icons.path2d(icon));
    ctx.restore();
  }
  R.drawBadge = drawBadge;

  function drawBadges(A, M) {
    const groups = new Map();
    for (const b of badgeHosts(M)) {
      if (!groups.has(b.host)) groups.set(b.host, []);
      groups.get(b.host).push(b);
    }
    for (const [pid, cid] of jointsShown(A, M)) {
      const b = { cid, icon: 'coincident' }, row = groups.get('p:' + pid);
      if (row) row.push(b);
      else groups.set('j:' + pid, [b]);
    }
    for (const [host, list] of groups) {
      const fr = hostFrame(M, host);
      if (!fr) continue;
      list.forEach((b, i) => {
        const k = i - (list.length - 1) / 2;
        const x = fr.base.x + fr.step.x * (host[0] === 'e' ? k : i);
        const y = fr.base.y + fr.step.y * (host[0] === 'e' ? k : i);
        const key = 'k:' + b.cid;
        drawBadge(x, y, b.icon, A.sel.has(key) ? 'sel' : A.hover === key ? 'hover' : null);
        R.hits.badges.push({ cid: b.cid, x, y, host });
      });
    }
  }

  /* ---------- overlays ---------- */

  function drawMotion(A, M) {
    if (!A.prefs.motion || !A.hover || A.hover[0] !== 'p' || A.dragging || A.toolId !== 'select') return;
    const id = A.hover.slice(2);
    const an = A.A;
    if (!an || an.pointDet.get(id) || !M.pt(id)) return;
    const mo = MG.Solver.motionOf(an, id);
    if (mo.kind === 'fixed') return;
    const q = S(M.pt(id));
    const dirs = mo.kind === 'free' ? [[1, 0], [-1, 0], [0, 1], [0, -1]] : [[mo.dir.x, -mo.dir.y], [-mo.dir.x, mo.dir.y]];
    ctx.save();
    ctx.strokeStyle = C.free;
    ctx.fillStyle = C.free;
    ctx.lineWidth = 1.7;
    ctx.globalAlpha = 0.85;
    for (const [dx, dy] of dirs) {
      const d = { x: dx, y: dy };
      line(G.add(q, G.mul(d, 11)), G.add(q, G.mul(d, 24)));
      arrow(G.add(q, G.mul(d, 30)), d, 7);
    }
    ctx.restore();
  }

  function drawSnap(A, M) {
    const sv = A.snapVis;
    if (!sv) return;
    const q = S(sv.w);
    ctx.save();
    for (const g of sv.guides || []) {
      const p = M.pt(g.from);
      if (!p) continue;
      ctx.strokeStyle = C.guide;
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 4]);
      line(S(p), q);
    }
    ctx.setLineDash([]);
    if (sv.snap) {
      ctx.strokeStyle = C.sel;
      ctx.lineWidth = 1.8;
      circlePath(q, 7.5);
      ctx.stroke();
    }
    ctx.restore();
    (sv.badges || []).forEach((b, i) => drawBadge(q.x + 18 + i * 21, q.y + 18, b, 'snap'));
  }

  function drawBox(A) {
    const b = A.boxVis;
    if (!b) return;
    const x = Math.min(b.a.x, b.b.x), y = Math.min(b.a.y, b.b.y);
    const w = Math.abs(b.b.x - b.a.x), h = Math.abs(b.b.y - b.a.y);
    ctx.save();
    ctx.fillStyle = C.selSoft;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = C.sel;
    ctx.lineWidth = 1;
    ctx.setLineDash(b.b.x < b.a.x ? [5, 4] : []);
    ctx.strokeRect(x + 0.5, y + 0.5, w, h);
    ctx.restore();
  }

  /* ---------- preview helpers for tools (world coordinates) ---------- */
  R.prev = {
    line(a, b, dash) {
      ctx.save();
      ctx.strokeStyle = C.sel;
      ctx.lineWidth = 2;
      ctx.setLineDash(dash ? [6, 5] : []);
      line(S(a), S(b));
      ctx.restore();
    },
    circle(o, r, dash) {
      ctx.save();
      ctx.strokeStyle = C.sel;
      ctx.lineWidth = dash ? 1.3 : 2;
      ctx.setLineDash(dash ? [6, 5] : []);
      circlePath(S(o), Math.max(0.5, r * App().view.s));
      ctx.stroke();
      ctx.restore();
    },
    poly(pts, closed) {
      if (pts.length < 2) return;
      ctx.save();
      ctx.strokeStyle = C.sel;
      ctx.lineWidth = 2;
      ctx.beginPath();
      pts.forEach((p, i) => {
        const q = S(p);
        if (i) ctx.lineTo(q.x, q.y);
        else ctx.moveTo(q.x, q.y);
      });
      if (closed) ctx.closePath();
      ctx.fillStyle = C.selSoft;
      if (closed) ctx.fill();
      ctx.stroke();
      ctx.restore();
    },
    dot(p) {
      dot(S(p), 3.6, C.sel);
    },
    /** dark measuring tag beside the cursor */
    tag(at, parts) {
      const text = parts.filter(Boolean).join('   ');
      if (!text) return;
      const q = S(at);
      ctx.save();
      ctx.font = font(600, 12.5);
      ctx.direction = 'ltr';
      const w = ctx.measureText(text).width + 16;
      const x = Math.min(q.x + 16, App().view.W - w - 6), y = q.y - 34;
      rrect(x, y, w, 22, 7);
      ctx.fillStyle = C.tag;
      ctx.fill();
      ctx.fillStyle = C.tagText;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, x + 8, y + 11.5);
      ctx.restore();
    },
  };

  /* ---------- export ---------- */
  R.exportPNG = function () {
    const V = App().view;
    const { x0, y0, x1, y1 } = R.bounds(true);
    const pad = 48;
    let s = V.s;
    const bw = Math.max(x1 - x0, 30 / s), bh = Math.max(y1 - y0, 30 / s);
    s = Math.min(s, 3000 / bw, 3000 / bh);
    const W = Math.ceil(bw * s + pad * 2), H = Math.ceil(bh * s + pad * 2);
    const scale = 2;
    const off = document.createElement('canvas');
    off.width = W * scale;
    off.height = H * scale;
    const saved = { ctx, view: Object.assign({}, V), hits: R.hits };
    ctx = off.getContext('2d');
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    Object.assign(V, { W, H, s, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 });
    try { drawScene(true); } finally {
      ctx = saved.ctx;
      Object.assign(V, saved.view);
      R.hits = saved.hits;
    }
    return new Promise((res) => off.toBlob(res, 'image/png'));
  };

  MG.Render = R;
})();
