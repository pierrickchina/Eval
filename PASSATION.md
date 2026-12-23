# PEPS — document de passation (version 2.9.1, 11 décembre 2026)

Passage du développement de claude.ai (conversation du projet « EPS ») vers **Claude Code**.
À lire avec `CLAUDE.md` (consignes courtes, lues automatiquement) et `FICHE-REPRISE.md` (détail technique par version).

---

## 1. En bref

| | |
|---|---|
| **Quoi** | Application web hors connexion (PWA) pour l'EPS au collège Jean-Jacques Rousseau (Le Pré-Saint-Gervais) : évaluation, carnet de classe, séance du jour, séquences, une trentaine d'outils de cours, AS. |
| **Pour qui** | Un enseignant d'EPS (coordonnateur, AS handball), puis ses collègues. Il n'est pas programmeur. |
| **Où** | Dépôt `pierrickchina/Eval`, branche `main`, publiée par GitHub Pages : https://pierrickchina.github.io/Eval/ |
| **Appareils** | Tablette Samsung (paysage 1280 × 800 et portrait), au doigt ; téléphone (< 600 px) ; jamais d'ordinateur devant les élèves. |
| **Technique** | HTML / CSS / JavaScript pur (modules ES), **sans build ni dépendance** à l'exécution. IndexedDB, service worker, synchro Google Drive facultative. |
| **Taille** | ≈ 17 500 lignes (JS + CSS), 201 tests unitaires, 27 parcours de bout en bout (Playwright). |
| **Version en ligne** | 2.8 (commit `4b173df`, 10/12/2026), vérifiée en ligne. |

---

## 2. Structure des fichiers

```
index.html                 page unique ; charge js/main.js
manifest.webmanifest       installation sur Android (nom, icônes, plein écran)
sw.js                      service worker : VERSION + liste ASSETS (cache hors connexion)
confidentialite.html       règles de confidentialité (exigée par Google pour Drive)
CLAUDE.md                  consignes pour Claude Code
PASSATION.md               ce document
FICHE-REPRISE.md           détail technique, version par version (2.0 → 2.4)
README.md                  installation, Drive, nouveautés de chaque version, tests, décisions
package.json               scripts : serve, test, e2e, lint, shots (outils de dev seulement)
eslint.config.mjs          règles de lint
.gitignore                 node_modules/, shots/

css/style.css              tout le style (≈ 2 200 lignes), rangé par écran ; ajouts de version en fin ; téléphone en @media (max-width: 599px)
fonts/                     DejaVu (PDF)
icons/                     icônes de l'appli (192, 512, maskable, apple-touch, logo.svg)
img/                       images de l'enseignant : boxe/, duathlon/, exos/ (circuit training), fiches/, mk/ (Mario Kart), pf/ (parcours de formation), strat/ (symboles de la fiche Stratégie)

js/main.js                 démarrage, __APP_VERSION, enregistrement du service worker
js/app.js                  routeur : registerView, go, back, goBack (bouton Précédent Android), treeParent (arborescence), pile d'écrans
js/util.js                 petites fonctions communes

js/data/                   modèle et stockage
  schema.js                élève { id, first, initial, active, gender? }, studentLabel…
  db.js · repo.js          IndexedDB + cache mémoire (save/get/list/getMeta/setMeta) ; meta partagées vs LOCAL_META (propres à l'appareil)
  exercises.js · ctplus.js données Circuit training (exercices, circuits de l'équipe, PROJECTS = tableaux 8/12 min, quiz, conseils)
  library.js · parcours.js bibliothèque de grilles, parcours de formation

js/logic/                  règles métier SANS DOM (testées en Node)
  model.js scoring.js evaluation.js history.js results.js selfeval.js   évaluation et notes
  activities.js            registre des outils (TOOLS), outils par activité, currentAct (★)
  actmodels.js             modèles d'activité par niveau (Réglages › Modèles)
  classes.js today.js sequence.js    classes, séance du jour, séquences
  teams.js tournament.js interclasses.js   équipes / groupes / clubs, tournois
  intervals.js clock.js    chronos, circuit (totalOf, presets)
  kabaddi.js mariokart.js kivaou.js ladder.js montee.js vma.js perf.js arbitre.js strategie.js as.js   outils

js/sync/                   Google Drive
  drive.js                 Google Identity Services, scope drive.file, dossier « PEPS », fichier peps-sauvegarde.json, DEFAULT_CLIENT_ID
  engine.js                plan de synchro (toLocal / toRemote / conflits), fusion des évaluations cellule par cellule
  controller.js            déclencheurs (démarrage, modif, retour réseau, quitter), état affiché, connexion / déconnexion

js/import/                 csv.js xlsx.js mapper.js (listes d'élèves), pronote.js, trame.js (.docx Trame EPS), xlsxWrite.js (exports)

js/ui/                     écrans (un fichier par outil)
  kit.js                   BASE COMMUNE : toolScreen, toolMenu, settingsDialog, block, sessionCards, stepper, seg, optRow…
  dom.js                   h(), btn, openDialog, toast, confirmDialog, ICONS
  foundations.js           thèmes, sons, vibrations, bandeau coloré de classe
  drawer.js                menu ☰ (2.4)
  instances.js             accueil d'outil + onglets temporaires + bouton 📌 « Ajouter à la séance » (2.4)
  presets.js               préréglages de l'équipe EPS
  home.js carnet.js classesView.js todayView.js sequenceView.js evalView.js settings.js …   écrans principaux
  circuitView.js mkView.js kabaddiView.js tournoiView.js teamsView.js defiView.js badmintonView.js strategieView.js vmaView.js kivaouView.js …   outils
  backup.js archive.js printView.js exports.js zoom.js floatTimer.js help.js

tests/
  *.test.mjs               tests unitaires (node --test), un fichier par version (v11 … v24) + core, import
  e2e.mjs, e2e2 … e2e24    parcours complets dans Chromium (Playwright), serveur local requis
  nav.mjs, fixtures/       aides et fichiers d'exemple (trame-test.docx…)
tools/harness.mjs          banc de captures d'écran (paysage, portrait, téléphone) avec données de démonstration
```

