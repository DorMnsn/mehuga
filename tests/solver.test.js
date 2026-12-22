/* Run: node tests/solver.test.js */
'use strict';
const path = require('path');
for (const f of ['geom', 'solver', 'model']) require(path.join(__dirname, '..', 'js', f + '.js'));
const { Sketch, Solver, G } = globalThis.MG;

let fails = 0, passes = 0;
function check(name, cond, extra) {
  if (cond) { passes++; console.log('  ✓ ' + name); }
  else { fails++; console.log('  ✗ ' + name + (extra !== undefined ? '  → ' + JSON.stringify(extra) : '')); }
}
const near = (a, b, t = 1e-6) => Math.abs(a - b) < t;

function triangle(M, pts) {
  const p = pts.map(([x, y]) => M.addPoint(x, y));
  const l = [M.addLine(p[0].id, p[1].id), M.addLine(p[1].id, p[2].id), M.addLine(p[2].id, p[0].id)];
  return { p, l };
}

console.log('Free triangle');
{
  const M = new Sketch();
  triangle(M, [[0, 0], [50, 3], [20, 40]]);
  const A = Solver.analyze(M);
  check('dof = 6', A.dof === 6, A.dof);
}

console.log('Equilateral triangle, fully defined');
{
  const M = new Sketch();
  const { p, l } = triangle(M, [[2, 1], [55, 4], [24, 41]]);
  check('merge first vertex with origin', M.tryMerge(p[0].id, 'O').status === 'ok');
  let A = Solver.analyze(M);
  check('dof = 4 after anchoring', A.dof === 4, A.dof);
  check('equal l0 l1', M.tryAdd({ type: 'equalLength', l1: l[0].id, l2: l[1].id }).status === 'ok');
  check('equal l1 l2', M.tryAdd({ type: 'equalLength', l1: l[1].id, l2: l[2].id }).status === 'ok');
  check('equal l0 l2 is redundant', M.tryAdd({ type: 'equalLength', l1: l[0].id, l2: l[2].id }).status === 'redundant');
  check('horizontal base', M.tryAdd({ type: 'horizontal', a: l[0].p1, b: l[0].p2, ent: l[0].id }).status === 'ok');
  const d = M.addDim({ kind: 'dist', a: l[0].p1, b: l[0].p2, ent: l[0].id });
  check('dimension drives', d.status === 'ok');
  check('set to 60', M.setDim(d.c, 60).status === 'ok');
  A = Solver.analyze(M);
  check('dof = 0', A.dof === 0, A.dof);
  check('all sides 60', l.every((e) => near(M.len(e), 60)), l.map((e) => M.len(e)));
  check('every entity determined', l.every((e) => A.entDet.get(e.id)));
}

console.log('Square from a quadrilateral');
{
  const M = new Sketch();
  const p = [[0, 0], [41, 2], [43, 38], [-2, 40]].map(([x, y]) => M.addPoint(x, y));
  const l = [0, 1, 2, 3].map((i) => M.addLine(p[i].id, p[(i + 1) % 4].id));
  const perp = (a, b) => M.tryAdd(M.relSpec('perpendicular', a, b)).status;
  check('perp 0-1', perp(l[0], l[1]) === 'ok');
  check('perp 1-2', perp(l[1], l[2]) === 'ok');
  check('perp 2-3', perp(l[2], l[3]) === 'ok');
  check('perp 3-0 is implied', perp(l[3], l[0]) === 'redundant');
  check('parallel 0-2 is implied', M.tryAdd(M.relSpec('parallel', l[0], l[2])).status === 'redundant');
  check('equal 0-1', M.tryAdd({ type: 'equalLength', l1: l[0].id, l2: l[1].id }).status === 'ok');
  const A = Solver.analyze(M);
  check('dof = 4 (position, rotation, size)', A.dof === 4, A.dof);
}

console.log('Parallel applied to near-perpendicular lines');
{
  const M = new Sketch();
  const a = M.addPoint(0, 0), b = M.addPoint(40, 0), c = M.addPoint(10, 10), d = M.addPoint(11, 50);
  const l1 = M.addLine(a.id, b.id), l2 = M.addLine(c.id, d.id);
  const r = M.tryAdd(M.relSpec('parallel', l1, l2));
  const u = M.dir(l1), v = M.dir(l2);
  check('converges', r.status === 'ok', r.status);
  check('lines parallel', near(G.cross(G.norm(u), G.norm(v)), 0, 1e-8));
}

