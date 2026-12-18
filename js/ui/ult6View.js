// 3.4 — Défis Ultimate 6e (fiche « Ultimate 6e — Défis et suivi » de l'équipe) : consignes en grand (exercice 1, niveaux 0 à 3,
// défis 1 à 4), fiche d'observation par élève, suivi élève × séance ; le niveau suivant est proposé, le professeur le valide.
// Onglets d'une séance : Consignes · Fiches · Suivi · Correction. Données : act.ult6 = { sessions, levels }.
import * as INST from './instances.js';
import { app, registerView, go, render } from '../app.js';
import { h, btn, icon, toast, openDialog } from './dom.js';
import { fmtDate, todayISO, collator } from '../util.js';
import { studentLabel } from '../data/schema.js';
import { activitiesOf, touchTool } from '../logic/activities.js';
import { practices } from '../logic/today.js';
import * as U6 from '../logic/ult6.js';
import { toolScreen, toolMenu, seg, sessionCards, newTile } from './kit.js';

const V = { view: 'n0' };

function ctxFor(r) {
  const cls = r.scope === 'act' ? app.repo.get('classes', r.classId) : null;
  const act = cls && !cls.deleted ? activitiesOf(cls).find((a) => a.id === r.actId) : null;
  if (!act) return null;
  const students = cls.students.filter((s) => s.active !== false).sort((a, b) => collator.compare(studentLabel(a), studentLabel(b)));
  return { cls, act, U: U6.ultOf(act), students, sub: `${act.name} · ${cls.name}`, save: () => { touchTool(act, 'ult6'); return app.repo.save('classes', cls); } };
}
const titleOf = (s) => `Défis Ultimate · ${fmtDate(s.date)}`;
const lvChip = (l, extra = '') => h('span', { class: `u6lv lv${l} ${extra}` }, `N${l}`);
const filled = (f) => f && (f.ex1 != null || f.p1 != null || f.p2 != null || f.pts != null);

registerView('ult6', (r) => {
  const c = ctxFor(r);
  if (!c) return toolScreen(r, { title: 'Défis Ultimate 6e', body: h('div', { class: 'empty' }, h('h2', null, 'Outil du carnet d\'une classe'), h('p', null, 'Ajoutez-le à l\'activité Ultimate d\'une classe de 6e, dans son carnet de bord.')) });
  const R = INST.registry('ult6', r);
  R.list = c.U.sessions.map((x) => ({ id: x.id, title: titleOf(x) }));
  INST.openToday(r, 'iid', c.U.sessions);
  const s = r.iid ? c.U.sessions.find((x) => x.id === r.iid) : null;
  if (s && R.open.at(-1) !== s.id) { INST.openTab(R, s.id); INST.saveRegistry('ult6', r, R); }
  const tabsNode = INST.instanceTabs(r, { tool: 'ult6', R });
  if (s) return sessionView(r, c, s, tabsNode);
  const open = (x) => { const { name: _n, tab: _t, ...p } = r; go('ult6', { ...p, iid: x.id }); };
  const add = newTile('Nouvelle séance de défis', 'Consignes en grand, fiches d\'observation, niveau suivant proposé', () => { const x = U6.newSession(todayISO()); c.U.sessions.push(x); c.save(); open(x); });
  const list = [...c.U.sessions].sort((a, b) => (a.date < b.date ? 1 : -1));
  return toolScreen(r, { title: 'Défis Ultimate 6e', sub: c.sub, menu: toolMenu({ help: 'ult6' }), tabsNode,
    body: h('div', { class: 'scroll grow listpad insthome', 'data-keep': 'ult6-list' }, sessionCards(list.map((x) => {
      const n = Object.values(x.fiches).filter(filled).length;
      return { id: x.id, date: x.date, title: titleOf(x), current: x.date === todayISO(), lines: [`${n} fiche${n > 1 ? 's' : ''} remplie${n > 1 ? 's' : ''}`],
        open: () => open(x),
        menu: [{ label: 'Supprimer', danger: true, onClick: async () => { const i = c.U.sessions.indexOf(x); c.U.sessions.splice(i, 1); await INST.removeInstance('ult6', r, R, x.id); c.save(); render();
          toast('Séance de défis supprimée.', { action: 'Annuler', ms: 8000, onAction: () => { c.U.sessions.splice(i, 0, x); c.save(); render(); } }); } }] };
    }), { add, empty: 'Pas encore de séance : touchez « Nouvelle séance de défis ».' })) });
});

