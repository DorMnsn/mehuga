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

  /** how many free points sit on a point: 1 is stored as true, merged ones as their number */
  const freeCount = (p) => (p.standalone === true ? 1 : Math.max(0, p.standalone | 0));
  const setFree = (p, n) => {
    if (n > 0) p.standalone = n === 1 ? true : n;
    else delete p.standalone;
  };

  /**
   * Colours are places in the palette. col fills a closed shape or a circle (-1: left empty),
   * ink draws a line or a circle in colour. Anything else in a file is dropped.
   */
  const COLORS = 8;
  const isColor = (v, least) => Number.isInteger(v) && v >= least && v < COLORS;
  const LOOKS = ['rod', 'ladder']; // parts of machines are drawn thicker than lines
  const cleanLook = (e) => {
    if ('col' in e && !isColor(e.col, -1)) delete e.col;
    if ('ink' in e && !isColor(e.ink, 0)) delete e.ink;
    if ('look' in e && !LOOKS.includes(e.look)) delete e.look;
    return e;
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
      this.fills = new Map(); // colours of regions that share their sides with others, by regionKey
      this.seq = 1;
      this.points.set('O', { id: 'O', x: 0, y: 0, fixed: true, origin: true });
      this.points.set('XD', { id: 'XD', x: 1, y: 0, fixed: true, hidden: true });
      this.points.set('YD', { id: 'YD', x: 0, y: 1, fixed: true, hidden: true });
      this.entities.set('AX', { id: 'AX', type: 'line', p1: 'O', p2: 'XD', axis: 'x' });
      this.entities.set('AY', { id: 'AY', type: 'line', p1: 'O', p2: 'YD', axis: 'y' });
    }

    /** a page without axes and an origin, like a question in a school book */
    plain() {
      this.entities.delete('AX');
      this.entities.delete('AY');
      return this;
    }
    get isPlain() { return !this.entities.has('AX'); }

    /* ---------- basics ---------- */
    nid(prefix) { return prefix + this.seq++; }
    pt(id) { return this.points.get(id); }
    ent(id) { return this.entities.get(id); }
    /** a constraint by id; 'j:…' ids are coincidences, which are read off the sketch (see joint) */
    con(id) {
      if (typeof id === 'string' && id.startsWith('j:')) return this.joint(...id.slice(2).split(':'));
      return this.constraints.get(id);
    }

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
      if (c.type === 'coincident') {
        s.add(c.p);
        for (const x of this.endsAt(c.p)) if (!c.ent || c.ent === x.e.id) s.add(x.e.id);
        return s;
      }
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

    /* ---------- coincidence ---------- */

    /** ends and centres of shapes that sit on a point: [{e, k}], oldest shape first */
    endsAt(pid) {
      const out = [];
      for (const e of this.entities.values()) {
        if (e.axis) continue;
        for (const k of e.type === 'line' ? ['p1', 'p2'] : ['c']) if (e[k] === pid) out.push({ e, k });
      }
      return out;
    }

    /**
     * Shapes that meet share one point, so their coincidence is not stored: it is read off
     * the sketch, and otherwise behaves like any relation (id, name, icon, delete).
     * joint(point): everything that meets there. joint(point, shape): the end of that one shape.
     * → {id, type:'coincident', p, ent?}, or null when nothing meets there.
     */
    joint(pid, eid) {
      const p = this.pt(pid);
      if (!p || p.hidden) return null;
      const ends = this.endsAt(pid);
      if (ends.length + freeCount(p) + (p.origin ? 1 : 0) < 2) return null;
      if (!eid) return { id: 'j:' + pid, type: 'coincident', p: pid };
      return ends.some((x) => x.e.id === eid) ? { id: 'j:' + pid + ':' + eid, type: 'coincident', p: pid, ent: eid } : null;
    }

    /** give one end of a shape another point; the relations and lengths of that shape go with it */
    moveEnd({ e, k }, to) {
      const from = e[k], far = e.type === 'line' ? e[k === 'p1' ? 'p2' : 'p1'] : null;
      const twin = [...this.entities.values()].some((x) => x !== e && x.type === 'line' && ((x.p1 === from && x.p2 === far) || (x.p2 === from && x.p1 === far)));
      e[k] = to;
      for (const c of this.constraints.values()) {
        const along = !!far && !twin && ((c.a === from && c.b === far) || (c.b === from && c.a === far));
        if (c.ent ? c.ent !== e.id : !along) continue;
        for (const q of ['a', 'b']) if (c[q] === from) c[q] = to;
      }
    }

    /** undo a coincidence: everything stays where it is, on points of its own */
    separate(c) {
      const p = this.pt(c.p), ends = this.endsAt(c.p), free = freeCount(p);
      const fresh = (extra) => this.addPoint(p.x, p.y, extra).id;
      if (c.ent) {
        for (const x of ends) if (x.e.id === c.ent) this.moveEnd(x, fresh());
      } else if (p.origin) {
        // off the origin, in one piece
        const q = this.pt(fresh());
        setFree(q, free);
        setFree(p, 0);
        for (const x of ends) this.moveEnd(x, q.id);
      } else {
        // the oldest keeps the point, with whatever else was said about it
        for (let i = 1; i < free; i++) fresh({ standalone: true });
        setFree(p, Math.min(free, 1));
        for (const x of free ? ends : ends.slice(1)) this.moveEnd(x, fresh());
      }
      if (!this.joint(p.id)) delete p.joined;
    }

    /* ---------- removal ---------- */
    removeConstraint(id) {
      const c = this.con(id);
      if (c && c.type === 'coincident') this.separate(c);
      else this.constraints.delete(id);
    }
    removeEntity(id) {
      const e = this.ent(id);
      if (!e || e.axis) return;
      this.entities.delete(id);
      this.gc();
    }
    removePoint(id) {
      const p = this.pt(id);
      if (!p) return;
      if (p.fixed) { setFree(p, 0); return; } // the origin stays; free points on it go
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
      for (const key of [...this.fills.keys()]) if (!key.split(' ').every((id) => this.entities.has(id))) this.fills.delete(key);
    }

    /* ---------- serialisation ---------- */
    toJSON() {
      const o = this.pt('O'), origin = {};
      for (const k of ['standalone', 'joined']) if (o[k]) origin[k] = o[k];
      return {
        app: 'mehuga',
        v: 1,
        seq: this.seq,
        ...(this.isPlain ? { plain: true } : {}),
        points: [...this.points.values()].filter((p) => !SPECIAL.has(p.id)).map(strip),
        entities: this.userEntities().map(strip),
        constraints: [...this.constraints.values()].map(strip),
        ...(Object.keys(origin).length ? { origin } : {}),
        ...(this.fills.size ? { fills: Object.fromEntries(this.fills) } : {}),
      };
    }
    load(data) {
      this.clear();
      if (!data || typeof data !== 'object') return this;
      if (data.plain === true) this.plain();
      const num = (v) => (typeof v === 'number' && isFinite(v) ? v : 0);
      const okId = (id) => typeof id === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(id);
      for (const p of data.points || []) {
        if (!p || !okId(p.id) || SPECIAL.has(p.id)) continue;
        const q = Object.assign({}, p, { x: num(p.x), y: num(p.y) });
        setFree(q, Math.min(99, freeCount(q)));
        if ('label' in q && typeof q.label !== 'string') delete q.label;
        else if (q.label) q.label = q.label.slice(0, 24);
        this.points.set(q.id, q);
      }
      if (data.origin && typeof data.origin === 'object') {
        const o = this.pt('O');
        setFree(o, Math.min(99, freeCount(data.origin)));
        if (data.origin.joined) o.joined = true;
      }
      for (const e of data.entities || []) {
        if (!e || !okId(e.id) || e.axis) continue;
        if (e.type === 'line' && this.points.has(e.p1) && this.points.has(e.p2) && e.p1 !== e.p2) this.entities.set(e.id, cleanLook(Object.assign({}, e)));
        if (e.type === 'circle' && this.points.has(e.c)) this.entities.set(e.id, cleanLook(Object.assign({}, e, { r: Math.abs(num(e.r)) || 1 })));
      }
      for (const c of data.constraints || []) {
        if (!c || !okId(c.id) || typeof c.type !== 'string') continue;
        const k = Object.assign({}, c);
        for (const f of ['value', 'target', 's', 'sign', 'orient', 's1', 's2', 'arc']) if (f in k) k[f] = num(k[f]);
        if (k.type === 'dim') {
          if (!DIM_KINDS.has(k.kind)) continue;
          const o = k.off && typeof k.off === 'object' ? k.off : {};
          k.off = { x: num(o.x), y: num(o.y) };
          k.driving = !!k.driving;
        }
        if (this.valid(k)) this.constraints.set(k.id, k);
      }
      if (data.fills && typeof data.fills === 'object') {
        for (const key of Object.keys(data.fills)) if (isColor(data.fills[key], -1)) this.fills.set(key, data.fills[key]);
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
      // which side a circle touches from can change while solving (see crossOver)
      m.sides = [...this.constraints.values()].filter((c) => 's' in c || c.mode).map((c) => [c.id, c.s, c.mode]);
      return m;
    }
    restore(m) {
      for (const [id, s, mode] of m.sides || []) {
        const c = this.constraints.get(id);
        if (c) { c.s = s; if (mode) c.mode = mode; }
      }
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
        case 'collinear': return b.axis ? { type, l1: b.id, l2: a.id } : { type, l1: a.id, l2: b.id };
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
      if (!this.settle(c, snap)) { undo(); return { status: 'conflict' }; }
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

    /**
     * Solve with a new relation. Left to itself the solver would squash two lines onto
     * each other, so for collinear ones it starts from one laid on the other, and the
     * start that changes the sizes in the drawing least wins. When it makes no difference
     * the lighter shape moves, and between equals the second line.
     */
    settle(c, snap) {
      const solve = () => MG.Solver.solve(this, { maxIter: 80 }).ok && !this.collapsed();
      if (c.type !== 'collinear') return solve();
      const l1 = this.ent(c.l1), l2 = this.ent(c.l2);
      const pairs = [[l2, l1], [l1, l2]], starts = [];
      if (this.tiedTo(l1, c).size < this.tiedTo(l2, c).size) pairs.reverse();
      for (const whole of [true, false]) for (const [l, ref] of pairs) starts.push(() => this.layOn(l, ref, whole, c));
      starts.push(() => true);
      let best = null, least = Infinity;
      for (const start of starts) {
        this.restore(snap);
        if (!start() || !solve()) continue;
        const d = this.distortion(snap);
        if (d < least * 0.9 - 1e-9) { least = d; best = this.snapshot(); }
      }
      this.restore(best || snap);
      return !!best;
    }

    /**
     * Turn and slide a line onto the line of ref, keeping its length. whole: together with
     * everything tied to it. False when something fixed, or ref itself, is in the way.
     */
    layOn(l, ref, whole, skip) {
      const P = (id) => this.pt(id);
      const pins = MG.Solver.fixedSets(this).pts;
      const pinned = (id) => P(id).fixed || pins.has(id);
      const move = whole ? this.tiedTo(l, skip) : new Set([l.p1, l.p2]);
      const a = P(l.p1), b = P(l.p2), u = G.norm(this.dir(ref));
      const V = [l.p1, l.p2].find((id) => id === ref.p1 || id === ref.p2);
      let turn, from, to;
      if (V) {
        // hinged on the shared end: straighten the bend, or fold it shut when it is nearly closed
        if (whole) return false;
        move.delete(V);
        from = to = { x: P(V).x, y: P(V).y };
        const arm = G.sub(P(l.p1 === V ? l.p2 : l.p1), from), other = G.sub(P(ref.p1 === V ? ref.p2 : ref.p1), from);
        const gap = Math.abs(G.wrapPi(G.angle(arm) - G.angle(other)));
        const shut = gap < (ref.axis ? 90 : 45) * G.DEG;
        turn = G.wrapPi(G.angle(other) + (shut ? 0 : Math.PI) - G.angle(arm));
      } else {
        if (move.has(ref.p1) || move.has(ref.p2)) return false;
        turn = G.wrapPi(G.angle(u) - G.angle(G.sub(b, a)));
        if (Math.abs(turn) > Math.PI / 2) turn = G.wrapPi(turn + Math.PI);
        from = G.mid(a, b);
        const f = G.project(from, P(ref.p1), P(ref.p2));
        to = { x: f.x, y: f.y };
      }
      if ([...move].some(pinned)) return false;
      for (const id of move) {
        const p = P(id), q = G.add(to, G.rot(G.sub(p, from), turn));
        p.x = q.x;
        p.y = q.y;
      }
      return true;
    }

    /** the points tied to a line, through shapes that meet and through relations and locked sizes (all but `skip`) */
    tiedTo(l, skip) {
      const pts = new Set(), ents = new Set(), stack = [l.id];
      while (stack.length) {
        const id = stack.pop(), e = this.ent(id);
        if ((e ? ents : pts).has(id) || (e && e.axis)) continue;
        (e ? ents : pts).add(id);
        if (e) stack.push(...this.entityPoints(e));
        else for (const x of this.endsAt(id)) stack.push(x.e.id);
        for (const c of this.constraintsOf(id)) {
          if (c !== skip && c.type !== 'fix' && (c.type !== 'dim' || c.driving)) stack.push(...this.involved(c));
        }
      }
      return pts;
    }

    /** how far the lengths and radii are from those in an earlier snapshot */
    distortion(snap) {
      let sum = 0;
      for (const e of this.userEntities()) {
        const [ax, ay] = snap.get(e.type === 'circle' ? e.id : e.p1), [bx, by] = e.type === 'circle' ? [] : snap.get(e.p2);
        sum += e.type === 'circle' ? (e.r - ax) ** 2 : (this.len(e) - Math.hypot(bx - ax, by - ay)) ** 2;
      }
      return sum;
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
      // the older point keeps its id, so joining again after a separation gives back the same point
      const age = (id) => parseInt(id.replace(/^\D+/, ''), 10) || 0;
      let keep = a, drop = b;
      if (this.pt(b).fixed) { keep = b; drop = a; posFrom = 'keep'; }
      else if (this.pt(a).fixed) posFrom = 'keep';
      else if (age(b) < age(a)) { keep = b; drop = a; }
      const K = this.pt(keep), D = this.pt(drop);
      if (posFrom === 'mid') { K.x = (K.x + D.x) / 2; K.y = (K.y + D.y) / 2; }
      else if ((posFrom === 'b' && keep === a) || (posFrom === 'a' && keep === b)) { K.x = D.x; K.y = D.y; }
      for (const e of this.entities.values()) for (const k of ['p1', 'p2', 'c']) if (e[k] === drop) e[k] = keep;
      for (const c of this.constraints.values()) for (const k of POINT_KEYS) if (c[k] === drop) c[k] = keep;
      if (D.trace) K.trace = true;
      setFree(K, freeCount(K) + freeCount(D));
      K.joined = true; // made on purpose, so its icon always shows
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
        case 'collinear': {
          const l1 = this.ent(c.l1), l2 = this.ent(c.l2);
          return !!l1 && !!l2 && [l2.p1, l2.p2].every((p) => p === l1.p1 || p === l1.p2);
        }
        case 'fix': return !!c.p && !!this.pt(c.p) && !!this.pt(c.p).fixed;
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

    /**
     * Closed shapes, as {pts, edges}: chains where every point meets exactly two (non-aux)
     * segments, and the separate regions of shapes that share corners.
     */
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
      const done = new Set();
      for (const lp of out) for (const id of lp.edges) done.add(id);
      return out.concat(this.faces(lines.filter((l) => !done.has(l.id))));
    }

    /** the regions that segments with common corners enclose, such as two squares on one side */
    faces(lines) {
      const at = new Map();
      for (const l of lines) for (const p of [l.p1, l.p2]) at.set(p, (at.get(p) || 0) + 1);
      // a line that leads nowhere encloses nothing
      for (let again = true; again;) {
        const rest = lines.filter((l) => at.get(l.p1) > 1 && at.get(l.p2) > 1);
        again = rest.length < lines.length;
        for (const l of lines) if (!rest.includes(l)) for (const p of [l.p1, l.p2]) at.set(p, at.get(p) - 1);
        lines = rest;
      }
      if (lines.length < 3) return [];
      const ways = new Map();
      for (const l of lines) {
        for (const [a, b] of [[l.p1, l.p2], [l.p2, l.p1]]) {
          if (!ways.has(a)) ways.set(a, []);
          ways.get(a).push({ to: b, l: l.id, ang: G.angle(G.sub(this.pt(b), this.pt(a))) });
        }
      }
      for (const w of ways.values()) w.sort((x, y) => x.ang - y.ang);
      const seen = new Set(), out = [];
      for (const [a0, ws] of ways) {
        for (const w0 of ws) {
          if (seen.has(a0 + '>' + w0.l)) continue;
          // keep the region on the left: at each corner take the first way clockwise from the one behind
          const pts = [], edges = [];
          let a = a0, w = w0;
          while (!seen.has(a + '>' + w.l)) {
            seen.add(a + '>' + w.l);
            pts.push(a);
            edges.push(w.l);
            const next = ways.get(w.to), back = w.l;
            const i = next.findIndex((x) => x.l === back);
            a = w.to;
            w = next[(i + next.length - 1) % next.length];
          }
          const area = G.polygonArea(pts.map((id) => this.pt(id)));
          if (pts.length >= 3 && area > 1e-6) out.push({ pts, edges });
        }
      }
      return out;
    }

    /* ---------- colours ---------- */

    regionKey(lp) { return [...lp.edges].sort().join(' '); }

    /** the colour of a closed shape: its own, or the one that most of its sides have; null when there is none yet */
    regionColor(lp) {
      const own = this.fills.get(this.regionKey(lp));
      if (own != null) return own;
      const n = new Map();
      for (const id of lp.edges) { const c = this.ent(id).col; if (c != null) n.set(c, (n.get(c) || 0) + 1); }
      let best = null;
      for (const [c, k] of n) if (best == null || k > n.get(best)) best = c;
      return best;
    }

    /** colour a closed shape. Its sides remember the colour, unless a neighbour shares one of them */
    paintRegion(lp, col) {
      const key = this.regionKey(lp);
      const shared = this.loops().some((o) => this.regionKey(o) !== key && o.edges.some((id) => lp.edges.includes(id)));
      if (shared) { this.fills.set(key, col); return; }
      this.fills.delete(key);
      for (const id of lp.edges) this.ent(id).col = col;
    }

    /**
     * the colour that is used least. order: the palette, first choice first.
     * disc {x, y, r}: a new circle that crosses another one takes a colour next to it in the rainbow, because those two mix well
     */
    nextColor(order, disc) {
      const last = disc && this.userEntities().filter((e) => {
        if (e.type !== 'circle' || e.col == null || e.col < 0) return false;
        const d = G.dist(this.pt(e.c), disc);
        return d < e.r + disc.r && d > Math.abs(e.r - disc.r);
      }).pop();
      if (last) order = order.map((_, i) => (last.col + 1 + i) % order.length); // the palette is numbered in the order of the rainbow
      const n = new Map(order.map((c) => [c, 0])), count = (c) => { if (n.has(c)) n.set(c, n.get(c) + 1); };
      for (const lp of this.loops()) count(this.regionColor(lp));
      for (const e of this.userEntities()) if (e.type === 'circle' && !e.aux) count(e.col);
      return order.reduce((a, b) => (n.get(b) < n.get(a) ? b : a));
    }

    /** give every new closed shape and circle a colour of its own; returns the ids of those that got one */
    colorNew(order) {
      const fresh = [], open = (lp) => lp.edges.filter((id) => this.ent(id).col == null);
      for (const lp of this.loops()) {
        const mine = open(lp);
        // a shape that is closed mostly by old sides belongs with its neighbour
        if (this.fills.has(this.regionKey(lp)) || mine.length * 2 <= lp.edges.length) continue;
        const c = this.nextColor(order);
        for (const id of mine) this.ent(id).col = c;
        fresh.push(lp.edges[0]);
      }
      for (const e of this.userEntities()) {
        if (e.type === 'circle' && !e.aux && e.col == null) { e.col = this.nextColor(order, { x: this.pt(e.c).x, y: this.pt(e.c).y, r: e.r }); fresh.push(e.id); }
      }
      return fresh;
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
