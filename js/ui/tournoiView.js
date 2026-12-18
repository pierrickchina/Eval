// Outil Tournoi : liste, création (libre, dans une activité ou une AS ; 1 à 3 poules, 1 à 3 terrains), écran de jeu en onglets.
// 3.2 : onglets Table de marque (ou Scores) · Déroulé · Qui joue où · Classement · Correction ; changer d'onglet n'arrête rien.
// Un tournoi est un enregistrement autonome : équipes figées (nom, couleur, élèves, poule), calendrier en rondes, scores, chronomètres.
import * as INST from './instances.js';
import { app, registerView, go, render } from '../app.js';
import { h, btn, icon, iconBtn, openDialog, popMenu, toast, confirmDialog } from './dom.js';
import { floatSet } from './floatTimer.js';
import { fmtDate, todayISO, uid } from '../util.js';
import { VEST_COLORS, vestOf, teamsOnly, teamColorId, teamLabel } from '../logic/teams.js';
import { activitiesOf, touchTool } from '../logic/activities.js';
import * as TN from '../logic/tournament.js';
import * as IC from '../logic/interclasses.js';
import { printNode } from './printView.js';
import { icHome, icRec, icRankNode, icTitlesNode } from './interclassesView.js';
import { interclassesSheets, shareXlsx } from './exports.js';
import { buzz } from './foundations.js';
import { statusToday } from '../logic/today.js';
import { registerPreset, presetFor } from './presets.js';
import { clockText, setText, heartbeat, keepAwake, toolScreen, toolMenu, stepper as kStepper, optRow, seg, sessionCards, block, settingsDialog, newTile, checkRow } from './kit.js';

const K = { active: null, ctx: null, setup: null, lastCur: {}, chgSig: {} };
const saveClass = (cls) => app.repo.save('classes', cls);

// ---------- Contexte : activité, interclasse ou outil libre ----------

function ctxFor(r) {
  const repo = app.repo;
  if (r.scope === 'act') {
    const cls = repo.get('classes', r.classId);
    const act = cls && !cls.deleted ? activitiesOf(cls).find((a) => a.id === r.actId) : null;
    if (!act) return null;
    act.tournois ??= [];
    const mig = TN.migrateList(act.tournois); // 3.2 : anciens « deux tournois en parallèle » → deux poules
    if (mig.changed) { act.tournois.splice(0, act.tournois.length, ...mig.list); saveClass(cls); }
    return {
      kind: 'act', cls, act, title: `${act.name} · ${cls.name}`,
      list: () => act.tournois,
      add: (t) => act.tournois.push(t),
      remove: (id) => { const i = act.tournois.findIndex((x) => x.id === id); const [x] = act.tournois.splice(i, 1); saveClass(cls); return () => { act.tournois.splice(Math.min(i, act.tournois.length), 0, x); return saveClass(cls); }; },
      save: () => { touchTool(act, 'tournoi'); return saveClass(cls); },
    };
  }
  if (r.scope === 'ic') {
    const rec = icRec(r.icId);
    if (!rec) return null;
    return { kind: 'ic', rec, title: rec.ic.name, list: () => [rec.t], add: () => {}, remove: () => () => {}, save: () => repo.save('freetools', rec) };
  }
  const recs = () => repo.list('freetools').filter((x) => x.type === 'tournoi');
  const all = recs();
  const mig = TN.migrateList(all.map((x) => x.t));
  if (mig.changed) {
    const keep = new Set(mig.list.map((t) => t.id));
    for (const t of mig.list) { const rec = all.find((x) => x.t.id === t.id); if (rec) { rec.t = t; repo.save('freetools', rec); } }
    for (const rec of all) if (!keep.has(rec.t.id)) repo.remove('freetools', rec.id);
  }
  return {
    kind: 'free', title: 'Outil libre, sans classe',
    list: () => recs().map((x) => x.t).sort((a, b) => b.createdAt - a.createdAt),
    add: (t) => repo.save('freetools', { id: uid(), type: 'tournoi', t }),
    remove: (id) => { const rec = recs().find((x) => x.t.id === id); repo.remove('freetools', rec.id); return () => repo.restore('freetools', rec.id); },
    save: (t) => repo.save('freetools', recs().find((x) => x.t.id === t.id)),
  };
}
const persist = (ctx, t) => ctx.save(t);

// ---------- Aides d'affichage ----------

const teamOf = (t, id) => t.teams.find((x) => x.id === id);
const vest = (t, id) => vestOf(teamOf(t, id)?.color);
/** Nom affiché : si toutes les équipes finissent pareil (« Club 1 · Équipe 1 », « Club 2 · Équipe 1 »…), la fin commune est retirée. */
const shortNames = new WeakMap();
const nameOf = (t, id) => {
  if (!shortNames.has(t.teams) || shortNames.get(t.teams).size !== t.teams.length) {
    const tails = t.teams.map((x) => (x.name.includes(' · ') ? x.name.slice(x.name.lastIndexOf(' · ')) : null));
    const same = t.teams.length > 1 && tails[0] && tails.every((x) => x === tails[0]);
    shortNames.set(t.teams, new Map(t.teams.map((x) => [x.id, same ? x.name.slice(0, -tails[0].length) : x.name])));
  }
  return shortNames.get(t.teams).get(id) || '—';
};
const tinyName = (t, id) => nameOf(t, id).replace(/ · Équipe (\d+)$/, ' · É$1');
const dot = (hex) => h('i', { class: 'tdot', style: { background: hex } });
const shirtIcon = (id) => { const v = vestOf(id); const sv = icon('vest', 20); sv.setAttribute('fill', v.hex); sv.setAttribute('stroke', v.id === 'sans' ? '#8b90a6' : 'rgba(0,0,0,.45)'); return sv; };
/** Arbitre bien visible : sifflet, maillot à sa couleur, nom de l'équipe. */
const refPill = (t, id, cls = '') => { const v = vest(t, id); return h('span', { class: `refpill ${cls}`, style: { '--ref': v.hex }, title: `Arbitre : ${nameOf(t, id)}` }, icon('whistle', 16), shirtIcon(v.id), h('b', null, tinyName(t, id))); };
const multi = (t) => t.pools.length > 1;
/** Pastille de poule (orange, violet, vert) : seulement s'il y a plusieurs poules. */
const poolChip = (t, pool, cls = 'sm') => (multi(t) && pool ? h('span', { class: `icchip ${cls} side-${pool}` }, TN.poolName(t, pool)) : null);
const teamChip = (t, id) => h('span', { class: 'tn-tchip', style: { '--v': vest(t, id).hex } }, h('span', { class: 'vdot' }), h('span', null, nameOf(t, id)));
const ordinal = (n) => (n === 1 ? '1er' : `${n}e`);
const STATE = { setup: 'à lancer', running: 'en cours', done: 'terminé' };
const statusOf = (t) => (t.matches.length && t.matches.every((m) => m.done) ? 'done' : t.matches.some((m) => m.done || m.sa || m.sb) || Object.keys(t.live || {}).length ? 'running' : 'setup');
const hhmm = (ms) => { const d = new Date(ms); return `${d.getHours()}h${String(d.getMinutes()).padStart(2, '0')}`; };

/** Numéros des matchs de poule (dans l'ordre de passage) et libellés des matchs de phase finale. */
const numbers = new WeakMap();
function numOf(t, m) {
  if (!numbers.has(t.matches) || numbers.get(t.matches).size !== t.matches.length) {
    let n = 0;
    numbers.set(t.matches, new Map(t.matches.slice().sort((a, b) => a.slot - b.slot || a.court - b.court).map((x) => [x.id, x.phase === 'poule' ? ++n : 0])));
  }
  return numbers.get(t.matches).get(m.id);
}
const FIN = { demi: 'Demi-finale', petite: 'Petite finale', finale: 'Finale' };
const matchTitle = (t, m) => (m.phase === 'poule' ? `Match ${numOf(t, m)}` : m.phase === 'place' ? `Match pour la ${m.place}e place` : FIN[m.phase] || 'Finale');
const shortLab = (t, m) => (m.phase === 'poule' ? String(numOf(t, m)) : m.phase === 'finale' ? 'F' : m.phase === 'petite' ? 'PF' : m.phase === 'demi' ? 'D' : `${m.place}e`);
/** Match de phase finale pas encore connu : « 1er Poule A – 2e Poule B », « vainqueurs des demi-finales »… */
function fromText(t, m) {
  const s = (f) => (f?.rank ? `${ordinal(f.rank)}${multi(t) ? ` ${TN.poolName(t, f.pool)}` : ''}` : f?.win ? 'vainqueur demi' : f?.lose ? 'perdant demi' : '?');
  return m.from ? `${s(m.from.a)} – ${s(m.from.b)}` : 'à venir';
}
const courtsOf = (t) => Array.from({ length: Math.min(t.courts, t.teams.filter((x) => !x.out).length < 4 ? 1 : t.courts) }, (_, i) => i);
const roundMs = (t) => (TN.slotLen(t) - t.changeover) * 60000;
const phaseLabel = (t, el) => ({ h1: t.halves === 2 ? '1re mi-temps' : '', pause: 'Pause', h2: '2e mi-temps', fin: 'Temps écoulé' })[TN.phaseAt(t, el)] || '';
const pending = (t, court) => t.matches.filter((m) => m.court === court && !m.done && m.a && m.b).sort((x, y) => x.slot - y.slot);
const currentOf = (t, court) => pending(t, court)[0] || null;
const roundOf = (t, slot) => t.matches.filter((m) => m.slot === slot).sort((a, b) => a.court - b.court);
/** Chrono commun de la ronde en cours (null s'il n'est pas lancé pour cette ronde). */
const commonLv = (t) => { const cur = TN.currentSlot(t); return t.live?.common?.matchId === TN.roundKey(cur) ? t.live.common : null; };
const resting = (t, slot) => { const busy = new Set(roundOf(t, slot).flatMap((m) => [m.a, m.b, m.ref]).filter(Boolean)); return t.teams.filter((x) => !x.out && !busy.has(x.id)); };

/** Heures : début prévu de chaque ronde (d'après la ronde en cours), fin prévue, avance / retard sur le plan de départ. */
function timing(t) {
  const L = TN.slotLen(t) * 60000;
  const slots = TN.roundsOf(t), cur = TN.currentSlot(t);
  const now = Date.now();
  let base = now;
  if (t.clock === 'common') { const lv = commonLv(t); if (lv) base = now - TN.liveElapsed(lv, now); }
  else { const starts = Object.values(t.live || {}).filter((lv) => lv && lv.matchId && roundOf(t, cur).some((m) => m.id === lv.matchId)).map((lv) => now - TN.liveElapsed(lv, now)); if (starts.length) base = Math.min(...starts); }
  const ci = cur == null ? slots.length : slots.indexOf(cur);
  const at = Object.fromEntries(slots.map((s, i) => [s, i >= ci ? base + (i - ci) * L : Math.max(0, ...roundOf(t, s).map((m) => m.doneAt || 0)) || null]));
  const end = cur == null ? null : base + (slots.length - ci) * L - t.changeover * 60000;
  const delay = t.startedAt && cur != null ? Math.round((base - (t.startedAt + ci * L)) / 60000) : null;
  return { at, end, delay, cur };
}

// ---------- Liste (accueil de l'outil) ----------

function tnTabs(r, ctx) {
  if (r.scope === 'ic') return icHome(r);
  const R = INST.registry('tournoi', r);
  R.list = ctx.list().map((t) => ({ id: t.id, title: t.name }));
  if (r.tid && R.list.some((x) => x.id === r.tid) && R.open.at(-1) !== r.tid) { INST.openTab(R, r.tid); INST.saveRegistry('tournoi', r, R); }
  return INST.instanceTabs(r, { tool: 'tournoi', R, param: 'tid' });
}

