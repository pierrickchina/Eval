// Page d'une classe : Carnet de bord · Séance du jour · Oublis de matériel · Notes · Résultats.
import { resultsTab, presetResultsActivity } from './suiviView.js';
import { app, registerView, go, render } from '../app.js';
import { toolScreen, toolMenu, sessionCards, seg } from './kit.js';
import { h, btn, iconBtn, toast, download, confirmDialog } from './dom.js';
import { studentTotals } from '../logic/scoring.js';
import { hubTab, repairActivities, newActivityDialog, addEvaluation } from './carnet.js';
import { todayTab, draftDialog } from './todayView.js';
import * as TD from '../logic/today.js';
import { classSheets, shareXlsx, asSheets } from './exports.js';
import { asLogo, asAppelTab, asListTab, asTeamsTab } from './asView.js';
import { evTitle, currentAct, activityEvals, activitiesOf } from '../logic/activities.js';
import { fmt, fmtDate, collator, todayISO, schoolYear } from '../util.js';
import { studentLabel } from '../data/schema.js';
import {
  forgetsOf, forgetCount, addForget, removeForget, forgetColor, getTrimesters, classNotes,
} from '../logic/classes.js';
import { studentSummaryDialog } from './summaryView.js';
import { printNode } from './printView.js';

const P = { trim: 'all', sort: 'list', onlyMany: false }; // réglages d'affichage (conservés entre deux visites) ; l'onglet vit dans la route
const settings = () => app.repo.getMeta('settings', {}) || {};
const activeStudents = (cls) => cls.students.filter((s) => s.active !== false);
const saveClass = (cls) => app.repo.save('classes', cls);

// ---------- Page d'une classe ----------

registerView('classPage', (r) => {
  const { id } = r;
  const cls = app.repo.get('classes', id);
  if (!cls || cls.deleted) { queueMicrotask(() => go('home')); return h('div'); }
  repairActivities(cls);
  if (cls.as) { // 2.1 : classe AS
    const T2 = [['appel', 'Appel'], ['hub', 'Activités'], ['inscrits', 'Inscrits'], ['competitions', 'Compétitions']];
    const t2 = T2.some(([k]) => k === r.tab) ? r.tab : 'appel';
    return toolScreen(r, { cls: 'classpage asclass', title: h('div', { class: 'astitle' }, asLogo(36), h('h1', null, 'Association sportive')), tabs: T2, fallback: () => go('home'),
      menu: toolMenu({ items: [{ label: 'Exporter (tableur) : inscrits, appels', onClick: () => shareXlsx('PEPS AS', asSheets(cls)) }] }),
      tools: t2 === 'hub' ? btn('Nouvelle activité', { icon: 'plus', cls: 'primary', onClick: () => newActivityDialog(cls) }) : null,
      body: t2 === 'hub' ? hubTab(cls) : t2 === 'inscrits' ? asListTab(cls) : t2 === 'competitions' ? asTeamsTab(cls, r) : asAppelTab(cls) });
  }
  // 2.4 : onglets selon l'activité en cours ; « Évaluation » dès qu'elle a une évaluation ; Oublis en dernier
  const { cur, curEvals, tabs } = classTabs(cls);
  const tab = tabs.some(([k]) => k === r.tab) ? r.tab : 'hub';
  if (tab === 'results' || tab === 'notes') presetActivity(cls, cur);
  const menu = classMenu(cls, tab);
  // 2.5 : une seule évaluation → on l'ouvre directement ; Précédent ramène au carnet (jamais à cet onglet : pas de boucle)
  if (tab === 'eval' && curEvals.length === 1) {
    for (const x of app.stack) if (x.name === 'classPage' && x.id === cls.id && x.tab === 'eval') delete x.tab;
    queueMicrotask(() => go('eval', { id: curEvals[0].id, from: 'classPage', classId: cls.id }, { replace: true }));
    return h('div');
  }
  return toolScreen(r, { cls: 'classpage', title: cls.name, sub: `${cls.level}${cls.year ? ' · ' + cls.year : ''} — ${activeStudents(cls).length} élèves`, menu, tabs, fallback: () => go('home'),
    afterTabs: app.tdOpenTabsNode?.(cls), // 2.7.1 : outils ouverts depuis la Séance du jour
    tools: tab === 'hub' ? btn('Nouvelle activité', { icon: 'plus', cls: 'primary', onClick: () => newActivityDialog(cls) }) : tab === 'notes' ? notesToolbar(cls) : tab === 'forgets' ? forgetsToolbar(cls) : null,
    body: tab === 'hub' ? hubTab(cls) : tab === 'today' ? todayTab(cls) : tab === 'eval' ? evalTab(cls, cur, curEvals) : tab === 'forgets' ? forgetsTab(cls) : tab === 'results' ? resultsTab(cls) : notesTab(cls) });
});