console.log('Conflicts');
{
  const M = new Sketch();
  const a = M.addPoint(0, 0), b = M.addPoint(40, 1);
  const l = M.addLine(a.id, b.id);
  check('horizontal ok', M.tryAdd({ type: 'horizontal', a: a.id, b: b.id, ent: l.id }).status === 'ok');
  const v = M.tryAdd({ type: 'vertical', a: a.id, b: b.id, ent: l.id });
  check('vertical on a horizontal segment is refused', v.status !== 'ok', v.status);
  check('segment kept its length', M.len(l) > 30, M.len(l));
}

console.log('Thales: the angle in a semicircle is implied');
{
  const M = new Sketch();
  const circ = M.addCircle('O', 50);
  const A_ = M.addPoint(-49, 3), B_ = M.addPoint(50, -2), C_ = M.addPoint(12, 47);
  const ab = M.addLine(A_.id, B_.id), ac = M.addLine(A_.id, C_.id), bc = M.addLine(B_.id, C_.id);
  check('A on circle', M.tryAdd({ type: 'pointOnCircle', p: A_.id, e: circ.id }).status === 'ok');
  check('B on circle', M.tryAdd({ type: 'pointOnCircle', p: B_.id, e: circ.id }).status === 'ok');
  const mid = M.tryAdd({ type: 'midpoint', p: 'O', l: ab.id });
  check('center as midpoint of AB makes "B on circle" implied', mid.status === 'replaced' && mid.removed.length === 1, mid.status);
  check('C on circle', M.tryAdd({ type: 'pointOnCircle', p: C_.id, e: circ.id }).status === 'ok');
  check('radius 50 locks', M.addDim({ kind: 'radius', e: circ.id }).status === 'ok');
  const spec = M.dimSpec([{ t: 'e', id: ac.id }, { t: 'e', id: bc.id }], { x: C_.x, y: C_.y - 5 });
  check('angle spec', spec && spec.kind === 'angle', spec);
  const d = M.addDim(spec);
  check('angle at C is implied (measurement)', d.status === 'implied', d.status);
  check('it reads 90°', near(M.dimValue(d.c), 90, 1e-6), M.dimValue(d.c));
  const An = Solver.analyze(M);
  check('C can still move', !An.pointDet.get(C_.id));
  const mo = Solver.motionOf(An, C_.id);
  check('C moves along a line (tangent to circle)', mo.kind === 'line', mo);
  check('a 60° angle there is refused', M.setDim(Object.assign(d.c, {}), 60).status === 'conflict');
}

console.log('Incircle by three tangencies');
{
  const M = new Sketch();
  const { l } = triangle(M, [[0, 0], [80, 0], [30, 60]]);
  const c = M.addCircle(M.addPoint(32, 22).id, 15);
  for (const e of l) check('tangent', M.tryAdd(M.relSpec('tangentLC', e, c)).status === 'ok');
  const A = Solver.analyze(M);
  check('dof = 6', A.dof === 6, A.dof);
  check('circle determined by triangle? (no: triangle is free)', !A.entDet.get(c.id));
  const P = (id) => M.pt(id);
  const ok = l.every((e) => near(G.distToLine(P(c.c), P(e.p1), P(e.p2)), c.r, 1e-7));
  check('distance to every side = r', ok);
}

console.log('Dragging');
{
  const M = new Sketch();
  const { p, l } = triangle(M, [[0, 0], [50, 0], [20, 40]]);
  M.addDim({ kind: 'dist', a: l[0].p1, b: l[0].p2, ent: l[0].id });
  p[2].x = 35; p[2].y = 55;
  const r = Solver.solve(M, { drag: new Set([p[2].id]) });
  check('free vertex follows the mouse', r.ok && near(p[2].x, 35) && near(p[2].y, 55));
  p[1].x = 70; p[1].y = 10;
  Solver.solve(M, { drag: new Set([p[1].id]) });
  check('locked base keeps 50', near(M.len(l[0]), 50, 1e-7), M.len(l[0]));
}

