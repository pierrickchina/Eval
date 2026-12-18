// 3.5 — Acrosport (d'après l'évaluation Acrosport 5e et l'appli « Acrosport DNB » de l'équipe) : groupes, enchaînement
// (36 figures en photo + figures dynamiques), règles de création (les 10 exigences, modifiables dans la Séquence),
// pénalités du passage, propositions pour les compétences Gymnaste / Acrobate et Chorégraphe. Logique pure (tests/v35.test.mjs).
import { uid } from '../util.js';

export const FAM = { H: 'Horizontale', R: 'Redressée', E: 'Équerre', ATR: 'ATR' };
export const EFF = { D: { n: 'Duo', nb: 2 }, T: { n: 'Trio', nb: 3 }, Q: { n: 'Quatuor', nb: 4 }, Y: { n: 'Dynamique', nb: 0 } };
export const LV = { 1: 'A', 2: 'B', 3: 'C' };
/** Les 36 figures statiques : effectif (duo, trio, quatuor) × famille × niveau A, B, C. Photo : img/acro/<code>.jpg */
export const FIGS = ['D', 'T', 'Q'].flatMap((eff) => Object.keys(FAM).flatMap((fam) => [1, 2, 3].map((lvl) => ({ code: `${eff}${fam}${lvl}`, eff, fam, lvl }))));
const FIGBY = Object.fromEntries(FIGS.map((f) => [f.code, f]));
export const figOf = (code) => FIGBY[code] || null;
export const figImg = (code) => `img/acro/${code}.jpg`;
/** Liaisons proposées entre deux figures (on peut aussi écrire la sienne). */
export const LIAISONS = ['Roulade avant', 'Roulade arrière', 'Roue', 'Rondade', 'Saut de chat', 'Saut extension', 'Pirouette', 'Élément chorégraphié', 'Déplacement en musique', 'Passage au sol', 'Montage', 'Démontage', 'Course', 'Marche'];
export const DYN = ['Roulade avant', 'Roulade arrière', 'Roue', 'Saut de chat', 'Saut extension', 'Pirouette', 'Arabesque', 'Chandelle', 'Planche faciale', 'Équilibre sur une jambe', 'Pont', 'Rondade'];

/** Les 10 exigences (règles de création) de l'appli DNB ; `auto` : vérifiée par PEPS, sinon cochée à la main. */
export const DEFAULT_RULES = [
  { id: 'groupe', label: 'Groupe de 4 élèves ou plus, mixte', auto: 'groupe' },
  { id: 'duree', label: 'Durée de l\'enchaînement entre 1\'30 et 2\'30', auto: 'duree' },
  { id: 'orient', label: 'Espace orienté par rapport au public / au juge' },
  { id: 'theme', label: 'Thème et musique choisis par le groupe', auto: 'theme' },
  { id: 'partic', label: 'Participation : chaque membre fait 1 duo, 1 trio, 1 quatuor statiques et 1 figure dynamique', auto: 'partic' },
  { id: 'familles', label: 'Les 4 familles sont présentes : équerre, ATR, redressé, horizontale', auto: 'familles' },
  { id: 'liaisons', label: 'Figures reliées par des éléments gymniques / chorégraphiques' },
  { id: 'structure', label: 'Structure : un début, un développement, une fin' },
  { id: 'procedes', label: 'Procédés : unisson et cascade' },
  { id: 'espace', label: 'Utilisation complète de l\'espace' },
].map((r) => ({ ...r, on: true }));

/** Pénalités du passage (en points). */
export const PENALTIES = [
  { k: 'chute', label: 'Chute', v: 1 },
  { k: 'tenu', label: 'Non tenu', v: 0.5 },
  { k: 'secu', label: 'Sécurité', v: 1 },
  { k: 'nonfaite', label: 'Non réalisée', v: 0.5 },
];