registerView('tournoi', (r) => {
  const ctx = ctxFor(r);
  if (!ctx) { queueMicrotask(() => go('home')); return h('div'); }
  if (r.proj) { const t = ctx.list().find((x) => x.id === r.tid); return t ? projView(r, ctx, TN.normalize(t)) : h('div', { class: 'projscreen' }, h('h1', null, 'Tournoi introuvable')); }
  if (r.setup && K.setup) return setupView(r, ctx);
  if (r.scope !== 'ic') INST.openToday(r, 'tid', ctx.list());
  if (r.tid) { const t = ctx.list().find((x) => x.id === r.tid); if (t) return playView(r, ctx, TN.normalize(t)); }
  if (r.scope === 'ic') { queueMicrotask(() => go('interclasses', { from: r.from })); return h('div'); }
  const card = (t) => {
    const st = statusOf(t);
    return { id: t.id, date: t.date, title: t.name, done: st === 'done' ? true : st === 'running' ? false : undefined,
      lines: [TN.SPORTS[t.sport]?.label, `${t.teams.filter((x) => !x.out).length} équipes`, multi(t) ? `${t.pools.length} poules` : '', `${t.courts} terrain${t.courts > 1 ? 's' : ''}`, st === 'setup' ? STATE.setup : null],
      extra: h('span', { class: 'shirts' }, t.teams.slice(0, 10).map((tm) => shirtIcon(tm.color))),
      open: () => go('tournoi', { ...r, tid: t.id }),
      menu: [{ label: 'Dupliquer (mêmes équipes, nouveaux matchs)', onClick: () => duplicate(r, ctx, t) }, { label: 'Supprimer', danger: true, onClick: () => deleteOne(ctx, t) }] };
  };
  const add = newTile('Nouveau tournoi', 'Équipes, terrains, temps : calendrier équilibré (matchs, arbitrages, repos) et table de marque', () => { K.setup = initSetup(ctx); go('tournoi', { ...r, tid: undefined, setup: true }); });
  return toolScreen(r, { title: 'Tournois', sub: ctx.title, menu: toolMenu({ help: 'tournoi' }), tabsNode: tnTabs(r, ctx),
    body: h('div', { class: 'scroll grow listpad', 'data-keep': 'tournois' }, sessionCards(ctx.list().map(card), { add, empty: 'Pas encore de tournoi : touchez « Nouveau tournoi ».' })) });
});

function deleteOne(ctx, t) {
  const undo = ctx.remove(t.id);
  render();
  toast(`Tournoi « ${t.name} » supprimé.`, { action: 'Annuler', ms: 8000, onAction: async () => { await undo(); render(); } });
}
function duplicate(r, ctx, t) {
  const c = TN.newTournament({ name: `${t.name} (copie)`, date: todayISO(), teams: JSON.parse(JSON.stringify(t.teams.filter((x) => !x.out))).map((x) => { delete x.out; return x; }), pools: JSON.parse(JSON.stringify(t.pools)),
    scope: t.scope, ctx: { classId: t.classId, actId: t.actId, setId: t.setId }, settings: TN.settingsOf(t) });
  ctx.add(c); persist(ctx, c);
  go('tournoi', { ...r, tid: c.id });
}

// ---------- Création ----------

const POOL_IDS = ['A', 'B', 'C'];
function initSetup(ctx) {
  const S = {
    name: TN.defaultName(todayISO()), nameTouched: false, date: todayISO(), ...JSON.parse(JSON.stringify(TN.DEFAULT_SETTINGS)),
    poolsN: 1, pools: POOL_IDS.map((id) => ({ id, name: '' })), minutes: '', setId: null, rows: [], teams: [], seed: Date.now(),
  };
  const last = [...ctx.list()].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))[0];
  if (last) Object.assign(S, TN.settingsOf(last));
  if (!last) { const p = presetFor(null, 'tournoi'); if (p) { const { sport: _s, format, ...rest } = p; Object.assign(S, rest); if (format === 'double' && rest.meet == null) S.meet = 2; } } // préréglage de l'équipe EPS (sauf le sport)
  if (ctx.kind === 'act') {
    if (!last) S.sport = TN.sportFromActivity(ctx.act.name, ctx.cls.level);
    const set = TN.latestSet(ctx.act.equipes?.sets);
    if (set) fillFromSet(S, set, ctx.cls);
    S.src = set ? 'set' : 'free'; // 3.2.1 : l'outil Équipes est une possibilité, pas une obligation
  }
  S.teams = TN.colorNames(defaultTeams(4, 'A'));
  return S;
}
const cols = () => VEST_COLORS.filter((c) => c.id !== 'sans');
function defaultTeams(n, pool, used = []) {
  const taken = new Set(used.map((x) => x.color));
  const out = [];
  for (let i = 0; i < n; i++) {
    const c = cols().find((x) => !taken.has(x.id)) || cols()[(used.length + i) % cols().length];
    taken.add(c.id);
    out.push({ id: uid(), name: '', color: c.id, pool, auto: true });
  }
  return out;
}
/** Équipes d'une composition de l'outil Équipes (noms et couleurs repris). Clubs : 2 poules (équipes 1 d'un côté, équipes 2 de l'autre). */
function fillFromSet(S, set, cls = null) {
  S.setId = set.id;
  const clubs = set.mode === 'clubs';
  S.poolsN = clubs ? 2 : 1;
  S.rows = teamsOnly(set).map((t) => ({
    teamId: t.id, clubId: t.clubId || null, rank: t.rank || 0, name: teamLabel(set, t), color: teamColorId(set, t),
    members: t.members.filter((sid) => set.status[sid] !== 'absent' && !(cls && statusToday(cls, sid) === 'absent')), // absent : aucun résultat ; dispensé : garde le résultat de son équipe
    include: t.members.length > 0, pool: clubs && t.rank === 2 ? 'B' : 'A',
  }));
  if (clubs && S.rows.length && !S.rows.some((x) => x.pool === 'B')) S.rows.forEach((x, i) => { x.pool = i % 2 ? 'B' : 'A'; });
  TN.colorNames(S.rows);
}
/** Équipes de la création, au format du tournoi. */
const useSet = (S, ctx) => ctx.kind === 'act' && S.src === 'set';
function setupTeams(S, ctx) {
  const P = POOL_IDS.slice(0, S.poolsN);
  const src = useSet(S, ctx) ? S.rows.filter((x) => x.include).map((x) => ({ id: x.id ||= uid(), name: x.name, color: x.color, teamId: x.teamId, clubId: x.clubId, members: x.members, pool: x.pool, auto: x.auto }))
    : S.teams.map((x) => ({ ...x }));
  return src.map((x) => ({ ...x, pool: P.includes(x.pool) ? x.pool : 'A' }));
}
const setupPools = (S) => S.pools.slice(0, S.poolsN).map((p) => ({ id: p.id, name: p.name.trim() || (S.poolsN > 1 ? `Poule ${p.id}` : '') }));

/** Change le nombre de poules : les équipes se répartissent à tour de rôle ; chaque poule garde au moins 2 équipes. */
function setPools(S, ctx, n) {
  S.poolsN = n;
  const P = POOL_IDS.slice(0, n);
  const list = useSet(S, ctx) ? S.rows.filter((x) => x.include) : S.teams;
  if (S.levels && n > 1) TN.levelPools(list, P); else list.forEach((x, i) => { x.pool = P[i % n]; }); // 3.3 : en serpentin d'après les étoiles
  if (!useSet(S, ctx)) for (const p of P) { const k = S.teams.filter((x) => x.pool === p).length; if (k < 2) S.teams.push(...defaultTeams(2 - k, p, S.teams)); }
  if (S.finals !== 'none' && !TN.finalsFor(n).includes(S.finals)) S.finals = 'none';
  TN.colorNames(list);
}

/** Aperçu : calendrier réellement construit (le même que celui qui sera créé), durée, bilan par équipe. */
function previewOf(S, ctx) {
  const teams = setupTeams(S, ctx);
  const key = JSON.stringify([teams.map((x) => [x.id, x.pool, x.name, x.color]), S.courts, S.perTeam, S.meet, S.rest, S.finals, S.refs, S.seed]);
  if (S.prev?.key === key) return S.prev;
  const tt = { ...S, pools: setupPools(S), teams };
  const matches = teams.length >= 2 ? TN.generateSchedule(teams, { ...tt, courts: Math.min(S.courts, teams.length < 4 ? 1 : S.courts) }) : [];
  tt.matches = matches;
  S.prev = { key, teams, matches, sum: TN.perTeamSummary(tt) };
  return S.prev;
}

