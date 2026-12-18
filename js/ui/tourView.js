// 3.4 — Tour du monde (tennis de table, badminton, boxe) : le professeur ou un élève touche le prénom de celui qui gagne
// un tour ; il devra marquer un point de plus au tour suivant (1 au départ, jusqu'à 6), sa couleur de chasuble suit.
// Onglets : Tours · Correction (tours gagnés à corriger, classement).
import * as INST from './instances.js';
import { app, registerView, go, render } from '../app.js';
import { h, btn, toast, confirmDialog, openDialog } from './dom.js';
import { fmtDate, todayISO, collator } from '../util.js';
import { studentLabel } from '../data/schema.js';
import { activitiesOf, touchTool } from '../logic/activities.js';
import { practices } from '../logic/today.js';
import { vestOf } from '../logic/teams.js';
import * as TM from '../logic/tour.js';
import { buzz } from './foundations.js';
import { registerPreset, presetOrDefault } from './presets.js';
import { toolScreen, toolMenu, stepper, optRow, block, sessionCards, newTile } from './kit.js';

function ctxFor(r) {
  if (r.scope === 'act') {
    const cls = app.repo.get('classes', r.classId);
    const act = cls && !cls.deleted ? activitiesOf(cls).find((a) => a.id === r.actId) : null;
    if (!act) return null;
    act.tour ??= { sessions: [] };
    const students = cls.students.filter((s) => s.active !== false).sort((a, b) => collator.compare(studentLabel(a), studentLabel(b)));
    const byId = new Map(cls.students.map((s) => [s.id, s]));
    return { kind: 'act', cls, act, D: act.tour, students, sub: `${act.name} · ${cls.name}`, name: (s, id) => (byId.get(id) ? studentLabel(byId.get(id)) : s.names?.[id] || '?'),
      save: () => { touchTool(act, 'tour'); return app.repo.save('classes', cls); } };
  }
  const D = app.repo.getMeta('tour:free', null) || { sessions: [] };
  return { kind: 'free', D, students: [], sub: 'Outil libre, sans classe', name: (s, id) => s.names?.[id] || id, save: () => app.repo.setMeta('tour:free', D) };
}
const titleOf = (s) => `Tour du monde · ${fmtDate(s.date)}`;
const ptsText = (n) => `${n} point${n > 1 ? 's' : ''}`;

registerView('tour', (r) => {
  const c = ctxFor(r);
  if (!c) { queueMicrotask(() => go('home')); return h('div'); }
  const R = INST.registry('tour', r);
  R.list = c.D.sessions.map((x) => ({ id: x.id, title: titleOf(x) }));
  INST.openToday(r, 'iid', c.D.sessions);
  const s = r.iid ? c.D.sessions.find((x) => x.id === r.iid) : null;
  if (s && R.open.at(-1) !== s.id) { INST.openTab(R, s.id); INST.saveRegistry('tour', r, R); }
  const tabsNode = INST.instanceTabs(r, { tool: 'tour', R });
  if (s) return sessionView(r, c, s, tabsNode);
  const open = (x) => { const { name: _n, tab: _t, ...p } = r; go('tour', { ...p, iid: x.id }); };
  const add = newTile('Nouveau tour du monde', 'Chaque tour gagné : un point de plus à marquer, une autre couleur de chasuble', () => {
    const P = presetOrDefault('tour');
    const max = c.D.sessions.at(-1)?.max || P.max || 10;
    let x;
    if (c.kind === 'act') x = TM.newSession(todayISO(), c.students.filter((st) => practices(c.cls, st.id)).map((st) => st.id), max);
    else { const ids = Array.from({ length: 12 }, (_, i) => `J${i + 1}`); x = TM.newSession(todayISO(), ids, max); x.names = Object.fromEntries(ids.map((id, i) => [id, `Joueur ${i + 1}`])); }
    c.D.sessions.push(x); c.save(); open(x);
  });
  const list = [...c.D.sessions].sort((a, b) => (a.date < b.date ? 1 : -1));
  return toolScreen(r, { title: 'Tour du monde', sub: c.sub, menu: toolMenu({ help: 'tour' }), tabsNode,
    body: h('div', { class: 'scroll grow listpad insthome', 'data-keep': 'tour-list' }, sessionCards(list.map((x) => {
      const top = TM.ranking(x)[0];
      return { id: x.id, date: x.date, title: titleOf(x), current: x.date === todayISO(),
        lines: [`${x.players.length} joueurs`, `${x.log.length} tour${x.log.length > 1 ? 's' : ''} gagné${x.log.length > 1 ? 's' : ''}`, top?.tours ? `En tête : ${c.name(x, top.sid)}` : null],
        open: () => open(x),
        menu: [{ label: 'Supprimer', danger: true, onClick: async () => { const i = c.D.sessions.indexOf(x); c.D.sessions.splice(i, 1); await INST.removeInstance('tour', r, R, x.id); c.save(); render();
          toast('Tour du monde supprimé.', { action: 'Annuler', ms: 8000, onAction: () => { c.D.sessions.splice(i, 0, x); c.save(); render(); } }); } }] };
    }), { add, empty: 'Pas encore de tour du monde : touchez « Nouveau tour du monde ».' })) });
});