console.log('Merge closing a shape, and partial redundancy');
{
  const M = new Sketch();
  const a = M.addPoint(0, 0), b = M.addPoint(40, 0), c = M.addPoint(40, 30), d = M.addPoint(1, 1);
  M.addLine(a.id, b.id); M.addLine(b.id, c.id); const l3 = M.addLine(c.id, d.id);
  check('closing merge', M.tryMerge(d.id, a.id, 'b').status === 'ok');
  check('closed loop found', M.loops().length === 1, M.loops());
  check('3-cycle found', M.cycles(3).length === 1);
  const q = M.addPoint(20, 15);
  check('q on line', M.tryAdd({ type: 'pointOnLine', p: q.id, l: l3.id }).status === 'ok');
  const r = M.tryAdd({ type: 'midpoint', p: q.id, l: l3.id });
  check('midpoint replaces on-line', r.status === 'replaced' && r.removed.length === 1, r.status);
}

console.log('Fix makes dims implied');
{
  const M = new Sketch();
  const a = M.addPoint(10, 10), b = M.addPoint(50, 10);
  const l = M.addLine(a.id, b.id);
  const d = M.addDim({ kind: 'dist', a: a.id, b: b.id, ent: l.id });
  const r = M.tryFix({ e: l.id }, Solver.analyze(M));
  check('fix ok', r.status === 'ok');
  check('dimension became a measurement', d.c.driving === false, d.c);
  check('fix again is redundant', M.tryFix({ e: l.id }, Solver.analyze(M)).status === 'redundant');
}

console.log('Several lengths at once');
{
  const M = new Sketch();
  const { l } = triangle(M, [[0, 0], [60, 0], [30, 52]]);
  const ds = l.map((e) => M.addDim({ kind: 'dist', a: e.p1, b: e.p2, ent: e.id }).c);
  const lens = () => l.map((e) => M.len(e));
  check('three sides drive', ds.every((c) => c.driving));
  check('all to 60', M.setDims(ds.map((c) => ({ c, v: 60 }))).status === 'ok' && lens().every((x) => near(x, 60)), lens());
  // one at a time this would pass through 130, 60, 60, which is no triangle
  check('all to 130 together', M.setDims(ds.map((c) => ({ c, v: 130 }))).status === 'ok' && lens().every((x) => near(x, 130)), lens());
  check('down to 3, 4, 5', M.setDims([3, 4, 5].map((v, i) => ({ c: ds[i], v }))).status === 'ok' && lens().every((x, i) => near(x, i + 3)), lens());
  const u = M.dir(l[0]), v = M.dir(l[1]);
  check('which has a right angle', near(G.dot(u, v), 0, 1e-6), G.dot(u, v));
  const was = JSON.stringify(M.toJSON());
  check('3, 4, 20 is refused', M.setDims([3, 4, 20].map((x, i) => ({ c: ds[i], v: x }))).status === 'conflict');
  check('and nothing changed', JSON.stringify(M.toJSON()) === was);
}

console.log('A measurement that fails to lock stays a measurement');
{
  const M = new Sketch();
  const { l } = triangle(M, [[0, 0], [80, 0], [30, 50]]);
  M.addDim({ kind: 'dist', a: l[0].p1, b: l[0].p2, ent: l[0].id });
  const two = [l[1], l[2]].map((e) => M.addDim({ kind: 'dist', a: e.p1, b: e.p2, ent: e.id }, null, true).c);
  check('two sides of 20 on a base of 80 are refused', M.setDims(two.map((c) => ({ c, v: 20 }))).status === 'conflict');
  check('both are still measurements', two.every((c) => !c.driving));
  check('the triangle is where it was', near(M.len(l[0]), 80) && near(M.len(l[2]), Math.hypot(30, 50)), l.map((e) => M.len(e)));
}

console.log('Scaling a drawing');
{
  const M = new Sketch();
  const { l } = triangle(M, [[10, 5], [82, 12], [38, 61]]);
  const c = M.addCircle(M.addPoint(42, 25).id, 12);
  for (const e of l) M.tryAdd(M.relSpec('tangentLC', e, c));
  M.tryAdd({ type: 'horizontal', a: l[0].p1, b: l[0].p2, ent: l[0].id });
  const ang = M.addDim(M.dimSpec([{ t: 'e', id: l[0].id }, { t: 'e', id: l[1].id }])).c;
  const a0 = ang.value, len0 = M.len(l[0]), r0 = c.r;
  check('a locked angle gives no scale', !M.hasScale());
  M.scale(5 / len0);
  check('the side is 5', near(M.len(l[0]), 5));
  check('the radius follows', near(c.r, (r0 * 5) / len0));
  check('the angle does not', ang.value === a0 && near(M.dimValue(ang), a0));
  check('every relation still holds', Solver.analyze(M).bad.size === 0 && Solver.solve(M).iters <= 1);
  M.addDim({ kind: 'dist', a: l[0].p1, b: l[0].p2, ent: l[0].id });
  check('a locked length does', M.hasScale());
}

