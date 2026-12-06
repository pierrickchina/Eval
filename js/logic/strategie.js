// 2.2 · Tennis de table (3e) : fiche « Stratégie ». Textes repris de la fiche verso de l'enseignant.
// Données de l'activité : act.strategie = { v: { sid: { reg: 1..5, place, fort, serv, effet } }, faible: { sid: clé } }.
// Le point fort d'un élève est le type de jeu qu'il maîtrise le mieux (valeur la plus haute) ;
// son point faible se choisit à part, dans une liste.

export const STRAT = [
  { k: 'reg', label: 'Jeu régulier', desc: 'il renvoie la balle sans faute',
    fort: 'Il renvoie toutes les balles : je change de rythme, je place la balle ou j\'accélère pour le sortir de son échange.',
    faible: 'Il fait des fautes : je renvoie sans prendre de risque et j\'attends sa faute.' },
  { k: 'place', label: 'Jeu placé', desc: 'il vise les coins et me fait courir',
    fort: 'Il me fait courir : je me replace toujours au centre de la table, j\'essaie de le feinter dans mes déplacements.',
    faible: 'Il envoie toujours au même endroit : je me place d\'avance et j\'attaque.' },
  { k: 'fort', label: 'Jeu fort', desc: 'il frappe fort, il smashe',
    fort: 'Il frappe fort : je bloque, raquette devant moi, et je renvoie une balle courte ou lente.',
    faible: 'Il n\'attaque pas fort : je prends l\'initiative et j\'accélère dès que la balle est haute.' },
  { k: 'serv', label: 'Service', desc: 'son service est difficile ou facile',
    fort: 'Son service est difficile : je me place bas, je regarde sa raquette et je renvoie court.',
    faible: 'Son service est facile : j\'attaque dès la remise en jeu.' },
  { k: 'effet', label: 'Effet', desc: 'il fait tourner la balle',
    fort: 'Il met de l\'effet : je regarde sa raquette et je renvoie une balle simple, sans effet.',
    faible: 'Il lit mal l\'effet : je joue avec beaucoup d\'effet (coupé, lifté).' },
];
export const stratOf = (k) => STRAT.find((x) => x.k === k) || null;

export function strategieOf(act) {
  act.strategie ??= { v: {}, faible: {} };
  act.strategie.v ??= {}; act.strategie.faible ??= {}; act.strategie.faible2 ??= {}; // 2.4 : 2e point faible
  return act.strategie;
}
/** Valeur suivante quand on touche une case : vide → 1 → 2 … → 5 → vide. */
export const nextValue = (v) => (v == null ? 1 : v >= 5 ? null : v + 1);

/** Point(s) fort(s) : les types de jeu à la valeur la plus haute (ex aequo possibles). */
export function pointsForts(vals = {}) {
  const set = STRAT.map((x) => [x.k, vals[x.k]]).filter(([, v]) => v != null);
  if (!set.length) return [];
  const max = Math.max(...set.map(([, v]) => v));
  return set.filter(([, v]) => v === max).map(([k]) => k);
}

/** Stratégies proposées contre un adversaire (point fort et/ou point faible). */
export function exemples(fortK, faibleK) {
  const out = [];
  const F = stratOf(fortK), W = stratOf(faibleK);
  if (F) out.push({ kind: 'fort', k: F.k, title: `Son point fort : ${F.label.toLowerCase()}`, head: 'je me protège', text: F.fort });
  if (W) out.push({ kind: 'faible', k: W.k, title: `Son point faible : ${W.label.toLowerCase()}`, head: 'j\'en profite', text: W.faible });
  return out;
}
