// Tournois : poules (1 à 3), terrains partagés (1 à 3), calendrier équilibré en rondes (matchs, arbitres, repos),
// phases finales (finale, petite finale, demi-finales croisées, matchs de classement), classement, temps, chronomètres.
// 3.2 : un tournoi = un seul enregistrement, même avec plusieurs poules (les anciens « deux tournois en parallèle » sont fusionnés).
// Logique pure (aucun accès à l'écran) : testée par tests/v17.test.mjs et tests/v32.test.mjs.
import { uid, now } from '../util.js';
import { rngFrom, shuffle, VEST_COLORS } from './teams.js';

// ---------- Sports et réglages par défaut ----------

export const SPORTS = {
  handball: { label: 'Handball', buttons: [1, -1] },
  futsal: { label: 'Futsal', buttons: [1, -1] },
  ultimate: { label: 'Ultimate', buttons: [1, -1] },
  basket: { label: 'Basket', buttons: [1, 2, 3, -1] },
  basket5: { label: 'Basket 5e', buttons: [1, 10, 100, -1, -10, -100] }, // réglages tout prêts (Projet EPS) : +1 / +10 / +100, retraits discrets
  basket3: { label: 'Basket 3e', buttons: [1, 10, 100, -1, -10, -100] },
  autre: { label: 'Autre', buttons: [1, 2, 3, -1] },
};
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
/** Sport présélectionné d'après le nom d'une activité (« Basket 3e B » → basket) ; « autre » si rien de reconnu. */
export function sportFromActivity(name, level = '') {
  const n = norm(name);
  if (/basket/.test(n) && /5/.test(level)) return 'basket5';
  if (/basket/.test(n) && /3/.test(level)) return 'basket3';
  if (/hand/.test(n)) return 'handball';
  if (/futsal|foot/.test(n)) return 'futsal';
  if (/basket/.test(n)) return 'basket';
  if (/ultimate/.test(n)) return 'ultimate';
  return 'autre';
}

export const MAX_COURTS = 3;
export const MAX_MEET = 5;
/** Phases finales proposées (selon le nombre de poules). */
export const FINALS = {
  none: 'Sans finale',
  final: 'Finale',
  both: 'Finale + petite finale',
  cross: 'Demi-finales croisées',
  place: 'Matchs de classement',
};
export const finalsFor = (nPools) => (nPools >= 3 ? ['none', 'final', 'both'] : ['none', 'final', 'both', 'cross', 'place']);

export const DEFAULT_SETTINGS = {
  sport: 'handball', halves: 1, halfMin: 5, pauseMin: 2, pts: { w: 3, d: 2, l: 1 }, courts: 1,
  perTeam: null, meet: 1, rest: 'avoid', finals: 'none', changeover: 2, clock: 'common', refs: 'team',
  change: { on: true, mode: 'mid', custom: '' }, customButtons: '1,2,3', board: 'table',
};

/** Nom proposé : « Tournoi » + date. */
export const defaultName = (dateISO) => `Tournoi ${dateISO ? dateISO.split('-').reverse().join('/') : ''}`.trim();

// ---------- Noms d'équipes : la couleur du chasuble ----------

const colorLabel = (id) => (VEST_COLORS.find((c) => c.id === id) || VEST_COLORS.at(-1)).label;
/** Un nom « générique » (vide, « Équipe 3 ») est remplacé par la couleur du chasuble. */
export const isGenericName = (name) => !String(name || '').trim() || /^équipe\s*\d+$/i.test(String(name).trim());
/** Noms d'après la couleur, sauf nom déjà inscrit ; deux équipes de même couleur : « Rouge 1 », « Rouge 2 ». team.auto = nom donné par l'appli. */
export function colorNames(teams) {
  const auto = teams.filter((x) => x.auto || isGenericName(x.name));
  const byColor = {};
  for (const x of auto) (byColor[x.color] ||= []).push(x);
  for (const [col, list] of Object.entries(byColor)) list.forEach((x, i) => { x.name = list.length > 1 ? `${colorLabel(col)} ${i + 1}` : colorLabel(col); x.auto = true; });
  return teams;
}

// ---------- Création, normalisation (anciennes données) ----------

const poolsOf = (t) => (t.pools?.length ? t.pools : [{ id: 'A', name: '' }]);
export const poolIds = (t) => poolsOf(t).map((p) => p.id);
export const poolName = (t, id) => poolsOf(t).find((p) => p.id === id)?.name || (poolsOf(t).length > 1 ? `Poule ${id}` : '');
export const teamsIn = (t, pool) => t.teams.filter((x) => !x.out && (x.pool || 'A') === pool);

/** Remet un tournoi enregistré au format 3.2 (sans rien perdre) : poules, rencontres, chrono. Retourne t. */
export function normalize(t) {
  if (!t) return t;
  t.pools = poolsOf(t);
  for (const x of t.teams) x.pool ||= t.pools[0].id;
  for (const m of t.matches) {
    if (m.phase === 'poule' || m.pool === undefined) m.pool ||= (t.teams.find((x) => x.id === m.a)?.pool || t.pools[0].id);
    if (m.from && typeof m.from.a === 'number') m.from = { a: { pool: m.pool, rank: m.from.a }, b: { pool: m.pool, rank: m.from.b } }; // avant 3.2 : rangs seuls
  }
  if (t.meet == null) t.meet = t.format === 'double' ? 2 : 1;
  t.rest ??= 'avoid'; t.refs ??= 'team'; t.clock ??= 'court'; // anciens tournois : un chrono par terrain (comme avant)
  t.courts = Math.min(MAX_COURTS, Math.max(1, t.courts || 1));
  t.live ||= {};
  return t;
}

export function newTournament({ name, date, teams, settings = {}, pools = null, scope = 'free', ctx = {}, seed = Date.now() }) {
  const s = { ...DEFAULT_SETTINGS, ...settings, pts: { ...DEFAULT_SETTINGS.pts, ...(settings.pts || {}) }, change: { ...DEFAULT_SETTINGS.change, ...(settings.change || {}) } };
  if (settings.format === 'double' && settings.meet == null) s.meet = 2;
  delete s.format;
  const P = pools?.length ? pools : [{ id: 'A', name: '' }];
  const t = { id: uid(), name, date, scope, ...ctx, ...s, pools: P, teams: teams.map((x) => ({ ...x, pool: x.pool || P[0].id })), matches: [], status: 'setup', live: {}, seed, createdAt: now() };
  t.courts = Math.min(MAX_COURTS, Math.max(1, t.courts));
  if (t.teams.length < 4) t.courts = 1; // deux terrains : au moins 4 équipes
  t.matches = generateSchedule(t.teams, t);
  return t;
}

/**
 * Fusionne deux anciens tournois « en parallèle » (même pairId) en un tournoi à deux poules.
 * Un terrain partagé : les matchs alternent (1er tournoi d'abord) ; un terrain chacun : même créneau, terrains 1 et 2.
 */
