// 3.2 — Montante-descendante (MD) : logique sans DOM, testée en Node.
// Chaque terrain a 2 joueurs (ou duos, équipes) et au moins 1 arbitre. Après la ronde :
//  - le gagnant monte d'un terrain, le perdant descend ; l'arbitre reste et joue la ronde suivante ;
//  - des deux arrivants, l'un joue, l'autre arbitre (réglage : « monter et jouer » ou « descendre et jouer ») ;
//  - terrain 1 : « si je gagne au 1, j'arbitre au 1 » ; dernier terrain : le perdant reste ;
//  - un terrain à 4 a 2 arbitres, qui jouent l'un contre l'autre à la ronde suivante.
// Reste 1 : le dernier terrain a 4 ; reste 2 : le dernier et le premier ont 4. Pas de match nul.
import { uid } from '../util.js';

export const MODES = { solo: 'Individuel', duo: 'Par duo', team: 'Par équipe' };
export const MD_SPORTS = {
  tt: { label: 'Tennis de table', short: 'TT', mode: 'solo', court: 'Table', min: 3 },
  bad: { label: 'Badminton', short: 'Bad', mode: 'solo', court: 'Terrain', min: 4 },
  lutte: { label: 'Lutte', short: 'Lutte', mode: 'solo', court: 'Tapis', min: 2 },
  boxe: { label: 'Boxe', short: 'Boxe', mode: 'solo', court: 'Ring', min: 2 },
  ttd: { label: 'Tennis de table en double', short: 'TT double', mode: 'duo', court: 'Table', min: 3 },
  badd: { label: 'Badminton en double', short: 'Bad double', mode: 'duo', court: 'Terrain', min: 4 },
  basket: { label: 'Basket 3 contre 3', short: 'Basket 3c3', mode: 'team', court: 'Terrain', min: 5 },
  ulti: { label: 'Ultimate', short: 'Ultimate', mode: 'team', court: 'Terrain', min: 5 },
  autre: { label: 'Autre', short: 'Autre', mode: null, court: 'Terrain', min: 3 },
};
export const RULES = { up: 'Monter et jouer, descendre et arbitrer', down: 'Descendre et jouer, monter et arbitrer' };
export const PLACES = { random: 'Au hasard', last: 'D\'après la dernière montante-descendante', list: 'Dans l\'ordre de la liste' };
export const MD_DEFAULTS = { sport: 'tt', mode: 'solo', minutes: 3, rule: 'up', clock: 'common' };
export const MAX_COURTS = 10;

const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
/** Sport d'après le nom de l'activité. */
export function sportFromName(name) {
  const n = norm(name);
  if (/tennis de table|ping|\btt\b/.test(n)) return 'tt';
  if (/badminton|\bbad\b/.test(n)) return 'bad';
  if (/lutte|judo/.test(n)) return 'lutte';
  if (/boxe|\bbf\b/.test(n)) return 'boxe';
  if (/basket/.test(n)) return 'basket';
  if (/ultimate|ulti/.test(n)) return 'ulti';
  return 'tt';
}
export const sportsFor = (mode) => Object.entries(MD_SPORTS).filter(([, v]) => v.mode === mode || v.mode == null).map(([k]) => k);
export const courtWord = (sport) => MD_SPORTS[sport]?.court || 'Terrain';

/** Terrains proposés : un pour 3 (les restes font des terrains à 4). */
export const proposedCourts = (n) => Math.max(1, Math.min(MAX_COURTS, Math.floor(n / 3)));
export const minCourts = (n) => Math.max(1, Math.ceil(n / 4));
/** Nombre de terrains possible pour n unités (3 ou 4 par terrain). */
export const clampCourts = (n, k) => Math.max(minCourts(n), Math.min(proposedCourts(n), k || proposedCourts(n)));

