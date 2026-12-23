# CLAUDE.md — consignes pour travailler sur PEPS

Lu automatiquement par Claude Code au début de chaque session. Détails : `PASSATION.md` (vue d'ensemble, état, à faire) puis `FICHE-REPRISE.md` (fonctions et données, version par version).

## Le projet
PEPS = application web hors connexion (PWA) pour un enseignant d'EPS de collège (Le Pré-Saint-Gervais). JS vanilla en modules ES, **aucun build, aucune dépendance à l'exécution**. Publiée par GitHub Pages depuis `main` : https://pierrickchina.github.io/Eval/

## L'utilisateur
- Enseignant d'EPS, **pas programmeur** : réponses en **français**, langage simple, directes et concrètes ; expliquer ce que ça change pour lui, pas le code.
- Cycle : nouvelles idées → on discute → bilan (liste numérotée) → il dit « go » → code. Petites corrections évidentes : faire directement. Poser une question seulement si le choix change vraiment le résultat.
- Priorité absolue : **ergonomie** (tablette Samsung au doigt, paysage 1280 × 800 et portrait ; téléphone < 600 px sans changer la tablette), lisible, joli, rapide en cours. Un écran = une page.

## Règles impératives
- **Élèves** : jamais de nom complet, prénom + initiale seulement (données de test comprises). Ne jamais recopier noms, téléphones ou dates de naissance venant de ses fichiers.
- **Google Drive de l'enseignant** (s'il est connecté) : lecture libre ; **jamais** créer, modifier, déplacer ou supprimer sans demande explicite et validation ; citer les documents utilisés.
- **OAuth** : seul l'ID client (public) est dans le code. Ne jamais demander ni stocker de secret client.
- Jamais de personnage protégé dessiné (Mario…) : les images Mario Kart viennent de ses fiches.
- Reprendre **exactement** ses documents quand il le demande (tableaux Coaching, fiche Stratégie : mêmes termes, couleurs, symboles).

## À chaque livraison
1. Changer la version à **3 endroits** : `VERSION` dans `sw.js` (`eps-eval-vX.Y`), `window.__APP_VERSION` dans `js/main.js`, valeur de secours dans `js/ui/settings.js` (`window.__APP_VERSION || 'X.Y'`).
2. Tout **nouveau fichier** (js, image, police) → liste `ASSETS` de `sw.js`, sinon il manque hors connexion.
3. Vérifier : `npm run lint`, `npm test` (unitaires), e2e ciblés (`node tests/e2eN.mjs`, serveur `npm run serve` lancé), captures `node tools/harness.mjs shots both "<filtre>"` (+ `phone`).
4. Mettre à jour `README.md` (« Nouveautés »), `FICHE-REPRISE.md` (section de la version) et `PASSATION.md` (état / à faire).
5. Commit en français, puis publier sur `main` (GitHub Pages se met à jour en ~1 min). Dans l'appli : Réglages › Général › « Rechercher une mise à jour ».

## Repères de code
- Routeur `js/app.js` (`go`, `back`, `treeParent`) ; base commune des outils `js/ui/kit.js` (`toolScreen`, `toolMenu`, `block`, `sessionCards`…) ; accueil + onglets d'outil `js/ui/instances.js` ; menu ☰ `js/ui/drawer.js`.
- Logique sans DOM dans `js/logic/` (testée en Node) ; écrans dans `js/ui/` (un fichier par outil) ; synchro Drive `js/sync/`.
- CSS unique `css/style.css`, rangé par écran, ajouts de chaque version en fin de fichier (`/* ===== 2.4 ===== */`), téléphone dans `@media (max-width: 599px)`.
- Commentaires du code en français.

## Charte pour tout nouvel outil (2.9)
Un nouvel outil doit ressembler aux autres, sans exception :
- **Écran** : `toolScreen` (kit.js) ; un écran = une page ; on défile **vers le bas**, jamais de côté (tablette paysage, portrait, téléphone < 600 px).
- **Cartes** : accueil 🏠 + grande tuile « + Nouvelle… » en tête (`sessionCards` + `newTile`) ; rien n'est créé tout seul ; une carte ouverte = un onglet à côté d'« Accueil » ; appui long = menu de la carte.
- **Menu ⋮** (`toolMenu`) : les actions de l'écran **selon l'onglet**, puis Réglages…, Enregistrer comme préréglage, Aide (3 lignes dans `TOOLS[type].help`). Le nom et la date se changent en les touchant, pas dans les réglages.
- **Stable sous le doigt** : ce qu'on touche ne bouge pas (compteurs à place fixe, texte des cases de taille fixe en classe `fit`) ; rien ne s'ouvre par-dessus un mode élève.
- **Suppression** immédiate avec « Annuler » 8 s, sur **toutes** les cartes, séance en cours comprise (ajouter l'outil à `tests/e2e36.mjs`) ; remise à zéro = confirmation.
- **Données** : rangées dans l'activité de la classe (ou outil libre) ; un changement de format ou d'emplacement = annoncé + migration ; ce qui doit être commun à l'équipe passe par `js/sync/team.js`.
- **Icône** : un trait simple 24 × 24 dans `ICONS` (dom.js), lisible en 18 px ; jamais de personnage protégé.
- **Élèves** : prénom + initiale seulement, partout (exports et Sheets compris).
- **Avant, pendant, après** (3.2) : chaque outil est pensé pour la préparation, le cours et l'après-cours. S'il garde des résultats, il a un onglet **Correction** : corriger, ajouter un oubli, supprimer, et changer les réglages sans perdre temps ni noms (tout se recalcule).
- **Livraison** : `ASSETS` de sw.js, aide, « Quoi de neuf », test e2e, captures tablette + téléphone.
