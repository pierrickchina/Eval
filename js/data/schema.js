// Constantes et fabriques du modèle de données.
import { uid, now, roundTo, schoolYear } from '../util.js';

export const SCHEMA_VERSION = 1;
export const SCHOOL_LEVELS = ['6e', '5e', '4e', '3e', 'Autres'];
export const TOTAL_POINTS = 20;
export const DEFAULT_STEP = 0.5;

export const LEVELS = [
  { key: 'na', label: 'Non acquis', short: 'NA', symbol: '✕' },
  { key: 'ec', label: "En cours d'acquisition", short: 'EC', symbol: '≈' },
  { key: 'ac', label: 'Acquis', short: 'A', symbol: '✓' },
  { key: 'de', label: 'Dépassé', short: 'D', symbol: '★' },
];
export const levelInfo = (k) => LEVELS.find((l) => l.key === k);

export const STATUSES = [
  { key: 'present', label: 'Présent', short: '' },
  { key: 'absent', label: 'Absent', short: 'ABS' },
  { key: 'dispense', label: 'Inapte', short: 'INAP' }, // 2.1 : « dispensé » et « inapte » ne font plus qu'un
  { key: 'nonEvalue', label: 'Non évalué', short: 'N.É.' },
];

export const CLASS_COLORS = [
  '#f4a6b7', '#f7c59f', '#f6e38f', '#b7e3a7', '#9fdcd0',
  '#a5d0f2', '#b9b7f2', '#d9b4ee', '#f2b5dc', '#c9c9d3',
];

/**
 * Niveaux de réussite par défaut pour un barème donné (en points, sur la grille du pas).
 * Règle (v1.1) :
 *   Non acquis    de 0 à < 30 %      note proposée 0
 *   En cours      de 30 % à 50 %     note proposée = EXACTEMENT la moitié du barème (= note maximale du niveau)
 *   Acquis        de 55 % à < 90 %   note proposée 80 %
 *   Dépassé       de 90 % à 100 %    note proposée 100 % (barème)
 * Les plages ne se chevauchent pas ; la note proposée est toujours dans sa plage.
 */
export function defaultLevels(max, step = DEFAULT_STEP) {
  const r = (f) => roundTo(Math.min(max, Math.max(0, f * max)), step);
  const half = roundTo(Math.min(max, max / 2), step);
  const ecMin = Math.min(r(0.3), half);
  const naMax = Math.max(0, ecMin - step);
  const acMin = Math.min(Math.max(r(0.55), half + step), max);
  const acMax = Math.max(acMin, Math.min(r(0.9) - step, max));
  const deMin = Math.min(Math.max(r(0.9), acMax + step), max);
  return [
    { key: 'na', text: '', min: 0, max: naMax, value: 0 },
    { key: 'ec', text: '', min: ecMin, max: half, value: half },
    { key: 'ac', text: '', min: acMin, max: acMax, value: Math.min(Math.max(r(0.8), acMin), acMax) },
    { key: 'de', text: '', min: deMin, max, value: max },
  ];
}

export function newCompetence(max = 5, step = DEFAULT_STEP) {
  return { id: uid(), name: '', afc: '', max, coef: 1, levels: defaultLevels(max, step) };
}

export function newModel() {
  return { id: uid(), name: '', activity: '', levels: {}, createdAt: now() };
}

export function newClass(name = '', level = '6e', color = CLASS_COLORS[0]) {
  return { id: uid(), name, level, color, year: schoolYear(), students: [], createdAt: now() };
}

export function newStudent(first = '', initial = '') {
  return { id: uid(), first, initial, active: true, joinedAt: now() };
}

// 3.0 : l'initiale peut avoir 2 lettres pour distinguer deux homonymes (« Ali Be. », « Ali Bo. »)
export const fmtInitial = (i) => (i ? i[0].toUpperCase() + i.slice(1, 2).toLowerCase() : '');
export const studentLabel = (s) => (s.initial ? `${s.first} ${fmtInitial(s.initial)}.` : s.first);
/** 3.0 · Homonymes (même prénom, même initiale) : on prend les 2 premières lettres du nom quand elles les distinguent. list = [{ first, initial, last }]. */
export function disambiguate(list) {
  const key = (x) => `${x.first.trim().toLowerCase()}|${(x.initial || '').toLowerCase()}`;
  const groups = {};
  for (const x of list) (groups[key(x)] ??= []).push(x);
  for (const g of Object.values(groups)) {
    if (g.length < 2) continue;
    const two = g.map((x) => fmtInitial(String(x.last || '').replace(/[^\p{L}]/gu, '').slice(0, 2)));
    if (two.every((t) => t.length === 2) && new Set(two.map((t) => t.toLowerCase())).size === g.length) g.forEach((x, i) => { x.initial = two[i]; });
  }
  return list;
}

/** Genre d'un élève (2.0) : facultatif, « non renseigné » par défaut. Sert à la mixité des équipes, au tri et aux barèmes filles / garçons. */
export const GENDERS = { G: { short: 'G', label: 'Garçon' }, F: { short: 'F', label: 'Fille' }, A: { short: 'A', label: 'Autre' } };
export const GENDER_CYCLE = [null, 'G', 'F', 'A'];
export const genderLabel = (g) => GENDERS[g]?.label || 'Non renseigné';
/** « f », « fille », « féminin » → F ; « g », « garçon », « h », « masculin » → G ; « a », « autre » → A ; sinon null. */
export function parseGender(txt) {
  const n = String(txt || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (/^(f|fille|feminin|femme)$/.test(n)) return 'F';
  if (/^(g|garcon|h|homme|masculin|m)$/.test(n)) return 'G';
  if (/^(a|autre)$/.test(n)) return 'A';
  return null;
}
/** Une ligne collée : « Léa M », ou des colonnes de tableur « Léa ⇥ M ⇥ F » (séparateurs : tabulation, point-virgule). */
export function parseStudentLine(l) {
  const cols = String(l).split(/\t|;/).map((x) => x.trim());
  if (cols.length > 1) {
    const [first, a = '', b = ''] = cols;
    const g = parseGender(b) || (a.length > 1 ? parseGender(a) : null);
    const st = newStudent(first, a.length === 1 ? a.toUpperCase() : '');
    if (g) st.gender = g;
    return st;
  }
  const m = /^(.*\S)\s+([A-Za-zÀ-ÿ])\.?$/.exec(l);
  return m ? newStudent(m[1].trim(), m[2].toUpperCase()) : newStudent(l, '');
}
/** Ordre de tri par genre : filles, garçons, autres, non renseignés. */
export const genderRank = (g) => ({ F: 0, G: 1, A: 2 })[g] ?? 3;

// 2.1 : repères PAP / PAI / PPS sur l'élève (simples pastilles, rien à remplir) : s.plans = ['PAP', 'PAI', 'PPS']
export const PLANS = ['PAP', 'PAI', 'PPS'];
export const plansOf = (s) => (Array.isArray(s?.plans) ? PLANS.filter((p) => s.plans.includes(p)) : []);