function setupView(r, ctx) {
  const S = K.setup;
  const re = () => render();
  const set = (k, v) => { S[k] = v; re(); };
  const field = (label, input) => h('label', { class: 'field' }, label, input);
  const P = POOL_IDS.slice(0, S.poolsN);
  const teams = setupTeams(S, ctx);
  const sizes = P.map((p) => teams.filter((x) => x.pool === p).length);
  const valid = sizes.every((n) => n >= 2 && n <= 12);
  const full = Math.max(1, ...sizes.map((n) => (n - 1) * S.meet));
  if (S.perTeam != null && S.perTeam >= full) S.perTeam = null; // 3.2.1 : jamais plus de matchs que possible
  const pv = valid ? previewOf(S, ctx) : { matches: [], sum: [] };
  const tt = { ...S, pools: setupPools(S) };
  const minutes = TN.durationOf(tt, pv.matches);
  const target = parseInt(S.minutes, 10) || 0;
  const pickColor = (tm, list) => (e) => popMenu(e.currentTarget, VEST_COLORS.map((c) => ({ label: `${c.id === tm.color ? '✓ ' : ''}${c.label}`, active: c.id === tm.color, onClick: () => { tm.color = c.id; TN.colorNames(list); re(); } })));
  const colorBtn = (tm, list) => h('button', { type: 'button', class: 'vestbtn', 'aria-label': `Couleur du chasuble de ${tm.name}`, style: { background: vestOf(tm.color).hex }, onClick: pickColor(tm, list) });
  const poolSeg = (x, list) => (S.poolsN > 1 ? seg(P.map((p) => [p, p]), x.pool, (k) => { x.pool = k; TN.colorNames(list); re(); }, 'sm') : null);
  // 3.3 : niveau de l'équipe (1 à 3 étoiles), seulement si « Tenir compte du niveau » est coché ; les poules se refont en serpentin
  const starBtn = (x) => (S.levels && S.poolsN > 1 ? h('button', { type: 'button', class: 'tn-stars', 'aria-label': `Niveau de ${x.name} : ${x.stars || 2} sur 3`,
    onClick: () => { x.stars = ((x.stars || 2) % 3) + 1; setPools(S, ctx, S.poolsN); re(); } }, '★'.repeat(x.stars || 2), h('i', null, '★'.repeat(3 - (x.stars || 2)))) : null);

  // --- équipes ---
  const freePool = (p) => {
    const list = S.teams.filter((x) => x.pool === p);
    const setCount = (n) => {
      while (list.length < n) { const [x] = defaultTeams(1, p, S.teams); S.teams.push(x); list.push(x); }
      if (list.length > n) for (const x of list.slice(n)) S.teams.splice(S.teams.indexOf(x), 1);
      TN.colorNames(S.teams); re();
    };
    const pname = S.pools.find((x) => x.id === p);
    return h('div', { class: `panel tn-poolpanel ${S.poolsN > 1 ? `side-${p}` : ''}` },
      h('div', { class: 'panelhead' }, S.poolsN > 1
        ? h('input', { type: 'text', class: 'tn-poolname', value: pname.name, placeholder: `Poule ${p}`, 'aria-label': `Nom de la poule ${p}`, onChange: (e) => { pname.name = e.target.value; re(); } })
        : h('h3', null, 'Équipes'),
      kStepper(`Nombre d'équipes${S.poolsN > 1 ? ` de la poule ${p}` : ''}`, list.length, setCount, { min: 2, max: 12 })),
      h('div', { class: 'tn-teamgrid' }, list.map((tm) => h('div', { class: 'listrow' }, colorBtn(tm, S.teams),
        h('input', { type: 'text', value: tm.name, style: { flex: 1, minWidth: 0 }, 'aria-label': `Nom de l'équipe ${tm.name}`, onChange: (e) => { const v = e.target.value.trim(); tm.name = v; tm.auto = !v; TN.colorNames(S.teams); re(); } }),
        starBtn(tm), poolSeg(tm, S.teams),
        list.length > 2 ? iconBtn('trash', `Retirer ${tm.name}`, () => { S.teams.splice(S.teams.indexOf(tm), 1); TN.colorNames(S.teams); re(); }, 'sm') : null))));
  };
  const sets = ctx.kind === 'act' ? ctx.act.equipes?.sets || [] : [];
  // 3.2.1 : dans une classe ou à l'AS, on choisit le nombre d'équipes comme en outil libre, ou on reprend les équipes préparées
  const srcPick = () => (ctx.kind !== 'act' ? null : h('div', { class: 'panel tn-src' },
    optRow('Équipes', seg([['free', 'Je choisis le nombre'], ['set', 'Équipes préparées']], S.src, (k) => { S.src = k; if (k === 'set' && sets.length && !S.rows.length) fillFromSet(S, TN.latestSet(sets), ctx.cls); setPools(S, ctx, k === 'set' ? S.poolsN : Math.min(S.poolsN, 3)); re(); }, 'wrap'))));
  const actTeams = () => {
    if (!sets.length) return h('div', { class: 'panel' }, h('h3', null, 'Équipes'), h('p', { class: 'muted' }, 'Pas encore d\'équipes préparées dans cette activité. Touchez « Je choisis le nombre », ou préparez-les dans l\'outil Équipes (noms, couleurs et élèves repris).'),
      btn('Ouvrir l\'outil Équipes', { onClick: () => go('equipes', { from: 'classPage', classId: ctx.cls.id, scope: 'act', actId: ctx.act.id }) }));
    return h('div', { class: 'panel' }, h('h3', null, 'Équipes'),
      field('Composition de l\'outil Équipes', h('select', { onChange: (e) => { fillFromSet(S, sets.find((x) => x.id === e.target.value), ctx.cls); re(); } },
        sets.map((x) => h('option', { value: x.id, selected: x.id === S.setId }, `${x.name}${x.date ? ' · ' + fmtDate(x.date) : ''} (${x.mode === 'clubs' ? 'clubs' : 'équipes'})`)))),
      h('div', { class: 'tn-teamgrid acts' }, S.rows.map((x) => h('div', { class: `listrow ${x.include ? '' : 'off'}` },
        h('input', { type: 'checkbox', checked: x.include, class: 'bigchk', 'aria-label': `Inclure ${x.name}`, onChange: (e) => { x.include = e.target.checked; re(); } }),
        colorBtn(x, S.rows), h('b', { class: 'grow ell' }, x.name), h('span', { class: 'muted small' }, `${x.members.length} él.`),
        x.include ? [starBtn(x), poolSeg(x, S.rows)] : null))),
      S.poolsN > 1 ? h('div', { class: 'row wrap', style: { gap: '8px', marginTop: '8px' } }, S.pools.slice(0, S.poolsN).map((p) => h('label', { class: 'row', style: { gap: '6px' } }, h('span', { class: `icchip sm side-${p.id}` }, p.id),
        h('input', { type: 'text', value: p.name, placeholder: `Poule ${p.id}`, style: { width: '150px' }, 'aria-label': `Nom de la poule ${p.id}`, onChange: (e) => { p.name = e.target.value; re(); } })))) : null);
  };

  // --- l'essentiel : terrains, temps, matchs par équipe, rencontres, durée, phase finale ---
  const plan = () => { const p = TN.planTime({ ...S, pools: setupPools(S), teams, minutes: parseInt(S.minutes, 10) || 0, seed: S.seed }); S.perTeam = p.possible ? (p.full ? null : p.perTeam) : 1; return p; };
  const summary = h('div', { class: 'panel tn-sum' },
    h('div', { class: 'tn-sumbig' }, `${pv.matches.length} matchs`, h('small', null, ` · ≈ ${minutes} min · fin vers ${hhmm(Date.now() + minutes * 60000)}`)),
    valid ? h('div', { class: 'muted small' }, sumLine(pv.sum)) : h('div', { class: 'bad small' }, 'Chaque poule doit avoir de 2 à 12 équipes.'),
    target && valid ? h('div', { class: `small ${minutes > target ? 'bad' : 'ok'}` }, minutes > target ? `Dépasse de ${minutes - target} min les ${target} min disponibles.` : `Rentre dans les ${target} min disponibles.`) : null);
  const essentials = h('div', { class: 'panel' }, h('h3', null, 'L\'essentiel'),
    optRow('Terrains', seg([[1, '1'], [2, '2'], [3, '3']], S.courts, (k) => set('courts', k)), teams.length < 4 && S.courts > 1 ? h('small', { class: 'muted' }, 'moins de 4 équipes : 1 terrain') : null),
    optRow('Temps disponible', h('input', { type: 'number', inputmode: 'numeric', min: 5, value: S.minutes, placeholder: 'min', 'aria-label': 'Temps disponible en minutes', style: { width: '96px' },
      onChange: (e) => { S.minutes = e.target.value; if (parseInt(S.minutes, 10) > 0 && valid) { const p = plan(); toast(p.possible ? `${p.full ? 'Tout le tournoi rentre' : `${p.perTeam} matchs par équipe`} : ≈ ${p.minutes} min.` : 'Trop court pour un seul match.'); } re(); } })),
    optRow('Matchs par équipe', kStepper('Matchs par équipe', S.perTeam ?? full, (v) => { S.perTeam = v >= full ? null : v; re(); }, { min: 1, max: full, text: S.perTeam == null ? `tous (${full})` : String(S.perTeam) })),
    optRow('Contre la même équipe', kStepper('Rencontres contre la même équipe', S.meet, (v) => { S.meet = v; if (S.perTeam != null) S.perTeam = Math.min(S.perTeam, Math.max(...sizes.map((n) => (n - 1) * v))); re(); }, { min: 1, max: TN.MAX_MEET, text: `${S.meet} fois max` })),
    optRow(S.halves === 2 ? 'Durée d\'une mi-temps' : 'Durée d\'un match', kStepper('Durée', S.halfMin, (v) => set('halfMin', v), { min: 1, max: 60, unit: ' min' })),
    optRow('Phase finale', seg(TN.finalsFor(S.poolsN).map((k) => [k, k === 'cross' ? (S.poolsN > 1 ? 'Demi-finales croisées' : 'Demi-finales') : k === 'both' ? '+ petite finale' : k === 'none' ? 'Sans' : TN.FINALS[k]]), S.finals, (k) => set('finals', k), 'wrap'),
      S.finals === 'cross' ? h('small', { class: 'muted' }, S.poolsN > 1 ? '1er A – 2e B, 1er B – 2e A' : '1er – 4e, 2e – 3e') : S.finals === 'place' ? h('small', { class: 'muted' }, 'chaque équipe joue un dernier match') : null));
  const more = h('details', { class: 'panel tn-more', open: S.moreOpen || null, onToggle: (e) => { S.moreOpen = e.target.open; } },
    h('summary', null, 'Plus de réglages : sport, mi-temps, chrono, arbitrage, points…'),
    optRow('Sport', seg(Object.entries(TN.SPORTS).map(([k, v]) => [k, v.label]), S.sport, (k) => set('sport', k), 'wrap')),
    S.sport === 'autre' ? optRow('Boutons de points', h('input', { type: 'text', value: S.customButtons, style: { width: '120px' }, 'aria-label': 'Boutons de points', onChange: (e) => { S.customButtons = e.target.value; re(); } }), h('small', { class: 'muted' }, 'ex. 1, 2, 3')) : null,
    optRow('Mi-temps', seg([[1, 'Une'], [2, 'Deux']], S.halves, (k) => set('halves', k))),
    S.halves === 2 ? optRow('Pause', kStepper('Pause', S.pauseMin, (v) => set('pauseMin', v), { min: 0, max: 15, unit: ' min' })) : null,
    optRow('Changement entre matchs', seg([[1, '1 min'], [2, '2 min'], [3, '3 min']], S.changeover, (k) => set('changeover', k))),
    optRow('Enchaîner deux matchs', seg([['avoid', 'Éviter'], ['ok', 'Autorisé']], S.rest, (k) => set('rest', k))),
    optRow('Chrono', seg([['common', 'Commun à tous les terrains'], ['court', 'Un par terrain']], S.clock, (k) => set('clock', k), 'wrap')),
    optRow('Table de marque', seg([['table', 'Sur la tablette'], ['suivi', 'Sans (résultats seulement)']], S.board, (k) => set('board', k), 'wrap')),
    optRow('Arbitrage', seg([['team', 'Une équipe libre'], ['none', 'Sans arbitre']], S.refs, (k) => set('refs', k), 'wrap')),
    optRow('Points de tournoi', h('div', { class: 'row wrap' }, [['w', 'V'], ['d', 'N'], ['l', 'D']].map(([k, l]) => h('span', { class: 'row', style: { gap: '4px' } }, h('b', null, l), kStepper(`Points ${l}`, S.pts[k], (v) => { S.pts[k] = v; re(); }, { min: 0, max: 20 }))))),
    checkRow('Indicateur « Changement : » sur le chrono', S.change.on, (v) => { S.change.on = v; re(); }),
    S.board !== 'suivi' ? checkRow('Compter les passes réussies / ratées (sans effet sur le classement)', !!S.passes, (v) => { S.passes = v; re(); }) : null,
    S.poolsN > 1 ? checkRow('Tenir compte du niveau pour faire les poules (étoiles)', !!S.levels, (v) => { S.levels = v; setPools(S, ctx, S.poolsN); re(); }) : null,
    S.change.on ? optRow('Moment du changement', h('select', { 'aria-label': 'Moment du changement', onChange: (e) => { S.change.mode = e.target.value; re(); } }, [['mid', 'À la moitié'], ['thirds', 'Au tiers et aux deux tiers'], ['custom', 'À des temps choisis']].map(([k, l]) => h('option', { value: k, selected: S.change.mode === k }, l))),
      S.change.mode === 'custom' ? h('input', { type: 'text', placeholder: '1:30, 3:00', value: S.change.custom, style: { width: '120px' }, 'aria-label': 'Temps écoulés des changements', onChange: (e) => { S.change.custom = e.target.value; re(); } }) : null) : null);
  const preview = valid ? h('div', { class: 'panel tn-preview' }, h('h3', null, 'Aperçu du déroulé'),
    h('div', { class: 'tn-prevgrid' }, previewRounds(tt, pv))) : null;

  const create = () => {
    if (!valid) return toast('Chaque poule doit avoir de 2 à 12 équipes.');
    const t = TN.newTournament({ name: S.name.trim() || TN.defaultName(S.date), date: S.date, teams: teams.map((x) => JSON.parse(JSON.stringify(x))), pools: setupPools(S),
      settings: Object.fromEntries(TN.SETTING_KEYS.filter((k) => S[k] !== undefined).map((k) => [k, JSON.parse(JSON.stringify(S[k]))])), scope: ctx.kind,
      ctx: ctx.kind === 'act' ? { classId: ctx.cls.id, actId: ctx.act.id, setId: useSet(S, ctx) ? S.setId : null } : {}, seed: S.seed });
    ctx.add(t); persist(ctx, t);
    K.setup = null;
    go('tournoi', { ...r, setup: undefined, tid: t.id });
  };

  const head = h('div', { class: 'panel' },
    h('div', { class: 'row wrap', style: { alignItems: 'flex-end' } },
      field('Nom du tournoi', h('input', { type: 'text', value: S.name, style: { width: '240px' }, 'data-fid': 'tname', onInput: (e) => { S.name = e.target.value; S.nameTouched = true; } })),
      field('Date', h('input', { type: 'date', value: S.date, onChange: (e) => { S.date = e.target.value || todayISO(); if (!S.nameTouched && /^Tournoi \d/.test(S.name)) S.name = TN.defaultName(S.date); re(); } })),
      h('div', { class: 'field' }, 'Poules', seg([[1, '1'], [2, '2'], [3, '3']], S.poolsN, (k) => { setPools(S, ctx, k); re(); }))));

  return toolScreen(r, { title: 'Nouveau tournoi', sub: `${ctx.title} · ${pv.matches.length} matchs · ≈ ${minutes} min`,
    onBack: (leave) => { K.setup = null; leave(); }, fallback: () => go('tournoi', { ...r, setup: undefined }),
    bar: btn('Créer le tournoi', { icon: 'play', cls: 'primary', disabled: !valid, onClick: create }),
    body: h('div', { class: 'scroll grow listpad setup', 'data-keep': 'tsetup' },
      h('div', { class: 'tn-setup' },
        h('div', { class: 'tn-col' }, head, srcPick(), useSet(S, ctx) ? actTeams() : h('div', { class: S.poolsN > 1 ? 'tn-pools' : '' }, P.map(freePool)), preview),
        h('div', { class: 'tn-col right' }, summary, essentials, more))) });
}
/** « Chaque équipe : 4 matchs, 2 arbitrages, 1 repos » (à 1 près quand c'est impossible autrement). */
function sumLine(sum) {
  if (!sum.length) return '';
  const span = (k) => { const v = sum.map((x) => x[k]); const a = Math.min(...v), b = Math.max(...v); return a === b ? String(a) : `${a} à ${b}`; };
  const pl = (k, one, many) => { const s = span(k); return `${s} ${s === '1' ? one : many}`; };
  return `Chaque équipe : ${pl('plays', 'match', 'matchs')}, ${pl('refs', 'arbitrage', 'arbitrages')}, ${pl('rest', 'repos', 'repos')}`;
}
/** Grille compacte de l'aperçu : une ligne par ronde, une case par terrain. */
function previewRounds(t, pv) {
  const tt = { ...t, teams: pv.teams, matches: pv.matches };
  const nm = (id) => (id ? nameOf(tt, id) : '?');
  return TN.roundsOf(tt).map((s, i) => h('div', { class: 'tn-pvrow' }, h('b', { class: 'tn-pvn' }, String(i + 1)),
    roundOf(tt, s).map((m) => h('span', { class: 'tn-pvcell' }, poolChip(tt, m.pool),
      m.a ? [dot(vest(tt, m.a).hex), nm(m.a), ' – ', dot(vest(tt, m.b).hex), nm(m.b)] : h('i', null, `${matchTitle(tt, m)} · ${fromText(tt, m)}`),
      m.ref ? h('small', null, ` · arb. ${nm(m.ref)}`) : null))));
}

