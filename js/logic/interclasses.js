// Interclasses (outil libre) : chaque classe = un club à deux équipes, deux tournois sur un même terrain (ou deux),
// classement V / N / D + bonus sponsor, titres de l'événement (d'après les mails de l'équipe EPS).
import { uid } from '../util.js';
import * as TN from './tournament.js';

export const IC_SPORTS = {
  ultimate: { label: 'Ultimate', levels: ['6e', '4e'], tourneys: ['Frisbee', 'Disque'], sport: 'ultimate' }, // tournoi 1 orange, tournoi 2 violet (CSS side-A / side-B)
  basket: { label: 'Basket', levels: ['5e', '3e'], tourneys: ['Filles', 'Garçons'], sport: 'basket' },
};
export const titlesFor = (sport, level) => (sport === 'ultimate'
  ? { best: `Meilleure équipe Ultimate ${level}`, mvp: 'Le disque d\'or', fair: 'L\'ultime « mate »', coach: 'L\'ultime Coach' }
  : { best: `Meilleure équipe Basket ${level}`, mvp: 'JJR MVP', fair: 'JJR Fair-play', coach: 'JJR Coach of the year' });
const COLORS = ['rouge', 'bleu-clair', 'jaune', 'vert', 'orange', 'violet', 'rose', 'bleu-fonce', 'noir'];

/** Crée l'événement et ses deux tournois (une équipe par classe dans chacun). */
export function newInterclasses({ name, date, sport, level, classes, shared = true, settings = {}, sponsorPts = 1 }) {
  const S = IC_SPORTS[sport];
  const cls = classes.map((c, i) => ({ id: uid(), name: c, color: COLORS[i % COLORS.length] }));
  const pairId = uid();
  const ts = S.tourneys.map((tn, k) => {
    const teams = cls.map((c) => ({ id: uid(), name: c.name, color: c.color, classId: c.id }));
    const t = TN.newTournament({ name: `${name} · ${tn}`, date, teams, scope: 'ic', pairId, side: k ? 'B' : 'A', settings: { sport: S.sport, board: 'suivi', halfMin: 6, ...settings } });
    t.shared = shared; t.label = tn; t.bonus = {};
    return t;
  });
  mirrorSchedule(ts);
  if (shared && settings.equalize !== false) {
    const [a, b] = ts; const many = a.matches.length > b.matches.length ? a : b.matches.length > a.matches.length ? b : null;
    if (many) many.halfMin = TN.equalizedMinutes(a.halfMin, Math.min(a.matches.length, b.matches.length), Math.max(a.matches.length, b.matches.length));
  }
  return { ic: { id: uid(), name, date, sport, level, classes: cls, sponsorPts, titles: { fair: null, mvpF: '', mvpG: '' }, proj: 'sec', createdAt: Date.now() }, ts };
}
/**
 * 2.6 · Même ordre des rencontres dans les deux tournois : 4A–4B au frisbee est suivi de 4A–4B au disque.
 * Le 2e tournoi reprend le calendrier du 1er (mêmes classes, mêmes arbitres), équipe par équipe.
 */
export function mirrorSchedule(ts) {
  const [a, b] = ts;
  if (!a || !b || a.teams.length !== b.teams.length) return;
  const clsOf = Object.fromEntries(a.teams.map((x) => [x.id, x.classId]));
  const inB = Object.fromEntries(b.teams.map((x) => [x.classId, x.id]));
  const map = (id) => (id ? inB[clsOf[id]] || null : null);
  b.matches = a.matches.map((m) => ({ ...JSON.parse(JSON.stringify(m)), id: uid(), a: map(m.a), b: map(m.b), ref: map(m.ref), sa: 0, sb: 0, log: [], done: false }));
}

/**
 * 2.6 · Déroulé complet de l'événement, dans l'ordre de passage : [{ t, m, n }] (n = numéro du match dans son tournoi).
 * Un seul terrain : les tournois alternent (1er tournoi d'abord) ; deux terrains : créneau par créneau.
 */
