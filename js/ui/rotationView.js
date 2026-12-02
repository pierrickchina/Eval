// Rotations d'ateliers (2.0 : un seul outil, deux formes) :
//  · « Rotation d'ateliers » (toutes activités) : 2 à 8 ateliers, titres et couleurs au choix, groupes nommés ;
//  · « Boxe française · rotation » (3e) : 6 ateliers du Projet EPS (assaut en 1 touche, assaut normal, coaching), groupes A à F, onglet Fiche.
// Les ateliers restent à leur place ; seuls les groupes tournent, dans le sens des flèches. Au bout du temps, le chrono s'arrête et sonne.
import { app, registerView, render } from '../app.js';
import { h, btn, icon, iconBtn, toast, tintVars } from './dom.js';
import { clone } from '../util.js';
import { buzz } from './foundations.js';
import { registerPreset, presetOrDefault } from './presets.js';
import { clk, clockText, setText, heartbeat, keepAwake, toolScreen, toolMenu, stepper, optRow, settingsDialog, block } from './kit.js';

/** 8 couleurs d'atelier, toutes différentes (pastel, comme le reste de l'appli). */
export const ROT_COLORS = ['#cfe0f7', '#f7d3cf', '#d3ecd4', '#f6e3a0', '#e4dbf8', '#fbd9c0', '#cdeef0', '#f6d6e6'];
/** Couleur de chaque groupe (A rouge, B bleu…). */
export const GCOLORS = ['#d92d33', '#1f5fd6', '#1f8a43', '#c98f00', '#6b3fc0', '#e0701a', '#0e8a8a', '#c2185b'];
const LETTERS = 'ABCDEFGH';

// ---------- Boxe française : ateliers du Projet EPS ----------
export const BX_ATELIERS = ['Assaut en 1 touche', 'Assaut normal', 'Coaching guidé', 'Assaut en 1 touche', 'Assaut normal', 'Coaching guidé'];
/** Trois types d'atelier (d'après la fiche d'observation Assaut) : icône, couleurs et consignes. */
export const BX_TYPES = {
  touche: { icon: 'bolt', label: 'Assaut en 1 touche', colors: ['#cfe0f7', '#b9d0f0'], ink: '#24508f',
    rules: ['1 touche réglementaire = 1 point, puis on se remet en garde.', 'L\'observateur note les points.'] },
  assaut: { icon: 'glove', label: 'Assaut normal', colors: ['#f7d3cf', '#f1bdb7'], ink: '#9b2f25',
    rules: ['Directs et fouettés contrôlés : on touche, on ne tape pas.', 'L\'observateur note les fautes.'] },
  coaching: { icon: 'users', label: 'Coaching guidé', colors: ['#d3ecd4', '#bfe2c2'], ink: '#2b6b37',
    rules: ['Le coach compte les touches non réglementaires.', 'Entre deux reprises : un conseil précis à son boxeur.'] },
};
export const typeOf = (label) => { const n = String(label).toLowerCase(); return /coach/.test(n) ? 'coaching' : /touche/.test(n) ? 'touche' : 'assaut'; };

// ---------- Calculs ----------
export function defaultRotation(n = 4) {
  return { durationMin: 6, ateliers: Array.from({ length: n }, (_, i) => ({ title: `Atelier ${i + 1}`, color: ROT_COLORS[i] })), groups: LETTERS.slice(0, n).split('') };
}
/** Groupe présent sur l'atelier i à la rotation rot (null si l'atelier est libre : moins de groupes que d'ateliers). */
export const groupOn = (i, rot, nA, nG = nA) => { const g = (((i - rot) % nA) + nA) % nA; return g < nG ? g : null; };
/** Ancien nom gardé pour les tests : groupe présent à l'atelier i (autant de groupes que d'ateliers). */
export const groupAt = (i, rot, n = 6) => groupOn(i, rot, n, n);

// ---------- Les deux formes ----------
const KINDS = {
  rotation: {
    key: 'rot', title: 'Rotation d\'ateliers',
    fresh: () => presetOrDefault('rotation'),
    groups: (st) => st.groups,
    toPreset: (st) => ({ durationMin: st.durationMin, ateliers: st.ateliers, groups: st.groups }),
  },
  boxefps: {
    key: 'bx', title: 'Boxe française · rotation', tabs: [['rot', 'Rotation'], ['fiche', 'Fiche']],
    fresh: () => presetOrDefault('boxefps'),
    groups: (st) => LETTERS.slice(0, st.ateliers.length).split(''),
    toPreset: (st) => ({ durationMin: st.durationMin, ateliers: st.ateliers }),
  },
};
const keyOf = (kind, r) => `${KINDS[kind].key}:${r.scope === 'act' ? r.actId : 'free'}`;
function stateOf(kind, r) {
  const st = app.repo.getMeta(keyOf(kind, r), null) || { ...KINDS[kind].fresh(), rot: 0, clock: clk.make() };
  st.clock ??= clk.make();
  return st;
}
const totalMs = (st) => st.durationMin * 60000;

