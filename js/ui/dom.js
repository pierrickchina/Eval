// Aides DOM : création d'éléments, icônes, boîtes de dialogue, notifications.

// 2.7.2 : replaceChildren(…, null) affichait « null » dans certaines fenêtres : les éléments vides sont ignorés partout
if (typeof globalThis.Element !== 'undefined') {
  const rc = globalThis.Element.prototype.replaceChildren;
  globalThis.Element.prototype.replaceChildren = function (...kids) { return rc.apply(this, kids.flat(Infinity).filter((k) => k != null && k !== false)); };
}

export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  let value;
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') { for (const [sk, sv] of Object.entries(v)) { if (sk.startsWith('--')) el.style.setProperty(sk, sv); else el.style[sk] = sv; } } // (les variables CSS --x exigent setProperty)
    else if (k === 'value') value = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'checked' || k === 'disabled' || k === 'selected' || k === 'readOnly' || k === 'hidden') el[k] = true;
    else el.setAttribute(k, v === true ? '' : v);
  }
  const add = (c) => {
    if (c == null || c === false) return;
    if (Array.isArray(c)) c.forEach(add);
    else el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  };
  kids.forEach(add);
  if (value !== undefined) el.value = value;
  return el;
}

const ICONS = {
  menu: 'M4 6h16 M4 12h16 M4 18h16',
  home: 'M4 11.5L12 4.5l8 7V20H4z',
  sun: 'M12 8.5a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7 M12 2.5v2.5 M12 19v2.5 M2.5 12H5 M19 12h2.5 M5.3 5.3l1.8 1.8 M16.9 16.9l1.8 1.8 M5.3 18.7l1.8-1.8 M16.9 7.1l1.8-1.8',
  screen: 'M3 5h18v11H3z M12 16v3 M8 20h8',
  hoop: 'M3.5 2.5h17v8.5h-17z M9 11V7h6v4 M5.5 11.5h13 M7 11.5L9 20.5h6l2-9 M7.8 15.2h8.4 M10.2 11.5l.9 9 M13.8 11.5l-.9 9', // 3.6 : Carte de tirs, un vrai panier (panneau, cercle, filet)
  globe: 'M12 21a9 9 0 100-18 9 9 0 000 18z M3 12h18 M12 3c2.5 2.6 3.5 5.6 3.5 9s-1 6.4-3.5 9 M12 3c-2.5 2.6-3.5 5.6-3.5 9s1 6.4 3.5 9', // 3.4 : Tour du monde
  acro: 'M4 15a1.5 1.5 0 100-3 1.5 1.5 0 000 3z M5.5 13.5h11 M6.5 13.5v7.5 M16.5 13.5l1.5 3.5v4 M10 13.5l1.5-3.5 1.5 3.5 M11.5 10V7 M8 4.8l3.5 2.4 3.5-2.4 M11.5 5.2a1.3 1.3 0 100-2.6 1.3 1.3 0 000 2.6z', // 3.6 : Acrosport (porteur en table, voltigeur debout bras levés)
  grid: 'M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z',
  knight: 'M7 20h11 M8.5 20c0-3 1.5-4.5 3.5-6.5-1.5 0-3 .5-4.5 1.5L6 13l3.5-5L9 5l2.5 1.5C15 6 18 9 18 13.5V20 M12.5 9.5h.01',
  paddle: 'M17 9.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0z M7.6 15l-2.1 3.6 M20.5 18.5a1.8 1.8 0 1 1-3.6 0 1.8 1.8 0 0 1 3.6 0z',
  lvlup: 'M11 8.5a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0z M3.9 12.3L2.6 15.5 M17.5 3.5l3.8 4.2h-2.3V11h-3V7.7h-2.3z', // 2.9 : recentrée (plus coupée)
  cupwreath: 'M9 4h6v4.5a3 3 0 01-6 0z M12 11.5V15 M9.5 19h5 M10.3 15h3.4v4 M5.2 5.5c-1.8 3.4-1.3 8 2.3 10.8 M4.3 9.2l-1.6-.7 M4.6 12.6l-1.6.4 M6 15.4l-1.1 1.1 M18.8 5.5c1.8 3.4 1.3 8-2.3 10.8 M19.7 9.2l1.6-.7 M19.4 12.6l1.6.4 M18 15.4l1.1 1.1',
  glovespin: 'M4.12 10.61A8 8 0 0 1 18.13 6.86 M19.88 13.39A8 8 0 0 1 5.87 17.14 M9.6 16h4.6v-1.7l1.1-1.5v-2.2a2.3 2.3 0 00-2.3-2.3h-1.8a2.6 2.6 0 00-2.6 2.6v1.8l1 1.4z',
  seq: 'M6 3h12v18H6z M9 7h6 M9 11h6 M9 15h4',
  target: 'M12 3a9 9 0 110 18 9 9 0 010-18z M12 7.5a4.5 4.5 0 110 9 4.5 4.5 0 010-9z M12 11a1 1 0 110 2 1 1 0 010-2z',
  court: 'M6 2h12v20H6z M6 12h12 M6 9h12 M6 15h12 M6 3.5h12 M6 20.5h12 M12 2v7 M12 15v7', // 3.2 : zone de service courte, grandes zones du fond
  updown: 'M8 20V5 M4.5 8.5L8 5l3.5 3.5 M16 4v15 M12.5 15.5L16 19l3.5-3.5', // 3.2 : Montante-descendante
  shuttlecock: 'M7.8 16L6 4h12l-1.8 12 M12 4v12 M9.4 4l1 12 M14.6 4l-1 12', // 2.9 : ailes ; l'embout blanc (plus grand) est peint à part
  aid: 'M12 3l8 3v6c0 4.6-3.4 7.9-8 9-4.6-1.1-8-4.4-8-9V6z M12 8.5v7 M8.5 12h7',
  note: 'M6 3h9l4 4v14H6z M14.5 3v4.5H19 M9 12h7 M9 16h5',
  cycle: 'M4.12 10.61A8 8 0 0 1 18.13 6.86 M19.88 13.39A8 8 0 0 1 5.87 17.14', // 2.1 : la flèche de rotation unique (mêmes arcs et pointes pleines que le cadran)
  track: 'M8 6h8a6 6 0 010 12H8a6 6 0 010-12z M8 9.5h8a2.5 2.5 0 010 5H8a2.5 2.5 0 010-5z M12 6v3.5 M12 14.5V18',
  hand: 'M8 13.5V6.8a1.25 1.25 0 012.5 0V11 M10.5 11V5.3a1.25 1.25 0 012.5 0V11 M13 11V6a1.25 1.25 0 012.5 0v6 M15.5 12V8.7a1.25 1.25 0 012.5 0v5.6c0 3.9-2.5 6.7-6 6.7-2.5 0-4-1.2-5.3-3.2l-2-3.3a1.25 1.25 0 012.1-1.3L8 14.8 M2.5 7.5l1.6.9 M2.2 11h1.8 M3.6 3.9l1.2 1.4',
  megaphone: 'M3 10v4h3l7 4V6L6 10H3z M16 9.5a3.5 3.5 0 010 5 M18.5 7a7 7 0 010 10',
  whistle: 'M8 7h13v4.5h-8.03A5 5 0 1 1 8 7z',
  shuttle: 'M2.5 20h5 M3.8 20L5 13.5 6.2 20 M16.5 20h5 M17.8 20L19 13.5 20.2 20 M7.5 9h9 M14 6.5L16.5 9 14 11.5 M10 6.5L7.5 9 10 11.5',
  compass: 'M12 21a9 9 0 100-18 9 9 0 000 18z M15.5 8.5l-2 5-5 2 2-5z',
  ring: 'M3 7h18 M3 12h18 M3 17h18 M5 4v16 M19 4v16',
  flag: 'M4.5 21V3.5 M4.5 4h15v10.5h-15',
  glove: 'M7 20.5h9V17l2.2-3.2V9.5A4.5 4.5 0 0013.7 5H10a5 5 0 00-5 5v3.5L7 16z M7 16.5h9 M11.5 5v3.5a2 2 0 01-2 2H8',
  bolt: 'M13 2L4 14h7l-1 8 9-12h-7z',
  dumbbell: 'M5 7h3v10H5z M16 7h3v10h-3z M2.5 9.5h2.5v5H2.5z M19 9.5h2.5v5H19z M8 12h8', // 2.9 : Circuit training
  heart: 'M12 20s-7.5-4.6-7.5-10.2A4.2 4.2 0 0 1 12 7.3a4.2 4.2 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z', // 2.8 : favori
  gift: 'M4 9h16v4H4z M5.5 13h13v7h-13z M12 9v11 M12 9C9.5 9 7.5 8 7.5 6.3S9.6 3.8 12 9 M12 9c2.5 0 4.5-1 4.5-2.7S14.4 3.8 12 9', // 2.8 : cadeau (Mario Kart)
  calendar: 'M4.5 6h15v14h-15z M4.5 10.5h15 M8.5 3.5v4 M15.5 3.5v4 M8.5 14h3v3h-3z', // 2.8 : Séance du jour
  nocamera: 'M4 8.5h3.2L9 6h6l1.8 2.5H20V19H4z M9 13.5a3 3 0 1 0 6 0a3 3 0 1 0 -6 0 M3 3l18 18', // 2.8 : pas de droit à l'image
  wand: 'M3 21l10.5-10.5 M11.8 10.2l2 2 M7 3.5v3 M5.5 5h3 M20 14v3 M18.5 15.5h3', // 2.8 : proposer
  circle: 'M5 12a7 7 0 1 0 14 0a7 7 0 1 0 -14 0', // 2.8 : choix non retenu
  back: 'M15 18l-6-6 6-6',
  undo: 'M9 14L4 9l5-5 M4 9h10a6 6 0 010 12h-3',
  redo: 'M15 14l5-5-5-5 M20 9H10a6 6 0 000 12h3',
  plus: 'M12 5v14 M5 12h14',
  minus: 'M5 12h14',
  gear: 'M4 7h10 M18 7h2 M4 17h2 M10 17h10 M16 5v4 M8 15v4',
  copy: 'M9 9h11v11H9z M5 15V5h10',
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13z M15.5 15.5L20.5 20.5',
  trash: 'M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13',
  up: 'M6 15l6-6 6 6',
  down: 'M6 9l6 6 6-6',
  check: 'M5 13l4 4 10-10',
  close: 'M6 6l12 12 M18 6L6 18',
  users: 'M9 11a3 3 0 100-6 3 3 0 000 6z M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6 M17 11a3 3 0 000-6 M21 20c0-2.5-1.5-4.5-4-5.5',
  cloud: 'M7 18a4 4 0 010-8 5 5 0 019.5-1A4.5 4.5 0 0117 18z',
  more: 'M12 6h.01 M12 12h.01 M12 18h.01',
  next: 'M9 6l6 6-6 6',
  edit: 'M4 20h4L19 9l-4-4L4 16z',
  download: 'M12 4v11 M7 11l5 5 5-5 M5 20h14',
  upload: 'M12 16V5 M7 9l5-5 5 5 M5 20h14',
  file: 'M7 3h7l4 4v14H7z M14 3v4h4',
  help: 'M12 21a9 9 0 100-18 9 9 0 000 18z M9.6 9.4a2.5 2.5 0 114.2 1.8c-.9.8-1.8 1.2-1.8 2.6 M12 17h.01',
  chrono: 'M12 21a8 8 0 100-16 8 8 0 000 16z M12 9v4.2l2.6 1.6 M9.5 2.5h5 M12 2.5V5',
  teams: 'M11.5 2h2.2c.4 1.2 1.2 1.8 2.3 1.8s1.9-.6 2.3-1.8h2.2l1.5 3.5-1.5 1V17h-9V6.5l-1.5-1z',
  vest: 'M7.5 3h2.6c.4 1.3 1.1 2 1.9 2s1.5-.7 1.9-2h2.6l2.5 4.5-2 1.3V21H7V8.8l-2-1.3z', // 2.9.1 : un seul chasuble, rempli à la couleur de l'équipe
  club: 'M12 3l7.5 3v5.5c0 4.7-3.1 8.2-7.5 9.5-4.4-1.3-7.5-4.8-7.5-9.5V6z M9 11l2.2 2.2L15 9.5',
  trophy: 'M8 4h8v5a4 4 0 01-8 0z M8 6H5a3 3 0 003.2 4.2 M16 6h3a3 3 0 01-3.2 4.2 M12 13v4 M9 20h6 M10 17h4',
  racket: 'M12 2a5 6 0 110 12 5 6 0 010-12z M12 14v7.5', // 2.5 : raquette (tamis cordé + manche), plus une loupe
  pin: 'M9 4h6l-1 6 3 3H7l3-3z M12 13v7',
  play: 'M8 5l11 7-11 7z',
  pause: 'M8 5v14 M16 5v14',
  reset: 'M4 12a8 8 0 108-8 M4 4v5h5',
  lock: 'M7 11h10v9H7z M9 11V8a3 3 0 016 0v3',
  expand: 'M4 9V4h5 M20 9V4h-5 M4 15v5h5 M20 15v5h-5',
  print: 'M7 9V4h10v5 M7 17H4v-7h16v7h-3 M7 14h10v6H7z',
  shuffle: 'M4 7h4l8 10h4 M4 17h4l2-2.5 M14 9l2-2h4 M18 5l2 2-2 2 M18 15l2 2-2 2',
  star: 'M12 4l2.4 5 5.6.7-4 3.9 1 5.6-5-2.7-5 2.7 1-5.6-4-3.9 5.6-.7z',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z M12 15a3 3 0 100-6 3 3 0 000 6z',
  link: 'M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1 M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1',
  resume: 'M4 12a8 8 0 118 8 M4 20v-5h5 M12 8v4l3 2',
  share: 'M12 4v11 M7 8l5-5 5 5 M5 14v6h14v-6',
};

