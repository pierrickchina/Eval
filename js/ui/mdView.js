// 3.2 — Outil « Montante-descendante » : libre, dans une classe ou à l'AS ; individuel, par duo ou par équipe.
// Toujours un arbitre par terrain (2 sur un terrain à 4). Le chrono de la ronde est commun ; à la fin,
// on touche le vainqueur de chaque terrain, puis « Ronde suivante » compose la nouvelle ronde.
// Onglets : Ronde · Correction (rondes jouées, vainqueurs, bilan). Glisser une unité sur une autre : elles échangent leur place.
import * as INST from './instances.js';
import { app, registerView, go, render } from '../app.js';
import { h, btn, icon, openDialog, toast, confirmDialog } from './dom.js';
import { floatSet } from './floatTimer.js';
import { fmtDate, todayISO, uid, collator } from '../util.js';
import { studentLabel } from '../data/schema.js';
import { activitiesOf, touchTool } from '../logic/activities.js';
import { practices } from '../logic/today.js';
import { VEST_COLORS, vestOf, teamsOnly, teamLabel, teamColorId } from '../logic/teams.js';
import * as TN from '../logic/tournament.js';
import * as MD from '../logic/md.js';
import { buzz } from './foundations.js';
import { attachDrag } from './drag.js';
import { registerPreset, presetOrDefault } from './presets.js';
import { clockText, setText, heartbeat, keepAwake, toolScreen, toolMenu, stepper, optRow, seg, sessionCards, block, settingsDialog, newTile } from './kit.js';

const K = { s: null, c: null };

function ctxFor(r) {
  if (r.scope === 'act') {
    const cls = app.repo.get('classes', r.classId);
    const act = cls && !cls.deleted ? activitiesOf(cls).find((a) => a.id === r.actId) : null;
    if (!act) return null;
    act.md ??= { sessions: [] };
    const students = cls.students.filter((s) => s.active !== false).sort((a, b) => collator.compare(studentLabel(a), studentLabel(b)));
    const byId = new Map(cls.students.map((s) => [s.id, s]));
    return { kind: 'act', cls, act, M: act.md, students, sub: `${act.name} · ${cls.name}`, name: (sid) => (byId.get(sid) ? studentLabel(byId.get(sid)) : '?'),
      save: () => { touchTool(act, 'md'); return app.repo.save('classes', cls); } };
  }
  const M = app.repo.getMeta('md:free', null) || { sessions: [] };
  return { kind: 'free', M, students: [], sub: 'Outil libre, sans classe', name: () => '?', save: () => app.repo.setMeta('md:free', M) };
}

/** Nom affiché d'une unité : prénom + initiale (élève), « A + B » (duo), nom de l'équipe. */
const unitName = (c, s, id) => { const u = MD.unitOf(s, id); if (!u) return '?'; if (u.name) return u.name; return u.members.map((m) => c.name(m)).join(' + '); };
const titleOf = (s) => `${MD.MD_SPORTS[s.sport]?.short || 'Montante-descendante'} · ${fmtDate(s.date)}`;