// ---------- Écran de jeu ----------

const TAB_KEYS = (t, ic) => [['play', t.board === 'suivi' ? 'Scores' : 'Table de marque'], ['deroule', 'Déroulé'], ['qui', 'Qui joue où'], ['rank', ic ? 'Classements' : 'Classement'], ic ? ['titles', 'Titres'] : null, ['correct', 'Correction']].filter(Boolean);

function playView(r, ctx, t) {
  K.active = t; K.ctx = ctx;
  heartbeat(tick, 200); keepAwake();
  if (TN.resolveFinals(t)) persist(ctx, t);
  const ic = r.scope === 'ic';
  // un chrono qui tourne continue quand on quitte l'écran ; une pastille permet d'y revenir
  const rr = { ...r, tab: undefined };
  const lvNow = (k) => ctx.list().find((y) => y.id === t.id)?.live?.[k];
  for (const k of Object.keys(t.live || {})) {
    if (!TN.liveRunning(t.live[k])) continue;
    const leftOf = () => roundMs(t) - TN.liveElapsed(lvNow(k));
    floatSet(`tn:${t.id}:${k}`, { route: rr, label: k === 'common' ? 'Ronde' : courtsOf(t).length > 1 ? `Match · terrain ${+k + 1}` : 'Match', active: () => TN.liveRunning(lvNow(k)) && leftOf() > -60000,
      text: () => clockText(Math.max(0, leftOf()), false), state: () => { const v = leftOf(); return v <= 0 ? 'done' : v <= 60000 ? 'warn' : 'run'; } });
  }
  const tabs = TAB_KEYS(t, ic);
  const tab = tabs.some(([k]) => k === r.tab) ? r.tab : 'play';
  const apply = (fn) => { fn(); render(); persist(ctx, t); };
  const more = toolMenu({ items: [
    { label: 'Ajuster la suite… (équipe en plus ou en moins, temps, terrains)', onClick: () => adjustDialog(ctx, t) },
    { label: 'Imprimer l’ordre des matchs (A4 élèves)', onClick: () => printOrder(t, ic ? ctx.rec.ic.name : t.name) },
    { label: 'Imprimer calendrier et classement', onClick: () => printTournoi(t) },
    ic ? { label: 'Exporter (tableur)', onClick: () => shareXlsx(ctx.rec.ic.name, interclassesSheets(ctx.rec)) } : null,
    projItem(r, t)],
  main: { label: 'Boutons de simulation', on: !!t.simBtn, toggle: () => apply(() => { t.simBtn = !t.simBtn; }) }, // 3.6
  settings: () => liveSettings(ctx, t),
  preset: ic ? null : { tool: 'tournoi', value: () => { const { sport: _s, ...p } = TN.settingsOf(t); return p; } },
  help: ic ? 'interclasses' : 'tournoi' });
  const played = t.matches.filter((m) => m.done).length;
  const tm = timing(t);
  const title = ic ? ctx.rec.ic.name : t.name;
  const late = tm.delay ? ` · ${tm.delay > 0 ? `retard ${tm.delay} min` : `avance ${-tm.delay} min`}` : '';
  const body = tab === 'deroule' ? h('div', { class: 'scroll grow listpad', 'data-keep': `tdr-${t.id}` }, rundownNode(ctx, t, { big: true }))
    : tab === 'qui' ? quiNode(t)
      : tab === 'rank' ? (ic ? icRankNode(ctx.rec, apply) : h('div', { class: 'scroll grow listpad', 'data-keep': `trk-${t.id}` }, rankNode(t)))
        : tab === 'titles' ? icTitlesNode(ctx.rec, apply)
          : tab === 'correct' ? h('div', { class: 'scroll grow listpad', 'data-keep': `tco-${t.id}` }, correctNode(ctx, t))
            : playNode(ctx, t);
  // 3.6 : simulation dans la barre des onglets, dès que le réglage est coché
  const left = t.matches.some((m) => !m.done && m.a && m.b);
  const simTools = t.simBtn ? [left ? btn('Simuler la ronde', { icon: 'shuffle', cls: 'small soft tn-sim', onClick: () => apply(() => toast(`${TN.simulate(t, Math.random, true)} scores simulés (en gris italique).`)) }) : null,
    left ? btn('Tout simuler', { icon: 'shuffle', cls: 'small soft tn-sim', onClick: () => apply(() => toast(`${TN.simulate(t)} scores simulés (en gris italique).`)) }) : null,
    t.matches.some((m) => m.sim) ? btn('Effacer', { icon: 'trash', cls: 'small ghost tn-sim', title: 'Effacer les scores simulés', onClick: () => apply(() => toast(`${TN.clearSim(t)} scores simulés effacés.`)) }) : null] : [];
  return toolScreen(r, { cls: `tplay ${ic ? 'is-ic interclasses' : ''}`, title, menu: more, tabs, tools: simTools,
    onRename: ic ? null : () => renameDialog(ctx, t),
    onBack: (leave) => { persist(ctx, t); leave(); },
    tabsNode: tnTabs(r, ctx), bar: ic ? null : INST.pinButton(r, { type: 'tournoi', iid: t.id, label: t.name, params: { tid: t.id } }),
    sub: `${TN.SPORTS[t.sport]?.label} · ${played}/${t.matches.length} matchs joués${tm.end ? ` · fin vers ${hhmm(tm.end)}` : ''}${late}`,
    fallback: () => (ic ? go('interclasses', { from: r.from }) : go('tournoi', { ...r, tid: undefined, tab: undefined })), body });
}

/** Onglet principal : la ronde en cours (chrono commun) ou une table de marque par terrain ; le déroulé à droite. */
function playNode(ctx, t) {
  const allDone = t.matches.length > 0 && t.matches.every((m) => m.done);
  const cur = TN.currentSlot(t);
  const aside = h('div', { class: 'tn-aside' }, h('div', { class: 'tn-card tn-matches' },
    h('div', { class: 'tn-cardhead' }, h('b', null, 'Déroulé'), h('span', { class: 'small' }, `${t.matches.filter((m) => m.done).length}/${t.matches.length} joués`)),
    rundownNode(ctx, t, { compact: true })));
  let stage;
  if (allDone) stage = h('div', { class: 'tn-stage n1' }, podium(t));
  else if (t.board === 'suivi') {
    stage = h('div', { class: 'tn-stage n1 tn-suivi' }, t.clock === 'common' ? roundBar(ctx, t, cur) : null,
      h('div', { class: 'tn-scourts' }, roundOf(t, cur).map((m) => scoreCard(ctx, t, m))));
  } else if (t.clock === 'common') {
    const ms = roundOf(t, cur);
    stage = h('div', { class: `tn-stage tn-common n${Math.max(1, ms.length)}` }, roundBar(ctx, t, cur), h('div', { class: 'tn-courts' }, ms.map((m) => courtCard(ctx, t, m))));
  } else {
    const cs = courtsOf(t);
    stage = h('div', { class: `tn-stage n${cs.length}` }, cs.map((c) => board(ctx, t, c)));
  }
  return h('div', { class: 'tn-body' }, h('section', { class: `tn-panel ${allDone ? '' : `c${courtsOf(t).length}`}` }, stage, aside));
}

/** Bandeau de la ronde (chrono commun) : ronde, chrono, phase, changement, Démarrer / Pause, Zéro, Valider la ronde. */
function roundBar(ctx, t, slot) {
  const slots = TN.roundsOf(t);
  const lv = commonLv(t);
  const total = roundMs(t), elapsed = TN.liveElapsed(lv), running = TN.liveRunning(lv), over = elapsed >= total;
  const save = () => { render(); persist(ctx, t); };
  const ms = roundOf(t, slot).filter((m) => !m.done && m.a && m.b);
  const fin = roundOf(t, slot).find((m) => m.phase !== 'poule');
  return h('div', { class: 'tn-roundbar', 'data-st': over ? 'over' : running ? 'run' : 'idle' },
    h('div', { class: 'tn-rlab' }, h('b', null, `Ronde ${slots.indexOf(slot) + 1}`), h('small', null, fin ? matchTitle(t, fin) : `sur ${slots.length}`)),
    h('div', { class: 'tn-clock' }, h('div', { class: 'clk', 'data-clk': `${t.id}:common` }, clockText(total - Math.min(elapsed, total), false)),
      h('div', { class: 'phase', 'data-phase': `${t.id}:common` }, phaseLabel(t, elapsed)), t.change?.on ? h('div', { class: 'chg', 'data-chg': `${t.id}:common` }) : null),
    h('div', { class: 'tn-rbtns' },
      h('button', { type: 'button', class: `tn-go ${running ? 'run' : ''}`, disabled: over, onClick: () => { t.live ||= {}; t.live.common = running ? TN.livePause(lv) : TN.liveStart(lv, TN.roundKey(slot)); t.startedAt ??= Date.now(); buzz('change'); save(); } },
        icon(running ? 'pause' : 'play', 24), h('span', null, over ? 'Temps écoulé' : running ? 'Pause' : elapsed > 0 ? 'Reprendre' : 'Démarrer')),
      h('button', { type: 'button', class: 'tn-mini', 'aria-label': 'Chrono à zéro', disabled: !elapsed, onClick: () => { delete t.live.common; save(); } }, icon('reset', 18), h('span', null, 'Zéro')),
      t.board === 'suivi' ? null : h('button', { type: 'button', class: `tn-validate ${over ? 'hot' : ''}`, disabled: !ms.length, onClick: async () => {
        if (!over && !(await confirmDialog('Le temps n\'est pas écoulé. Valider quand même les scores de cette ronde ?', 'Valider', { danger: false }))) return;
        for (const m of ms) { m.done = true; m.doneAt = Date.now(); }
        delete t.live.common; TN.resolveFinals(t); save();
        if (t.matches.every((x) => x.done)) toast('Tournoi terminé.');
      } }, icon('check', 20), h('span', null, 'Valider la ronde'))));
}

