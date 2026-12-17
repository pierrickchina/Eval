// Outil Kabaddi : attaques de 2 minutes, un bouton par attaquant (+100 puis +10), Ace +1000, faute −1, tableau Attaque × Défense.
import { app, registerView, go, render } from '../app.js';
import * as INST from './instances.js';
import { archivedCards } from './archive.js';
import { h, btn, icon, toast, openDialog } from './dom.js';
import { floatSet } from './floatTimer.js';
import { clone, uid, todayISO } from '../util.js';
import { vestOf, VEST_COLORS, teamsOnly, teamLabel, teamColorId } from '../logic/teams.js';
import { studentLabel } from '../data/schema.js';
import { activitiesOf } from '../logic/activities.js';
import { practices } from '../logic/today.js';
import { buzz } from './foundations.js';
import * as KB from '../logic/kabaddi.js';
import { registerPreset, presetOrDefault } from './presets.js';
import { clk, clockText, heartbeat, keepAwake, toolScreen, toolMenu, stepper, optRow, settingsDialog, block, sessionCards, newTile } from './kit.js';

// 2.4 : plusieurs parties (instances) ; l'ancienne partie unique devient l'instance « main »
const ctxKey = (r) => `kab:${r.scope === 'act' ? r.actId : 'free'}`;
const keyOf = (r) => (r.iid && r.iid !== 'main' ? `${ctxKey(r)}:${r.iid}` : ctxKey(r));
const stateOf = (r) => app.repo.getMeta(keyOf(r), null) || fromTeams(r) || fresh();
/** 1.13 : dans une activité, les équipes du Kabaddi = la dernière composition d'Équipes (prénoms sur les boutons). */
function seqTeams(r) {
  if (r.scope !== 'act') return null;
  const cls = app.repo.get('classes', r.classId);
  const act = cls ? activitiesOf(cls).find((a) => a.id === r.actId) : null;
  const set = (act?.equipes?.sets || []).slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).find((x) => teamsOnly(x).filter((t) => t.members.length).length >= 2);
  return set ? { cls, act, set } : null;
}
function fromTeams(r) {
  const q = seqTeams(r);
  if (!q) return null;
  const st = fresh();
  st.teams = teamsOnly(q.set).filter((t) => t.members.length).slice(0, 6).map((t) => ({ id: uid(), name: teamLabel(q.set, t), color: teamColorId(q.set, t),
    players: t.members.filter((sid) => practices(q.cls, sid)).map((sid, i) => { const s = q.cls.students.find((x) => x.id === sid); return { n: i + 1, name: s ? studentLabel(s) : '', sid }; }) }));
  st.fromSet = q.set.id;
  st.attacks = []; st.current = null; KB.buildAttacks(st);
  return st;
}
/** Nouvelle partie : préréglage de l'équipe EPS (nombre d'équipes, durée d'une attaque). */
export function fresh() { const p = presetOrDefault('kabaddi'); const st = KB.newKabaddi(p.teams); st.attackMin = p.attackMin; return st; }

function tick() {
  const st = stateOf(app.route);
  const a = st.attacks.find((x) => x.id === st.current); if (!a) return;
  if (clk.ended(a.clock, st.attackMin * 60000)) { app.repo.setMeta(keyOf(app.route), st); buzz('end'); render(); return; }
  const txt = clockText(Math.max(0, st.attackMin * 60000 - clk.ms(a.clock)), false);
  for (const el of document.querySelectorAll('.kbclock b')) if (el.textContent !== txt) el.textContent = txt;
}

