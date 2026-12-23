/* מחוגה — sketches that move by themselves, keeping every rule on the way, and the trails they leave */
(function () {
  'use strict';
  const MG = (globalThis.MG = globalThis.MG || {});
  const G = MG.G, S = MG.Solver;
  const SPEED = 150;      // screen pixels a second, for the fastest point
  const TRAIL = 6000;     // points kept in one trail
  const HAND = 10;        // screen pixels: the longest step when a hand drags something

  /** place the rest after a step; false when it can't be: a rule breaks, a line shrinks to a point, or the scene is against it (scene.allows) */
  const settle = (scene, opts) => S.solve(scene.M, opts).ok && !scene.M.collapsed() && (!scene.allows || scene.allows());

  /**
   * After a step: lengthen the trails, and count how far each point went.
   * scene: {M, view, traces, travel, trail}. d is the length of a trail so far, on the screen; it sets the
   * colour. trail: how many of its last points to keep.
   */
  function record(scene, before) {
    const { M, traces, travel } = scene, s = scene.view.s, step = 1.2 / s;
    for (const p of M.points.values()) {
      const b = before.get(p.id);
      if (!b) continue;
      const far = Math.hypot(p.x - b[0], p.y - b[1]);
      if (far > 1e-9 && travel) travel.set(p.id, (travel.get(p.id) || 0) + far);
      if (!p.trace) continue;
      let tr = traces.get(p.id);
      if (!tr) { tr = [{ x: b[0], y: b[1], d: 0 }]; traces.set(p.id, tr); }
      const last = tr[tr.length - 1], w = Math.hypot(p.x - last.x, p.y - last.y);
      if (w >= step) tr.push({ x: p.x, y: p.y, d: (last.d || 0) + w * s });
      const most = scene.trail || TRAIL;
      if (tr.length > most) tr.splice(0, tr.length - most);
    }
  }

  /**
   * A hand moved some of the points or radii of a scene: place all the rest. before: a snapshot from before the move.
   * opts: {drag, dragR} the ids that the hand holds, hand: a Map that remembers where it was, for the whole drag.
   * A fast hand is followed in small steps, because one long jump can end in the mirror image of the drawing;
   * that also keeps the trails smooth. Returns true if anything moved.
   */
  function follow(scene, before, opts) {
    const { M } = scene, hand = opts.hand || new Map(), path = [], t0 = performance.now();
    const val = (id) => { const p = M.pt(id); if (p) return [p.x, p.y]; const e = M.ent(id); return e ? [e.r] : null; };
    let far = 0, from = before, moved = false;
    for (const id of [...(opts.drag || []), ...(opts.dragR || [])]) {
      const b = val(id), a = hand.get(id) || before.get(id);
      if (!a || !b) continue;
      path.push([id, a, b]);
      hand.set(id, b);
      far = Math.max(far, Math.hypot(...b.map((x, i) => x - a[i])) * scene.view.s);
    }
    // the hand is at t of its way; the points go only a part k of the way to it
    const reach = (t, k) => {
      for (const [id, a, b] of path) {
        const f = from.get(id), v = b.map((x, i) => f[i] + (a[i] + (x - a[i]) * t - f[i]) * k), p = M.pt(id);
        if (p) { p.x = v[0]; p.y = v[1]; } else M.ent(id).r = v[0];
      }
      return settle(scene, { drag: opts.drag, dragR: opts.dragR, maxIter: 40 });
    };
    M.restore(before);
    for (let t = 0, h = Math.min(1, HAND / (far || 1)); t < 1;) {
      t = t + h > 1 - 1e-6 ? 1 : t + h;
      let k = 1;
      while (!reach(t, k)) {
        M.restore(from);
        k /= 2;
        if (k < 0.2) return moved;
      }
      record(scene, from);
      moved = true;
      if (k < 1) break;
      from = M.snapshot();
      if (performance.now() - t0 > 8) h = Math.max(h, (1 - t) / 2); // a heavy drawing: two more steps, and that's it
    }
    return moved;
  }

  /** the one way a sketch with a single freedom can go: a change for every point, and for every radius */
  function flow(M, A) {
    const f = A.free[0];
    const at = (k) => (k < 0 ? 0 : k === f ? 1 : A.pivRow[k] < 0 ? 0 : -A.basis[A.pivRow[k]][f]);
    const v = new Map();
    for (const [id, ix] of A.idx) if (ix[0] >= 0 || ix[1] >= 0) v.set(id, [at(ix[0]), at(ix[1])]);
    for (const e of M.entities.values()) if (e.type === 'circle' && e._ir >= 0) v.set(e.id, [at(e._ir)]);
    return v;
  }

  const shift = (M, v, k) => {
    for (const [id, a] of v) {
      const p = M.pt(id);
      if (p) { p.x += a[0] * k; p.y += a[1] * k; } else { const e = M.ent(id); if (e) e.r += a[0] * k; }
    }
  };

  /**
   * Moves a scene. opts:
   *   drive(t) → {point id: [x, y]}   a script for some of the points; the rules place the rest
   *   lead     point id               this point leads and the others follow
   * Without a script, a sketch with one freedom runs along it, and a looser one sways.
   */
  class Motion {
    constructor(scene, opts) {
      this.sc = scene;
      this.o = opts || {};
      this.t = 0;
      this.pull = 1;
      this.restart();
    }

    /** go on from where the sketch is now, for example after it was dragged by hand */
    restart() {
      const { M, view } = this.sc;
      this.last = null;
      this.blocked = this.stuck = 0;
      this.dir = 1;
      if (this.o.drive) { this.mode = 'drive'; this.pull = this.t ? 0 : 1; return; }
      const A = S.analyze(M);
      this.mode = !A.dof ? 'still' : A.dof === 1 ? 'flow' : 'sway';
      const { points: loose, rims } = this.leaders(A);
      const pts = [...M.points.values()].filter((p) => !p.hidden);
      const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y), rs = rims.map((e) => e.r);
      const size = Math.max(20 / view.s, Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), 2 * Math.max(0, ...rs));
      // it turns back before leaving the screen
      const mx = (view.W || 0) / 2 / view.s, my = (view.H || 0) / 2 / view.s, room = 0.08 * size;
      this.box = {
        x0: Math.min(view.cx - mx, ...xs) - room, x1: Math.max(view.cx + mx, ...xs) + room,
        y0: Math.min(view.cy - my, ...ys) - room, y1: Math.max(view.cy + my, ...ys) + room,
      };
      if (this.mode !== 'sway') return;
      this.t = 0;
      const lead = this.o.lead && loose.find((p) => p.id === this.o.lead);
      const R = Math.min(size * (lead ? 0.2 : 0.11), (lead ? 130 : 70) / view.s) * (this.o.amp || 1);
      // a point with close neighbours moves less, so a drawing dances and is still the same drawing
      const own = pts.filter((p) => !p.origin);
      const reach = (p) => (lead || this.o.amp ? R : Math.min(R, Math.max(0.012 * size, 0.17 * Math.min(...own.map((q) => (q === p ? Infinity : G.dist(p, q)))))));
      this.rims = lead ? [] : rims.map((e, i) => ({ id: e.id, r: e.r, w: 1.3 + 0.17 * i, k: 0.14 }));
      this.lead = (lead ? [lead] : loose).map((p, i) => ({
        id: p.id, x: p.x, y: p.y, R: reach(p), w: (lead ? 1.5 : 1.05 + 0.13 * (i % 5)) * (i % 2 ? -1 : 1), a: i * 2.4,
      }));
    }

    /**
     * The points and radii that lead a loose sketch: the oldest first, and only those that the
     * ones before them leave free. All the others follow by the rules.
     */
    leaders(A) {
      const { M } = this.sc, points = [], rims = [], held = [];
      const hold = (spec) => { held.push(M.addConstraint(Object.assign({ type: 'fix' }, spec)).id); A = S.analyze(M); };
      const seq = M.seq;
      if (this.o.lead && M.pt(this.o.lead) && !A.pointDet.get(this.o.lead)) points.push(M.pt(this.o.lead));
      for (const p of [...M.points.values()]) {
        if (p.hidden || points.length >= 14 || !A.dof || A.pointDet.get(p.id)) continue;
        if (!points.includes(p)) points.push(p);
        hold({ p: p.id });
      }
      for (const e of M.userEntities()) if (e.type === 'circle' && e._ir >= 0 && A.det[e._ir] !== 1) { rims.push(e); hold({ e: e.id }); }
      for (const id of held) M.constraints.delete(id);
      M.seq = seq;
      return { points, rims };
    }

    get still() { return this.mode === 'still' || this.blocked > 40; }

    /** move on by dt seconds; false when nothing moved */
    step(dt) {
      const { M } = this.sc, before = M.snapshot();
      const ok = this.mode === 'drive' ? this.follow(dt) : this.mode === 'flow' ? this.run(dt, before) : this.mode === 'sway' ? this.sway(dt) : false;
      if (!ok) {
        M.restore(before);
        if (this.mode === 'sway' && this.sc.asked != null) { // an open question, and here its answer would change: back along the way, and when that is closed too, on from where it stands
          this.dir = -this.dir;
          if (++this.stuck > 40) this.restart();
        }
        return false;
      }
      this.stuck = 0;
      record(this.sc, before);
      return true;
    }

    settle(drag, dragR) { return settle(this.sc, { drag, dragR, maxIter: 30 }); }

    follow(dt) {
      const { M } = this.sc;
      this.t += dt;
      const to = this.o.drive(this.t), ids = new Set();
      // after a drag by hand it glides back to the script
      if (this.pull < 1) this.pull = Math.min(1, this.pull + dt / 0.9);
      const k = this.pull * this.pull;
      for (const id in to) {
        const p = M.pt(id);
        if (!p) continue;
        p.x += (to[id][0] - p.x) * k;
        p.y += (to[id][1] - p.y) * k;
        ids.add(id);
      }
      return ids.size > 0 && this.settle(ids);
    }

    run(dt, before) {
      const { M, view } = this.sc, A = S.analyze(M);
      if (A.free.length !== 1) { this.blocked++; return false; }
      const v = flow(M, A);
      let top = 0, along = 0;
      for (const [id, a] of v) {
        top = Math.max(top, Math.hypot(a[0], a[1] || 0));
        const b = this.last && this.last.get(id);
        if (b) along += a[0] * b[0] + (a[1] || 0) * (b[1] || 0);
      }
      if (!(top > 1e-9)) { this.blocked++; return false; }
      const k = ((along < 0 ? -1 : 1) * SPEED * dt) / (view.s * top), most = 4 * Math.abs(k) * top, B = this.box;
      shift(M, v, k);
      let ok = settle(this.sc, { maxIter: 25 });
      const went = new Map();
      for (const id of v.keys()) {
        const b = before.get(id), p = M.pt(id);
        const d = p ? [p.x - b[0], p.y - b[1]] : [M.ent(id).r - b[0]];
        went.set(id, d);
        if (Math.hypot(d[0], d[1] || 0) > most) ok = false;
        if (p && (p.x < B.x0 || p.x > B.x1 || p.y < B.y0 || p.y > B.y1)) ok = false;
      }
      if (ok) { this.last = went; this.blocked = 0; return true; }
      // the end of the road: turn round
      this.blocked++;
      const back = new Map();
      for (const [id, a] of this.last || v) back.set(id, a.map((x) => -x * (this.last ? 1 : k)));
      this.last = back;
      return false;
    }

    sway(dt) {
      const { M } = this.sc;
      this.t += dt * this.dir;
      const ids = new Set(), rs = new Set();
      for (const d of this.lead) {
        const p = M.pt(d.id), a = d.w * this.t + d.a;
        if (!p) continue;
        p.x = d.x + d.R * (Math.cos(a) - Math.cos(d.a));
        p.y = d.y + d.R * (Math.sin(a) - Math.sin(d.a));
        ids.add(d.id);
      }
      for (const d of this.rims) {
        const e = M.ent(d.id);
        if (!e) continue;
        e.r = d.r * (1 + d.k * Math.sin(d.w * this.t));
        rs.add(d.id);
      }
      return this.settle(ids, rs);
    }
  }

  MG.Motion = Motion;
  MG.Motion.record = record;
  MG.Motion.follow = follow;
})();