/** Taille de chaque terrain : 3, les restes vont au dernier, puis au premier, puis à l'avant-dernier… */
export function sizes(n, k) {
  if (n < 3) return [n];
  k = clampCourts(n, k);
  const out = Array(k).fill(3);
  let e = n - 3 * k;
  const order = [];
  for (let lo = 0, hi = k - 1; lo <= hi; lo++, hi--) { order.push(hi); if (lo !== hi) order.push(lo); }
  for (let i = 0; e > 0; i = (i + 1) % order.length, e--) out[order[i]]++;
  return out;
}

/** Terrains à partir d'un ordre (terrain 1 d'abord) : les 2 premiers jouent, les autres arbitrent. */
export function layout(order, k) {
  const sz = sizes(order.length, k);
  const courts = [];
  let i = 0;
  for (const s of sz) { const u = order.slice(i, i + s); i += s; courts.push({ players: u.slice(0, 2), refs: u.slice(2) }); }
  return courts;
}
/** Ordre actuel : terrain 1 → dernier ; dans un terrain, joueurs puis arbitres. */
export const orderOf = (courts) => courts.flatMap((c) => [...c.players, ...c.refs]);

/** Ronde suivante, d'après le vainqueur de chaque terrain. */
export function nextRound(courts, winners, rule = 'up') {
  const k = courts.length;
  const W = courts.map((c, i) => winners[i] ?? c.players[0]);
  const L = courts.map((c, i) => c.players.find((p) => p !== W[i]) ?? null);
  return courts.map((c, i) => {
    const R = [...c.refs];
    const top = i === 0, bottom = i === k - 1;
    if (!R.length) return { players: [W[i], L[i]].filter(Boolean), refs: [] }; // terrain de 2 sans arbitre
    const climber = i < k - 1 ? W[i + 1] : null;
    const descender = i > 0 ? L[i - 1] : null;
    let X, Y; // X joue contre l'arbitre restant, Y arbitre
    if (k === 1) { X = L[i]; Y = W[i]; }
    else if (top) { X = climber; Y = W[i]; } // si je gagne au 1, j'arbitre au 1
    else if (bottom) { [X, Y] = rule === 'up' ? [L[i], descender] : [descender, L[i]]; }
    else { [X, Y] = rule === 'up' ? [climber, descender] : [descender, climber]; }
    if (R.length >= 2) return { players: R.slice(0, 2), refs: [...R.slice(2), X, Y].filter(Boolean) }; // les 2 arbitres jouent l'un contre l'autre
    return { players: [R[0], X].filter(Boolean), refs: [Y].filter(Boolean) };
  });
}

export function newSession({ date, mode = 'solo', sport = 'tt', units, order = null, courts = 0, settings = {} }) {
  const ord = order || units.map((u) => u.id);
  return { id: uid(), date, mode, sport, units, courts: layout(ord, courts), round: 1, rounds: [], res: {}, out: [], clock: null,
    settings: { ...MD_DEFAULTS, ...settings, mode, sport }, createdAt: Date.now() };
}
export const unitOf = (s, id) => s.units.find((u) => u.id === id);
/** Choisir le vainqueur d'un terrain (toucher à nouveau : annule). */
export function setWinner(s, ci, id) { if (s.res[ci] === id) delete s.res[ci]; else s.res[ci] = id; }
export const playable = (s) => s.courts.map((c, i) => [c, i]).filter(([c]) => c.players.length === 2);
export const roundReady = (s) => playable(s).every(([, i]) => s.res[i]);
export const missing = (s) => playable(s).filter(([, i]) => !s.res[i]).length;

/** Valider la ronde : elle est gardée (correction, bilan), puis la suivante se compose. */
export function advance(s) {
  s.rounds.push({ n: s.round, courts: JSON.parse(JSON.stringify(s.courts)), res: { ...s.res } });
  s.courts = nextRound(s.courts, s.res, s.settings.rule);
  s.round++; s.res = {}; s.clock = null;
}
/** Annuler la dernière ronde validée : on revient à sa composition et à ses résultats. */
export function undo(s) {
  const r = s.rounds.pop();
  if (!r) return false;
  s.courts = r.courts; s.res = r.res; s.round = r.n; s.clock = null;
  return true;
}

