# PEPS 3.0 · Phase 2 : benchmark et inspirations (11/12/2026)

**Rien n'a été modifié dans l'application.** Ce fichier n'est pas enregistré dans git.
Il fait suite à `AUDIT-2.9.md` et à vos réponses du 11/12 :
- l'absent du jour est **signalé** dans l'évaluation, pas marqué absent ;
- idée de lignes alternées dans la grille ;
- en cours, vous touchez surtout l'appel et les outils, et vous aimez le tirage au sort et le chrono.

**Méthode.** Recherche sur le web, sources en bas de chaque fiche. Beaucoup de sources sont **les pages des éditeurs eux-mêmes** : ce sont leurs promesses, pas des tests indépendants. Je ne les ai pas essayées.

**Filtres appliqués à chaque idée** :
1. Est-ce que PEPS le fait déjà ? (vérifié dans le code)
2. Est-ce que ça marche **sans réseau, au doigt, en cours** ?
3. Est-ce que vous l'avez déjà refusé ? (projection, appréciations générées, séance automatique, copie entre classes… : écartés)

---

## Ce que la recherche apprend d'abord : la place de PEPS

- **Les applis d'EPS existantes sont éclatées** : une pour évaluer, une pour observer, une pour chronométrer. Exemples : EvalEPS (Android, présentée par l'académie de Lyon), ObservEPS, AnalyseEPS, EPS Point Direct. Les tutoriels académiques renvoient souvent vers **iDoceo**, un carnet généraliste sur iPad.
- **Les applis de sport** (Spond, TeamSnap, Tournify) ont besoin du réseau et visent des clubs, pas une classe de 28 élèves.
- **PEPS est donc à part** : tout-en-un, hors connexion, pensé pour l'EPS. **C'est sa force, à ne pas diluer.** La 3.0 doit mieux relier ses morceaux, pas en ajouter.

---

## A. Enseignement