export function rundown(rec) {
  const lists = rec.ts.map((t) => t.matches.slice().sort((x, y) => x.slot - y.slot || x.court - y.court).map((m, i) => ({ t, m, n: i + 1 })));
  const out = [];
  if (rec.ts[0]?.shared) {
    const idx = lists.map(() => 0);
    while (lists.some((l, k) => idx[k] < l.length)) lists.forEach((l, k) => { if (idx[k] < l.length) out.push(l[idx[k]++]); });
    return out;
  }
  return lists.flat().sort((x, y) => x.m.slot - y.m.slot || String(x.t.side).localeCompare(String(y.t.side)) || x.m.court - y.m.court);
}

/** 2.6 · Réglages modifiés en cours d'événement : durée, points, sponsor, table de marque. Matchs et scores gardés. */
export function applySettings(rec, S) {
  for (const t of rec.ts) {
    t.halfMin = S.halfMin; t.board = S.board;
    t.pts = { ...(t.pts || {}), w: S.w, d: S.d, l: S.l };
  }
  const [a, b] = rec.ts;
  if (a && b && a.shared && S.equalize && a.matches.length !== b.matches.length) {
    const many = a.matches.length > b.matches.length ? a : b;
    many.halfMin = TN.equalizedMinutes(S.halfMin, Math.min(a.matches.length, b.matches.length), Math.max(a.matches.length, b.matches.length));
  }
  rec.ic.sponsorPts = S.sponsor;
  for (const t of rec.ts) for (const k of Object.keys(t.bonus || {})) t.bonus[k] = S.sponsor;
}
/** Réglages actuels d'un événement, au format de l'éditeur. */
export function settingsOfRec(rec) {
  const t = rec.ts[0];
  return { halfMin: Math.max(...rec.ts.map((x) => x.halfMin)), board: t.board || 'suivi', w: t.pts?.w ?? 3, d: t.pts?.d ?? 2, l: t.pts?.l ?? 1, sponsor: rec.ic.sponsorPts ?? 1, equalize: rec.ts.some((x) => x.halfMin !== t.halfMin), shared: !!t.shared };
}

/** Bonus sponsor d'une équipe (coché / décoché) : ajouté aux points de tournoi. */
export function setSponsor(rec, t, teamId, on) {
  t.bonus ||= {};
  if (on) t.bonus[teamId] = rec.ic.sponsorPts; else delete t.bonus[teamId];
}
/** Classement des classes : somme des points des deux équipes. */
export function classRanking(rec) {
  const pts = Object.fromEntries(rec.ic.classes.map((c) => [c.id, 0]));
  for (const t of rec.ts) for (const row of TN.standings(t)) { const team = t.teams.find((x) => x.id === row.id); if (team && pts[team.classId] != null) pts[team.classId] += row.pts; }
  const rows = rec.ic.classes.map((c) => ({ ...c, pts: pts[c.id] })).sort((a, b) => b.pts - a.pts);
  rows.forEach((x, i) => { x.rank = i && rows[i - 1].pts === x.pts ? rows[i - 1].rank : i + 1; });
  return rows;
}
const done = (t) => t.matches.length && t.matches.every((m) => m.done);
/** Vainqueur d'un tournoi (classe), une fois tous ses matchs joués. */
export function winnerOf(t) {
  if (!done(t)) return null;
  const top = TN.finalStandings(t)[0];
  return top ? t.teams.find((x) => x.id === top.id) : null;
}
/** Coach : la classe qui gagne les deux tournois (sinon personne). */
export function coachClass(rec) {
  const w = rec.ts.map(winnerOf);
  return w.every(Boolean) && w[0].classId === w[1].classId ? rec.ic.classes.find((c) => c.id === w[0].classId) : null;
}
/** Matchs à venir dans l'ordre de passage (alternance si terrain partagé). */
export function upcoming(rec, n = 4) {
  const q = rec.ts.map((t) => t.matches.filter((m) => !m.done && m.a && m.b).sort((a, b) => a.slot - b.slot || a.court - b.court).map((m) => ({ t, m })));
  const shared = rec.ts[0]?.shared;
  if (!shared) return q.flat().sort((a, b) => a.m.slot - b.m.slot).slice(0, n);
  const first = TN.sharedTurn(rec.ts);
  const order = first === rec.ts[1] ? [1, 0] : [0, 1];
  const out = [];
  const idx = [0, 0];
  while (out.length < n && (idx[0] < q[0].length || idx[1] < q[1].length)) for (const k of order) if (idx[k] < q[k].length && out.length < n) out.push(q[k][idx[k]++]);
  return out;
}