/** Onglets de la page d'une classe (2.4 : selon l'activité en cours ; « Évaluation » dès qu'elle a une évaluation). */
function classTabs(cls) {
  const cur = currentAct(cls, app.repo.list('evaluations'));
  const curEvals = cur ? activityEvals(app.repo.list('evaluations'), cls, cur) : [];
  const tabs = [['hub', 'Carnet de bord'], ['today', 'Séance du jour'], curEvals.length ? ['eval', 'Évaluation'] : null, ['notes', 'Notes'], ['results', 'Résultats'], ['forgets', 'Oublis']].filter(Boolean);
  return { cur, curEvals, tabs };
}
/**
 * 2.6 · Règle 4 de la charte : un onglet n'efface jamais les autres. L'évaluation ouverte depuis une classe
 * garde la rangée d'onglets de la classe (« Évaluation » allumé).
 */
app.classTabsNode = (classId) => {
  const cls = app.repo.get('classes', classId);
  if (!cls || cls.deleted || cls.as) return null;
  return seg(classTabs(cls).tabs, 'eval', (k) => go('classPage', { id: cls.id, ...(k === 'hub' ? {} : { tab: k }) }));
};

/** 2.4 · Onglet Évaluation : les évaluations de l'activité en cours, en cartes. */
function evalTab(cls, act, list) {
  return h('div', { class: 'scroll grow listpad', 'data-keep': 'cls-eval' },
    h('div', { class: 'row wrap', style: { marginBottom: '10px' } }, h('h3', { class: 'toolsec grow', style: { margin: 0 } }, `${act.name} · ${list.length} évaluation${list.length > 1 ? 's' : ''}`),
      btn('Nouvelle évaluation', { icon: 'plus', onClick: () => addEvaluation(cls, act) })),
    sessionCards([...list].sort((a, b) => String(b.date || '').localeCompare(String(a.date || ''))).map((e) => ({ id: e.id, date: e.date, title: evTitle(e),
      lines: [`${Object.keys(e.results || {}).length} élèves évalués`], open: () => go('eval', { id: e.id, from: 'classPage', classId: cls.id }) }))));
}
/** Notes et Résultats s'ouvrent sur l'activité en cours (une fois par visite de l'onglet). */
const PRESET_DONE = new Set();
function presetActivity(cls, act) {
  if (!act || PRESET_DONE.has(cls.id)) return;
  PRESET_DONE.add(cls.id);
  presetResultsActivity(act.id);
  P.act = act.id;
}