export function mergePair(a, b) {
  const [A, B] = [a, b].sort((x, y) => String(x.side || 'A').localeCompare(String(y.side || 'B')));
  normalize(A); normalize(B);
  const t = JSON.parse(JSON.stringify(A));
  t.name = String(A.name || '').replace(/\s*·\s*(Tournoi 1|[^·]+)$/, '') || A.name;
  t.pools = [{ id: 'A', name: A.label || 'Poule A', halfMin: A.halfMin }, { id: 'B', name: B.label || 'Poule B', halfMin: B.halfMin }];
  if (A.halfMin === B.halfMin) for (const p of t.pools) delete p.halfMin;
  else t.halfMin = Math.max(A.halfMin, B.halfMin);
  t.teams = [...A.teams.map((x) => ({ ...x, pool: 'A' })), ...JSON.parse(JSON.stringify(B.teams)).map((x) => ({ ...x, pool: 'B' }))];
  const ord = (x) => x.matches.slice().sort((p, q) => p.slot - q.slot || p.court - q.court);
  const repool = (m, p) => ({ ...m, pool: p, from: m.from ? { a: { ...m.from.a, pool: p }, b: { ...m.from.b, pool: p } } : m.from });
  const mA = ord(A).map((m) => repool(m, 'A')), mB = ord(JSON.parse(JSON.stringify(B))).map((m) => repool(m, 'B'));
  if (A.shared) { // alternance sur un terrain
    const out = []; let s = 0;
    for (let i = 0; i < Math.max(mA.length, mB.length); i++) for (const m of [mA[i], mB[i]]) if (m) out.push({ ...m, slot: s++, court: 0 });
    t.matches = out; t.courts = 1;
  } else {
    t.matches = [...mA.map((m) => ({ ...m, court: 0 })), ...mB.map((m) => ({ ...m, court: 1 }))];
    t.courts = 2;
  }
  t.live = {};
  t.bonus = { ...(A.bonus || {}), ...(B.bonus || {}) };
  t.mergedIds = [A.id, B.id];
  t.finals = A.finals || 'none';
  for (const k of ['pairId', 'side', 'shared', 'label', 'format']) delete t[k];
  t.clock = 'court';
  return t;
}
/** Une liste de tournois enregistrés : fusionne les anciennes paires, retire les doublons d'une paire déjà fusionnée. */
export function migrateList(list) {
  const merged = new Set(list.flatMap((t) => t.mergedIds || []));
  const out = []; const seen = new Set(); let changed = false;
  for (const t of list) {
    if (seen.has(t.id)) continue;
    if (merged.has(t.id) && !t.mergedIds) { changed = true; continue; } // moitié d'une paire déjà fusionnée (revenue par la synchro)
    if (t.pairId) {
      const p = list.find((x) => x !== t && x.pairId === t.pairId);
      seen.add(t.id);
      if (p) { seen.add(p.id); out.push(mergePair(t, p)); } else { const x = normalize(t); delete x.pairId; delete x.side; out.push(x); }
      changed = true;
      continue;
    }
    seen.add(t.id); out.push(normalize(t));
  }
  return { list: out, changed };
}

/** Réglages à reprendre du dernier tournoi (pour pré-remplir le suivant). */
export const SETTING_KEYS = ['sport', 'halves', 'halfMin', 'pauseMin', 'pts', 'courts', 'perTeam', 'meet', 'rest', 'finals', 'changeover', 'clock', 'refs', 'change', 'customButtons', 'board', 'passes', 'simBtn', 'levels'];
export const settingsOf = (t) => JSON.parse(JSON.stringify(Object.fromEntries(SETTING_KEYS.filter((k) => k in t).map((k) => [k, t[k]]))));
/** Composition la plus récente : date de la leçon, puis dernière modification. */
export const latestSet = (sets) => [...(sets || [])].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0))[0] || null;

/** Durée d'un match (une poule peut garder sa propre durée : anciens tournois « égalisés »). */
export function matchMinutes(t, m = null) {
  const half = (m && poolsOf(t).find((p) => p.id === m.pool)?.halfMin) || t.halfMin;
  return t.halves === 2 ? 2 * half + t.pauseMin : half;
}
const maxMatchMin = (t) => Math.max(matchMinutes(t), ...poolsOf(t).map((p) => (p.halfMin ? (t.halves === 2 ? 2 * p.halfMin + t.pauseMin : p.halfMin) : 0)));
export const scoreButtons = (t) => (t.sport === 'autre'
  ? [...new Set(String(t.customButtons || '1,2,3').split(/[,\s;]+/).map((x) => parseInt(x, 10)).filter((x) => x && Math.abs(x) <= 99))].concat([-1]).filter((v, i, a) => a.indexOf(v) === i)
  : SPORTS[t.sport]?.buttons || [1, -1]);

// ---------- Appariements ----------

/** Méthode du cercle : rondes de matchs (un nombre impair d'équipes laisse une équipe au repos par ronde). */
export function circleRounds(ids) {
  const a = ids.slice();
  if (a.length % 2) a.push(null);
  const n = a.length, rounds = [];
  for (let r = 0; r < n - 1; r++) {
    const round = [];
    for (let i = 0; i < n / 2; i++) { const x = a[i], y = a[n - 1 - i]; if (x != null && y != null) round.push(r % 2 ? [y, x] : [x, y]); }
    rounds.push(round);
    a.splice(1, 0, a.pop());
  }
  return rounds;
}
const pk = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);

/**
 * Matchs d'une poule : chacun joue perTeam matchs (null = tous les adversaires, meet fois), jamais plus de meet fois le même adversaire.
 * On fait d'abord tous les adversaires avant de rencontrer deux fois la même équipe. Nombre impair : les équipes au repos
 * se rencontrent entre elles pour que tout le monde joue autant (à 1 près si c'est impossible).
 */
export function pairingPool(ids, { meet = 1, perTeam = null, format } = {}) {
  if (format === 'double' && meet === 1) meet = 2;
  const n = ids.length;
  if (n < 2) return [];
  const full = (n - 1) * meet;
  const k = perTeam == null ? full : Math.max(1, Math.min(perTeam, full));
  const rounds = circleRounds(ids), R = rounds.length;
  const cnt = Object.fromEntries(ids.map((i) => [i, 0])), met = {};
  const out = [];
  const add = (a, b) => { out.push({ a, b }); cnt[a]++; cnt[b]++; met[pk(a, b)] = (met[pk(a, b)] || 0) + 1; };
  for (let r = 0; r < R * meet && ids.some((i) => cnt[i] < k); r++) {
    const leg = Math.floor(r / R);
    for (const [x, y] of rounds[r % R]) {
      if (cnt[x] >= k || cnt[y] >= k || (met[pk(x, y)] || 0) >= meet) continue;
      if (leg % 2) add(y, x); else add(x, y);
    }
  }
  // complète : les équipes en retard d'un match se rencontrent entre elles (adversaire encore permis)
  for (let guard = 0; guard < n * n; guard++) {
    const low = ids.filter((i) => cnt[i] < k).sort((p, q) => cnt[p] - cnt[q]);
    let done = false;
    for (let i = 0; i < low.length && !done; i++) for (let j = i + 1; j < low.length && !done; j++) {
      if ((met[pk(low[i], low[j])] || 0) < meet) { add(low[i], low[j]); done = true; }
    }
    if (!done) break;
  }
  return out;
}

