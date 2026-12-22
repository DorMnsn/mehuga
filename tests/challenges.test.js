/* Run: node tests/challenges.test.js — solves every challenge through the model */
'use strict';
const path = require('path');
for (const f of ['geom', 'solver', 'model', 'kit', 'challenges']) require(path.join(__dirname, '..', 'js', f + '.js'));
const { Sketch, Solver, Challenges, Kit, G } = globalThis.MG;

let fails = 0, passes = 0;
function check(name, cond, extra) {
  if (cond) { passes++; console.log('  ✓ ' + name); }
  else { fails++; console.log('  ✗ ' + name + (extra !== undefined ? '  → ' + JSON.stringify(extra) : '')); }
}
const def = (id) => Challenges.list.find((c) => c.id === id);

function session(id) {
  const M = new Sketch();
  const d = def(id);
  const st = { ids: d.setup ? d.setup(M) || {} : {} };
  const travel = new Map(), traces = new Map();
  const ctx = () => ({ M, A: Solver.analyze(M), st, travel, traces });
  const goals = () => d.check(ctx()).map(Boolean);
  /** answer the question, the way the app does: what was dragged before the guess doesn't count */
  const guess = (i) => { st.guess = i; travel.clear(); };
  /** drag a point by small steps, like the app does */
  const drag = (pid, dx, dy, steps = 20) => {
    for (let i = 0; i < steps; i++) {
      const before = M.snapshot();
      const p = M.pt(pid);
      p.x += dx / steps;
      p.y += dy / steps;
      const r = Solver.solve(M, { drag: new Set([pid]), maxIter: 40 });
      if (!r.ok) { M.restore(before); continue; }
      for (const q of M.points.values()) {
        const b = before.get(q.id);
        if (!b) continue;
        travel.set(q.id, (travel.get(q.id) || 0) + Math.hypot(q.x - b[0], q.y - b[1]));
        if (q.trace) {
          if (!traces.has(q.id)) traces.set(q.id, [{ x: b[0], y: b[1] }]);
          traces.get(q.id).push({ x: q.x, y: q.y });
        }
      }
    }
  };
  return { M, d, st, goals, guess, drag, ctx };
}
const poly = (M, ids) => ids.map((id, i) => M.addLine(id, ids[(i + 1) % ids.length]));
const ok = (r) => r.status === 'ok' || r.status === 'replaced';

/** drag a point through several places, one after the other */
const tour = (s, pid, places, steps) => {
  for (const [x, y] of places) { const p = s.M.pt(pid); s.drag(pid, x - p.x, y - p.y, steps || 20); }
};
const all = (name, s) => { const g = s.goals(); check(name, g.every(Boolean), g); };

console.log('Every challenge');
{
  const ids = new Set(Challenges.list.map((c) => c.id));
  check('24 of them, with different ids', Challenges.list.length === 24 && ids.size === 24, ids.size);
  check('six in each world', Challenges.WORLDS.every((w) => Challenges.list.filter((c) => c.world === w.id).length === 6));
  for (const d of Challenges.list) {
    const s = session(d.id), g = s.goals(), A = Solver.analyze(s.M), text = ['title', 'concept', 'brief', 'hint', 'insight'].every((k) => d[k]);
    const back = new Sketch(JSON.parse(JSON.stringify(s.M.toJSON()))); // it is saved between visits
    const again = d.check({ M: back, A: Solver.analyze(back), st: JSON.parse(JSON.stringify(s.st)), travel: new Map(), traces: new Map() }).map(Boolean);
    check(d.id + ' opens unsolved, sound and complete', g.length === d.goals.length && !g.every(Boolean) && A.bad.size === 0 && text && String(again) === String(g), { g, again, bad: A.bad.size });
    if (d.guess) {
      check('  its question has one right answer', d.guess.options.length >= 2 && !!d.guess.options[d.guess.answer] && d.goals[0] === 'מנחשים');
      check('  dragging without a guess is not enough', (() => { for (const p of [...s.M.points.values()].filter((q) => !q.fixed).slice(0, 4)) s.drag(p.id, 6, 9, 6); return !s.goals()[0]; })());
    }
  }
}

