/* Run: node tests/play.test.js — sketches that move by themselves, the wonders, and the album of discoveries */
'use strict';
const path = require('path');
for (const f of ['geom', 'solver', 'model', 'kit', 'challenges', 'motion', 'wonders', 'cards']) require(path.join(__dirname, '..', 'js', f + '.js'));
const { Sketch, Solver, Kit: K, Motion, Wonders, Cards, Challenges, G } = globalThis.MG;
performance.now = () => 0; // a hand is followed in finer steps when there is time: on a busy computer too, the result is the same

let fails = 0, passes = 0;
function check(name, cond, extra) {
  if (cond) { passes++; console.log('  ✓ ' + name); }
  else { fails++; console.log('  ✗ ' + name + (extra !== undefined ? '  → ' + JSON.stringify(extra) : '')); }
}
const scene = (M, view) => ({ M, view: { cx: view[0], cy: view[1], s: 600 / view[2], W: 900, H: 600 }, traces: new Map(), travel: new Map() });
const sound = (M) => { const A = Solver.analyze(M); return A.bad.size === 0; };
/** let it play, and watch that nothing jumps and no rule breaks */
function play(sc, opts, seconds) {
  const mo = new Motion(sc, opts), { M } = sc;
  let failed = 0, jump = 0, whole = true;
  for (let i = 0; i < seconds * 60; i++) {
    const b = M.snapshot();
    if (!mo.step(1 / 60)) failed++;
    for (const p of M.points.values()) { const q = b.get(p.id); jump = Math.max(jump, Math.hypot(p.x - q[0], p.y - q[1]) * sc.view.s); }
    if (i % 60 === 0 && !sound(M)) whole = false;
  }
  return { mo, failed, jump, whole, far: Math.max(0, ...sc.travel.values()) };
}

console.log('A fast hand: long jumps of the pointer end where a slow drag would');
{
  const d = Challenges.list.find((c) => c.id === 'ellipse');
  let under = 0, coarse = 0;
  for (let from = 40; from <= 96; from += 8) for (let to = 6; to <= 96; to += 15) {
    const M = new Sketch(), k = d.setup(M), hand = new Map();
    M.con(k.d).value = 30;
    Solver.solve(M, { maxIter: 80 });
    const sc = scene(M, d.view);
    for (const x of [from, to, from]) {
      const before = M.snapshot(), q = M.pt(k.Q);
      q.x = x;
      q.y = 0;
      Motion.follow(sc, before, { drag: new Set([k.Q]), hand });
    }
    if (M.pt(k.T).y < 0 || M.pt(k.P).y < 0) under++;
    const tr = sc.traces.get(k.T) || [];
    for (let i = 1; i < tr.length; i++) if (Math.hypot(tr[i].x - tr[i - 1].x, tr[i].y - tr[i - 1].y) * sc.view.s > 40) coarse++;
  }
  check('the ladder never flips to the other side of the floor', under === 0, under);
  check('and its pen leaves a smooth trail', coarse === 0, coarse);
}
{
  // a rod with one end pinned: the hand runs far away, and the other end goes only as far as the rod lets it
  const M = new Sketch(), a = M.addPoint(0, 0).id, b = M.addPoint(40, 0).id, l = M.addLine(a, b), hand = new Map();
  M.addConstraint({ type: 'fix', p: a });
  M.addConstraint({ type: 'dim', kind: 'dist', a, b, ent: l.id, driving: true, value: 40, off: { x: 0, y: 5 } });
  const pull = (x, y) => { const before = M.snapshot(); Object.assign(M.pt(b), { x, y }); Motion.follow(scene(M, [0, 0, 100]), before, { drag: new Set([b]), hand }); return M.pt(b); };
  const p1 = Object.assign({}, pull(200, 0)), p2 = Object.assign({}, pull(0, 200));
  check('a rod follows a hand that is far away', G.dist(p1, { x: 40, y: 0 }) < 0.5 && G.dist(p2, { x: 0, y: 40 }) < 0.5, [p1, p2]);
}

