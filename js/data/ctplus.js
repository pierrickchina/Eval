// 2.1 — Circuit training : circuits de l'équipe EPS (5 min Workout 1 à 4, 8 min Workout 1 et 2.0), projets d'entraînement
// (« Bandeaux de PROJETS de travail » : 12 min et 8 min), conseils d'entraînement et diététiques (documents de l'enseignant).

/** Circuits livrés avec PEPS (lecture seule ; « Dupliquer » pour les modifier). cfg = réglages du chrono à appliquer. */
const WO5 = { work: 20, rest: 20, stations: 3, rounds: 3, roundRest: 20, relay: 0 };
const WO8 = { work: 30, rest: 10, stations: 12, rounds: 1, roundRest: 0, relay: 0 };
export const BUILTIN_CIRCUITS = [
  { id: 'b-wo5-1', name: '5 min Workout 1 · haut du corps', axe: 'haut', ids: ['pompes', 'gainage-inverse', 'gainage-militaire'], cfg: WO5 },
  { id: 'b-wo5-2', name: '5 min Workout 2 · bas du corps', axe: 'bas', ids: ['squats', 'high-kick', 'extensions-mollet'], cfg: WO5 },
  { id: 'b-wo5-3', name: '5 min Workout 3 · gainage', axe: 'gainage', ids: ['planche', 'superman', 'gainage-lateral'], cfg: WO5 },
  { id: 'b-wo5-4', name: '5 min Workout 4 · cardio', axe: 'cardio', ids: ['mountain-climbers', 'course-sur-place', 'jumping-jacks'], cfg: WO5 },
  { id: 'b-wo8-1', name: '8 min Workout 1', ids: ['jumping-jacks', 'chaise', 'pompes', 'crunchs', 'hip-thrust', 'squats', 'dips', 'planche', 'course-sur-place', 'fentes', 'pompes-ouverture', 'gainage-lateral'], cfg: WO8 },
  { id: 'b-wo8-2', name: '8 min Workout 2.0', ids: ['crunchs-lateraux', 'gainage-inverse', 'pompes', 'extension-hanches', 'gainage-militaire', 'squats', 'crunchs', 'planche', 'extensions-mollet', 'burpees', 'superman', 'mountain-climbers'], cfg: WO8 },
];

/** Projets d'entraînement : vitesse d'exécution, niveau d'exercice, nombre de circuits, temps d'exercice et de récupération. */
export const PROJECTS = [
  { id: 'puissance', label: 'Gain de puissance', speed: 'Explosif', level: '1 ou 2', color: '#e5484d',
    d: { 12: { rounds: 3, work: 30, rest: 60 }, 8: { rounds: 2, work: 45, rest: 45 } } },
  { id: 'hypertrophie', label: 'Hypertrophie musculaire', speed: 'Lent', level: '2', color: '#2f6fe0',
    d: { 12: { rounds: 4, work: 25, rest: 40 }, 8: { rounds: 3, work: 25, rest: 35 } } },
  { id: 'tonification', label: 'Tonification', speed: 'Dynamique', level: '1', color: '#2e9b4f',
    d: { 12: { rounds: 5, work: 25, rest: 25 }, 8: { rounds: 4, work: 25, rest: 20 } } },
];
export const projectOf = (id) => PROJECTS.find((p) => p.id === id) || PROJECTS[2];
/** Réglages du chrono pour un projet et une durée (12 ou 8 min), avec n exercices par circuit (3 par défaut). */
export function projectCfg(id, minutes = 12, n = 3) {
  const P = projectOf(id).d[minutes] || projectOf(id).d[12];
  return { work: P.work, rest: P.rest, stations: n, rounds: P.rounds, roundRest: P.rest, relay: 0 };
}

