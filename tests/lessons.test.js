/* Run: node tests/lessons.test.js [topic or grade] [how many versions of each] — every question and task, with many different numbers:
 * the drawing fits together, what is asked follows from what is given, the answer is right,
 * and every wrong answer that is expected gets an explanation of its own. */
'use strict';
const path = require('path');
const fs = require('fs');
const js = (f) => path.join(__dirname, '..', 'js', f + '.js');
for (const f of ['geom', 'solver', 'model', 'kit', 'motion', 'challenges', 'lessons']) require(js(f));
for (const g of [7, 8, 9, 10]) if (fs.existsSync(js('grade' + g))) require(js('grade' + g));
const { Sketch, Solver, Motion, Lessons: L, G } = globalThis.MG;
const TOOLS = fs.readFileSync(js('tools'), 'utf8').split('T.tools = {')[1].split('};')[0].match(/\w+(?=[,:])/g);

const ROUNDS = +process.argv[3] || 60, only = process.argv[2]; // after the first 60 seeds: any seeds, as in the app
let fails = 0, passes = 0, seed = 0;
const shown = new Set();
function bad(where, what, extra) {
  fails++;
  const key = where + what;
  if (shown.has(key)) return;
  shown.add(key);
  console.log('  ✗ ' + where + ', seed ' + seed + ': ' + what + (extra !== undefined ? '  → ' + JSON.stringify(extra) : ''));
}
const ok = (cond, where, what, extra) => { if (cond) passes++; else bad(where, what, extra); };

