/* מחוגה — school geometry challenges with live goal checks */
(function () {
  'use strict';
  const MG = (globalThis.MG = globalThis.MG || {});
  const G = MG.G;

  const H = {
    near: (a, b, t) => Math.abs(a - b) <= (t == null ? 1e-4 : t),
    lines: (M) => M.userEntities().filter((e) => e.type === 'line' && !e.aux),
    circles: (M) => M.userEntities().filter((e) => e.type === 'circle'),
    dims: (M, driving) => [...M.constraints.values()].filter((c) => c.type === 'dim' && (driving == null || !!c.driving === driving)),
    poly(M, ids) {
      const P = ids.map((id) => M.pt(id)), n = ids.length;
      return {
        ids,
        P,
        sides: P.map((p, i) => G.dist(p, P[(i + 1) % n])),
        angles: P.map((v, i) => G.angleAt(v, P[(i + n - 1) % n], P[(i + 1) % n]) / G.DEG),
        area: Math.abs(G.polygonArea(P)),
      };
    },
    polys: (M, n) => M.cycles(n).map((ids) => H.poly(M, ids)),
    allEq: (a, t) => a.every((v) => Math.abs(v - a[0]) <= (t || 1e-4) * Math.max(1, Math.abs(a[0]))),
    full: (A) => !!A && A.dof === 0 && A.bad.size === 0,
    count: (arr) => arr.filter(Boolean).length,
    best(list, score) {
      let b = null, bs = -Infinity;
      for (const x of list) {
        const s = score(x);
        if (s > bs) { bs = s; b = x; }
      }
      return b;
    },
    horizontalSide: (p) => p.P.some((a, i) => Math.abs(a.y - p.P[(i + 1) % p.P.length].y) < 1e-6),
    travel: (ctx, id) => ctx.travel.get(id) || 0,
    distDim: (M, a, b, v) => H.dims(M, true).some((c) => c.kind === 'dist' && ((c.a === a && c.b === b) || (c.a === b && c.b === a)) && H.near(c.value, v, 1e-6)),
    angleDim: (M, l1, l2) => H.dims(M).find((c) => c.kind === 'angle' && ((c.l1 === l1 && c.l2 === l2) || (c.l1 === l2 && c.l2 === l1))),
    /** is coordinate k (0 = x, 1 = y) of point id fixed by the constraints? */
    det(A, id, k) {
      const ix = A && A.idx.get(id);
      if (!ix) return false;
      return ix[k] < 0 || A.det[ix[k]] === 1;
    },
    /** how far round the origin a path has turned, in degrees */
    span(pts) {
      let acc = 0, lo = 0, hi = 0, prev = null;
      for (const p of pts) {
        if (Math.hypot(p.x, p.y) < 1e-6) continue;
        const a = Math.atan2(p.y, p.x);
        if (prev != null) {
          acc += G.wrapPi(a - prev);
          lo = Math.min(lo, acc);
          hi = Math.max(hi, acc);
        }
        prev = a;
      }
      return (hi - lo) / G.DEG;
    },
  };

  /** polygon goals of the form [closed, ...shape goals, fully defined, one dimension] */
  function shapeCheck(ctx, n, goals) {
    const { M, A } = ctx;
    const ps = H.polys(M, n);
    const b = H.best(ps, (p) => H.count(goals(p)));
    const g = b ? goals(b) : goals(null).map(() => false);
    const full = !!b && H.full(A);
    return [!!b, ...g, full, full && g.every(Boolean) && H.dims(M, true).length <= 1];
  }

  function thalesFind(M) {
    const circ = H.circles(M).find((e) => e.c === 'O');
    if (!circ) return null;
    const O = M.pt('O');
    const on = (id) => id !== 'O' && H.near(G.dist(M.pt(id), O), circ.r, 1e-4);
    const diams = H.lines(M).filter((l) => on(l.p1) && on(l.p2) && G.distToLine(O, M.pt(l.p1), M.pt(l.p2)) < 1e-4);
    let found = null;
    for (const d of diams) {
      for (const p of M.points.values()) {
        if (p.id === d.p1 || p.id === d.p2 || !on(p.id)) continue;
        const la = M.lineBetween(p.id, d.p1), lb = M.lineBetween(p.id, d.p2);
        if (!la || !lb) continue;
        const cand = { d, p: p.id, la, lb, measured: !!H.angleDim(M, la.id, lb.id) };
        if (!found || (cand.measured && !found.measured)) found = cand;
      }
    }
    return { circ, diams, found };
  }

  const list = [
    {
      id: 'square',
      level: 1,
      title: 'ריבוע מושלם',
      concept: 'אילוצים מול מידות',
      brief: 'שרטטו ריבוע שאורך צלעו 40 ושאחת מפינותיו בראשית הצירים. האתגר: להגדיר אותו במלואו בעזרת מידה אחת בלבד — כל השאר באילוצים.',
      goals: ['מרובע סגור', 'ארבע צלעות שוות', 'ארבע זוויות ישרות', 'אורך הצלע 40', 'פינה בראשית הצירים', 'מוגדר במלואו — שום דבר לא זז', 'מידה נעולה אחת בלבד'],
      check: (ctx) => shapeCheck(ctx, 4, (p) => (p ? [H.allEq(p.sides), p.angles.every((a) => H.near(a, 90, 1e-3)), p.sides.every((s) => H.near(s, 40)), p.ids.includes('O')] : [0, 0, 0, 0])),
      hint: 'בכלי "מצולע" התחילו בראשית הצירים ושרטטו צלעות ישרות — הכלי יוסיף "אופקי" ו"אנכי" לבד. סמנו שתי צלעות סמוכות ובחרו "שווים". לבסוף, בכלי "מידה" לחצו על צלע והקלידו 40.',
      insight: 'ריבוע הוא מלבן ששתי צלעות סמוכות בו שוות. כל אילוץ מבטא כוונה וחוסך מידה — כך מהנדסים חושבים: לא רק מספרים, אלא יחסים בין צורות.',
    },
    {
      id: 'equilateral',
      level: 1,
      title: 'משולש שווה צלעות',
      concept: 'ספירת דרגות חופש',
      brief: 'שרטטו משולש שווה צלעות שאורך צלעו 60, שאחד מקודקודיו בראשית ושאחת מצלעותיו אופקית — מוגדר במלואו, עם מידה אחת בלבד.',
      goals: ['משולש סגור', 'שלוש צלעות שוות', 'אורך הצלע 60', 'צלע אחת אופקית', 'קודקוד בראשית הצירים', 'מוגדר במלואו', 'מידה נעולה אחת בלבד'],
      check: (ctx) => shapeCheck(ctx, 3, (p) => (p ? [H.allEq(p.sides), p.sides.every((s) => H.near(s, 60)), H.horizontalSide(p), p.ids.includes('O')] : [0, 0, 0, 0])),
      hint: 'למשולש חופשי יש 6 דרגות חופש (3 קודקודים × 2). קודקוד בראשית מוריד 2, "שווים" פעמיים מוריד 2, "אופקי" מוריד 1 — ומידה אחת מורידה את האחרונה.',
      insight: 'ספירת דרגות חופש היא חשבון פשוט: 6 − 2 − 2 − 1 − 1 = 0. כשמגיעים לאפס — הצורה נקבעת לגמרי. זה בדיוק "מוגדר במלואו".',
    },
    {
      id: 'house',
      level: 2,
      title: 'הבית',
      concept: 'הגדרה מלאה של שרטוט קיים',
      brief: 'לפניכם סקיצה של בית, אבל שום דבר בה אינו מדויק. הגדירו אותה: בסיס אופקי באורך 80, קירות אנכיים בגובה 50, וגג סימטרי עם זווית ישרה בפסגה.',
      view: [40, 38, 150],
      setup(M) {
        const B = M.addPoint(83, 3), C = M.addPoint(86, 47), E = M.addPoint(38, 77), D = M.addPoint(-2, 52);
        M.addLine('O', B.id);
        M.addLine(B.id, C.id);
        M.addLine(C.id, E.id);
        M.addLine(E.id, D.id);
        M.addLine(D.id, 'O');
        return { A: 'O', B: B.id, C: C.id, D: D.id, E: E.id };
      },
      goals: ['בסיס אופקי באורך 80', 'שני קירות אנכיים בגובה 50', 'שני צדי הגג שווים', 'זווית ישרה בפסגת הגג', 'הבית מוגדר במלואו'],
      check(ctx) {
        const { M, A, st } = ctx;
        const k = st.ids || {};
        const P = ['A', 'B', 'C', 'D', 'E'].map((n) => M.pt(k[n]));
        if (!P.every(Boolean)) return [false, false, false, false, false];
        const [a, b, c, d, e] = P;
        const L = (x, y) => !!M.lineBetween(k[x], k[y]);
        const base = L('A', 'B') && H.near(a.y, b.y, 1e-6) && H.near(G.dist(a, b), 80);
        const walls = L('B', 'C') && L('A', 'D') && H.near(b.x, c.x, 1e-6) && H.near(a.x, d.x, 1e-6) && H.near(G.dist(b, c), 50) && H.near(G.dist(a, d), 50);
        const roof = L('C', 'E') && L('D', 'E') && H.near(G.dist(c, e), G.dist(d, e));
        const apex = roof && H.near(G.angleAt(e, c, d) / G.DEG, 90, 1e-3);
        return [base, walls, roof, apex, H.full(A) && base && walls && roof && apex];
      },
      hint: 'סמנו את הבסיס ← "אופקי"; כל קיר ← "אנכי". מדדו את הבסיס והקלידו 80, ואת אחד הקירות — 50 (את השני השוו אליו ב"שווים"). שני צדי הגג ← "שווים". ולבסוף, מדדו את הזווית בפסגה — לחצו על שני צדי הגג — והקלידו 90.',
      insight: 'שמונה דרגות חופש — שמונה החלטות: אופקי, שני אנכיים, שתי מידות, שני שוויונים וזווית. זה מה שמהנדסים עושים בכל שרטוט: לוודא שכל דבר נקבע בדיוק פעם אחת.',
    },
    {
      id: 'area',
      level: 2,
      title: 'אותו שטח',
      concept: 'שטח משולש',
      brief: 'שרטטו משולש שבסיסו 80 והגובה אליו 50. אחר כך גררו את הקודקוד העליון הצידה — מה קורה לשטח?',
      goals: ['משולש סגור', 'בסיס באורך 80 (מידה נעולה)', 'גובה 50 מהקודקוד אל הבסיס (מידה נעולה)', 'גררו את הקודקוד העליון הצידה'],
      check(ctx) {
        const { M } = ctx;
        const judge = (p) => {
          let best = [false, false, false];
          for (let i = 0; i < 3; i++) {
            const a = p.ids[i], b = p.ids[(i + 1) % 3], apex = p.ids[(i + 2) % 3];
            const line = M.lineBetween(a, b);
            const base = H.distDim(M, a, b, 80);
            const height = !!line && H.dims(M, true).some((c) => c.kind === 'pointLine' && c.p === apex && c.l === line.id && H.near(c.value, 50, 1e-6));
            const r = [base, height, base && height && H.travel(ctx, apex) >= 30];
            if (H.count(r) > H.count(best)) best = r;
          }
          return best;
        };
        const ps = H.polys(M, 3);
        const b = H.best(ps, (p) => H.count(judge(p)));
        return [!!b, ...(b ? judge(b) : [false, false, false])];
      },
      readout(ctx) {
        const ps = H.polys(ctx.M, 3);
        return ps.length ? 'שטח המשולש: ' + G.fmt(ps[0].area, 2) : '';
      },
      hint: 'אחרי שיש משולש: בכלי "מידה" לחצו על הבסיס, הציבו את המידה והקלידו 80. לגובה — לחצו על הקודקוד העליון ואחר כך על הבסיס, והקלידו 50. עכשיו, בכלי הבחירה, גררו את הקודקוד.',
      insight: 'המשולש שינה את צורתו לגמרי — אבל השטח נשאר 2000 = 80·50÷2. כל המשולשים שיש להם אותו בסיס ואותו גובה שווים בשטחם: הקודקוד פשוט נע על ישר המקביל לבסיס.',
    },
    {
      id: 'parallelogram',
      level: 2,
      title: 'מקבילית',
      concept: 'תכונות המקבילית',
      brief: 'שרטטו מרובע והפכו אותו למקבילית: כל שתי צלעות נגדיות מקבילות. מדדו שתי זוויות נגדיות וגררו קודקוד. מה אתם מגלים?',
      goals: ['מרובע סגור', 'שני זוגות של צלעות נגדיות מקבילות', 'מדידה של שתי זוויות נגדיות', 'גררו קודקוד וצפו בזוויות'],
      check(ctx) {
        const { M } = ctx;
        const par = (p, i) => {
          const u = G.norm(G.sub(p.P[(i + 1) % 4], p.P[i])), v = G.norm(G.sub(p.P[(i + 3) % 4], p.P[(i + 2) % 4]));
          return Math.abs(G.cross(u, v)) < 1e-6;
        };
        const judge = (p) => {
          const parallel = par(p, 0) && par(p, 1);
          const at = new Set();
          for (let i = 0; i < 4; i++) {
            const prev = M.lineBetween(p.ids[(i + 3) % 4], p.ids[i]), next = M.lineBetween(p.ids[i], p.ids[(i + 1) % 4]);
            if (prev && next && H.angleDim(M, prev.id, next.id)) at.add(i);
          }
          const opposite = (at.has(0) && at.has(2)) || (at.has(1) && at.has(3));
          return [parallel, opposite, parallel && opposite && p.ids.some((id) => H.travel(ctx, id) >= 20)];
        };
        const ps = H.polys(M, 4);
        const b = H.best(ps, (p) => H.count(judge(p)));
        return [!!b, ...(b ? judge(b) : [false, false, false])];
      },
      readout(ctx) {
        const ps = H.polys(ctx.M, 4);
        return ps.length ? 'הזוויות: ' + ps[0].angles.map((a) => G.fmt(a, 1) + '°').join(' · ') : '';
      },
      hint: 'סמנו שתי צלעות נגדיות ← "מקבילים", ואחר כך את הזוג השני. בכלי "מידה" לחצו על שתי צלעות שנפגשות בקודקוד ואז במקום ריק — בלי להקליד ערך, רק למדוד. עשו זאת גם בקודקוד שממול.',
      insight: 'במקבילית זוויות נגדיות שוות תמיד. נסו לנעול אחת מהן (הקלידו ערך) ואז למדוד שוב את זו שממולה — התוכנה תסמן אותה מיד כ"נקבעת על ידי האילוצים". היא "יודעת" את המשפט!',
    },
    {
      id: 'thales',
      level: 2,
      title: 'משפט תאלס',
      concept: 'זווית היקפית',
      brief: 'שרטטו מעגל שמרכזו בראשית ובו קוטר. מקצות הקוטר שרטטו שני קטעים אל נקודה שלישית על המעגל. מדדו את הזווית בנקודה הזו — וגררו אותה לאורך המעגל.',
      goals: ['מעגל שמרכזו בראשית הצירים', 'קוטר: קטע שקצותיו על המעגל ועובר דרך המרכז', 'נקודה שלישית על המעגל, מחוברת לשני קצות הקוטר', 'מדידת הזווית בנקודה השלישית', 'גררו את הנקודה השלישית לאורך המעגל'],
      check(ctx) {
        const t = thalesFind(ctx.M);
        if (!t) return [false, false, false, false, false];
        const f = t.found;
        return [true, t.diams.length > 0, !!f, !!f && f.measured, !!f && f.measured && H.travel(ctx, f.p) >= 30];
      },
      readout(ctx) {
        const t = thalesFind(ctx.M);
        if (!t || !t.found) return '';
        const M = ctx.M, f = t.found;
        const a = f.la.p1 === f.p ? f.la.p2 : f.la.p1, b = f.lb.p1 === f.p ? f.lb.p2 : f.lb.p1;
        return 'הזווית בנקודה: ' + G.fmt(G.angleAt(M.pt(f.p), M.pt(a), M.pt(b)) / G.DEG, 2) + '°';
      },
      hint: 'מעגל: מרכז בראשית. קוטר: קטע ששני קצותיו נצמדים למעגל — סמנו אותו יחד עם נקודת הראשית ובחרו "אמצע". נקודה שלישית: שני קטעים מקצות הקוטר אל נקודה שנצמדת למעגל. מדידה: בכלי "מידה" לחצו על שני הקטעים.',
      insight: 'זווית היקפית הנשענת על קוטר היא תמיד זווית ישרה — משפט תאלס. שימו לב: התוכנה סימנה את המדידה כ"נקבעת על ידי האילוצים". היא הראתה בעצמה שהזווית לא יכולה להיות שום דבר אחר מ־90°.',
    },
    {
      id: 'incircle',
      level: 3,
      title: 'המעגל החסום',
      concept: 'משיקים למעגל',
      brief: 'שרטטו משולש כלשהו ומעגל בתוכו. הפכו את המעגל למשיק לשלוש הצלעות — ואז גררו את קודקודי המשולש.',
      goals: ['משולש סגור', 'מעגל המשיק לשלוש הצלעות', 'גררו קודקוד — המעגל נשאר חסום'],
      check(ctx) {
        const { M } = ctx;
        const judge = (p) => {
          const ls = [0, 1, 2].map((i) => M.lineBetween(p.ids[i], p.ids[(i + 1) % 3]));
          if (ls.some((l) => !l)) return [false, false];
          const tangentTo = (e, l) => [...M.constraints.values()].some((c) => c.type === 'tangentLC' && c.l === l.id && c.e === e.id);
          const circ = H.circles(M).find((e) => ls.every((l) => tangentTo(e, l)));
          const ok = !!circ && ls.every((l) => H.near(G.distToLine(M.pt(circ.c), M.pt(l.p1), M.pt(l.p2)), circ.r, 1e-4));
          return [ok, ok && p.ids.some((id) => H.travel(ctx, id) >= 30)];
        };
        const ps = H.polys(M, 3);
        const b = H.best(ps, (p) => H.count(judge(p)));
        return [!!b, ...(b ? judge(b) : [false, false])];
      },
      hint: 'שרטטו מעגל קטן בתוך המשולש. סמנו את המעגל ואת אחת הצלעות ובחרו "משיק". חזרו על כך עם שתי הצלעות האחרות.',
      insight: 'מרכז המעגל החסום הוא נקודת המפגש של חוצי הזוויות. לא בניתם אף חוצה זווית — שלושה משיקים קובעים מעגל אחד בלבד, והתוכנה מצאה אותו בעצמה.',
    },
    {
      id: 'ladder',
      level: 3,
      title: 'הסולם המחליק',
      concept: 'מקום גאומטרי',
      brief: 'סולם באורך 100 נשען על קיר: הקצה העליון מחליק על ציר y והתחתון על ציר x. סמנו את אמצע הסולם, הפעילו לו "עקבות" וגררו את הסולם. איזו צורה מצייר האמצע?',
      view: [45, 45, 170],
      goals: ['קטע באורך 100 (מידה נעולה)', 'קצה אחד מחליק על ציר y', 'הקצה השני מחליק על ציר x', 'נקודה באמצע הסולם, עם עקבות', 'גררו את הסולם וצפו במסלול'],
      check(ctx) {
        const { M, A } = ctx;
        const onY = (id) => H.det(A, id, 0) && H.near(M.pt(id).x, 0, 1e-6) && !H.det(A, id, 1);
        const onX = (id) => H.det(A, id, 1) && H.near(M.pt(id).y, 0, 1e-6) && !H.det(A, id, 0);
        let best = [false, false, false, false, false];
        for (const l of H.lines(M)) {
          const len = H.distDim(M, l.p1, l.p2, 100);
          const gy = onY(l.p1) || onY(l.p2);
          const gx = (onY(l.p1) && onX(l.p2)) || (onY(l.p2) && onX(l.p1)) || (!gy && (onX(l.p1) || onX(l.p2)));
          const mid = [...M.constraints.values()].find((c) => c.type === 'midpoint' && c.l === l.id && M.pt(c.p) && M.pt(c.p).trace);
          const moved = !!mid && len && gy && gx && H.span(ctx.traces.get(mid.p) || []) >= 40;
          const r = [len, gy, gx, !!mid, moved];
          if (H.count(r) > H.count(best)) best = r;
        }
        return best;
      },
      readout(ctx) {
        const M = ctx.M;
        const mid = [...M.constraints.values()].find((c) => c.type === 'midpoint' && M.ent(c.l) && H.distDim(M, M.ent(c.l).p1, M.ent(c.l).p2, 100));
        return mid ? 'מרחק האמצע מהראשית: ' + G.fmt(G.dist(M.pt(mid.p), M.pt('O')), 2) : '';
      },
      hint: 'שרטטו קטע. סמנו כל קצה יחד עם הציר המתאים ובחרו "על הציר". מדדו את הקטע והקלידו 100. בכלי "נקודה" לחצו על אמצע הקטע; אחר כך סמנו את הנקודה ובחרו "עקבות". עכשיו גררו את אחד הקצוות.',
      insight: 'האמצע נע על רבע מעגל שרדיוסו 50 סביב הפינה! במשולש ישר זווית, התיכון ליתר שווה למחצית היתר — ולכן האמצע נמצא תמיד במרחק 50 מהראשית.',
    },
  ];

  MG.Challenges = { list, H };
})();