/** 2.9 : le menu ⋮ d'une classe ne propose que ce qui concerne l'onglet ouvert. */
function classMenu(cls, tab) {
  const xlsx = (name, sheets) => { if (!sheets.length) toast('Rien à exporter pour l\'instant.'); else shareXlsx(name, sheets); };
  const items = {
    hub: [{ label: 'Modifier la classe et ses élèves…', onClick: () => go('classEdit', { id: cls.id, from: 'classPage' }) },
      { label: 'Exporter (tableur) : notes et résultats', onClick: () => xlsx(`PEPS ${cls.name}`, classSheets(cls)) }],
    today: [{ label: 'Notes de séance…', onClick: () => draftDialog(cls) }, { label: 'Tout le monde présent (refaire l\'appel)', onClick: async () => {
      if (!(await confirmDialog('Remettre tous les élèves « présent » pour aujourd\'hui ?', 'Remettre'))) return;
      const T = TD.todayOf(cls); const keep = T.status; T.status = {}; await app.repo.save('classes', cls); render();
      toast('Appel remis à zéro.', { action: 'Annuler', ms: 8000, onAction: async () => { TD.todayOf(cls).status = keep; await app.repo.save('classes', cls); render(); } });
    } }],
    notes: [{ label: 'Exporter les notes (CSV)', onClick: () => exportNotes(cls) },
      { label: 'Exporter les notes (tableur)', onClick: () => xlsx(`PEPS ${cls.name} notes`, classSheets(cls).filter((s) => s.name === 'Notes')) }],
    results: [{ label: 'Exporter les résultats (tableur)', onClick: () => xlsx(`PEPS ${cls.name} résultats`, classSheets(cls).filter((s) => s.name !== 'Notes')) }],
    forgets: [{ label: 'Remettre les oublis à zéro…', danger: true, onClick: async () => {
      if (!(await confirmDialog(`Effacer tous les oublis de la classe ${cls.name} ?`, 'Remettre à zéro', { danger: true }))) return;
      const keep = cls.forgets; cls.forgets = {}; await app.repo.save('classes', cls); render();
      toast('Oublis remis à zéro.', { action: 'Annuler', ms: 8000, onAction: async () => { cls.forgets = keep; await app.repo.save('classes', cls); render(); } });
    } }],
  }[tab] || [];
  return items.length ? toolMenu({ label: 'Options de la classe', items }) : null;
}

// ---------- Onglet Notes ----------

function currentTrim(cls) {
  if (P.trim === 'all') return null;
  return getTrimesters(settings(), cls.year || schoolYear())[Number(P.trim)] || null;
}

function notesToolbar(cls) {
  const trims = getTrimesters(settings(), cls.year || schoolYear());
  return [
    h('select', { 'aria-label': 'Période', class: 'tbsel', value: P.trim, onChange: (e) => { P.trim = e.target.value; render(); } },
      h('option', { value: 'all', selected: P.trim === 'all' }, 'Année entière'), // 2.9 : présélectionnée
      trims.map((t, i) => h('option', { value: String(i), selected: P.trim === String(i) }, `Trimestre ${i + 1} (${fmtDate(t.start)} → ${fmtDate(t.end)})`))),
    h('select', { 'aria-label': 'Activité', class: 'tbsel', value: P.act || '', onChange: (e) => { P.act = e.target.value; render(); } }, h('option', { value: '' }, 'Toutes les activités'),
      activitiesOf(cls).map((a) => h('option', { value: a.id, selected: P.act === a.id }, a.name))),
    h('select', { 'aria-label': 'Tri des élèves', class: 'tbsel', value: P.sort, onChange: (e) => { P.sort = e.target.value; render(); } },
      h('option', { value: 'list' }, 'Élèves : ordre de la liste'), h('option', { value: 'alpha' }, 'Élèves : A → Z'),
      h('option', { value: 'mean' }, 'Élèves : meilleure moyenne')),
    btn('PDF', { icon: 'file', cls: 'small', title: 'Imprimer / PDF', onClick: () => printNotes(cls) }),
  ];
}

const cellText = (c) => {
  if (!c) return { t: '—', cls: 'na-cell' };
  if (c.status !== 'present') return { t: { absent: 'Abs.', dispense: 'Inap.', nonEvalue: 'N.É.' }[c.status], cls: 'st-cell' };
  if (c.final != null) return { t: fmt(c.final), cls: '' };
  if (c.filled) return { t: `${fmt(c.points)}/${fmt(c.maxFilled)}`, cls: 'part-cell' };
  return { t: '', cls: '' };
};