function sessionView(r, c, s, tabsNode) {
  const apply = (fn) => { fn(); c.save(); render(); };
  const tab = ['fiches', 'suivi', 'correct'].includes(r.tab) ? r.tab : 'consignes';
  const body = tab === 'consignes' ? consignesNode() : tab === 'fiches' ? fichesNode(c, s, apply) : tab === 'suivi' ? suiviNode(c, apply) : correctNode(c, s, apply);
  return toolScreen(r, { cls: 'ult6', title: titleOf(s), sub: c.sub, menu: toolMenu({ items: tab === 'suivi' ? [{ label: 'Valider tous les niveaux proposés', onClick: () => validateAll(c, apply) }] : [], help: 'ult6' }), tabsNode,
    tabs: [['consignes', 'Consignes'], ['fiches', 'Fiches'], ['suivi', 'Suivi'], ['correct', 'Correction']],
    fallback: () => { const { iid: _i, tab: _t, name: _n, ...p } = r; go('ult6', p); },
    body: h('div', { class: 'scroll grow listpad', 'data-keep': `ult6-${tab}-${s.id}` }, body) });
}

// ---------- Consignes (en grand, à montrer aux élèves) ----------

const li = (a) => h('ul', null, a.map((x) => h('li', null, x)));
const schema = (a) => h('div', { class: 'u6schema' }, a.map((x) => (Array.isArray(x) ? h('div', null, x[0], h('b', null, x[1])) : h('div', null, x))));

function consignesNode() {
  const pick = seg([['ex1', 'Exercice 1'], ...U6.NIV.map((n, i) => [`n${i}`, n.t]), ...U6.DEF.map((d, i) => [`d${i}`, d.t])], V.view, (k) => { V.view = k; render(); }, 'wrap u6pick');
  let card;
  if (V.view === 'ex1') {
    const E = U6.EX1;
    card = [h('h2', null, E.title), h('div', { class: 'u6mission' }, h('b', null, 'Consigne : '), E.consigne), h('div', { class: 'u6ok' }, h('b', null, 'Défi : '), E.defi), h('p', null, h('b', null, 'Déroulement : '), E.deroule)];
  } else if (V.view[0] === 'n') {
    const l = Number(V.view.slice(1)), n = U6.NIV[l];
    card = [h('h2', null, `Défi Ultimate — ${n.t}`), h('div', { class: 'u6mission' }, h('b', null, 'Ta mission : '), n.m), schema(n.s),
      h('h3', null, 'Les règles du défi'), li(U6.NIV_RULES),
      h('h3', null, 'Essai perdu (retour immédiat dans l’en-but de départ) si :'), li(U6.nivLost(l)),
      h('p', null, h('b', null, 'Rôle de l’observateur : '), U6.nivObs(l)),
      h('div', { class: 'u6ok' }, h('b', null, 'Défi réussi : '), n.v), n.c ? h('div', { class: 'u6tip' }, h('b', null, 'Coup de pouce : '), n.c) : null,
      h('p', { class: 'muted' }, 'Le passage s’arrête quand le disque est perdu.')];
  } else {
    const d = U6.DEF[Number(V.view.slice(1))];
    card = [h('h2', null, `${d.t} · ${d.n}`), h('div', { class: 'u6mission' }, h('b', null, 'Ta mission : '), U6.DEF_MISSION),
      h('h3', null, 'Comment jouer ?'), li(d.j), h('h3', null, 'Les règles à respecter'), li(U6.DEF_RULES),
      h('p', null, h('b', null, 'Le rôle de l’observateur : '), U6.DEF_OBS),
      h('h3', null, 'Points par zone'), schema(['En-but de départ', ...U6.ZONES]),
      h('div', { class: 'u6ok' }, h('b', null, 'Pour valider ton défi : '), 'obtenir au moins 36 points et ne pas perdre le disque.'), d.tip ? h('div', { class: 'u6tip' }, d.tip) : null,
      h('p', { class: 'muted' }, 'Le passage s’arrête quand le disque est perdu.')];
  }
  return h('div', { class: 'u6cons' }, pick, h('article', { class: 'u6card' }, card));
}

