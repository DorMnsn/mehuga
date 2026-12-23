/* מחוגה — questions and tasks by grade and topic: how they are made, drawn and checked.
 * What is asked in each grade is in grade7.js, grade8.js, grade9.js and grade10.js.
 *
 * An item is q(r), a function of random numbers that returns one question:
 *   ask      what is asked
 *   fig(f)   draws the figure (see Fig): what is given is locked, and what is asked shows a "?"
 *   why      the reason, said after a right answer
 *   axes, props, view, tool    the page has axes; a little picture behind it; what is seen; the tool in hand
 *   checks   what to check after a wrong one, from the first step to the whole calculation
 * and one of four kinds:
 *   answer, unit, tol, slips    a number is typed. slips: [the wrong number, or a test of it; what went wrong there]
 *   options                     [text] is the right one, and [text, why not] the others
 *   want, wrong                 a line is clicked in the drawing. wrong: {name of a line: why not}
 *   test(M, id)                 something is drawn. Returns [what is needed, is it there, what to check]
 * A check, and the explanation of a slip, can be [text, 'AB ABC']: these parts of the drawing light up with it.
 */
(function () {
  'use strict';
  const MG = (globalThis.MG = globalThis.MG || {});
  const G = MG.G, K = MG.Kit, H = MG.Challenges.H, S = MG.Solver;

  /* ---------- numbers and words ---------- */

  /** random numbers that come out the same for the same seed */
  function random(seed) {
    let s = seed >>> 0;
    const next = () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), s | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const r = {
      next,
      /** goes back to the start of the row of numbers */
      start() { s = seed >>> 0; },
      int: (a, b, step = 1) => a + step * Math.floor(next() * (Math.floor((b - a) / step) + 1)),
      pick: (list) => list[Math.floor(next() * list.length)],
      yes: () => next() < 0.5,
      shuffle(list) {
        const a = [...list];
        for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
        return a;
      },
      /** tries again until the numbers suit the question */
      find(make, ok) {
        for (let i = 0; i < 2000; i++) { const v = make(); if (ok(v)) return v; }
        throw new Error('no numbers suit this question');
      },
    };
    return r;
  }

  const fmt = (v) => (typeof v === 'number' ? G.fmt(v, 2) : v);
  /** a calculation inside a Hebrew sentence: E`6 · 8 : 2 = ${24}` */
  const E = (s, ...v) => K.ltr(s.reduce((t, x, i) => t + fmt(v[i - 1]) + x));
  /** a text with numbers: T`השטח הוא ${12.5}` */
  const T = (s, ...v) => s.reduce((t, x, i) => t + fmt(v[i - 1]) + x);

  /* ---------- the figure ---------- */

  /** A goes to D, B to E, and C to F */
  const IMAGE = { A: 'D', B: 'E', C: 'F' };
  const REF = 240; // how wide a figure is on a phone: labels are placed so that they are clear of it there

  /** the direction from the point p that is clearest of the lines and circles through it; down when there are none */
  function openWay(M, p, tol) {
    const rays = [], to = (z) => Math.atan2(z.y - p.y, z.x - p.x);
    for (const e of M.userEntities()) {
      if (e.type === 'line') {
        const a = M.pt(e.p1), b = M.pt(e.p2);
        if (e.p1 !== p.id && e.p2 !== p.id && G.distToSeg(p, a, b) > tol) continue;
        for (const q of [a, b]) if (G.dist(p, q) > tol) rays.push(to(q));
      } else if (e.c !== p.id) {
        const o = M.pt(e.c);
        if (Math.abs(G.dist(o, p) - e.r) < tol) rays.push(to(o) - 1.3, to(o), to(o) + 1.3);
      }
    }
    if (!rays.length) return -Math.PI / 2;
    const all = rays.map(G.wrap2Pi).sort((a, b) => a - b);
    let best = 0, wide = -1;
    all.forEach((a, i) => {
      const gap = (i + 1 < all.length ? all[i + 1] : all[0] + G.TAU) - a;
      if (gap > wide + 1e-6) { wide = gap; best = a + gap / 2; }
    });
    return best;
  }

  const WIDE = 0.71; // half of what is seen, compared with the size of the drawing

  /** a drawing whose parts have names: points by a letter, segments by two, angles by three */
  class Fig {
    constructor(M) {
      this.M = M;
      this.id = {};
      this.labels = [];
    }
    /** points: {A: [x, y], …} */
    at(o) {
      for (const n in o) this.id[n] = K.pt(this.M, o[n][0], o[n][1]);
      return this;
    }
    p(n) { return this.M.pt(this.id[n]); }
    /** the triangle ABC by the side AB and the angles next to it; AB lies flat unless it is turned */
    asa(n, base, a, b, turn) {
      const t = Math.tan(a * G.DEG), u = Math.tan(b * G.DEG), x = a === 90 ? 0 : b === 90 ? base : (base * u) / (t + u);
      const y = a === 90 ? base * u : x * t;
      return this.turned({ [n[0]]: [0, 0], [n[1]]: [base, 0], [n[2]]: [x, y] }, turn);
    }
    /** the triangle ABC by its sides AB, BC, CA */
    sss(n, ab, bc, ca, turn) {
      const x = (ab * ab + ca * ca - bc * bc) / (2 * ab);
      return this.turned({ [n[0]]: [0, 0], [n[1]]: [ab, 0], [n[2]]: [x, Math.sqrt(Math.max(0, ca * ca - x * x))] }, turn);
    }
    turned(o, deg) {
      const a = (deg || 0) * G.DEG;
      for (const n in o) { const q = G.rot({ x: o[n][0], y: o[n][1] }, a); o[n] = [q.x, q.y]; }
      return this.at(o);
    }

    name(n, id) { this.id[n] = this.id[[...n].reverse().join('')] = id; }
    /** segments: 'AB BC CA' */
    lines(s) {
      for (const n of s.split(' ')) this.name(n, this.M.addLine(this.id[n[0]], this.id[n[1]]).id);
      return this;
    }
    /** a closed shape through its corners */
    shape(n) { return this.lines([...n].map((a, i) => a + n[(i + 1) % n.length]).join(' ')); }
    /** points in a row on one straight line, joined one after the other: 'ADB' */
    row(n) {
      for (let i = 1; i < n.length; i++) this.lines(n[i - 1] + n[i]);
      for (let i = 2; i < n.length; i++) this.rule('collinear', n[i - 2] + n[i - 1], n[i - 1] + n[i], true);
      return this;
    }
    aux(s) { for (const n of s.split(' ')) this.line(n).aux = true; return this; }
    /** segments that stay level, or upright */
    level(s) { return this.along('horizontal', s); }
    upright(s) { return this.along('vertical', s); }
    along(type, s) {
      for (const n of s.split(' ')) { const e = this.line(n); this.M.addConstraint({ type, a: e.p1, b: e.p2, ent: e.id, quiet: true }); }
      return this;
    }
    /** a rectangle by its corners: one right angle is marked, and the others follow */
    rect(n, w, h, turn) {
      this.turned({ [n[0]]: [0, 0], [n[1]]: [w, 0], [n[2]]: [w, h], [n[3]]: [0, h] }, turn).shape(n);
      this.perp(n[0] + n[1] + ' ' + n[1] + n[2]);
      this.par(`${n[0]}${n[1]} ${n[3]}${n[2]}`, true);
      return this.par(`${n[1]}${n[2]} ${n[0]}${n[3]}`, true);
    }
    circle(o, r) {
      this.id.c = this.M.addCircle(this.id[o], r).id;
      return this;
    }
    /** the points are on the circle */
    on(n) {
      for (const a of n) this.M.addConstraint({ type: 'pointOnCircle', p: this.id[a], e: this.id.c, quiet: true });
      return this;
    }
    line(n) {
      const e = this.M.ent(this.id[n]);
      if (!e) throw new Error('no line ' + n);
      return e;
    }

    rule(type, a, b, quiet) {
      const x = this.line(a), y = this.line(b);
      const spec = type === 'equalLength' ? { type, l1: x.id, l2: y.id } : this.M.relSpec(type, x, y);
      if (quiet) spec.quiet = true;
      this.M.addConstraint(spec);
    }
    chain(type, s, quiet) {
      const n = s.split(' ');
      for (let i = 1; i < n.length; i++) this.rule(type, n[0], n[i], quiet);
      return this;
    }
    /* each of these holds for all the segments that are named, and shows its sticker unless it is quiet */
    eq(s, quiet) { return this.chain('equalLength', s, quiet); }
    par(s, quiet) { return this.chain('parallel', s, quiet); }
    perp(s, quiet) { return this.chain('perpendicular', s, quiet); }
    /** a circle that only its rim is drawn of */
    bare() { this.M.ent(this.id.c).col = -1; return this; }
    /** segments that touch the circle */
    touch(s, quiet) {
      for (const n of s.split(' ')) this.M.addConstraint(Object.assign(this.M.relSpec('tangentLC', this.line(n), this.M.ent(this.id.c)), quiet ? { quiet } : {}));
      return this;
    }
    /** points that nothing is drawn through stay in the drawing too */
    alone() {
      const used = new Set([...this.M.entities.values()].flatMap((e) => this.M.entityPoints(e)));
      for (const n in this.id) { const p = this.M.pt(this.id[n]); if (p && !p.origin && !used.has(p.id)) p.standalone = true; }
    }
    /** points that can't be moved */
    fix(n) { for (const a of n) this.p(a).fixed = true; return this; }

    /** the triangle ABC and its image DEF by a move; both stay where they are */
    image(tri, move) {
      this.at(tri).shape('ABC');
      const o = {};
      for (const k of 'ABC') o[IMAGE[k]] = move(tri[k]);
      return this.at(o).shape('DEF').fix('ABCDEF');
    }

    /**
     * A triangle like ABC next to it. to: the letters of its corners by the order of A, B, C.
     * o: turn, in degrees; flip; scale; or points, the corners themselves
     */
    twin(to, o) {
      const P = [...'ABC'].map((k) => this.p(k)), k = o.scale || 1;
      const span = (l) => { const x = l.map((p) => p.x), y = l.map((p) => p.y); return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]; };
      const mid = (l) => { const s = span(l); return { x: (s[0] + s[2]) / 2, y: (s[1] + s[3]) / 2 }; };
      const Q = o.points ? o.points.map(([x, y]) => ({ x, y })) : P.map((p) => G.rot({ x: (o.flip ? -p.x : p.x) * k, y: p.y * k }, (o.turn || 0) * G.DEG));
      const apart = (R) => Math.min(...P.map((p, i) => Math.min(...R.map((q, j) => Math.min(G.distToSeg(p, q, R[(j + 1) % 3]), G.distToSeg(q, p, P[(i + 1) % 3]))))));
      // beside, above or below ABC: where the whole drawing is smallest (a page has more room in its width), with room for the letters between the two
      const from = G.sub(mid(P), mid(Q)), s = span([...P, ...Q.map((q) => G.add(q, from))]), size = s[2] - s[0] + s[3] - s[1];
      let best = null;
      for (let a = -90; a <= 90; a += 15) {
        let last = null;
        for (let t = 2 * size; t > 0; t -= size / 60) {
          const R = Q.map((q) => G.add(G.add(q, from), { x: t * Math.cos(a * G.DEG), y: t * Math.sin(a * G.DEG) })), b = span([...P, ...R]), whole = Math.max((b[2] - b[0]) / 1.35, b[3] - b[1]);
          if (apart(R) < 0.24 * whole) break;
          last = { R, whole };
        }
        if (last && (!best || last.whole < best.whole * 0.98)) best = last;
      }
      const at = {};
      [...to].forEach((n, i) => { at[n] = [best.R[i].x, best.R[i].y]; });
      return this.at(at).shape(to);
    }

    /** the box around everything that is drawn: [cx, cy, size] */
    box() {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      const grow = (x, y, r) => { x0 = Math.min(x0, x - r); y0 = Math.min(y0, y - r); x1 = Math.max(x1, x + r); y1 = Math.max(y1, y + r); };
      const used = new Set(Object.values(this.id));
      for (const p of this.M.points.values()) if (!p.hidden && (!p.origin || used.has('O'))) grow(p.x, p.y, 0);
      for (const e of this.M.entities.values()) if (e.type === 'circle') { const o = this.M.pt(e.c); grow(o.x, o.y, e.r); }
      return isFinite(x0) ? [(x0 + x1) / 2, (y0 + y1) / 2, Math.max(x1 - x0, y1 - y0)] : [45, 30, 100];
    }
    /** what is seen: the drawing with room around it for its letters and numbers */
    view() {
      const [x, y, s] = this.box(), h = s * WIDE;
      let x0 = x - h, y0 = y - h, x1 = x + h, y1 = y + h;
      for (const { c } of this.shown()) {
        if (!c.span) continue;
        for (const k of [c.a, c.b]) {
          const p = G.add(this.M.pt(k), G.sub(c.off, G.project(c.off, { x: 0, y: 0 }, G.sub(this.M.pt(c.b), this.M.pt(c.a))))), m = 0.05 * s;
          x0 = Math.min(x0, p.x - m); y0 = Math.min(y0, p.y - m); x1 = Math.max(x1, p.x + m); y1 = Math.max(y1, p.y + m);
        }
      }
      return [(x0 + x1) / 2, (y0 + y1) / 2, Math.max(x1 - x0, y1 - y0)];
    }

    /**
     * A length by two letters, an angle by three, the radius by 'r'. how:
     *   drive, quiet   locked, and not shown
     *   side           a length: -1 for the other side of the line. An angle: where in it the number is, from -1, at the first letter, to 1
     *   far            how far the number is, compared with the usual
     *   arc            how big the arc of an angle is
     */
    dim(n, how) {
      const M = this.M, o = Object.assign({}, how), u = this.box()[2] / REF;
      let spec;
      if (n === 'r') spec = { kind: 'radius', e: (o.e = this.id.c) };
      else if (n.length === 2) {
        const e = M.lineBetween(this.id[n[0]], this.id[n[1]]);
        spec = { kind: 'dist', a: this.id[n[0]], b: this.id[n[1]] };
        if (e) spec.ent = e.id;
        else spec.span = true;
      } else {
        const v = this.p(n[1]), dir = (q) => G.norm(G.sub(this.p(q), v));
        spec = M.dimSpec([{ t: 'e', id: this.arm(n[1], n[0]) }, { t: 'e', id: this.arm(n[1], n[2]) }], G.add(v, G.norm(G.add(dir(n[0]), dir(n[2])))));
        if (o.arc) spec.arc = o.arc;
      }
      const res = M.addDim(spec, this.place(n, o, u), !o.drive);
      if (o.quiet) res.c.quiet = true;
      else {
        const key = 'num' + this.labels.length;
        this.id[key] = res.c.id;
        this.labels.push({ key, n, o });
      }
      if (n.length !== 2 || !this.id[n]) this.name(n, res.c.id);
      return res;
    }
    /** the numbers that are in the drawing now, without those that were deleted since */
    shown() { return this.labels.filter((l) => (l.c = this.M.con(this.id[l.key])) && [...l.n].every((x) => x === 'r' || this.p(x))); }
    /** where the number of a measurement goes, from the middle of what it measures; u: units in one pixel */
    place(n, o, u) {
      const M = this.M, far = o.far || 1;
      if (n === 'r') {
        const a = (o.side == null ? 45 : o.side) * G.DEG, k = M.ent(o.e).r * 0.62 * far;
        return { x: k * Math.cos(a), y: k * Math.sin(a) };
      }
      const a = this.p(n[0]), b = this.p(n[1]);
      if (n.length === 2) {
        const box = this.box(), m = G.mid(a, b), on = M.lineBetween(this.id[n[0]], this.id[n[1]]);
        let w = G.norm(G.perp(G.sub(b, a)));
        // on the side that has more room; when both are free, outside the shape
        const one = Math.min(this.room(m, w), box[2]), two = Math.min(this.room(m, G.mul(w, -1)), box[2]);
        if (Math.abs(one - two) > 0.02 * box[2] ? one < two : G.dot(w, G.sub(m, { x: box[0], y: box[1] })) < 0) w = G.mul(w, -1);
        w = G.mul(w, (o.side || 1) * far * (13 * Math.abs(w.y) + 21 * Math.abs(w.x) + 8) * (on ? 1 : 1.7) * u);
        return G.add(w, G.mul(G.sub(b, a), o.slide || 0));
      }
      const c = this.p(n[2]), p = G.norm(G.sub(a, b)), q = G.norm(G.sub(c, b)), half = G.angleAt(b, a, c) / 2;
      // in a narrow angle it is further from the corner, but not further than the arms go
      const d = Math.min(far * Math.max(44, 17 / Math.tan(half)) * u, 0.88 * Math.max(G.dist(a, b), G.dist(c, b), 40 * u));
      return G.mul(G.rot(G.norm(G.add(p, q)), (o.side || 0) * half * (G.cross(p, q) < 0 ? -1 : 1)), d);
    }
    /**
     * Moves the numbers a little, so that on a phone too they don't cover each other, the letters, the points or a line,
     * and so that it is clear which line a length belongs to: next to it, or on it when another line is just as near.
     * view: what is seen, [cx, cy, size] or [cx, cy, width, height]; s: how many pixels one unit takes, when it is known.
     * A number that was moved by hand stays where it is.
     */
    settle(view, s) {
      const M = this.M, size = this.box()[2], [cx, cy, all, high] = view || [...this.box().slice(0, 2), size * WIDE * 2], u = s ? 1 / s : all / (REF * WIDE * 2), L = this.shown();
      const halfW = all / 2 - 2 * u, halfH = (high || all) / 2 - 2 * u;
      const rect = (x, y, w, h) => ({ x: x - (w * u) / 2, y: y - (h * u) / 2, w: w * u, h: h * u });
      const meet = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
      const cuts = (r, a, b) => {
        let t0 = 0, t1 = 1;
        for (const [p, d, lo, hi] of [[a.x, b.x - a.x, r.x, r.x + r.w], [a.y, b.y - a.y, r.y, r.y + r.h]]) {
          if (Math.abs(d) < 1e-12) { if (p < lo || p > hi) return 0; continue; }
          const k = [(lo - p) / d, (hi - p) / d].sort((x, y) => x - y);
          t0 = Math.max(t0, k[0]);
          t1 = Math.min(t1, k[1]);
        }
        return t1 > t0 ? ((t1 - t0) * G.dist(a, b)) / u : 0;
      };
      const still = [];
      for (const n in this.id) {
        const p = n.length === 1 && this.p(n);
        if (!p) continue;
        still.push(rect(p.x, p.y, 14, 14));
        if (!/^[A-Z]$/.test(n)) continue; // a point without a letter
        const a = openWay(M, p, 1e-3 * size);
        still.push(rect(p.x + 18 * u * Math.cos(a), p.y + 18 * u * Math.sin(a), 16, 18));
      }
      const lines = M.userEntities().filter((e) => e.type === 'line'), rounds = M.userEntities().filter((e) => e.type === 'circle');
      // measurements that were added to the figure
      for (const c of this.added()) { const a = M.dimAnchor(c); still.push(rect(a.x + c.off.x, a.y + c.off.y, 44, 25)); }
      const text = (l) => (l.n === 'r' ? 'R ' : '') + G.fmt(M.dimValue(l.c), l.n.length === 3 ? 1 : 2) + (l.n.length === 3 ? '°' : '');
      for (const l of L) {
        l.w = Math.max(25, 17 + 8.4 * text(l).length);
        l.at = M.dimAnchor(l.c);
        const s = l.o.side, f = l.o.far || 1, list = [];
        const add = (o, cost) => list.push({ off: this.place(l.n, Object.assign({}, l.o, { e: l.c.e }, o), u), cost });
        if (l.n === 'r') for (const d of [0, 25, -25, 50, -50, 90, 135, 180, 225]) add({ side: (s == null ? 45 : s) + d }, Math.abs(d) / 6);
        else if (l.n.length === 2) for (const side of [1, -1]) for (const slide of [0, 0.12, -0.12, 0.22, -0.22]) for (const far of [1, 1.35, 1.7]) add({ side: side * (s || 1), slide, far: far * f }, (side < 0 ? 14 : 0) + 110 * Math.abs(slide) + 24 * (far - 1));
        else for (const d of [0, 0.25, -0.25, 0.5, -0.5]) for (const far of [1, 1.2, 1.45, 1.75, 2.1]) if (Math.abs((s || 0) + d) < 0.8) add({ side: (s || 0) + d, far: far * f }, 40 * Math.abs(d) + 24 * (far - 1));
        l.ends = l.n.length === 2 && l.c.ent && [this.p(l.n[0]), this.p(l.n[1])];
        if (l.ends) {
          const v = G.sub(l.ends[1], l.ends[0]), long = G.len(v) / u, w = G.norm(v), over = Math.min(l.w / Math.max(1e-9, Math.abs(w.x)), 25 / Math.max(1e-9, Math.abs(w.y)));
          if (long > over + 34) for (const slide of [0, 0.12, -0.12, 0.22, -0.22]) if (long * (0.5 - Math.abs(slide)) > over / 2 + 12) list.push({ off: G.mul(v, slide), cost: 16 + 60 * Math.abs(slide), on: true });
        }
        l.list = l.c.own ? [{ off: l.c.off, cost: 0 }] : list;
        l.best = l.list[0];
      }
      const cost = (l, k) => {
        const r = rect(l.at.x + k.off.x, l.at.y + k.off.y, l.w + 4, 29);
        let c = k.cost;
        const bad = (area) => { if (area > 0) c += 150 + area / (u * u); };
        for (const o of L) if (o !== l) bad(meet(r, rect(o.at.x + o.best.off.x, o.at.y + o.best.off.y, o.w, 25)));
        for (const s of still) bad(meet(r, s));
        for (const e of lines) if (e.id !== l.c.ent) c += 3 * cuts(rect(l.at.x + k.off.x, l.at.y + k.off.y, l.w - 4, 21), M.pt(e.p1), M.pt(e.p2));
        const at = { x: l.at.x + k.off.x, y: l.at.y + k.off.y };
        // on the rim of a circle, or an angle whose number is not between its arms any more
        if (l.n !== 'r') for (const e of rounds) if (Math.abs(G.dist(at, M.pt(e.c)) - e.r) < 11 * u) c += 25;
        if (l.n.length === 3) {
          const v = this.p(l.n[1]);
          for (const e of lines) { const p = M.pt(e.p1), q = M.pt(e.p2); if (Math.min(G.dist(p, v), G.dist(q, v)) > 1e-6 * size && G.cross(G.sub(q, p), G.sub(v, p)) * G.cross(G.sub(q, p), G.sub(at, p)) < 0 && G.cross(G.sub(at, v), G.sub(p, v)) * G.cross(G.sub(at, v), G.sub(q, v)) < 0) c += 120; }
        }
        if (l.ends && !k.on) {
          const own = G.distToSeg(at, ...l.ends), next = Math.min(...lines.map((e) => (e.id === l.c.ent ? Infinity : G.distToSeg(at, M.pt(e.p1), M.pt(e.p2)))));
          c += 60 * Math.max(0, 1.3 - next / own);
        }
        if (Math.abs(r.x + r.w / 2 - cx) + (l.w * u) / 2 > halfW || Math.abs(r.y + r.h / 2 - cy) + 12.5 * u > halfH) c += 300;
        return c;
      };
      for (let i = 0; i < 4; i++) for (const l of L) { let least = Infinity, best = l.best; for (const k of l.list) { const c = cost(l, k); if (c < least - 1e-6) { least = c; best = k; } } l.best = best; }
      for (const l of L) l.c.off = { x: l.best.off.x, y: l.best.off.y };
    }
    /** measurements that were added to the figure */
    added() { const L = this.shown(); return [...this.M.constraints.values()].filter((c) => c.type === 'dim' && !c.quiet && !L.some((l) => l.c === c)); }
    /** what has to be seen when one unit takes s pixels: [x, y, and how many pixels to the left of it, to the right, down and up] */
    marks(s) {
      const M = this.M, [, , size] = this.box(), used = new Set(Object.values(this.id)), out = [];
      const mark = (p, dx, dy, w, h) => out.push([p.x, p.y, w - dx, w + dx, h - dy, h + dy]);
      for (const p of M.points.values()) if (!p.hidden && (!p.origin || used.has('O'))) mark(p, 0, 0, 8, 8);
      for (const n in this.id) if (/^[A-Z]$/.test(n) && this.p(n)) { const a = openWay(M, this.p(n), 1e-3 * size); mark(this.p(n), 18 * Math.cos(a), 18 * Math.sin(a), 8, 9); }
      for (const e of M.userEntities()) if (e.type === 'circle') for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) mark(G.add(M.pt(e.c), { x: x * e.r, y: y * e.r }), 0, 0, 3, 3);
      for (const l of this.shown()) mark(M.dimAnchor(l.c), l.c.off.x * s, l.c.off.y * s, l.w / 2 + 1, 14);
      for (const c of this.added()) mark(M.dimAnchor(c), c.off.x * s, c.off.y * s, 23, 14);
      return out;
    }
    /** the figure with its letters and numbers as large as it can be in w × h pixels: [cx, cy, s]; its numbers are placed for that size */
    fit(w, h) {
      let [x, y, size] = this.box(), s = Math.min(w, h) / (size * WIDE * 2);
      const least = 0.5 * s;
      for (let k = 0; ; k++) {
        this.settle([x, y, w / s, h / s], s);
        // letters and numbers have the same size in every zoom
        const list = this.marks(s), ends = (z) => [Math.min(...list.map((m) => m[0] - m[2] / z)), Math.max(...list.map((m) => m[0] + m[3] / z)), Math.min(...list.map((m) => m[1] - m[4] / z)), Math.max(...list.map((m) => m[1] + m[5] / z))];
        let lo = s / 8, hi = s * 8;
        for (let i = 0; i < 24; i++) { const z = Math.sqrt(lo * hi), e = ends(z); if ((e[1] - e[0]) * z <= w && (e[3] - e[2]) * z <= h) lo = z; else hi = z; }
        const e = ends(s), out = Math.max(x - w / 2 / s - e[0], e[1] - x - w / 2 / s, y - h / 2 / s - e[2], e[3] - y - h / 2 / s) * s;
        if ((out < 1.5 && lo < 1.04 * s) || k === 15 || (k > 5 && s === least)) return [x, y, s];
        const to = ends(lo);
        x = (to[0] + to[1]) / 2;
        y = (to[2] + to[3]) / 2;
        s = Math.max(least, k < 5 ? lo : Math.min(lo, 0.97 * s));
      }
    }
    /** how far it is from m to the next line in the direction w */
    room(m, w) {
      const M = this.M, to = G.add(m, w);
      let best = Infinity;
      for (const e of M.userEntities()) {
        if (e.type === 'circle') {
          const o = M.pt(e.c), f = G.project(o, m, to), h = e.r * e.r - G.dist(o, f) ** 2;
          if (h > 0) for (const t of [f.t - Math.sqrt(h), f.t + Math.sqrt(h)]) if (t > 1e-6) best = Math.min(best, t);
          continue;
        }
        const a = M.pt(e.p1), b = M.pt(e.p2), X = G.intersect(m, to, a, b);
        if (!X || G.distToSeg(X, a, b) > 1e-6) continue;
        const t = G.dot(G.sub(X, m), w);
        if (t > 1e-6) best = Math.min(best, t);
      }
      return best;
    }
    /** a line that leaves v towards q, even when it goes on past it */
    arm(v, q) {
      const M = this.M, e = M.lineBetween(this.id[v], this.id[q]);
      if (e) return e.id;
      const a = this.p(v), b = this.p(q);
      const far = M.userEntities().find((x) => x.type === 'line' && (x.p1 === this.id[v] || x.p2 === this.id[v]) && G.distToLine(b, M.pt(x.p1), M.pt(x.p2)) < 1e-6 && G.dot(M.dir(x), G.sub(b, a)) * (x.p1 === this.id[v] ? 1 : -1) > 0);
      if (!far) throw new Error('nothing leads from ' + v + ' to ' + q);
      return far.id;
    }
    /** what is given: locked, with its number. 'AB BAC' */
    give(s, how) {
      for (const n of s.split(' ')) {
        const res = this.dim(n, Object.assign({ drive: true }, how));
        if (res.status !== 'ok') (this.spare = this.spare || []).push(n);
      }
      return this;
    }
    /** what holds the figure without being told: locked, but not shown */
    hold(s) { return this.give(s, { quiet: true }); }
    /** a number that follows from the rest */
    show(s, how) { for (const n of s.split(' ')) this.dim(n, how); return this; }
    /** what is asked */
    ask(n, how) { this.id.x = this.dim(n, how).c.id; return this; }
  }

  /* ---------- the questions ---------- */

  const L = { topics: [], GRADES: [], random, E, T, Fig, openWay };

  /** a grade and its topics, in the order they are taught */
  L.grade = function (id, name, about, topics) {
    L.GRADES.push({ id, name, about, topics: topics.map((t) => t.id) });
    for (const t of topics) L.topics.push(Object.assign(t, { grade: id }));
  };
  L.topic = (id) => L.topics.find((t) => t.id === id) || null;
  L.of = (grade) => L.topics.filter((t) => t.grade === grade);

  const kindOf = (q) => (q.options ? 'choice' : q.want ? 'pick' : q.test ? 'build' : 'num');

  /** question i of a topic; the same seed gives the same numbers. Numbers that make a poor question are skipped */
  L.make = function (topic, i, seed) {
    for (let k = 0; ; k++) {
      const q = make(topic, i, seed + 15485863 * k);
      if (!q.poor || k === 12) return q;
    }
  };
  function make(topic, i, seed) {
    const item = topic.items[i], r = random((seed >>> 0) + 7919 * (i + 1)), q = item.q(r);
    q.kind = kindOf(q);
    q.name = item.name;
    if (q.kind === 'choice') q.options = r.shuffle(q.options.map((o) => (typeof o === 'string' ? [o] : o)));
    q.draw = (M) => {
      if (!q.axes) M.plain();
      const f = new Fig(M);
      r.start(); // the same drawing every time
      if (q.fig) q.fig(f);
      f.alone();
      f.settle(q.view);
      q.spare = f.spare;
      // the sign of a right angle would give the answer away, and a given that follows from the others is not needed
      const x = M.con(f.id.x);
      q.poor = !!f.spare || (!!x && x.kind === 'angle' && Math.abs(M.dimValue(x) - 90) < 0.01);
      if (!q.view) q.view = f.view();
      // the same figure on the page, maybe after it was moved, or opened again from a saved state
      const on = (M, ids) => { f.M = M; f.id = ids; return f; };
      /** what should be seen: the view it was made for, or all of the drawing when it goes out of that */
      q.seen = (M, ids) => {
        const [x, y, s] = on(M, ids).box(), v = q.view;
        return Math.max(Math.abs(x - v[0]), Math.abs(y - v[1])) + s / 2 > v[2] / 2 ? f.view() : v;
      };
      /** the numbers again, for the size in which they are really seen; s: how many pixels one unit takes, view: what is seen */
      q.place = (M, ids, s, view) => on(M, ids).settle(view || q.view, s);
      /** as large as it can be in w × h pixels: [cx, cy, s] */
      q.fit = (M, ids, w, h) => on(M, ids).fit(w, h);
      return f.id;
    };
    q.draw(new MG.Sketch());
    return q;
  }

  /** the explanation as {say, at} */
  const tell = (x) => (Array.isArray(x) ? { say: x[0], at: x[1] || '' } : { say: x, at: '' });

  L.tol = (q) => q.tol || 0.011;

  /**
   * Is the number right? → {ok}, with {say, at} when the mistake can be recognised.
   * M, id: the drawing, to compare an angle with how it looks.
   */
  L.judge = function (q, v, M, id) {
    const tol = L.tol(q), near = (a, b) => Math.abs(a - b) <= tol;
    if (near(v, q.answer)) return { ok: true };
    for (const [w, ...say] of q.slips || []) {
      if (typeof w === 'function' ? w(v) : near(v, w) && !near(w, q.answer)) return Object.assign({ ok: false, known: true }, tell(say));
    }
    const off = Math.abs(v - q.answer);
    if (q.tol && tol < 0.5 && Number.isInteger(v) && off < 0.51) return { ok: false, known: true, say: 'נראה שעיגלתם למספר שלם. כתבו גם ספרה אחת אחרי הנקודה.', at: '' };
    if (off <= Math.max(0.04 * Math.abs(q.answer), Math.min(1.001, 0.09 * Math.abs(q.answer))) && v > 0) return { ok: false, known: true, say: 'קרוב מאוד. נראה שהדרך נכונה, ויש טעות קטנה בחישוב. עברו עליו שוב.', at: '' };
    const c = M && id && id.x ? M.con(id.x) : null;
    if (c && c.kind === 'angle') {
      const real = M.dimValue(c);
      if (v >= 180) return { ok: false, known: true, say: 'הזווית שמסומנת בסימן שאלה קטנה מזווית שטוחה, ולכן התשובה חייבת להיות קטנה מ־180°.', at: 'x' };
      if (real < 85 && v > 95) return { ok: false, known: true, say: T`הסתכלו על הזווית שבציור: היא חדה, כלומר קטנה מ־90°. התשובה ${v}° גדולה מדי.`, at: 'x' };
      if (real > 95 && v < 85) return { ok: false, known: true, say: T`הסתכלו על הזווית שבציור: היא קהה, כלומר גדולה מ־90°. התשובה ${v}° קטנה מדי.`, at: 'x' };
    }
    return { ok: false };
  };

  L.tell = tell;

  /** what tells one version of a question from another: its words and its numbers */
  L.sign = function (q) {
    const M = new MG.Sketch();
    q.draw(M);
    return JSON.stringify([q.ask, q.answer, q.want, q.options && q.options.map((o) => o[0]).sort(), [...M.constraints.values()].filter((c) => c.type === 'dim' && !c.quiet).map((c) => fmt(M.dimValue(c)))]);
  };
  /** a task without a figure and without numbers is always the same */
  L.varies = (q) => q.kind !== 'build' || !!q.fig || /\d/.test(q.ask);

  /* ---------- what was drawn: help for the tasks ---------- */

  const B = {
    H,
    near: H.near,
    deg: (v) => fmt(Math.round(v * 10) / 10) + '°',
    n: (v) => fmt(v),
    lines: H.lines,
    circles: H.circles,
    /** segments that the figure did not have */
    fresh: (M, id) => { const old = new Set(Object.values(id)); return H.lines(M).filter((l) => !old.has(l.id)); },
    /** the closed shape with n corners that fits best: score(shape) → how many of the conditions it meets. ids: corners it may not use */
    best(M, n, score, skip) {
      const no = new Set(skip || []);
      return H.best(H.polys(M, n).filter((p) => p.ids.filter((x) => no.has(x)).length < n), score);
    },
    isos: (p, t) => [0, 1, 2].some((i) => H.near(p.sides[i], p.sides[(i + 1) % 3], (t || 2e-3) * p.sides[i])),
    /** the angle between the two equal sides of a triangle: the pair of sides that are closest in length */
    apex(p) {
      const i = H.best([0, 1, 2], (k) => -Math.abs(p.sides[k] - p.sides[(k + 1) % 3]) / Math.max(...p.sides));
      return p.angles[(i + 1) % 3];
    },
    has: (list, v, t) => list.some((x) => H.near(x, v, t == null ? 0.05 : t)),
    /** the corners where two segments meet: [{v, a, b, l1, l2, deg}] */
    corners(M, list) {
      const out = [], ls = list || H.lines(M);
      ls.forEach((x, i) => ls.slice(i + 1).forEach((y) => {
        const v = [x.p1, x.p2].find((p) => p === y.p1 || p === y.p2);
        if (!v) return;
        const a = B.far(x, v), b = B.far(y, v);
        if (a !== b) out.push({ v, a, b, l1: x, l2: y, deg: G.angleAt(M.pt(v), M.pt(a), M.pt(b)) / G.DEG });
      }));
      return out;
    },
    /** how far two directions are from parallel, in degrees */
    slant(M, a, b) {
      const u = M.dir(a), v = M.dir(b), t = Math.abs(Math.atan2(G.cross(u, v), G.dot(u, v))) / G.DEG;
      return Math.min(t, 180 - t);
    },
    far: (l, p) => (l.p1 === p ? l.p2 : l.p1),
    from: (M, list, p) => list.filter((l) => l.p1 === p || l.p2 === p),
    /**
     * Does it stay so when a corner is pulled? Every corner is pulled in two directions in a copy of the drawing.
     * ok(M): the condition
     */
    stays(M, ids, ok) {
      const data = M.toJSON(), P = ids.map((x) => M.pt(x)), size = Math.max(...P.map((p) => G.dist(p, P[0]))) || 1;
      for (const [i, x] of ids.entries()) {
        for (const a of [0.7, 2.3]) {
          const C = new MG.Sketch(data), p = C.pt(x), was = { x: p.x, y: p.y };
          for (let k = 1; k <= 4; k++) {
            const before = C.snapshot();
            p.x += (0.28 * size * Math.cos(a + i)) / 4;
            p.y += (0.28 * size * Math.sin(a + i)) / 4;
            if (!S.solve(C, { maxIter: 60, drag: new Set([x]) }).ok) { C.restore(before); break; }
          }
          if (G.dist(p, was) > 0.02 * size && !ok(C)) return false; // one that is held in place doesn't tell anything
        }
      }
      return true;
    },
  };
  L.B = B;

  /* what the tasks of several topics need */

  B.open3 = 'אין עדיין משולש סגור. בכלי «מצולע» לוחצים על שלוש פינות, ואז שוב על הראשונה.';
  B.open4 = 'אין עדיין מרובע סגור. בכלי «מצולע» לוחצים על ארבע פינות, ואז שוב על הראשונה.';
  B.list = (v, of) => v.map(of || B.n).join(', ');

  /** a new segment from the point v that goes on where the segment v–end stops. ends: 'AC' */
  B.prolongs = function (M, id, v, ends) {
    const o = M.pt(id[v]), side = (l, k) => G.angleAt(o, M.pt(B.far(l, id[v])), M.pt(id[k])) / G.DEG, all = [...ends];
    const l = H.best(B.from(M, B.fresh(M, id), id[v]), (x) => Math.max(...all.map((k) => side(x, k))));
    const a = l ? all.map((k) => side(l, k)) : [];
    return [
      [`קטע שיוצא מהנקודה ${v}`, !!l, `בכלי «קטע» לוחצים קודם על הנקודה ${v}, ואז במקום אחר.`],
      ['הוא ממשיך צלע בקו ישר', !!l && Math.max(...a) > 179.9, () => `הקטע שלכם יוצר זווית של ${B.deg(a[0])} עם ${v}${all[0]} ושל ${B.deg(a[1])} עם ${v}${all[1]}. אחת מהן צריכה להיות 180°. בכלי «גרירה» בוחרים את הקטע ואת הצלע שהוא ממשיך, ולוחצים «מתלכדים».`],
    ];
  };
  B.prolong = (M, id, v, end) => { const o = M.pt(id[v]), p = M.pt(id[end]); M.addLine(id[v], K.pt(M, 1.7 * o.x - 0.7 * p.x, 1.7 * o.y - 0.7 * p.y)); };

  /** is there a new triangle whose corners are where the image of ABC should be? One goal for every corner. want: {A: [x, y], …}; say(k) tells what to check */
  B.image = function (M, id, want, say) {
    const own = [...'ABC'].map((k) => id[k]), tol = 1.5, to = (q, k) => Math.hypot(q.x - want[k][0], q.y - want[k][1]);
    const gap = (p, k) => Math.min(...p.P.map((q, i) => (own.includes(p.ids[i]) && !own.some((o) => to(M.pt(o), k) < tol) ? Infinity : to(q, k))));
    const p = B.best(M, 3, (t) => -[...'ABC'].reduce((s, k) => s + Math.min(200, gap(t, k)), 0), own);
    return [
      ['משולש חדש', !!p, 'בכלי «מצולע» לוחצים על שלוש הפינות של התמונה, ואז שוב על הראשונה.'],
      ...[...'ABC'].map((k) => [`התמונה של ${k} במקום הנכון`, !!p && gap(p, k) < tol, () => say(k)]),
    ];
  };
  /** draws a closed shape through these points: [[x, y], …] */
  B.draw = (M, pts) => K.shape(M, pts);

  /** [x, y] by a direction and a distance */
  L.polar = (deg, r) => [r * Math.cos(deg * G.DEG), r * Math.sin(deg * G.DEG)];
  /** right triangles with whole sides: [leg, leg, hypotenuse] */
  L.TRIPLES = [[3, 4, 5], [6, 8, 10], [5, 12, 13], [9, 12, 15], [8, 15, 17], [12, 16, 20], [7, 24, 25], [10, 24, 26], [15, 20, 25], [20, 21, 29]];
  L.triple = (r, max) => { const t = r.pick(L.TRIPLES.filter((x) => x[2] <= (max || 30))); return r.yes() ? t : [t[1], t[0], t[2]]; };

  MG.Lessons = L;
})();
