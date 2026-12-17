// Interclasses (outil libre) : chaque classe = un club à deux équipes, deux poules (Frisbee / Disque, Filles / Garçons)
// dans un seul tournoi (3.2), 1 à 3 terrains, classement V / N / D + bonus sponsor, titres de l'événement.
import { uid } from '../util.js';
import * as TN from './tournament.js';

export const IC_SPORTS = {
  ultimate: { label: 'Ultimate', levels: ['6e', '4e'], tourneys: ['Frisbee', 'Disque'], sport: 'ultimate' }, // poule 1 orange, poule 2 violet (CSS side-A / side-B)
  basket: { label: 'Basket', levels: ['5e', '3e'], tourneys: ['Filles', 'Garçons'], sport: 'basket' },
};
export const titlesFor = (sport, level) => (sport === 'ultimate'
  ? { best: `Meilleure équipe Ultimate ${level}`, mvp: 'Le disque d\'or', fair: 'L\'ultime « mate »', coach: 'L\'ultime Coach' }
  : { best: `Meilleure équipe Basket ${level}`, mvp: 'JJR MVP', fair: 'JJR Fair-play', coach: 'JJR Coach of the year' });
const COLORS = ['rouge', 'bleu-clair', 'jaune', 'vert', 'orange', 'violet', 'rose', 'bleu-fonce', 'noir'];
export const IC_DEFAULTS = { courts: 1, halfMin: 6, board: 'suivi', w: 3, d: 2, l: 1, sponsor: 1, perTeam: null, meet: 1, finals: 'none', clock: 'common', rest: 'avoid' };

/** Crée l'événement : un tournoi à deux poules (une équipe par classe dans chacune), même ordre des rencontres dans les deux. */
export function newInterclasses({ name, date, sport, level, classes, settings = {}, sponsorPts = 1, seed = Date.now() }) {
  const S = IC_SPORTS[sport];
  const cls = classes.map((c, i) => ({ id: uid(), name: c, color: COLORS[i % COLORS.length] }));
  const pools = S.tourneys.map((n, k) => ({ id: k ? 'B' : 'A', name: n }));
  const teams = pools.flatMap((p) => cls.map((c) => ({ id: uid(), name: c.name, color: c.color, classId: c.id, pool: p.id })));
  const { shared, equalize: _e, ...rest } = settings;
  const courts = settings.courts ?? (shared === false ? 2 : 1);
  const t = TN.newTournament({ name, date, teams, pools, scope: 'ic', seed, settings: { sport: S.sport, board: 'suivi', halfMin: 6, clock: 'common', change: { on: false, mode: 'mid', custom: '' }, ...rest, courts } });
  // même ordre des rencontres : 4A–4B au frisbee, puis 4A–4B au disque (refait en miroir)
  t.mirror = true;
  t.matches = TN.generateSchedule(t.teams, { ...t, seed });
  t.bonus = {};
  return { ic: { id: uid(), name, date, sport, level, classes: cls, sponsorPts, titles: { fair: null, mvpF: '', mvpG: '' }, proj: 'sec', createdAt: Date.now() }, t };
}

/** Avant la 3.2 : rec.ts = deux tournois. Fusion en un seul tournoi à deux poules (scores, sponsors gardés). */
export function migrateRec(rec) {
  if (rec.t || !rec.ts?.length) { if (rec.t) TN.normalize(rec.t); return false; }
  const [a, b] = rec.ts;
  rec.t = b ? TN.mergePair({ ...a, side: 'A' }, { ...b, side: 'B' }) : TN.normalize(a);
  rec.t.name = rec.ic.name; rec.t.scope = 'ic'; rec.t.mirror = true;
  delete rec.ts;
  return true;
}

/**
 * Déroulé complet, dans l'ordre de passage : [{ t, m, n }] (n = numéro du match sur tout l'événement, finales à part).
 */
export function rundown(rec) {
  const t = rec.t;
  let g = 0;
  return t.matches.slice().sort((x, y) => x.slot - y.slot || x.court - y.court).map((m) => ({ t, m, n: m.phase === 'poule' ? ++g : null }));
}

/** Réglages modifiés en cours d'événement : durée, points, sponsor, table de marque, chrono. Matchs et scores gardés. */
export function applySettings(rec, S) {
  const t = rec.t;
  t.halfMin = S.halfMin; t.board = S.board; t.clock = S.clock || t.clock;
  for (const p of t.pools) delete p.halfMin;
  t.pts = { ...(t.pts || {}), w: S.w, d: S.d, l: S.l };
  rec.ic.sponsorPts = S.sponsor;
  for (const k of Object.keys(t.bonus || {})) t.bonus[k] = S.sponsor;
}
/** Réglages actuels d'un événement, au format de l'éditeur. */
export function settingsOfRec(rec) {
  const t = rec.t;
  return { ...IC_DEFAULTS, halfMin: t.halfMin, board: t.board || 'suivi', w: t.pts?.w ?? 3, d: t.pts?.d ?? 2, l: t.pts?.l ?? 1, sponsor: rec.ic.sponsorPts ?? 1, courts: t.courts, perTeam: t.perTeam, meet: t.meet, finals: t.finals, clock: t.clock, rest: t.rest };
}

/** Bonus sponsor d'une équipe (coché / décoché) : ajouté aux points de tournoi. */
export function setSponsor(rec, teamId, on) {
  const t = rec.t;
  t.bonus ||= {};
  if (on) t.bonus[teamId] = rec.ic.sponsorPts; else delete t.bonus[teamId];
}
/** Classement des classes : somme des points des deux équipes. */
export function classRanking(rec) {
  const pts = Object.fromEntries(rec.ic.classes.map((c) => [c.id, 0]));
  for (const row of TN.standings(rec.t)) { const team = rec.t.teams.find((x) => x.id === row.id); if (team && pts[team.classId] != null) pts[team.classId] += row.pts; }
  const rows = rec.ic.classes.map((c) => ({ ...c, pts: pts[c.id] })).sort((a, b) => b.pts - a.pts);
  rows.forEach((x, i) => { x.rank = i && rows[i - 1].pts === x.pts ? rows[i - 1].rank : i + 1; });
  return rows;
}
/** Points d'une classe dans une poule. */
export function classPts(rec, pool, classId) {
  const tm = rec.t.teams.find((x) => x.pool === pool && x.classId === classId);
  return tm ? TN.standings(rec.t, { pool }).find((x) => x.id === tm.id)?.pts || 0 : 0;
}
const poolDone = (t, pool) => { const l = t.matches.filter((m) => m.pool === pool); return l.length && l.every((m) => m.done); };
/** Vainqueur d'une poule (classe), une fois tous ses matchs joués. */
export function winnerOf(rec, pool) {
  const t = rec.t;
  if (!poolDone(t, pool)) return null;
  const top = TN.finalStandings(t).find((x) => x.pool === pool && x.rank === 1);
  return top ? t.teams.find((x) => x.id === top.id) : null;
}
/** Coach : la classe qui gagne les deux poules (sinon personne). */
export function coachClass(rec) {
  const w = rec.t.pools.map((p) => winnerOf(rec, p.id));
  return w.length === 2 && w.every(Boolean) && w[0].classId === w[1].classId ? rec.ic.classes.find((c) => c.id === w[0].classId) : null;
}
