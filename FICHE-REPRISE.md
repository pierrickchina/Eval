# PEPS — fiche de reprise (état : version 2.9.1, 11/12/2026)

À lire en premier dans une nouvelle conversation. Elle remplace l'historique.

## 1. Le projet en bref
- **PEPS** : application web hors connexion (PWA) pour l'EPS au collège Jean-Jacques Rousseau, Le Pré-Saint-Gervais. Elle sert pour l'évaluation et les outils de cours.
- **Appareil cible** : tablette Samsung, paysage (1280 × 800) **et** portrait, au doigt. Pas d'ordinateur devant les élèves. Chaque écran tient sur une seule page.
- **Code source** : dépôt GitHub `pierrickchina/Eval`, publié sur GitHub Pages (https://pierrickchina.github.io/Eval/).
  - L'espace de travail de Claude est temporaire. Pour reprendre, rattacher le dépôt (`add_repo`, accès « push »).
  - Pour que Claude publie lui-même, l'application Claude doit être installée sur le compte GitHub avec accès au dépôt Eval ; sinon livraison par zip.
- **Technique** : JS vanilla (modules ES), sans framework ni build. Stockage IndexedDB, service worker `sw.js`.
- **Tests** :
  - `node --test tests/*.test.mjs` (201 tests) ;
  - e2e Playwright `node tests/e2eN.mjs` (N = vide, 2 à 19), après `npm run serve` à la racine ;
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


## 3 bis. Ajouts de la 2.1
- **Séance du jour** (`ui/todayView.js`, `logic/today.js`) : statuts présent / absent / inapte (l'ancien `dispense` est lu comme inapte ; la clé `dispense` reste dans les évaluations et les équipes mais s'affiche « Inapte »). Inaptitude longue `cls.inaptes = { sid: 'AAAA-MM-JJ' }`. Panneaux repliables (localStorage `eps-*-fold`), brouillon `cls.today.draft`, activité du jour `cls.today.actId`.
- **Séquence** (`logic/sequence.js`, `ui/sequenceView.js`, outil `sequence`) : `act.sequence = { on, title, filRouge, securite, evaluation, fps, seances[{ n, objectif, situation, role, evalPts, fiche{ but, critere, deroule[], enAction, aReprendre, aAjuster }, doneAt }] }`. Fin de séance → `cls.journal[]` (appel + bilan), séance marquée terminée. Fichier d'import `{ type: 'peps-sequence', activity, level, sequence }`.
- **Classe** : `cls.profile = { appui, vigilances, suivre }` (jamais affiché dans la Séance du jour) ; élève `plans: ['PAP','PAI','PPS']` ; import Pronote `import/pronote.js` (prénom + initiale seulement).
- **Modèles d'activité** (`logic/actmodels.js`, `ui/actModelView.js`, route `actModel` param `act`) : meta `actModels[clé] = { name, levels: { '6e'|'5e'|'4e'|'3e'|'np': { roles, teams, secu, fps } } }`. À la création d'une activité : `applyActModel` (rôles → `act.arbitre.roles`, équipes → `act.presets.equipes`, lu avant le préréglage de l'outil).
- **Parcours de formation** : diapositives sécurité / FPS en images `img/pf/pN.jpg`, table `data/parcours.js` (activité, niveau).
- **Circuit training** : `data/ctplus.js` (circuits de l'équipe, projets 12 / 8 min, conseils) ; onglets Créer une séance, Conseils ; mode élève (`C.student`, sortie avec le code enseignant depuis la 2.2). **Défi de classe** : `ui/defiView.js`, préréglage `defi`, `act.defi` ou meta `defi:free`.
- **Badminton** (`ui/badmintonView.js`) : `act.terrains`, `act.raquettes = { total, num{sid:n}, log[] }`, meta `volant:<actId|free>`.
- **AS** (`logic/as.js`, `ui/asView.js`) : classe `cls.as = true` en bas de l'accueil ; élève `{ classe, main, sec[], image, certifs, tests, cross, cat? }` ; `cls.asAppels[]` (l'appel choisi devient la Séance du jour : non-présents = absents) ; `cls.asTeams[]` + texte à copier.
- **Exports** : `import/xlsxWrite.js` (xlsx sans bibliothèque), `ui/exports.js` (classe, AS, interclasses, défi, raquettes) ; partage Android, sinon téléchargement.
- **Divers** : `ui/zoom.js` (pincement = `zoom` du contenu, meta locale `eps-zoom` par écran) ; icône `rot` unique ; fiches `img/fiches/` (accueil › Fiches) ; Précédent ne ferme l'appli que depuis l'accueil / la page d'une classe (`app.js goBack`).

## 3 ter. Ajouts de la 2.2
- **Kit** : `block(title, children, { more })` (réglages en blocs, « Plus de réglages » repliés) ; `ui/floatTimer.js` (`floatSet(key, {route, label, text, state, active, hidden})` / `floatClear`) : pastilles des chronos lancés puis quittés ; `chronoView.miniChrono` (chrono de la Séance du jour).
- **Précédent** (`app.js goBack`) : dialogue → panneau `[data-sheet-close]` → page d'une classe = accueil → onglet secondaire → `[data-back]`. Seul l'accueil laisse fermer l'appli.
- **Carnet** : `headBtns` (Évaluation / Séquence) ; `sequence` retiré de `GENERAL_TOOLS`. Libellé du bouton : « Nouvelle évaluation » (0), « Évaluation » (1), « Évaluations (n) ».
- **Évaluation** : tri par `sortMenuBtn` (flèche « Élève ») et en-têtes `.sorth` ; plus de seg de tri.
- **Circuit** : `wo8Cfg(level)` / `WO8_LEVELS`, circuits `b-wo8-*` ; `QUIZ` (18 vrai/faux) dans `data/ctplus.js` ; code enseignant = `exitCode()` de `selfEval.js` (clé `selfCode`).
- **Kivaou** (`logic/kivaou.js`) : `addDuel` (deux groupes `pair`), `partnerOf`, `settled`, `RELAY_LEGS`, groupe `relay: true`, `tooShort` (< 1 min).
- **Stratégie TT** : `logic/strategie.js` (`STRAT`, `pointsForts`, `exemples`), `ui/strategieView.js`, `act.strategie = { v{sid:{reg,place,fort,serv,effet}}, faible{sid:k} }`.
- **Import Trame EPS** : `import/trame.js` (`readDocxTables`, `trameToSequence`), `readZipDirectory` exporté de `import/xlsx.js` ; profil de classe complété seulement dans les cases vides.
- **AS** : `teamText(t)` sur le modèle de l'enseignant (`genre`, `rdvLieu`, `repas`, `repasLieu`, `retour`, `materiel`), `teamDefaults`, `fixCollectif` ; `asLogo` = montagnes PEPS dans un anneau orange / bleu.
- **Icônes de classe** : `paletteFromColor(cls.color)` ; `cls.icon = { shape }` seulement.
- **Sauvegarde** : `exportAll().prefs` = clés localStorage `eps-*` sauf route / reprise / verrou ; `writePrefs` (remplacement : toutes ; fusion : celles absentes).
- **Tests** : `tests/v22.test.mjs`, `tests/e2e17.mjs` (+ `tests/fixtures/trame-test.docx`), helpers `inModel`, `dragEl` dans `tests/nav.mjs`.

## 3 quater. Ajouts de la 2.3
- **Bandeaux** : `foundations.decorateTopbar` teint la page d'une classe (`.clsbar`) et ses outils avec `classTint(cls.color)` (couleurs très claires assombries) ; fil d'Ariane `.crumbs` à la place du sous-titre (le reste du sous-titre : `.crumbrest`) ; `carnet.openActivity(clsId, actId)`.
- **Précédent** (`app.goBack`) : page d'une classe → onglet principal (Carnet) → accueil.
- **AS** : `asLogo` déplacé dans `ui/classIcon.js` (réexporté par asView) ; onglet Compétitions en ligne (`TV.team`), `wordDialog` (détails) → `textDialog` ; `teamText(t, nameOf)` ajoute « Élèves convoqués ».
- **Séances communes** : `kit.sessionCards(items)` (cartes ; `menu` ou `remove`) ; `ui/archive.js` pour les outils à état unique (meta partagée `seances:<outil>:<actId|free>`, `archiveItem`, `archiveScreen`) : Mario Kart, Kabaddi, Montée, VMA. Tables / Rings : onglets Séance · Toutes les séances · Tableau général ; Terrains : `act.terrains.sessions[]` + `date` (le jour précédent est rangé à l'ouverture).
- **Kivaou** : répartition `addRepartition` (groupes `rep`, `duos`, `dend[]`), `arriveDuo` / `undoDuo`, `batchOf`, `REP_BALISES = 10` ; reprise `session.resumedOn` ; onglet `seances`.
- **Séance du jour** : `cls.today.tools = [{ type, actId }]` (raccourcis, remis à zéro chaque jour) ; `carnet.useTool` exporté.
- **Réglages** : `block()` dans tous les éditeurs de préréglages.
- **Sauvegarde** : meta locale `safetyBackups` (3 copies, remplace `safetyBackup`), `restoreSafetyCopy(at)` ; `sendToOtherDevice()` ; meta locale `deviceName` (aussi dans l'export) ; `newestLocal()`.
- **Test guidé** : retiré en 2.4 (« Rechercher une mise à jour » et l'info de version restent).
- **Téléphone** : CSS `@media (max-width: 599px)` en fin de fichier ; harness `phone` (390 × 844).
- **Pas fait (à rediscuter)** : clôture automatique des séances d'outils à la « Fin de séance ».

## 3 quinquies. Ajouts de la 2.4
- **Menu ☰** : `ui/drawer.js` (`openDrawer`, `menuButton`, `pathOf(route)`), ajouté par `decorateTopbar` ; Précédent ferme d'abord le menu.
- **Arborescence** : `app.treeParent(r)` ; `back()` enlève `iid` / `tid` (retour à l'accueil de l'outil), puis remonte au parent (classe, accueil).
- **Instances** : `ui/instances.js` — registre meta `inst:<outil>:<actId|free>` = `{ list, open }`, `instanceTabs` (Accueil + onglets ✕, 4 max), `toolScreen({ tabsNode })`. Mario Kart (`mk:<ctx>:<iid>`, 'main' = ancien état), Kabaddi (`kab:…`), Tournoi (`tid`), Défi (`iid` = id de la séance de défi), Équipes (`setId`).
- **📌** `INST.pinButton(r, { type, iid, label, params })` (seulement depuis une classe, classe CSS `seapin`) → `cls.today.tools` ou `seance.tools` ; `INST.pinnedFor(cls, act)` lu par la Séance du jour (raccourci avec `params`). AS : Équipes et Tournoi d'office (`T.asTools`).
- **Carnet** : `cls.currentActId` (★), `activities.currentAct(cls, evals)` ; onglets hub · today · eval (si l'activité a des évaluations) · notes · results · forgets ; `P.act` filtre les notes ; `suiviView.presetResultsActivity`.
- **Multi-sélection** : `drag.attachDrag(…, { multi: true })` (Montée de niveau, Terrains).
- **Équipes** : `teams.GROUP_KINDS`, `kindOf`, `kindLabel` (Troupes en danse / acro / cirque), `convertSet(set, to)` (clubs = équipes 1+2, 3+4…). Outil non libre, libellé « Équipes et groupes », bouton « Nouveau groupement ».
- **Raquettes** : inventaire commun meta `raquettesInv` = `{ total, log[] }` (migré des classes), `RQ_STATES` ok / watch / bad / out / lost, `nextFree` ; outil libre = inventaire.
- **Circuit training** : `CT_PRESETS` n'est plus affiché dans le chrono (encore utilisé par Réglages › Préréglages) ; `circuitPicker` (« Libre », optgroups Séances coaching / équipe EPS / Mes circuits, aperçu) ; tri `C.sort` (récents / nom / nb / axe ; `at` sur les circuits) ; onglet `seance` = Coaching (`projectTable(m)` : `COLS` avec couleurs, `F` = réponses « À remplir ») ; séances meta `ctCoaching` (`{ id, at, classId, minutes, project, axe, ids, coach, sportif }`), circuit `co:<id>` ; onglet `coachs` si non vide ; `presetCircuit(cfg)` (utilisé par Défi › « Ouvrir le chrono du défi »). Mode élève : projets 8 et 12 min (plus de niveaux WO8).
- **VMA** : `DI.mode` 'tour' | 'dist' (localStorage `eps-vma-dist`), `lapTime`.
- **Zones de chute** : `volantScore(M, kind)` ; `M.fouls { A, B }`, `M.log` (annuler) ; `D.sides` (noms) ; onglets simple / double (couloirs grisés en simple).
- **Stratégie** : symboles de la fiche verso dans `img/strat/*.png` (repris de l'artefact de la fiche, à l'identique) ; onglets classe · fiche · exemples · donnees ; `strategie.faible2`.
- **Séquence** : `r.tab === 'seances'` seul décide de l'onglet (bug corrigé), titre prérempli ; couleurs par rubrique (`sec-<id>`).
- **Modèles** : couleur pastel par ligne ; `actModel` ouvre le 1er niveau évalué, `.noeval` grisé.
- **Drive** : `drive.file`, dossier « PEPS », `DEFAULT_CLIENT_ID` intégré (projet Google Cloud « PEPS » en production, `confidentialite.html`) ; synchro au démarrage et en quittant ; `controller.disconnect()`.

## 3 sexies. Ajouts de la 2.5
- **Synchro** : `engine.mergeRecords(store, a, b, deviceId)` fusionne tout conflit (évaluations : `mergeEvaluations` ; sinon le plus récent gagne, champs absents repris, listes d'éléments `{ id }` réunies, y compris `value` des réglages partagés ; suppression plus récente = supprimée). `run({ resolutions?, beforeMerge? })` : plus de statut 'conflicts', `merged` dans le résultat ; `resolutions` reste possible ('local' | 'remote' | 'merge'). `planSync` : même contenu mais tampons différents → le distant est adopté (sinon « en attente » à vie). `controller.askConflicts` supprimé ; copie de sécurité `makeSafetyCopy('avant une fusion de synchronisation')` avant chaque fusion.
- **Google** : `drive.AuthError` ; `GoogleAuth(getClientId, getHint)` : `prompt: ''` (interactif, consentement seulement si besoin) ou `'none'` (silencieux) + `login_hint` = meta locale `driveEmail` (lue par `DriveApi.email()` = `about.user.emailAddress`, autorisée par drive.file). État de synchro `reconnect` : pastille « Toucher pour reconnecter » → `app.sync.connect()`. 404 → `folderId` oublié.
- **Archives** : `archive.archivedCards(tool, r, reopen)` = anciennes séances (meta `seances:<outil>:…`) en cartes de l'accueil (Mario Kart, Kabaddi) ; `archiveScreen` / `archiveItem` restent pour Montée, VMA, Tables, Terrains, Kivaou. `sessionCards` : `curLabel` (badge « Ouverte »).
- **Carnet** : onglet `eval` avec une seule évaluation → `go('eval', …, { replace: true })` ; les entrées `classPage` + `tab: 'eval'` de la pile perdent leur onglet (pas de boucle).
- **Dates** : `util.todayISO(d = new Date())` (date locale) remplace tous les `toISOString().slice(0, 10)`.
- **Interface** : `app.markScrollers()` (après chaque rendu) : classes `ovf` / `mid` / `atend` sur `.toolbar` et `.seg` qui débordent, onglet actif centré. 📌 : libellé dans `.seapinl` (masqué sur téléphone). Icônes `racket` (redessinée) et `download` pour « Sauvegarder ». CSS 2.5 en fin de fichier (téléphone : fenêtres en bas d'écran, `.instnew` en colonne, `.bxstage` carré, `.icgrid` / `.rs-grid` / `.rs-aside` sur une colonne ; tablette : `.tdside` étiré ; étiquettes sans capitales espacées).
- **Code mort retiré** : ALL_PF_IMAGES, LEVEL_KEYS, importSum, removeActModel, knownActivities, arbitre.setSelf, isAS, CT_KEYS, ATTACK_MS, getObs, getSelf, clearSelf, profileHasContent, estimateMinutes, distanceAt, safetyInfo, PALETTE_NAMES, drawerOpen, unitMenu, WO8_LEVELS / wo8Cfg.
- **Outils** : `tools/serve.mjs` (`npm run serve`, Node) ; `harness.mjs` signale les éléments « rognés » ; `tests/e2e20.mjs` (2.5) ; e2e2 corrigé pour Windows (`fileURLToPath`).

## 3 septies. Ajouts de la 2.6 (charte commune)
- **Barre du haut** : `app.fitTopbars()` (après chaque rendu et au redimensionnement) replie les `button.btn` directs de `.topbar` (classe `folded`, le `primary` en dernier) tant que le titre fait moins de 220 px (120 sur téléphone), que la barre déborde ou dépasse 76 px ; sur téléphone un seul bouton reste. `dom.popMenu` reprend `topbar.folded` en tête de menu ; sans menu ⋮, un bouton `.automore` est ajouté. CSS : `.topbar` sans retour à la ligne, titres en une ligne avec « … ».
- **Mouvement** : `app.motion()` : nouvel écran (route sans `tab`) → `.reveal` (balayage `clip-path`, décalé) sur `CARDS` ; sinon l'élément touché (mémorisé au `pointerdown` par son chemin dans le DOM) reçoit `.pulse` s'il a changé, ou son `svg` reçoit `.morph` si seule l'icône a changé. Tout est coupé par `data-motion="reduced"`.
- **Pastel** : `kit.pastelHue(seed, prev)` (12 teintes, stable, différente de la voisine) + `kit.pastel(hue)` ; classe `.pastel` (variables `--pcbg`, `--pcline`) sur `sescard`, `evrow` (interclasses), `kvcard` (prêt / en course), `ldcard` (`TABLE_HUES` par numéro).
- **Évaluation** : `app.classTabsNode(classId)` (défini dans classesView, onglets `classTabs(cls)`) affiché sous la barre de l'écran `eval` ouvert depuis une classe. Niveau dans la saisie rapide → `nextStudentId` + `V.flash` (case `.pulse`). `scoring.proposeFromObs(ev, cid, obs)` (moyenne des `proposedScore`, arrondie au pas) et `proposeAll(ev)` (cases vides avec brouillons seulement). Onglets `Saisie · Mode élèves` dans la barre du tableau.
- **Mode élèves** : verrou `{ id, base }` (base = auto-évaluations déjà validées au départ) ; `needsCode(ev)` : code seulement si une nouvelle a été validée depuis ; sinon bouton « Quitter ».
- **Interclasses** : `IC.mirrorSchedule(ts)` (à la création : le 2e tournoi copie le calendrier du 1er, classe par classe, arbitres compris), `IC.rundown(rec)` (ordre de passage, alternance sur un terrain), `IC.applySettings(rec, S)` / `IC.settingsOfRec(rec)` (durée, points, sponsor, table de marque, égalisation). Écran : onglets `icTabItems` (deroule · play · rank · titles ; `play` → route `tournoi` scope `ic`, qui affiche `icTabsNode`), `printRundown(rec)`, `liveSettingsDialog(rec)`.
- **Tournoi** : ⋮ › Réglages… en cours (`liveSettings(ctx, ts)` : mi-temps, durée, changement, points, table de marque). Table de marque : colonne du milieu de largeur fixe (`.tn-mid`, `.tn-row`).
- **Kivaou** : `KV.runsOf(s, sid)` (parcours terminés dans la séance ; un duo de répartition compte à son STOP), `KV.perStudent(K, s, sids)` ; bandeau `.kvwait` ; `groupDialog(…, pre)` ; Bilan « Par élève ».
- **Impression** : `printView.fitA4(root, landscape)` mesure la page à la largeur imprimable et règle `zoom` (une page ; deux si l'échelle tomberait sous 60 %) ; la mise en forme de `#print-root` est sortie de `@media print` pour pouvoir être mesurée.
- **Mots** : « Toutes les séances » → « Historique » partout ; bouton « Enregistrer, finir plus tard » (Tables) retiré.
- **Outils** : `tools/peek.mjs` (capture d'un écran après un script) ; harness : écran `tables-seance` ; `tests/v26.test.mjs` (5), `tests/e2e21.mjs`.

## 3 octies. Ajouts de la 2.7 (même squelette pour tous les outils)
- `kit.sessionTabs(r, label)` : rangée 🏠 Accueil (`r.tab = 'seances'`) + onglet de la séance en cours (sans ✕) pour les outils « à état » ; `kit.newSessionBtn(label, hint, onClick)` = gros bouton « + Nouvelle… » de l'accueil.
- `archive.archiveScreen` devient l'Accueil : options `label` (onglet de la séance) et `newSession` ; plus de `tabs`. Montée (`Échelle`), VMA (`Test du jour`, onglets internes Test · Allures), Terrains (`Séance du jour`, « Nouvelle séance » range la répartition dans `D.sessions`), Kivaou (`Séance du jour`, onglets internes Course · Bilan ; `newSes`).
- Tables / Rings : `ldTabs(r, c, s)` = `INST.instanceTabs` avec `param: 'sid'` (registre `inst:tables|rings:<actId>`) ; l'Accueil (`listView`) garde les onglets Séances · Tableau général ; anciens liens `tab: sessions|overview` dans une séance → Accueil.
- Harness : écrans `*-accueil` ; signale « ◆ n boutons principaux » quand une barre en colore plusieurs. `tests/e2e22.mjs`.

## 3 nonies. Ajouts de la 2.7.1
- **AS en double** (cause de la « perte » des inscrits : un 2e appareil créait une AS vide avant sa 1re synchro, puis les deux AS coexistaient) : `AS.mainAS(classes)` (la plus fournie, sinon la plus ancienne) utilisée par l'accueil, le menu ☰ et `openAS` ; `openAS` lance d'abord une synchro si l'appareil est relié mais jamais synchronisé (meta `lastSync`) ; `AS.emptyDuplicateAS` retirée (suppression douce) après chaque synchro réussie (`controller.syncNow`). Le moteur de fusion n'était pas en cause (élèves réunis par id).
- **Séance du jour** (`todayTab`, classe `.today.td2`) : `tdmain` = élèves, « Tout le monde présent », `.tdcenter` (outils + dernières équipes) ; `tdside` = fiche + brouillon ; `.tdbar` = Fin de séance, tirage (`.tdb-draw`), chrono compact (`.tdb-chrono`). Téléphone : barre d'une ligne (icônes).
- **Onglets temporaires de la séance** : `openFromToday(cls, act, x)` range `{ type, actId, params, label }` dans `cls.today.open` (4 au plus, remis à zéro chaque jour) et ouvre la route avec `td` (clé). `kit.toolScreen` : si `r.td`, `tabsNode = app.tdTabsNode(r)` (Séance du jour + onglets) ; `afterTabs` (nouveau) affiche `app.tdOpenTabsNode(cls)` sur la page de la classe. `app.back` : `r.td` → Séance du jour.
- **Interclasses** : `icTabItems` = play · deroule · rank · titles ; sans onglet → écran de jeu (tournoi scope ic) ; ← des scores → liste des interclasses (`treeParent` `{ list: true }`). Tournoi partagé sur un terrain : `mixedList` (table de marque) et colonne `mixedCol` (sans table) suivent `IC.rundown` ; pastille `tnTag`.
- **Divers** : `app.motion` sans `reveal` ; thème « dark » lu comme « gym » ; `toolScreen({ tabsBack: false })` pour les onglets de choix (niveaux d'un modèle).
- Tests : `tests/v271.test.mjs`, `tests/e2e23.mjs`.

## 3 decies. Ajouts de la 2.7.2
- CSS « Choix lisibles » (fin de fichier) : `.dlg .seg`, `.field .seg`, `.settings .seg` en pastilles séparées (choisie : `--accent-soft` + ✓) ; `div.field` = titre au-dessus. Les onglets (`.toolbar .seg`) ne changent pas.
- `dom.js` : `Element.prototype.replaceChildren` ignore `null` / `false` (un « null » s'affichait dans la fiche d'un inscrit AS).
- Harness : captures de fenêtres `dlg-as-inscrit`, `dlg-as-appel` (préfixe `dlg-` : la fenêtre reste ouverte).

## 3 undecies. Ajouts de la 2.8 (relecture et harmonisation ; audit : `AUDIT-2.8.md`)
- **Synchro** (`sync/engine.js`) : fusion à trois voies `mergeRecords(store, a, b, deviceId, ancestor)` champ par champ et liste par liste (`mergeValue`, `mergeList`, `idLists`) ; l'ancêtre commun est gardé dans le magasin local `ancestors` (`db.js` DB_VERSION 3, jamais exporté ; `repo.ancestor(key)`, `repo.keepAncestors(base)`). Le format de `peps-sauvegarde.json` ne change pas.
- **Fiabilité** : `backup.makeSafetyCopy` garde 3 copies de fusion + 3 autres ; `repo.onWriteError` → message ; filet d'erreurs global dans `main.js` (au plus un message par minute).
- **Navigation** (`app.js`) : `back()` retire le paramètre de carte (`CARD_PARAM` : tables/rings → `sid`, equipes → `setId`) pour revenir à l'accueil de l'outil ; `SESSION_TOOLS` (terrains, kivaou, montee, vma) reviennent à l'onglet Séances. `instances.openToday(r, param, list, dateOf)` ouvre la carte du jour quand `r.latest`.
- **kit.js** : `newTile(label, hint, onClick)` (grande tuile, `.instnew` / `.newtile`) ; `sessionCards(items, { empty, add })` = tuile puis cartes, `.sesempty` si vide ; appui long (550 ms) sur `.sescard` = `popMenu` de la carte ; 📌 ajouté seul par `toolScreen` pour un outil de `TOOLS`.
- **floatTimer.js** : `floatSet(key, { route, label, active, text, state })` pour Mario Kart, Kabaddi et les terrains du tournoi (le tournoi ne se met plus en pause en quittant).
- **Symboles** (`dom.js`) : nouveaux dessins heart, gift, calendar, nocamera, wand, circle ; `.pinbtn.on` rose (♥) ; `th.sortable` = chevron CSS.
- **Lisibilité** : 13 px minimum sauf repères des cases d'évaluation, `.kvgrid.d3` et pastilles d'une lettre ; zone de toucher 44 px par `::after` invisible sur les petits boutons ; `.plan` (badges PAP/PAI/PPS) limité à `i.plan` (il rétrécissait les prénoms de Tables, `.ladder.plan`). Téléphone : titre sur 2 lignes, `.crumbrest` masqué, Kivaou « Nouveau groupe » dans ⋮.
- **Propositions** : P1 point de synchro (`syncChip` + `.mini`, ajouté par `decorateTopbar`) ; P3 `help.WHATS_NEW[version]` montré une fois quand `appVersion` change ; P4 `help.FIRST_STEPS` / `showFirstSteps` (☰) ; P7 appui long ; P8 `toast` « Annuler » + `repo.restore` après suppression d'une évaluation ; P9 `.drwtext` (☰) → `setDisplay({ text })`.
- **Harness** : déterministe (hasard à graine, compteur d'UUID, horloge figée à 9 h pendant la préparation) ; `tests/v28.test.mjs` (9 tests de fusion) ; `tests/e2e24.mjs` (navigation, tuile, point de synchro, appui long, Annuler, Premiers pas, taille du texte, Quoi de neuf).

## 3 duodecies. Ajouts de la 2.9
- `app.js` : ancre sous le doigt (`setAnchor` / `holdAnchor`, même élément remis à la même hauteur après un rendu) ; `fitTexts()` réduit la police des éléments `.fit`.
- `dom.js` : `ICON_PAINT` (parties pleines colorées des icônes).
- `classesView.js` : `classMenu(cls, tab)` = ⋮ selon l'onglet. `exports.js` : plus de feuille Présences.
- `evalView.js` : `.evedit` (nom, date) ; `teamsView.js` : `createSetForEvaluation(ev, kind)` et `ev.levelSet` (groupes de niveau suivis depuis l'outil Équipes, dans `syncLinkedTeams`).
- `library.js` : activité « Jeux athlétiques » (identifiants `lib-mario-kart-…` gardés via `libKey`) ; migration du modèle installé dans `upgradeLibrary`.
- `as.js` : `isPlaceholder`, `autoTeamName`, `teamName` ; `asView.js` : `asTeamsTab(cls, r)` en cartes, `r.team` = équipe ouverte (`CARD_PARAM.classPage`).
- `interclasses.js` : `rundown` numérote 1, 2, 3… sur tout l'événement ; classe `.soon` = match suivant.
- `todayView.js` : `redoTeams` (« Refaire avec les présents »).
- **Espace commun** : `js/sync/team.js` (fichier partagé synchronisé par `SyncEngine` avec `select` + `baseKey: 'teamSyncBase'` ; Sheet refait en CSV par l'API Drive ; sélecteur Google pour rejoindre : clé `DEFAULT_PICKER_KEY` ou Réglages ; `adoptTeamAS`), `js/ui/teamSpace.js` (bloc Réglages). Meta `team` synchronisée (suit sur le téléphone), `teamSyncBase` / `teamSheetSig` locales.
- `help.js` : `showPriseEnMain()` (premier lancement et Réglages › Général › Découvrir) ; charte « nouvel outil » dans CLAUDE.md.

## 3 terdecies. Ajouts de la 2.9.1 (préparation de la 3.0 : `DOSSIER-3.0.md`)
- `ICONS.vest` (dom.js) : un chasuble seul, rempli avec la couleur de l'équipe (`shirtIcon` de tournoiView, `shirts` de teamsView). L'icône `teams` garde ses 2 chasubles, celui de devant rempli en `currentColor`.
- `ESSAI` (util.js) = chemin contenant `/essai/`. Alors : base IndexedDB `eps-eval-essai` (main.js), `SyncController.connected` toujours faux et `connect()` refusé, bandeau `.essai-band` (22 px, `#app` raccourci d'autant). sw.js : préfixe de cache `eps-essai-` ou `eps-eval-` selon la portée ; chaque version ne vide que ses propres caches. Le localStorage reste commun (route, préférences d'affichage : sans risque). `tools/essai.mjs` fabrique le dossier (manifest « PEPS essai », id propre).
- Accueil : `syncWarn()` / `syncStaleDays()` (home.js) d'après la méta `lastSync` (posée par le moteur après une synchro réussie).
- Compatibilité : `tools/fixture.mjs <url> <fichier>` fabrique une sauvegarde fictive (classe, appel, oublis, équipes, évaluation remplie) avec le code servi ; `tests/compat.test.mjs` relit chaque `tests/fixtures/sauvegarde-*.json` (import + réparations du démarrage) et vérifie que rien ne manque. `SCHEMA_VERSION` reste 1 : à augmenter au premier vrai changement de format de la 3.0, avec la conversion.
- Tests : 197 unitaires ; e2e `tests/e2e291.mjs` (lancer `node tools/essai.mjs` avant, `--retirer` après).

## 3 quattuordecies. Ajouts de la 3.0
- **Charte** (style.css, bloc `/* ===== 3.0 ===== */`) : `--accent #5fa3bb`, `--ciel`, `--sable`, `--terre(-claire)`, `--zebre`, `--signal`, `--absent` ; tailles `--t-petit 13`, `--t-texte 16`, `--t-bloc 18`, `--t-ecran 22`, `--t-grand 34`, `--tap-cours 48`. Les `.insttabs` ont l'allure des onglets segmentés.
- **Séance du jour** (todayView.js) : `rollOpen = !T.rollDone && !T.rollFolded` ; panneau `.tdroll` ou résumé `.tdsum`. `draftDialog(cls)` exporté, appelé par ⋮ › Notes de séance.
- **Appel dans les outils** : `dayTag(cls, sid)` (badges.js) → `span.daytag.absent|inapte` ; tournoiView `fillFromSet` retire les absents ; strategieView lignes `dayoff`. Rotation, Défi, Mario Kart, Duathlon : pas de liste d'élèves, rien à relier.
- **Évaluation** (evalView.js) : `scaleNote(comps)` ; classes de ligne `dayoff` et `cur` ; `.sheet .obsrow { padding: 0 }`.
- **Fin de séance** : `endSession(…, tools)` → `entry.tools`, `se.toolsUsed`, `cls.today.open = []` ; `toolsUsedToday(cls)` (lastUsed du jour). drag.js `selCount`, `selectChip` ; Équipes en `multi: true`.
- **Homonymes** (schema.js) : `fmtInitial` (« Be »), `studentLabel` ; `disambiguate(list)` donne 2 lettres du nom aux homonymes. pronote.js : `splitFull` garde `last` le temps de `disambiguate`, puis le supprime ; `splitName` (exporté) ne le renvoie jamais. classEditor : initiale jusqu'à 2 lettres, doublon = même libellé complet.
- **Changer de classe** : `moveStudentToClass(from, to, sid)` (classes.js) : même id, `active: false` + `movedTo` dans l'ancienne, oublis copiés. Bouton `share` « Changer de classe » (classEditor), annulable 8 s. `offerRunningEvals(cls, s)` : toast « l'ajouter aussi aux évaluations en cours (N) ? » → `addStudentToEvaluation`.
- **Fiche élève** : `studentFile(cls, sid)` (logic/fiche.js, nouveau, dans ASSETS) → appel (journal), oublis, rôles (`badgesOf`), parcours Tables / Rings (`overview`), tournois (`palmares`). Affiché en tête de `studentSummaryDialog` (« Fiche de l'élève · … »).
- **Par compétence** : `byCompetence(ev)` (results.js) ; `compPanel` dans l'onglet Résultats (suiviView.js), sur la dernière évaluation de l'activité (`activityEvals`) ; boutons `.lvcount`.
- Tests : 201 unitaires (`tests/v30.test.mjs`, homonymes dans v21) ; e2e `tests/e2e30.mjs`. Format des données inchangé (`SCHEMA_VERSION` 1) : seuls des champs facultatifs s'ajoutent (`movedTo`, `leftAt`, `entry.tools`, `se.toolsUsed`).

## 3 quindecies. Ajouts de la 3.1
- **Kivaou (logic/kivaou.js réécrit)** : `FORMS` (libre, defi, repart, mass, relais, eval), `COURSES_DEFAULT` (champs `form`, `balises`, `maxMin`, `common` pour la répartition, `loop` pour l'évaluation), `LEGS_DEFAULT` (sprint 8 min / 4, distance 12 / 4, orientation 12 / 6). `normalizeSettings` migre les anciens réglages (appelé par `kivaouOf`). Groupes : `addGroup` (forme, `maxMin` figé), `addDuel`, `addDuoGroup` (mass : `dsought` partagé par `splitBalises`, `setShare` garde 4 minimum ; repart : `csought`/`cfound` communs + `dsought`/`dfound`), `addRelay` (`order`, `lend`, `lfound`, `arriveLeg` lance le suivant). Résultats par coureur : `runnersOf` → `bilan`, `perStudent`, `overall`. Niveaux CO : `CO_RULES`, `coLevel`, `coSuggestion`, `loopsDone`. Commentaire : `g.note`. Préréglage du groupe suivant : `settings.last = { form, course: {forme: id} }`.
- **Écran (ui/kivaouView.js)** : cartes unifiées (`kvcard pastel`, couleur `hueOf(g)`), `duoCard`, `relayCard`, `duelCard` ; `fitKv` resserre la grille (`data-fit` 0 → 4) tant que tout ne tient pas (pas sur téléphone : une colonne) ; départs communs : `commonStarts` → un seul temps dans le bandeau ; `groupDialog` (6 formes, mode Modifier via `editGroup`), `noteDialog`, `resultDialog(…, only)` (balises d'un duo / relayeur), `kivaouEdit` (parcours forme par forme + spécialités).
- **Bibliothèque** : `LIBRARY_VERSION = 3`, grille Course d'orientation 4e (6 critères, /20, `perf: { type: 'kivaou', loop }`) ; `upgradeLibrary` l'ajoute aux installations existantes (sans toucher une grille déjà là). evalView : branche `perf.type === 'kivaou'` → « Proposer … ».
- **Séance du jour** : `T.rollOpen` (ouvert / fermé, indépendant de `rollDone`) ; « Fin de séance » prévient des groupes Kivaou dehors (`.tdendwarn`). Onglets : `app.tdSync(r)` (todayView, appelé par `toolScreen`) ajoute la carte affichée à `T.open` (max 6) si on vient de la séance ou si l'outil est épinglé aujourd'hui ; `go()` garde `td` dans un même outil.
- **Espaces** : `html[data-space]` (class, as, free, home) posé par `decorateTopbar` ; bandeau `.spacebar` pour outils libres / accueil ; « Outils › » dans le sous-titre des outils libres (sur la même ligne). Indice de profondeur (point 16) non fait : il aurait pris de la place au titre.
- Tests : 208 unitaires (`tests/v31.test.mjs`) ; e2e `tests/e2e31.mjs` (e2e11, 17, 18 adaptés). Capture `kivaou` chargée (8 groupes). Format : anciens groupes Kivaou lus tels quels (`formOf` devine la forme).

## 3 sedecies. Ajouts de la 3.2
- **Tournoi (logic/tournament.js réécrit)** : poules 1 à 3 (`t.pools`, `side-A/B/C`), terrains 1 à 3 toujours remplis, `perTeam` (matchs par équipe) ou temps disponible (`planTime`), `meet` (1 à 5 rencontres contre la même équipe), `backToBack`, phase finale `finals` = none / final / both / cross / place ; `adjust` refait la suite (équipes, temps, terrains) en gardant les scores ; `migrateList` / `mergePair` lisent les anciens tournois (2 tournois parallèles → 2 poules). `perTeamSummary`, `roundsOf`, `currentSlot`, chrono commun `t.live` (`liveStart/livePause/liveElapsed`).
- **ui/tournoiView.js réécrit** : création avec aperçu (`.tn-prevgrid`, `.tn-sum`), « Plus de réglages » replié ; onglets Table de marque / Déroulé / Qui joue où / Classement(s) / Titres (interclasses) / Correction, qui n'arrêtent pas le chrono ; `roundBar` (chrono commun, Valider la ronde), `courtCard`, mode suivi (`.tn-suivi`, sans table de marque), `adjustDialog`. Interclasses (logic/interclasses.js : `{ ic, t }`, `migrateRec`) passent par la même vue (scope 'ic') ; Ultimate et basket seulement ; noms de classes gardés.
- **Montante-descendante (logic/md.js, ui/mdView.js, route 'md')** : modes solo / duo / équipe, sports (TT, bad, lutte, boxe, doubles, basket 3c3, ultimate), toujours un arbitre par terrain (`sizes`, `layout` : 2 jouent, les autres arbitrent), `nextRound` (règle up / down, « si je gagne au 1 j'arbitre au 1 »), `setWinner` / `advance` / `undo`, `rebalance` (retard, sortie, nombre de terrains), `swap` (glisser-déposer), `standings`. Données : `act.md.sessions` ou méta `md:free`. Tables / Rings (`PLACES.md`) et Terrains (`fromMd`) placent d'après `lastMdOrder(act)`.
- **Onglets Correction** : Kivaou (`editTime`, `editBalises`, `editCourse`, `addRun`, `removeRun`, `applySettings`), Test VMA (`resultAt`), Kabaddi (`setCounts`), Mario Kart (bilan et correction), Tables / Rings (rang et place). Charte : « avant, pendant, après » dans CLAUDE.md.
- **Divers** : méta `showDemo` (Réglages › Général) et `demoHidden(c)` (drawer.js) ; case « Classe d'essai » (`c.demo`) ; icônes `court` (zone de service raccourcie) et `updown`.
- Tests : 226 unitaires (`md.test.mjs`, `v32.test.mjs`, `v32b.test.mjs`) ; e2e `tests/e2e32.mjs` (e2e8, 12, 21 adaptés). Captures : tournoi-*, md-*, *-correct.

## 3 septendecies. Ajouts de la 3.2.1
- **kit.js** : `frozenSort(id, rows, keyOf, cmp)` (ordre figé des onglets Correction, `moved` → bouton « Retrier ») et `resortAll(prefix)` ; utilisé par Kivaou et Mario Kart.
- **tournament.js** : `orderPool` ajoute un terme de rythme (`need`, `total` : chaque équipe au pas idéal) ; `balance` renvoie `pace` (plus long trou / rythme idéal) et le compte dans le coût. Test `tests/v321.test.mjs` (pace ≤ 1,6 sur ~900 cas, écart de matchs ≤ 1 dans une poule).
- **tournoiView.js** : `S.src` ('free' / 'set') et `useSet(S, ctx)` ; en classe sans composition, nombre d'équipes au choix. Réglages : CSS `.tn-setup .ctrow` (lignes séparées). Barre de ronde `.tn-roundbar` en flex, collante, chrono jamais coupé.
- **md.js** : `MD_SPORTS[k].short` (TT, Bad…) pour les titres et le choix du sport. Textes `hint` des outils raccourcis ; carnet.js : plus de « Nouveau / Nouvelle ».

## 3 duodevicies. Ajouts de la 3.3 (lots 1 et 2 de l'audit)
- **logic/clock.js** : `warnAt`, `alertAt` (seuils proportionnels), `untilMs('10:42')`. **chronoView.js** : état `alert` (rouge fixe) dans `panelState`, `hhmmText`, « Jusqu'à » dans `addDialog`. CSS `.cpanel.alert`, `.floattimer.alert`, `.tdmc[data-st=alert]`.
- **kit.js** : `awakeChip(on)` (témoin `.awakechip`, icône `sun` de dom.js) quand le Wake Lock est tenu.
- **kivaou.js** : `suggestCourse(K, s, form, sids)` (remplacé en 3.4 par `lastToDo`) ; `groupDialog` : `st.manual` (choix à la main), `pickCourse` relancé quand les élèves changent.
- **teams.js** : source `comp:<nom>` dans `levelScores`, `competenceNames(evals)` ; teamsView : optgroup « Une compétence ».
- **vma.js** : `plotsOf(lap)`, `plotsPerMin(kmh, lap)`, `plotsText` ; vmaView : colonne et `plotsNote()`.
- **scoring.js** : `baremeNote(bareme, pct, smooth)` ; Défi : `S.smooth`.
- **as.js** : `activitiesFrom(text)`, colonnes `licence` et « Niveau Classe » (`fromLevel` : ne remplace jamais une classe connue), `yes()` accepte « O » ; asView : champ « N° de licence ».
- **tournament.js** : `addPass`, `matchPasses`, `teamPasses` (`m.pass = {a:[ok,ko], b:[ok,ko]}`, annulable par `undoPoint` via `m.log {s, p}`), `simulate` / `clearSim` (`m.sim`), `levelPools` (serpentin d'après `team.stars`) ; SETTING_KEYS + `passes`, `simBtn`, `levels`.
- **tournoiView.js** : `passRow`, `starBtn`, colonne Passes de `rankTable`, classe `sim` (gris italique), `projItem` / `projView` (route `proj`).
- **main.js** : fenêtre vidéoprojecteur `?proj=<route JSON>` : `startProjection` (repo en lecture seule, BroadcastChannel « peps-proj » qui reçoit chaque enregistrement classes / freetools de la fenêtre principale). Proposé seulement si `(pointer: fine)` et largeur ≥ 1024.
- Tests : `tests/v33.test.mjs`, `tests/e2e33.mjs` ; e2e31 : le parcours proposé remplace « même parcours que le groupe précédent ».

## 3 undevicies. Ajouts de la 3.4 (lot 3 de l'audit)
- **kivaou.js** : `suggestCourse` remplacé par `lastToDo(K, form, sids)` (le seul parcours — ou la seule boucle en évaluation — qu'il reste à faire à ces élèves, sinon null). `groupDialog` / `pickCourse` : parcours du groupe précédent (`last.course[form]`), remplacé par `lastToDo` sauf en mass start ou choix à la main ; repère `st.last1` « Dernier parcours à faire pour ces élèves ».
- **CSS réglages** : `.dlg-body > .dlg-body` sans marge (settingsDialog imbriquait deux `.dlg-body`), `.kblock`, `.setbody`, `.checkrow` resserrés ; `.tn-setup .ctrow` 7 px.
- **logic/tirs.js** + **ui/tirsView.js** (route `tirs`, icône `hoop`) : `SPORTS` (basket 15 × 14 m, hand 20 × 20 m, zones), `zoneOf(sport, x, y)`, `addShot`, `addForgotten`, `stats`, `byShooter`. Données `act.tirs = { sessions: [{ id, date, sport, shots: [{ id, sid, x, y, ok, zone }], who }] }` ou meta `tirs:free`. Terrain en SVG (`courtSvg`), mode Réussi / Raté (`UI.ok`, non enregistré).
- **logic/tour.js** + **ui/tourView.js** (route `tour`, icône `globe`) : `LEVEL_COLORS` (sans, jaune, vert, bleu clair, orange, rouge…), `pointsFor`, `colorFor`, `win`, `undo`, `setTours`, `ranking`. Données `act.tour.sessions` / meta `tour:free` (`players`, `tours`, `log`, `max`, `names` en libre). Préréglage `tour` (`max`).
- **logic/ult6.js** + **ui/ult6View.js** (route `ult6`, icône `disc`, classe seulement) : textes de `ultimate.Elodie.html` (`EX1`, `NIV`, `DEF`, `ZONES`…), `smiley`, `nextLvl`, `suggestDefi`, `blankFiche`, `l2Of`, `proposedOf`, `lastFiche`. Données `act.ult6 = { sessions: [{ id, date, fiches: { sid: { ex1, l1, p1, l2, p2, defi, pts, won } } }], levels: { sid: 0-3 } }` ; `levels` ne change qu'à la validation (Suivi).
- **activities.js** : TOOLS `tirs` (#f9d3b4), `tour` (#e8d4ea), `ult6` (#c9ebe6) ; `toolsForActivity`, `TOOL_GROUPS` (« Basket et hand », « Ultimate », `tour` dans Badminton, Boxe, TT), `TOOL_ACTS`.
- Tests : `tests/v34.test.mjs`, `tests/e2e34.mjs` ; harness : `tirs-*`, `tour-*`, `ult6-*`, `dlg-ult6-fiche`.

## 3 tervicies. Ajouts de la 3.6.2 (retours iPad)
- **csv.js** `decodeText` : UTF-8, UTF-16, Windows-1252, Macintosh, MS-DOS (page 850), reconnus en comptant les octets des accents. Cause du bug : « Prénom » en Macintosh n'était plus reconnu, la colonne « Nom » servait de prénom.
- **pronote.js** : `parsePronote(texte | lignes)`, `looksLikePronote`, `readPronoteFile` (CSV ou .xlsx) ; titres cherchés dans les 10 premières lignes ; noms seuls = erreur. **classEditor.js** : `pickPronote` (fenêtre commune à la classe et aux Réglages), `pronoteSample`.
- **archive.js** : `archiveScreen({ clear })` = supprimer la séance en cours (annulé par `restore`). Règle : toute carte de `sessionCards` a `menu` ou `remove` ; **tests/e2e36.mjs** le vérifie dans 15 outils : y ajouter tout nouvel outil à séances.
- **style.css** `.iosband` (div dans index.html) : iPadOS 26 floute le haut d'une appli installée s'il n'y trouve pas un élément fixe, opaque, pleine largeur, de plus de 10 px. CSS actif seulement sur iOS installé. Ne pas la rendre transparente ni `pointer-events: none`.
- Tests : tests/v362.test.mjs, tests/e2e36.mjs.

## 3 duovicies. Ajouts de la 3.6.1 (AS)
- **as.js** : `parseInscriptions` reconnaît l'export OPUS (colonnes Numéro JO, Activités UNSS, ID licencié, Compte-LOL, Type Licence) → `opus: true`, pas de `image` ; `jo` (n° jeune officiel) ; `mergeInscriptions` : ligne OPUS = complète les cases vides, met à jour `licence` et `jo`, ne touche pas `image`. Test : tests/v33.test.mjs.
- **asView.js** : `.asmeta` (licence + « pas de photo », toujours présent pour garder la grille), « Jeune officiel n° … » dans les diplômes, champ « N° jeune officiel ».

## 3 unvicies. Ajouts de la 3.6
- **kit.js** : `toolScreen({ onRename })` (titre touchable, classe `evedit`) ; `toolMenu({ main: { label, on, toggle } })` (réglage principal ☑/☐ au-dessus de Réglages…).
- **tirs** : `newSession` → `teams`, `names` ; tir `side` (0 = A à gauche, 1 = B à droite), `x, y` toujours dans le demi-terrain visé ; `byTeam`, `sideOf` ; vue : `courtSvg(s, shots, onTap)` terrain entier (deux demi-terrains tournés par `matrix`), `sportDialog`, `renameTeam`.
- **tournament.js** : `simulate(t, rng, onlyRound)` ; tournoiView : `.tn-sim` dans la barre, Déroulé `.tn-rcard` (onglet Déroulé seulement), `.mt` à `--v` / `--vi` (chasuble).
- **tour.js** : `TOUR_DEFAULT.max` 10, `lose(s, sid)` ; vue : `.tmcell > .tmminus`, `.tmmax` (stepper dans la barre), plus de fenêtre Réglages.
- **acro.js** : `A.ask` + `setAsk` (règles `duree`, `theme` suivies), `checkRules(…, ask)`, `LIAISONS`, figure `jok`, `link`, `after`, `cycleMember`, `moveFigure` (chaîne et liaison restent en place), `linkConflicts` ; vue : `toolSettings` (remplace la fenêtre Règles), `joinNode`, `.acmembers` (details, `K.memOpen`).
- **evalView.js** : `V.pc`, `.evpcbar` et `.pcoff` (masqués seulement sous 600 px).
- **Défis Ultimate 6e retirés** (ult6.js, ult6View.js, icône `disc`) ; carnet : `visibleTools(act.tools.filter((t) => TOOLS[t.type]))` cache un outil inconnu. Défi : `S.smooth !== false`.
- harness : `dlg-set-<écran>` ouvre ⋮ › Réglages… de chaque outil ; `tirs-basket`.

## 3 vicies. Ajouts de la 3.5 (lot 4 : Acrosport)
- **img/acro/** : les 36 photos de `Acrosport_DNB_Enchainement.html` (libres de droits, confirmé par lui), `<code>.jpg` (DH1 … QATR3), dans ASSETS.
- **logic/acro.js** : `FIGS`, `FAM`, `EFF`, `LV`, `DYN`, `DEFAULT_RULES` (les 10 exigences, `auto` = vérifiée), `PENALTIES`, `acroOf(act)` → `act.acro = { rules, groups: [{ id, name, members, theme, music, duration, figures: [{ id, code | dyn, sids }], checks, pen, sent }] }`, `checkRules`, `participation`, `diffPoints` (barème DNB sur 6), `penTotal`, `proposeGym` (≥ 5 de, ≥ 3,5 ac, ≥ 2 ec), `proposeChoreo` (toutes ac, ≥ moitié ec), `targetComps(ev)`.
- **ui/acroView.js** (route `acro`, icône `acro`, classe seulement) : accueil (cartes de groupes, création depuis Équipes), onglets Enchaînement / Passage / Correction, `catalogDialog`, `penRow`, chrono `K.run`, `sendToEval` (observations brouillon `addObs`, envoi précédent retiré via `g.sent[evId]`), `ficheNode` (A4 via `printNode`), `rulesEditor(act, save)` exporté.
- **sequenceView.js** : rubrique « Règles de création (Acrosport) » (`rulesEditor`) si le nom de l'activité contient « acro ».
- **activities.js** : TOOLS `acro` (#f2d9c9), `toolsForActivity`, `TOOL_GROUPS` « Acrosport », `TOOL_ACTS`.
- Tests : `tests/v35.test.mjs`, `tests/e2e35.mjs` ; harness : `acro-*`, `dlg-acro-*`.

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
| Tennis de table | Tables, Montée de niveau, Stratégie (2.2) |
| Course d'orientation | Kivaou |

- **Préréglages** (Réglages › Préréglages équipe EPS) : Chronomètre, Équipes, Tournoi, Interclasses, Rotation d'ateliers, Circuit training, Tables, Rings, Kivaou, Mario Kart, Kabaddi, Boxe française.
- **Page d'une classe** (2.4) : Carnet de bord (s'ouvre toujours dessus), Séance du jour, Évaluation (si l'activité en a), Notes, Résultats, Oublis. ⋮ › Exporter les notes (CSV).

## 5. Suite prévue
- **À valider sur la tablette pendant la semaine de tests** : lisibilité de l'arbitre et des couleurs de tournoi de loin, thème « Sombre gymnase », sons VMA, portrait.
- **En attente** (à rediscuter) :
  - pack d'activité à partager entre collègues : il faut d'abord l'expliquer en détail à l'enseignant ;
  - Acrosport : fiche de figures et juge FIT / ART.
- **Plus tard** : évaluation de course d'orientation reliée aux résultats de Kivaou (une grille, pas un nouvel outil) ; évaluation badminton.
- **À valider (2.4)** : première connexion Google Drive réelle sur la tablette et le téléphone (chacun son compte), Coaching « À remplir » avec les élèves, Zones de chute avec score, impression du récapitulatif Stratégie.
- **À valider (2.3)** : répartition Kivaou en vrai, Quick Share entre téléphone et tablette, lisibilité des bandeaux colorés.
- **À valider (2.2)** : défi et relais Kivaou en vrai, lisibilité des tuiles compactes, import .docx de ses vraies trames.
- **À venir (2.1)** : fichiers de séquences proposés d'après ses documents Drive, à importer lui-même (rien d'intégré à l'appli) ; bug « résultats qui se superposent » non reproduit (attendre une capture).
- **Refusées** (ne pas reproposer) :
  - séance du jour automatique selon l'emploi du temps ;
  - appréciations proposées à partir des niveaux ;
  - musique hors connexion (il utilise Spotify) ;
  - inventaire général du matériel (seul celui des raquettes existe, demandé en 2.4), échauffement guidé, relevés jeux athlétiques, outil cross (il n'en fait pas au collège), bouton Partager pour les équipes AS ;
  - mode « tablette prêtée », copie entre classes, projection sur la tablette (ordinateur : autorisée en 3.3 pour Tournoi et Interclasses) ; intégrer ses séquences dans l'appli (il les importe lui-même) ;
  - séparation « sur le moment / en amont » des réglages (il préfère : préréglage + personnalisation sur la page de l'outil).