/** Équipe et boutons de points (table de marque). */
function teamBox(t, m, sd) {
  const id = sd === 'a' ? m.a : m.b, v = vest(t, id);
  return h('div', { class: `tn-team ${v.id === 'sans' ? 'novest' : ''}`, style: { '--v': v.hex, '--vi': v.ink } },
    h('div', { class: 'tn-tname' }, h('span', { class: 'vdot' }), h('span', null, nameOf(t, id))),
    h('div', { class: 'tn-score fit' }, sd === 'a' ? m.sa : m.sb),
    t.passes ? passRow(t, m, sd) : null);
}
/** 3.3 · Passes : ✓ et ✗ à place fixe sous le score, avec le pourcentage du match. */
function passRow(t, m, sd) {
  const p = TN.matchPasses(m, sd);
  const tap = (ok) => () => { TN.addPass(m, sd, ok); buzz('tap'); render(); persist(K.ctx, t); };
  return h('div', { class: 'tn-pass' },
    h('button', { type: 'button', class: 'ok', 'aria-label': `Passe réussie ${nameOf(t, sd === 'a' ? m.a : m.b)}`, onClick: tap(true) }, '✓ ', h('b', null, String(p.ok))),
    h('span', { class: 'pc' }, p.pct == null ? 'Passes' : `Passes ${p.pct} %`),
    h('button', { type: 'button', class: 'ko', 'aria-label': `Passe ratée ${nameOf(t, sd === 'a' ? m.a : m.b)}`, onClick: tap(false) }, '✗ ', h('b', null, String(p.ko))));
}
function ptsBox(t, m, sd, save) {
  const id = sd === 'a' ? m.a : m.b, v = vest(t, id);
  const all = TN.scoreButtons(t);
  const b1 = (d, cls = '') => h('button', { type: 'button', class: `pbtn ${d < 0 ? 'minus' : ''} ${cls}`, 'aria-label': `${d > 0 ? '+' : '−'}${Math.abs(d)} ${nameOf(t, id)}`,
    onClick: () => { if (TN.addPoint(m, sd, d)) { buzz(d > 0 ? 'tap' : 'undo'); save(); } } }, `${d > 0 ? '+' : '−'}${Math.abs(d)}`);
  const minus = all.filter((d) => d < 0);
  if (minus.length < 2) return h('div', { class: 'tn-pts', style: { '--v': v.hex, '--vi': v.ink } }, all.map((d) => b1(d)));
  return h('div', { class: 'tn-pts stack', style: { '--v': v.hex, '--vi': v.ink } },
    h('div', { class: 'tn-prow' }, all.filter((d) => d > 0).map((d) => b1(d))),
    h('div', { class: 'tn-mrow' }, minus.map((d) => b1(d, 'mini'))));
}
const refTag = (t, m) => (m.ref ? h('span', { class: 'tn-ref', style: { '--ref': vest(t, m.ref).hex } }, icon('whistle', 22), h('span', { class: 'lbl' }, 'Arbitre'), shirtIcon(vest(t, m.ref).id), h('b', null, nameOf(t, m.ref))) : h('span', { class: 'tn-ref none' }, 'Sans arbitre'));
const courtLab = (t, m) => `${courtsOf(t).length > 1 ? `Terrain ${m.court + 1} · ` : ''}${matchTitle(t, m)}`;

/** Chrono commun : une carte de score par terrain (sans chrono, il est dans le bandeau). */
function courtCard(ctx, t, m) {
  const save = () => { render(); persist(ctx, t); };
  if (!m.a || !m.b) return h('div', { class: 'tn-board idle' }, h('div', { class: 'tn-wait' }, h('b', null, courtLab(t, m)), fromText(t, m)));
  if (m.done) return h('div', { class: 'tn-board tn-cc done', style: { '--ref': '#c9ccd6' } }, h('div', { class: 'tn-top' }, h('span', { class: 'tn-title' }, courtLab(t, m)), poolChip(t, m.pool)),
    h('div', { class: 'tn-wait' }, icon('check', 28), h('b', null, `${nameOf(t, m.a)} ${m.sa} – ${m.sb} ${nameOf(t, m.b)}`), h('span', { class: 'muted' }, 'Match validé : les autres terrains finissent.')));
  return h('div', { class: 'tn-board tn-cc', style: { '--ref': m.ref ? vest(t, m.ref).hex : '#3a3f55' } },
    h('div', { class: 'tn-top' }, h('span', { class: 'tn-title' }, courtLab(t, m)), poolChip(t, m.pool), refTag(t, m)),
    h('div', { class: 'tn-mid two' }, teamBox(t, m, 'a'), teamBox(t, m, 'b')),
    h('div', { class: 'tn-row two' }, ptsBox(t, m, 'a', save), ptsBox(t, m, 'b', save)),
    h('div', { class: 'tn-foot' },
      h('button', { type: 'button', class: 'tn-mini', 'aria-label': 'Annuler le dernier point', disabled: !(m.log || []).length, onClick: () => { if (TN.undoPoint(m)) save(); } }, icon('undo', 18), h('span', null, 'Annuler le point')),
      h('button', { type: 'button', class: 'tn-mini', onClick: () => matchMenu(ctx, t, m) }, icon('more', 18), h('span', null, 'Match'))));
}

/** Chrono par terrain : la table de marque complète de chaque terrain. */
function board(ctx, t, court) {
  const m = currentOf(t, court);
  if (!m) {
    const unknown = t.matches.find((x) => !x.done && x.court === court);
    return h('div', { class: 'tn-board idle' }, h('div', { class: 'tn-wait' }, icon('chrono', 30),
      h('div', null, unknown ? `${matchTitle(t, unknown)} : ${fromText(t, unknown)}` : t.matches.some((x) => !x.done) ? 'En attente : la suite se joue après les autres matchs.' : 'Plus de match sur ce terrain.')));
  }
  const key = `${t.id}:${court}`;
  const lv = t.live?.[court]?.matchId === m.id ? t.live[court] : null;
  const total = TN.matchMinutes(t, m) * 60000;
  const running = TN.liveRunning(lv), elapsed = TN.liveElapsed(lv), over = elapsed >= total;
  const save = () => { render(); persist(ctx, t); };
  const goBtn = h('button', { type: 'button', class: `tn-go ${running ? 'run' : ''}`, disabled: over,
    onClick: () => { t.live ||= {}; t.live[court] = running ? TN.livePause(lv) : TN.liveStart(lv, m.id); t.startedAt ??= Date.now(); buzz('change'); save(); } },
  icon(running ? 'pause' : 'play', 24), h('span', null, over ? 'Temps écoulé' : running ? 'Pause' : elapsed > 0 ? 'Reprendre' : 'Démarrer'));
  const validate = h('button', { type: 'button', class: `tn-validate ${over ? 'hot' : ''}`, onClick: async () => {
    if (!over && !(await confirmDialog('Le temps n\'est pas écoulé. Valider quand même ce match ?', 'Valider', { danger: false }))) return;
    m.done = true; m.doneAt = Date.now(); if (t.live) delete t.live[court];
    TN.resolveFinals(t); save();
    if (t.matches.every((x) => x.done)) toast('Tournoi terminé.');
  } }, icon('check', 20), h('span', null, 'Valider le match'));
  const nx = pending(t, court)[1];
  return h('div', { class: 'tn-board', 'data-st': over ? 'over' : running ? 'run' : 'idle', style: { '--ref': m.ref ? vest(t, m.ref).hex : '#3a3f55' } },
    h('div', { class: 'tn-top' }, h('span', { class: 'tn-title' }, courtLab(t, m)), poolChip(t, m.pool), refTag(t, m)),
    h('div', { class: 'tn-mid' }, teamBox(t, m, 'a'),
      h('div', { class: 'tn-clock' },
        h('div', { class: 'clk', 'data-clk': key }, clockText(total - Math.min(elapsed, total), false)),
        h('div', { class: 'phase', 'data-phase': key }, phaseLabel(t, elapsed)),
        t.change?.on ? h('div', { class: 'chg', 'data-chg': key }) : null),
      teamBox(t, m, 'b')),
    h('div', { class: 'tn-row' }, ptsBox(t, m, 'a', save), goBtn, ptsBox(t, m, 'b', save)),
    h('div', { class: 'tn-foot' },
      h('button', { type: 'button', class: 'tn-mini', 'aria-label': 'Annuler le dernier point', disabled: !(m.log || []).length, onClick: () => { if (TN.undoPoint(m)) save(); } }, icon('undo', 18), h('span', null, 'Annuler le dernier point')),
      h('button', { type: 'button', class: 'tn-mini', 'aria-label': 'Chrono à zéro', disabled: !elapsed, onClick: () => { if (t.live) delete t.live[court]; save(); } }, icon('reset', 18), h('span', null, 'Zéro')),
      h('span', { class: 'tn-next' }, nx ? ['Ensuite : ', dot(vest(t, nx.a).hex), nameOf(t, nx.a), ' – ', dot(vest(t, nx.b).hex), nameOf(t, nx.b), nx.ref ? [' · ', refPill(t, nx.ref, 'sm')] : ''] : ''),
      validate));
}

/** Sans table de marque : une carte par terrain de la ronde, toucher = noter le résultat. */
function scoreCard(ctx, t, m) {
  const known = m.a && m.b;
  return h('button', { type: 'button', class: `rscard big ${m.done ? 'done' : 'next'}`, 'data-mid': m.id, onClick: () => (known ? resultDialog(ctx, t, m) : toast('Ce match sera complété dès que possible.')) },
    h('span', { class: 'rs-top' }, h('b', null, courtLab(t, m)), poolChip(t, m.pool), m.ref ? refPill(t, m.ref, 'sm') : null),
    known ? h('span', { class: 'rs-mid' }, h('span', { class: 'rs-side a' }, teamChip(t, m.a)), h('b', { class: `rs-score ${m.sim ? 'sim' : ''}` }, m.done ? `${m.sa} – ${m.sb}` : '–'), h('span', { class: 'rs-side b' }, teamChip(t, m.b)))
      : h('span', { class: 'rs-mid muted' }, fromText(t, m)),
    h('em', null, m.done ? 'Corriger' : 'Noter le résultat'));
}

/** Fin du tournoi : podium (par poule, ou classement général). */
function podium(t) {
  const fs = TN.finalStandings(t);
  const groups = TN.globalFinals(t) || !multi(t) ? [[null, fs]] : t.pools.map((p) => [p, fs.filter((x) => x.pool === p.id)]);
  return h('div', { class: `tn-board tn-podium ${fs.length > 6 ? 'many' : ''}` },
    h('div', { class: 'tn-ptitle' }, icon('trophy', 28), 'Tournoi terminé'),
    h('div', { class: `tn-places ${groups.length > 1 ? 'cols' : ''}` }, groups.map(([p, rows]) => h('div', { class: 'tn-placecol' }, p ? h('span', { class: `icchip side-${p.id}` }, p.name) : null,
      rows.map((x) => h('div', { class: `tn-place p${x.rank}`, style: { '--v': vest(t, x.id).hex } }, h('span', { class: 'rk' }, ordinal(x.rank)), h('span', { class: 'nm' }, nameOf(t, x.id)), h('span', { class: 'pt' }, `${x.pts} pts`)))))),
    h('div', { class: 'tn-pbtns' }, btn('Imprimer', { icon: 'print', onClick: () => printTournoi(t) })));
}

// ---------- Déroulé (par rondes) ----------

