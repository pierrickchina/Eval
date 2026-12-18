// Base commune des outils (2.0) : temps, battement unique, écran allumé, en-tête, onglets, menu ⋮,
// compteurs [−] [+], boutons segmentés et fenêtre de réglages. Chaque outil s'appuie dessus : même allure, même comportement.
import { app, go, render, back as navBack } from '../app.js';
import { h, btn, icon, iconBtn, openDialog, popMenu, toast } from './dom.js';
import { showHelp } from './help.js';
import { savePreset, PRESETS, presetOrDefault } from './presets.js';
import { TOOLS } from '../logic/activities.js';
import { pinButton } from './instances.js';

// ---------- Temps (calculs purs dans logic/clock.js) ----------
import { clk, clockText } from '../logic/clock.js';
export { clk, clockText };

/** Remplace le texte d'un élément seulement s'il change (pas de clignotement, pas de re-rendu). */
export const setText = (el, txt) => { if (el && el.textContent !== txt) el.textContent = txt; };

// ---------- Battement unique ----------
// Un seul minuteur pour toute l'application, rattaché à l'écran qui l'a demandé : il s'arrête tout seul quand on change d'écran.

let beat = null;
export function heartbeat(fn, ms = 250) {
  const view = app.route.name;
  if (beat && beat.view === view && beat.ms === ms) { beat.fn = fn; return; }
  stopBeat();
  const b = { view, ms, fn, id: 0 };
  b.id = setInterval(() => { if (app.route.name !== b.view) { stopBeat(); return; } b.fn(); }, ms);
  beat = b;
}
export function stopBeat() { if (beat) clearInterval(beat.id); beat = null; }
// 2.1 : au retour de veille, les minuteurs se remettent à l'heure tout de suite (sans attendre le prochain battement)
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && beat && app.route.name === beat.view) { try { beat.fn(); } catch { /* */ } } });

// ---------- Écran toujours allumé ----------
// Demandé par l'écran tant qu'un temps tourne ; relâché en quittant l'écran ; repris au retour dans l'application.

