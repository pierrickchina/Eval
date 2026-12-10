# Audit de PEPS 2.7.2 : relecture avant l'harmonisation (phase 1)

Base de départ : **version 2.7.2** (`sw.js` : `eps-eval-v2.7.2`, commit `418d74e`).
Ce qui a été lu et mesuré :
- tout `js/` (15 200 lignes), `css/style.css` (2 400 lignes), `sw.js`, `tests/` ;
- 216 captures d'écran (72 écrans × paysage, portrait, téléphone) ;
- des comptages automatiques : code mort, fichiers, symboles, tailles, styles.

**Rien n'a été modifié.** Ce fichier est le seul ajout, et il n'est pas enregistré dans le dépôt.

Repère pour chaque point :
- 👁 = **vous verrez la différence** à l'écran ;
- 🔧 = invisible pour vous (rangement, solidité).

---

## En bref

1. **Le socle est sain.**
   - Tous les fichiers nécessaires sont disponibles hors connexion, et aucun ne manque.
   - Aucun écran ne déborde.
   - Les aides existent pour les 23 outils.
   - Tests : 182 tests de calcul et 23 parcours dans le navigateur.
2. **Le vrai défaut de cohérence :** les outils ont été construits en plusieurs étapes. Il existe donc **trois façons différentes** de faire l'accueil d'un outil, **quatre emplacements** pour le bouton « Nouveau… » et **deux comportements** de la flèche ←.
3. **Les symboles :** ★ veut dire 5 choses différentes, et ✕ en veut dire 4.
4. **Le seul risque sérieux pour les données** est dans la synchro. Quand deux appareils modifient la même classe hors connexion (fréquent au gymnase sans réseau), une partie du travail d'un des deux peut être écrasée lors de la fusion. Une copie de sécurité est faite juste avant, donc c'est récupérable, mais il faut le corriger.
5. **Aucune correction ne demande de changer le format de vos données**, sauf une option (F2). Elle reste facultative, et je vous la décris avant.

---

## 1. Navigation

### 1.1 Les règles réellement appliquées aujourd'hui

| Geste | Ce qui se passe |
|---|---|
| **Accueil** (☰ › Accueil) | Trois onglets : Classes · Outils · Fiches. « Fiches » ressemble à un onglet mais ouvre un petit menu. |
| **Page d'une classe** | S'ouvre sur le Carnet de bord. ← (ou Précédent) depuis un autre onglet ramène au Carnet, puis à l'accueil. |
| **Ouvrir un outil** depuis une classe | Selon l'outil : sur son accueil (Mario Kart, Kabaddi, Défi, Tournoi), sur la dernière carte (Équipes), ou sur la séance en cours (Montée, Test VMA, Terrains, Kivaou). |
| **Onglets d'un écran** | Le premier est l'onglet principal : ← y ramène d'abord, puis quitte l'écran. Changer d'onglet ne s'empile pas dans l'historique. |
| **← depuis une carte ouverte** | Retour à l'**accueil de l'outil** pour Mario Kart, Kabaddi, Défi et Tournoi. Retour **direct à la classe** pour Équipes, Tables, Rings, Montée, Test VMA, Terrains et Kivaou. |
| **Onglets temporaires ✕** | Deux systèmes différents : <br>• ceux d'un outil (4 cartes ouvertes au plus, gardés d'un jour à l'autre) ; <br>• ceux de la Séance du jour (4 au plus, remis à zéro chaque jour). <br>Un outil ouvert depuis la Séance du jour cache ses propres onglets. |
| **Menu ☰** | Partout. Précédent le ferme d'abord. |
| **Créer une carte** | Quatre emplacements différents (voir 1.2). |
| **Précédent (tablette)** | Ferme dans l'ordre : le menu ☰, la fenêtre, le panneau, l'onglet secondaire, puis remonte d'un cran. L'appli ne se ferme que depuis l'accueil (2 appuis). |

### 1.2 Les écrans qui s'écartent