/** Apparence d'un atelier : couleur, encre, titre, icône (boxe). */
function atelierLook(kind, st, i, seen) {
  if (kind === 'boxefps') {
    const ty = typeOf(st.ateliers[i]), T = BX_TYPES[ty];
    const shade = T.colors[(seen[ty] = (seen[ty] ?? -1) + 1) % 2]; // deux ateliers du même type : deux nuances
    return { color: shade, ink: T.ink, title: st.ateliers[i], icon: T.icon };
  }
  const a = st.ateliers[i];
  return { color: a.color, ink: tintVars(a.color)['--ti'], title: a.title !== `Atelier ${i + 1}` ? a.title : '', icon: null };
}

/** Flèches du sens de rotation : vrais arcs fléchés sur l'anneau, entre deux ateliers (SVG à l'échelle du cadran). */
function ringArrows(n, small) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('class', 'rarrows'); svg.setAttribute('aria-hidden', 'true');
  const R = 39, rad = (d) => (d * Math.PI) / 180, pt = (d, r = R) => [50 + r * Math.cos(rad(d)), 50 + r * Math.sin(rad(d))];
  const step = 360 / n, gap = (Math.asin((small ? 10.5 : 12.5) / R) * 180) / Math.PI + 4; // demi-largeur d'un atelier + marge
  const head = 5; // taille de la pointe
  for (let i = 0; i < n; i++) {
    const a0 = -90 + i * step, a1 = a0 + step;
    const s = a0 + gap, e = a1 - gap;
    const arcEnd = e - ((head * 1.05) / R) * (180 / Math.PI);
    if (arcEnd - s > 3) {
      const [x0, y0] = pt(s), [x1, y1] = pt(arcEnd);
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('d', `M${x0.toFixed(2)} ${y0.toFixed(2)} A${R} ${R} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`);
      p.setAttribute('class', 'rshaft'); svg.append(p);
    }
    // pointe : triangle orienté dans le sens des aiguilles d'une montre, au bout de l'arc (ou au milieu s'il n'y a pas la place)
    const tipA = e - s < 4 ? (a0 + a1) / 2 + 2 : e; // 2.2 : la pointe est toujours au bout de l'arc (avant : au milieu pour la 1re flèche)
    const [tx, ty] = pt(tipA);
    const tan = rad(tipA + 90), nor = rad(tipA);
    const bx = tx - head * Math.cos(tan) * 1.2, by = ty - head * Math.sin(tan) * 1.2;
    const w = head * 0.8;
    const tri = document.createElementNS(NS, 'path');
    tri.setAttribute('d', `M${tx.toFixed(2)} ${ty.toFixed(2)} L${(bx + w * Math.cos(nor)).toFixed(2)} ${(by + w * Math.sin(nor)).toFixed(2)} L${(bx - w * Math.cos(nor)).toFixed(2)} ${(by - w * Math.sin(nor)).toFixed(2)}Z`);
    tri.setAttribute('class', 'rhead'); svg.append(tri);
  }
  return svg;
}

// ---------- Écran ----------
function tick(kind) {
  const st = stateOf(kind, app.route);
  if (clk.ended(st.clock, totalMs(st))) { app.repo.setMeta(keyOf(kind, app.route), st); buzz('end'); render(); return; }
  setText(document.querySelector('.bxclock'), clockText(Math.max(0, totalMs(st) - clk.ms(st.clock)), false));
}