console.log('Three stars, one line');
{
  const s = session('stars3'), { M } = s;
  const a = M.addPoint(12, 10).id, b = M.addPoint(70, 30).id;
  M.addLine(a, b);
  check('a line that misses', !s.goals()[0]);
  tour(s, b, [[78, 52]]);
  tour(s, a, [[12, 8]]);
  all('dragged onto the stars', s);
}

console.log('Square');
{
  const s = session('square'), { M } = s;
  const [A, B, C, D] = [[10, 10], [51, 12], [53, 48], [8, 50]].map(([x, y]) => M.addPoint(x, y).id);
  const [l0, l1, l2, l3] = poly(M, [A, B, C, D]);
  check('not done at start', !s.goals().every(Boolean));
  check('H', ok(M.tryAdd({ type: 'horizontal', a: A, b: B, ent: l0.id })));
  check('V', ok(M.tryAdd({ type: 'vertical', a: B, b: C, ent: l1.id })));
  check('H', ok(M.tryAdd({ type: 'horizontal', a: C, b: D, ent: l2.id })));
  check('V', ok(M.tryAdd({ type: 'vertical', a: D, b: A, ent: l3.id })));
  check('a rectangle is not enough', !s.goals()[1] && s.goals()[2]);
  check('equal', ok(M.tryAdd({ type: 'equalLength', l1: l0.id, l2: l1.id })));
  const g = s.goals();
  check('a square, before it is dragged', g[0] && g[1] && g[2] && !g[3], g);
  tour(s, C, [[70, 70], [40, 45]]);
  all('dragged, and still a square', s);
}
{
  // four corners placed by hand: exact, but nothing keeps it square
  const s = session('square'), { M } = s;
  const P = [[0, 0], [40, 0], [40, 40], [0, 40]].map(([x, y]) => M.addPoint(x + 5, y + 5).id);
  poly(M, P);
  check('drawn exactly: looks like one', s.goals().slice(0, 3).every(Boolean));
  for (let i = 0; i < 20; i++) { s.drag(P[2], 3, 2, 1); s.goals(); }
  check('but it breaks when it is dragged', !s.goals()[1] && !s.goals()[3], s.goals());
}

console.log('Nine stars, four lines');
{
  const s = session('nine'), { M } = s;
  const box = [[20, 10], [70, 10], [70, 60], [20, 60]].map(([x, y]) => M.addPoint(x, y).id);
  poly(M, box);
  const g = s.goals();
  check('going round the square misses the middle', !g[0] && g[1] && g[2], g);
}
{
  const s = session('nine'), { M } = s;
  const [a, b, c, e] = [[20, 10], [95, 10], [20, 85], [70, 60]].map(([x, y]) => M.addPoint(x, y).id);
  M.addLine(a, b);
  M.addLine(b, c);
  M.addLine(c, a);
  check('seven stars after three lines', s.goals()[0] === false && s.st.on.filter(Boolean).length === 7, s.st.on.filter(Boolean).length);
  M.addLine(a, e);
  all('all nine', s);
  M.addLine(M.addPoint(5, 5).id, M.addPoint(9, 90).id);
  check('five separate lines are too many', !s.goals()[1] && !s.goals()[2]);
}

console.log('House');
{
  const { M, goals, ctx } = session('house');
  const k = ctx().st.ids;
  const L = (a, b) => M.lineBetween(k[a], k[b]);
  check('starter sketch has 5 sides', [L('A', 'B'), L('B', 'C'), L('C', 'E'), L('E', 'D'), L('D', 'A')].every(Boolean));
  check('not done at start', !goals().some(Boolean));
  const base = L('A', 'B'), wR = L('B', 'C'), wL = L('A', 'D'), rR = L('C', 'E'), rL = L('E', 'D');
  check('H base', ok(M.tryAdd({ type: 'horizontal', a: base.p1, b: base.p2, ent: base.id })));
  check('V right', ok(M.tryAdd({ type: 'vertical', a: wR.p1, b: wR.p2, ent: wR.id })));
  check('V left', ok(M.tryAdd({ type: 'vertical', a: wL.p1, b: wL.p2, ent: wL.id })));
  const db = M.addDim({ kind: 'dist', a: base.p1, b: base.p2, ent: base.id }, null, true);
  check('base 80', M.setDim(db.c, 80).status === 'ok');
  for (const w of [wR, wL]) {
    const dw = M.addDim({ kind: 'dist', a: w.p1, b: w.p2, ent: w.id }, null, true);
    check('wall 50', M.setDim(dw.c, 50).status === 'ok');
  }
  check('roof equal', ok(M.tryAdd({ type: 'equalLength', l1: rR.id, l2: rL.id })));
  check('roof at a right angle', ok(M.tryAdd(M.relSpec('perpendicular', rR, rL))));
  const g = goals();
  check('all goals', g.every(Boolean), g);
  check('dof 0', Solver.analyze(M).dof === 0);
}