| # | Où | Problème | Proposition | |
|---|---|---|---|---|
| N1 | ← depuis une carte | Deux comportements (tableau ci-dessus) : on ne sait pas où l'on va revenir. | **Une seule règle** : carte → accueil de l'outil → classe. | 👁 |
| N2 | Bouton « Nouveau… » | Quatre emplacements : <br>• petite tuile en pointillés en haut à gauche (Mario Kart, Kabaddi, Défi, Kivaou, Montée, Terrains, Test VMA) ; <br>• bouton coloré dans la barre du haut (Équipes, Tournoi, Interclasses, groupes Kivaou) ; <br>• bouton au milieu de l'écran vide (Tables, Rings) ; <br>• Équipes en a même deux à la fois. | **Une seule place** : une grande tuile « + Nouvelle… », toujours en tête des cartes de l'accueil. | 👁 |
| N3 | Tables, Rings vides | Pas d'onglet 🏠 Accueil tant qu'il n'y a pas de séance : l'écran ne ressemble pas aux autres. | Un accueil identique, même vide. | 👁 |
| N4 | Ouverture d'un outil | Trois points de départ différents (voir 1.1). | Règle : **s'il y a une carte du jour, on l'ouvre directement ; sinon, on arrive sur l'accueil.** | 👁 |
| N5 | Interclasses | La liste est faite de lignes, pas de cartes. Pas d'onglet 🏠. « Nouvel interclasse » est dans la barre du haut. | Même accueil que les autres outils à cartes. | 👁 |
| N6 | Nom de l'onglet de la séance en cours | « Séance du jour » dans Terrains et Kivaou, alors que c'est aussi le nom d'un onglet de la classe. Ailleurs : « Échelle », « Test du jour », « Course 1 », « 10 déc. 2026 ». | L'onglet porte **la date ou le nom de la carte**. « Séance du jour » reste réservé à la classe. | 👁 |
| N7 | Accueil › « Fiches » | A l'air d'un onglet mais ouvre un menu. | Un vrai bouton (icône + « Fiches »), séparé des onglets. | 👁 |
| N8 | Évaluation | Barre du haut construite à part (↶ ↷ en plus), avec sa propre règle de retour. | La remettre sur le socle commun, mêmes boutons. | 🔧 |
| N9 | Outils simples (Chrono, Circuit, Rotation, Boxe, Duathlon, Stratégie, Certificat de rôle, Raquettes, Zones de chute, Séquence) | Pas d'accueil (normal : un seul état). Mais certains ont des onglets (Circuit, Boxe, Stratégie, Zones de chute) et d'autres non. | Garder « pas d'accueil », c'est logique. Le noter dans la charte. | — |
| N10 | 📌 « Ajouter à la séance » | Présent dans 8 outils seulement (absent de Chrono, Circuit, Rotation, Montée, Test VMA, Stratégie…). Pourtant, la Séance du jour sait ajouter n'importe quel outil avec « + Outil ». | 📌 dans tous les outils ouverts depuis une classe. | 👁 |

### 1.3 Charte de navigation proposée (à valider ; elle remplacera la charte 2.6 de PASSATION)

1. **Trois niveaux, toujours les mêmes** : Accueil › Classe › Outil › Carte. **← remonte d'un niveau**, quel que soit le chemin suivi. Précédent (tablette) fait exactement pareil.
2. **Trois sortes d'outils** :
   - **outil à cartes** : plusieurs séances, parties ou tournois (Mario Kart, Kabaddi, Défi, Tournoi, Équipes, Tables, Rings, Montée, Test VMA, Terrains, Kivaou, Interclasses) ;
   - **outil simple** : un seul écran (Chrono, Circuit, Rotation, Boxe, Duathlon, Stratégie, Certificat de rôle, Raquettes, Zones de chute) ;
   - **Séquence**, à part.