function view(kind, r) {
  const K = KINDS[kind];
  const st = stateOf(kind, r);
  heartbeat(() => tick(kind));
  const save = () => app.repo.setMeta(keyOf(kind, r), st);
  const apply = (fn, sound = 'tap') => { fn(); buzz(sound); save(); render(); };
  const undoable = (msg, fn, sound) => { const snap = clone(st); apply(fn, sound); toast(msg, { action: 'Annuler', ms: 8000, onAction: () => { Object.assign(st, snap); save(); render(); } }); };
  const left = totalMs(st) - clk.ms(st.clock);
  const running = clk.on(st.clock), over = left <= 0, started = clk.ms(st.clock) > 0;
  if (running) keepAwake();
  const groups = K.groups(st);
  const nA = st.ateliers.length, nG = Math.min(groups.length, nA);
  const next = () => undoable(`Rotation ${((st.rot + 1) % nA) + 1} : c'est parti.`, () => { st.rot = (st.rot + 1) % nA; st.clock = { base: 0, startedAt: Date.now() }; }, 'change');
  const menu = toolMenu({
    items: [{ label: 'Revenir à la 1re rotation', disabled: !st.rot && !started, onClick: () => undoable('Retour à la rotation 1.', () => { st.rot = 0; clk.reset(st.clock); }, 'undo') }],
    settings: () => settingsDialog({ title: `Réglages · ${K.title}`, value: K.toPreset(st), edit: PRESET_EDIT[kind], preset: kind,
      onSave: (S) => { Object.assign(st, S); st.rot %= st.ateliers.length; save(); } }),
    preset: { tool: kind, value: () => K.toPreset(st) },
    help: kind,
  });
  const seen = {};
  const small = nA > 6;
  const ateliers = st.ateliers.map((_, i) => {
    const ang = ((-90 + i * (360 / nA)) * Math.PI) / 180;
    const g = groupOn(i, st.rot, nA, nG), L = atelierLook(kind, st, i, seen);
    return h('div', { class: `bxat ${small ? 'sm' : ''} ${L.icon ? 'withicon' : ''}`, style: { left: `${50 + 39 * Math.cos(ang)}%`, top: `${50 + 39 * Math.sin(ang)}%`, '--a': L.color, '--ai': L.ink } },
      g != null ? h('div', { class: `bxg ${groups[g].length > 2 ? 'long' : ''}`, style: { '--g': GCOLORS[g % GCOLORS.length] } }, groups[g]) : h('div', { class: 'bxg free' }, '—'),
      L.icon ? icon(L.icon, 30) : null, h('div', { class: 'bxn' }, `Atelier ${i + 1}`), L.title ? h('em', { class: L.icon ? null : 'rtitle' }, L.title) : null);
  });
  const dial = h('div', { class: `bxdial ${over ? 'over' : running ? 'run' : ''}` }, h('div', { class: 'bxring' }), ringArrows(nA, small), ...ateliers,
    h('div', { class: 'bxcenter' },
      h('div', { class: 'bxrot' }, `Rotation ${st.rot + 1} / ${nA}`),
      h('div', { class: 'bxclock' }, clockText(Math.max(0, left), false)),
      over ? btn('Rotation suivante', { icon: 'rot', cls: 'primary bigbtn', onClick: next })
        : btn(running ? 'Pause' : started ? 'Reprendre' : 'Démarrer', { icon: running ? 'pause' : 'play', cls: `bigbtn ${running ? '' : 'primary'}`, onClick: () => apply(() => clk.toggle(st.clock), 'change') }),
      !over && started && !running ? h('button', { type: 'button', class: 'linkbtn', onClick: next }, 'Passer à la rotation suivante') : null));
  const types = kind === 'boxefps' ? [...new Set(st.ateliers.map(typeOf))] : [];
  const rules = types.length ? h('aside', { class: 'bxrules' }, types.map((ty) => { const T = BX_TYPES[ty]; return h('div', { class: 'bxrule', style: { '--a': T.colors[0], '--ai': T.ink } },
    h('div', { class: 'bxrhead' }, icon(T.icon, 28), h('b', null, T.label)), h('ul', null, T.rules.map((x) => h('li', null, x)))); })) : null;
  const tab = K.tabs && r.tab === 'fiche' ? 'fiche' : 'rot';
  return toolScreen(r, {
    cls: `boxefps ${kind}`, title: K.title, tabs: K.tabs, menu,
    sub: `${nA} ateliers · ${nG} groupes · ${st.durationMin} min par atelier`,
    body: tab === 'fiche'
      ? h('div', { class: 'scroll grow listpad bxfiche' }, h('p', { class: 'muted' }, 'Fiche d\'observation (une par groupe, sur papier).'),
        h('img', { src: 'img/boxe/fiche-1.jpg', alt: 'Fiche Assaut normal' }), h('img', { src: 'img/boxe/fiche-2.jpg', alt: 'Fiche Assaut en 1 touche et Coaching guidé' }))
      : h('div', { class: `bxwrap ${rules ? '' : 'solo'}` }, h('div', { class: 'bxstage' }, dial), rules),
  });
}
for (const kind of Object.keys(KINDS)) registerView(kind, (r) => view(kind, r));

