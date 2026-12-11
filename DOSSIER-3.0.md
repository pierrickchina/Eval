# PEPS 3.0 · Dossier de conception (11/12/2026)

Synthèse des phases 1 à 7.

| Phase | Document |
|---|---|
| Audit | `AUDIT-2.9.md` |
| Benchmark | `BENCHMARK-3.0.md` |
| Maquettes | `maquettes-3.0/` |
| Propositions détaillées | `PROPOSITIONS-3.0.md` |

**Rien n'est codé.** Ces fichiers ne sont pas enregistrés dans git.

---

## 1. Diagnostic de PEPS 2.9

- **Les fondations sont solides** : hors connexion complet, fusion des données entre appareils, chartes de navigation appliquées, 194 tests réussis, aucun écran qui déborde.
- **Les défauts ne sont pas techniques** :
  - les deux écrans de chaque cours (Séance du jour, Évaluation) sont trop chargés ;
  - l'appel n'est pas relié à tous les outils ;
  - l'apparence est inégale (jusqu'à 11 tailles de texte et 27 couleurs de fond sur un même écran).
- **Les risques sont ceux d'une appli qu'on va confier à d'autres** :
  - pas de version d'essai séparée ;
  - formats de données sans numéro de version ;
  - une synchro dont on ne voit pas quand elle s'arrête.

## 2. Points forts à conserver

