/* מחוגה — the application: state, history, operations, input, boot */
(function () {
  'use strict';
  const MG = (globalThis.MG = globalThis.MG || {});
  const G = MG.G, S = MG.Solver, T = MG.Tools, R = MG.Render, K = MG.Kit, L = MG.Lessons;
  const UI = () => MG.UI;
  const KEY_SAVE = 'mehuga.sketch.v1', KEY_PROGRESS = 'mehuga.progress.v1', KEY_FREE = 'mehuga.free.v1', KEY_ALBUM = 'mehuga.album.v1', KEY_HAT = 'mehuga.hat.v1', KEY_LEARN = 'mehuga.learn.v1';
  const reduceMotion = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  const store = {
    get(k) {
      try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; }
    },
    set(k, v) {
      try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage is a convenience only */ }
    },
  };

  const sound = (name, arg) => MG.Sound.play(name, arg);

  /** Hebrew names of the rules, for messages and lists */
  const NAMES = {
    horizontal: 'אופקי', vertical: 'אנכי', parallel: 'מקבילים', perpendicular: 'מאונכים',
    equalLength: 'אורכים שווים', equalRadius: 'רדיוסים שווים', tangentLC: 'משיק', tangentCC: 'משיקים',
    midpoint: 'אמצע הקטע', pointOnLine: 'על הקו', pointOnCircle: 'על המעגל', fix: 'נעוץ במקום',
    collinear: 'מתלכדים', coincident: 'התלכדות',
  };
  const DIM_NAMES = { dist: 'אורך', radius: 'רדיוס', diameter: 'קוטר', angle: 'זווית', pointLine: 'מרחק מישר', lineLine: 'מרחק בין ישרים' };

  const TOOL_KEYS = {
    KeyS: 'select', Digit1: 'select', KeyL: 'segment', Digit2: 'segment', KeyG: 'polygon', Digit3: 'polygon',
    KeyC: 'circle', Digit4: 'circle', KeyN: 'regular', Digit5: 'regular', KeyP: 'point', Digit6: 'point',
    KeyD: 'measure', Digit7: 'measure', KeyB: 'paint', Digit8: 'paint',
  };

  const App = {
    M: new MG.Sketch(),
    view: { cx: 40, cy: 25, s: 3, W: 0, H: 0 },
    A: null,
    sel: new Set(),
    hover: null,
    prefs: { grid: true, snap: true, relations: true, motion: true, sound: true, panel: false },
    anim: null,
    pops: new Map(),   // shapes and numbers that jump for a moment, by id
    traces: new Map(),
    travel: new Map(),
    motion: null,      // the sketch is moving by itself (see play)
    mirror: 0,         // how many parts the kaleidoscope has
    brush: 0,          // the colour of the paint tool, -1 to clear
    loops: null,
    tool: null,
    toolId: 'select',
    dragging: false,
    snapVis: null,
    boxVis: null,
    history: [],
    hIndex: -1,
    seqHigh: 1,
    implied: new Set(),
    wasFull: false,
    challenge: null,
    machine: null,     // a wonder or a card that is being played with: {kind, id, def, ids, st, drive}
    lesson: null,      // an open question or task: {id, topic, i, seed, def, ids, …}, see startQuestion
    learn: { grade: null, done: {} }, // the grade that was chosen, and the questions that were answered
    seeds: {},         // the numbers of the questions that were opened, until they are answered
    asked: null,       // the size of what an open question asks
    focus: null,       // ids of the parts that an explanation speaks of
    stars: null,
    props: null,
    free: null,        // the free drawing, kept while something else is open
    progress: {},
    album: {},
    hat: null,
    noticed: new Set(),
    downloads: undefined,
    lastPointerType: '',
    lastClick: null,
    NAMES,
    DIM_NAMES,
    store,
  };
  MG.App = App;

  /* ---------- analysis, history ---------- */

  App.analyze = function () {
    const M = this.M;
    this.A = S.analyze(M);
    this.implied = new Set();
    for (const c of M.constraints.values()) {
      if (c.type === 'dim' && !c.driving && !M.canDrive(c)) this.implied.add(c.id);
    }
    const x = this.lesson && M.con(this.lesson.ids.x);
    this.asked = x && this.implied.has(x.id) ? M.dimValue(x) : null;
  };
  /**
   * May the figure be as it is now, in the middle of a drag? What a question asks follows from what is given, so when
   * its size changes, the figure went over (through a flat triangle, say) into another one with the same givens.
   */
  App.allows = function () {
    return this.asked == null || Math.abs(this.M.dimValue(this.M.con(this.lesson.ids.x)) - this.asked) < 1e-3 * Math.max(1, Math.abs(this.asked));
  };

  App.isFull = function () {
    return !!this.A && !this.M.isEmpty() && this.A.dof === 0 && this.A.bad.size === 0;
  };

  App.commit = function (opts) {
    opts = opts || {};
    const M = this.M;
    M.gc();
    for (const id of M.colorNew(R.ORDER)) if (!opts.silent) this.pop(id);
    this.placeNumbers();
    this.analyze();
    if (this.motion) this.motion.restart();
    const json = JSON.stringify(M.toJSON());
    const cur = this.history[this.hIndex];
    if (!cur || json !== cur.json) {
      // opts.view: the view before a step that moved it, so undo can bring it back
      const step = { json };
      if (opts.view && this.viewMoved(opts.view)) { step.v0 = opts.view; step.v1 = this.viewState(); }
      this.history.splice(this.hIndex + 1);
      this.history.push(step);
      if (this.history.length > 200) this.history.shift();
      this.hIndex = this.history.length - 1;
    }
    this.seqHigh = Math.max(this.seqHigh, M.seq);
    this.afterChange(opts);
  };

  App.afterChange = function (opts) {
    opts = opts || {};
    this.pruneSel();
    for (const id of [...this.traces.keys()]) {
      const p = this.M.pt(id);
      if (!p || !p.trace) this.traces.delete(id);
    }
    const full = this.isFull();
    if (full && !this.wasFull && !opts.silent) { sound('lock'); this.toast('זהו, הכול נעוץ במקום! שום דבר כבר לא יכול לזוז', 'ok'); }
    this.wasFull = full;
    this.checkChallenge();
    if (this.lesson && this.lesson.results) this.checkTask();
    if (!opts.silent) this.discover();
    this.save();
    UI().update();
    this.refreshHint();
    this.render();
  };

  App.exists = function (key) {
    if (!key) return false;
    const M = this.M;
    if (key.startsWith('loop:') || key.startsWith('disc:')) return !!M.ent(key.slice(5));
    const id = key.slice(2);
    if (key[0] === 'p') return !!M.pt(id);
    if (key[0] === 'e') return !!M.ent(id);
    if (key[0] === 'k') return !!M.con(id);
    return false;
  };

  App.pruneSel = function () {
    for (const k of [...this.sel]) if (!this.exists(k)) this.sel.delete(k);
    if (this.hover && !this.exists(this.hover)) this.hover = null;
  };

  /** a shape or a number jumps for a moment */
  App.pop = function (id) { if (!reduceMotion()) this.pops.set(id, performance.now()); };
  App.nextColor = function (disc) { return this.M.nextColor(R.ORDER, disc); };

  App.canUndo = function () { return this.hIndex > 0; };
  App.canRedo = function () { return this.hIndex < this.history.length - 1; };

  App.undo = function () {
    if (this.dragging) return;
    this.stopPlay();
    this.resetTool();
    if (this.canUndo()) { sound('undo'); this.goto(this.hIndex - 1); }
  };
  App.redo = function () {
    if (this.dragging) return;
    this.stopPlay();
    this.resetTool();
    if (this.canRedo()) { sound('redo'); this.goto(this.hIndex + 1); }
  };
  App.goto = function (i) {
    const from = this.M.snapshot(), seen = this.viewState();
    const view = i < this.hIndex ? this.history[this.hIndex].v0 : this.history[i].v1;
    if (view) {
      if (Math.abs(view.s - seen.s) > 1e-9 * seen.s) this.traces.clear();
      Object.assign(this.view, view);
    }
    this.hIndex = i;
    this.M.load(JSON.parse(this.history[i].json));
    this.M.seq = Math.max(this.M.seq, this.seqHigh);
    this.placeNumbers();
    this.tweenFrom(from, seen);
    this.analyze();
    this.afterChange({ silent: true });
  };

  /** glide from earlier positions to the current ones. seen: the view they were drawn in, if it has moved since */
  App.tweenFrom = function (from, seen) {
    if (reduceMotion()) return;
    if (seen && this.viewMoved(seen)) {
      // start each point where it stood on the screen
      const V = this.view, q = seen.s / V.s;
      for (const [id, v] of from) from.set(id, v.length === 1 ? [v[0] * q] : [V.cx + (v[0] - seen.cx) * q, V.cy + (v[1] - seen.cy) * q]);
    }
    this.anim = { from, t0: performance.now(), dur: 280 };
    this.requestRender();
  };

  /* ---------- drawing ---------- */

  App.render = function () {
    if (this._raf) { cancelAnimationFrame(this._raf); this._raf = 0; }
    R.draw();
    UI().placeContext();
  };
  App.requestRender = function () {
    if (this._raf) return;
    this._raf = requestAnimationFrame(() => {
      this._raf = 0;
      R.draw();
      UI().placeContext();
    });
  };

  App.refreshHint = function () {
    UI().setHint(this.tool && this.tool.hint ? this.tool.hint() : '');
  };
  App.toast = function (msg, kind) { UI().toast(msg, kind); };

  App.setHover = function (key) {
    if (key === this.hover) return;
    this.hover = key;
    this.updateCursor();
    this.requestRender();
  };

  App.updateCursor = function () {
    const cv = R.canvas;
    if (!cv) return;
    let c = 'default';
    if (input.pan || input.space) c = input.pan ? 'grabbing' : 'grab';
    else if (this.toolId === 'select') {
      if (this.dragging) c = 'grabbing';
      else if (this.hover) c = /^(loop|disc):/.test(this.hover) ? 'grab' : 'pointer';
    } else c = this.toolId === 'paint' && this.hover ? 'pointer' : 'crosshair';
    cv.style.cursor = c;
  };

  /* ---------- tools ---------- */

  App.setTool = function (id) {
    if (!T.tools[id]) return;
    const prev = this.toolId;
    if (prev !== id) UI().hush(); // the hint of the new tool is more useful than what was said before
    if (this.dragging) this.cancelDrag();
    if (id !== 'select' && id !== 'paint') this.stopPlay();
    if (this.tool && this.tool.reset) this.tool.reset();
    this.toolId = id;
    this.tool = T.tools[id];
    if (this.tool.reset) this.tool.reset();
    this.snapVis = null;
    this.boxVis = null;
    if (prev !== id) this.sel.clear();
    this.hover = null;
    this.updateCursor();
    UI().update();
    if (this.lesson) this.reframe();
    this.refreshHint();
    this.render();
  };

  App.resetTool = function () {
    if (this.tool && this.tool.reset) this.tool.reset();
    this.snapVis = null;
    this.boxVis = null;
  };

  /** a second finger landed: drop whatever the first finger started */
  App.cancelGesture = function () {
    const t = this.tool;
    if (!t) return;
    if (t.id === 'select' && t.st) {
      if (t.st.moved && ['point', 'line', 'radius', 'shape'].includes(t.st.mode)) {
        this.snapVis = null;
        this.endDrag();
      }
      t.st = null;
      this.boxVis = null;
    }
    if ('at' in t) t.at = null;
    this.render();
  };

  App.escape = function () {
    if (this.dragging) { this.cancelDrag(); return; }
    if (this.tool && this.tool.cancel && this.tool.cancel()) {
      this.snapVis = null;
      this.refreshHint();
      this.render();
      return;
    }
    if (this.sel.size) { this.sel.clear(); this.selChanged(); return; }
    if (this.toolId !== 'select') this.setTool('select');
  };

  /* ---------- selection ---------- */

  App.selChanged = function () {
    UI().update();
    this.refreshHint();
    this.render();
  };

  App.clickSelect = function (key) {
    if (key && this.pickLine(key)) return;
    const sel = this.sel;
    const hasK = [...sel].some((k) => k[0] === 'k');
    if (!key) {
      const at = this.lastClick ? R.toW(this.lastClick) : null;
      const rg = at ? T.regionAt(at) : null;
      if (rg) {
        const keys = rg.lp ? rg.lp.edges.map((id) => 'e:' + id) : ['e:' + rg.e.id];
        const all = keys.every((k) => sel.has(k));
        if (hasK) sel.clear();
        for (const k of keys) { if (all) sel.delete(k); else sel.add(k); }
      } else sel.clear();
    } else if (key[0] === 'k') {
      const only = sel.size === 1 && sel.has(key);
      sel.clear();
      if (!only) sel.add(key);
    } else {
      if (hasK) sel.clear();
      if (sel.has(key)) sel.delete(key);
      else sel.add(key);
    }
    this.selChanged();
  };

  App.boxSelect = function (box) {
    const M = this.M;
    const x0 = Math.min(box.a.x, box.b.x), x1 = Math.max(box.a.x, box.b.x);
    const y0 = Math.min(box.a.y, box.b.y), y1 = Math.max(box.a.y, box.b.y);
    const crossing = box.b.x < box.a.x;
    const inside = (q) => q.x >= x0 && q.x <= x1 && q.y >= y0 && q.y <= y1;
    const segHits = (p, q) => {
      if (inside(p) || inside(q)) return true;
      const c = [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
      for (let i = 0; i < 4; i++) {
        const a = c[i], b = c[(i + 1) % 4];
        const d1 = G.cross(G.sub(q, p), G.sub(a, p)), d2 = G.cross(G.sub(q, p), G.sub(b, p));
        const d3 = G.cross(G.sub(b, a), G.sub(p, a)), d4 = G.cross(G.sub(b, a), G.sub(q, a));
        if (d1 * d2 <= 0 && d3 * d4 <= 0) return true;
      }
      return false;
    };
    if ([...this.sel].some((k) => k[0] === 'k')) this.sel.clear();
    for (const e of M.entities.values()) {
      if (e.axis) continue;
      let hit;
      if (e.type === 'line') {
        const p = R.toS(M.pt(e.p1)), q = R.toS(M.pt(e.p2));
        hit = crossing ? segHits(p, q) : inside(p) && inside(q);
      } else {
        const o = R.toS(M.pt(e.c)), r = e.r * this.view.s;
        if (crossing) {
          const nx = Math.max(x0, Math.min(o.x, x1)), ny = Math.max(y0, Math.min(o.y, y1));
          const near = Math.hypot(nx - o.x, ny - o.y);
          const far = Math.max(...[[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => Math.hypot(x - o.x, y - o.y)));
          hit = near <= r && far >= r;
        } else hit = o.x - r >= x0 && o.x + r <= x1 && o.y - r >= y0 && o.y + r <= y1;
      }
      if (hit) this.sel.add('e:' + e.id);
    }
    for (const p of M.points.values()) if (p.standalone && inside(R.toS(p))) this.sel.add('p:' + p.id);
    this.selChanged();
  };

  App.selectAll = function () {
    if (this.toolId !== 'select') this.setTool('select');
    this.sel.clear();
    for (const e of this.M.userEntities()) this.sel.add('e:' + e.id);
    for (const p of this.M.points.values()) if (p.standalone) this.sel.add('p:' + p.id);
    this.selChanged();
  };

  /** everything connected to an entity through shared points */
  App.selectChain = function (eid) {
    const M = this.M, start = M.ent(eid);
    if (!start || start.axis) return;
    const seen = new Set([eid]), stack = [start];
    while (stack.length) {
      const e = stack.pop();
      const pts = M.entityPoints(e);
      for (const f of M.entities.values()) {
        if (f.axis || seen.has(f.id)) continue;
        if (M.entityPoints(f).some((p) => pts.includes(p) && p !== 'O')) { seen.add(f.id); stack.push(f); }
      }
    }
    if ([...this.sel].some((k) => k[0] === 'k')) this.sel.clear();
    for (const id of seen) this.sel.add('e:' + id);
    this.selChanged();
  };

  /** the selection split by kind */
  App.selParts = function () {
    const M = this.M, P = [], L = [], C = [], K = [];
    for (const k of this.sel) {
      const id = k.slice(2);
      if (k[0] === 'p' && M.pt(id)) P.push(id);
      else if (k[0] === 'e') {
        const e = M.ent(id);
        if (e) (e.type === 'line' ? L : C).push(e);
      } else if (k[0] === 'k' && M.con(id)) K.push(M.con(id));
    }
    return { P, L, C, K };
  };

  /**
   * The coincidences a selection is about: at selected points, at the ends of one selected
   * shape, or where two selected shapes meet.
   */
  App.selJoints = function () {
    const M = this.M, keys = [...this.sel], out = [];
    if (keys.some((k) => k[0] === 'k')) return out;
    const add = (c) => { if (c && !out.some((x) => x.id === c.id)) out.push(c); };
    const pts = keys.filter((k) => k[0] === 'p').map((k) => k.slice(2));
    const ents = keys.filter((k) => k[0] === 'e').map((k) => M.ent(k.slice(2))).filter((e) => e && !e.axis);
    for (const p of pts) add(M.joint(p));
    if (!ents.length || ents.length > 2) return out;
    const last = ents[ents.length - 1];
    for (const p of M.entityPoints(last)) {
      if (pts.includes(p) || !ents.every((e) => M.entityPoints(e).includes(p))) continue;
      const n = M.endsAt(p).length, origin = p === 'O';
      if (origin || (ents.length === 2 && n === 2)) add(M.joint(p));
      if (origin ? n > 1 : ents.length === 1 || n > 2) add(M.joint(p, last.id));
    }
    return out;
  };

  /* ---------- relations ---------- */

  /** relations that make sense for the current selection */
  App.relationOptions = function () {
    const M = this.M, { P, L, C, K } = this.selParts();
    if (K.length || (!P.length && !L.length && !C.length)) return [];
    const out = [];
    const add = (id, label, icon, specs, extra) => out.push(Object.assign({ id, label, icon, specs }, extra || {}));
    const nP = P.length, nL = L.length, nC = C.length;
    const onlyL = nL > 0 && !nP && !nC, onlyP = nP > 0 && !nL && !nC, onlyC = nC > 0 && !nP && !nL;
    const userL = L.filter((l) => !l.axis);
    const allUser = userL.length === nL;
    const hv = (type, l) => ({ type, a: l.p1, b: l.p2, ent: l.id });

    if (onlyL && allUser) {
      add('horizontal', 'אופקי', 'horizontal', L.map((l) => hv('horizontal', l)), { key: 'H' });
      add('vertical', 'אנכי', 'vertical', L.map((l) => hv('vertical', l)), { key: 'V' });
    } else if (onlyP && nP >= 2) {
      add('horizontal', 'אופקי', 'horizontal', P.slice(1).map((p) => ({ type: 'horizontal', a: P[0], b: p })), { key: 'H' });
      add('vertical', 'אנכי', 'vertical', P.slice(1).map((p) => ({ type: 'vertical', a: P[0], b: p })), { key: 'V' });
    }
    if (onlyL && nL === 2) {
      const [a, b] = L;
      if (a.axis && b.axis) { /* the axes are already perpendicular */ }
      else if (a.axis || b.axis) {
        const ax = a.axis ? a : b, l = a.axis ? b : a;
        const along = ax.axis === 'x' ? 'horizontal' : 'vertical', across = ax.axis === 'x' ? 'vertical' : 'horizontal';
        add('parallel', 'מקבילים', 'parallel', [hv(along, l)]);
        add('perpendicular', 'מאונכים', 'perpendicular', [hv(across, l)]);
      } else {
        add('parallel', 'מקבילים', 'parallel', [M.relSpec('parallel', a, b)]);
        add('perpendicular', 'מאונכים', 'perpendicular', [M.relSpec('perpendicular', a, b)]);
      }
      if (!a.axis || !b.axis) add('collinear', 'מתלכדים', 'collinear', [M.relSpec('collinear', a, b)]);
    } else if (onlyL && nL > 2 && allUser) {
      add('parallel', 'מקבילים', 'parallel', L.slice(1).map((l) => M.relSpec('parallel', L[0], l)));
      add('collinear', 'מתלכדים', 'collinear', L.slice(1).map((l) => M.relSpec('collinear', L[0], l)));
    }
    if (onlyL && allUser && nL >= 2) add('equal', 'שווים', 'equal', L.slice(1).map((l) => ({ type: 'equalLength', l1: L[0].id, l2: l.id })), { key: 'E' });
    if (onlyC && nC >= 2) add('equal', 'שווים', 'equal', C.slice(1).map((c) => ({ type: 'equalRadius', e1: C[0].id, e2: c.id })), { key: 'E' });
    if (!nP && nL === 1 && nC === 1) add('tangent', 'משיק', 'tangent', [M.relSpec('tangentLC', L[0], C[0])]);
    if (onlyC && (nC === 2 || nC === 3)) add('tangent', 'משיקים', 'tangent', C.flatMap((a, i) => C.slice(i + 1).map((b) => M.relSpec('tangentCC', a, b))));
    if (nP === 1 && nL === 1 && !nC && !L[0].axis && P[0] !== L[0].p1 && P[0] !== L[0].p2) {
      add('midpoint', 'אמצע', 'midpoint', [{ type: 'midpoint', p: P[0], l: L[0].id }]);
    }
    if (nP >= 1 && nL + nC === 1) {
      const e = L[0] || C[0];
      const ps = P.filter((p) => (e.type === 'line' ? p !== e.p1 && p !== e.p2 : p !== e.c));
      if (ps.length) {
        const label = e.type === 'line' ? (e.axis ? 'על הציר' : 'על הקו') : 'על המעגל';
        add('onCurve', label, 'onCurve', ps.map((p) => (e.type === 'line' ? { type: 'pointOnLine', p, l: e.id } : { type: 'pointOnCircle', p, e: e.id })));
      }
    }
    if (onlyP && nP === 2 && M.canMerge(P[0], P[1])) add('coincident', 'התלכדות', 'coincident', null, { merge: [P[0], P[1], 'mid'] });
    if (nP === 1 && nC === 1 && !nL && P[0] !== C[0].c && M.canMerge(P[0], C[0].c)) add('coincident', 'במרכז', 'coincident', null, { merge: [P[0], C[0].c, 'b'] });
    if (onlyC && nC === 2 && C[0].c !== C[1].c && M.canMerge(C[0].c, C[1].c)) add('coincident', 'מרכז משותף', 'coincident', null, { merge: [C[0].c, C[1].c, 'a'] });
    return out;
  };

  /** where a merged point should sit: keep whichever is already pinned down */
  App.mergePos = function (a, b, dflt) {
    const d = this.A ? this.A.pointDet : new Map();
    if (d.get(a) && !d.get(b)) return 'a';
    if (d.get(b) && !d.get(a)) return 'b';
    return dflt || 'mid';
  };

  App.applyOption = function (opt) {
    if (!opt) return;
    const M = this.M, from = M.snapshot();
    const results = [];
    if (opt.merge) {
      const [a, b, pos] = opt.merge;
      results.push(M.tryMerge(a, b, this.mergePos(a, b, pos)));
    } else {
      for (const spec of opt.specs) if (spec) results.push(M.tryAdd(spec));
    }
    const ok = this.report(results, opt.label);
    if (ok) {
      sound('rule');
      this.tweenFrom(from);
      this.sel.clear();
      this.commit();
    } else this.render();
  };

  App.applyRelation = function (id) {
    this.applyOption(this.relationOptions().find((o) => o.id === id));
  };

  /** explain the outcome of validated operations; true if anything changed */
  App.report = function (results, label) {
    const n = (s) => results.filter((r) => r.status === s).length;
    const ok = n('ok') + n('replaced'), red = n('redundant'), bad = n('conflict') + n('invalid');
    const q = label ? '«' + label + '» ' : '';
    if (!ok) {
      if (bad) this.toast('זה לא מסתדר: ' + q + 'סותר חוקים או מידות שכבר יש בציור', 'warn');
      else if (red) this.toast('אין צורך: ' + q + 'כבר מתקיים בזכות החוקים האחרים', 'info');
      return false;
    }
    if (bad) this.toast('חלק מהחוקים נוספו, וחלק לא מסתדרים עם מה שכבר יש בציור', 'warn');
    const removed = [];
    for (const r of results) for (const x of r.removed || []) if (x) removed.push(x);
    const gone = removed.filter((x) => x.removed).map((x) => NAMES[x.c.type] || 'חוק');
    const conv = removed.filter((x) => x.converted);
    if (gone.length) this.toast('הורדנו את «' + [...new Set(gone)].join('», «') + '»: החוקים האחרים כבר דואגים לזה', 'info');
    if (conv.length) this.toast(conv.length > 1 ? 'כמה מספרים השתחררו מהנעילה: החוקים האחרים כבר קובעים אותם' : 'המספר השתחרר מהנעילה: החוקים האחרים כבר קובעים אותו', 'info');
    return true;
  };

  /** a dragged point was dropped on a point or a curve */
  App.dropRelation = function (pid, inf) {
    const M = this.M;
    if (!M.pt(pid) || !inf || !inf.snap) return;
    const from = M.snapshot();
    let r = null, label = '';
    if (inf.snap.kind === 'point') {
      if (!M.canMerge(pid, inf.snap.id)) return;
      r = M.tryMerge(pid, inf.snap.id, 'b');
      label = 'התלכדות';
    } else if (inf.snap.kind === 'curve') {
      const e = M.ent(inf.snap.e);
      if (!e) return;
      if (e.type === 'line') {
        if (pid === e.p1 || pid === e.p2) return;
        r = M.tryAdd({ type: 'pointOnLine', p: pid, l: e.id });
        label = e.axis ? 'על הציר' : 'על הקו';
      } else {
        if (pid === e.c) return;
        r = M.tryAdd({ type: 'pointOnCircle', p: pid, e: e.id });
        label = 'על המעגל';
      }
    }
    if (!r || r.status === 'redundant') return; // it was sliding along something it already belongs to: nothing to tell
    if (this.report([r], label)) {
      sound('rule');
      this.tweenFrom(from);
      this.commit();
    }
  };

  /* ---------- dimensions ---------- */

  App.addDimension = function (spec, off) {
    const r = this.M.addDim(spec, off, true);
    this.sel = new Set(['k:' + r.c.id]);
    this.commit();
    sound('tap');
    this.pop(r.c.id);
    if (r.status === 'implied') this.toast('מעניין! המספר הזה צהוב, כי החוקים של הציור כבר קובעים אותו. הוא לא ישתנה לעולם', 'info');
    UI().focusDim(r.c.id, this.lastPointerType !== 'touch');
  };

  App.dimLimits = function (c) {
    if (c.kind === 'angle') return { min: 0, max: 180, msg: 'זווית צריכה להיות בין 0° ל־180°' };
    return { min: 0, max: 1e6, msg: 'המידה צריכה להיות מספר חיובי' };
  };

  App.setDimValue = function (cid, v) {
    const M = this.M, c = M.con(cid);
    if (!c || c.type !== 'dim') return false;
    const lim = this.dimLimits(c);
    if (!isFinite(v) || v <= lim.min || v >= lim.max) { this.toast(lim.msg, 'warn'); return false; }
    if (!c.driving && this.implied.has(c.id)) {
      this.toast('את המספר הזה כבר קובעים החוקים של הציור. כדי לשנות אותו, מחקו חוק או מידה אחרת', 'warn');
      return false;
    }
    if (c.driving && Math.abs(c.value - v) < 1e-12) return true;
    const from = M.snapshot(), seen = this.viewState(), frame = R.frame();
    const k = c.driving || c.kind === 'angle' ? 1 : this.adoptScale(M.dimValue(c), v);
    if (M.setDim(c, v).status !== 'ok') {
      if (k !== 1) { M.scale(1 / k); Object.assign(this.view, seen); }
      this.toast('עם החוקים שיש עכשיו, הצורה לא יכולה לקבל את המספר הזה', 'warn');
      this.render();
      return false;
    }
    sound('lock');
    this.pop(c.id);
    this.scaleAdopted(k);
    this.refit(frame);
    this.tweenFrom(from, seen);
    this.commit({ view: seen });
    return true;
  };

  /**
   * The first length in a drawing sets its scale: typing 5 on a side drawn 70 long
   * resizes everything, view included, so the drawing keeps its shape and only the
   * numbers change. Returns the factor (1 when nothing was resized).
   */
  App.adoptScale = function (now, v) {
    const M = this.M, V = this.view, k = v / now;
    if (this.challenge || this.machine || !(now > 1e-6) || (k > 0.4 && k < 2.5) || M.hasScale()) return 1;
    M.scale(k);
    V.cx *= k;
    V.cy *= k;
    V.s = this.clampZoom(V.s / k);
    return k;
  };
  App.scaleAdopted = function (k) {
    if (k === 1) return;
    this.traces.clear();
    if (this.M.userEntities().length > 1) this.toast('האורך הראשון קבע את הגודל של כל הציור', 'info');
  };

  /** a typed size pushed the drawing off the screen, or shrank it to a speck: fit the view again */
  App.refit = function (before) {
    const now = R.frame(16);
    if (before.seen && (!now.seen || (now.span < 0.2 && now.span < before.span * 0.6))) this.fitView();
  };

  /* ---------- typed lengths and radii ---------- */

  /** the length dimension of a segment, or the radius/diameter dimension of a circle */
  App.sizeDim = function (e) {
    let found = null;
    for (const c of this.M.constraints.values()) {
      if (c.type !== 'dim') continue;
      const hit = e.type === 'line'
        ? c.kind === 'dist' && ((c.a === e.p1 && c.b === e.p2) || (c.a === e.p2 && c.b === e.p1))
        : (c.kind === 'radius' || c.kind === 'diameter') && c.e === e.id;
      if (hit && (!found || c.driving)) found = c;
    }
    return found;
  };

  /** is this length or radius already settled by the rest of the sketch? */
  App.sizeSettled = function (e) {
    const M = this.M, c = this.sizeDim(e);
    if (c) return !c.driving && this.implied.has(c.id);
    const spec = M.dimSpec([{ t: 'e', id: e.id }]);
    if (!spec) return true;
    const probe = Object.assign({ id: '__size', type: 'dim', driving: true, off: { x: 0, y: 0 } }, spec);
    probe.value = M.dimValue(probe);
    M.constraints.set(probe.id, probe);
    try { return (S.dependents(M, [...M.constraints.keys()]).get(probe.id) || 0) > 0; }
    finally { M.constraints.delete(probe.id); }
  };

  /** where a new length label goes: outside the shape, clear of the line */
  App.sizeOff = function (e) {
    const M = this.M, s = this.view.s || 1;
    if (e.type === 'circle') { const k = (e.r + 24 / s) * Math.SQRT1_2; return { x: -k, y: k }; }
    const a = M.pt(e.p1), b = M.pt(e.p2), m = G.mid(a, b), u = G.norm(G.sub(b, a));
    const n = { x: -u.y, y: u.x };
    const lp = (this.loops || M.loops()).find((l) => l.edges.includes(e.id));
    const ids = lp ? lp.pts : [...T.visiblePointIds(M)].filter((id) => id !== 'O');
    const pts = ids.map((id) => M.pt(id)).filter(Boolean);
    const c = pts.length ? { x: pts.reduce((t, p) => t + p.x, 0) / pts.length, y: pts.reduce((t, p) => t + p.y, 0) / pts.length } : m;
    let side = G.dot(n, G.sub(m, c));
    if (Math.abs(side) < 1e-6 * G.dist(a, b)) side = n.y > 0 || (n.y === 0 && n.x > 0) ? -1 : 1; // on its own: below, or to the left
    // a flat number needs less room above a level line than beside an upright one
    const half = (G.fmt(G.dist(a, b)).length * 8.4 + 17) / 2, k = ((13 + Math.abs(n.x) * half + Math.abs(n.y) * 12.5) / s) * Math.sign(side), len = G.dist(a, b);
    // constraint icons sit close to the line; slide the label along it if one is in the way
    const sa = R.toS(a), px = len * s, su = { x: u.x, y: -u.y };
    const icons = (R.hits.badges || [])
      .filter((q) => !q.cid.startsWith('j:')) // those come and go with the selection
      .map((q) => { const v = { x: q.x - sa.x, y: q.y - sa.y }; return { t: (v.x * su.x + v.y * su.y) / px, d: Math.abs(v.x * su.y - v.y * su.x) }; })
      .filter((q) => q.d < 26 && q.t > -0.1 && q.t < 1.1);
    const gap = (t) => icons.reduce((g, q) => Math.min(g, Math.abs(q.t - t)), 1), need = Math.max(0.14, 34 / px);
    const spots = [0.5, 0.28, 0.72];
    const t = spots.find((q) => gap(q) >= need) || spots.reduce((x, y) => (gap(y) > gap(x) + 0.02 ? y : x));
    return { x: n.x * k + u.x * (t - 0.5) * len, y: n.y * k + u.y * (t - 0.5) * len };
  };

  /** lock every given segment to the same length, or circles to the same radius: all of them, or nothing changes */
  App.setSize = function (ids, v, asDiameter) {
    const M = this.M;
    const ents = ids.map((id) => M.ent(id)).filter((e) => e && !e.axis);
    if (!ents.length) return false;
    if (!isFinite(v) || v <= 0 || v >= 1e6) { this.toast('המידה צריכה להיות מספר חיובי', 'warn'); return false; }
    const circle = ents[0].type === 'circle', size = circle && asDiameter ? v / 2 : v;
    const sizeOf = (e) => (circle ? e.r : M.len(e));
    const before = M.toJSON(), from = M.snapshot(), seen = this.viewState(), frame = R.frame();
    const mean = ents.reduce((t, e) => t + sizeOf(e), 0) / ents.length;
    const k = this.adoptScale(mean, size);
    let changed = k !== 1;
    const set = [], fresh = [];
    for (const e of ents) {
      const old = this.sizeDim(e);
      const c = old || M.addDim(M.dimSpec([{ t: 'e', id: e.id }]), null, true).c;
      const to = c.kind === 'diameter' ? size * 2 : size;
      if (c.driving) { if (Math.abs(c.value - to) > 1e-9) changed = true; }
      else if (M.canDrive(c)) {
        c.driving = true;
        changed = true;
        if (!old) fresh.push({ c, e });
      } else {
        // it follows from the others, so it needs no label; its size is checked below
        if (!old) M.removeConstraint(c.id);
        continue;
      }
      set.push({ c, v: to });
    }
    const ok = (!set.length || M.setDims(set).status === 'ok') && ents.every((e) => Math.abs(sizeOf(e) - size) < 1e-6 * Math.max(1, size));
    if (!ok || !changed) {
      M.load(before);
      Object.assign(this.view, seen);
      const what = circle ? 'הרדיוס' : 'האורך';
      if (!ok && !set.length) this.toast(what + ' כבר נקבע לפי החוקים והמידות האחרות. כדי לשנות אותו, שנו אחד מהם', 'info');
      else if (!ok && ents.length > 1) this.toast(what + ' הזה לא אפשרי לכל הצורות ביחד. הציור לא השתנה', 'warn');
      else if (!ok) this.toast('עם החוקים שיש עכשיו, הצורה לא יכולה לקבל את המספר הזה', 'warn');
      this.render();
      return ok;
    }
    sound('lock');
    for (const x of set) this.pop(x.c.id);
    this.scaleAdopted(k);
    this.refit(frame);
    if (fresh.length) {
      // place the new labels around the finished shape
      this.anim = null;
      R.draw();
      for (const x of fresh) x.c.off = this.sizeOff(x.e);
    }
    this.tweenFrom(from, seen);
    this.commit({ view: seen });
    return true;
  };

  App.setDriving = function (cid, on) {
    const M = this.M, c = M.con(cid);
    if (!c || c.type !== 'dim' || !!c.driving === !!on) return;
    if (on) {
      if (this.implied.has(c.id)) { this.toast('את המספר הזה כבר קובעים החוקים של הציור, אז אין מה לנעול', 'info'); return; }
      c.value = M.dimValue(c);
      c.driving = true;
    } else c.driving = false;
    sound(on ? 'lock' : 'tap');
    this.pop(c.id);
    this.commit();
  };

  App.flipRadius = function (cid, kind) {
    const c = this.M.con(cid);
    if (!c || (c.kind !== 'radius' && c.kind !== 'diameter') || c.kind === kind) return;
    c.value = kind === 'diameter' ? c.value * 2 : c.value / 2;
    c.kind = kind;
    this.commit();
  };

  App.dimName = function (c) {
    if (c.kind === 'dist') return c.ent ? 'אורך הקטע' : 'מרחק';
    return DIM_NAMES[c.kind] || 'מידה';
  };

  /* ---------- editing ---------- */

  App.deleteSelection = function () {
    const M = this.M;
    if (!this.sel.size) return;
    let n = 0;
    const keys = [...this.sel];
    if (keys.length === 1 && keys[0][0] === 'k') { this.deleteConstraint(keys[0].slice(2)); return; }
    for (const k of keys) {
      const e = k[0] === 'e' ? M.ent(k.slice(2)) : null;
      if (e && !e.axis) { M.entities.delete(e.id); n++; }
    }
    for (const k of keys) {
      const p = k[0] === 'p' ? M.pt(k.slice(2)) : null;
      if (p && (!p.fixed || p.standalone)) { M.removePoint(p.id); n++; }
    }
    if (!n) { this.toast('את הצירים ואת ראשית הצירים אי אפשר למחוק', 'info'); return; }
    M.gc();
    sound('remove');
    this.sel.clear();
    this.commit();
  };

  App.deleteConstraint = function (cid) {
    const M = this.M, c = M.con(cid);
    if (!c) return;
    const joint = c.type === 'coincident', dof = this.A.dof, shape = joint && M.endsAt(c.p).length > 0;
    M.removeConstraint(cid);
    this.sel.delete('k:' + cid);
    if (joint && !c.ent) this.sel.delete('p:' + c.p);
    if (this.hover === 'k:' + cid) this.hover = null;
    sound('remove');
    this.commit();
    if (!joint) return;
    // nothing moves when points are separated, so say what changed
    if (this.A.dof <= dof) this.toast('ההתלכדות נמחקה, אבל חוקים אחרים עדיין מחזיקים את הנקודות יחד', 'info');
    else if (c.p === 'O' && !c.ent) this.toast((shape ? 'הצורה' : 'הנקודה') + ' שוחררה מראשית הצירים. עכשיו אפשר לגרור אותה', 'ok');
    else this.toast('הנקודות נפרדו. עכשיו אפשר לגרור אחת מהן הצידה', 'ok');
  };

  App.toggleAux = function () {
    const ents = this.selParts().L.concat(this.selParts().C).filter((e) => !e.axis);
    if (!ents.length) return;
    const on = !ents.every((e) => e.aux);
    for (const e of ents) { if (on) e.aux = true; else delete e.aux; }
    this.commit();
  };

  App.toggleTrace = function () {
    const { P } = this.selParts();
    if (P.length !== 1) return;
    const p = this.M.pt(P[0]);
    if (!p || p.fixed) return;
    if (p.trace) { delete p.trace; this.traces.delete(p.id); }
    else { p.trace = true; sound('tap'); this.toast('עכשיו לנקודה יש צבע! גררו, או לחצו על «תנועה», והיא תצייר את המסלול שלה', 'info'); }
    this.commit();
  };

  App.clearTraces = function () {
    this.traces.clear();
    this.render();
    UI().update();
  };

  /** the thing that a pin would hold: {p} or {e}, or null */
  App.fixTarget = function () {
    const { P, L, C, K } = this.selParts();
    if (K.length || P.length + L.length + C.length !== 1) return null;
    if (P.length) { const p = this.M.pt(P[0]); return p && !p.fixed ? { p: p.id } : null; }
    const e = L[0] || C[0];
    return e && !e.axis ? { e: e.id } : null;
  };
  App.fixOf = function (t) {
    if (!t) return null;
    for (const c of this.M.constraints.values()) if (c.type === 'fix' && ((t.p && c.p === t.p) || (t.e && c.e === t.e))) return c;
    return null;
  };
  App.toggleFix = function () {
    const t = this.fixTarget();
    if (!t) return;
    const old = this.fixOf(t);
    if (old) { this.M.removeConstraint(old.id); sound('remove'); this.commit(); return; }
    const r = this.M.tryFix(t, this.A);
    if (r.status === 'redundant') { this.toast('אין צורך: זה כבר לא יכול לזוז', 'info'); return; }
    if (this.report([r], 'נעיצה')) sound('lock');
    this.commit();
  };

  /* ---------- dragging ---------- */

  App.beginDrag = function () {
    this.dragging = true;
    this.dragStart = this.M.snapshot();
    this.hand = new Map();
    this.updateCursor();
    UI().update();
  };

  App.dragStep = function (fn) {
    const M = this.M, before = M.snapshot(), opts = fn() || {};
    MG.Motion.follow(opts.carried ? { M, view: this.view, traces: this.traces } : this, before, { drag: opts.drag, dragR: opts.dragR, hand: this.hand });
    this.requestRender();
    this.scheduleLive();
  };

  App.endDrag = function () {
    if (!this.dragging) return;
    this.dragging = false;
    this.updateCursor();
    this.commit();
    this.noticeSteady();
  };

  /** the shape has changed and one number has not: say so, once for every number */
  App.noticeSteady = function () {
    if (this.challenge || this.lesson || !this.dragStart) return;
    const M = this.M, was = this.dragStart;
    const c = [...this.implied].map((id) => M.con(id)).find((x) => x && !x.quiet && !this.noticed.has(x.id));
    if (!c) return;
    const ids = [...M.involved(c)].filter((id) => M.pt(id) && was.has(id));
    if (c.kind !== 'angle') for (const p of T.visiblePointIds(M)) if (was.has(p) && !ids.includes(p) && ids.length < 12) ids.push(p);
    let most = 0;
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
      const a = was.get(ids[i]), b = was.get(ids[j]), d0 = Math.hypot(a[0] - b[0], a[1] - b[1]), d1 = G.dist(M.pt(ids[i]), M.pt(ids[j]));
      if (d0 > 1e-6) most = Math.max(most, Math.abs(d1 / d0 - 1));
    }
    if (most < 0.18) return;
    this.noticed.add(c.id);
    this.pop(c.id);
    sound('goal');
    this.toast(`שמתם לב? הכול זז, ורק ${R.dimText(M, c)} לא השתנה`, 'wow');
  };

  App.cancelDrag = function () {
    if (!this.dragging) return;
    this.M.restore(this.dragStart);
    this.dragging = false;
    if (this.tool && this.tool.id === 'select') this.tool.st = null;
    this.snapVis = null;
    this.boxVis = null;
    this.updateCursor();
    this.analyze();
    if (this.motion) this.motion.restart();
    UI().update();
    this.render();
  };

  App.scheduleLive = function () {
    if (this._liveT) return;
    this._liveT = setTimeout(() => {
      this._liveT = 0;
      this.checkChallenge();
      UI().live();
    }, 90);
  };

  /* ---------- view ---------- */

  App.clampZoom = (s) => Math.max(1e-3, Math.min(1e4, s));
  App.viewState = function () { const V = this.view; return { cx: V.cx, cy: V.cy, s: V.s }; };
  App.viewMoved = function (v) { const V = this.view; return v.cx !== V.cx || v.cy !== V.cy || v.s !== V.s; };

  App.defaultView = function () {
    const V = this.view;
    V.cx = 45;
    V.cy = 30;
    V.s = Math.max(0.5, Math.min(V.W || 600, V.H || 400) / 200);
  };
  App.fitView = function () {
    if (this.M.isEmpty()) this.defaultView();
    else R.fit(Math.min(96, Math.max(36, Math.min(this.view.W, this.view.H) * 0.15)));
  };
  /** show the square of `size` units around (cx, cy) in the part of the stage that no card covers */
  /** the part of the page that no card or bar covers, in pixels */
  App.freeArea = function () {
    const V = this.view, q = this.lesson, card = !this.isFree() && !UI().docked(), flat = !!q && lowPage();
    // the bar at the bottom has two rows on a narrow page, but one while a question is open and no tool is in use
    const row = flat || (!!q && V.W <= 560 && q.def.kind !== 'build' && this.toolId === 'select');
    const b = { x0: 12, y0: 14, x1: V.W - 12, y1: V.H - (row ? 78 : V.W <= 560 ? 132 : V.W <= 860 ? 160 : 84) };
    if (card) {
      const side = V.W - 356, end = Math.max(66, UI().cardEnd()) + 8;
      if (flat || V.W > 760 || (V.W > 560 && Math.min(side - b.x0, b.y1 - b.y0) > Math.min(b.x1 - b.x0, b.y1 - end))) b.x1 = side;
      else b.y0 = b.y1 - end >= 130 ? end : 74; // under the card, if there is enough room for a picture there
    }
    return { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, w: Math.max(60, b.x1 - b.x0), h: Math.max(60, b.y1 - b.y0) };
  };
  /** the point (cx, cy) in the middle of the free part, where one unit takes s pixels */
  App.aim = function (cx, cy, s) {
    const V = this.view, b = this.freeArea();
    V.s = this.clampZoom(s);
    V.cx = cx + (V.W / 2 - b.x) / V.s;
    V.cy = cy - (V.H / 2 - b.y) / V.s;
    this.framed = [V.cx, V.cy, V.s];
  };
  App.showArea = function ([cx, cy, size]) {
    const b = this.freeArea();
    this.aim(cx, cy, Math.max(0.3, Math.min(b.w, b.h) / size));
  };
  /** is the page as it was framed, not moved or zoomed by hand? */
  App.isFramed = function () { const V = this.view, f = this.framed; return !!f && f[0] === V.cx && f[1] === V.cy && f[2] === V.s; };
  /** on a phone the card opened or folded, or the page has another size (resized): the picture moves with it */
  App.reframe = function (resized) {
    const V = this.view, on = this.challenge || this.machine || this.lesson;
    if (!on || (V.W > 760 && !resized) || !this.isFramed()) return;
    if (this.lesson) {
      this.lessonView();
      this.placeNumbers();
      const step = this.history[this.hIndex];
      if (step && !this.dragging) step.json = JSON.stringify(this.M.toJSON()); // that is not a step to undo
    } else this.showArea(on.def.view || [45, 30, 130]);
    this.render();
  };
  /** a saved view: the same centre, with a zoom that suits this screen, so a drawing from a computer fits a phone */
  App.setView = function (v) {
    if (!v || ![v.cx, v.cy, v.s].every((x) => typeof x === 'number' && isFinite(x)) || !(v.s > 0)) return false;
    const V = this.view, m = Math.min(V.W, V.H);
    V.cx = v.cx;
    V.cy = v.cy;
    V.s = this.clampZoom(typeof v.m === 'number' && v.m > 0 && m ? v.s * m / v.m : v.s);
    return true;
  };
  App.zoomAt = function (spt, f) {
    const V = this.view;
    const w = R.toW(spt);
    V.s = this.clampZoom(V.s * f);
    const w2 = R.toW(spt);
    V.cx += w.x - w2.x;
    V.cy += w.y - w2.y;
    this.render();
  };
  App.zoomBy = function (f) {
    this.zoomAt({ x: this.view.W / 2, y: this.view.H / 2 }, f);
  };

  /* ---------- motion ---------- */

  /** the sketch moves by itself, and every rule holds on the way */
  App.play = function () {
    if (this.motion || this.dragging) return;
    if (this.M.isEmpty()) { this.toast('קודם מציירים משהו, ואז רואים אותו זז', 'info'); return; }
    if (this.toolId !== 'select' && this.toolId !== 'paint') this.setTool('select');
    const one = this.sel.size === 1 ? [...this.sel][0] : '', m = this.machine;
    const mo = new MG.Motion(this, { drive: m && m.drive, amp: m && m.def.amp, lead: one[0] === 'p' ? one.slice(2) : null });
    if (mo.mode === 'still') {
      sound('oops');
      this.toast('אין לאן לזוז: הכול נעוץ במקום. מחקו חוק או מידה, ונסו שוב', 'info');
      return;
    }
    this.motion = mo;
    this._last = 0;
    this._playT = performance.now();
    sound('hop');
    requestAnimationFrame((t) => this.tick(t));
    UI().update();
    this.refreshHint();
  };

  App.stopPlay = function (opts) {
    if (!this.motion) return;
    this.motion = null;
    if (opts && opts.silent) return;
    const step = this.hIndex;
    this.commit();
    if (this._stopTip || !this.isFree() || this.hIndex === step) return;
    this._stopTip = true;
    this.toast('רוצים את הציור כמו שהיה לפני התנועה? לחצו על ביטול', 'info');
  };

  App.togglePlay = function () { if (this.motion) this.stopPlay(); else this.play(); };

  App.tick = function (now) {
    const mo = this.motion;
    if (!mo) return;
    requestAnimationFrame((t) => this.tick(t));
    const dt = Math.min(0.1, (now - (this._last || now)) / 1000);
    this._last = now;
    if (this.dragging || !dt) return; // the hand leads
    const n = Math.max(1, Math.round(dt * 60));
    let moved = false;
    for (let i = 0; i < n; i++) moved = mo.step(dt / n) || moved;
    if (mo.still) {
      if (mo.o.drive) { mo.o.drive = null; mo.restart(); return; } // its parts were changed, so it goes its own way
      this.stopPlay();
      this.toast('זה לא מצליח להמשיך לזוז מכאן. נסו לגרור נקודה, ואז שוב', 'info');
      return;
    }
    this.render();
    this.scheduleLive();
    if (!this._traceTip && this.isFree() && now - this._playT > 3500) {
      this._traceTip = true;
      if (![...this.M.points.values()].some((p) => p.trace)) this.toast('רוצים שהתנועה תצייר? לחצו על נקודה ובחרו «עקבות»', 'info');
    }
  };

  /** 0 for none, or how many parts the picture has */
  App.MIRRORS = [0, 2, 3, 4, 6, 8, 12];
  App.setMirror = function (n) {
    if (n === this.mirror) return;
    this.mirror = n;
    sound(n ? 'star' : 'undo');
    this.fitView();
    this.save();
    UI().update();
    this.render();
  };

  /** pieces of paper jump out of a place in the sketch */
  App.sparkle = function (p, n) {
    const r = R.canvas.getBoundingClientRect(), q = R.toS(p);
    MG.Fx.burst(r.left + q.x, r.top + q.y, n || 12);
  };

  /* ---------- discoveries ---------- */

  /** a theorem has appeared in the free drawing: it gets its card in the album */
  App.discover = function () {
    if (!this.isFree() || this.M.isEmpty()) return;
    const found = MG.Cards.detect(this.M, this.album);
    for (const c of found) this.unlock(c.id);
    if (!found.length) return;
    sound('find');
    UI().found(found[0]);
  };
  App.unlock = function (id) {
    if (this.album[id] || !MG.Cards.get(id)) return;
    this.album[id] = 1;
    store.set(KEY_ALBUM, this.album);
  };

  /* ---------- the free drawing, a challenge, or a machine ---------- */

  App.isFree = function () { return !this.challenge && !this.machine && !this.lesson; };
  const narrow = () => !!(window.matchMedia && matchMedia('(max-width: 640px)').matches);
  /** a phone on its side: the card of a question is beside the drawing, and the bar is one low row (as in the styles) */
  const lowPage = () => !!(window.matchMedia && matchMedia('(max-height: 480px) and (min-width: 561px)').matches);

  App.keepFree = function () {
    const V = this.view;
    this.free = { sketch: this.M.toJSON(), view: { cx: V.cx, cy: V.cy, s: V.s, m: Math.min(V.W, V.H) || 0 }, mirror: this.mirror };
    store.set(KEY_FREE, this.free);
  };

  /** clear the table for something else; the free drawing is put aside, and comes back with openFree */
  App.clearTable = function () {
    this.stopPlay({ silent: true });
    UI().hush();
    if (this.isFree()) this.keepFree();
    this.setTool('select');
    clearTimeout(this._doneT);
    this.challenge = this.machine = this.lesson = this.focus = this.stars = this.props = this.anim = this.hover = null;
    this.mirror = 0;
    this.M.clear();
    for (const x of [this.traces, this.travel, this.sel, this.pops, this.noticed]) x.clear();
    this.history = [];
    this.hIndex = -1;
    this.seqHigh = 1;
    this.wasFull = false;
  };

  App.openFree = function () {
    if (this.isFree()) return;
    const f = this.free;
    this.clearTable();
    if (f && f.sketch && f.sketch.app === 'mehuga') {
      this.M.load(f.sketch);
      S.solve(this.M, { maxIter: 60 });
      this.mirror = this.MIRRORS.includes(f.mirror) ? f.mirror : 0;
      if (!this.setView(f.view)) this.fitView();
    } else { this.sample(); this.fitView(); }
    this.commit({ silent: true });
  };

  /** the stars and the little pictures that come with a challenge or a machine */
  App.dress = function () {
    const ch = this.challenge, m = this.machine || this.lesson, def = ch ? ch.def : m ? m.def : null;
    this.stars = ch && def.stars ? def.stars.map(([x, y]) => ({ x, y, on: false, t0: 0 })) : null;
    this.props = def && def.props ? def.props((ch ? ch.st.ids : m.ids) || {}) : null;
  };

  App.restart = function () {
    if (this.challenge) this.startChallenge(this.challenge.id);
    else if (this.machine) this.openMachine(this.machine.kind, this.machine.id, this.machine.st);
    else if (this.lesson) this.startQuestion(this.lesson.id, this.lesson.i, this.lesson.seed);
  };

  /* ---------- challenges ---------- */

  App.findChallenge = (id) => MG.Challenges.list.find((c) => c.id === id) || null;

  App.startChallenge = function (id) {
    const def = this.findChallenge(id);
    if (!def) return;
    this.clearTable();
    const st = { ids: def.setup ? def.setup(this.M) || {} : {} };
    this.challenge = { id, def, st, results: [], seen: null, readout: '', celebrated: false, hint: false, collapsed: narrow() && !def.guess };
    this.dress();
    this.challengeView();
    this.commit({ silent: true });
    this.challengeView(); // again, now that the size of its card is known
    if (def.tool) this.setTool(def.tool); // an empty page: the pencil is already in hand
  };

  App.challengeView = function () { this.showArea(this.challenge.def.view || [45, 30, 130]); };

  App.nextChallenge = function () {
    const list = MG.Challenges.list;
    const cur = this.challenge ? list.findIndex((c) => c.id === this.challenge.id) : -1;
    for (let i = 1; i <= list.length; i++) {
      const c = list[(cur + i) % list.length];
      if (!this.progress[c.id]) return c.id;
    }
    return list[(cur + 1) % list.length].id;
  };

  App.guess = function (i) {
    const ch = this.challenge;
    if (!ch || !ch.def.guess || ch.st.guess != null || !ch.def.guess.options[i]) return;
    ch.st.guess = i;
    // what was moved before the guess doesn't count
    this.travel.clear();
    this.traces.clear();
    ch.collapsed = narrow();
    this.toast('ניחשתם! עכשיו גררו, וגלו מה באמת קורה', 'info');
    this.checkChallenge();
    this.save();
    UI().update();
    if (ch.collapsed) this.challengeView(); // the card folds, and the drawing gets its place
    this.refreshHint();
    this.render();
  };

  App.worldDone = function (w) { return MG.Challenges.list.every((c) => c.world !== w || this.progress[c.id]); };
  /** every finished world gives חוגי a hat; wear puts it on, or takes it off */
  App.wear = function (name) {
    this.hat = this.hat === name ? null : name;
    store.set(KEY_HAT, this.hat);
    UI().repaint();
  };

  App.checkChallenge = function () {
    const ch = this.challenge;
    if (!ch || !this.A) return;
    const ctx = { M: this.M, A: this.A, st: ch.st, travel: this.travel, traces: this.traces }, def = ch.def;
    let res;
    try { res = def.check(ctx).map(Boolean); } catch (e) { res = def.goals.map(() => false); }
    ch.results = res;
    try { ch.readout = def.readout ? def.readout(ctx) || '' : ''; } catch (e) { ch.readout = ''; }
    const first = !ch.seen, fresh = res.some((r, i) => r && !first && !ch.seen.has(i));
    ch.seen = ch.seen || new Set();
    res.forEach((r, i) => { if (r) ch.seen.add(i); });
    let star = false;
    (this.stars || []).forEach((s, i) => {
      const on = !!(ch.st.on || [])[i];
      if (on && !s.on && !first) { s.t0 = performance.now(); star = true; this.sparkle(s, 8); }
      s.on = on;
    });
    const all = res.length > 0 && res.every(Boolean), won = all && !ch.celebrated && !this.dragging && !(def.hand && this.motion);
    if (won) {
      ch.celebrated = true;
      const had = this.worldDone(def.world);
      this.progress[ch.id] = true;
      store.set(KEY_PROGRESS, this.progress);
      const world = !had && this.worldDone(def.world) ? MG.Challenges.WORLDS.find((w) => w.id === def.world) : null;
      ch.prize = { card: def.card && !this.album[def.card] ? def.card : null, world };
      if (def.card) this.unlock(def.card);
      if (world && this.hat !== world.hat) this.wear(world.hat);
      clearTimeout(this._doneT);
      this._doneT = setTimeout(() => {
        if (this.challenge !== ch) return;
        this.stopPlay();
        this.setTool('select');
        UI().openModal('done');
      }, 700);
    } else if (star) sound('star');
    else if (fresh && !ch.celebrated) { sound('goal'); UI().cheer(); }
  };

  /* ---------- questions and tasks by grade and topic ---------- */

  const newSeed = () => 1 + Math.floor(Math.random() * 1e6);
  App.saveLearn = function () { store.set(KEY_LEARN, this.learn); };
  /** the answered questions of a topic: {place: 2 when it was right at once, without a hint, and 1 otherwise} */
  App.answered = function (id) { return this.learn.done[id] || {}; };
  /** the first question that was not answered yet, after question i; null when there is none */
  App.openQuestion = function (id, i = -1) {
    const done = this.answered(id), n = L.topic(id).items.length;
    for (let k = 1; k <= n; k++) if (!done[(i + k + n) % n]) return (i + k + n) % n;
    return null;
  };

  /** question i of a topic (or the first that is still open). seed: its numbers; without one, those it had before, or new ones */
  App.startQuestion = function (id, i, seed) {
    const topic = L.topic(id);
    if (!topic) return;
    if (!topic.items[i]) i = this.openQuestion(id) || 0;
    const key = id + '/' + i;
    seed = this.seeds[key] = seed || this.seeds[key] || newSeed();
    this.clearTable();
    this.learn.grade = topic.grade;
    this.saveLearn();
    this.lesson = this.newLesson(topic, i, seed);
    this.dress();
    this.lessonView();
    UI().update();
    this.lessonView(); // again, now that the size of its card is known
    this.commit({ silent: true });
    if (this.lesson.def.tool) this.setTool(this.lesson.def.tool);
    this.render();
    UI().askNumber();
  };
  /** the state of a question that was just opened, with its figure on the page */
  App.newLesson = function (topic, i, seed) {
    const def = L.make(topic, i, seed), ids = def.draw(this.M);
    return {
      id: topic.id, topic, i, seed, def, ids, tries: 0, stage: 0, typed: '', out: [], said: null, done: false, end: false, collapsed: false,
      goals: def.kind === 'build' ? def.test(this.M, ids).map((g) => g[0]) : null, results: null, // results: from the first check on, which goals are met
      over: this.openQuestion(topic.id) == null, // all of the topic was answered before
    };
  };
  /** all of the figure; on a narrow page as large as it can be, and in a task with room to draw */
  App.lessonView = function () {
    const { def, ids } = this.lesson, b = this.freeArea();
    if (this.view.W > 760 || def.kind === 'build') this.showArea(def.seen(this.M, ids));
    else this.aim(...def.fit(this.M, ids, b.w, b.h));
  };
  /** the numbers of the figure, so that they don't cover each other in the shape and the size it has now */
  App.placeNumbers = function () {
    if (!this.lesson) return;
    const V = this.view, b = this.freeArea(), { def, ids } = this.lesson;
    def.place(this.M, ids, V.s, [V.cx + (b.x - V.W / 2) / V.s, V.cy - (b.y - V.H / 2) / V.s, b.w / V.s, b.h / V.s]);
  };

  /** the question that comes next, or null at the end of the topic */
  App.nextQuestion = function () {
    const on = this.lesson, i = this.openQuestion(on.id, on.i);
    return i == null && on.over && on.i + 1 < on.topic.items.length ? on.i + 1 : i;
  };
  /** the next topic of this grade that has open questions */
  App.nextTopic = function () {
    const t = this.lesson.topic, list = L.of(t.grade), k = list.indexOf(t);
    return [...list.slice(k + 1), ...list.slice(0, k)].find((x) => this.openQuestion(x.id) != null) || null;
  };
  /** the same question with other numbers */
  App.another = function () {
    const on = this.lesson, was = L.sign(on.def);
    let seed = newSeed();
    for (let k = 0; k < 40 && L.sign(L.make(on.topic, on.i, seed)) === was; k++) seed = newSeed();
    this.startQuestion(on.id, on.i, seed);
  };

  /**
   * What is said under the question. type: 'ok', 'no', 'hint', or 'note' for something that is no answer.
   * at: the names of the parts of the drawing that it is about; they light up.
   */
  App.explain = function (type, x) {
    const on = this.lesson, { say, at } = L.tell(x);
    on.said = { type, say, at };
    this.light();
    this.save();
    UI().update();
    this.reframe();
    this.refreshHint();
    this.render();
  };
  App.light = function () {
    const on = this.lesson, at = on && on.said && on.said.at;
    this.focus = at ? new Set(at.split(' ').map((n) => on.ids[n]).filter(Boolean)) : null;
  };
  /** the next step of the explanation; the last one is the whole calculation */
  App.nextCheck = function () {
    const on = this.lesson, list = on.def.checks;
    on.stage = Math.min(on.stage + 1, list.length);
    return list[on.stage - 1];
  };
  App.hint = function () {
    if (!this.lesson || this.lesson.done) return;
    this.explain('hint', this.nextCheck());
  };

  App.wrong = function (x) {
    this.lesson.tries++;
    sound('oops');
    this.explain('no', x || this.nextCheck());
  };
  App.right = function (at) {
    const on = this.lesson, done = this.learn.done[on.id] || (this.learn.done[on.id] = {});
    on.done = true;
    done[on.i] = Math.max(done[on.i] || 0, on.tries || on.stage ? 1 : 2);
    delete this.seeds[on.id + '/' + on.i];
    this.saveLearn();
    on.end = this.nextQuestion() == null;
    sound(on.end ? 'win' : 'goal');
    UI().cheer();
    if (this.toolId !== 'select') this.setTool('select');
    const why = L.tell(on.def.why);
    this.explain('ok', [why.say, at || why.at]);
  };

  /** a number was typed; it can be a calculation, and the unit may be next to it */
  App.answerNumber = function (text) {
    const on = this.lesson;
    if (!on || on.done || on.def.kind !== 'num') return;
    on.typed = text;
    const v = UI().parseExpr(text.replace(/[°²\u0590-\u05ff"']|cm/g, ''));
    if (v == null) { this.explain('note', text.trim() ? 'את זה לא הצלחתי לקרוא. כתבו מספר, למשל 12.5' : 'כתבו את התשובה בשדה, ואז לחצו «בדיקה».'); return; }
    const res = L.judge(on.def, v, this.M, on.ids);
    if (res.ok) this.right();
    else this.wrong(res.known ? [res.say, res.at] : null);
  };
  /** one of the options was chosen */
  App.choose = function (i) {
    const on = this.lesson, o = on && !on.done && on.def.options && on.def.options[i];
    if (!o) return;
    if (o.length === 1) { this.right(); return; }
    if (!on.out.includes(i)) on.out.push(i);
    this.wrong(o.slice(1));
  };
  /** a line of the drawing is the answer. Returns false when the click is about something else */
  App.pickLine = function (key) {
    const on = this.lesson;
    if (!on || on.done || on.def.kind !== 'pick') return false;
    const id = key[0] === 'k' ? (this.M.con(key.slice(2)) || {}).ent : key.slice(2), name = Object.keys(on.ids).find((n) => n.length === 2 && on.ids[n] === id);
    if (!name) return false;
    this.sel.clear();
    const why = on.def.wrong || {}, say = why[name] || why[name[1] + name[0]];
    if (on.ids[on.def.want] === id) this.right(name);
    else this.wrong(say ? [say, name] : null);
    return true;
  };
  /** what was drawn. asked: the button was pressed; after that the goals follow every change */
  App.checkTask = function (asked) {
    const on = this.lesson;
    if (!on || on.done || on.def.kind !== 'build') return;
    let res = null, x = 'חלק מהציור שקיבלתם נמחק. החזירו אותו עם כפתור הביטול, או התחילו מהתחלה.';
    try {
      res = on.def.test(this.M, on.ids);
      const bad = res.find((g) => !g[1]);
      x = bad ? [typeof bad[2] === 'function' ? bad[2]() : bad[2], bad[3]] : null;
    } catch (e) { res = null; /* a part of the given drawing is gone */ }
    const was = on.results || [];
    on.results = on.goals.map((g, k) => !!res && !!res[k][1]);
    if (!x) { this.right(); return; }
    if (asked) { this.wrong(x); return; }
    if (on.results.some((ok, k) => ok && !was[k])) sound('goal');
    this.explain('no', x);
  };

  /* ---------- wonders, and cards to play with ---------- */

  App.openMachine = function (kind, id, st, folded = narrow()) {
    const def = kind === 'wonder' ? MG.Wonders.list.find((w) => w.id === id) : MG.Cards.get(id);
    if (!def) return;
    this.clearTable();
    if (kind === 'wonder') this.machine = Object.assign({ kind, id, def, collapsed: folded }, MG.Wonders.open(def, this.M, st));
    else { def.build(this.M); this.machine = { kind, id, def, ids: {}, st: {}, drive: null, collapsed: folded }; }
    this.mirror = def.mirrorOf ? def.mirrorOf(this.machine.st) : def.mirror || 0;
    this.dress();
    this.showArea(def.view);
    this.commit({ silent: true });
    this.showArea(def.view); // again, now that the size of its card is known
    if (kind === 'wonder' && !reduceMotion()) this.play();
  };

  /** the same machine with other sizes and colours */
  App.shuffle = function () {
    const m = this.machine;
    if (!m || !m.def.shuffle) return;
    this.openMachine(m.kind, m.id, m.def.shuffle(m.st), m.collapsed);
    this.play();
    UI().update();
    sound('find');
  };

  /* ---------- files ---------- */

  /** something new on the page of the free drawing; the step can be undone */
  App.replaceSketch = function (fill, msg, kind) {
    this.openFree();
    this.stopPlay({ silent: true });
    const view = this.viewState();
    this.setTool('select');
    this.M.clear();
    this.M.seq = this.seqHigh;
    fill();
    this.mirror = 0;
    this.traces.clear();
    this.sel.clear();
    this.fitView();
    this.commit({ silent: true, view });
    this.toast(msg, kind || 'info');
  };

  App.newSketch = function () {
    if (this.isFree() && this.M.isEmpty()) { this.toast('הדף כבר ריק', 'info'); return; }
    this.replaceSketch(() => {}, 'דף חדש! אפשר לחזור לציור הקודם עם כפתור הביטול');
  };

  App.openData = function (data) {
    if (!data || data.app !== 'mehuga') { this.toast('הקובץ הזה הוא לא ציור של מחוגה', 'warn'); return; }
    this.replaceSketch(() => {
      this.M.load(data);
      this.M.seq = Math.max(this.M.seq, this.seqHigh);
      S.solve(this.M, { maxIter: 60 });
    }, 'הציור נפתח', 'ok');
  };

  App.openFile = function (file) {
    if (!file) return;
    if (file.size > 5e6) { this.toast('הקובץ גדול מדי', 'warn'); return; }
    const rd = new FileReader();
    rd.onload = () => {
      let data = null;
      try { data = JSON.parse(String(rd.result)); } catch (e) { data = null; }
      this.openData(data);
    };
    rd.onerror = () => this.toast('לא הצלחתי לקרוא את הקובץ', 'warn');
    rd.readAsText(file);
  };

  App.fileName = function (ext) {
    const d = new Date();
    const two = (n) => String(n).padStart(2, '0');
    const on = this.challenge || this.machine || this.lesson, base = on ? 'mehuga-' + on.id : 'mehuga';
    return `${base}-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}.${ext}`;
  };

  App.canSave = function () { return !!this.downloads; };

  App.saveFile = async function (filename, data) {
    const dl = this.downloads;
    if (dl === 'native') {
      const blob = data instanceof Blob ? data : new Blob([data], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      return;
    }
    if (!dl) { this.toast('שמירת קבצים אינה זמינה כאן', 'warn'); return; }
    try {
      const r = await dl.save({ filename, data });
      if (r && r.status === 'saved') this.toast('הקובץ נשמר', 'ok');
    } catch (e) {
      const code = e && e.code;
      if (code === 'declined') return;
      if (code === 'rate_limited') { this.toast('רגע, נסו שוב בעוד כמה שניות', 'info'); return; }
      if (code === 'host_unavailable') this.toast('כאן אי אפשר לשמור קבצים. פתחו את הדף בדפדפן או במחשב', 'warn');
      else this.toast('לא הצלחתי לשמור את הקובץ', 'warn');
      if (code !== 'bad_request' && code !== 'too_large') { this.downloads = null; UI().update(); }
    }
  };

  App.saveJSON = function () {
    if (!this.canSave()) return;
    return this.saveFile(this.fileName('json'), JSON.stringify(this.M.toJSON(), null, 1));
  };
  App.exportPNG = async function () {
    if (!this.canSave()) return;
    if (this.M.isEmpty()) { this.toast('אין עדיין מה לשמור כתמונה', 'info'); return; }
    const blob = await R.exportPNG();
    if (blob) await this.saveFile(this.fileName('png'), blob);
  };

  App.initDownloads = async function () {
    const cl = window.claude;
    if (!cl || typeof cl.use !== 'function') { this.downloads = 'native'; UI().update(); return; }
    this.downloads = null;
    try { this.downloads = (await cl.use('downloads')) || null; } catch (e) { this.downloads = null; }
    UI().update();
  };

  /* ---------- saving state ---------- */

  App.state = function () {
    const ch = this.challenge, m = this.machine, q = this.lesson;
    const V = this.view;
    return {
      v: 1,
      sketch: this.M.toJSON(),
      view: { cx: V.cx, cy: V.cy, s: V.s, m: Math.min(V.W, V.H) || 0, auto: this.isFramed() },
      prefs: Object.assign({}, this.prefs),
      mirror: this.mirror,
      challenge: ch ? { id: ch.id, st: ch.st, celebrated: ch.celebrated, collapsed: !!ch.collapsed } : null,
      machine: m ? { kind: m.kind, id: m.id, ids: m.ids, st: m.st, collapsed: !!m.collapsed } : null,
      lesson: q ? { id: q.id, i: q.i, seed: q.seed, ask: q.def.ask, ids: q.ids, tries: q.tries, stage: q.stage, typed: q.typed, out: q.out, said: q.said, goals: q.goals, results: q.results, done: q.done, end: q.end, over: q.over, collapsed: q.collapsed } : null,
    };
  };

  App.save = function () {
    clearTimeout(this._saveT);
    this._saveT = setTimeout(() => store.set(KEY_SAVE, this.state()), 350);
  };

  App.restoreState = function (st) {
    if (!st || typeof st !== 'object' || !st.sketch || st.sketch.app !== 'mehuga') return false;
    const plain = (x) => (x && typeof x === 'object' ? x : {}), q = plain(st.lesson), topic = L.topic(q.id);
    if (st.lesson && !(topic && topic.items[q.i])) { // a question that is not here any more: back to the free drawing
      const f = plain(st.free || this.free);
      if (!f.sketch) return false;
      st = Object.assign({}, st, { sketch: f.sketch, view: f.view, mirror: f.mirror, lesson: null });
    }
    this.M.load(st.sketch);
    S.solve(this.M, { maxIter: 60 });
    for (const k of Object.keys(this.prefs)) if (typeof plain(st.prefs)[k] === 'boolean') this.prefs[k] = st.prefs[k];
    if (this.MIRRORS.includes(st.mirror)) this.mirror = st.mirror;
    if (st.free) this.free = st.free;
    const c = st.challenge && this.findChallenge(st.challenge.id), m = st.machine;
    if (c) {
      this.challenge = {
        id: c.id, def: c, st: Object.assign({ ids: {} }, plain(st.challenge.st)), results: [], seen: null, readout: '',
        celebrated: !!st.challenge.celebrated, hint: false, collapsed: !!st.challenge.collapsed || narrow() && !(c.guess && plain(st.challenge.st).guess == null),
      };
    } else if (m) {
      const def = m.kind === 'wonder' ? MG.Wonders.list.find((w) => w.id === m.id) : MG.Cards.get(m.id), ids = plain(m.ids), k = plain(m.st);
      if (def) this.machine = { kind: m.kind, id: m.id, def, ids, st: k, drive: def.drive ? (t) => def.drive(t, this.M, ids, k) : null, collapsed: !!m.collapsed || narrow() };
    } else if (st.lesson) {
      const def = L.make(topic, q.i, q.seed), same = def.ask === q.ask; // the question may have been changed since
      if (!same) { this.M.clear(); st = Object.assign({}, st, { view: null }); }
      this.lesson = same ? Object.assign({}, q, { topic, def }) : this.newLesson(topic, q.i, q.seed);
      if (!q.done) this.seeds[q.id + '/' + q.i] = q.seed;
      this.light();
    }
    this.dress();
    this._restoredView = st.view;
    return true;
  };

  App.loadSample = function () {
    this.replaceSketch(() => this.sample(), 'הנה דג! גררו את הסנפירים שלו, או לחצו על «תנועה»');
  };

  /** the first thing on the page: a fish whose rules keep it a fish however it is pulled */
  App.sample = function (M) {
    M = M || this.M;
    M.clear();
    M.seq = Math.max(M.seq, this.seqHigh);
    const body = K.shape(M, [[12, 34], [46, 56], [78, 34], [46, 12]], 5), tail = K.shape(M, [body.p[2], [102, 54], [102, 14]], 2);
    const eq = (a, b) => K.rule(M, { type: 'equalLength', l1: a, l2: b });
    eq(body.l[0], body.l[3]);
    eq(body.l[1], body.l[2]);
    eq(tail.l[0], tail.l[2]);
    const disc = (x, y, r, col) => { const e = M.addCircle(K.pt(M, x, y), r); e.col = col; return e; };
    disc(32, 38, 5, 0);
    disc(5, 60, 5, 6);
    disc(14, 74, 3.4, 6);
  };

  /* ---------- theme ---------- */

  App.applyTheme = function () {
    const root = document.documentElement;
    const t = root.getAttribute('data-theme');
    const dark = t === 'dark' || (t !== 'light' && !!(window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches));
    root.classList.toggle('dark', dark);
    R.readColors();
    if (R.canvas) this.render();
    UI().repaint();
  };

  /* ---------- input ---------- */

  const input = { pointers: new Map(), pan: null, pinch: null, space: false, ignore: false };
  App.input = input;

  function bindCanvas(cv) {
    const spt = (e) => {
      const r = cv.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const mk = (e, button) => ({
      spt: spt(e), button: button == null ? e.button : button, shift: e.shiftKey, alt: e.altKey,
      ctrl: e.ctrlKey || e.metaKey, type: e.pointerType,
    });
    const pinchState = () => {
      const [a, b] = [...input.pointers.values()];
      return { mid: G.mid(a, b), d: Math.max(10, G.dist(a, b)) };
    };

    cv.addEventListener('pointerdown', (e) => {
      App.lastPointerType = e.pointerType || 'mouse';
      const ae = document.activeElement;
      if (ae && ae !== document.body && ae !== cv && typeof ae.blur === 'function') ae.blur();
      UI().closeMenu();
      try { cv.setPointerCapture(e.pointerId); } catch (err) { /* not capturable */ }
      input.pointers.set(e.pointerId, spt(e));
      if (input.pointers.size === 2) {
        App.cancelGesture();
        const st = pinchState();
        input.pinch = { mid: st.mid, d: st.d };
        input.pan = null;
        return;
      }
      if (input.pointers.size > 2) return;
      if (e.button === 1 || e.button === 2 || (e.button === 0 && input.space)) {
        input.pan = { at: spt(e), cx: App.view.cx, cy: App.view.cy };
        App.updateCursor();
        e.preventDefault();
        return;
      }
      if (e.button !== 0) return;
      App.lastClick = spt(e);
      if (App.tool.down) App.tool.down(mk(e));
    });

    cv.addEventListener('pointermove', (e) => {
      if (e.pointerType) App.lastPointerType = e.pointerType;
      if (input.pointers.has(e.pointerId)) input.pointers.set(e.pointerId, spt(e));
      if (input.pinch) {
        if (input.pointers.size < 2) return;
        const st = pinchState(), V = App.view;
        const w = R.toW(input.pinch.mid);
        V.s = App.clampZoom(V.s * (st.d / input.pinch.d));
        const w2 = R.toW(st.mid);
        V.cx += w.x - w2.x;
        V.cy += w.y - w2.y;
        input.pinch = st;
        App.render();
        return;
      }
      if (input.pan) {
        const q = spt(e), V = App.view;
        V.cx = input.pan.cx - (q.x - input.pan.at.x) / V.s;
        V.cy = input.pan.cy + (q.y - input.pan.at.y) / V.s;
        App.render();
        return;
      }
      if (input.ignore) return;
      if (e.pointerType === 'touch' && !input.pointers.has(e.pointerId)) return;
      if (App.tool.move) App.tool.move(mk(e));
    });

    const finish = (e, cancelled) => {
      const had = input.pointers.delete(e.pointerId);
      if (input.pinch) {
        if (input.pointers.size < 2) { input.pinch = null; input.ignore = input.pointers.size > 0; }
        return;
      }
      if (input.pan) {
        if (!input.pointers.size) { input.pan = null; App.updateCursor(); }
        return;
      }
      if (input.ignore) { if (!input.pointers.size) input.ignore = false; return; }
      if (!had) return;
      if (cancelled) { App.cancelGesture(); return; }
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (App.tool.up) App.tool.up(mk(e, 0));
    };
    cv.addEventListener('pointerup', (e) => finish(e, false));
    cv.addEventListener('pointercancel', (e) => finish(e, true));
    cv.addEventListener('pointerleave', () => {
      if (!input.pointers.size && (App.toolId === 'select' || App.toolId === 'paint')) App.setHover(null);
    });
    cv.addEventListener('contextmenu', (e) => e.preventDefault());

    cv.addEventListener('dblclick', (e) => {
      const q = spt(e);
      if (App.toolId === 'select') {
        const key = T.pick(q);
        if (key && key[0] === 'k') {
          const c = App.M.con(key.slice(2));
          if (c && c.type === 'dim') {
            App.sel = new Set([key]);
            App.selChanged();
            UI().focusDim(c.id, true);
          }
        } else if (key && key[0] === 'e') App.selectChain(key.slice(2));
        return;
      }
      if (App.tool.dbl) App.tool.dbl(mk(e));
    });

    cv.addEventListener('wheel', (e) => {
      e.preventDefault();
      const k = e.deltaMode === 1 ? 0.05 : e.deltaMode === 2 ? 1 : 0.0016;
      App.zoomAt(spt(e), Math.exp(-e.deltaY * k));
    }, { passive: false });
  }

  function bindKeys() {
    window.addEventListener('keydown', (e) => {
      const t = e.target;
      const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
      if (UI().modalOpen()) {
        if (e.key === 'Escape') { e.preventDefault(); UI().closeModal(); }
        return;
      }
      if (MG.Pages.isOpen()) {
        if (e.key === 'Escape') { e.preventDefault(); MG.Pages.close(); }
        return;
      }
      if (UI().menuOpen() && e.key === 'Escape') { e.preventDefault(); UI().closeMenu(); return; }
      if (typing) return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod) {
        if (e.code === 'KeyZ') { e.preventDefault(); if (e.shiftKey) App.redo(); else App.undo(); }
        else if (e.code === 'KeyY') { e.preventDefault(); App.redo(); }
        else if (e.code === 'KeyS') { e.preventDefault(); App.saveJSON(); }
        else if (e.code === 'KeyO') { e.preventDefault(); UI().openFilePicker(); }
        else if (e.code === 'KeyA') { e.preventDefault(); App.selectAll(); }
        return;
      }
      if (e.altKey) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (!input.space) { input.space = true; App.updateCursor(); }
        return;
      }
      // with a line or a measurement selected, a typed number goes straight into its field
      if (App.toolId === 'select' && App.sel.size && /^[0-9.,]$/.test(e.key) && UI().focusSize()) return;
      if (App.toolId === 'select' && !App.sel.size && /^[0-9.,]$/.test(e.key) && UI().toAnswer()) return; // the answer to an open question
      if (App.tool.key && App.tool.key(e)) { e.preventDefault(); return; }
      if (e.key === 'Escape') { App.escape(); return; }
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); App.deleteSelection(); return; }
      if (App.toolId === 'regular' && ['+', '=', '-', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
        e.preventDefault();
        UI().stepSides(e.key === '+' || e.key === '=' || e.key === 'ArrowUp' ? 1 : -1);
        return;
      }
      const tool = TOOL_KEYS[e.code];
      if (tool) { App.setTool(tool); return; }
      if (e.code === 'KeyF') { App.fitView(); App.render(); return; }
      if (e.code === 'KeyM') { App.togglePlay(); return; }
      const rel = { KeyH: 'horizontal', KeyV: 'vertical', KeyE: 'equal' }[e.code];
      if (rel && App.toolId === 'select') App.applyRelation(rel);
    });
    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space') { input.space = false; App.updateCursor(); }
    });
    window.addEventListener('blur', () => { input.space = false; App.updateCursor(); });
  }

  /* ---------- boot ---------- */

  /** a link can lead straight to a page, a challenge or a question: …/#map, …/#pythagoras, …/#learn/8 */
  App.route = function (name) {
    if (!name) return false;
    if (UI().modalOpen()) UI().closeModal();
    const parts = name.split('/'), topic = parts[0] === 'learn' && parts.map(L.topic).find(Boolean);
    if (topic) { // …/#learn/8/pythagoras8/3
      const i = parseInt(parts[parts.indexOf(topic.id) + 1], 10) - 1, on = this.lesson;
      MG.Pages.close();
      if (!on || on.id !== topic.id || (i >= 0 && on.i !== i)) this.startQuestion(topic.id, i);
    } else if (MG.Pages.has(parts[0])) MG.Pages.open(parts[0], parts[1]);
    else if (name === 'free') { MG.Pages.close(); this.openFree(); }
    else if (this.findChallenge(name)) {
      MG.Pages.close();
      if (!this.challenge || this.challenge.id !== name) this.startChallenge(name);
    } else return false;
    // a page that is opened again later goes on from where it was
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* not our address bar */ }
    return true;
  };

  function start(hot) {
    const cv = document.getElementById('cv');
    App.tool = T.tools.select;
    MG.Sound.init();
    MG.Fx.init(document.getElementById('fx'));
    R.readColors();
    UI().init();
    R.init(cv);
    R.canvas = cv;
    App.progress = store.get(KEY_PROGRESS) || {};
    App.album = store.get(KEY_ALBUM) || {};
    App.hat = store.get(KEY_HAT);
    App.free = store.get(KEY_FREE);
    App.learn = Object.assign({ grade: null, done: {} }, store.get(KEY_LEARN));
    const kept = hot && hot.sketch ? hot : null;
    const restored = App.restoreState(kept) || App.restoreState(store.get(KEY_SAVE));
    if (!restored) App.sample();
    MG.Sound.enabled = App.prefs.sound;
    UI().setPanel(App.prefs.panel);
    R.resize();
    const auto = App.lesson && (App._restoredView || { auto: true }).auto;
    if (auto || !App.setView(App._restoredView)) { if (App.challenge) App.challengeView(); else if (App.lesson) App.lessonView(); else App.fitView(); }
    App.setTool((App.lesson && !App.lesson.done && App.lesson.def.tool) || 'select');
    App.commit({ silent: true });
    if (auto) App.lessonView(); // again, now that the size of its card is known
    App.wasFull = App.isFull();
    App.applyTheme();

    bindCanvas(cv);
    bindKeys();
    const stage = document.getElementById('stage');
    const ro = new ResizeObserver(() => {
      R.resize();
      if (App.lesson) App.reframe(true);
      App.render();
    });
    ro.observe(stage);
    new MutationObserver(() => App.applyTheme()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    if (window.matchMedia) {
      const mq = matchMedia('(prefers-color-scheme: dark)');
      if (mq.addEventListener) mq.addEventListener('change', () => App.applyTheme());
    }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { App.render(); MG.Pages.repaint(); });
    window.addEventListener('pagehide', () => store.set(KEY_SAVE, App.state()));
    try { if (window.claude && window.claude.hot && window.claude.hot.snapshot) window.claude.hot.snapshot(() => Object.assign(App.state(), { free: App.free })); } catch (e) { /* no hot reload here */ }

    // a new visit starts at home; reloading the page goes on with the drawing
    let here = !!kept;
    try { here = here || !!sessionStorage.getItem('mehuga.here'); sessionStorage.setItem('mehuga.here', '1'); } catch (e) { /* always start at home */ }
    const place = () => { try { return decodeURIComponent(location.hash.slice(1)); } catch (e) { return ''; } };
    if (!App.route(place()) && !here) MG.Pages.open('home');
    window.addEventListener('hashchange', () => App.route(place()));
    App.initDownloads();
  }

  App.boot = function () {
    const hot = window.claude && window.claude.hot;
    if (hot && typeof hot.ready === 'function') hot.ready((d) => start(d || {}));
    else start((hot && hot.data) || {});
  };
})();
