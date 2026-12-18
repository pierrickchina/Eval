// 3.4 — Défis Ultimate 6e (d'après la fiche « Ultimate 6e — Défis et suivi » du corpus de l'équipe) :
// exercice 1 (passes en revers), exercice 2 (niveaux 0 à 3, 7 sur 10 pour monter), défis 1 à 4 (36 points en 15 passages).
// Logique pure (tests/v34.test.mjs). Textes repris tels quels.
import { uid } from '../util.js';

export const EX1 = { title: 'Exercice 1 : les passes en revers', consigne: 'fais 30 lancers en revers à ton partenaire.', defi: 'réussir au moins 24 passes sur 30 !',
  deroule: 'en binôme, l’un lance pendant que l’autre observe et compte les passes réussies, puis vous échangez les rôles.', max: 30, goal: 24 };

export const NIV = [
  { t: 'Niveau 0', m: 'Réussir 10 passages pour arriver dans l’en-but d’arrivée sans perdre le disque.', obs: 'Les observateurs', v: 'Réussir au moins 7 tentatives sur 10 pour passer au niveau 1.', c: 'Vous avez le droit à 1 chute du disque sur l’ensemble des 10 tentatives.', s: ['En-but de départ', 'En-but d’arrivée'] },
  { t: 'Niveau 1', m: 'Réussir 10 tentatives pour rejoindre l’en-but d’arrivée sans perdre le disque.', obs: 'Les observateurs', v: 'Réussir au moins 7 tentatives sur 10 pour passer au niveau 2.', s: ['En-but de départ', 'En-but d’arrivée'] },
  { t: 'Niveau 2', m: 'Réussir 10 tentatives pour rejoindre l’en-but d’arrivée sans perdre le disque.', obs: 'L’observateur', v: 'Réussir au moins 7 tentatives sur 10 pour passer au niveau 3.', s: ['En-but de départ', 'En-but d’arrivée'] },
  { t: 'Niveau 3', m: 'Réussir 10 tentatives pour rejoindre l’en-but d’arrivée sans perdre le disque.', obs: 'L’observateur', v: 'Réussir au moins 7 tentatives sur 10 pour valider le niveau 3.', s: ['En-but de départ', 'Zone 3', 'En-but d’arrivée'] },
];
export const NIV_RULES = ['En équipe de 2, partez de l’en-but de départ et rejoignez l’en-but d’arrivée sans perdre le disque.', 'Faites au moins 4 passes avant d’attraper le disque dans l’en-but d’arrivée.', 'Interdit de courir avec le disque : dès que tu attrapes le disque, tu t’arrêtes (pied de pivot).'];
export const nivLost = (l) => [l === 0 ? 'Le disque tombe au sol ou sort des limites du terrain (sauf sur les 5 premiers passages : 1 seule chute autorisée).' : 'Le disque tombe au sol ou sort des limites du terrain.', 'Un joueur marche ou court avec le disque en main.', ...(l >= 2 ? ['Le défenseur intercepte ou touche le disque.'] : [])];
export const nivObs = (l) => (NIV[l].obs === 'L’observateur'
  ? 'L’observateur se place sur le côté du terrain, vérifie que le porteur du disque ne marche pas et note le nombre de passages réussis sur la fiche.'
  : 'Les observateurs se placent sur le côté du terrain, vérifient que le porteur du disque ne marche pas et notent le nombre de passages réussis sur la fiche.');