console.log('Parallelogram');
{
  const { M, goals, drag } = session('parallelogram');
  const P = [[10, 10], [70, 12], [90, 50], [28, 47]].map(([x, y]) => M.addPoint(x, y).id);
  const l = poly(M, P);
  check('parallel 0-2', ok(M.tryAdd(M.relSpec('parallel', l[0], l[2]))));
  check('parallel 1-3', ok(M.tryAdd(M.relSpec('parallel', l[1], l[3]))));
  const a1 = M.addDim(M.dimSpec([{ t: 'e', id: l[3].id }, { t: 'e', id: l[0].id }], { x: 16, y: 16 }), null, true);
  const a2 = M.addDim(M.dimSpec([{ t: 'e', id: l[1].id }, { t: 'e', id: l[2].id }], { x: 82, y: 44 }), null, true);
  check('angles measured', a1.c.kind === 'angle' && a2.c.kind === 'angle');
  drag(P[2], 25, 10);
  const g = goals();
  check('all goals', g.every(Boolean), g);
  const v1 = M.dimValue(a1.c), v2 = M.dimValue(a2.c);
  check('opposite angles equal', Math.abs(v1 - v2) < 1e-6, [v1, v2]);
  check('a locked angle makes the opposite one implied', M.setDim(a1.c, 70).status === 'ok' && !M.canDrive(a2.c));
}

console.log('The secret shape');
{
  const s = session('varignon'), { M, st } = s;
  const par = () => Challenges.isParallelogram(Challenges.H.poly(M, st.ids.small));
  check('a parallelogram inside', par());
  s.guess(0);
  check('a wrong guess still counts as a guess', s.goals()[0] && !s.goals()[1]);
  tour(s, st.ids.big[2], [[110, 100]]);
  tour(s, st.ids.big[0], [[60, 45]]);
  all('after dragging the corners', s);
  check('still a parallelogram', par());
}

console.log('Equilateral triangle');
{
  const s = session('equilateral'), { M } = s;
  const P = [[5, 5], [60, 9], [29, 46]].map(([x, y]) => M.addPoint(x, y).id);
  const [l0, l1, l2] = poly(M, P);
  M.tryAdd({ type: 'equalLength', l1: l0.id, l2: l1.id });
  check('two equal sides are not enough', !s.goals()[1]);
  M.tryAdd({ type: 'equalLength', l1: l1.id, l2: l2.id });
  check('three equal sides', s.goals()[1] && !s.goals()[2]);
  tour(s, P[2], [[30, 80]]);
  all('all goals', s);
}
{
  // the way Euclid did it: two circles through each other's centres
  const s = session('equilateral'), { M } = s;
  const A = M.addPoint(20, 20).id, B = M.addPoint(70, 20).id, ab = M.addLine(A, B);
  const ca = M.addCircle(A, 50), cb = M.addCircle(B, 50);
  M.tryAdd({ type: 'pointOnCircle', p: B, e: ca.id });
  M.tryAdd({ type: 'pointOnCircle', p: A, e: cb.id });
  const top = M.addPoint(45, 60).id;
  M.addLine(A, top);
  M.addLine(top, B);
  check('a corner on both circles', ok(M.tryAdd({ type: 'pointOnCircle', p: top, e: ca.id })) && ok(M.tryAdd({ type: 'pointOnCircle', p: top, e: cb.id })));
  s.goals();
  tour(s, B, [[95, 40]]);
  all('works with a compass too', s);
}