function notesTable(cls, forPrint = false) {
  const data = classNotes(app.repo.list('evaluations').filter((e) => !P.act || e.activityId === P.act), cls, { trim: currentTrim(cls) }); // 2.4 : filtre d'activité
  if (!data.evals.length) return { data, el: null };
  if (P.sort === 'alpha') data.rows.sort((a, b) => collator.compare(studentLabel(a.student), studentLabel(b.student)));
  else if (P.sort === 'mean') data.rows.sort((a, b) => (b.mean ?? -1) - (a.mean ?? -1) || collator.compare(studentLabel(a.student), studentLabel(b.student)));
  const head = h('tr', null, h('th', { class: `sticky ${forPrint ? 'l' : ''}` }, h('div', { style: forPrint ? {} : { padding: '0 12px' } }, 'Élève')),
    data.evals.map((ev) => h('th', { title: forPrint ? '' : 'Ouvrir cette évaluation' },
      forPrint ? [h('b', null, evTitle(ev)), h('div', null, fmtDate(ev.date))]
        : h('button', { type: 'button', class: 'colbtn', onClick: () => go('eval', { id: ev.id, from: 'classPage', classId: cls.id }) }, h('div', { class: 'cn' }, evTitle(ev)), h('div', { class: 'cm' }, fmtDate(ev.date))))),
    h('th', { class: 'totalh' }, h('div', { class: 'cn' }, 'Moyenne'), h('div', { class: 'cm' }, '/20')));
  const rows = data.rows.map((r) => h('tr', { class: r.former ? 'inactive' : '' },
    h('th', { class: 'sticky l', scope: 'row' }, forPrint ? studentLabel(r.student) + (r.former ? ' (parti)' : '')
      : h('div', { class: 'namecell' }, h('button', { type: 'button', class: 'nm', title: 'Résumé de l\'année', onClick: () => studentSummaryDialog(r.student.id, data.evals.at(-1)) },
        studentLabel(r.student), r.former ? h('span', { class: 'tag' }, 'parti') : null))),
    r.cells.map((c) => { const x = cellText(c); return h('td', { class: `ncell ${x.cls}` }, x.t); }),
    h('td', { class: 'total' }, r.mean != null ? h('b', null, fmt(r.mean, 2)) : '–')));
  const foot = h('tr', null, h('th', { class: 'sticky l' }, h('div', { style: forPrint ? {} : { padding: '0 6px' } }, 'Moyenne de classe')),
    data.colMeans.map((m) => h('td', null, m != null ? h('b', null, fmt(m, 2)) : '–')), h('td', null, data.overall != null ? h('b', null, fmt(data.overall, 2)) : '–'));
  return { data, el: h('table', { class: 'grid notes' }, h('thead', null, head), h('tbody', null, rows), h('tfoot', null, foot)) };
}

function notesTab(cls) {
  const { el } = notesTable(cls);
  return h('div', { class: 'tablewrap', 'data-keep': 'classnotes' }, el || h('div', { class: 'empty' },
    h('h2', null, 'Pas encore d’évaluation'),
    h('p', null, P.trim === 'all' ? 'Les évaluations de cette classe apparaîtront ici, une colonne par évaluation.' : 'Aucune évaluation de cette classe sur cette période.')));
}

function printNotes(cls) {
  const { data, el } = notesTable(cls, true);
  if (!el) return toast('Aucune évaluation à imprimer.');
  const t = currentTrim(cls);
  printNode(h('div', null, h('h1', null, `${cls.name} — notes finales`),
    h('div', { class: 'sub' }, `${cls.year || ''} · ${t ? `${fmtDate(t.start)} → ${fmtDate(t.end)}` : 'année entière'} · ${data.evals.length} évaluation(s)`), el), { landscape: true });
}

// ---------- Onglet Oublis de matériel ----------