registerView('md', (r) => {
  const c = ctxFor(r);
  if (!c) { queueMicrotask(() => go('home')); return h('div'); }
  const R = INST.registry('md', r);
  R.list = c.M.sessions.map((x) => ({ id: x.id, title: titleOf(x) }));
  INST.openToday(r, 'iid', c.M.sessions);
  const s = r.iid ? c.M.sessions.find((x) => x.id === r.iid) : null;
  if (s && R.open.at(-1) !== s.id) { INST.openTab(R, s.id); INST.saveRegistry('md', r, R); }
  const tabsNode = INST.instanceTabs(r, { tool: 'md', R });
  if (s) return sessionView(r, c, s, tabsNode);
  const list = [...c.M.sessions].sort((a, b) => (a.date < b.date ? 1 : -1));
  const add = newTile('Nouvelle montante-descendante', 'Le gagnant monte, le perdant descend, un arbitre par terrain ; individuel, par duo ou par équipe', () => setupDialog(r, c));
  return toolScreen(r, { title: 'Montante-descendante', sub: c.sub, menu: toolMenu({ help: 'md' }), tabsNode,
    body: h('div', { class: 'scroll grow listpad insthome', 'data-keep': 'md-list' }, sessionCards(list.map((x) => ({
      id: x.id, date: x.date, title: titleOf(x), current: x.date === todayISO(), done: x.rounds.length ? true : undefined,
      lines: [MD.MODES[x.mode], `${x.units.length - x.out.length} ${x.mode === 'team' ? 'équipes' : x.mode === 'duo' ? 'duos' : 'joueurs'}`, `${x.courts.length} ${MD.courtWord(x.sport).toLowerCase()}s`, `${x.rounds.length} ronde${x.rounds.length > 1 ? 's' : ''} jouée${x.rounds.length > 1 ? 's' : ''}`],
      open: () => { const { name: _n, tab: _t, ...p } = r; go('md', { ...p, iid: x.id }); },
      menu: [{ label: 'Supprimer', danger: true, onClick: async () => { const i = c.M.sessions.indexOf(x); c.M.sessions.splice(i, 1); await INST.removeInstance('md', r, R, x.id); c.save(); render();
        toast('Montante-descendante supprimée.', { action: 'Annuler', ms: 8000, onAction: () => { c.M.sessions.splice(i, 0, x); c.save(); render(); } }); } }] })),
    { add, empty: 'Pas encore de montante-descendante : touchez « Nouvelle montante-descendante ».' })) });
});

// ---------- Création ----------

