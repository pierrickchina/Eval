# Audit de PEPS 2.9 : phase 1 de la conception 3.0 (11/12/2026)

**Rien n'a été modifié dans l'application.** Ce fichier est le seul ajout et n'est pas enregistré dans git.

Base : version 2.9 (commit `cc63b25`), identique dans `sw.js`, `main.js`, `settings.js` et `package.json`. 194 tests réussis, lint sans erreur.

## Ce qui a été fait
- **Captures** : 72 écrans en paysage (1280 × 800), portrait (800 × 1280) et téléphone (390 × 844), soit 219 images. Aucun écran ne déborde ni n'est rogné.
- **Mesures automatiques sur chaque écran** :
  - actions touchables (au total, et visibles sans défiler) ;
  - nombre d'entrées du menu ⋮ ;
  - petits boutons et textes de moins de 13 px ;
  - nombre de tailles de police et de couleurs de fond différentes.
- **Écran Évaluation ajouté à part** : il manquait dans le banc de captures. Classe de 28 élèves, grille Duathlon 4e.
- **Relecture du code** de chaque outil : charte, menus, suppressions, lien avec l'appel, symboles, synchro, migrations.

**Limites** :
- Les données sont de démonstration (24 élèves, 28 pour l'évaluation).
- Rien n'a été vérifié sur une vraie tablette ni avec un vrai compte Google.
- Les mesures servent à repérer les écrans chargés ; le jugement final se fait sur les captures.

Repères : 👁 = vous verrez la différence · 🔧 = invisible (solidité, rangement).

---

## En bref

1. **Les écrans que vous utilisez le plus sont bons.** Carnet, Oublis, Chrono, Interclasses et Tables sont lisibles, stables et cohérents. La charte 2.8 / 2.9 est bien appliquée.
2. **Les deux écrans de tous les cours sont à retravailler** : la **Séance du jour** (l'écran le plus chargé de ceux utilisés chaque jour) et l'**Évaluation** (trop de bandeaux en haut, seulement 11 élèves sur 28 visibles).
3. **L'évaluation ignore l'appel.** Huit outils tiennent compte des absents de la Séance du jour, l'Évaluation non : on refait l'appel dans la grille.
4. **Le chasuble** : cause trouvée (détail en T4). C'est en attente comme vous l'avez demandé.
5. **Le vrai chantier « professionnel » est visuel.** Jusqu'à 11 tailles de police et 27 couleurs de fond sur un même écran. Une charte graphique en variables est la condition pour un aspect pro.
6. **Fiabilité** : rien d'alarmant au quotidien, mais trois points sont à régler avant de donner PEPS aux collègues :
   - le vrai test Drive ;
   - le fichier de synchro qui grossit sans fin ;
   - aucune version « stable » vers laquelle revenir.

---

## 1. Complexité de chaque écran

« Actions » = boutons, champs et cases touchables à l'écran (sans défiler, en paysage). « ⋮ » = entrées cachées dans le menu.

### 1.1 Les écrans que vous utilisez

| Écran | Actions | ⋮ | Verdict |
|---|---|---|---|
| Accueil › Classes | 10 | — | ✅ Simple. « Local uniquement » et « Sauvegarder, jamais sauvegardé » se côtoient : deux messages sur l'état de vos données au lieu d'un. |
| Accueil › Outils | 38 | — | ⚠ 13 tuiles et 13 cœurs. Tous les outils « spécifiques » s'affichent, même ceux d'activités que vous n'enseignez pas cette période. **Acrosport, que vous enseignez en ce moment, n'a aucun outil.** |
| Carnet de bord | 26 | 2 | ✅ Clair. L'activité dépliée a 4 boutons dans son bandeau (Nouvelle évaluation, Séquence, +, ⋮) : c'est la limite. |
| **Séance du jour** | **49** | 1 | ⚠⚠ L'écran le plus chargé de ceux de tous les cours. L'appel occupe tout le haut. En paysage, **Outils de la séance et Dernières équipes passent sous la barre du bas** : on ne les voit qu'en faisant défiler. 17 petits boutons, 6 textes de moins de 13 px. |
| **Évaluation** | ≈ 40 (compté sur capture) | non mesuré | ⚠⚠ Trois rangées avant le premier élève (onglets de la classe, Saisie / Auto-évaluation, en-tête du tableau) : **11 élèves visibles sur 28** en paysage. Un ⋮ par élève. Aucune aide visible pour savoir qu'on touche une case. |
| Oublis | 58 | 1 | ✅ Beaucoup d'actions, mais toutes identiques (− / +) : se comprend en une seconde. |
| Interclasses › Table de marque | 30 | 6 | ✅ Très lisible de loin. Seul défaut : les chasubles (T4). |
| Chronomètre | 14 | 2 | ✅ Exemplaire. |
| Tables › séance | 23 | 8 | ✅ Bon. « Terminé » au lieu de « Terminer » (le mot de la charte). |
| Kivaou | 13 | 4 | ⚠ **Deux boutons « Nouveau groupe »** (barre et milieu), contraire à la charte. Trois sortes d'onglets sur la même ligne (Accueil, date, Course / Bilan) avec trois apparences différentes. |

### 1.2 Les autres écrans, du plus chargé au moins chargé

| Écran | Actions | Verdict |
|---|---|---|
| Fiche d'une classe | 248 | Normal pour un écran de préparation (un champ par élève). Hors cours. |
| Stratégie › Données | 156 | ⚠ Un tableau de sélecteurs. Utilisable une fois, lourd à remplir élève par élève. |
| Défi de classe (en jeu) | 50 | ⚠ Dense, 25 couleurs de fond. |
| Circuit › Coaching (À remplir) | 47 | Voulu : copie fidèle de votre fiche. |
| Séquence | 47 | Hors cours ; acceptable. |
| Réglages | 37 | ⚠ 31 petits boutons. |
| Circuit (chrono et exercices) | 32 à 40 | 5 onglets et 25 petits boutons. |
| Tournoi (jeu), Montée, Terrains, VMA, Rings, Raquettes | 22 à 37 | Corrects. |
| Accueils d'outils (cartes) | 6 à 11 | ✅ Tous identiques depuis la 2.8. |

**Conclusion de l'audit de complexité** : PEPS n'est pas surchargé partout. La complexité se concentre sur **deux écrans de tous les jours** (Séance du jour, Évaluation) et sur l'**accueil Outils**. Les simplifier aura plus d'effet que n'importe quel nouvel outil.

---

## 2. Écarts transversaux

| # | Où | Constat | Piste | |
|---|---|---|---|---|
| T1 | Kivaou, VMA, Interclasses | Onglets d'outil, onglets de carte et onglets internes sur la même ligne, en trois styles différents. | Un seul style d'onglet, ou bien les onglets internes sur une 2e ligne. | 👁 |
| T2 | Kivaou | Deux boutons « Nouveau groupe ». | Un seul, selon la charte. | 👁 |
| T3 | Mots | « Terminé » (Tables) et « Terminer » (ailleurs). | Un seul mot. | 👁 |
| T4 | **Chasubles** | L'icône Équipes peint toujours en **orange** le chasuble de devant (`dom.js:116`). Les tournois réutilisent cette icône pour montrer la couleur d'une équipe (`tournoiView.js:79`) : seul le 2e chasuble prend la couleur de l'équipe. D'où « orange + vert » pour l'équipe verte. | Une icône d'équipe à **un seul** chasuble, entièrement à la couleur de l'équipe ; l'icône de l'outil en 2 couleurs. **En attente, à faire en premier après votre GO.** | 👁 |
| T5 | Apparence | Jusqu'à **11 tailles de police** (Interclasses) et **27 couleurs de fond** sur un même écran ; ≈ 600 couleurs écrites en dur dans la feuille de style. | Une charte graphique en variables : quelques tailles, une palette, des espacements fixes. **Vos couleurs et symboles restent les mêmes.** | 👁 🔧 |
| T6 | **Appel ↔ Évaluation** | Tables, Équipes, Kivaou, VMA, Montée, Kabaddi, Arbitre et Terrains tiennent compte des absents et inaptes du jour. **L'Évaluation, non** : son statut Présent / Absent / Dispensé est saisi à part. | Proposer l'appel du jour dans l'évaluation (modifiable). **Question 1.** | 👁 |
| T7 | Appel | Un absent est **barré** : ça ressemble à « supprimé ». Revenir d'« absent » à « présent » demande 2 touchers (le cycle passe par « inapte »). | Pas de barré ; à discuter avec la refonte de la Séance du jour. | 👁 |
| T8 | Zones à toucher | Beaucoup de boutons font moins de 40 px de dessin. La zone invisible de 44 px ajoutée en 2.8 les rattrape en partie. | À vérifier au doigt sur la tablette, pas seulement par mesure. | 👁 |
| T9 | Banc de captures | Ne contient ni l'Évaluation, ni une Séance du jour avec des outils ajoutés. | Les ajouter : ce sont vos écrans principaux. | 🔧 |

---

## 3. Fiabilité et code

| # | Gravité | Constat | Piste | |
|---|---|---|---|---|
| F1 | **Haute avant diffusion** | Google Drive (perso et espace commun de l'équipe) **n'a jamais fonctionné avec un vrai compte**. Tout est testé avec un Drive simulé. | Une séance de test guidée avec vous : 2 appareils, 2 comptes, coupure du réseau. | — |
| F2 | Moyenne | Le fichier de synchro est renvoyé **en entier** à chaque synchro, et les éléments supprimés n'en sortent jamais (relevé en 2.8 sous le nom F6, toujours là). Il grossira chaque année. | Mesurer sa taille, puis purger les suppressions anciennes, une fois tous les appareils synchronisés. | 🔧 |
| F3 | Moyenne | Le numéro de format des données vaut toujours **1** (`schema.js`). Les conversions d'anciennes données sont éparpillées (`repo.js`, `model.js`). La 3.0 changera sans doute des formats. | Des migrations numérotées et testées, avec une copie de sécurité avant chacune. | 🔧 |
| F4 | Moyenne | Une seule adresse publiée : une version ratée arrive chez tout le monde, et seul le code précédent sur `main` permet de revenir en arrière. Les données, elles, ont leurs copies de sécurité (3 + 3). | Une adresse « essai » pour vous et une adresse « stable » pour les collègues. | 🔧 |
| F5 | Basse | 731 lignes de code de plus de 200 caractères, 3 fichiers de plus de 600 lignes, tests rangés par version, du code inutile encore présent (`LIBRARY_SUMMARY`). | Rangement progressif, sans effet visible. | 🔧 |
| ✅ | — | Enregistrement forcé quand l'appli passe en arrière-plan ; stockage protégé demandé ; alerte si un enregistrement rate ; filet d'erreurs ; copies de sécurité avant mise à jour et avant fusion ; mise à jour jamais imposée en pleine séance. | À garder. | — |

---

## 4. Documents à corriger (à la livraison)

1. En-têtes de PASSATION et FICHE-REPRISE (« 2.8 », « état 2.4 ») → 2.9 puis 3.0.
2. README § 2 : la fenêtre « Conflit » n'existe plus depuis la 2.5.
3. Nombre de tests et liste des parcours (README, FICHE).
4. **Barème** (votre décision du 11/12) : « total libre, note ramenée sur 20 » partout. README décision 1 dit encore « somme = 20 ».
5. AUDIT-2.8 : la mention « pas enregistré dans le dépôt » est fausse.

---

## 5. Bilan en cinq colonnes

**1. Ce qui fonctionne bien**
- Navigation unique (← remonte d'un niveau).
- Accueils d'outils identiques.
- Hors connexion complet.
- Fusion des données entre appareils.
- Table de marque lisible de loin.
- Chrono, Oublis, Carnet.

**2. À conserver**
- La technique sans build.
- Vos symboles ✕ ≈ ✓ ★ et vos couleurs.
- Les cartes pastel.
- Le menu ⋮ toujours dans le même ordre.
- La suppression avec « Annuler ».
- Les copies de sécurité.
- Le principe « un écran = une page ».

**3. À améliorer**
- Séance du jour et Évaluation : place, hiérarchie, appel.
- Accueil Outils.
- Onglets et mots (T1 à T3).
- Chasubles (T4).

**4. Ce qui présente un risque**
- Drive jamais testé en vrai (F1).
- Fichier de synchro qui grossit (F2).
- Formats de données sans numéro de version (F3).
- Pas de version stable de repli (F4).

**5. Ce qui pourrait être repensé**
- La charte graphique, en variables (T5).
- L'accueil Outils : ne montrer que les outils des activités de la période.
- Le lien Séance du jour → Évaluation → Notes, pensé comme **un seul parcours** et non trois écrans.

---

## 6. Questions pour vous

1. **Appel et évaluation** : un élève absent à l'appel du jour doit-il être **automatiquement absent** dans l'évaluation faite ce jour-là, en restant modifiable ? *(Ma recommandation : oui.)*
2. **Séance du jour** : dans l'ordre, qu'y touchez-vous vraiment pendant un cours (appel, fiche, tirage, chrono, outils, équipes, brouillon) ? Et qu'est-ce qui ne vous sert jamais ?
3. **Acrosport** : vous l'enseignez sans outil. Qu'avez-vous utilisé à la place (papier, Évaluation seule, Équipes en « troupes ») ?

## 7. Suite

- **Phase 2 : benchmark**, sourcé, ciblé sur ce que l'audit a fait ressortir. Saisie rapide d'une évaluation, appel, écran de séance, charte graphique, partage dans une équipe.
- **Puis phase 3** : maquettes de la Séance du jour et de l'Évaluation.
