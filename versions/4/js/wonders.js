/* מחוגה — the box of wonders: machines that draw. Each is an ordinary sketch, so it can be dragged and changed. */
(function () {
  'use strict';
  const MG = (globalThis.MG = globalThis.MG || {});
  const G = MG.G, K = MG.Kit;
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const between = (a, b) => a + Math.random() * (b - a);
  const turn = (r, a) => [r * Math.cos(a), r * Math.sin(a)];
  /** set a fixed length to a new value, together with the drawing itself */
  const setBar = (M, l, v) => { for (const c of M.constraints.values()) if (c.type === 'dim' && c.ent === l) c.value = v; };

  /** paths for the copying machine, about 30 units across */
  const PATHS = [
    (t) => [15 * Math.sin(t) ** 3, 12 * Math.cos(t) - 4.7 * Math.cos(2 * t) - 1.9 * Math.cos(3 * t) - 0.9 * Math.cos(4 * t)], // a heart
    (t) => { const r = 10.5 + 4.5 * Math.cos(5 * t); return [r * Math.sin(t), r * Math.cos(t)]; }, // a flower
    (t) => { // a star, corner to corner
      const n = 10, u = ((t / G.TAU) % 1) * n, i = Math.floor(u), c = (j) => turn(j % 2 ? 6.4 : 15, Math.PI / 2 + (j * G.TAU) / n);
      const a = c(i), b = c(i + 1), f = u - i;
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    },
    (t) => [15 * Math.sin(t), 11 * Math.sin(2 * t)], // a ribbon
  ];

  const list = [
    {
      id: 'spiro',
      title: 'ספירוגרף',
      text: 'שלוש זרועות מסתובבות, כל אחת במהירות אחרת, ובקצה יושב עט.',
      tip: 'לחצו על זרוע והקלידו לה אורך אחר, או על "הפתעה".',
      view: [0, 0, 215],
      warm: 11.5,
      knobs: () => ({ n: 5, r: [54, 27, 11] }),
      build(M, st) {
        const [a, b, c] = st.r, A = K.pt(M, a, 0), B = K.pt(M, a + b, 0), C = K.pt(M, a + b + c, 0, { trace: true });
        return { A, B, C, l: [K.bar(M, 'O', A), K.bar(M, A, B), K.bar(M, B, C)] };
      },
      drive(t, M, ids, st) {
        const a = 0.55 * t, len = ids.l.map((l) => (M.ent(l) ? M.len(M.ent(l)) : 0));
        const p = turn(len[0], a), q = turn(len[1], (1 - st.n) * a), r = turn(len[2], (1 + st.n) * a);
        return { [ids.A]: p, [ids.B]: [p[0] + q[0], p[1] + q[1]], [ids.C]: [p[0] + q[0] + r[0], p[1] + q[1] + r[1]] };
      },
      shuffle: () => { const b = between(16, 40); return { n: pick([3, 4, 5, 6, 7, 8, 9]), r: [90 - b, b * 0.75, b * 0.3].map(Math.round) }; },
    },
    {
      id: 'kaleido',
      title: 'קליידוסקופ',
      text: 'משולש אחד ומעגל אחד. כל השאר זה השתקפויות במראות.',
      tip: 'גררו נקודה וראו מה קורה לכל התמונה.',
      view: [0, 0, 215],
      warm: 6,
      mirror: 6,
      amp: 2.2,
      knobs: () => ({ p: [[30, 6], [78, 14], [62, 40]], c: [46, 6, 11], n: 6, col: [5, 3] }),
      build(M, st) {
        const s = K.shape(M, st.p, st.col[0]);
        const c = K.pt(M, st.c[0], st.c[1]), e = M.addCircle(c, st.c[2]);
        e.col = st.col[1];
        M.pt(s.p[1]).trace = true;
        return { p: s.p, c };
      },
      shuffle() {
        const at = (r0, r1, a) => turn(between(r0, r1), between(-a, a)), n = pick([4, 5, 6, 8, 10]), a = 1.3 * (Math.PI / n), cols = [0, 1, 2, 3, 4, 5, 6, 7].sort(() => Math.random() - 0.5);
        return { p: [at(18, 34, a), at(66, 84, a), at(40, 74, 2 * a)], c: [...at(30, 66, a), between(7, 15)], n, col: cols };
      },
      mirrorOf: (st) => st.n,
    },
    {
      id: 'rolling',
      title: 'גלגל על גלגל',
      text: 'גלגל קטן מתגלגל סביב גלגל גדול, ונקודה אחת עליו מציירת לב, פרח או כוכב.',
      tip: '"הפתעה" מחליפה את הגודל של הגלגל הקטן.',
      view: [0, 0, 235],
      warm: 8,
      knobs: () => ({ m: 1 }),
      build(M, st) {
        const R = 105 / (1 + 2 / st.m), r = R / st.m, big = M.addCircle('O', R), C = K.pt(M, R + r, 0), small = M.addCircle(C, r), T = K.pt(M, R, 0, { trace: true });
        big.col = 2;
        small.col = 0;
        K.rule(M, { type: 'fix', e: big.id });
        K.rule(M, { type: 'dim', kind: 'radius', e: small.id, driving: true, value: r, off: { x: 0, y: 0 } });
        K.rule(M, { type: 'tangentCC', e1: big.id, e2: small.id, mode: 'ext' });
        K.rule(M, { type: 'pointOnCircle', p: T, e: small.id });
        M.addLine(C, T);
        return { C, T, big: big.id, small: small.id };
      },
      drive(t, M, ids) {
        const R = M.ent(ids.big), r = M.ent(ids.small);
        if (!R || !r) return {};
        const a = 0.8 * t, c = turn(R.r + r.r, a), p = turn(r.r, (R.r / r.r + 1) * a);
        return { [ids.C]: c, [ids.T]: [c[0] - p[0], c[1] - p[1]] };
      },
      shuffle: (st) => ({ m: pick([1, 2, 3, 4, 5, 6].filter((m) => m !== st.m)) }),
    },
    {
      id: 'walker',
      title: 'הרגל ההולכת',
      text: 'רק מוטות וגל ארכובה אחד, והיא הולכת כמו חיה. המציא אותה האמן ההולנדי תאו יאנסן.',
      tip: 'הסתכלו על כף הרגל: היא נשארת ישרה על הרצפה ואז מתרוממת.',
      view: [0, -27, 175],
      warm: 3,
      build(M) { return K.walker(M); },
      props: () => [{ k: 'ground', y: -92.5 }],
      drive: (t, M, ids) => ({ [ids.X]: turn(15, -2.1 * t) }),
    },
    {
      id: 'panto',
      title: 'מכונת ההעתקה',
      text: 'העט הקטן מצייר, והעט הגדול מעתיק אותו פי 2.',
      tip: 'עצרו את התנועה וציירו לבד עם העט הקטן.',
      view: [54, 44, 145],
      warm: 6,
      knobs: () => ({ path: 0 }),
      build(M, st) {
        const k = K.pantograph(M, ...PATHS[st.path](0).map((v, i) => v + [42, 25][i]));
        M.pt(k.P).label = 'עט קטן';
        M.pt(k.Q).label = 'עט גדול';
        return k;
      },
      drive: (t, M, ids, st) => ({ [ids.P]: PATHS[st.path](1.1 * t).map((v, i) => v + [42, 25][i]) }),
      shuffle: (st) => ({ path: (st.path + 1) % PATHS.length }),
    },
    {
      id: 'ellipses',
      title: 'הסולם המסתובב',
      text: 'סולם שהקצוות שלו צמודים לשני הצירים, ועליו חמש נקודות. כל אחת מציירת אליפסה אחרת.',
      tip: 'איזו נקודה מציירת עיגול מושלם?',
      view: [0, 0, 225],
      warm: 7,
      build(M) {
        const k = K.ladder(M, 100, 45);
        M.ent(k.l).look = 'rod';
        const pts = [0.16, 0.33, 0.5, 0.67, 0.84].map((f) => {
          const q = G.lerp(M.pt(k.Q), M.pt(k.P), f), p = K.pt(M, q.x, q.y, { standalone: true, trace: true });
          K.rule(M, { type: 'pointOnLine', p, l: k.l });
          K.rule(M, { type: 'dim', kind: 'dist', a: p, b: k.Q, driving: true, value: 100 * f, off: { x: 0, y: 0 } });
          return p;
        });
        return { P: k.P, Q: k.Q, pts };
      },
      drive: (t, M, ids) => {
        const a = 1.1 + 0.9 * t, out = { [ids.P]: [0, 100 * Math.sin(a)], [ids.Q]: [100 * Math.cos(a), 0] };
        ids.pts.forEach((p, i) => { const f = [0.16, 0.33, 0.5, 0.67, 0.84][i]; out[p] = [100 * (1 - f) * Math.cos(a), 100 * f * Math.sin(a)]; });
        return out;
      },
    },
    {
      id: 'straight',
      title: 'קו ישר בלי סרגל',
      text: 'כל המוטות כאן רק מסתובבים, ובכל זאת העט מצייר קו ישר מושלם.',
      tip: 'גררו את הידית לאט, וחפשו איפה המוטות מתקפלים.',
      view: [40, 0, 215],
      warm: 3,
      build(M) {
        const k = K.straightLine(M, 0.1);
        M.pt(k.B).trace = true;
        M.pt(k.B).label = 'ידית';
        M.pt(k.D).label = 'עט';
        return k;
      },
      drive: (t, M, ids) => { const a = 82 * G.DEG * Math.sin(1.1 * t), p = turn(35, a); return { [ids.B]: [35 + p[0], p[1]] }; },
    },
    {
      id: 'train',
      title: 'גלגלי הקטר',
      text: 'הבוכנה זזה קדימה ואחורה, והמוטות הופכים את זה לסיבוב של שני הגלגלים.',
      tip: 'שימו לב לאמצע המוט: הוא מצייר ביצה.',
      view: [54, 20, 215],
      warm: 3.5,
      props: () => [{ k: 'rail', y: -24 }],
      build(M) {
        const box = (x0, y0, x1, y1, col) => K.pin(M, ...K.shape(M, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => K.pt(M, x, y, { plain: true })), col).p);
        box(-6, 28, 88, 58, 1);
        box(-40, 28, -6, 84, 0);
        box(66, 58, 78, 80, 3);
        const C = K.pt(M, 60, 0), w1 = M.addCircle('O', 24), w2 = M.addCircle(C, 24);
        K.rule(M, { type: 'fix', e: w1.id });
        K.rule(M, { type: 'fix', e: w2.id });
        w1.col = w2.col = 2;
        const A = K.pt(M, 24, 0), B = K.pt(M, 84, 0), S = K.pt(M, 146, 0);
        for (const [p, e] of [[A, w1], [B, w2]]) K.rule(M, { type: 'pointOnCircle', p, e: e.id });
        K.rule(M, { type: 'pointOnLine', p: S, l: 'AX' });
        K.bar(M, A, B);
        const rod = K.bar(M, B, S), m = K.mid(M, rod, { trace: true, standalone: true });
        return { A, B, S, m };
      },
      drive(t, M, ids) {
        const [x, y] = turn(24, -1.9 * t), s = 60 + x + Math.sqrt(62 * 62 - y * y);
        return { [ids.A]: [x, y], [ids.B]: [60 + x, y], [ids.S]: [s, 0] };
      },
    },
  ];

  /** build a wonder in a sketch → {ids, st, drive} */
  function open(def, M, st) {
    st = st || (def.knobs ? def.knobs() : {});
    const ids = def.build(M, st);
    return { ids, st, drive: def.drive ? (t) => def.drive(t, M, ids, st) : null };
  }

  MG.Wonders = { list, open, setBar };
})();