// ---------- Fiches (fiche d'observation d'un élève) ----------

function fichesNode(c, s, apply) {
  const list = c.students.filter((x) => practices(c.cls, x.id) || s.fiches[x.id]);
  return h('div', { class: 'u6fiches' }, h('p', { class: 'muted small' }, 'Touchez un prénom pour remplir sa fiche d\'observation (l\'élève observateur peut le faire). Le niveau affiché est celui validé par le professeur.'),
    h('div', { class: 'u6grid' }, list.map((x) => {
      const f = s.fiches[x.id], done = filled(f), prop = U6.proposedOf(f);
      return h('button', { type: 'button', class: `u6who ${done ? 'done' : ''}`, onClick: () => ficheDialog(c, s, x, apply) },
        lvChip(U6.levelOf(c.U, x.id)), h('span', { class: 'fit' }, studentLabel(x)),
        done ? h('small', null, prop != null ? `→ N${prop}` : 'fiche commencée') : h('small', { class: 'muted' }, 'à remplir'));
    })));
}

function ficheDialog(c, s, stu, apply) {
  const sid = stu.id;
  const f = s.fiches[sid] ? { ...s.fiches[sid] } : U6.blankFiche(c.U, sid);
  const body = h('div', { class: 'dlg-body u6fiche' });
  const num = (k, max, label) => h('input', { type: 'number', min: 0, max, inputmode: 'numeric', value: f[k] ?? '', 'aria-label': label, class: 'u6num',
    onChange: (e) => { const v = e.target.value === '' ? null : Math.max(0, Math.min(max, Math.round(Number(e.target.value)))); f[k] = Number.isFinite(v) ? v : null; paint(); } });
  const tens = (k) => h('div', { class: 'seg wrap u6ten' }, Array.from({ length: 11 }, (_, i) => h('button', { type: 'button', class: f[k] === i ? 'on' : '', onClick: () => { f[k] = f[k] === i ? null : i; paint(); } }, String(i))));
  const lvSeg = (k, cur) => seg([0, 1, 2, 3].map((i) => [i, `Niveau ${i}`]), cur, (v) => { f[k] = v; paint(); }, 'wrap');
  const res = (p) => { if (p == null) return null; const [k, l, t] = U6.smiley(p); return h('div', { class: `u6res ${k}` }, `${l} · ${t}`); };
  const paint = () => {
    const l2 = U6.l2Of(f), sug = f.p2 == null ? null : U6.suggestDefi(l2, f.p2), dv = f.defi ?? sug;
    body.replaceChildren(
      h('section', null, h('h3', null, 'Exercice 1 : les passes en revers'), h('p', { class: 'muted small' }, '30 lancers · défi : au moins 24 passes réussies'),
        h('div', { class: 'row' }, h('label', null, 'Passes réussies ', num('ex1', 30, 'Passes réussies sur 30'), ' / 30'),
          f.ex1 != null ? h('span', { class: `u6res ${f.ex1 >= 24 ? 'g' : 'y'}` }, f.ex1 >= 24 ? 'Défi réussi' : 'Pas encore') : null)),
      h('section', null, h('h3', null, 'Exercice 2 : passes en avançant vers l’en-but'), h('p', { class: 'muted small' }, '10 passages par temps · défi : au moins 7 sur 10'),
        h('b', null, 'Temps 1'), lvSeg('l1', f.l1), tens('p1'), res(f.p1),
        h('b', null, `Temps 2 (conseillé : niveau ${f.p1 == null ? f.l1 : U6.nextLvl(f.l1, f.p1)})`), lvSeg('l2', l2), tens('p2'), res(f.p2)),
      h('section', null, h('h3', null, 'Défi'), sug != null ? h('p', { class: 'muted small' }, `Défi conseillé : ${U6.DEF[sug].t} (${U6.DEF[sug].n})`) : null,
        seg(U6.DEF.map((d, i) => [i, d.t]), dv, (v) => { f.defi = v; paint(); }, 'wrap'),
        h('div', { class: 'row' }, h('label', null, 'Total des points ', num('pts', 99, 'Total des points')),
          f.pts != null ? h('span', { class: `u6res ${f.pts >= 36 ? 'g' : 'y'}` }, f.pts >= 36 ? '36 points ou plus' : 'Moins de 36 points') : null,
          h('label', { class: 'checkrow inline' }, h('input', { type: 'checkbox', checked: f.won || null, onChange: (e) => { f.won = e.target.checked; } }), 'Match gagné'))));
  };
  paint();
  openDialog({ title: `Fiche d'observation · ${studentLabel(stu)}`, wide: true, body,
    actions: [{ label: 'Annuler' }, { label: 'Enregistrer', primary: true, onClick: () => apply(() => { if (f.defi == null && f.p2 != null) f.defi = U6.suggestDefi(U6.l2Of(f), f.p2); s.fiches[sid] = f; }) }] });
}