console.log('One freedom: runs along it, and turns back at the end of the road');
{
  const M = new Sketch(), k = K.ladder(M, 100, 60), sc = scene(M, [0, 0, 260]), xs = [];
  const mo = new Motion(sc, {});
  check('knows it has one way to go', mo.mode === 'flow');
  for (let i = 0; i < 1200; i++) { mo.step(1 / 60); xs.push(M.pt(k.Q).x); }
  check('a ladder goes all the way round, through all four corners', Math.min(...xs) < -99 && Math.max(...xs) > 99, [Math.min(...xs), Math.max(...xs)]);
  check('and its length never changes', Math.abs(M.len(M.ent(k.l)) - 100) < 1e-6);
}
{
  // a bead on a long wire: nothing stops it but the edge of the screen
  const M = new Sketch(), p = M.addPoint(5, 0, { standalone: true }).id, xs = [];
  M.addConstraint({ type: 'pointOnLine', p, l: 'AX' });
  const sc = scene(M, [0, 0, 100]), mo = new Motion(sc, {});
  for (let i = 0; i < 1500; i++) { mo.step(1 / 60); xs.push(M.pt(p).x); }
  check('it stays on the screen', Math.max(...xs) < 90 && Math.min(...xs) > -90, [Math.min(...xs), Math.max(...xs)]);
  check('and visits both ends', Math.max(...xs) > 70 && Math.min(...xs) < -70, [Math.min(...xs), Math.max(...xs)]);
}

console.log('Loose sketches sway, and keep their rules');
{
  const M = new Sketch(), s = K.shape(M, [[10, 10], [60, 12], [62, 60], [12, 58]]), [a, b, c, d] = s.l.map((l) => M.ent(l));
  M.tryAdd(M.relSpec('perpendicular', a, b));
  M.tryAdd(M.relSpec('perpendicular', b, c));
  M.tryAdd(M.relSpec('perpendicular', c, d));
  M.tryAdd({ type: 'equalLength', l1: a.id, l2: b.id });
  const sc = scene(M, [36, 36, 120]), n = M.constraints.size, seq = M.seq, r = play(sc, {}, 8);
  const p = Challenges.H.poly(M, s.p);
  check('a square dances', r.mo.mode === 'sway' && r.failed === 0 && r.far > 40, r.far);
  check('still a square', Challenges.H.allEq(p.sides, 1e-6) && p.angles.every((v) => Math.abs(v - 90) < 1e-5), p.angles);
  check('nothing jumps', r.jump < 12, r.jump);
  check('no helper rules are left behind', M.constraints.size === n && M.seq === seq);
}
{
  const M = new Sketch(), s = K.shape(M, [[10, 10], [60, 12], [40, 60]]), sc = scene(M, [36, 36, 120]);
  const before = M.snapshot(), r = play(sc, { lead: s.p[2] }, 4);
  check('a chosen point leads alone', r.far > 60 && s.p.slice(0, 2).every((id) => M.pt(id).x === before.get(id)[0]));
}
{
  const M = new Sketch(), s = K.shape(M, [[10, 10], [60, 12], [40, 60]]);
  K.pin(M, ...s.p);
  const mo = new Motion(scene(M, [36, 36, 120]), {});
  check('a pinned sketch has nowhere to go', mo.mode === 'still' && mo.still && !mo.step(1 / 60));
}

console.log('Trails');
{
  const M = new Sketch(), k = K.ladder(M, 100, 60), m = K.mid(M, k.l, { trace: true }), sc = scene(M, [0, 0, 260]);
  play(sc, {}, 10);
  const tr = sc.traces.get(m);
  check('only the marked point leaves one', sc.traces.size === 1 && tr.length > 200);
  check('it is a circle of radius 50', tr.every((p) => Math.abs(Math.hypot(p.x, p.y) - 50) < 0.05));
  check('its colour runs along its length', tr.every((p, i) => !i || p.d > tr[i - 1].d));
}

