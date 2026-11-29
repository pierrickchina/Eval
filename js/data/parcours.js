// 2.1 — Sécurité et formes de pratique scolaire (FPS) reprises du document « Parcours de formation » de l'équipe EPS
// (diapositives exportées en images dans img/pf/). Rangées par activité et par niveau ; 'all' = tous les niveaux.
// Ces contenus pré-remplissent les sections Sécurité et FPS des modèles d'activité (Réglages › Modèles).
const P = (...n) => n.map((x) => `img/pf/p${x}.jpg`);

export const SECU_GENERALE = P(2);

export const PARCOURS = [
  { name: 'Jeux athlétiques', re: /jeux ath|mario ?kart/, secu: P(5), fps: { all: P(4), '6e': P(6, 7, 8, 9, 10), '5e': P(11, 12) } },
  { name: 'Duathlon', re: /duathlon/, secu: P(14), fps: { all: P(13, 15, 16, 17, 18) } },
  { name: 'Circuit training', re: /circuit|\bct\b|renfo/, secu: P(22), fps: { all: P(21, 23, 24, 25) } },
  { name: 'Savoir nager', re: /nag|natation|piscine/, secu: P(29), fps: { all: P(28, 30, 31, 32) } },
  { name: 'Danse', re: /danse/, secu: P(35), fps: { all: P(34), '5e': P(36), '4e': P(38, 39) } },
  { name: 'Acrosport', re: /acro/, secu: P(42), fps: { all: P(41, 43, 44) } },
  { name: 'Gymnastique', re: /gym/, secu: P(47), fps: { all: P(46, 48) } },
  { name: 'Basket', re: /basket/, secu: P(52), fps: { all: P(51), '5e': P(53, 54, 55, 56, 57), '3e': P(58, 59, 60, 61, 62) } },
  { name: 'Ultimate', re: /ultimate|frisbee/, secu: P(64), fps: { all: P(63, 65, 66, 68, 69, 70, 71) } },
  { name: 'Tennis de table', re: /tennis de table|ping|\btt\b/, secu: P(75), fps: { all: P(73, 74), '6e': P(76), '5e': P(78), '4e': P(80), '3e': P(82, 83, 84) } },
  { name: 'Boxe française', re: /boxe|\bbf\b/, secu: P(87), fps: { all: P(86), '4e': P(89, 90, 91, 92, 93, 94, 95, 96), '3e': P(98, 99, 100) } },
  { name: 'Lutte', re: /lutte/, secu: P(102), fps: { all: P(101, 103, 104, 105) } },
];

const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
/** Fiche du Parcours de formation pour un nom d'activité (ou null). */
export const parcoursOf = (name) => PARCOURS.find((p) => p.re.test(norm(name))) || null;
/** Images de sécurité d'une activité (générale + activité). */
export const secuImages = (name) => { const p = parcoursOf(name); return p ? p.secu : []; };
/** Images FPS d'une activité pour un niveau (communes + propres au niveau). */
export function fpsImages(name, level) {
  const p = parcoursOf(name); if (!p) return [];
  return [...(p.fps.all || []), ...(level && p.fps[level] ? p.fps[level] : [])];
}
/** Toutes les images (pour la mise en cache hors connexion). */
export const ALL_PF_IMAGES = [...new Set([...SECU_GENERALE, ...PARCOURS.flatMap((p) => [...p.secu, ...Object.values(p.fps).flat()])])];
