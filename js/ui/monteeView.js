// Outil Montée de niveau (tennis de table) : glisser-déposer des prénoms sur 10 niveaux ; toute l'échelle tient sur l'écran.
import { app, registerView, go, render } from '../app.js';
import { archiveItem, archiveScreen } from './archive.js';
import { h, openDialog, popMenu, toast } from './dom.js';
import { collator, clone } from '../util.js';
import { studentLabel } from '../data/schema.js';
import { activitiesOf, touchTool } from '../logic/activities.js';
import { toolScreen, toolMenu, sessionTabs } from './kit.js';
import { attachDrag } from './drag.js';
import { whistleBadge } from './badges.js';
import { practices } from '../logic/today.js';
import { buzz } from './foundations.js';
import * as MT from '../logic/montee.js';

registerView('montee', (r) => {
  const cls = app.repo.get('classes', r.classId);
  const act = cls ? activitiesOf(cls).find((a) => a.id === r.actId) : null;
  if (!act) { queueMicrotask(() => go('home')); return h('div'); }
  const M = MT.monteeOf(act);
  const students = cls.students.filter((s) => s.active !== false).sort((a, b) => collator.compare(studentLabel(a), studentLabel(b)));
  const save = () => { touchTool(act, 'montee'); return app.repo.save('classes', cls); };
  const apply = (fn) => { fn(); buzz('tap'); render(); save(); };
  const crit = MT.criteria(M);
  const place = MT.placeOf(M);
  const lvOf = (sid) => MT.levelOf(M, sid);
  const w = MT.weights(M, students.map((s) => s.id));
  const chip = (s) => h('div', { class: `mtchip ${practices(cls, s.id) ? '' : 'off-today'}`, 'data-sid': s.id, role: 'button', tabindex: 0 }, studentLabel(s), whistleBadge(act, s.id, 14));
  const unplaced = students.filter((s) => !lvOf(s.id));
  const rows = [];
  for (let lv = 10; lv >= 1; lv--) {
    const here = students.filter((s) => lvOf(s.id) === lv);
    rows.push(h('div', { class: `mtrow ${here.length ? '' : 'empty'}`, 'data-zone': String(lv), style: { flexGrow: w[lv - 1] || 0, '--lc': MT.LEVEL_COLORS[lv - 1] } },
      h('div', { class: 'mtnum' }, String(lv)),
      h('div', { class: 'mtcrit' }, crit[lv - 1] || h('span', { class: 'muted' }, '—')),
      h('div', { class: 'mtkids' }, here.map(chip))));
  }
  // 2.3 : une photo datée de l'échelle à chaque séance (l'échelle continue d'une séance à l'autre)
  const mtSummary = (x) => { const lv = students.map((s) => MT.levelOf(x, s.id)).filter(Boolean); const n = lv.length; const avg = n ? (lv.reduce((a, b) => a + b, 0) / n).toFixed(1) : '–'; // 3.6.2 : le niveau 1 de départ compte
    return { title: `Échelle · ${MT.MONTEE_SHEETS.find((y) => y.id === x.sheet)?.name || ''}`, lines: [`${n} élèves placés · niveau moyen ${avg}`] }; };
  // 2.7 : 🏠 Accueil (photos datées des séances, « Nouvelle séance ») · Échelle
  const keep = archiveItem({ tool: 'montee', r, data: () => clone(M), summary: mtSummary });
  const empty = !MT.started(M); // 3.6.2 : personne n'a bougé → pas de séance en cours à montrer
  if (r.tab === 'seances') {
    return archiveScreen({ tool: 'montee', r, cls: 'montee', title: 'Montée de niveau', sub: `${act.name} · ${cls.name}`, label: 'Échelle',
      current: empty ? null : mtSummary(M), currentData: () => clone(M), newSession: { label: 'Nouvelle séance', hint: 'Garde une photo de l’échelle ; l’échelle continue', onClick: () => (empty ? go('montee', { ...r, tab: undefined }) : keep.onClick()) },
      clear: () => { M.place = {}; return save(); },
      restore: async (data) => { Object.assign(M, data); await save(); } });
  }
  const menu = toolMenu({ items: [
    ...MT.MONTEE_SHEETS.map((x) => ({ label: x.name, active: M.sheet === x.id, onClick: () => apply(() => { M.sheet = x.id; }) })),
    '-',
    { label: 'Tout le monde au niveau 1', onClick: () => { const snap = clone(place); apply(() => { M.place[M.sheet] = {}; }); toast('Tous au niveau 1.', { action: 'Annuler', ms: 8000, onAction: () => apply(() => { M.place[M.sheet] = snap; }) }); } },
    ],
    settings: () => critDialog(M, () => { render(); save(); }),
    danger: [{ label: 'Tout retirer de l\'échelle', danger: true, onClick: () => { const snap = clone(place); apply(() => { M.place[M.sheet] = Object.fromEntries(students.map((s) => [s.id, 0])); }); toast('Échelle vidée.', { action: 'Annuler', ms: 8000, onAction: () => apply(() => { M.place[M.sheet] = snap; }) }); } }],
    help: 'montee' });
  const sheet = MT.MONTEE_SHEETS.find((x) => x.id === M.sheet);
  const root = toolScreen(r, { cls: 'montee', title: 'Montée de niveau', sub: `${act.name} · ${cls.name} · ${sheet?.name || ''}`, menu, tabsNode: sessionTabs(r, 'Échelle'), body: [
    unplaced.length ? h('div', { class: 'mtpool', 'data-zone': '0' }, h('b', null, `Hors échelle (${unplaced.length})`), unplaced.map(chip)) : h('div', { class: 'mtpool slim', 'data-zone': '0' }, h('span', { class: 'muted small' }, 'Glissez un élève ici pour le retirer de l\'échelle')),
    h('div', { class: 'mtladder' }, rows)] });
  attachDrag(root, (sid, zone) => apply(() => MT.setLevel(M, sid, Number(zone))), (sid, el) => {
    const lv = lvOf(sid);
    popMenu(el, [
      { label: '↑ Monter d\'un niveau', disabled: lv >= 10, onClick: () => apply(() => MT.setLevel(M, sid, lv + 1)) },
      { label: '↓ Descendre d\'un niveau', disabled: lv <= 1, onClick: () => apply(() => MT.setLevel(M, sid, lv - 1)) },
      '-',
      ...[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((n) => ({ label: `Niveau ${n}`, active: lv === n, onClick: () => apply(() => MT.setLevel(M, sid, n)) })),
      lv ? { label: 'Retirer de l\'échelle', onClick: () => apply(() => MT.setLevel(M, sid, 0)) } : null,
    ].filter(Boolean));
  }, { chip: '.mtchip', key: 'sid' });
  return root;
});

function critDialog(M, done) {
  const list = MT.criteria(M).slice();
  const body = h('div', { class: 'dlg-body' }, [10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((n) => h('div', { class: 'listrow' }, h('b', { style: { width: '2em' } }, String(n)),
    h('input', { type: 'text', value: list[n - 1], style: { flex: 1 }, onChange: (e) => { list[n - 1] = e.target.value; } }))));
  openDialog({ title: 'Défis de la fiche', body, wide: true, actions: [
    { label: 'Fiche d\'origine', onClick: () => { delete M.sheets[M.sheet]; done(); } },
    { label: 'Enregistrer', primary: true, onClick: () => { M.sheets[M.sheet] = list; done(); } }] });
}
