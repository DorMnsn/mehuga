/* מחוגה — canvas rendering: paper, coloured shapes, measurements, stickers, trails and previews.
 * It draws the sketch being worked on, and any other scene (see R.paint) for cards and pages. */
(function () {
  'use strict';
  const MG = (globalThis.MG = globalThis.MG || {});
  const G = MG.G;
  const R = { C: { fill: [], pen: [], rain: [] }, hits: { dims: new Map(), badges: [] } };
  const C = R.C;
  let scene = null;                        // set while another scene than the app's is drawn
  const App = () => scene || MG.App;
  let cv = null, ctx = null, dpr = 1, K = 1; // K: everything thinner and smaller in little pictures
  let badIds = new Set();

  const STACK = 'Rubik, "Segoe UI", system-ui, -apple-system, "Noto Sans Hebrew", Arial, sans-serif';
  const font = (w, px) => `${w} ${px}px ${STACK}`;
  R.font = font;

  const VARS = {
    paper: '--cv-paper', dot: '--cv-dot', dotMajor: '--cv-dot-major', axis: '--cv-axis',
    ink: '--cv-ink', free: '--cv-free', sel: '--cv-sel', hover: '--cv-hover', glow: '--cv-glow', danger: '--cv-danger',
    sun: '--cv-sun', sunInk: '--cv-sun-ink', label: '--cv-label', labelLine: '--cv-label-line', muted: '--cv-muted',
    guide: '--cv-guide', tag: '--cv-tag', tagText: '--cv-tag-text', onSel: '--cv-on-sel', blend: '--cv-blend',
  };
  const COLORS = 8, HUES = 48, HUE_LEN = 30; // a trail goes once through the rainbow in HUES × HUE_LEN pixels
  /** the order in which new shapes get their colours */
  R.ORDER = [5, 0, 2, 6, 4, 1, 3, 7];
  /** stickers that belong together share a colour; the first group is yellow */
  const GROUPS = [0, 6, 3, 7, 5, 1, 4, 2];

  R.readColors = function () {
    const cs = getComputedStyle(document.documentElement);
    const get = (v) => cs.getPropertyValue(v).trim();
    for (const k in VARS) C[k] = get(VARS[k]) || '#888';
    for (let i = 0; i < COLORS; i++) { C.fill[i] = get('--p' + i) || '#ccc'; C.pen[i] = get('--k' + i) || '#666'; }
    const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const wheel = [2, 1, 0, 7, 6, 5, 4, 3].map((i) => rgb(C.pen[i]));
    for (let i = 0; i < HUES; i++) {
      const u = (i / HUES) * wheel.length, a = wheel[Math.floor(u)], b = wheel[(Math.floor(u) + 1) % wheel.length], f = u % 1;
      C.rain[i] = `rgb(${a.map((v, j) => Math.round(v + (b[j] - v) * f)).join(',')})`;
    }
  };

  R.init = function (canvas) {
    cv = canvas;
    ctx = cv.getContext('2d');
    R.readColors();
    R.resize();
  };

  R.resize = function () {
    const r = cv.getBoundingClientRect();
    const V = MG.App.view;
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
  R.gridStep = () => niceStep(18 / App().view.s);

  /** the box around the drawing (and the origin, where there are axes), with or without its measurements and trails */
  R.bounds = function (labels) {
    const A = App(), M = A.M;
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
        if (c.type !== 'dim' || c.quiet) continue;
        const a = M.dimAnchor(c);
        grow(a.x + c.off.x, a.y + c.off.y);
      }
      for (const tr of A.traces.values()) for (const p of tr) grow(p.x, p.y);
      if (A.mirror) { const r = Math.hypot(Math.max(-x0, x1), Math.max(-y0, y1)); grow(-r, -r); grow(r, r); }
    }
    return isFinite(x0) ? { x0, y0, x1, y1 } : { x0: 0, y0: 0, x1: 0, y1: 0 };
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
    ctx.arc(q.x, q.y, Math.max(0, r), 0, G.TAU);
  }
  function dot(q, r, col) {
    circlePath(q, r);
    ctx.fillStyle = col;
    ctx.fill();
  }
  function chevron(tip, dir, size) {
    const n = { x: -dir.y, y: dir.x }, b = G.sub(tip, G.mul(dir, size));
    ctx.beginPath();
    ctx.moveTo(b.x + n.x * size, b.y + n.y * size);
    ctx.lineTo(tip.x, tip.y);
    ctx.lineTo(b.x - n.x * size, b.y - n.y * size);
    ctx.stroke();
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
  /** a number in a round label; returns its rectangle */
  function pill(x, y, text, bg, fg, border) {
    ctx.font = font(600, 14 * K);
    ctx.direction = 'ltr';
    const h = 25 * K, w = Math.max(h, Math.ceil(ctx.measureText(text).width) + 17 * K);
    const rx = x - w / 2, ry = y - h / 2;
    rrect(rx, ry, w, h, h / 2);
    ctx.fillStyle = bg;
    ctx.fill();
    if (border) { ctx.strokeStyle = border; ctx.lineWidth = 1.6 * K; ctx.stroke(); }
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + K);
    return { x: rx, y: ry, w, h };
  }
  /** grows past its size and settles: 0 → 1 */
  const spring = (t) => { t = Math.max(0, Math.min(1, t)) - 1; return 1 + t * t * (2.7 * t + 1.7); };

  /* ---------- scene ---------- */
  R.draw = function () {
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawScene(false);
  };

  /**
   * Another scene, for a card or a page: {M, view, traces, travel, size, k, mirror}.
   * size: how many units fit in the shorter side of the canvas.
   */
  R.scene = function (M, view, extra) {
    return Object.assign({
      M, view: { cx: view[0], cy: view[1], s: 1, W: 0, H: 0 }, size: view[2], A: null, sel: new Set(), hover: null,
      prefs: {}, traces: new Map(), travel: new Map(), bare: true, k: 1,
    }, extra);
  };
  R.measure = function (canvas, sc) {
    const V = sc.view;
    V.W = canvas.clientWidth || canvas.width;
    V.H = canvas.clientHeight || canvas.height;
    if (sc.size) V.s = Math.min(V.W, V.H) / sc.size;
  };
  /** choose the view of a scene so that all of it is seen */
  R.fitScene = function (canvas, sc, pad) {
    sc.size = 0;
    sc.clampZoom = MG.App.clampZoom;
    R.measure(canvas, sc);
    scene = sc;
    try { R.fit(pad); } finally { scene = null; }
  };
  R.paint = function (canvas, sc) {
    const V = sc.view, d = Math.min(window.devicePixelRatio || 1, 2), keep = { ctx, hits: R.hits, K };
    R.measure(canvas, sc);
    const w = Math.round(V.W * d), h = Math.round(V.H * d);
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    ctx = canvas.getContext('2d');
    scene = sc;
    K = sc.k || 1;
    try {
      ctx.setTransform(d, 0, 0, d, 0, 0);
      ctx.clearRect(0, 0, V.W, V.H);
      drawScene(true);
    } finally { ctx = keep.ctx; K = keep.K; R.hits = keep.hits; scene = null; }
  };

  function drawScene(clean) {
    const A = App(), M = A.M, V = A.view;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (!A.bare) {
      ctx.fillStyle = C.paper;
      ctx.fillRect(0, 0, V.W, V.H);
      if (A.prefs.grid && !clean) drawGrid(V);
      if (!clean && !M.isPlain) drawAxes(A, V);
    }
    if (A.props && MG.Props) MG.Props.draw(ctx, A.props, { S, s: V.s, M, V, C, K });
    const restore = applyTween(A, M);
    badIds = new Set();
    if (A.A && A.A.bad.size) {
      for (const cid of A.A.bad) { const c = M.con(cid); if (c) for (const id of M.involved(c)) badIds.add(id); }
    }
    const hi = clean ? new Set() : highlightSet(A, M);
    const more = mirrored(A.mirror), rays = tracePaths(A);
    if (A.mirror && !A.bare && !clean) drawMirrors(A.mirror);
    drawFills(A, M, clean, more);
    drawTraces(rays, more);
    for (const c of more) { ctx.save(); place(c); drawEntities(A, M, new Set(), true, false); ctx.restore(); }
    drawEntities(A, M, hi, clean, true);
    drawEntities(A, M, hi, clean, false);
    if (A.stars) drawStars(A);
    const marks = squareMarks(A, M, clean);
    const dims = drawDims(A, M, clean);
    drawPoints(A, M, hi, clean);
    drawLabels(M);
    const letters = A.lesson ? drawLetters(M, A.lesson.ids) : [];
    if (scene) scene.labels = [...dims.values(), ...letters];
    if (!clean) {
      R.hits.dims = dims;
      R.hits.badges = [];
      if (A.prefs.relations) drawBadges(A, M, marks);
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
    for (const id of A.focus || []) hi.add(id);
    return hi;
  }

  /** dotted paper */
  function drawGrid(V) {
    const step = niceStep(18 / V.s);
    const lead = Math.round(step / Math.pow(10, Math.floor(Math.log10(step) + 1e-9)));
    const ratio = lead === 5 ? 2 : 5;
    const w0 = R.toW({ x: 0, y: V.H }), w1 = R.toW({ x: V.W, y: 0 });
    const i0 = Math.ceil(w0.x / step), i1 = Math.floor(w1.x / step), j0 = Math.ceil(w0.y / step), j1 = Math.floor(w1.y / step);
    for (const big of [false, true]) {
      const r = big ? 1.7 : 1.05;
      ctx.beginPath();
      for (let i = i0; i <= i1; i++) {
        const x = V.W / 2 + (i * step - V.cx) * V.s;
        for (let j = j0; j <= j1; j++) {
          if ((i % ratio === 0 && j % ratio === 0) !== big) continue;
          const y = V.H / 2 - (j * step - V.cy) * V.s;
          ctx.rect(x - r, y - r, 2 * r, 2 * r);
        }
      }
      ctx.fillStyle = big ? C.dotMajor : C.dot;
      ctx.fill();
    }
  }

  function drawAxes(A, V) {
    const o = S({ x: 0, y: 0 });
    const st = (k) => (A.sel.has(k) ? 2 : A.hover === k ? 1 : 0);
    const sx = st('e:AX'), sy = st('e:AY');
    const xx = Math.round(o.x) + 0.5, yy = Math.round(o.y) + 0.5;
    ctx.save();
    ctx.lineWidth = sx ? 3 : 1.4;
    ctx.strokeStyle = sx === 2 ? C.sel : sx ? C.hover : C.axis;
    line({ x: 0, y: yy }, { x: V.W, y: yy });
    ctx.lineWidth = sy ? 3 : 1.4;
    ctx.strokeStyle = sy === 2 ? C.sel : sy ? C.hover : C.axis;
    line({ x: xx, y: 0 }, { x: xx, y: V.H });
    ctx.fillStyle = C.muted;
    ctx.font = font(600, 13);
    ctx.direction = 'ltr';
    ctx.textBaseline = 'alphabetic';
    if (yy > 14 && yy < V.H - 4) { ctx.textAlign = 'right'; ctx.fillText('x', V.W - 10, yy - 7); }
    if (xx > 4 && xx < V.W - 14) { ctx.textAlign = 'left'; ctx.fillText('y', xx + 7, 17); }
    ctx.restore();
  }

  /* ---------- mirrors ---------- */

  /**
   * A kaleidoscope of n parts around the origin: what to do with the drawing to get each
   * of the others. a: turn by this angle, f: after flipping over the x axis.
   */
  function mirrored(n) {
    if (!n || n < 2) return [];
    if (n === 2) return [{ a: Math.PI, f: true }]; // left and right, like a butterfly
    const out = [], th = G.TAU / n;
    for (let k = 1; k < n; k++) out.push(n % 2 === 0 && k % 2 ? { a: (k + 1) * th, f: true } : { a: k * th, f: false });
    return out;
  }
  function place(c) {
    const o = S({ x: 0, y: 0 });
    ctx.translate(o.x, o.y);
    ctx.rotate(-c.a);
    if (c.f) ctx.scale(1, -1);
    ctx.translate(-o.x, -o.y);
  }
  function drawMirrors(n) {
    const V = App().view, o = S({ x: 0, y: 0 }), far = V.W + V.H;
    ctx.save();
    ctx.strokeStyle = C.guide;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([2, 7]);
    for (let k = 0; k < n; k++) {
      const a = n === 2 ? Math.PI / 2 + k * Math.PI : (k * G.TAU) / n;
      line(o, { x: o.x + far * Math.cos(a), y: o.y - far * Math.sin(a) });
    }
    ctx.restore();
  }

  /* ---------- shapes ---------- */

  function drawFills(A, M, clean, more) {
    const loops = M.loops(), now = performance.now(), shapes = [];
    A.loops = loops;
    const pop = (id, set) => {
      const t0 = A.pops && A.pops.get(id);
      if (t0 == null) return 1;
      const t = (now - t0) / 380;
      if (t >= 1) { A.pops.delete(id); return 1; }
      A.requestRender();
      return 0.6 + 0.4 * spring(t) + (set || 0);
    };
    for (const lp of loops) {
      const col = M.regionColor(lp), key = 'loop:' + lp.edges[0], P = lp.pts.map((id) => M.pt(id));
      const pts = P.map(S), k = pop(lp.edges[0]);
      if (k !== 1) {
        const m = { x: pts.reduce((t, q) => t + q.x, 0) / pts.length, y: pts.reduce((t, q) => t + q.y, 0) / pts.length };
        pts.forEach((q, i) => { pts[i] = G.lerp(m, q, k); });
      }
      const path = new Path2D();
      pts.forEach((q, i) => (i ? path.lineTo(q.x, q.y) : path.moveTo(q.x, q.y)));
      path.closePath();
      shapes.push({
        path, col: col == null ? 5 : col, on: !clean && A.hover === key, area: Math.abs(G.polygonArea(P)),
        rim: P.concat(P.map((p, i) => G.mid(p, P[(i + 1) % P.length]))),
        holds: (q) => G.pointInPolygon(q, P) || P.some((p, i) => G.distToSeg(q, p, P[(i + 1) % P.length]) < 1e-6 * (1 + Math.abs(q.x) + Math.abs(q.y))),
      });
    }
    for (const e of M.entities.values()) {
      if (e.type !== 'circle' || e.aux) continue;
      const c = M.pt(e.c), o = S(c), path = new Path2D();
      path.arc(o.x, o.y, Math.max(0.5, e.r * A.view.s * pop(e.id)), 0, G.TAU);
      shapes.push({
        path, col: e.col == null ? 5 : e.col, on: !clean && A.hover === 'disc:' + e.id, area: Math.PI * e.r * e.r,
        rim: Array.from({ length: 12 }, (_, i) => ({ x: c.x + e.r * Math.cos((i * G.TAU) / 12), y: c.y + e.r * Math.sin((i * G.TAU) / 12) })),
        holds: (q) => G.dist(q, c) <= e.r * (1 + 1e-6),
      });
    }
    // where shapes overlap their colours mix, like transparent paper; one that lies inside another keeps its own
    shapes.sort((a, b) => b.area - a.area);
    shapes.forEach((s, i) => { s.inside = shapes.some((big, j) => j < i && big.col >= 0 && big.area > s.area * 1.0001 && s.rim.every(big.holds)); });
    ctx.save();
    ctx.globalCompositeOperation = C.blend;
    for (const c of [null, ...more]) {
      if (c) { ctx.save(); place(c); }
      for (const s of shapes) {
        if (s.inside) {
          ctx.globalCompositeOperation = 'source-over';
          ctx.fillStyle = C.paper;
          ctx.fill(s.path);
          ctx.globalCompositeOperation = C.blend;
        }
        if (s.col >= 0) { ctx.fillStyle = C.fill[s.col]; ctx.fill(s.path); }
      }
      if (c) ctx.restore();
    }
    for (const s of shapes) if (s.on) { ctx.fillStyle = A.toolId === 'paint' && A.brush >= 0 ? C.fill[A.brush] : C.glow; ctx.fill(s.path); }
    ctx.restore();
  }

  /** the trails, cut into pieces by colour: they go through the rainbow along their length */
  function tracePaths(A) {
    const out = [];
    let n = 0;
    for (const pts of A.traces.values()) {
      const shift = (n++) * 19, by = new Array(HUES);
      let cur = -1, path = null;
      for (let i = 1; i < pts.length; i++) {
        const h = (Math.floor((pts[i].d || 0) / HUE_LEN) + shift) % HUES;
        if (h !== cur) {
          path = by[h] || (by[h] = new Path2D());
          const q = S(pts[i - 1]);
          path.moveTo(q.x, q.y);
          cur = h;
        }
        const q = S(pts[i]);
        path.lineTo(q.x, q.y);
      }
      out.push(by);
    }
    return out;
  }
  function drawTraces(rays, more) {
    if (!rays.length) return;
    ctx.save();
    ctx.lineWidth = 3.6 * K;
    for (const c of [...more, null]) {
      if (c) { ctx.save(); place(c); }
      for (const by of rays) by.forEach((path, h) => { ctx.strokeStyle = C.rain[h]; ctx.stroke(path); });
      if (c) ctx.restore();
    }
    ctx.restore();
  }
  const trailColor = (A, id) => {
    const tr = A.traces.get(id), i = [...A.traces.keys()].indexOf(id);
    return C.rain[(tr && tr.length ? Math.floor((tr[tr.length - 1].d || 0) / HUE_LEN) + Math.max(0, i) * 19 : 0) % HUES];
  };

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

  /** two rails and rungs */
  function drawLadder(a, b, col) {
    const len = G.dist(a, b), u = G.norm(G.sub(b, a)), n = G.mul(G.perp(u), 6.5 * K), gap = 15 * K;
    ctx.strokeStyle = col;
    ctx.lineWidth = 3 * K;
    line(G.add(a, n), G.add(b, n));
    line(G.sub(a, n), G.sub(b, n));
    ctx.lineWidth = 2.4 * K;
    const k = Math.max(1, Math.round(len / gap));
    for (let i = 1; i < k; i++) { const q = G.lerp(a, b, i / k); line(G.add(q, n), G.sub(q, n)); }
  }

  function drawEntities(A, M, hi, clean, auxPass) {
    for (const e of M.entities.values()) {
      if (e.axis || !!e.aux !== auxPass) continue;
      const key = 'e:' + e.id;
      const st = clean ? null : A.sel.has(key) ? 'sel' : A.hover === key || hi.has(e.id) ? 'hover' : null;
      const plain = badIds.has(e.id) ? C.danger : e.ink != null ? C.pen[e.ink] : C.ink;
      const col = st === 'sel' ? C.sel : plain;
      ctx.setLineDash([]);
      if (st) {
        const lit = A.focus && A.focus.has(e.id); // what an explanation speaks of is lit more than what is pointed at
        ctx.strokeStyle = lit ? C.hover : C.glow;
        ctx.globalAlpha = lit ? 0.55 : 1;
        ctx.lineWidth = 15;
        pathEntity(M, e);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      if (e.look === 'ladder' && e.type === 'line') { drawLadder(S(M.pt(e.p1)), S(M.pt(e.p2)), col); continue; }
      ctx.strokeStyle = col;
      if (e.look === 'rod') {
        ctx.lineWidth = 8 * K;
        pathEntity(M, e);
        ctx.stroke();
        ctx.strokeStyle = e.ink != null && st !== 'sel' ? C.pen[e.ink] : C.paper;
        ctx.lineWidth = 3 * K;
        pathEntity(M, e);
        ctx.stroke();
        continue;
      }
      ctx.lineWidth = (e.aux ? 2 : 3.2) * K;
      if (e.aux) { ctx.globalAlpha = st ? 1 : 0.6; ctx.setLineDash([7 * K, 7 * K]); }
      pathEntity(M, e);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.setLineDash([]);
  }

  /** a push pin seen from above */
  function tack(q, r, col) {
    dot(q, r + 2 * K, C.paper);
    dot(q, r, col);
    ctx.save();
    ctx.globalAlpha = 0.55;
    dot({ x: q.x - r * 0.3, y: q.y - r * 0.32 }, r * 0.34, C.onSel);
    ctx.restore();
  }

  function drawPoints(A, M, hi, clean) {
    const an = A.A, touch = A.lastPointerType === 'touch', pinned = new Set(), rods = new Map();
    for (const c of M.constraints.values()) if (c.type === 'fix' && c.p) pinned.add(c.p);
    for (const e of M.entities.values()) if (!e.axis) for (const p of M.entityPoints(e)) rods.set(p, (rods.get(p) !== false) && e.look === 'rod');
    for (const id of MG.Tools.visiblePointIds(M)) {
      const p = M.pt(id);
      if (!p || p.plain || (A.dots === false && !p.trace)) continue;
      const q = S(p), key = 'p:' + id;
      const st = clean ? null : A.sel.has(key) ? 'sel' : A.hover === key || hi.has(id) ? 'hover' : null;
      if (st) dot(q, 17, C.glow);
      if (p.origin && !rods.has('O') && !p.standalone) {
        if (A.bare || clean) continue;
        ctx.strokeStyle = st === 'sel' ? C.sel : st ? C.hover : C.axis;
        ctx.lineWidth = 2;
        dot(q, 4.5, C.paper);
        circlePath(q, 4.5);
        ctx.stroke();
        continue;
      }
      const det = p.fixed || (an ? an.pointDet.get(id) : false), bad = badIds.has(id);
      if (pinned.has(id)) { tack(q, 7 * K, st === 'sel' ? C.ink : C.sel); continue; }
      if (p.trace && !clean) {
        dot(q, 12, C.paper);
        ctx.strokeStyle = trailColor(A, id);
        ctx.lineWidth = 3;
        circlePath(q, 11);
        ctx.stroke();
      }
      const col = st === 'sel' ? C.sel : bad ? C.danger : p.trace && clean ? trailColor(A, id) : det ? C.ink : C.free;
      const small = rods.get(id) && !p.trace && !p.label;
      const r = (det && !p.standalone ? 4.4 : small ? 4.6 : touch ? 8 : 6.6) * K + (st === 'hover' ? 1.5 : 0);
      dot(q, r + (det && !small ? 1.4 : 2.2) * K, C.paper);
      dot(q, r, col);
    }
  }

  /** names that some sketches give to their points */
  function drawLabels(M) {
    ctx.save();
    ctx.font = font(600, 14 * K);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (const p of M.points.values()) {
      if (!p.label || p.hidden) continue;
      const q = S(p);
      ctx.direction = 'rtl';
      ctx.strokeStyle = C.paper;
      ctx.lineWidth = 5 * K;
      ctx.strokeText(p.label, q.x, q.y + 23 * K);
      ctx.fillStyle = C.ink;
      ctx.fillText(p.label, q.x, q.y + 23 * K);
    }
    ctx.restore();
  }

  /** the letters that a question gives to its points: {A: point id, …} */
  function drawLetters(M, ids) {
    const out = [];
    ctx.save();
    ctx.font = font(600, 17 * K);
    ctx.direction = 'ltr';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (const n in ids) {
      const p = n.length === 1 && n >= 'A' && n <= 'Z' ? M.pt(ids[n]) : null;
      if (!p) continue;
      const q = S(p), a = MG.Lessons.openWay(M, p, 2 / App().view.s), x = q.x + 18 * K * Math.cos(a), y = q.y - 18 * K * Math.sin(a) + K;
      ctx.strokeStyle = C.paper;
      ctx.lineWidth = 5 * K;
      ctx.strokeText(n, x, y);
      ctx.fillStyle = C.ink;
      ctx.fillText(n, x, y);
      out.push({ x: x - 6 * K, y: y - 7 * K, w: 12 * K, h: 14 * K, letter: n });
    }
    ctx.restore();
    return out;
  }

  /* ---------- stars to collect ---------- */

  function starPath(q, r, turn) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5 + (turn || 0), k = i % 2 ? r * 0.5 : r;
      const x = q.x + k * Math.cos(a), y = q.y + k * Math.sin(a);
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.closePath();
  }
  function drawStars(A) {
    const now = performance.now();
    ctx.save();
    ctx.lineJoin = 'round';
    for (const st of A.stars) {
      const q = S(st), t = st.t0 ? (now - st.t0) / 420 : 1;
      if (t < 1 && A.requestRender) A.requestRender();
      // a collected star with a point on it is bigger, so that its colour shows around the point
      const big = st.on && [...A.M.points.values()].some((p) => G.dist(p, st) * A.view.s < 6) ? 1.4 : 1;
      const r = 16 * K * big * (st.on ? (t < 1 ? 0.6 + 0.4 * spring(t) + 0.35 * Math.sin(Math.PI * t) : 1) : 1);
      starPath(q, r);
      ctx.fillStyle = st.on ? C.sun : C.paper;
      ctx.strokeStyle = st.on ? C.sunInk : C.muted;
      ctx.lineWidth = 2.6 * K;
      ctx.fill();
      ctx.stroke();
      if (!st.on) dot(q, 2.2 * K, C.muted);
    }
    ctx.restore();
  }

  /* ---------- measurements ---------- */

  /** is this the number that the open question asks for? */
  R.asked = (c) => { const q = App().lesson; return !!q && !q.done && !!q.ids && q.ids.x === c.id; };

  function dimText(M, c) {
    if (R.asked(c)) return '?';
    const v = c.driving ? c.value : M.dimValue(c);
    if (c.kind === 'radius') return 'R ' + G.fmt(v);
    if (c.kind === 'diameter') return 'Ø ' + G.fmt(v);
    if (c.kind === 'angle') return G.fmt(v, 1) + '°';
    return G.fmt(v);
  }
  R.dimText = dimText;

  /** a little square in a right angle at q, between the directions u and v */
  function square(q, u, v, k, fill) {
    const a = G.add(q, G.mul(u, k)), b = G.add(q, G.mul(v, k)), c = G.add(a, G.mul(v, k));
    ctx.beginPath();
    ctx.moveTo(q.x, q.y);
    for (const p of [a, c, b]) ctx.lineTo(p.x, p.y);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(c.x, c.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }

  /** from a label that was moved far away, a dotted line to the thing it measures */
  function leader(L, q) {
    const d = G.dist(L, q);
    if (d < 46 * K) return;
    ctx.save();
    ctx.setLineDash([1.5, 5]);
    ctx.lineWidth = 1.6 * K;
    line(L, G.lerp(L, q, Math.max(0, 1 - 8 / d)));
    ctx.restore();
  }
  const nearest = (L, a, b) => { const t = Math.max(0, Math.min(1, G.project(L, a, b).t)); return G.lerp(a, b, t); };
  function dashed(a, b) {
    ctx.save();
    ctx.setLineDash([6 * K, 6 * K]);
    line(a, b);
    ctx.restore();
  }
  /** a distance to a line: the height itself, with its right angle; the line is extended when the foot falls outside */
  function height(M, from, l, L) {
    const p = M.pt(l.p1), q = M.pt(l.p2), f = G.project(from, p, q), a = S(from), b = S(f), d = G.dist(a, b);
    if (!l.axis && (f.t < 0 || f.t > 1)) dashed(S(f.t < 0 ? p : q), b);
    dashed(a, b);
    if (d > 20) {
      const u = G.mul(G.sub(a, b), 1 / d), w = G.norm(G.sub(S(f.t > 0.5 ? p : q), b));
      square(b, u, w, 9 * K);
    }
    leader(L, nearest(L, a, b));
  }

  /** a length over several segments: a line next to them, from end to end */
  function span(a, b, L) {
    const w = G.sub(L, G.project(L, a, b)), d = G.len(w), n = d > 1e-6 ? G.mul(w, 1 / d) : { x: 0, y: 1 }, p = G.add(a, w), q = G.add(b, w);
    line(p, q);
    for (const x of [p, q]) line(G.sub(x, G.mul(n, 6 * K)), G.add(x, G.mul(n, 6 * K)));
  }

  function wedge(M, c, L, n) {
    const l1 = M.ent(c.l1), l2 = M.ent(c.l2);
    const a1 = M.pt(l1.p1), b1 = M.pt(l1.p2), a2 = M.pt(l2.p1), b2 = M.pt(l2.p2);
    const Xw = G.intersect(a1, b1, a2, b2);
    if (!Xw) return L;
    const X = S(Xw);
    const u1w = G.norm(G.mul(G.sub(b1, a1), c.s1)), u2w = G.norm(G.mul(G.sub(b2, a2), c.s2));
    const u1 = { x: u1w.x, y: -u1w.y }, u2 = { x: u2w.x, y: -u2w.y };
    const f1 = Math.atan2(u1.y, u1.x), f2 = Math.atan2(u2.y, u2.x), delta = G.wrapPi(f2 - f1), fm = f1 + delta / 2;
    // how far each arm reaches from the corner
    const reach = (u, p, q) => Math.max(G.dot(G.sub(S(p), X), u), G.dot(G.sub(S(q), X), u));
    const arms = [reach(u1, a1, b1), reach(u2, a2, b2)];
    const gap = Math.max(26 * K, G.dist(L, X)), rho = Math.max(13 * K, Math.min(gap - 15 * K, (c.arc || 34) * K, Math.max(...arms) * 0.6));
    ctx.save();
    ctx.setLineDash([3, 5]);
    [u1, u2].forEach((u, i) => { if (arms[i] < rho) line(G.add(X, G.mul(u, Math.max(0, arms[i]))), G.add(X, G.mul(u, rho + 8 * K))); });
    ctx.restore();
    ctx.lineWidth = 2 * K;
    if (Math.abs(Math.abs(delta) - Math.PI / 2) < 1e-3) square(X, u1, u2, Math.min(16 * K, rho), C.fill[n]);
    else {
      ctx.beginPath();
      ctx.moveTo(X.x, X.y);
      ctx.arc(X.x, X.y, rho, f1, f1 + delta, delta < 0);
      ctx.closePath();
      ctx.fillStyle = C.paper;
      ctx.fill();
      ctx.fillStyle = C.fill[n];
      ctx.fill();
      ctx.beginPath();
      ctx.arc(X.x, X.y, rho, f1, f1 + delta, delta < 0);
      ctx.stroke();
    }
    // the number stays inside the angle
    const inside = Math.abs(G.wrapPi(Math.atan2(L.y - X.y, L.x - X.x) - fm)) <= Math.abs(delta) / 2 + 0.02;
    return inside ? L : G.add(X, { x: Math.cos(fm) * gap, y: Math.sin(fm) * gap });
  }

  /** one measurement; n: the colour of its angle */
  function drawDim(M, c, st, n) {
    const A = App(), never = !c.driving && A.implied && A.implied.has(c.id);
    ctx.save();
    ctx.strokeStyle = st === 'sel' ? C.sel : C.ink;
    ctx.fillStyle = ctx.strokeStyle;
    ctx.lineWidth = 1.8 * K;
    ctx.setLineDash([]);
    const an = M.dimAnchor(c);
    let L = S({ x: an.x + c.off.x, y: an.y + c.off.y });
    switch (c.kind) {
      case 'dist': {
        const a = S(M.pt(c.a)), b = S(M.pt(c.b));
        if (c.span) { span(a, b, L); break; }
        if (!M.lineBetween(c.a, c.b)) dashed(a, b);
        leader(L, nearest(L, a, b));
        break;
      }
      case 'pointLine': height(M, M.pt(c.p), M.ent(c.l), L); break;
      case 'lineLine': { const l2 = M.ent(c.l2); height(M, G.mid(M.pt(l2.p1), M.pt(l2.p2)), M.ent(c.l1), L); break; }
      case 'radius':
      case 'diameter': {
        const e = M.ent(c.e), o = S(M.pt(e.c)), r = e.r * A.view.s, d = G.dist(L, o);
        const u = d > 1e-6 ? G.mul(G.sub(L, o), 1 / d) : { x: 1, y: 0 }, tip = G.add(o, G.mul(u, r));
        if (c.kind === 'diameter') line(G.sub(o, G.mul(u, r)), d > r ? L : tip);
        else line(o, d > r ? L : tip);
        const end = ctx.strokeStyle;
        dot(tip, 3 * K, end);
        if (c.kind === 'diameter') dot(G.sub(o, G.mul(u, r)), 3 * K, end);
        break;
      }
      case 'angle': L = wedge(M, c, L, n || 0); break;
    }
    const pop = A.pops && A.pops.get(c.id);
    const t = pop != null ? (performance.now() - pop) / 600 : 1;
    if (t < 1) {
      const k = 1 + 0.35 * Math.sin(Math.PI * t);
      ctx.translate(L.x, L.y);
      ctx.scale(k, k);
      ctx.translate(-L.x, -L.y);
      A.requestRender();
    } else if (pop != null) A.pops.delete(c.id);
    const bg = st === 'sel' ? C.sel : c.driving ? C.ink : never ? C.sun : C.label;
    const fg = st === 'sel' ? C.onSel : c.driving ? C.paper : never ? C.sunInk : C.ink;
    if (A.focus && A.focus.has(c.id)) {
      ctx.globalAlpha = 0.55;
      dot(L, 23 * K, C.hover);
      ctx.globalAlpha = 1;
    }
    const rect = pill(L.x, L.y, dimText(M, c), bg, fg, st === 'hover' || st === 'ghost' ? C.hover : c.driving || never || st ? null : C.labelLine);
    ctx.restore();
    return rect;
  }

  function drawDims(A, M, clean) {
    const out = new Map();
    let angles = 0;
    for (const c of M.constraints.values()) {
      if (c.type !== 'dim') continue;
      const n = c.kind === 'angle' ? GROUPS[angles++ % COLORS] : 0;
      if (c.quiet) continue;
      const key = 'k:' + c.id;
      out.set(c.id, drawDim(M, c, clean ? null : A.sel.has(key) ? 'sel' : A.hover === key || (A.focus && A.focus.has(c.id)) ? 'hover' : null, n));
    }
    return out;
  }
  R.drawDimGhost = function (c) {
    ctx.save();
    ctx.globalAlpha = 0.85;
    drawDim(App().M, c, 'ghost', 0);
    ctx.restore();
  };

  /**
   * Perpendicular lines that meet get the square of a school book in their corner.
   * Returns the ones that are drawn this way: rule id → centre of the square.
   */
  function squareMarks(A, M, clean) {
    const out = new Map();
    for (const c of M.constraints.values()) {
      if (c.type !== 'perpendicular') continue;
      const a = M.ent(c.l1), b = M.ent(c.l2);
      const X = G.intersect(M.pt(a.p1), M.pt(a.p2), M.pt(b.p1), M.pt(b.p2));
      if (!X) continue;
      const x = S(X), arm = (l) => {
        const [p, q] = [S(M.pt(l.p1)), S(M.pt(l.p2))], dp = G.dist(p, x), dq = G.dist(q, x);
        return { on: G.distToSeg(x, p, q) < 1.5, u: G.norm(G.sub(dp > dq ? p : q, x)), len: Math.max(dp, dq) };
      };
      const p = arm(a), q = arm(b);
      if (!p.on || !q.on || Math.min(p.len, q.len) < 22 * K) continue;
      const key = 'k:' + c.id, st = clean || c.quiet ? null : A.sel.has(key) ? 'sel' : A.hover === key ? 'hover' : null;
      const k = Math.min(15 * K, Math.min(p.len, q.len) * 0.4);
      ctx.save();
      ctx.lineWidth = 2.2 * K;
      ctx.strokeStyle = st ? C.sel : C.ink;
      square(x, p.u, q.u, k, st ? C.glow : C.sun);
      ctx.restore();
      if (!c.quiet) out.set(c.id, G.add(x, G.mul(G.add(p.u, q.u), k * 0.6)));
    }
    return out;
  }

  /* ---------- stickers: the rules on the drawing ---------- */

  const ICON_OF = {
    horizontal: 'horizontal', vertical: 'vertical', parallel: 'parallel', perpendicular: 'perpendicular',
    equalLength: 'equal', equalRadius: 'equal', tangentLC: 'tangent', tangentCC: 'tangent',
    midpoint: 'midpoint', pointOnLine: 'onCurve', pointOnCircle: 'onCurve', fix: 'fix',
    collinear: 'collinear', coincident: 'coincident',
  };
  R.ICON_OF = ICON_OF;

  /** shapes that are equal, or parallel, to each other through a chain of rules are one group with one colour */
  function groupColors(M) {
    const up = new Map(), find = (x) => { while (up.has(x) && up.get(x) !== x) x = up.get(x); return x; };
    const pairs = [];
    for (const c of M.constraints.values()) {
      const kind = { equalLength: '=', equalRadius: '=', parallel: '/' }[c.type];
      if (!kind || c.quiet) continue;
      const a = kind + (c.l1 || c.e1), b = kind + (c.l2 || c.e2);
      for (const x of [a, b]) if (!up.has(x)) up.set(x, x);
      up.set(find(a), find(b));
      pairs.push([c.id, a, kind]);
    }
    const seen = { '=': [], '/': [] }, out = new Map();
    for (const [id, a, kind] of pairs) {
      const root = find(a), list = seen[kind];
      if (!list.includes(root)) list.push(root);
      out.set(id, GROUPS[list.indexOf(root) % COLORS]);
    }
    return out;
  }

  function badgeHosts(M, marks) {
    const out = [];
    for (const c of M.constraints.values()) {
      const icon = ICON_OF[c.type];
      if (!icon || c.quiet || marks.has(c.id) || (c.type === 'fix' && c.p)) continue; // a pinned point is drawn as a pin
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
        case 'fix': push('e:' + c.e); break;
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
      if (!best || room > best.room) best = { room, x: q.x + x * 17, y: q.y + y * 17 };
    });
    return best;
  }

  const STEP = 24; // from one sticker to the next
  function hostFrame(M, host) {
    const V = App().view, side = { x: STEP, y: 0 };
    const [kind, a, b] = host.split(':');
    if (kind === 'j') return { base: clearCorner(M, a), step: side };
    if (kind === 'p') {
      const q = S(M.pt(a));
      return { base: { x: q.x + 17, y: q.y - 17 }, step: side };
    }
    if (kind === 'pp') {
      const q = S(G.mid(M.pt(a), M.pt(b)));
      return { base: { x: q.x, y: q.y - 18 }, step: side };
    }
    if (kind === 'e') {
      const e = M.ent(a);
      if (!e || e.axis) return null;
      if (e.type === 'circle') {
        const o = S(M.pt(e.c));
        return { base: { x: o.x, y: o.y - e.r * V.s - 19 }, step: side };
      }
      const p = S(M.pt(e.p1)), q = S(M.pt(e.p2)), m = G.mid(p, q);
      let d = G.norm(G.sub(q, p));
      if (Math.abs(d.x) < 1e-4 ? d.y > 0 : d.x < 0) d = G.mul(d, -1); // an upright line keeps its sticker on one side
      let n = G.perp(d); // points up-ish on screen for left→right lines
      if (n.y > 1e-4) n = G.mul(n, -1);
      const at = (along, off) => G.add(G.add(m, G.mul(d, along)), G.mul(n, off));
      return { base: at(0, 19), step: G.mul(d, STEP), alt: [at(0, -19), at(46, 19), at(-46, 19)] };
    }
    if (kind === 'tl') {
      const l = M.ent(a), o = M.pt(M.ent(b).c);
      const q = S(G.project(o, M.pt(l.p1), M.pt(l.p2)));
      return { base: G.add(q, G.mul(G.norm(G.sub(q, S(o))), 18)), step: side };
    }
    if (kind === 'tc') {
      const c = M.con(a), e1 = M.ent(c.e1), e2 = M.ent(c.e2), o1 = M.pt(e1.c), o2 = M.pt(e2.c);
      const pt = c.mode === 'ext' || e1.r >= e2.r ? G.add(o1, G.mul(G.norm(G.sub(o2, o1)), e1.r)) : G.add(o2, G.mul(G.norm(G.sub(o1, o2)), e2.r));
      const q = S(pt);
      return { base: { x: q.x + 17, y: q.y - 17 }, step: side };
    }
    return null;
  }

  function drawBadge(x, y, icon, state, col) {
    const on = state === 'sel' || state === 'hover';
    dot({ x, y }, 12.5, C.paper);
    dot({ x, y }, 11, state === 'sel' ? C.sel : on ? C.ink : state === 'snap' ? C.tag : col > 0 ? C.pen[col] : C.sun);
    ctx.save();
    ctx.translate(x - 7.5, y - 7.5);
    ctx.scale(15 / 24, 15 / 24);
    ctx.lineWidth = 2.7;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = state === 'sel' ? C.onSel : on ? C.paper : state === 'snap' ? C.tagText : col > 0 ? C.paper : C.sunInk;
    ctx.stroke(MG.Icons.path2d(icon));
    ctx.restore();
  }
  R.drawBadge = drawBadge;

  function drawBadges(A, M, marks) {
    const groups = new Map(), color = groupColors(M);
    for (const b of badgeHosts(M, marks)) {
      if (!groups.has(b.host)) groups.set(b.host, []);
      groups.get(b.host).push(b);
    }
    for (const [pid, cid] of jointsShown(A, M)) {
      const b = { cid, icon: 'coincident' }, row = groups.get('p:' + pid);
      if (row) row.push(b);
      else groups.set('j:' + pid, [b]);
    }
    for (const [cid, q] of marks) R.hits.badges.push({ cid, x: q.x, y: q.y, host: 'm:' + cid });
    const numbers = [...R.hits.dims.values()], free = (q) => !numbers.some((r) => q.x > r.x - 11 && q.x < r.x + r.w + 11 && q.y > r.y - 11 && q.y < r.y + r.h + 11);
    for (const [host, all] of groups) {
      const fr = hostFrame(M, host);
      if (!fr) continue;
      // three sides made equal give the middle one two rules, and one sticker says it
      const list = all.filter((b, i) => !color.has(b.cid) || all.findIndex((x) => x.icon === b.icon && color.get(x.cid) === color.get(b.cid)) === i);
      // beside a point they stand three in a row, and further rows go on top
      const spot = (base, i) => host[0] === 'e' ? G.add(base, G.mul(fr.step, i - (list.length - 1) / 2))
        : { x: base.x + fr.step.x * (i % 3), y: base.y - STEP * Math.floor(i / 3) };
      // a sticker never lies on a number: it moves to the other side of the line, or along it
      const base = [fr.base, ...(fr.alt || [])].find((q) => list.every((b, i) => free(spot(q, i)))) || fr.base;
      list.forEach((b, i) => {
        const { x, y } = spot(base, i), key = 'k:' + b.cid;
        drawBadge(x, y, b.icon, A.sel.has(key) ? 'sel' : A.hover === key ? 'hover' : null, color.get(b.cid));
        R.hits.badges.push({ cid: b.cid, x, y, host });
      });
    }
  }

  /* ---------- overlays ---------- */

  /** which ways can the point under the pointer go? */
  function drawMotion(A, M) {
    if (!A.prefs.motion || !A.hover || A.hover[0] !== 'p' || A.dragging || A.motion || A.toolId !== 'select') return;
    const id = A.hover.slice(2), an = A.A;
    if (!an || an.pointDet.get(id) || !M.pt(id)) return;
    const mo = MG.Solver.motionOf(an, id);
    if (mo.kind === 'fixed') return;
    const q = S(M.pt(id));
    const dirs = mo.kind === 'free' ? [[1, 0], [-1, 0], [0, 1], [0, -1]] : [[mo.dir.x, -mo.dir.y], [-mo.dir.x, mo.dir.y]];
    ctx.save();
    ctx.strokeStyle = C.free;
    ctx.lineWidth = 3.4;
    for (const [x, y] of dirs) chevron(G.add(q, G.mul({ x, y }, 28)), { x, y }, 6);
    ctx.restore();
  }

  function drawSnap(A, M) {
    const sv = A.snapVis;
    if (!sv) return;
    const q = S(sv.w);
    ctx.save();
    ctx.strokeStyle = C.guide;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([2, 6]);
    for (const g of sv.guides || []) {
      const p = M.pt(g.from);
      if (p) line(S(p), q);
    }
    ctx.setLineDash([]);
    if (sv.snap) {
      ctx.strokeStyle = C.sun;
      ctx.lineWidth = 4;
      circlePath(q, 11);
      ctx.stroke();
    }
    ctx.restore();
    (sv.badges || []).forEach((b, i) => drawBadge(q.x + 23 + i * 25, q.y + 22, b, 'snap'));
  }

  function drawBox(A) {
    const b = A.boxVis;
    if (!b) return;
    const x = Math.min(b.a.x, b.b.x), y = Math.min(b.a.y, b.b.y);
    const w = Math.abs(b.b.x - b.a.x), h = Math.abs(b.b.y - b.a.y);
    ctx.save();
    ctx.fillStyle = C.glow;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = C.sel;
    ctx.lineWidth = 2;
    ctx.setLineDash(b.b.x < b.a.x ? [7, 6] : []);
    ctx.strokeRect(x + 0.5, y + 0.5, w, h);
    ctx.restore();
  }

  /* ---------- preview helpers for tools (world coordinates) ---------- */
  R.prev = {
    line(a, b, dash) {
      ctx.save();
      ctx.strokeStyle = C.free;
      ctx.lineWidth = dash ? 2 : 3.2;
      ctx.setLineDash(dash ? [6, 7] : []);
      line(S(a), S(b));
      ctx.restore();
    },
    circle(o, r, dash) {
      ctx.save();
      ctx.strokeStyle = C.free;
      ctx.lineWidth = dash ? 1.8 : 3.2;
      ctx.setLineDash(dash ? [6, 7] : []);
      circlePath(S(o), Math.max(0.5, r * App().view.s));
      ctx.stroke();
      ctx.restore();
    },
    /** the colour that the shape will get, already while it is drawn */
    fill(pts, col) {
      if (pts.length < 3) return;
      ctx.save();
      ctx.globalCompositeOperation = C.blend;
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = C.fill[col] || C.glow;
      ctx.beginPath();
      pts.forEach((p, i) => { const q = S(p); if (i) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); });
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    },
    disc(o, r, col) {
      ctx.save();
      ctx.globalCompositeOperation = C.blend;
      ctx.globalAlpha = 0.55;
      dot(S(o), r * App().view.s, C.fill[col] || C.glow);
      ctx.restore();
    },
    poly(pts) {
      if (pts.length < 2) return;
      ctx.save();
      ctx.strokeStyle = C.free;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      pts.forEach((p, i) => { const q = S(p); if (i) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); });
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    },
    dot(p) {
      const q = S(p);
      dot(q, 8, C.paper);
      dot(q, 6, C.free);
    },
    /** the numbers beside the pointer while drawing */
    tag(at, parts) {
      const text = parts.filter(Boolean).join('   ');
      if (!text) return;
      const q = S(at);
      ctx.save();
      ctx.font = font(600, 14);
      ctx.direction = 'ltr';
      const w = ctx.measureText(text).width + 22;
      const x = Math.min(q.x + 18, App().view.W - w - 6), y = Math.max(6, q.y - 42);
      rrect(x, y, w, 27, 13.5);
      ctx.fillStyle = C.tag;
      ctx.fill();
      ctx.fillStyle = C.tagText;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, x + 11, y + 14.5);
      ctx.restore();
    },
  };

  /* ---------- export ---------- */
  R.exportPNG = function () {
    const V = MG.App.view;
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
