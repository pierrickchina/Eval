// Fondations 1.6 : « Reprendre où j'en étais », outils épinglés, affichage (texte / contraste),
// visite guidée, classe de démonstration, partage d'un modèle d'évaluation par petit fichier.
import { app, go, render, syncChip } from '../app.js';
import { h, btn, icon, openDialog, toast, download } from './dom.js';
import { uid, schoolYear } from '../util.js';
import { newActivity, activitiesOf, TOOLS, activityEvals } from '../logic/activities.js';
import { classIconSvg, classIconOf, asLogo as asMiniLogo } from './classIcon.js';
import { openActivity } from './carnet.js';
import { menuButton } from './drawer.js';

// ---------- Affichage et confort (réglages généraux, mémorisés sur cette tablette) ----------

const DISPLAY_KEY = 'eps-display';
const DISPLAY_DEFAULTS = { text: 'normal', contrast: false, theme: 'light', font: 'system', motion: 'normal', vibrate: true, sound: true };
export function getDisplay() {
  try { return { ...DISPLAY_DEFAULTS, ...(JSON.parse(localStorage.getItem(DISPLAY_KEY) || '{}')) }; } catch { return { ...DISPLAY_DEFAULTS }; }
}
export function applyDisplay(d = getDisplay()) {
  const el = document.documentElement;
  el.dataset.text = d.text;
  el.dataset.contrast = d.contrast ? 'high' : '';
  // 2.7.1 : deux thèmes, clair pastel et sombre « gymnase » (l'ancien « sombre doux » devient gymnase)
  const dark = d.theme === 'gym' || d.theme === 'dark';
  el.dataset.theme = dark ? 'dark' : d.theme;
  el.dataset.gym = dark ? '1' : '';
  el.dataset.font = d.font;            // system = habituelle, lisible = DejaVu Sans (embarquée, hors connexion)
  el.dataset.motion = d.motion;        // reduced = pas de clignotement ni d'animation
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = dark ? '#0e1014' : '#f7f5f1';
}
export function setDisplay(patch) {
  const d = { ...getDisplay(), ...patch };
  try { localStorage.setItem(DISPLAY_KEY, JSON.stringify(d)); } catch { /* ignore */ }
  applyDisplay(d);
}
export function displayPanel() {
  const d = getDisplay();
  const seg = (items, cur, key) => h('div', { class: 'seg', style: { margin: '6px 0 12px' } }, items.map(([k, l]) => h('button', { type: 'button', class: cur === k ? 'on' : '', 'aria-pressed': String(cur === k), onClick: () => { setDisplay({ [key]: k }); render(); } }, l)));
  // values : [valeur cochée, valeur décochée] quand le réglage n'est pas un simple oui/non
  const check = (label, key, on, note, values = [true, false]) => h('label', { class: 'row', style: { minHeight: '44px' } },
    h('input', { type: 'checkbox', class: 'bigchk', checked: on, onChange: (e) => { setDisplay({ [key]: values[e.target.checked ? 0 : 1] }); if (key === 'vibrate' && e.target.checked) buzz('tap'); if (key === 'sound' && e.target.checked) buzz('change'); render(); } }),
    h('span', null, label, note ? h('small', { class: 'muted', style: { display: 'block' } }, note) : null));
  return h('div', { class: 'panel' }, h('h3', null, 'Affichage et confort'),
    h('div', { class: 'muted small' }, 'Thème'),
    seg([['light', 'Clair pastel'], ['gym', 'Sombre gymnase']], d.theme === 'dark' ? 'gym' : d.theme, 'theme'),
    d.theme === 'gym' || d.theme === 'dark' ? h('p', { class: 'muted small', style: { margin: '-6px 0 10px' } }, 'Très contrasté, pour un gymnase lumineux ou une tablette posée loin : fond noir, textes blancs, couleurs vives.') : null,
    h('div', { class: 'muted small' }, 'Taille du texte'),
    seg([['normal', 'Normal'], ['large', 'Grand'], ['xlarge', 'Très grand']], d.text, 'text'),
    h('div', { class: 'muted small' }, 'Police'),
    seg([['system', 'Habituelle'], ['lisible', 'Très lisible']], d.font, 'font'),
    check('Contraste renforcé', 'contrast', d.contrast),
    check('Réduire les animations', 'motion', d.motion === 'reduced', 'Pas de clignotement ni d\'effet de mouvement.', ['reduced', 'normal']),
    h('h3', { style: { marginTop: '14px' } }, 'Vibrations et sons'),
    check('Vibrations', 'vibrate', d.vibrate, 'Petite vibration à chaque point marqué, plus longue au changement et à la fin du temps.'),
    check('Sons', 'sound', d.sound, 'Bip au moment du changement et à la fin du temps, dans tous les outils. Les bips du test VMA sonnent toujours.'));
}

