import { disambiguate } from '../data/schema.js';
// 2.1 — Import d'une classe depuis l'export CSV de Pronote (liste des élèves).
// Colonnes reconnues : « Élèves » (NOM Prénom), « Sexe » (Masculin / Féminin) ; PAP, PAI, PPS repérés dans n'importe quelle colonne.
// Seuls le prénom et l'INITIALE du nom sont gardés (jamais le nom complet), ni la date de naissance, ni l'adresse.

/** Découpe une ligne CSV (séparateur ; ou ,) en tenant compte des guillemets. */
export function splitCsv(line, sep = ';') {
  const out = []; let cur = '', q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) { if (ch === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true;
    else if (ch === sep) { out.push(cur); cur = ''; }
    else cur += ch;
  }
  out.push(cur);
  return out.map((x) => x.trim());
}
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
/** Texte de l'export → [{ first, initial, gender, plans }] (erreur explicite si le format n'est pas reconnu). */
export function parsePronote(text) {
  const lines = String(text || '').replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
  if (!lines.length) throw new Error('Fichier vide.');
  const sep = (lines[0].match(/;/g) || []).length >= (lines[0].match(/,/g) || []).length ? ';' : ',';
  const head = splitCsv(lines[0], sep).map((x) => x.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''));
  const iName = head.findIndex((x) => /^eleves?$|^nom/.test(x));
  const iSex = head.findIndex((x) => /^sexe|genre/.test(x));
  const iFirst = head.findIndex((x) => /^prenom/.test(x));
  if (iName < 0) throw new Error('Colonne « Élèves » introuvable : exportez la liste des élèves depuis Pronote (CSV).');
  const out = [];
  for (const line of lines.slice(1)) {
    const c = splitCsv(line, sep);
    const n = iFirst >= 0 ? { first: c[iFirst], initial: (c[iName] || '').trim()[0]?.toUpperCase() || '', last: (c[iName] || '').trim() } : splitFull(c[iName]);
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
/** Lit un fichier (UTF-8, sinon Windows-1252 comme les vieux exports). */
export async function readTextFile(file) {
  const buf = await file.arrayBuffer();
  const u = new TextDecoder('utf-8').decode(buf);
  return u.includes('�') ? new TextDecoder('windows-1252').decode(buf) : u;
}