/** Parties pleines (damier) et petits textes (« UP ») ajoutés par-dessus le trait. */
const ICON_FILL = {
  cycle: 'M20.4 9.3L20.6 4.6L15.9 8.6Z M3.6 14.7L3.4 19.4L8.1 15.4Z',
  glovespin: 'M20.4 9.3L20.6 4.6L15.9 8.6Z M3.6 14.7L3.4 19.4L8.1 15.4Z',
  flag: 'M4.5 4h3.75v3.5H4.5z M12 4h3.75v3.5H12z M8.25 7.5H12V11H8.25z M15.75 7.5h3.75V11h-3.75z M4.5 11h3.75v3.5H4.5z M12 11h3.75v3.5H12z',
};
const ICON_TEXT = { lvlup: ['UP', 17.4, 20.6, 7.2] };

/** 2.9 : parties remplies d'une icône, dessinées après le trait : [tracé, couleur]. */
const ICON_PAINT = {
  shuttlecock: [['M7.5 16a4.5 4.5 0 009 0z', '#ffffff']],                       // embout du volant, bien visible
  teams: [['M3 6h2.2c.4 1.2 1.2 1.8 2.3 1.8S9.4 7.2 9.8 6H12l1.5 3.5-1.5 1V21H3V10.5l-1.5-1z', 'currentColor']], // 2.9.1 : chasuble de devant plein, de la couleur du trait (2 couleurs seulement)
  wand: [['M17 2.5l1.2 3.3 3.3 1.2-3.3 1.2-1.2 3.3-1.2-3.3L12.5 7l3.3-1.2z', '#ffffff']], // étoile de la baguette
};
export function icon(name, size = 22) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', size);
  svg.setAttribute('height', size);
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', name === 'more' ? 3 : 2);
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  for (const d of (ICONS[name] || '').split(' M')) {
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', d.startsWith('M') ? d : 'M' + d);
    svg.append(p);
  }
  for (const [d, fill] of ICON_PAINT[name] || []) { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); p.setAttribute('fill', fill); svg.append(p); }
  if (ICON_FILL[name]) { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', ICON_FILL[name]); p.setAttribute('fill', 'currentColor'); p.setAttribute('stroke', 'none'); svg.append(p); }
  if (ICON_TEXT[name]) { const [txt, x, y, fs] = ICON_TEXT[name]; const t = document.createElementNS('http://www.w3.org/2000/svg', 'text'); t.setAttribute('x', x); t.setAttribute('y', y); t.setAttribute('font-size', fs); t.setAttribute('font-weight', 900); t.setAttribute('text-anchor', 'middle'); t.setAttribute('fill', 'currentColor'); t.setAttribute('stroke', 'none'); t.setAttribute('font-family', 'system-ui, sans-serif'); t.textContent = txt; svg.append(t); }
  return svg;
}