// ---------- Vibrations et sons ----------

let audio = null;
function tone(freq, ms, at = 0) {
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
    const t0 = audio.currentTime + at / 1000;
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.35, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + ms / 1000);
    o.connect(g).connect(audio.destination); o.start(t0); o.stop(t0 + ms / 1000 + 0.05);
  } catch { /* pas de son disponible */ }
}
/**
 * Retour tactile et sonore, le même dans tous les outils (2.0).
 *  tap    point marqué, élève touché            · vibration courte
 *  undo   point retiré, correction             · double vibration légère
 *  change moment du changement, départ, rotation · 2 bips
 *  end    fin du temps                          · 3 bips descendants, longue vibration
 *  error  action impossible                     · 2 bips graves
 *  ready  « attention, ça part »                · 1 bip court
 *  go     top départ (test VMA)                 · 1 bip aigu
 *  leg    fin d'un aller de 20 m (test VMA)     · 1 bip
 *  stage  changement de palier (test VMA)       · 3 bips montants
 * Les signaux du test VMA sont indispensables au test : ils sonnent même si les sons sont coupés.
 */
const SIGNALS = {
  tap: { vib: 15 },
  undo: { vib: [10, 50, 10] },
  change: { vib: [80, 90, 80], tones: [[880, 180], [880, 180, 260]] },
  end: { vib: [300, 150, 300], tones: [[660, 400], [660, 400, 520], [520, 700, 1040]] },
  error: { vib: [60, 40, 60], tones: [[220, 180], [220, 260, 230]] },
  ready: { vib: 20, tones: [[660, 120]] },
  go: { vib: 80, tones: [[1046, 350]], always: true },
  leg: { tones: [[880, 160]], always: true },
  stage: { vib: [80, 90, 80], tones: [[988, 150], [988, 150, 200], [1318, 300, 400]], always: true },
  stop: { vib: [300, 150, 300], tones: [[520, 900]], always: true },
};
export function buzz(kind) {
  const d = getDisplay(), sg = SIGNALS[kind];
  if (!sg) return;
  if (d.vibrate && sg.vib && navigator.vibrate) { try { navigator.vibrate(sg.vib); } catch { /* ignore */ } }
  if (sg.tones && (d.sound || sg.always)) for (const [f, ms, at] of sg.tones) tone(f, ms, at || 0);
}

// ---------- Reprendre où j'en étais ----------