3. **Accueil d'un outil à cartes** : onglet 🏠 Accueil, puis la grande tuile « + Nouvelle… » en premier, puis les cartes (la plus récente d'abord). Même quand c'est vide.
4. **Ouvrir un outil** : la carte du jour s'il y en a une, sinon l'accueil.
5. **Une carte ouverte** devient un onglet à côté de 🏠, nommé par sa date ou son nom, avec ✕ pour le fermer (4 au plus). Fermer un onglet n'efface rien.
6. **Depuis la Séance du jour**, un outil s'ouvre dans un onglet temporaire à côté de « Séance du jour ». ← ramène à la Séance du jour.
7. **Onglets d'une carte** (Course · Bilan, Test · Allures…) : le premier est le principal, ← y ramène d'abord.
8. **Barre du haut** (inchangée depuis la 2.6) : ☰ · ← · titre · **un seul** bouton principal coloré · 📌 si l'outil vient d'une classe · ⋮.
9. **Menu ⋮** (inchangé) : actions de l'outil · Réglages… · Enregistrer comme préréglage · actions dangereuses · Aide.
10. **Un temps qui tourne** (chrono, circuit, table de marque, Mario Kart, Kabaddi) **continue quand on quitte l'écran**, avec une pastille flottante pour y revenir. Seul le Test VMA demande confirmation, à cause des bips. *(Aujourd'hui, le Tournoi met le match en pause quand on le quitte : c'est **à trancher**, voir « Choix ».)*

---

## 2. Symboles

### 2.1 Inventaire

**Icônes dessinées** (73 dessins, `ICONS` dans `dom.js`)

