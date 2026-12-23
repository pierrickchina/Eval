# PEPS — application tablette (PWA)

> Anciennement « EPS » puis « Évaluation EPS ». Le module **Évaluations** est le premier ; d'autres outils (oublis de matériel, tournois, tennis de table…) pourront s'y ajouter. Les identifiants techniques internes (`eps-eval`, format des sauvegardes) restent inchangés pour ne rien casser.

Application web (HTML / CSS / JavaScript pur, sans build ni dépendance) pour évaluer les élèves en EPS depuis une tablette Android, **hors connexion**, avec sauvegarde locale (IndexedDB), export JSON et synchronisation Google Drive.

## 1. Démarrer

### Essayer sur un ordinateur
```bash
cd eps-eval
npm run serve                      # serveur local (Node), http://127.0.0.1:8765
# ouvrir http://localhost:8765
```
`localhost` est accepté par les navigateurs pour le mode hors connexion et l'installation. Ouvrir `index.html` directement par double-clic (`file://`) ne fonctionne pas (modules JS bloqués).

### Mettre en ligne (nécessaire pour la tablette et Google Drive)
L'installation en PWA, le mode hors connexion et la connexion Google exigent une adresse **HTTPS**. Solution gratuite proposée : **GitHub Pages**.

1. Créer un dépôt GitHub (privé ou public), y envoyer le contenu du dossier `eps-eval/` à la racine.
2. *Settings › Pages* → Source : branche `main`, dossier `/ (root)`.
3. L'adresse sera `https://<votre-compte>.github.io/<depot>/`.
4. Sur la tablette, ouvrir cette adresse dans **Chrome**, puis menu ⋮ › **Installer l'application** (ou *Ajouter à l'écran d'accueil*). Elle s'ouvre ensuite en plein écran, sans barre d'adresse.
5. Ouvrir l'application **une première fois avec du réseau** : elle se met en cache, puis fonctionne sans connexion.

Netlify, Cloudflare Pages ou tout hébergement statique HTTPS conviennent aussi.