// ---------- Mise en ordre (rondes × terrains), arbitres, évaluation ----------

/**
 * Place les matchs dans des rondes de `courts` matchs au plus, en évitant les enchaînements (rest = 'avoid' : fort),
 * en équilibrant les matchs joués. hist : dernière ronde et matchs déjà joués de chaque équipe (pour « Ajuster la suite »).
 */
function orderPool(ids, pool, courts, rng, { rest = 'avoid', hist = null, base = 0 } = {}) {
  const left = shuffle(pool.slice(), rng);
  const last = Object.fromEntries(ids.map((i) => [i, hist?.last?.[i] ?? -99]));
  const played = Object.fromEntries(ids.map((i) => [i, hist?.played?.[i] ?? 0]));
  const slots = [];
  const b2b = rest === 'avoid' ? 40 : 8;
  // 3.2.1 · rythme : chaque équipe garde le pas idéal (ses matchs répartis du début à la fin, jamais tout au début)
  const need = Object.fromEntries(ids.map((i) => [i, 0]));
  for (const m of pool) { need[m.a]++; need[m.b]++; }
  const total = Math.max(1, Math.ceil(pool.length / Math.max(1, courts)));
  while (left.length) {
    const slot = [], busy = new Set();
    const s = base + slots.length;
    for (let c = 0; c < courts && left.length; c++) {
      let best = -1, bestScore = Infinity;
      for (let i = 0; i < left.length; i++) {
        const m = left[i];
        if (busy.has(m.a) || busy.has(m.b)) continue;
        let sc = 0;
        for (const t of [m.a, m.b]) {
          const gap = s - last[t];
          sc += gap === 1 ? b2b : gap === 2 ? 2 : 0;
          sc += played[t] * 0.6 - Math.min(gap, 6) * 0.3;
          if (need[t]) sc += 24 * ((played[t] - (hist?.played?.[t] ?? 0) + 0.5) / need[t] - (s - base + 0.5) / total);
        }
        sc += rng() * 0.5;
        if (sc < bestScore) { bestScore = sc; best = i; }
      }
      if (best < 0) break;
      const [m] = left.splice(best, 1);
      slot.push(m); busy.add(m.a); busy.add(m.b);
    }
    if (!slot.length) { slots.push([left.shift()]); continue; } // sécurité (ne devrait pas arriver)
    for (const m of slot) { last[m.a] = last[m.b] = s; played[m.a]++; played[m.b]++; }
    slots.push(slot);
  }
  return slots;
}

/**
 * Un arbitre (équipe entière) par match, parmi les équipes qui ne jouent pas à cette ronde : de la même poule d'abord,
 * la moins sollicitée, sans enchaîner jeu et arbitrage. refsMode = 'none' : pas d'arbitre.
 */
function assignReferees(teams, slots, rng, { refsMode = 'team', prevRefs = null, prevActive = null } = {}) {
  const ids = teams.map((x) => x.id);
  const poolOf = Object.fromEntries(teams.map((x) => [x.id, x.pool || 'A']));
  const refs = Object.fromEntries(ids.map((i) => [i, prevRefs?.[i] || 0]));
  const playing = slots.map((sl) => new Set(sl.flatMap((m) => [m.a, m.b])));
  const active = slots.map((sl, s) => new Set(playing[s]));
  slots.forEach((sl, s) => {
    const taken = new Set();
    for (const m of sl) {
      if (refsMode === 'none') { m.ref = null; continue; }
      let best = null, bestScore = Infinity;
      for (const t of ids) {
        if (playing[s].has(t) || taken.has(t)) continue;
        let sc = refs[t] * 100;
        if (poolOf[t] !== (m.pool || poolOf[m.a])) sc += 1000; // une autre poule seulement si personne n'est libre
        const before = s > 0 ? active[s - 1] : prevActive;
        if (before?.has(t)) sc += 4;
        if (s + 1 < slots.length && playing[s + 1].has(t)) sc += 3;
        sc += rng();
        if (sc < bestScore) { bestScore = sc; best = t; }
      }
      m.ref = best;
      if (best) { refs[best]++; taken.add(best); active[s].add(best); }
    }
  });
  return slots;
}

/** Bilan d'équilibre d'un calendrier : matchs joués, arbitrages, plus longue série d'activité, écart de repos. */
export function balance(ids, matches) {
  const poule = matches.filter((m) => m.phase === 'poule' && m.a && m.b);
  const nSlots = poule.reduce((mx, m) => Math.max(mx, m.slot + 1), 0);
  const plays = {}, refs = {}, act = {};
  for (const i of ids) { plays[i] = 0; refs[i] = 0; act[i] = Array(nSlots).fill(0); }
  for (const m of poule) {
    if (!(m.a in plays) || !(m.b in plays)) continue;
    plays[m.a]++; plays[m.b]++; act[m.a][m.slot] = 1; act[m.b][m.slot] = 1;
    if (m.ref && m.ref in refs) { refs[m.ref]++; act[m.ref][m.slot] = 1; }
  }
  let maxRun = 0, sumRunSq = 0, idleVar = 0, b2b = 0;
  for (const i of ids) {
    let run = 0, gap = 0, seen = false, lastPlay = -9;
    const runs = [], gaps = [];
    act[i].forEach((v, s) => {
      if (v) { run++; if (seen && gap) gaps.push(gap); gap = 0; seen = true; } else { if (run) runs.push(run); run = 0; gap++; }
      const p = poule.some((m) => m.slot === s && (m.a === i || m.b === i));
      if (p) { if (lastPlay === s - 1) b2b++; lastPlay = s; }
    });
    if (run) runs.push(run);
    const mr = runs.length ? Math.max(...runs) : 0;
    maxRun = Math.max(maxRun, mr); sumRunSq += mr * mr;
    if (gaps.length) { const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length; idleVar += gaps.reduce((a, g) => a + (g - mean) ** 2, 0) / gaps.length; }
  }
  // 3.2.1 · rythme : plus long trou de chaque équipe (début, entre deux matchs, fin) comparé au rythme idéal
  let pace = 0, paceCost = 0;
  for (const i of ids) {
    const sl = poule.filter((m) => m.a === i || m.b === i).map((m) => m.slot).sort((a, b) => a - b);
    if (!sl.length || !nSlots) continue;
    const gaps = [sl[0], ...sl.slice(1).map((x, k) => x - sl[k] - 1), nSlots - 1 - sl.at(-1)];
    const r = Math.max(...gaps) / (nSlots / sl.length);
    pace = Math.max(pace, r); paceCost += Math.max(0, r - 1) ** 2;
  }
  const spread = (o) => { const v = Object.values(o); return v.length ? Math.max(...v) - Math.min(...v) : 0; };
  const refMissing = poule.filter((m) => !m.ref).length;
  const cost = spread(plays) * 60 + spread(refs) * 50 + refMissing * 5 + sumRunSq * 2 + idleVar + b2b * 6 + paceCost * 40 + Math.max(0, pace - 1.5) * 200;
  return { plays, refs, playSpread: spread(plays), refSpread: spread(refs), maxRun, refMissing, b2b, pace: Math.round(pace * 100) / 100, cost };
}

