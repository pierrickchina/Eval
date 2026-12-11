// 2.2 · Tennis de table (3e) : outil « Stratégie ».
// 2.4 · Onglets : Classe (récapitulatif imprimable ; un élève → « Jouer contre ») · Fiche (la fiche verso, telle quelle)
// · Exemples (point fort / point faible → stratégie) · Données (tableau de l'enseignant : maîtrise de 1 à 5,
// point fort déduit, un ou deux points faibles).
import { app, registerView, render } from '../app.js';
import { h, btn, openDialog, confirmDialog } from './dom.js';
import { printNode } from './printView.js';
import { collator } from '../util.js';
import { studentLabel } from '../data/schema.js';
import { dayTag } from './badges.js';
import { activitiesOf, touchTool } from '../logic/activities.js';
import { toolScreen, toolMenu } from './kit.js';
import { shareXlsx } from './exports.js';
import * as ST from '../logic/strategie.js';

const V = { fort: null, faible: null };

// ---------- Pictogrammes : les symboles de la fiche verso de l'enseignant (img/strat) ----------
export function picto(k, size = 28) {
  return h('img', { class: 'stimg', src: `img/strat/${k}.png`, alt: '', width: size, height: size, style: { width: `${size}px`, height: `${size}px` } });
}
/** Points faibles d'un élève (2.4 : jusqu'à deux). */
const faiblesOf = (D, sid) => [D.faible[sid], D.faible2?.[sid]].filter(Boolean);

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
  const tab = ['fiche', 'exemples', 'donnees'].includes(r.tab) ? r.tab : 'classe';
  const menu = toolMenu({ items: [
    { label: 'Imprimer le récapitulatif de la classe', onClick: () => printNode(classRecap(c, true), { landscape: true }) },
    { label: 'Imprimer la fiche « Des idées de stratégies »', onClick: () => printNode(ficheNode(true), { landscape: true }) },
    { label: 'Exporter (tableur)', onClick: () => shareXlsx(`Stratégie ${c.cls.name}`, sheets(c)) }],
  danger: [{ label: 'Tout effacer (nouvelle séquence)', danger: true, onClick: async () => { if (await confirmDialog('Effacer les valeurs et les points faibles de tous les élèves ?', 'Effacer', { danger: true })) apply(() => { D.v = {}; D.faible = {}; D.faible2 = {}; }); } }],
  help: 'strategie' });
  const screen = (body) => toolScreen(r, { cls: 'strategie', title: 'Stratégie', sub: `${c.act.name} · ${c.cls.name}`,
    tabs: [['classe', 'Classe'], ['fiche', 'Fiche'], ['exemples', 'Exemples'], ['donnees', 'Données']], menu, body });

  if (tab === 'exemples') return screen(exemplesTab());
  if (tab === 'fiche') return screen(h('div', { class: 'scroll grow listpad', 'data-keep': 'st-fiche' }, ficheNode()));
  if (tab === 'classe') return screen(h('div', { class: 'scroll grow listpad', 'data-keep': 'st-classe' },
    h('div', { class: 'row wrap', style: { alignItems: 'center', marginBottom: '10px' } },
      h('span', { class: 'muted small grow' }, 'Touchez un élève pour voir comment jouer contre lui.'),
      btn('Imprimer', { icon: 'print', onClick: () => printNode(classRecap(c, true), { landscape: true }) })),
    classRecap(c)));

  // ---------- Données : une ligne par élève (tableau de l'enseignant) ----------
  D.faible2 ??= {};
  const faibleSel = (s, key) => h('select', { class: 'stselect', 'aria-label': key === 'faible' ? 'Point faible' : '2e point faible',
    onChange: (e) => apply(() => { if (e.target.value) D[key][s.id] = e.target.value; else delete D[key][s.id]; if (key === 'faible' && !e.target.value && D.faible2[s.id]) { D.faible[s.id] = D.faible2[s.id]; delete D.faible2[s.id]; } }) },
  h('option', { value: '' }, '—'), ST.STRAT.map((x) => h('option', { value: x.k, selected: D[key][s.id] === x.k }, x.label)));
  const row = (s) => {
    const vals = D.v[s.id] || {};
    const forts = ST.pointsForts(vals);
    const two = D.faible2[s.id] || D.show2?.[s.id];
    return h('tr', { class: dayTag(c.cls, s.id) ? 'dayoff' : '' }, // 3.0 : absent ou inapte aujourd'hui = ligne grisée, saisie toujours possible
      h('td', null, h('span', { class: 'stnamestatic' }, studentLabel(s)), dayTag(c.cls, s.id)),
      ST.STRAT.map((x) => h('td', { class: 'stcell' }, h('button', { type: 'button', class: `stval v${vals[x.k] || 0} ${forts.includes(x.k) ? 'top' : ''}`, 'aria-label': `${x.label} : ${vals[x.k] || 'vide'}`,
        onClick: () => apply(() => { D.v[s.id] = { ...vals, [x.k]: ST.nextValue(vals[x.k]) }; if (D.v[s.id][x.k] == null) delete D.v[s.id][x.k]; }) }, vals[x.k] ? String(vals[x.k]) : '·'))),
      h('td', { class: 'stfort' }, forts.length ? forts.map((k) => h('span', { class: 'stpic on', title: ST.stratOf(k).label }, picto(k, 26))) : h('span', { class: 'muted' }, '–')),
      h('td', { class: 'stfaibles' }, faibleSel(s, 'faible'),
        two ? faibleSel(s, 'faible2') : D.faible[s.id] ? h('button', { type: 'button', class: 'stplus', title: 'Ajouter un 2e point faible', 'aria-label': 'Ajouter un 2e point faible',
          onClick: () => { D.show2 = { ...(D.show2 || {}), [s.id]: true }; render(); } }, '+') : null));
  };
  return screen(h('div', { class: 'scroll grow listpad', 'data-keep': 'st-fiches' },
    h('p', { class: 'muted small' }, 'Touchez une case pour donner la maîtrise de 1 à 5 (encore une fois après 5 : la case se vide). Le point fort est la valeur la plus haute. « + » : un 2e point faible.'),
    h('div', { style: { overflowX: 'auto' } }, h('table', { class: 'edit sttab' },
      h('thead', null, h('tr', null, h('th', null, 'Élève'),
        ST.STRAT.map((x) => h('th', { class: 'stth', title: `${x.label} : ${x.desc}` }, picto(x.k, 30), h('small', null, x.label))),
        h('th', null, 'Point fort'), h('th', null, 'Point faible'))),
      h('tbody', null, students.map(row))))));
});