/** Accueil : les parties en cartes, « Nouvelle partie ». */
function kbHome(r) {
  const legacy = app.repo.getMeta(ctxKey(r), null);
  const R = INST.registry('kabaddi', r, legacy ? { title: 'Partie 1', createdAt: legacy.updatedAt } : null);
  const open = (id) => { INST.openTab(R, id); INST.saveRegistry('kabaddi', r, R); go('kabaddi', { ...r, iid: id, tab: undefined }); };
  const create = async () => {
    const x = await INST.createInstance('kabaddi', r, R, `Partie ${R.list.length + 1}`);
    await app.repo.setMeta(keyOf({ ...r, iid: x.id }), fromTeams(r) || fresh());
    go('kabaddi', { ...r, iid: x.id, tab: undefined });
  };
  const items = [...R.list].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).map((x) => {
    const st = app.repo.getMeta(keyOf({ ...r, iid: x.id }), null);
    return { id: x.id, date: todayISO(new Date(x.createdAt || Date.now())), title: x.title, current: R.open.includes(x.id), curLabel: 'Ouverte',
      lines: st ? [st.teams.map((t) => `${t.name} ${KB.teamTotal(st, t.id)} pts`).join(' · '), `${st.attacks.filter((y) => y.done).length}/${st.attacks.length} attaques`] : [],
      open: () => open(x.id), remove: async () => { const i = R.list.indexOf(x); await INST.removeInstance('kabaddi', r, R, x.id); render(); toast('Partie supprimée.', { action: 'Annuler', ms: 8000, onAction: async () => { R.list.splice(i, 0, x); await INST.saveRegistry('kabaddi', r, R); render(); } }); } };
  });
  // 2.5 : anciennes séances enregistrées (2.3) = cartes de l'accueil ; « Rouvrir » en fait une nouvelle partie
  items.push(...archivedCards('kabaddi', r, async (x) => {
    const n = await INST.createInstance('kabaddi', r, R, x.title || `Partie ${R.list.length + 1}`);
    await app.repo.setMeta(keyOf({ ...r, iid: n.id }), x.data);
    go('kabaddi', { ...r, iid: n.id, tab: undefined });
  }));
  return toolScreen(r, { cls: 'kabaddi', title: 'Kabaddi', sub: r.scope === 'act' ? 'Parties de la classe' : 'Outil libre', tabsNode: INST.instanceTabs(r, { tool: 'kabaddi', R }),
    body: h('div', { class: 'scroll grow listpad insthome', 'data-keep': 'kb-home' },
      sessionCards(items, { empty: 'Pas encore de partie : touchez « Nouvelle partie ».', add: newTile('Nouvelle partie', r.scope === 'act' ? 'avec les équipes de la séquence' : 'équipes à nommer', create) })) });
}