function setupDialog(r, c) {
  const last = MD.lastSession(c.M) || [...c.M.sessions].at(-1);
  const P = presetOrDefault('md');
  const sport0 = last?.sport || (c.kind === 'act' ? MD.sportFromName(c.act.name) : P.sport || 'tt');
  const st = { date: todayISO(), mode: last?.mode || MD.MD_SPORTS[sport0]?.mode || 'solo', sport: sport0, place: 'random', courts: 0,
    rule: last?.settings.rule || P.rule || 'up', minutes: last?.settings.minutes || P.minutes || 3, count: 9, teams: 0,
    absent: new Set(c.students.filter((x) => !practices(c.cls, x.id)).map((x) => x.id)) };
  const sets = c.kind === 'act' ? c.act.equipes?.sets || [] : [];
  const units = () => {
    if (c.kind === 'free') {
      const n = st.count;
      if (st.mode === 'team') return TN.colorNames(Array.from({ length: n }, (_, i) => ({ id: `f${i}`, name: '', color: VEST_COLORS.filter((v) => v.id !== 'sans')[i % 12].id, members: [] })));
      return Array.from({ length: n }, (_, i) => ({ id: `f${i}`, name: `${st.mode === 'duo' ? 'Duo' : 'Joueur'} ${i + 1}`, members: [] }));
    }
    const present = c.students.filter((x) => !st.absent.has(x.id)).map((x) => x.id);
    if (st.mode === 'solo') return present.map((sid) => ({ id: sid, members: [sid] }));
    if (st.mode === 'duo') {
      const prev = MD.lastSession(c.M, 'duo');
      const keep = prev && st.keepDuos !== false ? prev.units.map((u) => u.members.filter((m) => present.includes(m))).filter((m) => m.length) : null;
      const used = new Set(keep?.flat() || []);
      const rest = MD.groupUp(present.filter((x) => !used.has(x)), 2);
      return [...(keep || []), ...(rest[0]?.length ? rest : [])].filter((m) => m.length).map((m, i) => ({ id: `d${i}`, members: m }));
    }
    const set = TN.latestSet(sets);
    if (set && st.fromTeams !== false) return teamsOnly(set).map((t) => ({ id: t.id, name: teamLabel(set, t), color: teamColorId(set, t), members: t.members.filter((m) => present.includes(m)) })).filter((u) => u.members.length);
    const k = st.teams || Math.max(3, Math.floor(present.length / (st.sport === 'ulti' ? 6 : 4)));
    return TN.colorNames(MD.groupUp(present, Math.max(1, Math.floor(present.length / k))).map((m, i) => ({ id: `t${i}`, name: '', color: VEST_COLORS.filter((v) => v.id !== 'sans')[i % 12].id, members: m })));
  };
  const body = h('div', { class: 'dlg-body setbody md-setup' });
  const paint = () => {
    const U = units();
    const n = U.length;
    const k = MD.clampCourts(n, st.courts);
    const lastOrd = c.kind === 'act' ? MD.lastMdOrder(c.act) : null;
    if (st.place === 'last' && !lastOrd) st.place = 'random';
    const word = MD.courtWord(st.sport).toLowerCase();
    body.replaceChildren(
      h('label', { class: 'field' }, 'Date', h('input', { type: 'date', value: st.date, onChange: (e) => { st.date = e.target.value || todayISO(); } })),
      optRow('Forme', seg(Object.entries(MD.MODES), st.mode, (m) => { st.mode = m; if (!MD.sportsFor(m).includes(st.sport)) st.sport = MD.sportsFor(m)[0]; st.courts = 0; paint(); })),
      optRow('Sport', seg(MD.sportsFor(st.mode).map((k2) => [k2, MD.MD_SPORTS[k2].short]), st.sport, (k2) => { st.sport = k2; paint(); }, 'wrap')),
      c.kind === 'free' ? optRow(st.mode === 'team' ? 'Équipes' : st.mode === 'duo' ? 'Duos' : 'Joueurs', stepper('Nombre', st.count, (v) => { st.count = v; st.courts = 0; paint(); }, { min: 2, max: 40 })) : null,
      c.kind === 'act' && st.mode === 'team' && sets.length ? optRow('Équipes', seg([[true, 'De l\'outil Équipes'], [false, 'Au hasard']], st.fromTeams !== false, (v) => { st.fromTeams = v; paint(); })) : null,
      c.kind === 'act' && st.mode === 'team' && (!sets.length || st.fromTeams === false) ? optRow('Nombre d\'équipes', stepper('Nombre d\'équipes', U.length, (v) => { st.teams = v; paint(); }, { min: 2, max: 12 })) : null,
      c.kind === 'act' && st.mode === 'duo' && MD.lastSession(c.M, 'duo') ? optRow('Duos', seg([[true, 'Ceux de la dernière fois'], [false, 'Au hasard']], st.keepDuos !== false, (v) => { st.keepDuos = v; paint(); })) : null,
      optRow(`${MD.courtWord(st.sport)}s`, stepper(`Nombre de ${word}s`, k, (v) => { st.courts = v; paint(); }, { min: MD.minCourts(n), max: MD.proposedCourts(n) }),
        h('small', { class: 'muted' }, `${n} ${st.mode === 'team' ? 'équipes' : st.mode === 'duo' ? 'duos' : 'joueurs'} : ${MD.sizes(n, k).join(' · ')} par ${word}`)),
      c.kind === 'act' ? optRow('Placement', seg(Object.entries(MD.PLACES).filter(([k2]) => k2 !== 'last' || lastOrd).map(([k2, l]) => [k2, k2 === 'last' ? 'D\'après la dernière MD' : l]), st.place, (k2) => { st.place = k2; paint(); }, 'wrap')) : null,
      optRow('Arrivants', seg(Object.entries(MD.RULES), st.rule, (k2) => { st.rule = k2; paint(); }, 'wrap')),
      optRow('Durée d\'une ronde', stepper('Durée d\'une ronde', st.minutes, (v) => { st.minutes = v; paint(); }, { min: 1, max: 20, unit: ' min' })),
      c.kind === 'act' ? h('details', { class: 'ld-abs', open: st.open || null, onToggle: (e) => { st.open = e.target.open; } }, h('summary', null, `Absents (${st.absent.size})`),
        h('div', { class: 'chips' }, c.students.map((x) => h('button', { type: 'button', class: `chipbtn ${st.absent.has(x.id) ? 'on' : ''}`, onClick: () => { if (st.absent.has(x.id)) st.absent.delete(x.id); else st.absent.add(x.id); paint(); } }, studentLabel(x))))) : null,
      h('p', { class: 'muted small' }, 'Toujours un arbitre par terrain. Un reste : le dernier terrain a 4 (2 arbitres) ; deux restes : le premier aussi. Les placements se changent en glissant.'));
  };
  paint();
  openDialog({ title: 'Nouvelle montante-descendante', wide: true, body, actions: [{ label: 'Annuler' }, { label: 'Créer', primary: true, onClick: () => {
    const U = units();
    if (U.length < 2) { toast('Il faut au moins 2 joueurs.'); return false; }
    const order = st.place === 'last' ? MD.orderUnits(U, MD.lastMdOrder(c.act)) : st.place === 'list' ? U.map((u) => u.id) : MD.groupUp(U.map((u) => u.id), 1).flat();
    const s = MD.newSession({ date: st.date, mode: st.mode, sport: st.sport, units: U.map((u) => ({ ...u, id: u.id.startsWith('f') || u.id.startsWith('d') || u.id.startsWith('t') ? uid() : u.id, _old: u.id })), courts: st.courts, settings: { rule: st.rule, minutes: st.minutes } });
    const map = new Map(s.units.map((u) => [u._old, u.id]));
    s.units.forEach((u) => { delete u._old; });
    s.courts = MD.layout(order.map((id) => map.get(id)), st.courts);
    if (st.absent.size) s.absent = [...st.absent];
    c.M.sessions.push(s); c.save();
    const { name: _n, tab: _t, ...p } = r;
    go('md', { ...p, iid: s.id });
  } }] });
}