function sessionView(r, c, s, tabsNode) {
  const apply = (fn) => { fn(); c.save(); render(); };
  const tab = r.tab === 'correct' ? 'correct' : 'play';
  const menu = toolMenu({ items: [
    s.log.length ? { label: `Annuler le dernier tour (${c.name(s, s.log.at(-1))})`, onClick: () => apply(() => TM.undo(s)) } : null,
    c.kind === 'act' ? { label: 'Ajouter un élève en retard…', onClick: () => addDialog(c, s, apply) } : { label: 'Ajouter un joueur', onClick: () => apply(() => { const id = `J${s.players.length + 1}`; s.players.push(id); s.names[id] = `Joueur ${s.players.length}`; }) }],
  preset: { tool: 'tour', value: () => ({ max: s.max }) },
  danger: s.log.length ? [{ label: 'Tout remettre à zéro', danger: true, onClick: async () => { if (await confirmDialog('Remettre tous les joueurs à 1 point ?', 'Remettre à zéro')) apply(() => { s.tours = {}; s.log = []; }); } }] : [],
  help: 'tour' });
  // 3.6 : le seul réglage est sur l'écran, discret, à droite des onglets
  const maxCtl = h('div', { class: 'tmmax' }, h('small', null, 'Points max'), stepper('Points au plus', s.max, (v) => apply(() => { s.max = v; }), { min: 2, max: TM.LEVEL_COLORS.length }));
  return toolScreen(r, { cls: 'tour', title: titleOf(s), sub: c.sub, menu, tabsNode, tools: [maxCtl],
    tabs: [['play', 'Tours'], ['correct', 'Correction']],
    fallback: () => { const { iid: _i, tab: _t, name: _n, ...p } = r; go('tour', p); },
    body: h('div', { class: 'scroll grow listpad', 'data-keep': `tour-${tab}-${s.id}` }, tab === 'correct' ? correctNode(c, s, apply) : playNode(c, s, apply)) });
}

const legend = (max) => h('div', { class: 'tmlegend', 'aria-label': 'Couleurs de chasuble' }, Array.from({ length: max }, (_, i) => {
  const v = vestOf(TM.LEVEL_COLORS[i]);
  return h('span', { style: { '--v': v.hex, '--vi': v.ink } }, h('b', null, i + 1), h('small', null, v.label));
}));

