// 2.1 — Outil « Défi de classe » : un objectif collectif, des groupes, des exercices.
// Préréglé sur le Défi de classe du circuit training (5 groupes, 8 exercices, 6000 répétitions, 30 s par élève,
// 30 s de transition), modifiable pour d'autres défis (⋮ › Réglages, et préréglage de l'équipe EPS).
// On saisit les répétitions de chaque groupe : réussite collective en %, note sur 20 et niveau de maîtrise (barème du défi).
import { defiSheets, shareXlsx } from './exports.js';
import { app, registerView, go, render } from '../app.js';
import { h, btn, iconBtn, confirmDialog } from './dom.js';
import { uid, todayISO, fmtDate } from '../util.js';
import { activitiesOf, touchTool } from '../logic/activities.js';
import { registerPreset, presetOrDefault } from './presets.js';
import { toolScreen, toolMenu, settingsDialog, stepper, optRow, sessionCards, block } from './kit.js';

const ex = (name, goal) => ({ id: uid(), name, goal });
export const DEFI_DEFAULT = () => ({
  title: 'Défi de classe',
  groups: 5, work: 30, transition: 30,
  exercises: [ex('Jumping jacks', 1370), ex('Squats', 750), ex('Montées de genoux', 1240), ex('Squat jumps', 810), ex('Pompes', 410), ex('Fentes', 570), ex('Abdos', 570), ex('Burpees', 280)],
  // barème : réussite collective (%) → note sur 20
  bareme: [[100, 20], [80, 18], [60, 14], [40, 10], [20, 8], [0, 6]],
  // niveaux de maîtrise (seuil bas en %)
  levels: [[80, 'Dépassé'], [60, 'Acquis'], [20, 'En cours'], [0, 'Non acquis']],
});
const LV_CLASS = { 'Dépassé': 'de', Acquis: 'ac', 'En cours': 'ec', 'Non acquis': 'na' };

export function defiResult(S, results) {
  const goal = S.exercises.reduce((a, e) => a + (Number(e.goal) || 0), 0);
  const per = S.exercises.map((e) => { const done = Array.from({ length: S.groups }, (_, g) => Number(results?.[g]?.[e.id]) || 0).reduce((a, b) => a + b, 0); return { e, done, pct: e.goal ? Math.round((done / e.goal) * 100) : 0 }; });
  const total = per.reduce((a, x) => a + x.done, 0);
  const pct = goal ? Math.min(100, Math.floor((total / goal) * 100)) : 0;
  const note = (S.bareme.find(([min]) => pct >= min) || S.bareme.at(-1))[1];
  const level = (S.levels.find(([min]) => pct >= min) || S.levels.at(-1))[1];
  return { goal, total, pct, note, level, per };
}

function ctxFor(r) {
  if (r.scope === 'act') {
    const cls = app.repo.get('classes', r.classId);
    const act = cls && !cls.deleted ? activitiesOf(cls).find((a) => a.id === r.actId) : null;
    if (!act) return null;
    act.defi ??= { settings: presetOrDefault('defi'), sessions: [] };
    return { D: act.defi, sub: `${act.name} · ${cls.name}`, save: () => { touchTool(act, 'defi'); return app.repo.save('classes', cls); } };
  }
  const D = app.repo.getMeta('defi:free', null) || { settings: presetOrDefault('defi'), sessions: [] };
  return { D, sub: 'Outil libre, sans classe', save: () => app.repo.setMeta('defi:free', D) };
}