/** Teams : liste d'identifiants (une poule) ou d'équipes { id, pool, classId }. */
const asTeams = (teams) => teams.map((x) => (typeof x === 'string' ? { id: x, pool: 'A' } : { id: x.id, pool: x.pool || 'A', classId: x.classId, out: x.out })).filter((x) => !x.out);

/** Matchs de poule (non placés) de toutes les poules. */
function poolMatches(teams, { meet = 1, perTeam = null, format, mirror = false }) {
  const pools = [...new Set(teams.map((x) => x.pool))];
  if (mirror && pools.length === 2) return { mirror: true, pools, A: pairingPool(teams.filter((x) => x.pool === pools[0]).map((x) => x.id), { meet, perTeam, format }).map((m) => ({ ...m, pool: pools[0] })) };
  return { list: pools.flatMap((p) => pairingPool(teams.filter((x) => x.pool === p).map((x) => x.id), { meet, perTeam, format }).map((m) => ({ ...m, pool: p }))) };
}

const blank = (o) => ({ id: uid(), sa: 0, sb: 0, log: [], done: false, ...o });

/**
 * Calendrier complet. Plusieurs essais aléatoires reproductibles ; on garde le plus équilibré.
 * mirror (interclasses) : la 2e poule rejoue les rencontres de la 1re, classe par classe (même ordre, mêmes arbitres).
 */
export function generateSchedule(teamsIn0, { format, courts = 1, perTeam = null, meet = 1, rest = 'avoid', finals = 'none', refs = 'team', seed = Date.now(), mirror = false, pools = null } = {}) {
  const teams = asTeams(teamsIn0);
  const n = teams.length;
  if (n < 2) return [];
  const C = Math.min(MAX_COURTS, n < 4 ? 1 : courts);
  const pm = poolMatches(teams, { meet, perTeam, format, mirror });
  let best = null;
  const tries = n <= 6 ? 60 : n <= 12 ? 40 : 20;
  for (let k = 0; k < tries; k++) {
    const rng = rngFrom(seed + k * 7919);
    let matches;
    if (pm.mirror) matches = mirrorOrder(teams, pm, C, rng, { rest, refs });
    else {
      const slots = assignReferees(teams, orderPool(teams.map((x) => x.id), pm.list, C, rng, { rest }), rng, { refsMode: refs });
      matches = [];
      slots.forEach((sl, s) => sl.forEach((m, court) => matches.push(blank({ slot: s, court, a: m.a, b: m.b, ref: m.ref || null, phase: 'poule', pool: m.pool }))));
    }
    const b = balance(teams.map((x) => x.id), matches);
    if (!best || b.cost < best.cost) best = { matches, cost: b.cost };
    if (b.cost === 0) break;
  }
  const out = best.matches;
  const P = pools?.length ? pools.map((p) => p.id) : [...new Set(teams.map((x) => x.pool))];
  appendFinals(out, P.map((p) => ({ id: p, n: teams.filter((x) => x.pool === p).length })), finals, C);
  return out;
}

/** Interclasses : la poule 1 est placée, la poule 2 rejoue chaque rencontre (même terrain voisin, ou la ronde suivante). */
function mirrorOrder(teams, pm, C, rng, { rest, refs }) {
  const [pA, pB] = pm.pools;
  const A = teams.filter((x) => x.pool === pA), B = teams.filter((x) => x.pool === pB);
  const mapB = Object.fromEntries(A.map((x) => [x.id, B.find((y) => y.classId && y.classId === x.classId)?.id || B[A.indexOf(x)]?.id || null]));
  const cA = C % 2 === 0 ? C / 2 : C; // terrains pairs : les deux poules jouent en même temps ; sinon elles alternent
  const slotsA = assignReferees(A, orderPool(A.map((x) => x.id), pm.A, cA, rng, { rest }), rng, { refsMode: refs });
  const out = [];
  slotsA.forEach((sl, s) => sl.forEach((m, c) => {
    const sA = C % 2 === 0 ? s : 2 * s, sB = C % 2 === 0 ? s : 2 * s + 1, cB = C % 2 === 0 ? c + cA : c;
    out.push(blank({ slot: sA, court: c, a: m.a, b: m.b, ref: m.ref || null, phase: 'poule', pool: pA }));
    out.push(blank({ slot: sB, court: cB, a: mapB[m.a], b: mapB[m.b], ref: m.ref ? mapB[m.ref] : null, phase: 'poule', pool: pB }));
  }));
  return out;
}

