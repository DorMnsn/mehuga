/* מחוגה — the pages around the drawing: home, questions by grade, the map of challenges, the box of wonders and the album */
(function () {
  'use strict';
  const MG = (globalThis.MG = globalThis.MG || {});
  const G = MG.G, I = MG.Icons, S = MG.Solver, R = MG.Render, esc = MG.UI.esc;
  const App = () => MG.App;
  const $ = (id) => document.getElementById(id);
  const calm = () => MG.Fx.calm();
  const box = () => $('pages');
  let now = null;       // the page that is open: {name, page}
  let live = [];        // canvases that move while their page is open: {cv, step(dt), paint(), seen}
  let raf = 0, last = 0, watcher = null;

  /* ---------- pictures ---------- */

  /** the drawing of a card, in a canvas */
  function picture(cv, def, k) {
    const M = new MG.Sketch();
    def.build(M);
    S.solve(M, { maxIter: 60 });
    M.colorNew(R.ORDER);
    cv._draw = () => R.paint(cv, sc);
    const sc = R.scene(M, def.view, { k: k || 0.8, A: S.analyze(M) });
    cv._draw();
  }

  /** the figure of a question of this topic, as large as it can be */
  function figure(cv, topic) {
    const M = new MG.Sketch(), q = MG.Lessons.make(topic, topic.pic || 0, 3), ids = q.draw(M);
    M.colorNew(R.ORDER);
    const sc = R.scene(M, [0, 0, 0], { A: S.analyze(M), lesson: { ids, done: false }, props: q.props ? q.props(ids) : null }), V = sc.view;
    let size = '';
    cv._draw = () => {
      R.measure(cv, sc);
      if (V.W && size !== V.W + '/' + V.H) {
        size = V.W + '/' + V.H;
        const k = (sc.k = Math.max(0.52, Math.min(0.72, V.W / 330))), [cx, cy, s] = q.fit(M, ids, V.W / k - 34, V.H / k - 26);
        Object.assign(V, { cx, cy, s: s * k });
      }
      R.paint(cv, sc);
    };
    cv._draw();
  }

  /** a wonder that has already drawn something when it is first seen */
  function wonder(cv, def) {
    const M = new MG.Sketch(), w = MG.Wonders.open(def, M);
    S.solve(M, { maxIter: 60 });
    M.colorNew(R.ORDER);
    const sc = R.scene(M, def.view, { k: 0.62, trail: 1500, mirror: def.mirrorOf ? def.mirrorOf(w.st) : def.mirror || 0, props: def.props ? def.props(w.ids) : null, clampZoom: App().clampZoom });
    R.measure(cv, sc);
    sc.travel = new Map();
    const mo = new MG.Motion(sc, { drive: w.drive, amp: def.amp });
    const step = (dt) => { const n = Math.max(1, Math.round(dt * 60)); for (let i = 0; i < n; i++) mo.step(dt / n); };
    return { cv, step, paint: () => R.paint(cv, sc), start: () => { R.measure(cv, sc); step(def.warm || 5); } };
  }

  /* ---------- things that move ---------- */

  function add(item) {
    live.push(item);
    if (watcher) watcher.observe(item.cv);
    else item.seen = true;
    wake();
  }
  function wake() { if (!raf && now && live.length) { last = 0; raf = requestAnimationFrame(frame); } }
  function frame(t) {
    raf = 0;
    if (!now || !live.length) return;
    const dt = Math.min(0.05, last ? (t - last) / 1000 : 1 / 60);
    last = t;
    let more = false;
    for (const x of live) {
      if (!x.seen) continue;
      if (x.start) { x.start(); x.start = null; }
      else if (calm()) { if (!x.still) continue; }
      if (!calm() || x.still) x.step(dt);
      x.paint();
      more = more || !calm() || !!x.busy;
    }
    if (more && !document.hidden) raf = requestAnimationFrame(frame);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });

  /* ---------- home ---------- */

  /** חוגי draws the six-petal flower, and then a circle wherever the paper is touched */
  function paper(cv) {
    const C = R.C, U = 100; // units from the middle of the paper to its edge
    const RAD = 27, spots = [[0, 0], ...[90, 30, -30, -90, -150, 150].map((d) => [RAD * Math.cos(d * G.DEG), RAD * Math.sin(d * G.DEG)])];
    const START = { x: 0, y: -4 };
    let circles = [], petals = 0, todo = spots.map(([x, y]) => ({ x: START.x + x, y: START.y + y, r: RAD })), act = null, ctx = null, W = 0, H = 0, t = 0;
    let me = { x: START.x - 62, y: START.y - 38, r: 15, a: 0 }, look = { x: 0, y: 0 }, blink = 3;
    const toS = (p) => ({ x: W / 2 + (p.x / U) * (Math.min(W, H) / 2), y: H / 2 - (p.y / U) * (Math.min(W, H) / 2) });
    const ease = (u) => (u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u));

    function next() {
      const c = todo.shift();
      if (!c) return null;
      return { c, from: Object.assign({}, me), t: 0, hop: 0.42, draw: c.r / 27 * 0.75 + 0.25, a0: -2.5 };
    }
    function step(dt) {
      t += dt;
      blink -= dt;
      if (blink < -0.16) blink = 1.6 + Math.random() * 3.5;
      if (!act) act = next();
      if (act) {
        act.t += dt;
        const { c, from, hop, draw } = act, u = Math.min(1, act.t / hop), k = ease(u);
        if (u < 1) {
          me = { x: from.x + (c.x - from.x) * k, y: from.y + (c.y - from.y) * k, r: from.r + (c.r - from.r) * k, a: from.a + G.wrapPi(act.a0 - from.a) * k, up: Math.sin(Math.PI * u) };
        } else {
          const v = Math.min(1, (act.t - hop) / draw);
          if (!act.on) { act.on = true; circles.push(act.line = { x: c.x, y: c.y, r: c.r, a0: act.a0, sweep: 0, col: c.col, at: t }); }
          act.line.sweep = ease(v) * G.TAU;
          me = { x: c.x, y: c.y, r: c.r, a: act.a0 + act.line.sweep, up: 0 };
          if (v === 1) { act.line.done = t; if (circles.length > 24) circles.shift(); act = null; }
        }
      } else if (circles.length >= 7 && petals < 6) petals = Math.min(6, petals + dt * 5);
    }
    function paint() {
      const d = Math.min(window.devicePixelRatio || 1, 2);
      W = cv.clientWidth;
      H = cv.clientHeight;
      if (!W || !H) return;
      if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); }
      ctx = cv.getContext('2d');
      ctx.setTransform(d, 0, 0, d, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const s = Math.min(W, H) / 2 / U;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.save();
      ctx.globalCompositeOperation = C.blend;
      // the petals fill one after the other
      const o = toS(START), r = RAD * s;
      for (let i = 0; i < Math.ceil(petals); i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 3;
        ctx.globalAlpha = Math.min(1, petals - i);
        ctx.fillStyle = C.fill[[2, 1, 0, 6, 5, 4][i]];
        ctx.beginPath();
        ctx.moveTo(o.x, o.y);
        ctx.arc(o.x + r * Math.cos(a - Math.PI / 3), o.y + r * Math.sin(a - Math.PI / 3), r, a + (2 * Math.PI) / 3, a + Math.PI / 3, true);
        ctx.arc(o.x + r * Math.cos(a + Math.PI / 3), o.y + r * Math.sin(a + Math.PI / 3), r, a - Math.PI / 3, a - (2 * Math.PI) / 3, true);
        ctx.fill();
      }
      for (const c of circles) {
        if (c.col == null || !c.done) continue;
        ctx.globalAlpha = Math.min(1, (t - c.done) * 4) * 0.8;
        ctx.fillStyle = C.fill[c.col];
        const q = toS(c);
        ctx.beginPath();
        ctx.arc(q.x, q.y, c.r * s, 0, G.TAU);
        ctx.fill();
      }
      ctx.restore();
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = Math.max(2, 1.25 * s);
      for (const c of circles) {
        const q = toS(c);
        ctx.beginPath();
        ctx.arc(q.x, q.y, c.r * s, -c.a0, -(c.a0 + c.sweep), true);
        ctx.stroke();
      }
      // the needle stands in the middle and the pencil on the rim; the head is above them
      const n = toS(me), p = toS({ x: me.x + me.r * Math.cos(me.a), y: me.y + me.r * Math.sin(me.a) }), lift = (me.up || 0) * 26 * s;
      const hr = 13.5 * s, mid = { x: n.x * 0.62 + p.x * 0.38, y: n.y * 0.62 + p.y * 0.38 };
      const happy = !act && petals >= 6, bob = happy && !calm() ? Math.sin(t * 2.4) * 1.1 * s : 0;
      MG.Hugi.draw(ctx, {
        hx: mid.x, hy: mid.y - 40 * s - lift + bob, r: hr, n: { x: n.x, y: n.y - lift }, p: { x: p.x, y: p.y - lift },
        mood: happy ? 'happy' : act && act.on ? 'smile' : 'oh', look: act ? G.mul(G.norm(G.sub(p, n)), 0.9) : look, blink: blink < 0 && !calm() ? 1 : 0, hat: App().hat, leg: C.ink,
      });
    }
    cv.addEventListener('pointerdown', (e) => {
      const b = cv.getBoundingClientRect(), k = U / (Math.min(b.width, b.height) / 2);
      const q = { x: (e.clientX - b.left - b.width / 2) * k, y: -(e.clientY - b.top - b.height / 2) * k };
      if (Math.hypot(q.x, q.y) > 88 || todo.length > 12) return;
      const free = circles.filter((c) => c.col != null).length, z = { x: q.x, y: q.y, r: [RAD, RAD, 18, 13][free % 4], col: R.ORDER[free % R.ORDER.length] };
      todo.push(z);
      MG.Sound.play('place', 2 + (free % 8));
      item.busy = true;
      if (calm()) { step(3); while (act || todo.length) step(0.5); paint(); }
      wake();
    });
    cv.addEventListener('pointermove', (e) => {
      const b = cv.getBoundingClientRect(), d = { x: e.clientX - b.left - b.width / 2, y: e.clientY - b.top - b.height / 2 }, l = Math.hypot(d.x, d.y) || 1;
      look = { x: d.x / Math.max(l, 60), y: d.y / Math.max(l, 60) };
    });
    const item = { cv, step, paint, start: () => { if (calm()) for (let i = 0; i < 400; i++) step(0.05); } };
    return item;
  }

  const count = () => MG.Challenges.list.filter((c) => App().progress[c.id]).length;
  const cardsFound = () => MG.Cards.list.filter((c) => App().album[c.id]).length;

  const home = {
    html() {
      const A = App(), n = count(), all = MG.Challenges.list.length, next = A.findChallenge(A.nextChallenge()), found = cardsFound();
      const main = !n ? 'מתחילים במסע' : n === all ? 'לשחק שוב' : 'ממשיכים במסע';
      return `<div class="home">
        <section class="poster">
          <h1>מחוגה</h1>
          <p class="line">מציירים צורות, גוררים אותן ומגלים מה נשאר קבוע.</p>
          <button class="btn big" data-ch="${next.id}">${I.svg('play')}<span><b>${main}</b><small>${esc(next.title)}</small></span></button>
        </section>
        <div class="paper"><canvas id="homeCv" role="img" aria-label="חוגי, מחוגה אדומה עם פנים, מצייר פרח. לחיצה על הדף מציירת עוד עיגול"></canvas></div>
        <nav class="classes" aria-label="שאלות ומשימות לפי כיתה"><b>שאלות ומשימות לפי כיתה</b>${MG.Lessons.GRADES.map((g) => `<button data-grade="${g.id}">כיתה ${g.name}</button>`).join('')}</nav>
        <nav class="doors" aria-label="לאן הולכים">
          <button class="door d-map" data-page="map"><span class="d-pic">${road()}</span><span class="d-txt"><b>מסע האתגרים</b><small>${n} מתוך ${all} כוכבים</small></span></button>
          <button class="door d-free" data-free><span class="d-pic"><canvas id="freeCv"></canvas></span><span class="d-txt"><b>ציור חופשי</b><small>דף, צבעים ורעיונות</small></span></button>
          <button class="door d-won" data-page="wonders"><span class="d-pic"><canvas id="wonCv"></canvas></span><span class="d-txt"><b>תיבת הפלאות</b><small>${MG.Wonders.list.length} מכונות שמציירות</small></span></button>
          <button class="door d-alb" data-page="album"><span class="d-pic"><canvas id="albCv"></canvas></span><span class="d-txt"><b>אלבום הגילויים</b><small>${found} מתוך ${MG.Cards.list.length} קלפים</small></span></button>
        </nav>
        <p class="foot"><button class="btn plain sm" data-open="teachers">${I.svg('board')}<span>למורים</span></button><button class="btn plain sm" data-open="help">${I.svg('help')}<span>איך משחקים</span></button></p>
      </div>`;
    },
    ready() {
      const A = App();
      add(paper($('homeCv')));
      add(wonder($('wonCv'), MG.Wonders.list[0]));
      // the album shows the last card that was found, or a first one to look for
      const cards = MG.Cards.list, c = [...cards].reverse().find((x) => A.album[x.id]) || cards.find((x) => x.id === 'medians');
      picture($('albCv'), c, 0.55);
      const cv = $('freeCv'), M = new MG.Sketch();
      const f = A.isFree() ? { sketch: A.M.toJSON(), mirror: A.mirror } : A.free || {};
      if (f.sketch) M.load(f.sketch); else A.sample(M);
      if (M.isEmpty()) { cv.outerHTML = I.svg('pencil'); return; }
      const sc = R.scene(M, [0, 0, 100], { k: 0.55, mirror: f.mirror || 0 });
      cv._draw = () => { R.fitScene(cv, sc, 14); R.paint(cv, sc); };
      cv._draw();
    },
  };

  /** a small picture of the winding road */
  function road() {
    return `<svg viewBox="0 0 120 72" aria-hidden="true"><path class="r-line" d="M8 58C24 58 24 20 42 20S62 54 80 54 96 24 112 18"/><g class="r-dots"><circle cx="12" cy="57" r="7"/><circle cx="42" cy="20" r="7"/><circle cx="80" cy="54" r="7"/></g><path class="r-star" transform="translate(94 2) scale(1.150)" d="${I.paths.star}"/></svg>`;
  }

  /* ---------- the map ---------- */

  const map = {
    title: 'מסע האתגרים',
    html() {
      const A = App(), list = MG.Challenges.list, next = A.nextChallenge(), n = count();
      const cur = A.challenge ? A.challenge.id : null;
      const worlds = MG.Challenges.WORLDS.map((w) => {
        const mine = list.filter((c) => c.world === w.id), done = mine.filter((c) => A.progress[c.id]).length, won = done === mine.length;
        const stops = mine.map((c) => {
          const ok = !!A.progress[c.id], here = c.id === next && n < list.length;
          return `<li class="stop"><button class="node${ok ? ' ok' : ''}${here ? ' next' : ''}${cur === c.id ? ' cur' : ''}" data-ch="${c.id}" aria-label="${esc(c.title)}${ok ? ', הושלם' : ''}">
            <span class="disc">${I.svg(c.icon)}${ok ? `<svg class="got" viewBox="0 0 24 24" aria-hidden="true"><path d="${I.paths.star}"/></svg>` : ''}</span>${here ? '<canvas class="me"></canvas>' : ''}<b>${esc(c.title)}</b></button></li>`;
        }).join('');
        return `<section class="world" data-world="${w.id}"><header><h2>${esc(w.name)}</h2><p>${esc(w.about)}</p><span class="w-count">${I.svg('star')}${done}/${mine.length}</span></header>
          <div class="way"><svg class="road" aria-hidden="true"><path/></svg><ol>${stops}<li class="stop"><button class="hatbox${won ? ' won' : ''}" data-hat="${w.hat}" ${won ? '' : 'disabled'} aria-label="${won ? 'הכובע של ' + esc(w.name) : 'פרס למי שמסיים את כל ששת האתגרים'}" title="${won ? 'לחיצה מחליפה את הכובע של חוגי' : 'הפרס מחכה בסוף הדרך'}"><span class="disc"><canvas></canvas></span><b>${won ? 'הכובע שזכיתם בו' : 'פרס בסוף הדרך'}</b></button></li></ol></div></section>`;
      }).join('');
      return head(this.title, `${I.svg('star')}<b>${n}</b> מתוך ${list.length}`) + `<div class="map">${worlds}</div>`;
    },
    ready(el) {
      const me = el.querySelector('.me');
      if (me) new MG.Hugi.View(me, { mood: 'happy', hat: App().hat }).hop();
      for (const b of el.querySelectorAll('.hatbox')) {
        const cv = b.querySelector('canvas');
        cv._draw = () => {
          const d = 2, w = cv.clientWidth, c = cv.getContext('2d');
          if (!w) return;
          cv.width = cv.height = w * d;
          c.setTransform(d, 0, 0, d, 0, 0);
          MG.Hugi.hat(c, b.dataset.hat, w / 2, w * 0.98, w * 0.42);
        };
        cv._draw();
      }
      this.layout(el);
      const at = el.querySelector('.node.next');
      if (at) requestAnimationFrame(() => { if (at.isConnected) at.closest('.world').scrollIntoView({ block: 'center' }); });
    },
    /** the road goes through the middle of every stop */
    layout(el) {
      for (const way of el.querySelectorAll('.way')) {
        const o = way.getBoundingClientRect(), svg = way.querySelector('.road');
        const pts = [...way.querySelectorAll('.disc')].map((x) => { const r = x.getBoundingClientRect(); return { x: r.left + r.width / 2 - o.left, y: r.top + r.height / 2 - o.top }; });
        svg.setAttribute('viewBox', `0 0 ${o.width} ${o.height}`);
        svg.querySelector('path').setAttribute('d', pts.map((p, i) => {
          if (!i) return `M${p.x} ${p.y}`;
          const q = pts[i - 1], x = (p.x + q.x) / 2, y = (p.y + q.y) / 2, side = q.x < o.width / 2 ? -104 : 104;
          return Math.abs(p.x - q.x) < 20 ? `C${q.x + side} ${q.y + 10} ${p.x + side} ${p.y - 10} ${p.x} ${p.y}` // a turn goes around the name of the stop
            : Math.abs(p.x - q.x) > Math.abs(p.y - q.y) ? `C${x} ${q.y} ${x} ${p.y} ${p.x} ${p.y}` : `C${q.x} ${y} ${p.x} ${y} ${p.x} ${p.y}`;
        }).join(''));
      }
    },
  };

  /* ---------- questions and tasks by grade ---------- */

  const learn = {
    title: 'שאלות ומשימות',
    html(id) {
      const A = App(), L = MG.Lessons, g = [id, A.learn.grade].map((x) => L.GRADES.find((y) => y.id === x)).find(Boolean) || L.GRADES[0], list = L.of(g.id);
      A.learn.grade = g.id;
      A.saveLearn();
      const n = (t) => Object.keys(A.answered(t.id)).length, sum = (f) => list.reduce((k, t) => k + f(t), 0);
      return head(this.title, `${I.svg('star')}<b>${sum(n)}</b> מתוך ${sum((t) => t.items.length)}`) + `
        <div class="grades" role="group" aria-label="כיתה">${L.GRADES.map((x) => `<button data-grade="${x.id}" data-world="g${x.id}" aria-pressed="${x === g}">כיתה ${x.name}</button>`).join('')}</div>
        <p class="lead">${esc(g.about)}. ${g.id === '10' ? 'לפי תוכנית הלימודים ל־4 ול־5 יחידות.' : 'סדר הנושאים והחודשים הם לפי פריסת ההוראה של משרד החינוך לשנת תשפ״ז.'}</p>
        <div class="tiles topics" data-world="g${g.id}">${list.map((t) => `<button class="tile" data-topic="${t.id}"><span class="pic"><canvas></canvas></span><b>${esc(t.title)}</b><span>${esc(t.about)}</span>
          <span class="t-foot"><i>${esc(t.when)}</i><span class="${n(t) === t.items.length ? 'ok' : ''}">${I.svg('star')}${n(t)}/${t.items.length}</span></span></button>`).join('')}</div>`;
    },
    ready(el) { for (const b of el.querySelectorAll('.tile')) figure(b.querySelector('canvas'), MG.Lessons.topic(b.dataset.topic)); },
  };

  /* ---------- the box of wonders ---------- */

  const wonders = {
    title: 'תיבת הפלאות',
    html() {
      return head(this.title, '') + `<p class="lead">כל מכונה כאן היא ציור רגיל עם כמה חוקים. בחרו אחת, הסתכלו איך היא מציירת, ואז שנו אותה.</p>
        <div class="tiles">${MG.Wonders.list.map((w) => `<button class="tile" data-wonder="${w.id}"><span class="pic"><canvas></canvas></span><b>${esc(w.title)}</b><span>${esc(w.text)}</span></button>`).join('')}</div>`;
    },
    ready(el) { el.querySelectorAll('.tile').forEach((b, i) => add(wonder(b.querySelector('canvas'), MG.Wonders.list[i]))); },
  };

  /* ---------- the album ---------- */

  const album = {
    title: 'אלבום הגילויים',
    html() {
      const A = App(), list = MG.Cards.list, n = cardsFound();
      return head(this.title, `${I.svg('album')}<b>${n}</b> מתוך ${list.length}`) + `<p class="lead">כל קלף הוא משפט אמיתי בגאומטריה. קלף נפתח ברגע שבונים את הצורה שלו בציור החופשי, או פותרים את האתגר שלו.</p>
        <div class="tiles cards">${list.map((c) => (A.album[c.id]
          ? `<button class="tile" data-card="${c.id}"><span class="pic"><canvas></canvas></span><b>${esc(c.title)}</b><span>${esc(c.text)}</span></button>`
          : `<button class="tile shut" data-seek="${c.id}"><span class="pic"><canvas></canvas><i>?</i></span><span>${esc(c.hint)}</span></button>`)).join('')}</div>`;
    },
    ready(el) { for (const b of el.querySelectorAll('.tile')) picture(b.querySelector('canvas'), MG.Cards.get(b.dataset.card || b.dataset.seek), 0.62); },
  };

  function head(title, right) {
    return `<header class="pg-top"><button class="btn sm" data-page="home">${I.svg('home')}<span>הביתה</span></button><h1>${title}</h1>${right ? `<p class="tally">${right}</p>` : ''}
      <button class="btn sm primary" data-close>${I.svg('pencil')}<span>${App().isFree() ? 'לציור' : App().challenge ? 'לאתגר' : App().lesson ? 'לשאלה' : 'למכונה'}</span></button></header>`;
  }

  /* ---------- open and close ---------- */

  const PAGES = { home, learn, map, wonders, album };

  /** arg: what the page opens with, such as a grade */
  function open(name, arg) {
    const page = PAGES[name], el = box();
    if (!page) return;
    MG.UI.closeMenu();
    MG.UI.closeModal();
    if (!now) App().stopPlay();
    stop();
    now = { name, page };
    el.className = 'pages p-' + name;
    el.innerHTML = page.html(arg);
    el.hidden = false;
    el.scrollTop = 0;
    $('app').inert = true;
    if (window.IntersectionObserver) {
      watcher = new IntersectionObserver((list) => {
        for (const e of list) { const x = live.find((v) => v.cv === e.target); if (x) x.seen = e.isIntersecting; }
        wake();
      }, { root: el, rootMargin: '60px' });
    }
    page.ready(el);
    const first = el.querySelector('.btn.big, .node.next, .pg-top [data-close]');
    if (first) first.focus({ preventScroll: true });
  }

  function stop() {
    live = [];
    if (watcher) { watcher.disconnect(); watcher = null; }
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
  }

  function close() {
    if (!now) return;
    stop();
    now = null;
    box().hidden = true;
    box().innerHTML = '';
    $('app').inert = false;
    R.resize();
    App().render();
  }

  /** the colours or the fonts have changed */
  function repaint() {
    if (!now) return;
    for (const cv of box().querySelectorAll('canvas')) if (cv._draw) cv._draw();
    if (now.page.layout) now.page.layout(box());
    for (const x of live) if (x.seen && !x.start) x.paint();
  }

  /** a locked card shows the way to it */
  function seek(id) {
    const c = MG.Cards.get(id), A = App();
    close();
    if (c.from) { A.startChallenge(c.from); return; }
    A.openFree();
    A.toast('מחפשים גילוי: ' + c.hint, 'idea');
  }

  function init() {
    const el = box();
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const d = b.dataset, A = App();
      if (d.page) open(d.page);
      else if (d.grade) open('learn', d.grade);
      else if (d.topic) { close(); if (!A.lesson || A.lesson.id !== d.topic || A.lesson.done) A.startQuestion(d.topic); }
      else if (d.ch) { close(); if (!A.challenge || A.challenge.id !== d.ch || A.challenge.celebrated) A.startChallenge(d.ch); }
      else if ('free' in d) { close(); A.openFree(); }
      else if (d.wonder) { close(); A.openMachine('wonder', d.wonder); }
      else if (d.card) MG.UI.openModal('card', d.card);
      else if (d.seek) seek(d.seek);
      else if (d.hat) { A.wear(d.hat); open('map'); }
      else if (d.open) MG.UI.openModal(d.open);
      else if ('close' in d) close();
    });
    window.addEventListener('resize', () => { if (now) repaint(); });
  }
  init();

  MG.Pages = { open, close, picture, repaint, has: (n) => !!PAGES[n], isOpen: () => !!now };
})();