/** do both ends of line b lie on the line of a? */
const onLine = (M, a, b) => [b.p1, b.p2].every((id) => G.distToLine(M.pt(id), M.pt(a.p1), M.pt(a.p2)) < 1e-6);
const free2 = (M, a, b, c, d) => [M.addLine(M.addPoint(...a).id, M.addPoint(...b).id), M.addLine(M.addPoint(...c).id, M.addPoint(...d).id)];

console.log('Two lines made collinear');
{
  const M = new Sketch();
  const [l1, l2] = free2(M, [0, 0], [50, 0], [80, 10], [80, 60]);
  const r = M.tryAdd(M.relSpec('collinear', l1, l2));
  check('two perpendicular segments', r.status === 'ok' && onLine(M, l1, l2), r.status);
  check('both keep their length', near(M.len(l1), 50) && near(M.len(l2), 50), [M.len(l1), M.len(l2)]);
  check('the first did not move', M.pt(l1.p1).x === 0 && M.pt(l1.p2).x === 50 && M.pt(l1.p2).y === 0);
  check('it takes 2 degrees of freedom', Solver.analyze(M).dof === 6, Solver.analyze(M).dof);
  check('again is redundant', M.tryAdd(M.relSpec('collinear', l2, l1)).status === 'redundant');
  check('so is parallel', M.tryAdd(M.relSpec('parallel', l1, l2)).status === 'redundant');
  check('perpendicular is refused', M.tryAdd(M.relSpec('perpendicular', l1, l2)).status === 'conflict');
  const p = M.pt(l2.p1);
  p.x += 15; p.y += 25;
  check('they stay on one line when dragged', Solver.solve(M, { drag: new Set([p.id]) }).ok && onLine(M, l1, l2));
}
{
  const M = new Sketch();
  const [l1, l2] = free2(M, [0, 0], [50, 5], [10, 30], [60, 41]);
  M.tryAdd(M.relSpec('parallel', l1, l2));
  const r = M.tryAdd(M.relSpec('collinear', l1, l2));
  check('it replaces parallel', r.status === 'replaced' && r.removed.length === 1 && r.removed[0].c.type === 'parallel', r);
}
{
  const M = new Sketch();
  const a = M.addPoint(0, 0), b = M.addPoint(40, 0), c = M.addPoint(60, 30);
  const l1 = M.addLine(a.id, b.id), l2 = M.addLine(b.id, c.id);
  const len = M.len(l2), r = M.tryAdd(M.relSpec('collinear', l1, l2));
  check('segments that meet are straightened', r.status === 'ok' && onLine(M, l1, l2) && near(M.pt(c.id).x, 40 + len), M.pt(c.id));
  check('and only 1 degree of freedom goes', Solver.analyze(M).dof === 5, Solver.analyze(M).dof);
}
{
  const M = new Sketch();
  const l = M.addLine(M.addPoint(20, 14).id, M.addPoint(70, 22).id), len = M.len(l);
  const r = M.tryAdd(M.relSpec('collinear', l, M.ent('AX')));
  check('a segment laid on the x axis', r.status === 'ok' && near(M.pt(l.p1).y, 0) && near(M.pt(l.p2).y, 0) && near(M.len(l), len), r.status);
  check('the axis stayed put', M.pt('XD').x === 1 && M.pt('XD').y === 0 && M.pt('O').x === 0 && M.pt('O').y === 0);
}
{
  const M = new Sketch();
  const [l1, l2] = free2(M, [0, 0], [50, 0], [20, 40], [70, 70]);
  M.tryFix({ e: l2.id }, Solver.analyze(M));
  const r = M.tryAdd(M.relSpec('collinear', l1, l2));
  check('the free one comes to the fixed one', r.status === 'ok' && onLine(M, l1, l2) && near(M.len(l1), 50) && M.pt(l2.p1).x === 20 && M.pt(l2.p2).y === 70, r.status);
}
{
  // a side of a rigid square and a loose segment: the segment moves, whichever is picked first
  for (const flip of [false, true]) {
    const M = new Sketch();
    const p = [[0, 0], [40, 0], [40, 40], [0, 40]].map(([x, y]) => M.addPoint(x, y));
    const l = p.map((q, i) => M.addLine(q.id, p[(i + 1) % 4].id));
    for (let i = 0; i < 3; i++) M.tryAdd(M.relSpec('perpendicular', l[i], l[i + 1]));
    M.tryAdd({ type: 'equalLength', l1: l[0].id, l2: l[1].id });
    const s = M.addLine(M.addPoint(70, 10).id, M.addPoint(95, 33).id), len = M.len(s);
    const r = M.tryAdd(flip ? M.relSpec('collinear', s, l[1]) : M.relSpec('collinear', l[1], s));
    check('a loose segment goes to the side of a square', r.status === 'ok' && onLine(M, l[1], s) && near(M.len(s), len) && l.every((e) => near(M.len(e), 40)) && near(p[1].x, 40), r.status);
  }
}

