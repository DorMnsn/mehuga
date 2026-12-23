/* מחוגה — questions and tasks for grade 9, by the order in which the topics are taught */
(function () {
  'use strict';
  const MG = globalThis.MG, G = MG.G, K = MG.Kit, L = MG.Lessons, { E, B, polar: at, triple } = L;
  const cm = 'ס״מ', sq = 'סמ״ר';
  const deg = B.deg, n = B.n, near = B.near;

  const len = (x, v) => E`${x} = ${v}`;
  /** the same length, compared with the size of the shape */
  const same = (a, b) => near(a, b, 2e-3 * Math.max(a, b));

  /* ---------- figures ---------- */

  /** the kite ABCD, with AB = AD and CB = CD. a, c: from the crossing point to A and to C; h: half of BD */
  const kite = (f, a, c, h) => f.at({ A: [0, a], B: [-h, 0], C: [0, -c], D: [h, 0] });
  /** the triangle ABC with AB = AC and D in the middle of BC */
  const tent = (f, w, h) => f.at({ B: [0, 0], D: [w, 0], C: [2 * w, 0], A: [w, h] }).row('BDC').lines('AB AC AD');
  /** a trapezoid with equal legs: the bases AB = a and DC = b, and the height h */
  const trapeze = (f, a, b, h) => f.at({ A: [0, 0], B: [a, 0], C: [(a + b) / 2, h], D: [(a - b) / 2, h] });
  /** a parallelogram with the angle t at A */
  const para = (f, a, b, t) => { const d = at(t, b); return f.at({ A: [0, 0], B: [a, 0], C: [a + d[0], d[1]], D: d }).shape('ABCD').par('AB DC', true).par('AD BC', true); };
  /** a rectangle whose diagonals meet at O */
  const crossed = (f, w, h) => f.rect('ABCD', w, h).at({ O: [w / 2, h / 2] }).row('AOC').row('BOD');
  /** a rhombus whose diagonals, 2p and 2q, meet at O */
  const rhombus = (f, p, q) => f.at({ A: [-p, 0], B: [0, -q], C: [p, 0], D: [0, q], O: [0, 0] }).row('AOC').row('BOD').shape('ABCD').eq('AB BC CD DA', true);
  /** the triangle ABC with a right angle at C, and M in the middle of AB = c; a: the angle at A */
  function half(f, c, a, free) {
    const C = at(a, c * Math.cos(a * G.DEG));
    f.at({ A: [0, 0], M: [c / 2, 0], B: [c, 0], C }).row('AMB').lines('AC BC CM').eq('AM MB');
    return free ? f : f.perp('AC BC');
  }
  /** the triangle ABC with a right angle at C, and AB lying flat */
  const right = (f, c, a) => f.at({ A: [0, 0], B: [c, 0], C: at(a, c * Math.cos(a * G.DEG)) }).shape('ABC').perp('AC BC');

  /* ---------- quadrilaterals that were drawn ---------- */

  const isKite = (p) => [0, 1].some((i) => same(p.sides[i], p.sides[(i + 1) % 4]) && same(p.sides[(i + 2) % 4], p.sides[(i + 3) % 4]));
  const isRhombus = (p) => p.sides.every((s) => same(s, p.sides[0]));
  const isPara = (p) => MG.Challenges.isParallelogram(p);
  /** how far the side i is from parallel to the one across, in degrees */
  function tilt(p, i) {
    const u = G.sub(p.P[(i + 1) % 4], p.P[i]), v = G.sub(p.P[(i + 3) % 4], p.P[(i + 2) % 4]), t = Math.abs(Math.atan2(G.cross(u, v), G.dot(u, v))) / G.DEG;
    return Math.min(t, 180 - t);
  }
  /** a trapezoid: the bases are the sides i and i + 2, and the two others are not parallel */
  const bases = (p) => [0, 1].find((i) => tilt(p, i) < 0.05 && tilt(p, i + 1) > 1);
  const isTrapeze = (p) => { const i = bases(p); return i != null && same(p.sides[i + 1], p.sides[(i + 3) % 4]); };

  /** equal legs between parallel bases: also a parallelogram, which such a trapezoid can turn into when a corner is dragged */
  const legs = (p) => [0, 1].some((i) => tilt(p, i) < 0.05 && same(p.sides[i + 1], p.sides[(i + 3) % 4]));

  /** the goals of a task to draw a quadrilateral that keeps its kind: what: its name, is: the check, need: [what is needed, what to do] */
  function keeps(M, what, is, need, stay) {
    const p = B.best(M, 4, (x) => (is(x) ? 1 : 0)), yes = !!p && is(p);
    return [
      ['מרובע סגור', !!p, B.open4],
      [need[0], yes, () => need[1](p)],
      [`נשאר ${what} כשגוררים אותו`, yes && B.stays(M, p.ids, (C) => (stay || is)(B.H.poly(C, p.ids))), `עכשיו זה ${what}, אבל כשגוררים פינה זה מתקלקל. קבעו את התכונות עם הכפתורים, ולא רק לפי העין.`],
    ];
  }

  /** legs of trapezoids whose diagonals have whole parts: [a, b, h, AC, AO] */
  const DIAGONALS = [];
  for (let s = 6; s <= 24; s++) for (let h = 5; h <= 20; h++) {
    const d = Math.hypot(s, h);
    if (Number.isInteger(d) && h > 0.4 * s && h < 1.4 * s) for (let a = s + 1; a <= 1.5 * s; a++) if (Number.isInteger((d * a) / s) && a > 1.15 * s) DIAGONALS.push([a, 2 * s - a, h, d, (d * a) / (2 * s)]);
  }

  const THEOREMS = ['צ.ז.צ', 'ז.צ.ז', 'צ.צ.צ'];

  L.grade('9', 'ט׳', 'מרובעים, משולשים מיוחדים, הוכחות ודמיון', [
    /* ---------- kites ---------- */
    {
      id: 'kite',
      title: 'דלתון',
      when: 'ספטמבר',
      about: 'האלכסון הראשי, זוויות הצד, ושטח',
      pic: 4,
      items: [
        {
          name: 'מה תמיד נכון בדלתון',
          q(r) {
            const [a, c, h] = [r.int(18, 26), r.int(34, 46), r.int(22, 30)];
            return {
              ask: `במרובע ABCD נתון ${len('AB', 'AD')} ו־${len('CB', 'CD')}. איזו טענה תמיד נכונה?`,
              fig: (f) => kite(f, a, c, h).shape('ABCD').lines('AC BD').eq('AB AD').eq('BC CD'),
              options: [
                ['האלכסונים מאונכים זה לזה'],
                ['האלכסונים שווים', 'לא תמיד. אפשר להרחיק את C בלי לשנות את BD, וזה עדיין דלתון.', 'AC BD'],
                ['BD חוצה את AC', 'להפך: האלכסון הראשי AC חוצה את BD. הקודקודים A ו־C לא חייבים להיות במרחק שווה מ־BD.', 'AC BD'],
                ['הזוויות BAD ו־BCD שוות', 'לא תמיד. בדלתון שוות זוויות הצד, ABC ו־ADC.', 'AB AD CB CD'],
              ],
              checks: [['האלכסון AC מחלק את הדלתון לשני משולשים חופפים. מה זה אומר על BD?', 'AC']],
              why: 'האלכסון הראשי AC מאונך לאלכסון BD, חוצה אותו, וחוצה גם את הזוויות ליד A וליד C.',
            };
          },
        },
        {
          name: 'זוויות הצד',
          q(r) {
            const [a, c] = r.find(() => [r.int(70, 130), r.int(44, 96)], ([x, y]) => (x + y) % 2 === 0 && x - y > 8 && x + y > 130 && x + y < 206 && Math.abs(x + y - 180) > 4), b = (360 - a - c) / 2, h = 28;
            return {
              ask: `במרובע ABCD נתון ${len('AB', 'AD')} ו־${len('CB', 'CD')}. כמה מעלות יש בזווית ABC?`,
              fig: (f) => kite(f, h / Math.tan((a / 2) * G.DEG), h / Math.tan((c / 2) * G.DEG), h).shape('ABCD').eq('AB AD').eq('BC CD').give('BAD BCD').ask('ABC'),
              answer: b, unit: '°',
              slips: [
                [2 * b, 'זה הסכום של שתי זוויות הצד, ABC ו־ADC. הן שוות, ולכן מחלקים ב־2.', 'BC CD'],
                [180 - a, 'השלמתם את הזווית BAD ל־180°. זה נכון במקבילית, לא בדלתון.', 'BAD'],
                [180 - c, 'השלמתם את הזווית BCD ל־180°. זה נכון במקבילית, לא בדלתון.', 'BCD'],
                [a, 'הזווית BAD היא זווית ראש. זוויות הצד הן ABC ו־ADC, והן שוות זו לזו.', 'BAD'],
              ],
              checks: [
                ['אילו שתי זוויות שוות בדלתון? אלה שנמצאות בין שתי צלעות שונות.', 'AB BC AD CD'],
                `סכום הזוויות במרובע הוא 360°, ולכן שתי זוויות הצד הן ביחד ${E`360 − ${a} − ${c} = ${2 * b}`}.`,
                E`${2 * b} : 2 = ${b}`,
              ],
              why: `זוויות הצד שוות: ${E`(360 − ${a} − ${c}) : 2 = ${b}`}.`,
            };
          },
        },
        {
          name: 'זוויות עם האלכסון',
          q(r) {
            const [x, y] = r.find(() => [r.int(36, 62), r.int(20, 44)], ([p, q]) => p - q > 6 && p + q > 62 && p + q < 100 && Math.abs(p + q - 90) > 2), d = 180 - x - y, s = 60, p = (s * Math.sin(y * G.DEG)) / Math.sin(d * G.DEG), q = at(x, p);
            return {
              ask: `במרובע ABCD נתון ${len('AB', 'AD')} ו־${len('CB', 'CD')}. כמה מעלות יש בזווית ADC?`,
              fig: (f) => f.at({ A: [0, 0], C: [s, 0], B: [q[0], -q[1]], D: q }).shape('ABCD').lines('AC').eq('AB AD').eq('BC CD').give('BAC BCA').ask('ADC'),
              answer: d, unit: '°',
              slips: [
                [x + y, 'זה הסכום של שתי הזוויות הידועות. הזווית השלישית במשולש היא מה שחסר עד 180°.', 'BAC BCA'],
                [360 - 2 * x - 2 * y, 'זה הסכום של שתי זוויות הצד, ABC ו־ADC ביחד.', 'AC'],
                [180 - 2 * x, 'השתמשתם פעמיים בזווית BAC. במשולש ABC הזוויות הן BAC, BCA ו־ABC.', 'BCA'],
              ],
              checks: [
                ['האלכסון AC מחלק את הדלתון לשני משולשים חופפים. איזו זווית שווה ל־ADC?', 'AC'],
                ['הזווית ABC שווה לה, ובמשולש ABC כבר ידועות שתי זוויות.', 'BAC BCA'],
                E`180 − ${x} − ${y} = ${d}`,
              ],
              why: `ADC שווה ל־ABC, כי המשולשים ABC ו־ADC חופפים: ${E`180 − ${x} − ${y} = ${d}`}.`,
            };
          },
        },
        {
          name: 'חלק מהאלכסון הראשי',
          q(r) {
            const [a, b, c] = r.pick([[3, 4, 5], [6, 8, 10], [5, 12, 13], [9, 12, 15], [8, 6, 10], [8, 15, 17], [12, 9, 15]]), z = r.pick([1.5, 1.8, 2.1]) * Math.max(a, b);
            return {
              ask: `ABCD הוא דלתון: ${len('AB', 'AD')} ו־${len('CB', 'CD')}. האורך של האלכסון BD הוא ${2 * b} ${cm}. מה אורך הקטע AO?`,
              fig: (f) => kite(f, a, z, b).at({ O: [0, 0] }).row('AOC').row('BOD').shape('ABCD').eq('AB AD', true).eq('BC CD', true).hold('BD').give('AB').ask('AO'),
              answer: a, unit: cm,
              slips: [
                [c - b, 'חיסרתם את האורכים עצמם. מחסרים את הריבועים שלהם, ואז מוציאים שורש.', 'AB BO'],
                [a * a, 'זה הריבוע של AO. נשאר להוציא שורש.', 'AO'],
                [b, 'זה האורך של BO, חצי מהאלכסון BD. שאלנו על AO.', 'BO'],
                [(v) => 4 * b * b < c * c && Math.abs(v - Math.sqrt(c * c - 4 * b * b)) < 0.06, 'השתמשתם בכל האלכסון BD. הניצב במשולש AOB הוא רק BO.', 'BO'],
              ],
              checks: [
                ['האלכסונים בדלתון מאונכים, והאלכסון הראשי AC חוצה את BD. מה אורך BO?', 'BO OD'],
                `${E`BO = ${2 * b} : 2 = ${b}`}, והיתר במשולש AOB הוא ${c}.`,
                E`${c}² − ${b}² = ${a * a} = ${a}²`,
              ],
              why: `BO הוא חצי מ־BD: ${E`${c}² − ${b}² = ${a * a} = ${a}²`}.`,
            };
          },
        },
        {
          name: 'שטח דלתון',
          q(r) {
            const [a, c, b] = r.find(() => [r.int(3, 8), r.int(7, 15), r.int(4, 9)], ([x, y, z]) => y > 1.3 * x && z < 1.2 * y), s = (a + c) * b;
            return {
              ask: `ABCD הוא דלתון: ${len('AB', 'AD')} ו־${len('CB', 'CD')}. האורך של האלכסון BD הוא ${2 * b} ${cm}. מה השטח של הדלתון?`,
              fig: (f) => kite(f, a, c, b).at({ O: [0, 0] }).row('AOC').row('BOD').shape('ABCD').eq('AB AD', true).eq('BC CD', true).hold('BD').give('AO OC'),
              answer: s, unit: sq,
              slips: [
                [2 * s, 'שכחתם לחלק ב־2. מכפלת האלכסונים היא השטח של המלבן שחוסם את הדלתון.', 'AO OC BO OD'],
                [a * b, 'זה השטח של המשולש ABD בלבד. חסר המשולש CBD.', 'AO'],
                [c * b, 'זה השטח של המשולש CBD בלבד. חסר המשולש ABD.', 'OC'],
                [s / 2, 'חילקתם ב־2 פעמיים. שטח הדלתון הוא חצי ממכפלת האלכסונים.', 'AO OC BO OD'],
              ],
              checks: [
                ['האלכסונים בדלתון מאונכים. מה אורך האלכסון AC?', 'AO OC'],
                `${E`AC = ${a} + ${c} = ${a + c}`}. השטח הוא חצי ממכפלת האלכסונים.`,
                E`${a + c} · ${2 * b} : 2 = ${s}`,
              ],
              why: `חצי ממכפלת האלכסונים: ${E`${a + c} · ${2 * b} : 2 = ${s}`}.`,
            };
          },
        },
        {
          name: 'צלע מתוך היקף',
          q(r) {
            const [x, y, h] = r.find(() => [r.int(5, 11), r.int(8, 18), r.int(4, 9)], ([p, q, z]) => q - p >= 2 && z < 0.92 * p && z > 0.55 * p), p = 2 * (x + y);
            return {
              ask: `ההיקף של הדלתון ABCD הוא ${p} ${cm}, ${len('AB', 'AD')} ו־${len('CB', 'CD')}. מה אורך הצלע BC?`,
              fig: (f) => kite(f, Math.sqrt(x * x - h * h), Math.sqrt(y * y - h * h), h).shape('ABCD').eq('AB AD').eq('BC CD').give('AB').hold('BC').ask('BC'),
              answer: y, unit: cm,
              slips: [
                [2 * y, 'זה האורך של BC ו־CD ביחד. הן שוות, ולכן מחלקים ב־2.', 'BC CD'],
                [p - x, 'הורדתם רק את AB. גם AD באותו אורך.', 'AB AD'],
                [p / 4, 'חילקתם ב־4. זה נכון רק כשכל ארבע הצלעות שוות.', 'AB BC'],
              ],
              checks: [
                ['אילו צלעות שוות ל־AB, ואילו שוות ל־BC?', 'AB AD BC CD'],
                `מורידים את AB ו־AD: ${E`${p} − 2 · ${x} = ${2 * y}`}.`,
                E`${2 * y} : 2 = ${y}`,
              ],
              why: E`(${p} − 2 · ${x}) : 2 = ${y}`,
            };
          },
        },
        {
          name: 'משימה: דלתון שנשאר דלתון',
          q(r) {
            const k = r.int(4, 9) * 10;
            return {
              ask: 'ציירו דלתון שנשאר דלתון גם כשגוררים את הפינות שלו.',
              tool: 'polygon',
              test: (M) => keeps(M, 'דלתון', isKite, ['שני זוגות של צלעות סמוכות שוות', (p) => `אורכי הצלעות שלכם לפי הסדר: ${B.list(p.sides)}. בוחרים שתי צלעות סמוכות ולוחצים «שווים», ואז אותו דבר עם הזוג השני.`]),
              solve(M) { kite(new L.Fig(M), 20, k, 24).shape('ABCD').eq('AB AD').eq('BC CD'); },
              checks: ['בדלתון יש שני זוגות של צלעות סמוכות שוות. כמה פעמים צריך ללחוץ «שווים»?'],
              why: 'ציירו את שני האלכסונים וגררו פינה: הם תמיד מאונכים.',
            };
          },
        },
      ],
    },

    /* ---------- isosceles triangles: the converse theorems ---------- */
    {
      id: 'isosceles9',
      title: 'שווה שוקיים: משפטים הפוכים',
      when: 'אוקטובר',
      about: 'גובה שהוא גם תיכון או חוצה זווית, וזוויות שוות מול צלעות שוות',
      pic: 2,
      items: [
        {
          name: 'מה אפשר להסיק',
          q(r) {
            const k = r.yes(), w = r.int(18, 28), h = r.int(34, 46), a = Math.round(Math.atan(w / h) / G.DEG);
            return {
              ask: k ? 'הקטע AD הוא גם גובה וגם תיכון לצלע BC. מה אפשר להסיק?' : 'הקטע AD הוא גובה לצלע BC, והוא גם חוצה את הזווית BAC. מה אפשר להסיק?',
              fig: (f) => (k ? tent(f, w, h).perp('BD AD').eq('BD DC') : tent(f, h * Math.tan(a * G.DEG), h).perp('BD AD').give('BAD CAD')),
              options: [
                [len('AB', 'AC')],
                [len('AB', 'BC'), 'הקטע AD יוצא מהקודקוד A, ולכן הוא מלמד על שתי הצלעות שיוצאות מ־A: AB ו־AC.', 'AB AC'],
                ['הזווית BAC ישרה', 'הזווית הישרה נמצאת ליד D. הזווית BAC יכולה להיות בכל גודל.', 'AB AC'],
                ['המשולש ABC שווה צלעות', 'זה יותר מדי. הבסיס BC יכול להיות קצר או ארוך מהשוקיים.', 'BD DC'],
              ],
              checks: [['השוו את המשולשים ABD ו־ACD. מה שווה בהם?', 'BD DC AD']],
              why: `המשולשים ABD ו־ACD חופפים לפי ${k ? 'צ.ז.צ' : 'ז.צ.ז'}, ולכן AB ו־AC שוות.`,
            };
          },
        },
        {
          name: 'איך מוכיחים',
          q(r) {
            const k = r.int(0, 1), w = r.int(18, 28), h = r.int(34, 46), a = Math.round(Math.atan(w / h) / G.DEG);
            const no = k === 0
              ? [null, 'ידועה רק זווית אחת שווה בכל משולש: הזווית הישרה ליד D.', `עוד לא ידוע ש־${len('AB', 'AC')}. זה מה שרוצים להוכיח.`]
              : ['ידועה רק צלע אחת שווה: AD המשותפת.', null, 'ידועה רק צלע אחת שווה: AD המשותפת.'];
            return {
              ask: `${k === 0 ? 'הקטע AD הוא גם גובה וגם תיכון לצלע BC.' : 'הקטע AD הוא גובה לצלע BC, והוא גם חוצה את הזווית BAC.'} לפי איזה משפט המשולשים ABD ו־ACD חופפים?`,
              fig: (f) => (k === 0 ? tent(f, w, h).perp('BD AD').eq('BD DC') : tent(f, h * Math.tan(a * G.DEG), h).perp('BD AD').give('BAD CAD')),
              options: THEOREMS.map((t, i) => (i === k ? [t] : [t, no[i], ['AD', 'AD BD', 'AB AC'][i]])),
              checks: [['רשמו מה שווה בשני המשולשים: מה נתון, ומה משותף לשניהם?', 'AD BD DC']],
              why: k === 0 ? 'BD ו־DC שוות, הזוויות ליד D ישרות, ו־AD משותפת.' : 'הזוויות ליד A שוות, AD משותפת, והזוויות ליד D ישרות.',
            };
          },
        },
        {
          name: 'היקף לפי חצי משולש',
          q(r) {
            const [b, h, c] = triple(r, 26);
            return {
              ask: 'הקטע AD הוא גם גובה וגם תיכון לצלע BC. מה ההיקף של המשולש ABC?',
              fig: (f) => tent(f, b, h).perp('BD AD').eq('BD DC').give('AB BD'),
              answer: 2 * (b + c), unit: cm,
              slips: [
                [b + c, 'חיברתם רק את AB ו־BD. זה חצי מההיקף.', 'AC DC'],
                [2 * c + b, 'ספרתם רק חצי מהבסיס. D היא האמצע של BC.', 'DC'],
                [c + 2 * b, 'שכחתם את הצלע AC. היא שווה ל־AB.', 'AC'],
                [b + c + h, 'זה ההיקף של המשולש ABD. שאלנו על המשולש ABC.', 'AD'],
              ],
              checks: [
                ['אם גובה הוא גם תיכון, המשולש שווה שוקיים. איזו צלע שווה ל־AB?', 'AB AC'],
                [`הבסיס הוא ${E`2 · ${b} = ${2 * b}`}, ו־AC היא ${c}.`, 'BD DC'],
                E`${c} + ${c} + ${2 * b} = ${2 * (b + c)}`,
              ],
              why: `המשולש שווה שוקיים: ${E`${c} + ${c} + ${2 * b} = ${2 * (b + c)}`}.`,
            };
          },
        },
        {
          name: 'צלעות עם נעלם',
          q(r) {
            const v = r.int(50, 72), [x, p, s, q, t] = r.find(() => { const y = r.int(3, 9), a = r.int(2, 4), b = a + r.int(1, 3), c = r.int(1, 9); return [y, a, b, c, b * y - a * y - c]; }, ([, , , , z]) => z >= 1 && z <= 15), l = p * x + q;
            const one = E`${p}x + ${q}`, two = E`${s}x − ${t}`;
            return {
              ask: `במשולש ABC הזוויות ABC ו־ACB שוות. נתון ש־AB באורך ${one}, ו־AC באורך ${two}. מה הערך של x?`,
              fig: (f) => f.asa('BCA', 40, v, v).shape('ABC').give('ABC ACB'),
              answer: x, unit: '',
              slips: [
                [l, 'זה האורך של הצלעות AB ו־AC. שאלנו על x.', 'AB AC'],
                [Math.abs(t - q) / (s - p), `בדקו את הסימן כשמעבירים את ${t} לאגף השני: מחברים אותו ל־${q}.`],
                [(t + q) / (s + p), `בדקו את הסימן כשמעבירים את ${E`${p}x`} לאגף השני: מחסרים אותו מ־${E`${s}x`}.`],
              ],
              checks: [
                ['מול זוויות שוות נמצאות צלעות שוות. אילו צלעות שוות כאן?', 'AB AC'],
                `כתבו משוואה: ${E`${p}x + ${q} = ${s}x − ${t}`}.`,
                `${E`${s - p}x = ${q + t}`}, ולכן ${E`x = ${x}`}.`,
              ],
              why: `AB ו־AC שוות, כי הן מול זוויות שוות: ${E`${p}x + ${q} = ${s}x − ${t}`}, ולכן ${E`x = ${x}`}.`,
            };
          },
        },
        {
          name: 'שרשרת של זוויות',
          q(r) {
            const b = r.find(() => r.int(28, 37), (x) => x !== 30), d = r.int(4, 14), z = 180 - 4 * b;
            return {
              ask: 'הנקודה D נמצאת על הצלע BC. מה אורך הצלע AC?',
              fig: (f) => f.at({ B: [0, 0], D: [d, 0], C: [d + 2 * d * Math.cos(2 * b * G.DEG), 0], A: at(b, 2 * d * Math.cos(b * G.DEG)) }).row('BDC').lines('AB AC AD').give('ABC BAD DAC BD').ask('AC'),
              answer: d, unit: cm,
              slips: [
                [2 * d, 'חיברתם את BD ו־AD. הן שוות זו לזו, ומשם ממשיכים לצלע AC.', 'AD'],
                [b, 'זו מידה של זווית. שאלנו על האורך של AC.', 'AC'],
              ],
              checks: [
                [`במשולש ABD יש שתי זוויות של ${b}°. אילו צלעות שוות בו?`, 'ABC BAD'],
                [`${len('AD', 'BD')}. הזווית ADC חיצונית למשולש ABD, ולכן היא ${E`${b} + ${b} = ${2 * b}`} מעלות.`, 'AD'],
                [`במשולש ADC גם הזווית ליד C היא ${2 * b}°, ולכן ${E`AC = AD = ${d}`}.`, 'AC AD'],
              ],
              why: `הזוויות ליד D וליד C במשולש ADC הן ${2 * b}°, ולכן ${E`AC = AD = BD = ${d}`}.`,
            };
          },
        },
        {
          name: 'משימה: תיכון שהוא גובה',
          q(r) {
            const h = r.int(3, 6) * 10;
            return {
              ask: 'ציירו משולש, ובו תיכון שהוא גם גובה.',
              tool: 'polygon',
              test(M) {
                const tri = B.H.polys(M, 3), all = [];
                for (const p of tri) p.ids.forEach((v, i) => {
                  const a = p.P[(i + 1) % 3], b = p.P[(i + 2) % 3], s = G.dist(a, b);
                  for (const l of B.from(M, B.lines(M), v)) {
                    const e = B.far(l, v), q = M.pt(e);
                    if (p.ids.includes(e) || G.distToSeg(q, a, b) > 0.004 * s) continue;
                    const u = G.dist(a, q), w = G.dist(q, b), t = G.angleAt(q, M.pt(v), u > w ? a : b) / G.DEG;
                    all.push({ u, w, t, mid: near(u, w, 0.006 * s), up: near(t, 90, 0.1) });
                  }
                });
                const x = B.H.best(all, (o) => (o.mid ? 2 : 0) + (o.up ? 1 : 0));
                return [
                  ['משולש סגור', !!tri.length, B.open3],
                  ['קטע מקודקוד לצלע שמולו', !!x, 'בכלי «קטע» לוחצים על קודקוד, ואז על הצלע שמולו.'],
                  ['הוא מגיע לאמצע הצלע', !!x && x.mid, () => `הקטע שלכם מחלק את הצלע ל־${n(x.u)} ול־${n(x.w)}. בוחרים את הקצה ואת הצלע ולוחצים «אמצע».`],
                  ['הוא מאונך לצלע', !!x && x.up, () => `הזווית בין הקטע לצלע היא ${deg(x.t)}. בוחרים את שניהם ולוחצים «מאונכים».`],
                ];
              },
              solve(M) { const f = new L.Fig(M); f.at({ A: [30, h], B: [0, 0], C: [60, 0], D: [30, 0] }).shape('ABC').lines('AD'); },
              checks: ['ציירו משולש, ואז קטע מקודקוד לאמצע הצלע שמולו. מה עוד חסר כדי שהוא יהיה גובה?'],
              why: 'מדדו את שתי הצלעות שיוצאות מהקודקוד: הן שוות. תיכון שהוא גובה קיים רק במשולש שווה שוקיים.',
            };
          },
        },
      ],
    },

    /* ---------- sides against angles, and half of an equilateral triangle ---------- */
    {
      id: 'sides9',
      title: 'צלעות וזוויות, ומשולש 30°, 60°, 90°',
      when: 'נובמבר',
      about: 'הצלע הגדולה מול הזווית הגדולה, והניצב שמול 30°',
      pic: 2,
      items: [
        {
          name: 'הצלע הארוכה ביותר',
          q(r) {
            const [a, b] = r.find(() => [r.int(46, 72), r.int(46, 72)], ([x, y]) => { const z = 180 - x - y; return Math.min(Math.abs(x - y), Math.abs(y - z), Math.abs(x - z)) >= 5 && z > 40; }), g = [a, b, 180 - a - b], S = ['BC', 'AC', 'AB'], V = ['BAC', 'ABC', 'ACB'];
            const top = g.indexOf(Math.max(...g)), wrong = {};
            S.forEach((s, i) => { if (i !== top) wrong[s] = `מול הצלע ${s} נמצאת הזווית ${V[i]}, והיא ${g[i]}°. יש במשולש זווית גדולה יותר.`; });
            return {
              ask: 'לחצו בציור על הצלע הארוכה ביותר במשולש ABC, לפי הזוויות.',
              fig: (f) => f.asa('ABC', 52, a, b, r.pick([0, 70, 160, 220])).shape('ABC').give('BAC ABC'),
              want: S[top],
              wrong,
              checks: [[`חשבו קודם את הזווית השלישית: ${E`180 − ${a} − ${b} = ${g[2]}`}. מול איזו צלע נמצאת הזווית הגדולה?`, 'BAC ABC']],
              why: `הזוויות הן ${a}°, ${b}° ו־${g[2]}°. מול הגדולה מביניהן, ${V[top]}, נמצאת הצלע ${S[top]}.`,
            };
          },
        },
        {
          name: 'הזווית הגדולה ביותר',
          q(r) {
            const [c, a, b] = r.find(() => [r.int(6, 14), r.int(6, 14), r.int(6, 14)], ([x, y, z]) => x !== y && y !== z && x !== z && x + y > z + 2 && y + z > x + 2 && x + z > y + 2), s = [a, b, c], S = ['BC', 'AC', 'AB'], V = ['BAC', 'ABC', 'ACB'], top = s.indexOf(Math.max(...s));
            return {
              ask: 'איזו זווית היא הגדולה ביותר במשולש ABC?',
              fig: (f) => f.sss('ABC', c, a, b).shape('ABC').give('AB BC CA'),
              options: V.map((v, i) => (i === top ? [`הזווית ${v}`] : [`הזווית ${v}`, `מול הזווית ${v} נמצאת הצלע ${S[i]}, ואורכה ${s[i]}. יש צלע ארוכה יותר.`, S[i]])),
              checks: [['מי הצלע הארוכה ביותר, ואיזו זווית נמצאת מולה?', 'AB BC CA']],
              why: `הצלע הארוכה ביותר היא ${S[top]}, והזווית שמולה היא ${V[top]}.`,
            };
          },
        },
        {
          name: 'הניצב שמול 30°',
          q(r) {
            const b = r.int(3, 14), c = 2 * b, back = r.yes(), other = b * Math.sqrt(3);
            return {
              ask: back ? 'המשולש ABC ישר זווית. מה אורך היתר AB?' : 'המשולש ABC ישר זווית. מה אורך הניצב BC?',
              fig: (f) => (back ? right(f, c, 30).give('BAC BC').ask('AB') : right(f, c, 30).give('BAC AB').ask('BC')),
              answer: back ? c : b, unit: cm,
              slips: back ? [
                [b / 2, 'חילקתם ב־2. היתר הוא הצלע הארוכה ביותר, ולכן הוא גדול מ־BC.', 'AB'],
                [b * b, 'העליתם בריבוע. היתר גדול פי 2 מהניצב שמול הזווית של 30°.', 'BC'],
              ] : [
                [c, 'זה אורך היתר. הניצב שמול הזווית של 30° הוא חצי ממנו.', 'AB'],
                [2 * c, 'כפלתם ב־2. ניצב קצר מהיתר, ולכן מחלקים.', 'AB'],
                [(v) => near(v, other, 0.06), 'זה האורך של AC, הניצב שליד הזווית של 30°. שאלנו על BC, שנמצא מולה.', 'AC'],
              ],
              checks: [
                ['במשולש ישר זווית, הניצב שמול הזווית של 30° שווה לחצי מהיתר. מי נמצא כאן מול הזווית?', 'BAC BC'],
                back ? E`2 · ${b} = ${c}` : E`${c} : 2 = ${b}`,
              ],
              why: `הניצב שמול הזווית של 30° הוא חצי מהיתר: ${back ? E`2 · ${b} = ${c}` : E`${c} : 2 = ${b}`}.`,
            };
          },
        },
        {
          name: 'ניצב שהוא חצי מהיתר',
          q(r) {
            const b = r.int(3, 14), small = r.yes(), x = small ? 30 : 60, name = small ? 'BAC' : 'ABC';
            return {
              ask: `המשולש ABC ישר זווית. כמה מעלות יש בזווית ${name}?`,
              fig: (f) => right(f, 2 * b, 30).give('AB BC').ask(name),
              answer: x, unit: '°',
              slips: [
                [90 - x, small ? 'זו הזווית ABC. הזווית של 30° נמצאת מול הניצב שהוא חצי מהיתר.' : 'זו הזווית BAC, שנמצאת מול הניצב BC. הזווית ABC משלימה אותה ל־90°.', small ? 'BC' : 'BC AC'],
                [45, 'זה נכון רק כששני הניצבים שווים. בדקו את היחס בין BC ליתר.', 'BC AB'],
              ],
              checks: [
                [`השוו בין הניצב BC ליתר AB: ${E`${2 * b} : ${b} = 2`}.`, 'BC AB'],
                ['אם ניצב שווה לחצי מהיתר, הזווית שמולו היא 30°.', 'BC'],
                small ? 'הזווית BAC נמצאת מול BC, ולכן היא 30°.' : `הזווית BAC היא 30°, ולכן ${E`ABC = 90 − 30 = 60`}.`,
              ],
              why: small ? 'BC הוא חצי מהיתר, ולכן הזווית שמולו היא 30°.' : `BC הוא חצי מהיתר, ולכן הזווית שמולו היא 30°, והזווית ABC היא ${E`90 − 30 = 60`} מעלות.`,
            };
          },
        },
        {
          name: 'גובה ליתר',
          q(r) {
            const k = r.int(2, 8);
            return {
              ask: 'במשולש ABC הזווית ACB ישרה, ו־CD הוא הגובה ליתר. מה אורך הקטע DB?',
              fig: (f) => f.at({ A: [0, 0], D: [3 * k, 0], B: [4 * k, 0], C: [3 * k, Math.sqrt(3) * k] }).row('ADB').lines('AC BC CD').perp('AC BC').perp('AD CD').give('AB BAC').ask('DB'),
              answer: k, unit: cm,
              slips: [
                [2 * k, 'זה האורך של BC, חצי מהיתר. נשאר עוד צעד: המשולש BCD.', 'BC'],
                [3 * k, 'זה האורך של AD. שאלנו על DB.', 'AD'],
                [(4 * k) / 3, 'חילקתם ב־3. השתמשתם פעמיים בחצי: פעם במשולש ABC ופעם במשולש BCD.', 'BC'],
              ],
              checks: [
                [`במשולש ABC הניצב BC נמצא מול הזווית של 30°. לכן ${E`BC = ${4 * k} : 2 = ${2 * k}`}.`, 'BC BAC'],
                ['במשולש BCD הזווית ליד B היא 60°, ולכן הזווית BCD היא 30°. מי נמצא מולה?', 'CD DB BC'],
                E`DB = ${2 * k} : 2 = ${k}`,
              ],
              why: `BC הוא חצי מ־AB, ו־DB הוא חצי מ־BC: ${E`${4 * k} : 2 : 2 = ${k}`}.`,
            };
          },
        },
        {
          name: 'הניצב השני',
          q(r) {
            const b = r.int(3, 12), c = 2 * b, v = b * Math.sqrt(3);
            return {
              ask: 'המשולש ABC ישר זווית. מה אורך הניצב AC? אפשר לעגל לספרה אחת אחרי הנקודה.',
              fig: (f) => right(f, c, 30).give('BAC AB').ask('AC'),
              answer: v, unit: cm, tol: 0.06,
              slips: [
                [b, 'זה האורך של BC, הניצב שמול הזווית של 30°. עכשיו אפשר למצוא את AC בעזרת פיתגורס.', 'BC'],
                [3 * b * b, 'זה הריבוע של AC. נשאר להוציא שורש.', 'AC'],
                [b * Math.sqrt(5), 'חיברתם את הריבועים. AB הוא היתר, ולכן מחסרים.', 'AB'],
              ],
              checks: [
                [`קודם מוצאים את BC: ${E`${c} : 2 = ${b}`}.`, 'BC BAC'],
                E`AC² = ${c}² − ${b}² = ${3 * b * b}`,
                E`AC = √${3 * b * b} ≈ ${v}`,
              ],
              why: `BC הוא ${b}, ולפי פיתגורס ${E`AC = √(${c}² − ${b}²) ≈ ${v}`}.`,
            };
          },
        },
        {
          name: 'משימה: חצי משולש שווה צלעות',
          q(r) {
            const c = r.pick([10, 20, 30, 40, 50]);
            return {
              ask: `ציירו משולש שהזוויות שלו 30°, 60° ו־90°, והיתר שלו ${c}.`,
              view: [0.5 * c, 0.3 * c, 1.9 * c],
              tool: 'polygon',
              test(M) {
                const fit = (p) => [90, 30].filter((v) => B.has(p.angles, v)).length, long = (p) => Math.max(...p.sides), size = (p) => near(long(p), c, 0.002 * c);
                const p = B.best(M, 3, (x) => 2 * fit(x) + (size(x) ? 1 : 0));
                const show = () => `הזוויות במשולש שלכם: ${B.list(p.angles, deg)}.`;
                return [
                  ['משולש סגור', !!p, B.open3],
                  ['זווית ישרה', !!p && B.has(p.angles, 90), () => `${show()} בוחרים שתי צלעות ולוחצים «מאונכים».`],
                  ['זווית של 30°', !!p && B.has(p.angles, 30), () => `${show()} בכלי «מדידה» לוחצים על שתי צלעות שנפגשות ואז במקום ריק, ומקלידים 30.`],
                  [`יתר באורך ${c}`, !!p && size(p), () => `הצלע הארוכה שלכם היא באורך ${n(long(p))}. לחצו עליה והקלידו ${c}.`],
                ];
              },
              solve(M) { right(new L.Fig(M), c, 30); },
              checks: ['מתחילים מזווית ישרה, ממשיכים לזווית של 30°, ובסוף קובעים את אורך היתר.'],
              why: `הניצב הקצר קבע את עצמו: ${E`${c} : 2 = ${c / 2}`}. לחצו עליו ובדקו.`,
            };
          },
        },
      ],
    },

    /* ---------- trapezoids ---------- */
    {
      id: 'trapezoid',
      title: 'ישרים מקבילים וטרפז',
      when: 'נובמבר–דצמבר',
      about: 'מתי ישרים מקבילים, זוויות בטרפז, וטרפז שווה שוקיים',
      pic: 4,
      items: [
        {
          name: 'האם הישרים מקבילים',
          q(r) {
            const t = r.find(() => r.int(52, 128), (x) => Math.abs(x - 90) > 10), z = r.yes() ? 0 : r.pick([-6, -5, -4, 4, 5, 6]), k = r.int(0, 2), one = ['GEB', 'AEF', 'BEF'][k], a = k === 2 ? 180 - t : t, b = t - z;
            const name = ['מתאימות', 'מתחלפות'][k], yes = z === 0;
            const say = k === 2 ? `הסכום של הזוויות BEF ו־EFD הוא ${E`${a} + ${b} = ${a + b}`}` : `הזוויות ${one} ו־EFD הן ${name}, ${yes ? `ושתיהן ${a}°` : `אבל אחת ${a}° והשנייה ${b}°`}`;
            return {
              ask: 'האם הישרים AB ו־CD מקבילים?',
              fig(f) {
                const u = at(t, 1), h = 20 / u[1], go = (s) => [u[0] * s, u[1] * s], e = go(h), d = go(-h), w = at(z, 46);
                f.at({ E: e, F: d, G: go(h + 24), H: go(-h - 24), A: [e[0] - 46, e[1]], B: [e[0] + 46, e[1]], C: [d[0] - w[0], d[1] - w[1]], D: [d[0] + w[0], d[1] + w[1]] }).row('AEB').row('CFD').row('GEFH').give(one + ' EFD');
              },
              options: yes
                ? [['כן'], ['לא', `${say}. ${k === 2 ? 'זה בדיוק 180°, ולכן הישרים מקבילים.' : 'הן שוות, ולכן הישרים מקבילים.'}`, `${one} EFD`]]
                : [['לא'], ['כן', `${say}. ${k === 2 ? 'כדי שהישרים יהיו מקבילים, הסכום חייב להיות 180°.' : 'כדי שהישרים יהיו מקבילים, הן חייבות להיות שוות.'}`, `${one} EFD`]],
              checks: [[k === 2 ? 'הזוויות BEF ו־EFD נמצאות בין שני הישרים, באותו צד של החותך. מה צריך להיות הסכום שלהן?' : `איך נקרא זוג הזוויות ${one} ו־EFD? מה צריך להיות נכון עליהן כדי שהישרים יהיו מקבילים?`, `${one} EFD`]],
              why: `${say}. ${yes ? 'לכן הישרים מקבילים.' : 'לכן הישרים לא מקבילים, ואם ממשיכים אותם הם נפגשים.'}`,
            };
          },
        },
        {
          name: 'זוויות ליד אותה שוק',
          q(r) {
            const a = r.find(() => r.int(48, 82), (x) => x !== 60), h = 34, p = h / Math.tan(a * G.DEG), b = r.int(24, 32), c = r.int(10, 18);
            return {
              ask: 'ABCD הוא טרפז: AB מקביל ל־DC. כמה מעלות יש בזווית ADC?',
              fig: (f) => f.at({ A: [0, 0], B: [p + b + c, 0], C: [p + b, h], D: [p, h] }).shape('ABCD').par('AB DC').give('DAB').ask('ADC'),
              answer: 180 - a, unit: '°',
              slips: [
                [a, 'הזוויות DAB ו־ADC לא שוות: אחת חדה והשנייה קהה. הן נמצאות בין ישרים מקבילים, באותו צד של החותך AD.', 'AD'],
                [360 - a, 'השלמתם ל־360°. שתי הזוויות שליד השוק AD הן ביחד 180°.', 'AD'],
                [90 - a, 'השלמתם ל־90°. שתי הזוויות שליד השוק AD הן ביחד 180°.', 'AD'],
              ],
              checks: [
                ['המשיכו את AD מעבר ל־D. לאיזו זווית שם שווה הזווית DAB, כשהבסיסים מקבילים?', 'AD AB DC'],
                E`ADC = 180 − ${a} = ${180 - a}`,
              ],
              why: `הבסיסים מקבילים, ולכן הזוויות שליד כל שוק משלימות ל־180°: ${E`180 − ${a} = ${180 - a}`}.`,
            };
          },
        },
        {
          name: 'טרפז שווה שוקיים',
          q(r) {
            const a = r.find(() => r.int(50, 80), (x) => x !== 60), h = 34, p = h / Math.tan(a * G.DEG), b = r.int(20, 34);
            return {
              ask: `ABCD הוא טרפז: AB מקביל ל־DC, ו־${len('AD', 'BC')}. כמה מעלות יש בזווית BCD?`,
              fig: (f) => trapeze(f, 2 * p + b, b, h).shape('ABCD').par('AB DC').eq('AD BC').give('DAB').ask('BCD'),
              answer: 180 - a, unit: '°',
              slips: [
                [a, 'הזווית ששווה ל־DAB היא ABC, שליד אותו בסיס. שאלנו על BCD.', 'AB'],
                [360 - 2 * a, 'זה הסכום של שתי הזוויות שליד הבסיס DC. הן שוות, ולכן מחלקים ב־2.', 'DC'],
              ],
              checks: [
                ['בטרפז שווה שוקיים הזוויות שליד אותו בסיס שוות. כמה מעלות יש בזווית ABC?', 'DAB AB'],
                ['הזוויות ABC ו־BCD נמצאות ליד השוק BC. מה הסכום שלהן?', 'BC'],
                E`180 − ${a} = ${180 - a}`,
              ],
              why: `ABC שווה ל־DAB, ו־BCD משלימה אותה ל־180°: ${E`180 − ${a} = ${180 - a}`}.`,
            };
          },
        },
        {
          name: 'אלכסונים בטרפז שווה שוקיים',
          q(r) {
            const [a, b, h, d, o] = r.pick(DIAGONALS);
            return {
              ask: `ABCD הוא טרפז: AB מקביל ל־DC, ו־${len('AD', 'BC')}. האורך של האלכסון AC הוא ${d} ${cm}. מה אורך הקטע DO?`,
              fig(f) { const z = a / (a + b); trapeze(f, a, b, h).at({ O: [((a + b) / 2) * z, h * z] }).row('AOC').row('BOD').shape('ABCD').par('AB DC').eq('AD BC').hold('AC').give('AO').ask('DO'); },
              answer: d - o, unit: cm,
              slips: [
                [o, 'זה האורך של BO, ששווה ל־AO. שאלנו על DO.', 'BO'],
                [d / 2, 'בטרפז האלכסונים לא חוצים זה את זה. O לא נמצאת באמצע.', 'AO OC'],
                [d, 'זה האורך של האלכסון BD כולו. שאלנו רק על החלק DO.', 'BO OD'],
              ],
              checks: [
                ['בטרפז שווה שוקיים האלכסונים שווים, וגם AO ו־BO שוות. מה אורך BD?', 'BO OD'],
                E`DO = BD − BO = ${d} − ${o} = ${d - o}`,
              ],
              why: `${E`BD = AC = ${d}`} ו־${E`BO = AO = ${o}`}, ולכן ${E`DO = ${d} − ${o} = ${d - o}`}.`,
            };
          },
        },
        {
          name: 'גובה של טרפז',
          q(r) {
            const [d, h, c] = r.pick([[3, 4, 5], [6, 8, 10], [5, 12, 13], [4, 3, 5], [8, 6, 10], [9, 12, 15]]), b = r.int(4, 13), a = b + 2 * d;
            return {
              ask: `ABCD הוא טרפז שווה שוקיים, ו־DE הוא הגובה שלו. מה אורך הגובה?`,
              fig: (f) => trapeze(f, a, b, h).at({ E: [d, 0] }).row('AEB').lines('BC CD DA DE').par('EB DC', true).eq('AD BC').perp('AE DE').give('AB DC AD').ask('DE'),
              answer: h, unit: cm,
              slips: [
                [(v) => c * c > 4 * d * d && Math.abs(v - Math.sqrt(c * c - 4 * d * d)) < 0.06, 'השתמשתם בכל ההפרש בין הבסיסים. הוא מתחלק שווה בשווה לשני הצדדים, ולכן AE הוא רק חצי ממנו.', 'AE'],
                [c - d, 'חיסרתם את האורכים עצמם. מחסרים את הריבועים שלהם, ואז מוציאים שורש.', 'AD AE'],
                [h * h, 'זה הריבוע של הגובה. נשאר להוציא שורש.', 'DE'],
                [d, 'זה האורך של AE. עכשיו אפשר למצוא את DE בעזרת פיתגורס.', 'AE'],
              ],
              checks: [
                [`ההפרש בין הבסיסים הוא ${E`${a} − ${b} = ${2 * d}`}. הוא מתחלק שווה בשווה לשני הצדדים. מה אורך AE?`, 'AE'],
                `${len('AE', d)}, והיתר במשולש AED הוא ${c}.`,
                E`${c}² − ${d}² = ${h * h} = ${h}²`,
              ],
              why: `${E`AE = (${a} − ${b}) : 2 = ${d}`}, ואז ${E`${c}² − ${d}² = ${h}²`}.`,
            };
          },
        },
        {
          name: 'שטח של טרפז שווה שוקיים',
          q(r) {
            const [d, h, c] = r.pick([[3, 4, 5], [6, 8, 10], [5, 12, 13], [4, 3, 5], [8, 6, 10]]), b = r.int(3, 12), a = b + 2 * d, s = ((a + b) * h) / 2;
            return {
              ask: 'ABCD הוא טרפז שווה שוקיים. מה השטח שלו?',
              fig: (f) => trapeze(f, a, b, h).shape('ABCD').par('AB DC').eq('AD BC').give('AB DC AD'),
              answer: s, unit: sq,
              slips: [
                [((a + b) * c) / 2, 'השתמשתם בשוק AD במקום בגובה. הגובה מאונך לבסיסים, והוא קצר יותר.', 'AD'],
                [(a + b) * h, 'שכחתם לחלק ב־2.', 'AB DC'],
                [h, 'זה הגובה. עכשיו אפשר לחשב את השטח.', 'AB DC'],
                [a * h, 'השתמשתם רק בבסיס הגדול. שטח טרפז תלוי בשני הבסיסים.', 'DC'],
              ],
              checks: [
                ['כדי לחשב שטח צריך את הגובה. הורידו גובה מ־D: נוצר משולש ישר זווית שהיתר שלו AD.', 'AD'],
                `הניצב שעל הבסיס הוא ${E`(${a} − ${b}) : 2 = ${d}`}, והגובה: ${E`√(${c}² − ${d}²) = ${h}`}.`,
                E`(${a} + ${b}) · ${h} : 2 = ${s}`,
              ],
              why: `הגובה הוא ${h}, והשטח: ${E`(${a} + ${b}) · ${h} : 2 = ${s}`}.`,
            };
          },
        },
        {
          name: 'טרפז עם זווית של 60°',
          q(r) {
            const [b, c] = r.find(() => [r.int(3, 14), r.int(4, 14)], ([x, y]) => x !== y && y % 2 === 0 && x < 2.4 * y), p = 2 * b + 3 * c;
            return {
              ask: 'ABCD הוא טרפז שווה שוקיים. מה ההיקף שלו?',
              fig: (f) => trapeze(f, b + c, b, (c * Math.sqrt(3)) / 2).shape('ABCD').par('AB DC').eq('AD BC').give('DAB DC AD'),
              answer: p, unit: cm,
              slips: [
                [b + c, 'זה אורך הבסיס AB. עכשיו מחברים את כל ארבע הצלעות.', 'AB'],
                [2 * b + 2 * c, 'הבסיס AB ארוך יותר מ־DC. הורידו גבהים מ־D ומ־C וראו מה נוסף משני הצדדים.', 'AB DC'],
                [b + 2 * c, 'שכחתם את הבסיס AB.', 'AB'],
              ],
              checks: [
                ['הורידו גובה מ־D. במשולש שנוצר יש זווית של 60°, ולכן גם זווית של 30°. מה אורך הניצב שמולה?', 'AD DAB'],
                `בכל צד נוסף חצי מהשוק, ${E`${c} : 2 = ${c / 2}`}. לכן ${E`AB = ${b} + ${c} = ${b + c}`}.`,
                E`${b + c} + ${c} + ${b} + ${c} = ${p}`,
              ],
              why: `${E`AB = ${b} + 2 · ${c / 2} = ${b + c}`}, וההיקף: ${E`${b + c} + ${c} + ${b} + ${c} = ${p}`}.`,
            };
          },
        },
        {
          name: 'משימה: טרפז שווה שוקיים',
          q(r) {
            const k = r.int(2, 4) * 10;
            return {
              ask: 'ציירו טרפז שווה שוקיים, שנשאר כזה גם כשגוררים את הפינות שלו.',
              tool: 'polygon',
              test: (M) => {
                const [a, b, c] = keeps(M, 'טרפז שווה שוקיים', isTrapeze, ['שוקיים שוות', (p) => (isPara(p) ? 'יצאה מקבילית: גם שתי הצלעות האחרות מקבילות. גררו פינה, כדי שהבסיסים יהיו באורך שונה.' : `אורכי הצלעות שלכם לפי הסדר: ${B.list(p.sides)}. בוחרים את שתי הצלעות שלא מקבילות ולוחצים «שווים».`)], legs);
                const p = B.best(M, 4, (x) => (isTrapeze(x) ? 2 : 0) + (bases(x) != null || isPara(x) ? 1 : 0)), flat = !!p && (bases(p) != null || isPara(p));
                return [a, ['זוג אחד של צלעות נגדיות מקבילות', flat, 'בוחרים שתי צלעות נגדיות ולוחצים «מקבילים».'], b, c];
              },
              solve(M) { trapeze(new L.Fig(M), 70, 70 - k, 30).shape('ABCD').par('AB DC').eq('AD BC'); },
              checks: ['בטרפז שווה שוקיים יש שתי תכונות: הבסיסים מקבילים, והשוקיים שוות.'],
              why: 'ציירו את שני האלכסונים ומדדו אותם: הם שווים.',
            };
          },
        },
      ],
    },

    /* ---------- parallelograms ---------- */
    {
      id: 'parallelogram9',
      title: 'מקבילית',
      when: 'דצמבר–ינואר',
      about: 'צלעות, זוויות ואלכסונים, ומתי מרובע הוא מקבילית',
      pic: 2,
      items: [
        {
          name: 'זוויות במקבילית',
          q(r) {
            const d = r.int(20, 80, 2), a = 90 - d / 2;
            return {
              ask: `במקבילית ABCD הזווית ABC גדולה ב־${d}° מהזווית BAD. כמה מעלות יש בזווית BAD?`,
              fig: (f) => para(f, 56, 38, a).hold('BAD').ask('BAD'),
              answer: a, unit: '°',
              slips: [
                [180 - d, 'זה מה שנשאר אחרי שמורידים את ההפרש. עכשיו מחלקים ב־2, כי נשארו שתי זוויות שוות.', 'BAD'],
                [180 - a, 'זו הזווית הגדולה, ABC. שאלנו על BAD.', 'AB BC'],
                [180 - 2 * d, 'הורדתם את ההפרש פעמיים. רק אחת הזוויות גדולה יותר.', 'BAD'],
              ],
              checks: [
                ['הזוויות BAD ו־ABC נמצאות ליד הצלע AB. מה הסכום שלהן?', 'AB'],
                `אם מורידים מהסכום את ההפרש, נשארות שתי זוויות שוות: ${E`180 − ${d} = ${180 - d}`}.`,
                E`${180 - d} : 2 = ${a}`,
              ],
              why: `זוויות סמוכות במקבילית משלימות ל־180°: ${E`(180 − ${d}) : 2 = ${a}`}.`,
            };
          },
        },
        {
          name: 'צלעות עם נעלם',
          q(r) {
            const [x, p, s, q, t] = r.find(() => { const y = r.int(3, 9), a = r.int(2, 4), b = a + r.int(1, 3), c = r.int(1, 9); return [y, a, b, c, b * y - a * y - c]; }, ([, , , , z]) => z >= 1 && z <= 15), l = p * x + q;
            const one = E`${p}x + ${q}`, two = E`${s}x − ${t}`;
            return {
              ask: `ABCD היא מקבילית. נתון ש־AB באורך ${one}, ו־DC באורך ${two}. מה הערך של x?`,
              fig: (f) => para(f, 56, 36, r.int(58, 74)),
              answer: x, unit: '',
              slips: [
                [l, 'זה האורך של הצלעות AB ו־DC. שאלנו על x.', 'AB DC'],
                [Math.abs(t - q) / (s - p), `בדקו את הסימן כשמעבירים את ${t} לאגף השני: מחברים אותו ל־${q}.`],
                [(t + q) / (s + p), `בדקו את הסימן כשמעבירים את ${E`${p}x`} לאגף השני: מחסרים אותו מ־${E`${s}x`}.`],
              ],
              checks: [
                ['מה הקשר בין צלעות נגדיות במקבילית?', 'AB DC'],
                `כתבו משוואה: ${E`${p}x + ${q} = ${s}x − ${t}`}.`,
                `${E`${s - p}x = ${q + t}`}, ולכן ${E`x = ${x}`}.`,
              ],
              why: `צלעות נגדיות במקבילית שוות: ${E`${p}x + ${q} = ${s}x − ${t}`}, ולכן ${E`x = ${x}`}.`,
            };
          },
        },
        {
          name: 'היקף משולש בתוך מקבילית',
          q(r) {
            const [a, b, c] = r.find(() => [r.int(4, 10), r.int(4, 10), r.int(5, 13)], ([x, y, z]) => x !== y && z < x + y - 2 && z > Math.abs(x - y) + 2 && Math.abs(x * x + y * y - z * z) > 6);
            return {
              ask: `האלכסונים של המקבילית ABCD נפגשים בנקודה O. האורך של AC הוא ${2 * a} ${cm}, והאורך של BD הוא ${2 * b} ${cm}. מה ההיקף של המשולש AOB?`,
              fig(f) {
                const x = (c * c + a * a - b * b) / (2 * c), h = Math.sqrt(a * a - x * x);
                f.at({ A: [0, 0], B: [c, 0], O: [x, h], C: [2 * x, 2 * h], D: [2 * x - c, 2 * h] }).row('AOC').row('BOD').shape('ABCD').par('AB DC', true).par('AD BC', true).hold('AC BD').give('AB');
              },
              answer: a + b + c, unit: cm,
              slips: [
                [2 * a + 2 * b + c, 'השתמשתם באלכסונים השלמים. הצלעות של המשולש AOB הן רק חצי מכל אלכסון.', 'AO BO'],
                [a + b, 'חיברתם רק את AO ו־BO. חסרה הצלע AB.', 'AB'],
                [(2 * a + 2 * b + c) / 2, 'חילקתם גם את AB ב־2. רק האלכסונים נחצים.', 'AB'],
              ],
              checks: [
                ['האלכסונים במקבילית חוצים זה את זה. מה האורכים של AO ו־BO?', 'AO OC BO OD'],
                `${len('AO', a)}, ו־${len('BO', b)}.`,
                E`${a} + ${b} + ${c} = ${a + b + c}`,
              ],
              why: `האלכסונים חוצים זה את זה: ${E`${a} + ${b} + ${c} = ${a + b + c}`}.`,
            };
          },
        },
        {
          name: 'תנאי מספיק',
          q(r) {
            const t = r.int(58, 72), first = r.yes();
            return {
              ask: 'איזה תנאי מספיק כדי להיות בטוחים שמרובע הוא מקבילית?',
              fig: (f) => para(f, 54, 36, t),
              options: [
                [first ? 'זוג אחד של צלעות נגדיות שוות ומקבילות' : 'האלכסונים חוצים זה את זה'],
                ['זוג אחד של צלעות נגדיות מקבילות', 'זה לא מספיק: כך נראה כל טרפז.', 'AB DC'],
                ['זוג אחד של צלעות מקבילות, והזוג השני שוות', 'זה לא מספיק: גם טרפז שווה שוקיים הוא כזה.', 'AB DC AD BC'],
                ['האלכסונים שווים', 'זה לא מספיק: גם בטרפז שווה שוקיים האלכסונים שווים.', 'AB DC'],
              ],
              checks: [['נסו לצייר בדמיון מרובע שמקיים את התנאי, אבל הוא לא מקבילית. אם הצלחתם, התנאי לא מספיק.', 'AB DC']],
              why: first ? 'אם שתי צלעות נגדיות שוות וגם מקבילות, האלכסון יוצר שני משולשים חופפים לפי צ.ז.צ, ולכן גם הצלעות האחרות מקבילות.' : 'אם האלכסונים חוצים זה את זה, נוצרים שני זוגות של משולשים חופפים לפי צ.ז.צ, ולכן הצלעות הנגדיות מקבילות.',
            };
          },
        },
        {
          name: 'חוצה זווית במקבילית',
          q(r) {
            const [a, b] = r.find(() => [r.int(8, 18), r.int(4, 12)], ([x, y]) => x - y >= 2 && x !== 2 * y && y > 0.4 * x && y < 0.82 * x), t = r.int(29, 35) * 2;
            return {
              ask: 'במקבילית ABCD הקטע AE חוצה את הזווית DAB, והנקודה E נמצאת על DC. מה אורך הקטע EC?',
              fig(f) { const d = at(t, b); f.at({ A: [0, 0], B: [a, 0], D: d, E: [d[0] + b, d[1]], C: [d[0] + a, d[1]] }).row('DEC').lines('AB BC AD AE').par('AB DE', true).par('AD BC', true).hold('DAE EAB').give('AB AD').ask('EC'); },
              answer: a - b, unit: cm,
              slips: [
                [b, 'זה האורך של DE, כי המשולש ADE שווה שוקיים. שאלנו על EC.', 'DE'],
                [a / 2, 'הנקודה E לא נמצאת באמצע של DC. בדקו את הזוויות במשולש ADE.', 'DE EC'],
                [a + b, 'חיברתם. DC שווה ל־AB, והקטע EC הוא רק חלק ממנה.', 'DE EC'],
              ],
              checks: [
                ['הזוויות EAB ו־AED מתחלפות, ולכן הן שוות. איזו עוד זווית שווה להן?', 'AE AB DE'],
                [`AE חוצה את הזווית, ולכן במשולש ADE יש שתי זוויות שוות: ${E`DE = AD = ${b}`}.`, 'DE AD'],
                E`EC = ${a} − ${b} = ${a - b}`,
              ],
              why: `המשולש ADE שווה שוקיים, ולכן ${E`DE = ${b}`}: ${E`EC = ${a} − ${b} = ${a - b}`}.`,
            };
          },
        },
        {
          name: 'זווית עם האלכסון',
          q(r) {
            const [b, x] = r.find(() => [r.int(98, 124), r.int(22, 40)], ([p, q]) => { const y = 180 - p - q; return y > 20 && Math.abs(y - q) > 4; }), y = 180 - b - x;
            return {
              ask: 'ABCD היא מקבילית. כמה מעלות יש בזווית DAC?',
              fig(f) { const s = 50, h = (s * Math.sin(x * G.DEG)) / Math.sin(y * G.DEG); para(f, s, h, 180 - b).lines('AC').give('ABC BAC').ask('DAC'); },
              answer: y, unit: '°',
              slips: [
                [180 - b, 'זו הזווית DAB כולה. האלכסון AC מחלק אותה, וחלק אחד כבר ידוע.', 'AC BAC'],
                [x, 'האלכסון של מקבילית לא חייב לחצות את הזווית. זה קורה רק במעוין.', 'AC'],
                [b - x, 'הזווית BAC היא חלק מהזווית DAB, לא מהזווית ABC.', 'ABC'],
              ],
              checks: [
                ['כמה מעלות יש בזווית DAB כולה? היא וגם ABC נמצאות ליד הצלע AB.', 'AB ABC'],
                `${E`DAB = 180 − ${b} = ${180 - b}`}, והאלכסון מחלק אותה לשני חלקים.`,
                E`${180 - b} − ${x} = ${y}`,
              ],
              why: `${E`DAB = 180 − ${b} = ${180 - b}`}, ולכן ${E`DAC = ${180 - b} − ${x} = ${y}`}.`,
            };
          },
        },
        {
          name: 'משימה: מקבילית שנשארת מקבילית',
          q(r) {
            const k = r.int(2, 4) * 10;
            return {
              ask: 'ציירו מקבילית שנשארת מקבילית גם כשגוררים את הפינות שלה.',
              tool: 'polygon',
              test: (M) => keeps(M, 'מקבילית', isPara, ['כל שתי צלעות נגדיות מקבילות', () => 'בוחרים שתי צלעות נגדיות ולוחצים «מקבילים», ואז אותו דבר עם הזוג השני.']).map((g) => [g[0].replace('נשאר מקבילית כשגוררים אותו', 'נשארת מקבילית כשגוררים אותה'), g[1], typeof g[2] === 'string' ? g[2].replace('עכשיו זה', 'עכשיו זו') : g[2]]),
              solve(M) { para(new L.Fig(M), 60, k, 62); },
              checks: ['יש כמה דרכים: שני זוגות של צלעות מקבילות, שני זוגות של צלעות שוות, או זוג אחד שהוא גם וגם.'],
              why: 'ציירו את האלכסונים: הם חוצים זה את זה, גם כשגוררים.',
            };
          },
        },
      ],
    },

    /* ---------- rectangles ---------- */
    {
      id: 'rectangle9',
      title: 'מלבן',
      when: 'ינואר–פברואר',
      about: 'אלכסונים שווים שחוצים זה את זה, והמשולשים שהם יוצרים',
      pic: 2,
      items: [
        {
          name: 'מתי מקבילית היא מלבן',
          q(r) {
            const t = r.int(58, 72);
            return {
              ask: 'ABCD היא מקבילית. איזה נתון נוסף מספיק כדי לדעת שהיא מלבן?',
              fig: (f) => para(f, 54, 36, t),
              options: [
                [r.pick(['האלכסונים שווים', 'הזוויות DAB ו־ABC שוות'])],
                ['האלכסונים חוצים זה את זה', 'זה נכון בכל מקבילית, ולכן זה לא מוסיף מידע.', 'AB DC'],
                ['האלכסונים מאונכים', 'מקבילית כזאת היא מעוין, והיא לא חייבת להיות מלבן.', 'AB BC'],
                [len('AB', 'BC'), 'מקבילית כזאת היא מעוין, והיא לא חייבת להיות מלבן.', 'AB BC'],
              ],
              checks: [['מה מיוחד במלבן, ולא נכון בכל מקבילית?', 'AB BC CD DA']],
              why: 'מקבילית שהאלכסונים שלה שווים, או שיש בה זווית ישרה אחת, היא מלבן.',
            };
          },
        },
        {
          name: 'חצי אלכסון',
          q(r) {
            const [a, b, c] = triple(r, 26), back = r.yes(), h = c / 2;
            return {
              ask: back ? `האלכסונים של המלבן ABCD נפגשים בנקודה O. מה האורך של האלכסון AC?` : `האלכסונים של המלבן ABCD נפגשים בנקודה O. האורך של AC הוא ${c} ${cm}. מה אורך הקטע BO?`,
              fig: (f) => (back ? crossed(f, Math.max(a, b), Math.min(a, b)).give('BO').ask('AC') : crossed(f, Math.max(a, b), Math.min(a, b)).hold('AC').ask('BO')),
              answer: back ? c : h, unit: cm,
              slips: back ? [
                [h, 'זה רק חצי מהאלכסון BD. שאלנו על האלכסון השלם AC.', 'BO OD'],
                [h / 2, 'חילקתם ב־2. BO הוא כבר חצי מהאלכסון, ולכן כופלים.', 'BO OD'],
              ] : [
                [c, 'זה האורך של האלכסון השלם. הנקודה O היא האמצע שלו.', 'BO OD'],
                [2 * c, 'כפלתם ב־2. BO הוא חלק מהאלכסון, ולכן מחלקים.', 'BO OD'],
              ],
              checks: [
                ['במלבן האלכסונים שווים וחוצים זה את זה. אילו ארבעה קטעים שווים כאן?', 'AO OC BO OD'],
                back ? E`2 · ${h} = ${c}` : E`${c} : 2 = ${h}`,
              ],
              why: `האלכסונים שווים וחוצים זה את זה: ${back ? E`2 · ${h} = ${c}` : E`${c} : 2 = ${h}`}.`,
            };
          },
        },
        {
          name: 'זווית בין האלכסונים',
          q(r) {
            const t = r.find(() => r.int(96, 126, 2), (x) => x !== 120), x = (180 - t) / 2, w = 62;
            return {
              ask: 'האלכסונים של המלבן ABCD נפגשים בנקודה O. כמה מעלות יש בזווית OAB?',
              fig: (f) => crossed(f, w, w * Math.tan(x * G.DEG)).give('AOB').ask('OAB'),
              answer: x, unit: '°',
              slips: [
                [180 - t, 'זה הסכום של שתי הזוויות OAB ו־OBA. הן שוות, ולכן מחלקים ב־2.', 'AO BO'],
                [90 - x, 'זו הזווית OAD. שאלנו על הזווית שליד הצלע AB.', 'AD AO'],
                [t / 2, 'חילקתם את הזווית AOB ב־2. קודם מורידים אותה מ־180°.', 'AOB'],
              ],
              checks: [
                ['במלבן AO ו־BO שוות. איזה סוג של משולש הוא AOB?', 'AO BO'],
                E`(180 − ${t}) : 2 = ${x}`,
              ],
              why: `המשולש AOB שווה שוקיים: ${E`(180 − ${t}) : 2 = ${x}`}.`,
            };
          },
        },
        {
          name: 'מזווית ליד הצלע לזווית במרכז',
          q(r) {
            const x = r.find(() => r.int(26, 41), (y) => y !== 30), w = 62;
            return {
              ask: 'האלכסונים של המלבן ABCD נפגשים בנקודה O. כמה מעלות יש בזווית AOD?',
              fig: (f) => crossed(f, w, w * Math.tan(x * G.DEG)).give('OAB').ask('AOD'),
              answer: 2 * x, unit: '°',
              slips: [
                [180 - 2 * x, 'זו הזווית AOB. הזווית AOD צמודה לה.', 'BO OD'],
                [90 - x, 'זו הזווית OAD, שליד A. שאלנו על הזווית שליד O.', 'AO AD'],
                [x, 'הזווית ששווה ל־OAB היא OBA. שאלנו על הזווית שליד O.', 'AO BO'],
              ],
              checks: [
                [`המשולש AOB שווה שוקיים, ולכן גם OBA היא ${x}°.`, 'AO BO'],
                ['הזווית AOD היא זווית חיצונית למשולש AOB. לאיזה סכום היא שווה?', 'BO OD'],
                E`${x} + ${x} = ${2 * x}`,
              ],
              why: `AOD היא זווית חיצונית למשולש AOB: ${E`${x} + ${x} = ${2 * x}`}.`,
            };
          },
        },
        {
          name: 'אלכסונים בזווית של 60°',
          q(r) {
            const b = r.int(4, 15), c = 2 * b;
            return {
              ask: `האלכסונים של המלבן ABCD נפגשים בנקודה O. האורך של AC הוא ${c} ${cm}. מה אורך הצלע AB?`,
              fig: (f) => crossed(f, b, b * Math.sqrt(3)).hold('AC').give('AOB').ask('AB'),
              answer: b, unit: cm,
              slips: [
                [c, 'זה האורך של האלכסון. מה האורך של AO?', 'AO OC'],
                [b / 2, 'חילקתם ב־2 פעמיים. AO הוא חצי מהאלכסון, ו־AB שווה לו.', 'AO AB'],
                [b * Math.sqrt(3), 'זה האורך של BC. שאלנו על AB.', 'BC'],
              ],
              checks: [
                ['המשולש AOB שווה שוקיים, ויש בו זווית של 60°. מה זה אומר על שלוש הזוויות שלו?', 'AO BO'],
                ['הוא שווה צלעות, ולכן AB שווה ל־AO.', 'AB AO'],
                E`${c} : 2 = ${b}`,
              ],
              why: `המשולש AOB שווה צלעות, ולכן AB הוא חצי מהאלכסון: ${E`${c} : 2 = ${b}`}.`,
            };
          },
        },
        {
          name: 'היקף משולש בתוך מלבן',
          q(r) {
            const t = triple(r, 26), [a, b, c] = t[0] > t[1] ? t : [t[1], t[0], t[2]];
            return {
              ask: 'האלכסונים של המלבן ABCD נפגשים בנקודה O. מה ההיקף של המשולש AOB?',
              fig: (f) => crossed(f, a, b).give('AB BC'),
              answer: a + c, unit: cm,
              slips: [
                [c, 'זה הסכום של AO ו־BO. חסרה הצלע AB.', 'AB'],
                [a + 2 * c, 'השתמשתם באלכסונים השלמים. AO ו־BO הם רק חצי מכל אלכסון.', 'AO BO'],
                [a + b + c, 'זה ההיקף של המשולש ABC. שאלנו על המשולש AOB.', 'AO BO'],
                [a + b, 'זה הסכום של AB ו־BC. במשולש AOB יש צלעות אחרות: AO ו־BO.', 'AO BO'],
              ],
              checks: [
                [`מצאו קודם את האלכסון: ${E`${a}² + ${b}² = ${c}²`}.`, 'AB BC'],
                [`AO ו־BO הם חצי אלכסון כל אחד, כלומר ביחד ${c}.`, 'AO BO'],
                E`${a} + ${c} = ${a + c}`,
              ],
              why: `AO ו־BO הם ביחד אלכסון שלם, ${c}: ${E`${a} + ${c} = ${a + c}`}.`,
            };
          },
        },
        {
          name: 'משימה: מלבן לפי אלכסון',
          q(r) {
            const [a, b, c] = r.pick([[6, 8, 10], [5, 12, 13], [9, 12, 15], [8, 15, 17], [12, 16, 20]]);
            return {
              ask: `ציירו מלבן שהאלכסון שלו ${c} ואחת הצלעות שלו ${a}.`,
              view: [b / 2, a / 2, 1.9 * c],
              tool: 'polygon',
              test(M) {
                const square = (p) => p.angles.every((x) => near(x, 90, 0.05)), dg = (p) => G.dist(p.P[0], p.P[2]), D = (p) => near(dg(p), c, 0.002 * c), S = (p) => B.has(p.sides, a, 0.002 * a);
                const p = B.best(M, 4, (x) => (square(x) ? 2 : 0) + (D(x) ? 1 : 0) + (S(x) ? 1 : 0));
                return [
                  ['מרובע סגור', !!p, B.open4],
                  ['ארבע זוויות ישרות', !!p && square(p), () => `הזוויות שלכם: ${B.list(p.angles, deg)}. בוחרים שתי צלעות שנפגשות ולוחצים «מאונכים».`],
                  [`צלע באורך ${a}`, !!p && S(p), () => `אורכי הצלעות שלכם: ${B.list(p.sides)}. לחצו על צלע והקלידו ${a}.`],
                  [`אלכסון באורך ${c}`, !!p && D(p), () => `האלכסון שלכם הוא באורך ${n(dg(p))}. ציירו אותו בכלי «קטע» מפינה לפינה, לחצו עליו והקלידו ${c}.`],
                ];
              },
              solve(M) { new L.Fig(M).rect('ABCD', a, b); },
              checks: ['ציירו מלבן, קבעו צלע אחת, ואז ציירו את האלכסון וקבעו את האורך שלו.'],
              why: `הצלע השנייה קבעה את עצמה: ${E`√(${c}² − ${a}²) = ${b}`}.`,
            };
          },
        },
      ],
    },

    /* ---------- rhombuses and squares ---------- */
    {
      id: 'rhombus',
      title: 'מעוין וריבוע',
      when: 'מרץ–אפריל',
      about: 'אלכסונים מאונכים שחוצים את הזוויות, שטח, ואיך מבדילים בין המרובעים',
      pic: 3,
      items: [
        {
          name: 'מה מיוחד במעוין',
          q(r) {
            const [p, q] = [r.int(34, 42), r.int(20, 27)];
            return {
              ask: 'מה נכון בכל מעוין, אבל לא בכל מקבילית?',
              fig: (f) => f.at({ A: [-p, 0], B: [0, -q], C: [p, 0], D: [0, q] }).shape('ABCD').lines('AC BD').eq('AB BC CD DA'),
              options: [
                [r.pick(['האלכסונים מאונכים', 'האלכסונים חוצים את הזוויות'])],
                ['האלכסונים חוצים זה את זה', 'זה נכון בכל מקבילית, לא רק במעוין.', 'AC BD'],
                ['הזוויות הנגדיות שוות', 'זה נכון בכל מקבילית, לא רק במעוין.', 'AB AD CB CD'],
                ['האלכסונים שווים', 'זה לא נכון בכל מעוין. כאן למשל AC ארוך יותר מ־BD.', 'AC BD'],
              ],
              checks: [['האלכסונים מחלקים את המעוין לארבעה משולשים חופפים. מה זה אומר על הזוויות ביניהם?', 'AC BD']],
              why: 'ארבעת המשולשים שהאלכסונים יוצרים חופפים, ולכן האלכסונים מאונכים וחוצים את הזוויות.',
            };
          },
        },
        {
          name: 'צלע לפי אלכסונים',
          q(r) {
            const [p, q, s] = triple(r, 26);
            return {
              ask: `האלכסונים של המעוין ABCD הם באורך ${2 * p} ו־${2 * q} ${cm}. מה אורך הצלע שלו?`,
              fig: (f) => rhombus(f, Math.max(p, q), Math.min(p, q)).hold('AC BD').ask('AB'),
              answer: s, unit: cm,
              slips: [
                [2 * s, 'השתמשתם באלכסונים השלמים. הניצבים במשולש AOB הם חצאי האלכסונים.', 'AO BO'],
                [p + q, 'חיברתם את חצאי האלכסונים. מחברים את הריבועים שלהם, ואז מוציאים שורש.', 'AO BO'],
                [s * s, 'זה הריבוע של הצלע. נשאר להוציא שורש.', 'AB'],
              ],
              checks: [
                ['האלכסונים במעוין מאונכים וחוצים זה את זה. מה הניצבים במשולש AOB?', 'AO BO'],
                `הניצבים הם ${p} ו־${q}, והצלע היא היתר.`,
                E`${p}² + ${q}² = ${s * s} = ${s}²`,
              ],
              why: `חצאי האלכסונים הם ניצבים: ${E`${p}² + ${q}² = ${s * s} = ${s}²`}.`,
            };
          },
        },
        {
          name: 'שטח לפי צלע ואלכסון',
          q(r) {
            const [p, q, s] = triple(r, 20), S = 2 * p * q;
            return {
              ask: `הצלע של המעוין ABCD היא ${s} ${cm}, והאלכסון AC הוא באורך ${2 * p} ${cm}. מה השטח של המעוין?`,
              fig: (f) => rhombus(f, p, q).hold('AC').give('AB'),
              answer: S, unit: sq,
              slips: [
                [2 * S, 'שכחתם לחלק ב־2. השטח הוא חצי ממכפלת האלכסונים.', 'AO OC BO OD'],
                [S / 4, 'זה השטח של משולש אחד מתוך ארבעה.', 'AB AO BO'],
                [S / 2, 'השתמשתם רק בחצי מאחד האלכסונים. בדקו: מה האורך של BD כולו?', 'BO OD'],
                [2 * p * s, 'כפלתם את האלכסון בצלע. צריך את האלכסון השני, BD.', 'BO OD'],
              ],
              checks: [
                [`במשולש AOB היתר הוא ${s}, וניצב אחד הוא חצי מ־AC, כלומר ${p}. מה הניצב השני?`, 'AO AB'],
                `${E`BO = √(${s}² − ${p}²) = ${q}`}, ולכן ${E`BD = ${2 * q}`}.`,
                E`${2 * p} · ${2 * q} : 2 = ${S}`,
              ],
              why: `האלכסון השני הוא ${2 * q}, והשטח: ${E`${2 * p} · ${2 * q} : 2 = ${S}`}.`,
            };
          },
        },
        {
          name: 'זוויות במעוין',
          q(r) {
            const a = r.find(() => r.int(46, 84, 2), (x) => x !== 60), x = 90 - a / 2, p = 40;
            return {
              ask: 'ABCD הוא מעוין. כמה מעלות יש בזווית ABO?',
              fig: (f) => rhombus(f, p, p * Math.tan((a / 2) * G.DEG)).give('DAB').ask('ABO'),
              answer: x, unit: '°',
              slips: [
                [180 - a, 'זו הזווית ABC כולה. האלכסון BD חוצה אותה.', 'BO'],
                [a / 2, 'זו הזווית BAO. שאלנו על הזווית שליד B.', 'AO'],
                [90 - a, 'האלכסון AC חוצה את הזווית DAB. במשולש AOB נמצא רק חצי ממנה.', 'AO'],
              ],
              checks: [
                ['האלכסונים במעוין חוצים את הזוויות. כמה מעלות יש בזווית BAO?', 'AO DAB'],
                [`${E`BAO = ${a} : 2 = ${a / 2}`}, והזווית AOB ישרה.`, 'AO BO'],
                E`180 − 90 − ${a / 2} = ${x}`,
              ],
              why: `BAO היא ${a / 2}°, והאלכסונים מאונכים: ${E`180 − 90 − ${a / 2} = ${x}`}.`,
            };
          },
        },
        {
          name: 'שטח ריבוע לפי אלכסון',
          q(r) {
            const d = r.int(4, 20, 2), s = (d * d) / 2, a = d / Math.SQRT2;
            return {
              ask: `האלכסון של הריבוע ABCD הוא באורך ${d} ${cm}. מה השטח של הריבוע?`,
              fig: (f) => f.rect('ABCD', a, a).lines('AC BD').eq('AB BC', true).hold('AC'),
              answer: s, unit: sq,
              slips: [
                [d * d, 'זה השטח של ריבוע שהצלע שלו היא האלכסון. הריבוע ABCD הוא חצי ממנו.', 'AC'],
                [s / 2, 'חילקתם ב־2 פעם אחת יותר מדי. השטח הוא חצי ממכפלת האלכסונים.', 'AC BD'],
                [4 * d, 'זה לא היקף ולא שטח: האלכסון הוא לא צלע.', 'AC'],
              ],
              checks: [
                ['ריבוע הוא גם מעוין, ולכן השטח הוא חצי ממכפלת האלכסונים. מה אורך BD?', 'AC BD'],
                E`${d} · ${d} : 2 = ${s}`,
              ],
              why: `האלכסונים שווים, והשטח הוא חצי מהמכפלה שלהם: ${E`${d} · ${d} : 2 = ${s}`}.`,
            };
          },
        },
        {
          name: 'מעוין עם זווית של 60°',
          q(r) {
            const s = r.int(4, 15);
            return {
              ask: `ABCD הוא מעוין, והאלכסון BD הוא באורך ${s} ${cm}. מה ההיקף של המעוין?`,
              fig: (f) => f.at({ A: [0, 0], B: [s, 0], C: [1.5 * s, (s * Math.sqrt(3)) / 2], D: [s / 2, (s * Math.sqrt(3)) / 2] }).shape('ABCD').lines('BD').eq('AB BC CD DA', true).hold('BD').give('DAB'),
              answer: 4 * s, unit: cm,
              slips: [
                [3 * s, 'זה ההיקף של המשולש ABD. במעוין יש ארבע צלעות.', 'BC CD'],
                [2 * s, 'חיברתם רק שתי צלעות. במעוין יש ארבע.', 'AB BC CD DA'],
                [s, 'זה האורך של צלע אחת. במעוין יש ארבע.', 'AB BC CD DA'],
              ],
              checks: [
                ['במשולש ABD שתי צלעות שוות, והזווית ביניהן היא 60°. איזה משולש זה?', 'AB AD BD'],
                [`הוא שווה צלעות, ולכן גם הצלע AB היא ${s}.`, 'AB BD'],
                E`4 · ${s} = ${4 * s}`,
              ],
              why: `המשולש ABD שווה צלעות, ולכן הצלע היא ${s}: ${E`4 · ${s} = ${4 * s}`}.`,
            };
          },
        },
        {
          name: 'איזה מרובע זה',
          q(r) {
            const k = r.int(0, 2), NAME = ['ריבוע', 'מעוין', 'מלבן'];
            const said = ['שווים, מאונכים וחוצים זה את זה', 'מאונכים וחוצים זה את זה', 'שווים וחוצים זה את זה'][k];
            const no = [
              [null, 'במעוין האלכסונים לא חייבים להיות שווים. כאן ידוע שהם גם שווים, ולכן אפשר להגיד יותר.', 'במלבן האלכסונים לא חייבים להיות מאונכים. כאן ידוע שהם גם מאונכים, ולכן אפשר להגיד יותר.'],
              ['לא בטוח. בריבוע האלכסונים גם שווים, וזה לא נתון כאן.', null, 'במלבן האלכסונים שווים, וזה לא נתון כאן.'],
              ['לא בטוח. בריבוע האלכסונים גם מאונכים, וזה לא נתון כאן.', 'במעוין האלכסונים מאונכים, וזה לא נתון כאן.', null],
            ][k];
            const odd = ['דלתון', 'בדלתון רק אחד האלכסונים חוצה את השני. כאן שניהם נחצים, ולכן זו מקבילית, ואפשר להגיד יותר.'];
            return {
              ask: `האלכסונים של מרובע ${said}. מה המרובע הזה בטוח?`,
              options: [...NAME.map((x, i) => (i === k ? [x] : [x, no[i]])), odd],
              checks: ['אלכסונים שחוצים זה את זה: מקבילית. מה מוסיף כל אחד מהנתונים האחרים?'],
              why: ['חוצים זה את זה: מקבילית. שווים: מלבן. מאונכים: מעוין. מלבן שהוא גם מעוין הוא ריבוע.', 'מקבילית שהאלכסונים שלה מאונכים היא מעוין.', 'מקבילית שהאלכסונים שלה שווים היא מלבן.'][k],
            };
          },
        },
        {
          name: 'משימה: מעוין שנשאר מעוין',
          q(r) {
            const k = r.int(16, 28);
            return {
              ask: 'ציירו מעוין שנשאר מעוין גם כשגוררים את הפינות שלו.',
              tool: 'polygon',
              test: (M) => keeps(M, 'מעוין', isRhombus, ['ארבע צלעות שוות', (p) => `אורכי הצלעות שלכם לפי הסדר: ${B.list(p.sides)}. בוחרים את כל ארבע הצלעות ולוחצים «שווים».`]),
              solve(M) { new L.Fig(M).at({ A: [-36, 0], B: [0, -k], C: [36, 0], D: [0, k] }).shape('ABCD').eq('AB BC CD DA'); },
              checks: ['במעוין כל ארבע הצלעות שוות. אפשר לבחור את כולן ביחד.'],
              why: 'ציירו את האלכסונים וגררו פינה: הם נשארים מאונכים.',
            };
          },
        },
      ],
    },

    /* ---------- the median to the hypotenuse ---------- */
    {
      id: 'median9',
      title: 'התיכון ליתר',
      when: 'אפריל',
      about: 'במשולש ישר זווית התיכון ליתר שווה לחצי היתר, וגם להפך',
      pic: 1,
      items: [
        {
          name: 'אורך התיכון',
          q(r) {
            const m = r.int(3, 14), a = r.int(28, 58), back = r.yes();
            return {
              ask: back ? 'במשולש ABC הזווית ACB ישרה, ו־CM הוא התיכון ליתר. מה אורך היתר AB?' : 'במשולש ABC הזווית ACB ישרה, ו־CM הוא התיכון ליתר. מה אורך התיכון?',
              fig: (f) => (back ? half(f, 2 * m, a).give('CM').ask('AB') : half(f, 2 * m, a).give('AB').ask('CM')),
              answer: back ? 2 * m : m, unit: cm,
              slips: back ? [
                [m, 'זה האורך של התיכון. הוא שווה רק לחצי מהיתר.', 'CM AM'],
                [m / 2, 'חילקתם ב־2. היתר ארוך יותר מהתיכון, ולכן כופלים.', 'CM'],
              ] : [
                [2 * m, 'זה האורך של היתר. התיכון ליתר שווה לחצי ממנו.', 'CM'],
                [4 * m, 'כפלתם ב־2. התיכון קצר יותר מהיתר, ולכן מחלקים.', 'CM'],
              ],
              checks: [
                ['במשולש ישר זווית, התיכון ליתר שווה לחצי היתר.', 'CM AM MB'],
                back ? E`2 · ${m} = ${2 * m}` : E`${2 * m} : 2 = ${m}`,
              ],
              why: `התיכון ליתר שווה לחצי היתר: ${back ? E`2 · ${m} = ${2 * m}` : E`${2 * m} : 2 = ${m}`}.`,
            };
          },
        },
        {
          name: 'זווית ליד התיכון',
          q(r) {
            const a = r.find(() => r.int(24, 62), (x) => Math.abs(x - 45) > 3);
            return {
              ask: 'במשולש ABC הזווית ACB ישרה, ו־CM הוא התיכון ליתר. כמה מעלות יש בזווית CMB?',
              fig: (f) => half(f, 60, a).give('BAC').ask('CMB'),
              answer: 2 * a, unit: '°',
              slips: [
                [180 - 2 * a, 'זו הזווית AMC. הזווית CMB צמודה לה.', 'AM MB'],
                [a, 'הזווית ששווה ל־BAC היא ACM, כי המשולש AMC שווה שוקיים. שאלנו על CMB.', 'AM CM'],
                [90 - a, 'זו הזווית ABC. שאלנו על הזווית שליד M.', 'BC MB'],
              ],
              checks: [
                ['התיכון ליתר שווה לחצי היתר, ולכן AM ו־CM שוות. מה זה אומר על המשולש AMC?', 'AM CM'],
                [`גם ACM היא ${a}°, והזווית CMB היא זווית חיצונית למשולש AMC.`, 'AM CM MB'],
                E`${a} + ${a} = ${2 * a}`,
              ],
              why: `המשולש AMC שווה שוקיים, ו־CMB היא זווית חיצונית שלו: ${E`${a} + ${a} = ${2 * a}`}.`,
            };
          },
        },
        {
          name: 'המשפט ההפוך',
          q(r) {
            const m = r.int(4, 12), a = r.find(() => r.int(26, 62), (x) => Math.abs(x - 45) > 3);
            return {
              ask: 'הקטע CM הוא תיכון לצלע AB. כמה מעלות יש בזווית ABC?',
              fig: (f) => half(f, 2 * m, a, true).give('AM CM BAC').ask('ABC'),
              answer: 90 - a, unit: '°',
              slips: [
                [a, 'הזווית ששווה ל־BAC היא ACM. שאלנו על הזווית שליד B.', 'AM CM'],
                [2 * a, 'זו הזווית CMB, חיצונית למשולש AMC. שאלנו על ABC.', 'CM MB'],
                [180 - a, 'שכחתם את הזווית ACB. בדקו: התיכון שווה לחצי מהצלע AB.', 'CM AM MB'],
              ],
              checks: [
                ['השוו בין התיכון CM לחצאי הצלע AM ו־MB. מה זה אומר על המשולש ABC?', 'CM AM MB'],
                ['תיכון ששווה לחצי מהצלע שהוא מגיע אליה: המשולש ישר זווית, והזווית הישרה היא ACB.', 'AC BC'],
                E`180 − 90 − ${a} = ${90 - a}`,
              ],
              why: `התיכון שווה לחצי מהצלע AB, ולכן הזווית ACB ישרה: ${E`180 − 90 − ${a} = ${90 - a}`}.`,
            };
          },
        },
        {
          name: 'תיכון לפי ניצבים',
          q(r) {
            const [a, b, c] = r.pick([[6, 8, 10], [8, 6, 10], [10, 24, 26], [12, 16, 20], [16, 12, 20], [5, 12, 13], [9, 12, 15], [24, 10, 26], [12, 9, 15]]);
            return {
              ask: 'במשולש ABC הזווית ACB ישרה, ו־CM הוא התיכון ליתר. מה אורך התיכון?',
              fig: (f) => half(f, c, Math.atan2(a, b) / G.DEG).give('BC AC').ask('CM'),
              answer: c / 2, unit: cm,
              slips: [
                [c, 'זה האורך של היתר AB. התיכון הוא חצי ממנו.', 'AM MB'],
                [(a + b) / 2, 'חיברתם את הניצבים וחילקתם ב־2. קודם מוצאים את היתר, בעזרת פיתגורס.', 'AC BC'],
                [c * c, 'זה הריבוע של היתר. נשאר להוציא שורש, ואז לחלק ב־2.', 'AM MB'],
              ],
              checks: [
                ['התיכון ליתר שווה לחצי היתר. איך מוצאים את היתר?', 'AM MB'],
                E`${a}² + ${b}² = ${c * c} = ${c}²`,
                E`${c} : 2 = ${c / 2}`,
              ],
              why: `היתר הוא ${c}, והתיכון הוא חצי ממנו: ${E`${c} : 2 = ${c / 2}`}.`,
            };
          },
        },
        {
          name: 'היקף ליד התיכון',
          q(r) {
            const [m, x] = r.find(() => [r.int(4, 12), r.int(4, 16)], ([p, q]) => q < 1.6 * p && q > 0.6 * p && q !== p);
            return {
              ask: 'במשולש ABC הזווית ACB ישרה, ו־CM הוא התיכון ליתר. מה ההיקף של המשולש CMB?',
              fig: (f) => half(f, 2 * m, Math.asin(x / (2 * m)) / G.DEG).give('AB BC'),
              answer: 2 * m + x, unit: cm,
              slips: [
                [m + x, 'חיברתם רק שתי צלעות. גם CM וגם MB הם חצי מהיתר.', 'CM MB'],
                [2 * m, 'זה הסכום של CM ו־MB. חסרה הצלע BC.', 'BC'],
                [4 * m + x, 'השתמשתם ביתר השלם. MB ו־CM הם רק חצי ממנו.', 'CM MB'],
              ],
              checks: [
                ['אילו שתי צלעות של המשולש CMB שוות לחצי היתר?', 'CM MB'],
                `${E`CM = MB = ${2 * m} : 2 = ${m}`}.`,
                E`${m} + ${m} + ${x} = ${2 * m + x}`,
              ],
              why: `CM ו־MB הם חצי יתר כל אחד: ${E`${m} + ${m} + ${x} = ${2 * m + x}`}.`,
            };
          },
        },
        {
          name: 'מה לא תמיד נכון',
          q(r) {
            const a = r.find(() => r.int(28, 60), (x) => Math.abs(x - 45) > 6);
            return {
              ask: 'במשולש ABC הזווית ACB ישרה, ו־CM הוא התיכון ליתר. איזו טענה לא תמיד נכונה?',
              fig: (f) => half(f, 60, a),
              options: [
                ['CM מאונך ל־AB'],
                [len('CM', 'AM'), 'זה תמיד נכון: התיכון ליתר שווה לחצי היתר.', 'CM AM'],
                ['המשולש CMB שווה שוקיים', 'זה תמיד נכון: CM ו־MB הם חצי יתר כל אחד.', 'CM MB'],
                ['לשני המשולשים AMC ו־BMC יש אותו שטח', 'זה תמיד נכון: תיכון מחלק משולש לשני חלקים שווים בשטח.', 'CM'],
              ],
              checks: [['מה ידוע על תיכון ליתר, ומה נכון רק כשהמשולש גם שווה שוקיים?', 'CM']],
              why: 'התיכון ליתר מאונך ליתר רק כששני הניצבים שווים.',
            };
          },
        },
        {
          name: 'משימה: תיכון ליתר',
          q(r) {
            const [a, b] = r.pick([[30, 50], [40, 60], [36, 48], [50, 40]]);
            return {
              ask: 'ציירו משולש ישר זווית ואת התיכון ליתר שלו.',
              tool: 'polygon',
              test(M) {
                const right90 = (p) => p.angles.findIndex((x) => near(x, 90, 0.05)), tri = B.H.polys(M, 3);
                const read = (p) => {
                  const i = right90(p);
                  if (i < 0) return { p, i };
                  const u = p.P[(i + 1) % 3], w = p.P[(i + 2) % 3], s = G.dist(u, w), out = B.from(M, B.lines(M), p.ids[i]).filter((l) => !p.ids.includes(B.far(l, p.ids[i])));
                  const l = B.H.best(out, (x) => -G.dist(M.pt(B.far(x, p.ids[i])), G.mid(u, w))), e = l && M.pt(B.far(l, p.ids[i]));
                  return { p, i, l, on: !!l && G.distToSeg(e, u, w) < 0.004 * s, a: l && G.dist(u, e), b: l && G.dist(w, e), mid: !!l && G.dist(e, G.mid(u, w)) < 0.004 * s };
                };
                const x = B.H.best(tri.map(read), (y) => (y.i >= 0 ? 1 : 0) + (y.l ? 1 : 0) + (y.mid ? 1 : 0)), ok = !!x && x.i >= 0;
                return [
                  ['משולש סגור', !!x, B.open3],
                  ['זווית ישרה', ok, () => `הזוויות שלכם: ${B.list(x.p.angles, deg)}. בוחרים שתי צלעות ולוחצים «מאונכים».`],
                  ['קטע מהזווית הישרה', ok && !!x.l, () => (ok ? 'בכלי «קטע» לוחצים על קודקוד הזווית הישרה, ואז על היתר.' : 'קודם צריך זווית ישרה. התיכון ליתר יוצא ממנה.')],
                  ['הוא מגיע לאמצע היתר', ok && !!x.mid, () => (!ok || !x.l ? 'התיכון מגיע לאמצע הצלע שמול הזווית הישרה.' : x.on ? `הקטע שלכם מחלק את היתר ל־${n(x.a)} ול־${n(x.b)}. בוחרים את הקצה ואת היתר ולוחצים «אמצע».` : 'הקצה של הקטע לא נמצא על היתר. גררו אותו עד הצלע שמול הזווית הישרה.')],
                ];
              },
              solve(M) { const f = new L.Fig(M); f.at({ C: [0, 0], A: [0, a], B: [b, 0], M: [b / 2, a / 2] }).shape('ABC').lines('CM'); },
              checks: ['היתר נמצא מול הזווית הישרה. התיכון יוצא מהזווית הישרה ומגיע לאמצע שלו.'],
              why: 'מדדו את התיכון ואת היתר: היתר ארוך בדיוק פי 2.',
            };
          },
        },
      ],
    },

    /* ---------- similarity and areas ---------- */
    {
      id: 'similar9',
      title: 'דמיון ויחסי שטחים',
      when: 'מאי–יוני',
      about: 'משפטי הדמיון, ואיך השטח גדל לעומת הצלעות',
      pic: 1,
      items: [
        {
          name: 'לפי איזה משפט דומים',
          q(r) {
            const kind = r.int(0, 3), NAME = ['ז.ז', 'צ.ז.צ', 'צ.צ.צ', 'הם לא דומים'];
            const [p, q] = r.pick([[2, 3], [1, 2], [2, 5]]), [x, y, z] = r.find(() => [r.int(3, 6), r.int(3, 6), r.int(3, 6)], ([a, b, c]) => a !== b && b !== c && a !== c && a + b > c + 1 && b + c > a + 1 && a + c > b + 1);
            const a = r.int(46, 62), b = r.int(64, 78), t = r.int(48, 72), off = r.pick([-1, 1]);
            const no = [
              ['ידועה רק זווית אחת בכל משולש.', 'נתונות רק זוויות, בלי אורכים.', 'נתונות רק זוויות, בלי אורכים.', `יש שני זוגות של זוויות שוות: ${a}° ו־${b}°. זה מספיק.`],
            ];
            const said = [
              null,
              [`ידועה רק זווית אחת בכל משולש.`, null, 'הצלע השלישית לא נתונה.', `היחסים שווים: ${E`${q * x} : ${p * x} = ${q * y} : ${p * y} = ${q / p}`}, וגם הזוויות שביניהן שוות.`],
              ['לא נתונה אף זווית.', 'לא נתונה אף זווית.', null, `כל שלושת היחסים שווים ל־${E`${q / p}`}.`],
              ['לא נתונה אף זווית.', 'לא נתונה אף זווית.', `בדקו את שלושת היחסים: ${E`${q * x} : ${p * x} = ${q / p}`}, אבל ${E`${q * z + off} : ${p * z} ≈ ${(q * z + off) / (p * z)}`}. הם לא שווים.`, null],
            ][kind] || no[0];
            return {
              ask: 'האם המשולשים ABC ו־DEF דומים? לפי איזה משפט?',
              fig(f) {
                if (kind === 0) { f.asa('ABC', 44, a, b).shape('ABC').twin('DEF', { scale: 0.72 }).give('BAC ABC EDF DEF'); return; }
                if (kind === 1) { f.at({ B: [0, 0], C: [p * y, 0], A: at(t, p * x) }).shape('ABC').twin('DEF', { scale: q / p }).give('AB BC ABC DE EF DEF'); return; }
                f.sss('ABC', p * x, p * y, p * z).shape('ABC');
                if (kind === 2) f.twin('DEF', { scale: q / p });
                else { const A = q * x, C = q * y, D = q * z + off, u = (A * A + D * D - C * C) / (2 * A); f.twin('DEF', { points: [[0, 0], [A, 0], [u, Math.sqrt(Math.max(1, D * D - u * u))]] }); }
                f.give('AB BC CA DE EF FD');
              },
              options: NAME.map((v, i) => (i === kind ? [v] : [v, said[i], ['', 'AB BC DE EF', 'AB BC CA DE EF FD', ''][i]])),
              checks: ['ז.ז: שני זוגות של זוויות שוות. צ.ז.צ: שני יחסים שווים והזווית שביניהם. צ.צ.צ: שלושה יחסים שווים. מה נתון כאן?'],
              why: ['שתי זוויות שוות מספיקות לדמיון.', `שני היחסים שווים ל־${E`${q / p}`}, והזוויות שבין הצלעות שוות.`, `שלושת היחסים שווים ל־${E`${q / p}`}.`, 'היחסים בין הצלעות לא שווים, ולכן המשולשים לא דומים.'][kind],
            };
          },
        },
        {
          name: 'שעון חול',
          q(r) {
            const [p, q] = r.pick([[2, 3], [1, 2], [3, 4], [3, 5], [3, 2], [2, 1], [4, 3]]), [x, y, z] = r.find(() => [r.int(2, 5), r.int(2, 6), r.int(2, 5)], ([a, b, c]) => a !== b && a + c > 1.25 * b && b + a > 1.25 * c && b + c > 1.25 * a && b < 1.7 * Math.min(a, c) && b > 0.8 * a), ao = p * x, od = q * x, ab = p * y, cd = q * y;
            return {
              ask: 'הקטעים AD ו־BC נחתכים בנקודה O, ו־AB מקביל ל־CD. מה אורך הקטע CD?',
              fig(f) {
                const bo = p * z, u = (ab * ab + ao * ao - bo * bo) / (2 * ab), h = Math.sqrt(ao * ao - u * u), k = q / p;
                f.at({ O: [0, 0], A: [-u, h], B: [ab - u, h], D: [u * k, -h * k], C: [-(ab - u) * k, -h * k] }).row('AOD').row('BOC').lines('AB CD').par('AB CD').give('AO OD AB').ask('CD');
              },
              answer: cd, unit: cm,
              slips: [
                [ab + od - ao, 'הוספתם את ההפרש בין הצלעות. בדמיון כופלים ביחס.', 'AO OD'],
                [(ab * ao) / od, `היחס הפוך. הצלע OD ${q > p ? 'גדולה' : 'קטנה'} מ־AO, ולכן גם CD ${q > p ? 'גדולה' : 'קטנה'} מ־AB.`, 'AO OD'],
                [ab, 'המשולשים דומים, אבל לא חופפים. לכן CD ו־AB לא שוות.', 'AB CD'],
              ],
              checks: [
                ['המשולשים AOB ו־DOC דומים, כי יש זוויות מתחלפות וזוויות קודקודיות. איזו צלע מתאימה ל־AO?', 'AO OD'],
                `היחס הוא ${E`OD : AO = ${od} : ${ao} = ${od / ao}`}.`,
                E`${ab} · ${od} : ${ao} = ${cd}`,
              ],
              why: `המשולשים AOB ו־DOC דומים לפי ז.ז: ${E`${ab} · ${od} : ${ao} = ${cd}`}.`,
            };
          },
        },
        {
          name: 'שטח של משולש דומה',
          q(r) {
            const [p, q, m] = r.pick([[1, 2, 1], [1, 3, 1], [2, 3, 4], [1, 4, 1], [2, 5, 4]]), x = r.int(2, 4) * (p === 1 ? 1 : 1), S = m * r.int(3, 9), R = (S * q * q) / (p * p), ab = p * x, de = q * x, a = r.int(50, 72), b = r.int(48, 66);
            return {
              ask: `המשולשים ABC ו־DEF דומים, לפי סדר האותיות. השטח של ABC הוא ${S} ${sq}. מה השטח של DEF?`,
              fig: (f) => f.asa('ABC', ab, a, b).shape('ABC').twin('DEF', { scale: q / p > 2.5 ? 2.2 : q / p }).give(q / p > 2.5 ? 'AB' : 'AB DE').hold('BAC ABC EDF DEF'),
              answer: R, unit: sq,
              slips: [
                [(S * q) / p, `כפלתם ביחס הצלעות פעם אחת. גם הבסיס וגם הגובה גדלים, ולכן כופלים פעמיים.`, 'AB DE'],
                [S, 'המשולשים דומים, אבל לא חופפים. המשולש DEF גדול יותר.', 'AB DE'],
                [S + de - ab, 'הוספתם את ההפרש בין הצלעות. בדמיון כופלים ביחס.', 'AB DE'],
              ],
              checks: [
                `היחס בין הצלעות הוא ${E`${de} : ${ab} = ${q / p}`}. מה קורה לבסיס, ומה קורה לגובה?`,
                'שניהם גדלים באותו יחס, ולכן השטח גדל ביחס בריבוע.',
                E`${S} · (${q / p})² = ${R}`,
              ],
              why: `יחס השטחים הוא ריבוע של יחס הצלעות: ${E`${S} · (${q / p})² = ${R}`}.`,
            };
          },
        },
        {
          name: 'משטחים לצלעות',
          q(r) {
            const [p, q] = r.pick([[2, 3], [1, 2], [3, 4], [3, 5], [1, 3], [2, 5]]), t = r.int(1, 4), x = r.int(2, 5), a = r.int(50, 72), b = r.int(48, 66), S = p * p * t, R = q * q * t, ab = p * x, de = q * x;
            return {
              ask: `המשולשים ABC ו־DEF דומים, לפי סדר האותיות. השטחים שלהם הם ${S} ו־${R} ${sq}. מה אורך הצלע DE?`,
              fig: (f) => f.asa('ABC', ab, a, b).shape('ABC').twin('DEF', { scale: q / p }).give('AB').hold('BAC ABC EDF DEF DE').ask('DE'),
              answer: de, unit: cm,
              slips: [
                [(ab * R) / S, 'כפלתם ביחס השטחים. יחס הצלעות הוא השורש שלו.', 'AB DE'],
                [ab, 'השטחים שונים, ולכן גם הצלעות שונות.', 'AB DE'],
                [ab + R - S, 'הוספתם את ההפרש בין השטחים. בדמיון עובדים עם יחס.', 'AB DE'],
              ],
              checks: [
                `מה יחס השטחים? ${E`${R} : ${S} = ${R / S}`}`,
                `יחס הצלעות הוא השורש: ${E`√${R / S} = ${q / p}`}.`,
                E`${ab} · ${q} : ${p} = ${de}`,
              ],
              why: `יחס הצלעות הוא השורש של יחס השטחים: ${E`${q} : ${p}`}, ולכן ${E`DE = ${ab} · ${q} : ${p} = ${de}`}.`,
            };
          },
        },
        {
          name: 'קטע מקביל ושטח',
          q(r) {
            const [p, q, m] = r.pick([[1, 1, 1], [2, 1, 4], [1, 2, 1], [3, 1, 9], [3, 2, 9], [2, 3, 4]]), S = m * r.int(1, m > 4 ? 4 : 7) * (m === 1 ? 2 : 1), W = (S * (p + q) ** 2) / (p * p), rest = r.yes(), x = r.int(2, 4);
            return {
              ask: `במשולש ABC הקטע DE מקביל ל־BC. השטח של המשולש ADE הוא ${S} ${sq}. מה השטח של ${rest ? 'הטרפז DBCE' : 'המשולש ABC'}?`,
              fig(f) { const t = r.int(56, 74), s = (p + q) * x, A = at(t, s), D = at(t, q * x), z = p / (p + q), c = s * 1.15; f.at({ B: [0, 0], C: [c, 0], A, D, E: [A[0] + (c - A[0]) * z, A[1] * (1 - z)] }).row('ADB').row('AEC').lines('DE BC').par('DE BC').give('AD DB'); },
              answer: rest ? W - S : W, unit: sq,
              slips: [
                [(S * (p + q)) / p, `כפלתם ביחס הצלעות פעם אחת. ${rest ? 'השטח גדל ביחס בריבוע, ואז מורידים את ADE.' : 'השטח גדל ביחס בריבוע.'}`, 'AD DB'],
                [(S * q * q) / (p * p), 'השתמשתם ביחס בין DB ל־AD. המשולשים הדומים הם ADE ו־ABC, ולכן משווים את AD ל־AB.', 'AD DB'],
                [rest ? W : W - S, rest ? 'זה השטח של המשולש ABC כולו. הטרפז הוא מה שנשאר בלי ADE.' : 'זה השטח של הטרפז DBCE בלבד. צריך להוסיף את ADE.', 'DE'],
              ],
              checks: [
                [`המשולשים ADE ו־ABC דומים. היחס ביניהם הוא ${E`AB : AD = ${(p + q) * x} : ${p * x} = ${(p + q) / p}`}.`, 'AD DB'],
                `השטח של ABC הוא ${E`${S} · (${(p + q) / p})² = ${W}`}.`,
                ...(rest ? [E`${W} − ${S} = ${W - S}`] : []),
              ],
              why: `יחס השטחים הוא ריבוע של יחס הצלעות: ${E`${S} · (${(p + q) / p})² = ${W}`}${rest ? `, ובלי ADE נשאר ${E`${W} − ${S} = ${W - S}`}` : ''}.`,
            };
          },
        },
        {
          name: 'מהיקפים לשטחים',
          q(r) {
            const [p, q, m] = r.pick([[1, 2, 1], [2, 3, 4], [1, 3, 1], [3, 4, 9], [2, 5, 4], [3, 5, 9]]), k = r.int(5, 9), S = m * r.int(2, m > 4 ? 4 : 8), R = (S * q * q) / (p * p), P = p * k, Q = q * k, a = r.int(50, 72), b = r.int(48, 66);
            return {
              ask: `המשולשים ABC ו־DEF דומים. ההיקפים שלהם הם ${P} ו־${Q} ${cm}, והשטח של ABC הוא ${S} ${sq}. מה השטח של DEF?`,
              fig: (f) => f.asa('ABC', 30, a, b).shape('ABC').twin('DEF', { scale: Math.min(2.2, q / p) }),
              answer: R, unit: sq,
              slips: [
                [(S * q) / p, 'כפלתם ביחס ההיקפים פעם אחת. השטח גדל ביחס בריבוע.', 'AB DE'],
                [S + Q - P, 'הוספתם את ההפרש בין ההיקפים. בדמיון עובדים עם יחס.', 'AB DE'],
                [(S * p * p) / (q * q), 'היחס הפוך. המשולש DEF גדול יותר, ולכן גם השטח שלו גדול יותר.', 'AB DE'],
              ],
              checks: [
                `ההיקף גדל כמו הצלעות. מה יחס הדמיון? ${E`${Q} : ${P} = ${q / p}`}`,
                E`${S} · (${Q} : ${P})² = ${R}`,
              ],
              why: `יחס הדמיון הוא ${E`${q} : ${p}`}, והשטח גדל ביחס בריבוע: ${E`${S} · (${q} : ${p})² = ${R}`}.`,
            };
          },
        },
        {
          name: 'משימה: שטח גדול פי 4',
          q(r) {
            const s = r.pick([[4, 5, 6], [3, 4, 5], [4, 6, 5], [5, 6, 4], [3, 5, 6]]), sorted = (v) => [...v].sort((x, y) => x - y), want = sorted(s).map((x) => 2 * x), big = want[2] / 2;
            const shape = (p) => { const v = sorted(p.sides), k = v[0] / want[0]; return v.every((x, i) => near(x, k * want[i], 0.003 * v[2])); };
            return {
              ask: 'ציירו משולש שדומה למשולש ABC, והשטח שלו גדול פי 4.',
              tool: 'polygon',
              view: [s[0] + 0.7 * big, 0.6 * big, 4 * big],
              fig: (f) => f.sss('ABC', ...s).shape('ABC').give('AB BC CA'),
              test(M, id) {
                const own = [id.A, id.B, id.C], S = B.H.poly(M, own).area, size = (p) => near(p.area, 4 * S, 0.012 * S);
                const p = B.best(M, 3, (x) => (shape(x) ? 1 : 0) + (size(x) ? 1 : 0) - 0.001 * Math.abs(x.area / S - 4), own);
                return [
                  ['משולש חדש', !!p, 'בכלי «מצולע» מציירים משולש נוסף, ליד המשולש ABC.'],
                  ['הוא דומה ל־ABC', !!p && shape(p), () => `אורכי הצלעות שלכם: ${B.list(p.sides)}, והצלעות של ABC הן ${B.list(s)}. צריך לכפול את כולן באותו מספר.`],
                  ['השטח גדול פי 4', !!p && size(p), () => `השטח שלכם גדול פי ${n(p.area / S)}. השטח גדל ביחס בריבוע: באיזה מספר צריך לכפול את הצלעות?`],
                ];
              },
              solve(M) { const f = new L.Fig(M); f.sss('ABC', 2 * s[0], 2 * s[1], 2 * s[2]).shape('ABC'); for (const k of 'ABC') f.p(k).x += 3 * big; },
              checks: ['באיזה מספר צריך לכפול את הצלעות, כדי שהשטח יהיה גדול פי 4?'],
              why: `הצלעות גדלו פי 2, והשטח פי ${E`2² = 4`}.`,
            };
          },
        },
      ],
    },
  ]);
})();