registerView('kabaddi', (r) => {
  INST.openToday(r, 'iid', INST.registry('kabaddi', r).list);
  if (!r.iid) return kbHome(r);
  const st = stateOf(r);
  heartbeat(tick);
  const save = () => { st.updatedAt = Date.now(); return app.repo.setMeta(keyOf(r), st); };
  const apply = (fn, kind = 'tap') => { fn(); buzz(kind); save(); render(); };
  const team = (id) => st.teams.find((t) => t.id === id);
  const a = st.attacks.find((x) => x.id === st.current) || null;
  const left = a ? st.attackMin * 60000 - KB.elapsedMs(a) : 0;
  const running = clk.on(a?.clock);
  if (running) keepAwake();
  // 2.8 : l'attaque continue hors de l'écran ; une pastille permet d'y revenir
  if (running) {
    const rr = { ...r }, now = () => { const s = stateOf(rr), x = s.attacks.find((y) => !y.done); return { on: clk.on(x?.clock), left: x ? s.attackMin * 60000 - KB.elapsedMs(x) : 0 }; };
    floatSet(`kb:${keyOf(r)}`, { route: rr, label: 'Kabaddi', active: () => { const x = now(); return x.on && x.left > -60000; },
      text: () => clockText(Math.max(0, now().left), false), state: () => { const x = now().left; return x <= 0 ? 'done' : x <= 30000 ? 'warn' : 'run'; } });
  }
  const menu = toolMenu({ items: [
    r.scope === 'act' ? { label: 'Reprendre les équipes de la séquence', disabled: !seqTeams(r), onClick: () => { const snap = clone(st); const nx = fromTeams(r); Object.keys(st).forEach((k) => delete st[k]); Object.assign(st, nx); save(); render(); toast('Équipes reprises de l\'outil Équipes (scores remis à zéro).', { action: 'Annuler', ms: 8000, onAction: () => { Object.keys(st).forEach((k) => delete st[k]); Object.assign(st, snap); save(); render(); } }); } } : null,
    r.scope === 'act' ? { label: 'Changer les équipes (glisser-déposer)…', onClick: () => go('equipes', { from: 'classPage', classId: r.classId, scope: 'act', actId: r.actId, latest: 1 }) } : null,
  ],
  settings: () => teamsDialog(st, () => { save(); render(); }),
  preset: { tool: 'kabaddi', value: () => ({ teams: st.teams.length, attackMin: st.attackMin }) },
  danger: [{ label: 'Tout remettre à zéro', danger: true, onClick: () => { const snap = clone(st); apply(() => { st.attacks.forEach((x) => { x.events = []; x.done = false; x.clock = { base: 0, startedAt: null }; }); st.current = st.attacks[0]?.id; }, 'undo'); toast('Scores remis à zéro.', { action: 'Annuler', ms: 8000, onAction: () => { Object.assign(st, snap); save(); render(); } }); } }],
  help: 'kabaddi' });
  const attackPanel = () => {
    if (!a) { const rk = KB.ranking(st); return h('div', { class: 'empty' }, h('h2', null, 'Toutes les attaques sont jouées'), h('p', { class: 'kbwin' }, rk[0] ? `1re place : ${team(rk[0].id).name} (${rk[0].total} pts)` : '')); }
    const att = team(a.att), def = team(a.def), v = vestOf(att.color);
    return h('section', { class: 'kbattack', style: { '--v': v.hex } },
      h('header', null,
        h('div', { class: 'kbvs' }, h('b', null, att.name), h('span', null, ' attaque '), h('b', null, def.name)),
        h('div', { class: `kbclock ${left <= 20000 ? 'warn' : ''}` }, h('b', null, clockText(Math.max(0, left), false)),
          btn(running ? 'Pause' : left <= 0 ? 'Fini' : KB.elapsedMs(a) ? 'Reprendre' : 'Départ', { icon: running ? 'pause' : 'play', cls: `kbgo ${running ? '' : 'primary'}`, disabled: left <= 0,
            onClick: () => apply(() => clk.toggle(a.clock), 'change') })),
        h('div', { class: 'kbscore fit' }, String(KB.scoreOf(a)), h('small', null, 'pts'))),
      h('div', { class: 'kbplayers' }, att.players.map((p) => {
        const val = KB.playerValue(a, p.n);
        const n = a.events.filter((e) => e.player === p.n).length;
        return h('button', { type: 'button', class: `kbp ${val === 10 ? 'ten' : ''}`, onClick: () => apply(() => KB.tapPlayer(a, p.n)) },
          h('span', { class: 'kbhand' }, icon('hand', 20)), h('span', { class: 'kbn' }, `${p.n}${p.n === 1 ? ' (cap.)' : ''}`), h('span', { class: 'kbname fit' }, p.name || `Joueur ${p.n}`), h('b', { class: 'fit' }, `+${val}`), n ? h('i', null, `${n} élim.`) : null);
      })),
      h('div', { class: 'kbteam' },
        btn('Ace +1000', { icon: 'bolt', cls: 'kbace', disabled: KB.countOf(a, 'ace') > 0, onClick: () => apply(() => KB.addAce(a), 'change') }),
        btn(`Faute −1${KB.countOf(a, 'faute') ? ` (${KB.countOf(a, 'faute')})` : ''}`, { cls: 'kbfaute', onClick: () => apply(() => KB.addFaute(a), 'undo') }),
        btn('Annuler le dernier', { icon: 'undo', disabled: !a.events.length, onClick: () => apply(() => KB.undo(a), 'undo') }),
        btn('Attaque suivante', { icon: 'next', cls: 'primary', onClick: () => apply(() => { a.done = true; a.clock.startedAt = null; const nx = st.attacks.find((x) => !x.done); st.current = nx?.id || null; }, 'change') })));
  };
  const matrix = h('div', { class: 'kbmatrix panel' },
    h('table', { class: 'kbtab' },
      h('thead', null, h('tr', null, h('th', null, 'Att. \\ Déf.'), st.teams.map((t) => h('th', null, h('i', { class: 'tdot', style: { background: vestOf(t.color).hex } }), t.name)), h('th', null, 'Total'))),
      h('tbody', null, st.teams.map((ta) => h('tr', null, h('th', null, h('i', { class: 'tdot', style: { background: vestOf(ta.color).hex } }), ta.name),
        st.teams.map((td) => { if (ta.id === td.id) return h('td', { class: 'x' }); const x = st.attacks.find((y) => y.att === ta.id && y.def === td.id);
          return h('td', { class: `${x?.id === st.current ? 'cur' : ''} ${x?.done ? 'done' : ''}`, role: 'button', onClick: () => apply(() => { st.current = x.id; }) }, x && (x.done || x.events.length) ? String(KB.scoreOf(x)) : '·'); }),
        h('td', null, h('b', null, String(KB.teamTotal(st, ta.id))))))))
    , h('p', { class: 'muted small' }, 'Touchez une case pour (re)jouer cette attaque.'));
  const R = INST.registry('kabaddi', r);
  const me = R.list.find((x) => x.id === r.iid);
  if (me && !R.open.includes(r.iid)) { INST.openTab(R, r.iid); INST.saveRegistry('kabaddi', r, R); }
  return toolScreen(r, { cls: 'kabaddi', title: 'Kabaddi', sub: `${st.teams.length} équipes · ${st.attacks.filter((x) => x.done).length}/${st.attacks.length} attaques jouées`, menu,
    tabsNode: INST.instanceTabs(r, { tool: 'kabaddi', R }), bar: INST.pinButton(r, { type: 'kabaddi', iid: r.iid, label: me?.title || 'Kabaddi' }),
    tabs: [['play', 'Attaques'], ['correct', 'Correction']],
    body: r.tab === 'correct' ? h('div', { class: 'scroll grow listpad', 'data-keep': 'kb-corr' }, correctNode(st, team, () => { save(); render(); })) : h('div', { class: 'kblayout' }, attackPanel(), matrix) });
});