// ---------- Ronde ----------

const roundMs = (s) => (s.settings.minutes || 3) * 60000;

function sessionView(r, c, s, tabsNode) {
  K.s = s; K.c = c;
  heartbeat(tick, 250); keepAwake();
  const apply = (fn) => { fn(); c.save(); render(); };
  const word = MD.courtWord(s.sport);
  const rr = { ...r, tab: undefined };
  if (TN.liveRunning(s.clock)) floatSet(`md:${s.id}`, { route: rr, label: `Ronde ${s.round}`, active: () => TN.liveRunning(s.clock) && roundMs(s) - TN.liveElapsed(s.clock) > -60000,
    text: () => clockText(Math.max(0, roundMs(s) - TN.liveElapsed(s.clock)), false), state: () => { const v = roundMs(s) - TN.liveElapsed(s.clock); return v <= 0 ? 'done' : v <= 30000 ? 'warn' : 'run'; } });
  const tab = r.tab === 'correct' ? 'correct' : 'play';
  const menu = toolMenu({ items: [
    { label: 'Ajouter un joueur en retard…', onClick: () => addDialog(c, s, apply) },
    { label: `Nombre de ${word.toLowerCase()}s…`, onClick: () => courtsDialog(s, apply, word) },
    s.rounds.length ? { label: 'Annuler la dernière ronde', onClick: () => apply(() => MD.undo(s)) } : null],
  settings: () => settingsDialog({ title: 'Réglages · Montante-descendante', value: { ...s.settings }, edit: mdEdit, preset: 'md', onSave: (v) => { apply(() => { s.settings = { ...s.settings, rule: v.rule, minutes: v.minutes }; }); } }),
  preset: { tool: 'md', value: () => ({ sport: s.sport, rule: s.settings.rule, minutes: s.settings.minutes }) }, help: 'md' });
  const root = toolScreen(r, { cls: 'mdplay', title: titleOf(s), sub: `${c.sub} · ${MD.MODES[s.mode]} · ronde ${s.round}`, menu, tabsNode,
    tabs: [['play', 'Ronde'], ['correct', 'Correction']],
    bar: INST.pinButton(r, { type: 'md', iid: s.id, label: titleOf(s) }),
    fallback: () => { const { iid: _i, tab: _t, name: _n, ...p } = r; go('md', p); },
    body: tab === 'correct' ? h('div', { class: 'scroll grow listpad', 'data-keep': `md-c-${s.id}` }, correctNode(c, s, apply)) : playNode(c, s, apply, word) });
  if (tab === 'play') attachDrag(root, (id, zone) => apply(() => {
    if (zone === 'out') MD.rebalance(s, { remove: [id] });
    else if (zone.startsWith('u:')) MD.swap(s, id, zone.slice(2));
  }), (id, el) => {
    const ci = el.dataset.ci;
    if (ci != null && el.dataset.role === 'p') { apply(() => MD.setWinner(s, Number(ci), id)); buzz('tap'); return 'handled'; }
    if (el.dataset.role === 'out') { apply(() => MD.rebalance(s, { add: [id] })); toast(`${unitName(c, s, id)} revient (dernier ${word.toLowerCase()}).`); return 'handled'; }
    return 'handled';
  }, { chip: '.mdu[data-u]', key: 'u' });
  return root;
}

