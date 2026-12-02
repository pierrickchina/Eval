// 2.3 · Test guidé de la version : une courte liste de vérifications à faire sur la tablette.
// Jamais affiché tout seul : on le trouve dans Réglages › Application › « Test guidé de la version ».
// Les cases cochées sont gardées sur l'appareil (localStorage eps-guided-<version>).
import { h, openDialog } from './dom.js';

const STEPS = [
  ['Navigation', [
    'Dans un outil d\'une classe : le bandeau a la couleur de la classe et le fil « 4e A › Handball » ; toucher « 4e A » ramène au carnet.',
    'Précédent depuis un onglet d\'outil → onglet principal de l\'outil → page de la classe (l\'onglet ouvert) → Carnet de bord → accueil.',
  ]],
  ['AS', [
    'Accueil : bandeau AS fin, en bas, logo net (anneau terre cuite).',
    'Compétitions : créer une équipe, toucher des inscrits (ils montent dans l\'équipe), toucher un élève de l\'équipe pour son rôle.',
    '« Mot aux familles » : remplir les détails, vérifier la ligne « Élèves convoqués », copier.',
  ]],
  ['Kivaou', [
    'Nouveau départ › Répartition : 2 équipes, parcours A et B, élèves touchés deux par deux.',
    'Un seul GO, puis STOP sur chaque duo : le temps de l\'équipe = dernier duo rentré.',
    'Quitter l\'outil puis revenir : tout est encore là. Onglet « Toutes les séances » : reprendre une séance.',
  ]],
  ['Séances des outils', [
    'Tables, Rings : onglet « Toutes les séances » (cartes par date) ; Terrains aussi.',
    'Mario Kart / Kabaddi / VMA : ⋮ › « Enregistrer la séance et repartir à zéro », puis la retrouver et la rouvrir.',
  ]],
  ['Séance du jour', [
    'Panneau « Outils de la séance » › « + Outil » : ajouter Kivaou ou Tables ; le raccourci ouvre l\'outil.',
  ]],
  ['Réglages en blocs', [
    'Ouvrir les réglages de 2 ou 3 outils : l\'essentiel en haut, « Plus de réglages » replié.',
  ]],
  ['Téléphone et sauvegarde', [
    'Ouvrir PEPS sur le téléphone : l\'accueil et une classe sont lisibles.',
    'Réglages › Sauvegarde › « Envoyer à mon autre appareil » (Quick Share), puis « Recevoir » et « Fusionner » sur l\'autre.',
    'Réglages › Sauvegarde : la copie « avant la version 2.3 » est listée.',
  ]],
];

export function guidedTestDialog() {
  const key = `eps-guided-${window.__APP_VERSION || ''}`;
  let done = {};
  try { done = JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch { /* */ }
  const save = () => { try { localStorage.setItem(key, JSON.stringify(done)); } catch { /* */ } };
  const total = STEPS.reduce((a, [, l]) => a + l.length, 0);
  const body = h('div', { class: 'guided' });
  const paint = () => {
    const n = Object.values(done).filter(Boolean).length;
    body.replaceChildren(h('p', { class: 'muted' }, `${n} / ${total} vérifié${n > 1 ? 's' : ''} · environ 10 minutes. Notez ce qui ne va pas et dites-le-moi.`),
      ...STEPS.map(([title, list], i) => h('section', { class: 'kblock' }, h('div', { class: 'ktitle' }, title),
        list.map((txt, j) => { const k = `${i}.${j}`; return h('label', { class: `gtstep ${done[k] ? 'ok' : ''}` },
          h('input', { type: 'checkbox', checked: !!done[k], onChange: (e) => { done[k] = e.target.checked; save(); paint(); } }), h('span', null, txt)); }))));
  };
  paint();
  openDialog({ title: `Test guidé · version ${window.__APP_VERSION || ''}`, wide: true, body, actions: [{ label: 'Fermer', primary: true }] });
}