/** Ajoute les matchs de la phase finale (équipes inconnues, remplies par resolveFinals) après la dernière ronde. */
function appendFinals(out, pools, finals, C) {
  if (!finals || finals === 'none') return out;
  let s = out.reduce((mx, m) => Math.max(mx, m.slot), -1) + 1;
  const batches = [];
  const R = (pool, rank) => ({ pool, rank });
  if (finals === 'cross' && pools.length <= 2) {
    const [A, B] = pools;
    const ok = B ? A.n >= 2 && B.n >= 2 : A.n >= 4;
    if (ok) {
      const d1 = blank({ phase: 'demi', pool: null, from: B ? { a: R(A.id, 1), b: R(B.id, 2) } : { a: R(A.id, 1), b: R(A.id, 4) } });
      const d2 = blank({ phase: 'demi', pool: null, from: B ? { a: R(B.id, 1), b: R(A.id, 2) } : { a: R(A.id, 2), b: R(A.id, 3) } });
      batches.push([d1, d2]);
      batches.push([blank({ phase: 'petite', pool: null, from: { a: { lose: d1.id }, b: { lose: d2.id } } })]);
      batches.push([blank({ phase: 'finale', pool: null, from: { a: { win: d1.id }, b: { win: d2.id } } })]);
    }
  } else if (finals === 'place' && pools.length <= 2) {
    const [A, B] = pools; const list = [];
    if (B) for (let k = Math.min(A.n, B.n); k >= 1; k--) list.push(blank({ phase: k === 1 ? 'finale' : 'place', place: 2 * k - 1, pool: null, from: { a: R(A.id, k), b: R(B.id, k) } }));
    else for (let k = Math.floor(A.n / 2); k >= 1; k--) list.push(blank({ phase: k === 1 ? 'finale' : 'place', place: 2 * k - 1, pool: null, from: { a: R(A.id, 2 * k - 1), b: R(A.id, 2 * k) } }));
    const fin = list.filter((m) => m.phase === 'finale'), rest = list.filter((m) => m.phase !== 'finale');
    if (rest.length) batches.push(rest);
    if (fin.length) batches.push(fin);
  } else {
    const pet = [], fin = [];
    for (const p of pools) {
      if (finals === 'both' && p.n >= 4) pet.push(blank({ phase: 'petite', pool: p.id, from: { a: R(p.id, 3), b: R(p.id, 4) } }));
      if (p.n >= 3) fin.push(blank({ phase: 'finale', pool: p.id, from: { a: R(p.id, 1), b: R(p.id, 2) } }));
    }
    if (pet.length) batches.push(pet);
    if (fin.length) batches.push(fin);
  }
  for (const b of batches) for (let i = 0; i < b.length; i += C) { b.slice(i, i + C).forEach((m, c) => out.push({ ...m, slot: s, court: c, a: null, b: null, ref: null })); s++; }
  return out;
}

// ---------- Saisie des scores ----------

/** Ajoute (ou retire, v < 0) des points à un côté ; jamais sous zéro. Retourne le changement réellement appliqué (0 si rien). */
export function addPoint(m, side, v) {
  const key = side === 'a' ? 'sa' : 'sb';
  const before = m[key];
  m[key] = Math.max(0, before + v);
  const d = m[key] - before;
  if (d) (m.log ||= []).push({ s: side, d });
  return d;
}
export function undoPoint(m) {
  const last = (m.log || []).pop();
  if (!last) return false;
  if (last.p != null) { m.pass[last.s][last.p] = Math.max(0, m.pass[last.s][last.p] - 1); return true; } // 3.3 : une passe

  const key = last.s === 'a' ? 'sa' : 'sb';
  m[key] = Math.max(0, m[key] - last.d);
  return true;
}

// ---------- 3.3 · Passes réussies / ratées (sans effet sur le classement) ----------

/** Une passe réussie (ok) ou ratée pour une équipe du match ; « Annuler le dernier point » l'annule aussi. */
export function addPass(m, side, ok) {
  m.pass ||= { a: [0, 0], b: [0, 0] };
  const i = ok ? 0 : 1;
  m.pass[side][i]++;
  (m.log ||= []).push({ s: side, p: i });
}
const pct = (ok, ko) => (ok + ko ? Math.round((ok / (ok + ko)) * 100) : null);
/** Passes d'une équipe dans un match : { ok, ko, pct }. */
export function matchPasses(m, side) { const [ok, ko] = m.pass?.[side] || [0, 0]; return { ok, ko, pct: pct(ok, ko) }; }
/** Passes d'une équipe sur tout le tournoi : { ok, ko, pct } (pct null sans aucune passe). */
export function teamPasses(t, id) {
  let ok = 0, ko = 0;
  for (const m of t.matches) for (const sd of ['a', 'b']) if (m[sd] === id && m.pass) { ok += m.pass[sd][0]; ko += m.pass[sd][1]; }
  return { ok, ko, pct: pct(ok, ko) };
}

// ---------- 3.3 · Simulation (pour essayer avant la séance) : scores au hasard, marqués sim, effaçables ----------

/** Simule les matchs à jouer ; onlyRound : seulement la ronde en cours (3.6). */
export function simulate(t, rng = Math.random, onlyRound = false) {
  const hi = /basket/.test(t.sport) ? 24 : 10;
  let n = 0;
  const slot = onlyRound ? currentSlot(t) : null;
  for (let guard = 0; guard < (onlyRound ? 1 : 10); guard++) {
    const todo = t.matches.filter((m) => !m.done && m.a && m.b && (slot == null || m.slot === slot));
    if (!todo.length) break;
    for (const m of todo) { m.sa = Math.floor(rng() * (hi + 1)); m.sb = Math.floor(rng() * (hi + 1)); m.done = true; m.sim = true; m.log = []; n++; }
    resolveFinals(t); // les finales se remplissent, puis se simulent au tour suivant
  }
  return n;
}
export function clearSim(t) {
  let n = 0;
  for (const m of t.matches) if (m.sim) { m.done = false; m.sa = 0; m.sb = 0; m.log = []; delete m.sim; delete m.doneAt; delete m.pass; n++; }
  for (const m of t.matches) if (m.phase !== 'poule' && m.from && !m.done) { m.a = null; m.b = null; m.ref = null; } // finales remplies d'après des scores simulés
  resolveFinals(t);
  return n;
}

// ---------- 3.3 · Poules d'après le niveau (1 à 3 étoiles) : en serpentin, les meilleures équipes sont réparties ----------

export function levelPools(teams, pools, rng = Math.random) {
  const order = shuffle(teams, rng).sort((a, b) => (b.stars || 2) - (a.stars || 2));
  const n = pools.length;
  order.forEach((x, i) => { const r = Math.floor(i / n), k = i % n; x.pool = pools[r % 2 ? n - 1 - k : k]; });
  return teams;
}

// ---------- Classement ----------

const outcome = (m, team) => {
  const mine = m.a === team ? m.sa : m.sb, theirs = m.a === team ? m.sb : m.sa;
  return { pf: mine, pa: theirs, r: mine > theirs ? 'w' : mine < theirs ? 'l' : 'd' };
};