### A1. iDoceo : l'appel est dans le carnet de notes
- **Domaine** : carnet de l'enseignant sur iPad ; achat unique, fonctionne sans internet.
- **Principe** : l'appel se fait depuis le carnet de notes ou le plan de classe, au même endroit que l'évaluation. Une seule appli pour l'appel, les notes, le plan et la préparation.
- **Pourquoi ça marche** : l'enseignant ne recopie jamais une information d'un écran à l'autre.
- **PEPS aujourd'hui** : l'appel (Séance du jour) est lu par 8 outils, mais **pas par l'Évaluation**.
- **Adaptation** (votre décision) : dans la grille, l'élève absent ou inapte du jour est **grisé avec une petite pastille « absent aujourd'hui »**, jusqu'au soir. La saisie reste possible. Rien n'est écrit dans l'évaluation.
- Sources : [App Store iDoceo](https://apps.apple.com/us/app/idoceo-planner-and-gradebook/id477120941), [idoceo.net](https://idoceo.net/), [tutoriel académie de Nice](https://www.pedagogie.ac-nice.fr/eps/wp-content/uploads/sites/20/2021/01/Tutoriel-IDOCEO-bis-floute.pdf)

### A2. Additio : relier chaque critère à une compétence, et faire des bilans par compétence
- **Domaine** : carnet de l'enseignant, évaluation par compétences (Espagne surtout).
- **Principe** : chaque ligne d'une grille est reliée à une compétence. On obtient des rapports sur le niveau atteint par compétence ; l'auto-évaluation passe par la même grille.
- **PEPS aujourd'hui** :
  - grilles par compétence, 4 niveaux et auto-évaluation : **déjà là** ;
  - résumé de l'année par élève : déjà là ;
  - **une vue « par compétence » pour toute la classe** (qui maîtrise « Coach » ? où la classe bloque-t-elle ?) : je ne l'ai pas trouvée. À confirmer en phase 4.
- **Adaptation** : dans l'onglet Résultats, une vue simple « compétence × élèves » avec vos 4 symboles ✕ ≈ ✓ ★. Utile pour choisir les groupes de besoin de la séance suivante.
- Sources : [Additio, rubriques](https://additioapp.com/en/rubrics), [Additio, compétences](https://additioapp.com/en/competency-assessment/)

### A3. ClassDojo Toolkit : le tirage et le minuteur en un toucher, partout
- **Domaine** : gestion de classe (primaire surtout).
- **Principe** : « Random » choisit un élève d'un toucher ; le minuteur s'ouvre depuis le haut de l'écran principal. Ces deux outils sont toujours à portée.
- **PEPS aujourd'hui** : tirage et chrono sont dans la barre du bas de la Séance du jour. **Ils disparaissent dès qu'on ouvre un outil**, alors que vous faites des allers-retours entre outils.
- **Adaptation** : quand un outil est ouvert depuis la Séance du jour, garder une **petite barre du cours** (appel, tirage, chrono, retour à la séance). Le chrono lancé y reste visible, c'est la pastille actuelle.
- Sources : [ClassDojo Toolkit, aide](https://help.classdojo.com/hc/en-us/articles/115003740283-What-is-Toolkit), [THE Journal, 2017](https://thejournal.com/articles/2017/07/27/classdojo-releases-free-classroom-toolkit-on-app.aspx)

### A4. Les applis EPS académiques : l'observation pendant la leçon
- **Domaine** : EPS, tablettes en cours.
- **Principe** :
  - ObservEPS crée une fiche d'observation pendant la leçon ;
  - AnalyseEPS propose une observation en temps réel et des statistiques par élève ;
  - EvalEPS sauvegarde en fichiers CSV lisibles.
- **PEPS aujourd'hui** : les brouillons ✕ ≈ ✓ ★ et le bouton « Proposer » font déjà de l'observation. Mais seulement **dans l'écran Évaluation**.
- **Adaptation** : voir B4 (observer depuis un outil).
- Sources : [académie de Lyon, EvalEPS](https://eps.enseigne.ac-lyon.fr/spip/IMG/article_PDF/Android-Evaluer-par-competences-en-EPS-par-Alain-Foltzer_a1615.pdf), [ObservEPS](https://apps.apple.com/qa/app/observeps/id1167968357), [AnalyseEPS](https://apps.apple.com/fr/app/analyseps/id6746631531), [EPS Point Direct](https://apps.apple.com/us/app/id6743368435), [académie de Grenoble, numérique en EPS](https://dane.web.ac-grenoble.fr/sites/default/files/Media/document/infographie_numerique_en_eps.pdf)

---

## B. Sport et coaching

### B1. TeamSnap : composer à partir des présents
- **Principe** : l'entraîneur construit sa composition à partir des joueurs qui ont répondu « présent ».
- **PEPS aujourd'hui** : **déjà là**. Les outils partent des présents de l'appel, et la 2.9 a ajouté « Refaire avec les présents ».
- **Leçon** : c'est le bon modèle. **L'appel est le point de départ de tout le cours.** Il faut le rendre encore plus central (voir la synthèse).
- Source : [TeamSnap, compositions](https://www.teamsnap.com/teams/features/lineups)

### B2. Spond : la présence liée à l'événement, avec un bilan de saison
- **Principe** : la présence est attachée à chaque entraînement ou match ; statistiques de présence ; export par événement, saison ou année.
- **PEPS aujourd'hui** :
  - AS : appels, inscrits avec présence, et Google Sheet « PEPS Appels AS » : **déjà là** ;
  - classes : le taux de présence est enregistré à « Fin de séance ».
- **Adaptation possible (petite)** : à l'AS, une colonne « présence sur la saison » dans les inscrits pour choisir qui convoquer en compétition. À vérifier : c'est peut-être déjà affiché.
- Sources : [Spond, suivi des présences](https://www.spond.com/en-us/news-and-blog/attendance-tracking-on-spond/), [App Store Spond](https://apps.apple.com/app/spond/id755596884)

### B3. Tournify : les équipes s'arbitrent entre elles, et tout le monde voit le même tableau
- **Principe** :
  - un réglage « les équipes arbitrent » ;
  - l'arbitre saisit le score depuis n'importe quel appareil ;
  - un diaporama sur grand écran affiche matchs et classements.
- **PEPS aujourd'hui** : arbitrage par une équipe, rotation équilibrée, table de marque : **déjà là, et au niveau**. Le grand écran correspond à la « projection », que **vous avez refusée** : écarté.
- **Leçon** : la lisibilité de l'arbitre compte beaucoup chez eux aussi. Votre remarque sur les chasubles va dans ce sens : **une seule couleur, celle de l'équipe qui arbitre.**
- **Idée lointaine** (priorité 3, demande du réseau) : une table de marque tenue par un élève sur un 2e appareil. Peu réaliste dans un gymnase sans réseau.
- Sources : [Tournify, arbitres](https://tournifyapp.com/en/features/referee-management), [Tournify, scores](https://tournifyapp.com/en/features/scorekeeping)

### B4. Hudl Coach Tagging : noter un fait de jeu en direct, d'un toucher, même hors ligne
- **Domaine** : analyse vidéo du sport de haut niveau.
- **Principe** : sur le banc, l'entraîneur touche la tablette pour marquer un fait de jeu. Les marques faites sans réseau se synchronisent ensuite toutes seules.
- **Pourquoi c'est intéressant** : c'est exactement votre situation. **Vous observez pendant un match, pas devant une grille.**
- **Adaptation** (idée nouvelle, priorité 2 ou 3) : dans Tournoi, Interclasses ou Équipes, un **appui long sur un prénom** ouvre une petite bulle avec les critères de l'évaluation en cours (✕ ≈ ✓ ★). Le toucher ajoute un **brouillon** dans la grille, que « Proposer » transforme ensuite en niveau. On évalue sans quitter le match.
- Source : [Hudl, Coach Tagging](https://www.hudl.com/blog/new-coach-tagging-feature-enhances-hudl-replay)

---

## C. Logiciels professionnels

### C1. Notion : « dupliquer comme modèle » pour partager une structure, sans le contenu
- **Principe** : une page publiée avec l'option « autoriser la duplication comme modèle » ; un collègue la copie dans son espace.
- **PEPS aujourd'hui** : modèles d'activité (Réglages › Modèles), préréglages de l'équipe, espace commun de l'équipe (AS, raquettes). Le **« pack d'activité »** est en attente de discussion depuis la 2.4.
- **Adaptation** : une **bibliothèque de l'équipe** dans l'espace commun. Un collègue publie « Handball 4e » (grille, rôles, préréglages d'outils, fiches de séance), **sans aucun élève** ; les autres l'ajoutent d'un toucher.
- **Bonus pour plus tard** : c'est la base des « deux versions » (votre collège / les autres), car le contenu propre au collège devient une bibliothèque séparée du code.
- Source : [Notion, guide des modèles](https://www.notion.com/help/guides/the-ultimate-guide-to-notion-templates)

### C2. « Local-first » (Ink & Switch, 2019) : une grille de qualité pour les applis hors connexion
- **Principe** : 7 idéaux pour une appli qui garde les données chez l'utilisateur. Rapide (pas d'attente), plusieurs appareils, hors connexion, collaboration, **longévité**, vie privée, l'utilisateur maître de ses données.
- **PEPS aujourd'hui** : coche déjà rapide, hors connexion, plusieurs appareils, vie privée et maîtrise (Drive personnel, `drive.file`).
- **Les manques**, au regard de cette grille :
  - **longévité** : formats de données sans numéro de version (AUDIT F3), fichier qui grossit (F2) ;
  - **collaboration** : jamais testée avec de vrais comptes (F1).
- Sources : [Ink & Switch, Local-first software](https://www.inkandswitch.com/local-first/), [résumé critique, PowerSync](https://powersync.com/blog/local-first-software-origins-and-evolution)

### C3. Les « design tokens » : une charte graphique écrite en variables
- **Principe** : couleurs, espacements et tailles de texte décrits une fois, puis réutilisés partout. Un format commun est stable depuis octobre 2025 (groupe communautaire du W3C, **pas une norme officielle**).
- **PEPS aujourd'hui** : ≈ 600 couleurs écrites en dur, jusqu'à 11 tailles de texte sur un écran (AUDIT T5).
- **Adaptation** : pas besoin de leur format ni d'un outil. De simples variables CSS bien nommées suffisent : 5 tailles de texte, une palette (vos couleurs), 4 espacements, 3 arrondis. **C'est la base technique de l'aspect « pro ».**
- Sources : [W3C Design Tokens CG, version stable](https://w3.org/community/design-tokens/2025/10/28/design-tokens-specification-reaches-first-stable-version/), [designtokens.org](https://designtokens.org/)

---

## D. Principes d'ergonomie

### D1. Lignes alternées dans un grand tableau (votre idée)
- **Ce que dit la recherche** : l'étude de Jessica Enders (2008, A List Apart) ne trouve pas de gain systématique. Une 2e étude améliore la précision sur 3 questions sur 8. Les lignes alternées **ne nuisent jamais** ; 46 % des participants les préfèrent, 33 % n'ont pas de préférence.
- **Recommandation** : oui, c'est peu coûteux. Le plus efficace pour vous sera la combinaison de trois repères :
  1. lignes alternées très légères ;
  2. **la ligne de l'élève touché surlignée** jusqu'au toucher suivant ;
  3. la colonne des prénoms qui reste fixe quand on fait défiler.
- Sources : [Enders, étude 1](https://alistapart.com/article/zebrastripingdoesithelp/), [Enders, étude 2](https://alistapart.com/article/zebrastripingmoredataforthecase/)

### D2. Taille des zones à toucher
- **Repères** :
  - Material Design (Android) : 48 dp ;
  - Apple : 44 pt ;
  - WCAG : 24 px au niveau AA (2.5.8), 44 px au niveau AAA (2.5.5).
- **PEPS aujourd'hui** : vise 44 px (charte 2.8), c'est bien.
- **Adaptation** : passer les **gestes de cours** (appel, +1, niveaux d'évaluation, oublis) à **48 px**, au standard de votre tablette Android. On touche vite, debout, parfois les mains moites. Le reste reste à 44 px.
- Sources : [Google, taille des zones tactiles](https://support.google.com/accessibility/android/answer/7101858?hl=en), [Smashing Magazine, WCAG](https://smashingmagazine.com/2024/07/getting-bottom-minimum-wcag-conformant-interactive-element-size/)

### D3. « Annuler » plutôt que « Êtes-vous sûr ? »
- **Principe** : contrôle et liberté de l'utilisateur (Nielsen). On laisse faire, puis on permet d'annuler ; on ne garde la confirmation que pour l'irréversible.
- **PEPS aujourd'hui** : **déjà appliqué** depuis la 2.8 (Annuler 8 s). À garder et à étendre à toute nouvelle action.
- Sources : [NN/g, contrôle et liberté](https://www.nngroup.com/articles/user-control-and-freedom/), [A List Apart, « Never use a warning when you mean undo »](https://alistapart.com/article/neveruseawarning)

### D4. « Une chose par page » (services publics britanniques, GOV.UK)
- **Principe** : chaque écran a **une seule tâche principale** ; le reste se dévoile au besoin. C'est moins déroutant et réduit la charge mentale.
- **PEPS aujourd'hui** : la règle « un écran = une page » concerne la **taille** de l'écran. Celle-ci concerne son **contenu**.
- **Adaptation** à la Séance du jour : la tâche principale change selon le moment du cours.
  - En début de cours : l'appel en grand.
  - Une fois l'appel fait : il se replie en une ligne (« 23 présents · 1 absent ») et **les outils de la séance passent en haut**.
  - Le brouillon, qui ne vous sert pas, passe dans le menu.
- Sources : [GOV.UK, One thing per page](https://designnotes.blog.gov.uk/2015/07/03/one-thing-per-page/), [GOV.UK Design System](https://design-system.service.gov.uk/patterns/question-pages)

---

## E. RGPD : ce que dit la CNIL (avant de passer aux collègues)

- **Ce qui est sûr (CNIL)** :
  - le **responsable de traitement** fixe la base légale ;
  - il informe élèves, familles et personnels ;
  - il fait une **analyse d'impact (AIPD)** quand elle est nécessaire (les mineurs sont des personnes vulnérables) ;
  - il associe le **DPO** ;
  - il ne choisit que des sous-traitants offrant des garanties suffisantes.
- **Ce qui reste à vérifier** : un document de l'académie de Normandie indique que, dans le second degré, **le chef d'établissement est responsable des traitements de l'établissement**. C'est une source académique, pas un texte de la CNIL.
- **Points sensibles pour PEPS** :
  - des données d'élèves dans le Drive **personnel** de chaque enseignant ;
  - un espace commun partagé.
  - Atouts : prénom + initiale seulement, autorisation `drive.file`, page de confidentialité existante.
- **Je ne dis pas que PEPS est conforme.** Avant de le proposer à l'équipe, je recommande un échange avec votre chef d'établissement et le DPO académique. Je peux préparer **une fiche d'une page** qui décrit ce que PEPS stocke, où, et qui y a accès.
- Sources : [CNIL, outils collaboratifs (1er et 2nd degrés)](https://cnil.fr/fr/enseignement-premier-second-degres-bonnes-pratiques-outils-collaboratifs), [CNIL, établissements scolaires](https://www.cnil.fr/fr/education/etablissements-scolaires-et-periscolaires), [CNIL, enseignants](https://www.cnil.fr/fr/education-pro/enseignants-et-formateurs), [académie de Normandie](https://drane.ac-normandie.fr/IMG/pdf/rgpdeplea4_alternatives.pdf)

---

## Synthèse : 8 idées à retenir pour la 3.0

| # | Idée | Inspirée de | Priorité proposée | Effort |
|---|---|---|---|---|
| 1 | **L'appel au centre** : l'absent du jour visible (grisé) dans l'Évaluation et dans tous les outils | iDoceo, TeamSnap | 1 | faible |
| 2 | **Grille d'évaluation lisible** : lignes alternées, ligne touchée surlignée, prénoms fixes, moins de bandeaux en haut | Enders, AUDIT | 1 | faible à moyen |
| 3 | **Séance du jour « une chose à la fois »** : l'appel puis les outils en haut, brouillon rangé | GOV.UK | 1 | moyen |
| 4 | **Barre du cours** (appel, tirage, chrono, retour) qui suit dans les outils ouverts depuis la séance | ClassDojo | 2 | moyen |
| 5 | **Charte graphique en variables** (tailles, palette, espacements), vos couleurs et symboles inchangés | design tokens | 1 | moyen (beaucoup de vérifications visuelles) |
| 6 | **Observer depuis un outil** : appui long sur un prénom pendant un match = brouillon dans l'évaluation | Hudl, ObservEPS | 2 | moyen à élevé |
| 7 | **Bibliothèque de l'équipe** : partager une activité toute prête (grilles, rôles, préréglages, fiches), sans élèves | Notion | 2 | moyen |
| 8 | **Vue par compétence** pour la classe (qui bloque où) | Additio | 2 ou 3 | moyen |

**En parallèle, la fiabilité avant diffusion** (inspirée de la grille « local-first ») :
- test Drive réel ;
- formats de données numérotés ;
- fichier de synchro allégé ;
- une version stable de repli ;
- la fiche RGPD.

**Et en tout premier**, comme vous l'avez demandé : **l'icône et les chasubles** (une couleur d'équipe, un seul chasuble).

## Suite proposée : phase 3, des maquettes avant de coder
1. Séance du jour (appel puis outils, barre du cours).
2. Grille d'évaluation (absent du jour, lignes, bandeaux).
3. Une proposition de charte graphique (avant / après sur 3 écrans).