const LTR = /[\u2066\u2069]/g;
const say = (x) => (typeof x === 'function' ? x() : x);
function text(where, s) {
  s = say(s);
  ok(typeof s === 'string' && s.length > 1, where, 'an empty text', s);
  ok(!/undefined|NaN|null|Infinity|\[object|=>/.test(String(s)), where, 'a broken text', s);
  ok(!/\d\.\d{3}/.test(String(s)), where, 'a number with too many digits', s);
  ok((String(s).match(/\u2066/g) || []).length === (String(s).match(/\u2069/g) || []).length, where, 'a formula that is not closed', s);
  return String(s).replace(LTR, '');
}
/** the parts of the drawing that light up exist */
function parts(where, at, id) {
  for (const n of (at || '').split(' ')) if (n) ok(!!id[n], where, 'lights up something that is not in the drawing: ' + n);
}

const ids = new Set();
let items = 0;
for (const topic of L.topics) {
  ok(!ids.has(topic.id), topic.id, 'two topics have this name');
  ids.add(topic.id);
  if (only && topic.id !== only && topic.grade !== only) continue;
  for (const k of ['title', 'when', 'about']) if (k !== 'when' || topic.when != null) text(topic.id, topic[k]);
  ok(topic.items.length >= 4, topic.id, 'has only ' + topic.items.length + ' questions');
  ok(topic.items.some((_, i) => L.make(topic, i, 1).kind === 'build'), topic.id, 'has no task');
  ok(new Set(topic.items.map((x) => x.name)).size === topic.items.length, topic.id, 'two questions have the same name');
  const before = fails;
  topic.items.forEach((item, i) => {
    items++;
    const at = topic.id + ' ' + (i + 1) + ' (' + item.name + ')', seen = new Set();
    let open = false;
    for (let round = 1; round <= ROUNDS; round++) {
      seed = round <= 60 ? round : 1 + Math.floor(Math.random() * 1e6);
      let q;
      try { q = L.make(topic, i, seed * 104729); } catch (e) { bad(at, 'fails: ' + e.stack.split('\n').slice(0, 3).join(' | ')); break; }
      const M = new Sketch(), id = q.draw(M);
      seen.add(q.ask + q.answer + q.why + JSON.stringify(M.toJSON()));
      open = q.kind === 'build' && !q.fig && !/\d/.test(q.ask); // draw one of your own: the same task for everyone
      text(at, q.ask);
      text(at, q.why);
      ok((q.checks || []).length > 0, at, 'has nothing to check');
      for (const c of q.checks || []) { const t = L.tell(c); text(at, t.say); parts(at, t.at, id); }
      ok(!q.tool || TOOLS.includes(q.tool), at, 'asks for a tool that is not there: ' + q.tool);
      ok(q.view && q.view.every((v) => isFinite(v)) && q.view[2] > 0, at, 'no view', q.view);

      /* the drawing */
      const s0 = JSON.stringify([...M.points.values()].map((p) => [p.x.toFixed(6), p.y.toFixed(6)]));
      ok(Solver.solve(M, { maxIter: 60 }).ok, at, 'the drawing contradicts itself');
      ok(!M.collapsed(), at, 'something in the drawing has no size');
      ok(JSON.stringify([...M.points.values()].map((p) => [p.x.toFixed(6), p.y.toFixed(6)])) === s0, at, 'the drawing was not built as its rules say');
      const twin = new Sketch();
      q.draw(twin);
      ok(JSON.stringify(twin.toJSON()) === JSON.stringify(M.toJSON()), at, 'is drawn differently every time');
      const A = Solver.analyze(M);
      ok(A.bad.size === 0, at, 'rules that don’t fit together', [...A.bad].map((c) => M.con(c)));
      ok(!q.spare, at, 'a given that follows from the others', q.spare);
      const again = new Sketch(JSON.parse(JSON.stringify(M.toJSON())));
      ok(again.constraints.size === M.constraints.size && again.entities.size === M.entities.size, at, 'is not the same after saving');

      if (q.fig && seed <= 2) { // it moves by itself for ten seconds, as in the app
        const P = new Sketch(), pid = q.draw(P), x = pid.x && P.con(pid.x), was = x && P.dimValue(x), same = () => !x || Math.abs(P.dimValue(x) - was) < 1e-3 * Math.max(1, was);
        const given = [...P.constraints.values()].filter((c) => c.type === 'dim' && c.driving).map((c) => [c, P.dimValue(c)]);
        const mo = new Motion({ M: P, view: { cx: q.view[0], cy: q.view[1], s: 660 / q.view[2], W: 820, H: 660 }, traces: new Map(), travel: new Map(), allows: same, asked: x ? was : null }, {});
        let last = 0;
        for (let k = 1; k <= 300; k++) if (mo.step(1 / 30)) last = k;
        ok(given.every(([c, v]) => Math.abs(P.dimValue(c) - v) < 0.01) && same() && !P.collapsed(), at, 'does not keep its numbers when it moves');
        ok(!last || last > 260, at, 'stops moving after a while', last);
      }

      if (q.kind === 'num') {
        ok(typeof q.unit === 'string', at, 'has no unit');
        ok(isFinite(q.answer) && q.answer > 0, at, 'no answer', q.answer);
        const J = (v) => L.judge(q, v, M, id);
        ok(J(q.answer).ok, at, 'its own answer is not accepted');
        ok(J(Math.round(q.answer * 100) / 100).ok, at, 'the rounded answer is not accepted', q.answer);
        if (id.x) {
          const c = M.con(id.x), v = M.dimValue(c);
          ok(Math.abs(v - q.answer) <= L.tol(q), at, 'the drawing shows another answer', [v, q.answer]);
          ok(!c.driving && !M.canDrive(c), at, 'the answer does not follow from what is given');
          ok(c.kind !== 'angle' || Math.abs(v - 90) > 0.01, at, 'the sign of a right angle gives the answer away');
        }
        if (q.area) { const v = q.area(M, id); ok(Math.abs(v - q.answer) <= L.tol(q) + 1e-6, at, 'the drawing has another area', [v, q.answer]); }
        ok((q.slips || []).length > 0, at, 'knows no typical mistake');
        for (const [w, ...t] of q.slips || []) {
          const x = L.tell(t);
          text(at, x.say);
          parts(at, x.at, id);
          if (typeof w === 'function') { ok(!w(q.answer), at, 'the right answer is taken for a mistake'); continue; }
          ok(typeof w === 'number' && !isNaN(w), at, 'a mistake that is not a number', w);
          if (Math.abs(w - q.answer) > L.tol(q)) { const j = J(w); ok(!j.ok && j.known && !!j.say, at, 'a typical mistake is not recognised', w); }
        }
        ok(!J(q.answer + 1000).ok && !J(0).ok, at, 'accepts anything');
        // the last check is the whole calculation, with its result
        const last = L.tell(q.checks[q.checks.length - 1]).say.replace(LTR, '');
        ok(last.includes(G.fmt(q.answer, 2)) || last.includes(G.fmt(q.answer, 1)), at, 'the last check does not reach the answer', [last, q.answer]);
      }
      if (q.kind === 'choice') {
        ok(q.options.length >= 2, at, 'has one option');
        ok(q.options.filter((o) => o.length === 1).length === 1, at, 'has to have one right option', q.options);
        ok(new Set(q.options.map((o) => o[0])).size === q.options.length, at, 'two options are the same', q.options);
        for (const [t, ...no] of q.options) { text(at, t); if (no.length) { const x = L.tell(no); text(at, x.say); parts(at, x.at, id); } }
      }
      if (q.kind === 'pick') {
        ok(!!M.ent(id[q.want]), at, 'the line to click is not there', q.want);
        const told = new Set([id[q.want]]);
        for (const n in q.wrong) { ok(!!M.ent(id[n]), at, 'explains a line that is not there: ' + n); told.add(id[n]); text(at, q.wrong[n]); }
        for (const e of M.userEntities()) ok(told.has(e.id), at, 'a line without an explanation', Object.keys(id).filter((k) => id[k] === e.id));
      }
      if (q.kind === 'build') {
        const goals = q.test(M, id);
        ok(goals.length >= 2, at, 'has one goal');
        ok(goals.some((g) => !g[1]), at, 'is solved before anything is drawn');
        for (const g of goals) { text(at, g[0]); }
        const first = goals.find((g) => !g[1]);
        if (first) { text(at, first[2]); parts(at, first[3], id); }
        ok(typeof q.solve === 'function', at, 'has no solution to check');
        if (q.solve) {
          q.solve(M, id);
          ok(Solver.solve(M, { maxIter: 60 }).ok, at, 'the solution contradicts the drawing');
          const res = q.test(M, id);
          ok(res.length === goals.length && res.every((g, k) => g[0] === goals[k][0]), at, 'its goals change', res.map((g) => g[0]));
          ok(res.every((g) => g[1]), at, 'its solution is not accepted', res.filter((g) => !g[1]).map((g) => [g[0], say(g[2])]));
          // crooked solutions, all of it or one point: whatever is missing first can be explained
          const free = [...M.points.values()].filter((p) => !p.fixed).map((p) => p.id);
          for (const one of [null, ...free]) for (const k of [0.15, 0.5]) {
            const C = new Sketch(JSON.parse(JSON.stringify(M.toJSON())));
            free.forEach((v, j) => { if (one && v !== one) return; const p = C.pt(v); p.x += k * q.view[2] * 0.1 * Math.sin(1 + 2.1 * j + seed); p.y += k * q.view[2] * 0.1 * Math.cos(2 + 1.7 * j + seed); });
            for (const c of [...C.constraints.values()]) if (!c.driving) C.constraints.delete(c.id);
            const x = q.test(C, id).find((g) => !g[1]);
            if (x) { text(at, x[2]); parts(at, x[3], id); }
          }
        }
      }
    }
    if (seen.size < 3 && !open) bad(at, 'has only ' + seen.size + ' versions');
  });
  console.log((fails > before ? '  ✗ ' : '  ✓ ') + topic.grade + ' · ' + topic.title + ': ' + topic.items.length);
}

console.log('\n' + items + ' questions, ' + passes + ' checks passed, ' + fails + ' failed');
process.exit(fails ? 1 : 0);