/** Bouton avec icône et/ou texte. */
export function btn(label, { icon: ic, cls = '', onClick, title, disabled, ...rest } = {}) {
  return h('button', { type: 'button', class: `btn ${cls}`, onClick, title: title || (ic && !label ? label : null), 'aria-label': title || label || null, disabled, ...rest },
    ic ? icon(ic, 20) : null, label ? h('span', null, label) : null);
}

export function iconBtn(ic, title, onClick, cls = '', extra = {}) {
  return h('button', { type: 'button', class: `iconbtn ${cls}`, title, 'aria-label': title, onClick, ...extra }, icon(ic, 22));
}

// ---------- Dialogues ----------

let overlayRoot;
const openDialogs = [];

export function openDialog({ title, body, actions = [], wide = false, onClose } = {}) {
  overlayRoot ??= document.getElementById('overlay-root');
  let closed = false;
  const close = () => {
    if (closed) return; closed = true;
    const i = openDialogs.indexOf(api);
    if (i >= 0) openDialogs.splice(i, 1);
    back.remove();
    onClose?.();
  };
  const head = h('div', { class: 'dlg-head' }, h('h2', null, title || ''), iconBtn('close', 'Fermer', close));
  const content = h('div', { class: 'dlg-body' }, body);
  const foot = actions.length
    ? h('div', { class: 'dlg-foot' }, actions.map((a) => {
        const b = h('button', { type: 'button', class: `btn ${a.primary ? 'primary' : ''} ${a.danger ? 'danger' : ''}`, disabled: a.disabled,
          onClick: async () => { const r = await a.onClick?.(api); if (r !== false && !a.keepOpen) close(); } }, a.label);
        return b;
      }))
    : null;
  const box = h('div', { class: `dlg ${wide ? 'wide' : ''}`, role: 'dialog', 'aria-modal': 'true' }, head, content, foot);
  const back = h('div', { class: 'backdrop', onMousedown: (e) => { if (e.target === back) close(); } }, box);
  overlayRoot.append(back);
  const api = { close, el: box, content, foot };
  openDialogs.push(api);
  setTimeout(() => box.querySelector('[autofocus]')?.focus(), 30);
  return api;
}