console.log('Three angles meet');
{
  const s = session('anglesum'), { M, st } = s, T = st.ids.tri;
  s.guess(2);
  check('nothing stretched yet', !s.goals()[1]);
  tour(s, T[2], [[50, 16]]);
  all('one angle over 140°', s);
  tour(s, T[2], [[42, 75]]);
  all('and it stays done', s);
  check('the readout adds up to 180', /^\u2066\d+° \+ \d+° \+ \d+° = 180°\u2069$/.test(s.d.readout(s.ctx())), s.d.readout(s.ctx()));
  const dims = [...M.constraints.values()].filter((c) => c.type === 'dim');
  check('three measured angles', dims.length === 3 && Math.abs(dims.reduce((t, c) => t + M.dimValue(c), 0) - 180) < 1e-6);
}

console.log('Same area');
{
  const { M, goals, drag, d, ctx } = session('area');
  const B = M.addPoint(83, 2).id, C = M.addPoint(35, 48).id;
  const [l0] = poly(M, ['O', B, C]);
  const db = M.addDim({ kind: 'dist', a: 'O', b: B, ent: l0.id }, null, true);
  M.setDim(db.c, 80);
  const hs = M.dimSpec([{ t: 'p', id: C }, { t: 'e', id: l0.id }]);
  check('height spec is point-line', hs && hs.kind === 'pointLine', hs);
  const dh = M.addDim(hs, null, true);
  check('height 50', M.setDim(dh.c, 50).status === 'ok');
  let g = goals();
  check('three goals before dragging', g[0] && g[1] && g[2] && !g[3], g);
  drag(C, 45, 0);
  g = goals();
  check('all goals after dragging', g.every(Boolean), g);
  check('readout says 2000', d.readout(ctx()).includes('2000'), d.readout(ctx()));
}

console.log('The balance point');
{
  const s = session('balance'), { M, st } = s, T = st.ids.tri;
  for (let i = 0; i < 3; i++) {
    const side = M.lineBetween(T[(i + 1) % 3], T[(i + 2) % 3]), m = G.mid(M.pt(side.p1), M.pt(side.p2));
    const p = M.addPoint(m.x, m.y).id;
    M.addLine(T[i], p);
    check('middle of a side', ok(M.tryAdd({ type: 'midpoint', p, l: side.id })));
    check((i + 1) + ' of 3', s.goals().filter(Boolean).length === i + 1, s.goals());
  }
  tour(s, T[0], [[30, 25], [0, 0]]);
  all('all goals', s);
  const ms = Challenges.medians(M, T).map((l) => [M.pt(l.p1), M.pt(l.p2)]);
  const X = G.intersect(ms[0][0], ms[0][1], ms[1][0], ms[1][1]);
  check('the third passes through the same point', G.distToLine(X, ms[2][0], ms[2][1]) < 1e-6);
}

console.log('Pythagoras');
{
  const s = session('pythagoras'), { M, st } = s, T = st.ids.tri;
  check('no numbers before the guess', s.d.readout(s.ctx()) === '');
  s.guess(2);
  const sum = () => { const a = st.ids.squares.map((q) => Math.abs(G.polygonArea(q.map((id) => M.pt(id))))); return Math.abs(a[0] + a[1] - a[2]) / a[2]; };
  check('900 + 1600 = 2500', sum() < 1e-9 && s.d.readout(s.ctx()) === Kit.ltr('1600 + 900 = 2500'), s.d.readout(s.ctx()));
  tour(s, T[1], [[95, 48]]);
  tour(s, T[2], [[30, 60]]);
  all('all goals', s);
  check('still equal', sum() < 1e-6, sum());
  check('four coloured regions', M.loops().length === 4);
}

console.log('Incircle');
{
  const { M, goals, drag } = session('incircle');
  const P = [[0, 0], [90, 3], [30, 60]].map(([x, y]) => M.addPoint(x, y).id);
  const l = poly(M, P);
  const c = M.addCircle(M.addPoint(38, 20).id, 12);
  for (const e of l) check('tangent', ok(M.tryAdd(M.relSpec('tangentLC', e, c))));
  drag(P[2], 30, 15);
  const g = goals();
  check('all goals', g.every(Boolean), g);
}

console.log('One circle, four stars');
{
  const s = session('circle4'), { M } = s;
  const c = M.addPoint(38, 30).id, e = M.addCircle(c, 20);
  check('not yet', !s.goals()[0]);
  tour(s, c, [[40, 35]]);
  e.r = 25;
  all('the right centre and radius', s);
}

