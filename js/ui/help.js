// Aide courte (3 lignes) par outil : entrée « Aide » du menu ⋮ de chaque outil.
import { h, icon, openDialog } from './dom.js';
import { TOOLS } from '../logic/activities.js';

/** Les repères de PEPS, en 8 lignes (bas de la Prise en main). */
export const FIRST_STEPS = [
  ['menu', '☰ ouvre le menu : vos classes, les outils libres, l\'AS, les réglages.'],
  ['back', '← remonte d\'un niveau : carte → accueil de l\'outil → classe → accueil. Le bouton Précédent de la tablette fait pareil.'],
  ['calendar', 'Une classe : Carnet de bord (activités et outils), Séance du jour (appel, outils du jour), Notes, Résultats, Oublis.'],
  ['plus', 'Un outil à cartes (Tournoi, Équipes, Mario Kart…) : 🏠 Accueil, la grande tuile « + Nouvelle… », puis une carte par séance.'],
  ['pin', '📌 « Ajouter à la séance » place l\'outil dans la Séance du jour, ou dans une séance de la séquence.'],
  ['more', '⋮ en haut à droite : les actions de l\'écran (elles changent selon l\'onglet), Réglages…, Aide. Un appui long sur une carte ouvre aussi son menu.'],
  ['chrono', 'Un chrono ou un match qui tourne continue quand on quitte l\'écran : une pastille en bas permet d\'y revenir.'],
  ['cloud', 'Supprimer est immédiat, avec « Annuler » pendant 8 s. Le point en haut montre la synchro : vert = à jour, orange = à envoyer, gris = cette tablette seulement.'],
];
/**
 * 2.9 · Prise en main (nouveau collègue) : 3 étapes cochées au fur et à mesure, puis les repères.
 * Au premier lancement sur une tablette vide, et dans Réglages › Général.
 */