function playNode(c, s, apply, word) {
  const total = roundMs(s), el = TN.liveElapsed(s.clock), running = TN.liveRunning(s.clock), over = el >= total;
  const miss = MD.missing(s);
  const unit = (id, ci, role) => {
    const u = MD.unitOf(s, id);
    const v = u?.color ? vestOf(u.color) : null;
    const win = role === 'p' && s.res[ci] === id, lose = role === 'p' && s.res[ci] && s.res[ci] !== id;
    return h('div', { class: `mdu ${role === 'p' ? 'pl' : 'rf'} ${win ? 'win' : ''} ${lose ? 'lose' : ''}`, 'data-u': id, 'data-ci': String(ci), 'data-role': role, 'data-zone': `u:${id}`, role: 'button', tabindex: 0,
      style: v ? { '--v': v.hex } : null, 'aria-label': role === 'p' ? `${unitName(c, s, id)} a gagné` : `Arbitre : ${unitName(c, s, id)}` },
    role === 'r' ? icon('whistle', 16) : v ? h('span', { class: 'vdot' }) : null, h('span', { class: 'fit' }, unitName(c, s, id)), win ? icon('trophy', 20) : null);
  };
  const card = (co, ci) => h('section', { class: `mdcourt ${s.res[ci] || co.players.length < 2 ? 'ok' : ''}`, style: { '--pc': String((ci * 47 + 205) % 360) } },
    h('header', null, h('b', null, `${word} ${ci + 1}`), ci === 0 && s.courts.length > 1 ? h('small', null, 'le plus haut') : ci === s.courts.length - 1 && s.courts.length > 1 ? h('small', null, 'le plus bas') : null),
    h('div', { class: 'mdplayers' }, co.players.map((id) => unit(id, ci, 'p'))),
    h('div', { class: 'mdrefs' }, co.refs.map((id) => unit(id, ci, 'r'))));
  const bar = h('div', { class: 'tn-roundbar mdbar', 'data-st': over ? 'over' : running ? 'run' : 'idle' },
    h('div', { class: 'tn-rlab' }, h('b', null, `Ronde ${s.round}`), h('small', null, miss ? `${miss} résultat${miss > 1 ? 's' : ''} à toucher` : 'résultats complets')),
    h('div', { class: 'tn-clock' }, h('div', { class: 'clk', 'data-clk': 'md' }, clockText(total - Math.min(el, total), false))),
    h('div', { class: 'tn-rbtns' },
      h('button', { type: 'button', class: `tn-go ${running ? 'run' : ''}`, disabled: over, onClick: () => apply(() => { s.clock = running ? TN.livePause(s.clock) : TN.liveStart(s.clock, `r${s.round}`); }) },
        icon(running ? 'pause' : 'play', 24), h('span', null, over ? 'Temps écoulé' : running ? 'Pause' : el > 0 ? 'Reprendre' : 'Démarrer')),
      h('button', { type: 'button', class: 'tn-mini', 'aria-label': 'Chrono à zéro', disabled: !el, onClick: () => apply(() => { s.clock = null; }) }, icon('reset', 18), h('span', null, 'Zéro')),
      h('button', { type: 'button', class: `tn-validate ${!miss ? 'hot' : ''}`, disabled: !!miss, onClick: () => { apply(() => MD.advance(s)); buzz('change'); } }, icon('next', 20), h('span', null, 'Ronde suivante'))));
  const out = s.out.length ? h('div', { class: 'mdout', 'data-zone': 'out' }, h('b', null, 'Sortis : '), s.out.map((id) => h('div', { class: 'mdu rf', 'data-u': id, 'data-role': 'out', role: 'button', tabindex: 0, title: 'Toucher pour le remettre en jeu' }, h('span', null, unitName(c, s, id)), icon('plus', 16))))
    : h('div', { class: 'mdout empty', 'data-zone': 'out' }, 'Glissez ici un joueur qui sort (blessé, absent) ; toucher le vainqueur de chaque terrain à la fin de la ronde.');
  return h('div', { class: 'mdbody' }, bar, h('div', { class: 'mdgrid scroll', 'data-keep': `md-g-${s.id}` }, s.courts.map(card)), out);
}