/** Réglages du Kabaddi : équipes (nom, couleur, joueurs) et durée d'une attaque. */
function teamsDialog(st, done) {
  settingsDialog({ title: 'Réglages · Kabaddi', value: { teams: st.teams, attackMin: st.attackMin }, preset: 'kabaddi', toPreset: (S) => ({ teams: S.teams.length, attackMin: S.attackMin }),
    edit: (S, repaint) => [
      optRow('Nombre d\'équipes', stepper('Équipes', S.teams.length, (n) => { const tmp = { teams: S.teams.slice(), attacks: [] }; if (n > S.teams.length) KB.setTeamCount(tmp, n); else tmp.teams.length = n; S.teams = tmp.teams; repaint(); }, { min: 2, max: 6 })),
      optRow('Durée d\'une attaque', stepper('Durée', S.attackMin, (v) => { S.attackMin = v; repaint(); }, { min: 1, max: 10, unit: ' min' })),
      ...S.teams.map((t) => h('div', { class: 'panel kbteamedit' },
        h('div', { class: 'row' }, h('input', { type: 'text', value: t.name, 'aria-label': 'Nom de l\'équipe', style: { flex: 1 }, onChange: (e) => { t.name = e.target.value.trim() || t.name; } }),
          h('select', { 'aria-label': 'Couleur', onChange: (e) => { t.color = e.target.value; } }, VEST_COLORS.map((c) => h('option', { value: c.id, selected: c.id === t.color }, c.label)))),
        h('div', { class: 'kbnames' }, t.players.map((p) => h('input', { type: 'text', value: p.name, placeholder: `${p.n}${p.n === 1 ? ' (cap.)' : ''}`, 'aria-label': `Joueur ${p.n}`, onChange: (e) => { p.name = e.target.value.trim(); } }))))),
    ],
    onSave: (S) => { st.teams = S.teams; st.attackMin = S.attackMin; KB.buildAttacks(st); done(); } });
}