registerView('defi', (r) => {
  const c = ctxFor(r);
  if (!c) { queueMicrotask(() => go('home')); return h('div'); }
  const { D } = c;
  const S = D.settings;
  const today = todayISO();
  let ses = D.sessions.find((x) => x.id === D.currentId) || D.sessions.find((x) => x.date === today);
  const apply = (fn) => { fn(); c.save(); render(); };
  const newSession = () => { const s = { id: uid(), date: today, results: {} }; D.sessions.push(s); D.currentId = s.id; return s; };
  const tab = r.tab === 'histo' ? 'histo' : 'defi';
  const menu = toolMenu({ items: [
    { label: 'Nouveau défi (saisie vide)', onClick: () => apply(() => { newSession(); }) },
    { label: 'Exporter (tableur)', onClick: () => shareXlsx(S.title || 'Défi de classe', defiSheets(D)) },
    { label: 'Ouvrir le chrono du défi (Circuit training)', onClick: () => { try { const k = 'eps-circuit2'; const cfg = { ...(JSON.parse(localStorage.getItem(k) || '{}') || {}), work: S.work, rest: S.transition, stations: Math.ceil(S.exercises.length / 2), rounds: 2, roundRest: 150, relay: 5, circuit: null, locks: {} }; localStorage.setItem(k, JSON.stringify(cfg)); } catch { /* */ } go('circuit', { ...r, tab: undefined }); } }],
  settings: () => settingsDialog({ title: 'Réglages · Défi de classe', value: S, edit: defiEdit, preset: 'defi', onSave: (v) => { D.settings = v; c.save(); } }),
  danger: ses ? [{ label: 'Effacer la saisie de ce défi', danger: true, onClick: async () => { if (await confirmDialog('Effacer toutes les répétitions saisies pour ce défi ?', 'Effacer', { danger: true })) apply(() => { ses.results = {}; }); } }] : [],
  help: 'defi' });
  const screen = (body) => toolScreen(r, { cls: 'defi', title: S.title || 'Défi de classe', sub: `${c.sub}${ses ? ` · ${fmtDate(ses.date)}` : ''}`, tabs: [['defi', 'Défi'], ['histo', 'Toutes les séances']], menu, body });

  if (tab === 'histo') {
    const list = [...D.sessions].sort((a, b) => (a.date < b.date ? 1 : -1));
    // 2.3 : cartes de séances (liste commune)
    return screen(h('div', { class: 'scroll grow listpad' }, sessionCards(list.map((x) => { const R = defiResult(S, x.results); return { id: x.id, date: x.date, title: `${R.total} / ${R.goal} répétitions`, current: x.id === D.currentId,
      lines: [`${R.pct} % · ${R.note}/20`], done: R.total > 0 ? true : undefined, open: () => { D.currentId = x.id; c.save(); go('defi', { ...r, tab: undefined }); } }; }), { empty: 'Aucun défi pour l\'instant.' })));
  }
  if (!ses) ses = newSession();
  const R = defiResult(S, ses.results);
  const set = (g, eid, v) => { ses.results[g] ??= {}; const n = Math.max(0, parseInt(v, 10) || 0); if (n) ses.results[g][eid] = n; else delete ses.results[g][eid]; c.save(); render(); };
  const groupTotal = (g) => S.exercises.reduce((a, e) => a + (Number(ses.results?.[g]?.[e.id]) || 0), 0);
  const table = h('table', { class: 'dftable' },
    h('thead', null, h('tr', null, h('th', null, 'Exercice'), h('th', null, 'Objectif'), Array.from({ length: S.groups }, (_, g) => h('th', null, `G${g + 1}`)), h('th', null, 'Total'), h('th', null, '%'))),
    h('tbody', null, R.per.map(({ e, done, pct }) => h('tr', null, h('th', null, e.name), h('td', { class: 'muted' }, String(e.goal)),
      Array.from({ length: S.groups }, (_, g) => h('td', null, h('input', { type: 'number', inputmode: 'numeric', min: 0, class: 'dfin', 'aria-label': `${e.name}, groupe ${g + 1}`, 'data-fid': `df-${ses.id}-${g}-${e.id}`,
        value: ses.results?.[g]?.[e.id] ?? '', onChange: (ev) => set(g, e.id, ev.target.value) }))),
      h('td', null, h('b', null, String(done))), h('td', { class: pct >= 100 ? 'ok' : '' }, `${pct} %`)))),
    h('tfoot', null, h('tr', null, h('th', null, 'Total'), h('td', null, String(R.goal)), Array.from({ length: S.groups }, (_, g) => h('td', null, h('b', null, String(groupTotal(g))))), h('td', null, h('b', null, String(R.total))), h('td', null, `${R.pct} %`))));
  const summary = h('section', { class: `dfsum ${LV_CLASS[R.level] || ''}` },
    h('div', { class: 'dfbig' }, `${R.pct} %`),
    h('div', { class: 'dfbar' }, h('i', { style: { width: `${R.pct}%` } })),
    h('div', { class: 'dfline' }, h('b', null, `${R.total}`), ` / ${R.goal} répétitions`),
    h('div', { class: 'dfnote' }, h('b', null, `${R.note}/20`), h('span', null, R.level)),
    h('p', { class: 'muted small' }, `${S.groups} groupes · ${S.work} s par élève · ${S.transition} s de transition`));
  return screen(h('div', { class: 'dflayout' }, h('div', { class: 'scroll dfscroll', 'data-keep': 'df' }, table), summary));
});