export const closeTopDialog = () => openDialogs.at(-1)?.close();
/** v1.12 : à chaque changement d'écran, plus aucune fenêtre, menu ou animation ne reste par-dessus. */
export function closeAllOverlays() {
  while (openDialogs.length) openDialogs.at(-1).close();
  document.querySelectorAll('.popmenu, .mkoverlay, [data-overlay]').forEach((el) => el.remove());
}
export const hasDialog = () => openDialogs.length > 0;

export function confirmDialog(message, okLabel = 'Confirmer', { danger = true } = {}) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (v) => { if (!done) { done = true; resolve(v); } };
    openDialog({
      title: 'Confirmation',
      body: h('p', { class: 'dlg-msg' }, message),
      actions: [
        { label: 'Annuler', onClick: () => finish(false) },
        { label: okLabel, primary: !danger, danger, onClick: () => finish(true) },
      ],
      onClose: () => finish(false),
    });
  });
}

/** Petit menu contextuel ancré à un élément. items : [{label, onClick, danger, disabled, active}] */
export function popMenu(anchor, items) {
  overlayRoot ??= document.getElementById('overlay-root');
  const close = () => { menu.remove(); document.removeEventListener('pointerdown', outside, true); };
  const outside = (e) => { if (!menu.contains(e.target)) close(); };
  // 2.6 : boutons de la barre du haut repliés faute de place (app.fitTopbars) → en tête du menu
  const folded = (anchor.closest?.('.topbar')?.folded || []).filter((b) => b.isConnected && !b.disabled);
  if (folded.length) items = [...folded.map((b) => ({ label: b.querySelector('.seapinl, span')?.textContent?.trim() || b.textContent.trim() || b.getAttribute('aria-label'), onClick: () => b.click() })), items.length ? '-' : null, ...items];
  const menu = h('div', { class: 'popmenu', role: 'menu' }, items.filter(Boolean).map((it) =>
    it === '-' ? h('hr') : h('button', { type: 'button', role: 'menuitem', class: `${it.danger ? 'danger' : ''} ${it.active ? 'active' : ''}`, disabled: it.disabled,
      onClick: () => { close(); it.onClick?.(); } }, it.label)));
  overlayRoot.append(menu);
  const r = anchor.getBoundingClientRect();
  const mw = menu.offsetWidth, mh = menu.offsetHeight;
  let left = Math.min(r.left, window.innerWidth - mw - 8);
  let top = r.bottom + 4;
  if (top + mh > window.innerHeight - 8) top = Math.max(8, r.top - mh - 4);
  menu.style.left = Math.max(8, left) + 'px';
  menu.style.top = top + 'px';
  setTimeout(() => document.addEventListener('pointerdown', outside, true), 0);
  return { close };
}

