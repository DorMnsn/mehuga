/* מחוגה — interface: tool rail, inspector, context bar, status, toasts, menus, dialogs, challenge card */
(function () {
  'use strict';
  const MG = (globalThis.MG = globalThis.MG || {});
  const G = MG.G, I = MG.Icons;
  const App = () => MG.App;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const f = (v, d) => G.fmt(v, d == null ? 2 : d);
  const UI = {};

  const TOOLS = [
    { id: 'select', name: 'בחירה', key: 'S', desc: 'לחיצה על קו מאפשרת לקבוע את אורכו. לחיצה על כמה צורות, זו אחר זו, בוחרת אותן ביחד. גוררים נקודות כדי לחקור.' },
    { id: 'point', name: 'נקודה', key: 'P', desc: 'נקודה בודדת. על קו או על מעגל היא נשארת עליו.' },
    { id: 'segment', name: 'קטע', key: 'L', desc: 'לוחצים בין שתי נקודות, או גוררים. אפשר לשרשר קטעים ברצף.' },
    { id: 'polygon', name: 'מצולע', key: 'G', desc: 'קודקוד אחר קודקוד; סוגרים בלחיצה על הקודקוד הראשון.' },
    { id: 'regular', name: 'משוכלל', key: 'N', desc: 'מצולע משוכלל: מרכז, ואז גודל וסיבוב.' },
    { id: 'circle', name: 'מעגל', key: 'C', desc: 'מרכז, ואז נקודה שהמעגל עובר דרכה.' },
    { id: 'measure', name: 'מידה', key: 'D', desc: 'מודדים אורך, מרחק, רדיוס או זווית. מקלידים ערך כדי לנעול.' },
  ];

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
    fix: 'הצורה נעולה במקומה.',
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
    ['fix', 'קיבוע', 'נועל צורה במקומה'],
  ];

  const LOGO = '<svg class="logo" viewBox="0 0 32 32" aria-hidden="true"><path class="lg-arc" d="M6.2 22.6a12.4 12.4 0 0 0 19.6 0"/><path class="lg-leg" d="M16 7.6L9.4 27.2M16 7.6l6.6 19.6"/><circle class="lg-hinge" cx="16" cy="5.6" r="2.6"/><circle class="lg-tip" cx="22.6" cy="27.2" r="1.6"/></svg>';

  /* ---------- small helpers ---------- */

  function setHTML(el, html) {
    if (el._html === html) return false;
    el._html = html;
    el.innerHTML = html;
    return true;
  }

  function join(parts) {
    if (parts.length <= 1) return parts[0] || '';
    const last = parts[parts.length - 1];
    return parts.slice(0, -1).join(', ') + ' ו' + (/^\d/.test(last) ? '־' : '') + last;
  }

  /** "2 + 3*4", "40/2", "√2·10" → number, or null */
  function parseExpr(str) {
    const s = String(str).replace(/,/g, '.').replace(/[×xX·]/g, '*').replace(/÷/g, '/').replace(/\s+/g, '');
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
      return num();
    };
    const term = () => {
      let v = atom();
      while (s[i] === '*' || s[i] === '/') { const op = s[i++]; const w = atom(); v = op === '*' ? v * w : v / w; }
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

  function measures(s) {
    const A = App(), M = A.M, rows = [];
    if (s.K.length) return rows;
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
    if (c.type === 'dim') return (c.driving ? '' : 'מדידה: ') + A.dimName(c) + ' ' + MG.Render.dimText(A.M, c).replace(/[()]/g, '');
    if (c.type === 'coincident') return jointName(c);
    if (c.type === 'pointOnLine' && (A.M.ent(c.l) || {}).axis) return 'על הציר';
    return A.NAMES[c.type] || 'אילוץ';
  }
  function conIcon(c) {
    if (c.type === 'dim') return c.kind === 'angle' ? 'angle' : 'measure';
    return MG.Render.ICON_OF[c.type] || 'info';
  }

  function actions(s) {
    const A = App(), M = A.M, out = [];
    const ents = s.L.concat(s.C).filter((e) => !e.axis);
    if (ents.length && !s.K.length) out.push({ id: 'aux', label: 'קו עזר', icon: 'aux', on: ents.every((e) => e.aux), tip: 'קו עזר: מקווקו, לא נחשב חלק מהצורה' });
    if (s.P.length === 1 && !s.L.length && !s.C.length && !s.K.length) {
      const p = M.pt(s.P[0]);
      if (p && !p.fixed) out.push({ id: 'trace', label: 'עקבות', icon: 'trace', on: !!p.trace, tip: 'הנקודה משאירה מסלול כשגוררים את השרטוט' });
    }
    const ft = A.fixTarget();
    if (ft) {
      const on = !!A.fixOf(ft);
      out.push({ id: 'fix', label: on ? 'שחרור' : 'קיבוע', icon: on ? 'unlock' : 'fix', on, tip: on ? 'שחרור הקיבוע' : 'נעילת הצורה במקומה' });
    }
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

  /* ---------- inspector ---------- */

  function head(kicker, title, text) {
    return `<header class="ip-head"><p class="kicker">${kicker}</p><h2>${title}</h2>${text ? `<p class="ip-text">${text}</p>` : ''}</header>`;
  }

  function measHTML(rows) {
    if (!rows.length) return '';
    return `<dl class="meas">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
  }

  function overviewHTML() {
    const A = App(), M = A.M, an = A.A;
    const segs = M.userEntities().filter((e) => e.type === 'line').length;
    const circ = M.userEntities().filter((e) => e.type === 'circle').length;
    const cons = [...M.constraints.values()];
    const joined = [...M.points.values()].filter((p) => p.joined).length; // points made coincident on purpose
    const rels = cons.filter((c) => c.type !== 'dim').length + joined;
    const dims = cons.filter((c) => c.type === 'dim').length;
    let title, text;
    if (M.isEmpty()) { title = 'דף ריק'; text = 'בחרו כלי בסרגל ושרטטו ביד חופשית. את הדיוק מוסיפים אחר כך, עם אילוצים ומידות.'; }
    else if (an.bad.size) { title = 'יש סתירה'; text = 'חלק מהאילוצים לא מתקיימים יחד. הצורות הכתומות מעורבות; מחקו אחד מהאילוצים שלהן.'; }
    else if (an.dof === 0) { title = 'מוגדר במלואו'; text = 'כל צורה נקבעה בדיוק: מיקום, גודל וכיוון. שום דבר כבר לא יכול לזוז.'; }
    else {
      title = an.dof === 1 ? 'דרגת חופש אחת' : an.dof + ' דרגות חופש';
      text = 'מה שכחול עוד יכול לזוז; מה ששחור נקבע לגמרי. כל אילוץ או מידה מורידים דרגת חופש, ובאפס הצורה נקבעת.';
    }
    const stats = [['קטעים', segs], ['מעגלים', circ], ['אילוצים', rels], ['מידות', dims]];
    const ch = A.challenge;
    return head('השרטוט', title, text) +
      `<div class="stats">${stats.map(([k, v]) => `<div><b>${v}</b><span>${k}</span></div>`).join('')}</div>` +
      `<section class="ip-sec"><h3>טיפים</h3><ul class="tips">
        <li>מסמנים כמה צורות, וסרגל האילוצים מופיע לידן.</li>
        <li>גוררים נקודה כחולה כדי לגלות מה עוד חופשי.</li>
        <li>לחיצה כפולה על קטע בוחרת את כל הצורה.</li>
        <li>${touchFirst() ? 'שתי אצבעות: צביטה לזום, גרירה להזזת התצוגה.' : 'גלגלת: זום · גרירה בכפתור ימני או עם רווח: הזזת התצוגה.'}</li>
      </ul></section>` +
      (ch ? '' : `<button class="btn wide" data-open="challenges">${I.svg('trophy')}<span>לאתגרים</span></button>`);
  }

  function relButtons(opts) {
    return opts.map((o) => `<button class="rel" data-rel="${o.id}" title="${o.label}${o.key ? ' (' + o.key + ')' : ''}">${I.svg(o.icon)}<span>${o.label}</span>${o.key ? `<kbd>${o.key}</kbd>` : ''}</button>`).join('');
  }

  function actButtons(acts, cls) {
    return acts.map((a) => `<button class="${cls}${a.on ? ' on' : ''}${a.danger ? ' danger' : ''}" data-act="${a.id}" aria-pressed="${a.danger ? 'false' : !!a.on}" title="${esc(a.tip || a.label)}">${I.svg(a.icon)}<span>${a.label}</span></button>`).join('');
  }

  /** shown when nothing can relate the selected shapes: one is too few, or they are too different */
  const noRelation = () => (App().sel.size > 1 ? 'אין אילוץ שמתאים לכל הצורות שנבחרו יחד' : 'סמנו עוד צורה כדי לקשר ביניהן');

  function geomHTML(s) {
    const A = App();
    let h = head(A.toolId === 'measure' ? 'מודדים' : 'בחירה', selTitle(s));
    h += `<div id="ip-meas">${measHTML(measures(s))}</div>`;
    if (A.toolId === 'select') {
      const opts = A.relationOptions();
      h += `<section class="ip-sec"><h3>הוספת אילוץ</h3>${opts.length ? `<div class="rels">${relButtons(opts)}</div>` : `<p class="muted">${noRelation()}.</p>`}</section>`;
    }
    const ex = existing(s);
    if (ex.length) {
      h += `<section class="ip-sec"><h3>אילוצים ומידות</h3><ul class="cons">${ex.map((c) => `<li data-k="k:${esc(c.id)}">${I.svg(conIcon(c))}<span>${esc(conName(c))}</span><button class="x" data-del="${esc(c.id)}" aria-label="מחיקה" title="מחיקה">${I.svg('close')}</button></li>`).join('')}</ul></section>`;
    }
    const acts = actions(s);
    if (acts.length && A.toolId === 'select') h += `<div class="acts">${actButtons(acts, 'act')}</div>`;
    return h;
  }

  function dimState(c) {
    const A = App();
    if (c.driving) return { label: 'נעולה', note: 'המידה נעולה וקובעת את הצורה.' };
    if (A.implied.has(c.id)) return { label: 'נקבעת', note: 'הערך הזה נקבע על ידי האילוצים, ולכן הוא יכול להיות רק מדידה.' };
    return { label: 'מדידה', note: 'מדידה בלבד: הערך מתעדכן כשהצורה זזה. הקלידו ערך כדי לנעול.' };
  }

  function dimInspHTML(c) {
    const A = App(), M = A.M;
    const v = c.driving ? c.value : M.dimValue(c);
    const st = dimState(c), implied = !c.driving && A.implied.has(c.id);
    const unit = c.kind === 'angle' ? '°' : '';
    const circle = c.kind === 'radius' || c.kind === 'diameter';
    return head('מידה', A.dimName(c), st.note) +
      `<label class="fld" for="dimIn-insp">ערך</label>
      <div class="dimrow"><input class="dim-in" id="dimIn-insp" data-cid="${esc(c.id)}" inputmode="decimal" autocomplete="off" spellcheck="false" value="${f(v, 3)}" ${implied ? 'readonly' : ''}><span class="unit">${unit}</span>
      <button class="btn ico" data-dimok title="אישור (Enter)" aria-label="אישור" ${implied ? 'disabled' : ''}>${I.svg('check')}</button></div>
      <div class="seg" role="group" aria-label="סוג המידה">
        <button data-drive="1" aria-pressed="${!!c.driving}" ${implied ? 'disabled' : ''}>${I.svg('fix')}<span>נעולה</span></button>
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
    return head('אילוץ', `${I.svg(conIcon(c))}<span>${conName(c)}</span>`, text) +
      `<div class="acts">${actButtons([{ id: 'delete', label: joint ? 'מחיקת ההתלכדות' : 'מחיקת האילוץ', icon: 'trash', danger: true }], 'act')}</div>`;
  }

  function toolHTML() {
    const A = App(), t = TOOLS.find((x) => x.id === A.toolId);
    if (!t || t.id === 'select') return null;
    let h = head('כלי', t.name, t.desc);
    if (t.id === 'regular') {
      const n = MG.Tools.tools.regular.n;
      h += `<label class="fld">מספר צלעות</label><div class="stepper"><button class="btn ico" data-sides="-1" aria-label="פחות צלעות">${I.svg('minus')}</button><b>${n}</b><button class="btn ico" data-sides="1" aria-label="יותר צלעות">${I.svg('plus')}</button></div>`;
    }
    return h;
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

  /* ---------- context bar ---------- */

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
    const n = ents.length, line = ents[0].type === 'line';
    const dim = n === 1 ? A.sizeDim(ents[0]) : null;
    const dia = !line && !!dim && dim.kind === 'diameter';
    const val = (e) => {
      const c = A.sizeDim(e);
      if (c && c.driving) return c.kind === 'diameter' && !dia ? c.value / 2 : c.value;
      return line ? M.len(e) : dia ? e.r * 2 : e.r;
    };
    const vs = ents.map(val), same = vs.every((v) => Math.abs(v - vs[0]) < 5e-4);
    const name = line ? 'אורך' : dia ? 'קוטר' : 'רדיוס';
    const settled = n === 1 && A.sizeSettled(ents[0]);
    const tip = settled ? `ה${name} נקבע על ידי האילוצים והמידות האחרות` : n > 1 ? `קביעת אותו ${name} לכל הצורות שנבחרו` : `קביעת ${name}: מקלידים מספר ומאשרים`;
    return `<span class="cb-size" title="${esc(tip)}"><label class="cb-lbl" for="sizeIn">${name}</label>` +
      `<input class="dim-in size-in" id="sizeIn" data-size="${ents.map((e) => esc(e.id)).join(' ')}" data-dia="${dia ? 1 : 0}" inputmode="decimal" autocomplete="off" spellcheck="false" value="${same ? f(vs[0], 3) : ''}" placeholder="${n > 1 ? 'לכולם' : ''}" aria-label="${esc(tip)}" ${settled ? 'readonly' : ''}>` +
      (settled ? '' : `<button class="cb ico" data-sizeok title="אישור (Enter)" aria-label="אישור">${I.svg('check')}</button>`) +
      '</span><span class="cb-sep"></span>';
  }

  function ctxHTML() {
    const A = App(), s = A.selParts();
    if (A.dragging || !A.sel.size) return '';
    if (s.K.length === 1 && A.sel.size === 1) {
      const c = s.K[0];
      if (c.type === 'dim') return dimCtxHTML(c);
      if (A.toolId !== 'select') return '';
      const del = c.type === 'coincident' ? 'מחיקת ההתלכדות' : 'מחיקת האילוץ';
      return `<span class="cb-name">${I.svg(conIcon(c))}<span>${conName(c)}</span></span><span class="cb-sep"></span>` +
        `<button class="cb ico danger" data-act="delete" title="${del}" aria-label="${del}">${I.svg('trash')}</button>`;
    }
    if (A.toolId !== 'select' || s.K.length) return '';
    const opts = A.relationOptions(), acts = actions(s);
    const joint = A.sel.size === 1 && s.P.length ? A.M.joint(s.P[0]) : null;
    let h = sizeHTML(s);
    if (joint) h += `<button class="cb" data-del="${esc(joint.id)}" title="${joint.p === 'O' ? 'שחרור הצורה מראשית הצירים' : 'הפרדת הנקודות, כך שכל אחת תוכל לזוז לבד'}">${I.svg('unlink')}<span>מחיקת ההתלכדות</span></button>`;
    else h += opts.length
      ? opts.map((o) => `<button class="cb" data-rel="${o.id}" title="${o.label}${o.key ? ' (' + o.key + ')' : ''}">${I.svg(o.icon)}<span>${o.label}</span></button>`).join('')
      : `<span class="cb-note">${noRelation()}</span>`;
    if (acts.length) {
      h += '<span class="cb-sep"></span>' + acts.map((a) => `<button class="cb ico${a.on ? ' on' : ''}${a.danger ? ' danger' : ''}" data-act="${a.id}" title="${esc(a.tip || a.label)}" aria-label="${esc(a.label)}" aria-pressed="${a.danger ? 'false' : !!a.on}">${I.svg(a.icon)}</button>`).join('');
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
    return `<button class="cb lock${c.driving ? ' on' : ''}" data-drive="${c.driving ? 0 : 1}" title="${esc(st.note)}" ${implied ? 'disabled' : ''}>${I.svg(c.driving ? 'fix' : 'ruler')}<span>${st.label}</span></button>` +
      `<span class="cb-dim">${pre ? `<b>${pre}</b>` : ''}<input class="dim-in" id="dimIn-ctx" data-cid="${esc(c.id)}" inputmode="decimal" autocomplete="off" spellcheck="false" value="${f(v, 3)}" aria-label="ערך המידה" ${implied ? 'readonly' : ''}>${unit ? `<span class="unit">${unit}</span>` : ''}</span>` +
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
    const grow = (q) => { x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); };
    for (const k of A.sel) {
      const id = k.slice(2);
      if (k[0] === 'p') { const p = M.pt(id); if (p) grow(R.toS(p)); }
      else if (k[0] === 'e') {
        const e = M.ent(id);
        if (!e) continue;
        if (e.axis) { if (A.lastClick) grow(A.lastClick); }
        else if (e.type === 'line') { grow(R.toS(M.pt(e.p1))); grow(R.toS(M.pt(e.p2))); }
        else {
          const o = R.toS(M.pt(e.c)), r = e.r * A.view.s;
          grow({ x: o.x - r, y: o.y - r });
          grow({ x: o.x + r, y: o.y + r });
        }
      } else {
        const rc = R.hits.dims.get(id);
        if (rc) { grow({ x: rc.x, y: rc.y }); grow({ x: rc.x + rc.w, y: rc.y + rc.h }); }
        else {
          const b = R.hits.badges.find((x) => x.cid === id);
          if (b) { grow({ x: b.x - 9, y: b.y - 9 }); grow({ x: b.x + 9, y: b.y + 9 }); }
        }
      }
    }
    // keep the icons of the selected shapes in the clear
    const joints = new Set(A.selJoints().map((c) => c.id));
    for (const q of R.hits.badges) {
      if (A.sel.has(q.host) || joints.has(q.cid)) { grow({ x: q.x - 9, y: q.y - 9 }); grow({ x: q.x + 9, y: q.y + 9 }); }
    }
    return isFinite(x0) ? { x0, y0, x1, y1 } : null;
  }

  UI.placeContext = function () {
    const el = $('ctx');
    if (!el || el.hidden) return;
    const A = App(), V = A.view, b = selBox();
    if (!b) { el.style.visibility = 'hidden'; return; }
    const w = el.offsetWidth, h = el.offsetHeight, gap = 14, pad = 8;
    const cx = (b.x0 + b.x1) / 2;
    // a dimension's editor goes on the far side of its label, away from the shape
    const s = A.selParts();
    let below = false;
    if (A.sel.size === 1 && s.K.length === 1 && s.K[0].type === 'dim') {
      const an = MG.Render.toS(A.M.dimAnchor(s.K[0]));
      below = (b.y0 + b.y1) / 2 >= an.y;
    }
    let top = below ? b.y1 + gap : b.y0 - gap - h;
    if (below && top + h > V.H - pad) top = b.y0 - gap - h;
    else if (!below && top < pad) top = b.y1 + gap;
    top = Math.max(pad, Math.min(V.H - h - pad, top));
    const left = Math.max(pad, Math.min(V.W - w - pad, cx - w / 2));
    // keep clear of the status chip in the corner
    const st = $('status');
    if (st && st.offsetWidth && left < st.offsetLeft + st.offsetWidth + 6 && left + w > st.offsetLeft - 6) {
      const sb = st.offsetTop + st.offsetHeight + 6;
      if (top < sb && top + h > st.offsetTop - 6) top = sb;
    }
    el.style.left = Math.round(left) + 'px';
    el.style.top = Math.round(top) + 'px';
    el.style.visibility = 'visible';
  };

  /* ---------- status, hint, rail, header ---------- */

  function renderStatus() {
    const A = App(), M = A.M, an = A.A, el = $('status');
    let cls, text, tip;
    if (M.isEmpty()) { cls = 'empty'; text = 'דף ריק'; tip = 'עוד לא שורטט כלום'; }
    else if (an.bad.size) { cls = 'bad'; text = 'יש סתירה'; tip = 'חלק מהאילוצים לא מתקיימים יחד'; }
    else if (an.dof === 0) { cls = 'full'; text = 'מוגדר במלואו'; tip = 'שום דבר כבר לא יכול לזוז'; }
    else { cls = 'free'; text = an.dof === 1 ? 'עוד דרגת חופש אחת' : `עוד ${an.dof} דרגות חופש`; tip = 'כל אילוץ או מידה מורידים דרגת חופש'; }
    setHTML(el, `${cls === 'full' ? I.svg('check') : '<i class="dot"></i>'}<span>${text}</span>`);
    el.className = 'status ' + cls;
    el.title = tip;
  }

  UI.setHint = function (text) {
    const el = $('hint');
    const t = el.querySelector('.txt');
    text = String(text || '').replace(/ · /g, '\u00a0· '); // a wrapped line never starts with the separator
    if (t.textContent !== text) t.textContent = text;
    const sides = $('sides');
    const on = App().toolId === 'regular';
    sides.hidden = !on;
    if (on) sides.querySelector('b').textContent = MG.Tools.tools.regular.n;
    el.hidden = !text && !on;
  };

  UI.stepSides = function (d) {
    const t = MG.Tools.tools.regular;
    t.n = Math.max(3, Math.min(12, t.n + d));
    App().refreshHint();
    renderInspector();
    App().render();
  };

  function renderRail() {
    const id = App().toolId;
    for (const b of document.querySelectorAll('#rail [data-tool]')) b.setAttribute('aria-pressed', String(b.dataset.tool === id));
  }

  function renderHeader() {
    const A = App();
    $('bUndo').disabled = !A.canUndo();
    $('bRedo').disabled = !A.canRedo();
  }

  /* ---------- challenge card ---------- */

  /** docked in the side panel when it is open beside the canvas, floating otherwise */
  function renderChallenge() {
    const A = App(), ch = A.challenge;
    const docked = document.body.classList.contains('insp-open') && wide();
    const el = docked ? $('insp-chal') : $('chal'), other = docked ? $('chal') : $('insp-chal');
    other.hidden = true;
    setHTML(other, '');
    document.body.classList.toggle('chal-float', !!ch && !docked);
    document.body.classList.toggle('chal-open', !!ch && !docked && !ch.collapsed);
    if (!ch) { el.hidden = true; setHTML(el, ''); return; }
    el.hidden = false;
    const d = ch.def, res = ch.results || [];
    const done = res.filter(Boolean).length, all = res.length > 0 && done === res.length;
    const dots = [1, 2, 3].map((i) => `<i class="${i <= d.level ? 'on' : ''}"></i>`).join('');
    let h = `<div class="ch-top">
      <button class="ch-toggle" data-ch-toggle aria-expanded="${!ch.collapsed}">${I.svg('trophy')}<span class="ch-name">${esc(d.title)}</span><span class="ch-count${all ? ' ok' : ''}">${done}/${d.goals.length}</span>${I.svg('chevDown', 'chev')}</button>
      <button class="ch-x" data-ch-exit aria-label="יציאה מהאתגר" title="יציאה מהאתגר">${I.svg('close')}</button></div>`;
    if (!ch.collapsed) {
      h += `<div class="ch-body">
        <p class="ch-meta"><span class="lvl" aria-label="רמה ${d.level}">${dots}</span>${esc(d.concept)}</p>
        <p class="ch-brief">${esc(d.brief)}</p>
        <ul class="goals">${d.goals.map((g, i) => `<li class="${res[i] ? 'ok' : ''}">${I.svg(res[i] ? 'check' : 'close', 'gi')}<span>${esc(g)}</span></li>`).join('')}</ul>
        ${ch.readout ? `<p class="readout">${esc(ch.readout)}</p>` : ''}
        ${all ? `<p class="ch-done">${I.svg('check')}<span>האתגר הושלם!</span></p>` : ''}
        <div class="ch-foot">
          <button class="btn sm" data-ch-hint aria-expanded="${!!ch.hint}">${I.svg('bulb')}<span>${ch.hint ? 'הסתרת הרמז' : 'רמז'}</span></button>
          ${all ? `<button class="btn sm primary" data-ch-next><span>לאתגר הבא</span>${I.svg('next')}</button>` : ''}
        </div>
        ${ch.hint ? `<p class="ch-hint">${esc(d.hint)}</p>` : ''}
      </div>`;
    }
    setHTML(el, h);
  }

  /* ---------- update ---------- */

  UI.update = function () {
    if (!App().A) return;
    renderRail();
    renderHeader();
    renderStatus();
    renderInspector();
    renderContext();
    renderChallenge();
    UI.placeContext();
  };

  /** cheap refresh while dragging */
  UI.live = function () {
    const A = App();
    const m = $('ip-meas');
    if (m && A.sel.size) setHTML(m, measHTML(measures(A.selParts())));
    const el = $('ctx');
    if (!el.hidden && !editing(el)) setHTML(el, ctxHTML() || el._html);
    renderChallenge();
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

  /* ---------- toasts ---------- */

  UI.toast = function (msg, kind) {
    const box = $('toasts');
    kind = kind || 'info';
    const last = box.lastElementChild;
    if (last && last._msg === msg) { clearTimeout(last._t); last._t = setTimeout(() => dismiss(last), life(msg)); return; }
    const t = document.createElement('div');
    t.className = 'toast ' + kind;
    t._msg = msg;
    t.innerHTML = I.svg(kind === 'ok' ? 'check' : kind === 'warn' ? 'info' : 'bulb') + '<span></span>';
    t.querySelector('span').textContent = msg;
    t.addEventListener('click', () => dismiss(t));
    box.appendChild(t);
    while (box.children.length > 3) box.firstElementChild.remove();
    t._t = setTimeout(() => dismiss(t), life(msg));
  };
  const life = (msg) => 2600 + msg.length * 45;
  function dismiss(t) {
    if (!t.isConnected || t.classList.contains('out')) return;
    t.classList.add('out');
    setTimeout(() => t.remove(), 260);
  }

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
  function openMenu(anchor, items, onPick) {
    const m = $('menu');
    if (!m.hidden && menuFor === anchor) { UI.closeMenu(); return; }
    m.innerHTML = items.map((it) => {
      if (it === '-') return '<hr>';
      const chk = it.check == null ? '' : `<span class="mchk" aria-hidden="true">${it.check ? I.svg('check') : ''}</span>`;
      return `<button role="${it.check == null ? 'menuitem' : 'menuitemcheckbox'}" data-mi="${it.id}" ${it.check == null ? '' : `aria-checked="${!!it.check}"`}>${chk}${it.icon ? I.svg(it.icon) : ''}<span>${it.label}</span>${it.kbd ? `<kbd>${it.kbd}</kbd>` : ''}</button>`;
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
    if (top + mh > window.innerHeight - 8) top = Math.max(8, r.top - mh - 6);
    m.style.left = Math.max(8, left) + 'px';
    m.style.top = top + 'px';
    if (menuFor) menuFor.setAttribute('aria-expanded', 'false');
    menuFor = anchor;
    anchor.setAttribute('aria-expanded', 'true');
    const first = m.querySelector('button');
    if (first) first.focus({ preventScroll: true });
  }

  function fileMenu(anchor) {
    const A = App();
    const items = [
      { id: 'new', label: 'דף חדש', icon: 'fileNew' },
      { id: 'open', label: 'פתיחת קובץ…', icon: 'open', kbd: 'Ctrl+O' },
    ];
    if (A.canSave()) items.push({ id: 'save', label: 'שמירה כקובץ', icon: 'save', kbd: 'Ctrl+S' }, { id: 'png', label: 'ייצוא כתמונה', icon: 'image' });
    items.push('-', { id: 'sample', label: 'שרטוט לדוגמה', icon: 'bulb' });
    if (A.traces.size) items.push({ id: 'traces', label: 'ניקוי העקבות', icon: 'trace' });
    openMenu(anchor, items, (id) => {
      if (id === 'new') A.newSketch();
      else if (id === 'open') UI.openFilePicker();
      else if (id === 'save') A.saveJSON();
      else if (id === 'png') A.exportPNG();
      else if (id === 'sample') A.loadSample();
      else if (id === 'traces') A.clearTraces();
    });
  }

  function viewMenu(anchor) {
    const A = App(), P = A.prefs;
    const items = () => [
      { id: 'grid', label: 'רשת', check: P.grid },
      { id: 'snap', label: 'הצמדה לרשת', check: P.snap },
      { id: 'relations', label: 'סימוני אילוצים', check: P.relations },
      { id: 'motion', label: 'חיצי תנועה', check: P.motion },
      '-',
      { id: 'fit', label: 'התאמה לחלון', icon: 'fit', kbd: 'F' },
    ];
    const pick = (id) => {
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
    };
    openMenu(anchor, items(), pick);
  }

  UI.openFilePicker = function () {
    const inp = $('fileIn');
    inp.value = '';
    inp.click();
  };

  /* ---------- dialogs ---------- */

  let lastFocus = null;
  UI.modalOpen = () => !$('modal').hidden;
  UI.closeModal = function () {
    const m = $('modal');
    if (m.hidden) return;
    m.hidden = true;
    $('sheet').innerHTML = '';
    if (lastFocus && lastFocus.isConnected) lastFocus.focus({ preventScroll: true });
    lastFocus = null;
  };

  UI.openModal = function (kind) {
    const m = $('modal'), sheet = $('sheet');
    const html = { welcome: welcomeHTML, help: helpHTML, challenges: challengesHTML, done: doneHTML }[kind];
    if (!html) return;
    const body = html();
    if (!body) return;
    UI.closeMenu();
    if (m.hidden) lastFocus = document.activeElement;
    sheet.className = 'sheet ' + kind;
    sheet.innerHTML = `<button class="sheet-x" data-close aria-label="סגירה">${I.svg('close')}</button>` + body;
    m.hidden = false;
    sheet.scrollTop = 0;
    const first = sheet.querySelector('.primary') || sheet.querySelector('button:not(.sheet-x)') || sheet.querySelector('button');
    if (first) first.focus({ preventScroll: true });
  };

  function welcomeHTML() {
    return `<div class="wel-hero">${LOGO}<div><h1 id="dlgT">מחוגה</h1><p class="lead">סקיצות גאומטריות חכמות: משרטטים ביד חופשית, קובעים אילוצים ומידות, וגוררים כדי לגלות מה נשאר קבוע.</p></div></div>
      <div class="steps">
        <div>${I.svg('polygon')}<b>משרטטים</b><span>קטעים, מצולעים ומעגלים, בלי לדייק.</span></div>
        <div>${I.svg('perpendicular')}<b>מגדירים</b><span>לוחצים על קו כדי לקבוע אורך, או על כמה צורות כדי לקשר ביניהן: מקביל, שווה, משיק.</span></div>
        <div>${I.svg('select')}<b>חוקרים</b><span>גוררים נקודה כחולה ורואים מה משתנה ומה לא.</span></div>
      </div>
      <p class="swatches"><span><i class="sw free"></i>כחול: עוד יכול לזוז</span><span><i class="sw def"></i>שחור: נקבע לגמרי</span><span><i class="sw sel"></i>אדום: מסומן</span></p>
      <p class="muted">על המסך מחכה שרטוט לדוגמה: משולש ובתוכו מעגל חסום. נסו לגרור את הקודקוד הכחול.</p>
      <div class="dlg-acts"><button class="btn primary" data-close>להתחיל לשרטט</button><button class="btn" data-open="challenges">${I.svg('trophy')}<span>לאתגרים</span></button></div>`;
  }

  function helpHTML() {
    const tools = TOOLS.map((t) => `<li>${I.svg(t.id)}<div><b>${t.name}</b> <kbd>${t.key}</kbd><span>${t.desc}</span></div></li>`).join('');
    const rels = HELP_RELS.map(([ic, n, d]) => `<li>${I.svg(ic)}<div><b>${n}</b><span>${d}</span></div></li>`).join('');
    return `<h1 id="dlgT">איך עובדים עם מחוגה</h1>
      <p class="lead">משרטטים בערך, ואז מדייקים: כל אילוץ ומידה קובעים משהו בצורה. כשהכול נקבע, השרטוט הופך משחור־כחול לשחור, והוא "מוגדר במלואו".</p>
      <div class="help-grid">
        <section><h2>כלים</h2><ul class="hl">${tools}</ul></section>
        <section><h2>אילוצים</h2><ul class="hl">${rels}</ul>
          <h2>צבעים</h2><ul class="legend">
            <li><i class="sw free"></i>כחול: עוד יכול לזוז</li>
            <li><i class="sw def"></i>שחור: נקבע לגמרי</li>
            <li><i class="sw sel"></i>אדום: מסומן</li>
            <li><i class="sw bad"></i>כתום: אילוצים שסותרים זה את זה</li>
            <li><i class="sw dash"></i>מקווקו: קו עזר</li>
            <li><b class="ltr">(42)</b>&nbsp;מספר בסוגריים: מדידה בלבד</li>
          </ul></section>
      </div>
      <section><h2>שליטה</h2><ul class="keys">
        <li><kbd>גלגלת</kbd> זום · <kbd>כפתור ימני</kbd> או <kbd>רווח</kbd> + גרירה: הזזת התצוגה</li>
        <li>בטלפון ובטאבלט: שתי אצבעות לזום ולהזזה</li>
        <li>לחיצה על קו או מעגל פותחת לידו שדה לקביעת האורך או הרדיוס; במחשב אפשר פשוט להקליד את המספר</li>
        <li>בחירת כמה צורות: לוחצים עליהן זו אחר זו, או גוררים מסגרת על שטח ריק · <kbd>Ctrl+A</kbd> בוחר הכול</li>
        <li><kbd>לחיצה כפולה</kbd> על קטע בוחרת את כל הצורה; על מידה פותחת עריכה</li>
        <li><kbd>Esc</kbd> ביטול וניקוי הבחירה · <kbd>Delete</kbd> מחיקה · <kbd>Ctrl+Z</kbd> / <kbd>Ctrl+Y</kbd> ביטול וביצוע חוזר</li>
        <li><kbd>H</kbd> אופקי · <kbd>V</kbd> אנכי · <kbd>E</kbd> שווים · <kbd>F</kbd> התאמה לחלון</li>
      </ul></section>
      <div class="dlg-acts"><button class="btn primary" data-close>הבנתי</button><button class="btn" data-open="welcome">מסך הפתיחה</button></div>`;
  }

  function challengesHTML() {
    const A = App(), list = MG.Challenges.list;
    const done = list.filter((c) => A.progress[c.id]).length;
    const cards = list.map((c) => {
      const dots = [1, 2, 3].map((i) => `<i class="${i <= c.level ? 'on' : ''}"></i>`).join('');
      const ok = !!A.progress[c.id];
      const cur = A.challenge && A.challenge.id === c.id;
      return `<button class="card lv${c.level}${ok ? ' ok' : ''}${cur ? ' cur' : ''}" data-ch="${c.id}">
        <span class="lvl" aria-label="רמה ${c.level}">${dots}</span>
        <b>${esc(c.title)}</b><span class="concept">${esc(c.concept)}</span>
        ${ok ? `<span class="okmark">${I.svg('check')}הושלם</span>` : ''}</button>`;
    }).join('');
    return `<h1 id="dlgT">אתגרים</h1>
      <p class="lead">שמונה משימות קצרות. בכל אחת יש רשימת מטרות שמסתמנות בזמן אמת, רמז, ותובנה גאומטרית בסוף.</p>
      <p class="progress"><span class="bar"><i style="width:${(done / list.length) * 100}%"></i></span>${done} מתוך ${list.length} הושלמו</p>
      <div class="cards">${cards}</div>
      ${A.challenge ? `<div class="dlg-acts"><button class="btn" data-free>${I.svg('close')}<span>יציאה לשרטוט חופשי</span></button></div>` : ''}`;
  }

  function doneHTML() {
    const ch = App().challenge;
    if (!ch) return '';
    const list = MG.Challenges.list;
    const all = list.every((c) => App().progress[c.id]);
    return `<div class="done-mark" aria-hidden="true"><svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="28"/><path d="M19 33.5l9 9 18-20"/></svg></div>
      <h1 id="dlgT">כל הכבוד!</h1>
      <p class="kicker">${esc(ch.def.title)} · ${esc(ch.def.concept)}</p>
      <p class="insight">${esc(ch.def.insight)}</p>
      ${all ? '<p class="muted">השלמתם את כל האתגרים. עכשיו תורכם להמציא אחד.</p>' : ''}
      <div class="dlg-acts"><button class="btn primary" data-next><span>לאתגר הבא</span>${I.svg('next')}</button><button class="btn" data-close>להישאר כאן</button></div>`;
  }

  /* ---------- inspector toggle ---------- */

  const wide = () => window.matchMedia('(min-width: 1000px)').matches;
  /** a phone or tablet without a mouse */
  function touchFirst() {
    const A = App();
    if (A.lastPointerType) return A.lastPointerType === 'touch';
    return !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
  }
  function setInspector(open) {
    document.body.classList.toggle('insp-open', open);
    document.body.classList.toggle('insp-closed', !open);
    $('bPanel').setAttribute('aria-pressed', String(open));
    if (App().A) renderChallenge();
  }

  /* ---------- dimension input ---------- */

  function applyDimInput(inp) {
    const A = App(), c = A.M.con(inp.dataset.cid);
    if (!c || inp.readOnly) return;
    const v = parseExpr(inp.value);
    if (v == null) {
      A.toast('לא הצלחתי לקרוא את המספר', 'warn');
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
      if (text) A.toast('לא הצלחתי לקרוא את המספר', 'warn');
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

  /** typing a number while a line or circle is selected goes straight into its size field */
  UI.focusSize = function () {
    const ctx = $('ctx'), inp = $('sizeIn');
    if (!inp || ctx.hidden) return false;
    if (inp.readOnly) { sizeLockedNote(inp); return true; }
    inp.focus({ preventScroll: true });
    inp.select();
    return true;
  };

  function sizeLockedNote(inp) {
    App().toast(`ה${inp.labels && inp.labels[0] ? inp.labels[0].textContent : 'אורך'} כבר נקבע על ידי האילוצים והמידות האחרות. כדי לשנות אותו, שנו אחד מהם`, 'info');
  }

  /* ---------- shared click handling for panels ---------- */

  function onPanelClick(e) {
    const A = App();
    const locked = e.target.closest('.size-in[readonly]');
    if (locked) { sizeLockedNote(locked); return; }
    const t = e.target.closest('button');
    if (!t || t.disabled) return;
    const d = t.dataset;
    if (d.rel) A.applyRelation(d.rel);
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
    } else if (d.sides) UI.stepSides(+d.sides);
    else if (d.open) UI.openModal(d.open);
  }

  /* ---------- init ---------- */

  UI.init = function () {
    for (const el of document.querySelectorAll('[data-ic]')) el.outerHTML = I.svg(el.dataset.ic);
    const logo = $('logoSlot');
    if (logo) logo.outerHTML = LOGO;

    $('rail').addEventListener('click', (e) => {
      const b = e.target.closest('[data-tool]');
      if (b) App().setTool(b.dataset.tool);
    });

    $('bFile').addEventListener('click', (e) => fileMenu(e.currentTarget));
    $('bUndo').addEventListener('click', () => App().undo());
    $('bRedo').addEventListener('click', () => App().redo());
    $('bChal').addEventListener('click', () => UI.openModal('challenges'));
    $('bHelp').addEventListener('click', () => UI.openModal('help'));
    $('bPanel').addEventListener('click', () => setInspector(!document.body.classList.contains('insp-open')));
    $('bInspClose').addEventListener('click', () => setInspector(false));
    setInspector(wide());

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
    $('hint').addEventListener('click', onPanelClick);
    const body = $('insp-body');
    body.addEventListener('mouseover', (e) => {
      const li = e.target.closest('[data-k]');
      App().setHover(li ? li.dataset.k : null);
    });
    body.addEventListener('mouseleave', () => App().setHover(null));

    const onChal = (e) => {
      const A = App(), ch = A.challenge, b = e.target.closest('button');
      if (!b || !ch) return;
      if ('chToggle' in b.dataset) ch.collapsed = !ch.collapsed;
      else if ('chExit' in b.dataset) { A.exitChallenge(); return; }
      else if ('chHint' in b.dataset) ch.hint = !ch.hint;
      else if ('chNext' in b.dataset) { A.startChallenge(A.nextChallenge()); return; }
      A.save();
      renderChallenge();
    };
    $('chal').addEventListener('click', onChal);
    $('insp-chal').addEventListener('click', onChal);
    const mqWide = window.matchMedia('(min-width: 1000px)');
    const onWide = () => { setInspector(mqWide.matches); };
    if (mqWide.addEventListener) mqWide.addEventListener('change', onWide);

    $('modal').addEventListener('click', (e) => {
      const A = App();
      if (e.target === e.currentTarget) { UI.closeModal(); return; }
      const b = e.target.closest('button');
      if (!b) return;
      const d = b.dataset;
      if ('close' in d) UI.closeModal();
      else if (d.open) UI.openModal(d.open);
      else if (d.ch) { UI.closeModal(); A.startChallenge(d.ch); }
      else if ('next' in d) { UI.closeModal(); A.startChallenge(A.nextChallenge()); }
      else if ('free' in d) { UI.closeModal(); A.exitChallenge(); }
    });

    document.addEventListener('pointerdown', (e) => {
      const m = $('menu');
      if (!m.hidden && !m.contains(e.target) && !(menuFor && menuFor.contains(e.target))) UI.closeMenu();
    }, true);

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

    if (!wide() && window.matchMedia('(max-width: 640px)').matches) {
      // small screens start with the challenge card folded
      UI._narrow = true;
    }
  };

  MG.UI = UI;
})();
