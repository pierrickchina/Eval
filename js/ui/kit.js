// Base commune des outils (2.0) : temps, battement unique, écran allumé, en-tête, onglets, menu ⋮,
// compteurs [−] [+], boutons segmentés et fenêtre de réglages. Chaque outil s'appuie dessus : même allure, même comportement.
import { app, go, render, back as navBack } from '../app.js';
import { h, btn, icon, iconBtn, openDialog, popMenu, toast } from './dom.js';
import { showHelp } from './help.js';
import { savePreset } from './presets.js';
import { TOOLS } from '../logic/activities.js';

// ---------- Temps ----------

/** mm:ss (h:mm:ss au-delà d'une heure). Un décompte (up = false) arrondit vers le haut : 00:01 reste jusqu'à zéro. */
export function clockText(ms, up = true) {
  const s = Math.max(0, up ? Math.floor(ms / 1000) : Math.ceil(ms / 1000));
  const h2 = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const p2 = (n) => String(n).padStart(2, '0');
  return h2 ? `${h2}:${p2(m)}:${p2(sec)}` : `${p2(m)}:${p2(sec)}`;
}

/** Chronomètre enregistrable { base, startedAt } : juste même si l'écran se verrouille (on part de l'heure). */
export const clk = {
  make: () => ({ base: 0, startedAt: null }),
  ms: (c, t = Date.now()) => (c?.base || 0) + (c?.startedAt ? t - c.startedAt : 0),
  on: (c) => !!c?.startedAt,
  start(c) { if (!c.startedAt) c.startedAt = Date.now(); },
  pause(c) { if (c.startedAt) { c.base = clk.ms(c); c.startedAt = null; } },
  toggle(c) { if (c.startedAt) clk.pause(c); else clk.start(c); },
  reset(c) { c.base = 0; c.startedAt = null; },
  /** Décompte de `total` ms : s'arrête pile à zéro. Vrai au moment où le temps est atteint. */
  ended(c, total) { if (c.startedAt && clk.ms(c) >= total) { c.base = total; c.startedAt = null; return true; } return false; },
};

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

// ---------- Écran toujours allumé ----------
// Demandé par l'écran tant qu'un temps tourne ; relâché en quittant l'écran ; repris au retour dans l'application.

let lock = null, wanted = false;
async function acquire() {
  if (lock || !wanted || !navigator.wakeLock || document.visibilityState !== 'visible') return;
  try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener?.('release', () => { lock = null; }); } catch { /* sans importance */ }
}
export function keepAwake(on = true) {
  wanted = on;
  if (on) acquire();
  else { try { lock?.release?.(); } catch { /* */ } lock = null; }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') acquire(); });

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
const toTab = (r, k, first) => { const { name, tab, ...p } = r; go(name, k === first ? p : { ...p, tab: k }); };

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

export function toolMenu({ items = [], settings, preset, danger = [], help, label = 'Options' } = {}) {
  const m = iconBtn('more', label, () => popMenu(m, cleanMenu([
    ...items, '-',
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
export function toolScreen(r, { cls = '', title, sub, tabs, bar = [], tools = [], menu = null, onBack, fallback, body, topCls = '' }) {
  const first = tabs ? tabs[0][0] : null;
  const cur = tabs ? tabOf(r, tabs) : null;
  const leave = () => leaveTool(r, fallback);
  const back = () => (tabs && cur !== first ? toTab(r, first, first) : onBack ? onBack(leave) : leave());
  const top = h('div', { class: `topbar ${topCls}` }, iconBtn('back', 'Retour', back, '', { 'data-back': '1' }),
    h('div', { class: 'grow evtitle' }, title instanceof Node ? title : h('h1', null, title), sub ? h('div', { class: 'sub' }, sub) : null),
    ...[bar].flat().filter(Boolean), menu);
  const row = tabs || [tools].flat().filter(Boolean).length
    ? h('div', { class: 'toolbar' }, tabs ? seg(tabs, cur, (k) => toTab(r, k, first)) : null, h('span', { class: 'grow' }), ...[tools].flat().filter(Boolean))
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