export const acroOf = (act) => {
  act.acro ??= { groups: [] };
  act.acro.rules ??= DEFAULT_RULES.map((r) => ({ ...r }));
  act.acro.ask ??= { theme: true, music: true, duration: true }; // 3.6 : ce que chaque groupe doit renseigner
  return act.acro;
};
/** 3.6 : demander (ou non) thème, musique, durée à tous les groupes ; la règle de création liée suit. */
export function setAsk(A, k, v) {
  A.ask[k] = v;
  const rule = (auto) => A.rules.find((r) => r.auto === auto);
  if (k === 'duration' && rule('duree')) rule('duree').on = v;
  if ((k === 'theme' || k === 'music') && rule('theme')) rule('theme').on = A.ask.theme || A.ask.music;
}
export const newRule = (label) => ({ id: uid(), label, on: true, custom: true });
export const newGroup = (name, members = []) => ({ id: uid(), name, members: [...members], theme: '', music: '', duration: '', figures: [], checks: {}, pen: {}, createdAt: Date.now() });
/**
 * Figure ajoutée à l'enchaînement : statique (code) ou dynamique (nom). `sids` : élèves qui la font ; `jok` : jokers (aident, parent) ;
 * `link` : faite en même temps que la suivante (3.6) ; `after` : liaison écrite entre elle et la suivante.
 */
export const addFigure = (g, x) => { const f = { id: uid(), ...(figOf(x) ? { code: x } : { dyn: x }), sids: [], jok: [] }; g.figures.push(f); return f; };
/** Toucher un élève sous une figure : il la fait → il est joker → il n'y est plus. */
export function cycleMember(f, sid) {
  f.jok ??= [];
  if (f.sids.includes(sid)) { f.sids = f.sids.filter((x) => x !== sid); f.jok.push(sid); return 'jok'; }
  if (f.jok.includes(sid)) { f.jok = f.jok.filter((x) => x !== sid); return null; }
  f.sids.push(sid); return 'fait';
}
/** Déplace une figure d'un cran (d = -1 ou +1) ; la chaîne et la liaison restent à leur place dans l'enchaînement. */
export function moveFigure(g, i, d) {
  const j = i + d;
  if (j < 0 || j >= g.figures.length) return false;
  const [a, b] = [g.figures[i], g.figures[j]];
  for (const k of ['link', 'after']) [a[k], b[k]] = [b[k], a[k]];
  g.figures[i] = b; g.figures[j] = a;
  return true;
}
/** Figures liées (faites en même temps) : un élève ne peut pas en faire deux, sauf en joker. → [{ sid, a, b }] (indices). */
export function linkConflicts(g) {
  const out = [];
  let start = 0;
  g.figures.forEach((f, i) => {
    if (f.link && i < g.figures.length - 1) return;
    const chain = g.figures.slice(start, i + 1);
    for (let a = 0; a < chain.length; a++) for (let b = a + 1; b < chain.length; b++) for (const sid of chain[a].sids) if (chain[b].sids.includes(sid)) out.push({ sid, a: start + a, b: start + b });
    start = i + 1;
  });
  return out;
}
export const isDyn = (f) => !!f.dyn;
export const figLabel = (f) => (isDyn(f) ? f.dyn : `${EFF[figOf(f.code).eff].n} ${FAM[figOf(f.code).fam].toLowerCase()} ${LV[figOf(f.code).lvl]}`);