let lock = null, wanted = false, asked = false;
async function acquire() {
  if (lock || !wanted || !navigator.wakeLock || document.visibilityState !== 'visible') return;
  try { lock = await navigator.wakeLock.request('screen'); awakeChip(true); lock.addEventListener?.('release', () => { lock = null; awakeChip(false); }); } catch { /* sans importance */ }
}
/** 3.3 · Petit témoin gris discret en bas à gauche : l'écran est maintenu allumé. */
function awakeChip(on) {
  let el = document.querySelector('.awakechip');
  if (on && !el) document.body.append(el = h('div', { class: 'awakechip', title: 'Écran maintenu allumé', 'aria-label': 'Écran maintenu allumé' }, icon('sun', 16)));
  el?.classList.toggle('on', on);
}
export function keepAwake(on = true) {
  if (on) asked = true;
  wanted = on;
  if (on) acquire();
  else { try { lock?.release?.(); } catch { /* */ } lock = null; awakeChip(false); }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') acquire(); });
// À chaque rendu, l'écran redemande l'écran allumé s'il en a besoin (un chrono qui tourne) ; sinon on le relâche.
app.beforeRender = () => { asked = false; };
app.afterRender = () => { if (!asked && wanted) keepAwake(false); };

/** Appelé à chaque changement d'écran (app.onRoute) : plus de battement ni d'écran allumé hors de l'outil. */
let lastView = null;
export function screenChanged(route) {
  if (route.name === lastView) return;
  lastView = route.name;
  stopBeat(); keepAwake(false);
}

// ---------- Retour, onglets ----------

/** Écran de repli d'un outil : la classe d'où l'on vient, sinon l'accueil. */
export const fallbackOf = (r) => () => (r.from === 'classPage' && r.classId ? go('classPage', { id: r.classId }) : go('home'));
export const leaveTool = (r, fallback) => navBack(fallback || fallbackOf(r));

/** Onglet courant : il vit dans la route (r.tab) ; le premier est l'onglet principal (Retour y ramène d'abord). */
export function tabOf(r, items) {
  const keys = items.map((x) => x[0]);
  app.tabs = { first: keys[0] };
  return keys.includes(r.tab) ? r.tab : keys[0];
}
/**
 * 2.7 · Outils « à séance » (Tables, Terrains, Kivaou, Montée, VMA) : même rangée que les outils à cartes,
 * 🏠 Accueil (r.tab = 'seances' : cartes des séances, « Nouvelle séance ») puis l'onglet de la séance en cours.
 * L'outil s'ouvre toujours sur la séance en cours (rapide en classe).
 */
export function sessionTabs(r, label) {
  const home = r.tab === 'seances';
  const to = (tab) => { const { name, tab: _t, ...p } = r; go(name, tab ? { ...p, tab } : p); };
  return h('div', { class: 'insttabs', role: 'tablist' },
    h('button', { type: 'button', class: `insttab home ${home ? 'on' : ''}`, onClick: () => to('seances') }, icon('home', 16), 'Accueil'),
    h('div', { class: `insttab ${home ? '' : 'on'}` }, h('button', { type: 'button', class: 'insttabt', onClick: () => to(null) }, label)));
}
/** 2.8 · Grande tuile « + Nouvelle… » : de la taille d'une carte, toujours en tête de l'accueil d'un outil. */
export const newTile = (label, hint, onClick) => h('button', { type: 'button', class: 'newtile', onClick },
  h('span', { class: 'newplus' }, icon('plus', 28)), h('span', { class: 'newtxt' }, h('b', null, label), hint ? h('small', null, hint) : null));
export const newSessionBtn = (label, hint, onClick) => h('div', { class: 'instnew' }, newTile(label, hint, onClick));
const toTab = (r, k, first) => { const { name, tab: _t, ...p } = r; go(name, k === first ? p : { ...p, tab: k }); };

// ---------- Petits contrôles ----------

/** Boutons segmentés : items [[valeur, libellé]], cur = valeur choisie. */
export const seg = (items, cur, pick, cls = '') => h('div', { class: `seg ${cls}` }, items.filter(Boolean).map(([k, l]) =>
  h('button', { type: 'button', class: cur === k ? 'on' : '', 'aria-pressed': String(cur === k), onClick: () => pick(k) }, l)));

/** Compteur tactile [−] valeur [+], plus sûr au doigt qu'un champ numérique. */
export function stepper(label, value, set, { min = 0, max = 99, step = 1, unit = '', text, big = false, disabled = false } = {}) {
  return h('div', { class: `stepper ${big ? 'big' : ''}`, role: 'group', 'aria-label': label },
    h('button', { type: 'button', 'aria-label': `${label} : moins`, disabled: disabled || value <= min, onClick: () => set(Math.max(min, +(value - step).toFixed(2))) }, icon('minus', big ? 20 : 18)),
    h('output', null, text ?? `${value}${unit}`),
    h('button', { type: 'button', 'aria-label': `${label} : plus`, disabled: disabled || value >= max, onClick: () => set(Math.min(max, +(value + step).toFixed(2))) }, icon('plus', big ? 20 : 18)));
}
/** Ligne de réglage : libellé, contrôle, complément éventuel (cadenas, note). */
export const optRow = (label, control, extra = null) => h('div', { class: 'ctrow' }, h('span', { class: 'ctl' }, label), control, extra || h('span'));
/** Case à cocher large, avec une note facultative. */
export const checkRow = (label, checked, set, note = null) => h('label', { class: 'row checkrow' },
  h('input', { type: 'checkbox', class: 'bigchk', checked, onChange: (e) => set(e.target.checked) }),
  h('span', null, label, note ? h('small', { class: 'muted' }, note) : null));

// ---------- Menu ⋮ : mêmes entrées, même ordre dans tous les outils ----------
// 1. actions propres à l'outil · 2. Réglages… · 3. Enregistrer comme préréglage · 4. actions « danger » (remise à zéro…) · 5. Aide

// 3.6 : main = réglage le plus important de l'outil, à cocher directement dans ⋮ ({ label, on, toggle })
export function toolMenu({ items = [], settings, preset, danger = [], help, label = 'Options', main = null } = {}) {
  const m = iconBtn('more', label, () => popMenu(m, cleanMenu([
    ...items, '-',
    main ? { label: `${main.on ? '☑' : '☐'} ${main.label}`, onClick: main.toggle } : null,
    settings ? { label: 'Réglages…', onClick: settings } : null,
    preset ? { label: 'Enregistrer comme préréglage', onClick: () => presetSave(preset.tool, preset.value()) } : null,
    '-', ...danger, '-',
    help ? { label: 'Aide', onClick: () => showHelp(help) } : null,
  ])), 'boxed');
  return m;
}
/** Retire les séparateurs en trop (au début, à la fin, doublés). */
function cleanMenu(list) {
  const out = [];
  for (const it of list) { if (!it) continue; if (it === '-' && (!out.length || out.at(-1) === '-')) continue; out.push(it); }
  while (out.at(-1) === '-') out.pop();
  return out;
}
export async function presetSave(tool, value) {
  await savePreset(null, tool, value);
  toast(`Préréglage ${TOOLS[tool]?.label || tool} enregistré (Réglages › Préréglages).`);
}

// ---------- En-tête d'un outil ----------
/**
 * Écran d'outil complet : bandeau (retour, titre, sous-titre, actions, ⋮), ligne d'onglets sous le bandeau, contenu.
 * tabs : [[clé, libellé]] ; la ligne d'onglets reçoit aussi `tools` (boutons du moment, à droite).
 * onBack(leave) : appelé seulement depuis l'onglet principal (ex. confirmer l'arrêt d'un chrono), leave() quitte.
 */
export function toolScreen(r, { cls = '', title, sub, tabs, tabsNode = null, bar = [], tools = [], menu = null, onBack, fallback, body, topCls = '', tabsBack = true, afterTabs = null, onRename = null }) {
  // 2.7.1 : outil ouvert depuis la Séance du jour → ses onglets laissent la place à « Séance du jour » + onglets temporaires
  app.tdSync?.(r); // 3.1 : la carte affichée rejoint les onglets de la séance (voir todayView)
  if (r.td && app.tdTabsNode) tabsNode = app.tdTabsNode(r);
  const first = tabs ? tabs[0][0] : null;
  const cur = tabs ? tabOf(r, tabs) : null;
  if (!tabsBack) app.tabs = null; // 2.7.1 : onglets « de choix » (niveaux d'un modèle) : ← quitte l'écran
  // 2.8 : 📌 dans tous les outils ouverts depuis une classe (ceux qui ne le placent pas eux-mêmes)
  const bars = [bar].flat().filter(Boolean);
  if (TOOLS[r.name] && !['sequence', 'interclasses'].includes(r.name) && !bars.some((x) => x.classList?.contains('seapin'))) bars.unshift(pinButton(r, { type: r.name, label: TOOLS[r.name].label }));
  const leave = () => leaveTool(r, fallback);
  const back = () => (tabs && tabsBack && cur !== first ? toTab(r, first, first) : onBack ? onBack(leave) : leave());
  const top = h('div', { class: `topbar ${topCls}` }, iconBtn('back', 'Retour', back, '', { 'data-back': '1' }),
    h('div', { class: 'grow evtitle' }, title instanceof Node ? title : onRename ? h('h1', null, h('button', { type: 'button', class: 'evedit', title: 'Renommer', onClick: onRename }, title)) : h('h1', null, title), /* 3.6 : toucher le nom pour le changer */ sub ? h('div', { class: 'sub' }, sub) : null),
    ...bars.filter(Boolean), menu);
  // 2.4 : tabsNode = onglets d'instances (Accueil + onglets temporaires) ; ils précèdent les onglets de l'instance
  const row = tabs || tabsNode || [tools].flat().filter(Boolean).length
    ? h('div', { class: 'toolbar' }, tabsNode, tabs ? seg(tabs, cur, (k) => toTab(r, k, first)) : null, afterTabs, tabs || tabsNode ? h('span', { class: 'grow' }) : null, ...[tools].flat().filter(Boolean))
    : null;
  return h('div', { class: `main tool ${cls}` }, top, row, ...[body].flat().filter(Boolean));
}

// ---------- Réglages : une seule fenêtre, le même éditeur partout ----------
/**
 * edit(S, repaint) → contenu de l'éditeur (S est une copie de travail).
 * Dans un outil : fenêtre « Réglages » avec la case « Enregistrer aussi comme préréglage ».
 */
export function settingsDialog({ title = 'Réglages', value, edit, onSave, preset = null, toPreset = (S) => S, wide = true }) {
  const S = JSON.parse(JSON.stringify(value));
  let asPreset = false;
  const box = h('div', { class: 'dlg-body setbody' });
  const repaint = () => box.replaceChildren(...[edit(S, repaint)].flat().filter(Boolean));
  repaint();
  openDialog({ title, wide, body: [box, preset ? checkRow(`Enregistrer aussi comme préréglage ${TOOLS[preset]?.label || ''}`, false, (v) => { asPreset = v; }, ' — réglages de départ pour toute l\'équipe EPS') : null],
    actions: [{ label: 'Annuler' }, { label: 'Enregistrer', primary: true, onClick: async () => {
      if (await onSave(S) === false) return false;
      if (asPreset) await presetSave(preset, toPreset(JSON.parse(JSON.stringify(S))));
      render();
    } }] });
}
/** 2.8 · Réglages d'un outil sans réglages propres (Tables, Rings, Équipes) : on règle directement son préréglage. */
export const presetSettings = (tool) => () => settingsDialog({ title: `Réglages · ${TOOLS[tool]?.label || tool}`, value: presetOrDefault(tool),
  edit: (S, repaint) => [PRESETS[tool].edit(S, repaint), h('p', { class: 'muted small' }, 'Réglages de départ, partagés avec l\'équipe EPS (aussi dans Réglages › Préréglages).')],
  onSave: (S) => presetSave(tool, S) });
/** Même éditeur, en place (Réglages › Préréglages) : chaque changement est enregistré aussitôt. */
export function inlineEditor(value, edit, commit) {
  const S = JSON.parse(JSON.stringify(value));
  const box = h('div', { class: 'setbody inline' });
  const save = () => commit(JSON.parse(JSON.stringify(S)));
  const repaint = () => { box.replaceChildren(...[edit(S, repaint)].flat().filter(Boolean)); save(); };
  box.replaceChildren(...[edit(S, repaint)].flat().filter(Boolean));
  box.addEventListener('change', () => setTimeout(save, 0)); // champs texte, cases à cocher
  return box;
}

export { btn, icon, h };

/**
 * 2.6 · Règle 8 de la charte : chaque carte créée (séance, groupe, tournoi, table…) reçoit une couleur pastel « au hasard »,
 * tirée de son identifiant : elle ne change jamais, et deux cartes voisines n'ont pas la même (prev = teinte de la voisine).
 */
const HUES = [205, 150, 30, 275, 350, 95, 185, 50, 320, 240, 120, 10];
export function pastelHue(seed, prev = null) {
  let n = 0; for (const ch of String(seed)) n = (n * 31 + ch.charCodeAt(0)) >>> 0;
  let hue = HUES[n % HUES.length];
  if (hue === prev) hue = HUES[(n + 1) % HUES.length];
  return hue;
}
/** Attributs d'une carte pastel (classe + teinte), à fusionner dans h(). */
export const pastel = (hue) => ({ '--pc': hue });

/** 2.2 : bloc de réglages (titre discret) ; more = true → bloc « Plus de réglages » replié par défaut. */
export function block(title, children, { more = false } = {}) {
  const kids = [children].flat(9).filter(Boolean);
  if (more) return h('details', { class: 'kblock more' }, h('summary', null, title || 'Plus de réglages'), h('div', { class: 'kbody' }, kids));
  return h('section', { class: 'kblock' }, title ? h('div', { class: 'ktitle' }, title) : null, h('div', { class: 'kbody' }, kids));
}

/**
 * 2.3 · Liste commune des séances enregistrées d'un outil (Tables, Rings, Terrains, Kivaou, Défi…).
 * items : [{ id, date, title?, lines: [texte…], done?: bool, current?: bool, open(), remove()?, extra? }]
 * Une carte par séance : date en gros, résumé, badge « En cours » / « Terminée », ⋮ Supprimer.
 */
export function sessionCards(items, { empty = 'Pas encore de séance enregistrée.', add = null } = {}) {
  // 2.8 : add = tuile(s) « + Nouvelle… » (newTile), placées en tête des cartes, même quand il n'y en a pas encore
  const tiles = add ? h('div', { class: 'instnew' }, [add].flat().filter(Boolean)) : null;
  if (!items.length) return tiles ? h('div', { class: 'sescards' }, tiles, h('p', { class: 'sesempty' }, empty)) : h('div', { class: 'empty' }, h('p', null, empty));
  const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  const JOURS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
  let prevHue = null;
  const card = (x) => {
    const hue = prevHue = pastelHue(x.id || x.title, prevHue);
    const d = x.date ? new Date(`${x.date}T12:00:00`) : null;
    const items = x.menu || (x.remove ? [{ label: 'Supprimer la séance', danger: true, onClick: x.remove }] : null);
    const more = items ? iconBtn('more', 'Actions', (e) => { e.stopPropagation(); popMenu(more, items); }, 'sm') : null;
    // 2.8 (P7) : un appui long ouvre le menu de la carte (comme ⋮)
    let timer = null, fired = false, at = null;
    const cancel = () => { clearTimeout(timer); timer = null; };
    const press = items ? {
      onPointerdown: (e) => { fired = false; at = [e.clientX, e.clientY]; cancel(); timer = setTimeout(() => { fired = true; navigator.vibrate?.(15); popMenu(more, items); }, 550); },
      onPointermove: (e) => { if (timer && at && Math.hypot(e.clientX - at[0], e.clientY - at[1]) > 10) cancel(); },
      onPointerup: cancel, onPointercancel: cancel, onPointerleave: cancel,
      onContextmenu: (e) => e.preventDefault(),
    } : {};
    return h('div', { class: `sescard pastel ${x.current ? 'current' : ''}`, style: pastel(hue), role: 'button', tabindex: 0, ...press, onClick: () => { if (fired) { fired = false; return; } x.open(); }, onKeydown: (e) => { if (e.key === 'Enter') x.open(); } },
      d ? h('div', { class: 'sesdate' }, h('small', null, JOURS[d.getDay()]), h('b', null, String(d.getDate())), h('small', null, MOIS[d.getMonth()])) : null,
      h('div', { class: 'sesbody' }, h('div', { class: 'sestitle' }, x.title || 'Séance',
        x.current ? h('span', { class: 'sesbadge cur' }, x.curLabel || 'Aujourd\'hui') : null,
        x.done === true ? h('span', { class: 'sesbadge done' }, 'Terminée') : x.done === false ? h('span', { class: 'sesbadge open' }, 'En cours') : null),
      (x.lines || []).filter(Boolean).length ? h('div', { class: 'seslines' }, x.lines.filter(Boolean).map((l) => h('span', null, l))) : null, x.extra || null),
      more, h('span', { class: 'seschev' }, icon('next', 20)));
  };
  return h('div', { class: 'sescards' }, tiles, items.map(card));
}

// 3.2.1 · Ordre figé des onglets Correction : la ligne qu'on corrige ne bouge pas sous le doigt.
// L'ordre est pris au premier affichage (ou en touchant « Retrier ») ; les nouvelles lignes vont à la fin.
const FROZEN = new Map();
export function frozenSort(id, rows, keyOf, cmp) {
  const fresh = [...rows].sort(cmp).map(keyOf);
  let order = FROZEN.get(id);
  if (!order) { order = fresh; FROZEN.set(id, order); }
  const pos = new Map(order.map((k, i) => [k, i]));
  const out = [...rows].sort((a, b) => (pos.get(keyOf(a)) ?? 1e9) - (pos.get(keyOf(b)) ?? 1e9));
  const moved = out.map(keyOf).join('|') !== fresh.join('|');
  return { rows: out, moved, resort: () => FROZEN.delete(id) };
}
export const resortAll = (prefix) => { for (const k of [...FROZEN.keys()]) if (k.startsWith(prefix)) FROZEN.delete(k); };