---

## 3. Ce qui fonctionne (état 2.4 ; les ajouts suivants sont dans le README, « Nouveautés »)

Tout ce qui suit est en ligne et couvert par les tests automatiques (sauf mention).

- **Accueil** : classes (couleur, icône), classe AS, outils libres, favoris, fiches, menu ☰ partout (accueil, classes, AS, outils, « Vous êtes ici »).
- **Navigation** : Précédent remonte l'arborescence (partie → accueil de l'outil → classe → accueil) ; fil d'Ariane ; écran retrouvé après actualisation.
- **Classe** : carnet de bord (activité en cours ★), Séance du jour (appel présent / absent / inapte, tirages, raccourcis d'outils, petit chrono), Évaluation, Notes (par trimestre, par activité), Résultats, Oublis ; profil de classe ; import de listes (CSV, xlsx, Pronote — prénom + initiale).
- **Évaluation** : grilles du Projet EPS par niveau, 4 niveaux de maîtrise, note sur 20, brouillons, auto-évaluation avec code, export PDF / tableur.
- **Séquence** : plan des séances, fiches de séance, import d'une Trame EPS (.docx), fin de séance → journal.
- **Outils** : Chronomètre, Équipes et groupes (équipes, duos, groupes / troupes, clubs, conversion), Tournoi, Interclasses, Rotation d'ateliers, Certificat de rôle, Mario Kart V1/V2/V3, Test VMA (allures par tour ou par distance), Fiches Duathlon, Circuit training (chrono, exercices, circuits triables, **Coaching** avec les tableaux 8/12 min en Consulter / À remplir, mode élève, quiz), Défi de classe, Boxe française rotation, Rings, Kabaddi, Tables, Montée de niveau, Stratégie (Classe, Fiche, Exemples, Données), Kivaou (course d'orientation : défi, relais, répartition), Terrains et Raquettes (inventaire commun), Zones de chute (score des deux côtés, simple / double).
- **Accueil d'outil + onglets** : Mario Kart, Kabaddi, Tournoi, Défi, Équipes ; 📌 « Ajouter à la séance » depuis une classe.
- **AS** : appel = séance du jour, compétitions, texte « Mot aux familles », Équipes et Tournoi d'office.
- **Réglages** : modèles d'activité (couleurs, niveaux sans évaluation grisés, rôles détaillés), préréglages de l'équipe EPS, trimestres, notation, affichage (clair, sombre, « sombre gymnase »), sons, code enseignant, rechercher une mise à jour.
- **Sauvegarde** : automatique en local ; 3 copies de sécurité avant chaque mise à jour ; export / import JSON ; « Envoyer à mon autre appareil » (Quick Share) ; **Google Drive** : chacun son compte, dossier « PEPS », synchro automatique (⚠ jamais testée avec le vrai Google, voir § 6).
- **Hors connexion** : tout fonctionne sans réseau après la première ouverture.