/** Récapitulatif de la classe : une carte par élève (points forts, points faibles). */
function classRecap(c, print = false) {
  const card = (s) => {
    const forts = ST.pointsForts(c.D.v[s.id] || {});
    const faibles = faiblesOf(c.D, s.id);
    const empty = !forts.length && !faibles.length;
    return h(print ? 'div' : 'button', { type: print ? null : 'button', class: `strecard ${empty ? 'empty' : ''}`, onClick: print ? null : () => studentDialog(c, s) },
      h('b', { class: 'strname' }, studentLabel(s), print ? null : dayTag(c.cls, s.id)),
      h('div', { class: 'strline fort' }, h('small', null, 'Fort'), forts.length ? forts.map((k) => h('span', { class: 'strpic', title: ST.stratOf(k).label }, picto(k, 30), h('em', null, ST.stratOf(k).label))) : h('span', { class: 'muted' }, '–')),
      h('div', { class: 'strline faible' }, h('small', null, 'Faible'), faibles.length ? faibles.map((k) => h('span', { class: 'strpic', title: ST.stratOf(k).label }, picto(k, 30), h('em', null, ST.stratOf(k).label))) : h('span', { class: 'muted' }, '–')));
  };
  return h('div', { class: `strecap ${print ? 'print' : ''}` },
    print ? h('h1', null, `Stratégie · ${c.act.name} · ${c.cls.name}`) : null,
    h('div', { class: 'strecards' }, c.students.map(card)));
}

/** La fiche verso « Des idées de stratégies », à l'identique (mêmes symboles, mêmes textes, même mise en page). */
function ficheNode(print = false) {
  return h('div', { class: `stfiche ${print ? 'print' : ''}` },
    h('div', { class: 'stfhead' },
      h('div', null, h('div', { class: 'stfsup' }, 'Tennis de table 3e'), h('div', { class: 'stftitle' }, 'Des idées de stratégies')),
      h('div', { class: 'stfhint' }, 'Je peux choisir une idée ou en inventer une, je l\'écris au recto, puis je l\'essaie pendant le match.')),
    h('div', { class: 'stfgrid' },
      h('div', { class: 'stfrow head' }, h('div'), h('div', null, 'Son point fort → je me protège'), h('div', { class: 'grey' }, 'Son point faible → j\'en profite')),
      ST.STRAT.map((x) => h('div', { class: 'stfrow' },
        h('div', { class: 'stfkey' }, h('img', { src: `img/strat/${x.k}.png`, alt: '' }), h('div', null, h('b', null, x.label), h('small', null, x.desc))),
        h('div', null, x.fort), h('div', { class: 'grey' }, x.faible)))));
}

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
  const ex = [...forts.flatMap((k) => ST.exemples(k, null)), ...faiblesOf(c.D, s.id).flatMap((k) => ST.exemples(null, k))];
  openDialog({ title: `Jouer contre ${studentLabel(s)}`, wide: true,
    body: ex.length ? h('div', { class: 'stex' }, ex.map((x) => h('article', { class: `stcard ${x.kind}` }, h('header', null, picto(x.k, 28), h('b', null, x.title), h('span', null, `→ ${x.head}`)), h('p', null, x.text))))
      : h('p', { class: 'muted' }, 'Pas encore de valeurs pour cet élève.'),
    actions: [{ label: 'Fermer' }] });
}

function sheets(c) {
  return [{ name: 'Stratégie', rows: [['Élève', ...ST.STRAT.map((x) => x.label), 'Point fort', 'Point(s) faible(s)'],
    ...c.students.map((s) => { const v = c.D.v[s.id] || {}; return [studentLabel(s), ...ST.STRAT.map((x) => v[x.k] ?? ''), ST.pointsForts(v).map((k) => ST.stratOf(k).label).join(', '), faiblesOf(c.D, s.id).map((k) => ST.stratOf(k).label).join(', ')]; })] }];
}