/** Toutes les rondes : heure prévue, matchs (terrain, poule, score, arbitre), équipes au repos ; la ronde en cours surlignée. */
function rundownNode(ctx, t, { compact = false, big = false } = {}) {
  const tm = timing(t);
  const slots = TN.roundsOf(t);
  const cur = tm.cur;
  const rows = [];
  const solo = compact && slots.every((s) => roundOf(t, s).length === 1); // un match par ronde : pas d'en-tête de ronde
  slots.forEach((s, i) => {
    const ms = roundOf(t, s);
    const done = ms.every((m) => m.done);
    if (solo) { const row = mrow(ctx, t, ms[0], s === cur, compact); row.dataset.slot = s; rows.push(row); return; }
    const rhead = h('div', { class: `tn-rhead ${s === cur ? 'cur' : done ? 'done' : ''}`, 'data-slot': s },
      h('b', null, `Ronde ${i + 1}`), tm.at[s] ? h('span', null, done ? `jouée ${hhmm(tm.at[s])}` : s === cur ? 'en cours' : `vers ${hhmm(tm.at[s])}`) : null);
    const rest = big ? resting(t, s) : [];
    const restNode = rest.length ? h('div', { class: 'tn-rest' }, 'Au repos : ', rest.map((x) => teamChip(t, x.id))) : null;
    // 3.6 : onglet Déroulé — une carte par ronde, les équipes dans la couleur de leur chasuble
    if (big) rows.push(h('section', { class: `tn-rcard ${s === cur ? 'cur' : done ? 'done' : ''}`, 'data-slot': s }, rhead, ms.map((m) => mrow(ctx, t, m, s === cur, compact)), restNode));
    else { rows.push(rhead); for (const m of ms) rows.push(mrow(ctx, t, m, s === cur, compact)); }
  });
  const head = big ? h('div', { class: 'tn-drhead' }, h('b', null, `${slots.length} rondes · ${t.matches.length} matchs`),
    tm.end ? h('span', null, `fin prévue vers ${hhmm(tm.end)}${tm.delay ? ` · ${tm.delay > 0 ? `retard ${tm.delay} min` : `avance ${-tm.delay} min`}` : ''}`) : h('span', null, 'tout est joué')) : null;
  const list = h('div', { class: `tn-list scroll ${compact ? '' : 'big'}`, 'data-keep': `tlist-${t.id}-${compact ? 'c' : 'b'}` }, head, rows);
  return scrollToCur(list, `${t.id}${compact}`, cur);
}
/** Une ligne de match : terrain, poule, équipes, score, arbitre ; toucher = résultat ou menu. */
function mrow(ctx, t, m, isCur, compact = false) {
  const known = m.a && m.b;
  const shown = m.done || m.sa || m.sb;
  const row = h('div', { class: `mrow ${m.done ? 'done' : ''} ${isCur && !m.done ? 'cur' : ''} ${compact && multi(t) && m.pool ? `pool side-${m.pool}` : ''}`, 'data-mid': m.id, role: 'button', tabindex: 0, onClick: () => (known ? (t.board === 'suivi' || m.done ? resultDialog(ctx, t, m) : matchMenu(ctx, t, m, row)) : toast('Ce match sera complété dès que possible.')) },
    h('span', { class: 'mn', title: matchTitle(t, m) }, shortLab(t, m)),
    courtsOf(t).length > 1 ? h('span', { class: 'mc' }, `T${m.court + 1}`) : null, compact ? null : poolChip(t, m.pool),
    known ? [h('span', { class: 'mt a', title: nameOf(t, m.a), style: { '--v': vest(t, m.a).hex, '--vi': vest(t, m.a).ink } }, h('span', null, tinyName(t, m.a)), dot(vest(t, m.a).hex)),
      h('span', { class: `mv ${m.sim ? 'sim' : ''}` }, shown ? `${m.sa}–${m.sb}` : '–'),
      h('span', { class: 'mt b', title: nameOf(t, m.b), style: { '--v': vest(t, m.b).hex, '--vi': vest(t, m.b).ink } }, dot(vest(t, m.b).hex), h('span', null, tinyName(t, m.b)))]
      : h('span', { class: 'mt muted' }, `${matchTitle(t, m)} : ${fromText(t, m)}`),
    h('span', { class: 'mr' }, m.ref ? refPill(t, m.ref) : known ? '—' : ''));
  return row;
}
/** La ronde en cours remonte en haut de la liste quand elle change. */
function scrollToCur(list, key, slot) {
  if (slot != null && K.lastCur[key] !== slot) {
    K.lastCur[key] = slot;
    requestAnimationFrame(() => { const el = list.querySelector(`[data-slot="${slot}"]`); if (el) list.scrollTop = Math.max(0, el.offsetTop - 8); });
  }
  return list;
}

// ---------- Qui joue où (lisible de loin) ----------

function quiNode(t) {
  const slots = TN.roundsOf(t), cur = TN.currentSlot(t);
  if (cur == null) return h('div', { class: 'scroll grow listpad' }, h('div', { class: 'empty' }, h('h2', null, 'Tous les matchs sont joués.')));
  const next = slots[slots.indexOf(cur) + 1];
  const tm = timing(t);
  const lv = t.clock === 'common' ? commonLv(t) : null;
  const block2 = (s, now) => h('section', { class: `tn-quicol ${now ? 'now' : ''}` },
    h('header', null, h('b', null, now ? `Maintenant · ronde ${slots.indexOf(s) + 1}` : `Ensuite · ronde ${slots.indexOf(s) + 1}`),
      now && t.clock === 'common' ? h('span', { class: 'clk', 'data-clk': `${t.id}:common` }, clockText(roundMs(t) - Math.min(TN.liveElapsed(lv), roundMs(t)), false)) : !now && tm.at[s] ? h('span', null, `vers ${hhmm(tm.at[s])}`) : null),
    roundOf(t, s).map((m) => h('div', { class: 'tn-quicourt' },
      h('div', { class: 'tn-quit' }, courtsOf(t).length > 1 ? `Terrain ${m.court + 1}` : matchTitle(t, m), poolChip(t, m.pool, '')),
      m.a ? h('div', { class: 'tn-quim' }, teamChip(t, m.a), h('span', { class: 'vs' }, 'contre'), teamChip(t, m.b)) : h('div', { class: 'tn-quim muted' }, fromText(t, m)),
      m.ref ? h('div', { class: 'tn-quiref' }, icon('whistle', 20), 'Arbitre : ', teamChip(t, m.ref)) : null)),
    (() => { const r = resting(t, s); return r.length ? h('div', { class: 'tn-rest' }, 'Au repos : ', r.map((x) => teamChip(t, x.id))) : null; })());
  return h('div', { class: 'tn-qui' }, block2(cur, true), next != null ? block2(next, false) : h('section', { class: 'tn-quicol' }, h('header', null, h('b', null, 'Dernière ronde'))));
}

// ---------- Classement ----------

function rankTable(t, rows) {
  const ps = t.matches.some((m) => m.pass); // 3.3 : passes réussies, pour information
  return h('table', { class: 'edit ranktab' }, h('thead', null, h('tr', null, ['#', 'Équipe', 'J', 'V', 'N', 'D', '+', '−', 'Diff', 'Pts', ps ? 'Passes' : null].filter(Boolean).map((x) => h('th', null, x)))),
    h('tbody', null, rows.map((x) => h('tr', { class: x.out ? 'off' : '' }, h('td', null, x.out ? '–' : x.rank), h('td', null, dot(vest(t, x.id).hex), nameOf(t, x.id), x.out ? h('small', { class: 'muted' }, ' (retirée)') : null),
      [x.played, x.w, x.d, x.l, x.pf, x.pa, x.diff > 0 ? `+${x.diff}` : x.diff].map((v) => h('td', null, v)), h('td', null, h('b', null, x.pts)),
      ps ? h('td', { class: 'muted' }, (({ pct }) => (pct == null ? '–' : `${pct} %`))(TN.teamPasses(t, x.id))) : null))));
}
function rankNode(t) {
  const fin = t.matches.filter((m) => m.phase !== 'poule');
  const pools = t.pools.map((p) => h('section', { class: `panel ${multi(t) ? `tn-rpool side-${p.id}` : ''}` }, h('h3', null, multi(t) ? p.name || `Poule ${p.id}` : 'Classement de la poule'), rankTable(t, TN.standings(t, { pool: p.id }))));
  const finals = fin.length ? h('section', { class: 'panel' }, h('h3', null, 'Phase finale'), fin.sort((a, b) => a.slot - b.slot).map((m) => h('div', { class: 'listrow' },
    h('b', { style: { minWidth: '150px' } }, matchTitle(t, m)), poolChip(t, m.pool),
    m.a ? h('span', { class: 'grow' }, teamChip(t, m.a), m.done ? h('b', { class: m.sim ? 'sim' : '' }, ` ${m.sa} – ${m.sb} `) : ' contre ', teamChip(t, m.b)) : h('span', { class: 'grow muted' }, fromText(t, m))))) : null;
  const overall = TN.globalFinals(t) ? h('section', { class: 'panel' }, h('h3', null, 'Classement général'), rankTable(t, TN.finalStandings(t))) : null;
  return h('div', { class: 'tn-ranks' }, overall, pools, finals, h('p', { class: 'muted small' }, 'Égalité : points de tournoi, puis différence, points marqués, résultat entre les équipes. En phase finale, une égalité donne la victoire à l\'équipe la mieux classée en poule.', t.matches.some((m) => m.pass) ? ' Passes réussies : pour information, sans effet sur le classement.' : '', t.matches.some((m) => m.sim) ? ' Scores en gris italique : simulés (⋮ › Effacer les scores simulés).' : ''));
}

// ---------- Correction (après la séance, ou en cours) ----------

const CK = { pool: 'all', team: '' };
function correctNode(ctx, t) {
  const save = () => { TN.resolveFinals(t); persist(ctx, t); render(); };
  let list = t.matches.slice().sort((a, b) => a.slot - b.slot || a.court - b.court);
  if (CK.pool !== 'all') list = list.filter((m) => m.pool === CK.pool);
  if (CK.team) list = list.filter((m) => [m.a, m.b, m.ref].includes(CK.team));
  const num = (m, k) => h('input', { type: 'number', inputmode: 'numeric', min: 0, value: m[k], class: 'tn-cnum', 'aria-label': 'Score', disabled: !m.a || !m.b,
    onChange: (e) => { m[k] = Math.max(0, parseInt(e.target.value, 10) || 0); m.log = []; delete m.sim; if (!m.done) { m.done = true; m.doneAt = Date.now(); } save(); } });
  const refSel = (m) => h('select', { 'aria-label': 'Arbitre', onChange: (e) => { m.ref = e.target.value || null; save(); } }, h('option', { value: '' }, '—'),
    t.teams.filter((x) => !x.out && x.id !== m.a && x.id !== m.b).map((x) => h('option', { value: x.id, selected: x.id === m.ref }, x.name)));
  const slots = TN.roundsOf(t);
  const filters = h('div', { class: 'row wrap', style: { gap: '8px', marginBottom: '10px' } },
    multi(t) ? seg([['all', 'Toutes les poules'], ...t.pools.map((p) => [p.id, p.name || `Poule ${p.id}`])], CK.pool, (k) => { CK.pool = k; render(); }, 'wrap') : null,
    h('select', { 'aria-label': 'Équipe', onChange: (e) => { CK.team = e.target.value; render(); } }, h('option', { value: '' }, 'Toutes les équipes'), t.teams.map((x) => h('option', { value: x.id, selected: CK.team === x.id }, x.name))),
    h('span', { class: 'grow' }),
    btn('Ajuster la suite…', { icon: 'reset', onClick: () => adjustDialog(ctx, t) }), btn('Réglages…', { onClick: () => liveSettings(ctx, t) }));
  const table = h('div', { style: { overflowX: 'auto' } }, h('table', { class: 'edit tn-corr' },
    h('thead', null, h('tr', null, ['Ronde', 'N°', multi(t) ? 'Poule' : null, 'Équipe', 'Score', '', 'Équipe', 'Arbitre', 'Joué'].filter((x) => x !== null).map((x) => h('th', null, x)))),
    h('tbody', null, list.map((m) => h('tr', { class: `${m.done ? '' : 'todo'} ${m.sim ? 'sim' : ''}` },
      h('td', null, String(slots.indexOf(m.slot) + 1)), h('td', null, shortLab(t, m)), multi(t) ? h('td', null, poolChip(t, m.pool) || '—') : null,
      h('td', { class: 'r' }, m.a ? teamChip(t, m.a) : h('span', { class: 'muted' }, fromText(t, m))), h('td', null, num(m, 'sa')), h('td', null, num(m, 'sb')),
      h('td', null, m.b ? teamChip(t, m.b) : ''), h('td', null, m.a ? refSel(m) : ''),
      h('td', null, h('input', { type: 'checkbox', class: 'bigchk', checked: m.done, disabled: !m.a || !m.b, 'aria-label': 'Match joué', onChange: (e) => { m.done = e.target.checked; if (m.done) m.doneAt = Date.now(); else { m.sa = 0; m.sb = 0; } save(); } })))))));
  const teamsBox = h('details', { class: 'panel' }, h('summary', null, 'Noms et couleurs des équipes'),
    h('div', { class: 'tn-teamgrid' }, t.teams.map((x) => h('div', { class: `listrow ${x.out ? 'off' : ''}` },
      h('button', { type: 'button', class: 'vestbtn', 'aria-label': `Couleur de ${x.name}`, style: { background: vestOf(x.color).hex }, onClick: (e) => popMenu(e.currentTarget, VEST_COLORS.map((c) => ({ label: c.label, active: c.id === x.color, onClick: () => { x.color = c.id; if (x.auto) TN.colorNames(t.teams); save(); } }))) }),
      h('input', { type: 'text', value: x.name, style: { flex: 1, minWidth: 0 }, 'aria-label': `Nom de ${x.name}`, onChange: (e) => { x.name = e.target.value.trim() || x.name; x.auto = false; save(); } }),
      poolChip(t, x.pool), x.out ? h('small', { class: 'muted' }, 'retirée') : null))));
  return h('div', null, h('p', { class: 'muted small', style: { margin: '0 0 8px' } }, 'Tout se corrige ici, même après la séance : le classement se recalcule tout seul. Toucher une case de score la marque comme jouée.'),
    filters, table, teamsBox);
}