export const ZONES = [['Zone 1', '0 point'], ['Zone 2', '1 point'], ['Zone 3', '2 points'], ['En-but d’arrivée', '3 points']];
export const DEF = [
  { t: 'Défi 1', n: 'Niveau 0 – non réussi', j: ['Par 2 attaquants : jouez sans défenseur dans les zones 1, 2 et 3.', 'Placez 1 défenseur dans l’en-but d’arrivée.', 'Changez de défenseur après 8 passages.', 'Vous marquez les points de la zone où le disque est lancé.'], tip: 'Coup de pouce : fais le défi sans défenseur (voir avec le professeur).' },
  { t: 'Défi 2', n: 'Niveau 0 – réussi', j: ['Par 2 attaquants : jouez sans défenseur dans les zones 1 et 2.', 'À partir de la zone 3, ajoutez 1 défenseur.', 'Changez de défenseur après 8 passages.', 'Vous marquez les points de la zone où le disque est lancé.'] },
  { t: 'Défi 3', n: 'Niveau 1 – réussi', j: ['Par 2 attaquants : jouez sans défenseur dans la zone 1.', 'À partir de la zone 2, ajoutez 1 défenseur.', 'Changez de défenseur après 8 passages.', 'Vous marquez les points de la zone où le disque est lancé.'] },
  { t: 'Défi 4', n: 'Niveaux 2 et 3 – réussis', j: ['Par 2 attaquants contre 1 défenseur sur tout le terrain.', 'Changez de défenseur après 8 passages.', 'Vous marquez les points de la zone où le disque est lancé.'] },
];
export const DEF_MISSION = 'faire 15 passages et avancer vers l’en-but d’arrivée sans perdre le disque.';
export const DEF_RULES = ['Si le disque tombe, sort du terrain, est intercepté ou si le porteur marche avec le disque : repartez de l’en-but de départ.', 'Le défenseur ne doit jamais toucher l’attaquant et doit rester à 1 m minimum.', 'Si le défenseur fait une faute, reprenez à l’endroit de la faute.', 'Changement de défenseur au bout de 8 passages.'];
export const DEF_OBS = 'vérifie que le porteur ne marche pas et qu’il n’y a pas de contact. Annonce les fautes avec les signes et compte les points.';
export const DEF_GOAL = 36;

/** Résultat d'un temps de l'exercice 2 (sur 10) : vert ≥ 7, jaune 5-6, rouge < 5. */
export const smiley = (p) => (p >= 7 ? ['g', 'Vert', 'passe au niveau au-dessus'] : p >= 5 ? ['y', 'Jaune', 'garde le même niveau et améliore ton score'] : ['r', 'Rouge', 'passe au niveau en dessous']);
export const nextLvl = (l, p) => (p >= 7 ? Math.min(3, l + 1) : p >= 5 ? l : Math.max(0, l - 1));
/** Défi conseillé (0 à 3 → Défi 1 à 4) d'après le niveau et le résultat du temps 2. */
export function suggestDefi(l, p) { const f = (x) => (x >= 2 ? 3 : x + 1); return p >= 7 ? f(l) : (l === 0 ? 0 : f(l - 1)); }

export const ultOf = (act) => (act.ult6 ??= { sessions: [], levels: {} });
export const newSession = (date) => ({ id: uid(), date, fiches: {} });
/** Niveau de départ d'un élève : celui validé par le professeur (0 au début). */
export const levelOf = (U, sid) => U.levels[sid] ?? 0;
/** Fiche vide d'un élève pour une séance : niveau du temps 1 = niveau validé. */
export const blankFiche = (U, sid) => ({ ex1: null, l1: levelOf(U, sid), p1: null, l2: null, p2: null, defi: null, pts: null, won: false });
/** Niveau conseillé au temps 2 (d'après le temps 1). */
export const l2Of = (f) => (f.l2 != null ? f.l2 : f.p1 == null ? f.l1 : nextLvl(f.l1, f.p1));
/** Niveau proposé pour la suite d'après une fiche (dernier temps saisi), ou null. */
export function proposedOf(f) {
  if (!f) return null;
  if (f.p2 != null) return nextLvl(l2Of(f), f.p2);
  if (f.p1 != null) return nextLvl(f.l1, f.p1);
  return null;
}
/** Dernière fiche remplie d'un élève (par date de séance). */
export function lastFiche(U, sid) {
  const ses = [...U.sessions].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  for (const s of ses) if (s.fiches[sid] && proposedOf(s.fiches[sid]) != null) return { s, f: s.fiches[sid] };
  return null;
}
