# PEPS — fiche de reprise (état : version 2.0, 28/11/2026)

À lire en premier dans une nouvelle conversation. Elle remplace l'historique.

## 1. Le projet en bref
- **PEPS** : application web hors connexion (PWA) pour l'EPS au collège Jean-Jacques Rousseau, Le Pré-Saint-Gervais. Elle sert pour l'évaluation et les outils de cours.
- **Appareil cible** : tablette Samsung, paysage (1280 × 800) **et** portrait, au doigt. Pas d'ordinateur devant les élèves. Chaque écran tient sur une seule page.
- **Code source** : dépôt GitHub `pierrickchina/Eval`, publié sur GitHub Pages (https://pierrickchina.github.io/Eval/).
  - L'espace de travail de Claude est temporaire. Pour reprendre, rattacher le dépôt (`add_repo`, accès « push »).
  - Pour que Claude publie lui-même, l'application Claude doit être installée sur le compte GitHub avec accès au dépôt Eval ; sinon livraison par zip.
- **Technique** : JS vanilla (modules ES), sans framework ni build. Stockage IndexedDB, service worker `sw.js`.
- **Tests** :
  - `node --test tests/*.test.mjs` (153 tests) ;
  - e2e Playwright `node tests/e2eN.mjs` (N = vide, 2 à 15), après `python3 -m http.server 8765` à la racine ;
  - si Playwright est installé globalement : `NODE_PATH=<node_modules global> node tests/e2e15.mjs`.

## 2. Façon de travailler (préférences de l'enseignant)
- **Échanges** : réponses en français, directes et concrètes.
- **Élèves** : jamais de nom complet, seulement prénom + initiale. Le vrai fichier d'évaluation Vélo contient des noms complets : ne jamais les reproduire.
- **Google Drive** :
  - lecture libre, en priorité dans ses dossiers « EPS 2025-2026 JJR » et « EPS » ;
  - jamais de modification sans demande explicite et sans validation ;
  - toujours citer les documents Drive utilisés.
- **Priorité** : l'ergonomie. Simple, instinctif, rapide en direct, lisible, esthétique. Les collègues doivent pouvoir s'en servir vite. Préréglages + personnalisation sur la page de l'outil (⋮ › Réglages).
- **Cycle de travail** :
  - Nouvelles idées : on discute, puis bilan, puis « go », puis code.
  - Petites modifications évidentes : faire directement.
  - Par défaut : test ciblé + livraison rapide. Suite complète + captures en fin de lot ou sur demande.
- **Livraison** :
  - publication sur le dépôt si l'accès GitHub le permet, sinon un zip des fichiers modifiés (limite de 100 fichiers de l'envoi web GitHub) ;
  - mettre à jour `VERSION` dans `sw.js` et `__APP_VERSION` (dans `js/main.js` et en secours dans `settings.js`) ;
  - ajouter tout nouveau fichier à la liste `ASSETS` de `sw.js`.
- **Personnages protégés** : jamais de dessin de personnage protégé (Mario…). Les images MK viennent de ses fiches.

## 3. Architecture (js/)
- **`app.js`** : navigation.
  - `registerView(name, fn)`, `go(name, params)`, `render()`. Historique unique `app.stack` ; `back(fallback)` importé sous le nom `navBack`.
  - **Onglets (2.0)** : l'onglet vit dans la route (`r.tab`). Un changement d'onglet remplace l'entrée (pas d'empilement). Retour / Précédent depuis un onglet secondaire ramène d'abord à l'onglet principal (`app.tabs.first`, déclaré par `kit.tabOf` pendant le rendu).
  - Ne sont jamais empilés : écrans de passage (classEdit, modelEdit, import, selfEval, routes avec `setup`), changement d'onglet ou de fiche sœur, retour au parent.
  - Écran mémorisé dans localStorage `eps-route`, rouvert seulement après une **actualisation**.
  - `closeAllOverlays()` à chaque changement d'écran ; `app.decorate` colore l'en-tête des outils d'une classe ; `app.beforeRender / afterRender` gèrent l'écran allumé.
- **`ui/kit.js` (2.0) — base commune de TOUS les outils** :
  - `toolScreen(r, { title, sub, tabs, bar, tools, menu, onBack, fallback, body })` : bandeau, ligne d'onglets sous le bandeau (+ boutons du moment), contenu ;
  - `toolMenu({ items, settings, preset, danger, help })` : ⋮ toujours dans le même ordre (actions · Réglages… · Enregistrer comme préréglage · actions « danger » · Aide) ;
  - `settingsDialog({ value, edit, onSave, preset, toPreset })` et `inlineEditor(value, edit, commit)` : le même éditeur `edit(S, repaint)` sert dans l'outil et dans Réglages › Préréglages ;
  - `heartbeat(fn, ms)` (un seul minuteur, arrêté en quittant l'écran), `keepAwake()` (écran allumé redemandé à chaque rendu tant qu'un temps tourne), `clk` et `clockText` (dans `logic/clock.js`), `setText`, `stepper`, `seg`, `optRow`, `checkRow`.
