/* מחוגה — sketch model: points, entities, constraints, and the validated
 * operations that change them (every change is solved and checked). */
(function () {
  'use strict';
  const MG = (globalThis.MG = globalThis.MG || {});
  const G = MG.G;
  const SPECIAL = new Set(['O', 'XD', 'YD']);
  const POINT_KEYS = ['a', 'b', 'p'];
  const ENT_KEYS = ['l', 'l1', 'l2', 'e', 'e1', 'e2', 'ent'];
  const DIM_KINDS = new Set(['dist', 'radius', 'diameter', 'angle', 'pointLine', 'lineLine']);

  const strip = (o) => {
    const r = {};
    for (const k in o) if (k[0] !== '_') r[k] = o[k];
    return r;
  };

  class Sketch {
    constructor(data) {
      this.clear();
      if (data) this.load(data);
    }

    clear() {
      this.points = new Map();
      this.entities = new Map();
      this.constraints = new Map();
      this.seq = 1;
      this.points.set('O', { id: 'O', x: 0, y: 0, fixed: true, origin: true });
      this.points.set('XD', { id: 'XD', x: 1, y: 0, fixed: true, hidden: true });
      this.points.set('YD', { id: 'YD', x: 0, y: 1, fixed: true, hidden: true });
      this.entities.set('AX', { id: 'AX', type: 'line', p1: 'O', p2: 'XD', axis: 'x' });
      this.entities.set('AY', { id: 'AY', type: 'line', p1: 'O', p2: 'YD', axis: 'y' });
    }

    /* ---------- basics ---------- */
    nid(prefix) { return prefix + this.seq++; }
    pt(id) { return this.points.get(id); }
    ent(id) { return this.entities.get(id); }
    con(id) { return this.constraints.get(id); }

    addPoint(x, y, extra) {
      const p = Object.assign({ id: this.nid('p'), x, y }, extra || {});
      this.points.set(p.id, p);
      return p;
    }
    addLine(p1, p2, aux) {
      const e = { id: this.nid('l'), type: 'line', p1, p2 };
      if (aux) e.aux = true;
      this.entities.set(e.id, e);
      return e;
    }
    addCircle(c, r, aux) {
      const e = { id: this.nid('c'), type: 'circle', c, r };
      if (aux) e.aux = true;
      this.entities.set(e.id, e);
      return e;
    }
    addConstraint(spec) {
      const c = Object.assign({ id: this.nid('k') }, spec);
      this.constraints.set(c.id, c);
      return c;
    }

    userEntities() { return [...this.entities.values()].filter((e) => !e.axis); }
    isEmpty() { return this.userEntities().length === 0 && ![...this.points.values()].some((p) => p.standalone); }

    entityPoints(e) { return e.type === 'line' ? [e.p1, e.p2] : [e.c]; }

    /** ids of points and entities a constraint touches (entity points included) */
    involved(c) {
      const s = new Set();
      for (const k of POINT_KEYS) if (c[k]) s.add(c[k]);
      for (const k of ENT_KEYS) {
        if (!c[k]) continue;
        s.add(c[k]);
        const e = this.ent(c[k]);
        if (e) for (const p of this.entityPoints(e)) s.add(p);
      }
      return s;
    }
    touches(c, ids) {
      for (const x of this.involved(c)) if (ids.has(x)) return true;
      return false;
    }
    /** constraints that mention a point or entity (directly) */
    constraintsOf(id) {
      const out = [];
      for (const c of this.constraints.values()) {
        let hit = false;
        for (const k of POINT_KEYS) if (c[k] === id) hit = true;
        for (const k of ENT_KEYS) if (c[k] === id) hit = true;
        if (hit) out.push(c);
      }
      return out;
    }
    valid(c) {
      for (const k of POINT_KEYS) if (c[k] && !this.points.has(c[k])) return false;
      for (const k of ENT_KEYS) if (c[k] && !this.entities.has(c[k])) return false;
      return true;
    }

    /* ---------- removal ---------- */
    removeConstraint(id) { this.constraints.delete(id); }
    removeEntity(id) {
      const e = this.ent(id);
      if (!e || e.axis) return;
      this.entities.delete(id);
      this.gc();
    }
    removePoint(id) {
      const p = this.pt(id);
      if (!p || p.fixed) return;
      for (const e of [...this.entities.values()]) if (!e.axis && this.entityPoints(e).includes(id)) this.entities.delete(e.id);
      this.points.delete(id);
      this.gc();
    }
    /** drop orphan points and constraints that lost a reference */
    gc() {
      const used = new Set(SPECIAL);
      for (const e of this.entities.values()) for (const p of this.entityPoints(e)) used.add(p);
      for (const p of this.points.values()) if (p.standalone) used.add(p.id);
      for (const id of [...this.points.keys()]) if (!used.has(id)) this.points.delete(id);
      for (const c of [...this.constraints.values()]) {
        if (!this.valid(c) || (c.type === 'fix' && !c.p && !c.e)) this.constraints.delete(c.id);
      }
    }

    /* ---------- serialisation ---------- */
    toJSON() {
      return {
        app: 'mehuga',
        v: 1,
        seq: this.seq,
        points: [...this.points.values()].filter((p) => !SPECIAL.has(p.id)).map(strip),
        entities: this.userEntities().map(strip),
        constraints: [...this.constraints.values()].map(strip),
      };
    }
    load(data) {
      this.clear();
      if (!data || typeof data !== 'object') return this;
      const num = (v) => (typeof v === 'number' && isFinite(v) ? v : 0);
      const okId = (id) => typeof id === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(id);
      for (const p of data.points || []) {
        if (!p || !okId(p.id) || SPECIAL.has(p.id)) continue;
        this.points.set(p.id, Object.assign({}, p, { x: num(p.x), y: num(p.y) }));
      }
      for (const e of data.entities || []) {
        if (!e || !okId(e.id) || e.axis) continue;
        if (e.type === 'line' && this.points.has(e.p1) && this.points.has(e.p2) && e.p1 !== e.p2) this.entities.set(e.id, Object.assign({}, e));
        if (e.type === 'circle' && this.points.has(e.c)) this.entities.set(e.id, Object.assign({}, e, { r: Math.abs(num(e.r)) || 1 }));
      }
      for (const c of data.constraints || []) {
        if (!c || !okId(c.id) || typeof c.type !== 'string') continue;
        const k = Object.assign({}, c);
        for (const f of ['value', 'target', 's', 'sign', 'orient', 's1', 's2']) if (f in k) k[f] = num(k[f]);
        if (k.type === 'dim') {
          if (!DIM_KINDS.has(k.kind)) continue;
          const o = k.off && typeof k.off === 'object' ? k.off : {};
          k.off = { x: num(o.x), y: num(o.y) };
          k.driving = !!k.driving;
        }
        if (this.valid(k)) this.constraints.set(k.id, k);
      }
      let mx = 0;
      const all = [...this.points.keys(), ...this.entities.keys(), ...this.constraints.keys()];
      for (const id of all) {
        const n = parseInt(String(id).replace(/^\D+/, ''), 10);
        if (n > mx) mx = n;
      }
      this.seq = Math.max(num(data.seq) | 0, mx + 1, 1);
      this.gc();
      return this;
    }
    snapshot() {
      const m = new Map();
      for (const p of this.points.values()) m.set(p.id, [p.x, p.y]);
      for (const e of this.entities.values()) if (e.type === 'circle') m.set(e.id, [e.r]);
      return m;
    }
    restore(m) {
      for (const [id, v] of m) {
        const p = this.points.get(id);
        if (p) { p.x = v[0]; p.y = v[1]; continue; }
        const e = this.entities.get(id);
        if (e && e.type === 'circle') e.r = v[0];
      }
    }

    /* ---------- measuring ---------- */
    len(l) { return G.dist(this.pt(l.p1), this.pt(l.p2)); }
    dir(l) { return G.sub(this.pt(l.p2), this.pt(l.p1)); }

    dimValue(c) {
      const P = (id) => this.pt(id), E = (id) => this.ent(id);
      switch (c.kind) {
        case 'dist': return G.dist(P(c.a), P(c.b));
        case 'radius': return E(c.e).r;
        case 'diameter': return 2 * E(c.e).r;
        case 'angle': {
          const u = G.mul(this.dir(E(c.l1)), c.s1), v = G.mul(this.dir(E(c.l2)), c.s2);
          return Math.abs(Math.atan2(G.cross(u, v), G.dot(u, v))) / G.DEG;
        }
        case 'pointLine': {
          const l = E(c.l);
          return Math.abs(G.signedDist(P(c.p), P(l.p1), P(l.p2)));
        }
        case 'lineLine': {
          const l1 = E(c.l1), l2 = E(c.l2);
          return Math.abs(G.signedDist(G.mid(P(l2.p1), P(l2.p2)), P(l1.p1), P(l1.p2)));
        }
      }
      return NaN;
    }

    /** where a dimension's label offset is measured from */
    dimAnchor(c) {
      const P = (id) => this.pt(id), E = (id) => this.ent(id);
      switch (c.kind) {
        case 'dist': return G.mid(P(c.a), P(c.b));
        case 'radius':
        case 'diameter': return { x: P(E(c.e).c).x, y: P(E(c.e).c).y };
        case 'angle': {
          const l1 = E(c.l1), l2 = E(c.l2);
          return G.intersect(P(l1.p1), P(l1.p2), P(l2.p1), P(l2.p2)) || G.mid(P(l1.p1), P(l1.p2));
        }
        case 'pointLine': {
          const l = E(c.l), p = P(c.p);
          return G.mid(p, G.project(p, P(l.p1), P(l.p2)));
        }
        case 'lineLine': {
          const l1 = E(c.l1), l2 = E(c.l2), m = G.mid(P(l2.p1), P(l2.p2));
          return G.mid(m, G.project(m, P(l1.p1), P(l1.p2)));
        }
      }
      return { x: 0, y: 0 };
    }

    /**
     * What dimension do these picked items make? picks: [{t:'p'|'e', id}].
     * cursor (world) chooses the angle quadrant. Returns a spec or null.
     */
    dimSpec(picks, cursor) {
      const P = (id) => this.pt(id);
      const pts = picks.filter((k) => k.t === 'p').map((k) => k.id);
      const ents = picks.filter((k) => k.t === 'e').map((k) => this.ent(k.id)).filter(Boolean);
      const lines = ents.filter((e) => e.type === 'line');
      const circles = ents.filter((e) => e.type === 'circle');
      if (picks.length === 1) {
        if (lines.length === 1 && !lines[0].axis) return { kind: 'dist', a: lines[0].p1, b: lines[0].p2, ent: lines[0].id };
        if (circles.length === 1) return { kind: 'radius', e: circles[0].id };
        return null;
      }
      if (picks.length !== 2) return null;
      if (pts.length === 2) return pts[0] === pts[1] ? null : { kind: 'dist', a: pts[0], b: pts[1] };
      if (pts.length === 1 && lines.length === 1) {
        const l = lines[0], p = pts[0];
        if (p === l.p1 || p === l.p2) return null;
        const sd = G.signedDist(P(p), P(l.p1), P(l.p2));
        if (Math.abs(sd) < 1e-9) return null;
        return { kind: 'pointLine', p, l: l.id, sign: sd >= 0 ? 1 : -1 };
      }
      if (pts.length === 1 && circles.length === 1) {
        const c = circles[0].c;
        return c === pts[0] ? { kind: 'radius', e: circles[0].id } : { kind: 'dist', a: pts[0], b: c };
      }
      if (circles.length === 2) return circles[0].c === circles[1].c ? null : { kind: 'dist', a: circles[0].c, b: circles[1].c };
      if (lines.length === 1 && circles.length === 1) {
        const l = lines[0], o = circles[0].c;
        const sd = G.signedDist(P(o), P(l.p1), P(l.p2));
        if (Math.abs(sd) < 1e-9) return null;
        return { kind: 'pointLine', p: o, l: l.id, sign: sd >= 0 ? 1 : -1 };
      }
      if (lines.length === 2) {
        const [l1, l2] = lines;
        const u = this.dir(l1), v = this.dir(l2);
        const X = G.intersect(P(l1.p1), P(l1.p2), P(l2.p1), P(l2.p2));
        const sin = G.cross(u, v) / (G.len(u) * G.len(v) || 1);
        if (!X || Math.abs(sin) < 1e-6) {
          if (l1.axis && l2.axis) return null;
          const m = G.mid(P(l2.p1), P(l2.p2));
          const sd = G.signedDist(m, P(l1.p1), P(l1.p2));
          if (Math.abs(sd) < 1e-9) return null;
          return { kind: 'lineLine', l1: l1.id, l2: l2.id, sign: sd >= 0 ? 1 : -1 };
        }
        const c = cursor ? G.sub(cursor, X) : G.add(G.norm(u), G.norm(v));
        const den = G.cross(u, v);
        const A = G.cross(c, v) / den, B = G.cross(u, c) / den;
        const s1 = A < 0 ? -1 : 1, s2 = B < 0 ? -1 : 1;
        const th = Math.atan2(G.cross(G.mul(u, s1), G.mul(v, s2)), G.dot(G.mul(u, s1), G.mul(v, s2)));
        return { kind: 'angle', l1: l1.id, l2: l2.id, s1, s2, orient: th < 0 ? -1 : 1 };
      }
      return null;
    }

    /* ---------- relation specs ---------- */
    relSpec(type, a, b) {
      const P = (id) => this.pt(id);
      switch (type) {
        case 'parallel':
        case 'perpendicular': {
          const u = this.dir(a), v = this.dir(b);
          const th = Math.atan2(G.cross(u, v), G.dot(u, v));
          const target = type === 'parallel' ? (Math.abs(th) < Math.PI / 2 ? 0 : Math.PI) : th >= 0 ? Math.PI / 2 : -Math.PI / 2;
          return { type, l1: a.id, l2: b.id, target };
        }
        case 'tangentLC': {
          const sd = G.signedDist(P(b.c), P(a.p1), P(a.p2));
          return { type, l: a.id, e: b.id, s: sd >= 0 ? 1 : -1 };
        }
        case 'tangentCC': {
          const d = G.dist(P(a.c), P(b.c));
          const ext = Math.abs(d - (a.r + b.r)) <= Math.abs(d - Math.abs(a.r - b.r));
          return ext ? { type, e1: a.id, e2: b.id, mode: 'ext' } : { type, e1: a.id, e2: b.id, mode: 'int', s: a.r >= b.r ? 1 : -1 };
        }
      }
      return null;
    }

    /* ---------- validated operations ---------- */

    /** a segment shrank to a point or a circle to nothing: treat as a contradiction */
    collapsed() {
      for (const e of this.entities.values()) {
        if (e.axis) continue;
        if (e.type === 'line' && this.len(e) < 1e-6) return true;
        if (e.type === 'circle' && !(e.r >= 1e-6)) return true;
      }
      return false;
    }

    /** retire a constraint that became implied: dimensions turn into measurements */
    retire(id) {
      const c = this.con(id);
      if (!c) return null;
      if (c.type === 'dim') { c.driving = false; return { c, converted: true }; }
      this.constraints.delete(id);
      return { c, removed: true };
    }

    /**
     * Add a relation, solve, and check it against the others.
     * → {status:'ok'|'redundant'|'conflict'|'replaced', c, removed}
     */
    tryAdd(spec) {
      const S = MG.Solver;
      const snap = this.snapshot();
      const c = this.addConstraint(spec);
      const undo = () => { this.constraints.delete(c.id); this.restore(snap); };
      const r = S.solve(this, { maxIter: 80 });
      if (!r.ok || this.collapsed()) { undo(); return { status: 'conflict' }; }
      const k = S.eqCount(this, c);
      if (!k) return { status: 'ok', c };
      const others = [...this.constraints.keys()].filter((id) => id !== c.id);
      const nd = S.dependents(this, others.concat(c.id)).get(c.id) || 0;
      if (nd === 0) return { status: 'ok', c };
      if (nd >= k) { undo(); return { status: 'redundant' }; }
      // partly implied: older constraints that the new one now makes redundant
      const ids = this.involved(c);
      const victims = [...S.dependents(this, [c.id].concat(others)).keys()].filter((id) => id !== c.id && this.touches(this.con(id), ids));
      if (!victims.length) { undo(); return { status: 'redundant' }; }
      return { status: 'replaced', c, removed: victims.map((id) => this.retire(id)) };
    }

    canMerge(a, b) {
      if (a === b) return false;
      const A = this.pt(a), B = this.pt(b);
      if (!A || !B || (A.fixed && B.fixed)) return false;
      for (const e of this.entities.values()) {
        if (e.type === 'line' && ((e.p1 === a && e.p2 === b) || (e.p1 === b && e.p2 === a))) return false;
      }
      return true;
    }

    /** make two points one. posFrom: 'a' | 'b' | 'mid' */
    tryMerge(a, b, posFrom) {
      if (!this.canMerge(a, b)) return { status: a === b ? 'redundant' : 'invalid' };
      const before = this.toJSON();
      let keep = a, drop = b;
      if (this.pt(b).fixed) { keep = b; drop = a; posFrom = 'keep'; }
      else if (this.pt(a).fixed) posFrom = 'keep';
      const K = this.pt(keep), D = this.pt(drop);
      if (posFrom === 'mid') { K.x = (K.x + D.x) / 2; K.y = (K.y + D.y) / 2; }
      else if ((posFrom === 'b' && keep === a) || (posFrom === 'a' && keep === b)) { K.x = D.x; K.y = D.y; }
      for (const e of this.entities.values()) for (const k of ['p1', 'p2', 'c']) if (e[k] === drop) e[k] = keep;
      for (const c of this.constraints.values()) for (const k of POINT_KEYS) if (c[k] === drop) c[k] = keep;
      if (D.trace) K.trace = true;
      if (D.standalone && !K.fixed) K.standalone = true;
      this.points.delete(drop);
      for (const c of [...this.constraints.values()]) if (this.degenerate(c)) this.constraints.delete(c.id);
      const r = MG.Solver.solve(this, { maxIter: 80 });
      if (!r.ok || this.collapsed()) { this.load(before); return { status: 'conflict' }; }
      const removed = [];
      for (const cid of MG.Solver.dependents(this, [...this.constraints.keys()]).keys()) {
        const c = this.con(cid);
        if (c && this.involved(c).has(keep)) removed.push(this.retire(cid));
      }
      return { status: 'ok', keep, removed };
    }

    degenerate(c) {
      switch (c.type) {
        case 'horizontal':
        case 'vertical': return c.a === c.b;
        case 'pointOnLine': {
          const l = this.ent(c.l);
          return !!l && (c.p === l.p1 || c.p === l.p2);
        }
        case 'parallel':
        case 'perpendicular':
        case 'equalLength': return c.l1 === c.l2;
        case 'equalRadius':
        case 'tangentCC': return c.e1 === c.e2;
        case 'dim': return c.kind === 'dist' && c.a === c.b;
      }
      return false;
    }

    /** lock a point or entity in place. spec: {p} or {e} */
    tryFix(spec, analysis) {
      if (analysis) {
        const done = spec.p ? analysis.pointDet.get(spec.p) : analysis.entDet.get(spec.e);
        if (done) return { status: 'redundant' };
      }
      const c = this.addConstraint(Object.assign({ type: 'fix' }, spec));
      const removed = [];
      const ids = this.involved(c);
      for (const cid of MG.Solver.dependents(this, [...this.constraints.keys()]).keys()) {
        const k = this.con(cid);
        if (k && this.touches(k, ids)) removed.push(this.retire(cid));
      }
      return { status: 'ok', c, removed };
    }

    /**
     * add a dimension at its current value. measure: start as a measurement
     * (it locks when a value is typed). Implied ones always stay measurements.
     */
    addDim(spec, off, measure) {
      const c = this.addConstraint(Object.assign({ type: 'dim', driving: true, off: off || { x: 0, y: 0 } }, spec));
      c.value = this.dimValue(c);
      const others = [...this.constraints.keys()].filter((id) => id !== c.id);
      const implied = (MG.Solver.dependents(this, others.concat(c.id)).get(c.id) || 0) > 0;
      if (implied || measure) c.driving = false;
      return { status: implied ? 'implied' : 'ok', c };
    }

    /** can this measurement drive geometry, or is it implied by the rest? */
    canDrive(c) {
      const was = c.driving;
      c.driving = true;
      c.value = this.dimValue(c);
      const others = [...this.constraints.keys()].filter((id) => id !== c.id);
      const ok = !(MG.Solver.dependents(this, others.concat(c.id)).get(c.id) || 0);
      c.driving = was;
      return ok;
    }

    /** change one driving dimension */
    setDim(c, v) { return this.setDims([{ c, v }]); }

    /**
     * Change several driving dimensions together: [{c, v}], all of them or none.
     * They step toward their targets in unison. The side lengths a polygon can
     * take form a convex set, so a possible shape is never refused because of
     * an impossible one halfway there.
     */
    setDims(list) {
      const snap = this.snapshot();
      const ds = list.map(({ c, v }) => ({ c, v, was: c.driving, old: c.driving ? c.value : this.dimValue(c) }));
      let steps = 1;
      for (const d of ds) {
        d.c.driving = true;
        steps = Math.max(steps, Math.ceil(Math.abs(d.v - d.old) / (0.12 * Math.max(Math.abs(d.old), 1))));
      }
      steps = Math.min(30, steps);
      for (let i = 1; i <= steps; i++) {
        for (const d of ds) d.c.value = d.old + ((d.v - d.old) * i) / steps;
        const r = MG.Solver.solve(this, { maxIter: 60 });
        if (!r.ok || this.collapsed()) {
          for (const d of ds) { d.c.value = d.old; d.c.driving = d.was; }
          this.restore(snap);
          return { status: 'conflict' };
        }
      }
      for (const d of ds) d.c.value = d.v;
      return { status: 'ok' };
    }

    /** is the drawing tied to a real size: a locked length, or something fixed in place? */
    hasScale() {
      for (const c of this.constraints.values()) {
        if (c.type === 'fix' || (c.type === 'dim' && c.driving && c.kind !== 'angle')) return true;
      }
      return false;
    }

    /** resize everything about the origin; relations and angles survive it */
    scale(k) {
      for (const p of this.points.values()) if (!p.fixed) { p.x *= k; p.y *= k; }
      for (const e of this.entities.values()) if (e.type === 'circle') e.r *= k;
      for (const c of this.constraints.values()) {
        if (c.type !== 'dim') continue;
        c.off = { x: c.off.x * k, y: c.off.y * k };
        if (c.kind !== 'angle') c.value *= k;
      }
    }

    /* ---------- closed loops (for fills, areas, challenges) ---------- */

    /** chains where every point meets exactly two (non-aux) segments */
    loops() {
      const deg = new Map(), adj = new Map();
      const lines = this.userEntities().filter((e) => e.type === 'line' && !e.aux);
      for (const l of lines) {
        for (const p of [l.p1, l.p2]) {
          deg.set(p, (deg.get(p) || 0) + 1);
          if (!adj.has(p)) adj.set(p, []);
          adj.get(p).push(l);
        }
      }
      const used = new Set(), out = [];
      for (const l0 of lines) {
        if (used.has(l0.id) || deg.get(l0.p1) !== 2 || deg.get(l0.p2) !== 2) continue;
        const pts = [l0.p1], edges = [l0.id];
        let cur = l0.p2, prev = l0, ok = true;
        used.add(l0.id);
        while (cur !== l0.p1) {
          if (deg.get(cur) !== 2) { ok = false; break; }
          pts.push(cur);
          const next = adj.get(cur).find((e) => e !== prev);
          if (!next || used.has(next.id)) { ok = false; break; }
          used.add(next.id);
          edges.push(next.id);
          cur = next.p1 === cur ? next.p2 : next.p1;
          prev = next;
        }
        if (ok && pts.length >= 3) out.push({ pts, edges });
      }
      return out;
    }

    /** all simple cycles of exactly n segments (n ≤ 8), as ordered point ids */
    cycles(n) {
      const lines = this.userEntities().filter((e) => e.type === 'line' && !e.aux);
      const adj = new Map();
      for (const l of lines) {
        for (const [a, b] of [[l.p1, l.p2], [l.p2, l.p1]]) {
          if (!adj.has(a)) adj.set(a, []);
          adj.get(a).push(b);
        }
      }
      const out = [], seen = new Set();
      const ids = [...adj.keys()].sort();
      for (const start of ids) {
        const path = [start];
        const walk = (v) => {
          if (path.length === n) {
            if ((adj.get(v) || []).includes(start)) {
              const key = [...path].sort().join('|');
              if (!seen.has(key)) { seen.add(key); out.push([...path]); }
            }
            return;
          }
          for (const w of adj.get(v) || []) {
            if (w <= start || path.includes(w)) continue;
            path.push(w);
            walk(w);
            path.pop();
          }
        };
        walk(start);
        if (out.length > 200) break;
      }
      return out;
    }

    lineBetween(a, b) {
      for (const e of this.entities.values()) {
        if (e.type === 'line' && !e.axis && ((e.p1 === a && e.p2 === b) || (e.p1 === b && e.p2 === a))) return e;
      }
      return null;
    }
  }

  MG.Sketch = Sketch;
  MG.POINT_KEYS = POINT_KEYS;
  MG.ENT_KEYS = ENT_KEYS;
})();