/** Tableau d'une poule : joués, V/N/D, points marqués/encaissés, différence, points de tournoi. Rangs « à la française » (1, 2, 2, 4). */
function poolTable(t, pool, includeFinals) {
  const ids = t.teams.filter((x) => (x.pool || 'A') === pool).map((x) => x.id);
  const idset = new Set(ids);
  const done = t.matches.filter((m) => m.done && m.a && m.b && idset.has(m.a) && idset.has(m.b) && (includeFinals || m.phase === 'poule'));
  const row = (list) => {
    const r = Object.fromEntries(ids.map((i) => [i, { id: i, pool, played: 0, w: 0, d: 0, l: 0, pf: 0, pa: 0, diff: 0, pts: 0 }]));
    for (const m of list) for (const team of [m.a, m.b]) {
      if (!r[team]) continue;
      const o = outcome(m, team), x = r[team];
      x.played++; x[o.r]++; x.pf += o.pf; x.pa += o.pa; x.diff += o.pf - o.pa; x.pts += t.pts[o.r];
    }
    return r;
  };
  const table = row(done);
  for (const [id, b] of Object.entries(t.bonus || {})) if (table[id]) { table[id].bonus = b; table[id].pts += b; } // points bonus (sponsor des interclasses)
  for (const x of Object.values(table)) x.out = !!t.teams.find((y) => y.id === x.id)?.out;
  const rows = Object.values(table);
  rows.sort((x, y) => (x.out - y.out) || y.pts - x.pts || y.diff - x.diff || y.pf - x.pf);
  const key = (x) => `${x.out}|${x.pts}|${x.diff}|${x.pf}`;
  const out = [];
  for (let i = 0; i < rows.length;) {
    let j = i;
    while (j < rows.length && key(rows[j]) === key(rows[i])) j++;
    const group = rows.slice(i, j);
    if (group.length > 1) { // égalité parfaite : résultats entre les équipes concernées (mini-classement)
      const gid = new Set(group.map((g) => g.id));
      const mini = row(done.filter((m) => gid.has(m.a) && gid.has(m.b)));
      group.sort((x, y) => mini[y.id].pts - mini[x.id].pts || mini[y.id].diff - mini[x.id].diff);
      let k = 0;
      while (k < group.length) {
        let l = k;
        while (l < group.length && mini[group[l].id].pts === mini[group[k].id].pts && mini[group[l].id].diff === mini[group[k].id].diff) l++;
        for (let q = k; q < l; q++) group[q].rank = i + k + 1;
        k = l;
      }
    } else group[0].rank = i + 1;
    out.push(...group);
    i = j;
  }
  for (const x of out) x.of = ids.length;
  return out;
}
/** Classement de poule (pool) ; sans poule précisée : chaque poule à la suite, rangs dans sa poule. */
export function standings(t, { pool = null, includeFinals = false } = {}) {
  const P = pool ? [pool] : poolIds(t);
  return P.flatMap((p) => poolTable(t, p, includeFinals));
}

/** Les matchs de poule d'une poule (ou de toutes) sont-ils tous joués ? */
export const pouleDone = (t, pool = null) => t.matches.filter((m) => m.phase === 'poule' && (!pool || m.pool === pool)).every((m) => m.done);
/** Phase finale « globale » (entre poules, ou demi-finales) : un seul classement pour tout le tournoi. */
export const globalFinals = (t) => ['cross', 'place'].includes(t.finals) && t.matches.some((m) => m.phase !== 'poule' && !m.pool);

/** Vainqueur d'un match de phase finale : égalité → l'équipe la mieux classée en poule. */
export function winnerOf(t, m) {
  if (!m?.done || !m.a || !m.b) return null;
  if (m.sa !== m.sb) return m.sa > m.sb ? m.a : m.b;
  const st = standings(t);
  const ra = st.find((x) => x.id === m.a), rb = st.find((x) => x.id === m.b);
  return (ra.rank - rb.rank || rb.pts - ra.pts || rb.diff - ra.diff) <= 0 ? m.a : m.b;
}
const loserOf = (t, m) => { const w = winnerOf(t, m); return w ? (w === m.a ? m.b : m.a) : null; };

/** Classement final : celui des poules, corrigé par la phase finale. Chaque ligne : rang, poule, of (nombre d'équipes classées ensemble). */
export function finalStandings(t) {
  const rows = standings(t).map((r) => ({ ...r }));
  const byId = new Map(rows.map((r) => [r.id, r]));
  const fin = t.matches.filter((m) => m.phase !== 'poule');
  if (globalFinals(t)) {
    // rang provisoire : rang de poule, puis points, différence (les finales l'emportent ensuite)
    const ordered = rows.slice().sort((a, b) => (a.out - b.out) || a.rank - b.rank || b.pts - a.pts || b.diff - a.diff);
    ordered.forEach((x, i) => { x.rank = i + 1; x.of = rows.length; });
    const place = (id, rk) => { if (byId.get(id)) byId.get(id).rank = rk; };
    if (t.finals === 'cross') {
      const pet = fin.find((m) => m.phase === 'petite'), fi = fin.find((m) => m.phase === 'finale');
      const demis = fin.filter((m) => m.phase === 'demi');
      for (const d of demis) if (d.done) { place(loserOf(t, d), 3); }
      if (fi?.done) { place(winnerOf(t, fi), 1); place(loserOf(t, fi), 2); }
      if (pet?.done) { place(winnerOf(t, pet), 3); place(loserOf(t, pet), 4); }
      // les autres : après les 4 premiers, dans l'ordre provisoire
      const top = new Set([...demis.flatMap((d) => [d.a, d.b])].filter(Boolean));
      let r = top.size ? 5 : 1;
      for (const x of ordered) if (!top.has(x.id)) x.rank = r++;
    } else {
      for (const m of fin) if (m.done && m.place) { place(winnerOf(t, m), m.place); place(loserOf(t, m), m.place + 1); }
    }
    return rows.sort((a, b) => a.rank - b.rank);
  }
  for (const p of poolIds(t)) {
    const apply = (m, first) => {
      if (!m?.done || !m.a) return;
      byId.get(winnerOf(t, m)).rank = first; byId.get(loserOf(t, m)).rank = first + 1;
    };
    const inP = (m) => (m.pool ?? poolIds(t)[0]) === p;
    apply(fin.find((m) => m.phase === 'petite' && inP(m)), 3);
    apply(fin.find((m) => m.phase === 'finale' && inP(m)), 1);
  }
  const order = poolIds(t);
  return rows.sort((a, b) => order.indexOf(a.pool) - order.indexOf(b.pool) || a.rank - b.rank);
}

