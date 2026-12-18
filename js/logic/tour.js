// 3.4 — Tour du monde (tennis de table, badminton, boxe) : chaque tour gagné fait monter le nombre de points à marquer
// (1 point au départ, jusqu'à 6), avec la couleur de chasuble du palier. Logique pure (tests/v34.test.mjs).
import { uid } from '../util.js';

/** Couleur de chasuble de chaque palier (1 point, 2 points…). */
export const LEVEL_COLORS = ['sans', 'jaune', 'vert', 'bleu-clair', 'orange', 'rouge', 'violet', 'noir', 'rose', 'bleu-fonce'];
export const TOUR_DEFAULT = { max: 10 }; // 3.6 : jusqu'à 10 (une couleur de chasuble par palier)

export const newSession = (date, players, max = 10) => ({ id: uid(), date, max, players: [...players], tours: {}, log: [] });
/** Points à marquer pour un joueur qui a gagné `tours` tours : 1, 2, 3… jusqu'au maximum. */
export const pointsFor = (tours, max = 6) => Math.min(max, (tours || 0) + 1);
export const colorFor = (tours, max = 6) => LEVEL_COLORS[pointsFor(tours, max) - 1] || LEVEL_COLORS.at(-1);

export function win(s, sid) { s.tours[sid] = (s.tours[sid] || 0) + 1; s.log.push(sid); }
/** Retire un tour à un joueur (pastille « − 1 ») ; son dernier tour sort du journal. */
export function lose(s, sid) { if (!s.tours[sid]) return false; s.tours[sid]--; const i = s.log.lastIndexOf(sid); if (i >= 0) s.log.splice(i, 1); return true; }
export function undo(s) { const sid = s.log.pop(); if (sid && s.tours[sid]) s.tours[sid]--; return sid || null; }
/** Correction : nombre de tours d'un joueur (le journal garde la trace pour « Annuler »). */
export function setTours(s, sid, n) { s.tours[sid] = Math.max(0, n); s.log = s.log.filter((x) => x !== sid); for (let i = 0; i < s.tours[sid]; i++) s.log.push(sid); }
/** Classement : tours gagnés, ex aequo au même rang. */
export function ranking(s) {
  const rows = s.players.map((sid) => ({ sid, tours: s.tours[sid] || 0 })).sort((a, b) => b.tours - a.tours);
  rows.forEach((x, i) => { x.rank = i && rows[i - 1].tours === x.tours ? rows[i - 1].rank : i + 1; });
  return rows;
}