console.log('Coincidences can be deleted');
{
  const M = new Sketch();
  const { p, l } = triangle(M, [[10, 0], [60, 0], [30, 40]]);
  M.tryAdd({ type: 'horizontal', a: l[0].p1, b: l[0].p2, ent: l[0].id });
  const d = M.addDim({ kind: 'dist', a: l[1].p1, b: l[1].p2, ent: l[1].id }).c;
  const at = p[1].id, c = M.joint(at);
  check('a corner is a coincidence', !!c && c.type === 'coincident' && c.p === at, c);
  check('found by its id like any constraint', JSON.stringify(M.con(c.id)) === JSON.stringify(c));
  check('it involves the corner and both sides', M.involved(c).size === 3 && M.involved(c).has(l[0].id) && M.involved(c).has(l[1].id));
  const dof = Solver.analyze(M).dof;
  M.removeConstraint(c.id);
  M.gc();
  check('deleting it opens the triangle', M.loops().length === 0 && l[0].p2 !== l[1].p1);
  check('nothing moved', near(M.pt(l[1].p1).x, 60) && near(M.pt(l[0].p2).x, 60) && Solver.analyze(M).bad.size === 0);
  check('it gives back 2 degrees of freedom', Solver.analyze(M).dof === dof + 2, Solver.analyze(M).dof);
  check('it is gone', !M.con(c.id) && !M.joint(l[1].p1) && !M.joint(l[0].p2));
  check('the length went with its side', [d.a, d.b].includes(l[1].p1) && [d.a, d.b].includes(l[1].p2));
  const q = M.pt(l[1].p1);
  q.x += 20; q.y += 15;
  Solver.solve(M, { drag: new Set([q.id]) });
  check('the sides come apart', G.dist(M.pt(l[0].p2), M.pt(l[1].p1)) > 10 && near(M.len(l[1]), d.value) && near(M.pt(l[0].p1).y, M.pt(l[0].p2).y));
  check('and join again, on the same point', M.tryMerge(l[1].p1, l[0].p2, 'b').status === 'ok' && M.loops().length === 1 && l[0].p2 === at && l[1].p1 === at);
}
{
  const M = new Sketch();
  const c = M.addPoint(0.5, 0.5), ends = [[40, 0], [0, 40], [-30, -30]].map(([x, y]) => M.addPoint(x, y));
  const l = ends.map((e) => M.addLine(c.id, e.id));
  M.removeConstraint(M.joint(c.id, l[1].id).id);
  check('one of three segments let go', l[0].p1 === c.id && l[2].p1 === c.id && l[1].p1 !== c.id && !!M.joint(c.id));
  M.removeConstraint(M.joint(c.id).id);
  check('then the other two', new Set(l.map((e) => e.p1)).size === 3 && !M.joint(c.id));
}
{
  const M = new Sketch();
  const B = M.addPoint(50, 0), C = M.addPoint(20, 40);
  const l = [M.addLine('O', B.id), M.addLine(B.id, C.id), M.addLine(C.id, 'O')];
  M.addConstraint({ type: 'horizontal', a: 'O', b: B.id, ent: l[0].id });
  M.addDim({ kind: 'dist', a: 'O', b: B.id });
  check('a corner on the origin is one too', !!M.joint('O'));
  M.removeConstraint('j:O');
  check('off the origin in one piece', M.loops().length === 1 && l[0].p1 === l[2].p2 && l[0].p1 !== 'O' && !M.joint('O'));
  check('with its relations and lengths', [...M.constraints.values()].every((c) => c.a !== 'O' && c.b !== 'O'), [...M.constraints.values()]);
  check('so it can move', Solver.analyze(M).dof === 4, Solver.analyze(M).dof);
  check('and go back', M.tryMerge(l[0].p1, 'O').status === 'ok' && l[0].p1 === 'O' && Solver.analyze(M).dof === 2);
}
{
  const M = new Sketch();
  const a = M.addPoint(0, 10, { standalone: true }), b = M.addPoint(30, 10, { standalone: true });
  check('two free points have no coincidence', !M.joint(a.id) && !M.joint(b.id));
  check('merged, they have', M.tryMerge(a.id, b.id, 'mid').status === 'ok' && !!M.joint(a.id) && near(M.pt(a.id).x, 15));
  const N = new Sketch(JSON.parse(JSON.stringify(M.toJSON())));
  check('also after saving and opening', !!N.joint(a.id));
  M.removeConstraint(M.joint(a.id).id);
  M.gc();
  const free = [...M.points.values()].filter((p) => p.standalone);
  check('deleting it gives two points again', free.length === 2 && free.every((p) => p.standalone === true && near(p.x, 15)), free);
  check('a free point on the origin', M.tryMerge(a.id, 'O').status === 'ok' && !!M.joint('O') && !M.isEmpty());
  const K = new Sketch(JSON.parse(JSON.stringify(M.toJSON())));
  check('is remembered there', !!K.joint('O'));
  M.removeConstraint('j:O');
  check('and comes off it', !M.joint('O') && [...M.points.values()].filter((p) => p.standalone && !p.fixed).length === 2);
}
{
  const M = new Sketch();
  const [l1, l2] = free2(M, [0, 0], [40, 0], [60, 5], [90, 30]);
  M.tryMerge(l1.p2, l2.p1, 'mid');
  M.tryFix({ p: l1.p2 }, Solver.analyze(M));
  M.removeConstraint(M.joint(l1.p2, l2.id).id);
  const A = Solver.analyze(M);
  check('an end taken off a fixed point is free', A.pointDet.get(l1.p2) && !A.pointDet.get(l2.p1));
}