// ---------- Suivi élève × séance, validation du niveau ----------

function validateAll(c, apply) {
  let n = 0;
  apply(() => { for (const x of c.students) { const L = U6.lastFiche(c.U, x.id); const p = L && U6.proposedOf(L.f); if (p != null && p !== U6.levelOf(c.U, x.id)) { c.U.levels[x.id] = p; n++; } } });
  toast(n ? `${n} niveau${n > 1 ? 'x' : ''} validé${n > 1 ? 's' : ''}.` : 'Aucun niveau à changer.');
}

function suiviNode(c, apply) {
  const ses = [...c.U.sessions].sort((a, b) => (a.date < b.date ? -1 : 1));
  const cell = (f) => {
    if (!filled(f)) return h('td', { class: 'muted' }, '–');
    const p = f.p2 ?? f.p1, l = f.p2 != null ? U6.l2Of(f) : f.l1;
    return h('td', null, p != null ? h('span', { class: `u6cell ${U6.smiley(p)[0]}` }, `N${l} · ${p}/10`) : null, f.ex1 != null ? h('small', null, ` E1 ${f.ex1}`) : null, f.pts != null ? h('small', null, ` ${f.pts} pts`) : null);
  };
  return h('div', { class: 'u6suivi' }, h('section', { class: 'panel' }, h('div', { class: 'panelhead' }, h('h3', null, 'Suivi des niveaux'), btn('Valider tout', { icon: 'check', cls: 'small', onClick: () => validateAll(c, apply) })),
    h('div', { class: 'u6scroll' }, h('table', { class: 'edit u6table' },
      h('thead', null, h('tr', null, h('th', null, 'Élève'), ses.map((x, i) => h('th', null, `S${i + 1}`, h('small', null, fmtDate(x.date)))), h('th', null, 'Proposé'), h('th', null, 'Niveau validé'))),
      h('tbody', null, c.students.map((x) => {
        const L = U6.lastFiche(c.U, x.id), p = L ? U6.proposedOf(L.f) : null, cur = U6.levelOf(c.U, x.id);
        return h('tr', null, h('td', { class: 'l' }, studentLabel(x)), ses.map((y) => cell(y.fiches[x.id])),
          h('td', null, p != null ? (p === cur ? lvChip(p) : h('button', { type: 'button', class: 'btn small u6val', title: 'Valider ce niveau', onClick: () => apply(() => { c.U.levels[x.id] = p; }) }, lvChip(p), icon('check', 16))) : '–'),
          h('td', null, seg([0, 1, 2, 3].map((i) => [i, String(i)]), cur, (v) => apply(() => { c.U.levels[x.id] = v; }), 'sm')));
      })))),
    h('p', { class: 'muted small' }, 'Vert (7 ou plus sur 10) : niveau au-dessus ; jaune (5 ou 6) : même niveau ; rouge : niveau en dessous. Rien ne change tant que vous ne validez pas.')));
}