// ---------- Notifications ----------

export function toast(message, { action, onAction, ms = 5000 } = {}) {
  const root = document.getElementById('toasts');
  const t = h('div', { class: 'toast' }, h('span', null, message),
    action ? h('button', { type: 'button', class: 'toast-act', onClick: () => { onAction?.(); t.remove(); } }, action) : null);
  while (root.children.length >= 2) root.firstChild.remove(); // jamais plus de 2 notifications
  root.append(t);
  setTimeout(() => t.remove(), ms);
  return t;
}

export function download(filename, text, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = h('a', { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}


// ---------- Couleurs d'outil (1.12) : titre et sous-texte dans la même teinte que l'icône ----------
function hexHsl(hex) {
  const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(hex || ''); if (!m) return [230, 10, 80];
  const [r, g, b] = m.slice(1).map((x) => parseInt(x, 16) / 255);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l * 100];
  const s = d / (1 - Math.abs(2 * l - 1));
  const hh = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(hh * 60 + 360) % 360, s * 100, l * 100];
}
/** Variables CSS d'une couleur d'outil : --tc (pastel), --ti (titre, foncé), --ts (sous-texte, plus doux mais lisible). */
export function tintVars(color) {
  const [hh, ss] = hexHsl(color);
  const sat = Math.min(70, Math.max(28, ss));
  return { '--tc': color, '--ti': `hsl(${hh.toFixed(0)} ${sat.toFixed(0)}% 27%)`, '--ts': `hsl(${hh.toFixed(0)} ${(sat * 0.7).toFixed(0)}% 40%)` };
}

/** 2.1 : ouvre le sélecteur de fichier de la tablette ; résout avec le fichier choisi (ou null). */
export function pickFile(accept = '*/*') {
  return new Promise((resolve) => {
    const input = h('input', { type: 'file', accept, hidden: true });
    input.addEventListener('change', () => { resolve(input.files?.[0] || null); input.remove(); });
    document.body.append(input);
    input.click();
  });
}
