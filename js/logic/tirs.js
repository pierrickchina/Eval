// 3.4 — Cartes de tirs (basket, hand) : où l'élève tire, réussi ou raté, bilan par zone. Logique pure (tests/v34.test.mjs).
// Coordonnées d'un tir : x en largeur (0 → 1), y en profondeur depuis la ligne de fond du panier visé (0 → 1), dans le demi-terrain
// de son équipe : side 0 = équipe A (moitié gauche), 1 = équipe B (moitié droite) — 3.6, terrain entier.
import { uid } from '../util.js';

export const SPORTS = {
  basket: { label: 'Basket', W: 15, D: 14, zones: { int: 'Raquette', mi: 'Mi-distance', ext: 'À 3 points' } },
  hand: { label: 'Hand', W: 20, D: 20, zones: { aile: 'Aile', pres: '6 à 9 m', loin: '9 m et plus' } },
};
export const ZONE_KEYS = (sport) => Object.keys(SPORTS[sport].zones);

/** Zone d'un tir d'après sa position (mètres calculés sur le demi-terrain). */
export function zoneOf(sport, x, y) {
  const S = SPORTS[sport];
  const mx = x * S.W, my = y * S.D;
  if (sport === 'basket') {
    if (Math.abs(mx - 7.5) <= 2.45 && my <= 5.8) return 'int';
    const corner = my <= 2.99 && Math.abs(mx - 7.5) >= 6.6;
    return corner || Math.hypot(mx - 7.5, my - 1.575) >= 6.75 ? 'ext' : 'mi';
  }
  const dx = Math.max(0, Math.abs(mx - 10) - 1.5); // distance au but (poteaux à 8,5 m et 11,5 m)
  if (Math.hypot(dx, my) >= 9) return 'loin';
  return Math.abs(mx - 10) > 6 && my < 5 ? 'aile' : 'pres';
}

export const newSession = (date, sport) => ({ id: uid(), date, sport, shots: [], who: null, teams: ['Équipe A', 'Équipe B'], names: false });
export function addShot(s, x, y, ok, sid = null, side = 0) {
  const t = { id: uid(), sid, side, x: Math.round(x * 1000) / 1000, y: Math.round(y * 1000) / 1000, ok: !!ok, zone: zoneOf(s.sport, x, y) };
  s.shots.push(t);
  return t;
}
/** Tir oublié, ajouté après coup (sans position : au milieu de sa zone). */
export function addForgotten(s, sid, zone, ok, side = 0) {
  const at = { basket: { int: [0.5, 0.2], mi: [0.5, 0.42], ext: [0.5, 0.7] }, hand: { aile: [0.08, 0.12], pres: [0.5, 0.38], loin: [0.5, 0.6] } }[s.sport][zone];
  const t = addShot(s, at[0], at[1], ok, sid, side);
  t.zone = zone; t.late = true;
  return t;
}

/** Bilan : { n, ok, pct, zones: { clé: { n, ok, pct } } } pour une liste de tirs. */
export function stats(sport, shots) {
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : null);
  const zones = Object.fromEntries(ZONE_KEYS(sport).map((k) => { const l = shots.filter((t) => t.zone === k); const ok = l.filter((t) => t.ok).length; return [k, { n: l.length, ok, pct: pct(ok, l.length) }]; }));
  const ok = shots.filter((t) => t.ok).length;
  return { n: shots.length, ok, pct: pct(ok, shots.length), zones };
}
/** Bilan par équipe (côté du terrain). */
export const sideOf = (t) => t.side || 0;
export const byTeam = (s) => [0, 1].map((k) => ({ side: k, name: (s.teams || [])[k] || `Équipe ${'AB'[k]}`, ...stats(s.sport, s.shots.filter((t) => sideOf(t) === k)) }));
/** Bilan par tireur (ordre d'arrivée), les tirs sans tireur sous « Équipe ». */
export function byShooter(s) {
  const ids = [...new Set(s.shots.map((t) => t.sid || ''))];
  return ids.map((sid) => ({ sid: sid || null, ...stats(s.sport, s.shots.filter((t) => (t.sid || '') === sid)) }));
}