const RESUME_KEY = 'eps-resume';
const RESUMABLE = new Set(['eval', 'classPage', 'equipes']);
/** Appelé par go() : mémorise le dernier écran « de travail » (jamais un écran d'accueil ou de réglages). */
export function noteRoute(route) {
  welcome(route);
  if (!RESUMABLE.has(route.name)) return;
  if (route.name === 'equipes' && !route.setId) return;
  try { localStorage.setItem(RESUME_KEY, JSON.stringify({ ...route, at: Date.now() })); } catch { /* ignore */ }
}
/** Retourne { route, label } si l'élément existe toujours, sinon null. */
export function resumeInfo() {
  let r;
  try { r = JSON.parse(localStorage.getItem(RESUME_KEY) || 'null'); } catch { r = null; }
  if (!r) return null;
  const repo = app.repo;
  if (r.name === 'eval') {
    const ev = repo.get('evaluations', r.id);
    if (!ev || ev.deleted) return null;
    return { route: r, label: `${ev.title?.trim() || ev.model.activity} · ${ev.classInfo?.name || ''}` };
  }
  if (r.name === 'classPage') {
    const c = repo.get('classes', r.id);
    return c && !c.deleted ? { route: r, label: `Classe ${c.name}` } : null;
  }
  if (r.name === 'equipes') {
    const c = r.scope === 'act' ? repo.get('classes', r.classId) : null;
    const act = c ? activitiesOf(c).find((a) => a.id === r.actId) : null;
    const set = act ? act.equipes?.sets?.find((s) => s.id === r.setId)
      : repo.list('freetools').map((x) => x.set).find((s) => s?.id === r.setId);
    return set ? { route: r, label: `Équipes · ${set.name}` } : null;
  }
  return null;
}
export function resumeChip({ compact = false } = {}) {
  const info = resumeInfo();
  if (!info) return null;
  const { at: _a, ...route } = info.route;
  return h('button', { type: 'button', class: `chip resume ${compact ? 'compact' : ''}`, title: info.label, onClick: () => go(route.name, route) }, icon('resume', 18), h('span', null, h('b', null, 'Reprendre'), h('small', null, info.label)));
}

// ---------- Dernière tâche d'une classe (raccourci sur la carte de l'accueil) ----------

/** Dernière chose faite avec cette classe : dernière évaluation modifiée ou dernier outil utilisé. { label, route } ou null. */
export function lastTask(cls) {
  const evals = app.repo.list('evaluations').filter((e) => !e.deleted && e.classId === cls.id);
  let best = null;
  for (const a of activitiesOf(cls)) {
    for (const ev of activityEvals(evals, cls, a)) {
      const t = ev.updatedAt || ev.createdAt || 0;
      if (!best || t > best.t) best = { t, label: `${a.name} · ${ev.title?.trim() || 'Évaluation'}`, route: { name: 'eval', id: ev.id, from: 'classPage', classId: cls.id } };
    }
    for (const tool of a.tools) {
      if (tool.type === 'evaluation' || !TOOLS[tool.type]?.available || !tool.lastUsed || tool.lastUsed === tool.addedAt) continue;
      if (!best || tool.lastUsed > best.t) best = { t: tool.lastUsed, label: `${a.name} · ${TOOLS[tool.type].label}`, route: { name: TOOLS[tool.type].route, from: 'classPage', classId: cls.id, scope: 'act', actId: a.id } };
    }
  }
  return best;
}

// ---------- Outils épinglés ----------

export const pinnedTools = () => (app.repo.getMeta('pinnedTools', null) || []) // aucun favori au départ
  .filter((t) => TOOLS[t]?.available && TOOLS[t].free);
export function togglePin(type) {
  const cur = pinnedTools();
  return app.repo.setMeta('pinnedTools', cur.includes(type) ? cur.filter((t) => t !== type) : [...cur, type]);
}
export function openFreeTool(type) { go(TOOLS[type].route, { from: 'home', scope: 'free' }); }

// ---------- Visite guidée ----------

