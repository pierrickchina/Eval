// Petits repères à côté du prénom : badge de chaque rôle certifié dans l'activité (1.13 : arbitre, juge-spectateur, coach),
// en bronze / argent / or.
import { h, icon } from './dom.js';
import { badgesOf } from '../logic/arbitre.js';
import { plansOf } from '../data/schema.js';
import { statusToday } from '../logic/today.js';

export function whistleBadge(act, sid, size = 16) {
  const list = act?.arbitre?.roles ? badgesOf(act.arbitre, sid) : [];
  if (!list.length) return null;
  return h('span', { class: 'rolebadges' }, list.map((b) => h('i', { class: `whistle ${b.metal.name}`, title: b.title, style: { '--w': b.metal.color } }, icon(b.icon, size))));
}

/** 3.0 : « ABS » ou « inap » à côté du prénom, d'après l'appel du jour (null si l'élève pratique). Rien n'est enregistré. */
export function dayTag(cls, sid) {
  const st = statusToday(cls, sid);
  return st === 'present' ? null : h('span', { class: `daytag ${st}`, title: st === 'absent' ? "Absent aujourd'hui" : "Inapte aujourd'hui" }, st === 'absent' ? 'ABS' : 'inap');
}

/** 2.1 : pastilles PAP / PAI / PPS à côté du prénom (null s'il n'y en a pas). */
export function planBadges(s) {
  const list = plansOf(s);
  return list.length ? h('span', { class: 'plans' }, list.map((p) => h('i', { class: `plan p-${p.toLowerCase()}`, title: p }, p))) : null;
}