function addDialog(c, s, apply) {
  if (c.kind === 'free' || s.mode !== 'solo') {
    const id = uid();
    apply(() => { s.units.push({ id, name: `${s.mode === 'team' ? 'Équipe' : s.mode === 'duo' ? 'Duo' : 'Joueur'} ${s.units.length + 1}`, members: [] }); MD.rebalance(s, { add: [id] }); });
    return;
  }
  const inS = new Set(s.units.map((u) => u.id));
  const cands = c.students.filter((x) => !inS.has(x.id));
  if (!cands.length) { toast('Tous les élèves sont déjà dans la montante-descendante.'); return; }
  const dlg = openDialog({ title: 'Ajouter un élève (dernier terrain)', body: h('div', { class: 'chips' }, cands.map((x) => h('button', { type: 'button', class: 'chipbtn', onClick: () => { dlg.close(); apply(() => { s.units.push({ id: x.id, members: [x.id] }); MD.rebalance(s, { add: [x.id] }); }); } }, studentLabel(x)))), actions: [{ label: 'Annuler' }] });
}
function courtsDialog(s, apply, word) {
  const n = MD.orderOf(s.courts).length;
  let k = s.courts.length;
  const body = h('div');
  const paint = () => body.replaceChildren(optRow(`${word}s`, stepper(`Nombre de ${word.toLowerCase()}s`, k, (v) => { k = v; paint(); }, { min: MD.minCourts(n), max: MD.proposedCourts(n) }), h('small', { class: 'muted' }, MD.sizes(n, k).join(' · '))));
  paint();
  openDialog({ title: `Nombre de ${word.toLowerCase()}s`, body: [body, h('p', { class: 'muted small' }, 'Les joueurs gardent leur ordre ; les résultats de la ronde en cours s\'effacent.')],
    actions: [{ label: 'Annuler' }, { label: 'Appliquer', primary: true, onClick: () => apply(() => MD.rebalance(s, { courts: k })) }] });
}

// ---------- Correction (rondes jouées et bilan) ----------