---

## 4. Décisions prises (ne pas remettre en cause sans lui en parler)

**Technique**
- Pas de framework, pas de build, pas de serveur : des fichiers statiques sur GitHub Pages. Un nouveau fichier = l'ajouter à `ASSETS` dans `sw.js`.
- Toute la logique testable va dans `js/logic/` (sans DOM) ; chaque outil utilise `kit.toolScreen` / `toolMenu` (même bandeau, même menu ⋮ : actions · Réglages… · préréglage · actions dangereuses · Aide).
- L'onglet vit dans la route (`r.tab`) ; changer d'onglet ne s'empile pas.
- Les données propres à un appareil (nom de l'appareil, copies de sécurité, zoom) restent locales ; le reste est synchronisé.

**Google Drive**
- Projet Google Cloud « PEPS », écran de consentement **publié en production**, autorisation `drive.file` (PEPS ne voit que ses propres fichiers), origine autorisée `https://pierrickchina.github.io`.
- ID client intégré au code (`DEFAULT_CLIENT_ID`, public). **Aucun secret client**, jamais.
- Chaque utilisateur se connecte avec son propre compte : données dans **son** dossier « PEPS ». Quick Share reste disponible.

**Ergonomie et contenu**
- Ergonomie avant tout : simple, instinctif, lisible de loin, un écran = une page, gros boutons.
- Préréglages de l'équipe EPS + personnalisation sur la page de l'outil (⋮ › Réglages). Pas de séparation « en amont / sur le moment ».
- Évaluation : note sur 20 et 4 niveaux (non acquis, en cours, acquis, dépassé).
- Équipes et groupes : un club = 2 équipes rassemblées ; « troupe » = groupe en danse / acrosport ; outil du carnet de classe (pas un outil libre).
- Raquettes : un seul inventaire pour le collège ; « déjà donnée » = dans la même classe.
- Activité en cours ★ : choisie à la main, sinon la dernière utilisée.
- Coaching et fiche Stratégie : reprises **à l'identique** de ses documents (termes, couleurs, symboles).
- Mises à jour : « Rechercher une mise à jour » + numéro de version gardés ; test guidé retiré.

**Refusé par l'enseignant (ne pas reproposer)** : séance du jour automatique selon l'emploi du temps ; appréciations générées à partir des niveaux ; musique hors connexion ; inventaire général du matériel (seul celui des raquettes existe) ; échauffement guidé ; relevés jeux athlétiques ; outil cross ; bouton Partager pour les équipes AS ; mode « tablette prêtée » ; copie entre classes ; projection sur la tablette (sur ordinateur, autorisée depuis la 3.3 : Tournoi et Interclasses) ; intégrer ses séquences dans l'appli (il les importe lui-même).

---

### Charte de navigation (2.8) — à suivre pour tout nouvel écran
1. Trois niveaux : Accueil › Classe › Outil › Carte. **← remonte d'un niveau**, quel que soit le chemin ; Précédent (tablette) fait pareil.
2. Trois sortes d'outils : **à cartes** (Mario Kart, Kabaddi, Défi, Tournoi, Équipes, Tables, Rings, Montée, Test VMA, Terrains, Kivaou, Interclasses), **simples** (un écran), **Séquence** à part.
3. Accueil d'un outil à cartes : onglet 🏠 Accueil, la grande tuile « + Nouvelle… » en premier, puis les cartes (la plus récente d'abord), même vide (`kit.sessionCards`).
4. Ouvrir un outil : la carte du jour s'il y en a une, sinon l'accueil.
5. Une carte ouverte = un onglet à côté de 🏠 (date ou nom, ✕ pour le fermer, 4 au plus) ; fermer n'efface rien. Appui long sur une carte = son menu.
6. Depuis la Séance du jour : onglet temporaire à côté de « Séance du jour » ; ← y ramène.
7. Onglets d'une carte : le premier est le principal, ← y ramène d'abord.
8. Barre du haut : ☰ · ← · titre · point de synchro · **un seul** bouton principal coloré · 📌 (outil d'une classe) · ⋮.
9. Menu ⋮ : actions de l'outil · Réglages… · Enregistrer comme préréglage · actions dangereuses · Aide.
10. Un temps qui tourne continue quand on quitte l'écran, avec une pastille pour y revenir ; seul le Test VMA demande confirmation.
11. Symboles : un sens par symbole (✕ ≈ ✓ ★ = évaluation ; ♥ favori ; ✓ choix ; croix dessinée = fermer ; chevrons = déplier). Textes de 13 px au moins, zones à toucher de 44 px.

### Charte d'ergonomie (2.6) — toujours valable sauf ce que la charte 2.8 remplace
1. Barre du haut : ☰ · ← · titre sur une ligne · **un seul** bouton principal coloré · ⋮ pour le reste (les boutons en trop s'y rangent seuls).
2. Chaque outil : un accueil avec des cartes (une par séance, groupe, tournoi…) ; toucher une carte l'ouvre.
3. Onglets dans le même ordre : l'activité du moment (Séance, Course, Déroulé…), puis Historique, puis les résultats ; les modes importants (Mode élèves, Table de marque) sont des onglets.
4. Un onglet n'efface jamais les autres ; ← remonte d'un cran dans l'arborescence (Accueil › Classe › Outil › Carte).
5. Tout s'enregistre seul ; il reste « Terminer ».
6. Réglages (⋮ › Réglages…) modifiables à tout moment sans perdre l'avancement.
7. Cartes créées en pastel (teinte fixe, jamais deux voisines pareilles).
8. Mêmes mots partout : Séance, Historique, Réglages, Terminer, Imprimer.
9. Impression : une page A4.
10. Mouvement : plus un geste est fréquent, moins il est animé (pulsation 0,25 s) ; entrée en balayage seulement à l'ouverture d'un écran ; respecter « Réduire les animations ».

## 5. Ce qui reste à faire

### 5.0 Fait en 2.6 (sa liste du 09/12) — à vérifier par lui
1. Charte commune (barre du haut, ⋮, Historique, enregistrement automatique, mouvement, cartes pastel) appliquée par le socle commun (`kit`, `app`, CSS) à tous les outils.
2. Évaluation : onglets de la classe gardés, niveau → élève suivant, « Proposer » d'après les brouillons, Mode élèves en onglet avec code seulement après la 1re validation.
3. Interclasses : même ordre des rencontres (nouveaux interclasses), Déroulé, onglets communs, réglages en cours (dont table de marque oui / non), feuille A4 élèves.
4. Tables de marque de taille fixe ; Kivaou (élèves pas encore partis, parcours du jour, Bilan par élève) ; impressions sur une page A4.
5. Corrections : Tables en portrait, accueil téléphone.

### 5.0 bis Fait en 2.7
- Tous les outils à séances au même squelette : 🏠 Accueil (« Nouvelle séance » + cartes) puis l'onglet de la séance ; ouverture directe sur la séance en cours.
- Contrôle automatique « un seul bouton principal » sur tous les écrans (harness) : aucun écart trouvé.

### 5.0 quater Fait en 2.7.1 (ses retours du 09/12)
- AS en double après connexion de plusieurs appareils : corrigé (voir FICHE-REPRISE 3 nonies). **À lui dire** : rien n'avait été effacé, et il a bien supprimé la copie vide.
- Balayage d'entrée retiré ; « sombre doux » retiré ; ← d'un modèle corrigé ; Séance du jour réorganisée ; outils de la séance en onglets temporaires ; interclasses : table de marque en premier, alternance.
- Vérifié : la table de marque continue quand on passe sur le Déroulé.

### 5.0 quinquies Fait en 2.8 (relecture et harmonisation) — à vérifier par lui
- Navigation commune (charte 2.8), symboles, mots, lisibilité, synchro par fusion fine, propositions P1 P3 P4 P7 P8 P9 (voir README). Audit complet : `AUDIT-2.8.md`.
- **À vérifier sur ses appareils** : la synchro tablette ↔ téléphone sur une même classe modifiée des deux côtés ; le point de synchro ; « Quoi de neuf » qui s'affiche une seule fois ; l'appui long sur une carte.
- **Laissé pour plus tard** : P5 sélection de plusieurs élèves dans Équipes ; P6 « Fin de séance » qui range aussi les outils du jour.

### 5.0 sexies Fait en 2.9 (sa liste du 10/12) — à vérifier par lui
- Écran stable, icônes, menus par onglet, évaluation, AS en cartes, Interclasses, Séance du jour, Jeux athlétiques, charte « nouvel outil » (CLAUDE.md) : voir README.
- **Espace commun de l'équipe EPS** (`js/sync/team.js`) : **à régler par lui** dans Google Cloud (projet PEPS) : activer l'**API Google Picker**, créer une **clé d'API** limitée au site `https://pierrickchina.github.io/*` et à l'API Picker, clé intégrée dans `DEFAULT_PICKER_KEY` le 10/12 (remplaçable dans Réglages › Sauvegarde). Il crée l'espace, invite ses collègues ; eux font « Rejoindre » et choisissent les 2 fichiers.
- **À vérifier sur ses appareils** : le Sheet « PEPS Appels AS » refait après une synchro (mise à jour d'un Google Sheet par un CSV : non testable hors de son compte) ; l'ancre sous le doigt sur la tablette.
- **Laissé pour plus tard** : la refonte complète de la Séance du jour (maquette refusée pour l'instant).

### 5.0 septies Fait en 2.9.1 (préparation de la 3.0) — à vérifier par lui
- Démarche 3.0 : `AUDIT-2.9.md`, `BENCHMARK-3.0.md`, `maquettes-3.0/` (validées), `PROPOSITIONS-3.0.md`, `DOSSIER-3.0.md` (feuille de route). **Sa décision (11/12)** : deux livraisons, 2.9.1 puis la 3.0 d'un coup, essayée d'abord dans la version d'essai.
- Chasubles, alerte de synchro à 7 jours, version d'essai, sauvegardes figées : voir README.
- **À vérifier sur ses appareils** : les chasubles dans un tournoi ; l'alerte n'apparaît pas tant que Drive synchronise.
- **Prochaine étape : la 3.0** (lots 2 à 8 du dossier : charte, Séance du jour, Évaluation, appel dans tous les outils, Fin de séance, classes, fiche élève, vue par compétence, documents dont le barème libre ramené sur 20, mode d'emploi, fiche RGPD si confirmée).

### 5.0 octies Fait en 3.0 (lots 2 à 8 du dossier) — publiée pour tous le 11/12, à vérifier par lui
- Charte, Séance du jour en deux temps, appel du jour dans l'Évaluation / Tournoi / Stratégie, Évaluation lisible, Fin de séance (outils utilisés), sélection multiple dans Équipes, homonymes, changement de classe, élève arrivé, fiche de l'élève, vue par compétence, mode d'emploi `MODE-EMPLOI.md` : voir README.
- Essayée dans la version d'essai, puis **publiée pour tous sur son feu vert (11/12)** ; dossier `essai/` retiré (`node tools/essai.mjs` le refait pour une prochaine version).
- **À vérifier avec lui** : une vraie synchro Drive avec la 3.0 (les nouveaux champs passent bien) ; la Séance du jour en cours réel.
- **En attente de sa réponse** : la fiche RGPD (S7).

### 5.0 nonies Fait en 3.1 (GO du 15/12) — publiée directement
- Kivaou : 6 formes de course, parcours avec balises + temps, préréglage du groupe suivant, tout sur un écran, couleur par groupe, temps commun, balises dès le retour d'un duo, Modifier / Commentaire, sécurité (Fin de séance) ; grille CO 4e avec niveau proposé ; appel ouvert / fermé librement ; onglets de la séance selon le contexte ; couleur par espace.
- **Non fait, exprès** : l'indice de profondeur (point 16), pour ne pas prendre de place au titre.
- **À vérifier avec lui** : une vraie séance Kivaou (mass start et relais sur le terrain) ; les seuils de niveaux proposés (boucles A, B, C) ; les temps et balises par défaut des parcours.

### 5.0 decies Fait en 3.2 (GO du 16/12) — publiée directement
- Tournoi et Interclasses refaits (poules, 1 à 3 terrains, temps disponible, rencontres, phase finale, aperçu, onglets qui n'arrêtent pas le chrono, Ajuster la suite, Correction) ; nouvel outil Montante-descendante ; Tables / Rings / Terrains « d'après la dernière MD » ; icône Terrains de bad ; classes de démonstration cachables ; onglet Correction dans Kivaou, Test VMA, Kabaddi, Mario Kart, Tables et Rings.
- **À vérifier avec lui** : un vrai tournoi à 3 terrains avec chrono commun ; une MD en TT et en bad (règle monter / descendre, 4 à une table) ; la correction Kivaou sur sa séance d'évaluation faite avant la 3.1.

### 5.0 undecies Fait en 3.2.1 (ses retours du 17/12)
- Correction sans lignes qui bougent ; chrono MD visible en portrait ; réglages du Tournoi aérés ; rotation équilibrée (test automatique) ; nombre d'équipes libre en classe / AS ; textes des outils ; plus de « Nouveau ».
- **Rappel de sa remarque** : ne jamais ajouter d'écran ou de réglage qui ne respecte pas la charte (aéré, comme les autres outils).

### 5.0 duodecies Fait en 3.3 (lots 1 et 2 de l'audit du corpus, GO du 18/12) — à vérifier par lui
- Chronomètre (jusqu'à, fin à, alertes proportionnelles, témoin écran allumé), Kivaou parcours proposé, Équipes par compétence, plots VMA, note progressive du Défi, import OPUS, passes, poules par niveau, simulation, vidéoprojecteur (ordinateur).
- Interclasses : les poules sont fixes (Frisbee / Disque, Filles / Garçons) : « poules par niveau » ne s'y applique pas ; passes et simulation oui.
- **Lot 3 à discuter** : cartes de tirs basket et hand, Tour du monde (TT, bad, boxe ; jamais le mot « handicap »), Défis Ultimate 6e. **Lot 4 ensuite** : Acrosport (photos du DNB libres de droits, 10 exigences modifiables dans la séquence).

### 5.0 terdecies Fait en 3.4 (lot 3 + ses retours du 18/12) — à vérifier par lui
- Kivaou : parcours du groupe précédent, sauf s'il ne reste qu'un parcours à faire (jamais en mass start). Réglages plus compacts.
- Carte de tirs (basket, hand), Tour du monde (TT, bad, boxe), Défis Ultimate 6e (classe).
- **Lot 4 après sa validation du lot 3** : Acrosport (photos du DNB libres de droits, 10 exigences modifiables dans la séquence, pénalités, Correction, fiche A4).

### 5.0 sexdecies Fait en 3.6.2 — à vérifier
- Flou en haut sur iPad : corrigé d'après des cas semblables, **pas essayé sur un vrai iPad** (à demander au collègue).
- Import Pronote de tous les CSV, suppression de la séance en cours partout.

### 5.0 quindecies Fait en 3.6 — à vérifier par lui
- Carte de tirs terrain entier par équipes, sport à la création ; Déroulé coloré et simulation dans la barre ; Tour du monde − 1 et points max ; Acrosport (réglages communs, joker, chaîne, liaisons, flèches) ; renommer en touchant le nom ; réglage principal dans ⋮ ; Évaluation téléphone ; Défis Ultimate 6e retirés ; note progressive par défaut.
- Question restée sans réponse : « mettre s'il y a une exigence » dans les règles de création de l'Acrosport (règles obligatoires / conseillées ?).

### 5.0 quaterdecies Fait en 3.5 (lot 4 : Acrosport) — à vérifier par lui
- Outil Acrosport : groupes, 36 figures en photo, règles de création (Séquence + outil), pénalités, Correction, fiche A4, propositions en brouillon dans l'évaluation.
- À régler avec lui : les seuils des propositions (Gymnaste / Acrobate : difficulté − pénalités ; Chorégraphe : part des règles respectées), le niveau visé (5e seulement ?).

### 5.0 ter Pour la suite
- Réglages modifiables en cours pour les outils qui ne l'ont pas encore (vérifier outil par outil).
- Mode d'emploi court pour les collègues (une page, d'après la charte).

### 5.1 Fait en 2.5 (retours des tests de la 2.4) — à vérifier par lui
1. Kabaddi / Mario Kart : plus d'onglet « Toutes les séances », anciennes séances en cartes sur l'accueil de l'outil.
2. Onglet Évaluation : une seule évaluation → ouverte directement, Précédent → carnet.
3. Téléphone (il fait « à peu près tout » dessus) : onglets et barres qui glissent, 📌 en icône, fenêtres plein écran avec actions en bas, gros boutons « Nouvelle… », Boxe, Interclasses et tournois sur une colonne, Coaching / Défi avec 1re colonne fixe (le tableau Coaching garde la mise en page de sa fiche : glissement plutôt que cartes). Revue des 65 écrans avec `node tools/harness.mjs <dossier> phone` : plus rien de rogné.
4. Google : renouvellement silencieux + pastille « Toucher pour reconnecter ».
5. Synchro par fusion automatique ; **décision de l'enseignant (07/12)** : une suppression supprime partout (restaurable, la plus récente des deux actions gagne).
6. Symboles corrigés (Raquettes, Sauvegarder) ; étiquettes sans capitales espacées. **Décision (07/12)** : garder ses couleurs, ses symboles (leur sens), le logo de l'appli et celui de l'AS ; le reste peut être optimisé.

### 5.1 bis Pour la suite
- Ses retours sur le téléphone après usage réel (écrans les plus utilisés : appel, notes, AS) ; les écrans d'outils denses (Montée de niveau, Tables, Stratégie › Données) restent en glissement horizontal.
- Couleurs écrites en dur dans `css/style.css` (≈ 600) : les ranger en variables seulement si un nouveau thème est demandé (pas de gain visible sinon).

### 5.2 Pas fait / à rediscuter
- Sélection de plusieurs élèves d'un coup dans **Équipes** (existe dans Montée de niveau et Terrains : `drag.attachDrag(..., { multi: true })`).
- Clôture automatique des séances des outils à « Fin de séance » (en attente depuis la 2.3).
- En attente de discussion : pack d'activité à partager entre collègues (à lui expliquer d'abord) ; Acrosport (fiche de figures, juge FIT / ART).
- Plus tard : évaluation de course d'orientation reliée à Kivaou ; évaluation badminton ; fichiers de séquences d'après ses documents Drive (qu'il importe lui-même).

### 5.3 À valider par lui sur ses appareils
- Première connexion Google Drive (tablette + téléphone, même compte), puis une note modifiée sur la tablette qui arrive sur le téléphone.
- Anciennes données : partie Mario Kart / Kabaddi devenue « Course 1 » / « Partie 1 » ; états des raquettes dans l'inventaire commun.
- Coaching « À remplir » en classe ; Zones de chute avec score ; impression du récapitulatif Stratégie (A4 paysage).
- Encore ouverts depuis 2.2 / 2.3 : relais et répartition Kivaou en vrai, Quick Share téléphone ↔ tablette, lisibilité des bandeaux colorés et du thème « sombre gymnase », import .docx de ses vraies trames.

---

## 6. Problèmes connus

| Problème | Détail | Où |
|---|---|---|
| Drive jamais testé « pour de vrai » | Testé avec un Drive simulé seulement. 2.5 : renouvellement silencieux (`prompt: 'none'`) et fusion automatique, à confirmer avec le vrai Google (Google peut refuser la fenêtre silencieuse : la pastille « Toucher pour reconnecter » prend alors le relais). | `js/sync/` |
| Tester Drive en local | L'origine `http://localhost:8765` n'est peut-être pas autorisée dans la console Google : l'ajouter dans Identifiants › ID client si besoin. | console Google Cloud |
| Téléphone | Revu en 2.5 ; tableaux larges en glissement horizontal (1re colonne fixe). | `css/style.css` (fin) |
| Défi de classe dans le chrono | Le préréglage « Défi » a quitté le chrono du Circuit training avec les préréglages 5 / 8 / 12 min ; on passe par Défi › ⋮ › « Ouvrir le chrono du défi » (`circuitView.presetCircuit`). | `defiView.js`, `circuitView.js` |
| `CT_PRESETS` | N'est plus affiché dans le chrono mais sert encore à Réglages › Préréglages. | `logic/intervals.js` |
| Couverture e2e | Le parcours « clubs depuis l'outil libre Équipes » a disparu de `e2e7` (Équipes n'est plus libre) ; la conversion en clubs est testée en unitaire (`v24.test.mjs`). | `tests/` |
| Modèle « Non précisé » | Le niveau `np` montre toutes les grilles, donc n'est jamais grisé (voulu). | `actmodels.evalModelsFor` |
| Mises à jour | Si `VERSION` n'est pas changée, les appareils gardent l'ancien cache. | `sw.js` |

---

## 7. Outils de développement

```bash
npm install                       # une fois : eslint + playwright (dev seulement)
npx playwright install chromium   # une fois : le navigateur des tests
npm run serve                     # serveur local http://127.0.0.1:8765 (laisser tourner)
npm test                          # 201 tests unitaires
node tests/e2e24.mjs              # un parcours (e2e, e2e2 … e2e24) ; npm run e2e = tous (≈ 5 min)
npm run lint                      # ESLint
node tools/harness.mjs shots both "strat|ct-"   # captures paysage + portrait des écrans filtrés
node tools/harness.mjs shots phone              # captures téléphone (390 × 844)
```
Les captures montrent aussi une alerte si un écran dépasse une page. Les données de démonstration utilisent des prénoms fictifs.

---

## 8. Étapes à suivre pour passer sur Claude Code

**Le plus simple (rien à installer) : Claude Code sur le web**
1. Ouvrir **https://claude.ai/code** (ordinateur ou application Claude du téléphone), avec ton compte Claude habituel.
2. Connecter GitHub si c'est demandé, et choisir le dépôt **pierrickchina/Eval**.
3. Premier message conseillé :
   > Lis CLAUDE.md, PASSATION.md et FICHE-REPRISE.md. Résume-moi en 5 lignes l'état de PEPS, puis reprends les retours de la section 5.1 : propose-moi un bilan numéroté, sans coder avant mon « go ».
4. Réponds aux 2 questions en attente (téléphone, suppressions dans la synchro), puis « go ».
5. À la fin d'un lot, demande-lui de publier sur `main` ; sur la tablette : Réglages › Général › « Rechercher une mise à jour ».

**Autre possibilité : application Claude sur ordinateur (onglet Code)** — même chose, avec en plus la possibilité de travailler sur une copie du dépôt sur ton ordinateur.

**Pour qu'il voie tes documents Drive** (tableaux, trames), le plus sûr reste de les joindre au message (capture ou fichier). Les règles « lecture libre, écriture encadrée » sont rappelées dans `CLAUDE.md`.

**Ce qui reste dans claude.ai** : le projet « EPS » (séquences, appréciations, mails, AS) continue d'y vivre ; la fiche `PEPS-fiche-reprise.md` du projet est à jour pour la 2.4 mais ne sera plus tenue à jour : la référence devient le dépôt GitHub.
