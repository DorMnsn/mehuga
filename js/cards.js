/* מחוגה — the album of discoveries: school theorems as cards. A card is found by building its shape in a
 * free drawing (find), or by solving the challenge that leads to it. build makes the same shape again. */
(function () {
  'use strict';
  const MG = (globalThis.MG = globalThis.MG || {});
  const G = MG.G, K = MG.Kit, C = MG.Challenges, H = C.H;

  const same = (a, b) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b));
  const cons = (M, type) => [...M.constraints.values()].filter((c) => c.type === type);
  const midsOf = (M, l) => cons(M, 'midpoint').filter((c) => c.l === l.id).map((c) => c.p);
  const sides = (M, ids) => ids.map((id, i) => M.lineBetween(id, ids[(i + 1) % ids.length]));
  const triangles = (M) => H.polys(M, 3).filter((p) => p.area > 1e-6);
  const quads = (M) => H.polys(M, 4);
  const onCircle = (M, id, e) => same(G.dist(M.pt(id), M.pt(e.c)), e.r);
  const measuredSide = (M, a, b) => H.dims(M).some((c) => c.kind === 'dist' && ((c.a === a && c.b === b) || (c.a === b && c.b === a)));
  const diagonals = (M, p) => !!M.lineBetween(p.ids[0], p.ids[2]) && !!M.lineBetween(p.ids[1], p.ids[3]);
  const equalSides = (M, l) => { for (const x of l.slice(1)) K.rule(M, { type: 'equalLength', l1: l[0], l2: x }); };
  const at = (r, d, o) => [(o ? o[0] : 0) + r * Math.cos(d * G.DEG), (o ? o[1] : 0) + r * Math.sin(d * G.DEG)];

  const list = [
    {
      id: 'anglesum',
      title: 'סכום הזוויות במשולש',
      text: 'שלוש הזוויות של כל משולש מסתכמות תמיד ב־180 מעלות.',
      more: 'גוזרים משולש מנייר, תולשים את שלוש הפינות ומניחים אותן זו ליד זו: הן יוצרות קו ישר.',
      hint: 'מדדו את שלוש הזוויות של משולש.',
      view: [50, 38, 100],
      build(M) { const s = K.shape(M, [[10, 10], [92, 16], [44, 72]], 1); for (let i = 0; i < 3; i++) K.angle(M, s.l[(i + 2) % 3], s.l[i], 17); },
      find: (M) => triangles(M).some((p) => C.measuredCorners(M, p).size === 3),
    },
    {
      id: 'isosceles',
      title: 'זוויות הבסיס',
      text: 'במשולש שווה שוקיים, שתי הזוויות שליד הבסיס תמיד שוות.',
      more: 'אם מקפלים את המשולש באמצע, שני הצדדים מתלכדים, והזוויות יושבות בדיוק זו על זו.',
      hint: 'ציירו משולש עם שתי צלעות שוות, ומדדו את הזוויות שליד הצלע השלישית.',
      view: [50, 42, 100],
      build(M) { const s = K.shape(M, [[16, 12], [84, 12], [50, 80]], 0); equalSides(M, [s.l[1], s.l[2]]); K.angle(M, s.l[2], s.l[0], 17); K.angle(M, s.l[0], s.l[1], 17); },
      find: (M) => triangles(M).some((p) => [0, 1, 2].some((i) => { const w = C.measuredCorners(M, p); return same(p.sides[i], p.sides[(i + 2) % 3]) && w.has((i + 1) % 3) && w.has((i + 2) % 3); })),
    },
    {
      id: 'equilateral',
      title: 'שוות צלעות, שוות זוויות',
      text: 'במשולש שכל צלעותיו שוות, כל זווית היא בדיוק 60 מעלות.',
      more: 'שישה משולשים כאלה מסביב לנקודה אחת סוגרים סיבוב שלם: ' + K.ltr('6 · 60 = 360') + '.',
      hint: 'ציירו משולש וקבעו שכל שלוש הצלעות שלו שוות.',
      view: [50, 38, 100],
      build(M) { const s = K.shape(M, [[14, 10], [86, 10], [50, 10 + 72 * Math.sin(Math.PI / 3)]], 3); equalSides(M, s.l); },
      find: (M) => triangles(M).some((p) => same(p.sides[0], p.sides[1]) && same(p.sides[1], p.sides[2])),
    },
    {
      id: 'pythagoras',
      title: 'משפט פיתגורס',
      text: 'במשולש ישר זווית, שטח הריבוע שעל היתר שווה לסכום השטחים של שני הריבועים האחרים.',
      more: 'כותבים את זה כך: ' + K.ltr('a² + b² = c²') + '. למשל: ' + K.ltr('3² + 4² = 5²') + '.',
      hint: 'ציירו משולש ישר זווית, ומדדו את אורכי שלוש הצלעות שלו.',
      view: [58, 54, 135],
      build(M) {
        const s = K.shape(M, [[40, 40], [80, 40], [40, 70]], 4), [a, b, c] = s.l;
        K.rule(M, M.relSpec('perpendicular', M.ent(a), M.ent(c)));
        K.squareOn(M, a, s.p[2], 2);
        K.squareOn(M, c, s.p[1], 0);
        K.squareOn(M, b, s.p[0], 1);
      },
      find: (M) => triangles(M).some((p) => p.angles.some((a) => Math.abs(a - 90) < 1e-5) && p.ids.every((id, i) => measuredSide(M, id, p.ids[(i + 1) % 3])))
        || quads(M).filter((p) => same(p.sides[0], p.sides[1]) && p.angles.every((a) => Math.abs(a - 90) < 1e-5)).length >= 3 && triangles(M).some((p) => p.angles.some((a) => Math.abs(a - 90) < 1e-5)),
    },
    {
      id: 'midline',
      title: 'קטע האמצעים',
      text: 'הקטע שמחבר את האמצעים של שתי צלעות במשולש מקביל לצלע השלישית, ושווה לחצי ממנה.',
      more: 'אם מחברים את כל שלושת האמצעים, המשולש מתחלק לארבעה משולשים זהים.',
      hint: 'במשולש, חברו את האמצע של צלע אחת אל האמצע של צלע אחרת.',
      view: [50, 40, 100],
      build(M) { const s = K.shape(M, [[10, 12], [92, 16], [42, 74]], 2), a = K.mid(M, s.l[1]), b = K.mid(M, s.l[2]); M.addLine(a, b); },
      find: (M) => triangles(M).some((p) => { const m = sides(M, p.ids).map((l) => (l ? midsOf(M, l) : [])); return [[0, 1], [1, 2], [0, 2]].some(([i, j]) => m[i].some((x) => m[j].some((y) => M.lineBetween(x, y)))); }),
    },
    {
      id: 'medians',
      title: 'מפגש התיכונים',
      text: 'שלושת התיכונים של משולש נפגשים תמיד בנקודה אחת: מרכז הכובד שלו.',
      more: 'אפשר לאזן שם משולש מקרטון על קצה של עיפרון. הנקודה מחלקת כל תיכון ביחס של 2 ל־1.',
      hint: 'חברו כל קודקוד של משולש אל אמצע הצלע שמולו.',
      view: [50, 42, 105],
      build(M) { const s = K.shape(M, [[8, 10], [94, 16], [42, 78]], 5); s.p.forEach((p, i) => M.addLine(p, K.mid(M, s.l[(i + 1) % 3]))); },
      find: (M) => triangles(M).some((p) => C.medians(M, p.ids).every(Boolean)),
    },
    {
      id: 'circum',
      title: 'מעגל חוסם',
      text: 'דרך שלושת הקודקודים של כל משולש עובר מעגל אחד בדיוק.',
      more: 'המרכז שלו נמצא במרחק שווה משלושת הקודקודים. במשולש קהה זווית הוא יוצא אל מחוץ למשולש.',
      hint: 'ציירו מעגל שעובר דרך שלושת הקודקודים של משולש.',
      view: [50, 42, 105],
      build(M) {
        const o = [50, 42], c = K.pt(M, ...o), e = M.addCircle(c, 40);
        e.col = 1;
        const s = K.shape(M, [at(40, 205, o), at(40, 330, o), at(40, 95, o)], 0);
        for (const p of s.p) K.rule(M, { type: 'pointOnCircle', p, e: e.id });
      },
      find: (M) => H.circles(M).some((e) => triangles(M).some((p) => p.ids.every((id) => onCircle(M, id, e)))),
    },
    {
      id: 'incircle',
      title: 'מעגל חסום',
      text: 'בתוך כל משולש מסתתר מעגל אחד שנוגע בכל שלוש הצלעות.',
      more: 'המרכז שלו הוא המקום שבו נפגשים שלושת חוצי הזוויות.',
      hint: 'ציירו מעגל שמשיק לכל שלוש הצלעות של משולש.',
      view: [50, 38, 100],
      build(M) {
        const s = K.shape(M, [[8, 8], [94, 14], [40, 76]], 2), P = s.p.map((p) => M.pt(p)), a = G.dist(P[1], P[2]), b = G.dist(P[2], P[0]), c = G.dist(P[0], P[1]), per = a + b + c;
        const ctr = K.pt(M, (a * P[0].x + b * P[1].x + c * P[2].x) / per, (a * P[0].y + b * P[1].y + c * P[2].y) / per), e = M.addCircle(ctr, (2 * Math.abs(G.polygonArea(P))) / per);
        e.col = 0;
        for (const l of s.l) K.rule(M, M.relSpec('tangentLC', M.ent(l), e));
      },
      find: (M) => H.circles(M).some((e) => triangles(M).some((p) => sides(M, p.ids).every((l) => l && cons(M, 'tangentLC').some((c) => c.l === l.id && c.e === e.id)))),
    },
    {
      id: 'thales',
      title: 'משפט תאלס',
      text: 'זווית שיושבת על מעגל ונשענת על קוטר היא תמיד זווית ישרה.',
      more: 'ככה מוצאים את המרכז של צלחת: מניחים פינה של דף על השפה, והמקומות שבהם הדף חוצה את השפה הם קצות של קוטר. שני קטרים כאלה נפגשים במרכז.',
      hint: 'מעגל, קוטר, ונקודה שלישית על המעגל שמחוברת לשני קצות הקוטר.',
      view: [50, 42, 105],
      build(M) {
        const o = [50, 42], c = K.pt(M, ...o), e = M.addCircle(c, 40), P = K.pt(M, 10, 42), Q = K.pt(M, 90, 42), R = K.pt(M, ...at(40, 62, o));
        e.col = 2;
        for (const l of K.shape(M, [P, Q, R], 1).l.slice(0, 1)) K.rule(M, { type: 'midpoint', p: c, l });
        for (const p of [P, Q, R]) K.rule(M, { type: 'pointOnCircle', p, e: e.id });
        K.angle(M, M.lineBetween(P, R).id, M.lineBetween(Q, R).id, 18);
      },
      find: (M) => !!C.thalesFind(M),
    },
    {
      id: 'inscribed',
      title: 'זווית היקפית',
      text: 'כל הזוויות שיושבות על אותו צד של המעגל ונשענות על אותו מיתר שוות זו לזו.',
      more: 'כשגם המרכז נמצא בצד הזה, כל אחת מהן היא חצי מהזווית שיוצאת ממנו אל קצות המיתר.',
      hint: 'שני קטעים שנפגשים על שפת מעגל, והקצוות שלהם על המעגל. מדדו את הזווית ביניהם.',
      view: [50, 42, 105],
      build(M) {
        const o = [50, 42], c = K.pt(M, ...o), e = M.addCircle(c, 40), [A, B, P] = [215, 325, 105].map((d) => K.pt(M, ...at(40, d, o)));
        e.col = 5;
        for (const p of [A, B, P]) K.rule(M, { type: 'pointOnCircle', p, e: e.id });
        K.angle(M, M.addLine(P, A).id, M.addLine(P, B).id, 18);
      },
      find: (M) => H.dims(M).some((d) => {
        if (d.kind !== 'angle') return false;
        const a = M.ent(d.l1), b = M.ent(d.l2);
        if (!a || !b || a.axis || b.axis) return false;
        const v = [a.p1, a.p2].find((p) => p === b.p1 || p === b.p2);
        if (!v) return false;
        const p = a.p1 === v ? a.p2 : a.p1, q = b.p1 === v ? b.p2 : b.p1;
        return H.circles(M).some((e) => [v, p, q].every((x) => onCircle(M, x, e)) && G.distToLine(M.pt(e.c), M.pt(p), M.pt(q)) > 1e-4 * e.r);
      }),
    },
    {
      id: 'tangent',
      title: 'משיק ורדיוס',
      text: 'ישר שמשיק למעגל מאונך לרדיוס שמגיע אל נקודת ההשקה.',
      more: 'כשמסובבים אבן קשורה לחוט ומשחררים, היא עפה ישר בכיוון המשיק.',
      hint: 'קו שמשיק למעגל, וקטע מהמרכז אל הנקודה שבה הם נוגעים.',
      view: [50, 42, 105],
      build(M) {
        const o = [44, 44], c = K.pt(M, ...o), e = M.addCircle(c, 32), t = at(32, -28, o), u = at(1, 62), T = K.pt(M, ...t), A = K.pt(M, t[0] + 46 * u[0], t[1] + 46 * u[1]);
        e.col = 3;
        const l = M.addLine(A, T), r = M.addLine(c, T);
        K.rule(M, { type: 'pointOnCircle', p: T, e: e.id });
        K.rule(M, M.relSpec('perpendicular', r, l));
        K.angle(M, r.id, l.id, 14);
      },
      find: (M) => H.circles(M).some((e) => M.endsAt(e.c).some((x) => {
        if (x.e.type !== 'line') return false;
        const T = x.e[x.k === 'p1' ? 'p2' : 'p1'];
        if (!onCircle(M, T, e)) return false;
        const touches = (l) => Math.abs(G.distToLine(M.pt(e.c), M.pt(l.p1), M.pt(l.p2)) - e.r) <= 1e-5 * e.r && G.distToLine(M.pt(T), M.pt(l.p1), M.pt(l.p2)) <= 1e-5 * e.r;
        return H.lines(M).some((l) => l !== x.e && touches(l));
      })),
    },
    {
      id: 'parallelogram',
      title: 'סודות המקבילית',
      text: 'במקבילית הצלעות הנגדיות שוות, הזוויות הנגדיות שוות, והאלכסונים חוצים זה את זה.',
      more: 'אם מסובבים מקבילית חצי סיבוב סביב נקודת המפגש של האלכסונים, היא נראית בדיוק אותו דבר.',
      hint: 'ציירו מקבילית, והוסיפו לה את שני האלכסונים.',
      view: [50, 40, 105],
      build(M) {
        const s = K.shape(M, [[8, 14], [70, 14], [92, 66], [30, 66]], 6);
        K.rule(M, M.relSpec('parallel', M.ent(s.l[0]), M.ent(s.l[2])));
        K.rule(M, M.relSpec('parallel', M.ent(s.l[1]), M.ent(s.l[3])));
        M.addLine(s.p[0], s.p[2]);
        M.addLine(s.p[1], s.p[3]);
      },
      find: (M) => quads(M).some((p) => p.area > 1e-6 && C.isParallelogram(p) && diagonals(M, p)),
    },
    {
      id: 'rhombus',
      title: 'אלכסוני המעוין',
      text: 'במעוין, האלכסונים תמיד מאונכים זה לזה.',
      more: 'המעוין הוא מקבילית שכל צלעותיה שוות. גם הריבוע הוא מעוין.',
      hint: 'מרובע שכל צלעותיו שוות, ושני האלכסונים שלו.',
      view: [50, 42, 105],
      build(M) {
        const s = K.shape(M, [[12, 42], [50, 16], [88, 42], [50, 68]], 7);
        equalSides(M, s.l);
        M.addLine(s.p[0], s.p[2]);
        M.addLine(s.p[1], s.p[3]);
      },
      find: (M) => quads(M).some((p) => p.area > 1e-6 && p.sides.every((s) => same(s, p.sides[0])) && diagonals(M, p)),
    },
    {
      id: 'varignon',
      title: 'המקבילית הסודית',
      text: 'אם מחברים את האמצעים של ארבע הצלעות בכל מרובע שהוא, מתקבלת מקבילית.',
      more: 'השטח שלה הוא בדיוק חצי מהשטח של המרובע הגדול.',
      hint: 'במרובע, חברו את האמצע של כל צלע אל האמצע של הצלע הבאה.',
      view: [50, 40, 105],
      build(M) { const s = K.shape(M, [[8, 10], [92, 18], [74, 76], [16, 62]], 2); K.shape(M, s.l.map((l) => K.mid(M, l)), 0); },
      find: (M) => quads(M).some((p) => { const m = sides(M, p.ids).map((l) => (l ? midsOf(M, l) : [])); return m[0].some((a) => m[1].some((b) => M.lineBetween(a, b) && m[2].some((c) => M.lineBetween(b, c) && m[3].some((d) => M.lineBetween(c, d) && M.lineBetween(d, a))))); }),
    },
    {
      id: 'flower',
      title: 'המשושה והמחוגה',
      text: 'הרדיוס של מעגל נכנס סביב השפה שלו בדיוק שש פעמים, ויוצר משושה משוכלל.',
      more: 'גם הדבורים אוהבות משושים: הם ממלאים את כל השטח בלי רווחים, ועם הכי מעט שעווה.',
      hint: 'שישה מעגלים זהים סביב מעגל אחד, וכולם עוברים דרך האמצע שלו.',
      view: [50, 42, 100],
      build(M) {
        const o = [50, 42], c = K.pt(M, ...o), e = M.addCircle(c, 22);
        e.col = 0;
        for (let i = 0, last = null; i < 6; i++) {
          const q = K.pt(M, ...at(22, 90 + 60 * i, o)), f = M.addCircle(q, 22);
          f.col = i % 2 ? 0 : 1;
          K.rule(M, { type: 'pointOnCircle', p: q, e: e.id });
          K.rule(M, { type: 'pointOnCircle', p: c, e: f.id });
          if (last) K.rule(M, { type: 'pointOnCircle', p: q, e: last.id });
          last = f;
        }
      },
      find: (M) => H.circles(M).some((e) => H.petals(M, e) >= 6),
    },
    {
      id: 'shortest',
      title: 'הדרך הקצרה',
      text: 'הדרך הקצרה ביותר שנוגעת בקו בדרך פוגעת בו ויוצאת ממנו באותה זווית.',
      more: 'קרן אור שפוגעת במראה וכדור שפוגע בדופן של שולחן ביליארד מתנהגים בדיוק ככה.',
      hint: 'מחכה במפעל המכונות: המרוץ אל המדורה.',
      from: 'path',
      view: [50, 24, 105],
      build(M) {
        const A = K.pt(M, 10, 50), B = K.pt(M, 90, 30), P = K.pt(M, 60, 0), a = K.pt(M, 0, 0), b = K.pt(M, 100, 0);
        K.pin(M, a, b, A, B);
        const l = M.addLine(a, b);
        K.rule(M, { type: 'pointOnLine', p: P, l: l.id });
        M.addLine(A, P);
        M.addLine(P, B);
      },
    },
    {
      id: 'ellipse',
      title: 'הסולם והאליפסה',
      text: 'נקודה על סולם שמחליק לאורך קיר מציירת אליפסה. רק נקודת האמצע מציירת מעגל.',
      more: 'גם כוכבי הלכת נעים סביב השמש במסלולים בצורת אליפסה.',
      hint: 'מחכה במפעל המכונות: הסולם אוסף כוכבים.',
      from: 'ellipse',
      view: [44, 44, 115],
      build(M) {
        const k = K.ladder(M, 90, 55), q = G.lerp(M.pt(k.Q), M.pt(k.P), 0.3), T = K.pt(M, q.x, q.y, { standalone: true, trace: true });
        K.rule(M, { type: 'pointOnLine', p: T, l: k.l });
        K.rule(M, { type: 'dim', kind: 'dist', a: T, b: k.Q, driving: true, value: 27, off: { x: 0, y: 0 } });
      },
    },
    {
      id: 'straight',
      title: 'קו ישר בלי סרגל',
      text: 'חיבור של שבעה מוטות שרק מסתובבים יכול לצייר קו ישר מושלם.',
      more: 'המנגנון נקרא על שם פוסלייה, הקצין הצרפתי שמצא אותו ב־1864.',
      hint: 'מחכה במפעל המכונות: קו ישר בלי סרגל.',
      from: 'straight',
      view: [42, 4, 165],
      build(M) { K.straightLine(M, 40); },
    },
  ];

  /** the cards whose shapes are in this sketch, leaving out the ones already known */
  function detect(M, known) {
    return list.filter((c) => {
      if (!c.find || (known && known[c.id])) return false;
      try { return !!c.find(M); } catch (e) { return false; }
    });
  }

  MG.Cards = { list, detect, get: (id) => list.find((c) => c.id === id) || null };
})();
