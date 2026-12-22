/* מחוגה — tools: picking, snapping (inference) and the drawing tools */
(function () {
  'use strict';
  const MG = (globalThis.MG = globalThis.MG || {});
  const G = MG.G;
  const T = {};
  const App = () => MG.App;
  const R = () => MG.Render;
  const SNAP = 11, DRAG_START = 4, TAP = 6;

  /** a finger covers more and wobbles more than a mouse: wider targets, and a small slip is still a tap */
  const isTouch = () => App().lastPointerType === 'touch';
  const dragStart = () => (isTouch() ? 10 : DRAG_START);
  const tapMax = () => (isTouch() ? 14 : TAP);

  /** points that are drawn: endpoints, centres, free points and the origin */
  T.visiblePointIds = function (M) {
    const s = new Set(['O']);
    for (const e of M.entities.values()) if (!e.axis) for (const p of M.entityPoints(e)) s.add(p);
    for (const p of M.points.values()) if (p.standalone) s.add(p.id);
    return s;
  };

  /* ---------- picking ---------- */
  T.pick = function (spt, opts) {
    opts = opts || {};
    const A = App(), M = A.M, Rr = R(), touch = isTouch();
    let best = null;
    const consider = (key, d, pri) => {
      const score = d - pri;
      if (!best || score < best.score) best = { key, score };
    };
    // the priorities let a point win over the lines it ends, yet keep a line easy to tap along its length
    const ptMax = touch ? 24 : SNAP, ptPri = touch ? 12 : 20;
    for (const id of T.visiblePointIds(M)) {
      if (opts.skip && opts.skip.has(id)) continue;
      const p = M.pt(id), q = Rr.toS(p);
      const d = Math.hypot(q.x - spt.x, q.y - spt.y);
      // of points lying on top of each other, take one that can still move
      const stuck = p.fixed || (A.A && A.A.pointDet.get(id));
      if (d <= ptMax) consider('p:' + id, d + (stuck ? 0.01 : 0), ptPri);
    }
    if (!opts.geomOnly) {
      const pad = touch ? 10 : 3;
      for (const [cid, r] of Rr.hits.dims) {
        const dx = Math.max(r.x - spt.x, 0, spt.x - r.x - r.w), dy = Math.max(r.y - spt.y, 0, spt.y - r.y - r.h);
        const d = Math.hypot(dx, dy);
        if (d <= pad) consider('k:' + cid, d, touch ? 8 : 15);
      }
      if (A.prefs.relations) {
        for (const b of Rr.hits.badges) {
          const d = Math.max(Math.abs(b.x - spt.x), Math.abs(b.y - spt.y));
          if (d <= 10) consider('k:' + b.cid, d, touch ? -2 : 15);
        }
      }
    }
    const w = Rr.toW(spt), s = A.view.s;
    for (const e of M.entities.values()) {
      if (e.axis && !opts.axes) continue;
      let d;
      if (e.type === 'line') {
        const a = M.pt(e.p1), b = M.pt(e.p2);
        d = (e.axis ? G.distToLine(w, a, b) : G.distToSeg(w, a, b)) * s;
      } else d = Math.abs(G.dist(w, M.pt(e.c)) - e.r) * s;
      const max = touch ? (e.axis ? 9 : 20) : e.axis ? 5 : 8;
      if (d <= max) consider('e:' + e.id, d, e.axis ? -2 : 0);
    }
    return best ? best.key : null;
  };

  /** smallest closed shape around a world point */
  T.loopAt = function (w) {
    const A = App(), M = A.M;
    let best = null, area = Infinity;
    for (const lp of A.loops || M.loops()) {
      const pts = lp.pts.map((id) => M.pt(id));
      if (!pts.every(Boolean) || !G.pointInPolygon(w, pts)) continue;
      const a = Math.abs(G.polygonArea(pts));
      if (a < area) { area = a; best = lp; }
    }
    return best;
  };

  /* ---------- inference ---------- */
  /**
   * Where should a click land? Snaps to points, midpoints, curves, then
   * horizontal/vertical (opts.from) and alignment with other points.
   */
  T.infer = function (spt, opts) {
    opts = opts || {};
    const A = App(), M = A.M, Rr = R(), s = A.view.s;
    // wider while drawing with a finger; a dragged point stays strict so it doesn't stick to things by accident
    const wide = isTouch() && !opts.drag;
    const SNAP = wide ? 20 : 11, CURVE = wide ? 13 : 8, ALIGN = wide ? 9 : 7;
    const out = { w: Rr.toW(spt), snap: null, guides: [], badges: [], hv: null };
    const skip = opts.skip || new Set();
    const skipEnt = opts.skipEnt || new Set();
    const vis = T.visiblePointIds(M);

    let bp = null, bd = SNAP;
    for (const id of vis) {
      if (skip.has(id)) continue;
      const q = Rr.toS(M.pt(id));
      const d = Math.hypot(q.x - spt.x, q.y - spt.y);
      if (d < bd) { bd = d; bp = id; }
    }
    if (bp) {
      const p = M.pt(bp);
      out.w = { x: p.x, y: p.y };
      out.snap = { kind: 'point', id: bp };
      out.badges.push('coincident');
      return out;
    }

    let bm = null;
    bd = SNAP;
    for (const e of M.entities.values()) {
      if (e.type !== 'line' || e.axis || skipEnt.has(e.id)) continue;
      const m = G.mid(M.pt(e.p1), M.pt(e.p2));
      const q = Rr.toS(m);
      const d = Math.hypot(q.x - spt.x, q.y - spt.y);
      if (d < bd) { bd = d; bm = { e, m }; }
    }
    if (bm) {
      out.w = bm.m;
      out.snap = { kind: 'mid', l: bm.e.id };
      out.badges.push('midpoint');
      return out;
    }

    const w = out.w;
    let bc = null;
    bd = CURVE;
    for (const e of M.entities.values()) {
      if (skipEnt.has(e.id)) continue;
      if (e.type === 'line') {
        const a = M.pt(e.p1), b = M.pt(e.p2);
        const pr = G.project(w, a, b);
        if (!e.axis && (pr.t < -0.02 || pr.t > 1.02)) continue;
        const d = G.dist(w, pr) * s;
        if (d < bd) { bd = d; bc = { e, q: { x: pr.x, y: pr.y } }; }
      } else {
        const o = M.pt(e.c), dd = G.dist(w, o);
        if (dd < 1e-9) continue;
        const d = Math.abs(dd - e.r) * s;
        if (d < bd) { bd = d; bc = { e, q: G.add(o, G.mul(G.sub(w, o), e.r / dd)) }; }
      }
    }
    if (bc) {
      out.w = bc.q;
      out.snap = { kind: 'curve', e: bc.e.id };
      out.badges.push('onCurve');
      return out;
    }

    if (opts.from) {
      const f = opts.from, dx = w.x - f.x, dy = w.y - f.y;
      const ang = Math.abs(Math.atan2(dy, dx)), tol = 4 * G.DEG;
      if (Math.hypot(dx, dy) * s > 14) {
        if (ang < tol || Math.abs(ang - Math.PI) < tol) { out.w = { x: w.x, y: f.y }; out.hv = 'horizontal'; out.badges.push('horizontal'); }
        else if (Math.abs(ang - Math.PI / 2) < tol) { out.w = { x: f.x, y: w.y }; out.hv = 'vertical'; out.badges.push('vertical'); }
      }
    }

    const sp = Rr.toS(out.w);
    let gx = null, gy = null, dxb = ALIGN, dyb = ALIGN;
    for (const id of vis) {
      if (skip.has(id)) continue;
      const q = Rr.toS(M.pt(id));
      if (out.hv !== 'vertical' && Math.abs(q.x - sp.x) < dxb && Math.abs(q.y - sp.y) > 2) { dxb = Math.abs(q.x - sp.x); gx = id; }
      if (out.hv !== 'horizontal' && Math.abs(q.y - sp.y) < dyb && Math.abs(q.x - sp.x) > 2) { dyb = Math.abs(q.y - sp.y); gy = id; }
    }
    if (gx) { out.w.x = M.pt(gx).x; out.guides.push({ from: gx }); }
    if (gy) { out.w.y = M.pt(gy).y; out.guides.push({ from: gy }); }

    if (A.prefs.snap) {
      const st = Rr.gridStep();
      if (!gx && out.hv !== 'vertical') out.w.x = Math.round(out.w.x / st) * st;
      if (!gy && out.hv !== 'horizontal') out.w.y = Math.round(out.w.y / st) * st;
    }
    return out;
  };

  /** turn an inference into a point id (existing, or new with its relation) */
  T.resolvePoint = function (inf, opts) {
    const M = App().M;
    if (inf.snap && inf.snap.kind === 'point') return { id: inf.snap.id, existing: true, rels: [] };
    const p = M.addPoint(inf.w.x, inf.w.y, opts && opts.standalone ? { standalone: true } : null);
    const rels = [];
    if (inf.snap && inf.snap.kind === 'mid') rels.push({ type: 'midpoint', p: p.id, l: inf.snap.l });
    if (inf.snap && inf.snap.kind === 'curve') {
      const e = M.ent(inf.snap.e);
      rels.push(e.type === 'line' ? { type: 'pointOnLine', p: p.id, l: e.id } : { type: 'pointOnCircle', p: p.id, e: e.id });
    }
    return { id: p.id, existing: false, rels };
  };

  T.applyRels = function (rels) {
    const M = App().M;
    for (const r of rels || []) M.tryAdd(r);
  };

  const fmtAng = (a, b) => {
    let d = Math.atan2(b.y - a.y, b.x - a.x) / G.DEG;
    if (d < 0) d += 180;
    if (d >= 180) d -= 180;
    return G.fmt(d, 1) + '°';
  };

  /* ---------- select ---------- */
  const select = {
    id: 'select',
    st: null,
    reset() { this.st = null; },
    hint() {
      const A = App(), n = A.sel.size, s = A.selParts();
      if (!n) return 'לחצו על קו כדי לקבוע אורך · אפשר לבחור כמה צורות ביחד · גררו נקודה כחולה כדי לחקור';
      const clear = 'לחיצה על רקע ריק מנקה';
      if (s.K.length) return ({ dim: 'הקלידו ערך כדי לקבוע את המידה · ', coincident: 'מחיקת ההתלכדות מפרידה בין הנקודות · ' }[s.K[0].type] || 'אפשר למחוק את האילוץ בסרגל שלידו · ') + clear;
      if (n > 1) return `נבחרו ${n} צורות · לחצו על צורה כדי להוסיף או להסיר אותה · ` + clear;
      const e = s.C[0] || s.L.find((l) => !l.axis);
      const typed = e && !isTouch() && !A.sizeSettled(e) ? `הקלידו מספר כדי לקבוע ${s.C.length ? 'רדיוס' : 'אורך'} · ` : '';
      return typed + 'לחצו על עוד צורות כדי לבחור כמה ביחד · ' + clear;
    },
    down(ev) {
      this.st = { at: ev.spt, key: T.pick(ev.spt, { axes: true }), moved: false, mode: null, w0: R().toW(ev.spt) };
    },
    move(ev) {
      const A = App(), st = this.st;
      if (!st) {
        let key = T.pick(ev.spt, { axes: true });
        if (!key) {
          const lp = T.loopAt(R().toW(ev.spt));
          key = lp ? 'loop:' + lp.edges[0] : null;
        }
        A.setHover(key);
        return;
      }
      if (!st.moved) {
        if (Math.hypot(ev.spt.x - st.at.x, ev.spt.y - st.at.y) < dragStart()) return;
        st.moved = true;
        this.begin(st);
      }
      this.drag(st, ev);
    },
    up(ev) {
      const st = this.st;
      this.st = null;
      if (!st) return;
      if (st.moved) this.end(st, ev);
      else App().clickSelect(st.key, ev);
    },
    begin(st) {
      const A = App(), M = A.M, k = st.key;
      st.mode = 'box';
      if (k && k[0] === 'p') {
        const p = M.pt(k.slice(2));
        if (p && !p.fixed) {
          st.mode = 'point';
          st.id = p.id;
          const near = new Set([p.id]), ents = new Set();
          for (const e of M.entities.values()) {
            if (!M.entityPoints(e).includes(p.id)) continue;
            ents.add(e.id);
            for (const q of M.entityPoints(e)) near.add(q);
          }
          st.skip = near;
          st.skipEnt = ents;
        } else st.mode = 'none';
      } else if (k && k[0] === 'e') {
        const e = M.ent(k.slice(2));
        if (e && e.axis) st.mode = 'box';
        else if (e && e.type === 'line') {
          st.mode = 'line';
          st.e = e;
          st.o1 = { x: M.pt(e.p1).x, y: M.pt(e.p1).y };
          st.o2 = { x: M.pt(e.p2).x, y: M.pt(e.p2).y };
        } else if (e) { st.mode = 'radius'; st.e = e; }
      } else if (k && k[0] === 'k') {
        const c = M.con(k.slice(2));
        st.mode = c && c.type === 'dim' ? 'label' : 'none';
        st.c = c;
      }
      if (st.mode === 'point' || st.mode === 'line' || st.mode === 'radius') A.beginDrag();
    },
    drag(st, ev) {
      const A = App(), M = A.M, w = R().toW(ev.spt);
      switch (st.mode) {
        case 'point': {
          const inf = T.infer(ev.spt, { skip: st.skip, skipEnt: st.skipEnt, drag: true });
          st.inf = inf.snap && inf.snap.kind !== 'mid' ? inf : null;
          A.snapVis = st.inf;
          A.dragStep(() => {
            const p = M.pt(st.id);
            p.x = w.x;
            p.y = w.y;
            return { drag: new Set([st.id]) };
          });
          break;
        }
        case 'line': {
          const d = G.sub(w, st.w0);
          A.dragStep(() => {
            const a = M.pt(st.e.p1), b = M.pt(st.e.p2);
            a.x = st.o1.x + d.x; a.y = st.o1.y + d.y;
            b.x = st.o2.x + d.x; b.y = st.o2.y + d.y;
            return { drag: new Set([a.id, b.id]) };
          });
          break;
        }
        case 'radius':
          A.dragStep(() => {
            st.e.r = Math.max(1e-3, G.dist(w, M.pt(st.e.c)));
            return { dragR: new Set([st.e.id]) };
          });
          break;
        case 'label': {
          const an = M.dimAnchor(st.c);
          st.c.off = { x: w.x - an.x, y: w.y - an.y };
          A.render();
          break;
        }
        case 'box':
          st.box = { a: st.at, b: ev.spt };
          A.boxVis = st.box;
          A.render();
          break;
      }
    },
    end(st) {
      const A = App();
      if (st.mode === 'point') {
        A.snapVis = null;
        A.endDrag();
        if (st.inf) A.dropRelation(st.id, st.inf);
      } else if (st.mode === 'line' || st.mode === 'radius') A.endDrag();
      else if (st.mode === 'label') A.commit({ quiet: true });
      else if (st.mode === 'box') {
        A.boxVis = null;
        if (st.box) A.boxSelect(st.box);
        else A.render();
      }
    },
    cancel() {
      if (this.st && this.st.moved) return true;
      return false;
    },
  };

  /* ---------- segment & polygon (chains) ---------- */
  function chainTool(id, closing) {
    return {
      id,
      st: null,
      inf: null,
      reset() { this.st = null; this.inf = null; },
      hint() {
        if (!this.st) return closing ? 'לחצו על הקודקוד הראשון של המצולע' : 'לחצו כדי להתחיל קטע (או גררו)';
        if (closing) return this.st.count < 2 ? 'לחצו על הקודקוד הבא' : 'לחצו על הקודקוד הראשון כדי לסגור · Enter לסגירה';
        return 'לחצו לסיום הקטע · אפשר להמשיך לשרשר · Esc לסיום';
      },
      inferAt(spt) {
        const M = App().M;
        return T.infer(spt, { from: this.st ? M.pt(this.st.last) : null });
      },
      down(ev) {
        if (ev.button !== 0) return;
        this.at = ev.spt;
        this.downInf = this.inferAt(ev.spt);
      },
      move(ev) {
        this.inf = this.inferAt(ev.spt);
        App().snapVis = this.inf;
        App().render();
      },
      up(ev) {
        if (ev.button !== 0 || !this.at) return;
        const moved = Math.hypot(ev.spt.x - this.at.x, ev.spt.y - this.at.y) > tapMax();
        if (!this.st) {
          this.begin(this.downInf);
          if (moved) this.place(this.inferAt(ev.spt));
        } else this.place(this.inferAt(ev.spt));
        this.at = null;
        if (this.st) {
          this.inf = this.inferAt(ev.spt);
          App().snapVis = this.inf;
        }
        App().refreshHint();
        App().render();
      },
      begin(inf) {
        const r = T.resolvePoint(inf);
        this.st = { first: r.id, last: r.id, count: 0, pending: r.rels };
      },
      place(inf) {
        const A = App(), M = A.M, st = this.st;
        const target = inf.snap && inf.snap.kind === 'point' ? inf.snap.id : null;
        if (target === st.last) return;
        if (G.dist(M.pt(st.last), inf.w) * A.view.s < 3) return;
        if (target && M.lineBetween(st.last, target)) return;
        const end = T.resolvePoint(inf);
        const l = M.addLine(st.last, end.id);
        T.applyRels(st.pending);
        st.pending = [];
        T.applyRels(end.rels);
        if (inf.hv) M.tryAdd({ type: inf.hv, a: st.last, b: end.id, ent: l.id });
        st.count++;
        st.last = end.id;
        A.commit({ quiet: true });
        if (target === st.first || (target && !closing)) this.finish();
      },
      closeShape() {
        const A = App(), M = A.M, st = this.st;
        if (!st) return;
        if (closing && st.count >= 2 && !M.lineBetween(st.last, st.first)) {
          M.addLine(st.last, st.first);
          A.commit({ quiet: true });
        }
        this.finish();
      },
      finish() {
        this.st = null;
        this.inf = null;
        const A = App();
        A.snapVis = null;
        A.M.gc();
        A.refreshHint();
        A.render();
      },
      dbl() {
        if (!this.st) return;
        if (closing) this.closeShape();
        else this.finish();
      },
      key(e) {
        if (e.key === 'Enter' && this.st) {
          if (closing) this.closeShape();
          else this.finish();
          return true;
        }
        return false;
      },
      cancel() {
        if (!this.st) return false;
        this.finish();
        return true;
      },
      preview(Rr) {
        const M = App().M, st = this.st, inf = this.inf;
        if (!st || !inf || !M.pt(st.last)) return;
        const a = M.pt(st.last);
        Rr.prev.line(a, inf.w);
        if (closing && st.count >= 1 && M.pt(st.first)) Rr.prev.line(inf.w, M.pt(st.first), true);
        Rr.prev.dot(inf.w);
        Rr.prev.tag(inf.w, [G.fmt(G.dist(a, inf.w), 1), fmtAng(a, inf.w)]);
      },
    };
  }

  /* ---------- tools with two clicks (centre, then size) ---------- */
  function twoClick(tool) {
    tool.c = null;
    tool.inf = null;
    tool.reset = function () { this.c = null; this.inf = null; };
    tool.down = function (ev) {
      if (ev.button !== 0) return;
      this.at = ev.spt;
      this.downInf = T.infer(ev.spt);
    };
    tool.move = function (ev) {
      this.inf = this.c ? this.second(ev.spt) : T.infer(ev.spt);
      App().snapVis = this.c && !this.snapSecond ? null : this.inf;
      App().render();
    };
    tool.up = function (ev) {
      if (ev.button !== 0 || !this.at) return;
      const moved = Math.hypot(ev.spt.x - this.at.x, ev.spt.y - this.at.y) > tapMax();
      if (!this.c) {
        this.c = this.downInf;
        if (moved) { this.create(this.second(ev.spt)); this.c = null; }
      } else {
        this.create(this.second(ev.spt));
        this.c = null;
      }
      this.at = null;
      App().snapVis = null;
      App().refreshHint();
      App().render();
    };
    tool.cancel = function () {
      if (!this.c) return false;
      this.c = null;
      App().refreshHint();
      App().render();
      return true;
    };
    return tool;
  }

  const circle = twoClick({
    id: 'circle',
    snapSecond: true,
    hint() { return this.c ? 'לחצו על נקודה שהמעגל יעבור דרכה' : 'לחצו במרכז המעגל'; },
    second(spt) { return T.infer(spt); },
    create(inf) {
      const A = App(), M = A.M;
      const r = G.dist(this.c.w, inf.w);
      if (r * A.view.s < 3) return;
      const cr = T.resolvePoint(this.c);
      const e = M.addCircle(cr.id, r);
      T.applyRels(cr.rels);
      if (inf.snap && inf.snap.kind === 'point' && inf.snap.id !== cr.id) M.tryAdd({ type: 'pointOnCircle', p: inf.snap.id, e: e.id });
      A.commit({ quiet: true });
    },
    preview(Rr) {
      if (!this.c || !this.inf) return;
      const r = G.dist(this.c.w, this.inf.w);
      Rr.prev.circle(this.c.w, r);
      Rr.prev.line(this.c.w, this.inf.w, true);
      Rr.prev.dot(this.c.w);
      Rr.prev.tag(this.inf.w, ['R ' + G.fmt(r, 1)]);
    },
  });

  const regular = twoClick({
    id: 'regular',
    n: 6,
    snapSecond: false,
    hint() { return this.c ? 'לחצו כדי לקבוע גודל וסיבוב' : 'לחצו במרכז המצולע המשוכלל'; },
    second(spt) { return { w: R().toW(spt) }; },
    geom(w) {
      const c = this.c.w, n = this.n;
      const r = G.dist(c, w);
      let th = Math.atan2(w.y - c.y, w.x - c.x);
      const per = (2 * Math.PI) / n;
      let d = (-Math.PI / 2 - Math.PI / n - th) % per;
      if (d > per / 2) d -= per;
      if (d < -per / 2) d += per;
      const snapped = Math.abs(d) < 4 * G.DEG;
      if (snapped) th += d;
      const pts = [];
      for (let i = 0; i < n; i++) pts.push({ x: c.x + r * Math.cos(th + i * per), y: c.y + r * Math.sin(th + i * per) });
      return { r, pts, snapped };
    },
    create(inf) {
      const A = App(), M = A.M, g = this.geom(inf.w);
      if (g.r * A.view.s < 5) return;
      const cr = T.resolvePoint(this.c);
      const circ = M.addCircle(cr.id, g.r, true);
      const ids = g.pts.map((p) => M.addPoint(p.x, p.y).id);
      const lines = ids.map((id, i) => M.addLine(id, ids[(i + 1) % ids.length]));
      for (const id of ids) M.addConstraint({ type: 'pointOnCircle', p: id, e: circ.id });
      for (let i = 1; i < lines.length; i++) M.addConstraint({ type: 'equalLength', l1: lines[0].id, l2: lines[i].id });
      T.applyRels(cr.rels);
      if (g.snapped) {
        let best = null;
        for (const l of lines) {
          const a = M.pt(l.p1), b = M.pt(l.p2);
          if (Math.abs(a.y - b.y) < 1e-6 * Math.max(1, g.r) && (!best || a.y < M.pt(best.p1).y)) best = l;
        }
        if (best) M.tryAdd({ type: 'horizontal', a: best.p1, b: best.p2, ent: best.id });
      }
      A.commit({ quiet: true });
    },
    preview(Rr) {
      if (!this.c || !this.inf) return;
      const g = this.geom(this.inf.w);
      Rr.prev.circle(this.c.w, g.r, true);
      Rr.prev.poly(g.pts, true);
      Rr.prev.dot(this.c.w);
      const side = 2 * g.r * Math.sin(Math.PI / this.n);
      Rr.prev.tag(this.inf.w, ['n=' + this.n, 'a=' + G.fmt(side, 1), g.snapped ? '⊥' : '']);
    },
  });

  /* ---------- point ---------- */
  const point = {
    id: 'point',
    inf: null,
    reset() { this.inf = null; },
    hint() { return 'לחצו כדי להוסיף נקודה · על קו או מעגל היא תישאר עליו'; },
    move(ev) {
      this.inf = T.infer(ev.spt);
      App().snapVis = this.inf;
      App().render();
    },
    up(ev) {
      if (ev.button !== 0) return;
      const A = App();
      const inf = T.infer(ev.spt);
      if (inf.snap && inf.snap.kind === 'point') { A.toast('כאן כבר יש נקודה', 'info'); return; }
      const r = T.resolvePoint(inf, { standalone: true });
      T.applyRels(r.rels);
      A.commit({ quiet: true });
    },
    preview(Rr) { if (this.inf) Rr.prev.dot(this.inf.w); },
  };

  /* ---------- measure (dimensions) ---------- */
  const measure = {
    id: 'measure',
    picks: [],
    cur: null,
    hov: null,
    reset() { this.picks = []; this.cur = null; this.hov = null; },
    hint() {
      if (!this.picks.length) return 'לחצו על קטע, מעגל או נקודה שתרצו למדוד';
      if (this.picks.length === 1) return 'לחצו על עצם נוסף — או במקום ריק כדי להציב את המידה';
      return 'לחצו במקום שבו תופיע המידה';
    },
    toPick(key) {
      if (!key) return null;
      if (key[0] === 'p') return { t: 'p', id: key.slice(2) };
      if (key[0] === 'e') return { t: 'e', id: key.slice(2) };
      return null;
    },
    pickAt(spt) { return this.toPick(T.pick(spt, { axes: true, geomOnly: true })); },
    sync() {
      const A = App();
      A.sel = new Set(this.picks.map((p) => p.t + ':' + p.id));
      A.selChanged(true);
    },
    move(ev) {
      this.cur = R().toW(ev.spt);
      this.hov = this.pickAt(ev.spt);
      App().setHover(this.hov ? this.hov.t + ':' + this.hov.id : null);
      App().render();
    },
    up(ev) {
      if (ev.button !== 0) return;
      const A = App(), M = A.M, w = R().toW(ev.spt), item = this.pickAt(ev.spt);
      const same = (a, b) => a && b && a.t === b.t && a.id === b.id;
      if (!this.picks.length) {
        if (item) { this.picks = [item]; this.sync(); }
        A.refreshHint();
        return;
      }
      if (this.picks.length === 1 && item && !same(item, this.picks[0])) {
        if (M.dimSpec([this.picks[0], item], w)) this.picks.push(item);
        else this.picks = [item];
        this.sync();
        A.refreshHint();
        return;
      }
      this.place(w);
    },
    place(w) {
      const A = App(), M = A.M;
      const spec = M.dimSpec(this.picks, w);
      this.picks = [];
      this.sync();
      if (!spec) {
        A.toast('את זה אי אפשר למדוד — נסו קטע, מעגל, או שני עצמים', 'info');
        A.refreshHint();
        return;
      }
      const an = M.dimAnchor(spec);
      A.addDimension(spec, { x: w.x - an.x, y: w.y - an.y });
      A.refreshHint();
    },
    preview(Rr) {
      const M = App().M;
      if (!this.picks.length || !this.cur) return;
      let picks = this.picks;
      const h = this.hov;
      if (picks.length === 1 && h && !(h.t === picks[0].t && h.id === picks[0].id) && M.dimSpec([picks[0], h], this.cur)) picks = [picks[0], h];
      const spec = M.dimSpec(picks, this.cur);
      if (!spec) return;
      const c = Object.assign({ type: 'dim', driving: true }, spec);
      c.value = M.dimValue(c);
      const an = M.dimAnchor(c);
      c.off = { x: this.cur.x - an.x, y: this.cur.y - an.y };
      Rr.drawDimGhost(c);
    },
    cancel() {
      if (!this.picks.length) return false;
      this.picks = [];
      this.sync();
      App().refreshHint();
      return true;
    },
  };

  T.tools = {
    select,
    point,
    segment: chainTool('segment', false),
    polygon: chainTool('polygon', true),
    regular,
    circle,
    measure,
  };

  MG.Tools = T;
})();