| Symbole | Sens | Écrans |
|---|---|---|
| ☰ menu | Menu général | toutes les barres |
| ‹ retour | Remonter d'un niveau | toutes les barres |
| ⋮ | Plus d'actions | outils, cartes |
| 🏠 maison | Accueil de l'outil | onglets des outils à cartes |
| sifflet | **Certificat de rôle** (outil) **et** onglet « Séance du jour » | carnet, onglets temporaires |
| + / − | Ajouter / compteurs | partout (51 fois) |
| corbeille | Supprimer | 23 fois |
| ✓ coche | Valider, Terminer, Vérifier | barres, fenêtres |
| ✕ croix | Fermer une fenêtre | fenêtres |
| ▶ ⏸ ↺ | Démarrer, pause, **Zéro** | chronos, tables de marque |
| ↺ (même dessin) | « Restaurer » (modèle d'origine) | Réglages |
| ↶ ↷ | Annuler / rétablir | Évaluation |
| flèches croisées (hasard) | Au hasard, Mélanger, Tirer au sort, Proposer, **Faire tourner les rôles**, 1 de chaque type, Tirer un conseil | 8 écrans |
| œil | Mode affichage (Chrono), afficher les types (Circuit), Correction (Coaching), **« pas de photo »** (AS) | 4 sens |
| ★ étoile | **Outil favori** (accueil), **activité en cours** (carnet), **Ace +1000** (Kabaddi), **Tirer un cadeau** (Mario Kart) | 4 sens |
| 📌 punaise | Ajouter à la séance ; rappel « Pour cette séance / À ajuster » | outils, Séance du jour |
| flèche montante / descendante | Importer, Restaurer une sauvegarde, Recevoir / Sauvegarder, Télécharger | Réglages, imports |
| partage | Envoyer à mon autre appareil | Réglages |
| cadenas | Temps verrouillé (Circuit), équipe verrouillée | Circuit, Équipes |
| agrandir | Plein écran | Équipes, chrono de la séance |
| reprise | Reprendre là où j'étais | accueil |
| 23 icônes d'outils | Une par outil | accueil, carnet |
| Rotation d'ateliers / (dessin `rot`) | **Même dessin exact** (deux noms) | rotation, Boxe |
| *jamais utilisées* | `strategy`, `medal`, `stairs`, `chart`, `clip` | — |

**Symboles écrits dans les textes**

| Symbole | Sens | Écrans |
|---|---|---|
| ✕ ≈ ✓ ★ | **Vos 4 niveaux** : non acquis · en cours · acquis · dépassé | Évaluation, impressions, bilans |
| ✓ | Aussi : choix sélectionné (menus, pastilles 2.7.2), « fait », sponsor compté | AS, Certificat, Interclasses, menus |
| ✕ | Aussi : fermer un onglet, retirer un exercice, « ✕ Boutons » (quitter l'affichage) | onglets, Circuit, Chrono |
| ● | Couleur choisie dans un menu (alors qu'ailleurs, le choix est marqué ✓) | Équipes, Tournoi |
| ✎ | Remarque sur un élève | Évaluation, bilan |
| ⚠ | Attention, à vérifier | carnet, modèles |
| ↑ ↓ | Sens du tri **et** monte / descend (Tables) **et** « Monter d'un niveau » | Évaluation, Tables, Montée |
| ▲ ▼ | Déplier les niveaux (seul endroit ; ailleurs ce sont des chevrons dessinés) | éditeur de modèle |
| ↔ | « présent ↔ absent » (texte d'aide) | appel AS |
| ☆ | Favori (seulement dans le texte d'aide : l'écran montre ★) | aide de l'accueil |
| 👋 | Bienvenue | premier lancement |

### 2.2 Problèmes

- **★** a 5 sens. Le plus gênant : « dépassé » (votre symbole d'évaluation) et « activité en cours » se côtoient dans le carnet.
- **✕** a 4 sens, dont « non acquis » à côté de « fermer ».
- **Le sifflet** désigne à la fois un outil (Certificat de rôle) et l'onglet « Séance du jour ».
- **L'œil** sert pour « voir » et aussi pour « pas de droit à l'image » : contradictoire.
- **La sélection** est marquée ● dans certains menus et ✓ dans d'autres.
- **Le dessin « hasard »** sert aussi pour « Faire tourner les rôles » et « Proposer », qui ne sont pas du hasard.
- **▲▼** n'apparaît que dans un seul écran.
- **Le même dessin existe sous deux noms**, et 5 dessins ne servent jamais.

### 2.3 Jeu proposé (👁, à valider ligne par ligne)

Règle générale : **vos symboles gardent leur sens** (✕ ≈ ✓ ★ pour l'évaluation, couleurs, logos). Les autres usages leur laissent la place.

| Sens | Proposé | Change |
|---|---|---|
| Niveaux d'évaluation | ✕ ≈ ✓ ★ | rien (ce sont les vôtres) |
| Choix sélectionné | ✓ partout | les ● des menus de couleur deviennent ✓ |
| Fermer (fenêtre, onglet, retirer de la liste) | une seule croix dessinée | les ✕ écrits deviennent la croix dessinée |
| Outil favori | ♥ cœur | au lieu de ★ |
| Activité en cours | pastille « En cours » (déjà présente) **sans étoile** | ★ retiré |
| Ace +1000 (Kabaddi) | éclair | au lieu de ★ |
| Tirer un cadeau (Mario Kart) | paquet cadeau | au lieu de ★ |
| Onglet « Séance du jour » | calendrier du jour | au lieu du sifflet (le sifflet reste au Certificat de rôle) |
| Pas de droit à l'image | appareil photo barré | au lieu de l'œil |
| Hasard | seulement pour un vrai tirage | « Faire tourner les rôles » prend le dessin de rotation ; « Proposer » une baguette |
| Déplier / replier | chevrons dessinés partout | ▲▼ retirés |
| Monte / descend (Tables, Montée) | ↑ ↓ gardés | le tri de l'Évaluation passe en chevron |
| Dessins en double / inutilisés | retirés | invisible |

---

## 3. Comparaison des outils

### 3.1 Tableau de bord des 23 outils

| Outil | Sorte | Accueil | « Nouveau » | ← carte | 📌 | Réglages… | Préréglage |
|---|---|---|---|---|---|---|---|
| Mario Kart, Kabaddi | cartes | 🏠 | tuile | accueil | ✓ | ✓ | ✓ |
| Défi de classe | cartes | 🏠 | tuile | accueil | ✓ | ✓ | ✓ |
| Tournoi | cartes | 🏠 | barre du haut | accueil | ✓ | ✓ (en cours) | ✓ |
| Équipes et groupes | cartes | 🏠 | barre du haut **+** milieu | **classe** | ✓ | **non** | ✓ |
| Tables, Rings | cartes | 🏠 **sauf si vide** | milieu | **classe** | ✓ | **non** | ✓ |
| Montée, Test VMA | séance du jour | 🏠 | tuile | **classe** | **non** | Montée ✓ / VMA non | non |
| Terrains, Kivaou | séance du jour | 🏠 | tuile (+ barre pour les groupes Kivaou) | **classe** | ✓ | ✓ | ✓ |
| Interclasses | liste à part | **non** | barre du haut | — | — | ✓ (en cours) | ✓ |
| Chrono, Rotation, Boxe | simple | — | — | — | **non** | ✓ | ✓ |
| Circuit training | simple (5 onglets) | — | — | — | **non** | réglages dans l'écran | ✓ |
| Duathlon, Stratégie, Certificat, Raquettes, Zones de chute | simple | — | — | — | **non** | variable | non |

### 3.2 Écarts entre outils

| # | Où | Problème | Proposition | |
|---|---|---|---|---|
| O1 | Tous les outils à cartes | **Trois mécaniques** dans le code (`instances.js`, `archive.js`, et Tables / Rings qui mélangent les deux). D'où les écarts N1 à N6. | Un seul socle d'accueil. | 👁 🔧 |
| O2 | Tables, Rings, Équipes | Ont un préréglage (Réglages › Préréglages) mais **pas de « Réglages… »** dans l'outil. C'était déjà noté dans PASSATION 5.0 ter. | Ajouter ⋮ › Réglages… | 👁 |
| O3 | Quitter un temps qui tourne | **Quatre comportements** : <br>• Chrono et Circuit continuent avec une pastille ; <br>• la table de marque se met en pause ; <br>• Test VMA demande confirmation ; <br>• Mario Kart et Kabaddi continuent sans pastille. | Règle 10 de la charte. | 👁 |
| O4 | Supprimer | **Trois façons** : <br>• tout de suite avec un bandeau « Annuler » (séances) ; <br>• fenêtre de confirmation (évaluation, séquence) ; <br>• **les deux à la fois** (Défi, appel AS). | Règle : supprimer = tout de suite + bandeau « Annuler » 8 s. Une confirmation seulement pour ce qui est gros : une évaluation, une classe, une séquence, tout un inventaire. | 👁 |
| O5 | Écrans vides | Dix phrases différentes (« Aucune partie pour l'instant », « Aucun défi pour l'instant : « Nouveau défi » », « Les répartitions des séances précédentes s'afficheront ici »…). | Un même modèle : titre « Pas encore de … » + une phrase qui dit quoi toucher. | 👁 |
| O6 | Petites lignes sous les tuiles « Nouveau » | Défi : « 5 groupes · 6 exercices · objectif 6000 » flotte sous la tuile. | Ranger dans la tuile ou retirer. | 👁 |
| O7 | Mots | « Nouvelle séance » (Montée, Terrains, Kivaou, Tables) mais « Nouveau test » (Test VMA), « Nouvelle partie » (Kabaddi), « Nouvelle course V1 » (Mario Kart), « Nouveau groupement » (Équipes). | Garder le mot propre à l'activité (partie, course, test…), mais toujours dans la même tuile. | 👁 (léger) |
| O8 | Fin d'une séance d'outil | « Terminer » dans Tables. Ailleurs, rien, ou « Nouvelle séance » qui range l'ancienne. | Le noter dans la charte : « Terminer » seulement là où il y a un résultat à figer (Tables, Rings, tournois). | — |

### 3.3 Restes des anciennes versions encore visibles

- **Montée de niveau** : après « Nouvelle séance », le message dit « retrouvez-la dans « Historique » ». **L'onglet Historique n'existe plus depuis la 2.7** (c'est l'Accueil). 👁 *À corriger d'office : c'est un message faux.*
- **Séance du jour** : les réglages « replié / déplié » du tirage au sort et du petit chrono (retirés en 2.7.1) sont encore gardés dans la tablette. 🔧
- **Aide de l'accueil** : elle parle de l'étoile ☆ alors que l'écran montre ★ (deviendra ♥). 👁

---

## 4. Restes obsolètes (🔧, rien ne change à l'écran)

| # | Quoi | Détail |
|---|---|---|
| R1 | Fonctions jamais appelées par l'appli | `LIBRARY_SUMMARY`, `setTeacherLevel`, `upcoming` (interclasses), `presenceRate`, `poolOf`, `groupAt`. Seuls de vieux tests les utilisent : je retire la fonction et son test. |
| R2 | Styles jamais utilisés | ≈ 20 règles : `tddraw`, `tdname` (ancien tirage), `guided`, `gtstep` (test guidé retiré en 2.4), `astmpick`, `astmrow`, `astmname`, `aschip`, `bkchip`, `comprow`, `holding`, `dflv`, `rqtag`, `r-cap`, `sr-back`, `mkset`, `n4`… |
| R3 | Icônes jamais utilisées | `strategy`, `medal`, `stairs`, `chart`, `clip`, plus le dessin `rot` qui est en double. |
| R4 | Règles de style empilées | 128 sélecteurs redéfinis 2 fois et 23 redéfinis 3 à 5 fois : chaque version a ajouté ses corrections en fin de fichier (ex. `.chipbtn` ×3, `.tdside` ×3). Je regroupe chaque écran en un seul endroit. Le résultat doit être **identique au pixel près** ; je le vérifie par comparaison de captures. |
| R5 | `sw.js` | Liste complète et juste (232 fichiers). Seul `fonts/LICENSE-DejaVu.txt` est absent, et c'est normal. Rien à corriger. |
| R6 | Images | Les 223 images servent toutes. |
| R7 | Documents | PASSATION et FICHE-REPRISE contiennent des informations dépassées : <br>• « état 2.4 », « 176 tests », « e2e2 … e2e20 » ; <br>• la règle 10 de la charte parle du balayage (retiré) ; <br>• FICHE parle encore du thème « sombre doux » (retiré) ; <br>• le commentaire en tête de `archive.js` parle de l'onglet Historique. |

---

## 5. Ergonomie (tablette paysage 1280 × 800, portrait, téléphone)

Ce qui va bien : aucun écran ne déborde (vérifié automatiquement sur les 216 captures) et un seul bouton principal par barre.

| # | Où | Problème | Proposition | |
|---|---|---|---|---|
| E1 | Partout | **Textes très petits** : 134 règles en 10 à 12 px (petites lignes des cartes, sous-titres, étiquettes). Illisibles à bout de bras, et pour un collègue qui découvre. | Taille minimum 13 px (sauf pastilles d'une lettre). | 👁 |
| E2 | Partout | **Zones à toucher trop petites** : 38 règles entre 18 et 38 px de haut (✕ des onglets, ⋮ des cartes, petits boutons de choix, pastilles d'exercice). | Minimum 44 px de zone tactile (le dessin peut rester petit). | 👁 léger |
| E3 | Tuiles « Nouveau… » | Petites, en pointillés, texte de 12 px, coincées en haut à gauche. Sur la tablette en paysage, l'écran reste vide à 80 %. | Une grande tuile (taille d'une carte), voir N2. | 👁 |
| E4 | Téléphone | Titres coupés (« Association sport… », « Boxe française · ro… »). La barre de Kivaou coupe « + Nou… ». Les prénoms de Tables › séance sont minuscules. | Titre sur 2 lignes possible sur téléphone, sous-titre masqué ; Kivaou : le bouton passe dans ⋮ ; Tables : prénoms à 13 px. | 👁 |
| E5 | Séance du jour | Bien plus claire depuis la 2.7.1, mais 7 zones à la fois pour un collègue qui découvre. | Rien à changer maintenant, à juger sur vos retours. | — |
| E6 | Couleurs | 608 couleurs écrites en dur (329 différentes) ; 25 arrondis différents. | Ranger en une palette commune, **sans changer ce que vous voyez** (votre décision du 07/12). | 🔧 |
| E7 | Messages | Toasts de suppression rédigés de dix façons. | Toujours « X supprimé(e). [Annuler] ». | 👁 léger |

---

## 6. Fiabilité et performance

| # | Gravité | Où | Problème (en clair) | Proposition | |
|---|---|---|---|---|---|
| F1 | **Haute** | Synchro, fusion | Quand deux appareils modifient **la même classe** sans s'être synchronisés (gymnase sans réseau), la fusion ne descend que d'un niveau. Exemple : sur la tablette, vous créez un tournoi en Handball ; sur le téléphone, vous faites des équipes dans le même Handball. À la synchro, l'activité Handball la plus récente remplace l'autre en entier : **le tournoi ou les équipes disparaissent**. La copie de sécurité faite juste avant permet de récupérer, mais personne ne le saura. | Fusion « en profondeur » : chaque séance, tournoi, équipe, appel… est fusionné un par un, à tous les niveaux. **Aucun changement de format.** Tests en grand nombre. | 🔧 |
| F2 | Moyenne | Synchro, fusion | Dans le même cas de conflit, un élément **supprimé** sur un appareil peut **réapparaître** (c'est noté dans le code comme un raccourci). | Garder la liste des éléments supprimés. ⚠ **Ajoute un champ aux données** (les anciennes restent lisibles, rien n'est perdu). Je vous le soumets : c'est l'option « F2 » des choix. | 🔧 |
| F3 | Moyenne | Copies de sécurité | Il n'y a que 3 places, partagées entre « avant la version X » et « avant une fusion de synchro ». Trois synchros avec fusion suffisent à effacer la copie d'avant la mise à jour. | Places séparées : 2 « avant mise à jour » + 3 « avant fusion ». Invisible, sauf la liste dans Réglages › Sauvegarde. | 🔧 |
| F4 | Moyenne | Enregistrement | Si la tablette refuse d'enregistrer (mémoire pleine…), **rien ne s'affiche** : l'erreur est avalée. | Bandeau rouge « Enregistrement impossible : faites une sauvegarde ». | 👁 (seulement en cas de problème) |
| F5 | Moyenne | Erreurs | Une erreur pendant un geste (bouton) ne s'affiche que dans la console : on croit que c'est fait. | Un attrape-erreurs général : petit message + bouton « Copier le rapport » (pour me l'envoyer). | 👁 (en cas de problème) |
| F6 | Basse | Synchro, taille | Les éléments supprimés ne sont jamais purgés. Le fichier Drive est renvoyé en entier à chaque synchro. Il grossit d'année en année, et ce sera lent en 4G. | Purger les suppressions de plus de 6 mois (après la synchro de tous les appareils). À faire plus tard, à mesurer d'abord. | 🔧 |
| F7 | Basse | Écrans lourds | Chaque toucher redessine tout l'écran. Aucun ralentissement mesuré à ce jour ; à surveiller sur l'Évaluation des grandes classes. | Rien maintenant. | — |
| F8 | OK | Hors connexion | Tous les fichiers (≈ 8 Mo) sont en cache dès la 1re ouverture. Le stockage est demandé « protégé ». Les chronos se remettent à l'heure au réveil. | — | — |
| F9 | OK | AS en double | La correction 2.7.1 est en place. Aucun autre « élément créé automatiquement » ne présente ce risque : je l'ai vérifié. | — | — |

---

## 7. Qualité du code (🔧)

| # | Quoi | Proposition |
|---|---|---|
| Q1 | 698 lignes de plus de 200 caractères ; 3 fichiers de 600 à 700 lignes (`tournoiView`, `evalView`, `teamsView`). | Couper les lignes géantes ; sortir la table de marque de `tournoiView` dans son propre fichier. |
| Q2 | « Supprimer + bandeau Annuler » est réécrit ≈ 10 fois. Les dates courtes sont calculées à deux endroits. | Une fonction commune pour chacun. |
| Q3 | Deux systèmes d'onglets temporaires, trois systèmes d'accueil (voir O1). | Un seul socle (étapes 4 et 5 du plan). |
| Q4 | Le même composant `seg` sert d'**onglets** et de **choix**. La 2.7.2 les distingue par leur emplacement (fragile). | Deux composants nommés : `tabs()` et `choice()`. |
| Q5 | Tests rangés par version (`v11`, `v112`… `v271`) : difficile de retrouver ceux d'un outil. | Les ranger par thème (évaluation, synchro, tournoi…). Aucun test supprimé. |
| Q6 | `logic/actmodels.js` (modèles d'activité) n'a aucun test direct. | En ajouter. Et beaucoup pour F1. |
| Q7 | Commentaires périmés (voir R7). | Les mettre à jour. |

---

## 8. PROPOSITIONS D'ERGONOMIE (rien ne se fait sans votre accord)

Petites aides, pas de nouvel outil.

| # | Proposition | Ce que ça apporte | Effort | Risque |
|---|---|---|---|---|
| P1 | **Pastille de synchro toujours visible** dans la barre de chaque écran (point vert / orange / gris) | Savoir d'un coup d'œil si la tablette et le téléphone sont à jour (cause de l'AS en double). Déjà proposée en 5.2. | faible | faible |
| P2 | **Pastille flottante** aussi pour la table de marque, Mario Kart et Kabaddi | Revenir au match en un toucher depuis n'importe où. | faible | faible |
| P3 | **« Quoi de neuf »** : 3 lignes affichées une fois après une mise à jour | Vos collègues voient ce qui a changé. | faible | nul |
| P4 | **Premiers pas** : une page d'aide dans ☰ (la charte en mots simples, 8 lignes illustrées) | Prise en main par un collègue sans vous. Déjà dans « Pour la suite ». | moyen | nul |
| P5 | **Sélection de plusieurs élèves** dans Équipes (comme dans Montée et Terrains) | Déplacer 3 élèves d'un coup. Déjà en 5.2. | moyen | faible |
| P6 | **« Fin de séance » range aussi les outils du jour** (Tables, Terrains, Kivaou…) | Plus besoin de « Nouvelle séance » outil par outil. En attente depuis la 2.3. | moyen | moyen |
| P7 | **Appui long sur une carte** = son menu ⋮ | Plus rapide au doigt. | faible | faible |
| P8 | **Annuler une suppression** même pour une évaluation (bandeau 8 s, en plus de la confirmation) | Filet de sécurité. | faible | faible |
| P9 | **Taille du texte** accessible depuis ☰ (Normal / Grand) | Lire de loin selon la salle. | faible | nul |

---

## Choix à trancher avant le go (ma recommandation en premier)

1. **← depuis une carte** : vers l'accueil de l'outil, puis la classe *(recommandé)* ; ou directement vers la classe.
2. **Quitter un match en cours** (table de marque) : il continue avec une pastille *(recommandé)* ; ou il se met en pause comme aujourd'hui.
3. **Supprimer** : tout de suite + « Annuler » 8 s, avec une confirmation seulement pour les gros éléments *(recommandé)* ; ou une confirmation partout.
4. **Favori** : ♥ *(recommandé)* ; ou ☆ contour (l'étoile pleine restant « dépassé »).
5. **F2 (éléments supprimés qui réapparaissent)** : le corriger avec un petit champ en plus dans les données *(recommandé, compatible avec vos sauvegardes)* ; ou le laisser.
6. **Propositions P1 à P9** : dites lesquelles.

---

## Plan conseillé (phase 2, un thème = un commit, tests entre chaque)

| Étape | Contenu | Visible ? | Risque |
|---|---|---|---|
| 0 | Branche `harmonisation-2.8`. Captures « avant » (déjà faites). | non | nul |
| 1 | **Ménage** : R1 à R3, R7, Q7, message « Historique » faux, réglages de repli obsolètes. | à peine | faible |
| 2 | **Fiabilité** : F1 (fusion en profondeur), F3, F4, F5 (+ F2 si accepté), avec beaucoup de tests de synchro. | seulement en cas de problème | moyen (c'est la synchro) → tests d'abord |
| 3 | **Socle commun** : un seul accueil d'outil, un seul système d'onglets, composants `tabs()` / `choice()` (O1, Q3, Q4). | non (préparation) | moyen |
| 4 | **Charte de navigation** appliquée à tous les outils (N1 à N10, O2, O3). *Liste des changements visibles soumise avant.* | **oui** | moyen |
| 5 | **Symboles** (2.3). *Liste soumise avant.* | **oui** | faible |
| 6 | **Mots et messages** (O4, O5, O7, E7). *Liste soumise avant.* | **oui** | faible |
| 7 | **Lisibilité** : textes ≥ 13 px, zones ≥ 44 px, téléphone (E1 à E4). Captures avant / après. | **oui** | faible |
| 8 | **Feuille de style rangée** (R4, E6), identique au pixel près, vérifiée par comparaison. | non | moyen (régressions visuelles) → comparaison automatique |
| 9 | **Code** : lignes géantes, gros fichiers, tests par thème (Q1, Q2, Q5, Q6). | non | faible |
| 10 | Propositions P choisies. | oui | selon le choix |
| 11 | **Livraison 2.8** : version aux 3 endroits, README, FICHE-REPRISE, PASSATION (nouvelle charte), captures finales, résumé simple pour vous. Publication seulement sur votre feu vert. | — | — |