console.log('The compass flower');
{
  const s = session('flower'), { M, st } = s, o = M.pt(st.ids.c), base = M.ent(st.ids.e);
  let last = null;
  for (let i = 0; i < 6; i++) {
    // first on the rim, then where the last circle crosses it; always through the middle
    const a = 0.4 + i * Math.PI / 3, c = M.addPoint(o.x + 20 * Math.cos(a), o.y + 20 * Math.sin(a)).id, e = M.addCircle(c, 20);
    const rs = [{ type: 'pointOnCircle', p: c, e: base.id }, ...(last ? [{ type: 'pointOnCircle', p: c, e: last.id }] : []), { type: 'pointOnCircle', p: st.ids.c, e: e.id }];
    if (!rs.every((r) => ok(M.tryAdd(r)))) check('petal ' + (i + 1), false);
    last = e;
    const g = s.goals();
    if (i === 0) check('first circle', g[0] && !g[1], g);
    if (i === 2) check('three', g[1] && !g[2], g);
  }
  all('six petals', s);
}

console.log('Three coins');
{
  const s = session('coins'), { M } = s;
  const cs = [[10, 10, 14], [60, 12, 18], [35, 60, 16]].map(([x, y, r]) => M.addCircle(M.addPoint(x, y).id, r));
  check('three circles', s.goals()[0] && !s.goals()[1]);
  for (const [a, b] of [[0, 1], [1, 2], [0, 2]]) check('touching', ok(M.tryAdd(M.relSpec('tangentCC', cs[a], cs[b]))));
  check('all touch', s.goals()[1] && !s.goals()[2], s.goals());
  tour(s, cs[2].c, [[50, 90], [20, 50]]);
  all('all goals', s);
}
{
  // all three chosen together: the pairs are described before any of them moves
  const s = session('coins'), { M } = s;
  const cs = [[10, 10, 14], [60, 12, 18], [35, 60, 16]].map(([x, y, r]) => M.addCircle(M.addPoint(x, y).id, r));
  const specs = [[0, 1], [0, 2], [1, 2]].map(([a, b]) => M.relSpec('tangentCC', cs[a], cs[b]));
  check('three rules in one go', specs.every((x) => ok(M.tryAdd(x))) && s.goals()[1], s.goals());
}

console.log('The stubborn angle');
{
  const s = session('inscribed'), { M, st } = s, dim = M.con(st.ids.dim);
  const at = (d) => [50 + 36 * Math.cos(d * G.DEG), 42 + 36 * Math.sin(d * G.DEG)];
  const v = M.dimValue(dim);
  check('55 degrees', Math.abs(v - 55) < 1e-6, v);
  s.guess(1);
  tour(s, st.ids.P, [at(70), at(40), at(0)]);
  check('unchanged along the big arc', Math.abs(M.dimValue(dim) - 55) < 1e-6 && s.goals()[1] && !s.goals()[2], [M.dimValue(dim), s.goals()]);
  check('nothing else could change it', !M.canDrive(dim));
  s.drag(st.ids.P, at(300)[0] - M.pt(st.ids.P).x, at(300)[1] - M.pt(st.ids.P).y, 3);
  all('the small arc as well', s);
  check('125 degrees there', Math.abs(M.dimValue(dim) - 125) < 1e-6, M.dimValue(dim));
}

console.log('Thales');
{
  const s = session('thales'), { M, st, d, ctx } = s;
  const R = M.addPoint(10, 48).id;
  const la = M.addLine(st.ids.P, R), lb = M.addLine(R, st.ids.Q);
  check('on the circle', ok(M.tryAdd({ type: 'pointOnCircle', p: R, e: st.ids.e })));
  check('joined to both ends', s.goals()[0] && !s.goals()[1]);
  const da = M.addDim(M.dimSpec([{ t: 'e', id: la.id }, { t: 'e', id: lb.id }], { x: 8, y: 40 }), null, true);
  check('the angle is implied (Thales)', da.status === 'implied', da.status);
  check('it is 90°', Math.abs(M.dimValue(da.c) - 90) < 1e-6, M.dimValue(da.c));
  s.drag(R, -40, 0);
  all('all goals', s);
  check('readout 90°', d.readout(ctx()).includes('90'), d.readout(ctx()));
}