function defiEdit(S, repaint) {
  // 2.3 : réglages en blocs
  return [block('Défi', [
    h('label', { class: 'field' }, 'Nom du défi', h('input', { type: 'text', value: S.title, onChange: (e) => { S.title = e.target.value; } })),
    optRow('Groupes', stepper('Groupes', S.groups, (v) => { S.groups = v; repaint(); }, { min: 1, max: 10 })),
    optRow('Travail par élève', stepper('Travail', S.work, (v) => { S.work = v; repaint(); }, { min: 10, max: 120, step: 5, unit: ' s' })),
    optRow('Transition', stepper('Transition', S.transition, (v) => { S.transition = v; repaint(); }, { min: 0, max: 120, step: 5, unit: ' s' })),
  ]), block('Exercices et objectifs', [
    h('div', { class: 'muted small' }, 'Répétitions pour toute la classe'),
    ...S.exercises.map((e, i) => h('div', { class: 'row' },
      h('input', { type: 'text', value: e.name, style: { flex: 1 }, onChange: (ev) => { e.name = ev.target.value; } }),
      h('input', { type: 'number', inputmode: 'numeric', value: e.goal, style: { width: '110px' }, onChange: (ev) => { e.goal = Math.max(0, parseInt(ev.target.value, 10) || 0); repaint(); } }),
      iconBtn('trash', 'Retirer', () => { S.exercises.splice(i, 1); repaint(); }, 'sm'))),
    btn('Ajouter un exercice', { icon: 'plus', cls: 'small', onClick: () => { S.exercises.push(ex('Exercice', 100)); repaint(); } }),
    h('p', { class: 'muted small' }, `Objectif total : ${S.exercises.reduce((a, e) => a + (Number(e.goal) || 0), 0)} répétitions.`),
  ]), block('Plus de réglages', [
    h('div', { class: 'field' }, 'Barème (réussite ≥ … % → note sur 20)'),
    h('div', { class: 'row wrap' }, S.bareme.map((b) => h('span', { class: 'dfbrow' },
      h('input', { type: 'number', value: b[0], style: { width: '70px' }, onChange: (ev) => { b[0] = parseInt(ev.target.value, 10) || 0; S.bareme.sort((x, y) => y[0] - x[0]); } }), ' % → ',
      h('input', { type: 'number', value: b[1], style: { width: '64px' }, onChange: (ev) => { b[1] = parseFloat(ev.target.value) || 0; } })))),
  ], { more: true })];
}
registerPreset('defi', { def: DEFI_DEFAULT, edit: defiEdit,
  summary: (p) => `${p.title} · ${p.groups} groupes · ${p.exercises.length} exercices · objectif ${p.exercises.reduce((a, e) => a + (Number(e.goal) || 0), 0)}` });
