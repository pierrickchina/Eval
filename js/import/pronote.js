import { disambiguate } from '../data/schema.js';
import { parseCSV, decodeText } from './csv.js';
import { readXlsx } from './xlsx.js';
// 2.1 — Import d'une classe depuis l'export CSV de Pronote (liste des élèves).
// Colonnes reconnues : « Élèves » (NOM Prénom), « Sexe » (Masculin / Féminin) ; PAP, PAI, PPS repérés dans n'importe quelle colonne.
// Seuls le prénom et l'INITIALE du nom sont gardés (jamais le nom complet), ni la date de naissance, ni l'adresse.

const isUpperWord = (w) => /\p{L}/u.test(w) && w === w.toUpperCase() && w !== w.toLowerCase();
/** « BOUDANE DARTOIS Adam » → { first: 'Adam', initial: 'B' } ; « Isaac Koné » (sans majuscules) → dernier mot = prénom. */
export const splitName = (full) => { const r = splitFull(full); if (r) delete r.last; return r; };
function splitFull(full) { // garde le nom (« last ») le temps de distinguer les homonymes, jamais plus
  const words = String(full || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return null;
  let k = 0; while (k < words.length && isUpperWord(words[k].replace(/[-'’.]/g, ''))) k++;
  if (k === 0 || k === words.length) { // pas de NOM en capitales : on suppose « Nom Prénom »
    if (words.length === 1) return { first: words[0], initial: '' };
    return { first: words.slice(1).join(' '), initial: words[0][0].toUpperCase(), last: words[0] };
  }
  return { first: words.slice(k).join(' '), initial: words[0][0].toUpperCase(), last: words.slice(0, k).join(' ') };
}
const norm = (x) => String(x || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const isName = (x) => /^eleves?$|^noms?\b/.test(x), isFirst = (x) => /^prenoms?\b/.test(x);
/** Texte ou lignes → { rows, at } : at = ligne des titres (les 10 premières lignes sont regardées), -1 si absente. */
function table(input) {
  let rows = input;
  if (typeof input === 'string') {
    const text = input.replace(/^\uFEFF/, '').trimStart();
    const first = text.split(/\r?\n/, 1)[0];
    rows = parseCSV(text, [';', '\t', ','].sort((x, y) => first.split(y).length - first.split(x).length)[0]);
  }
  return { rows, at: rows.slice(0, 10).findIndex((l) => l.some((x) => isName(norm(x)) || isFirst(norm(x)))) };
}
/** Le texte collé vient-il de Pronote (ligne de titres reconnue) ? */
export const looksLikePronote = (text) => table(text).at >= 0;
/** Export (texte, ou lignes d'un classeur Excel) → [{ first, initial, gender, plans }] (erreur explicite si le format n'est pas reconnu). */
export function parsePronote(input) {
  const { rows, at } = table(input);
  if (!rows.length) throw new Error('Fichier vide.');
  if (at < 0) throw new Error('Colonne « Élèves » introuvable : exportez la liste des élèves depuis Pronote (CSV), avec sa ligne de titres.');
  const head = rows[at].map(norm);
  const iName = head.findIndex(isName), iFirst = head.findIndex(isFirst);
  const iSex = head.findIndex((x) => /^sexe|genre/.test(x));
  const body = rows.slice(at + 1).map((l) => l.map((x) => String(x || '').trim()));
  // 3.6.2 : que des noms en capitales et pas de prénom → on refuse, plutôt que d'enregistrer des noms de famille à la place des prénoms
  const full = body.map((l) => l[iName]).filter(Boolean);
  if (iFirst < 0 && full.length && full.every((x) => x === x.toUpperCase())) throw new Error('Ce fichier ne contient que les noms de famille, sans les prénoms : rien n\'a été importé. Refaites l\'export depuis Pronote et choisissez le fichier directement.');
  const out = [];
  for (const c of body) {
    const n = iFirst >= 0 ? { first: c[iFirst], initial: (c[iName] || '')[0]?.toUpperCase() || '', last: c[iName] || '' } : splitFull(c[iName]);
    if (!n?.first) continue;
    const sx = (c[iSex] || '').toLowerCase();
    const gender = /^m|gar/.test(sx) ? 'G' : /^f/.test(sx) ? 'F' : undefined;
    const all = c.join(' ').toUpperCase();
    const plans = ['PAP', 'PAI', 'PPS'].filter((p) => new RegExp(`\\b${p}\\b`).test(all));
    out.push({ first: n.first, initial: n.initial, last: n.last, ...(gender ? { gender } : {}), ...(plans.length ? { plans } : {}) });
  }
  if (!out.length) throw new Error('Aucun élève trouvé dans le fichier.');
  disambiguate(out); // 3.0 : homonymes → 2 lettres du nom ; puis le nom est oublié (prénom + initiale seulement)
  for (const x of out) delete x.last;
  return out;
}
/** Fichier choisi (CSV de tout type, ou classeur Excel .xlsx) → élèves. */
export async function readPronoteFile(file) {
  const buf = await file.arrayBuffer();
  const [b0, b1] = new Uint8Array(buf);
  if (b0 === 0x50 && b1 === 0x4B) { const sheets = await readXlsx(buf); return parsePronote((sheets.find((x) => table(x.rows).at >= 0) || sheets[0]).rows); }
  if (b0 === 0xD0 && b1 === 0xCF) throw new Error('Ancien classeur Excel (.xls) : choisissez plutôt le fichier CSV de Pronote, ou enregistrez-le en .xlsx.');
  return parsePronote(decodeText(buf));
}
