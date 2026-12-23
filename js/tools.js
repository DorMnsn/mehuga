/* מחוגה — tools: picking, snapping (inference) and the drawing tools */
(function () {
  'use strict';
  const MG = (globalThis.MG = globalThis.MG || {});
  const G = MG.G;
  const T = {};
  const App = () => MG.App;
  const R = () => MG.Render;
  const sound = (name, arg) => { if (MG.Sound) MG.Sound.play(name, arg); };
  const SNAP = 11, DRAG_START = 4, TAP = 6;

  /** a finger covers more and wobbles more than a mouse: wider targets, and a small slip is still a tap */
  const isTouch = () => App().lastPointerType === 'touch';
  const dragStart = () => (isTouch() ? 10 : DRAG_START);
  const tapMax = () => (isTouch() ? 14 : TAP);

  /** points that are drawn: endpoints, centres, free points, and the origin where there are axes */
  T.visiblePointIds = function (M) {
    const s = new Set(M.isPlain ? [] : ['O']);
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
      if (M.pt(id).plain) continue; // a corner that is only part of a picture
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
          if (d <= 12) consider('k:' + b.cid, d, touch ? -2 : 15);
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

  /** the smallest closed shape or circle around a world point: {lp} or {e} */
  T.regionAt = function (w) {
    const M = App().M, lp = T.loopAt(w);
    let best = lp ? { lp } : null, area = lp ? Math.abs(G.polygonArea(lp.pts.map((id) => M.pt(id)))) : Infinity;
    for (const e of M.entities.values()) {
      if (e.type !== 'circle' || e.aux || G.dist(w, M.pt(e.c)) > e.r) continue;
      const a = Math.PI * e.r * e.r;
      if (a < area) { area = a; best = { e }; }
    }
    return best;
  };

  /** the points that move when a shape is taken by its colour: its corners, and everything that is drawn on it */
  T.handful = function (rg) {
    const M = App().M, ids = new Set(rg.lp ? rg.lp.pts : [rg.e.c]);
    const P = rg.lp && rg.lp.pts.map((id) => M.pt(id));
    const holds = (q, r) => (P
      ? G.pointInPolygon(q, P) && P.every((a, i) => G.distToSeg(q, a, P[(i + 1) % P.length]) >= r)
      : G.dist(q, M.pt(rg.e.c)) + r <= rg.e.r);
    for (const e of M.userEntities()) {
      const pts = M.entityPoints(e).map((id) => M.pt(id));
      if (e !== rg.e && pts.every((p) => holds(p, e.type === 'circle' ? e.r : 0))) for (const p of pts) ids.add(p.id);
    }
    for (const p of M.points.values()) if (p.standalone && holds(p, 0)) ids.add(p.id);
    return [...ids].filter((id) => !M.pt(id).fixed);
  };

  /** the points where two shapes cross */
  T.meets = function (M, a, b) {
    const on = (e, q) => { if (e.axis) return true; const t = G.project(q, M.pt(e.p1), M.pt(e.p2)).t; return t > -1e-6 && t < 1 + 1e-6; };
    if (a.type === 'line' && b.type === 'line') {
      const q = G.intersect(M.pt(a.p1), M.pt(a.p2), M.pt(b.p1), M.pt(b.p2));
      return q && on(a, q) && on(b, q) ? [q] : [];
    }
    if (a.type === 'circle' && b.type === 'circle') {
      const p = M.pt(a.c), q = M.pt(b.c), d = G.dist(p, q);
      if (d < 1e-9 || d > a.r + b.r || d < Math.abs(a.r - b.r)) return [];
      return [1, -1].map((s) => MG.Kit.meet(p, a.r, q, b.r, s));
    }
    const l = a.type === 'line' ? a : b, c = l === a ? b : a, o = M.pt(c.c);
    const f = G.project(o, M.pt(l.p1), M.pt(l.p2)), h2 = c.r * c.r - G.dist(o, f) ** 2;
    if (h2 < 0) return [];
    const u = G.mul(G.norm(M.dir(l)), Math.sqrt(h2));
    return [G.add(f, u), G.sub(f, u)].filter((q) => on(l, q));
  };

  /* ---------- inference ---------- */
  /**
   * Where should a click land? Snaps to points, midpoints and crossings, curves, then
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

    const w = out.w;
    // two shapes cross here: this is where the needle of a pair of compasses goes
    if (!opts.drag) {
      const near = [...M.entities.values()].filter((e) => !skipEnt.has(e.id) && s * 0.6 * (e.type === 'circle'
        ? Math.abs(G.dist(w, M.pt(e.c)) - e.r) : e.axis ? G.distToLine(w, M.pt(e.p1), M.pt(e.p2)) : G.distToSeg(w, M.pt(e.p1), M.pt(e.p2))) < SNAP);
      let bx = null;
      for (let i = 0; i < near.length; i++) for (let j = i + 1; j < near.length; j++) {
        for (const x of T.meets(M, near[i], near[j])) {
          const d = G.dist(x, w) * s;
          if (d < bd) { bd = d; bx = { x, on: [near[i].id, near[j].id] }; }
        }
      }
      if (bx) {
        out.w = bx.x;
        out.snap = { kind: 'cross', on: bx.on };
        out.badges.push('cross');
        return out;
      }
    }
    if (bm) {
      out.w = bm.m;
      out.snap = { kind: 'mid', l: bm.e.id };
      out.badges.push('midpoint');
      return out;
    }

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

    // the grid may have moved it right onto something that is already there: what looks joined is joined
    if (!opts.drag) {
      const px = 1 / s;
      const p = [...vis].filter((id) => !skip.has(id)).map((id) => M.pt(id)).find((o) => G.dist(o, out.w) < px);
      if (p) return { w: { x: p.x, y: p.y }, snap: { kind: 'point', id: p.id }, guides: [], badges: ['coincident'], hv: null };
      const e = [...M.userEntities()].find((o) => !skipEnt.has(o.id) && (o.type === 'circle'
        ? Math.abs(G.dist(M.pt(o.c), out.w) - o.r) : G.distToSeg(out.w, M.pt(o.p1), M.pt(o.p2))) < px / 2);
      if (e) { out.snap = { kind: 'curve', e: e.id }; out.badges.push('onCurve'); }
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
    const on = !inf.snap ? [] : inf.snap.kind === 'curve' ? [inf.snap.e] : inf.snap.kind === 'cross' ? inf.snap.on : [];
    for (const id of on) rels.push(M.ent(id).type === 'line' ? { type: 'pointOnLine', p: p.id, l: id } : { type: 'pointOnCircle', p: p.id, e: id });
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
      const A = App(), n = A.sel.size, s = A.selParts(), ch = A.challenge;
      if (A.motion) return 'הכול זז, והחוקים נשמרים · אפשר לגרור תוך כדי תנועה';
      if (!n && ch && ch.def.guess && ch.st.guess == null) return 'קודם מנחשים! מה נראה לכם?';
      if (!n && A.lesson) {
        const q = A.lesson;
        if (q.done) return 'אפשר לגרור את הציור, או להמשיך לשאלה הבאה';
        return { pick: 'לחצו בציור על הקו שהוא התשובה', build: 'ציירו לפי המשימה, ואז לחצו «בדיקה»' }[q.def.kind] || 'לחצו עליי כדי לקבל רמז · אפשר גם לגרור את הציור';
      }
      if (!n && A.M.isEmpty()) return 'דף חלק! בחרו כלי וציירו משהו';
      if (!n) return A.A && A.A.dof ? 'גררו נקודה כחולה וגלו מה קורה · לחצו על קו כדי לקבוע אורך' : 'הכול נעוץ במקום · לחצו על צורה כדי לשנות אותה';
      if (s.K.length && MG.Render.asked(s.K[0])) return 'את המספר הזה צריך למצוא · את התשובה כותבים בכרטיס של השאלה';
      if (s.K.length) return { dim: 'הקלידו מספר, והציור ישתנה בהתאם', coincident: 'מחיקת ההתלכדות מפרידה בין הנקודות' }[s.K[0].type] || 'זה חוק של הציור · אפשר למחוק אותו כאן לידו';
      if (n > 1) return `בחרתם ${n} צורות · אפשר להוסיף עוד, או לבחור להן חוק`;
      const e = s.C[0] || s.L.find((l) => !l.axis);
      return (e && !isTouch() && !A.sizeSettled(e) ? `הקלידו מספר כדי לקבוע ${s.C.length ? 'רדיוס' : 'אורך'} · ` : '') + 'לחצו על עוד צורה כדי לבחור את שתיהן ביחד';
    },
    down(ev) {
      this.st = { at: ev.spt, key: T.pick(ev.spt, { axes: true }), moved: false, mode: null, w0: R().toW(ev.spt) };
    },
    move(ev) {
      const A = App(), st = this.st;
      if (!st) {
        let key = T.pick(ev.spt, { axes: true });
        if (!key) {
          const rg = T.regionAt(R().toW(ev.spt));
          key = !rg ? null : rg.lp ? 'loop:' + rg.lp.edges[0] : 'disc:' + rg.e.id;
        }
        A.setHover(key);
        return;
      }
      if (!st.moved) {
        if (Math.hypot(ev.spt.x - st.at.x, ev.spt.y - st.at.y) < dragStart()) return;
        st.moved = true;
        this.begin(st, ev);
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
    begin(st, ev) {
      const A = App(), M = A.M, k = st.key;
      st.mode = 'box';
      const rg = k || ev.shift ? null : T.regionAt(st.w0), all = rg ? T.handful(rg) : [];
      if (all.length) {
        st.mode = 'shape';
        st.from = all.map((id) => ({ id, x: M.pt(id).x, y: M.pt(id).y }));
        st.disc = !!rg.e;
      }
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
      if (['point', 'line', 'radius', 'shape'].includes(st.mode)) A.beginDrag();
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
        case 'shape': {
          // a whole shape that is carried to another place has not been tried out, so that doesn't count for a challenge
          const d = G.sub(w, st.w0);
          A.dragStep(() => {
            for (const o of st.from) { const p = M.pt(o.id); p.x = o.x + d.x; p.y = o.y + d.y; }
            return { drag: new Set(st.from.map((o) => o.id)), carried: !st.disc };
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
          st.c.own = true; // it was put there by hand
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
      } else if (st.mode === 'line' || st.mode === 'radius' || st.mode === 'shape') A.endDrag();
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
        if (!this.st) return closing ? 'לחצו במקום שבו תהיה הפינה הראשונה' : 'לחצו בהתחלה של הקו, ואז בסוף שלו';
        if (closing) return this.st.count < 2 ? 'ועכשיו הפינה הבאה' : 'עוד פינה, או לחיצה על הראשונה כדי לסגור את הצורה';
        return 'לחצו בסוף הקו · אפשר להמשיך משם לעוד קו' + (isTouch() ? '' : ' · Esc לסיום');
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
        this.st = { first: r.id, last: r.id, count: 0, pending: r.rels, path: [r.id] };
        sound('place', 0);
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
        st.path.push(end.id);
        sound(target === st.first ? 'close' : 'place', st.count);
        A.commit({ quiet: true });
        if (target === st.first || (target && !closing)) this.finish();
      },
      closeShape() {
        const A = App(), M = A.M, st = this.st;
        if (!st) return;
        if (closing && st.count >= 2 && !M.lineBetween(st.last, st.first)) {
          M.addLine(st.last, st.first);
          sound('close');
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
        const a = M.pt(st.last), home = inf.snap && inf.snap.kind === 'point' && inf.snap.id === st.first;
        const path = st.path.map((id) => M.pt(id)).filter(Boolean);
        if (closing || home) Rr.prev.fill(home ? path : [...path, inf.w], App().nextColor());
        Rr.prev.line(a, inf.w);
        if (closing && st.count >= 1 && M.pt(st.first)) Rr.prev.line(inf.w, M.pt(st.first), true);
        Rr.prev.dot(inf.w);
        if (G.dist(a, inf.w) > 1e-6) Rr.prev.tag(inf.w, [G.fmt(G.dist(a, inf.w), 1), fmtAng(a, inf.w)]);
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
    hint() { return this.c ? 'עכשיו פותחים את המחוגה: לחצו איפה שהמעגל יעבור' : 'לחצו במרכז של המעגל'; },
    second(spt) { return T.infer(spt); },
    create(inf) {
      const A = App(), M = A.M;
      const r = G.dist(this.c.w, inf.w);
      if (r * A.view.s < 3) return;
      const cr = T.resolvePoint(this.c);
      const e = M.addCircle(cr.id, r);
      T.applyRels(cr.rels);
      if (inf.snap && inf.snap.kind === 'point' && inf.snap.id !== cr.id) M.tryAdd({ type: 'pointOnCircle', p: inf.snap.id, e: e.id });
      sound('circle');
      A.commit({ quiet: true });
    },
    preview(Rr) {
      if (!this.c || !this.inf) return;
      const r = G.dist(this.c.w, this.inf.w);
      Rr.prev.disc(this.c.w, r, App().nextColor({ x: this.c.w.x, y: this.c.w.y, r }));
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
    hint() { return this.c ? 'לחצו שוב כדי לקבוע גודל וכיוון' : 'בחרו כמה צלעות, ולחצו במרכז של הצורה'; },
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
      sound('close');
      A.commit({ quiet: true });
    },
    preview(Rr) {
      if (!this.c || !this.inf) return;
      const g = this.geom(this.inf.w);
      Rr.prev.fill(g.pts, App().nextColor());
      Rr.prev.circle(this.c.w, g.r, true);
      Rr.prev.poly(g.pts);
      Rr.prev.dot(this.c.w);
      Rr.prev.tag(this.inf.w, [G.fmt(2 * g.r * Math.sin(Math.PI / this.n), 1)]);
    },
  });

  /* ---------- point ---------- */
  const point = {
    id: 'point',
    inf: null,
    reset() { this.inf = null; },
    hint() { return 'לחצו כדי לשים נקודה · על קו או על מעגל היא תישאר עליו'; },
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
      sound('place', 4);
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
      if (!this.picks.length) return 'מה מודדים? לחצו על קו, על מעגל או על נקודה';
      if (this.picks.length === 1) return 'לחצו במקום ריק כדי לשים שם את המספר · או על עוד קו, כדי למדוד זווית';
      return 'לחצו במקום שבו יופיע המספר';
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
        A.toast('את זה אי אפשר למדוד. נסו קו, מעגל, או שני קווים', 'info');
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

  /* ---------- paint ---------- */
  const paint = {
    id: 'paint',
    reset() { this.over = null; },
    hint() { return App().brush < 0 ? 'לחצו על צורה כדי לנקות אותה מצבע' : 'בחרו צבע, ולחצו על צורה או על קו'; },
    /** a line under the pointer, or else the area around it */
    target(spt) {
      const A = App(), M = A.M, w = R().toW(spt), s = A.view.s;
      let line = null, near = isTouch() ? 12 : 6;
      for (const e of M.userEntities()) {
        const d = (e.type === 'line' ? G.distToSeg(w, M.pt(e.p1), M.pt(e.p2)) : Math.abs(G.dist(w, M.pt(e.c)) - e.r)) * s;
        if (d < near) { near = d; line = e; }
      }
      return line ? { line } : T.regionAt(w);
    },
    keyOf(t) { return !t ? null : t.line ? 'e:' + t.line.id : t.lp ? 'loop:' + t.lp.edges[0] : 'disc:' + t.e.id; },
    move(ev) { App().setHover(this.keyOf(this.target(ev.spt))); },
    up(ev) {
      if (ev.button !== 0) return;
      const A = App(), M = A.M, t = this.target(ev.spt);
      if (!t) { A.toast('כאן אין מה לצבוע. לחצו בתוך צורה סגורה או על קו', 'info'); return; }
      if (t.line) { if (A.brush < 0) delete t.line.ink; else t.line.ink = A.brush; }
      else if (t.lp) M.paintRegion(t.lp, A.brush);
      else t.e.col = A.brush;
      if (!t.line) A.pop(t.lp ? t.lp.edges[0] : t.e.id);
      sound(A.brush < 0 ? 'remove' : 'paint');
      A.commit({ quiet: true });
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
    paint,
  };

  MG.Tools = T;
})();