### Nouveautés de la version 3.6.2
Retours d'un collègue (iPad).
- **Import Pronote** : une fenêtre montre où cliquer dans Pronote (l'icône à droite de la loupe) ; tous les types de CSV d'Excel sont lus (UTF-8, Windows, Macintosh / iPad, MS-DOS, Texte Unicode) et les classeurs .xlsx ; trois élèves sont montrés avant d'importer ; un fichier qui n'a que les noms de famille est refusé. « Coller une liste » reconnaît aussi une liste Pronote avec ses titres.
- **Suppression** : la séance en cours se supprime dans Montée de niveau, Test VMA, Terrains et Kivaou, comme dans les autres outils, avec « Annuler ». Montée de niveau compte les élèves restés au niveau 1.
- **iPad** : bande unie sous la barre d'état contre le flou d'iPadOS 26 (à confirmer sur un vrai iPad).

### Nouveautés de la version 3.6.1
- **AS** : numéro de licence sur la ligne de chaque inscrit ; numéro de jeune officiel (colonne « Numéro JO » d'OPUS) avec les diplômes, modifiable dans la fiche de l'élève.
- **Import OPUS** : ne reprend jamais le droit à l'image et ne modifie pas ce qui vient du Google Sheet (classe, activités, catégorie…) ; il complète seulement les cases vides et met à jour licence et n° JO. Le Google Sheet, lui, met à jour le droit à l'image.

### Nouveautés de la version 3.6
- **Partout** : le nom d'un tournoi ou d'un groupe d'Acrosport se change en le touchant en haut (plus de « Renommer » dans ⋮) ; le réglage le plus important d'un outil se coche directement dans ⋮ (Prénom du tireur, Boutons de simulation) ; fenêtres de réglages revues en portrait et paysage.
- **Carte de tirs** : basket ou hand choisi à la création ; terrain entier, moitié gauche = équipe A, droite = équipe B (noms modifiables, score de tirs de chaque côté) ; panier, raquette, demi-cercles et rond central redessinés ; Correction par équipe ; icône en vrai panier.
- **Tournoi et Interclasses** : Déroulé en cartes de ronde, équipes dans la couleur de leur chasuble ; « Simuler la ronde » et « Tout simuler » dans la barre dès que le réglage est coché.
- **Tour du monde** : jusqu'à 10 points (une chasuble par palier), pastille « − 1 » sur chaque case, « Points max » à droite des onglets.
- **Acrosport** : ⋮ › Réglages pour tous les groupes (thème, musique, durée demandés ou non, règle liée suivie ; règles de création dépliables) ; élèves repliables ; flèches ↑ ↓ ; deuxième toucher = joker ; entre deux figures, 🔗 (en même temps : pas le même élève, sauf joker) et + (liaison écrite, propositions) ; photos entières ; nouvelle icône.
- **Défi de classe** : note progressive activée par défaut. **Évaluation sur téléphone** : une compétence à la fois (choisie en haut), prénoms plus étroits, cases plus hautes.
- **Défis Ultimate 6e retirés.**

### Nouveautés de la version 3.5 (lot 4 de l'audit du corpus : Acrosport)
- **Outil Acrosport** (carnet d'une classe), bâti sur l'évaluation Acrosport 5e et l'appli DNB de l'équipe : une carte par groupe (ou tous les groupes d'un coup depuis l'outil Équipes).
- **Enchaînement** : 36 figures en photo (duo, trio, quatuor × horizontale, redressée, équerre, ATR × A, B, C) et 12 figures dynamiques ; sous chaque figure, on touche les élèves qui la font ; thème, musique, durée.
- **Règles de création** : les 10 exigences du DNB, vérifiées seules (groupe mixte de 4 et plus, durée, thème et musique, participation, 4 familles) ou cochées ; activer, désactiver, reformuler, ajouter dans la **Séquence** (rubrique « Règles de création ») ou ⋮ de l'outil.
- **Passage** : figures en grand dans l'ordre, pénalités + / − à place fixe (chute − 1, non tenu − 0,5, sécurité − 1, non réalisée − 0,5), « Chronométrer le passage » remplit la durée.
- **Correction** : bilan par élève (duo, trio, quatuor, dynamique, difficulté sur 6), pénalités, règles ; **fiche A4** du groupe (ou de tous) ; **Envoyer à l'évaluation** : un symbole brouillon (✕ ≈ ✓ ★) proposé en Gymnaste / Acrobate (difficulté − pénalités) et Chorégraphe (règles respectées), à valider dans l'évaluation ; un nouvel envoi remplace le précédent.

### Nouveautés de la version 3.4 (lot 3 de l'audit du corpus, ses retours du 18/12)
- **Carte de tirs** (basket, hand ; libre ou dans une classe) : « Réussi » / « Raté » puis toucher le demi-terrain ; un prénom ou « Équipe » ; Correction : bilan par tireur et par zone (raquette, mi-distance, 3 points ; aile, 6 à 9 m, 9 m et plus), corriger, supprimer (Annuler 8 s), ajouter un tir oublié.
- **Tour du monde** (TT, badminton, boxe ; libre ou classe) : toucher le prénom du gagnant d'un tour ; points à marquer 1 → 6 (réglable 2 à 10) avec la couleur de chasuble ; Correction : tours gagnés, places.
- **Défis Ultimate 6e** (classe) : textes de la fiche de l'équipe (exercice 1, niveaux 0 à 3, défis 1 à 4) en grand ; fiche d'observation par élève (temps 1 et 2 sur 10, vert / jaune / rouge, défi conseillé, points sur 36) ; Suivi élève × séance avec niveau proposé, validé par le professeur (« Valider tout ») ; Correction.
- **Kivaou** : le nouveau groupe reprend le parcours du groupe précédent ; s'il ne reste qu'un parcours à faire pour ces élèves, c'est lui (sauf mass start, toujours le précédent).
- **Réglages** : fenêtres plus compactes (plus de double marge, lignes resserrées).

### Nouveautés de la version 3.3 (lots 1 et 2 de l'audit du corpus, GO du 18/12)
- **Chronomètre** : minuteur « Jusqu'à une heure » (démarre tout de suite) ; « fin à 10 h 42 » sur tout minuteur qui tourne ; orange au quart du temps (15 min au plus), rouge fixe au dixième (5 min au plus), la fin clignote toujours ; petit témoin gris « écran maintenu allumé » en bas à gauche.
- **Kivaou** : parcours proposé dans les six formes de course (le moins couru par ces élèves, toutes séances ; puis le moins pris dans la séance) ; un parcours touché à la main n'est plus changé.
- **Équipes** : « Niveau d'après » propose aussi une compétence (même nom dans les évaluations de l'activité).
- **Test VMA** : colonne « Plots / min » et encadré « Repère des plots » (180 m → 11 plots tous les 16,4 m : 1 plot par minute ≈ 1 km/h).
- **Défi de classe** : « Note progressive » (Plus de réglages) : 79 % → 17,8 au lieu de 14.
- **AS** : import du fichier des licenciés OPUS (classe vide → niveau, droit à l'image « O », plusieurs activités, n° de licence) ; téléphones, dates de naissance, courriels, adresses, photos, parents et santé ignorés.
- **Tournoi / Interclasses** : passes réussies / ratées (option, ✓ / ✗ sous le score, % au classement sans effet) ; poules par niveau en étoiles (option, Plus de réglages, 2 ou 3 poules) ; bouton 🎲 de simulation (option dans Réglages, scores en gris italique, « Effacer les scores simulés ») ; sur ordinateur, ⋮ › Vidéoprojecteur : fenêtre sans bouton (Qui joue où, classement) qui suit la saisie de cet ordinateur.

### Nouveautés de la version 3.2.1 (ses retours du 17/12)
- **Onglets Correction** : l'ordre des lignes reste figé pendant la correction (bouton « Retrier ») ; Kivaou : balises trouvées tapées directement.
- **Tournoi** : rotation équilibrée sur toute la durée (règle de rythme + test automatique sur 900 cas), réglages aérés, nombre d'équipes au choix dans une classe ou à l'AS (« Je choisis le nombre » / « Équipes préparées »).
- **Montante-descendante** : chrono toujours visible (portrait, téléphone) ; sports en abrégé.
- **Textes des outils** raccourcis (Chrono, minuteur ; Poules, terrains, temps, table de marque…) ; plus de « Nouveau » / « Nouvelle » sur les cartes.

### Nouveautés de la version 3.2 (Tournoi refait, Montante-descendante, onglets Correction)
- **Tournoi** : poules (1 à 3), 1 à 3 terrains toujours remplis, « J'ai X minutes » ou matchs par équipe, jusqu'à 5 rencontres contre la même équipe, matchs dos à dos évités ou permis, phase finale (aucune, finale, petite finale, demi-finales croisées, matchs de classement) ; aperçu avant de créer ; noms d'équipes = couleur du chasuble.
- **Onglets qui n'arrêtent rien** : Table de marque (chrono commun ou un par terrain, déroulé à droite avec avance / retard), Déroulé, Qui joue où, Classement, Correction ; ⋮ « Ajuster la suite » (équipe en plus ou en moins, temps restant, terrains).
- **Interclasses** : Ultimate et basket, mêmes options que le Tournoi, noms des classes gardés ; anciens interclasses repris tels quels.
- **Nouvel outil Montante-descendante** (libre, classe, AS ; individuel, duo, équipe) : un arbitre par terrain, on touche les vainqueurs puis « Ronde suivante », chrono commun, glisser-déposer, Correction. Tables, Rings et Terrains peuvent placer « d'après la dernière MD ».
- **Onglet Correction** dans Kivaou (temps, balises, parcours, commentaire, passage oublié, réglages actuels appliqués sans perdre les temps), Test VMA, Kabaddi, Mario Kart, Tables et Rings.
- **Réglages › Général** : afficher ou cacher les classes de démonstration ; case « Classe d'essai » dans une classe. Icône Terrains de bad redessinée.

### Nouveautés de la version 3.1 (Kivaou : formes de course, grille CO 4e)
- **Kivaou, six formes de course** : libre (seul ou à plusieurs, avec ou sans parcours), défi (duo contre duo, 4 balises, 12 min), répartition (2 duos, 5 balises communes validées pour les deux + 5 chacun, 20 min), mass start (départ commun, parcours 1/2/3, balises partagées, 4 minimum par duo), relais n°1 et n°2 (3 spécialités dans l'ordre choisi, STOP lance le relayeur suivant, un élève peut courir deux fois), évaluation (boucles A, B, C ; compteur des boucles faites près des prénoms).
- **Chaque parcours a ses balises et son temps** (Réglages, forme par forme) ; le groupe suivant est préréglé sur la forme et le parcours du précédent.
- **Tous les groupes sur un seul écran** : les cartes se resserrent pour tout faire tenir ; une couleur par groupe (l'alerte de temps passe devant) ; un seul temps pour un départ commun ; balises saisies dès qu'un duo rentre ; ⋮ Modifier (sans remettre la course à zéro) et Commentaire (repris dans le Bilan).
- **Sécurité** : écran allumé tant qu'un groupe est dehors, avertissement en quittant Kivaou et à « Fin de séance ».
- **Grille « Course d'orientation 4e »** dans le Projet EPS (textes de la feuille de l'équipe) : pour les boucles A, B et C, l'évaluation propose le niveau d'après Kivaou ; l'enseignant confirme.
- **Séance du jour** : l'appel s'ouvre et se ferme librement (« Fermer l'appel » en haut), qu'il soit validé ou non ; une carte ouverte depuis la séance ou depuis un outil épinglé aujourd'hui se retrouve dans les onglets de la séance (jusqu'à 6).
- **Où suis-je** : une couleur discrète par espace (classe, AS, outils libres, accueil) et « Outils › » dans le sous-titre des outils libres.

### Nouveautés de la version 3.0 (Séance du jour en deux temps, fiche de l'élève, classes)
- **Charte** : couleurs ciel / sable / terre, 5 tailles de texte, onglets d'outil en onglets segmentés (variables `--t-*`, `--ciel`… dans `:root`).
- **Séance du jour en deux temps** : l'appel en grand, « Appel fait » ou « Replier » le range en une ligne (« 22 présents · absents : … »), « Modifier l'appel » le rouvre. Les notes de séance passent dans le menu ⋮.
- **L'appel du jour partout** : ABS / inap dans l'Évaluation (ligne grisée), la Stratégie ; le Tournoi retire les absents.
- **Évaluation** : lignes alternées, ligne en cours surlignée, « /20 (barème sur 15) » quand le barème n'est pas sur 20, panneau de saisie plus compact (7 élèves visibles au lieu de 5).
- **Fin de séance** : les outils utilisés sont notés dans le journal et la séance ; les onglets du jour sont rangés.
- **Équipes** : « Sélectionner plusieurs élèves » (menu d'un élève) pour en déplacer plusieurs d'un coup.
- **Classes** : homonymes « Ali Be. » / « Ali Bo. » (initiale de 2 lettres, automatique à l'import Pronote ; le nom de famille n'est jamais gardé) ; « Changer de classe » (l'élève garde ses notes et ses oublis, ancien élève dans l'autre classe) ; un élève ajouté en cours d'année est proposé pour les évaluations en cours.
- **Fiche de l'élève** (toucher le prénom) : en plus des notes, l'appel des séances terminées, les oublis, les rôles obtenus, le parcours en Tables / Rings, les tournois. Des faits, aucun texte généré.
- **Résultats › par compétence** : pour la dernière évaluation de l'activité, combien d'élèves en ✕ ≈ ✓ ★ par compétence ; toucher un nombre affiche les prénoms.
- Mode d'emploi d'une page pour les collègues : `MODE-EMPLOI.md`.

### Nouveautés de la version 2.9.1 (chasubles, alerte de synchro, version d'essai)
- **Chasubles** : un seul chasuble, à la couleur de l'équipe (tournois, cartes d'équipes) ; l'icône de l'outil Équipes est en 2 couleurs (un chasuble vide, un plein).
- **Alerte de synchro** : Google Drive connecté mais pas de synchro réussie depuis 7 jours → bandeau sur l'accueil, toucher pour synchroniser.
- **Version d'essai** : `node tools/essai.mjs` copie l'appli dans `essai/` ; publiée, elle s'ouvre sur `…/Eval/essai/` avec ses propres données (base « eps-eval-essai »), son propre cache hors connexion, sans Drive, avec un bandeau sable. `node tools/essai.mjs --retirer` l'enlève.
- **Compatibilité des données** : sauvegardes fictives figées des formats 2.8 et 2.9 (`tests/fixtures/sauvegarde-*.json`, fabriquées par `tools/fixture.mjs`) relues à chaque `npm test` (`tests/compat.test.mjs`). À chaque changement de format : ajouter la conversion et une nouvelle sauvegarde figée.
- Banc de captures : l'écran Évaluation y est ajouté (`evaluation`).

### Nouveautés de la version 2.9 (écran stable, menus par onglet, espace commun de l'équipe EPS)
- **Écran stable sous le doigt** : ce qu'on touche ne bouge plus (compteurs à place fixe, liste « À surveiller » des raquettes repliée, textes des cases qui rétrécissent au lieu de déborder) ; on fait défiler vers le bas, jamais de côté.
- **Icônes retouchées** (accueil, raquette, montée de niveau, zones de chute, circuit = haltère, terrain, sifflet, équipes, baguette).
- **Menus** : ☰ sans « Taille du texte » ni « Premiers pas » ; le ⋮ d'une classe change selon l'onglet (Carnet de bord : la classe ; Séance du jour : l'appel ; Notes / Résultats : leurs exports ; Oublis : remise à zéro confirmée). Plus d'export des présences (Pronote s'en charge).
- **Évaluation** : on touche le nom ou la date pour les changer ; l'onglet « Mode élèves » s'appelle « Auto-évaluation » ; équipes et groupes de niveau se créent dans l'outil Équipes de l'activité (ajouté au carnet au besoin). Notes : « Année entière » d'office.
- **Bibliothèque** : la grille Mario Kart est celle de l'activité « Jeux athlétiques » (l'outil garde son nom).
- **AS** : l'import ignore les fausses lignes (« Prénom », « Nom ») et signale « À vérifier » celles déjà présentes ; Compétitions en cartes, nom automatique « Handball minimes G », une équipe ouverte = un onglet.
- **Interclasses** : matchs numérotés 1, 2, 3… sur tout l'événement ; seul le match en cours est en bleu, le suivant en couleur douce.
- **Séance du jour** : tirage et chrono en petites icônes, « Refaire avec les présents » dans Dernières équipes, compteurs discrets.
- **Équipe EPS** (Réglages › Sauvegarde) : inscrits AS, équipes de compétition, appels AS et raquettes communs à tous les collègues (fichier « PEPS équipe.json » partagé), avec le Google Sheet « PEPS Appels AS » (une ligne par élève, une colonne par jour, P / A ; présent à un appel du jour = présent toute la journée).
- **Prise en main** pour un nouveau collègue : se connecter à Drive, rejoindre l'équipe, importer ses classes, puis les repères.

### Nouveautés de la version 2.8 (relecture et harmonisation)
- **Tous les outils se ressemblent** : ← remonte d'un niveau (carte → accueil de l'outil → classe → accueil) ; un outil s'ouvre sur la carte du jour, sinon sur son accueil ; la grande tuile « + Nouvelle… » est toujours en tête, même quand c'est vide.
- **Le temps continue** quand on quitte la table de marque, Mario Kart ou Kabaddi, avec une pastille pour y revenir (seul le Test VMA demande confirmation).
- **Un sens par symbole** : favori = ♥, croix dessinée pour fermer, ✓ pour le choix, calendrier pour la Séance du jour, éclair et cadeau dans Kabaddi et Mario Kart ; ✕ ≈ ✓ ★ gardent leur sens d'évaluation.
- **Mots et messages** uniformisés (« Pas encore de… », « Supprimer », messages d'erreur clairs).
- **Lisibilité** : textes de 13 px au moins, petits boutons plus faciles à toucher, titre sur 2 lignes au téléphone ; dans Tables (plan de salle), les prénoms ne sont plus minuscules.
- **Synchro plus sûre** : deux appareils qui modifient la même classe gardent les deux changements ; une suppression reste supprimée ; copies de sécurité de fusion à part ; un enregistrement raté est signalé.
- **Nouveau** : point de synchro sur chaque écran, ☰ › Premiers pas, ☰ › Taille du texte, « Quoi de neuf » après une mise à jour, appui long sur une carte = son menu, « Annuler » après la suppression d'une évaluation.
- Le format des données ne change pas (sauvegarde Drive identique).

### Nouveautés de la version 2.7.2
- **Choix plus lisibles** dans toutes les fenêtres et les Réglages (Nouvel inscrit, Appel AS, réglages des outils…) : le titre au-dessus, des pastilles séparées, celle choisie colorée et cochée ✓ ; plus d'espace entre les groupes. Un « null » qui s'affichait en bas de certaines fenêtres a disparu.

### Nouveautés de la version 2.7.1
- **AS en double corrigée** : un appareil relié à Drive récupère d'abord ses données avant de créer la classe AS ; l'appli ouvre toujours l'AS qui a des élèves ; une AS vide en double est retirée seule après la synchro (restaurable). Rien n'avait été effacé : la vraie AS était restée à côté de la copie vide.
- **Séance du jour réorganisée** : élèves en haut ; au centre, Outils de la séance et Dernières équipes ; à côté, la fiche séance et le brouillon ; en bas, une barre « Fin de séance · Tirer au sort · Chrono ».
- **Outils de la séance en onglets temporaires** : un raccourci ouvre l'outil (la carte préparée, ex. Tables du 8 décembre) dans un onglet à côté de « Séance du jour » ; ← ou l'onglet ramène à la séance ; ✕ ferme l'onglet.
- **Interclasses** : la Table de marque (ou Scores) est l'onglet principal, ouvert en premier ; ses matchs s'enchaînent en alternance (frisbee / disque, garçons / filles), classements séparés. La table de marque continue quand on regarde le Déroulé.
- Plus de balayage à l'arrivée sur un écran ; un seul thème sombre (« gymnase ») ; ← depuis un modèle d'activité (Réglages) corrigé.

### Nouveautés de la version 2.7
- **Tous les outils sur le même modèle** : Tables / Rings, Terrains, Kivaou, Montée de niveau et Test VMA ont maintenant, comme Mario Kart, Kabaddi ou Défi, un onglet 🏠 **Accueil** (gros bouton « Nouvelle séance » + une carte par séance) suivi de l'onglet de la séance. L'outil s'ouvre toujours directement sur la séance en cours. Tables : un onglet par séance ouverte (✕ pour le fermer), le Tableau général est sur l'Accueil.
- « Nouvelle séance » quitte le menu ⋮ pour l'Accueil (Kivaou, Montée, VMA, Terrains).

### Nouveautés de la version 2.6
- **Une charte commune à tous les outils** : barre du haut sur une seule ligne, titre toujours lisible ; quand la place manque, les boutons passent d'eux-mêmes dans le menu ⋮ (sur téléphone, seul le bouton principal reste). Partout le même mot « Historique » pour les anciennes séances. Plus de bouton « Enregistrer, finir plus tard » : tout s'enregistre tout seul.
- **Mouvement discret** : l'élément touché « pulse » quand il change (au lieu d'un message), les icônes se transforment avec un léger flou, les cartes entrent par un balayage à l'ouverture d'un écran. « Réduire les animations » coupe tout.
- **Cartes en couleurs pastel** : chaque séance, groupe Kivaou, interclasse, table… a sa teinte, toujours la même, jamais la même que sa voisine.
- **Évaluation** : les onglets de la classe restent affichés ; toucher un niveau passe à l'élève suivant (même critère) ; bouton **Proposer** d'après les symboles brouillon (✕ + ≈ → entre les deux paliers, ★ + ★ → dépassé, ★ + ≈ → acquis), aussi pour toute l'évaluation (⋮) ; **Mode élèves** en onglet, le code n'est demandé qu'après la 1re auto-évaluation validée.
- **Interclasses** : le même ordre des rencontres dans les deux tournois (4A–4B au frisbee puis 4A–4B au disque) ; onglet **Déroulé** (tous les matchs à la suite, pastille du tournoi, arbitre, « à suivre ») ; onglets communs Déroulé · Table de marque · Classements · Titres ; réglages modifiables en cours (durée, points, sponsor, avec ou sans table de marque) ; **feuille A4 pour les élèves** (ordre des matchs et arbitres).
- **Tables de marque** : les cartes de score ne changent plus de taille avec le chrono. Tournois : ⋮ › Réglages… en cours de tournoi sans rien perdre.
- **Kivaou** : sous les groupes partis, la liste des élèves pas encore partis (en petit) avec leurs parcours du jour (en plus petit) ; toucher un prénom ouvre un départ ; Bilan « Par élève ».
- **Impression** : toute impression est ajustée pour tenir sur une page A4 (deux au plus si le texte deviendrait illisible).
- **Corrections** : Tables en portrait (une seule zone qui défile, plus de tables coupées), accueil téléphone (pastille « reprendre » qui débordait, « Sauvegarder » en icône).

### Nouveautés de la version 2.5
- **Synchro Google Drive par fusion** : un élément modifié sur deux appareils est fusionné tout seul (le plus récent gagne, ce qui n'existe que d'un côté est ajouté : élèves, activités, séances ; notes case par case). Plus de fenêtre « Conflit ». Une suppression part sur tous les appareils (restaurable). Une copie de sécurité est faite juste avant chaque fusion.
- **Rester connecté à Google** : renouvellement discret de la session à l'ouverture et avant chaque synchro. Si Google demande une action, la pastille devient orange « Toucher pour reconnecter » : un toucher suffit.
- **Mario Kart, Kabaddi** : plus d'onglet « Toutes les séances » dans une partie ; les anciennes séances enregistrées sont des cartes de l'accueil de l'outil (« Rouvrir » en fait une nouvelle partie). Badge « Ouverte » sur les parties en onglet.
- **Onglet Évaluation** : s'il n'y a qu'une évaluation, elle s'ouvre directement ; Précédent ramène au carnet.
- **Téléphone** : onglets et barres sur une ligne qui glisse (l'onglet actif est montré, un fondu indique la suite), bouton 📌 en icône, fenêtres en plein écran avec les boutons en bas, « Nouvelle partie / course » en gros boutons, cadran de la Boxe française à pleine largeur, Interclasses et tournois à table de marque sur une colonne, Coaching et Défi : la 1re colonne reste visible quand on fait glisser le tableau.
- **Symboles** : Raquettes = une raquette (plus une loupe), « Sauvegarder » = enregistrer un fichier (plus un nuage, réservé à Drive). Étiquettes en minuscules (plus de capitales espacées), boutons inactifs clairement grisés, focus clavier visible.
- **Corrections** : dates enregistrées à la veille entre minuit et 2 h ; pastille bloquée sur « Modifications en attente » quand deux appareils avaient le même contenu ; code mort retiré (20 fonctions inutilisées).
- **Développement** : serveur local en Node (`npm run serve`, plus besoin de Python) ; captures : alerte « rogné » quand un élément est coupé au bord de l'écran.

### Nouveautés de la version 2.4
- **Menu ☰** (en haut à gauche, partout) : Accueil, classes, AS, outils libres, et « Vous êtes ici » (le chemin jusqu'à l'écran). **Précédent remonte l'arborescence** (partie → accueil de l'outil → classe → accueil).
- **Accueil d'outil + onglets temporaires** (4 au plus, ✕ pour fermer) : Mario Kart (« Nouvelle course V1 / V2 / V3 »), Kabaddi, Tournoi, Défi de classe, Équipes et groupes.
- **📌 Ajouter à la séance** (outils ouverts depuis une classe) : aujourd'hui, ou une séance de la séquence ; l'outil apparaît dans la Séance du jour.
- **Carnet** : activité en cours ★ en grand en haut (choisie à la main, sinon la dernière utilisée) ; onglets Carnet · Séance du jour · Évaluation · Notes · Résultats · Oublis ; Notes et Résultats ouverts sur l'activité en cours.
- **Circuit training** : chrono avec un seul menu de circuits (« Libre » par défaut) et l'aperçu du circuit ; circuits triables ; onglet **Coaching** = les tableaux « 8 / 12 minutes Workout en fonction d'un projet » (mêmes colonnes, couleurs et termes), en **Consulter** ou **À remplir** (« Vérifier » colore en vert / rouge), coach et sportif facultatifs, exercices choisis, durée réelle ; onglet **Séances coaching**.
- **Équipes et groupes** (outil du carnet) : Équipes, Duos, Groupes / Troupes, Clubs (2 équipes rassemblées), « Convertir en… ».
- **Raquettes** : un inventaire commun au collège (outil libre « Raquettes ») ; dans une classe, onglets Prêt du jour · Inventaire, raquette suivante libre proposée.
- **Test VMA** : allures « par tour de 180 m » ou « par distance ». **Défi de classe** : accueil, onglets, groupes en couleurs. **Zones de chute** : deux côtés avec score, « +1 faute de l'adversaire », Simple / Double.
- **Stratégie** (icône cavalier) : onglets Classe (récapitulatif imprimable, un élève → « Jouer contre »), Fiche (la fiche verso telle quelle, mêmes symboles), Exemples, Données (2e point faible avec « + »).
- **Séquence** : titre prérempli « Activité · niveau », rubriques en couleurs, une séance du plan ouvre bien l'onglet Séances.
- **Réglages › Modèles** : une couleur pastel par modèle ; niveaux sans évaluation grisés, premier niveau évalué ouvert ; rôles détaillés (niveaux en couleurs, critères).
- **Outils libres** : 3e rubrique repliable « Outils du carnet de classe » (pour mémoire).
- **Google Drive** : chacun son compte et son dossier PEPS, synchro automatique, rien à saisir. Le test guidé est retiré (la recherche de mise à jour reste).

### Nouveautés de la version 2.3
- **Navigation** : bandeaux à la couleur de la classe (page de la classe et tous ses outils) ; fil d'Ariane « 4e A › Handball » (chaque mot ramène à son écran) ; Précédent : onglet de l'outil → outil → page de la classe (onglet ouvert) → Carnet de bord → accueil.
- **AS** : bandeau fin en bas de l'accueil, nouveau logo (anneau terre cuite) ; **Compétitions** : l'équipe en visuel en haut, les inscrits en dessous (un appui = dans l'équipe), rôle par appui sur l'élève, bouton **Mot aux familles** qui demande alors les détails et liste les élèves convoqués.
- **Séances des outils** : onglet **Toutes les séances** (cartes par date, « Aujourd'hui », « En cours / Terminée ») dans Tables, Rings, Terrains, Kivaou, Tournoi, Défi, Mario Kart, Kabaddi, Montée de niveau, Test VMA ; enregistrer une séance, la rouvrir plus tard.
- **Kivaou** : mode **Répartition** (une équipe par parcours A, B, C, élèves en duos, 10 balises, un GO commun, un STOP par duo, temps de l'équipe = dernier duo) ; reprise d'une séance d'un autre jour.
- **Séance du jour** : panneau **Outils de la séance** (« + Outil » : raccourci, ajouté au carnet au besoin).
- **Réglages en blocs** dans tous les outils et préréglages (essentiel en haut, « Plus de réglages » replié).
- **Sauvegarde** : 3 copies de sécurité automatiques (avant chaque mise à jour), « Revenir à la sauvegarde d'avant la mise à jour » ; **Envoyer à mon autre appareil** (Quick Share) et « Recevoir », avec le nom de l'appareil et un avertissement si le fichier est plus ancien.
- **Téléphone** : affichage adapté sous 600 px de large (la tablette ne change pas).
- **Test guidé** : Réglages › Général › « Test guidé de la version ».
- Préréglage du chrono du circuit training : « Aucun circuit » à l'ouverture ; tuiles du carnet « TT » et « CO ».

### Nouveautés de la version 2.2
- **Carnet de bord** : boutons **Évaluation** et **Séquence** dans le bandeau de l'activité dépliée (la séquence n'est plus un outil à cocher) ; Précédent sur la page d'une classe revient toujours à l'accueil.
- **Évaluation** : tri par la petite flèche à côté de « Élève » (A → Z, Z → A, ordre de la liste, équipes, groupes de niveau, résultats), onglets de tri retirés ; le panneau du bas ne bouge plus quand le brouillon se remplit ; Précédent ferme la fiche d'un élève.
- **Séance du jour** : petit chrono / minuteur (« en grand » ouvre le Chronomètre), plus de grands vides quand les volets sont repliés.
- **Chrono flottant** : un chrono, un minuteur ou un circuit lancé puis quitté reste affiché dans une pastille, partout dans l'appli ; un appui rouvre l'outil.
- **Circuit training** : réglages cachés pendant le travail, réglages rangés en blocs, liste des circuits lisible, **8 min WO** d'après la présentation « Circuit Training » (4 exercices × 2 tours, niveaux 35/25, 40/20, 45/15, un circuit par axe), mode élève quitté avec le **code enseignant** (Réglages), **quiz Vrai / Faux et vote de la classe** (18 questions, 3e).
- **Tables, Rings, Terrains** : placement libre toujours présélectionné, élèves déplacés seulement par glisser-déposer, « Enregistrer, finir plus tard ».
- **Kivaou** : cartes à ordre fixe, noms plus grands sans numéro de groupe, **Défi** (« Contre », carte double, un GO, un STOP par côté), **Relais** (orientation vert, sprint rouge, distance bleu), arrivée en moins d'une minute supprimée (avec Annuler), suppression d'un résultat.
- **Tennis de table · Stratégie** (nouvel outil, 3e) : maîtrise de 1 à 5 sur 5 pictogrammes (jeu régulier, placé, fort, service, effet), point fort déduit, point faible au choix ; onglet Exemples avec les stratégies de la fiche verso.
- **Séquence** : import de la **Trame EPS** remplie sur ordinateur (Google Docs › Télécharger › .docx).
- **AS** : logo PEPS dans un anneau orange et bleu ; handball / futsal = « Sport collectif » + le sport ; texte de compétition sur le modèle de l'enseignant (date, rendez-vous, repas, retour, confirmation, tenue).
- **Accueil › Outils** : outils du carnet en version compacte ; **icônes de classe** dont les couleurs suivent la couleur de la classe ; Réglages › Classes : bouton Importer ; Réglages › Modèles : « Nouvelle grille » et « Importer un tableau » dans chaque modèle.
- **Sauvegarde** : les préférences de l'appareil (zoom, volets, chrono…) voyagent avec la sauvegarde.

### Nouveautés de la version 2.1
- **Séance du jour** : la fiche de la séance du jour en premier (cases remplies seulement), appel repliable (présent → absent → inapte), « inapte jusqu'au… », brouillon, **Fin de séance** (appel enregistré = taux de présence, bilan, « à ajuster » rappelé la fois suivante). « Dispensé » et « inapte » ne font plus qu'un.
- **Séquence** (nouvel outil d'activité, sur le modèle de la Trame EPS) : fil rouge, plan S1…, fiches séance (but, critère, déroulé, bilan), sécurité et FPS du Parcours de formation, import / export d'un fichier de séquence.
- **Caractéristiques de la classe** (points d'appui, vigilances, élèves à suivre) et pastilles **PAP / PAI / PPS** ; **import Pronote** (CSV : prénom + initiale, genre, PAP / PAI / PPS).
- **Modèles par activité** (Réglages › Modèles) : un onglet par niveau ; évaluations, rôles, équipes, sécurité, FPS ; repris à la création de l'activité dans une classe.
- **Circuit training** : 5 min Workout 1 à 4, 8 min Workout 1 et 2.0, type de travail affiché ou masqué, **Créer une séance** (projet × axe, 12 ou 8 min), **mode élève**, conseils d'entraînement et diététiques ; nouvel outil **Défi de classe**.
- **Badminton** : Terrains, Raquettes (numéro par élève, état au prêt, matériel à réparer), Zones de chute (carte de chaleur).
- **AS** : classe spéciale en bas de l'accueil — appel par sport et catégorie, inscrits (catégorie selon la classe, certifications, tests, présence), import du tableau d'inscriptions, équipes de compétition et texte pour les familles.
- **Exports tableur** (.xlsx, un onglet par tableau) ; distances VMA individuelles (tour de 180 m) ; fiches Disciplinaire et Blessures EPS (accueil › Fiches).
- Pincement à deux doigts : taille du contenu de l'écran (retenue par écran) ; une seule flèche de rotation ; équipes et clubs qui remplissent l'écran ; T1 / R2 dans les résultats ; Fiches Duathlon recto / verso ; Précédent ne ferme l'appli que depuis l'accueil ou la page d'une classe.

### Nouveautés de la version 2.0

- **Une base commune pour tous les outils** (`js/ui/kit.js`) : même en-tête, onglets toujours sous le bandeau, menu ⋮ avec les mêmes entrées dans le même ordre (actions de l'outil · Réglages… · Enregistrer comme préréglage · remise à zéro · Aide), même fenêtre de réglages avec la case « Enregistrer aussi comme préréglage ».
- **Retour** : depuis un onglet secondaire, Retour (et le bouton Précédent de la tablette) ramène d'abord à l'onglet principal, puis à l'écran précédent. L'onglet ouvert est gardé dans l'historique.
- **Un seul chrono, un seul battement, un seul « écran allumé »** pour toute l'appli (`js/logic/clock.js`, `heartbeat`, `keepAwake`) ; l'écran reste allumé seulement tant qu'un temps tourne (ou sur le chronomètre / la table de marque).
- **Sons et vibrations identiques partout** (`buzz` : tap, undo, change, end, error, ready ; bips du test VMA compris, qui sonnent toujours).
- **Préréglages** : un éditeur par outil, le même dans l'outil et dans Réglages › Préréglages ; nouveaux préréglages Chronomètre (durées rapides), Équipes (équipes d'office, ordre des chasubles, génération, mixité), Interclasses, Tables et Rings.
- **Genre des élèves** (facultatif, « non renseigné » par défaut) : pastille G / F / A dans la fiche classe, colonnes de tableur collées, tri dans la Séance du jour, génération d'équipes « mixité équilibrée » ou « non mixte », barème filles / garçons du Duathlon présélectionné.
- **Tournoi et Interclasses** : arbitre bien visible (sifflet, maillot à sa couleur) sur la table de marque et dans la liste des matchs ; tournoi 1 en orange pastel, tournoi 2 en violet pastel (bandeau « En jeu », listes, classements, cartes de l'interclasse) ; bonus sponsor d'un toucher ; portrait corrigé pour deux tournois sur un terrain.
- **Rotations d'ateliers** : la rotation générique et la rotation Boxe française partagent le même code ; vraies flèches (arcs fléchés) entre les ateliers.
- **Accueil › Outils** : « Pour toutes les activités » puis une seule grille « Spécifiques à une activité » (l'activité est écrite sur la tuile).
- **Séance du jour** : le panneau du tirage au sort se replie avec une flèche.
- **Thème « Sombre gymnase »**, très contrasté.
- **Nettoyage** : code et styles des anciennes versions retirés (projection, migrations 1.1 et 1.12, préréglages par activité), CSS rangé par écran.

### Nouveautés de la version 1.13

- **Navigation** : en-tête toujours fixe, écrans ajustés pour tenir sur la tablette sans défiler (grand texte compris) ; actualiser la page ramène au même écran (avec l'historique de Retour) ; carnet de bord : seule l'activité utilisée en dernier est dépliée, les autres sont des bandeaux.
- **Outils selon l'activité** : le « + » d'une activité propose ses outils (Jeux athlétiques et Duathlon : Mario Kart, Test VMA, Fiches Duathlon ; Boxe : rotation, Rings, Kabaddi, Circuit training ; Lutte : Rings, Kabaddi ; TT : Tables, Montée ; CO : Kivaou) + les outils généraux, et « Autres » pour le reste. Onglet Outils rangé par activité. En-tête des outils d'une classe aux couleurs de l'activité, avec l'icône de la classe.
- **Séance du jour** (onglet de la classe) : présent / absent / dispensé / inapte d'un toucher, dernières équipes, tirage au sort ; Équipes, Tables / Rings, Kivaou, Test VMA, Kabaddi et Montée de niveau en tiennent compte.
- **Rotation d'ateliers** (nouvel outil) : 2 à 8 ateliers (titre, couleur pré-remplie différente), groupes nommés, temps par atelier ; flèches de sens (aussi sur la rotation boxe).
- **Équipes** : transformer / dupliquer en clubs (1 équipe = 1 club) et inversement. **Kabaddi** : équipes reprises de l'outil Équipes (prénoms). **Circuit training** : préréglage « Défi de classe » (relais de 5 × 30 s, 4 exercices, 2 blocs, 2 min 30 entre les blocs).
- **Certificat de rôle** (remplace la Certification d'arbitre) : rôles par activité (arbitre, juge-spectateur, coach), niveaux dans les mots de l'élève d'après les grilles ; auto-évaluation visible dans la liste ; plus d'avis des pairs.
- **Résultats** : Test VMA (palier, VMA, distance), tri de chaque tableau en touchant l'en-tête. **Export des notes** en CSV (⋮ de la classe).

### Nouveautés de la version 1.12

- **Fiabilité** : la sauvegarde et la synchronisation Drive contiennent aussi les réglages partagés (préréglages, circuits, matériel, compteurs Mario Kart / Kabaddi / boxe, rôles, favoris, icônes). Les écritures partent immédiatement (rien ne se perd à la fermeture). Les fenêtres et menus se ferment à chaque changement d'écran.
- **Retour unique** : un historique d'écrans ; Retour (bouton de l'appli ou d'Android) ramène toujours à l'écran précédent. Éditeurs et écrans de création ne sont jamais gardés dans l'historique.
- **Accueil** : grandes cartes de classe colorées (icône, niveau, élèves, activités) ; icône de classe = 5 symboles tirés du logo × 5 couleurs, choisis séparément (fiche de la classe).
- **Outils** : rubriques Favoris / Pour toutes les activités / Par activité / Autres et à venir ; titre et sous-texte dans la teinte de l'outil ; nouvelles icônes ; « + » d'une activité = grille d'icônes des outils absents ; 3 cartes d'accueil à la première ouverture d'un outil.
- **Tournoi / Interclasses** : mode « sans table de marque » = tableau des matchs plein écran, classement en bas à droite, saisie et correction du résultat d'une rencontre ; plus de mode projection (l'écran se projette tel quel) ; Interclasses avec les classes A à E (+), onglets Classements / Titres.
- **Boxe française · rotation** : dans le carnet des activités de boxe ; ateliers fixes (couleur, icône, consignes), seules les lettres des groupes tournent ; onglet Fiche.
- **Montée de niveau** : tout le monde part du niveau 1 ; un niveau ne déborde plus sur l'autre. **Oublis** : nombre toujours affiché, croix plus petites quand il y en a beaucoup. **Fiches Duathlon** : seulement les images.
- **Réglages** : préréglages par outil pour toute l'équipe (volets, modification sur place, « Restaurer ») ; sauvegarde en un seul encadré ; éditeur de grille en cartes, grand champ AFC.
- **Nouveaux outils** : Certification d'arbitre (par activité, 4 niveaux, 4 critères, auto-évaluation / pairs / enseignant combinables, sifflet bronze-argent-or à côté du prénom) ; Test VMA Léger navette 20 m (bips, palier, VMA, allures).

### Nouveautés de la version 1.11

- **Nouveaux outils** : Kabaddi (attaques de 2 min, +100 puis +10 par attaquant, Ace +1000, faute −1, tableau Attaque × Défense, projection) ; Boxe française · rotation (horloge des 6 ateliers, groupes A à F, rotation relancée par l'enseignant) ; Montée de niveau en tennis de table (3 fiches de 10 défis + vierge, glisser-déposer, niveaux vides réduits) ; Interclasses (outil libre : une classe = deux équipes, tournois Frisbee / Disque ou Filles / Garçons sur un terrain en alternance, sponsor, titres, projection « classements » ou « titres »).
- **Tournoi** : table de marque ou suivi simple des scores ; deux tournois sur un seul terrain (alternance, arbitres de son tournoi, « Égaliser le temps ») ; option Club Basket dans Équipes (noms NBA, équipe 1 = FIBA, équipe 2 = NBA, 4 rôles).
- **Kivaou** : « Prêt » puis GO sur la carte ; cartes resserrées quand il y a beaucoup de groupes ; groupes rentrés et retards affichés avec les prénoms ; bilan par classement, groupe, parcours et depuis le début ; ⋮ › Nouvelle séance.
- **Confort** : Retour ramène d'où l'on vient ; favoris en tête de l'onglet Outils (aucun au départ) ; activité la plus récente en haut du carnet ; oublis de matériel sur une page ; classement des tables / rings sans déplacer les élèves ; « Duos libres » ; tables / rings hauts, intermédiaires, bas ; Annuler après les actions importantes.
- **Mario Kart** : V1 sans bonus, cadeaux en image (V2, V3), icône drapeau à damier. **Rings** : icône gant. **Fiches Duathlon** : fiches élèves en image. **Exercices** : « Un autre » toujours au même endroit.

### Nouveautés de la version 1.10

- **Navigation** : un seul choix = pas de page intermédiaire. Équipes, Tables et Rings ouvrent directement la composition / la séance la plus récente (titre = menu déroulant ; ⋮ › Menu équipes, Suivi des résultats).
- **Nouvelle activité** : Évaluation toujours cochée, outils liés cochés d'après le nom (CO → Kivaou, Tennis de table → Tables, Boxe / Lutte → Rings, Circuit training, Mario Kart, Duathlon, sports collectifs → Équipes + Tournoi + Chrono).
- **Barèmes libres** : total quelconque (note toujours ramenée sur 20) ; grille « sans note » possible par niveau (niveaux de maîtrise seulement). Bibliothèque : Gym, Ultimate et Tennis de table 6e sans note.
- **Duathlon** aligné sur les fiches élèves (4e : Course /8, Lancer /4, Investissement /4, Coach /4 ; 3e : Course /6, Lancer /2, Projet /4, Observation /4, Coach /4) ; grille mise à jour si elle n'a pas été modifiée, sinon proposée.
- **Kivaou** (course d'orientation) : groupes + parcours + GO (ou départ groupé), minuteurs orange / rouge / noir, bandeau « groupes pas rentrés », Arrivé, balises sans clavier, bilan (temps + malus, hors temps derniers), onglet Résultats.
- **Circuit training** : un outil, trois onglets. Chrono avec cadenas (5 min Workout, 8 min Workout, 30 s / 30 s), 24 fiches d'exercices illustrées par couleur (haut du corps rouge, bas du corps bleu, gainage vert, cardio jaune), tirage au hasard, matériel à cocher, circuits nommés affichés dans le chrono.
- **Mario Kart** V1 / V2 / V3 : chrono 12 min, malus, objectifs (cases à remplir dans les réglages), pièces, cadeau tiré au hasard avec animation, total automatique.
- **Tables & Rings** : glisser-déposer, « Séance suivante », plan de salle (tables 1-3 à droite, 4-8 à gauche).
- **Rôles** en un toucher ; **Basket** lisible en table de marque ; **favoris** Chronomètre et Tournoi d'office.
- **Préréglages de l'équipe EPS** (Réglages) : par activité, valeurs de départ de Kivaou, Mario Kart, Circuit training et Tournoi.
- **Fiches Duathlon** (en travaux) : affichage des fiches et barèmes.

### Nouveautés de la version 1.9

- **Bibliothèque « Projet EPS »** : les grilles de l'équipe sont livrées avec l'application (Mario Kart 5e, Duathlon 4e et 3e, Circuit training 3e, Acrosport 5e, Danse 5e et 4e, Gymnastique 6e, Basket 5e et 3e, Ultimate 6e et 4e, Tennis de table 6e à 3e, Boxe française 3e, Lutte 6e, Vélo 5e). Modifiables ; « Remettre la version d'origine » dans le menu ⋮ du modèle ; Réglages › Modèles › Bibliothèque Projet EPS rajoute un modèle supprimé. En 6e, les barèmes proposés sont indicatifs.
- **Note calculée** (Duathlon) : temps de course et zone de lancer (barèmes filles / garçons), écart au projet en 3e, depuis la fiche de l'élève.
- **Tournoi** : pré-rempli avec la composition la plus récente de l'activité et les réglages du dernier tournoi ; clubs → 2 tournois en parallèle ; indicateur de changement de joueurs activé par défaut ; préréglages Basket 5e et Basket 3e (+1, +10, +100, retraits discrets).
- **Équipes › ⋮ › Rôles** : tableau équipes × rôles, « Faire tourner les rôles » (chacun change de rôle par rapport à la dernière leçon), gestion de la liste.
- **Matériel interdit** : point rouge à côté du prénom dans les outils de l'activité, jusqu'à la fin de la séquence (menu de l'élève).
- **Tables** (tennis de table) et **Rings** (boxe, combat), 8 au plus : placement libre, par niveau moyen ou d'après les résultats de la séance précédente ; duos (mixtes, homogènes, gardés), ronde à l'italienne (3 à 4 équipes de 2). Classement final rangé pendant la séance, appliqué à la séance suivante (1er monte, dernier descend). Case « Inapte / absent ». Tableau général dans l'onglet Résultats de la classe ; niveau « Performance » proposé dans l'évaluation de boxe.
- **Compteur Mario Kart** (tours + bonus réglables, liste de la fiche MK) et **Chrono Circuit training** (travail / récupération, 5, 8 ou 12 min).
- Plus tard (grisés) : Duathlon, Certification d'arbitre, Interclasses, Montée de niveau.
- Nouveau logo (plus doux, sans bleu entre les montagnes) dans les icônes de l'application.

### Nouveautés de la version 1.8 — PEPS

- L'application s'appelle **PEPS** : nouveau nom, nouvelle icône (deux montagnes qui se croisent, d'après le logo de l'AS), logo discret dans l'accueil. Les données et les sauvegardes ne changent pas.
- **Harmonie pastel** : fond papier chaud, boutons pastel avec texte foncé. Chaque outil garde toujours sa couleur (Évaluation lilas, Chronomètre sable, Équipes pêche, Tournoi ciel, Tables sauge).
- **Carnet de bord** : la couleur de l'activité encadre (cadre + en-tête) ; les tuiles restent blanches avec la pastille de l'outil.
- **Table de marque claire** : fond pastel de chaque équipe, pastille pleine à la vraie couleur du maillot, chiffres foncés, cadre pastel de l'équipe qui arbitre. En-têtes d'équipes et de clubs en pastel aussi.
- **Réglages › Général › Affichage et confort** : thème clair pastel ou sombre doux, police très lisible (embarquée, marche hors connexion), réduire les animations, vibrations, sons.
- **Vibration** à chaque point marqué ; vibration et bip au moment du changement et à la fin du temps (tournoi et chronomètre).

### Nouveautés de la version 1.7.1

- **Équipes / Clubs** : le bandeau « non placés · dispensés · absents » et les clubs prennent toute la largeur, en portrait comme en paysage (clubs : 1 colonne en portrait, 2 en paysage).
- **Double-tap** sur une zone d'une seule ligne (non placés, dispensés, absents, à répartir) — ou toucher son titre — pour afficher tous les noms ; un nouveau double-tap replie.
- **Tournoi, écran de jeu** refait : table de marque sombre lisible de loin, gros boutons +1 aux couleurs des maillots, bouton Démarrer/Pause au centre, « Valider le match » mis en avant quand le temps est écoulé, « Ensuite : » pour préparer le match suivant ; matchs + classement à droite (paysage) ou dessous (portrait) ; podium et classement complet à la fin.
- **Tournoi, création** en 2 colonnes (équipes | résumé et réglages), compteurs − / + au lieu des champs à taper, options avancées repliées.
- Corrections : estimation de durée (comptait un match de moins par équipe), tournoi en activité sans « parallèle » (reprend maintenant toutes les équipes cochées), styles du Tournoi qui déformaient l'écran Équipes.

### Nouveautés de la version 1.7

- **Outil Tournoi** (onglet Outils, ou « + » dans une activité) : 2 à 12 équipes, calendrier équilibré (mêmes nombres de matchs, d'arbitrages, repos répartis), 1 ou 2 terrains, finale / petite finale, « j'ai X minutes » (toujours arrondi à la baisse).
- **Table de marque** en paysage : scores aux couleurs des maillots, chrono, indicateur « Changement : 2:30 », +1/−1, annulation du dernier point, liste des matchs, classement discret.
- **Deux tournois en parallèle** (écran partagé) ; depuis des **clubs**, équipe 1 → tournoi 1, équipe 2 → tournoi 2.
- **Tournoi en activité** : équipes reprises d'une composition Équipes ; élève absent = aucun résultat.
- **Suivi des résultats** (onglet dans Équipes, par activité) : équipes et clubs, bonus/malus, filtre « cette leçon seulement » ; onglet **Résultats** dans la classe.
- Les messages (toasts) s'affichent maintenant en bas de l'écran.

### Nouveautés de la version 1.6.2
- Écran Équipes : « non placés / dispensés / absents » forment une bande compacte au-dessus ; la zone « à répartir » d'un club tient toujours sur une seule ligne (défilement latéral), pour laisser toute la place aux équipes.

### Nouveautés de la version 1.6.1
- Évaluation ↔ Équipes : dans « Équipes et groupes de niveau », les équipes viennent de l'outil Équipes de l'activité (choix de la composition) et suivent ses modifications.
- Aide dans les menus ⋮ ; « Générer » dans le ⋮ de l'écran Équipes ; rôles en pastilles colorées (capitaine rouge, officiel jaune, matériel bleu, préparateur vert, manager orange).
- Réglages : onglets Modèles | Classes | Général (trimestres, notation, auto-évaluation, affichage, application) | Sauvegarde (sauvegarde, Drive).
- Accueil : pastille « Sauvegarder » discrète avant Réglages, cartes de classe plus grandes avec raccourci vers la dernière tâche, « Reprendre » à droite du filtre, tri supprimé.
- Liste des compositions : « Leçon 1 – Clubs », date et détail, maillots colorés. Icônes raquette et chrono simplifiées.

### Nouveautés de la version 1.6 (fondations, Chronomètre, Équipes)
- **Chronomètre** : 1 à 4 panneaux (chronomètre ou minuteur), très grand affichage, mode affichage sans boutons (appui long 1 s pour en sortir), écran maintenu allumé, rien n'est enregistré.
- **Équipes** : compositions par leçon (dupliquer, garder l'historique), glisser-déposer au doigt ou au stylet, tirage au hasard / équipes équilibrées / groupes de niveau / duos de tutorat, contraintes ensemble-séparés, rôles, élèves dispensés ou absents, couleurs de chasubles, **mode Clubs** (clubs durables divisés en 2 équipes), plein écran coloré, PDF. Outil libre (classes ou prénoms saisis) ou dans le carnet de bord d'une activité ; « Reprendre les équipes » depuis le menu ⋮ d'une évaluation.
- **Fondations** : « Reprendre : … » sur l'accueil, outils libres épinglables (☆), icônes pastel par outil, « ? » d'aide en 3 lignes, visite guidée (installation vide uniquement), écrans vides qui expliquent quoi faire, bouton « Annuler » après les actions importantes, classe de démonstration, partage d'un modèle d'évaluation par petit fichier (sans données d'élèves), taille du texte et contraste renforcé (Réglages › Données).
- Prévu en 1.7 : tournois (libre et en activité), suivi des résultats, onglet « Résultats » de la classe.

### Nouveautés de la version 1.5 (restructuration)
- **Accueil** : deux onglets **Classes | Outils**. L'onglet Classes montre directement les tuiles des classes (tri par niveau 6e → 3e ou par nom, filtre par niveau). Plus de bouton « Nouvelle évaluation » ni « Classes » : classes et modèles se créent dans Réglages. L'onglet Outils accueillera les outils libres (aucun pour l'instant ; le « + » montre ceux qui sont prévus).
- **Page d'une classe** : **Carnet de bord** · **Oublis de matériel** · **Notes**, avec les actions de chaque onglet à la suite sur la même ligne (Nouvelle activité ; filtre, tri des élèves et PDF ; filtre des oublis). L'onglet est mémorisé dans la classe. L'onglet « Infos élèves » est supprimé (et le champ effacé des données).
- **Carnet de bord** : un cadre par **activité** (« Handball · 3e B ») contenant des tuiles d'outils. La tuile **Évaluation** : aucune évaluation → elle propose d'en créer une ; une seule → elle l'ouvre directement ; plusieurs → la liste se déplie pour choisir (renommer, dupliquer, supprimer). Le « + » du cadre ajoute un outil (dont une nouvelle évaluation) ; le ⋮ permet de renommer l'activité, gérer les outils ou la supprimer. Le cadre d'une activité a une **couleur pastel** au choix (menu ⋮ › Nom et couleur) ; **chaque outil a sa propre couleur fixe** (Évaluation = rouge pastel, suivi de tournoi = bleu, suivi des tables = vert…) pour les repérer d'un coup d'œil. Chaque évaluation peut recevoir un nom (aussi dans le menu ⋮ de l'évaluation, qui permet aussi de la supprimer). Les outils peu utilisés depuis plus de 60 jours passent derrière un « + n de plus » (6 tuiles visibles au maximum).
- **Évaluations existantes** : rangées automatiquement, au premier lancement, dans l'activité du même nom de leur classe. Rien n'est perdu.
- **Suppression** : retirer un outil ou supprimer une activité supprime ses données, après une fenêtre « Attention, vous allez supprimer des données » qui liste précisément les évaluations (dates, résultats, observations, remarques, auto-évaluations) concernées.
- Structure prête pour les prochains outils (suivi de tournoi, suivi des tables de tennis de table… signalés « bientôt »). Les activités sont stockées dans l'enregistrement de la classe (`activities`) et les évaluations portent `activityId`.

### Nouveautés de la version 1.4
- **Page d'une classe** (depuis la 1.5 : tuile de classe sur l'accueil), onglets :
  - **Notes** : une colonne par évaluation (autant d'activités que l'on veut), notes finales uniquement, moyenne par élève et de classe ; filtre par trimestre ; toucher une colonne ouvre l'évaluation, toucher un élève ouvre son résumé de l'année ; impression / PDF.
  - **Oublis de matériel** : − / + par élève, croix 1-2 jaunes, 3 orange, 4 et + rouges, comptage **à l'année** (une date par croix), filtre « 3 croix et + ».
  - *(Infos élèves : supprimé en 1.5.)*
- **Trimestres** modifiables dans Réglages › Classes (dates proposées par défaut, à vérifier avec le collège).
- Les oublis sont dans l'enregistrement de la classe : ils partent donc dans les sauvegardes (JSON/Drive). « Passer à l'année suivante » ne les recopie pas.

### Nouveautés de la version 1.3
- **Auto-évaluation** : le bouton « Valider » n'apparaît que lorsque toutes les compétences sont choisies, en grand, dans une barre verte fixe en bas, avec la **note estimée** et la note de chaque compétence (« Tu as tout choisi ! »). La confirmation rappelle la note.
- **Fiche élève** : statut (présent/absent/dispensé/non évalué) et remarque déplacés dans le menu ⋮ ; le nom de l'élève reste bien visible.
- **Nom de l'application : « EPS »** (manifeste, titre, accueil), pour accueillir d'autres outils. Les identifiants internes ne changent pas : aucune donnée perdue.

### Nouveautés de la version 1.2
- **Bouton Précédent de la tablette** : remonte d'un niveau (fiche élève → tableau → accueil ; réglages → accueil ; éditeurs → réglages ; ferme d'abord une fenêtre ouverte). À l'accueil : un 1er appui prévient, le 2e quitte.
- **En-tête d'évaluation épuré** : titre complet, annuler/rétablir, et un seul menu ⋮ (date, groupes, + élève, dupliquer, imprimer, auto-évaluation). Dans la fiche élève, Résumé/Historique/Remarque sont dans un menu ⋮.
- **Fiche élève compacte** : titre du degré en gras en haut, texte pleine largeur en plus petit, boutons brouillon réduits.
- **Auto-évaluation** : menu ⋮ › « Auto-évaluation des élèves… ». Mode élève verrouillé (aucune donnée de l'enseignant visible), chaque élève choisit un degré par compétence → note, puis valide (non modifiable ensuite, rouvrable par l'enseignant). Sortie par code (0007 par défaut, modifiable dans Réglages). Le verrou survit à un rechargement. Dans le tableau : symbole en italique grisé en haut à gauche de la case ; rappel dans la saisie rapide et la fiche. Elle n'entre jamais dans les notes. Conseil : « Épingler l'écran » sur la tablette.
- **Partage de la sauvegarde** : essai en .txt (type autorisé par Chrome), puis .json, puis téléchargement avec bouton « Ouvrir Drive ». L'import accepte .json et .txt.
- **Copie de sécurité interne** au 1er lancement d'une nouvelle version et avant « Remplacer tout » (Réglages › Données › Restaurer).

### Nouveautés de la version 1.1
- **Sauvegarde en deux touches** : bouton « Sauvegarder » (accueil) / « Partager la sauvegarde » (Réglages) → menu de partage de la tablette → Google Drive, Mes fichiers, mail. Rappel « dernière sauvegarde il y a X jours » (orange après 7 jours avec des modifications).
- **Règle des niveaux** : non acquis 0–30 % (proposé 0) · en cours 30–50 % (proposé = **exactement la moitié du barème**) · acquis 55–90 % (proposé 80 %) · dépassé 90–100 % (proposé 100 %). Appliquée aux nouveaux barèmes et, une seule fois, aux modèles existants ; les évaluations déjà créées ne changent pas.
- **Observations brouillon** : boutons discrets « + ✕ ≈ ✓ ★ » au-dessus de chaque degré ; elles ne fixent pas le degré, restent visibles (discrètes) dans le tableau, se retirent d'une touche, et sont conservées comme trace après placement. Filtre **« À placer »**.
- **Textes des critères en entier** dans la fiche élève.
- **Remarque libre par élève** (stylet ou clavier), **résumé de l'année** (copiable, imprimable), **export PDF** d'une évaluation (impression → « Enregistrer au format PDF »).

### Mettre à jour l'application sans perdre les données
Les données sont dans IndexedDB, séparées du code : une mise à jour n'y touche jamais.
1. Modifier le code, puis **incrémenter `VERSION` dans `sw.js`** (ex. `eps-eval-v1.0.1`).
2. Republier. À la prochaine ouverture avec réseau, un message « Une nouvelle version est disponible » propose *Mettre à jour* (jamais de rechargement imposé en pleine séance).
3. Si vous ajoutez un fichier, l'ajouter aussi à la liste `ASSETS` de `sw.js`.

## 2. Google Drive (sauvegarde et synchronisation)

Depuis la 2.4, **chaque utilisateur se connecte avec son propre compte Google** (Réglages › Sauvegarde › « Se connecter à Google Drive ») : ses données vont dans un dossier **PEPS** visible dans *son* Drive (fichier `peps-sauvegarde.json`). Personne ne partage le dossier de quelqu'un d'autre. L'autorisation demandée est `drive.file` : l'application ne voit **que les fichiers qu'elle a créés**, jamais le reste du Drive.

L'identifiant de l'application (ID client OAuth, public) est intégré (`DEFAULT_CLIENT_ID` dans `js/sync/drive.js`) : rien à saisir. Il vient du projet Google Cloud « PEPS » (écran de consentement **publié en production**, page de confidentialité `confidentialite.html`, origine autorisée `https://pierrickchina.github.io`). Pour un autre hébergement : ajouter son origine dans *Identifiants › ID client* du projet Google Cloud.

**Comportement :**
- Les modifications sont toujours enregistrées en local d'abord ; la synchro part automatiquement (4 s après une modification, au retour du réseau, et toutes les 5 min).
- État affiché en permanence : *Synchronisé · Modifications en attente · Synchronisation en cours · Erreur · Hors connexion*.
- **Aucune donnée plus récente n'est jamais écrasée en silence.** Si le même élément a changé sur deux appareils, un dialogue propose : garder cette tablette, garder Drive, ou (évaluations) **fusionner cellule par cellule** en gardant la saisie la plus récente.
- La synchro part aussi à l'ouverture de l'application et quand on la quitte (modifications en attente). « Se déconnecter » révoque l'accès. La connexion peut être à renouveler de temps en temps (message explicite) ; l'application fonctionne normalement entre-temps.

## 3. Décisions de conception retenues

Le cahier des charges demandait de ne pas trancher en silence. Voici ce qui a été retenu faute de réponse sur les points ouverts ; chacun se change facilement.

| # | Sujet | Décision |
|---|---|---|
| 1 | **Coefficients** | Le barème *est* la pondération. Son total est libre : la note est toujours ramenée sur 20, et l'en-tête l'affiche (« /20 (barème sur 15) »). Le champ « coef. » est conservé comme aide : le bouton *Répartir selon les coefficients* redistribue les 20 points (multiples du pas, somme exacte). |
| 2 | **Niveau → note** | (v1.1) Non acquis 0–30 % (proposé 0), En cours 30–50 % (proposé = moitié du barème, non modifiable), Acquis 55–90 % (proposé 80 %), Dépassé 90–100 % (proposé 100 %). Arrondi au pas. Une note saisie à la main recalcule le niveau. |
| 3 | **Pas des notes** | Demi-point par défaut ; 0,25 ou 1 dans *Réglages › Notation* (s'applique aux nouvelles évaluations). |
| 4 | **Cellules** | Couleur = niveau (avec symbole ✕ ≈ ✓ ★). Vide / grisé (non validé) / noir (validé). |
| 5 | **Note provisoire** | Pas d'extrapolation par défaut : « 9/15 · 1 restante », note sur 20 seulement quand tout est renseigné. Estimation « prov. » activable dans les réglages. Les notes non validées comptent dans les totaux (la note s'affiche grisée tant que tout n'est pas validé). |
| 6 | **Moyennes** | En points, avec l'effectif : « 3,4/5 · n = 24 ». Seuls les élèves *présents* ayant des données comptent. |
| 7 | **Statuts** | Un statut par élève et par évaluation (Présent / Absent / Dispensé / Non évalué). Les résultats saisis sont conservés si on repasse en « Présent ». |
| 8 | **Équipes / niveaux** | Deux types de groupes intraclasse propres à l'évaluation ; un élève peut avoir une équipe *et* un niveau. |
| 9 | **Prénom modifié** | L'évaluation garde le prénom figé à sa création ; l'historique individuel affiche le prénom actuel. |
| 10 | **Années scolaires** | Champ « année scolaire » sur la classe + *Passer à l'année suivante* (copie avec les **mêmes identifiants d'élèves** : l'historique suit). |
| 11 | **Annuler / rétablir** | 50 actions par évaluation ouverte (note, niveau, validation, statut, équipes, ajout/retrait d'élève, date). Vidé à la fermeture ; les données, elles, sont enregistrées en continu. Ctrl+Z / Ctrl+Y sur clavier. |
| 14 | **Emplacement Drive** | Dossier « PEPS » dans le Drive de chaque utilisateur (`drive.file`, 2.4). |
| 15 | **Conflits** | Par enregistrement (classe, modèle, évaluation), avec fusion fine pour les évaluations. |
| — | **Élève qui part** | Marqué « ancien élève » s'il a des résultats (sinon supprimé) ; son historique est conservé. |
| — | **Élève arrivé en cours d'année** | Ajouté à la classe → présent dans les **nouvelles** évaluations seulement. |
| — | **Duplication** | Reprend modèle, classe, équipes ; élèves resynchronisés avec la classe ; **sans résultats** (option pour les copier). |

## 4. Importer vos tableaux de compétences

*Réglages › Modèles › Importer un tableau* : fichier **.xlsx** ou **.csv** exporté de Google Sheets (*Fichier › Télécharger*). Étapes : fichier → correspondance des colonnes (proposée automatiquement) → aperçu **modifiable** avec signalement des données manquantes/invalides → vérification de la somme = 20 (avec mise à l'échelle automatique possible). Le lecteur .xlsx est intégré (aucune bibliothèque) ; l'ancien format `.xls` n'est pas lu : l'enregistrer en .xlsx ou .csv.

## 5. Tests

```bash
node --test tests/*.test.mjs                               # 201 tests : calculs, synchro, import, équipes (mixité), tournois, bibliothèque, tables, temps…
npm run serve &                                           # puis, avec Playwright installé :
node tests/e2e.mjs        # parcours complet dans Chromium, y compris rechargement HORS CONNEXION
node tests/e2e2.mjs       # import xlsx/csv, élèves arrivés/partis, conflit Drive, restauration JSON
node tests/e2e4.mjs       # v1.2 : Précédent, en-tête, fiche compacte, auto-évaluation + code, partage
node tests/e2e5.mjs       # v1.4 : notes, oublis, trimestres, sauvegarde
node tests/e2e6.mjs       # v1.5 : accueil, carnet de bord, activités, avertissements de suppression
node tests/e2e3.mjs       # v1.1 : brouillons, « à placer », textes longs, remarque, partage, migration, PDF
node tests/e2e7.mjs       # v1.6-1.7 : équipes, clubs, confort
node tests/e2e8.mjs       # v1.7 : tournois, suivi, Résultats
node tests/e2e9.mjs       # v1.8 : PEPS, réglages d'affichage, vibration
node tests/e2e10.mjs      # v1.9 : bibliothèque, note calculée, rôles, Tables & Rings, Mario Kart, Circuit training
node tests/e2e12.mjs      # v1.11 : Kabaddi, Boxe rotation, Montée de niveau, Interclasses, tournoi en alternance, retours
node tests/e2e11.mjs      # v1.10 : Kivaou, exercices et circuits, Mario Kart V2, préréglages, sans note, séance suivante
node tests/e2e14.mjs      # v1.13 : carnet replié, outils par activité, séance du jour, rotation, clubs, kabaddi, défi, rôles, résultats, export, actualiser
node tests/e2e13.mjs      # v1.12 : accueil, outils, Retour unique, arbitrage, test VMA, boxe, oublis, sauvegarde, accueil d'un outil
node tests/e2e15.mjs      # 2.0 : onglets et Retour, menu ⋮ commun, réglages + préréglage, genre et mixité, tirage repliable, interclasses, une page par écran
node tests/e2e19.mjs      # 2.4 : menu ☰, Précédent dans l'arborescence, accueil d'outil + onglets, 📌 séance, ★ activité, défi, zones de chute, séquence, modèles
```
(Si Playwright est installé globalement : `NODE_PATH=<dossier node_modules global> node tests/e2eN.mjs`.)

## 6. Organisation du code

```
index.html · manifest.webmanifest · sw.js          PWA, cache hors connexion
css/style.css                                       thème pastel, tablette
js/main.js · app.js                                 démarrage, routeur, rendu
js/data/   schema.js  db.js  repo.js                modèle de données, IndexedDB, dépôt (autosauvegarde, export/import JSON)
js/logic/  model.js scoring.js evaluation.js history.js activities.js classes.js clock.js teams.js tournament.js…   règles métier (sans DOM, testées)
js/sync/   engine.js drive.js controller.js         moteur de synchro (plan, conflits, fusion) · Google · état et dialogues
js/import/ csv.js xlsx.js mapper.js                 lecture de fichiers et correspondance des colonnes
js/ui/     kit.js (base commune des outils) · presets.js (préréglages) · foundations.js (sons, affichage) · dom.js
           home carnet classesView todayView evalView … un fichier par outil (chronoView, teamsView, tournoiView, rotationView…)
tests/                                              tests Node + parcours Chromium
```
Chaque enregistrement porte `id` (UUID), `updatedAt`, `deviceId`. Une évaluation embarque une **copie figée** du modèle, de la classe et de la liste d'élèves : modifier un modèle ou une classe ne change jamais une évaluation existante.

## 7. Limites connues

- La synchronisation Google Drive est testée avec un Drive **simulé** (moteur, conflits, reprise après coupure) mais **pas contre le vrai service Google** : la première connexion réelle est à valider par vous.
- Testé dans Chromium (paysage, portrait, hors connexion) ; pas encore sur une vraie tablette Android.
- L'identifiant client OAuth et l'hébergement HTTPS sont à votre charge (voir §1 et §2).

## Licences

- Police « très lisible » : DejaVu Sans (sous-ensemble latin, dossier `fonts/`), licence libre Bitstream Vera / DejaVu, texte complet dans `fonts/LICENSE-DejaVu.txt`.