- La technique : sans build, sans serveur, publiée par GitHub Pages.
- Les logos (application, AS, classes), vos 4 niveaux ✕ ≈ ✓ ★, les pastels.
- La navigation unique (← remonte d'un niveau), les accueils d'outils identiques, le menu ⋮ toujours dans le même ordre.
- « Annuler » plutôt que « Êtes-vous sûr ? ».
- Les copies de sécurité avant mise à jour et avant fusion.
- Chacun son compte Google ; l'espace commun limité à l'AS et aux raquettes.

## 3. Problèmes identifiés

Détail dans `AUDIT-2.9.md` § 1 à 3.
- La Séance du jour et l'Évaluation sont trop chargées (5 élèves visibles quand on saisit).
- L'évaluation et six outils ignorent l'appel.
- Les chasubles sont incompréhensibles dans les tournois.
- Il reste des écarts à la charte : Kivaou, onglets, mots.
- Pas de traitement des homonymes ni des changements de classe.
- Fiabilité : synchro silencieuse quand elle s'arrête, formats non numérotés, pas de version d'essai, fichier de synchro qui grossit.

## 4. Benchmark en bref

Détail et sources dans `BENCHMARK-3.0.md`.
- PEPS est rare : tout-en-un, hors connexion, pensé pour l'EPS.
- Leçons retenues :
  - l'appel au cœur de tout (iDoceo, TeamSnap) ;
  - une seule tâche principale par écran (GOV.UK) ;
  - une charte écrite en variables ;
  - lignes alternées et ligne en cours ;
  - partager un modèle sans les données (Notion).

## 5 et 6. Interface et navigation

Validées sur maquettes.
- **Charte** : les 4 couleurs du logo (ciel, sable, terre claire, terre cuite), 5 tailles de texte, 4 espacements, 3 arrondis, un seul style d'onglets, 48 px pour les gestes de cours.
- **Symboles** : ils peuvent évoluer. Les logos ne bougent pas.
- **Séance du jour** :
  - au début, l'appel en grand ;
  - il se replie avec ou sans validation ;
  - ensuite, les outils en haut, la fiche de séance à droite, le tirage et le chrono en bas ;
  - le brouillon passe dans ⋮.
- **Évaluation** :
  - une seule rangée d'onglets, lignes alternées, ligne en cours surlignée ;
  - « ABS » et « inap » pour les absents et inaptes du jour ;
  - un panneau de saisie compact (9 élèves visibles au lieu de 5).
- **Navigation** : elle ne change pas. C'est voulu : la charte 2.8 fonctionne.

## 7 et 8. Fonctions et nouveautés

Voir `PROPOSITIONS-3.0.md`.
- **P1** :
  - O1 chasubles ;
  - O2 appel dans tous les outils ;
  - O3 écarts à la charte ;
  - E1 absents dans la grille ;
  - E2 grille plus lisible ;
  - E3 barème affiché ;
  - P1 Séance du jour.
- **P2** :
  - E4 vue par compétence (sobre, dans Résultats) ;
  - C1 homonymes ;
  - C2 changer de classe ;
  - C3 élève arrivé en cours d'année ;
  - O4 Fin de séance qui range les outils ;
  - O5 sélection multiple dans Équipes ;
  - **N1 fiche élève complète** ;
  - **N2 journal de séance, version simple** : à « Fin de séance », une ligne ajoutée d'office au journal (« Outils : Tables, Équipes »). Rien d'autre.
- **P2, équipe** : T2 bibliothèque de l'équipe.
- **P3** : comparaison d'évaluations, deux versions (collège / autres), deux tablettes sur un interclasse, etc.

## 9 et 10. Technique et sécurité

| | Proposition | Ce que ça change pour vous |
|---|---|---|
| S3 | Formats de données numérotés, migrations testées sur d'anciennes sauvegardes | rien de visible ; une mise à jour ne peut plus abîmer vos données sans être détectée |
| S5 | **Version d'essai séparée** (sa propre zone de données sur la tablette, pas de synchro Drive, bannière « Essai ») | vous essayez chaque nouveauté avant qu'elle n'arrive chez vous et chez les collègues |
| S2 | Alerte « pas synchronisé depuis 7 jours » | vous savez si la sauvegarde Drive s'est arrêtée |
| S1 | Vérification Drive ciblée : deux appareils modifiés hors connexion, un collègue qui rejoint l'espace commun | 20 minutes avec vous ; ça a marché jusqu'ici, on vérifie seulement les cas à risque |
| S4 | Fichier de synchro allégé | synchro plus rapide dans quelques années |
| S7 | Fiche RGPD d'une page | à montrer au chef d'établissement et au DPO avant de diffuser |
| S8 | Tests : migrations, deux appareils, mise à jour de version, captures de la Séance du jour et de l'Évaluation | moins de régressions |

PAP / PAI / PPS : gardés tels quels (votre décision). La fiche RGPD les mentionnera.

## 11. Risques et difficultés

- **La charte touche tous les écrans.** C'est le plus gros chantier, avec un risque de petits décalages. **Parade** : captures avant / après de tous les écrans, comparées automatiquement.
- **Séance du jour et Évaluation** sont vos écrans de tous les jours. **Parade** : passer par la version d'essai, puis en classe, avant la publication pour tous.
- **Changer de classe (C2) et la bibliothèque de l'équipe (T2)** touchent la synchro. **Parade** : des tests de fusion d'abord.
- **Le volume** : la 3.0 est grosse. **Parade** : la livrer par lots, chacun utilisable et publiable seul.

## 12. Feuille de route

Une étape = un commit, testé. **Rien n'est publié sans votre accord.**

| Lot | Contenu | Visible ? | Publication |
|---|---|---|---|
| 0 | **Chasubles** et icône Équipes (O1) | oui | tout de suite, en 2.9.1 |
| 1 | **Fondations invisibles** : formats numérotés et migrations (S3), version d'essai (S5), alerte de synchro (S2), banc de captures complété (S8) | presque pas | 2.9.2 |
| 2 | **Charte graphique** sur tous les écrans | oui, partout | en essai |
| 3 | **Séance du jour** en deux temps et **appel dans tous les outils** (P1, O2) | oui | en essai |
| 4 | **Évaluation** : grille, ABS / inap, barème affiché (E1 à E3) | oui | en essai |
| 5 | **Écarts à la charte** (O3), **Fin de séance** qui range les outils et ajoute la ligne de journal (O4, N2 simple), sélection multiple (O5) | oui | en essai |
| 6 | **Classes** : homonymes, changer de classe, élève arrivé (C1 à C3) | oui | en essai |
| 7 | **Fiche élève complète** (N1) et **vue par compétence** (E4) | oui | en essai |
| 8 | **Livraison 3.0** : version aux 3 endroits, documents (barème libre compris), « Quoi de neuf », mode d'emploi d'une page (T1), fiche RGPD (S7), vérification Drive (S1), captures tablette et téléphone, tous les tests | — | **3.0 pour tous**, après votre feu vert |
| 9 | Bibliothèque de l'équipe (T2), fichier allégé (S4) | oui | 3.1 |

**Pourquoi cet ordre** :
- le lot 0 répond à votre demande ;
- le lot 1 protège vos données avant les gros changements ;
- la charte passe avant les écrans, sinon on referait deux fois les mêmes écrans ;
- la bibliothèque de l'équipe attend que la 3.0 soit stable chez vous.