// ---------- Réglages (fenêtre de l'outil et Réglages › Préréglages : même éditeur) ----------
function rotationEdit(S, repaint) {
  const setAteliers = (n) => {
    while (S.ateliers.length < n) { const used = new Set(S.ateliers.map((a) => a.color)); S.ateliers.push({ title: `Atelier ${S.ateliers.length + 1}`, color: ROT_COLORS.find((c) => !used.has(c)) || ROT_COLORS[S.ateliers.length % 8] }); }
    S.ateliers.length = n;
    if (S.groups.length > n) S.groups.length = n;
    repaint();
  };
  const setGroups = (n) => { while (S.groups.length < n) S.groups.push(LETTERS[S.groups.length]); S.groups.length = n; repaint(); };
  return [block('Temps', [
    optRow('Temps sur un atelier', stepper('Temps', S.durationMin, (v) => { S.durationMin = v; repaint(); }, { min: 1, max: 30, unit: ' min' })),
  ]), block('Ateliers', [
    optRow('Ateliers', stepper('Ateliers', S.ateliers.length, setAteliers, { min: 2, max: 8 })),
    h('div', { class: 'rotlist' }, S.ateliers.map((a, i) => h('div', { class: 'rotrow', style: { '--a': a.color } },
      h('b', null, String(i + 1)),
      h('input', { type: 'text', value: a.title, 'aria-label': `Titre de l'atelier ${i + 1}`, onChange: (e) => { a.title = e.target.value.trim() || a.title; } }),
      h('div', { class: 'rotsw' }, ROT_COLORS.map((c) => h('button', { type: 'button', class: `sw ${a.color === c ? 'on' : ''}`, style: { background: c }, 'aria-label': `Couleur ${c}`, onClick: () => { a.color = c; repaint(); } })))))),
  ]), block('Groupes', [
    optRow('Groupes', stepper('Groupes', S.groups.length, setGroups, { min: 1, max: S.ateliers.length })),
    h('div', { class: 'rotgroups' }, S.groups.map((g, i) => h('input', { type: 'text', value: g, maxLength: 12, style: { '--g': GCOLORS[i % 8] }, 'aria-label': `Nom du groupe ${i + 1}`, onChange: (e) => { S.groups[i] = e.target.value.trim() || g; } }))),
  ])];
}
function boxeEdit(S, repaint) {
  return [block('Rotation', [
    optRow('Durée d\'une rotation', stepper('Durée', S.durationMin, (v) => { S.durationMin = v; repaint(); }, { min: 1, max: 15, unit: ' min' })),
  ]), block('Ateliers', [
    h('div', { class: 'field' }, 'Un groupe par atelier', ...S.ateliers.map((a, i) => h('div', { class: 'listrow' }, h('b', { style: { width: '6em' } }, `Atelier ${i + 1}`),
      h('input', { type: 'text', value: a, style: { flex: 1 }, onChange: (e) => { S.ateliers[i] = e.target.value.trim() || a; } }),
      iconBtn('trash', 'Retirer', () => { S.ateliers.splice(i, 1); repaint(); }, 'sm', { disabled: S.ateliers.length <= 2 }))),
    h('div', { class: 'row' },
      btn('Ajouter un atelier', { icon: 'plus', cls: 'small soft', disabled: S.ateliers.length >= 6, onClick: () => { S.ateliers.push('Atelier'); repaint(); } }),
      btn('Ateliers du Projet EPS', { cls: 'small soft', onClick: () => { S.ateliers = BX_ATELIERS.slice(); repaint(); } }))),
  ])];
}
const PRESET_EDIT = { rotation: rotationEdit, boxefps: boxeEdit };

registerPreset('rotation', { def: defaultRotation, edit: rotationEdit,
  summary: (p) => `${p.ateliers.length} ateliers (${p.ateliers.map((a) => a.title).join(', ')}) · ${p.groups.length} groupes · ${p.durationMin} min` });
registerPreset('boxefps', { def: () => ({ durationMin: 6, ateliers: BX_ATELIERS.slice() }), edit: boxeEdit,
  summary: (p) => `${p.ateliers.length} ateliers · ${p.durationMin} min par rotation` });