console.log('A corner dragged through the opposite side');
{
  const M = new Sketch();
  const { p, l } = triangle(M, [[0, 0], [80, 0], [27, 54]]);
  const circ = M.addCircle(M.addPoint(32, 18).id, 14);
  for (const e of l) M.tryAdd(M.relSpec('tangentLC', e, circ));
  M.tryFix({ e: l[0].id }, Solver.analyze(M));
  const side = M.constraintsOf(circ.id)[0].s;
  for (let y = 54; y >= -50; y -= 4) {
    const was = M.snapshot();
    p[2].y = y;
    if (!Solver.solve(M, { drag: new Set([p[2].id]) }).ok || M.collapsed()) M.restore(was);
  }
  check('the inscribed circle goes through with it', p[2].y < -40 && l.every((e) => near(G.distToLine(M.pt(circ.c), M.pt(e.p1), M.pt(e.p2)), circ.r)), p[2].y);
  check('and nothing is reported as contradicting', Solver.analyze(M).bad.size === 0 && M.constraintsOf(circ.id)[0].s === -side);
}

console.log('Serialisation round trip');
{
  const M = new Sketch();
  const { l } = triangle(M, [[0, 0], [50, 0], [20, 40]]);
  M.tryAdd({ type: 'horizontal', a: l[0].p1, b: l[0].p2, ent: l[0].id });
  const json = JSON.stringify(M.toJSON());
  const N = new Sketch(JSON.parse(json));
  check('same counts', N.entities.size === M.entities.size && N.constraints.size === M.constraints.size);
  check('same dof', Solver.analyze(N).dof === Solver.analyze(M).dof);
}

console.log(`\n${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