/** Remplit les matchs de phase finale dès que possible (poule terminée, demi-finale jouée), avec leur arbitre. Retourne true si modifié. */
export function resolveFinals(t) {
  let changed = false;
  const fin = t.matches.filter((m) => m.phase !== 'poule');
  if (!fin.length) return false;
  const refCount = Object.fromEntries(t.teams.map((x) => [x.id, 0]));
  for (const m of t.matches) if (m.ref && refCount[m.ref] != null) refCount[m.ref]++;
  const side = (f) => {
    if (!f) return null;
    if (f.pool != null && f.rank) { if (!pouleDone(t, f.pool)) return null; return standings(t, { pool: f.pool }).filter((x) => !x.out)[f.rank - 1]?.id || null; }
    if (f.win || f.lose) { const d = t.matches.find((x) => x.id === (f.win || f.lose)); return f.win ? winnerOf(t, d) : loserOf(t, d); }
    return null;
  };
  for (const m of fin.sort((a, b) => a.slot - b.slot)) {
    if (m.done || !m.from) continue;
    const a = m.a || side(m.from.a), b = m.b || side(m.from.b);
    if (a !== m.a || b !== m.b) { m.a = a; m.b = b; changed = true; }
  }
  for (const m of fin) { // arbitres une fois toutes les équipes connues
    if (m.done) continue;
    if (m.a && m.b && !m.ref && t.refs !== 'none') {
      const busy = new Set(t.matches.filter((x) => x.slot === m.slot).flatMap((x) => [x.a, x.b, x.ref]).filter(Boolean));
      const upcoming = new Set(t.matches.filter((x) => x.slot > m.slot && !x.done).flatMap((x) => [x.a, x.b]).filter(Boolean));
      const inFinals = new Set(fin.flatMap((x) => [x.a, x.b]).filter(Boolean)); // d'abord les équipes qui ne jouent plus
      const pool = m.pool || t.teams.find((x) => x.id === m.a)?.pool;
      const cands = t.teams.filter((x) => !x.out && !busy.has(x.id))
        .sort((x, y) => ((x.pool !== pool) - (y.pool !== pool)) || (inFinals.has(x.id) - inFinals.has(y.id)) || (upcoming.has(x.id) - upcoming.has(y.id)) || refCount[x.id] - refCount[y.id]);
      m.ref = cands[0]?.id || null;
      if (m.ref) { refCount[m.ref]++; changed = true; }
    }
  }
  return changed;
}

// ---------- Temps ----------

/** Durée prévue (minutes) d'une liste de matchs : rondes × (match + changement), sans le dernier changement. */
export function durationOf(t, matches = t.matches) {
  const slots = new Set(matches.map((m) => m.slot)).size;
  return slots ? slots * (maxMatchMin(t) + t.changeover) - t.changeover : 0;
}
export const slotLen = (t) => maxMatchMin(t) + t.changeover;
/** Nombre de rondes d'un tournoi (poules + finales). */
export const roundsOf = (t) => [...new Set(t.matches.map((m) => m.slot))].sort((a, b) => a - b);
/** Ronde en cours : la première qui a encore un match à jouer. */
export function currentSlot(t) {
  const left = t.matches.filter((m) => !m.done);
  return left.length ? Math.min(...left.map((m) => m.slot)) : null;
}

/**
 * « J'ai X minutes » : le plus grand nombre de matchs par équipe qui tient dans le temps (calendrier réellement construit).
 * opts = réglages du tournoi + teams. Retourne { perTeam, full, minutes, matches } (perTeam 0 : impossible).
 */
export function planTime(opts) {
  const { minutes, teams } = opts;
  if (opts.n != null && !teams) return planTimeLegacy(opts); // ancien appel (tests)
  const T = asTeams(teams);
  const pools = [...new Set(T.map((x) => x.pool))];
  const full = Math.max(...pools.map((p) => (T.filter((x) => x.pool === p).length - 1) * (opts.meet || 1)));
  const tt = { ...opts, halfMin: opts.halfMin, pools: opts.pools };
  for (let k = full; k >= 1; k--) {
    const ms = generateSchedule(teams, { ...opts, perTeam: k === full ? null : k, seed: opts.seed ?? 1 });
    const d = durationOf(tt, ms);
    if (d <= minutes) return { perTeam: k, full: k === full, minutes: d, matches: ms.length, possible: true };
  }
  return { perTeam: 0, full: false, minutes: 0, matches: 0, possible: false };
}
function planTimeLegacy({ minutes, n, courts = 1, matchMin, changeover = 2, format = 'single' }) {
  const c = n < 4 ? 1 : courts;
  const slotL = matchMin + changeover;
  const slots = Math.floor((minutes - changeover) / slotL);
  const full = (n - 1) * (format === 'double' ? 2 : 1);
  const matches = Math.max(0, slots) * c;
  const k = Math.min(full, Math.floor((matches * 2) / n));
  const total = k >= full ? (n * full) / 2 : (k * Math.floor(n / 2));
  const usedSlots = Math.ceil(total / c);
  return { perTeam: k, full: k >= full, slots: usedSlots, totalMatches: total, minutesUsed: usedSlots ? usedSlots * slotL - changeover : 0, uneven: k < full && n % 2 === 1, possible: k > 0 };
}

/** Bilan d'un calendrier, équipe par équipe : matchs, arbitrages, repos (rondes sans rien), pour l'aperçu. */
export function perTeamSummary(t) {
  const poule = t.matches.filter((m) => m.phase === 'poule');
  const nSlots = new Set(poule.map((m) => m.slot)).size;
  return t.teams.filter((x) => !x.out).map((x) => {
    const plays = poule.filter((m) => m.a === x.id || m.b === x.id).length, refs = poule.filter((m) => m.ref === x.id).length;
    return { id: x.id, plays, refs, rest: nSlots - plays - refs };
  });
}

// ---------- Ajuster la suite (en cours de tournoi) ----------

/**
 * Refait la suite du tournoi sans toucher aux matchs joués (ni à ceux commencés) :
 * remove = équipes retirées (leurs matchs à jouer disparaissent), add = nouvelles équipes { id, name, color, pool },
 * courts = nouveau nombre de terrains, minutes = temps qu'il reste (on garde les matchs qui équilibrent le mieux).
 * Retourne { kept, dropped, finalsDropped }.
 */