function correctNode(c, s, apply) {
  const word = MD.courtWord(s.sport);
  const st = MD.standings(s);
  const rows = s.rounds.flatMap((rd, ri) => rd.courts.map((co, ci) => ({ rd, ri, co, ci }))).filter((x) => x.co.players.length === 2);
  const isLast = (ri) => ri === s.rounds.length - 1;
  const rank = h('section', { class: 'panel' }, h('h3', null, 'Bilan'),
    h('table', { class: 'edit mdrank' }, h('thead', null, h('tr', null, ['Place', s.mode === 'solo' ? 'Élève' : s.mode === 'duo' ? 'Duo' : 'Équipe', word, 'Plus haut', 'Victoires', 'Arbitrages'].map((x) => h('th', null, x)))),
      h('tbody', null, st.map((x) => h('tr', { class: x.out ? 'off' : '' }, h('td', null, x.rank ?? '–'), h('td', { class: 'l' }, unitName(c, s, x.id), x.out ? h('small', { class: 'muted' }, ' (sorti)') : null),
        h('td', null, x.court ?? '–'), h('td', null, x.best ?? '–'), h('td', null, `${x.w} / ${x.played}`), h('td', null, x.refs))))));
  const hist = h('section', { class: 'panel' }, h('h3', null, 'Rondes jouées'),
    rows.length ? h('table', { class: 'edit mdhist' }, h('thead', null, h('tr', null, ['Ronde', word, 'Vainqueur (toucher pour corriger)', 'Arbitre'].map((x) => h('th', null, x)))),
      h('tbody', null, rows.map(({ rd, ri, co, ci }) => h('tr', null, h('td', null, rd.n), h('td', null, ci + 1),
        h('td', null, seg(co.players.map((p) => [p, unitName(c, s, p)]), rd.res[ci], (p) => apply(() => {
          rd.res[ci] = p;
          if (isLast(ri)) { const keep = s.res; MD.undo(s); s.res[ci] = p; MD.advance(s); s.res = keep; } // la dernière ronde se recompose
        }), 'wrap')),
        h('td', { class: 'l' }, co.refs.map((p) => unitName(c, s, p)).join(', ')))))) : h('p', { class: 'muted' }, 'Pas encore de ronde validée.'),
    s.rounds.length ? h('div', { class: 'row', style: { marginTop: '8px' } }, btn('Annuler la dernière ronde', { icon: 'undo', onClick: async () => { if (await confirmDialog('Revenir à la ronde précédente (ses vainqueurs restent à corriger) ?', 'Annuler la ronde', { danger: false })) apply(() => MD.undo(s)); } }),
      h('span', { class: 'muted small' }, 'Corriger un vainqueur d\'une ronde plus ancienne change les victoires, pas les places : les places se corrigent en glissant sur l\'onglet Ronde.')) : null);
  const names = c.kind === 'free' || s.mode === 'team' ? h('details', { class: 'panel' }, h('summary', null, 'Noms'),
    h('div', { class: 'tn-teamgrid' }, s.units.map((u) => h('div', { class: 'listrow' }, h('input', { type: 'text', value: unitName(c, s, u.id), style: { flex: 1 }, 'aria-label': 'Nom', onChange: (e) => apply(() => { u.name = e.target.value.trim() || u.name; }) }))))) : null;
  return h('div', { class: 'mdcorr' }, rank, hist, names);
}

// ---------- Chrono ----------

function tick() {
  const s = K.s;
  if (!s || app.route.name !== 'md' || app.route.iid !== s.id) return;
  const total = roundMs(s), el = TN.liveElapsed(s.clock);
  if (TN.liveRunning(s.clock) && el >= total) { s.clock = { matchId: s.clock.matchId, base: total, since: null }; K.c.save(); buzz('end'); render(); return; }
  const clk = document.querySelector('[data-clk="md"]');
  if (clk) { setText(clk, clockText(total - Math.min(el, total), false)); const b = clk.closest('[data-st]'); const v = el >= total ? 'over' : TN.liveRunning(s.clock) ? 'run' : 'idle'; if (b && b.dataset.st !== v) b.dataset.st = v; }
}

// ---------- Réglages et préréglage ----------

function mdEdit(S, repaint) {
  const set = (k) => (v) => { S[k] = v; repaint(); };
  return [block('Ronde', [
    optRow('Durée d\'une ronde', stepper('Durée d\'une ronde', S.minutes || 3, set('minutes'), { min: 1, max: 20, unit: ' min' })),
    optRow('Arrivants', seg(Object.entries(MD.RULES), S.rule || 'up', set('rule'), 'wrap')),
    h('p', { class: 'muted small' }, 'Au premier terrain, le gagnant reste et arbitre ; au dernier, le perdant reste. Sur un terrain à 4, les deux arbitres jouent ensemble à la ronde suivante.'),
  ])];
}
registerPreset('md', { def: () => ({ sport: 'tt', rule: 'up', minutes: 3 }), edit: mdEdit,
  summary: (p) => `${p.minutes || 3} min par ronde · ${MD.RULES[p.rule || 'up']}` });
