/* מחוגה — the interface around the drawing: tools, חוגי and what it says, rules bar, details, menus, dialogs, challenge card */
(function () {
  'use strict';
  const MG = (globalThis.MG = globalThis.MG || {});
  const G = MG.G, I = MG.Icons;
  const App = () => MG.App;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const f = (v, d) => G.fmt(v, d == null ? 2 : d);
  const sound = (name, arg) => MG.Sound.play(name, arg);
  const UI = { esc };

  /** kind: the colour of the tile. Tools of one kind sit together */
  const TOOLS = [
    { id: 'select', name: 'גרירה', key: 'S', kind: 'hand', desc: 'גוררים נקודה כחולה ורואים מה קורה. לחיצה על קו פותחת שדה לאורך שלו, ולחיצה על כמה צורות בוחרת את כולן ביחד.' },
    { id: 'segment', name: 'קטע', key: 'L', kind: 'draw', desc: 'לוחצים בהתחלה של הקו ואז בסוף שלו. אפשר להמשיך משם לעוד קו.' },
    { id: 'polygon', name: 'מצולע', key: 'G', kind: 'draw', desc: 'פינה אחרי פינה, וסוגרים בלחיצה על הפינה הראשונה.' },
    { id: 'circle', name: 'מעגל', key: 'C', kind: 'draw', desc: 'לוחצים במרכז, ואז במקום שהמעגל יעבור בו.' },
    { id: 'regular', name: 'משוכלל', key: 'N', kind: 'draw', desc: 'משולש, ריבוע, משושה ועוד: כל הצלעות וכל הזוויות שוות מההתחלה.' },
    { id: 'point', name: 'נקודה', key: 'P', kind: 'draw', desc: 'נקודה בודדת. על קו או על מעגל היא נשארת עליו.' },
    { id: 'measure', name: 'מדידה', key: 'D', kind: 'measure', desc: 'אורך, מרחק, רדיוס או זווית. מקלידים מספר אחר, והציור משתנה.' },
    { id: 'paint', name: 'צביעה', key: 'B', kind: 'paint', desc: 'בוחרים צבע, ולוחצים על צורה או על קו.' },
  ];
  const COLORS = ['צהוב', 'כתום', 'אדום', 'ורוד', 'סגול', 'כחול', 'טורקיז', 'ירוק'];
  const SHAPES = { 3: 'משולש', 4: 'ריבוע', 5: 'מחומש', 6: 'משושה', 7: 'משובע', 8: 'מתומן', 9: 'מתושע', 10: 'מעושר' };

  const REL_DESC = {
    horizontal: 'הקטע נשאר אופקי, מקביל לציר x.',
    vertical: 'הקטע נשאר אנכי, מקביל לציר y.',
    parallel: 'שני הישרים נשארים מקבילים.',
    perpendicular: 'שני הישרים נפגשים בזווית ישרה.',
    equalLength: 'שני הקטעים נשארים באותו אורך.',
    equalRadius: 'לשני המעגלים אותו רדיוס.',
    tangentLC: 'הישר נוגע במעגל בנקודה אחת בדיוק.',
    tangentCC: 'שני המעגלים נוגעים זה בזה בנקודה אחת.',
    midpoint: 'הנקודה נשארת בדיוק באמצע הקטע.',
    pointOnLine: 'הנקודה נשארת על הישר.',
    pointOnCircle: 'הנקודה נשארת על המעגל.',
    fix: 'נעצנו סיכה, והצורה לא זזה מהמקום.',
    collinear: 'שני הקטעים מונחים על אותו ישר.',
    coincident: 'הנקודות נעשו נקודה אחת וזזות ביחד. מחיקה מפרידה ביניהן, וכל אחת תוכל לזוז לבד.',
  };

  const HELP_RELS = [
    ['horizontal', 'אופקי · אנכי', 'קטע מקביל לציר x או לציר y'],
    ['parallel', 'מקבילים', 'שני ישרים באותו כיוון'],
    ['perpendicular', 'מאונכים', 'שני ישרים בזווית ישרה'],
    ['collinear', 'מתלכדים', 'שני קטעים שמונחים על אותו ישר'],
    ['equal', 'שווים', 'קטעים באותו אורך, או מעגלים באותו רדיוס'],
    ['tangent', 'משיק', 'ישר שנוגע במעגל, או מעגלים שנוגעים זה בזה'],
    ['midpoint', 'אמצע', 'נקודה באמצע קטע'],
    ['onCurve', 'על הקו · על המעגל', 'נקודה שנשארת על צורה'],
    ['coincident', 'התלכדות', 'שתי נקודות נעשות אחת. כדי להפריד אותן, לוחצים על הנקודה ומוחקים את ההתלכדות'],
    ['fix', 'נעיצה', 'סיכה שמחזיקה את הצורה במקום'],
  ];

  /** the head of חוגי and its two legs, small enough for a button */
  const LOGO = '<svg class="logo" viewBox="0 0 32 32" aria-hidden="true"><path class="lg-leg" d="M13 15.500L7.400 28M19 15.500L23.200 24.800"/><path class="lg-pen" d="M23.200 24.800l1.500 3.300"/><circle class="lg-head" cx="16" cy="10.500" r="8.700"/><g class="lg-eyes"><ellipse cx="12.900" cy="9.800" rx="2.300" ry="2.800"/><ellipse cx="19.100" cy="9.800" rx="2.300" ry="2.800"/></g><g class="lg-pupils"><circle cx="13.300" cy="10.200" r="1.300"/><circle cx="19.500" cy="10.200" r="1.300"/></g><path class="lg-mouth" d="M13.600 14.300q2.400 2 4.800 0"/></svg>';

  /* ---------- small helpers ---------- */

  /** new HTML changes only what is different: a button stays the same button (and can be pressed) while numbers run beside it */
  function setHTML(el, html) {
    if (el._html === html) return false;
    el._html = html;
    const t = document.createElement('template');
    t.innerHTML = html;
    patch(el, t.content);
    return true;
  }
  const kin = (a, b) => a.nodeName === b.nodeName && a.id === b.id && (a.nodeType !== 1 || JSON.stringify(a.dataset) === JSON.stringify(b.dataset));
  function patch(el, to) {
    const old = [...el.childNodes], now = [...to.childNodes];
    now.forEach((b, i) => {
      const a = old[i];
      if (!a) el.append(b);
      else if (!kin(a, b)) a.replaceWith(b);
      else if (a.nodeType !== 1) { if (a.data !== b.data) a.data = b.data; }
      else {
        for (const x of [...a.attributes]) if (!b.hasAttribute(x.name)) a.removeAttribute(x.name);
        for (const x of b.attributes) if (a.getAttribute(x.name) !== x.value) a.setAttribute(x.name, x.value);
        if (a.nodeName === 'INPUT') a.value = b.getAttribute('value') || '';
        patch(a, b);
      }
    });
    for (const a of old.slice(now.length)) a.remove();
  }

  function join(parts) {
    if (parts.length <= 1) return parts[0] || '';
    const last = parts[parts.length - 1];
    return parts.slice(0, -1).join(', ') + ' ו' + (/^\d/.test(last) ? '־' : '') + last;
  }

  /** "2 + 3*4", "40/2", "40:2", "√2·10", "16π" → number, or null */
  function parseExpr(str) {
    const s = String(str).replace(/,/g, '.').replace(/[×xX·]/g, '*').replace(/[÷:]/g, '/').replace(/\s+/g, '');
    let i = 0;
    const num = () => {
      const m = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(s.slice(i));
      if (!m) throw new Error('num');
      i += m[0].length;
      return parseFloat(m[0]);
    };
    const atom = () => {
      const ch = s[i];
      if (ch === '(') { i++; const v = expr(); if (s[i] !== ')') throw new Error(')'); i++; return v; }
      if (ch === '-') { i++; return -atom(); }
      if (ch === '+') { i++; return atom(); }
      if (ch === '√') { i++; return Math.sqrt(atom()); }
      if (ch === 'π') { i++; return Math.PI; }
      return num();
    };
    const term = () => {
      let v = atom();
      while (s[i] && '*/π√('.includes(s[i])) { const op = '*/'.includes(s[i]) ? s[i++] : '*', w = atom(); v = op === '*' ? v * w : v / w; }
      return v;
    };
    const expr = () => {
      let v = term();
      while (s[i] === '+' || s[i] === '-') { const op = s[i++]; const w = term(); v = op === '+' ? v + w : v - w; }
      return v;
    };
    try {
      if (!s) return null;
      const v = expr();
      return i === s.length && isFinite(v) ? v : null;
    } catch (e) { return null; }
  }
  UI.parseExpr = parseExpr;

  /* ---------- selection descriptions ---------- */

  function selTitle(s) {
    const lines = s.L.filter((l) => !l.axis).length, axes = s.L.filter((l) => l.axis), circ = s.C.length, pts = s.P.length;
    const parts = [];
    if (lines) parts.push(lines === 1 ? 'קטע' : lines + ' קטעים');
    if (circ) parts.push(circ === 1 ? 'מעגל' : circ + ' מעגלים');
    if (pts) parts.push(pts === 1 ? (s.P[0] === 'O' ? 'ראשית הצירים' : 'נקודה') : pts + ' נקודות');
    for (const a of axes) parts.push('ציר ' + a.axis);
    return join(parts);
  }

  function loopOf(s) {
    const A = App();
    if (s.P.length || s.C.length || s.K.length || s.L.length < 3) return null;
    const ids = new Set(s.L.map((l) => l.id));
    for (const lp of A.loops || A.M.loops()) {
      if (lp.edges.length === ids.size && lp.edges.every((id) => ids.has(id))) return lp;
    }
    return null;
  }

  function lineAngle(M, l) {
    const d = M.dir(l);
    let a = Math.atan2(d.y, d.x) / G.DEG;
    if (a < 0) a += 180;
    if (a >= 180 - 1e-9) a -= 180;
    return a;
  }

  /** is one of these lines the length that is asked, or is it the angle between these two? */
  function asked(ls) {
    const on = App().lesson, c = on && App().M.con(on.ids.x);
    return !!c && MG.Render.asked(c) && (c.kind === 'angle' ? ls.length === 2 && ls.every((l) => l.id === c.l1 || l.id === c.l2) : ls.some((l) => l.id === c.ent));
  }

  function measures(s) {
    const A = App(), M = A.M, rows = [];
    if (s.K.length) return rows;
    if (s.L.length < 3 && !s.P.length && !s.C.length && asked(s.L)) return [[s.L.length === 1 ? 'אורך' : 'זווית', '?']];
    const P = s.P.map((id) => M.pt(id));
    const users = s.L.filter((l) => !l.axis);
    const lp = loopOf(s);
    if (lp) {
      const pts = lp.pts.map((id) => M.pt(id));
      const n = pts.length;
      const per = pts.reduce((t, p, i) => t + G.dist(p, pts[(i + 1) % n]), 0);
      rows.push(['היקף', f(per)], ['שטח', f(Math.abs(G.polygonArea(pts)))]);
      const ang = pts.map((v, i) => G.angleAt(v, pts[(i + n - 1) % n], pts[(i + 1) % n]) / G.DEG);
      rows.push(['זוויות', ang.map((a) => f(a, 1) + '°').join(' · ')]);
      rows.push(['סכום הזוויות', f(ang.reduce((t, a) => t + a, 0), 1) + '°']);
      return rows;
    }
    const only = (p, l, c) => s.P.length === p && s.L.length === l && s.C.length === c;
    if (only(1, 0, 0)) rows.push(['x', f(P[0].x)], ['y', f(P[0].y)]);
    else if (only(0, 1, 0) && users.length === 1) rows.push(['אורך', f(M.len(users[0]))], ['זווית עם ציר x', f(lineAngle(M, users[0]), 1) + '°']);
    else if (only(0, 0, 1)) {
      const r = s.C[0].r;
      rows.push(['רדיוס', f(r)], ['קוטר', f(2 * r)], ['היקף', f(2 * Math.PI * r)], ['שטח', f(Math.PI * r * r)]);
    } else if (only(2, 0, 0)) rows.push(['מרחק', f(G.dist(P[0], P[1]))]);
    else if (only(0, 2, 0)) {
      const [a, b] = s.L;
      const u = G.norm(M.dir(a)), v = G.norm(M.dir(b));
      if (Math.abs(G.cross(u, v)) < 1e-6) {
        rows.push(['מרחק בין הישרים', f(G.distToLine(M.pt(b.p1), M.pt(a.p1), M.pt(a.p2)))]);
      } else {
        const shared = [a.p1, a.p2].find((p) => p === b.p1 || p === b.p2);
        let ang;
        if (shared && !a.axis && !b.axis) {
          const oa = a.p1 === shared ? a.p2 : a.p1, ob = b.p1 === shared ? b.p2 : b.p1;
          ang = G.angleAt(M.pt(shared), M.pt(oa), M.pt(ob)) / G.DEG;
        } else ang = Math.acos(Math.min(1, Math.abs(G.dot(u, v)))) / G.DEG;
        rows.push(['זווית', f(ang, 1) + '°']);
      }
      if (!a.axis && !b.axis) rows.push(['אורכים', f(M.len(a)) + ' · ' + f(M.len(b))]);
    } else if (only(1, 1, 0)) {
      const l = s.L[0];
      rows.push(['מרחק מהישר', f(G.distToLine(P[0], M.pt(l.p1), M.pt(l.p2)))]);
    } else if (only(1, 0, 1)) rows.push(['מרחק מהמרכז', f(G.dist(P[0], M.pt(s.C[0].c)))]);
    else if (only(0, 0, 2)) {
      const d = G.dist(M.pt(s.C[0].c), M.pt(s.C[1].c));
      rows.push(['מרחק בין המרכזים', f(d)], ['רדיוסים', f(s.C[0].r) + ' · ' + f(s.C[1].r)]);
    } else if (users.length >= 2 && only(0, s.L.length, 0)) rows.push(['אורך כולל', f(users.reduce((t, l) => t + M.len(l), 0))]);
    return rows;
  }

  function existing(s) {
    const M = App().M;
    const ids = new Set([...s.P, ...s.L.map((e) => e.id), ...s.C.map((e) => e.id)]);
    const out = [];
    for (const c of M.constraints.values()) {
      let hit = false;
      for (const k of MG.POINT_KEYS) if (c[k] && ids.has(c[k])) hit = true;
      for (const k of MG.ENT_KEYS) if (c[k] && ids.has(c[k])) hit = true;
      if (hit) out.push(c);
    }
    return out.concat(App().selJoints());
  }

  /** "coincidence with the origin", or at which end of a segment */
  function jointName(c) {
    const M = App().M, e = c.ent && M.ent(c.ent);
    if (!e) return c.p === 'O' ? 'התלכדות עם ראשית הצירים' : 'התלכדות';
    if (e.type === 'circle') return 'התלכדות במרכז';
    const d = G.sub(M.pt(c.p), M.pt(e.p1 === c.p ? e.p2 : e.p1));
    const side = Math.abs(d.x) >= Math.abs(d.y) ? (d.x > 0 ? 'הימני' : 'השמאלי') : d.y > 0 ? 'העליון' : 'התחתון';
    return 'התלכדות בקצה ' + side;
  }

  function conName(c) {
    const A = App();
    if (c.type === 'dim') return (c.driving ? '' : 'מדידה: ') + A.dimName(c) + ' ' + MG.Render.dimText(A.M, c);
    if (c.type === 'coincident') return jointName(c);
    if (c.type === 'pointOnLine' && (A.M.ent(c.l) || {}).axis) return 'על הציר';
    return A.NAMES[c.type] || 'חוק';
  }
  function conIcon(c) {
    if (c.type === 'dim') return c.kind === 'angle' ? 'angle' : 'measure';
    return MG.Render.ICON_OF[c.type] || 'info';
  }

  function actions(s) {
    const A = App(), M = A.M, out = [];
    const ents = s.L.concat(s.C).filter((e) => !e.axis);
    if (s.P.length === 1 && !s.L.length && !s.C.length && !s.K.length) {
      const p = M.pt(s.P[0]);
      if (p && !p.fixed) out.push({ id: 'trace', label: 'עקבות', icon: 'trace', on: !!p.trace, tip: 'הנקודה מציירת את המסלול שלה כשהיא זזה', named: true });
    }
    const ft = A.fixTarget();
    if (ft) {
      const on = !!A.fixOf(ft);
      out.push({ id: 'fix', label: on ? 'שליפת הסיכה' : 'נעיצה', icon: on ? 'unfix' : 'fix', on, tip: on ? 'הצורה תוכל לזוז שוב' : 'סיכה שמחזיקה את הצורה במקום' });
    }
    if (ents.length && !s.K.length) out.push({ id: 'aux', label: 'קו עזר', icon: 'aux', on: ents.every((e) => e.aux), tip: 'קו עזר: מקווקו, ולא חלק מהצורה' });
    const deletable = [...A.sel].some((k) => {
      const id = k.slice(2);
      if (k[0] === 'k') return true;
      if (k[0] === 'e') { const e = M.ent(id); return e && !e.axis; }
      const p = M.pt(id);
      return p && (!p.fixed || p.standalone);
    });
    if (deletable) out.push({ id: 'delete', label: 'מחיקה', icon: 'trash', danger: true, tip: 'מחיקה (Delete)' });
    return out;
  }

  /* ---------- details panel ---------- */

  function head(title, text) {
    return `<header class="ip-head"><h2>${title}</h2>${text ? `<p class="ip-text">${text}</p>` : ''}</header>`;
  }

  function measHTML(rows) {
    if (!rows.length) return '';
    return `<dl class="meas">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
  }

  /** how free the sketch is, in words */
  function freedom() {
    const A = App(), n = A.A.dof;
    if (A.M.isEmpty()) return { cls: 'empty', text: 'דף חלק' };
    if (A.A.bad.size) return { cls: 'bad', text: 'יש כאן סתירה' };
    if (!n) return { cls: 'full', text: 'הכול נעוץ במקום' };
    return { cls: 'free', text: n === 1 ? 'עוד דרך אחת לזוז' : `עוד ${n} דרכים לזוז` };
  }
  const FREE_TEXT = {
    empty: 'בחרו כלי וציירו חופשי, בלי לדייק. את הדיוק מוסיפים אחר כך, עם חוקים ומידות.',
    bad: 'חלק מהחוקים לא מסתדרים ביחד. מחקו אחד מהחוקים של הצורות הכתומות.',
    full: 'החוקים והמידות קבעו הכול: מקום, גודל וכיוון. כדי שמשהו יזוז, מחקו אחד מהם.',
    free: 'נקודה כחולה עוד יכולה לזוז, ונקודה כהה כבר קבועה. כל חוק שמוסיפים וכל מספר שנועלים לוקחים לציור לפחות דרך אחת לזוז.',
  };

  function overviewHTML() {
    const A = App(), M = A.M, fr = freedom();
    const segs = M.userEntities().filter((e) => e.type === 'line').length;
    const circ = M.userEntities().filter((e) => e.type === 'circle').length;
    const cons = [...M.constraints.values()].filter((c) => !c.quiet);
    const joined = [...M.points.values()].filter((p) => p.joined).length; // points made coincident on purpose
    const rels = cons.filter((c) => c.type !== 'dim').length + joined;
    const dims = cons.filter((c) => c.type === 'dim').length;
    const stats = [['קטעים', segs], ['מעגלים', circ], ['חוקים', rels], ['מידות', dims]];
    return head(fr.text, FREE_TEXT[fr.cls]) +
      `<div class="stats">${stats.map(([k, v]) => `<div><b>${v}</b><span>${k}</span></div>`).join('')}</div>` +
      `<section class="ip-sec"><h3>כדאי לדעת</h3><ul class="tips">
        <li>בוחרים כמה צורות, ולידן מופיעים החוקים שאפשר לתת להן.</li>
        <li>לחיצה כפולה על קטע בוחרת את כל הצורה.</li>
        <li>כשנקודה משאירה עקבות, היא מציירת בזמן שהיא זזה.</li>
        <li>${touchFirst() ? 'צובטים בשתי אצבעות כדי להתקרב ולהתרחק, וגוררים בשתיהן כדי להזיז את הדף.' : 'הגלגלת מקרבת ומרחיקה. גרירה עם הכפתור הימני, או עם רווח, מזיזה את הדף.'}</li>
      </ul></section>`;
  }

  function relButtons(opts) {
    return opts.map((o) => `<button class="rel" data-rel="${o.id}" title="${o.label}${o.key ? ' (' + o.key + ')' : ''}">${I.svg(o.icon)}<span>${o.label}</span>${o.key ? `<kbd>${o.key}</kbd>` : ''}</button>`).join('');
  }

  function actButtons(acts, cls) {
    return acts.map((a) => `<button class="${cls}${a.on ? ' on' : ''}${a.danger ? ' danger' : ''}" data-act="${a.id}" aria-pressed="${a.danger ? 'false' : !!a.on}" title="${esc(a.tip || a.label)}">${I.svg(a.icon)}<span>${a.label}</span></button>`).join('');
  }

  /** shown when nothing can relate the selected shapes: one is too few, or they are too different */
  const noRelation = () => (App().sel.size > 1 ? 'אין חוק שמתאים לכל הצורות האלה ביחד' : 'בחרו עוד צורה, ותוכלו לתת לשתיהן חוק');

  function geomHTML(s) {
    const A = App();
    let h = head(selTitle(s));
    h += `<div id="ip-meas">${measHTML(measures(s))}</div>`;
    if (A.toolId === 'select') {
      const opts = A.relationOptions();
      h += `<section class="ip-sec"><h3>חוקים שאפשר להוסיף</h3>${opts.length ? `<div class="rels">${relButtons(opts)}</div>` : `<p class="muted">${noRelation()}.</p>`}</section>`;
    }
    const ex = existing(s).filter((c) => !c.quiet);
    if (ex.length) {
      h += `<section class="ip-sec"><h3>החוקים והמידות של הצורה</h3><ul class="cons">${ex.map((c) => `<li data-k="k:${esc(c.id)}">${I.svg(conIcon(c))}<span>${esc(conName(c))}</span><button class="x" data-del="${esc(c.id)}" aria-label="מחיקה" title="מחיקה">${I.svg('close')}</button></li>`).join('')}</ul></section>`;
    }
    const acts = actions(s);
    if (acts.length && A.toolId === 'select') h += `<div class="acts">${actButtons(acts, 'act')}</div>`;
    return h;
  }

  function dimState(c) {
    const A = App();
    if (c.driving) return { label: 'נעול', note: 'המספר נעול, והציור מתאים את עצמו אליו.' };
    if (A.implied.has(c.id)) return { label: 'קבוע', note: 'את המספר הזה קובעים החוקים של הציור. הוא לא ישתנה, לא משנה איך תגררו.' };
    return { label: 'מדידה', note: 'המספר משתנה כשהציור זז. הקלידו מספר כדי לנעול אותו.' };
  }

  function dimInspHTML(c) {
    const A = App(), M = A.M;
    const v = c.driving ? c.value : M.dimValue(c);
    const st = dimState(c), implied = !c.driving && A.implied.has(c.id);
    const unit = c.kind === 'angle' ? '°' : '';
    const circle = c.kind === 'radius' || c.kind === 'diameter';
    if (MG.Render.asked(c)) return head(A.dimName(c), 'את המספר הזה צריך למצוא.');
    return head(A.dimName(c), st.note) +
      `<label class="fld" for="dimIn-insp">המספר</label>
      <div class="dimrow"><input class="dim-in" id="dimIn-insp" data-cid="${esc(c.id)}" inputmode="decimal" autocomplete="off" spellcheck="false" value="${f(v, 3)}" ${implied ? 'readonly' : ''}><span class="unit">${unit}</span>
      <button class="btn ico" data-dimok title="אישור (Enter)" aria-label="אישור" ${implied ? 'disabled' : ''}>${I.svg('check')}</button></div>
      <div class="seg" role="group" aria-label="סוג המידה">
        <button data-drive="1" aria-pressed="${!!c.driving}" ${implied ? 'disabled' : ''}>${I.svg('lock')}<span>נעול</span></button>
        <button data-drive="0" aria-pressed="${!c.driving}">${I.svg('ruler')}<span>מדידה</span></button>
      </div>` +
      (circle ? `<div class="seg" role="group" aria-label="רדיוס או קוטר">
        <button data-rk="radius" aria-pressed="${c.kind === 'radius'}"><b>R</b><span>רדיוס</span></button>
        <button data-rk="diameter" aria-pressed="${c.kind === 'diameter'}"><b>Ø</b><span>קוטר</span></button></div>` : '') +
      `<p class="muted small">אפשר להקליד גם תרגיל, למשל 80/2 או 3*15.</p>
      <div class="acts">${actButtons([{ id: 'delete', label: 'מחיקת המידה', icon: 'trash', danger: true }], 'act')}</div>`;
  }

  function relInspHTML(c) {
    const joint = c.type === 'coincident';
    const text = joint && c.p === 'O' && !c.ent ? 'הנקודה קשורה לראשית הצירים. מחיקה משחררת אותה, והצורה תוכל לזוז.' : REL_DESC[c.type] || '';
    return head(`${I.svg(conIcon(c))}<span>${conName(c)}</span>`, text) +
      `<div class="acts">${actButtons([{ id: 'delete', label: joint ? 'מחיקת ההתלכדות' : 'מחיקת החוק', icon: 'trash', danger: true }], 'act')}</div>`;
  }

  function toolHTML() {
    const t = TOOLS.find((x) => x.id === App().toolId);
    return !t || t.id === 'select' ? null : head(t.name, t.desc);
  }

  function inspectorHTML() {
    const A = App(), s = A.selParts();
    if (!A.sel.size) return toolHTML() || overviewHTML();
    if (s.K.length) {
      const c = s.K[0];
      return c.type === 'dim' ? dimInspHTML(c) : relInspHTML(c);
    }
    return geomHTML(s);
  }

  function editing(el) {
    const a = document.activeElement;
    return a && el.contains(a) && a.tagName === 'INPUT';
  }

  function renderInspector() {
    const el = $('insp-body');
    if (editing(el)) return;
    setHTML(el, inspectorHTML());
  }

  /* ---------- the bar beside a selection ---------- */

  /** what a typed length would set: every selected segment, or every selected circle */
  function sizeTarget(s) {
    if (s.P.length || s.K.length) return null;
    if (s.L.length && !s.C.length && s.L.every((l) => !l.axis)) return s.L;
    if (s.C.length && !s.L.length) return s.C;
    return null;
  }

  function sizeHTML(s) {
    const A = App(), M = A.M, ents = sizeTarget(s);
    if (!ents) return '';
    const n = ents.length, line = ents[0].type === 'line', hide = asked(ents);
    if (hide && n === 1) return askedHTML() + '<span class="cb-sep"></span>';
    const dim = n === 1 ? A.sizeDim(ents[0]) : null;
    const dia = !line && !!dim && dim.kind === 'diameter';
    const val = (e) => {
      const c = A.sizeDim(e);
      if (c && c.driving) return c.kind === 'diameter' && !dia ? c.value / 2 : c.value;
      return line ? M.len(e) : dia ? e.r * 2 : e.r;
    };
    const vs = ents.map(val), same = !hide && vs.every((v) => Math.abs(v - vs[0]) < 5e-4);
    const name = line ? 'אורך' : dia ? 'קוטר' : 'רדיוס';
    const settled = n === 1 && A.sizeSettled(ents[0]);
    const tip = settled ? `את ה${name} כבר קובעים החוקים והמידות האחרות` : n > 1 ? `אותו ${name} לכל הצורות שבחרתם` : `מקלידים ${name} ומאשרים`;
    return `<span class="cb-size" title="${esc(tip)}"><label class="cb-lbl" for="sizeIn">${name}</label>` +
      `<input class="dim-in size-in" id="sizeIn" data-size="${ents.map((e) => esc(e.id)).join(' ')}" data-dia="${dia ? 1 : 0}" inputmode="decimal" autocomplete="off" spellcheck="false" value="${same ? f(vs[0], 3) : ''}" placeholder="${n > 1 ? 'לכולם' : ''}" aria-label="${esc(tip)}" ${settled ? 'readonly' : ''}>` +
      (settled ? '' : `<button class="cb ico" data-sizeok title="אישור (Enter)" aria-label="אישור">${I.svg('check')}</button>`) +
      '</span><span class="cb-sep"></span>';
  }

  /** instead of the number that is asked: the way to the answer */
  const askedHTML = () => `<span class="cb-note">את המספר הזה צריך למצוא</span>${App().lesson.def.kind === 'num' ? `<button class="cb" data-answer>${I.svg('pencil')}<span>לתשובה</span></button>` : ''}`;

  function ctxHTML() {
    const A = App(), s = A.selParts();
    if (A.dragging || !A.sel.size) return '';
    if (s.K.length === 1 && A.sel.size === 1) {
      const c = s.K[0];
      if (c.type === 'dim') return dimCtxHTML(c);
      if (A.toolId !== 'select') return '';
      const del = c.type === 'coincident' ? 'מחיקת ההתלכדות' : 'מחיקת החוק';
      return `<span class="cb-name">${I.svg(conIcon(c))}<span>${conName(c)}</span></span><span class="cb-sep"></span>` +
        `<button class="cb ico danger" data-act="delete" title="${del}" aria-label="${del}">${I.svg('trash')}</button>`;
    }
    if (A.toolId !== 'select' || s.K.length) return '';
    const opts = A.relationOptions(), acts = actions(s);
    const joint = A.sel.size === 1 && s.P.length ? A.M.joint(s.P[0]) : null;
    let h = sizeHTML(s);
    if (joint) h += `<button class="cb" data-del="${esc(joint.id)}" title="${joint.p === 'O' ? 'הצורה תשתחרר מראשית הצירים' : 'הנקודות ייפרדו, וכל אחת תוכל לזוז לבד'}">${I.svg('unlink')}<span>מחיקת התלכדות</span></button>`;
    else h += opts.length
      ? opts.map((o) => `<button class="cb" data-rel="${o.id}" title="${o.label}${o.key ? ' (' + o.key + ')' : ''}">${I.svg(o.icon)}<span>${o.label}</span></button>`).join('')
      : `<span class="cb-note">${noRelation()}</span>`;
    if (acts.length) {
      h += '<span class="cb-sep"></span>' + acts.map((a) => `<button class="cb${a.named ? '' : ' ico'}${a.on ? ' on' : ''}${a.danger ? ' danger' : ''}" data-act="${a.id}" title="${esc(a.tip || a.label)}" aria-label="${esc(a.label)}" aria-pressed="${a.danger ? 'false' : !!a.on}">${I.svg(a.icon)}${a.named ? `<span>${a.label}</span>` : ''}</button>`).join('');
    }
    return h;
  }

  function dimCtxHTML(c) {
    const A = App(), M = A.M;
    const v = c.driving ? c.value : M.dimValue(c);
    const st = dimState(c), implied = !c.driving && A.implied.has(c.id);
    const unit = c.kind === 'angle' ? '°' : '';
    const pre = c.kind === 'radius' ? 'R' : c.kind === 'diameter' ? 'Ø' : '';
    const circle = c.kind === 'radius' || c.kind === 'diameter';
    if (MG.Render.asked(c)) return askedHTML();
    return `<button class="cb lock${c.driving ? ' on' : implied ? ' never' : ''}" data-drive="${c.driving ? 0 : 1}" title="${esc(st.note)}" ${implied ? 'disabled' : ''}>${I.svg(c.driving ? 'lock' : implied ? 'star' : 'ruler')}<span>${st.label}</span></button>` +
      `<span class="cb-dim">${pre ? `<b>${pre}</b>` : ''}<input class="dim-in" id="dimIn-ctx" data-cid="${esc(c.id)}" inputmode="decimal" autocomplete="off" spellcheck="false" value="${f(v, 3)}" aria-label="המספר" ${implied ? 'readonly' : ''}>${unit ? `<span class="unit">${unit}</span>` : ''}</span>` +
      (implied ? '' : `<button class="cb ico" data-dimok title="אישור (Enter)" aria-label="אישור">${I.svg('check')}</button>`) +
      (circle ? `<button class="cb ico" data-rk="${c.kind === 'radius' ? 'diameter' : 'radius'}" title="${c.kind === 'radius' ? 'להציג כקוטר' : 'להציג כרדיוס'}" aria-label="${c.kind === 'radius' ? 'להציג כקוטר' : 'להציג כרדיוס'}"><b>${c.kind === 'radius' ? 'Ø' : 'R'}</b></button>` : '') +
      `<span class="cb-sep"></span><button class="cb ico danger" data-act="delete" title="מחיקת המידה" aria-label="מחיקת המידה">${I.svg('trash')}</button>`;
  }

  function renderContext() {
    const el = $('ctx');
    if (editing(el)) return;
    const html = ctxHTML();
    setHTML(el, html);
    el.hidden = !html;
  }

  /** screen box around the selection */
  function selBox() {
    const A = App(), M = A.M, R = MG.Render;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const grow = (q, r) => { x0 = Math.min(x0, q.x - (r || 0)); y0 = Math.min(y0, q.y - (r || 0)); x1 = Math.max(x1, q.x + (r || 0)); y1 = Math.max(y1, q.y + (r || 0)); };
    const STICKER = 12;
    for (const k of A.sel) {
      const id = k.slice(2);
      if (k[0] === 'p') { const p = M.pt(id); if (p) grow(R.toS(p)); }
      else if (k[0] === 'e') {
        const e = M.ent(id);
        if (!e) continue;
        if (e.axis) { if (A.lastClick) grow(A.lastClick); }
        else if (e.type === 'line') { grow(R.toS(M.pt(e.p1))); grow(R.toS(M.pt(e.p2))); }
        else grow(R.toS(M.pt(e.c)), e.r * A.view.s);
      } else {
        const rc = R.hits.dims.get(id);
        if (rc) { grow({ x: rc.x, y: rc.y }); grow({ x: rc.x + rc.w, y: rc.y + rc.h }); }
        else {
          const b = R.hits.badges.find((x) => x.cid === id);
          if (b) grow(b, STICKER);
        }
      }
    }
    // keep the stickers of the selected shapes in the clear
    const joints = new Set(A.selJoints().map((c) => c.id));
    for (const q of R.hits.badges) if (A.sel.has(q.host) || joints.has(q.cid)) grow(q, STICKER);
    return isFinite(x0) ? { x0, y0, x1, y1 } : null;
  }

  UI.placeContext = function () {
    const el = $('ctx');
    if (!el || el.hidden) return;
    const A = App(), V = A.view, b = selBox();
    if (!b) { el.style.visibility = 'hidden'; return; }
    const w = el.offsetWidth, h = el.offsetHeight, gap = 16, pad = 8, cx = (b.x0 + b.x1) / 2;
    // a measurement's editor goes on the far side of its number, away from the shape
    const s = A.selParts();
    let below = false;
    if (A.sel.size === 1 && s.K.length === 1 && s.K[0].type === 'dim') {
      const an = MG.Render.toS(A.M.dimAnchor(s.K[0]));
      below = (b.y0 + b.y1) / 2 >= an.y;
    }
    // the bar goes where it covers least: first of all not the chosen shapes, and then not the card, the chip and the buttons
    const o = $('stage').getBoundingClientRect(), things = [];
    for (const q of document.querySelectorAll('#status, #chal, #find, .playbar, .say, .viewbar')) {
      const r = q.getBoundingClientRect();
      if (r.width) things.push({ x0: r.left - o.left - 6, y0: r.top - o.top - 6, x1: r.right - o.left + 6, y1: r.bottom - o.top + 6 });
    }
    const over = (r, x, y) => Math.max(0, Math.min(r.x1, x + w) - Math.max(r.x0, x)) * Math.max(0, Math.min(r.y1, y + h) - Math.max(r.y0, y));
    const shape = { x0: b.x0 - 6, y0: b.y0 - 6, x1: b.x1 + 6, y1: b.y1 + 6 };
    const tops = [b.y0 - gap - h, b.y1 + gap], lefts = [cx - w / 2];
    if (below) tops.reverse();
    for (const r of things) {
      tops.push(r.y1, r.y0 - h);
      lefts.push(r.x0 - w, r.x1);
    }
    let best = null;
    tops.forEach((t, i) => lefts.forEach((l, j) => {
      const y = Math.max(pad, Math.min(V.H - h - pad, t)), x = Math.max(pad, Math.min(V.W - w - pad, l)), id = i + ':' + j;
      const far = Math.max(0, b.y0 - gap - y - h, y - b.y1 - gap) + Math.max(0, Math.abs(x + w / 2 - cx) - w / 4);
      const cost = 4 * over(shape, x, y) + things.reduce((n, r) => n + 2 * over(r, x, y), 0) + 40 * far + (i ? 900 : 0) - (el._spot === id ? 1500 : 0);
      if (!best || cost < best.cost) best = { cost, x, y, id };
    }));
    el._spot = best.id;
    el.style.left = Math.round(best.x) + 'px';
    el.style.top = Math.round(best.y) + 'px';
    el.style.visibility = 'visible';
  };

  /* ---------- חוגי and its speech bubble ---------- */

  let face = null, said = [], sayTimer = 0;
  const MOOD = { ok: 'happy', wow: 'happy', idea: 'smile', info: 'smile', warn: 'oops' };
  const life = (n) => 2800 + n * 55;

  UI.setHint = function (text) {
    const el = $('hint');
    text = String(text || '').replace(/ · /g, '\u00a0· '); // a wrapped line never starts with the separator
    if (el.textContent !== text) el.textContent = text;
    renderOpts();
  };

  function renderSpeech() {
    const b = $('bubble'), on = said.length > 0;
    setHTML($('toasts'), said.map((x) => `<p>${esc(x.msg)}</p>`).join(''));
    $('hint').hidden = on;
    b.className = 'bubble' + (on ? ' on ' + said[said.length - 1].kind : '');
  }
  function hush() {
    clearTimeout(sayTimer);
    if (!said.length) return;
    said = [];
    renderSpeech();
  }
  UI.hush = hush;

  /** חוגי says something for a while, instead of the hint about the tool */
  UI.toast = function (msg, kind) {
    kind = kind || 'info';
    const now = performance.now();
    said = said.filter((x) => now - x.at < 700 && x.msg !== msg); // things that happen together are said together
    said.push({ msg, kind, at: now });
    const b = $('bubble');
    renderSpeech();
    b.classList.remove('pop');
    void b.offsetWidth; // the animation starts over
    b.classList.add('pop');
    const ms = life(said.reduce((n, x) => n + x.msg.length, 0)) * (kind === 'idea' || kind === 'wow' ? 1.6 : 1);
    if (kind === 'warn') sound('oops');
    if (face) { face.feel(MOOD[kind] || 'smile', ms); if (kind !== 'info') face.hop(); }
    clearTimeout(sayTimer);
    sayTimer = setTimeout(hush, ms);
  };

  /** a goal has been reached */
  UI.cheer = function () { if (face) { face.feel('happy', 1800); face.hop(); } };

  UI.repaint = function () {
    if (face) { face.o.hat = App().hat; face.wake(); }
    MG.Pages.repaint();
  };

  const IDEAS = [
    'ציירו פרצוף מצחיק, ואז לחצו על «תנועה». מה קורה לו?',
    'הדליקו את המראות, בחרו 6, וציירו משולש אחד קטן.',
    'ציירו מעגל, ואז עוד מעגל שהמרכז שלו על השפה של הראשון. ומה עם עוד אחד?',
    'תנו לנקודה «עקבות», ותנו לה לצייר לבד עם «תנועה».',
    'ציירו מגן דוד משני משולשים משוכללים.',
    'ציירו משושה, וחברו את המרכז לכל הפינות. איזה משולשים יצאו?',
    'ציירו בית, ונסו לגרום לו לעמוד ישר גם כשגוררים אותו.',
    'ציירו משולש שכל הצלעות שלו נעולות. למה הוא לא מתעקם כשגוררים?',
  ];
  let ideaAt = 0;
  /** a tap on חוגי: a hint for the challenge or the question, a tip about the machine, or something to look for in the free drawing */
  function ask() {
    const A = App(), ch = A.challenge, m = A.machine;
    if (face) face.hop();
    sound('hop');
    if (ch) { UI.toast('רמז: ' + ch.def.hint, 'idea'); return; }
    if (A.lesson) {
      if (A.lesson.done) UI.toast('את השאלה הזאת כבר פתרתם. אפשר להמשיך לשאלה הבאה', 'info');
      else { A.lesson.collapsed = false; A.hint(); }
      return;
    }
    if (m) { UI.toast(m.def.tip || m.def.more, 'idea'); return; }
    const hidden = MG.Cards.list.filter((c) => c.find && !A.album[c.id]);
    const i = ideaAt++, idea = IDEAS[(i >> 1) % IDEAS.length];
    UI.toast(i % 2 || !hidden.length ? 'רעיון: ' + idea : 'מסתתר פה גילוי! ' + hidden[(i >> 1) % hidden.length].hint, 'idea');
  }

  /** what the tool in hand can be set to: a colour, or a number of sides */
  function renderOpts() {
    const A = App(), el = $('opts');
    let h = '';
    if (A.toolId === 'regular') {
      const n = MG.Tools.tools.regular.n;
      h = `<button class="sb" data-sides="-1" aria-label="פחות צלעות" ${n <= 3 ? 'disabled' : ''}>${I.svg('minus')}</button><span class="sn"><b>${n}</b> ${SHAPES[n] ? SHAPES[n] : 'צלעות'}</span><button class="sb" data-sides="1" aria-label="יותר צלעות" ${n >= 12 ? 'disabled' : ''}>${I.svg('plus')}</button>`;
    } else if (A.toolId === 'paint') {
      h = COLORS.map((name, i) => `<button class="dab" data-brush="${i}" style="--f:var(--s${i});--l:var(--k${i})" aria-label="${name}" title="${name}" aria-pressed="${A.brush === i}"></button>`).join('') +
        `<button class="dab clear" data-brush="-1" aria-label="ניקוי צבע" title="ניקוי צבע" aria-pressed="${A.brush < 0}">${I.svg('eraser')}</button>`;
    }
    setHTML(el, h);
    el.className = 'opts ' + A.toolId;
    el.hidden = !h;
  }

  UI.stepSides = function (d) {
    const t = MG.Tools.tools.regular;
    t.n = Math.max(3, Math.min(12, t.n + d));
    sound('place', t.n - 3);
    renderOpts();
    App().render();
  };

  /** a theorem was found while drawing: show its card for a while */
  let findTimer = 0;
  UI.found = function (card) {
    const el = $('find');
    setHTML(el, `<button class="f-x" data-f-x aria-label="סגירה">${I.svg('close')}</button>
      <div class="f-pic"><canvas></canvas></div>
      <div class="f-txt"><p class="f-new">${I.svg('star')}גילוי חדש!</p><h2>${esc(card.title)}</h2><p>${esc(card.text)}</p>
      <button class="btn sm" data-f-open="${card.id}">${I.svg('album')}<span>לאלבום</span></button></div>`);
    el.hidden = false;
    MG.Pages.picture(el.querySelector('canvas'), card);
    const r = el.getBoundingClientRect();
    MG.Fx.burst(r.left + r.width / 2, r.top + 50, 26, 1.1);
    UI.cheer();
    clearTimeout(findTimer);
    findTimer = setTimeout(() => { el.hidden = true; }, 14000);
  };

  /* ---------- status, tools, header ---------- */

  function renderStatus() {
    const el = $('status'), fr = freedom(), ic = { full: 'fix', empty: 'pencil', bad: 'info' }[fr.cls];
    setHTML(el, `${ic ? I.svg(ic) : '<i class="ball"></i>'}<span>${fr.text}</span>`);
    el.className = 'status ' + fr.cls;
    el.title = FREE_TEXT[fr.cls];
  }

  function renderRail() {
    const id = App().toolId;
    for (const b of document.querySelectorAll('#rail [data-tool]')) b.setAttribute('aria-pressed', String(b.dataset.tool === id));
  }

  /** the rays of a kaleidoscope with n parts */
  function rays(n) {
    let d = '';
    for (let i = 0; i < n; i++) { const a = (i / n) * G.TAU - Math.PI / 2; d += `M12 12L${(12 + 9 * Math.cos(a)).toFixed(2)} ${(12 + 9 * Math.sin(a)).toFixed(2)}`; }
    return `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="${n === 2 ? 'M12 3v18' : d}"/></svg>`;
  }

  const mapName = () => (App().lesson ? 'כל הנושאים' : 'מסע האתגרים');
  function renderHeader() {
    const A = App(), on = !!A.motion, snd = A.prefs.sound;
    $('bUndo').disabled = !A.canUndo();
    $('bRedo').disabled = !A.canRedo();
    const p = $('bPlay'), m = $('bMirror'), s = $('bSound');
    setHTML($('bChal'), `${I.svg(A.lesson ? 'board' : 'map')}<span class="lbl">${mapName()}</span>`);
    $('bChal').setAttribute('aria-label', mapName());
    setHTML(p, `${I.svg(on ? 'pause' : 'play')}<span>${on ? 'עצירה' : 'תנועה'}</span>`);
    p.setAttribute('aria-pressed', String(on));
    p.title = on ? 'עצירה (M)' : 'הציור זז לבד, והחוקים נשמרים (M)';
    setHTML(m, A.mirror ? `${rays(A.mirror)}<b>${A.mirror}</b>` : I.svg('mirrors'));
    m.classList.toggle('on', !!A.mirror);
    m.title = 'מראות: כל מה שמציירים חוזר מסביב';
    m.setAttribute('aria-label', A.mirror ? `מראות: ${A.mirror} חלקים` : 'מראות');
    setHTML(s, I.svg(snd ? 'soundOn' : 'soundOff'));
    s.setAttribute('aria-pressed', String(snd));
    s.title = snd ? 'השתקה' : 'הפעלת צלילים';
    s.setAttribute('aria-label', 'צלילים');
  }

  function toggleSound() {
    const A = App();
    A.prefs.sound = MG.Sound.enabled = !A.prefs.sound;
    sound('goal');
    A.save();
    renderHeader();
  }

  /* ---------- the card of a challenge, a machine or a question ---------- */

  const docked = () => document.body.classList.contains('insp-open') && wide();
  UI.docked = docked;

  function guessHTML(ch) {
    const g = ch.def.guess;
    if (!g) return '';
    if (ch.st.guess == null) return `<div class="guess"><p>${esc(g.q)}</p>${g.options.map((o, i) => `<button data-guess="${i}">${esc(o)}</button>`).join('')}</div>`;
    return `<p class="guessed"><span>${esc(g.q)}</span><b>הניחוש שלכם: ${esc(g.options[ch.st.guess])}</b></p>`;
  }

  function challengeHTML(ch) {
    const d = ch.def, res = ch.results || [], done = res.filter(Boolean).length, all = res.length > 0 && done === res.length;
    let h = cardTop(d.icon, d.title, ch.collapsed, `<span class="ch-count${all ? ' ok' : ''}">${done}/${d.goals.length}</span>`);
    if (ch.collapsed) return h;
    h += `<div class="ch-body"><p class="ch-brief">${esc(d.brief)}</p>${guessHTML(ch)}`;
    if (d.guess && ch.st.guess == null) return h + '</div>'; // first the question, and only then what to do
    h += `
      <ul class="goals">${d.goals.map((g, i) => `<li class="${res[i] ? 'ok' : ''}">${I.svg('star', 'gi')}<span>${esc(g)}</span></li>`).join('')}</ul>
      ${ch.readout ? `<p class="readout">${esc(ch.readout)}</p>` : ''}
      ${ch.hint ? `<p class="ch-hint">${esc(d.hint)}</p>` : ''}
      <div class="ch-foot">
        ${all ? `<button class="btn sm primary" data-ch-next><span>לאתגר הבא</span>${I.svg('next')}</button>` : `<button class="btn sm" data-ch-hint aria-expanded="${!!ch.hint}">${I.svg('bulb')}<span>${ch.hint ? 'בלי הרמז' : 'רמז'}</span></button>`}
        <button class="btn sm plain" data-ch-again>${I.svg('restart')}<span>מהתחלה</span></button>
      </div></div>`;
    return h;
  }

  function machineHTML(m) {
    const d = m.def, wonder = m.kind === 'wonder';
    let h = cardTop(wonder ? 'box' : 'album', d.title, m.collapsed, '');
    if (m.collapsed) return h;
    return h + `<div class="ch-body"><p class="ch-brief">${esc(d.text)}</p><p class="ch-hint">${esc(wonder ? d.tip : d.more)}</p>
      <div class="ch-foot">
        ${d.shuffle ? `<button class="btn sm primary" data-shuffle>${I.svg('dice')}<span>הפתעה</span></button>` : ''}
        <button class="btn sm" data-page="${wonder ? 'wonders' : 'album'}">${I.svg(wonder ? 'box' : 'album')}<span>${wonder ? 'לתיבת הפלאות' : 'לאלבום'}</span></button>
      </div></div>`;
  }

  /** the text of a question: an equation stays on one line with the mark after it, when there is room for it */
  const prose = (s) => esc(s).replace(/\u2066(.+?)\u2069[.,:;?]*/g, '<span class="eq">$&</span>');
  const SAID = { ok: 'נכון!', no: 'עוד לא. מה לבדוק:', hint: 'רמז:', note: '' };

  /** what the button for a hint says, or '' when all of the explanation is there */
  function hintLeft(on) {
    const all = on.def.checks.length;
    return on.stage >= all && on.said && on.said.type === 'hint' ? '' : all === 1 ? 'הסבר' : on.stage >= all - 1 ? 'הסבר מלא' : on.stage ? 'עוד רמז' : 'רמז';
  }

  /** where the answer goes: a field, options, or what has to be in the drawing. A line is chosen in the drawing itself */
  function answerHTML(on) {
    const q = on.def;
    if (q.kind === 'num') {
      return `<div class="q-num${on.done ? ' ok' : ''}"><input id="qIn" class="q-in" inputmode="decimal" enterkeyhint="done" autocomplete="off" spellcheck="false" aria-label="התשובה" placeholder="?" value="${esc(on.typed)}" ${on.done ? 'readonly' : ''}><span class="unit">${q.unit === '°' ? 'מעלות' : esc(q.unit)}</span>
        ${on.done ? I.svg('check', 'q-tick') : `<button class="btn sm primary" data-q-check>בדיקה</button>${hintLeft(on) ? `<button class="btn sm q-bulb" data-q-hint title="${hintLeft(on)}" aria-label="${hintLeft(on)}">${I.svg('bulb')}</button>` : ''}`}</div>`;
    }
    if (q.kind === 'choice') return `<div class="guess${q.options.every((o) => o[0].length < 16) ? ' short' : ''}">${q.options.map((o, i) => `<button data-opt="${i}" class="${on.done && o.length === 1 ? 'ok' : on.out.includes(i) ? 'no' : ''}" ${on.done ? 'disabled' : ''}>${esc(o[0])}</button>`).join('')}</div>`;
    if (q.kind === 'build') return `<ul class="goals">${on.goals.map((g, i) => `<li class="${on.results && on.results[i] ? 'ok' : ''}">${I.svg('star', 'gi')}<span>${esc(g)}</span></li>`).join('')}</ul>`;
    return '';
  }

  /** the end of a topic */
  function topicEnd(on) {
    const n = on.topic.items.length, k = Object.values(App().answered(on.id)).filter((v) => v === 2).length;
    return `<p class="q-end">סיימתם את כל ${n} השאלות בנושא${!k ? '' : k === n ? ', וכולן נפתרו בניסיון הראשון' : k === 1 ? ', אחת מהן בניסיון הראשון' : `, ${k} מהן בניסיון הראשון`}.</p>`;
  }

  function lessonHTML(on) {
    const A = App(), q = on.def, t = on.topic, done = A.answered(on.id), hint = hintLeft(on), next = on.done && on.end ? A.nextTopic() : null;
    let h = cardTop(`<span class="ch-grade">${gradeOf(t).name}</span>`, t.title, on.collapsed, `<span class="ch-count">${on.i + 1}/${t.items.length}</span>`);
    if (on.collapsed) return h;
    h += `<div class="ch-body"><nav class="q-nav" aria-label="השאלות בנושא">${t.items.map((x, i) => `<button data-q="${i}" class="${done[i] ? 'ok' : ''}" aria-label="שאלה ${i + 1}${done[i] ? ', נפתרה' : ''}" title="${esc(x.name)}" ${i === on.i ? 'aria-current="step"' : ''}>${i + 1}</button>`).join('')}</nav>
      <h3 class="q-name">${esc(q.name)}</h3><p class="ch-brief">${prose(q.ask)}</p>${answerHTML(on)}
      <div class="q-say ${on.said ? on.said.type : ''}" role="status">${on.said ? `${SAID[on.said.type] ? `<b>${SAID[on.said.type]}</b> ` : ''}${prose(on.said.say)}` : ''}</div>`;
    if (!on.done) {
      h += `<div class="ch-foot${q.kind === 'num' ? ' q-far' : ''}">${q.kind === 'build' ? '<button class="btn sm primary" data-q-check>בדיקה</button>' : ''}
        ${hint ? `<button class="btn sm" data-q-hint>${I.svg('bulb')}<span>${hint}</span></button>` : ''}
        ${q.kind === 'build' ? `<button class="btn sm plain" data-ch-again>${I.svg('restart')}<span>מהתחלה</span></button>` : ''}</div></div>`;
      return h;
    }
    const more = MG.Lessons.varies(q) ? `<button class="btn sm" data-q-more>${I.svg('dice')}<span>עוד אחת כזאת</span></button>` : '';
    return h + (!on.end ? `<div class="ch-foot"><button class="btn sm primary" data-q-next><span>השאלה הבאה</span>${I.svg('next')}</button>${more}</div></div>`
      : `${topicEnd(on)}<div class="ch-foot">${next ? `<button class="btn sm primary" data-topic="${next.id}"><span>לנושא הבא: ${esc(next.title)}</span>${I.svg('next')}</button>` : ''}<button class="btn sm" data-page="learn">${I.svg('board')}<span>לכל הנושאים</span></button>${more}</div></div>`);
  }
  const gradeOf = (t) => MG.Lessons.GRADES.find((g) => g.id === t.grade);

  /** the caret waits in the answer field, and after the answer on the way to the next question; on a touch screen that would only open the keyboard */
  UI.askNumber = function () {
    const on = App().lesson;
    if (!on || on.collapsed || touchFirst() || MG.Pages.isOpen() || UI.modalOpen()) return;
    const el = on.done ? (docked() ? $('insp-chal') : $('chal')).querySelector('.ch-foot .primary') : $('qIn');
    if (!el) return;
    el.focus({ preventScroll: true });
    if (el.select) el.select();
  };
  /** open the card, and go to the answer field */
  function toAnswer() {
    const on = App().lesson, inp = () => $('qIn');
    if (!on || on.done || on.def.kind !== 'num') return false;
    if (on.collapsed) { on.collapsed = false; renderCard(); App().reframe(); }
    if (inp()) { inp().focus({ preventScroll: true }); inp().select(); }
    return true;
  }
  UI.toAnswer = toAnswer;
  function answer() {
    const A = App(), inp = $('qIn');
    if (touchFirst()) inp.blur(); // the keyboard makes room for the explanation
    A.answerNumber(inp.value);
    UI.askNumber();
  }

  /** icon: the name of one, or HTML of its own */
  function cardTop(icon, title, folded, extra) {
    return `<div class="ch-top"><button class="ch-toggle" data-ch-toggle aria-expanded="${!folded}">${icon[0] === '<' ? icon : I.svg(icon, 'ch-ic')}<span class="ch-name">${esc(title)}</span>${extra}${I.svg('chevDown', 'chev')}</button>
      <button class="ch-x" data-ch-exit aria-label="לציור החופשי שלי" title="לציור החופשי שלי">${I.svg('close')}</button></div>`;
  }

  /** where the open card ends, when it lies over the drawing */
  UI.cardEnd = function () { const c = $('chal'); return c.hidden ? 0 : c.offsetTop + c.offsetHeight; };

  /** docked in the details panel when it is open beside the canvas, floating otherwise */
  function renderCard() {
    const A = App(), on = A.challenge || A.machine || A.lesson, dock = docked();
    const el = dock ? $('insp-chal') : $('chal'), other = dock ? $('chal') : $('insp-chal');
    other.hidden = true;
    setHTML(other, '');
    document.body.classList.toggle('chal-float', !!on && !dock);
    document.body.classList.toggle('chal-open', !!on && !dock && !on.collapsed);
    document.body.classList.toggle('quiz', !!A.lesson);
    document.body.classList.toggle('asking', !!A.lesson && A.toolId === 'select');
    el.classList.toggle('fig', !!A.lesson && !!A.lesson.def.fig);
    el.hidden = !on;
    el.dataset.world = A.challenge ? A.challenge.def.world : A.lesson ? 'g' + A.lesson.topic.grade : 'machines';
    setHTML(el, !on ? '' : A.challenge ? challengeHTML(on) : A.machine ? machineHTML(on) : lessonHTML(on));
    const said = A.lesson ? A.lesson.said : null, box = said && el.querySelector('.ch-body');
    if (box && said !== shown) box.scrollTop = box.scrollHeight; // what was just said is in sight, also in a card that scrolls
    shown = said;
  }
  let shown = null;

  function onCard(e) {
    const A = App(), on = A.challenge || A.machine || A.lesson, b = e.target.closest('button');
    if (!b || !on) return;
    const d = b.dataset;
    if ('chToggle' in d) on.collapsed = !on.collapsed;
    else if ('chHint' in d) on.hint = !on.hint;
    else if (d.guess) { A.guess(+d.guess); return; }
    else if ('chExit' in d) { A.openFree(); return; }
    else if ('chNext' in d) { A.startChallenge(A.nextChallenge()); return; }
    else if ('chAgain' in d) { A.restart(); return; }
    else if ('shuffle' in d) { A.shuffle(); return; }
    else if (d.q) { if (+d.q !== on.i || on.done) A.startQuestion(on.id, +d.q); return; }
    else if (d.opt) { A.choose(+d.opt); UI.askNumber(); return; }
    else if ('qCheck' in d) { if (on.def.kind === 'num') answer(); else { A.checkTask(true); UI.askNumber(); } return; }
    else if ('qHint' in d) { A.hint(); return; }
    else if ('qNext' in d) { A.startQuestion(on.id, A.nextQuestion()); return; }
    else if ('qMore' in d) { A.another(); return; }
    else if (d.topic) { A.startQuestion(d.topic); return; }
    else if (d.page) { MG.Pages.open(d.page); return; }
    A.save();
    renderCard();
    A.reframe();
  }

  /* ---------- update ---------- */

  UI.update = function () {
    if (!App().A) return;
    renderRail();
    renderHeader();
    renderStatus();
    renderInspector();
    renderContext();
    renderCard();
    renderOpts();
    UI.placeContext();
  };

  /** cheap refresh while something moves */
  UI.live = function () {
    const A = App();
    const m = $('ip-meas');
    if (m && A.sel.size) setHTML(m, measHTML(measures(A.selParts())));
    const el = $('ctx');
    if (!el.hidden && !editing(el)) setHTML(el, ctxHTML() || el._html);
    renderCard();
  };

  UI.focusDim = function (cid, focus) {
    UI.update();
    App().render();
    const ctx = $('ctx');
    const inp = (!ctx.hidden && ctx.querySelector('.dim-in')) || $('dimIn-insp');
    if (!inp || inp.dataset.cid !== cid || !focus || inp.readOnly) return;
    inp.focus({ preventScroll: true });
    inp.select();
  };

  /* ---------- menus ---------- */

  let menuFor = null;
  UI.menuOpen = () => !$('menu').hidden;
  UI.closeMenu = function () {
    const m = $('menu');
    if (m.hidden) return;
    m.hidden = true;
    if (menuFor) menuFor.setAttribute('aria-expanded', 'false');
    menuFor = null;
  };
  function openMenu(anchor, items, onPick, cls) {
    const m = $('menu');
    if (!m.hidden && menuFor === anchor) { UI.closeMenu(); return; }
    m.className = 'menu ' + (cls || '');
    m.innerHTML = items.map((it) => {
      if (it === '-') return '<hr>';
      const chk = it.check == null || cls ? '' : `<span class="mchk" aria-hidden="true">${it.check ? I.svg('check') : ''}</span>`;
      return `<button role="${it.check == null ? 'menuitem' : 'menuitemcheckbox'}" data-mi="${it.id}" ${it.check == null ? '' : `aria-checked="${!!it.check}"`} ${it.tip ? `aria-label="${it.tip}" title="${it.tip}"` : ''}>${chk}${it.svg || (it.icon ? I.svg(it.icon) : '')}<span>${it.label}</span>${it.kbd ? `<kbd>${it.kbd}</kbd>` : ''}</button>`;
    }).join('');
    m.onclick = (e) => {
      const b = e.target.closest('[data-mi]');
      if (!b) return;
      const keep = onPick(b.dataset.mi);
      if (!keep) UI.closeMenu();
    };
    m.hidden = false;
    const r = anchor.getBoundingClientRect(), mw = m.offsetWidth, mh = m.offsetHeight;
    let left = r.right - mw;
    if (left < 8) left = Math.min(r.left, window.innerWidth - mw - 8);
    let top = r.bottom + 6;
    if (top + mh > window.innerHeight - 8) top = Math.max(8, r.top - mh - 8);
    m.style.left = Math.max(8, left) + 'px';
    m.style.top = top + 'px';
    if (menuFor) menuFor.setAttribute('aria-expanded', 'false');
    menuFor = anchor;
    anchor.setAttribute('aria-expanded', 'true');
    const first = m.querySelector('button');
    if (first) first.focus({ preventScroll: true });
  }

  function fileMenu(anchor) {
    const A = App(), free = A.isFree(), phone = window.matchMedia('(max-width: 640px)').matches;
    const items = free
      ? [{ id: 'new', label: 'דף חדש', icon: 'fileNew' }, { id: 'sample', label: 'ציור לדוגמה', icon: 'bulb' }]
      : [{ id: 'free', label: 'לציור החופשי שלי', icon: 'pencil' }, { id: 'again', label: 'להתחיל מהתחלה', icon: 'restart' }];
    if (A.traces.size) items.push({ id: 'traces', label: 'ניקוי העקבות', icon: 'eraser' });
    items.push('-', { id: 'open', label: 'פתיחת קובץ…', icon: 'open', kbd: 'Ctrl+O' });
    if (A.canSave()) items.push({ id: 'save', label: 'שמירה כקובץ', icon: 'save', kbd: 'Ctrl+S' }, { id: 'png', label: 'שמירה כתמונה', icon: 'image' });
    if (phone) items.push('-', { id: 'sound', label: A.prefs.sound ? 'השתקה' : 'הפעלת צלילים', icon: A.prefs.sound ? 'soundOff' : 'soundOn' }, { id: 'help', label: 'עזרה', icon: 'help' });
    const DO = {
      new: () => A.newSketch(), sample: () => A.loadSample(), free: () => A.openFree(), again: () => A.restart(), traces: () => A.clearTraces(),
      open: () => UI.openFilePicker(), save: () => A.saveJSON(), png: () => A.exportPNG(), sound: toggleSound, help: () => UI.openModal('help'),
    };
    openMenu(anchor, items, (id) => { DO[id](); });
  }

  function viewMenu(anchor) {
    const A = App(), P = A.prefs;
    const items = [
      { id: 'grid', label: 'נקודות על הדף', check: P.grid },
      { id: 'snap', label: 'הצמדה לנקודות של הדף', check: P.snap },
      { id: 'relations', label: 'מדבקות של חוקים', check: P.relations },
      { id: 'motion', label: 'חיצים: לאן אפשר לזוז', check: P.motion },
      '-',
      { id: 'fit', label: 'להראות את כל הציור', icon: 'fit', kbd: 'F' },
    ];
    openMenu(anchor, items, (id) => {
      if (id === 'fit') { A.fitView(); A.render(); return false; }
      P[id] = !P[id];
      A.save();
      A.render();
      const b = $('menu').querySelector(`[data-mi="${id}"]`);
      if (b) {
        b.setAttribute('aria-checked', String(P[id]));
        b.querySelector('.mchk').innerHTML = P[id] ? I.svg('check') : '';
      }
      return true;
    });
  }

  function mirrorMenu(anchor) {
    const A = App();
    openMenu(anchor, A.MIRRORS.map((n) => ({ id: String(n), label: n || 'בלי', check: A.mirror === n, svg: n ? rays(n) : I.svg('close'), tip: n ? `מראות: ${n} חלקים` : 'בלי מראות' })), (id) => { A.setMirror(+id); }, 'mirrors');
  }

  UI.openFilePicker = function () {
    const inp = $('fileIn');
    inp.value = '';
    inp.click();
  };

  /* ---------- dialogs ---------- */

  let lastFocus = null;
  /** what is under an open dialog can't be reached with the keyboard */
  const behind = (on) => { $('pages').inert = on; $('app').inert = on || MG.Pages.isOpen(); };
  UI.modalOpen = () => !$('modal').hidden;
  UI.closeModal = function () {
    const m = $('modal');
    if (m.hidden) return;
    m.hidden = true;
    behind(false);
    $('sheet').innerHTML = '';
    if (lastFocus && lastFocus.isConnected) lastFocus.focus({ preventScroll: true });
    lastFocus = null;
  };

  const DIALOGS = {
    help: { html: helpHTML },
    teachers: { html: teachersHTML },
    card: { html: cardHTML, ready: (sheet, id) => MG.Pages.picture(sheet.querySelector('canvas'), MG.Cards.get(id)) },
    done: { html: doneHTML, ready: doneReady },
  };

  UI.openModal = function (kind, arg) {
    const m = $('modal'), sheet = $('sheet'), d = DIALOGS[kind];
    const body = d && d.html(arg);
    if (!body) return;
    UI.closeMenu();
    if (m.hidden) lastFocus = document.activeElement;
    sheet.className = 'sheet ' + kind;
    sheet.innerHTML = `<button class="sheet-x" data-close aria-label="סגירה">${I.svg('close')}</button><div class="sheet-in">${body}</div>`;
    m.hidden = false;
    behind(true);
    if (d.ready) d.ready(sheet, arg);
    const first = sheet.querySelector('.primary') || sheet.querySelector('button:not(.sheet-x)') || sheet.querySelector('button');
    if (first) first.focus({ preventScroll: true });
  };

  function helpHTML() {
    const tools = TOOLS.map((t) => `<li>${I.svg(t.id)}<div><b>${t.name}</b> <kbd>${t.key}</kbd><span>${t.desc}</span></div></li>`).join('');
    const rels = HELP_RELS.map(([ic, n, d]) => `<li>${I.svg(ic)}<div><b>${n}</b><span>${d}</span></div></li>`).join('');
    return `<h1 id="dlgT">איך משחקים?</h1>
      <div class="steps">
        <div>${I.svg('pencil')}<b>מציירים</b><span>קטעים, צורות ומעגלים. בערך זה מספיק טוב.</span></div>
        <div>${I.svg('equal')}<b>נותנים חוקים</b><span>לוחצים על שתי צורות ובוחרים: שווים, מקבילים, משיקים.</span></div>
        <div>${I.svg('select')}<b>גוררים</b><span>הכול זז, והחוקים נשמרים. מה עוד נשאר קבוע?</span></div>
        <div>${I.svg('play')}<b>לוחצים על תנועה</b><span>הציור זז לבד, ונקודה עם עקבות מציירת.</span></div>
      </div>
      <div class="help-grid">
        <section><h2>הכלים</h2><ul class="hl">${tools}</ul></section>
        <section><h2>החוקים</h2><ul class="hl">${rels}</ul></section>
      </div>
      <div class="help-grid">
        <section><h2>מה הצבעים אומרים</h2><ul class="legend">
          <li><i class="lg-ball"></i>נקודה כחולה: אפשר לגרור אותה</li>
          <li><i class="lg-ball set"></i>נקודה כהה: היא כבר לא זזה</li>
          <li><i class="lg-num lock">50</i>מספר על רקע כהה: נעול</li>
          <li><i class="lg-num">50</i>מספר על רקע לבן: מדידה שמשתנה</li>
          <li><i class="lg-num never">50</i>מספר על רקע צהוב: לא ישתנה לעולם</li>
          <li><i class="lg-ball sel"></i>אדום: מה שבחרתם</li>
          <li><i class="lg-ball bad"></i>כתום: חוקים שלא מסתדרים ביחד</li>
        </ul></section>
        <section><h2>כדאי לדעת</h2><ul class="keys">
          <li>לוחצים על קו או מעגל, ופשוט מקלידים את האורך</li>
          <li>בוחרים כמה צורות: לוחצים עליהן זו אחר זו, או גוררים מסגרת</li>
          <li>צורה צבועה אפשר לתפוס באמצע ולהזיז את כולה</li>
          <li>בטלפון ובטאבלט, שתי אצבעות מקרבות, מרחיקות ומזיזות את הדף</li>
          <li class="k">גלגלת: להתקרב ולהתרחק · <kbd>רווח</kbd> וגרירה: להזיז את הדף</li>
          <li class="k"><kbd>M</kbd> תנועה · <kbd>F</kbd> להראות את כל הציור</li>
          <li class="k"><kbd>H</kbd> אופקי · <kbd>V</kbd> אנכי · <kbd>E</kbd> שווים · <kbd>Ctrl+A</kbd> לבחור הכול</li>
          <li class="k"><kbd>Ctrl+Z</kbd> ביטול · <kbd>Delete</kbd> מחיקה · <kbd>Esc</kbd> עצירה</li>
        </ul></section>
      </div>
      <div class="dlg-acts"><button class="btn primary" data-close>יאללה, לשחק</button><button class="btn" data-open="teachers">${I.svg('board')}<span>למורים</span></button></div>`;
  }

  /** links to a challenge make sense only where the address bar is the app's own */
  const ownPage = () => { try { return window.top === window.self && /^https?:$/.test(location.protocol); } catch (e) { return false; } };

  function teachersHTML() {
    const W = MG.Challenges.WORLDS, list = MG.Challenges.list;
    const worlds = W.map((w) => `<li data-world="${w.id}"><b>${esc(w.name)}</b><span>${list.filter((c) => c.world === w.id).map((c) => esc(c.concept)).join('\u00a0· ')}</span></li>`).join('');
    const L = MG.Lessons, grades = L.GRADES.map((g) => `<li data-world="g${g.id}"><b>כיתה ${g.name}</b><span>${L.of(g.id).map((t) => esc(t.title)).join('\u00a0· ')}</span></li>`).join('');
    const link = !ownPage() ? '' : `<h2>קישור ישר לנושא או לאתגר</h2>
      <p>בוחרים נושא או אתגר, ושולחים לכיתה קישור שפותח אותו מיד.</p>
      <div class="linkrow"><select id="tLink" aria-label="נושא או אתגר">${L.GRADES.map((g) => `<optgroup label="כיתה ${g.name}"><option value="learn/${g.id}">כל הנושאים של כיתה ${g.name}</option>${L.of(g.id).map((t) => `<option value="learn/${g.id}/${t.id}">${esc(t.title)}</option>`).join('')}</optgroup>`).join('')}${W.map((w) => `<optgroup label="${esc(w.name)}">${list.filter((c) => c.world === w.id).map((c) => `<option value="${c.id}">${esc(c.title)}</option>`).join('')}</optgroup>`).join('')}</select>
      <button class="btn" data-copy>${I.svg('coincident')}<span>העתקת הקישור</span></button></div>`;
    return `<h1 id="dlgT">למורים</h1>
      <p class="lead">במחוגה התלמידים מציירים צורה, נותנים לה חוקים כמו "מקבילים" או "שווים", וגוררים. מה שנשאר קבוע גם כשהכול זז הוא המשפט שרצינו ללמד.</p>
      <h2>שאלות ומשימות לפי כיתה</h2>
      <p>בכל נושא יש שאלות ומשימת ציור. אחרי תשובה שגויה מופיע הסבר מה לבדוק, צעד אחרי צעד עד החישוב המלא. המספרים מתחלפים מתלמיד לתלמיד.</p>
      <ul class="tworlds">${grades}</ul>
      <h2>מה לומדים בכל עולם של האתגרים</h2><ul class="tworlds">${worlds}</ul>
      <h2>איך אפשר לפתוח שיעור</h2>
      <ol class="tsteps"><li>מקרינים אתגר ניחוש, למשל "שלוש זוויות נפגשות", ומצביעים בכיתה לפני שגוררים.</li>
      <li>פותרים ביחד אתגר אחד, ואז כל זוג ממשיך במסע בקצב שלו. כל האתגרים פתוחים מההתחלה.</li>
      <li>בסוף חוזרים לציור החופשי ומחפשים את המשפט באלבום הגילויים.</li></ol>
      ${link}
      <h2>פרטיות</h2><p>בלי הרשמה ובלי פרסומות. הציורים וההתקדמות נשמרים רק בדפדפן שבו משחקים.</p>
      <div class="dlg-acts"><button class="btn primary" data-page="learn">${I.svg('board')}<span>לשאלות ולמשימות</span></button><button class="btn" data-page="map">${I.svg('map')}<span>למפת האתגרים</span></button><button class="btn plain" data-close>סגירה</button></div>`;
  }

  function cardHTML(id) {
    const c = MG.Cards.get(id);
    return c && `<div class="big-pic"><canvas></canvas></div><h1 id="dlgT">${esc(c.title)}</h1>
      <p class="insight">${esc(c.text)}</p><p class="more">${esc(c.more)}</p>
      <div class="dlg-acts"><button class="btn primary" data-card="${c.id}">${I.svg('select')}<span>לשחק עם זה</span></button><button class="btn" data-close>סגירה</button></div>`;
  }

  const PRAISE = ['כל הכבוד!', 'איזה יופי!', 'בול!', 'מצוין!', 'הצלחתם!', 'וואו!'];

  function doneHTML() {
    const A = App(), ch = A.challenge;
    if (!ch) return '';
    const d = ch.def, list = MG.Challenges.list, g = d.guess, pr = ch.prize || {}, card = pr.card && MG.Cards.get(pr.card);
    const n = list.filter((c) => A.progress[c.id]).length;
    const guess = !g || ch.st.guess == null ? '' : `<p class="verdict">${ch.st.guess === g.answer ? 'ניחשתם נכון!' : 'הפתעה! התשובה היא:'} <b>${esc(g.options[g.answer])}</b></p>`;
    return `<div class="done-top"><canvas id="doneHugi"></canvas><svg class="done-star" viewBox="0 0 24 24" aria-hidden="true"><path d="${I.paths.star}"/></svg></div>
      <h1 id="dlgT">${n === list.length ? 'סיימתם את כל המסע!' : PRAISE[list.indexOf(d) % PRAISE.length]}</h1>
      ${guess}<p class="insight">${esc(d.insight)}</p>
      ${pr.world ? `<p class="prize hat"><canvas></canvas><span>סיימתם את ${esc(pr.world.name)}, וחוגי קיבל כובע חדש!</span></p>` : ''}
      ${card ? `<button class="prize" data-open="card" data-arg="${card.id}"><canvas></canvas><span><b>קלף חדש באלבום</b>${esc(card.title)}</span></button>` : ''}
      <div class="dlg-acts"><button class="btn primary" data-next><span>${n === list.length ? 'לשחק שוב' : 'לאתגר הבא'}</span>${I.svg('next')}</button><button class="btn" data-page="map">${I.svg('map')}<span>למפה</span></button><button class="btn plain" data-close>להישאר כאן</button></div>`;
  }

  function doneReady(sheet) {
    const A = App(), pr = (A.challenge && A.challenge.prize) || {};
    const v = new MG.Hugi.View(sheet.querySelector('#doneHugi'), { mood: 'happy', hat: A.hat });
    v.hop();
    const pic = sheet.querySelector('button.prize canvas'), hat = sheet.querySelector('.prize.hat canvas');
    if (pic) MG.Pages.picture(pic, MG.Cards.get(pr.card), 0.5);
    if (hat) new MG.Hugi.View(hat, { mood: 'happy', hat: pr.world.hat });
    sound('win');
    MG.Fx.confetti();
  }

  async function copyLink(btn) {
    const url = location.origin + location.pathname + '#' + $('tLink').value;
    try { await navigator.clipboard.writeText(url); btn.querySelector('span').textContent = 'הועתק!'; } catch (e) { window.prompt('הקישור:', url); return; }
    setTimeout(() => { if (btn.isConnected) btn.querySelector('span').textContent = 'העתקת הקישור'; }, 1800);
  }

  /* ---------- details panel, open or closed ---------- */

  const mqWide = window.matchMedia('(min-width: 1000px)');
  const wide = () => mqWide.matches;
  /** a phone or tablet without a mouse */
  function touchFirst() {
    const A = App();
    if (A.lastPointerType) return A.lastPointerType === 'touch';
    return !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
  }
  function showPanel(open) {
    document.body.classList.toggle('insp-open', open);
    $('bPanel').setAttribute('aria-pressed', String(open));
    if (App().A) renderCard();
  }
  /** beside the drawing the choice is remembered; on a small screen the panel always starts closed */
  UI.setPanel = (open) => showPanel(!!open && wide());
  function togglePanel(open) {
    showPanel(open);
    if (wide()) { App().prefs.panel = open; App().save(); }
  }

  /* ---------- typed numbers ---------- */

  function applyDimInput(inp) {
    const A = App(), c = A.M.con(inp.dataset.cid);
    if (!c || inp.readOnly) return;
    const v = parseExpr(inp.value);
    if (v == null) {
      A.toast('את המספר הזה לא הצלחתי לקרוא', 'warn');
      inp.value = f(c.driving ? c.value : A.M.dimValue(c), 3);
      return;
    }
    if (!A.setDimValue(c.id, v)) inp.value = f(c.driving ? c.value : A.M.dimValue(c), 3);
  }

  /** a length or radius typed next to the selection */
  function applySizeInput(inp) {
    if (inp.readOnly) return;
    const A = App(), text = inp.value.trim();
    const v = text ? parseExpr(text) : null;
    if (v == null) {
      if (text) A.toast('את המספר הזה לא הצלחתי לקרוא', 'warn');
      inp.value = inp.defaultValue;
      return;
    }
    if (!A.setSize(inp.dataset.size.split(' '), v, inp.dataset.dia === '1')) inp.value = inp.defaultValue;
  }

  function applyInput(inp) {
    if (inp.dataset.size) applySizeInput(inp);
    else applyDimInput(inp);
  }

  function resetInput(inp) {
    if (inp.dataset.size) { inp.value = inp.defaultValue; return; }
    const A = App(), c = A.M.con(inp.dataset.cid);
    if (c) inp.value = f(c.driving ? c.value : A.M.dimValue(c), 3);
  }

  /** leave the field without letting its blur apply the value a second time */
  function leaveInput(inp) {
    inp.dataset.skip = '1';
    inp.blur();
    delete inp.dataset.skip;
  }

  function bindDimInputs(root) {
    root.addEventListener('keydown', (e) => {
      const inp = e.target.closest && e.target.closest('.dim-in');
      if (!inp) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        leaveInput(inp);
        applyInput(inp);
        UI.update();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        resetInput(inp);
        leaveInput(inp);
        UI.update();
      }
    });
    root.addEventListener('change', (e) => {
      const inp = e.target.closest && e.target.closest('.dim-in');
      if (!inp || inp.dataset.skip) return;
      applyInput(inp);
      if (inp.dataset.size) UI.update();
    });
  }

  /** typing a number while a line, a circle or a measurement is selected goes straight into its field */
  UI.focusSize = function () {
    const ctx = $('ctx'), inp = $('sizeIn') || $('dimIn-ctx');
    if (!inp || ctx.hidden) return false;
    if (inp.readOnly) { sizeLockedNote(inp); return true; }
    inp.focus({ preventScroll: true });
    inp.select();
    return true;
  };

  function sizeLockedNote(inp) {
    App().toast(`את ה${inp.labels && inp.labels[0] ? inp.labels[0].textContent : inp.dataset.cid ? 'מספר' : 'אורך'} כבר קובעים החוקים והמידות האחרות. כדי לשנות אותו, שנו אחד מהם`, 'info');
  }

  /* ---------- shared click handling for panels ---------- */

  function onPanelClick(e) {
    const A = App();
    const locked = e.target.closest('.size-in[readonly]');
    if (locked) { sizeLockedNote(locked); return; }
    const t = e.target.closest('button');
    if (!t || t.disabled) return;
    const d = t.dataset;
    if ('answer' in d) toAnswer();
    else if (d.rel) A.applyRelation(d.rel);
    else if (d.act === 'delete') A.deleteSelection();
    else if (d.act === 'aux') A.toggleAux();
    else if (d.act === 'trace') A.toggleTrace();
    else if (d.act === 'fix') A.toggleFix();
    else if (d.del) A.deleteConstraint(d.del);
    else if (d.drive) { const s = A.selParts(); if (s.K[0]) A.setDriving(s.K[0].id, d.drive === '1'); }
    else if (d.rk) { const s = A.selParts(); if (s.K[0]) A.flipRadius(s.K[0].id, d.rk); }
    else if ('dimok' in d) {
      const inp = t.parentElement.querySelector('.dim-in') || t.closest('.ctx, .insp-body').querySelector('.dim-in');
      if (inp) { leaveInput(inp); applyInput(inp); UI.update(); }
    } else if ('sizeok' in d) {
      const inp = t.parentElement.querySelector('.size-in');
      if (inp) { leaveInput(inp); applyInput(inp); UI.update(); }
    }
  }

  /* ---------- init ---------- */

  UI.init = function () {
    for (const el of document.querySelectorAll('[data-ic]')) el.outerHTML = I.svg(el.dataset.ic);
    $('logoSlot').outerHTML = LOGO;
    $('rail').innerHTML = TOOLS.map((t, i) => `<button class="tool ${t.kind}" data-tool="${t.id}" title="${t.name} (${t.key})" aria-label="${t.name}" aria-pressed="false">${I.svg(t.id)}<span class="lbl">${t.name}</span></button>`).join('');
    $('rail').addEventListener('click', (e) => {
      const b = e.target.closest('[data-tool]');
      if (!b) return;
      hush();
      App().setTool(b.dataset.tool);
    });

    face = new MG.Hugi.View($('hugiCv'), {});
    window.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') face.watch(e.clientX, e.clientY); }, { passive: true });
    window.addEventListener('pointerdown', (e) => face.watch(e.clientX, e.clientY), { passive: true });
    $('hugi').addEventListener('click', ask);
    $('toasts').addEventListener('click', hush);
    $('opts').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.sides) UI.stepSides(+b.dataset.sides);
      else if (b.dataset.brush) { App().brush = +b.dataset.brush; sound('place', App().brush + 2); renderOpts(); App().refreshHint(); }
    });

    $('bHome').addEventListener('click', () => MG.Pages.open('home'));
    $('bFile').addEventListener('click', (e) => fileMenu(e.currentTarget));
    $('bUndo').addEventListener('click', () => App().undo());
    $('bRedo').addEventListener('click', () => App().redo());
    $('bChal').addEventListener('click', () => MG.Pages.open(App().lesson ? 'learn' : 'map'));
    $('bSound').addEventListener('click', toggleSound);
    $('bHelp').addEventListener('click', () => UI.openModal('help'));
    $('bPanel').addEventListener('click', () => togglePanel(!document.body.classList.contains('insp-open')));
    $('bInspClose').addEventListener('click', () => togglePanel(false));
    $('bPlay').addEventListener('click', () => App().togglePlay());
    $('bMirror').addEventListener('click', (e) => mirrorMenu(e.currentTarget));

    $('viewbar').addEventListener('click', (e) => {
      const b = e.target.closest('[data-view]');
      if (!b) return;
      const A = App(), v = b.dataset.view;
      if (v === 'zoomIn') A.zoomBy(1.25);
      else if (v === 'zoomOut') A.zoomBy(0.8);
      else if (v === 'fit') { A.fitView(); A.render(); }
      else if (v === 'menu') viewMenu(b);
    });

    for (const id of ['insp-body', 'ctx']) {
      const el = $(id);
      el.addEventListener('click', onPanelClick);
      bindDimInputs(el);
    }
    const body = $('insp-body');
    body.addEventListener('mouseover', (e) => {
      const li = e.target.closest('[data-k]');
      App().setHover(li ? li.dataset.k : null);
    });
    body.addEventListener('mouseleave', () => App().setHover(null));

    for (const id of ['chal', 'insp-chal']) {
      const el = $(id);
      el.addEventListener('click', onCard);
      el.addEventListener('input', (e) => { if (e.target.id === 'qIn' && App().lesson) App().lesson.typed = e.target.value; });
      el.addEventListener('keydown', (e) => {
        if (e.target.id !== 'qIn') return;
        if (e.key === 'Enter') { e.preventDefault(); answer(); } else if (e.key === 'Escape') e.target.blur();
      });
    }
    $('find').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      $('find').hidden = true;
      if (b.dataset.fOpen) { MG.Pages.open('album'); UI.openModal('card', b.dataset.fOpen); }
    });
    if (mqWide.addEventListener) mqWide.addEventListener('change', () => UI.setPanel(App().prefs.panel));

    $('modal').addEventListener('click', (e) => {
      const A = App();
      if (e.target === e.currentTarget) { UI.closeModal(); return; }
      const b = e.target.closest('button');
      if (!b) return;
      const d = b.dataset;
      if ('close' in d) UI.closeModal();
      else if (d.open) UI.openModal(d.open, d.arg);
      else if ('copy' in d) copyLink(b);
      else {
        UI.closeModal();
        if ('next' in d) { MG.Pages.close(); A.startChallenge(A.nextChallenge()); }
        else if (d.page) MG.Pages.open(d.page);
        else if (d.card) { MG.Pages.close(); A.openMachine('card', d.card); }
      }
    });

    document.addEventListener('pointerdown', (e) => {
      const m = $('menu');
      if (!m.hidden && !m.contains(e.target) && !(menuFor && menuFor.contains(e.target))) UI.closeMenu();
    }, true);
    // every button answers with a small tap, unless what it did has a sound of its own
    document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('button')) sound('tap'); });

    $('fileIn').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) App().openFile(file);
    });
    const stage = $('stage');
    stage.addEventListener('dragover', (e) => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) { e.preventDefault(); stage.classList.add('drop'); } });
    stage.addEventListener('dragleave', () => stage.classList.remove('drop'));
    stage.addEventListener('drop', (e) => {
      stage.classList.remove('drop');
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (!file) return;
      e.preventDefault();
      App().openFile(file);
    });
  };

  MG.UI = UI;
})();