// ---------- Correction des fiches de la séance ----------

function correctNode(c, s, apply) {
  const rows = c.students.filter((x) => s.fiches[x.id]);
  const missing = c.students.filter((x) => !s.fiches[x.id]);
  const numIn = (f, k, max) => h('input', { type: 'number', min: 0, max, inputmode: 'numeric', value: f[k] ?? '', class: 'u6num', 'aria-label': k,
    onChange: (e) => apply(() => { f[k] = e.target.value === '' ? null : Math.max(0, Math.min(max, Math.round(Number(e.target.value)) || 0)); }) });
  const lvSel = (f, k, val) => h('select', { 'aria-label': 'Niveau', onChange: (e) => apply(() => { f[k] = Number(e.target.value); }) }, [0, 1, 2, 3].map((i) => h('option', { value: i, selected: val === i || null }, `N${i}`)));
  const defSel = (f) => h('select', { 'aria-label': 'Défi', onChange: (e) => apply(() => { f.defi = e.target.value === '' ? null : Number(e.target.value); }) },
    h('option', { value: '' }, '–'), U6.DEF.map((d, i) => h('option', { value: i, selected: f.defi === i || null }, d.t)));
  return h('div', { class: 'u6corr' }, h('section', { class: 'panel' }, h('h3', null, 'Fiches de la séance'),
    rows.length ? h('div', { class: 'u6scroll' }, h('table', { class: 'edit u6table' },
      h('thead', null, h('tr', null, ['Élève', 'Ex. 1 /30', 'Temps 1', '/10', 'Temps 2', '/10', 'Défi', 'Points', 'Gagné', ''].map((x) => h('th', null, x)))),
      h('tbody', null, rows.map((x) => { const f = s.fiches[x.id]; return h('tr', null, h('td', { class: 'l' }, studentLabel(x)),
        h('td', null, numIn(f, 'ex1', 30)), h('td', null, lvSel(f, 'l1', f.l1)), h('td', null, numIn(f, 'p1', 10)), h('td', null, lvSel(f, 'l2', U6.l2Of(f))), h('td', null, numIn(f, 'p2', 10)),
        h('td', null, defSel(f)), h('td', null, numIn(f, 'pts', 99)), h('td', null, h('input', { type: 'checkbox', checked: f.won || null, 'aria-label': 'Match gagné', onChange: (e) => apply(() => { f.won = e.target.checked; }) })),
        h('td', null, btn('', { icon: 'trash', cls: 'small ghost', title: 'Supprimer la fiche', onClick: () => { apply(() => { delete s.fiches[x.id]; }); toast(`Fiche de ${studentLabel(x)} supprimée.`, { action: 'Annuler', ms: 8000, onAction: () => apply(() => { s.fiches[x.id] = f; }) }); } }))); }))))
      : h('p', { class: 'muted' }, 'Pas encore de fiche remplie.')),
  missing.length ? h('details', { class: 'panel' }, h('summary', null, `Ajouter une fiche oubliée (${missing.length})`),
    h('div', { class: 'chips' }, missing.map((x) => h('button', { type: 'button', class: 'chipbtn', onClick: () => ficheDialog(c, s, x, apply) }, studentLabel(x))))) : null);
}
