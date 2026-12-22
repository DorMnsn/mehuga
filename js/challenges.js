/* מחוגה — the journey: short geometry challenges in four worlds, with goals that are checked live.
 *
 * Three kinds, which can mix:
 *   build   draw or fix something until the goals are met
 *   stars   pass a shape, or the path of a moving point, through every star
 *   guess   answer a question first, then drag and see what really happens
 *
 * tool: the one that is in hand when the challenge opens. hand: it has to be solved by dragging, not by itself.
 */
(function () {
  'use strict';
  const MG = (globalThis.MG = globalThis.MG || {});
  const G = MG.G, K = MG.Kit;

  /** how close a line has to pass to collect a star */
  const STAR = 1.3;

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
    moved: (ctx, ids) => ids.reduce((s, id) => s + H.travel(ctx, id), 0),
    /** is it still true after the shape was dragged this far? A shape that breaks on the way starts over. */
    held(ctx, ok, ids, need) {
      const st = ctx.st, t = H.moved(ctx, ids);
      if (!ok) { delete st.held; return false; }
      if (st.held == null || t < st.held) st.held = t;
      return t - st.held >= need;
    },
    /** the sketch can be drawn without lifting the pencil: one piece, and at most two loose ends */
    oneStroke(M, lines) {
      const deg = new Map(), next = new Map();
      for (const l of lines) {
        for (const [a, b] of [[l.p1, l.p2], [l.p2, l.p1]]) {
          deg.set(a, (deg.get(a) || 0) + 1);
          if (!next.has(a)) next.set(a, []);
          next.get(a).push(b);
        }
      }
      if (!deg.size) return false;
      const seen = new Set(), walk = [deg.keys().next().value];
      while (walk.length) {
        const p = walk.pop();
        if (seen.has(p)) continue;
        seen.add(p);
        walk.push(...next.get(p));
      }
      return seen.size === deg.size && [...deg.values()].filter((d) => d % 2).length <= 2;
    },
    /** which stars does this shape pass through? */
    starsOn: (M, e, stars) => stars.map(([x, y]) => {
      const q = { x, y };
      return (e.type === 'line' ? G.distToSeg(q, M.pt(e.p1), M.pt(e.p2)) : Math.abs(G.dist(q, M.pt(e.c)) - e.r)) <= STAR;
    }),
    /** which stars does the path of a point pass through? */
    starsOnPath: (pts, stars) => stars.map(([x, y]) => pts.some((p, i) => i > 0 && G.distToSeg({ x, y }, pts[i - 1], p) <= STAR)),
    /** of several shapes, the stars of the one that has the most */
    bestStars(M, shapes, stars) {
      const b = H.best(shapes, (e) => H.count(H.starsOn(M, e, stars)));
      return b ? H.starsOn(M, b, stars) : stars.map(() => false);
    },
    distDim: (M, a, b, v) => H.dims(M, true).some((c) => c.kind === 'dist' && ((c.a === a && c.b === b) || (c.a === b && c.b === a)) && H.near(c.value, v, 1e-6)),
    angleDim: (M, l1, l2) => H.dims(M).find((c) => c.kind === 'angle' && ((c.l1 === l1 && c.l2 === l2) || (c.l1 === l2 && c.l2 === l1))),
    /** is coordinate k (0 = x, 1 = y) of point id fixed by the constraints? */
    det(A, id, k) {
      const ix = A && A.idx.get(id);
      if (!ix) return false;
      return ix[k] < 0 || A.det[ix[k]] === 1;
    },
    /** circles of the same size centred on the rim of this one: the longest run with 60° from each to the next */
    petals(M, base) {
      const o = M.pt(base.c), eps = 1e-3 * base.r;
      const at = H.circles(M).filter((e) => e !== base && H.near(e.r, base.r, eps) && H.near(G.dist(M.pt(e.c), o), base.r, eps))
        .map((e) => G.angle(G.sub(M.pt(e.c), o)));
      let run = 0;
      for (const a of at) {
        let n = 1;
        while (n < 6 && at.some((b) => Math.abs(G.wrapPi(b - a - (n * Math.PI) / 3)) < 0.2 * G.DEG)) n++;
        run = Math.max(run, n);
      }
      return run;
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

  /** which corners of a polygon have their angle measured? */
  function measuredCorners(M, p) {
    const n = p.ids.length, at = new Set();
    for (let i = 0; i < n; i++) {
      const prev = M.lineBetween(p.ids[(i + n - 1) % n], p.ids[i]), next = M.lineBetween(p.ids[i], p.ids[(i + 1) % n]);
      if (prev && next && H.angleDim(M, prev.id, next.id)) at.add(i);
    }
    return at;
  }

  const isParallelogram = (p) => [0, 1].every((i) => {
    const u = G.norm(G.sub(p.P[(i + 1) % 4], p.P[i])), v = G.norm(G.sub(p.P[(i + 3) % 4], p.P[(i + 2) % 4]));
    return Math.abs(G.cross(u, v)) < 1e-6;
  });

  /** a diameter with a third point of the same circle joined to both of its ends */
  function thalesFind(M) {
    let found = null;
    for (const circ of H.circles(M)) {
      const O = M.pt(circ.c), tol = 1e-4 * Math.max(1, circ.r);
      const on = (id) => id !== circ.c && Math.abs(G.dist(M.pt(id), O) - circ.r) <= tol;
      for (const d of H.lines(M)) {
        if (!on(d.p1) || !on(d.p2) || G.distToLine(O, M.pt(d.p1), M.pt(d.p2)) > tol) continue;
        for (const p of M.points.values()) {
          if (p.hidden || p.id === d.p1 || p.id === d.p2 || !on(p.id)) continue;
          const la = M.lineBetween(p.id, d.p1), lb = M.lineBetween(p.id, d.p2);
          if (!la || !lb) continue;
          const cand = { circ, d, p: p.id, la, lb, measured: !!H.angleDim(M, la.id, lb.id) };
          if (!found || (cand.measured && !found.measured)) found = cand;
        }
      }
    }
    return found;
  }

  /** the lines from the corners of a triangle to the middles of the sides across */
  function medians(M, ids) {
    return ids.map((v, i) => {
      const side = M.lineBetween(ids[(i + 1) % 3], ids[(i + 2) % 3]);
      if (!side) return null;
      const mids = [...M.constraints.values()].filter((c) => c.type === 'midpoint' && c.l === side.id).map((c) => c.p);
      return mids.map((m) => M.lineBetween(v, m)).find(Boolean) || null;
    });
  }

  /** goals of a guess: first the answer, then finding out */
  const guessed = (ctx) => ctx.st.guess != null;
  const deg = (v) => G.fmt(v, 1) + '°';

  const WORLDS = [
    { id: 'lines', name: 'אי הקווים', about: 'קטעים, מרובעים וחידה אחת מפורסמת', hat: 'party' },
    { id: 'triangles', name: 'עמק המשולשים', about: 'זוויות, שטחים ונקודות סודיות', hat: 'scholar' },
    { id: 'circles', name: 'ים המעגלים', about: 'פרחים, מטבעות וזוויות שלא זזות', hat: 'crown' },
    { id: 'machines', name: 'מפעל המכונות', about: 'גלגלים, סולמות ומכונות שמציירות', hat: 'cap' },
  ];

  const list = [
    /* ---------- lines ---------- */
    {
      id: 'stars3',
      world: 'lines',
      level: 1,
      icon: 'stars',
      tool: 'segment',
      title: 'שלושה כוכבים, קו אחד',
      concept: 'ישר דרך שתי נקודות',
      brief: 'מתחו קטע אחד שעובר דרך כל הכוכבים.',
      view: [45, 32, 95],
      stars: [[15, 10], [45, 30], [75, 50]],
      goals: ['קטע אחד שנוגע בשלושת הכוכבים'],
      check(ctx) {
        ctx.st.on = H.bestStars(ctx.M, H.lines(ctx.M), this.stars);
        return [ctx.st.on.every(Boolean)];
      },
      hint: 'בוחרים בכלי "קטע", לוחצים על כוכב אחד בקצה ואז על הכוכב בקצה השני. לא יצא בדיוק? גוררים את הקצוות.',
      insight: 'דרך שתי נקודות עובר קו ישר אחד בלבד. לכן מספיק לכוון לשני כוכבים, והשלישי כבר חיכה על אותו הקו.',
    },
    {
      id: 'square',
      world: 'lines',
      level: 1,
      icon: 'square',
      tool: 'polygon',
      title: 'ריבוע שלא מתקלקל',
      concept: 'צלעות וזוויות בריבוע',
      brief: 'ציירו ריבוע שנשאר ריבוע גם כשגוררים אותו.',
      goals: ['מרובע סגור', 'ארבע צלעות שוות', 'ארבע זוויות ישרות', 'גוררים פינה, והוא עדיין ריבוע'],
      check(ctx) {
        const { M } = ctx;
        const judge = (p) => [H.allEq(p.sides), p.angles.every((a) => H.near(a, 90, 1e-3))];
        const b = H.best(H.polys(M, 4), (p) => H.count(judge(p)));
        const g = b ? judge(b) : [false, false];
        return [!!b, ...g, H.held(ctx, g.every(Boolean), b ? b.ids : [], 25)];
      },
      hint: 'בכלי "מצולע" ציירו מרובע עם קווים ישרים, והכלי יוסיף לבד "אופקי" ו"אנכי". אחר כך סמנו שתי צלעות שנפגשות ובחרו "שווים".',
      insight: 'ציור של ריבוע מתקלקל ברגע שנוגעים בו. ריבוע אמיתי מחזיק מעמד, כי החוקים שלו שומרים עליו: צלעות שוות וזוויות ישרות.',
    },
    {
      id: 'nine',
      world: 'lines',
      level: 2,
      icon: 'nine',
      tool: 'segment',
      title: 'תשעה כוכבים, ארבעה קווים',
      concept: 'חשיבה מחוץ לקופסה',
      brief: 'עברו דרך כל תשעת הכוכבים בארבעה קווים ישרים, בלי להרים את העיפרון.',
      view: [52, 42, 130],
      stars: [20, 45, 70].flatMap((x) => [10, 35, 60].map((y) => [x, y])),
      goals: ['כל תשעת הכוכבים', 'לא יותר מארבעה קטעים', 'בלי להרים את העיפרון: כל קטע מתחיל בקצה של אחר'],
      check(ctx) {
        const ls = H.lines(ctx.M);
        const on = ls.map((l) => H.starsOn(ctx.M, l, this.stars));
        ctx.st.on = this.stars.map((_, i) => on.some((o) => o[i]));
        return [ctx.st.on.every(Boolean), ls.length > 0 && ls.length <= 4, H.oneStroke(ctx.M, ls)];
      },
      hint: 'אף אחד לא אמר שהקווים חייבים להיעצר בכוכב. נסו להמשיך קו הלאה, אל מחוץ לריבוע.',
      insight: 'כמעט כולם מנסים להישאר בתוך הריבוע, למרות שאין חוק כזה. החידה הזאת בת יותר ממאה שנה, והיא קשורה לביטוי "לחשוב מחוץ לקופסה".',
    },
    {
      id: 'house',
      world: 'lines',
      level: 2,
      icon: 'house',
      title: 'הבית העקום',
      concept: 'מידות וזוויות',
      brief: 'מי בנה את הבית הזה? ישרו אותו: רצפה באורך 80, קירות בגובה 50, וגג סימטרי עם זווית ישרה בפסגה.',
      view: [40, 40, 150],
      setup(M) {
        const s = K.shape(M, ['O', [83, 3], [86, 47], [38, 77], [-2, 52]], 1);
        return { A: 'O', B: s.p[1], C: s.p[2], E: s.p[3], D: s.p[4] };
      },
      goals: ['רצפה אופקית באורך 80', 'שני קירות אנכיים בגובה 50', 'שני צדי הגג שווים', 'זווית ישרה בפסגת הגג', 'הכול יציב: שום דבר כבר לא זז'],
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
      hint: 'לחצו על הרצפה, בחרו "אופקי" והקלידו 80. כל קיר: "אנכי" ו־50. סמנו את שני צדי הגג ובחרו "שווים", ואז סמנו אותם שוב ובחרו "מאונכים".',
      insight: 'כל חוק קבע משהו אחד בבית, עד שלא נשאר לו לאן לזוז. בדיוק כמו בבית אמיתי: מספיק קורה אחת חסרה, והגג מתנדנד.',
    },
    {
      id: 'parallelogram',
      world: 'lines',
      level: 2,
      icon: 'parallelogram',
      tool: 'polygon',
      title: 'הזוויות התאומות',
      concept: 'תכונות המקבילית',
      card: 'parallelogram',
      brief: 'הפכו מרובע למקבילית: כל שתי צלעות נגדיות מקבילות. מדדו שתי זוויות שנמצאות זו מול זו, וגררו.',
      goals: ['מרובע סגור', 'שני זוגות של צלעות מקבילות', 'מודדים שתי זוויות שנמצאות זו מול זו', 'גוררים פינה ומסתכלים על הזוויות'],
      check(ctx) {
        const { M } = ctx;
        const judge = (p) => {
          const parallel = isParallelogram(p), at = measuredCorners(M, p);
          const opposite = (at.has(0) && at.has(2)) || (at.has(1) && at.has(3));
          return [parallel, opposite, parallel && opposite && p.ids.some((id) => H.travel(ctx, id) >= 20)];
        };
        const b = H.best(H.polys(M, 4), (p) => H.count(judge(p)));
        return [!!b, ...(b ? judge(b) : [false, false, false])];
      },
      readout(ctx) {
        const ps = H.polys(ctx.M, 4);
        return ps.length ? 'הזוויות: ' + ps[0].angles.map(deg).join(' · ') : '';
      },
      hint: 'סמנו שתי צלעות נגדיות ובחרו "מקבילים", ואז את הזוג השני. בכלי "מדידה" לחצו על שתי צלעות שנפגשות בפינה, ואז במקום ריק. עשו אותו דבר גם בפינה שממול.',
      insight: 'במקבילית, זוויות נגדיות תמיד שוות. לכן זרועות של מנורות שולחן ושערים מתקפלים בנויים ממקביליות: כשהם זזים, הכול נשאר מתואם.',
    },
    {
      id: 'varignon',
      world: 'lines',
      level: 2,
      icon: 'varignon',
      title: 'הצורה הסודית',
      concept: 'אמצעי צלעות במרובע',
      card: 'varignon',
      brief: 'חיברנו את האמצעים של ארבע הצלעות, ונוצר מרובע קטן בפנים.',
      view: [52, 38, 115],
      setup(M) {
        const out = K.shape(M, [[10, 5], [95, 15], [78, 75], [18, 62]], 2);
        const m = out.l.map((l) => K.mid(M, l)), inner = K.shape(M, m, 0);
        return { big: out.p, small: inner.p };
      },
      guess: { q: 'איזו צורה תהיה בפנים גם אחרי שנגרור את הפינות?', options: ['בכל פעם צורה אחרת', 'תמיד מקבילית', 'תמיד ריבוע'], answer: 1 },
      goals: ['מנחשים', 'גוררים את הפינות של המרובע הגדול'],
      check: (ctx) => [guessed(ctx), guessed(ctx) && H.moved(ctx, ctx.st.ids.big) >= 70],
      readout(ctx) {
        const p = ctx.st.ids.small.map((id) => ctx.M.pt(id));
        return guessed(ctx) && p.every(Boolean) ? 'הצלעות בפנים: ' + p.map((a, i) => G.fmt(G.dist(a, p[(i + 1) % 4]), 1)).join(' · ') : '';
      },
      hint: 'גררו פינה אחת רחוק, אפילו לתוך המרובע. האם הצלעות הנגדיות בפנים עדיין שוות?',
      insight: 'תמיד מקבילית, גם כשהמרובע הגדול עקום ומוזר! כל צלע פנימית מקבילה לאלכסון של המרובע הגדול ושווה לחצי ממנו. את זה גילה פייר וריניון, מתמטיקאי צרפתי, לפני כ־300 שנה.',
    },

    /* ---------- triangles ---------- */
    {
      id: 'equilateral',
      world: 'triangles',
      level: 1,
      icon: 'triangle',
      tool: 'polygon',
      title: 'שלוש צלעות שוות',
      concept: 'משולש שווה צלעות',
      card: 'equilateral',
      brief: 'ציירו משולש שכל צלעותיו שוות, ונשאר כזה גם כשגוררים אותו.',
      goals: ['משולש סגור', 'שלוש צלעות שוות', 'גוררים קודקוד, והצלעות נשארות שוות'],
      check(ctx) {
        const b = H.best(H.polys(ctx.M, 3), (p) => (H.allEq(p.sides) ? 1 : 0));
        const eq = !!b && H.allEq(b.sides);
        return [!!b, eq, H.held(ctx, eq, b ? b.ids : [], 25)];
      },
      readout(ctx) {
        const ps = H.polys(ctx.M, 3);
        return ps.length ? 'הזוויות: ' + ps[0].angles.map(deg).join(' · ') : '';
      },
      hint: 'ציירו משולש בכלי "מצולע". סמנו את שלוש הצלעות זו אחר זו ובחרו "שווים".',
      insight: 'כשכל הצלעות שוות, גם כל הזוויות שוות: 60 מעלות כל אחת. לפני יותר מ־2,000 שנה הראה אוקלידס איך לבנות משולש כזה בעזרת שני מעגלים. רוצים לנסות?',
    },
    {
      id: 'anglesum',
      world: 'triangles',
      level: 1,
      icon: 'angle',
      title: 'שלוש זוויות נפגשות',
      concept: 'סכום הזוויות במשולש',
      card: 'anglesum',
      brief: 'מדדנו את שלוש הזוויות של המשולש.',
      view: [52, 40, 115],
      setup(M) {
        const s = K.shape(M, [[10, 10], [95, 15], [42, 75]], 1);
        for (let i = 0; i < 3; i++) K.angle(M, s.l[(i + 2) % 3], s.l[i], 17);
        return { tri: s.p };
      },
      guess: { q: 'מה יקרה לסכום של שלוש הזוויות כשנמתח את המשולש?', options: ['הסכום יגדל', 'הסכום יקטן', 'הסכום לא ישתנה'], answer: 2 },
      goals: ['מנחשים', 'מותחים את המשולש עד שיש בו זווית גדולה מ־140°'],
      check(ctx) {
        const g = guessed(ctx), p = H.poly(ctx.M, ctx.st.ids.tri.filter((id) => ctx.M.pt(id)));
        if (g && p.ids.length === 3 && H.moved(ctx, p.ids) >= 15 && Math.max(...p.angles) > 140) ctx.st.wide = true;
        return [g, g && !!ctx.st.wide];
      },
      readout(ctx) {
        const p = H.poly(ctx.M, ctx.st.ids.tri.filter((id) => ctx.M.pt(id)));
        if (p.ids.length < 3) return '';
        // the shown numbers have to add up to exactly 180
        const a = Math.round(p.angles[0]), b = Math.round(p.angles[1]);
        return K.ltr(`${a}° + ${b}° + ${180 - a - b}° = 180°`);
      },
      hint: 'גררו קודקוד אחד קרוב מאוד לצלע שמולו.',
      insight: 'תמיד 180 מעלות, בכל משולש בעולם. בדיקה בבית: גוזרים משולש מנייר, תולשים את שלוש הפינות ומניחים אותן זו ליד זו. הן יוצרות קו ישר.',
    },
    {
      id: 'area',
      world: 'triangles',
      level: 2,
      icon: 'area',
      tool: 'polygon',
      title: 'שטח שלא זז',
      concept: 'שטח משולש',
      brief: 'ציירו משולש שבסיסו 80 והגובה אליו 50. עכשיו גררו את הקודקוד העליון הצידה. מה קורה לשטח?',
      goals: ['משולש סגור', 'בסיס באורך 80', 'גובה 50 מהקודקוד אל הבסיס', 'גוררים את הקודקוד העליון הצידה'],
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
        const b = H.best(H.polys(M, 3), (p) => H.count(judge(p)));
        return [!!b, ...(b ? judge(b) : [false, false, false])];
      },
      readout(ctx) {
        const ps = H.polys(ctx.M, 3);
        return ps.length ? 'שטח המשולש: ' + G.fmt(ps[0].area, 2) : '';
      },
      hint: 'לחצו על הבסיס והקלידו 80. לגובה: בכלי "מדידה" לחצו על הקודקוד העליון, אחר כך על הבסיס, ואז במקום ריק, והקלידו 50.',
      insight: 'המשולש השתנה לגמרי, והשטח נשאר אותו שטח: ' + K.ltr('80 · 50 ÷ 2 = 2000') + '. כל המשולשים שיש להם אותו בסיס ואותו גובה שווים בשטחם.',
    },
    {
      id: 'balance',
      world: 'triangles',
      level: 2,
      icon: 'balance',
      title: 'נקודת האיזון',
      concept: 'תיכונים במשולש',
      card: 'medians',
      brief: 'איפה לשים אצבע כדי שמשולש מקרטון לא ייפול? חברו כל קודקוד אל אמצע הצלע שמולו.',
      view: [50, 42, 120],
      setup(M) {
        const s = K.shape(M, [[8, 8], [98, 16], [40, 80]], 5);
        return { tri: s.p };
      },
      goals: ['קו ראשון מקודקוד אל אמצע הצלע שמולו', 'קו שני', 'קו שלישי', 'גוררים קודקוד: שלושתם עדיין נפגשים'],
      check(ctx) {
        const { M, st } = ctx;
        const n = H.count(medians(M, st.ids.tri));
        return [n > 0, n > 1, n > 2, H.held(ctx, n > 2, st.ids.tri, 25)];
      },
      hint: 'בכלי "קטע": לחצו על קודקוד, ואז קרוב לאמצע הצלע שמולו. הקו ייצמד בדיוק לאמצע.',
      insight: 'שלושת הקווים, התיכונים, נפגשים תמיד בנקודה אחת: מרכז הכובד. גזרו משולש מקרטון ונסו: הוא באמת מתאזן שם על קצה של עיפרון.',
    },
    {
      id: 'pythagoras',
      world: 'triangles',
      level: 2,
      icon: 'pythagoras',
      title: 'קרב הריבועים',
      concept: 'משפט פיתגורס',
      card: 'pythagoras',
      brief: 'על כל צלע של משולש ישר זווית יושב ריבוע: אחד גדול מול שניים קטנים.',
      view: [58, 54, 145],
      setup(M) {
        const s = K.shape(M, [[40, 40], [80, 40], [40, 70]], 4), [a, b, c] = s.l;
        K.rule(M, M.relSpec('perpendicular', M.ent(a), M.ent(c)));
        return { tri: s.p, squares: [K.squareOn(M, a, s.p[2], 2), K.squareOn(M, c, s.p[1], 0), K.squareOn(M, b, s.p[0], 1)] };
      },
      guess: { q: 'למי יש שטח גדול יותר?', options: ['לריבוע הגדול', 'לשני הקטנים ביחד', 'בדיוק אותו שטח'], answer: 2 },
      goals: ['מנחשים', 'גוררים קודקוד של המשולש ובודקים את השטחים'],
      check: (ctx) => [guessed(ctx), guessed(ctx) && H.moved(ctx, ctx.st.ids.tri) >= 40],
      readout(ctx) {
        const a = ctx.st.ids.squares.map((s) => { const [p, q] = s.map((id) => ctx.M.pt(id)); return p && q ? G.dist(p, q) ** 2 : NaN; });
        if (!guessed(ctx) || a.some((v) => !isFinite(v))) return '';
        const x = Math.round(a[0]), z = Math.round(a[2]);
        return K.ltr(`${x} + ${z - x} = ${z}`);
      },
      hint: 'אחרי הניחוש מופיעים השטחים. גררו קודקוד של המשולש, והסתכלו עליהם.',
      insight: 'תיקו! שני הריבועים הקטנים ביחד שווים בדיוק לגדול: a² + b² = c². זה משפט פיתגורס, והוא נכון בכל משולש ישר זווית.',
    },
    {
      id: 'incircle',
      world: 'triangles',
      level: 3,
      icon: 'incircle',
      tool: 'polygon',
      title: 'כדור בתוך משולש',
      concept: 'מעגל חסום',
      card: 'incircle',
      brief: 'ציירו משולש ובתוכו מעגל שנוגע בכל שלוש הצלעות. אחר כך גררו את הקודקודים.',
      goals: ['משולש סגור', 'מעגל שנוגע בשלוש הצלעות', 'גוררים קודקוד, והמעגל נשאר בפנים'],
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
        const b = H.best(H.polys(M, 3), (p) => H.count(judge(p)));
        return [!!b, ...(b ? judge(b) : [false, false])];
      },
      hint: 'ציירו מעגל קטן בתוך המשולש. סמנו את המעגל ואת אחת הצלעות ובחרו "משיק". חזרו על זה עם שתי הצלעות האחרות.',
      insight: 'בכל משולש מסתתר מעגל אחד כזה, המעגל החסום. המרכז שלו נמצא במרחק שווה משלוש הצלעות, ולכן שם נפגשים שלושת חוצי הזוויות.',
    },

    /* ---------- circles ---------- */
    {
      id: 'circle4',
      world: 'circles',
      level: 1,
      icon: 'circleStars',
      tool: 'circle',
      title: 'מעגל אחד, ארבעה כוכבים',
      concept: 'מרכז ורדיוס',
      brief: 'מצאו את המעגל שעובר דרך כל ארבעת הכוכבים.',
      view: [40, 36, 85],
      stars: [[25, 55], [60, 50], [55, 15], [15, 35]],
      goals: ['מעגל אחד שנוגע בארבעת הכוכבים'],
      check(ctx) {
        ctx.st.on = H.bestStars(ctx.M, H.circles(ctx.M), this.stars);
        return [ctx.st.on.every(Boolean)];
      },
      hint: 'המרכז נמצא במרחק שווה מכל הכוכבים. גררו אותו אל האמצע, ואז גררו את שפת המעגל עד שהיא נוגעת.',
      insight: 'מעגל הוא כל הנקודות שנמצאות באותו מרחק מהמרכז. לכן, ברגע שמוצאים את המרכז הנכון, כל הכוכבים נדלקים ביחד.',
    },
    {
      id: 'flower',
      world: 'circles',
      level: 1,
      icon: 'flower',
      tool: 'circle',
      title: 'פרח המחוגה',
      concept: 'משושה בתוך מעגל',
      card: 'flower',
      brief: 'לוחצים על שפת המעגל, ואז על המרכז שלו: נוצר מעגל חדש. ממשיכים מהחיתוך, סביב סביב, עד שהפרח נפתח.',
      view: [48, 44, 105],
      setup(M) {
        const c = K.pt(M, 48, 44), e = M.addCircle(c, 20);
        e.col = -1; // only the new circles bring colours
        return { c, e: e.id };
      },
      goals: ['מעגל שמרכזו על השפה והוא עובר דרך האמצע', 'שלושה מעגלים צמודים', 'שישה עלי כותרת'],
      check(ctx) {
        const base = ctx.M.ent(ctx.st.ids.e), n = base ? H.petals(ctx.M, base) : 0;
        return [n >= 1, n >= 3, n >= 6];
      },
      hint: 'בכלי "מעגל", לחצו בדיוק על המקום שבו שני מעגלים נחתכים, ואז על המרכז של המעגל הראשון. הפתיחה של המחוגה לא משתנה.',
      insight: 'הרדיוס נכנס סביב המעגל בדיוק שש פעמים. לכן אפשר למצוא את ששת הקודקודים של משושה משוכלל עם מחוגה בלבד.',
    },
    {
      id: 'coins',
      world: 'circles',
      level: 2,
      icon: 'coins',
      tool: 'circle',
      title: 'שלושה מטבעות',
      concept: 'מעגלים משיקים',
      brief: 'ציירו שלושה מטבעות, והצמידו אותם כך שכל אחד נוגע בשני האחרים.',
      goals: ['שלושה מעגלים', 'כל שני מטבעות נוגעים זה בזה', 'גוררים מטבע, והם נשארים צמודים'],
      check(ctx) {
        const { M } = ctx, cs = H.circles(M).filter((e) => !e.aux);
        const touch = (a, b) => [...M.constraints.values()].some((c) => c.type === 'tangentCC' && c.mode === 'ext' && ((c.e1 === a.id && c.e2 === b.id) || (c.e1 === b.id && c.e2 === a.id)));
        let trio = null;
        for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) for (let k = j + 1; k < cs.length; k++) {
          if (!trio && touch(cs[i], cs[j]) && touch(cs[j], cs[k]) && touch(cs[i], cs[k])) trio = [cs[i], cs[j], cs[k]];
        }
        return [cs.length >= 3, !!trio, H.held(ctx, !!trio, trio ? trio.map((e) => e.c) : [], 25)];
      },
      hint: 'ציירו שלושה מעגלים שלא נוגעים. לחצו על השפה של כל אחד מהם, וכשכולם מסומנים בחרו "משיקים".',
      insight: 'המרחק בין המרכזים של שני מטבעות שנוגעים שווה לסכום הרדיוסים שלהם. לכן המרכזים של שלושה מטבעות זהים יוצרים משולש שווה צלעות.',
    },
    {
      id: 'inscribed',
      world: 'circles',
      level: 2,
      icon: 'inscribed',
      title: 'הזווית העקשנית',
      concept: 'זווית היקפית',
      card: 'inscribed',
      brief: 'הקודקוד של הזווית יושב על שפת המעגל, ואפשר לגרור אותו לאורכה.',
      view: [50, 44, 110],
      setup(M) {
        const c = K.pt(M, 50, 42), r = 36, at = (d) => K.pt(M, 50 + r * Math.cos(d * G.DEG), 42 + r * Math.sin(d * G.DEG));
        const e = M.addCircle(c, r), A = at(215), B = at(325), P = at(110);
        e.col = 5;
        K.rule(M, { type: 'fix', e: e.id });
        K.pin(M, A, B);
        K.rule(M, { type: 'pointOnCircle', p: P, e: e.id });
        const la = M.addLine(P, A), lb = M.addLine(P, B);
        const dim = K.angle(M, la.id, lb.id, 18);
        return { P, A, B, c, dim };
      },
      guess: { q: 'מה יקרה לזווית כשהקודקוד יזוז לאורך הקשת הגדולה?', options: ['תגדל ותקטן', 'לא תשתנה בכלל', 'תהיה פתאום ישרה'], answer: 1 },
      goals: ['מנחשים', 'גוררים את הקודקוד לאורך הקשת הגדולה', 'עוברים גם לקשת הקטנה, למטה'],
      check(ctx) {
        const { M, st } = ctx, { P, A, B, c } = st.ids, g = guessed(ctx);
        if (![P, A, B, c].every((id) => M.pt(id))) return [g, false, false];
        const below = G.signedDist(M.pt(P), M.pt(A), M.pt(B)) < 0;
        if (g && H.travel(ctx, P) >= 45) st.far = true;
        if (g && below) st.low = true;
        return [g, g && !!st.far, g && !!st.low];
      },
      readout(ctx) {
        const { M, st } = ctx, [p, a, b] = [st.ids.P, st.ids.A, st.ids.B].map((id) => M.pt(id));
        return guessed(ctx) && p && a && b ? 'הזווית: ' + deg(G.angleAt(p, a, b) / G.DEG) : '';
      },
      hint: 'גררו את הנקודה הכחולה. אפשר גם ללחוץ על "תנועה", והיא תסתובב לבד.',
      insight: 'הזווית לא משתנה, כי היא תמיד חצי מהזווית שיוצאת מהמרכז אל אותן שתי נקודות. ובקשת הקטנה? שם היא משלימה אותה בדיוק ל־180°.',
    },
    {
      id: 'thales',
      world: 'circles',
      level: 2,
      icon: 'thales',
      title: 'הסוד של תאלס',
      concept: 'זווית שנשענת על קוטר',
      card: 'thales',
      brief: 'בחרו נקודה על המעגל, חברו אותה לשני הקצוות של הקוטר ומדדו את הזווית. עכשיו גררו.',
      view: [0, 4, 145],
      setup(M) {
        const e = M.addCircle('O', 50), P = K.pt(M, -50, 0), Q = K.pt(M, 50, 0), d = M.addLine(P, Q);
        e.col = 2;
        K.rule(M, { type: 'fix', e: e.id });
        K.pin(M, P, Q);
        return { e: e.id, P, Q, d: d.id };
      },
      goals: ['נקודה על המעגל, מחוברת לשני קצות הקוטר', 'מודדים את הזווית בנקודה', 'גוררים את הנקודה לאורך המעגל'],
      check(ctx) {
        const f = thalesFind(ctx.M);
        return [!!f, !!f && f.measured, !!f && f.measured && H.travel(ctx, f.p) >= 30];
      },
      readout(ctx) {
        const f = thalesFind(ctx.M);
        if (!f) return '';
        const M = ctx.M, end = (l) => M.pt(l.p1 === f.p ? l.p2 : l.p1);
        return 'הזווית בנקודה: ' + G.fmt(G.angleAt(M.pt(f.p), end(f.la), end(f.lb)) / G.DEG, 2) + '°';
      },
      hint: 'בכלי "קטע": לחצו על קצה הקוטר, על שפת המעגל, ואז על הקצה השני. למדידה: בכלי "מדידה" לחצו על שני הקטעים החדשים, ואז במקום ריק.',
      insight: 'תמיד 90 מעלות! לא משנה איפה הנקודה, הזווית שנשענת על קוטר היא זווית ישרה. זה משפט תאלס, מהעתיקים בעולם: בן כ־2,600 שנה.',
    },
    {
      id: 'tangents',
      world: 'circles',
      level: 3,
      icon: 'tangents',
      title: 'גביע הגלידה',
      concept: 'שני משיקים מנקודה',
      brief: 'מהנקודה הכחולה יוצאים שני קווים שנוגעים בכדור הגלידה.',
      view: [58, 42, 125],
      setup(M) {
        const o = { x: 35, y: 42 }, r = 22, p = { x: 100, y: 34 };
        const c = K.pt(M, o.x, o.y), e = M.addCircle(c, r), P = K.pt(M, p.x, p.y);
        e.col = 3;
        K.rule(M, { type: 'fix', e: e.id });
        const d = G.dist(o, p), k = G.angle(G.sub(p, o)), a = Math.acos(r / d);
        const T = [1, -1].map((s) => {
          const t = K.pt(M, o.x + r * Math.cos(k + s * a), o.y + r * Math.sin(k + s * a));
          const l = M.addLine(P, t), radius = M.addLine(c, t, true);
          K.rule(M, { type: 'pointOnCircle', p: t, e: e.id });
          K.rule(M, M.relSpec('perpendicular', radius, l));
          return t;
        });
        return { P, T };
      },
      props: (ids) => [{ k: 'cone', at: ids.P, t: ids.T }],
      guess: { q: 'מי מהם ארוך יותר?', options: ['העליון', 'התחתון', 'הם תמיד שווים'], answer: 2 },
      goals: ['מנחשים', 'גוררים את הנקודה לכל מיני מקומות'],
      check: (ctx) => [guessed(ctx), guessed(ctx) && H.travel(ctx, ctx.st.ids.P) >= 60],
      readout(ctx) {
        const { M, st } = ctx, p = M.pt(st.ids.P), t = st.ids.T.map((id) => M.pt(id));
        return guessed(ctx) && p && t.every(Boolean) ? 'האורכים: ' + t.map((q) => G.fmt(G.dist(p, q), 1)).join(' · ') : '';
      },
      hint: 'אחרי הניחוש מופיעים האורכים. גררו את הנקודה קרוב, רחוק ומסביב.',
      insight: 'תמיד שווים! אם מקפלים את הציור לאורך הקו שמחבר את הנקודה למרכז, שני הצדדים מתלכדים. ככה גם יושב כדור גלידה ישר בתוך גביע.',
    },

    /* ---------- machines ---------- */
    {
      id: 'piston',
      world: 'machines',
      level: 1,
      icon: 'piston',
      title: 'מנוע קיטור',
      concept: 'תנועה סיבובית וישרה',
      brief: 'חברו מוט בין הידית שעל הגלגל לבין הבוכנה, קבעו לו אורך, וסובבו את הגלגל.',
      view: [34, 4, 145],
      setup(M) {
        const e = M.addCircle('O', 25), W = K.pt(M, 15, 20), S = K.pt(M, 85, 0, { standalone: true, label: 'בוכנה' });
        e.col = 1;
        M.pt(W).label = 'ידית';
        K.rule(M, { type: 'fix', e: e.id });
        K.rule(M, { type: 'pointOnCircle', p: W, e: e.id });
        K.rule(M, { type: 'pointOnLine', p: S, l: 'AX' });
        M.addLine('O', W);
        return { W, S };
      },
      goals: ['מוט מהידית אל הבוכנה', 'קובעים את אורך המוט', 'מסובבים את הגלגל סיבוב שלם'],
      check(ctx) {
        const { M, st } = ctx, { W, S } = st.ids, rod = M.pt(W) && M.pt(S) ? M.lineBetween(W, S) : null;
        const locked = !!rod && H.dims(M, true).some((c) => c.kind === 'dist' && !c.quiet && [c.a, c.b].includes(W) && [c.a, c.b].includes(S));
        return [!!rod, locked, H.held(ctx, locked, [W], 150)];
      },
      hint: 'בכלי "קטע" חברו את הידית לבוכנה. לחצו על המוט ואשרו את האורך שלו. ואז גררו את הידית, או לחצו על "תנועה".',
      insight: 'הגלגל מסתובב, והבוכנה רק הולכת קדימה ואחורה. זה הטריק של קטרי קיטור, של מנועי מכוניות ואפילו של מכונת תפירה.',
    },
    {
      id: 'path',
      world: 'machines',
      level: 2,
      icon: 'path',
      title: 'המרוץ אל המדורה',
      concept: 'הדרך הקצרה וההשתקפות',
      card: 'shortest',
      brief: 'רצים מהאוהל לנחל, ממלאים דלי, וממשיכים אל המדורה. איפה כדאי לגעת בנחל כדי שהדרך תהיה הכי קצרה?',
      view: [50, 26, 125],
      setup(M) {
        const A = K.pt(M, 10, 50, { label: 'אוהל' }), B = K.pt(M, 90, 30, { label: 'מדורה' }), P = K.pt(M, 18, 0);
        K.pin(M, A, B);
        K.rule(M, { type: 'pointOnLine', p: P, l: 'AX' });
        M.addLine(A, P);
        M.addLine(P, B);
        return { A, B, P };
      },
      props: (ids) => [{ k: 'river' }, { k: 'tent', at: ids.A }, { k: 'fire', at: ids.B }],
      hand: true,
      goals: ['גוררים את הנקודה לאורך הנחל', 'מוצאים את הדרך הקצרה ביותר'],
      len(ctx) {
        const [a, b, p] = ['A', 'B', 'P'].map((k) => ctx.M.pt(ctx.st.ids[k]));
        return a && b && p ? G.dist(a, p) + G.dist(p, b) : NaN;
      },
      check(ctx) {
        const L = this.len(ctx), go = H.travel(ctx, ctx.st.ids.P) >= 12;
        if (go && isFinite(L)) ctx.st.best = Math.min(ctx.st.best || Infinity, L);
        return [go, go && L <= Math.hypot(80, 80) + 0.03];
      },
      readout(ctx) {
        const L = this.len(ctx);
        if (!isFinite(L)) return '';
        return 'אורך הדרך: ' + G.fmt(L, 2) + (ctx.st.best ? ' · השיא: ' + G.fmt(ctx.st.best, 2) : '');
      },
      hint: 'דמיינו שהמדורה משתקפת בנחל כמו במראה. מה הדרך הקצרה מהאוהל אל ההשתקפות?',
      insight: 'הטריק: מדמיינים את המדורה בצד השני של הנחל, ורצים אליה ישר. ככה בדיוק מתנהגת קרן אור שפוגעת במראה: הזווית שבה היא מגיעה שווה לזווית שבה היא יוצאת.',
    },
    {
      id: 'panto',
      world: 'machines',
      level: 2,
      icon: 'panto',
      title: 'מכונת ההעתקה',
      concept: 'דמיון והגדלה',
      brief: 'גוררים את העט הקטן, והעט הגדול מצייר יחד איתו.',
      view: [48, 44, 145],
      setup(M) {
        const k = K.pantograph(M, 38, 20);
        M.pt(k.P).label = 'עט קטן';
        M.pt(k.Q).label = 'עט גדול';
        return k;
      },
      guess: { q: 'פי כמה גדול הציור של העט הגדול?', options: ['פי 2', 'פי 3', 'פי 4'], answer: 0 },
      goals: ['מנחשים', 'מציירים משהו עם העט הקטן'],
      check: (ctx) => [guessed(ctx), guessed(ctx) && H.travel(ctx, ctx.st.ids.P) >= 70],
      readout(ctx) {
        const a = H.travel(ctx, ctx.st.ids.P), b = H.travel(ctx, ctx.st.ids.Q);
        return guessed(ctx) && a > 5 ? `הקטן עבר ${G.fmt(a, 0)} · הגדול עבר ${G.fmt(b, 0)}` : '';
      },
      hint: 'גררו את הנקודה "עט קטן" וציירו לב, כוכב או אות.',
      insight: 'כל אורך גדל פי 2. והשטח? פי 4, כי גם הרוחב וגם הגובה הוכפלו! במכונה כזאת, פנטוגרף, העתיקו מפות וציורים לפני שהיו מחשבים.',
    },
    {
      id: 'ladder',
      world: 'machines',
      level: 3,
      icon: 'ladder',
      title: 'הסולם המחליק',
      concept: 'מקום גאומטרי',
      brief: 'סולם נשען על הקיר ומתחיל להחליק. מישהו עומד בדיוק באמצע שלו.',
      view: [48, 46, 145],
      setup(M) {
        const k = K.ladder(M, 100, 45, true);
        return { P: k.P, Q: k.Q, l: k.l };
      },
      props: () => [{ k: 'wall' }],
      guess: { q: 'איזה מסלול יצייר האמצע של הסולם?', options: ['קו ישר באלכסון', 'קשת של מעגל', 'קשת ששוקעת אל הפינה'], answer: 1 },
      goals: ['מנחשים', 'מסמנים נקודה באמצע הסולם ומפעילים לה "עקבות"', 'מחליקים את הסולם'],
      check(ctx) {
        const { M, st } = ctx, g = guessed(ctx);
        const mid = [...M.constraints.values()].find((c) => c.type === 'midpoint' && c.l === st.ids.l && M.pt(c.p) && M.pt(c.p).trace);
        return [g, !!mid, g && !!mid && H.span(ctx.traces.get(mid.p) || []) >= 40];
      },
      readout(ctx) {
        const { M, st } = ctx, mid = [...M.constraints.values()].find((c) => c.type === 'midpoint' && c.l === st.ids.l);
        return mid && M.pt(mid.p) ? 'מרחק האמצע מהפינה: ' + G.fmt(G.dist(M.pt(mid.p), M.pt('O')), 2) : '';
      },
      hint: 'בכלי "נקודה" לחצו על אמצע הסולם. חזרו לכלי "גרירה", לחצו על הנקודה ובחרו "עקבות". עכשיו גררו קצה של הסולם.',
      insight: 'קשת של מעגל! במשולש ישר זווית, הקו מהפינה לאמצע היתר שווה תמיד לחצי היתר. הסולם באורך 100, אז האמצע נשאר תמיד במרחק 50 מהפינה.',
    },
    {
      id: 'ellipse',
      world: 'machines',
      level: 3,
      icon: 'ellipse',
      title: 'הסולם אוסף כוכבים',
      concept: 'אליפסה',
      card: 'ellipse',
      brief: 'הנקודה על הסולם משאירה עקבות. שנו את המרחק שלה מהקצה, 50, עד שהמסלול יעבור דרך שלושת הכוכבים.',
      view: [48, 46, 145],
      stars: [[68, 7], [54, 19], [30, 27]],
      setup(M) {
        const k = K.ladder(M, 100, 60), q = G.lerp(M.pt(k.Q), M.pt(k.P), 0.5), T = K.pt(M, q.x, q.y, { trace: true, standalone: true });
        K.rule(M, { type: 'pointOnLine', p: T, l: k.l });
        const d = M.addConstraint({ type: 'dim', kind: 'dist', a: T, b: k.Q, driving: true, value: 50, off: { x: 9, y: 9 } });
        return { P: k.P, Q: k.Q, T, d: d.id };
      },
      props: () => [{ k: 'wall' }],
      goals: ['משנים את המקום של הנקודה על הסולם', 'מחליקים את הסולם ואוספים את שלושת הכוכבים'],
      check(ctx) {
        const { M, st } = ctx, t = M.pt(st.ids.T), q = M.pt(st.ids.Q);
        if (!t || !q) return [false, false];
        const d = Math.round(G.dist(t, q) * 100) / 100;
        // a new place starts a new path
        if (st.d !== d) { if (st.d != null) ctx.traces.delete(st.ids.T); st.d = d; }
        st.on = H.starsOnPath(ctx.traces.get(st.ids.T) || [], this.stars);
        return [Math.abs(d - 50) > 0.5, st.on.every(Boolean)];
      },
      readout: (ctx) => 'נאספו ' + H.count(ctx.st.on || []) + ' מתוך 3',
      hint: 'לחצו על המספר 50 והקלידו מספר אחר. כשהסולם כמעט עומד, הנקודה נמצאת בגובה שבחרתם: באיזה גובה נמצא הכוכב השמאלי?',
      insight: 'המסלול הוא אליפסה: מעגל שנמתח. רק נקודת האמצע מציירת מעגל. כל נקודה אחרת על הסולם מציירת אליפסה משלה.',
    },
    {
      id: 'straight',
      world: 'machines',
      level: 3,
      icon: 'straight',
      title: 'קו ישר בלי סרגל',
      concept: 'מנגנון פוסלייה',
      card: 'straight',
      brief: 'במכונה הזאת יש רק מוטות שמסתובבים. בקצה שלה מחובר עט.',
      view: [42, 0, 200],
      setup(M) {
        const k = K.straightLine(M, 40);
        M.pt(k.B).label = 'ידית';
        M.pt(k.D).label = 'עט';
        return k;
      },
      guess: { q: 'מה יצייר העט כשנסובב את הידית?', options: ['קשת', 'קו ישר', 'עיגול שלם'], answer: 1 },
      goals: ['מנחשים', 'מזיזים את הידית למעלה ולמטה'],
      check: (ctx) => [guessed(ctx), guessed(ctx) && H.travel(ctx, ctx.st.ids.D) >= 60],
      hint: 'גררו את הנקודה "ידית", או לחצו על "תנועה".',
      insight: 'קו ישר מושלם, בלי סרגל! במשך שנים חיפשו ממציאים מכונה כזאת בשביל מנועי קיטור, עד שב־1864 מצא אותה קצין צרפתי בשם פוסלייה.',
    },
  ];

  MG.Challenges = { list, H, WORLDS, thalesFind, medians, measuredCorners, isParallelogram };
})();
