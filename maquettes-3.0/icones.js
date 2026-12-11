// Maquettes 3.0 : quelques icônes au trait (24 × 24), insérées dans les éléments [data-i="nom"].
const P = {
  menu: 'M4 7h16M4 12h16M4 17h16',
  back: 'M15 5l-7 7 7 7',
  more: 'M12 5.5v.01M12 12v.01M12 18.5v.01',
  shuffle: 'M4 7h3c5 0 5 10 10 10h3M17 14l3 3-3 3M4 17h3c2 0 3-1.5 4-3M14 10c1-1.5 2-3 3-3h3M17 4l3 3-3 3',
  timer: 'M12 8v5l3 2M9 2h6M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z',
  check: 'M5 12.5l4.5 4.5L19 7',
  plus: 'M12 5v14M5 12h14',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  flag: 'M5 21V4h11l-2 4 2 4H5',
  table: 'M3 9h18M5 9v8M19 9v8M9 5h6',
  vest: 'M11.5 2h2.2c.4 1.2 1.2 1.8 2.3 1.8s1.9-.6 2.3-1.8h2.2l1.5 3.5-1.5 1V17h-9V6.5l-1.5-1z',
  compass: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM15.5 8.5l-2 5-5 2 2-5z',
  undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
  close: 'M6 6l12 12M18 6L6 18',
  up: 'M6 15l6-6 6 6',
};
for (const el of document.querySelectorAll('[data-i]')) {
  el.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${P[el.dataset.i]}"/></svg>`);
}
