# PEPS — document de passation (version 2.4, 7 décembre 2026)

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
| **Taille** | ≈ 17 000 lignes (JS + CSS), 175 tests unitaires, 19 parcours de bout en bout (Playwright). |
| **Version en ligne** | 2.4 (commit `c9c5313`, 06/12/2026), vérifiée en ligne. |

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
  e2e.mjs, e2e2 … e2e19    parcours complets dans Chromium (Playwright), serveur local requis
  nav.mjs, fixtures/       aides et fichiers d'exemple (trame-test.docx…)
tools/harness.mjs          banc de captures d'écran (paysage, portrait, téléphone) avec données de démonstration
```

---

## 3. Ce qui fonctionne (état 2.4)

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

**Refusé par l'enseignant (ne pas reproposer)** : séance du jour automatique selon l'emploi du temps ; appréciations générées à partir des niveaux ; musique hors connexion ; inventaire général du matériel (seul celui des raquettes existe) ; échauffement guidé ; relevés jeux athlétiques ; outil cross ; bouton Partager pour les équipes AS ; mode « tablette prêtée » ; copie entre classes ; projection ; intégrer ses séquences dans l'appli (il les importe lui-même).

---

## 5. Ce qui reste à faire

### 5.1 Retours de ses premiers tests de la 2.4 (priorité 1, discutés le 06/12, pas encore codés)
1. **Bug Kabaddi / Mario Kart** : dans une partie, l'ancien onglet « Toutes les séances » (2.3) fait doublon avec la nouvelle page d'accueil.
   → Proposé : retirer cet onglet dans `kabaddiView.js` et `mkView.js` (tableau `tabs` + `archiveScreen`) et afficher les anciennes séances archivées (meta `seances:<outil>:…`) comme cartes sur l'accueil de l'outil. Les outils sans accueil (Tables, Rings, Terrains, Kivaou, Montée, VMA) gardent leur onglet.
2. **Onglet Évaluation** : s'il n'y a qu'une évaluation, l'ouvrir directement ; Précédent revient au carnet (pas à l'onglet, sinon boucle). Créer une 2e évaluation : bouton existant dans le bandeau de l'activité.
3. **Ergonomie du téléphone** à revoir entièrement : onglets sur une ligne qui glisse, boutons du bandeau en icônes (le 📌 est trop large), tableaux larges (Coaching, Défi) en cartes, fenêtres plein écran, actions en bas. Puis revue écran par écran avec `node tools/harness.mjs shots phone`.
   → **Question en attente** : ce qu'il fait vraiment sur le téléphone (appel, notes, AS…), pour commencer par ces écrans.
4. **Rester connecté à Google** : une appli sans serveur reçoit un jeton de 1 h. Proposé : renouvellement silencieux (`prompt: ''` + `login_hint` de l'adresse mémorisée) à l'ouverture et avant chaque synchro ; en cas d'échec, une pastille discrète « Toucher pour reconnecter » au lieu d'une erreur. Une connexion vraiment permanente exigerait un serveur gardant un jeton : déconseillé.
5. **Synchro « par ajout »** : il voulait « la version qui a le plus de choses gagne ». Proposé à la place : **fusion élément par élément** (ce qui n'existe que d'un côté est ajouté ; même élément modifié des deux côtés → le plus récent ; notes fusionnées case par case ; listes d'élèves et séances réunies ; suppressions gardées en « pierres tombales » et annulables) → plus de fenêtre de conflit sauf cas rare. Code : `js/sync/engine.js` (`planSync`, `mergeEvaluations`).
   → **Question en attente** : une suppression sur un appareil doit-elle supprimer partout (proposé) ou jamais automatiquement ?

### 5.2 Pas fait / à rediscuter
- Sélection de plusieurs élèves d'un coup dans **Équipes** (existe dans Montée de niveau et Terrains : `drag.attachDrag(..., { multi: true })`).
- Clôture automatique des séances des outils à « Fin de séance » (en attente depuis la 2.3).
- Idée proposée : pastille de synchro toujours visible dans le bandeau (vert = à jour, orange = en attente).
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
| Doublon « Toutes les séances » | Voir 5.1 n°1. | `kabaddiView.js`, `mkView.js` |
| Drive jamais testé « pour de vrai » | Testé avec un Drive simulé seulement. Jeton de 1 h sans renouvellement silencieux (5.1 n°4). La fenêtre de conflit peut encore apparaître (5.1 n°5). | `js/sync/` |
| Tester Drive en local | L'origine `http://localhost:8765` n'est peut-être pas autorisée dans la console Google : l'ajouter dans Identifiants › ID client si besoin. | console Google Cloud |
| Téléphone | Tableaux Coaching / Défi qui débordent (glissement horizontal), barres d'outils chargées, bouton 📌 large. | `css/style.css` (fin) |
| Défi de classe dans le chrono | Le préréglage « Défi » a quitté le chrono du Circuit training avec les préréglages 5 / 8 / 12 min ; on passe par Défi › ⋮ › « Ouvrir le chrono du défi » (`circuitView.presetCircuit`). | `defiView.js`, `circuitView.js` |
| `CT_PRESETS` | N'est plus affiché dans le chrono mais sert encore à Réglages › Préréglages. | `logic/intervals.js` |
| Mode élève 8 min | Choisit maintenant un projet (tableau 8 min) au lieu de 3 niveaux ; `WO8_LEVELS` / `wo8Cfg` ne sont plus utilisés par l'écran. | `circuitView.js`, `data/ctplus.js` |
| Couverture e2e | Le parcours « clubs depuis l'outil libre Équipes » a disparu de `e2e7` (Équipes n'est plus libre) ; la conversion en clubs est testée en unitaire (`v24.test.mjs`). | `tests/` |
| Modèle « Non précisé » | Le niveau `np` montre toutes les grilles, donc n'est jamais grisé (voulu). | `actmodels.evalModelsFor` |
| Mises à jour | Si `VERSION` n'est pas changée, les appareils gardent l'ancien cache. | `sw.js` |

---

## 7. Outils de développement

```bash
npm install                       # une fois : eslint + playwright (dev seulement)
npx playwright install chromium   # une fois : le navigateur des tests
npm run serve                     # serveur local http://127.0.0.1:8765 (laisser tourner)
npm test                          # 175 tests unitaires
node tests/e2e19.mjs              # un parcours (e2e, e2e2 … e2e19) ; npm run e2e = tous (≈ 5 min)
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