- **`ui/presets.js`** : un préréglage par outil (meta `toolPresets`) ; chaque outil s'y déclare avec `registerPreset(tool, { def, edit, summary })` ; `presetOrDefault(tool)`.
- **`ui/foundations.js`** : affichage (thèmes clair pastel / sombre doux / **sombre gymnase** = `data-theme="dark"` + `data-gym="1"`), **sons et vibrations** `buzz(kind)` : tap, undo, change, end, error, ready, et pour le test VMA go, leg, stage, stop (ceux-là sonnent toujours), reprise, favoris, visite guidée, démo.
- **`data/repo.js`** : cache mémoire + IndexedDB (`save / remove / get / list / getMeta / setMeta / removeMeta`). Meta « partagées » recopiées dans `freetools {type:'meta'}` ; clés propres à l'appareil dans `LOCAL_META`.
- **`data/schema.js`** : élève `{ id, first, initial, active, gender? }` — `gender` : `'G' | 'F' | 'A'`, absent = non renseigné ; `parseGender`, `parseStudentLine` (colonnes de tableur prénom ⇥ initiale ⇥ genre), `genderRank`.
- **`ui/dom.js`** : `h()`, `btn`, `iconBtn`, `openDialog`, `popMenu`, `toast`, `confirmDialog`, `download`, `tintVars(color)` ; icônes `ICONS`. Piège : `replaceChildren(null)` affiche « null » → `.filter(Boolean)`.
- **`logic/activities.js`** : `TOOLS` (registre), `toolsForActivity`, `toolFits`, `GENERAL_TOOLS`, `TOOL_GROUPS`, `TOOL_SECTIONS.all`, `toolActivityLabel`.
- **`logic/teams.js`** : génération `generate(set, students, { mode, teams, size, scores, mix, gender })`, `mixAssign` (mix : `'mixed'` mixité équilibrée, `'single'` non mixte), `quotas`, `addTeam(set, palette)`.
- **Données d'activité** (`cls.activities[]`) : `act.tools`, `act.equipes.sets`, `act.tournois`, `act.ladders[kind]`, `act.kivaou`, `act.montee`, `act.forbidden`, `act.arbitre`, `act.vma.results`.
- **Séance du jour** : `cls.today = {date, status{sid:'absent'|'dispense'|'inapte'}}` (`logic/today.js`).
- **États des outils (meta)** : `mk:`, `kab:`, `bx:`, `rot:` + `<actId|free>` ; `toolPresets`, `ctCircuits`, `ctMaterial`, `pinnedTools`, `seenTools`, `settings` ; localStorage `eps-circuit2`, `eps-display`, `eps-draw-fold`.
- **Styles** : `css/style.css` rangé par écran ; la base commune 2.0 (couleurs des deux tournois `.side-A` orange / `.side-B` violet, `.refpill` arbitre, réglages) est en fin de fichier.

## 4. Outils (v2.0)
- **Pour toutes les activités** : Évaluation, Chronomètre, Équipes, Tournoi, Interclasses, Rotation d'ateliers, Certificat de rôle.
  - Interclasses : outil libre, classes A–E (+), deux tournois (Frisbee / Disque ou Filles / Garçons, non nominatifs), cartes orange et violet, sponsor d'un toucher.
  - Certificat de rôle : rôles = onglets ; badge bronze / argent / or à côté du prénom.
- **Spécifiques à une activité** :

| Activités | Outils |
|---|---|
| Jeux athlétiques et Duathlon | Mario Kart (V1 / V2 / V3), Test VMA (Léger navette 20 m), Fiches Duathlon (onglet principal = niveau de la classe) |
| Circuit training | Circuit training (chrono, exercices, circuits, Défi de classe) |
| Boxe et lutte | Boxe française · rotation (même moteur que la rotation d'ateliers, onglet Fiche), Rings, Kabaddi |
| Tennis de table | Tables, Montée de niveau |
| Course d'orientation | Kivaou |

- **Préréglages** (Réglages › Préréglages équipe EPS) : Chronomètre, Équipes, Tournoi, Interclasses, Rotation d'ateliers, Circuit training, Tables, Rings, Kivaou, Mario Kart, Kabaddi, Boxe française.
- **Page d'une classe** : Carnet de bord (s'ouvre toujours dessus), Séance du jour (tri A → Z / par genre, tirage repliable), Oublis, Notes, Résultats. ⋮ › Exporter les notes (CSV).

## 5. Suite prévue
- **À valider sur la tablette pendant la semaine de tests** : lisibilité de l'arbitre et des couleurs de tournoi de loin, thème « Sombre gymnase », sons VMA, portrait.
- **En attente** (à rediscuter) :
  - pack d'activité à partager entre collègues : il faut d'abord l'expliquer en détail à l'enseignant ;
  - Acrosport : fiche de figures et juge FIT / ART.
- **Plus tard** : évaluation de course d'orientation reliée aux résultats de Kivaou (une grille, pas un nouvel outil).
- **Refusées** (ne pas reproposer) :
  - séance du jour automatique selon l'emploi du temps ;
  - appréciations proposées à partir des niveaux ;
  - musique hors connexion (il utilise Spotify) ;
  - outil AS handball, inventaire, échauffement guidé, relevés jeux athlétiques ;
  - mode « tablette prêtée », copie entre classes, préparer une séquence en une fois, projection ;
  - séparation « sur le moment / en amont » des réglages (il préfère : préréglage + personnalisation sur la page de l'outil).