console.log('The box of wonders');
for (const w of Wonders.list) {
  let bad = null;
  let st = w.knobs ? w.knobs() : {};
  for (let round = 0; round < (w.shuffle ? 12 : 1); round++) {
    const M = new Sketch(), o = Wonders.open(w, M, st), sc = scene(M, w.view);
    const start = sound(M), r = play(sc, { drive: o.drive, amp: w.amp }, 6);
    const back = new Sketch(JSON.parse(JSON.stringify(M.toJSON())));
    if (!start || r.failed || r.jump > 14 || !r.whole || r.far < 30 || !sc.traces.size || !sound(back)) bad = { st, start, failed: r.failed, jump: r.jump, whole: r.whole, far: r.far };
    if (w.shuffle) st = w.shuffle(st);
  }
  check(w.id + ' runs smoothly and keeps its rules', !bad && w.title && w.text && w.tip, bad);
}
{
  const w = Wonders.list.find((x) => x.id === 'straight'), M = new Sketch(), o = Wonders.open(w, M), sc = scene(M, w.view);
  play(sc, { drive: o.drive }, 8);
  const xs = sc.traces.get(o.ids.D).map((p) => p.x);
  check('the straight line is straight', Math.max(...xs) - Math.min(...xs) < 1e-6);
}
{
  // dragged by hand, and then let go: it glides back to its path
  const w = Wonders.list.find((x) => x.id === 'panto'), M = new Sketch(), o = Wonders.open(w, M), sc = scene(M, w.view), mo = new Motion(sc, { drive: o.drive });
  for (let i = 0; i < 60; i++) mo.step(1 / 60);
  M.pt(o.ids.P).x += 12;
  Solver.solve(M, { drag: new Set([o.ids.P]) });
  mo.restart();
  let jump = 0;
  for (let i = 0; i < 120; i++) { const b = M.snapshot(); mo.step(1 / 60); const p = M.pt(o.ids.P), q = b.get(o.ids.P); jump = Math.max(jump, Math.hypot(p.x - q[0], p.y - q[1]) * sc.view.s); }
  check('no jump after a drag', jump < 14, jump);
}

console.log('The album');
{
  const ids = Cards.list.map((c) => c.id);
  check('18 cards, with different ids', ids.length === 18 && new Set(ids).size === 18, ids.length);
  for (const c of Cards.list) {
    const M = new Sketch();
    c.build(M);
    const text = ['title', 'text', 'more', 'hint'].every((k) => c[k]), fits = [...M.points.values()].every((p) => p.hidden || p.id === 'O' || (Math.abs(p.x - c.view[0]) <= c.view[2] / 2 + 1 && Math.abs(p.y - c.view[1]) <= c.view[2] / 2 + 1));
    check(c.id + ' is sound, and fits its frame', sound(M) && text && fits, { sound: sound(M), text, fits });
    if (c.find) {
      check('  is found in its own sketch', Cards.detect(M, {}).some((x) => x.id === c.id), Cards.detect(M, {}).map((x) => x.id));
      check('  but not when it is known', !Cards.detect(M, { [c.id]: 1 }).some((x) => x.id === c.id));
      const back = new Sketch(JSON.parse(JSON.stringify(M.toJSON())));
      check('  and after saving', Cards.detect(back, {}).some((x) => x.id === c.id));
      // it is a fact about the shape, not about one drawing of it
      const sc = scene(M, c.view);
      play(sc, {}, 3);
      check('  and after it moved', Cards.detect(M, {}).some((x) => x.id === c.id));
    } else check('  comes from a challenge', Challenges.list.some((d) => d.id === c.from && d.card === c.id));
  }
  check('every card a challenge gives exists', Challenges.list.every((d) => !d.card || Cards.get(d.card)));
}
{
  const none = (name, f) => { const M = new Sketch(); f(M); const d = Cards.detect(M, {}).map((c) => c.id); check('nothing to find in ' + name, d.length === 0, d); };
  none('an empty page', () => {});
  none('a triangle', (M) => K.shape(M, [[0, 0], [70, 4], [30, 50]]));
  none('a triangle with two angles measured', (M) => { const s = K.shape(M, [[0, 0], [70, 4], [30, 50]]); K.angle(M, s.l[2], s.l[0]); K.angle(M, s.l[0], s.l[1]); });
  none('a rectangle', (M) => K.shape(M, [[0, 0], [70, 0], [70, 40], [0, 40]]));
  none('a circle in a triangle that only looks right', (M) => { K.shape(M, [[0, 0], [90, 3], [30, 60]]); M.addCircle(K.pt(M, 38, 20), 18); });
  none('a quadrilateral with one diagonal', (M) => { const s = K.shape(M, [[0, 0], [70, 0], [90, 40], [20, 40]]); M.addLine(s.p[0], s.p[2]); });
  none('five circles in a row', (M) => { for (let i = 0; i < 5; i++) M.addCircle(K.pt(M, 20 * i, 10), 20); });
}

console.log(`\n${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
