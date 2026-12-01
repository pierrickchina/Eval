// 2.2 · Tennis de table (3e) : outil « Stratégie ».
// Onglet Fiches : pour chaque élève, une valeur de maîtrise de 1 à 5 par type de jeu (5 pictogrammes),
// le point fort se déduit (valeur la plus haute), le point faible se choisit dans une liste.
// Onglet Exemples : on choisit un point fort et / ou un point faible, l'outil propose la stratégie (fiche verso).
import { app, registerView, render } from '../app.js';
import { h, openDialog, confirmDialog } from './dom.js';
import { collator } from '../util.js';
import { studentLabel } from '../data/schema.js';
import { activitiesOf, touchTool } from '../logic/activities.js';
import { toolScreen, toolMenu } from './kit.js';
import { shareXlsx } from './exports.js';
import * as ST from '../logic/strategie.js';

const V = { fort: null, faible: null };

// ---------- Pictogrammes (dessinés pour PEPS, traits simples) ----------
const PICTO = {
  // deux raquettes : jeu régulier
  reg: '<circle cx="8" cy="8" r="4.5"/><path d="M11 11l3 3"/><circle cx="16" cy="8" r="4.5"/><path d="M13 11l-3 3"/><circle cx="12" cy="20" r="1.6" fill="currentColor"/>',
  // cible : jeu placé
  place: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5.5"/><circle cx="12" cy="12" r="2" fill="currentColor"/>',
  // haltère : jeu fort
  fort: '<path d="M6 12h12"/><rect x="2.5" y="8" width="3.5" height="8" rx="1"/><rect x="18" y="8" width="3.5" height="8" rx="1"/><path d="M1 10.5v3M23 10.5v3"/>',
  // drapeau à damier : service
  serv: '<path d="M5 22V3"/><path d="M5 4h14v9H5"/><path d="M5 8.5h14M9.7 4v9M14.3 4v9"/><rect x="5" y="4" width="4.7" height="4.5" fill="currentColor"/><rect x="14.3" y="4" width="4.7" height="4.5" fill="currentColor"/><rect x="9.7" y="8.5" width="4.6" height="4.5" fill="currentColor"/>',
  // flèche courbe : effet
  effet: '<path d="M4 17c2-8 10-12 16-8"/><path d="M15 6l5 3-3.5 4.5"/>',
};
export function picto(k, size = 28) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('width', size); svg.setAttribute('height', size);
  svg.setAttribute('fill', 'none'); svg.setAttribute('stroke', 'currentColor'); svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linecap', 'round'); svg.setAttribute('stroke-linejoin', 'round'); svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = PICTO[k] || '';
  return svg;
}

function ctxFor(r) {
  const cls = app.repo.get('classes', r.classId);
  const act = cls && !cls.deleted ? activitiesOf(cls).find((a) => a.id === r.actId) : null;
  if (!act) return null;
  const students = cls.students.filter((s) => s.active !== false).sort((a, b) => collator.compare(studentLabel(a), studentLabel(b)));
  return { cls, act, D: ST.strategieOf(act), students, save: () => { touchTool(act, 'strategie'); return app.repo.save('classes', cls); } };
}