export async function showPriseEnMain() {
  const [{ app, go }, team] = await Promise.all([import('../app.js'), import('../sync/team.js')]);
  const body = h('div', { class: 'pem' });
  const dlg = openDialog({ title: 'Prise en main de PEPS', wide: true, body, actions: [{ label: 'Terminé', primary: true }] });
  const step = (n, done, title, text, action) => h('li', { class: `pemstep ${done ? 'done' : ''}` },
    h('span', { class: 'pemn' }, done ? '✓' : String(n)),
    h('div', { class: 'pemt' }, h('b', null, title), h('span', { class: 'muted small' }, text)), done ? null : action);
  const paint = () => {
    const ctl = app.sync;
    const connected = !!ctl?.connected, joined = !!team.teamOf(app.repo);
    const hasClasses = app.repo.list('classes').some((c) => !c.as && !c.deleted);
    const act = (label, fn) => h('button', { type: 'button', class: 'btn small primary', onClick: async () => { await fn(); paint(); } }, label);
    body.replaceChildren(
      h('ol', { class: 'pemsteps' },
        step(1, connected, 'Se connecter à Google Drive', 'Avec votre compte Google : vos données sont sauvegardées dans votre Drive et suivent sur le téléphone.', act('Se connecter', () => ctl?.connect())),
        step(2, joined, 'Rejoindre l\'équipe EPS', `Choisissez les 2 fichiers partagés par un collègue : « ${team.TEAM_FILE} » et « ${team.SHEET_NAME} ». L'AS et les raquettes deviennent communes.`,
          connected ? act('Choisir les fichiers', async () => { try { await team.joinTeam(ctl); } catch (e) { const { toast } = await import('./dom.js'); toast(e.message, { ms: 9000 }); } }) : h('span', { class: 'muted small' }, 'après l\'étape 1')),
        step(3, hasClasses, 'Importer vos classes', 'Réglages › Classes › « Importer une classe de Pronote » : PEPS montre où cliquer dans Pronote. Seuls le prénom et l\'initiale du nom sont gardés.',
          act('Y aller', () => { dlg.close(); go('settings', { tab: 'classes' }); }))),
      h('div', { class: 'ktitle', style: { margin: '14px 0 6px' } }, 'Les repères'),
      h('ul', { class: 'firststeps' }, FIRST_STEPS.map(([ic, t]) => h('li', null, h('span', { class: 'fsico' }, icon(ic, 22)), h('span', null, t)))));
  };
  paint();
  return dlg;
}
/** 2.8 (P3) · Quoi de neuf : 3 lignes, affichées une seule fois après la mise à jour. */
export const WHATS_NEW = {
  '3.6.2': [
    "Import Pronote : PEPS montre l'icône à toucher dans Pronote et lit tous les CSV (Windows, Mac, iPad…) et les classeurs Excel .xlsx. Un fichier sans prénoms est refusé.",
    "Montée de niveau, Test VMA, Terrains, Kivaou : la séance en cours se supprime aussi (⋮ de la carte ou appui long), avec « Annuler ».",
    "iPad : une bande unie en haut de l'écran, pour que la barre de la tablette ne rende plus le haut de l'appli flou.",
  ],
  '3.6.1': [
    "AS : le numéro de licence s'affiche sur la ligne de chaque inscrit, et le numéro de jeune officiel (repris d'OPUS) avec ses diplômes.",
    "Import OPUS : il ajoute licence et n° de jeune officiel, complète les cases vides, mais ne change jamais le droit à l'image ni ce qui vient du Google Sheet.",
    "Import du Google Sheet : le droit à l'image y est toujours repris.",
  ],
  '3.6': [
    "Carte de tirs : basket ou hand au choix, terrain entier (une moitié par équipe), panier et raquette redessinés. Tournoi : Déroulé aux couleurs des chasubles, « Simuler la ronde » / « Tout simuler » dans la barre.",
    "Acrosport : réglages pour tous les groupes (thème, musique, durée, règles), élèves repliables, flèches ↑ ↓, joker, figures liées 🔗 et liaisons écrites. Tour du monde : jusqu'à 10 points, « − 1 », points max à l'écran.",
    "Nom changé en le touchant en haut, réglage principal dans ⋮, note progressive par défaut, Évaluation sur téléphone une compétence à la fois ; Défis Ultimate 6e retirés.",
  ],
  '3.5': [
    "Nouvel outil Acrosport : un groupe = ses élèves, son enchaînement choisi parmi les 36 figures en photo (et des figures dynamiques), son thème, sa musique, sa durée.",
    "Les 10 règles de création se vérifient seules ou se cochent ; vous les activez, reformulez ou complétez dans la Séquence (ou ⋮). Passage : figures en grand, pénalités + / −, chrono de la durée.",
    "Correction : bilan par élève, fiche A4 du groupe ; « Envoyer à l'évaluation » propose un degré en brouillon (Gymnaste / Acrobate, Chorégraphe) que vous validez.",
  ],
  '3.4': [
    "Nouveaux outils : Carte de tirs (basket, hand : réussi ou raté sur le demi-terrain, bilan par zone), Tour du monde (TT, badminton, boxe : un point de plus à marquer à chaque tour gagné, couleur de chasuble), Défis Ultimate 6e (consignes en grand, fiches d'observation, niveau proposé que vous validez).",
    "Kivaou : le nouveau groupe reprend le parcours du groupe précédent ; seulement s'il ne reste qu'un parcours à faire pour ces élèves, c'est celui-là (jamais en mass start).",
    "Fenêtres de réglages plus compactes, en paysage comme en portrait.",
  ],
  '3.3': [
    "Chronomètre : minuteur « jusqu'à 10 h 42 », heure de fin affichée, orange puis rouge selon la durée ; petit soleil gris quand l'écran reste allumé.",
    "Kivaou propose le parcours le moins couru (toutes les formes de course) ; Équipes par niveau d'après une compétence ; Test VMA : plots par minute sur votre tour ; Défi : note progressive ; AS : import du fichier des licenciés OPUS.",
    "Tournoi et Interclasses : passes réussies / ratées, poules par niveau (étoiles), scores simulés pour essayer, et sur ordinateur un affichage pour le vidéoprojecteur.",
  ],
  '3.2.1': [
    "Onglets Correction : la ligne qu'on corrige ne bouge plus sous le doigt (« Retrier » pour refaire l'ordre) ; Kivaou : le nombre de balises trouvées se tape aussi directement.",
    "Tournoi : rotation plus équilibrée (chaque équipe joue du début à la fin, même dans une petite poule), réglages plus aérés, et dans une classe ou à l'AS on peut choisir le nombre d'équipes sans passer par l'outil Équipes.",
    "Montante-descendante : le chrono reste visible en portrait et sur téléphone ; sports en abrégé (TT, Bad…). Textes des outils raccourcis.",
  ],
  '3.2': [
    "Tournoi : poules (1 à 3) au lieu des deux tournois en parallèle, 1 à 3 terrains toujours remplis, « J'ai X minutes », matchs par équipe, jusqu'à 5 rencontres contre la même équipe, demi-finales croisées ou matchs de classement, aperçu avant de créer.",
    "Tournoi en onglets qui n'arrêtent rien : Table de marque (chrono commun ou un par terrain, déroulé à droite avec avance ou retard), Déroulé, Qui joue où, Classement, Correction ; « Ajuster la suite » si une équipe arrive ou part. Interclasses : les mêmes options.",
    "Nouvel outil Montante-descendante (individuel, duo, équipe) avec un arbitre par terrain ; Tables, Rings et Terrains peuvent placer d'après la dernière. Onglet Correction dans Kivaou, Test VMA, Kabaddi, Mario Kart, Tables et Rings. Réglages : cacher les classes de démonstration.",
  ],
  '3.1': [
    "Kivaou : six formes de course (libre, défi, répartition, mass start, relais, évaluation), chaque parcours a ses balises et son temps ; le groupe suivant est préréglé sur le précédent.",
    "Kivaou : tous les groupes sur un seul écran, une couleur par groupe, un seul temps pour un départ commun, balises saisies dès qu'un duo rentre, commentaire et « Modifier » dans ⋮.",
    "Grille « Course d'orientation 4e » dans le Projet EPS : niveau proposé d'après les boucles A, B et C faites dans Kivaou. Séance du jour : l'appel s'ouvre et se ferme librement.",
  ],
  '3.0': [
    "Séance du jour en deux temps : l'appel en grand d'abord, puis le cours ; les absents et inaptes du jour sont marqués dans l'Évaluation, le Tournoi et la Stratégie.",
    "Fiche de l'élève (toucher son prénom) : notes, absences, oublis, rôles, tables et tournois ; onglet Résultats : la classe compétence par compétence.",
    "Classes : homonymes « Ali Be. » / « Ali Bo. », « Changer de classe » en gardant les notes, l'élève arrivé est proposé pour les évaluations en cours.",
  ],
  '2.9.1': [
    "Chasubles : chaque équipe a un seul chasuble, à sa couleur (fini le chasuble orange devant celui de l'équipe).",
    "Si Google Drive n'a pas pu synchroniser depuis 7 jours, l'accueil le dit clairement : toucher pour synchroniser.",
    "Préparation de la 3.0 : une « version d'essai » séparée permettra d'essayer les nouveautés sans toucher à vos vraies données.",
  ],
  '2.9': [
    'L\'écran ne bouge plus sous le doigt ; le menu ⋮ d\'une classe change selon l\'onglet ; on fait défiler vers le bas, jamais de côté.',
    'AS : compétitions en cartes (« Handball minimes G »…) ; Interclasses : matchs numérotés 1, 2, 3… ; Séance du jour : tirage et chrono en petites icônes, « Refaire avec les présents ».',
    'Équipe EPS : l\'AS et les raquettes peuvent être communes à tous les collègues, avec un Google Sheet des appels (Réglages › Sauvegarde).',
  ],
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
    actions: [{ label: 'Compris', primary: true }] });
}

export function showHelp(type) {
  const t = TOOLS[type];
  if (!t?.help) return;
  openDialog({ title: t.label, body: h('ul', { class: 'helplist' }, t.help.map((l) => h('li', null, l))), actions: [{ label: 'Compris', primary: true }] });
}

