/* מחוגה — one icon set (24×24 stroke paths) for the interface and the canvas */
(function () {
  'use strict';
  const MG = (globalThis.MG = globalThis.MG || {});
  const c = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;

  const P = {
    select: 'M6.5 3.5l12 7.6-5.3 1.2 3 5.9-2.2 1.1-3-5.9-4.5 3.4z',
    point: c(12, 12, 2.4) + 'M12 3.5v4M12 16.5v4M3.5 12h4M16.5 12h4',
    segment: 'M6.2 17.8L17.8 6.2' + c(5.5, 18.5, 2) + c(18.5, 5.5, 2),
    polygon: 'M5 16.5L8.5 5.5l9.5 2.8 1.8 9.4-8.8 2.6z',
    regular: 'M12 3.2l7.6 4.4v8.8L12 20.8l-7.6-4.4V7.6z',
    circle: c(12, 12, 8) + c(12, 12, 0.7),
    measure: 'M4 7v10M20 7v10M4 12h16M7.5 9.2L4.6 12l2.9 2.8M16.5 9.2l2.9 2.8-2.9 2.8',
    horizontal: 'M5.5 12h13' + c(4.5, 12, 1.6) + c(19.5, 12, 1.6),
    vertical: 'M12 5.5v13' + c(12, 4.5, 1.6) + c(12, 19.5, 1.6),
    parallel: 'M5.5 18.5L13 5.5M11 18.5L18.5 5.5',
    perpendicular: 'M4.5 19h15M10 19V5M10 14.5h4.5V19',
    collinear: 'M3.5 19.5l6.6-5.8M13.9 10.3l6.6-5.8',
    equal: 'M5.5 9h13M5.5 15h13',
    tangent: c(12, 14.5, 5) + 'M3.5 9.5h17',
    midpoint: 'M4.5 17.5l15-11' + c(12, 12, 2.3),
    onCurve: 'M4 17.5C8 9 16 9 20 17.5' + c(12, 11.1, 2.2),
    coincident: 'M9.5 14.5l5-5M11 7l1.5-1.5a3.5 3.5 0 0 1 5 5L16 12M13 17l-1.5 1.5a3.5 3.5 0 0 1-5-5L8 12',
    unlink: 'M11 7l1.5-1.5a3.5 3.5 0 0 1 5 5L16 12M13 17l-1.5 1.5a3.5 3.5 0 0 1-5-5L8 12M4.8 4.8l2.4 2.4M16.8 16.8l2.4 2.4',
    fix: 'M7 11h10v8.5H7zM9.2 11V8.2a2.8 2.8 0 0 1 5.6 0V11',
    unlock: 'M7 11h10v8.5H7zM9.2 11V8.2a2.8 2.8 0 0 1 5.4-1',
    aux: 'M4.5 19.5l2.2-2.2M9.2 14.8l2.2-2.2M13.9 10.1l2.2-2.2M18.6 5.4l1-1',
    trace: 'M3.5 17.5c2.5 0 3-5.5 5.5-5.5s3 3.5 5.5 3.5S17 7 20 6',
    angle: 'M5 19h14M5 19L15.5 6M10.5 19a5.5 5.5 0 0 0-2.2-4.4',
    trash: 'M5 7h14M10 7V4.8h4V7M7 7l1 12.5h8L17 7',
    undo: 'M9 6.5L4.5 11 9 15.5M4.5 11H14a5 5 0 0 1 0 10h-2.5',
    redo: 'M15 6.5l4.5 4.5-4.5 4.5M19.5 11H10a5 5 0 0 0 0 10h2.5',
    eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z' + c(12, 12, 2.6),
    grid: 'M4 4h16v16H4zM4 9.3h16M4 14.7h16M9.3 4v16M14.7 4v16',
    magnet: 'M6 4v7a6 6 0 0 0 12 0V4h-3.5v7a2.5 2.5 0 0 1-5 0V4zM6 8h3.5M14.5 8H18',
    fit: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
    plus: 'M12 5v14M5 12h14',
    minus: 'M5 12h14',
    trophy: 'M8 4h8v5a4 4 0 0 1-8 0zM8 6H5.2a3 3 0 0 0 3 4M16 6h2.8a3 3 0 0 1-3 4M12 13v3.5M8.5 20h7M10 16.5h4',
    help: c(12, 12, 9) + 'M9.6 9.4a2.5 2.5 0 1 1 3.6 2.3c-.8.4-1.2 1-1.2 1.8v.5M12 16.8v.3',
    file: 'M6 3.5h8l4 4v13H6zM14 3.5v4h4',
    fileNew: 'M6 3.5h8l4 4v13H6zM14 3.5v4h4M12 11v6M9 14h6',
    open: 'M3.5 6.5h6l2 2h9v10h-17z',
    save: 'M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14',
    image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4' + c(15.5, 9, 1.5),
    close: 'M6.5 6.5l11 11M17.5 6.5l-11 11',
    check: 'M5 12.5l4.5 4.5L19 7.5',
    bulb: 'M9.5 18h5M10.5 21h3M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2h5c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3z',
    chevDown: 'M6 9.5l6 6 6-6',
    next: 'M14.5 6l-6 6 6 6',
    panel: 'M4 5h16v14H4zM9.5 5v14',
    info: c(12, 12, 9) + 'M12 11v5.5M12 7.8v.3',
    ruler: 'M3.5 15.5l12-12 5 5-12 12zM7 12l2 2M10 9l1.5 1.5M13 6l2 2',
    swap: 'M7 7h11l-3-3M17 17H6l3 3',
    view: 'M3.5 6h17M3.5 12h17M3.5 18h17',
  };

  const cache = new Map();
  MG.Icons = {
    paths: P,
    svg(name, cls) {
      return `<svg class="ic${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${P[name] || ''}"/></svg>`;
    },
    path2d(name) {
      if (!cache.has(name)) cache.set(name, new Path2D(P[name] || ''));
      return cache.get(name);
    },
  };
})();