function playNode(c, s, apply) {
  const tile = (sid) => {
    const n = s.tours[sid] || 0, p = TM.pointsFor(n, s.max), v = vestOf(TM.colorFor(n, s.max));
    const minus = n ? h('button', { type: 'button', class: 'tmminus', 'aria-label': `${c.name(s, sid)} : retirer un tour`, onClick: () => apply(() => TM.lose(s, sid)) }, '− 1') : null;
    return h('div', { class: 'tmcell' }, minus, h('button', { type: 'button', class: `tmtile ${p === s.max ? 'top' : ''}`, style: { '--v': v.hex, '--vi': v.ink }, 'aria-label': `${c.name(s, sid)} gagne un tour`,
      onClick: () => { apply(() => TM.win(s, sid)); buzz('tap'); toast(`${c.name(s, sid)} : ${ptsText(TM.pointsFor(s.tours[sid], s.max))} à marquer.`, { action: 'Annuler', ms: 5000, onAction: () => apply(() => TM.undo(s)) }); } },
    h('span', { class: 'tmname fit' }, c.name(s, sid)), h('b', { class: 'tmpts' }, p), h('small', null, `${p > 1 ? 'points' : 'point'} · ${n} tour${n > 1 ? 's' : ''}`)));
  };
  return h('div', { class: 'tmplay' }, legend(s.max),
    h('p', { class: 'muted small' }, 'Touchez le prénom de celui qui gagne un tour : il devra marquer un point de plus, avec la chasuble de la couleur.'),
    h('div', { class: 'tmgrid' }, s.players.map(tile)));
}

function correctNode(c, s, apply) {
  const rows = s.players.map((sid) => ({ sid, tours: s.tours[sid] || 0 }));
  const rank = new Map(TM.ranking(s).map((x) => [x.sid, x.rank]));
  return h('div', { class: 'tmcorr' }, h('section', { class: 'panel' }, h('h3', null, 'Tours gagnés'),
    h('table', { class: 'edit tmtable' }, h('thead', null, h('tr', null, ['Place', 'Joueur', 'Tours gagnés', 'À marquer', ''].map((x) => h('th', null, x)))),
      h('tbody', null, rows.map(({ sid, tours }) => { const v = vestOf(TM.colorFor(tours, s.max)); return h('tr', null, h('td', null, tours ? rank.get(sid) : '–'),
        h('td', { class: 'l' }, c.kind === 'free' ? h('input', { type: 'text', value: c.name(s, sid), 'aria-label': 'Nom', onChange: (e) => apply(() => { s.names[sid] = e.target.value.trim() || s.names[sid]; }) }) : c.name(s, sid)),
        h('td', null, stepper('Tours gagnés', tours, (n) => apply(() => TM.setTours(s, sid, n)), { min: 0, max: 99 })),
        h('td', null, h('span', { class: 'tmchip', style: { '--v': v.hex, '--vi': v.ink } }, ptsText(TM.pointsFor(tours, s.max)))),
        h('td', null, btn('', { icon: 'trash', cls: 'small ghost', title: 'Retirer ce joueur', onClick: () => { const i = s.players.indexOf(sid), t = s.tours[sid]; apply(() => { s.players.splice(i, 1); }); toast(`${c.name(s, sid)} retiré.`, { action: 'Annuler', ms: 8000, onAction: () => apply(() => { s.players.splice(i, 0, sid); s.tours[sid] = t; }) }); } }))); })))),
  h('p', { class: 'muted small' }, 'Les places se calculent sur les tours gagnés ; changer les points max (en haut à droite) ne change pas les tours.'));
}

function addDialog(c, s, apply) {
  const cands = c.students.filter((x) => !s.players.includes(x.id));
  if (!cands.length) { toast('Tous les élèves sont déjà dans le tour du monde.'); return; }
  {
    const dlg = openDialog({ title: 'Ajouter un élève', body: h('div', { class: 'chips' }, cands.map((x) => h('button', { type: 'button', class: 'chipbtn', onClick: () => { dlg.close(); apply(() => s.players.push(x.id)); } }, studentLabel(x)))), actions: [{ label: 'Annuler' }] });
  }
}

function tourEdit(S, repaint) {
  return [block('Points', [
    optRow('Points au plus', stepper('Points au plus', S.max || 10, (v) => { S.max = v; repaint(); }, { min: 2, max: TM.LEVEL_COLORS.length })),
    legend(S.max || 10),
    h('p', { class: 'muted small' }, 'Au départ, 1 point suffit pour gagner un tour ; chaque tour gagné en ajoute un, jusqu\'à ce nombre.'),
  ])];
}
registerPreset('tour', { def: () => ({ ...TM.TOUR_DEFAULT }), edit: tourEdit, summary: (p) => `1 à ${p.max || 10} points` });