export function adjust(t, { remove = [], add = [], courts = null, minutes = null, seed = Date.now() } = {}) {
  normalize(t);
  const rng = rngFrom(seed);
  if (courts) t.courts = Math.min(MAX_COURTS, Math.max(1, courts));
  for (const id of remove) { const x = t.teams.find((y) => y.id === id); if (x) x.out = true; }
  for (const x of add) t.teams.push({ ...x, pool: x.pool || t.pools[0].id });
  const live = (m) => !m.done && (m.sa || m.sb || Object.values(t.live || {}).some((lv) => lv?.matchId === m.id));
  const kept = t.matches.filter((m) => m.done || (live(m) && !t.teams.find((x) => x.out && (x.id === m.a || x.id === m.b))));
  const doneFinals = kept.filter((m) => m.phase !== 'poule');
  let todo = t.matches.filter((m) => !kept.includes(m) && m.phase === 'poule' && !t.teams.some((x) => x.out && (x.id === m.a || x.id === m.b)));
  // nouvelles équipes : autant de matchs que les autres de leur poule (adversaires les moins chargés)
  const active = t.teams.filter((x) => !x.out);
  for (const x of add) {
    const mates = active.filter((y) => y.pool === x.pool && y.id !== x.id);
    const total = (id) => [...kept, ...todo].filter((m) => m.phase === 'poule' && (m.a === id || m.b === id)).length;
    const target = mates.length ? Math.round(mates.reduce((s, y) => s + total(y.id), 0) / mates.length) : 0;
    const opp = mates.slice().sort((p, q) => total(p.id) - total(q.id) || rng() - 0.5);
    for (let i = 0; i < Math.min(target, opp.length * t.meet); i++) todo.push({ a: x.id, b: opp[i % opp.length].id, pool: x.pool, phase: 'poule' });
  }
  const base = kept.length ? Math.max(...kept.map((m) => m.slot)) + 1 : 0;
  const C = Math.min(t.courts, active.length < 4 ? 1 : t.courts);
  // finales encore à jouer : refaites à la fin
  let wantFinals = t.finals && t.finals !== 'none' && !doneFinals.length;
  const finalsSlots = () => { const tmp = []; appendFinals(tmp, t.pools.map((p) => ({ id: p.id, n: active.filter((x) => x.pool === p.id).length })), t.finals, C); return new Set(tmp.map((m) => m.slot)).size; };
  let dropped = 0, finalsDropped = false;
  if (minutes != null) {
    let cap = Math.floor((minutes + t.changeover) / slotLen(t));
    if (wantFinals && cap - finalsSlots() < 1 && todo.length) { wantFinals = false; finalsDropped = true; }
    if (wantFinals) cap -= finalsSlots();
    const maxM = Math.max(0, cap) * C;
    if (todo.length > maxM) {
      // garder les matchs qui équilibrent : à chaque fois, celui des deux équipes qui ont le moins joué
      const count = Object.fromEntries(active.map((x) => [x.id, kept.filter((m) => m.phase === 'poule' && (m.a === x.id || m.b === x.id)).length]));
      const pool = shuffle(todo, rng), pick = [];
      while (pick.length < maxM && pool.length) {
        pool.sort((p, q) => (count[p.a] + count[p.b]) - (count[q.a] + count[q.b]) || Math.max(count[p.a], count[p.b]) - Math.max(count[q.a], count[q.b]));
        const m = pool.shift(); pick.push(m); count[m.a]++; count[m.b]++;
      }
      dropped = todo.length - pick.length;
      todo = pick;
    }
  }
  const hist = { last: {}, played: {} };
  for (const m of kept) for (const id of [m.a, m.b]) { if (!id) continue; hist.last[id] = Math.max(hist.last[id] ?? -99, m.slot); hist.played[id] = (hist.played[id] || 0) + 1; }
  const prevRefs = {}; for (const m of kept) if (m.ref) prevRefs[m.ref] = (prevRefs[m.ref] || 0) + 1;
  const slots = assignReferees(active, orderPool(active.map((x) => x.id), todo, C, rng, { rest: t.rest, hist, base }), rng, { refsMode: t.refs, prevRefs });
  const fresh = [];
  slots.forEach((sl, s) => sl.forEach((m, court) => fresh.push(blank({ id: m.id || uid(), slot: base + s, court, a: m.a, b: m.b, ref: m.ref || null, phase: 'poule', pool: m.pool }))));
  t.matches = [...kept, ...fresh];
  if (wantFinals) appendFinals(t.matches, t.pools.map((p) => ({ id: p.id, n: active.filter((x) => x.pool === p.id).length })), t.finals, C);
  else if (!doneFinals.length) t.finals = finalsDropped ? 'none' : t.finals;
  for (const c of Object.keys(t.live || {})) if (c !== 'common' && !t.matches.some((m) => m.id === t.live[c]?.matchId)) delete t.live[c];
  resolveFinals(t);
  return { kept: kept.length, planned: fresh.length, dropped, finalsDropped };
}

// ---------- Chronomètres (un par terrain, ou un commun pour la ronde) ----------

export const liveElapsed = (lv, at = Date.now()) => (lv ? lv.base + (lv.since ? at - lv.since : 0) : 0);
export const liveRunning = (lv) => !!lv?.since;
export function liveStart(lv, matchId, at = Date.now()) { return { matchId, base: lv?.matchId === matchId ? lv.base : 0, since: at }; }
export function livePause(lv, at = Date.now()) { return lv ? { matchId: lv.matchId, base: liveElapsed(lv, at), since: null } : lv; }
/** Clé du chrono commun d'une ronde. */
export const roundKey = (slot) => `r${slot}`;

/** Phase du match d'après le temps écoulé (ms) : 'h1', 'pause', 'h2', 'fin'. Une seule mi-temps : 'h1' puis 'fin'. */
export function phaseAt(t, elapsed) {
  const h = t.halfMin * 60000, p = t.pauseMin * 60000;
  if (t.halves === 2) return elapsed < h ? 'h1' : elapsed < h + p ? 'pause' : elapsed < 2 * h + p ? 'h2' : 'fin';
  return elapsed < h ? 'h1' : 'fin';
}

/** Instants de changement de joueurs (ms écoulées depuis le début du match). */
export function changeTimes(t) {
  if (!t.change?.on) return [];
  const h = t.halfMin * 60000, p = t.pauseMin * 60000;
  const spans = t.halves === 2 ? [[0, h], [h + p, 2 * h + p]] : [[0, h]];
  if (t.change.mode === 'custom') {
    return String(t.change.custom || '').split(/[;,\s]+/).map((x) => { const m = x.match(/^(\d+)(?::(\d{1,2}))?$/); return m ? (parseInt(m[1], 10) * 60 + (parseInt(m[2] || '0', 10))) * 1000 : null; }).filter((x) => x != null && x > 0 && x < matchMinutes(t) * 60000).sort((a, b) => a - b);
  }
  const fr = t.change.mode === 'thirds' ? [1 / 3, 2 / 3] : [1 / 2];
  return spans.flatMap(([a, b]) => fr.map((f) => Math.round(a + (b - a) * f)));
}
/** Prochain changement (ms écoulées) et s'il est « à signaler » (dans les 10 s qui suivent). */
export function changeState(t, elapsed) {
  const times = changeTimes(t);
  const next = times.find((x) => x + 10000 > elapsed);
  if (next == null) return null;
  return { at: next, now: elapsed >= next && elapsed < next + 10000 };
}

// ---------- Compatibilité (anciens tests, anciennes données) ----------

/** Ancien « deux tournois sur un terrain » : à qui le tour (gardé pour les données d'avant la 3.2). */
export function sharedTurn(ts) {
  const cur = (t) => t.matches.filter((m) => m.court === 0 && !m.done && m.a && m.b).sort((x, y) => x.slot - y.slot)[0] || null;
  const started = ts.find((t) => { const m = cur(t); return m && (m.sa || m.sb || t.live?.[0]?.matchId === m.id); });
  if (started) return started;
  const open = ts.filter((t) => cur(t));
  if (!open.length) return null;
  return open.sort((a, b) => a.matches.filter((m) => m.done).length - b.matches.filter((m) => m.done).length || String(a.side).localeCompare(String(b.side)))[0];
}
export function equalizedMinutes(baseMin, nFew, nMany) {
  if (!nMany || nMany <= nFew) return baseMin;
  return Math.max(1, Math.round((baseMin * nFew / nMany) * 2) / 2);
}
