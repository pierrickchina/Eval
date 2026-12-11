# PEPS 3.0 · Phases 4 à 7 : propositions (11/12/2026)

**Rien n'a été modifié dans l'application.** Ce fichier n'est pas enregistré dans git.

Il fait suite à :
- `AUDIT-2.9.md` (phase 1) ;
- `BENCHMARK-3.0.md` (phase 2) ;
- `maquettes-3.0/` (phase 3, validée avec deux retouches : l'appel se replie sans être validé ; « ABS » et « inap » dans la grille).

Chaque proposition a été **vérifiée dans le code** : je dis ce qui existe déjà. Les idées que vous avez refusées ne sont pas reproposées.

**Repères**
- **Priorité** : P1 indispensable · P2 forte valeur · P3 plus tard.
- **Effort** : faible (une demi-journée de travail) · moyen (1 à 2 jours) · élevé (plusieurs jours).

Pour chaque proposition, dans l'ordre : **problème, solution, bénéfice, interface, effort et risque, dépendance.**

---

## Phase 4 · Fonctions

### Évaluation

**E1 · L'absent du jour signalé dans la grille** — P1, validée (maquette)
- **Problème** : l'Évaluation ne lit pas l'appel de la Séance du jour.
- **Solution** : la ligne est grisée, avec « ABS » ou « inap », jusqu'au soir. Rien n'est écrit dans l'évaluation et la saisie reste possible.
- **Bénéfice** : vous voyez d'un coup d'œil qui ne pas noter aujourd'hui.
- **Interface** : la grille.
- **Effort** : faible. **Risque** : nul (affichage seulement).
- **Dépend de** : rien.

**E2 · Grille plus lisible** — P1, validée (maquette)
- **Problème** : trois bandeaux en haut ; quand le panneau de saisie est ouvert, seulement 5 élèves visibles.
- **Solution** :
  - une seule rangée d'onglets ;
  - lignes alternées et ligne en cours surlignée ;
  - panneau de saisie compact, qui laisse 9 élèves visibles ;
  - plus de ⋮ par ligne (on touche le prénom).
- **Bénéfice** : moins de défilement, moins d'erreurs de ligne.
- **Effort** : moyen. **Risque** : faible. Les tests de bout en bout de l'évaluation sont à adapter.
- **Dépend de** : la charte (R1) de préférence, pas obligatoirement.

**E3 · Barème libre affiché clairement** — P1
- **Problème** : un barème sur 15 est ramené sur 20 sans que ce soit dit à l'écran.
- **Solution** : dans l'en-tête de la colonne Note, « /20 (barème sur 15) » quand le total n'est pas 20. Plus la correction des documents (votre décision du 11/12).
- **Bénéfice** : on comprend la note.
- **Effort** : faible. **Risque** : nul.

**E4 · Vue par compétence** — P2, à condition de ne pas surcharger
- **Constat** : n'existe pas. Le résumé par élève existe.
- **Solution** : pas de nouvel écran. Un choix « Par compétence » dans l'onglet **Résultats**, une ligne par compétence : combien de ✕ ≈ ✓ ★ dans la classe, et en touchant un symbole, les prénoms concernés.
- **Bénéfice** : savoir où la classe bloque, pour préparer la séance suivante.
- **Effort** : moyen. **Risque** : faible.

**E5 · Comparer deux évaluations du même élève** — P3
- **Constat** : l'historique d'un élève existe déjà (résumé de l'année).
- **Proposition** : attendre d'avoir 2 évaluations de la même activité dans l'année avant de juger si c'est utile.

**Déjà là, à garder** :
- annuler / rétablir (50 actions) ;
- brouillons et « Proposer » ;
- auto-évaluation avec code ;
- exports PDF et tableur ;
- statuts par évaluation ;
- groupes de niveau reliés à Équipes.

### Classes et élèves

**C1 · Homonymes** — P2
- **Problème** : deux « Ali B. » sont indiscernables partout (aucun traitement dans le code).
- **Solution** : PEPS ajoute seul une 2e lettre (« Ali Be. », « Ali Bo. »). La règle prénom + initiale est respectée.
- **Effort** : faible. **Risque** : faible. Les exports et le Sheet de l'AS sont à vérifier.

**C2 · Changer un élève de classe en gardant son historique** — P2
- **Problème** : aujourd'hui, l'élève « quitte » une classe et doit être recréé dans l'autre. Son historique ne le suit pas (il est rattaché à son identifiant).
- **Solution** : ⋮ de l'élève › « Changer de classe… ». Il garde son identifiant, donc ses notes et ses oublis.
- **Effort** : moyen. **Risque** : moyen, car il touche les données de deux classes. Il faut des tests de synchro.

**C3 · Élève arrivé en cours d'année** — P2
- **Constat** : il entre seulement dans les **nouvelles** évaluations. L'ajouter à une évaluation en cours se fait à la main, dans l'évaluation.
- **Solution** : au moment de l'ajout, une question « L'ajouter aussi aux évaluations en cours (2) ? ».
- **Effort** : faible.

**Déjà là** : élève sortant (« ancien élève », historique gardé), passage à l'année suivante, imports CSV, xlsx et Pronote.

### Outils de cours

**O1 · Chasubles et icône Équipes** — P1, **à faire en tout premier** (votre demande)
- **Solution** : un seul chasuble à la couleur de l'équipe ; icône de l'outil en 2 couleurs (maquette, charte).
- **Effort** : faible. **Risque** : nul.

**O2 · Tous les outils de classe liés à l'appel** — P1, validée
- **Constat** : ces outils lisent déjà l'appel : Équipes, Tables / Rings, Kivaou, Test VMA, Montée, Kabaddi, Certificat de rôle, Terrains.
- **Ne le lisent pas** : Tournoi (il passe par Équipes), Rotation d'ateliers, Défi de classe, Mario Kart, Duathlon, Stratégie.
- **Solution** : dans chacun, les absents et inaptes du jour grisés et mis de côté, sans rien effacer. Le Chronomètre n'est pas concerné.
- **Bénéfice** : vous ne perdez plus de temps à retirer les absents outil par outil.
- **Effort** : moyen (6 outils). **Risque** : faible.

**O3 · Écarts à la charte** — P1
- **Constat** : deux boutons « Nouveau groupe » dans Kivaou ; trois styles d'onglets sur une ligne ; « Terminé » au lieu de « Terminer ».
- **Effort** : faible.

**O4 · « Fin de séance » range aussi les outils du jour** — P2 (en attente depuis la 2.3)
- **Solution** : en touchant Fin de séance, les séances du jour de Tables, Terrains, Kivaou… sont rangées dans leur Historique.
- **Effort** : moyen. **Risque** : moyen, car il faut ne rien ranger par erreur. Avec « Annuler ».

**O5 · Sélectionner plusieurs élèves dans Équipes** — P2 (en attente depuis la 2.8)
- **Solution** : comme dans Montée et Terrains, par toucher simple (**pas** d'appui long).
- **Effort** : moyen.

### Préparation

**P1 · Séance du jour en deux temps** — P1, validée (maquette)
- **Solution** :
  - appel en grand, repliable **sans être validé** pour préparer ;
  - les outils en haut une fois l'appel replié ;
  - le brouillon passe dans ⋮.
- **Effort** : moyen. **Risque** : faible.

**P2 · Séquence** — P3
- Vous ne l'avez pas encore remplie. **On attend votre usage réel** avant de toucher à cet écran.

---

## Phase 5 · PEPS pour l'équipe EPS du collège

**T1 · Mode d'emploi d'une page pour les collègues** — P1 avant diffusion
- **Constat** : « Prise en main » et « Quoi de neuf » existent dans l'appli. Il manque une page imprimable : installer, se connecter, rejoindre l'équipe, importer ses classes, les 5 gestes de base.
- **Effort** : faible.

**T2 · Bibliothèque de l'équipe** — P2, validée (idée 7)
- **Constat** : on peut déjà partager une grille seule par fichier (« Partager cette grille »). Il existe aussi des préréglages et modèles d'activité.
- **Solution** : dans l'espace commun, « Publier pour l'équipe » sur un modèle d'activité (grilles, rôles, préréglages d'outils), **sans élèves**. Les collègues voient la liste et ajoutent d'un toucher. Rien n'est imposé : chacun garde sa copie et la modifie.
- **Effort** : élevé. **Risque** : moyen.
- **Dépend de** : S1 (le vrai test de l'espace commun).

**T3 · Séparer ce qui est propre au collège Jean-Jacques Rousseau** — P3 (votre décision : plus tard)
- **Préparation sans coût** : ranger dès maintenant chaque nouveau contenu propre au collège (grilles, nom, AS) dans les données de la bibliothèque, pas dans le code.

**Déjà bon, à garder** :
- chacun son compte Google et son dossier ;
- l'espace commun limité à l'AS et aux raquettes (les classes et notes restent personnelles) ;
- les préréglages de l'équipe.

---

## Phase 6 · Sécurité, sauvegarde, qualité

### Scénarios de perte de données

| # | Scénario | Protection actuelle | Reste à faire | Priorité |
|---|---|---|---|---|
| D1 | Chrome efface les données du site (mémoire pleine, nettoyage, réinstallation) | stockage « protégé » demandé ; Drive ; sauvegarde par fichier | rien de plus si Drive marche | — |
| D2 | **Drive déconnecté sans qu'on le remarque pendant des semaines**, puis tablette perdue ou cassée | point de synchro gris ou orange, discret | **alerte claire après 7 jours sans synchro** (S2) | P1 |
| D3 | Deux appareils modifient la même classe hors connexion | fusion à trois voies, testée **avec un Drive simulé** | test réel (S1) | P1 |
| D4 | Mise à jour avec une erreur de conversion des données | 3 copies de sécurité avant chaque version | formats numérotés et migrations testées sur vos anciennes sauvegardes (S3) | P1 |
| D5 | Une version publiée a un défaut | revenir au code précédent à la main | version « essai » séparée (S5) | P1 |
| D6 | Un collègue supprime un inscrit de l'AS : la suppression part chez tous | suppression douce, restaurable | rien (décision du 07/12) ; à expliquer dans le mode d'emploi | — |
| D7 | Horloge de la tablette fausse : « le plus récent gagne » se trompe | aucune | rare sur Android (heure automatique) ; à noter dans le mode d'emploi | P3 |
| D8 | Le fichier de synchro grossit chaque année | aucune | purge des suppressions anciennes (S4) | P2 |
| D9 | Tablette perdue : données lisibles sans code | verrouillage de la tablette (Android) | recommander le verrou d'écran dans le mode d'emploi | P1 (texte) |

### Propositions

**S1 · Test réel de Google Drive, guidé** — P1
- **Protocole, avec vous** :
  1. Tablette et téléphone sur votre compte ; une note modifiée de chaque côté, réseau coupé.
  2. Un 2e compte (un collègue) rejoint l'espace commun ; appel AS des deux côtés.
  3. Expiration de la connexion, puis reconnexion.
  4. Restauration d'une copie de sécurité.
- **Durée** : environ 1 heure. **Rien n'est diffusé avant.**

**S2 · Alerte « pas synchronisé depuis 7 jours »** — P1
- Un bandeau orange sur l'accueil, comme le rappel de sauvegarde actuel.
- **Effort** : faible.

**S3 · Formats de données numérotés et migrations testées** — P1, avant tout changement de format de la 3.0
- **Constat** : le numéro de format vaut 1 depuis le début ; les conversions sont éparpillées.
- **Solution** : une liste de migrations numérotées. Chacune est testée sur des **sauvegardes anciennes figées** (2.5, 2.8, 2.9, avec des données fictives), et une copie de sécurité est faite avant.
- **Effort** : moyen. **Invisible pour vous.**

**S4 · Alléger le fichier de synchro** — P2
- Mesurer d'abord. Puis retirer les éléments supprimés depuis plus de 6 mois, une fois tous les appareils synchronisés.

**S5 · Une version « essai » séparée de la version des collègues** — P1 avant diffusion
- **Piège trouvé** : une version essai publiée sur la même adresse (`pierrickchina.github.io/…`) **partagerait les données de la tablette** avec la version normale, car la base locale porte le même nom (`eps-eval`). Un essai raté pourrait abîmer les vraies données.
- **Solution** : l'essai utilise une base locale à part, par exemple « eps-eval-essai », avec une bannière « Version d'essai ». Vous essayez, puis je publie la même version pour tous.
- **Effort** : moyen. **Bénéfice** : on peut toujours revenir à une version stable.

**S6 · PAP / PAI / PPS : des données sensibles** — P1, à décider
- **Constat** : une pastille PAI ou PPS dit indirectement quelque chose de la santé ou du handicap d'un élève. Pour le RGPD, ce sont des **données particulières**.
- **Ce qui protège déjà** : elles ne vont pas dans l'espace commun de l'équipe.
- **À décider avec le DPO** : les garder, les rendre facultatives (désactivées par défaut pour les collègues) ou les retirer. **Je ne tranche pas.**

**S7 · Fiche RGPD d'une page** — P1 avant diffusion
- Ce que PEPS stocke, où (tablette, Drive de chacun, espace commun), qui y accède, combien de temps.
- À montrer au chef d'établissement et au DPO académique. **Je ne dis pas que PEPS est conforme.**

**S8 · Stratégie de tests** — P1, accompagne tout
- Tests unitaires de chaque migration et de chaque scénario D1 à D8.
- Un parcours de bout en bout « deux appareils hors connexion », avec le Drive simulé.
- Un parcours « mise à jour de version » : ancienne version, données, nouvelle version, rien de perdu.
- Les captures de contrôle en paysage, portrait et téléphone, **plus l'Évaluation et la Séance du jour**, absentes du banc actuel.
- Le test réel S1, refait avant chaque version majeure.

---

## Phase 7 · Idées nouvelles

Filtre : simplifier le travail, mieux informer ou aider la pédagogie, sans surcharger.

**N1 · La fiche d'un élève en un écran** — P2
- **Idée** : toucher un prénom (Notes, Résultats) ouvre **tout l'élève** : évaluations de l'année, oublis, absences de l'appel informel, rôles obtenus, résultats des outils (Tables, VMA, Kivaou).
- **Pour quoi** : conseils de classe, rencontres parents-professeurs.
- **Constat** : le résumé de l'année existe, mais ne montre que les évaluations.
- **Effort** : moyen. **Pas de texte généré** (refusé).

**N2 · Journal de séance automatique et factuel** — P2
- **Idée** : « Fin de séance » enregistre déjà l'appel et le bilan. On y ajoute seul ce qui s'est passé : outils utilisés, équipes faites, résultats Tables ou Kivaou.
- **Bénéfice** : l'historique de la classe se remplit sans rien écrire.
- **Effort** : moyen.

**N3 · Des groupes de besoin depuis la vue par compétence** — P3
- **Idée** : dans E4, « Faire des groupes avec ces élèves » crée une composition dans Équipes.
- **Dépend de** : E4.

**N4 · Progression d'un élève dans les outils** — P3
- **Idée** : Tables, Montée et VMA gardent déjà chaque séance. Une petite ligne « table 5, puis 4, puis 3 » dans la fiche élève (N1).

**N5 · « Ce que la synchro a fusionné »** — P3
- **Idée** : après une fusion, une ligne discrète « 2 changements de votre téléphone ajoutés ». Transparence, et confiance des collègues.

**N6 · Deux tablettes sur un interclasse** (une par terrain) — P3, **évolution technique lourde**
- Demande du réseau dans le gymnase, ou une synchro entre appareils proches, et beaucoup de tests. Seulement si le besoin se confirme.

---

## Récapitulatif par priorité

**P1 · indispensable pour une 3.0 professionnelle**
- **D'abord** :
  - O1 chasubles (en premier) ;
  - S3 formats de données et migrations (avant tout changement de format) ;
  - S5 version d'essai (avant de publier la 3.0).
- **Écrans** : R1 charte graphique (voir maquettes), P1 Séance du jour, E1 absent du jour, E2 grille, E3 barème affiché, O2 appel dans tous les outils, O3 écarts à la charte.
- **Fiabilité** : S1 test Drive réel, S2 alerte de synchro.
- **Avant de diffuser aux collègues** : T1 mode d'emploi, S6 PAI / PPS, S7 fiche RGPD, S8 tests.

**P2 · forte valeur**
- E4 vue par compétence ;
- C1 homonymes, C2 changer de classe, C3 élève arrivé en cours d'année ;
- O4 fin de séance qui range les outils, O5 sélection multiple ;
- T2 bibliothèque de l'équipe ;
- S4 fichier allégé ;
- N1 fiche élève, N2 journal de séance.

**P3 · plus tard** : E5, P2 séquence, T3 deux versions, D7, N3 à N6.

## Questions pour vous

1. **PAI / PPS** (S6) : les garder tels quels en attendant l'avis du DPO, ou les rendre facultatifs dès la 3.0 ?
2. **N1 et N2** (fiche élève complète, journal automatique) : vous intéressent-elles, ou est-ce de la surcharge pour vous ?
3. **Le test réel de Drive** (S1) : avez-vous un collègue prêt à le faire avec vous, avec son propre compte Google ?
