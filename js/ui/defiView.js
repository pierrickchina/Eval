// 2.1 — Outil « Défi de classe » : un objectif collectif, des groupes, des exercices.
// Préréglé sur le Défi de classe du circuit training (5 groupes, 8 exercices, 6000 répétitions, 30 s par élève,
// 30 s de transition), modifiable pour d'autres défis (⋮ › Réglages, et préréglage de l'équipe EPS).
// On saisit les répétitions de chaque groupe : réussite collective en %, note sur 20 et niveau de maîtrise (barème du défi).
import * as INST from './instances.js';
import { presetCircuit } from './circuitView.js';
import { defiSheets, shareXlsx } from './exports.js';
import { app, registerView, go, render } from '../app.js';
import { h, btn, iconBtn, toast } from './dom.js';
import { uid, todayISO, fmtDate } from '../util.js';
import { activitiesOf, touchTool } from '../logic/activities.js';
import { registerPreset, presetOrDefault } from './presets.js';
import { baremeNote } from '../logic/scoring.js';
import { toolScreen, toolMenu, settingsDialog, stepper, optRow, checkRow, sessionCards, block, newTile } from './kit.js';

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
// 2.4 : une couleur par groupe (en-têtes, totaux), reprise dans le résumé
const GCOL = ['#f3a35f', '#a97be3', '#5b9bd5', '#6cbf6a', '#e8643c', '#e0a800', '#3fb5b0', '#e06aa0', '#8a8fa3', '#c9a227'];
const LV_CLASS = { 'Dépassé': 'de', Acquis: 'ac', 'En cours': 'ec', 'Non acquis': 'na' };