/** Recomposer les terrains (arrivée, départ, autre nombre de terrains) en gardant l'ordre. */
export function rebalance(s, { add = [], remove = [], courts = null } = {}) {
  const order = orderOf(s.courts).filter((id) => !remove.includes(id)).concat(add);
  s.out = [...s.out.filter((id) => !add.includes(id)), ...remove.filter((id) => !s.out.includes(id))];
  s.courts = layout(order, courts ?? s.courts.length);
  s.res = {};
}
/** Échanger deux places (glisser une unité sur une autre). Une unité sortie prend la place, l'autre sort. */
export function swap(s, a, b) {
  if (a === b) return;
  const pos = (id) => { for (const [ci, c] of s.courts.entries()) for (const k of ['players', 'refs']) { const j = c[k].indexOf(id); if (j >= 0) return [ci, k, j]; } return null; };
  const pa = pos(a), pb = pos(b);
  if (pa && pb) { s.courts[pa[0]][pa[1]][pa[2]] = b; s.courts[pb[0]][pb[1]][pb[2]] = a; delete s.res[pa[0]]; delete s.res[pb[0]]; return; }
  if (!pa && pb) { s.courts[pb[0]][pb[1]][pb[2]] = a; s.out = s.out.filter((x) => x !== a).concat(b); delete s.res[pb[0]]; }
  else if (pa && !pb) swap(s, b, a);
}

/** Bilan : place finale (ordre actuel), victoires, matchs, meilleur terrain atteint. */
export function standings(s) {
  const st = new Map(s.units.map((u) => [u.id, { id: u.id, w: 0, played: 0, refs: 0, best: null }]));
  for (const r of s.rounds) r.courts.forEach((c, ci) => {
    for (const p of c.players) { const x = st.get(p); if (!x) continue; if (c.players.length === 2) { x.played++; if (r.res[ci] === p) x.w++; } x.best = x.best == null ? ci + 1 : Math.min(x.best, ci + 1); }
    for (const p of c.refs) { const x = st.get(p); if (x) { x.refs++; x.best = x.best == null ? ci + 1 : Math.min(x.best, ci + 1); } }
  });
  const pos = new Map(orderOf(s.courts).map((id, i) => [id, i]));
  const court = new Map(s.courts.flatMap((c, ci) => [...c.players, ...c.refs].map((id) => [id, ci + 1])));
  return [...st.values()].filter((x) => pos.has(x.id)).sort((a, b) => pos.get(a.id) - pos.get(b.id))
    .map((x, i) => ({ ...x, rank: i + 1, court: court.get(x.id) }))
    .concat([...st.values()].filter((x) => !pos.has(x.id)).map((x) => ({ ...x, rank: null, court: null, out: true })));
}
/** Ordre des élèves à la fin de la dernière séance (pour Tables, Rings, Terrains et la MD suivante). */
export function studentOrder(s) {
  return orderOf(s.courts).flatMap((id) => unitOf(s, id)?.members || []);
}
export function lastSession(M, mode = null) {
  return [...(M?.sessions || [])].filter((x) => (!mode || x.mode === mode) && x.rounds.length).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.createdAt || 0) - (a.createdAt || 0)))[0] || null;
}
/** Ordre d'élèves de la dernière MD de l'activité (null s'il n'y en a pas). */
export const lastMdOrder = (act) => { const s = lastSession(act?.md); return s ? studentOrder(s) : null; };

/** Duos ou équipes au hasard (le reste rejoint les dernières). */
export function groupUp(ids, size, rng = Math.random) {
  const a = [...ids];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  const n = Math.max(1, Math.floor(a.length / size));
  const out = Array.from({ length: n }, () => []);
  a.forEach((x, i) => out[i % n].push(x));
  return out;
}
/** Unités ordonnées d'après un ordre d'élèves (la place moyenne de leurs membres). */
export function orderUnits(units, studentIds) {
  const pos = new Map(studentIds.map((id, i) => [id, i]));
  const at = (u) => { const v = u.members.map((m) => pos.get(m)).filter((x) => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 1e9; };
  return [...units].sort((a, b) => at(a) - at(b)).map((u) => u.id);
}
