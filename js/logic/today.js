// Séance du jour (1.13, 2.1) : présents, absents, inaptes de la classe pour AUJOURD'HUI.
// cls.today = { date: 'AAAA-MM-JJ', status: { sid: 'absent' | 'inapte' } } ; un nouveau jour repart de « tous présents ».
// 2.1 : « dispensé » et « inapte » ne font plus qu'un (Inapte). Inaptitude longue : cls.inaptes = { sid: 'AAAA-MM-JJ' }
// (inapte jusqu'à cette date incluse) ; l'élève redevient présent tout seul le lendemain.
// Tous les outils de la classe en tiennent compte (équipes, tables / rings, VMA, Kivaou, Kabaddi, montée de niveau).
import { todayISO } from '../util.js';

export const TODAY_ST = { present: 'Présent', absent: 'Absent', inapte: 'Inapte' };
export const CYCLE = ['present', 'absent', 'inapte'];

export function todayOf(cls) {
  const d = todayISO();
  if (cls.today?.date !== d) cls.today = { date: d, status: {} };
  return cls.today;
}
/** Date de fin d'une inaptitude longue encore en cours (ou null). Les dates passées sont oubliées. */
export function inapteUntil(cls, sid, d = todayISO()) {
  const u = cls?.inaptes?.[sid];
  return u && u >= d ? u : null;
}
/** Statut du jour d'un élève ('present' par défaut, et pour tout autre jour). L'ancien « dispensé » compte comme inapte. */
export const statusToday = (cls, sid) => {
  const d = todayISO();
  const st = (cls?.today?.date === d && cls.today.status[sid]) || null;
  if (st) return st === 'dispense' ? 'inapte' : st;
  return inapteUntil(cls, sid, d) ? 'inapte' : 'present';
};
/** Pratique aujourd'hui ? (ni absent, ni inapte) */
export const practices = (cls, sid) => statusToday(cls, sid) === 'present';
export function setToday(cls, sid, st) {
  const t = todayOf(cls);
  if (!st || st === 'present') { delete t.status[sid]; if (inapteUntil(cls, sid)) delete cls.inaptes[sid]; } // présent : l'inaptitude longue est levée
  else t.status[sid] = st;
}
/** Inapte jusqu'au… (date incluse) ; null = lever l'inaptitude longue. */
export function setInapteUntil(cls, sid, date) {
  cls.inaptes ??= {};
  if (date) { cls.inaptes[sid] = date; todayOf(cls).status[sid] = 'inapte'; } else delete cls.inaptes[sid];
  for (const [k, v] of Object.entries(cls.inaptes)) if (v < todayISO()) delete cls.inaptes[k]; // ménage
}
export const nextStatus = (st) => CYCLE[(CYCLE.indexOf(st === 'dispense' ? 'inapte' : st) + 1) % CYCLE.length];
export function countsToday(cls, students) {
  const c = { present: 0, absent: 0, inapte: 0 };
  for (const s of students) c[statusToday(cls, s.id)]++;
  return c;
}
/** Tirage au sort parmi les élèves qui pratiquent (sans répéter le dernier tiré si possible). */
export function draw(cls, students, last = null, rnd = Math.random) {
  const pool = students.filter((s) => practices(cls, s.id));
  const cand = pool.length > 1 ? pool.filter((s) => s.id !== last) : pool;
  return cand.length ? cand[Math.floor(rnd() * cand.length)] : null;
}