function kabaddiPresetEdit(S, repaint) {
  return [block('Partie', [optRow('Nombre d\'équipes', stepper('Équipes', S.teams, (v) => { S.teams = v; repaint(); }, { min: 2, max: 6 })),
    optRow('Durée d\'une attaque', stepper('Durée', S.attackMin, (v) => { S.attackMin = v; repaint(); }, { min: 1, max: 10, unit: ' min' }))])];
}
registerPreset('kabaddi', { def: () => ({ teams: 3, attackMin: 2 }), edit: kabaddiPresetEdit, summary: (p) => `${p.teams} équipes · attaques de ${p.attackMin} min` });

// ---------- 3.2 · Correction : tableau Attaque × Défense modifiable ----------
function correctNode(st, team, done) {
  const edit = (a) => {
    const v = { first: KB.countOf(a, 'first'), elim: KB.countOf(a, 'elim'), ace: KB.countOf(a, 'ace'), faute: KB.countOf(a, 'faute') };
    const body = h('div');
    const paint = () => body.replaceChildren(
      ...[['first', '1res éliminations (+100)', 9], ['elim', 'Éliminations suivantes (+10)', 99], ['ace', 'Ace (+1000)', 1], ['faute', 'Fautes (−1)', 99]].map(([k, l, max]) =>
        optRow(l, stepper(l, v[k], (x) => { v[k] = x; paint(); }, { min: 0, max }))),
      h('p', { class: 'muted small' }, `Total de l'attaque : ${v.first * 100 + v.elim * 10 + v.ace * 1000 - v.faute} pts`));
    paint();
    openDialog({ title: `${team(a.att).name} attaque ${team(a.def).name}`, body, actions: [{ label: 'Annuler' }, { label: 'Enregistrer', primary: true, onClick: () => { KB.setCounts(a, v); done(); } }] });
  };
  return h('div', null, h('p', { class: 'muted small' }, 'Touchez une case pour corriger le score d\'une attaque (éliminations, Ace, fautes). Le total et le classement se recalculent.'),
    h('table', { class: 'kbtab kbcorr' },
      h('thead', null, h('tr', null, h('th', null, 'Att. \\ Déf.'), st.teams.map((t) => h('th', null, h('i', { class: 'tdot', style: { background: vestOf(t.color).hex } }), t.name)), h('th', null, 'Total'), h('th', null, 'Place'))),
      h('tbody', null, st.teams.map((ta) => h('tr', null, h('th', null, h('i', { class: 'tdot', style: { background: vestOf(ta.color).hex } }), ta.name),
        st.teams.map((td) => { if (ta.id === td.id) return h('td', { class: 'x' }); const x = st.attacks.find((y) => y.att === ta.id && y.def === td.id);
          return h('td', null, x ? h('button', { type: 'button', class: 'btn small kbcell', onClick: () => edit(x) }, x.done || x.events.length ? String(KB.scoreOf(x)) : '–') : ''); }),
        h('td', null, h('b', null, String(KB.teamTotal(st, ta.id)))), h('td', null, String(KB.ranking(st).find((y) => y.id === ta.id)?.rank || '–')))))));
}