registerView('strategie', (r) => {
  const c = ctxFor(r);
  if (!c) return toolScreen(r, { title: 'Stratégie', body: h('div', { class: 'empty' }, h('h2', null, 'Outil du carnet d\'une classe'), h('p', null, 'Ajoutez-le à l\'activité Tennis de table d\'une classe, dans son carnet de bord.')) });
  const { D, students } = c;
  const apply = (fn) => { fn(); c.save(); render(); };
  const tab = r.tab === 'exemples' ? 'exemples' : 'fiches';
  const menu = toolMenu({ items: [
    { label: 'Exporter (tableur)', onClick: () => shareXlsx(`Stratégie ${c.cls.name}`, sheets(c)) }],
  danger: [{ label: 'Tout effacer (nouvelle séquence)', danger: true, onClick: async () => { if (await confirmDialog('Effacer les valeurs et les points faibles de tous les élèves ?', 'Effacer', { danger: true })) apply(() => { D.v = {}; D.faible = {}; }); } }],
  help: 'strategie' });
  const screen = (body) => toolScreen(r, { cls: 'strategie', title: 'Stratégie', sub: `${c.act.name} · ${c.cls.name}`, tabs: [['fiches', 'Fiches'], ['exemples', 'Exemples']], menu, body });

  if (tab === 'exemples') return screen(exemplesTab());

  // ---------- Fiches : une ligne par élève ----------
  const row = (s) => {
    const vals = D.v[s.id] || {};
    const forts = ST.pointsForts(vals);
    return h('tr', null,
      h('td', null, h('button', { type: 'button', class: 'stname', onClick: () => studentDialog(c, s) }, studentLabel(s))),
      ST.STRAT.map((x) => h('td', { class: 'stcell' }, h('button', { type: 'button', class: `stval v${vals[x.k] || 0} ${forts.includes(x.k) ? 'top' : ''}`, 'aria-label': `${x.label} : ${vals[x.k] || 'vide'}`,
        onClick: () => apply(() => { D.v[s.id] = { ...vals, [x.k]: ST.nextValue(vals[x.k]) }; if (D.v[s.id][x.k] == null) delete D.v[s.id][x.k]; }) }, vals[x.k] ? String(vals[x.k]) : '·'))),
      h('td', { class: 'stfort' }, forts.length ? forts.map((k) => h('span', { class: 'stpic on', title: ST.stratOf(k).label }, picto(k, 22))) : h('span', { class: 'muted' }, '–')),
      h('td', null, h('select', { class: 'stselect', 'aria-label': 'Point faible', onChange: (e) => apply(() => { if (e.target.value) D.faible[s.id] = e.target.value; else delete D.faible[s.id]; }) },
        h('option', { value: '' }, '—'), ST.STRAT.map((x) => h('option', { value: x.k, selected: D.faible[s.id] === x.k }, x.label)))));
  };
  return screen(h('div', { class: 'scroll grow listpad', 'data-keep': 'st-fiches' },
    h('p', { class: 'muted small' }, 'Touchez une case pour donner la maîtrise de 1 à 5 (encore une fois après 5 : la case se vide). Le point fort est la valeur la plus haute. Touchez un prénom pour voir sa stratégie.'),
    h('div', { style: { overflowX: 'auto' } }, h('table', { class: 'edit sttab' },
      h('thead', null, h('tr', null, h('th', null, 'Élève'),
        ST.STRAT.map((x) => h('th', { class: 'stth', title: `${x.label} : ${x.desc}` }, picto(x.k, 26), h('small', null, x.label))),
        h('th', null, 'Point fort'), h('th', null, 'Point faible'))),
      h('tbody', null, students.map(row))))));
});

/** Onglet Exemples : je choisis le point fort et / ou le point faible de l'adversaire. */
function exemplesTab() {
  const pick = (key, title, hint) => h('div', { class: 'field' }, h('h3', { class: 'toolsec' }, `${title} → ${hint}`),
    h('div', { class: 'stpicks' }, ST.STRAT.map((x) => h('button', { type: 'button', class: `stpick ${V[key] === x.k ? 'on' : ''} ${key}`, onClick: () => { V[key] = V[key] === x.k ? null : x.k; render(); } },
      picto(x.k, 34), h('b', null, x.label), h('small', null, x.desc)))));
  const ex = ST.exemples(V.fort, V.faible);
  return h('div', { class: 'scroll grow listpad', 'data-keep': 'st-ex' },
    pick('fort', 'Son point fort', 'je me protège'),
    pick('faible', 'Son point faible', 'j\'en profite'),
    ex.length ? h('div', { class: 'stex' }, ex.map((x) => h('article', { class: `stcard ${x.kind}` }, h('header', null, picto(x.k, 28), h('b', null, x.title), h('span', null, `→ ${x.head}`)), h('p', null, x.text))))
      : h('p', { class: 'muted' }, 'Choisissez un point fort, un point faible, ou les deux : la stratégie s\'affiche ici.'));
}

/** Fenêtre d'un élève : sa stratégie, vue par l'adversaire. */
function studentDialog(c, s) {
  const forts = ST.pointsForts(c.D.v[s.id] || {});
  const ex = [...forts.flatMap((k) => ST.exemples(k, null)), ...ST.exemples(null, c.D.faible[s.id])];
  openDialog({ title: `Jouer contre ${studentLabel(s)}`, wide: true,
    body: ex.length ? h('div', { class: 'stex' }, ex.map((x) => h('article', { class: `stcard ${x.kind}` }, h('header', null, picto(x.k, 28), h('b', null, x.title), h('span', null, `→ ${x.head}`)), h('p', null, x.text))))
      : h('p', { class: 'muted' }, 'Pas encore de valeurs pour cet élève.'),
    actions: [{ label: 'Fermer' }] });
}

function sheets(c) {
  return [{ name: 'Stratégie', rows: [['Élève', ...ST.STRAT.map((x) => x.label), 'Point fort', 'Point faible'],
    ...c.students.map((s) => { const v = c.D.v[s.id] || {}; return [studentLabel(s), ...ST.STRAT.map((x) => v[x.k] ?? ''), ST.pointsForts(v).map((k) => ST.stratOf(k).label).join(', '), ST.stratOf(c.D.faible[s.id])?.label || '']; })] }];
}
