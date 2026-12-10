// Aide courte (3 lignes) par outil : entrée « Aide » du menu ⋮ de chaque outil.
import { h, icon, openDialog } from './dom.js';
import { TOOLS } from '../logic/activities.js';

/** 2.8 (P4) · Premiers pas : la façon de se repérer dans PEPS, en 8 lignes (menu ☰ › Premiers pas). */
export const FIRST_STEPS = [
  ['menu', '☰ ouvre le menu : vos classes, les outils libres, les réglages, et cette page.'],
  ['back', '← remonte d\'un niveau : carte → accueil de l\'outil → classe → accueil. Le bouton Précédent de la tablette fait pareil.'],
  ['calendar', 'Une classe : Carnet de bord (activités et outils), Séance du jour (appel, outils du jour), Notes, Résultats, Oublis.'],
  ['plus', 'Un outil à cartes (Tournoi, Équipes, Mario Kart…) : 🏠 Accueil, la grande tuile « + Nouvelle… », puis une carte par séance. Il s\'ouvre sur la carte du jour.'],
  ['pin', '📌 « Ajouter à la séance » place l\'outil dans la Séance du jour, ou dans une séance de la séquence.'],
  ['more', '⋮ en haut à droite : les actions de l\'outil, Réglages…, Aide. Un appui long sur une carte ouvre aussi son menu.'],
  ['chrono', 'Un chrono ou un match qui tourne continue quand on quitte l\'écran : une pastille en bas permet d\'y revenir.'],
  ['cloud', 'Supprimer est immédiat, avec « Annuler » pendant 8 s. Le point en haut montre la synchro : vert = à jour, orange = à envoyer, gris = cette tablette seulement.'],
];
export function showFirstSteps() {
  openDialog({ title: 'Premiers pas', wide: true, body: h('ul', { class: 'firststeps' }, FIRST_STEPS.map(([ic, t]) => h('li', null, h('span', { class: 'fsico' }, icon(ic, 22)), h('span', null, t)))),
    actions: [{ label: 'Compris', primary: true }] });
}
/** 2.8 (P3) · Quoi de neuf : 3 lignes, affichées une seule fois après la mise à jour. */
export const WHATS_NEW = {
  '2.8': [
    'Tous les outils se ressemblent : ← ramène à l\'accueil de l\'outil puis à la classe, et « + Nouvelle… » est une grande tuile en tête.',
    'Le temps continue quand on quitte l\'écran (table de marque, Mario Kart, Kabaddi), avec une pastille pour y revenir ; le point en haut montre la synchro.',
    'Favori = ♥, textes plus grands, synchro plus sûre entre tablette et téléphone. Tout est expliqué dans ☰ › Premiers pas.',
  ],
};
export function showWhatsNew(version) {
  const lines = WHATS_NEW[version];
  if (!lines) return;
  openDialog({ title: `Quoi de neuf dans PEPS ${version}`, body: h('ul', { class: 'helplist' }, lines.map((l) => h('li', null, l))),
    actions: [{ label: 'Premiers pas', onClick: () => { setTimeout(showFirstSteps, 0); } }, { label: 'Compris', primary: true }] });
}

export function showHelp(type) {
  const t = TOOLS[type];
  if (!t?.help) return;
  openDialog({ title: t.label, body: h('ul', { class: 'helplist' }, t.help.map((l) => h('li', null, l))), actions: [{ label: 'Compris', primary: true }] });
}

