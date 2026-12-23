/* מחוגה — questions and tasks for grade 10: circles, similarity and trigonometry */
(function () {
  'use strict';
  const MG = globalThis.MG, G = MG.G, K = MG.Kit, L = MG.Lessons, { E, B, polar: at, triple } = L;
  const cm = 'ס״מ', sq = 'סמ״ר';
  const deg = B.deg, n = B.n, near = B.near;

  const five = '5 יחידות', both = '4 ו־5 יחידות';
  const TENTH = 'אפשר לעגל לספרה אחת אחרי הנקודה.';
  const xy = (p) => ({ x: p[0], y: p[1] }), list = (p) => [p.x, p.y];
  const sin = (a) => Math.sin(a * G.DEG), cos = (a) => Math.cos(a * G.DEG), tan = (a) => Math.tan(a * G.DEG);

  /* ---------- figures ---------- */

  /** a circle with points on it, by their directions in degrees; o: the name of its centre, 'o' when the question doesn't speak of it */
  function ring(f, r, spots, o) {
    const c = o || 'O', P = { [c]: [0, 0] };
    for (const k in spots) P[k] = at(spots[k], r);
    return f.at(P).circle(c, r).on(Object.keys(spots).join(''));
  }
  /** the tangent QAP at the lowest point A of a circle with the radius r: its centre stays above A, so that it touches */
  const under = (f, r) => f.at({ Q: [-1.15 * r, -r], P: [1.15 * r, -r] }).row('QAP').hold('oP oQ AP AQ');
  /** the triangle ABC with D on AB and E on AC. by: [AD, DB, AE, EC]; t: the angle at A */
  function cut(f, [ad, db, ae, ec], t) {
    const u = -90 - t / 2 + 6, v = u + t;
    return f.at({ A: [0, 0], D: at(u, ad), B: at(u, ad + db), E: at(v, ae), C: at(v, ae + ec) }).row('ADB').row('AEC').lines('DE BC');
  }
  /** a right angle at C, and the height CD to the hypotenuse; AD = p, DB = q */
  const drop = (f, p, q) => f.at({ A: [0, 0], D: [p, 0], B: [p + q, 0], C: [p, Math.sqrt(p * q)] }).row('ADB').lines('AC BC CD').perp('AC BC').perp('AD CD');
  /** a right angle at C, the angle a at A, and AC = b */
  const right = (f, b, a, o) => { const m = (o && o.flip ? -1 : 1); return f.turned({ A: [0, 0], C: [m * b, 0], B: [m * b, b * tan(a)] }, o && o.turn).shape('ABC').perp('AC BC'); };
  /** where the chords AC and BD of a circle with the radius 1 meet: A at t, and the arcs AB = 2a, BC = s and CD = 2b */
  const cross = (t, a, b, s) => G.intersect(...[t, t + 2 * a + s, t + 2 * a, t + 2 * a + s + 2 * b].map((x) => xy(at(x, 1))));
  /** the centre of the circle through three points */
  function centre(A, B, C) {
    const [ax, ay] = A, [bx, by] = B, [cx, cy] = C, d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by)), s = (p) => p[0] * p[0] + p[1] * p[1];
    return [(s(A) * (by - cy) + s(B) * (cy - ay) + s(C) * (ay - by)) / d, (s(A) * (cx - bx) + s(B) * (ax - cx) + s(C) * (bx - ax)) / d];
  }
  /** a quadrilateral around a circle; p: how far each corner is from the points where its sides touch the circle */
  function around(p) {
    const sum = (x) => p.reduce((s, v) => s + Math.atan(v / x), 0); // has to be half a turn
    let a = 0.1, b = 100;
    for (let i = 0; i < 80; i++) { const m = (a + b) / 2; if (sum(m) > Math.PI) a = m; else b = m; }
    const r = (a + b) / 2;
    let t = 215;
    return { r, P: p.map((v, i) => { if (i) t += (Math.atan(p[i - 1] / r) + Math.atan(v / r)) / G.DEG; return at(t, Math.hypot(r, v)); }) };
  }

  /** pairs whose product is a square: [p, q, √(p·q)] */
  const SQUARES = [[1, 4], [2, 8], [4, 9], [3, 12], [1, 9], [4, 16], [9, 16], [5, 20], [9, 4], [8, 2], [16, 9], [6, 24], [16, 4], [12, 3]].map(([p, q]) => [p, q, Math.sqrt(p * q)]);
  /** a part of a whole, whose product with the whole is a square: [p, the rest, √(p·whole)] */
  const PARTS = [[4, 5], [9, 16], [16, 9], [3, 9], [2, 6], [8, 10], [9, 7], [5, 15], [4, 12], [12, 15], [6, 18], [1, 3], [18, 14]].map(([p, q]) => [p, q, Math.sqrt(p * (p + q))]);
  /** the sides of a triangle with the bisector AD: [AB, AC, BD, DC, the ratio of the two, the corner A]; no right angle at B or C, where AC or AB would hold nothing */
  function split(r) {
    return r.find(() => {
      const [p, q] = r.pick(RATIOS), x = r.int(2, 7), y = r.int(1, 6), ab = p * x, ac = q * x, bc = (p + q) * y, X = (ab * ab + bc * bc - ac * ac) / (2 * bc);
      return [ab, ac, p * y, q * y, [p, q], [X, Math.sqrt(Math.max(0, ab * ab - X * X))]];
    }, ([ab, ac, bd, dc, [p, q], [X]]) => { const bc = bd + dc; return Math.max(p, q) < 2 * Math.min(p, q) && bc < 0.86 * (ab + ac) && bc > 1.35 * Math.abs(ab - ac) && bc > 0.45 * (ab + ac) && Math.min(bd, dc) >= 2 && Math.max(ab, ac) <= 24 && Math.abs(X) > 0.04 * bc && Math.abs(X - bc) > 0.04 * bc; });
  }
  /** ratios for proportional segments */
  const RATIOS = [[2, 3], [3, 2], [3, 4], [4, 3], [3, 5], [5, 3], [1, 2], [2, 1], [5, 2], [2, 5]];

  L.grade('10', 'י׳', 'מעגל, פרופורציה ודמיון, וטריגונומטריה', [
    /* ---------- special points of a triangle ---------- */
    {
      id: 'centers',
      title: 'נקודות מיוחדות במשולש',
      when: five,
      about: 'מפגש התיכונים, חוצי הזוויות, הגבהים והאנכים האמצעיים',
      pic: 0,
      items: [
        {
          name: 'מפגש התיכונים',
          q(r) {
            const k = r.int(2, 9), back = r.yes(), w = 3 * k * r.pick([0.66, 0.74, 0.82]), A = at(r.int(68, 112), 3 * k);
            return {
              ask: back ? 'התיכונים AD ו־BE נפגשים בנקודה G. מה אורך הקטע AG?' : `התיכונים AD ו־BE נפגשים בנקודה G. האורך של AD הוא ${3 * k} ${cm}. מה אורך הקטע AG?`,
              fig(f) {
                f.at({ D: [0, 0], B: [-w, 0], C: [w, 0], A, E: [(A[0] + w) / 2, A[1] / 2], G: [A[0] / 3, A[1] / 3] }).row('BDC').row('AEC').row('AGD').row('BGE').lines('AB').eq('BD DC').eq('AE EC');
                if (back) f.give('GD'); else f.hold('AD');
                f.ask('AG');
              },
              answer: 2 * k, unit: cm,
              slips: back ? [
                [3 * k, 'זה האורך של כל התיכון AD. שאלנו רק על החלק AG.', 'AG GD'],
                [k / 2, 'הפוך: החלק שליד הקודקוד A הוא החלק הארוך.', 'AG GD'],
                [k, 'G היא לא האמצע של התיכון. היא מחלקת אותו ביחס 2:1.', 'AG GD'],
              ] : [
                [1.5 * k, 'G היא לא האמצע של התיכון. היא מחלקת אותו ביחס 2:1.', 'AG GD'],
                [k, 'זה האורך של GD, החלק הקצר. החלק שליד הקודקוד ארוך פי 2.', 'GD'],
                [6 * k, 'כפלתם ב־2. AG הוא חלק מהתיכון, ולכן הוא קצר ממנו.', 'AG GD'],
              ],
              checks: [
                ['מפגש התיכונים מחלק כל תיכון ביחס 2:1. איזה חלק ארוך יותר?', 'AG GD'],
                back ? E`2 · ${k} = ${2 * k}` : E`${3 * k} : 3 · 2 = ${2 * k}`,
              ],
              why: `G מחלקת את התיכון ביחס 2:1, והחלק הארוך נמצא ליד הקודקוד: ${back ? E`2 · ${k} = ${2 * k}` : E`${3 * k} : 3 · 2 = ${2 * k}`}.`,
            };
          },
        },
        {
          name: 'מפגש חוצי הזוויות',
          q(r) {
            const [a, b] = r.find(() => [r.int(40, 96, 2), r.int(36, 84)], ([x, y]) => { const z = 180 - x - y; return z >= 34 && Math.abs(z - y) > 5 && x !== 60; }), c = 180 - a - b, x = 90 + a / 2;
            return {
              ask: 'הקטעים BI ו־CI חוצים את הזוויות ABC ו־ACB. כמה מעלות יש בזווית BIC?',
              fig(f) { const u = tan(b / 2), v = tan(c / 2), p = (60 * v) / (u + v); f.asa('BCA', 60, b, c).at({ I: [p, p * u] }).shape('ABC').lines('BI CI').give('BAC').hold('ABI IBC ICB').ask('BIC'); },
              answer: x, unit: '°',
              slips: [
                [180 - a, 'זה הסכום של הזוויות ABC ו־ACB. במשולש BIC נמצא רק חצי מכל אחת.', 'BI CI'],
                [90 - a / 2, 'זה הסכום של הזוויות IBC ו־ICB. הזווית BIC משלימה אותו ל־180°.', 'BI CI'],
                [2 * a, 'זה נכון כשהנקודה היא מרכז המעגל שעובר דרך הקודקודים. כאן I הוא מפגש חוצי הזוויות.', 'BI CI'],
              ],
              checks: [
                ['מה הסכום של הזוויות ABC ו־ACB? השתמשו במשולש ABC.', 'AB AC'],
                [`${E`180 − ${a} = ${180 - a}`}, ובמשולש BIC נמצא חצי מהסכום: ${E`${180 - a} : 2 = ${90 - a / 2}`}.`, 'BI CI'],
                E`180 − ${90 - a / 2} = ${x}`,
              ],
              why: `במשולש BIC נמצא חצי מכל זווית בסיס: ${E`180 − (180 − ${a}) : 2 = ${x}`}.`,
            };
          },
        },
        {
          name: 'רדיוס המעגל החוסם',
          q(r) {
            const [a, b, c] = r.pick([[6, 8, 10], [8, 6, 10], [10, 24, 26], [12, 16, 20], [16, 12, 20], [5, 12, 13], [9, 12, 15], [12, 9, 15], [8, 15, 17], [18, 24, 30]]), x = c / 2;
            return {
              ask: 'O הוא מרכז המעגל שעובר דרך הקודקודים של המשולש ABC, והזווית ACB ישרה. מה הרדיוס של המעגל?',
              fig: (f) => ring(f, x, { A: 180, B: 0, C: (2 * Math.atan2(a, b)) / G.DEG }).lines('AB BC CA').perp('AC BC').give('AC BC').ask('r', { side: -60 }),
              answer: x, unit: cm,
              slips: [
                [c, 'זה הקוטר AB. הרדיוס הוא חצי ממנו.', 'AB'],
                [(a + b) / 2, 'חיברתם את הניצבים וחילקתם ב־2. קודם מוצאים את היתר, בעזרת פיתגורס.', 'AC BC'],
                [c * c, 'זה הריבוע של היתר. נשאר להוציא שורש, ואז לחלק ב־2.', 'AB'],
              ],
              checks: [
                ['הזווית ACB ישרה, והיא נשענת על AB. מה זה אומר על AB?', 'AB'],
                `AB הוא קוטר: ${E`${a}² + ${b}² = ${c * c} = ${c}²`}.`,
                E`${c} : 2 = ${x}`,
              ],
              why: `במשולש ישר זווית מרכז המעגל החוסם הוא אמצע היתר: ${E`${c} : 2 = ${x}`}.`,
            };
          },
        },
        {
          name: 'רדיוס המעגל החסום',
          q(r) {
            const [a, b, c] = r.pick([[6, 8, 10], [8, 6, 10], [5, 12, 13], [9, 12, 15], [12, 9, 15], [8, 15, 17], [12, 16, 20], [16, 12, 20], [15, 20, 25], [20, 21, 29], [3, 4, 5]]), x = (a + b - c) / 2;
            return {
              ask: 'המעגל נוגע בשלוש הצלעות של המשולש ABC, והזווית ACB ישרה. מה הרדיוס של המעגל?',
              fig: (f) => f.at({ C: [0, 0], B: [a, 0], A: [0, b], O: [x, x] }).circle('O', x).shape('ABC').touch('AB BC CA', true).perp('AC BC').give('AC BC').ask('r', { side: 45 }),
              answer: x, unit: cm,
              slips: [
                [2 * x, 'זה הקוטר של המעגל. מחלקים ב־2.', 'c'],
                [c / 2, 'זה הרדיוס של המעגל שעובר דרך הקודקודים. כאן המעגל נמצא בתוך המשולש.', 'c'],
                [c, 'זה אורך היתר. עכשיו מחסרים אותו מסכום הניצבים.', 'AB'],
              ],
              checks: [
                [`מצאו קודם את היתר: ${E`${a}² + ${b}² = ${c}²`}.`, 'AC BC'],
                ['שני הקטעים מ־C עד לנקודות ההשקה שווים לרדיוס. מה שנשאר מכל ניצב מופיע גם על היתר.', 'AC BC AB'],
                `לכן ${E`${a} + ${b} − ${c} = ${2 * x}`} הוא פעמיים הרדיוס, והרדיוס הוא ${E`${2 * x} : 2 = ${x}`}.`,
              ],
              why: `על היתר נמצא מה שנשאר משני הניצבים: ${E`(${a} − r) + (${b} − r) = ${c}`}, ולכן ${E`r = ${x}`}.`,
            };
          },
        },
        {
          name: 'שישה משולשים',
          q(r) {
            const s = r.int(2, 12), back = r.yes();
            return {
              ask: `שלושת התיכונים של המשולש ABC נפגשים בנקודה G. השטח של המשולש ${back ? 'ABC' : 'BGD'} הוא ${back ? 6 * s : s} ${sq}. מה השטח של המשולש ${back ? 'BGC' : 'ABC'}?`,
              fig(f) {
                const A = r.pick([[22, 48], [34, 50], [40, 46]]), B2 = [0, 0], C = [62, 0], m = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
                f.at({ A, B: B2, C, D: m(B2, C), E: m(A, C), F: m(A, B2), G: [(A[0] + 62) / 3, A[1] / 3] }).row('BDC').row('AEC').row('AFB').row('AGD').row('BGE').row('CGF').eq('BD DC', true).eq('AE EC', true).eq('AF FB', true);
              },
              answer: back ? 2 * s : 6 * s, unit: sq,
              slips: back ? [
                [s, 'זה השטח של משולש קטן אחד. המשולש BGC מורכב משניים.', 'BG GD CG'],
                [3 * s, 'זה חצי מהמשולש, למשל השטח של ABD. המשולש BGC קטן יותר.', 'AG GD'],
              ] : [
                [3 * s, 'זה השטח של המשולש ABD, חצי מהמשולש ABC.', 'AG GD'],
                [2 * s, 'זה השטח של המשולש BGC. במשולש ABC יש יותר חלקים.', 'BG CG'],
                [4 * s, 'ספרו שוב: לכמה משולשים קטנים מחלקים שלושת התיכונים?', 'AG GD BG GE CG GF'],
              ],
              checks: [
                ['שלושת התיכונים מחלקים את המשולש למשולשים קטנים ששווים בשטח. כמה יש?', 'AG GD BG GE CG GF'],
                back ? E`${6 * s} : 6 · 2 = ${2 * s}` : E`6 · ${s} = ${6 * s}`,
              ],
              why: `שלושת התיכונים מחלקים את המשולש לשישה חלקים שווים בשטח: ${back ? E`${6 * s} : 6 · 2 = ${2 * s}` : E`6 · ${s} = ${6 * s}`}.`,
            };
          },
        },
        {
          name: 'מפגש הגבהים',
          q(r) {
            const [a, b] = r.find(() => [r.int(54, 78), r.int(46, 68)], ([x, y]) => { const z = 180 - x - y; return z >= 46 && z <= 68 && Math.abs(y - z) > 4 && x !== 60; }), c = 180 - a - b;
            return {
              ask: 'הגבהים BE ו־CF נפגשים בנקודה H. כמה מעלות יש בזווית BHC?',
              fig(f) {
                f.asa('BCA', 60, b, c);
                const A = f.p('A'), P = f.p('B'), C = f.p('C'), e = G.project(P, A, C), h = G.project(C, A, P), H = G.intersect(P, e, C, h);
                f.at({ E: list(e), F: list(h), H: list(H) }).row('AFB').row('AEC').row('BHE').row('CHF').lines('BC').perp('HE EC').perp('HF FB').give('BAC').ask('BHC');
              },
              answer: 180 - a, unit: '°',
              slips: [
                [90 + a / 2, 'זה נכון כשהקטעים חוצים את הזוויות. כאן הם גבהים.', 'BH CH'],
                [90 - a, 'זו הזווית ABE. שאלנו על הזווית שליד H.', 'BH HE'],
                [a, 'הזווית ששווה ל־BAC היא BHF. שאלנו על BHC.', 'BH FH'],
              ],
              checks: [
                ['במרובע AFHE יש שתי זוויות ישרות. מה הסכום של שתי האחרות?', 'AF FH HE AE'],
                ['הזוויות FHE ו־BHC קודקודיות, ולכן הן שוות.', 'BH HE CH HF'],
                E`360 − 90 − 90 − ${a} = ${180 - a}`,
              ],
              why: `במרובע AFHE: ${E`360 − 90 − 90 − ${a} = ${180 - a}`}, והזווית BHC קודקודית ל־FHE.`,
            };
          },
        },
        {
          name: 'איזה מפגש הוא המרכז',
          q(r) {
            const out = r.yes(), t = r.int(-14, 14);
            const say = {
              a: 'נקודה על אנך אמצעי נמצאת במרחק שווה משני הקודקודים. המרכז של המעגל הזה צריך להיות במרחק שווה מהצלעות.',
              b: 'נקודה על חוצה זווית נמצאת במרחק שווה משתי הצלעות. המרכז של המעגל הזה צריך להיות במרחק שווה מהקודקודים.',
              m: 'מפגש התיכונים מחלק כל תיכון ביחס 2:1. המרחקים ממנו לקודקודים או לצלעות לא חייבים להיות שווים.',
              h: 'המרחקים ממפגש הגבהים לקודקודים או לצלעות לא חייבים להיות שווים.',
            };
            return {
              ask: out ? 'O הוא מרכז המעגל שעובר דרך שלושת הקודקודים. איזה מפגש זה?' : 'O הוא מרכז המעגל שנוגע בשלוש הצלעות. איזה מפגש זה?',
              fig(f) {
                if (out) { ring(f, 40, { A: 98 + t, B: 212, C: -28 }).shape('ABC'); return; }
                f.asa('BCA', 60, 58 + t, 60 - t / 2);
                const [b, c] = [58 + t, 60 - t / 2], x = (60 * tan(c / 2)) / (tan(b / 2) + tan(c / 2)), y = x * tan(b / 2);
                f.at({ O: [x, y] }).circle('O', y).shape('ABC').touch('AB BC CA', true);
              },
              options: [
                out ? ['מפגש האנכים האמצעיים'] : ['מפגש האנכים האמצעיים', say.a, 'AB BC CA'],
                out ? ['מפגש חוצי הזוויות', say.b, 'A B C'] : ['מפגש חוצי הזוויות'],
                ['מפגש התיכונים', say.m, 'A B C'],
                ['מפגש הגבהים', say.h, 'A B C'],
              ],
              checks: [[out ? 'המרכז נמצא במרחק שווה מ־A, מ־B ומ־C. איפה נמצאות הנקודות שהמרחקים שלהן מ־A ומ־B שווים?' : 'המרכז נמצא במרחק שווה משלוש הצלעות. איפה נמצאות הנקודות שהמרחקים שלהן מ־AB ומ־AC שווים?', out ? 'A B C' : 'AB BC CA']],
              why: out ? 'כל נקודה על אנך אמצעי נמצאת במרחק שווה משני קודקודים, ולכן המפגש נמצא במרחק שווה משלושתם.' : 'כל נקודה על חוצה זווית נמצאת במרחק שווה משתי צלעות, ולכן המפגש נמצא במרחק שווה משלושתן.',
            };
          },
        },
        {
          name: 'משימה: מעגל דרך שלושה קודקודים',
          q(r) {
            const P = r.pick([{ A: [14, 44], B: [0, 0], C: [56, 6] }, { A: [36, 48], B: [2, 8], C: [58, 0] }, { A: [8, 40], B: [16, 0], C: [60, 22] }, { A: [30, 52], B: [0, 14], C: [50, 4] }]), O = centre(P.A, P.B, P.C), R = G.dist(xy(O), xy(P.A));
            return {
              ask: 'ציירו את המעגל שעובר דרך שלושת הקודקודים של המשולש ABC.',
              tool: 'circle',
              view: [O[0], O[1], 2.7 * R],
              fig: (f) => f.at(P).shape('ABC').fix('ABC'),
              test(M, id) {
                const far = (e, k) => G.dist(M.pt(e.c), M.pt(id[k])), on = (e, k) => near(far(e, k), e.r, 0.004 * R);
                const e = B.H.best(B.circles(M), (c) => [...'ABC'].filter((k) => on(c, k)).length - 0.001 * [...'ABC'].reduce((s, k) => s + Math.abs(far(c, k) - c.r) / R, 0));
                return [
                  ['מעגל', !!e, 'בכלי «מעגל» לוחצים איפה שלדעתכם נמצא המרכז, ואז על אחד הקודקודים.'],
                  ...[...'ABC'].map((k) => [`הוא עובר דרך ${k}`, !!e && on(e, k), () => `המרחק מהמרכז שלכם ל־${k} הוא ${n(far(e, k))}, והרדיוס הוא ${n(e.r)}. הם צריכים להיות שווים. בוחרים את ${k} ואת המעגל ולוחצים «על המעגל».`, k]),
                ];
              },
              solve(M) { M.addCircle(K.pt(M, O[0], O[1]), R); },
              checks: [['המרכז נמצא במרחק שווה משלושת הקודקודים. איפה נמצאות הנקודות שהמרחקים שלהן מ־A ומ־B שווים?', 'A B C']],
              why: 'המרכז שיצא הוא המפגש של שלושת האנכים האמצעיים של הצלעות.',
            };
          },
        },
      ],
    },

    /* ---------- angles and chords ---------- */
    {
      id: 'chords',
      title: 'זוויות ומיתרים במעגל',
      when: five,
      about: 'זווית מרכזית והיקפית, זווית שנשענת על קוטר, ומרובע חסום',
      pic: 0,
      items: [
        {
          name: 'זווית מרכזית וזווית היקפית',
          q(r) {
            const a = r.int(28, 68), off = r.int(-26, 26), back = r.yes();
            return {
              ask: back ? 'O הוא מרכז המעגל. כמה מעלות יש בזווית ההיקפית ACB?' : 'O הוא מרכז המעגל. כמה מעלות יש בזווית המרכזית AOB?',
              fig(f) { ring(f, 40, { A: -90 - a, B: -90 + a, C: 90 + off }).lines('AO BO AC BC'); if (back) f.give('AOB').ask('ACB'); else f.give('ACB').ask('AOB'); },
              answer: back ? a : 2 * a, unit: '°',
              slips: back ? [
                [2 * a, 'הזוויות לא שוות. שתיהן נשענות על הקשת AB, והמרכזית גדולה פי 2.', 'AO BO'],
                [4 * a, 'הפוך: הזווית ההיקפית היא הקטנה מבין השתיים.', 'AC BC'],
                [180 - 2 * a, 'הזוויות האלה לא משלימות זו את זו. שתיהן נשענות על אותה קשת AB.', 'AO BO AC BC'],
              ] : [
                [a, 'הזוויות לא שוות. שתיהן נשענות על הקשת AB, והמרכזית גדולה פי 2.', 'AC BC'],
                [a / 2, 'הפוך: הזווית המרכזית היא הגדולה מבין השתיים.', 'AO BO'],
                [180 - a, 'הזוויות האלה לא משלימות זו את זו. שתיהן נשענות על אותה קשת AB.', 'AO BO AC BC'],
              ],
              checks: [
                ['שתי הזוויות נשענות על אותה קשת AB. מה הקשר בין זווית מרכזית לזווית היקפית?', 'AO BO AC BC'],
                back ? E`${2 * a} : 2 = ${a}` : E`2 · ${a} = ${2 * a}`,
              ],
              why: `זווית מרכזית גדולה פי 2 מזווית היקפית שנשענת על אותה קשת: ${back ? E`${2 * a} : 2 = ${a}` : E`2 · ${a} = ${2 * a}`}.`,
            };
          },
        },
        {
          name: 'שני מיתרים שנחתכים',
          q(r) {
            const [a, b, s, t] = r.find(() => [r.int(26, 50), r.int(24, 48), r.int(60, 110), r.int(196, 214)], ([x, y, z, w]) => x !== y && Math.abs(x + y - 90) > 4 && 360 - 2 * x - 2 * y - z >= 60 && G.len(cross(w, x, y, z)) > 0.24);
            return {
              ask: 'המיתרים AC ו־BD נחתכים בנקודה E. כמה מעלות יש בזווית AEB?',
              fig(f) {
                ring(f, 40, { A: t, B: t + 2 * a, C: t + 2 * a + s, D: t + 2 * a + s + 2 * b }, 'o').at({ E: list(G.mul(cross(t, a, b, s), 40)) }).row('AEC').row('BED').lines('AD BC').give('ACB DAC').ask('AEB');
              },
              answer: a + b, unit: '°',
              slips: [
                [180 - a - b, 'זו הזווית AED, שצמודה לזווית AEB.', 'AE ED'],
                [a, 'הזווית ששווה ל־ACB היא ADB: שתיהן היקפיות ונשענות על הקשת AB. הקודקוד E לא נמצא על המעגל.', 'AD ED'],
                [2 * a, 'כך מוצאים זווית מרכזית. הנקודה E היא לא מרכז המעגל.', 'AE BE'],
              ],
              checks: [
                [`הזוויות ACB ו־ADB נשענות על אותה קשת AB, ולכן גם ADB היא ${a}°.`, 'AD ED BE'],
                ['הזווית AEB היא זווית חיצונית למשולש AED. לאיזה סכום היא שווה?', 'AE ED AD'],
                E`${a} + ${b} = ${a + b}`,
              ],
              why: `ADB שווה ל־ACB, והזווית AEB חיצונית למשולש AED: ${E`${a} + ${b} = ${a + b}`}.`,
            };
          },
        },
        {
          name: 'זווית שנשענת על קוטר',
          q(r) {
            const [a, d] = r.find(() => [r.int(24, 62), r.int(62, 118)], ([x, y]) => Math.abs(x - 45) > 3 && Math.abs(2 * x + y - 180) > 24);
            return {
              ask: 'AB הוא קוטר של המעגל. כמה מעלות יש בזווית ADC?',
              fig: (f) => ring(f, 40, { A: 180, B: 0, C: 2 * a, D: -d }).row('AOB').lines('AC BC AD DC').give('BAC').ask('ADC'),
              answer: 90 - a, unit: '°',
              slips: [
                [a, 'הזווית BAC נשענת על הקשת BC, והזווית ADC נשענת על הקשת AC. אלה קשתות שונות.', 'AD DC'],
                [180 - 2 * a, 'זו הזווית המרכזית שנשענת על הקשת AC. הזווית ההיקפית היא חצי ממנה.', 'AD DC'],
                [180 - a, 'במשולש ABC יש גם זווית ישרה, ליד C. גם אותה צריך להוריד.', 'AC BC'],
              ],
              checks: [
                ['הזווית ACB נשענת על הקוטר AB. כמה מעלות יש בה?', 'AC BC'],
                [`במשולש ABC: ${E`ABC = 180 − 90 − ${a} = ${90 - a}`}.`, 'BC'],
                [`הזוויות ABC ו־ADC נשענות על אותה קשת AC, ולכן ${E`ADC = ABC = ${90 - a}`}.`, 'BC AD DC'],
              ],
              why: `ACB ישרה כי AB קוטר, ו־ADC שווה ל־ABC: ${E`180 − 90 − ${a} = ${90 - a}`}.`,
            };
          },
        },
        {
          name: 'מרחק של מיתר מהמרכז',
          q(r) {
            const [a, b, c] = triple(r, 26), back = r.yes(), h = Math.atan2(a, b) / G.DEG;
            return {
              ask: back ? 'O הוא מרכז המעגל, ו־OM מאונך למיתר AB. מה אורך המיתר?' : `O הוא מרכז המעגל, ו־OM מאונך למיתר AB. האורך של AB הוא ${2 * a} ${cm}. מה אורך הקטע OM?`,
              fig(f) { ring(f, c, { A: -90 - h, B: -90 + h }).at({ M: [0, -b] }).row('AMB').lines('AO OM').perp('AM OM').give('AO'); if (back) f.give('OM').ask('AB', { side: -1 }); else f.hold('AB').ask('OM'); },
              answer: back ? 2 * a : b, unit: cm,
              slips: back ? [
                [a, 'זה האורך של AM, חצי מהמיתר.', 'AM MB'],
                [a * a, 'זה הריבוע של AM. נשאר להוציא שורש, ואז לכפול ב־2.', 'AM'],
                [2 * (c - b), 'חיסרתם את האורכים עצמם. מחסרים את הריבועים שלהם, ואז מוציאים שורש.', 'AO OM'],
              ] : [
                [(v) => c * c > 4 * a * a && Math.abs(v - Math.sqrt(c * c - 4 * a * a)) < 0.06, 'השתמשתם בכל המיתר. האנך מהמרכז חוצה אותו, ולכן הניצב הוא רק AM.', 'AM MB'],
                [c - a, 'חיסרתם את האורכים עצמם. מחסרים את הריבועים שלהם, ואז מוציאים שורש.', 'AO AM'],
                [b * b, 'זה הריבוע של OM. נשאר להוציא שורש.', 'OM'],
              ],
              checks: [
                ['אנך מהמרכז למיתר חוצה את המיתר. מה ידוע במשולש AMO?', 'AM MB OM AO'],
                back ? E`${c}² − ${b}² = ${a * a} = ${a}²` : `${E`AM = ${2 * a} : 2 = ${a}`}, והיתר הוא הרדיוס, ${c}.`,
                back ? E`AB = 2 · ${a} = ${2 * a}` : E`${c}² − ${a}² = ${b * b} = ${b}²`,
              ],
              why: back ? `${E`AM² = ${c}² − ${b}² = ${a}²`}, והאנך מהמרכז חוצה את המיתר: ${E`2 · ${a} = ${2 * a}`}.` : `האנך מהמרכז חוצה את המיתר: ${E`${c}² − ${a}² = ${b * b} = ${b}²`}.`,
            };
          },
        },
        {
          name: 'מרובע חסום במעגל',
          q(r) {
            const [a, b, x] = r.find(() => [r.int(62, 116), r.int(62, 116), r.int(54, 110)], ([p, q, y]) => Math.abs(p - q) > 6 && Math.abs(p - 90) > 5 && Math.abs(p + q - 180) > 6 && 2 * p - y >= 54 && 2 * q - y >= 54 && 360 - 2 * p - 2 * q + y >= 54), t = 200;
            return {
              ask: 'הקודקודים של המרובע ABCD נמצאים על המעגל. כמה מעלות יש בזווית BCD?',
              fig(f) { const ab = 360 - 2 * a - 2 * b + x, bc = 2 * a - x; ring(f, 40, { A: t, B: t + ab, C: t + ab + bc, D: t + ab + bc + x }, 'o').shape('ABCD').give('DAB ABC').ask('BCD'); },
              answer: 180 - a, unit: '°',
              slips: [
                [180 - b, 'זו הזווית ADC, שנמצאת מול ABC. מול BCD נמצאת הזווית DAB.', 'AD CD'],
                [a, 'זוויות נגדיות שוות במקבילית. במרובע חסום במעגל הן משלימות זו את זו ל־180°.', 'AB AD BC CD'],
                [360 - a - b, 'זה הסכום של שתי הזוויות הנותרות, BCD ו־ADC.', 'BC CD AD'],
              ],
              checks: [
                ['במרובע חסום במעגל זוויות נגדיות משלימות ל־180°. מי נמצאת מול BCD?', 'BC CD AB AD'],
                E`180 − ${a} = ${180 - a}`,
              ],
              why: `הזוויות DAB ו־BCD נגדיות במרובע חסום: ${E`180 − ${a} = ${180 - a}`}.`,
            };
          },
        },
        {
          name: 'קוטר ומרובע חסום',
          q(r) {
            const a = r.int(20, 48), k = r.pick([0.4, 0.5, 0.6]);
            return {
              ask: 'AB הוא קוטר של המעגל, והמרובע ABCD חסום בו. כמה מעלות יש בזווית ADC?',
              fig: (f) => ring(f, 40, { A: 180, B: 0, C: 2 * a, D: 2 * a + (180 - 2 * a) * k }).row('AOB').lines('BC CD AD AC').give('BAC').ask('ADC'),
              answer: 90 + a, unit: '°',
              slips: [
                [90 - a, 'זו הזווית ABC. הזווית ADC נמצאת מולה, ולכן הן משלימות ל־180°.', 'BC'],
                [180 - a, 'מול ADC נמצאת הזווית ABC, ולא BAC.', 'BC AC'],
                [90, 'הזווית הישרה היא ACB, כי היא נשענת על הקוטר. הזווית ADC לא נשענת עליו.', 'AC BC'],
              ],
              checks: [
                [`הזווית ACB נשענת על קוטר, ולכן היא ישרה: ${E`ABC = 90 − ${a} = ${90 - a}`}.`, 'AC BC'],
                ['במרובע החסום ABCD הזוויות ABC ו־ADC נגדיות. מה הסכום שלהן?', 'BC CD AD'],
                E`180 − ${90 - a} = ${90 + a}`,
              ],
              why: `ABC היא ${90 - a}°, ו־ADC משלימה אותה ל־180°: ${E`180 − ${90 - a} = ${90 + a}`}.`,
            };
          },
        },
        {
          name: 'זווית ליד הרדיוס',
          q(r) {
            const a = r.find(() => r.int(20, 52), (x) => x !== 30 && x !== 45), off = r.int(-24, 24);
            return {
              ask: 'O הוא מרכז המעגל. כמה מעלות יש בזווית ACB?',
              fig: (f) => ring(f, 40, { A: a - 180, B: -a, C: 90 + off }).lines('AO BO AB AC BC').give('OAB').ask('ACB'),
              answer: 90 - a, unit: '°',
              slips: [
                [180 - 2 * a, 'זו הזווית המרכזית AOB. הזווית ההיקפית ACB היא חצי ממנה.', 'AO BO'],
                [a, 'הזווית ששווה ל־OAB היא OBA, כי AO ו־BO הם רדיוסים.', 'AO BO'],
                [180 - a, 'במשולש AOB יש שתי זוויות של אותו גודל, ולכן מורידים מ־180° את שתיהן.', 'AO BO'],
              ],
              checks: [
                ['AO ו־BO הם רדיוסים. איזה סוג של משולש הוא AOB?', 'AO BO'],
                [`הזווית המרכזית: ${E`AOB = 180 − 2 · ${a} = ${180 - 2 * a}`}.`, 'AO BO'],
                [E`${180 - 2 * a} : 2 = ${90 - a}`, 'AC BC'],
              ],
              why: `AOB היא ${E`180 − 2 · ${a} = ${180 - 2 * a}`} מעלות, וההיקפית היא חצי ממנה: ${90 - a}°.`,
            };
          },
        },
        {
          name: 'משימה: משולש ישר זווית במעגל',
          q(r) {
            const R = r.int(30, 46);
            return {
              ask: 'ציירו משולש ישר זווית, שכל הקודקודים שלו על המעגל.',
              tool: 'polygon',
              view: [0, 0, 3.1 * R],
              fig: (f) => f.at({ O: [0, 0] }).circle('O', R).hold('r').fix('O'),
              test(M, id) {
                const o = M.pt(id.O), e = M.ent(id.c), on = (p) => p.P.filter((q) => near(G.dist(q, o), e.r, 0.006 * e.r)).length, right = (p) => p.angles.some((x) => near(x, 90, 0.05));
                const p = B.best(M, 3, (x) => on(x) + (right(x) ? 1 : 0));
                return [
                  ['משולש סגור', !!p, B.open3],
                  ['שלושת הקודקודים על המעגל', !!p && on(p) === 3, () => `${on(p) === 0 ? 'אף קודקוד לא נמצא' : on(p) === 1 ? 'רק קודקוד אחד נמצא' : 'רק שני קודקודים נמצאים'} על המעגל. בוחרים קודקוד ואת המעגל ולוחצים «על המעגל».`],
                  ['זווית ישרה', !!p && right(p), () => `הזוויות שלכם: ${B.list(p.angles, deg)}. איזו צלע צריכה לעבור דרך המרכז O?`, 'O'],
                ];
              },
              solve(M, id) { const f = new L.Fig(M), P = [180, 0, 70].map((t) => K.pt(M, ...at(t, R))); 'ABC'.split('').forEach((k, i) => { f.id[k] = P[i]; }); f.shape('ABC'); f.id.c = id.c; f.on('ABC'); f.id.O = id.O; },
              checks: [['זווית היקפית היא חצי מהזווית המרכזית. מה צריכה להיות הזווית המרכזית, כדי שההיקפית תהיה ישרה?', 'O c']],
              why: 'היתר הוא קוטר של המעגל. גררו את הקודקוד של הזווית הישרה לאורך המעגל ובדקו אם היא משתנה.',
            };
          },
        },
      ],
    },

    /* ---------- tangents ---------- */
    {
      id: 'tangent10',
      title: 'משיק למעגל',
      when: five,
      about: 'משיק ורדיוס, שני משיקים מנקודה אחת, משיק ומיתר, ומרובע שחוסם מעגל',
      pic: 3,
      items: [
        {
          name: 'משיק ורדיוס',
          q(r) {
            const a = r.find(() => r.int(30, 62), (x) => x !== 45), t = r.int(70, 96);
            return {
              ask: 'הישר PA משיק למעגל בנקודה A, ו־O הוא מרכז המעגל. כמה מעלות יש בזווית APO?',
              fig: (f) => ring(f, 34, { A: t }).at({ P: at(t - a, 34 / cos(a)) }).bare().lines('AO AP OP').perp('AO AP', true).give('AOP').ask('APO'),
              answer: 90 - a, unit: '°',
              slips: [
                [180 - a, 'שכחתם את הזווית OAP, שבין הרדיוס למשיק. כמה מעלות יש בה?', 'AO AP'],
                [a, 'זה נכון רק אם OA ו־PA שווים. מצאו את הזווית מתוך סכום הזוויות במשולש.', 'AO AP'],
                [90, 'הזווית הישרה היא OAP, בין הרדיוס למשיק.', 'AO AP'],
              ],
              checks: [
                ['מה הזווית בין משיק לרדיוס שמגיע לנקודת ההשקה?', 'AO AP'],
                E`180 − 90 − ${a} = ${90 - a}`,
              ],
              why: `המשיק מאונך לרדיוס בנקודת ההשקה: ${E`180 − 90 − ${a} = ${90 - a}`}.`,
            };
          },
        },
        {
          name: 'אורך של משיק',
          q(r) {
            const [a, b, c] = r.find(() => triple(r, 29), ([x, y]) => x < 1.6 * y && y < 2.6 * x), t = r.int(74, 96);
            return {
              ask: 'הישר PA משיק למעגל בנקודה A. מה אורך הקטע PA?',
              fig: (f) => ring(f, a, { A: t }).at({ P: at(t - Math.atan2(b, a) / G.DEG, c) }).bare().lines('AO AP OP').perp('AO AP', true).give('AO OP').ask('AP'),
              answer: b, unit: cm,
              slips: [
                [c - a, 'זה המרחק מ־P לנקודה הקרובה ביותר על המעגל. המשולש OAP ישר זווית, ולכן משתמשים בפיתגורס.', 'OP'],
                [b * b, 'זה הריבוע של PA. נשאר להוציא שורש.', 'AP'],
                [(v) => Math.abs(v - Math.sqrt(c * c + a * a)) < 0.06, 'חיברתם את הריבועים. OP נמצא מול הזווית הישרה, ולכן הוא היתר ומחסרים.', 'OP'],
              ],
              checks: [
                ['המשיק מאונך לרדיוס. איזו צלע היא היתר במשולש OAP?', 'AO AP OP'],
                E`${c}² − ${a}² = ${b * b} = ${b}²`,
              ],
              why: `הזווית OAP ישרה: ${E`${c}² − ${a}² = ${b * b} = ${b}²`}.`,
            };
          },
        },
        {
          name: 'שני משיקים מנקודה אחת',
          q(r) {
            const a = r.find(() => r.int(44, 96, 2), (x) => x !== 90 && x !== 60), h = a / 2;
            return {
              ask: 'הישרים PA ו־PB משיקים למעגל בנקודות A ו־B. כמה מעלות יש בזווית AOB?',
              fig: (f) => ring(f, 30, { A: 90 - h, B: h - 90 }).at({ P: [30 / sin(h), 0] }).bare().lines('AO BO AP BP').perp('AO AP', true).perp('BO BP', true).give('APB').ask('AOB'),
              answer: 180 - a, unit: '°',
              slips: [
                [90 - h, 'זו רק חצי מהזווית: הזווית AOP.', 'AO BO'],
                [a, 'במרובע AOBP הזוויות האלה לא שוות. מצאו את שתי הזוויות הישרות שלו.', 'AO AP BO BP'],
                [360 - a, 'שכחתם להוריד את שתי הזוויות שבין הרדיוסים למשיקים.', 'AO AP BO BP'],
              ],
              checks: [
                ['במרובע AOBP יש שתי זוויות ישרות. איפה?', 'AO AP BO BP'],
                E`360 − 90 − 90 − ${a} = ${180 - a}`,
              ],
              why: `הרדיוסים מאונכים למשיקים, ובמרובע AOBP: ${E`360 − 90 − 90 − ${a} = ${180 - a}`}.`,
            };
          },
        },
        {
          name: 'המיתר בין שני המשיקים',
          q(r) {
            const a = r.find(() => r.int(44, 96, 2), (x) => x !== 90 && x !== 60), h = a / 2;
            return {
              ask: 'הישרים PA ו־PB משיקים למעגל בנקודות A ו־B. כמה מעלות יש בזווית PAB?',
              fig: (f) => ring(f, 30, { A: 90 - h, B: h - 90 }).at({ P: [30 / sin(h), 0] }).bare().lines('AO BO AP BP AB').perp('AO AP', true).perp('BO BP', true).give('APB').ask('PAB'),
              answer: 90 - h, unit: '°',
              slips: [
                [180 - a, 'זה הסכום של שתי הזוויות PAB ו־PBA. הן שוות, ולכן מחלקים ב־2.', 'AP BP'],
                [90, 'הזווית הישרה היא OAP, בין הרדיוס למשיק. המיתר AB מחלק אותה.', 'AO AP'],
                [h, 'זו הזווית OAB. שאלנו על החלק השני של הזווית OAP.', 'AO AB'],
              ],
              checks: [
                ['שני משיקים מאותה נקודה שווים. איזה סוג של משולש הוא PAB?', 'AP BP'],
                E`(180 − ${a}) : 2 = ${90 - h}`,
              ],
              why: `PA ו־PB שווים, ולכן המשולש PAB שווה שוקיים: ${E`(180 − ${a}) : 2 = ${90 - h}`}.`,
            };
          },
        },
        {
          name: 'זווית בין משיק למיתר',
          q(r) {
            const c = r.find(() => r.int(38, 72), (x) => x !== 45 && x !== 60), k = r.pick([0.45, 0.52, 0.58]);
            return {
              ask: 'הישר PQ משיק למעגל בנקודה A. כמה מעלות יש בזווית BAP?',
              fig(f) { ring(f, 40, { A: -90, B: 2 * c - 90, C: 2 * c - 90 + (360 - 2 * c) * k }, 'o'); under(f, 40).lines('AB BC AC').give('ACB').ask('BAP'); },
              answer: c, unit: '°',
              slips: [
                [90 - c, 'זו הזווית בין המיתר AB לרדיוס שמגיע ל־A. שאלנו על הזווית בין המיתר למשיק.', 'AB'],
                [180 - c, 'זו הזווית BAQ, מהצד השני של המיתר.', 'AB AQ'],
                [2 * c, 'זו הזווית המרכזית שנשענת על הקשת AB. הזווית בין משיק למיתר היא חצי ממנה.', 'AB AP'],
              ],
              checks: [
                ['הזווית בין משיק למיתר שווה לזווית ההיקפית שנשענת על המיתר מצדו השני. איזו זווית נשענת על AB?', 'AB AC BC'],
                E`BAP = ACB = ${c}`,
              ],
              why: `הזווית בין המשיק למיתר AB שווה לזווית ההיקפית שנשענת על AB: ${c}°.`,
            };
          },
        },
        {
          name: 'משיק ומשולש חסום',
          q(r) {
            const [x, y] = r.find(() => [r.int(42, 72), r.int(42, 72)], ([p, q]) => Math.abs(p - q) > 4 && p + q < 134 && p + q > 98);
            return {
              ask: 'הישר PQ משיק למעגל בנקודה A. כמה מעלות יש בזווית BAC?',
              fig(f) { ring(f, 40, { A: -90, B: 2 * x - 90, C: -90 - 2 * y }, 'o'); under(f, 40).lines('AB BC AC').give('BAP ABC').ask('BAC'); },
              answer: 180 - x - y, unit: '°',
              slips: [
                [180 - x, 'זו הזווית BAQ. היא כוללת גם את הזווית שבין AC למשיק.', 'AC AQ'],
                [x + y, 'זה הסכום של שתי הזוויות הידועות. הזווית השלישית במשולש היא מה שחסר עד 180°.', 'AB BC AC'],
                [180 - 2 * y, 'השתמשתם פעמיים בזווית ABC. הזווית ACB שווה לזווית שבין המשיק ל־AB.', 'AC BC'],
              ],
              checks: [
                [`הזווית בין המשיק למיתר AB שווה לזווית ההיקפית שנשענת על AB: ${E`ACB = ${x}`}.`, 'AB AC BC'],
                ['עכשיו ידועות שתי זוויות במשולש ABC.', 'AB BC AC'],
                E`180 − ${x} − ${y} = ${180 - x - y}`,
              ],
              why: `ACB שווה לזווית שבין המשיק ל־AB: ${E`180 − ${x} − ${y} = ${180 - x - y}`}.`,
            };
          },
        },
        {
          name: 'מרובע שחוסם מעגל',
          q(r) {
            const p = r.find(() => [r.int(3, 9), r.int(3, 9), r.int(3, 9), r.int(3, 9)], (v) => { const s = v.map((x, i) => x + v[(i + 1) % 4]); return new Set(s).size === 4 && Math.max(...v) < 2.4 * Math.min(...v) && s[0] + s[1] - s[2] > 1; }), [a, b, c, d] = p.map((x, i) => x + p[(i + 1) % 4]);
            return {
              ask: 'כל הצלעות של המרובע ABCD משיקות למעגל. מה אורך הצלע AD?',
              fig(f) { const q = around(p); f.at({ o: [0, 0], A: q.P[0], B: q.P[1], C: q.P[2], D: q.P[3] }).circle('o', q.r).shape('ABCD').touch('AB BC CD DA', true).give('AB BC CD').ask('DA'); },
              answer: d, unit: cm,
              slips: [
                [a + b - c, 'חיברתם צלעות סמוכות. הסכומים השווים הם של צלעות נגדיות.', 'AB CD'],
                [b, 'זה נכון במקבילית. במרובע שחוסם מעגל משווים סכומים של צלעות נגדיות.', 'BC DA'],
                [a + c, 'זה הסכום של AB ו־CD, והוא שווה לסכום של AD ו־BC. נשאר להוריד את BC.', 'AB CD'],
              ],
              checks: [
                ['שני הקטעים שיוצאים מאותו קודקוד עד לנקודות ההשקה שווים. מה זה אומר על סכומי הצלעות הנגדיות?', 'AB CD BC DA'],
                [`${E`AB + CD = ${a} + ${c} = ${a + c}`}, וזה גם הסכום של AD ו־BC.`, 'AB CD'],
                E`${a + c} − ${b} = ${d}`,
              ],
              why: `במרובע שחוסם מעגל סכומי הצלעות הנגדיות שווים: ${E`${a} + ${c} − ${b} = ${d}`}.`,
            };
          },
        },
        {
          name: 'משימה: משיק בנקודה',
          q(r) {
            const t = r.pick([35, 60, 125, 150, 210, 325]), R = 34;
            return {
              ask: 'ציירו משיק למעגל בנקודה A.',
              tool: 'segment',
              view: [0, 0, 3.4 * R],
              fig: (f) => ring(f, R, { A: t }).fix('OA'),
              test(M, id) {
                const O = M.pt(id.O), A = M.pt(id.A), ends = (l) => [M.pt(l.p1), M.pt(l.p2)], long = (l) => G.dist(...ends(l)) > 0.05 * R;
                const lean = (l) => { const [p, q] = ends(l), u = G.sub(q, p), v = G.sub(A, O), x = Math.abs(Math.atan2(G.cross(u, v), G.dot(u, v))) / G.DEG; return Math.min(x, 180 - x); };
                const l = B.H.best(B.fresh(M, id).filter((x) => long(x) && G.distToSeg(A, ...ends(x)) < 0.006 * R), lean);
                return [
                  ['קטע שעובר דרך A', !!l, 'בכלי «קטע» לוחצים על A, ואז על מקום פנוי מחוץ למעגל.', 'A'],
                  ['הוא משיק למעגל', !!l && near(lean(l), 90, 0.1), () => `הזווית בין הקטע שלכם לרדיוס שמגיע ל־A היא ${deg(lean(l))}. במשיק היא צריכה להיות ישרה. אפשר לצייר את הרדיוס, לבחור את שניהם וללחוץ «מאונכים».`, 'A O'],
                ];
              },
              solve(M, id) { const d = at(t + 90, 30), a = at(t, R); M.addLine(id.A, K.pt(M, a[0] + d[0], a[1] + d[1])); },
              checks: [['מה הזווית בין משיק לרדיוס שמגיע לנקודת ההשקה? ציירו קודם את הרדיוס.', 'A O']],
              why: 'המשיק מאונך לרדיוס OA, ולכן הוא נוגע במעגל רק בנקודה A.',
            };
          },
        },
      ],
    },

    /* ---------- proportional segments ---------- */
    {
      id: 'thales10',
      title: 'משפט תאלס ומשפט חוצה הזווית',
      when: five,
      about: 'קטעים פרופורציוניים, המשפט ההפוך, וחוצה זווית (גם ב־4 יחידות)',
      pic: 0,
      items: [
        {
          name: 'משפט תאלס',
          q(r) {
            const [[p, q], x, y] = r.find(() => [r.pick(RATIOS), r.int(1, 5), r.int(1, 5)], ([[a, b], s, t]) => s !== t && Math.max(s, t) < 1.7 * Math.min(s, t) && Math.min(a, b) * Math.min(s, t) >= 3 && Math.max(a, b) * Math.max(s, t) <= 20), v = [p * x, q * x, p * y, q * y];
            return {
              ask: 'במשולש ABC הקטע DE מקביל לצלע BC. מה אורך הקטע EC?',
              fig: (f) => cut(f, v, r.int(50, 66)).par('DE BC').give('AD DB AE').ask('EC'),
              answer: v[3], unit: cm,
              slips: [
                [v[2] + v[1] - v[0], 'הוספתם את ההפרש בין AD ל־DB. במשפט תאלס היחסים שווים, לא ההפרשים.', 'AD DB'],
                [(v[2] * v[0]) / v[1], `היחס הפוך. הקטע DB ${q > p ? 'ארוך' : 'קצר'} מ־AD, ולכן גם EC ${q > p ? 'ארוך' : 'קצר'} מ־AE.`, 'AD DB AE EC'],
                [v[1], 'EC ו־DB לא חייבים להיות שווים. שווים היחסים.', 'DB EC'],
              ],
              checks: [
                ['ישר שמקביל לצלע מחלק את שתי הצלעות האחרות באותו יחס. מה היחס בין AD ל־DB?', 'AD DB AE EC'],
                E`AE : EC = AD : DB = ${v[0]} : ${v[1]}`,
                E`EC = ${v[2]} · ${v[1]} : ${v[0]} = ${v[3]}`,
              ],
              why: `לפי משפט תאלס ${E`AD : DB = AE : EC`}, ולכן ${E`EC = ${v[2]} · ${v[1]} : ${v[0]} = ${v[3]}`}.`,
            };
          },
        },
        {
          name: 'אורך הקטע המקביל',
          q(r) {
            const [[p, q], x, z] = r.find(() => [r.pick(RATIOS), r.int(1, 5), r.int(1, 5)], ([[a, b], s, t]) => Math.min(a, b) * s >= 3 && Math.max(a, b) * s <= 18 && t < 1.5 * s && t > 0.7 * s && t !== s), s = p + q, bc = s * z, t = r.int(56, 72);
            return {
              ask: 'במשולש ABC הקטע DE מקביל לצלע BC. מה אורך הקטע DE?',
              fig(f) { const A = at(t, s * x), D = at(t, q * x), k = p / s; f.at({ B: [0, 0], C: [bc, 0], A, D, E: [A[0] + (bc - A[0]) * k, A[1] * (1 - k)] }).row('ADB').row('AEC').lines('DE BC').par('DE BC').give('AD DB BC').ask('DE'); },
              answer: p * z, unit: cm,
              slips: [
                [(bc * p) / q, 'השתמשתם ביחס בין AD ל־DB. לקטע DE מתאים היחס בין AD לצלע השלמה AB.', 'AD DB'],
                [q * z, 'השתמשתם ב־DB במקום ב־AD. המשולש הקטן הוא ADE.', 'AD'],
                [bc - q * x, 'חיסרתם את DB. בין הצלעות יש יחס קבוע, לא הפרש קבוע.', 'DB'],
              ],
              checks: [
                [`הרחבה של משפט תאלס: ${E`DE : BC = AD : AB`}. מה אורך AB?`, 'AD DB DE BC'],
                E`AB = ${p * x} + ${q * x} = ${s * x}`,
                E`DE = ${bc} · ${p * x} : ${s * x} = ${p * z}`,
              ],
              why: `${E`DE : BC = AD : AB`}, ולכן ${E`DE = ${bc} · ${p * x} : ${s * x} = ${p * z}`}.`,
            };
          },
        },
        {
          name: 'שלושה ישרים מקבילים',
          q(r) {
            const [[p, q], x, y] = r.find(() => [r.pick(RATIOS), r.int(2, 6), r.int(2, 6)], ([[a, b], s, t]) => s < t && t < 1.5 * s && Math.min(a, b) * s >= 3 && Math.max(a, b) * t <= 24), u = 82, w = Math.asin((x * sin(u)) / y) / G.DEG;
            return {
              ask: 'הקטעים AD, BE ו־CF מקבילים זה לזה. מה אורך הקטע EF?',
              fig(f) {
                const s = p + q, h = s * x * sin(u), g = 0.42 * h, X = (k) => at(-90 - (90 - u), k * x), Y = (k) => { const v = at(-w, k * y); return [v[0] + g, v[1]]; };
                f.at({ A: [0, 0], B: X(p), C: X(s), D: Y(0), E: Y(p), F: Y(s) }).row('ABC').row('DEF').lines('AD BE CF').par('AD BE CF').give('AB BC DE').ask('EF');
              },
              answer: q * y, unit: cm,
              slips: [
                [p * y + q * x - p * x, 'הוספתם את ההפרש בין AB ל־BC. היחסים שווים, לא ההפרשים.', 'AB BC'],
                [(p * p * y) / q, `היחס הפוך. הקטע BC ${q > p ? 'ארוך' : 'קצר'} מ־AB, ולכן גם EF ${q > p ? 'ארוך' : 'קצר'} מ־DE.`, 'AB BC DE EF'],
                [q * x, 'EF ו־BC לא חייבים להיות שווים. שווים היחסים.', 'BC EF'],
              ],
              checks: [
                ['ישרים מקבילים חותכים מכל שני ישרים קטעים באותו יחס. מה היחס בין AB ל־BC?', 'AB BC DE EF'],
                E`DE : EF = AB : BC = ${p * x} : ${q * x}`,
                E`EF = ${p * y} · ${q * x} : ${p * x} = ${q * y}`,
              ],
              why: `${E`AB : BC = DE : EF`}, ולכן ${E`EF = ${p * y} · ${q * x} : ${p * x} = ${q * y}`}.`,
            };
          },
        },
        {
          name: 'המשפט ההפוך',
          q(r) {
            const [[p, q], x, y] = r.find(() => [r.pick(RATIOS), r.int(1, 5), r.int(1, 5)], ([[a, b], s, t]) => s !== t && Math.max(s, t) < 1.7 * Math.min(s, t) && Math.min(a, b) * Math.min(s, t) >= 3 && Math.max(a, b) * Math.max(s, t) <= 16), yes = r.yes(), off = yes ? 0 : r.pick([-1, 1]), v = [p * x, q * x, p * y, q * y + off];
            const one = E`${v[0]} : ${v[1]} ${Number.isInteger((100 * v[0]) / v[1]) ? '=' : '≈'} ${v[0] / v[1]}`, two = E`${v[2]} : ${v[3]} ${Number.isInteger((100 * v[2]) / v[3]) ? '=' : '≈'} ${v[2] / v[3]}`;
            return {
              ask: 'האם DE מקביל ל־BC?',
              fig: (f) => cut(f, v, r.int(50, 66)).give('AD DB AE EC'),
              options: yes
                ? [['כן'], ['לא', `השוו את היחסים: ${one}, ו־${two}. הם שווים, ולכן DE מקביל ל־BC.`, 'AD DB AE EC']]
                : [['לא'], ['כן', `השוו את היחסים: ${one}, ו־${two}. הם לא שווים, ולכן DE לא מקביל ל־BC.`, 'AD DB AE EC']],
              checks: [['חשבו את היחס בין AD ל־DB ואת היחס בין AE ל־EC. מה צריך להיות נכון כדי שהקטעים יהיו מקבילים?', 'AD DB AE EC']],
              why: `${one}, ו־${two}. ${yes ? 'היחסים שווים, ולכן DE מקביל ל־BC.' : 'היחסים לא שווים, ולכן DE לא מקביל ל־BC.'}`,
            };
          },
        },
        {
          name: 'משפט תאלס עם נעלם',
          q(r) {
            const [p, q, d] = r.find(() => [r.int(2, 9), r.int(3, 12), r.int(1, 6)], ([a, b, c]) => { const x = (c * a) / (b - a); return b > a && Number.isInteger(x) && x >= 3 && x <= 12 && x < 3 * a && a < 3 * x && b < 2 * a; }), x = (d * p) / (q - p);
            return {
              ask: `במשולש ABC הקטע DE מקביל לצלע BC. נתון ש־AD באורך x, ו־AE באורך ${E`x + ${d}`}. מה הערך של x?`,
              fig: (f) => cut(f, [x, p, x + d, q], r.int(50, 66)).par('DE BC').give('DB EC').hold('AE').ask('AD'),
              answer: x, unit: '',
              slips: [
                [x + d, 'זה האורך של AE. שאלנו על x, האורך של AD.', 'AE'],
                [(d * p) / (q + p), `בדקו את הסימן כשמעבירים את ${E`${p}x`} לאגף השני: מחסרים אותו מ־${E`${q}x`}.`],
                [d * p, `נשאר לחלק ב־${q - p}, המקדם של x.`],
              ],
              checks: [
                [`לפי משפט תאלס ${E`AD : DB = AE : EC`}. הציבו את מה שנתון.`, 'AD DB AE EC'],
                `${E`x : ${p} = (x + ${d}) : ${q}`}, ולכן ${E`${q}x = ${p}x + ${p * d}`}.`,
                `${E`${q - p}x = ${p * d}`}, ולכן ${E`x = ${x}`}.`,
              ],
              why: `${E`x : ${p} = (x + ${d}) : ${q}`}, ולכן ${E`${q - p}x = ${p * d}`} ו־${E`x = ${x}`}.`,
            };
          },
        },
        {
          name: 'משפט חוצה הזווית',
          q(r) {
            const [ab, ac, bd, dc, [p, q], A] = split(r), bc = bd + dc;
            return {
              ask: 'הקטע AD חוצה את הזווית BAC. מה אורך הקטע DC?',
              fig: (f) => f.at({ B: [0, 0], D: [bd, 0], C: [bc, 0], A }).row('BDC').lines('AB AC AD').hold('BAD').give('AB AC BD').ask('DC'),
              answer: dc, unit: cm,
              slips: [
                [bd, 'חוצה הזווית לא מגיע לאמצע הצלע, כי AB ו־AC לא שוות.', 'AB AC'],
                [(bd * ab) / ac, `היחס הפוך. הצלע AC ${q > p ? 'ארוכה' : 'קצרה'} מ־AB, ולכן גם DC ${q > p ? 'ארוך' : 'קצר'} מ־BD.`, 'AB AC'],
                [bd + ac - ab, 'הוספתם את ההפרש בין הצלעות. במשפט חוצה הזווית היחסים שווים, לא ההפרשים.', 'AB AC'],
              ],
              checks: [
                ['חוצה זווית מחלק את הצלע שמולו לפי היחס בין שתי הצלעות שלידו. מה היחס כאן?', 'AB AC BD DC'],
                E`BD : DC = AB : AC = ${ab} : ${ac}`,
                E`DC = ${bd} · ${ac} : ${ab} = ${dc}`,
              ],
              why: `לפי משפט חוצה הזווית ${E`BD : DC = AB : AC`}, ולכן ${E`DC = ${bd} · ${ac} : ${ab} = ${dc}`}.`,
            };
          },
        },
        {
          name: 'חוצה זווית וצלע שלמה',
          q(r) {
            const [ab, ac, bd, dc, [p, q], A] = split(r), bc = bd + dc;
            return {
              ask: `הקטע AD חוצה את הזווית BAC. האורך של BC הוא ${bc} ${cm}. מה אורך הקטע BD?`,
              fig: (f) => f.at({ B: [0, 0], D: [bd, 0], C: [bc, 0], A }).row('BDC').lines('AB AC AD').hold('BAD BC').give('AB AC').ask('BD'),
              answer: bd, unit: cm,
              slips: [
                [bc / 2, 'חוצה הזווית לא מגיע לאמצע הצלע, כי AB ו־AC לא שוות.', 'AB AC'],
                [dc, 'זה האורך של DC. שאלנו על BD.', 'BD DC'],
                [(bc * ab) / ac, 'היחס בין AB ל־AC הוא היחס בין BD ל־DC, ולא בין BD לצלע השלמה BC.', 'BD DC'],
              ],
              checks: [
                [`היחס הוא ${E`BD : DC = ${ab} : ${ac} = ${p} : ${q}`}. לכמה חלקים שווים מחלקים את BC?`, 'AB AC BD DC'],
                E`${p} + ${q} = ${p + q}`,
                E`BD = ${bc} : ${p + q} · ${p} = ${bd}`,
              ],
              why: `${E`BD : DC = ${p} : ${q}`}, ולכן ${E`BD = ${bc} : ${p + q} · ${p} = ${bd}`}.`,
            };
          },
        },
        {
          name: 'משימה: קטע מקביל לפי יחס',
          q(r) {
            const [p, q] = r.pick([[2, 1], [1, 2], [3, 1], [3, 2], [2, 3]]), k = 60 / (p + q), t = r.int(56, 74), C = [r.int(58, 72), 0], A = at(t, 60), ad = p * k;
            return {
              ask: `ציירו קטע DE מהצלע AB לצלע AC, שמקביל ל־BC ומחלק את AB כך ש־${E`AD : DB = ${p} : ${q}`}.`,
              tool: 'segment',
              fig: (f) => f.at({ B: [0, 0], C, A }).shape('ABC').fix('ABC').show('AB'),
              test(M, id) {
                const [a, b, c] = 'ABC'.split('').map((x) => M.pt(id[x])), on = (x, u, v) => G.distToSeg(x, u, v) < 0.15;
                const all = B.fresh(M, id).map((l) => { const e = [M.pt(l.p1), M.pt(l.p2)], i = [0, 1].find((j) => on(e[j], a, b) && on(e[1 - j], a, c)); return i == null || G.dist(...e) < 1 ? null : { l, d: e[i] }; }).filter(Boolean);
                const lean = (o) => B.slant(M, o.l, M.ent(id.BC)), part = (o) => G.dist(a, o.d), par = (o) => near(lean(o), 0, 0.05), ok = (o) => near(part(o), ad, 0.12);
                const x = B.H.best(all, (o) => (par(o) ? 2 : 0) + (ok(o) ? 1 : 0) - 0.001 * lean(o));
                return [
                  ['קטע מ־AB ל־AC', !!x, 'בכלי «קטע» לוחצים על הצלע AB, ואז על הצלע AC.', 'AB CA'],
                  ['הוא מקביל ל־BC', !!x && par(x), () => `הזווית בין הקטע שלכם ל־BC היא ${deg(lean(x))}. בוחרים את שניהם ולוחצים «מקבילים».`, 'BC'],
                  [E`AD : DB = ${p} : ${q}`, !!x && ok(x), () => `הקטע שלכם מחלק את AB ל־${n(part(x))} ול־${n(60 - part(x))}. איזה חלק מ־AB צריך להיות ליד A? את המרחק מ־A לקצה הקטע קובעים בכלי «מדידה».`, 'AB'],
                ];
              },
              solve(M) { const z = ad / 60, m = (u, v) => K.pt(M, u[0] + (v[0] - u[0]) * z, u[1] + (v[1] - u[1]) * z); M.addLine(m(A, [0, 0]), m(A, C)); },
              checks: [[`לכמה חלקים שווים צריך לחלק את AB, כדי לקבל יחס של ${E`${p} : ${q}`}?`, 'AB']],
              why: `גם AC התחלקה ביחס ${E`${p} : ${q}`}, ואורך הקטע הוא ${E`${p} : ${p + q}`} מ־BC.`,
            };
          },
        },
      ],
    },

    /* ---------- similarity ---------- */
    {
      id: 'similar10',
      title: 'דמיון: גובה ליתר, מיתרים ומשיק',
      when: both,
      about: 'משולשים דומים בתוך משולש ישר זווית ובתוך מעגל (מיתרים וחותך: 5 יחידות)',
      pic: 4,
      items: [
        {
          name: 'סדר האותיות',
          q(r) {
            const k = r.yes(), [p, q] = r.pick([[14, 40], [18, 34], [36, 16], [40, 20]]);
            return {
              ask: 'הזווית ACB ישרה, ו־CD הוא הגובה ליתר. המשולש ABC דומה לאחד המשולשים. לאיזה, לפי סדר האותיות?',
              fig: (f) => drop(f, p, q),
              options: k ? [
                ['ACD'],
                ['ADC', 'הזווית הישרה של ABC היא ליד C, האות השלישית. ב־ADC היא ליד D, האות השנייה.', 'CD AD'],
                ['CAD', 'הזווית A משותפת לשני המשולשים. ב־ABC היא האות הראשונה, וב־CAD היא השנייה.', 'AC AD'],
                ['DCA', 'הזווית הישרה של ABC היא ליד C, האות השלישית. ב־DCA היא ליד D, האות הראשונה.', 'CD AD'],
              ] : [
                ['CBD'],
                ['CDB', 'הזווית הישרה של ABC היא ליד C, האות השלישית. ב־CDB היא ליד D, האות השנייה.', 'CD DB'],
                ['BCD', 'הזווית B משותפת לשני המשולשים. ב־ABC היא האות השנייה, וב־BCD היא הראשונה.', 'BC DB'],
                ['DBC', 'הזווית הישרה של ABC היא ליד C, האות השלישית. ב־DBC היא ליד D, האות הראשונה.', 'CD DB'],
              ],
              checks: [['התחילו מהזווית הישרה ומהזווית המשותפת. באיזה מקום הן צריכות להופיע בשם?', 'AC BC CD']],
              why: k ? 'A משותפת, D מתאימה ל־C כי שתיהן ישרות, ולכן C מתאימה ל־B.' : 'B משותפת, D מתאימה ל־C כי שתיהן ישרות, ולכן C מתאימה ל־A.',
            };
          },
        },
        {
          name: 'גובה ליתר',
          q(r) {
            const [p, q, h] = r.find(() => r.pick(SQUARES), ([a, b]) => Math.max(a, b) <= 4 * Math.min(a, b));
            return {
              ask: 'הזווית ACB ישרה, ו־CD הוא הגובה ליתר. מה אורך הגובה?',
              fig: (f) => drop(f, p, q).give('AD DB').ask('CD'),
              answer: h, unit: cm,
              slips: [
                [(p + q) / 2, 'זה חצי מהיתר, האורך של התיכון ליתר. שאלנו על הגובה.', 'CD'],
                [p * q, 'זה הריבוע של הגובה. נשאר להוציא שורש.', 'CD'],
                [p + q, 'זה אורך היתר. שאלנו על הגובה CD.', 'CD'],
              ],
              checks: [
                ['המשולשים ACD ו־CBD דומים. איזה יחס מקשר בין AD, CD ו־DB?', 'AD CD DB'],
                E`AD : CD = CD : DB`,
                E`CD = √(${p} · ${q}) = √${p * q} = ${h}`,
              ],
              why: `הגובה ליתר הוא ממוצע הנדסי: ${E`CD² = ${p} · ${q} = ${h}²`}.`,
            };
          },
        },
        {
          name: 'ניצב לפי היטל',
          q(r) {
            const [p, q, h] = r.find(() => r.pick(PARTS), ([a, b]) => b <= 3 * a && a <= 2 * b);
            return {
              ask: 'הזווית ACB ישרה, ו־CD הוא הגובה ליתר. מה אורך הניצב AC?',
              fig: (f) => drop(f, p, q).give('AD DB').ask('AC'),
              answer: h, unit: cm,
              slips: [
                [(v) => Math.abs(v - Math.sqrt(p * q)) < 0.06, 'זה האורך של הגובה CD. לניצב AC כופלים את AD ביתר השלם.', 'CD'],
                [p * (p + q), 'זה הריבוע של AC. נשאר להוציא שורש.', 'AC'],
                [p + q, 'זה אורך היתר. ניצב תמיד קצר ממנו.', 'AC'],
              ],
              checks: [
                [`מה אורך היתר כולו? ${E`AB = ${p} + ${q} = ${p + q}`}`, 'AD DB'],
                [`המשולשים ACD ו־ABC דומים, ולכן ${E`AC : AB = AD : AC`}.`, 'AC AD'],
                E`AC = √(${p} · ${p + q}) = √${p * (p + q)} = ${h}`,
              ],
              why: `${E`AC² = AD · AB = ${p} · ${p + q} = ${h}²`}.`,
            };
          },
        },
        {
          name: 'זווית משותפת',
          q(r) {
            const [p, q, h] = r.find(() => r.pick(PARTS), ([a, b]) => b <= 3 * a && a <= 1.4 * b), t = r.int(46, 66);
            return {
              ask: 'הנקודה D נמצאת על הצלע AC, והזוויות ABD ו־ACB שוות. מה אורך הצלע AB?',
              fig: (f) => f.at({ A: [0, 0], D: [p, 0], C: [p + q, 0], B: at(t, h) }).row('ADC').lines('AB BC BD').hold('ABD ACB').give('AD DC').ask('AB'),
              answer: h, unit: cm,
              slips: [
                [(v) => Math.abs(v - Math.sqrt(p * q)) < 0.06, 'כפלתם את AD ב־DC. במשולש ABC הצלע המתאימה היא AC כולה.', 'AD DC'],
                [p * (p + q), 'זה הריבוע של AB. נשאר להוציא שורש.', 'AB'],
                [p + q, 'זה האורך של AC. בדקו את היחס בין הצלעות המתאימות.', 'AD DC'],
              ],
              checks: [
                ['הזווית A משותפת למשולשים ABD ו־ACB. לפי איזה משפט הם דומים?', 'AB AD'],
                [`לפי סדר האותיות ${E`AB : AC = AD : AB`}, ו־${E`AC = ${p} + ${q} = ${p + q}`}.`, 'AB AD DC'],
                E`AB = √(${p} · ${p + q}) = √${p * (p + q)} = ${h}`,
              ],
              why: `המשולשים ABD ו־ACB דומים, ולכן ${E`AB² = AD · AC = ${p} · ${p + q} = ${h}²`}.`,
            };
          },
        },
        {
          name: 'מיתרים נחתכים',
          q(r) {
            const [a, c, b, d] = r.pick([[3, 8, 4, 6], [4, 9, 6, 6], [6, 6, 4, 9], [4, 6, 3, 8], [6, 10, 5, 12], [5, 12, 6, 10], [6, 8, 4, 12], [8, 9, 6, 12], [6, 12, 8, 9], [9, 10, 6, 15], [4, 10, 5, 8], [5, 8, 4, 10]]);
            const [P, o, R] = r.find(() => { const t = r.int(60, 112), Q = { A: at(200, a), C: at(20, c), B: at(200 + t, b), D: at(20 + t, d) }, z = centre(Q.A, Q.B, Q.C); return [Q, z, G.dist(xy(z), xy(Q.A))]; }, ([, z, x]) => Math.hypot(...z) > 0.24 * x);
            return {
              ask: 'המיתרים AC ו־BD נחתכים בנקודה E. מה אורך הקטע ED?',
              fig: (f) => f.at(Object.assign({ o, E: [0, 0] }, P)).circle('o', R).on('ABCD').row('AEC').row('BED').give('AE EC BE').ask('ED'),
              answer: d, unit: cm,
              slips: [
                [a + c - b, 'חיברתם. במיתרים שנחתכים שוות המכפלות של החלקים, לא הסכומים.', 'AE EC BE ED'],
                [(a * b) / c, 'ערבבתם בין המיתרים. כופלים את שני החלקים של אותו מיתר.', 'AE EC'],
                [(b * c) / a, 'ערבבתם בין המיתרים. כופלים את שני החלקים של אותו מיתר.', 'AE EC'],
                [a * c, 'זו המכפלה של שני החלקים של AC. נשאר לחלק ב־BE.', 'AE EC'],
              ],
              checks: [
                ['המשולשים AEB ו־DEC דומים. לכן המכפלות של שני החלקים בכל מיתר שוות.', 'AE EC BE ED'],
                E`AE · EC = BE · ED`,
                E`ED = ${a} · ${c} : ${b} = ${d}`,
              ],
              why: `${E`AE · EC = BE · ED`}, ולכן ${E`ED = ${a} · ${c} : ${b} = ${d}`}.`,
            };
          },
        },
        {
          name: 'משיק וחותך',
          q(r) {
            const [p, q, h] = r.find(() => r.pick(PARTS), ([a, b]) => b <= 3 * a && a <= 1.4 * b), k = r.pick([1.12, 1.2, 1.3]), m = p + q / 2, R = (k * q) / 2, e = Math.sqrt(R * R - (q * q) / 4), s = Math.atan2(e, m) / G.DEG + Math.asin(R / Math.hypot(m, e)) / G.DEG;
            return {
              ask: 'הישר PA משיק למעגל בנקודה A, והישר PC חותך אותו בנקודות B ו־C. מה אורך הקטע PA?',
              fig: (f) => f.turned({ P: [0, 0], B: [p, 0], C: [p + q, 0], O: [m, e], A: at(s, h) }, -14).circle('O', R).on('ABC').row('PBC').lines('AP AO').perp('AO AP', true).give('PB BC').ask('AP'),
              answer: h, unit: cm,
              slips: [
                [(v) => Math.abs(v - Math.sqrt(p * q)) < 0.06, 'כפלתם את PB ב־BC. צריך את כל הקטע מ־P עד C.', 'PB BC'],
                [p * (p + q), 'זה הריבוע של PA. נשאר להוציא שורש.', 'AP'],
                [p + q, 'זה האורך של PC. PA הוא השורש של המכפלה PB · PC.', 'PB BC'],
              ],
              checks: [
                [`המשולשים PAB ו־PCA דומים, ולכן ${E`PA² = PB · PC`}. מה אורך PC?`, 'PB BC AP'],
                E`PC = ${p} + ${q} = ${p + q}`,
                E`PA = √(${p} · ${p + q}) = √${p * (p + q)} = ${h}`,
              ],
              why: `${E`PA² = PB · PC = ${p} · ${p + q} = ${h}²`}.`,
            };
          },
        },
        {
          name: 'משימה: גובה שמחלק את היתר',
          q(r) {
            const [p, q, h] = r.pick([[4, 9], [2, 8], [9, 16], [3, 12], [5, 20], [4, 16]].map(([a, b]) => [a, b, Math.sqrt(a * b)])), s = p + q;
            return {
              ask: `ציירו משולש ישר זווית ואת הגובה ליתר, כך שהגובה מחלק את היתר ל־${p} ול־${q}.`,
              tool: 'polygon',
              view: [s / 2, h / 2, 1.9 * s],
              test(M) {
                const read = (t) => {
                  const i = t.angles.findIndex((x) => near(x, 90, 0.05));
                  if (i < 0) return { t };
                  const u = t.P[(i + 1) % 3], w = t.P[(i + 2) % 3], z = G.dist(u, w);
                  const out = B.from(M, B.lines(M), t.ids[i]).map((l) => M.pt(B.far(l, t.ids[i]))).filter((e) => G.distToSeg(e, u, w) < 0.004 * z && Math.min(G.dist(e, u), G.dist(e, w)) > 0.01 * z);
                  const lean = (e) => G.angleAt(e, t.P[i], G.dist(e, u) > G.dist(e, w) ? u : w) / G.DEG, e = B.H.best(out, (x) => -Math.abs(lean(x) - 90));
                  if (!e) return { t, sq: true };
                  const parts = [G.dist(e, u), G.dist(e, w)].sort((x, y) => x - y);
                  return { t, sq: true, e, lean: lean(e), up: near(lean(e), 90, 0.1), parts, ok: near(parts[0], p, 0.004 * s) && near(parts[1], q, 0.004 * s) };
                };
                const x = B.H.best(B.H.polys(M, 3).map(read), (o) => (o.sq ? 1 : 0) + (o.e ? 1 : 0) + (o.up ? 1 : 0) + (o.ok ? 1 : 0));
                return [
                  ['משולש סגור', !!x, B.open3],
                  ['זווית ישרה', !!x && !!x.sq, () => `הזוויות שלכם: ${B.list(x.t.angles, deg)}. בוחרים שתי צלעות ולוחצים «מאונכים».`],
                  ['גובה ליתר', !!x && !!x.up, () => (x && x.e ? `הזווית בין הקטע ליתר היא ${deg(x.lean)}. בוחרים את שניהם ולוחצים «מאונכים».` : 'בכלי «קטע» לוחצים על הקודקוד של הזווית הישרה, ואז על היתר.')],
                  [`החלקים של היתר: ${p} ו־${q}`, !!x && !!x.ok, () => `החלקים שלכם הם ${n(x.parts[0])} ו־${n(x.parts[1])}. בכלי «מדידה» לוחצים על קצה היתר ועל קצה הגובה, ומקלידים מספר.`],
                ];
              },
              solve(M) { new L.Fig(M).at({ A: [0, 0], B: [s, 0], C: [p, h], D: [p, 0] }).shape('ABC').lines('CD'); },
              checks: ['קודם משולש עם זווית ישרה, אחר כך קטע מהזווית הישרה שמאונך ליתר, ובסוף האורכים.'],
              why: `מדדו את הגובה: הוא ${h}, כי ${E`${h}² = ${p} · ${q}`}.`,
            };
          },
        },
      ],
    },

    /* ---------- trigonometry ---------- */
    {
      id: 'trig',
      title: 'סינוס, קוסינוס וטנגנס',
      when: both,
      about: 'ניצב מול וניצב ליד, חישוב צלעות וזוויות במשולש ישר זווית',
      pic: 2,
      items: [
        {
          name: 'מול, ליד או יתר',
          q(r) {
            const k = r.int(0, 2), a = r.int(30, 56), A = r.yes(), turn = r.pick([0, 25, 90, 160, 200, 290]), flip = r.yes(), v = A ? 'BAC' : 'ABC', opp = A ? 'BC' : 'AC', adj = A ? 'AC' : 'BC';
            const say = { [opp]: `הצלע ${opp} לא נוגעת בזווית ${v}, ולכן היא הניצב שמולה.`, [adj]: `הצלע ${adj} היא זרוע של הזווית ${v}, ולכן היא הניצב שלידה.`, AB: 'הצלע AB נמצאת מול הזווית הישרה, ולכן היא היתר.' }, want = [opp, adj, 'AB'][k];
            const wrong = {};
            for (const s in say) if (s !== want) wrong[s] = say[s];
            return {
              ask: `לחצו בציור על ${[`הניצב שמול הזווית ${v}`, `הניצב שליד הזווית ${v}`, 'היתר'][k]}.`,
              fig: (f) => right(f, 50, a, { turn, flip }).give(v),
              want, wrong,
              checks: [['היתר נמצא מול הזווית הישרה. מבין שני הניצבים, מי נוגע בזווית שמסומנת?', 'AB BC AC']],
              why: say[want],
            };
          },
        },
        {
          name: 'איזה יחס זה',
          q(r) {
            const k = r.int(0, 2), a = r.int(30, 56), flip = r.yes(), F = ['sin', 'cos', 'tan'], S = ['BC : AB', 'AC : AB', 'BC : AC'];
            const rule = ['סינוס: הניצב שמול חלקי היתר.', 'קוסינוס: הניצב שליד חלקי היתר.', 'טנגנס: הניצב שמול חלקי הניצב שליד.'];
            return {
              ask: `α היא הזווית BAC. איזה יחס שווה ל־${E`${F[k]} α`}?`,
              fig: (f) => right(f, 50, a, { flip }).give('BAC'),
              options: [
                ...S.map((s, i) => (i === k ? [E`${s}`] : [E`${s}`, `זה ${E`${F[i]} α`}. ${rule[k]}`, s.replace(' : ', ' ')])),
                [E`AC : BC`, `הפוך: כאן הניצב שליד מחולק בניצב שמול. ${rule[k]}`, 'AC BC'],
              ],
              checks: [['מי הניצב שמול הזווית, מי הניצב שלידה, ומי היתר?', 'BC AC AB']],
              why: rule[k],
            };
          },
        },
        {
          name: 'ניצב לפי היתר',
          q(r) {
            const [c, a] = r.find(() => [r.int(6, 24), r.int(24, 66)], ([, y]) => Math.abs(y - 45) > 4 && y !== 30 && y !== 60), s = r.yes(), v = c * (s ? sin(a) : cos(a)), w = c * (s ? cos(a) : sin(a)), f1 = s ? 'sin' : 'cos', side = s ? 'BC' : 'AC';
            return {
              ask: `מה אורך הניצב ${side}? ${TENTH}`,
              fig: (f) => right(f, c * cos(a), a).give('BAC AB').ask(side),
              answer: v, unit: cm, tol: 0.06,
              slips: [
                [w, s ? 'זה האורך של AC, הניצב שליד הזווית. BC נמצא מול הזווית, ולכן משתמשים בסינוס.' : 'זה האורך של BC, הניצב שמול הזווית. AC נמצא ליד הזווית, ולכן משתמשים בקוסינוס.', side],
                [c * tan(a), 'טנגנס מקשר בין שני הניצבים. כאן נתון היתר.', 'AB'],
                [c / (s ? sin(a) : cos(a)), 'חילקתם במקום לכפול. ניצב תמיד קצר מהיתר.', 'AB'],
                [(x) => Math.abs(x - c * (s ? Math.sin(a) : Math.cos(a))) < 0.06 && Math.abs(x - v) > 0.06, 'נראה שהמחשבון מכוון לרדיאנים. העבירו אותו למעלות (DEG).'],
              ],
              checks: [
                [`נתון היתר, ושואלים על הניצב ש${s ? 'מול' : 'ליד'} הזווית. איזו פונקציה מקשרת ביניהם?`, `${side} AB`],
                E`${f1} ${a}° = ${side} : AB`,
                E`${side} = ${c} · ${f1} ${a}° ≈ ${v}`,
              ],
              why: `${s ? 'סינוס הוא הניצב שמול חלקי היתר' : 'קוסינוס הוא הניצב שליד חלקי היתר'}: ${E`${c} · ${f1} ${a}° ≈ ${v}`}.`,
            };
          },
        },
        {
          name: 'גובה של עץ',
          q(r) {
            const [d, a] = r.find(() => [r.int(6, 24), r.int(26, 62)], ([, y]) => Math.abs(y - 45) > 4), v = d * tan(a);
            return {
              ask: `הצל של עץ הוא באורך ${d} מ׳, וקרני השמש יוצרות זווית של ${a}° עם הקרקע. מה גובה העץ? ${TENTH}`,
              fig: (f) => f.at({ A: [0, 0], C: [d, 0], B: [d, v] }).lines('AC BC AB').aux('AB').perp('AC BC').give('AC BAC').ask('BC'),
              answer: v, unit: 'מ׳', tol: 0.06,
              slips: [
                [d * sin(a), 'סינוס מתאים כשנתון היתר. הצל הוא הניצב שליד הזווית.', 'AC'],
                [d / tan(a), 'חילקתם במקום לכפול. העץ הוא הניצב שמול הזווית, והצל הוא הניצב שלידה.', 'AC BC'],
                [d * cos(a), 'קוסינוס מתאים כשנתון היתר. הצל הוא הניצב שליד הזווית.', 'AC'],
                [(x) => Math.abs(x - Math.abs(d * Math.tan(a))) < 0.06 && Math.abs(x - v) > 0.06, 'נראה שהמחשבון מכוון לרדיאנים. העבירו אותו למעלות (DEG).'],
              ],
              checks: [
                ['הצל והעץ הם שני הניצבים. איזו פונקציה מקשרת בין שני ניצבים?', 'AC BC'],
                E`tan ${a}° = BC : ${d}`,
                E`BC = ${d} · tan ${a}° ≈ ${v}`,
              ],
              why: `טנגנס הוא הניצב שמול חלקי הניצב שליד: ${E`${d} · tan ${a}° ≈ ${v}`}.`,
            };
          },
        },
        {
          name: 'היתר לפי ניצב',
          q(r) {
            const [b, a] = r.find(() => [r.int(4, 16), r.int(28, 62)], ([, y]) => Math.abs(y - 45) > 4 && y !== 30 && y !== 60), s = r.yes(), side = s ? 'BC' : 'AC', f1 = s ? 'sin' : 'cos', v = b / (s ? sin(a) : cos(a));
            return {
              ask: `מה אורך היתר AB? ${TENTH}`,
              fig: (f) => right(f, v * cos(a), a).give(`BAC ${side}`).ask('AB'),
              answer: v, unit: cm, tol: 0.06,
              slips: [
                [b * (s ? sin(a) : cos(a)), 'כפלתם במקום לחלק. היתר ארוך יותר מכל ניצב.', 'AB'],
                [b / (s ? cos(a) : sin(a)), s ? 'BC נמצא מול הזווית, ולכן מתאים כאן סינוס ולא קוסינוס.' : 'AC נמצא ליד הזווית, ולכן מתאים כאן קוסינוס ולא סינוס.', side],
                [s ? b / tan(a) : b * tan(a), 'זה האורך של הניצב השני. שאלנו על היתר.', 'AB'],
              ],
              checks: [
                [`נתון הניצב ש${s ? 'מול' : 'ליד'} הזווית, ושואלים על היתר. איזו פונקציה מקשרת ביניהם?`, `${side} AB`],
                E`${f1} ${a}° = ${b} : AB`,
                E`AB = ${b} : ${f1} ${a}° ≈ ${v}`,
              ],
              why: `${E`${f1} ${a}° = ${side} : AB`}, ולכן ${E`AB = ${b} : ${f1} ${a}° ≈ ${v}`}.`,
            };
          },
        },
        {
          name: 'זווית לפי שתי צלעות',
          q(r) {
            const k = r.int(0, 2), [p, q] = r.find(() => [r.int(3, 15), r.int(4, 18)], ([x, y]) => (k === 2 ? x < 1.9 * y && y < 1.9 * x && Math.abs(x - y) > 1 : x < 0.88 * y && x > 0.42 * y && Math.abs(x / y - 0.7071) > 0.04)), z = p / q;
            const a = [Math.asin, Math.acos, Math.atan][k](z) / G.DEG, F = ['sin', 'cos', 'tan'], S = ['BC AB', 'AC AB', 'BC AC'][k], b = [q * cos(a), p, q][k];
            return {
              ask: 'כמה מעלות יש בזווית BAC? עגלו למעלות שלמות.',
              fig: (f) => right(f, b, a).give(S).ask('BAC'),
              answer: a, unit: '°', tol: 0.6,
              slips: [
                [90 - a, 'זו הזווית ABC. בדקו איזה ניצב נמצא מול הזווית BAC.', S],
                [z, 'זה היחס בין הצלעות. עכשיו מוצאים במחשבון את הזווית שזה היחס שלה.', S],
              ],
              checks: [
                [`אילו צלעות נתונות ביחס לזווית BAC: מול, ליד או יתר?`, S],
                E`${F[k]} BAC = ${p} : ${q} ≈ ${z}`,
                E`BAC = ${F[k]}⁻¹(${p} : ${q}) ≈ ${a}`,
              ],
              why: `${E`${F[k]} BAC = ${p} : ${q}`}, ולכן הזווית היא בערך ${E`${Math.round(a)}`}°.`,
            };
          },
        },
        {
          name: 'בסיס של משולש שווה שוקיים',
          q(r) {
            const [c, a] = r.find(() => [r.int(6, 20), r.int(32, 72)], ([, y]) => Math.abs(y - 45) > 3 && y !== 60), v = 2 * c * cos(a);
            return {
              ask: `במשולש ABC הצלעות AB ו־AC שוות. מה אורך הבסיס BC? ${TENTH}`,
              fig: (f) => f.asa('BCA', v, a, a).shape('ABC').eq('AB CA').give('AB ABC').ask('BC'),
              answer: v, unit: cm, tol: 0.06,
              slips: [
                [v / 2, 'זה חצי מהבסיס. הגובה מ־A חוצה את BC, ולכן כופלים ב־2.', 'BC'],
                [2 * c * sin(a), 'השתמשתם בסינוס. חצי הבסיס נמצא ליד הזווית ABC, ולכן מתאים קוסינוס.', 'BC AB'],
                [c * sin(a), 'זה הגובה מ־A לבסיס. שאלנו על הבסיס.', 'BC'],
              ],
              checks: [
                ['הורידו גובה מ־A לבסיס. נוצר משולש ישר זווית, שהיתר שלו AB. איזה ניצב הוא חצי מהבסיס?', 'AB BC'],
                E`${c} · cos ${a}° ≈ ${v / 2}`,
                E`BC = 2 · ${c} · cos ${a}° ≈ ${v}`,
              ],
              why: `הגובה חוצה את הבסיס: ${E`BC = 2 · ${c} · cos ${a}° ≈ ${v}`}.`,
            };
          },
        },
        {
          name: 'משימה: זווית לפי טנגנס',
          q(r) {
            const [t, p, q] = r.pick([[0.75, 3, 4], [0.5, 1, 2], [2, 2, 1], [1.5, 3, 2], [0.8, 4, 5], [1.25, 5, 4], [0.6, 3, 5]]);
            return {
              ask: `ציירו משולש ישר זווית, שהטנגנס של אחת הזוויות שלו הוא ${t}.`,
              tool: 'polygon',
              test(M) {
                const legs = (x) => { const i = x.angles.findIndex((y) => near(y, 90, 0.05)); return i < 0 ? null : [x.sides[i], x.sides[(i + 2) % 3]]; };
                const ok = (x) => { const l = legs(x); return !!l && (near(l[0] / l[1], t, 0.004 * t) || near(l[1] / l[0], t, 0.004 * t)); };
                const x = B.best(M, 3, (y) => (legs(y) ? 1 : 0) + (ok(y) ? 1 : 0));
                return [
                  ['משולש סגור', !!x, B.open3],
                  ['זווית ישרה', !!x && !!legs(x), () => `הזוויות שלכם: ${B.list(x.angles, deg)}. בוחרים שתי צלעות ולוחצים «מאונכים».`],
                  [`טנגנס ${t}`, !!x && ok(x), () => { const [u, w] = legs(x); return `הניצבים שלכם הם ${n(u)} ו־${n(w)}, ולכן הטנגנסים הם ${n(u / w)} ו־${n(w / u)}. לחצו על כל ניצב וקבעו לו אורך, כך שהיחס ביניהם יהיה ${t}.`; }],
                ];
              },
              solve(M) { new L.Fig(M).at({ C: [0, 0], A: [10 * q, 0], B: [0, 10 * p] }).shape('ABC'); },
              checks: [`טנגנס הוא הניצב שמול הזווית חלקי הניצב שלידה. אילו שני אורכים נותנים יחס של ${t}?`],
              why: `למשל ניצבים של ${p} ו־${q}. הזווית היא בערך ${E`${Math.round(Math.atan(t) / G.DEG)}`}°, בכל גודל של משולש.`,
            };
          },
        },
      ],
    },
  ]);
})();