const TOUR = [
  ['Bienvenue', 'PEPS fonctionne sans connexion. Vos classes, évaluations et outils restent sur cette tablette ; pensez à la sauvegarde (bouton « Sauvegarder » de l\'accueil).'],
  ['Les classes', 'Chaque classe a un carnet de bord : des activités (handball, badminton…) qui contiennent des outils — Évaluation, Chronomètre, Équipes. Le « + » d\'une activité ajoute un outil.'],
  ['Les outils libres', 'Onglet « Outils » : les outils pour toutes les activités, puis ceux propres à une activité. Le cœur ♥ met un outil en favori, en tête de la liste.'],
  ['Aide et retour', 'Le menu ⋮ de chaque outil a toujours les mêmes entrées : Réglages, Enregistrer comme préréglage, Aide. Retour ramène d\'abord à l\'onglet principal. Après une suppression ou un tirage, un bouton « Annuler » apparaît quelques secondes.'],
];
export function startTour(done) {
  let i = 0;
  const body = h('div', null);
  const dots = () => h('div', { class: 'tourdots' }, TOUR.map((_, k) => h('span', { class: k === i ? 'on' : '' })));
  const dlg = openDialog({ title: '', body, actions: [] });
  const paint = () => {
    body.replaceChildren(
      h('h2', { style: { margin: '0 0 8px' } }, TOUR[i][0]), h('p', { class: 'dlg-msg' }, TOUR[i][1]), dots(),
      h('div', { class: 'row', style: { justifyContent: 'flex-end', marginTop: '14px' } },
        btn('Passer', { onClick: () => finish() }),
        i > 0 ? btn('Précédent', { onClick: () => { i--; paint(); } }) : null,
        btn(i === TOUR.length - 1 ? 'Terminer' : 'Suivant', { cls: 'primary', onClick: () => (i === TOUR.length - 1 ? finish() : (i++, paint())) })));
  };
  const finish = async () => { dlg.close(); await app.repo.setMeta('tourDone', true); done?.(); };
  paint();
}
/** Visite guidée : seulement sur une installation vide (jamais pour quelqu'un qui a déjà ses données). */
export function maybeTour() {
  try { if (localStorage.getItem('eps-skip-tour')) return; } catch { /* ignore */ }
  const r = app.repo;
  if (r.getMeta('tourDone', false) || r.list('classes').length || r.list('evaluations').length || r.list('models').some((m) => !m.library)) return;
  // 2.9 : la Prise en main (Drive, équipe EPS, classes) remplace la visite guidée
  r.setMeta('tourDone', true);
  import('./help.js').then((m) => m.showPriseEnMain());
}

// ---------- Classe de démonstration ----------

const DEMO_NAMES = ['Léa', 'Samir', 'Chloé D', 'Chloé F', 'Noah', 'Inès', 'Adam', 'Jade', 'Yanis', 'Maëlys', 'Hugo', 'Aya', 'Lucas', 'Sofia', 'Ilyes', 'Emma', 'Tom', 'Nour', 'Léo', 'Zoé'];
export async function createDemo() {
  const repo = app.repo;
  if (repo.list('classes').some((c) => c.demo)) return toast('La classe de démonstration existe déjà.');
  const cls = {
    id: uid(), name: '5e DÉMO', level: '5e', color: '#cfe3ff', year: schoolYear(), demo: true,
    students: DEMO_NAMES.map((n) => { const m = n.match(/^(.+?)\s+([A-Z])$/); return { id: uid(), first: m ? m[1] : n, initial: m ? m[2] : '', active: true }; }),
    createdAt: Date.now(),
  };
  cls.activities = [newActivity('Handball (démo)', ['evaluation', 'chrono', 'equipes'], Date.now(), '#d6efd2')];
  await repo.save('classes', cls);
  toast('Classe de démonstration créée. Vous pouvez la supprimer à tout moment (Réglages › Classes).');
  go('classPage', { id: cls.id });
}
export function demoPanel() {
  const has = app.repo.list('classes').some((c) => c.demo);
  return h('div', { class: 'panel' }, h('h3', null, 'Découvrir l\'application'),
    h('div', { class: 'row wrap' },
      btn('Prise en main', { icon: 'help', cls: 'primary', onClick: () => import('./help.js').then((m) => m.showPriseEnMain()) }), // 2.9 : remplace la visite guidée
      btn('Revoir la visite guidée', { onClick: () => startTour() }),
      has ? null : btn('Créer une classe de démonstration', { onClick: createDemo })),
    h('p', { class: 'muted small', style: { margin: '8px 0 0' } }, 'La classe de démonstration contient des prénoms fictifs : parfaite pour essayer les équipes et le chronomètre sans toucher à vos vraies classes.'),
    // 3.2 : afficher ou cacher les classes de démonstration et d'essai (elles restent dans Réglages › Classes)
    h('label', { class: 'row checkrow', style: { marginTop: '10px' } }, h('input', { type: 'checkbox', class: 'bigchk', checked: app.repo.getMeta('showDemo', true) !== false,
      onChange: async (e) => { await app.repo.setMeta('showDemo', e.target.checked); toast(e.target.checked ? 'Classes de démonstration affichées.' : 'Classes de démonstration cachées (rien n\'est supprimé).'); } }),
      h('span', null, h('b', null, 'Afficher les classes de démonstration'), h('small', { class: 'muted' }, ' — et les classes cochées « Classe d\'essai » ; cachées, elles disparaissent de l\'accueil et du menu ☰ sans être supprimées.'))));
}