export const CONSEILS = [
  // Conseils d'entraînement (musculation)
  { k: 'entrainement', t: 'Optimiser la récupération', x: 'Pendant la récupération d\'une série (biceps par exemple), on peut enchaîner directement un exercice d\'un autre groupe musculaire (les fessiers par exemple), et ensuite faire de même ! Attention : bien respecter le temps de récupération, sans l\'allonger.' },
  { k: 'entrainement', t: 'Récupération', x: 'Pour qu\'un muscle se développe, il ne faut pas qu\'il soit sollicité après une récupération totale. Il doit travailler en étant encore un peu fatigué.' },
  { k: 'entrainement', t: 'Charge et récupération', x: 'Plus la charge est lourde (série courte), plus la récupération doit s\'allonger ; plus la charge est faible (série longue), plus la récupération peut se raccourcir. On peut travailler un autre groupe musculaire pendant ce temps de récupération.' },
  { k: 'entrainement', t: 'Les premiers progrès', x: 'Quand on commence la musculation (le premier mois, à 2 séances par semaine), la prise de force vient d\'un meilleur recrutement des fibres musculaires. Les progrès sont rapides au début, puis ralentissent.' },
  { k: 'entrainement', t: 'Les courbatures', x: 'Quand j\'ai des courbatures, mes fibres musculaires se sont cassées et vont se régénérer plus fortes. C\'est pourquoi il faut respecter 24 h à 72 h de récupération entre les séances, sauf si je travaille des groupes musculaires différents à chaque séance.' },
  { k: 'entrainement', t: 'La respiration', x: 'La respiration est très importante pendant l\'effort, elle m\'aide à gérer la charge. J\'expire quand je pousse ou je tire (phase concentrique) et j\'inspire quand je relâche (phase excentrique).' },
  { k: 'entrainement', t: 'Raffermir et perdre du poids', x: 'Il faut associer un travail régulier de musculation (au moins 2 fois par semaine) et une hygiène alimentaire. Un effort moins intense mais assez long (au moins 40 minutes par semaine : marche, jogging, nage, vélo) peut s\'y ajouter.' },
  { k: 'entrainement', t: 'Varier les exercices', x: 'Pour travailler efficacement un groupe musculaire, il faut faire différents exercices pour mobiliser les muscles dans leur globalité.' },
  { k: 'entrainement', t: 'Sucres, graisses, protéines', x: 'Mon corps a 3 ressources d\'énergie : les sucres, les graisses, les protéines. Pendant l\'effort, il utilise d\'abord les sucres, puis les graisses quand les stocks de sucre sont épuisés, et enfin les protéines (rarement). C\'est pour ça que pour « brûler » des graisses, on travaille en endurance sur des efforts longs !' },
  // Conseils diététiques
  { k: 'dietetique', t: 'Les édulcorants', x: 'Dans certains produits, le sucre est remplacé par des édulcorants (aspartam, saccharine) : le goût du sucre, sans calories. Point positif : la glycémie n\'est pas perturbée. Point négatif : en prendre souvent (boissons « light ») habitue au goût sucré à toute heure et crée une dépendance aux produits sucrés. À consommer avec modération !' },
  { k: 'dietetique', t: 'Le dernier repas', x: 'Le dernier repas avant un effort important se prend si possible 3 h avant. La digestion doit être finie quand l\'effort commence, sinon : mal au ventre, nausée… ou impossibilité de poursuivre l\'effort.' },
  { k: 'dietetique', t: 'Les glucides', x: 'Les glucides représentent 60 % de l\'apport calorique et le cerveau en consomme 20 %, sur 24 heures. On privilégie les sucres lents (féculents, pain, céréales). Pour un exercice très long, des glucides rapides pendant l\'effort (pâte de fruit, fruits secs…). À vos pâtes, prêts, partez !' },
  { k: 'dietetique', t: 'Boire', x: 'Quand la soif arrive, le corps a déjà commencé à se déshydrater et la capacité physique baisse vite. Pendant l\'effort, je bois souvent (toutes les 20 minutes) de petites quantités d\'eau (10 cl = une bouchée pleine). Même si je n\'ai pas soif, je bois !' },
  { k: 'dietetique', t: 'Les réserves de graisses', x: 'Chacun a des réserves de graisses dans des cellules (les adipocytes), dont le nombre change peu à l\'âge adulte. Les régimes brutaux facilitent leur remplissage. Il faut manger régulièrement (3 fois par jour) et équilibré !' },
  { k: 'dietetique', t: 'Les bonnes graisses', x: 'Croquer quelques noix, noisettes ou amandes à la place de sucreries apporte de bonnes graisses (oméga-3) au cerveau et des sels minéraux (magnésium) utiles à l\'équilibre nerveux.' },
  { k: 'dietetique', t: 'Bien dormir', x: 'Pour lutter contre la fatigue et bien dormir : des repas légers le soir, et éviter les perturbateurs nocturnes (excès de tabac, de café ou d\'alcool, écrans).' },
];
export const CONSEIL_KINDS = { entrainement: { label: 'Entraînement', color: '#2f6fe0', soft: '#d9e6fb' }, dietetique: { label: 'Diététique', color: '#2e9b4f', soft: '#d8f0df' } };