/** À la suite des onglets : total de l'année, légende des couleurs, filtre « 3 croix et + ». */
function forgetsToolbar(cls) {
  const total = activeStudents(cls).reduce((a, s) => a + forgetCount(cls, s.id), 0);
  return [
    h('span', { class: 'muted' }, `${total} oubli${total > 1 ? 's' : ''} depuis le début de l'année`),
    h('span', { class: 'legend' }, h('span', { class: 'xmark y' }, '✕'), '1-2 ', h('span', { class: 'xmark o' }, '✕'), '3 ', h('span', { class: 'xmark r' }, '✕'), '4 et +'),
    h('button', { type: 'button', class: `toplace ${P.onlyMany ? 'on' : ''}`, onClick: () => { P.onlyMany = !P.onlyMany; render(); } }, '3 croix et +'),
  ];
}

function forgetsTab(cls) {
  const list = activeStudents(cls);
  const shown = P.onlyMany ? list.filter((s) => forgetCount(cls, s.id) >= 3) : list;
  const change = (s, delta) => { // affichage immédiat (aucun appui perdu en tapant vite), enregistrement ensuite
    if (delta > 0) addForget(cls, s.id, todayISO());
    else if (!removeForget(cls, s.id)) return;
    render();
    saveClass(cls);
  };
  const row = (s) => {
    const l = forgetsOf(cls, s.id);
    return h('div', { class: 'forgetrow' },
      h('span', { class: 'fname' }, studentLabel(s)),
      h('span', { class: `fcount ${l.length ? forgetColor(l.length - 1) : ''}` }, l.length ? String(l.length) : '0'),
      h('div', { class: 'crosses', style: { '--xs': `${l.length <= 5 ? 22 : l.length <= 8 ? 17 : l.length <= 12 ? 13 : 10}px` }, 'aria-label': `${l.length} oubli${l.length > 1 ? 's' : ''}` }, l.length
        ? l.map((d, i) => h('span', { class: `xmark ${forgetColor(i)}`, title: fmtDate(d) }, '✕'))
        : h('span', { class: 'muted small' }, 'aucun')),
      iconBtn('minus', `Retirer un oubli à ${s.first}`, () => change(s, -1), 'boxed fbtn', { disabled: !l.length }),
      iconBtn('plus', `Ajouter un oubli à ${s.first}`, () => change(s, 1), 'boxed fbtn primaryish'),
      h('span', { class: 'muted small flast' }, l.length ? `dernier : ${fmtDate(l.at(-1))}` : ''));
  };
  // toute la classe sur une page : plusieurs colonnes et lignes resserrées quand il y a beaucoup d'élèves
  const density = shown.length > 24 ? 'dense2' : shown.length > 12 ? 'dense' : '';
  return h('div', { class: `forgets scroll ${density}`, 'data-keep': 'forgets' },
    shown.length ? shown.map(row) : h('div', { class: 'empty' }, list.length ? 'Aucun élève à 3 croix ou plus.' : 'Cette classe n\'a pas encore d\'élèves.'));
}

// ---------- Export des notes (1.13) : un tableur, une ligne par élève, une colonne par évaluation (note sur 20) ----------
function exportNotes(cls) {
  const evs = app.repo.list('evaluations').filter((e) => e.classId === cls.id && !e.deleted).sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  if (!evs.length) return toast('Aucune évaluation dans cette classe.');
  const students = activeStudents(cls).slice().sort((a, b) => collator.compare(studentLabel(a), studentLabel(b)));
  const q = (x) => `"${String(x ?? '').replace(/"/g, '""')}"`;
  const num = (v) => (v == null ? '' : String(Math.round(v * 100) / 100).replace('.', ','));
  const head = ['Élève', ...evs.map((e) => evTitle(e))];
  const rows = students.map((s) => [studentLabel(s), ...evs.map((e) => { const t = studentTotals(e, s.id); return t.status !== 'present' ? (t.status === 'absent' ? 'ABS' : 'INAP') : t.noScore ? '' : num(t.final ?? t.provisional); })]);
  const csv = '\ufeff' + [head, ...rows].map((r) => r.map(q).join(';')).join('\r\n');
  download(`notes-${cls.name.replace(/\s+/g, '-')}.csv`, csv, 'text/csv;charset=utf-8');
  toast('Notes exportées (séparateur « ; », s\'ouvre dans Sheets ou Excel).');
}