// ---------- Fenêtres ----------

/** Résultat d'une rencontre : deux grands compteurs, puis Valider (ou corriger un match déjà joué). */
function resultDialog(ctx, t, m) {
  let sa = m.sa || 0, sb = m.sb || 0;
  const body = h('div', { class: 'rs-dlg' });
  const side = (id, get, setv) => h('div', { class: 'rs-dside', style: { '--v': vest(t, id).hex } },
    h('div', { class: 'rs-dname' }, h('span', { class: 'vdot' }), nameOf(t, id)),
    h('div', { class: 'rs-dstep' },
      h('button', { type: 'button', class: 'tn-sbtn', 'aria-label': `−1 ${nameOf(t, id)}`, onClick: () => { setv(Math.max(0, get() - 1)); paint(); } }, '−'),
      h('b', null, String(get())),
      h('button', { type: 'button', class: 'tn-sbtn plus', 'aria-label': `+1 ${nameOf(t, id)}`, onClick: () => { setv(get() + 1); paint(); } }, '+')));
  const paint = () => body.replaceChildren(side(m.a, () => sa, (v) => { sa = v; }), h('span', { class: 'rs-dvs' }, '–'), side(m.b, () => sb, (v) => { sb = v; }));
  paint();
  const finish = () => { TN.resolveFinals(t); persist(ctx, t); render(); if (t.matches.every((x) => x.done)) toast('Tournoi terminé.'); };
  const dlg = openDialog({ title: `${courtLab(t, m)}${m.ref ? ` · arbitre : ${nameOf(t, m.ref)}` : ''}`, wide: true, body: [body,
    !m.done && m.phase === 'poule' ? h('div', { class: 'row', style: { justifyContent: 'center', marginTop: '8px' } },
      btn('Échanger avec un autre match…', { cls: 'small', onClick: () => { dlg.close(); swapDialog(ctx, t, m); } }), btn('Changer l\'arbitre…', { cls: 'small', onClick: () => { dlg.close(); refDialog(ctx, t, m); } })) : null],
  actions: [{ label: 'Annuler' },
    m.done ? { label: 'Remettre à jouer', onClick: () => { m.done = false; m.sa = 0; m.sb = 0; delete m.doneAt; finish(); } } : null,
    { label: m.done ? 'Corriger' : 'Valider le résultat', primary: true, onClick: () => { m.sa = sa; m.sb = sb; m.log = []; delete m.sim; if (!m.done) { m.done = true; m.doneAt = Date.now(); } finish(); } }].filter(Boolean) });
}
function matchMenu(ctx, t, m, anchor = null) {
  const items = [{ label: 'Noter ou corriger le résultat…', onClick: () => resultDialog(ctx, t, m) }];
  if (!m.done && m.phase === 'poule') items.push({ label: 'Échanger avec un autre match…', onClick: () => swapDialog(ctx, t, m) });
  if (!m.done) items.push({ label: 'Changer l\'arbitre…', onClick: () => refDialog(ctx, t, m) });
  if (anchor) popMenu(anchor, items); else resultDialog(ctx, t, m);
}
function balanceNote(t) {
  const b = TN.balance(t.teams.filter((x) => !x.out).map((x) => x.id), t.matches);
  return `Équilibre : jeu ${b.playSpread === 0 ? 'identique' : `écart ${b.playSpread}`}, arbitrages ${b.refSpread === 0 ? 'identiques' : `écart ${b.refSpread}`}.`;
}
function swapDialog(ctx, t, m) {
  const others = t.matches.filter((x) => !x.done && x.a && x.b && x.id !== m.id && x.phase === 'poule').sort((a, b) => a.slot - b.slot);
  const dlg = openDialog({ title: 'Échanger avec quel match ?', body: [h('p', { class: 'muted small', style: { margin: 0 } }, `${nameOf(t, m.a)} – ${nameOf(t, m.b)} change de place avec :`), ...others.map((x) => btn(`${nameOf(t, x.a)} – ${nameOf(t, x.b)}`, { cls: 'bigbtn', onClick: () => {
    const keep = (o) => ({ slot: o.slot, court: o.court });
    const A = keep(m), B = keep(x); Object.assign(m, B); Object.assign(x, A);
    for (const c of Object.keys(t.live || {})) if ([m.id, x.id].includes(t.live[c]?.matchId)) delete t.live[c];
    dlg.close(); render(); persist(ctx, t); toast(balanceNote(t), { ms: 7000 });
  } }))], actions: [{ label: 'Annuler' }] });
}
function refDialog(ctx, t, m) {
  const busy = new Set([m.a, m.b, ...t.matches.filter((x) => x.slot === m.slot && x.id !== m.id).flatMap((x) => [x.a, x.b, x.ref])]);
  const count = (id) => t.matches.filter((x) => x.ref === id).length;
  const cands = t.teams.filter((x) => !x.out && !busy.has(x.id));
  const dlg = openDialog({ title: 'Changer l\'arbitre', body: [h('div', { class: 'row wrap' }, cands.length ? cands.map((x) => btn(`${x.name} (${count(x.id)} arb.)`, { cls: `bigbtn ${x.id === m.ref ? 'primary' : ''}`, onClick: () => { m.ref = x.id; dlg.close(); render(); persist(ctx, t); toast(balanceNote(t), { ms: 7000 }); } })) : [h('p', { class: 'muted' }, 'Aucune équipe disponible pendant ce match.')]), m.ref ? btn('Aucun arbitre', { cls: 'small', onClick: () => { m.ref = null; dlg.close(); render(); persist(ctx, t); } }) : null], actions: [{ label: 'Annuler' }] });
}
function renameDialog(ctx, t) {
  let name = t.name;
  openDialog({ title: 'Nom du tournoi', body: h('input', { type: 'text', value: t.name, onInput: (e) => { name = e.target.value; } }), actions: [{ label: 'Annuler' }, { label: 'Enregistrer', primary: true, onClick: () => { t.name = name.trim() || t.name; render(); persist(ctx, t); } }] });
}

/** Ajuster la suite : équipe en plus ou en moins, temps qu'il reste, terrains. Les matchs joués (et commencés) ne bougent pas. */
function adjustDialog(ctx, t) {
  const st = { courts: t.courts, minutes: '', remove: new Set(), add: [] };
  const body = h('div', { class: 'dlg-body setbody' });
  const paint = () => body.replaceChildren(
    optRow('Terrains', seg([[1, '1'], [2, '2'], [3, '3']], st.courts, (k) => { st.courts = k; paint(); })),
    optRow('Il me reste', h('input', { type: 'number', inputmode: 'numeric', min: 1, value: st.minutes, placeholder: 'min', style: { width: '96px' }, 'aria-label': 'Minutes restantes', onChange: (e) => { st.minutes = e.target.value; } }), h('small', { class: 'muted' }, 'garde les matchs qui équilibrent le mieux')),
    h('div', { class: 'field' }, 'Retirer des équipes (leurs matchs à jouer disparaissent, les résultats restent)',
      h('div', { class: 'kvpick' }, t.teams.filter((x) => !x.out).map((x) => h('button', { type: 'button', class: `kvchip ${st.remove.has(x.id) ? 'on' : ''}`, onClick: () => { if (st.remove.has(x.id)) st.remove.delete(x.id); else st.remove.add(x.id); paint(); } }, dot(vest(t, x.id).hex), x.name)))),
    h('div', { class: 'field' }, 'Ajouter une équipe (en retard)',
      h('div', { class: 'row wrap', style: { gap: '6px' } }, st.add.map((x, i) => h('span', { class: 'kvchip on' }, dot(vestOf(x.color).hex), x.name, poolChip(t, x.pool), h('button', { type: 'button', class: 'linkbtn', 'aria-label': 'Retirer', onClick: () => { st.add.splice(i, 1); paint(); } }, '✕'))),
        ...t.pools.map((p) => btn(`+ équipe${multi(t) ? ` (${p.name || p.id})` : ''}`, { cls: 'small', onClick: () => { const [x] = defaultTeams(1, p.id, [...t.teams, ...st.add]); st.add.push(x); TN.colorNames([...t.teams.filter((y) => y.auto), ...st.add]); paint(); } })))));
  paint();
  openDialog({ title: 'Ajuster la suite du tournoi', wide: true, body: [body, h('p', { class: 'muted small' }, 'Les matchs déjà joués et ceux en cours restent à leur place. Le reste est refait : chacun joue et arbitre autant que possible.')],
    actions: [{ label: 'Annuler' }, { label: 'Appliquer', primary: true, onClick: () => {
      const res = TN.adjust(t, { remove: [...st.remove], add: st.add, courts: st.courts !== t.courts ? st.courts : null, minutes: parseInt(st.minutes, 10) > 0 ? parseInt(st.minutes, 10) : null });
      persist(ctx, t); render();
      toast(`Suite refaite : ${res.planned} matchs à jouer${res.dropped ? `, ${res.dropped} retirés pour tenir dans le temps` : ''}${res.finalsDropped ? ', sans phase finale' : ''}.`, { ms: 7000 });
    } }] });
}

