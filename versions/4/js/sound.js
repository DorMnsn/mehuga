/* מחוגה — small sounds, made on the spot: wooden plucks from a five-note scale, so any order of them sounds right */
(function () {
  'use strict';
  const MG = (globalThis.MG = globalThis.MG || {});
  let ac = null, out = null, ready = false, last = 0;
  const buzzOk = () => MG.App && MG.App.lastPointerType === 'touch' && navigator.vibrate && ready && (!navigator.userActivation || navigator.userActivation.hasBeenActive);

  /** browsers allow sound only after the first touch or key, so nothing is created before it */
  function wake() {
    ready = true;
    if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
  }
  function audio() {
    if (!ready) return null;
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        ac = new AC();
        out = ac.createGain();
        out.gain.value = 0.5;
        const soft = ac.createDynamicsCompressor();
        out.connect(soft);
        soft.connect(ac.destination);
      } catch (e) { ac = null; return null; }
    }
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    return ac;
  }

  /** a note of the scale: 0 is middle C, 5 is an octave above */
  const note = (i) => 261.63 * Math.pow(2, ([0, 2, 4, 7, 9][((i % 5) + 5) % 5] + 12 * Math.floor(i / 5)) / 12);

  /** one stroke on a wooden bar. at: seconds from now, to: slide to another pitch */
  function pluck(f, at, vol, len, to) {
    const t = ac.currentTime + (at || 0), v = (vol || 0.5) * 0.5, d = len || 0.45;
    for (const [k, a, l] of [[1, 1, d], [4, 0.18, d * 0.25], [9.2, 0.06, 0.05]]) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(f * k, t);
      if (to) o.frequency.exponentialRampToValueAtTime(to * k, t + l * 0.7);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(v * a, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + l);
      o.connect(g);
      g.connect(out);
      o.start(t);
      o.stop(t + l + 0.05);
    }
  }
  const run = (notes, gap, vol, len) => notes.forEach((n, i) => pluck(note(n), i * gap, vol, len));

  const SOUNDS = {
    tap: () => pluck(note(7), 0, 0.16, 0.12),
    /** i: how many corners the shape has already, so each one sounds a step higher */
    place: (i) => pluck(note(2 + Math.min(i || 0, 9)), 0, 0.42, 0.4),
    close: () => run([5, 7, 9], 0.07, 0.45, 0.5),
    circle: () => { pluck(note(3), 0, 0.4, 0.5, note(7)); pluck(note(7), 0.12, 0.35, 0.5); },
    rule: () => { pluck(note(4), 0, 0.45, 0.3); pluck(note(7), 0.08, 0.5, 0.45); },
    lock: () => { pluck(note(0), 0, 0.5, 0.3); pluck(note(5), 0.05, 0.35, 0.25); },
    paint: () => pluck(note(5 + Math.floor(Math.random() * 5)), 0, 0.4, 0.35, note(10)),
    remove: () => { pluck(note(4), 0, 0.35, 0.25); pluck(note(1), 0.07, 0.35, 0.3); },
    undo: () => pluck(note(5), 0, 0.3, 0.22, note(2)),
    redo: () => pluck(note(2), 0, 0.3, 0.22, note(5)),
    oops: () => { pluck(174.6, 0, 0.4, 0.28); pluck(164.8, 0.13, 0.4, 0.4); },
    hop: () => pluck(note(3), 0, 0.3, 0.2, note(9)),
    star: () => run([9, 11, 14], 0.05, 0.36, 0.5),
    goal: () => run([5, 8], 0.09, 0.45, 0.5),
    find: () => run([5, 7, 9, 10, 12, 14], 0.075, 0.4, 0.9),
    win: () => { run([5, 6, 7, 9, 10], 0.09, 0.45, 0.6); for (const n of [5, 7, 10]) pluck(note(n), 0.5, 0.34, 1.3); },
  };
  const BUZZ = { place: 7, close: [8, 40, 12], circle: 8, rule: 10, lock: 10, oops: [18, 50, 18], star: 14, goal: [10, 40, 14], win: [16, 60, 16, 60, 40], find: [12, 50, 24] };

  MG.Sound = {
    enabled: true,
    init() {
      for (const ev of ['pointerdown', 'pointerup', 'keydown']) window.addEventListener(ev, wake, { capture: true, passive: true });
    },
    play(name, arg) {
      if (!this.enabled || !SOUNDS[name]) return;
      const now = performance.now();
      if (name === 'tap' && now - last < 90) return; // something better has just sounded
      if (name !== 'tap') last = now;
      if (buzzOk() && BUZZ[name]) try { navigator.vibrate(BUZZ[name]); } catch (e) { /* no motor here */ }
      if (!audio()) return;
      try { SOUNDS[name](arg); } catch (e) { /* silence is fine */ }
    },
  };
})();
