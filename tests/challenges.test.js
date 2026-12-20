/* Run: node tests/challenges.test.js — solves every challenge through the model */
'use strict';
const path = require('path');
for (const f of ['geom', 'solver', 'model', 'challenges']) require(path.join(__dirname, '..', 'js', f + '.js'));
const { Sketch, Solver, Challenges } = globalThis.MG;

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
  return { M, d, goals, drag, ctx };
}
const poly = (M, ids) => ids.map((id, i) => M.addLine(id, ids[(i + 1) % ids.length]));
const ok = (r) => r.status === 'ok' || r.status === 'replaced';

console.log('Square');
{
  const { M, goals } = session('square');
  const B = M.addPoint(41, 2).id, C = M.addPoint(43, 38).id, D = M.addPoint(-2, 40).id;
  const [l0, l1, l2, l3] = poly(M, ['O', B, C, D]);
  check('not done at start', !goals().every(Boolean));
  check('H', ok(M.tryAdd({ type: 'horizontal', a: 'O', b: B, ent: l0.id })));
  check('V', ok(M.tryAdd({ type: 'vertical', a: B, b: C, ent: l1.id })));
  check('H', ok(M.tryAdd({ type: 'horizontal', a: C, b: D, ent: l2.id })));
  check('V', ok(M.tryAdd({ type: 'vertical', a: D, b: 'O', ent: l3.id })));
  check('equal', ok(M.tryAdd({ type: 'equalLength', l1: l0.id, l2: l1.id })));
  const d = M.addDim({ kind: 'dist', a: 'O', b: B, ent: l0.id }, null, true);
  check('dimension starts as a measurement', d.c.driving === false && d.status === 'ok');
  check('set 40', M.setDim(d.c, 40).status === 'ok');
  const g = goals();
  check('all goals', g.every(Boolean), g);
}

console.log('Equilateral triangle');
{
  const { M, goals } = session('equilateral');
  const B = M.addPoint(55, 4).id, C = M.addPoint(24, 41).id;
  const [l0, l1, l2] = poly(M, ['O', B, C]);
  M.tryAdd({ type: 'equalLength', l1: l0.id, l2: l1.id });
  M.tryAdd({ type: 'equalLength', l1: l1.id, l2: l2.id });
  M.tryAdd({ type: 'horizontal', a: 'O', b: B, ent: l0.id });
  const d = M.addDim({ kind: 'dist', a: 'O', b: B, ent: l0.id }, null, true);
  M.setDim(d.c, 60);
  const g = goals();
  check('all goals', g.every(Boolean), g);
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
  const dw = M.addDim({ kind: 'dist', a: wR.p1, b: wR.p2, ent: wR.id }, null, true);
  check('wall 50', M.setDim(dw.c, 50).status === 'ok');
  check('walls equal', ok(M.tryAdd({ type: 'equalLength', l1: wR.id, l2: wL.id })));
  check('roof equal', ok(M.tryAdd({ type: 'equalLength', l1: rR.id, l2: rL.id })));
  const spec = M.dimSpec([{ t: 'e', id: rR.id }, { t: 'e', id: rL.id }], { x: 40, y: 62 });
  check('apex angle spec', spec && spec.kind === 'angle', spec);
  const da = M.addDim(spec, null, true);
  check('apex 90', M.setDim(da.c, 90).status === 'ok');
  const g = goals();
  check('all goals', g.every(Boolean), g);
  check('dof 0', Solver.analyze(M).dof === 0);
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

console.log('Thales');
{
  const { M, goals, drag, d, ctx } = session('thales');
  const circ = M.addCircle('O', 50);
  const P = M.addPoint(-50, 0.5).id, Q = M.addPoint(49, -1).id;
  const dia = M.addLine(P, Q);
  M.tryAdd({ type: 'pointOnCircle', p: P, e: circ.id });
  M.tryAdd({ type: 'pointOnCircle', p: Q, e: circ.id });
  const mid = M.tryAdd({ type: 'midpoint', p: 'O', l: dia.id });
  check('centre as midpoint', ok(mid), mid.status);
  const R = M.addPoint(10, 48).id;
  check('R on circle', ok(M.tryAdd({ type: 'pointOnCircle', p: R, e: circ.id })));
  const la = M.addLine(R, P), lb = M.addLine(R, Q);
  const spec = M.dimSpec([{ t: 'e', id: la.id }, { t: 'e', id: lb.id }], { x: 8, y: 40 });
  const da = M.addDim(spec, null, true);
  check('the angle is implied (Thales)', da.status === 'implied', da.status);
  check('it is 90°', Math.abs(M.dimValue(da.c) - 90) < 1e-6, M.dimValue(da.c));
  drag(R, -40, 0);
  const g = goals();
  check('all goals', g.every(Boolean), g);
  check('readout 90°', d.readout(ctx()).includes('90'), d.readout(ctx()));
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

console.log('Sliding ladder');
{
  const { M, goals, drag, d, ctx } = session('ladder');
  const P = M.addPoint(0.5, 80).id, Q = M.addPoint(60, 0.4).id;
  const lad = M.addLine(P, Q);
  check('top on y axis', ok(M.tryAdd({ type: 'pointOnLine', p: P, l: 'AY' })));
  check('foot on x axis', ok(M.tryAdd({ type: 'pointOnLine', p: Q, l: 'AX' })));
  const dl = M.addDim({ kind: 'dist', a: P, b: Q, ent: lad.id }, null, true);
  check('length 100', M.setDim(dl.c, 100).status === 'ok');
  const mp = M.pt(P), mq = M.pt(Q);
  const m = M.addPoint((mp.x + mq.x) / 2, (mp.y + mq.y) / 2, { standalone: true, trace: true });
  check('midpoint', ok(M.tryAdd({ type: 'midpoint', p: m.id, l: lad.id })));
  let g = goals();
  check('four goals before dragging', g.slice(0, 4).every(Boolean) && !g[4], g);
  drag(P, 0, -70, 40);
  g = goals();
  check('all goals after dragging', g.every(Boolean), g);
  check('readout 50', d.readout(ctx()).includes('50'), d.readout(ctx()));
}

console.log(`\n${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