/** Durée « 1:45 », « 1'45 », « 1 min 45 », « 95 s » → secondes (null si illisible). */
export function parseDur(s) {
  s = String(s || '').trim(); if (!s) return null;
  let m = s.match(/^(\d+)\s*(?:[:'’mM]|min)\s*(\d{1,2})?\s*(?:s|"|'')?$/);
  if (m) return Number(m[1]) * 60 + Number(m[2] || 0);
  m = s.match(/^(\d+)\s*(?:s|sec)$/);
  return m ? Number(m[1]) : null;
}
export const durText = (sec) => `${Math.floor(sec / 60)}'${String(sec % 60).padStart(2, '0')}`;

/** Ce que fait chaque membre : nombre de duos, trios, quatuors et figures dynamiques ; ce qui lui manque. */
export function participation(g, withDyn = true) {
  return g.members.map((sid) => {
    const has = { D: 0, T: 0, Q: 0, Y: 0 };
    for (const f of g.figures) if (f.sids.includes(sid)) has[isDyn(f) ? 'Y' : figOf(f.code).eff]++;
    const miss = [!has.D && 'un duo', !has.T && 'un trio', !has.Q && 'un quatuor', withDyn && !has.Y && 'une figure dynamique'].filter(Boolean);
    return { sid, has, miss };
  });
}

/**
 * Règles actives vérifiées pour un groupe : [{ rule, ok, detail, manual }]. Les règles sans vérification automatique
 * (et celles ajoutées par le professeur) se cochent à la main (g.checks[id]).
 * genderOf(sid) → 'F' | 'G' | autre ; name(sid) → prénom + initiale.
 */
export function checkRules(rules, g, genderOf = () => null, name = (x) => x, ask = { theme: true, music: true, duration: true }) {
  return rules.filter((r) => r.on).map((rule) => {
    const manual = !rule.auto;
    let ok = !!g.checks[rule.id], detail = ok ? 'Validé' : 'À cocher quand c\'est fait';
    if (rule.auto === 'groupe') {
      const n = g.members.length, gs = g.members.map(genderOf);
      const known = gs.every((x) => x === 'F' || x === 'G');
      const mixte = known ? gs.includes('F') && gs.includes('G') : !!g.checks.mixte;
      ok = n >= 4 && mixte;
      detail = `${n} élève${n > 1 ? 's' : ''}${n >= 4 ? '' : ' (il en faut au moins 4)'} · ${mixte ? 'mixte' : known ? 'non mixte' : 'mixité à cocher'}`;
      return { rule, ok, detail, manual: !known, key: 'mixte' };
    }
    if (rule.auto === 'duree') {
      const s = parseDur(g.duration); ok = s != null && s >= 90 && s <= 150;
      detail = s == null ? 'Durée non renseignée' : `${durText(s)}${ok ? '' : ' : hors de 1\'30 à 2\'30'}`;
    } else if (rule.auto === 'theme') {
      const miss = [ask.theme && !g.theme.trim() && 'thème', ask.music && !g.music.trim() && 'musique'].filter(Boolean); // 3.6 : seulement ce qui est demandé
      ok = !miss.length;
      detail = ok ? 'C\'est renseigné' : `Manque : ${miss.join(' et ')}`;
    } else if (rule.auto === 'partic') {
      const p = participation(g).filter((x) => x.miss.length);
      ok = !!g.members.length && !p.length;
      detail = ok ? 'Chacun a son duo, trio, quatuor et sa figure dynamique' : p.map((x) => `${name(x.sid)} : ${x.miss.join(', ')}`).join(' · ');
    } else if (rule.auto === 'familles') {
      const have = new Set(g.figures.filter((f) => !isDyn(f)).map((f) => figOf(f.code).fam));
      const miss = Object.keys(FAM).filter((k) => !have.has(k)).map((k) => FAM[k].toLowerCase());
      ok = !miss.length; detail = ok ? 'Les 4 familles sont présentes' : `Manque : ${miss.join(', ')}`;
    }
    return { rule, ok, detail, manual, key: rule.id };
  });
}

/** Points de difficulté d'un élève sur 6 (barème de l'appli DNB) : figures statiques différentes qu'il fait, par niveau. */
export function diffPoints(g, sid) {
  const seen = new Set(g.figures.filter((f) => !isDyn(f) && f.sids.includes(sid)).map((f) => f.code));
  const c = { 1: 0, 2: 0, 3: 0 };
  for (const code of seen) c[figOf(code).lvl]++;
  const hi = c[3], mid = c[2] + hi;
  return hi >= 4 ? 6 : hi >= 2 ? 4.5 : mid >= 2 ? 3 : c[1] + mid >= 1 ? 1.5 : 0;
}
export const penTotal = (g) => PENALTIES.reduce((a, p) => a + (g.pen[p.k] || 0) * p.v, 0);

/** Degré proposé (na, ec, ac, de) pour Gymnaste / Acrobate : difficulté sur 6 moins les pénalités du groupe. */
export function proposeGym(g, sid) {
  const v = diffPoints(g, sid) - penTotal(g);
  return v >= 5 ? 'de' : v >= 3.5 ? 'ac' : v >= 2 ? 'ec' : 'na';
}
/** Degré proposé pour Chorégraphe : toutes les règles → acquis ; au moins la moitié → en cours ; sinon non acquis. */
export function proposeChoreo(checks) {
  if (!checks.length) return null;
  const ok = checks.filter((x) => x.ok).length / checks.length;
  return ok >= 1 ? 'ac' : ok >= 0.5 ? 'ec' : 'na';
}
/** Compétences de l'évaluation visées : Gymnaste / Acrobate et Chorégraphe (par leur nom). */
export function targetComps(ev) {
  const cs = ev?.model?.competences || [];
  return { gym: cs.find((c) => /gymnaste\s*\/\s*acrobate|acrobate/i.test(c.name))?.id || null, choreo: cs.find((c) => /chor[ée]graphe/i.test(c.name))?.id || null };
}