console.log('Two tangents');
{
  const s = session('tangents'), { M, st } = s;
  const len = () => st.ids.T.map((t) => G.dist(M.pt(t), M.pt(st.ids.P)));
  check('only the point is free', Solver.analyze(M).dof === 2, Solver.analyze(M).dof);
  s.guess(2);
  tour(s, st.ids.P, [[90, 90], [20, 110]], 30);
  all('all goals', s);
  const [a, b] = len();
  check('equal lengths', Math.abs(a - b) < 1e-6 && a > 10, [a, b]);
}

console.log('Steam engine');
{
  const s = session('piston'), { M, st } = s, { W, S } = st.ids;
  const rod = M.addLine(W, S);
  check('a rod', s.goals()[0] && !s.goals()[1]);
  const d = M.addDim({ kind: 'dist', a: W, b: S, ent: rod.id }, null, true);
  check('its length', M.setDim(d.c, 75).status === 'ok' && s.goals()[1] && !s.goals()[2]);
  const at = (a) => [25 * Math.cos(a), 25 * Math.sin(a)];
  tour(s, W, Array.from({ length: 25 }, (_, i) => at(0.93 + (i * Math.PI) / 12)), 4);
  all('a full turn', s);
}

console.log('The race to the campfire');
{
  const s = session('path'), { st } = s;
  tour(s, st.ids.P, [[85, 0]]);
  check('not the shortest', s.goals()[0] && !s.goals()[1]);
  tour(s, st.ids.P, [[60, 0]]);
  all('the shortest way', s);
}

console.log('The copying machine');
{
  const s = session('panto'), { M, st, ctx } = s;
  s.guess(2);
  tour(s, st.ids.P, [[55, 25], [55, 45], [35, 45], [38, 20]]);
  all('all goals', s);
  const p = M.pt(st.ids.P), q = M.pt(st.ids.Q);
  check('twice as far', G.dist(q, G.mul(p, 2)) < 1e-6);
  check('twice the way', Math.abs(ctx().travel.get(st.ids.Q) / ctx().travel.get(st.ids.P) - 2) < 1e-3);
}

console.log('Sliding ladder');
{
  const s = session('ladder'), { M, st, d, ctx } = s, { P, Q, l } = st.ids;
  s.guess(1);
  const a = M.pt(P), b = M.pt(Q), m = M.addPoint((a.x + b.x) / 2, (a.y + b.y) / 2, { standalone: true });
  check('midpoint', ok(M.tryAdd({ type: 'midpoint', p: m.id, l })));
  check('it has to leave a trail', !s.goals()[1]);
  m.trace = true;
  let g = s.goals();
  check('two goals before dragging', g[0] && g[1] && !g[2], g);
  s.drag(P, 0, -75, 40);
  all('all goals after dragging', s);
  check('readout 50', d.readout(ctx()).includes('50'), d.readout(ctx()));
}

console.log('The ladder collects stars');
{
  const slide = (s) => { tour(s, s.st.ids.P, [[0, 99.5], [0, 3]], 50); return s.goals(); };
  const s = session('ellipse'), { M, st } = s;
  s.goals();
  check('from the middle: not all', !slide(s)[1], st.on);
  for (const v of [27, 60]) {
    M.setDim(M.con(st.ids.d), v);
    s.goals();
    check('from ' + v + ': not all', !slide(s)[1], st.on);
  }
  M.setDim(M.con(st.ids.d), 30);
  check('a new place starts a new trail', s.goals()[0] && !s.st.on.some(Boolean));
  slide(s);
  all('from 30: all three', s);
}

console.log('A straight line without a ruler');
{
  const s = session('straight'), { M, st } = s;
  s.guess(0);
  let far = 0;
  const x0 = M.pt(st.ids.D).x;
  for (const a of [70, 0, -70]) {
    tour(s, st.ids.B, [[35 + 35 * Math.cos(a * G.DEG), 35 * Math.sin(a * G.DEG)]], 30);
    far = Math.max(far, Math.abs(M.pt(st.ids.D).x - x0));
  }
  all('all goals', s);
  check('the pen never leaves the line', far < 1e-6, far);
}

console.log(`\n${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