// ---------- Partage d'un modèle d'évaluation (fichier léger, aucune donnée d'élève) ----------

const MODEL_TYPE = 'eps-modele';
export function modelToFile(m) {
  return JSON.stringify({ type: MODEL_TYPE, version: 1, model: { name: m.name, activity: m.activity, levels: m.levels } });
}
export async function shareModel(m) {
  const text = modelToFile(m);
  const name = `modele-${(m.activity || 'eval').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
  try {
    const file = new File([text], name, { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: `Modèle ${m.activity}` }); return; }
  } catch (e) { if (e?.name === 'AbortError') return; }
  download(name, text);
}
export function parseModelFile(text) {
  let o; try { o = JSON.parse(text); } catch { throw new Error('Fichier illisible.'); }
  if (o?.type !== MODEL_TYPE || !o.model?.levels) throw new Error('Ce fichier n\'est pas un modèle d\'évaluation EPS.');
  const m = o.model;
  for (const lv of Object.values(m.levels)) for (const c of lv.competences || []) c.id = uid(); // nouveaux identifiants
  return { id: uid(), name: String(m.name || 'Modèle importé'), activity: String(m.activity || ''), levels: m.levels, createdAt: Date.now() };
}
export function importModelButton(after) {
  const input = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onChange: async (e) => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    try { const m = parseModelFile(await f.text()); await app.repo.save('models', m); toast(`Modèle « ${m.activity} » ajouté.`); after?.(); } catch (err) { toast(err.message); }
  } });
  return [input, btn('Recevoir un modèle (fichier)', { icon: 'upload', onClick: () => input.click() })];
}

// ---------- Première ouverture d'un outil (1.12) : 3 cartes courtes, une seule fois ----------
const WELCOMED = new Set();
function welcome(route) {
  const type = Object.keys(TOOLS).find((k) => TOOLS[k].route === route.name && TOOLS[k].help);
  if (!type || WELCOMED.has(type)) return;
  try { if (localStorage.getItem('eps-skip-tour') || localStorage.getItem('eps-skip-welcome')) return; } catch { /* */ }
  const seen = app.repo?.getMeta('seenTools', []) || [];
  if (seen.includes(type)) return;
  WELCOMED.add(type);
  app.repo.setMeta('seenTools', [...seen, type]);
  setTimeout(() => {
    if (app.route.name !== route.name) return;
    const t = TOOLS[type];
    openDialog({ title: t.label, wide: true, body: h('div', { class: 'welcards' }, t.help.slice(0, 3).map((line, i) => h('div', { class: 'welcard', style: { '--tc': t.color } }, h('span', { class: 'welnum' }, String(i + 1)), h('p', null, line)))),
      actions: [{ label: 'C\'est parti', primary: true }] });
  }, 250);
}

// ---------- En-tête d'un outil de classe (1.13) : couleur de l'activité + petite icône de la classe ----------
export function decorateTopbar(view, route) {
  const bar = view.querySelector?.('.topbar');
  // 2.4 : bouton ☰ (menu) au début de chaque bandeau
  if (bar && !bar.querySelector('.menubtn')) bar.prepend(menuButton());
  // 2.8 (P1) : état de la synchro d'un coup d'œil, sur chaque écran (toucher : Réglages › Sauvegarde)
  if (bar && !bar.querySelector('.syncchip') && route.name !== 'selfEval') {
    const chip = syncChip(); chip.dataset.mini = '1'; chip.classList.add('mini'); chip.setAttribute('aria-label', chip.title);
    const title = bar.querySelector('.evtitle')?.closest('.grow') || bar.querySelector('.grow');
    if (title) title.after(chip);
  }
  // 3.1 · « Où suis-je ? » : une couleur discrète par espace (classe = sa couleur, AS, outil libre, accueil et réglages)
  document.documentElement.dataset.space = spaceOf(route);
  if (bar && !route.classId && route.name !== 'classPage' && !bar.classList.contains('spacebar')) {
    const sp = document.documentElement.dataset.space;
    if (sp === 'free' || sp === 'home') bar.classList.add('spacebar', sp);
    // fil d'Ariane d'un outil libre : « Outils › » devant le sous-titre, sur la même ligne (le titre garde sa place)
    const sub = sp === 'free' ? bar.querySelector('.evtitle .sub') : null;
    if (sub && !sub.querySelector('.crumb')) sub.prepend(h('button', { type: 'button', class: 'crumb', onClick: () => go('home', { tab: 'tools' }) }, 'Outils'), h('span', { class: 'crumbsep' }, '›'));
  }
  if (!bar || bar.classList.contains('actbar')) return;
  // 2.3 : la page d'une classe et tous ses outils prennent la couleur de la classe
  if (route.name === 'classPage') {
    const cls = app.repo.get('classes', route.id);
    if (!cls || cls.as) return;
    bar.classList.add('actbar', 'clsbar'); bar.style.setProperty('--ac', classTint(cls.color));
    const title = bar.querySelector('.evtitle');
    if (title) title.before(h('span', { class: 'barcls' }, classIconSvg(classIconOf(cls), 34)));
    return;
  }
  if (!route.classId) return;
  const cls = app.repo.get('classes', route.classId);
  if (!cls) return;
  const act = route.actId ? cls.activities?.find((a) => a.id === route.actId) : null;
  bar.classList.add('actbar'); bar.style.setProperty('--ac', cls.as ? '#e59a7a' : classTint(cls.color));
  const title = bar.querySelector('.evtitle, h1')?.closest('.grow') || bar.querySelector('.grow');
  if (title) title.before(h('span', { class: 'barcls', title: cls.name }, cls.as ? asMiniLogo(34) : classIconSvg(classIconOf(cls), 34)));
  // 2.3 : fil d'Ariane « 4e A › Handball » : chaque mot ramène à son écran
  const sub = bar.querySelector('.evtitle .sub');
  const toClass = () => go('classPage', { id: cls.id, tab: 'hub' });
  const toAct = () => { if (act) openActivity(cls.id, act.id); go('classPage', { id: cls.id, tab: 'hub' }); };
  const crumbs = h('nav', { class: 'crumbs', 'aria-label': 'Fil d\'Ariane' },
    h('button', { type: 'button', class: 'crumb', onClick: toClass }, cls.as ? 'AS' : cls.name),
    act ? [h('span', { class: 'crumbsep' }, '›'), h('button', { type: 'button', class: 'crumb', onClick: toAct }, act.name.replace(/\s*·\s*AS$/, ''))] : null);
  // ce que disait le sous-titre en plus de l'activité et de la classe (durée, date…) reste affiché après le fil
  if (sub) {
    const drop = new Set([cls.name, act?.name, 'AS'].filter(Boolean));
    const rest = sub.textContent.split(' · ').map((x) => x.trim()).filter((x) => x && !drop.has(x));
    if (rest.length) crumbs.append(h('span', { class: 'crumbrest' }, `· ${rest.join(' · ')}`));
    sub.replaceWith(crumbs);
  } else bar.querySelector('.evtitle')?.append(crumbs);
}
/** 3.1 : espace de l'écran (pour sa couleur discrète). */
function spaceOf(route) {
  const cls = route.classId || route.name === 'classPage' ? app.repo.get('classes', route.classId || route.id) : null;
  if (cls) return cls.as ? 'as' : 'class';
  if (Object.values(TOOLS).some((x) => x.route === route.name) || ['interclasses', 'freeTool'].includes(route.name)) return 'free';
  return 'home';
}
/** Couleur de bandeau : celle de la classe, un peu plus soutenue si elle est très claire (jaune, gris…). */
export function classTint(color = '#a5d0f2') {
  const m = /^#?([0-9a-f]{6})$/i.exec(color || '');
  if (!m) return color;
  const n = parseInt(m[1], 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return lum > 0.82 ? `color-mix(in srgb, ${color} 78%, #6b6b6b)` : color;
}