export function defiResult(S, results) {
  const goal = S.exercises.reduce((a, e) => a + (Number(e.goal) || 0), 0);
  const per = S.exercises.map((e) => { const done = Array.from({ length: S.groups }, (_, g) => Number(results?.[g]?.[e.id]) || 0).reduce((a, b) => a + b, 0); return { e, done, pct: e.goal ? Math.round((done / e.goal) * 100) : 0 }; });
  const total = per.reduce((a, x) => a + x.done, 0);
  const pct = goal ? Math.min(100, Math.floor((total / goal) * 100)) : 0;
  const note = baremeNote(S.bareme, pct, S.smooth !== false); // 3.6 : activée par défaut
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
  const apply = (fn) => { fn(); c.save(); render(); };
  const titleOf = (x) => `Défi du ${fmtDate(x.date)}`;
  // 2.4 : accueil (cartes des défis) + un onglet temporaire par défi ouvert (paramètre iid)
  const R = INST.registry('defi', r);
  R.list = [...D.sessions].sort((a, b) => (a.date < b.date ? 1 : -1)).map((x) => ({ id: x.id, title: titleOf(x) }));
  INST.openToday(r, 'iid', D.sessions);
  let ses = r.iid ? D.sessions.find((x) => x.id === r.iid) : null;
  if (ses && R.open.at(-1) !== ses.id) { INST.openTab(R, ses.id); INST.saveRegistry('defi', r, R); }
  const open = (id) => { const { name: _n, tab: _t, ...p } = r; go('defi', { ...p, iid: id }); };
  const newSession = () => { const s = { id: uid(), date: today, results: {} }; D.sessions.push(s); D.currentId = s.id; c.save(); open(s.id); };
  const menu = toolMenu({ items: [
    { label: 'Nouveau défi (saisie vide)', onClick: newSession },
    { label: 'Exporter (tableur)', onClick: () => shareXlsx(S.title || 'Défi de classe', defiSheets(D)) },
    { label: 'Ouvrir le chrono du défi (Circuit training)', onClick: () => { presetCircuit({ work: S.work, rest: S.transition, stations: Math.ceil(S.exercises.length / 2), rounds: 2, roundRest: 150, relay: 5 }); const { iid: _i, name: _n, ...p } = r; go('circuit', { ...p, tab: undefined }); } }],
  settings: () => settingsDialog({ title: 'Réglages · Défi de classe', value: S, edit: defiEdit, preset: 'defi', onSave: (v) => { D.settings = v; c.save(); } }),
  danger: ses ? [{ label: 'Effacer la saisie de ce défi', danger: true, onClick: () => { const old = ses.results; apply(() => { ses.results = {}; }); toast('Saisie du défi effacée.', { action: 'Annuler', ms: 8000, onAction: () => apply(() => { ses.results = old; }) }); } }] : [],
  help: 'defi' });
  const screen = (body) => toolScreen(r, { cls: 'defi', title: S.title || 'Défi de classe', sub: `${c.sub}${ses ? ` · ${fmtDate(ses.date)}` : ''}`,
    bar: ses ? INST.pinButton(r, { type: 'defi', iid: ses.id, label: `${S.title || 'Défi de classe'} · ${fmtDate(ses.date)}` }) : null,
    tabsNode: INST.instanceTabs(r, { tool: 'defi', R }), menu, body });

  if (!ses) {
    const list = [...D.sessions].sort((a, b) => (a.date < b.date ? 1 : -1));
    return screen(h('div', { class: 'scroll grow listpad insthome' },
      sessionCards(list.map((x) => { const Rr = defiResult(S, x.results); return { id: x.id, date: x.date, title: `${Rr.total} / ${Rr.goal} répétitions`, current: x.date === today,
        lines: [`${Rr.pct} % · ${String(Rr.note).replace('.', ',')}/20 · ${Rr.level}`], extra: h('div', { class: 'dfbar mini' }, h('i', { style: { width: `${Rr.pct}%` } })), done: Rr.total > 0 ? true : undefined, open: () => open(x.id),
        menu: [{ label: 'Supprimer ce défi', danger: true, onClick: async () => { const i = D.sessions.indexOf(x); D.sessions = D.sessions.filter((y) => y.id !== x.id); await INST.removeInstance('defi', r, R, x.id); apply(() => {}); toast('Défi supprimé.', { action: 'Annuler', ms: 8000, onAction: () => apply(() => { D.sessions.splice(i, 0, x); }) }); } }] }; }),
      { empty: 'Pas encore de défi : touchez « Nouveau défi ».', add: newTile('Nouveau défi', `${S.groups} groupes · ${S.exercises.length} exercices · objectif ${S.exercises.reduce((a, e) => a + (Number(e.goal) || 0), 0)} répétitions`, newSession) })));
  }
  const Rs = defiResult(S, ses.results);
  const set = (g, eid, v) => { ses.results[g] ??= {}; const n = Math.max(0, parseInt(v, 10) || 0); if (n) ses.results[g][eid] = n; else delete ses.results[g][eid]; c.save(); render(); };
  const groupTotal = (g) => S.exercises.reduce((a, e) => a + (Number(ses.results?.[g]?.[e.id]) || 0), 0);
  const table = h('table', { class: 'dftable' },
    h('thead', null, h('tr', null, h('th', null, 'Exercice'), h('th', null, 'Objectif'), Array.from({ length: S.groups }, (_, g) => h('th', { class: 'dfg', style: { '--gc': GCOL[g % GCOL.length] } }, `G${g + 1}`)), h('th', null, 'Total'), h('th', null, '%'))),
    h('tbody', null, Rs.per.map(({ e, done, pct }) => h('tr', null, h('th', null, h('span', { class: 'dfpct', style: { '--p': `${Math.min(100, pct)}%` } }), e.name), h('td', { class: 'muted' }, String(e.goal)),
      Array.from({ length: S.groups }, (_, g) => h('td', { class: 'dfgc', style: { '--gc': GCOL[g % GCOL.length] } }, h('input', { type: 'number', inputmode: 'numeric', min: 0, class: 'dfin', 'aria-label': `${e.name}, groupe ${g + 1}`, 'data-fid': `df-${ses.id}-${g}-${e.id}`,
        value: ses.results?.[g]?.[e.id] ?? '', onChange: (ev) => set(g, e.id, ev.target.value) }))),
      h('td', null, h('b', null, String(done))), h('td', { class: pct >= 100 ? 'ok' : '' }, `${pct} %`)))),
    h('tfoot', null, h('tr', null, h('th', null, 'Total'), h('td', null, String(Rs.goal)), Array.from({ length: S.groups }, (_, g) => h('td', { class: 'dfgt', style: { '--gc': GCOL[g % GCOL.length] } }, h('b', null, String(groupTotal(g))))), h('td', null, h('b', null, String(Rs.total))), h('td', null, `${Rs.pct} %`))));
  const summary = h('section', { class: `dfsum ${LV_CLASS[Rs.level] || ''}` },
    h('div', { class: 'dfbig' }, `${Rs.pct} %`),
    h('div', { class: 'dfbar' }, h('i', { style: { width: `${Rs.pct}%` } })),
    h('div', { class: 'dfline' }, h('b', null, `${Rs.total}`), ` / ${Rs.goal} répétitions`),
    h('div', { class: 'dfnote' }, h('b', null, `${String(Rs.note).replace('.', ',')}/20`), h('span', null, Rs.level)),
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
    checkRow(`Note progressive entre deux paliers (79 % → ${String(baremeNote(S.bareme, 79, true)).replace('.', ',')} au lieu de ${baremeNote(S.bareme, 79)})`, S.smooth !== false, (v) => { S.smooth = v; repaint(); }),
  ], { more: true })];
}
registerPreset('defi', { def: DEFI_DEFAULT, edit: defiEdit,
  summary: (p) => `${p.title} · ${p.groups} groupes · ${p.exercises.length} exercices · objectif ${p.exercises.reduce((a, e) => a + (Number(e.goal) || 0), 0)}` });