/** Réglages modifiés en cours : durée, mi-temps, changement, chrono, table de marque, points (sponsor pour un interclasse). */
function liveSettings(ctx, t) {
  const ic = ctx.kind === 'ic';
  settingsDialog({ title: ic ? 'Réglages de l\'interclasse' : 'Réglages du tournoi', value: { halves: t.halves || 1, halfMin: t.halfMin, changeover: t.changeover || 2, board: t.board || 'table', clock: t.clock || 'common', pts: { ...t.pts }, change: !!t.change?.on, passes: !!t.passes, simBtn: !!t.simBtn, sponsor: ic ? ctx.rec.ic.sponsorPts ?? 1 : 0 },
    edit: (S, repaint) => { const set = (k) => (v) => { S[k] = v; repaint(); };
      return [block('Matchs', [
        optRow('Mi-temps', seg([[1, 'Une'], [2, 'Deux']], S.halves, set('halves'))),
        optRow(S.halves === 2 ? 'Durée d’une mi-temps' : 'Durée du match', kStepper('Durée', S.halfMin, set('halfMin'), { min: 1, max: 30, unit: ' min' })),
        optRow('Changement entre matchs', seg([[1, '1 min'], [2, '2 min'], [3, '3 min']], S.changeover, set('changeover'))),
        optRow('Chrono', seg([['common', 'Commun à tous les terrains'], ['court', 'Un par terrain']], S.clock, set('clock'), 'wrap')),
        optRow('Table de marque', seg([['table', 'Sur la tablette'], ['suivi', 'Sans (résultats seulement)']], S.board, set('board'), 'wrap')),
        checkRow('Indicateur « Changement : » sur le chrono', S.change, (v) => { S.change = v; }),
        S.board !== 'suivi' ? checkRow('Compter les passes réussies / ratées (sans effet sur le classement)', S.passes, (v) => { S.passes = v; repaint(); }) : null,
        checkRow('Boutons « Simuler la ronde » et « Tout simuler » dans la barre (essai avant la séance)', S.simBtn, (v) => { S.simBtn = v; repaint(); }),
      ]), block('Points', [h('div', { class: 'row wrap' }, [['w', 'Victoire'], ['d', 'Nul'], ['l', 'Défaite']].map(([k, l]) => h('span', { class: 'row', style: { gap: '4px' } }, h('b', null, l),
        kStepper(`Points ${l}`, S.pts[k], (v) => { S.pts[k] = v; repaint(); }, { min: 0, max: 10 })))),
      ic ? optRow('Bonus sponsor', kStepper('Bonus sponsor', S.sponsor, set('sponsor'), { min: 0, max: 10, unit: ' pt' })) : null,
      h('p', { class: 'muted small' }, 'Les matchs déjà joués et le chrono en cours sont gardés. Équipes, terrains et temps restant : ⋮ › Ajuster la suite.')])]; },
    onSave: (S) => {
      if (S.clock !== t.clock) t.live = {};
      Object.assign(t, { halves: S.halves, halfMin: S.halfMin, changeover: S.changeover, board: S.board, clock: S.clock, pts: { ...S.pts }, change: { ...(t.change || {}), on: S.change }, passes: S.passes, simBtn: S.simBtn });
      for (const p of t.pools) delete p.halfMin;
      if (ic) IC.applySettings(ctx.rec, { ...IC.settingsOfRec(ctx.rec), halfMin: S.halfMin, board: S.board, clock: S.clock, w: S.pts.w, d: S.pts.d, l: S.pts.l, sponsor: S.sponsor });
      persist(ctx, t); toast('Réglages appliqués.');
    } });
}

// ---------- 3.3 · Vidéoprojecteur (ordinateur seulement) ----------

/** Seulement sur un ordinateur (souris, grand écran) : jamais proposé sur la tablette ni le téléphone. */
const projOk = () => matchMedia('(pointer: fine)').matches && innerWidth >= 1024;
function projItem(r, t) {
  if (!projOk()) return null;
  return { label: 'Vidéoprojecteur : ouvrir l\'affichage (Qui joue où, classement)', onClick: () => {
    const { tab: _t, from: _f, ...p } = r;
    window.open(`${location.pathname}?proj=${encodeURIComponent(JSON.stringify({ ...p, name: 'tournoi', proj: 1 }))}`, `peps-proj-${t.id}`, 'popup,width=1280,height=720');
    toast('Glissez la nouvelle fenêtre sur l\'écran du vidéoprojecteur, puis plein écran (F11). Elle suit ce qui est saisi sur cet ordinateur.', { ms: 9000 });
  } };
}
/** Fenêtre du vidéoprojecteur : aucun bouton ; Qui joue où (avec le chrono) et le classement, mis à jour tout seuls. */
function projView(r, ctx, t) {
  K.active = t; K.ctx = ctx;
  heartbeat(tick, 500); keepAwake();
  const ic = r.scope === 'ic';
  const played = t.matches.filter((m) => m.done).length;
  return h('div', { class: `projscreen ${ic ? 'interclasses' : ''}` },
    h('header', { class: 'projhead' }, h('h1', null, ic ? ctx.rec.ic.name : t.name), h('span', null, `${played} / ${t.matches.length} matchs joués`)),
    h('div', { class: 'projgrid' }, h('section', { class: 'projqui' }, quiNode(t)),
      h('section', { class: 'projrank' }, ic ? icRankNode(ctx.rec, () => {}) : rankNode(t))));
}

// ---------- Impression ----------

function printTournoi(t) {
  const fs = TN.finalStandings(t);
  printNode(h('div', null, h('h1', null, t.name), h('div', { class: 'sub' }, `${fmtDate(t.date)} · ${TN.SPORTS[t.sport]?.label} · ${t.courts} terrain(s)`),
    ...t.pools.map((p) => h('div', null, h('h2', null, multi(t) ? `Classement · ${p.name || p.id}` : 'Classement'), rankTable(t, TN.globalFinals(t) ? TN.standings(t, { pool: p.id }) : fs.filter((x) => x.pool === p.id)))),
    TN.globalFinals(t) ? [h('h2', null, 'Classement général'), rankTable(t, fs)] : null,
    h('h2', null, 'Matchs'), orderTable(t)), { landscape: false });
}
function orderTable(t) {
  const slots = TN.roundsOf(t);
  return h('table', { class: 'edit' }, h('thead', null, h('tr', null, ['Ronde', 'N°', 'Terrain', 'Match', 'Arbitre', 'Score'].map((x) => h('th', null, x)))),
    h('tbody', null, t.matches.slice().sort((a, b) => a.slot - b.slot || a.court - b.court).map((m) => h('tr', { class: m.pool ? `side-${m.pool}` : '' },
      h('td', null, String(slots.indexOf(m.slot) + 1)), h('td', null, shortLab(t, m)), h('td', null, String(m.court + 1)),
      h('td', { class: 'l' }, m.a ? `${nameOf(t, m.a)} contre ${nameOf(t, m.b)}${multi(t) && m.pool ? ` (${TN.poolName(t, m.pool)})` : ''}` : `${matchTitle(t, m)} : ${fromText(t, m)}`),
      h('td', null, m.ref ? nameOf(t, m.ref) : '–'), h('td', { class: 'blank' }, m.done ? `${m.sa} – ${m.sb}` : '')))));
}
/** Feuille A4 à donner aux élèves : ordre des matchs, terrains et arbitres (une page). */
function printOrder(t, title) {
  printNode(h('div', { class: 'icprint' }, h('h1', null, title),
    h('div', { class: 'sub' }, `${fmtDate(t.date)} · ${t.courts} terrain(s) · matchs de ${TN.matchMinutes(t)} min${multi(t) ? ` · ${t.pools.map((p) => p.name || p.id).join(', ')}` : ''}`),
    orderTable(t), h('p', { class: 'icprintfoot' }, 'L\'équipe qui arbitre se présente au bord du terrain dès la fin du match précédent.')));
}

// ---------- Battement : chronos ----------

function tick() {
  const t = K.active;
  if (!t || !app.route.tid || app.route.name !== 'tournoi') return;
  let rerender = false;
  const upd = (key, el, total, lv, matchKey) => {
    const clks = document.querySelectorAll(`[data-clk="${key}"]`);
    if (TN.liveRunning(lv) && el >= total) { const k = key.split(':')[1]; t.live[k] = { matchId: matchKey, base: total, since: null }; K.ctx.save(t); buzz('end'); rerender = true; return; }
    for (const c of clks) { setText(c, clockText(total - Math.min(el, total), false)); const b = c.closest('[data-st]'); const st = el >= total ? 'over' : TN.liveRunning(lv) ? 'run' : 'idle'; if (b && b.dataset.st !== st) b.dataset.st = st; }
    setText(document.querySelector(`[data-phase="${key}"]`), phaseLabel(t, el));
    const chg = document.querySelector(`[data-chg="${key}"]`);
    if (chg) {
      const cs = TN.changeState(t, el);
      const text = cs ? `Changement : ${clockText(total - cs.at, false)}` : '';
      if (chg.textContent !== text) chg.textContent = text;
      chg.classList.toggle('now', !!cs?.now);
      const sig = `${matchKey}:${cs?.at}`;
      if (cs?.now && TN.liveRunning(lv) && K.chgSig[key] !== sig) { K.chgSig[key] = sig; buzz('change'); }
    }
  };
  if (t.clock === 'common') {
    const cur = TN.currentSlot(t);
    if (cur != null) { const lv = commonLv(t); upd(`${t.id}:common`, TN.liveElapsed(lv), roundMs(t), lv, TN.roundKey(cur)); }
  } else for (const court of courtsOf(t)) {
    const m = currentOf(t, court);
    if (!m) continue;
    const lv = t.live?.[court]?.matchId === m.id ? t.live[court] : null;
    upd(`${t.id}:${court}`, TN.liveElapsed(lv), TN.matchMinutes(t, m) * 60000, lv, m.id);
  }
  if (rerender) render();
}

export { balanceNote };

// ---------- Préréglage (Réglages › Préréglages) : réglages de départ d'un nouveau tournoi ----------
function tournoiEdit(S, repaint) {
  S.pts ??= { w: 3, d: 2, l: 1 };
  const set = (k) => (v) => { S[k] = v; repaint(); };
  return [block('L\'essentiel', [
    optRow('Terrains', seg([[1, '1'], [2, '2'], [3, '3']], S.courts || 1, set('courts'))),
    optRow('Contre la même équipe', kStepper('Rencontres contre la même équipe', S.meet || 1, set('meet'), { min: 1, max: TN.MAX_MEET, text: `${S.meet || 1} fois max` })),
    optRow(S.halves === 2 ? 'Durée d\'une mi-temps' : 'Durée d\'un match', kStepper('Durée', S.halfMin, set('halfMin'), { min: 1, max: 30, unit: ' min' })),
    optRow('Phase finale', seg([['none', 'Sans'], ['final', 'Finale'], ['both', '+ petite finale'], ['cross', 'Demi-finales'], ['place', 'Classement']], S.finals || 'none', set('finals'), 'wrap')),
  ]), block('Plus de réglages', [
    optRow('Mi-temps', seg([[1, 'Une'], [2, 'Deux']], S.halves || 1, set('halves'))),
    optRow('Changement entre matchs', seg([[1, '1 min'], [2, '2 min'], [3, '3 min']], S.changeover || 2, set('changeover'))),
    optRow('Enchaîner deux matchs', seg([['avoid', 'Éviter'], ['ok', 'Autorisé']], S.rest || 'avoid', set('rest'))),
    optRow('Chrono', seg([['common', 'Commun'], ['court', 'Un par terrain']], S.clock || 'common', set('clock'))),
    optRow('Table de marque', seg([['table', 'Sur la tablette'], ['suivi', 'Sans']], S.board || 'table', set('board'))),
    optRow('Arbitrage', seg([['team', 'Une équipe libre'], ['none', 'Sans arbitre']], S.refs || 'team', set('refs'))),
    optRow('Points : victoire / nul / défaite', h('div', { class: 'row wrap' }, [['w', 'V'], ['d', 'N'], ['l', 'D']].map(([k, l]) => h('span', { class: 'row', style: { gap: '4px' } }, h('b', null, l),
      kStepper(`Points ${l}`, S.pts[k], (v) => { S.pts[k] = v; repaint(); }, { min: 0, max: 10 }))))),
    h('p', { class: 'muted small' }, 'Le sport se choisit d\'après le nom de l\'activité. Un nouveau tournoi reprend d\'abord les réglages du dernier tournoi de l\'activité.'),
  ], { more: true })];
}
registerPreset('tournoi', { def: () => { const { sport: _s, ...p } = JSON.parse(JSON.stringify(TN.DEFAULT_SETTINGS)); return p; }, edit: tournoiEdit,
  summary: (p) => `${p.halves === 2 ? `2 × ${p.halfMin}` : p.halfMin} min · ${p.courts || 1} terrain(s) · ${(p.meet || (p.format === 'double' ? 2 : 1)) > 1 ? `${p.meet || 2} rencontres max` : 'une rencontre'} · ${p.clock === 'court' ? 'un chrono par terrain' : 'chrono commun'} · ${p.board === 'suivi' ? 'sans table de marque' : 'table de marque'} · V ${p.pts?.w ?? 3} / N ${p.pts?.d ?? 2} / D ${p.pts?.l ?? 1}` });
