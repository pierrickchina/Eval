// 2.2 · Import de la « Trame EPS » remplie sur ordinateur (Google Docs → Fichier › Télécharger › .docx).
// On lit les tableaux du .docx (zip + XML, sans bibliothèque) et on les range dans la séquence PEPS :
// en-tête (classe, APSA), caractéristiques de la classe, fil rouge, plan des séances (S1…S9),
// sécurité, évaluation, FPS, puis chaque « FICHE SÉANCE » (but, critère, déroulé, en action, bilan).
import { readZipDirectory } from './xlsx.js';
import { newSequence, newSeance, newStep, emptyFiche } from '../logic/sequence.js';

const decode = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&amp;/g, '&');

/** Texte d'un paragraphe Word (<w:p>) : runs, tabulations, retours à la ligne. */
function paraText(p) {
  let out = '';
  for (const m of p.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\/>|<w:br[^>]*\/>/g)) {
    if (m[1] != null) out += decode(m[1]); else if (m[0].startsWith('<w:tab')) out += ' '; else out += '\n';
  }
  return out;
}

/** Tableaux du document : tableau → lignes → cellules → paragraphes (texte). Les tableaux imbriqués sont aplatis. */
export function tablesFromXml(xml) {
  const tables = [];
  // découpe au niveau supérieur : on suit la profondeur des <w:tbl>
  const re = /<w:tbl>|<w:tbl\s[^>]*>|<\/w:tbl>/g;
  let depth = 0, start = -1, m;
  while ((m = re.exec(xml))) {
    if (m[0].startsWith('</')) { depth--; if (depth === 0 && start >= 0) { tables.push(xml.slice(start, m.index)); start = -1; } }
    else { if (depth === 0) start = m.index; depth++; }
  }
  return tables.map((t) => [...t.matchAll(/<w:tr[\s>][\s\S]*?<\/w:tr>/g)].map((tr) =>
    [...tr[0].matchAll(/<w:tc[\s>][\s\S]*?<\/w:tc>/g)].map((tc) => [...tc[0].matchAll(/<w:p[\s>][\s\S]*?<\/w:p>|<w:p\/>/g)].map((p) => paraText(p[0])))));
}

export async function readDocxTables(arrayBuffer) {
  const files = readZipDirectory(new Uint8Array(arrayBuffer));
  const doc = files.get('word/document.xml');
  if (!doc) throw new Error('Ce fichier n\'est pas un document Word (.docx).');
  return tablesFromXml(new TextDecoder().decode(await doc()));
}

// ---------- Rangement dans la séquence ----------
const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, '\'').replace(/\s+/g, ' ').trim().toUpperCase();
const clean = (s) => String(s || '').replace(/\r/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

/** Une cellule « étiquette + contenu » : renvoie [étiquette reconnue, contenu]. */
function labelled(cell, labels) {
  const full = cell.join('\n');
  const N = norm(full);
  for (const L of labels) {
    const nl = norm(L);
    if (!N.startsWith(nl)) continue;
    // on retire l'étiquette (même collée au contenu : « CLASSE6e »)
    let i = 0, k = 0; const src = full;
    while (k < nl.length && i < src.length) { const c = norm(src[i]); if (!c || c === ' ') { if (nl[k] === ' ') k++; i++; continue; } if (c === nl[k]) { k++; i++; } else break; }
    return [L, clean(src.slice(i).replace(/^\s*[:·-]?\s*/, ''))];
  }
  return null;
}
const firstNorm = (cell) => norm(cell.join(' '));
const starts = (cell, ...L) => L.some((x) => firstNorm(cell).startsWith(norm(x)));

const DEFAULT_QUOI = ['accueil, securite', 'echauffement', 'bilan avec les eleves'];

/**
 * @param tables résultat de readDocxTables
 * @returns {{ activity, level, profile: {appui, vigilances, suivre}, sequence }}
 */
export function trameToSequence(tables) {
  const seq = newSequence(0);
  const out = { activity: '', level: '', profile: {}, sequence: seq };
  let count = 0;
  const seance = (n) => { while (seq.seances.length < n) seq.seances.push(newSeance(seq.seances.length + 1)); return seq.seances[n - 1]; };
  let cur = null; let ficheN = 0;
  for (const rows of tables) {
    if (!rows.length) continue;
    const head = rows[0];
    const one = head.length === 1 && rows.length === 1 ? head[0] : null;
    if (starts(head[0] || [], 'FICHE SEQUENCE')) {
      for (const cell of head.slice(1)) {
        const x = labelled(cell, ['CLASSE', 'APSA', 'NB SEANCES', 'NB SÉANCES']);
        if (!x) continue;
        if (x[0] === 'CLASSE') out.level = (x[1].match(/[3-6]e/) || [x[1]])[0];
        else if (x[0] === 'APSA') out.activity = x[1];
        else count = parseInt(x[1], 10) || 0;
      }
    } else if (starts(head[0] || [], 'LA CLASSE')) {
      const keys = ['appui', 'vigilances', 'suivre'];
      head.forEach((cell, i) => { const v = clean(cell.slice(1).join('\n')) || (labelled(cell, ['LA CLASSE · POINTS D\'APPUI', 'VIGILANCES', 'À SUIVRE · PAI / PAP, inaptes → rôle']) || [])[1]; if (keys[i] && v) out.profile[keys[i]] = v; });
      rows.slice(1).forEach((r) => r.forEach((cell, i) => { const v = clean(cell.join('\n')); if (keys[i] && v) out.profile[keys[i]] = [out.profile[keys[i]], v].filter(Boolean).join('\n'); }));
    } else if (one && starts(one, 'FIL ROUGE')) seq.filRouge = labelled(one, ['FIL ROUGE'])[1];
    else if (one && starts(one, 'SECURITE')) seq.securite = labelled(one, ['SÉCURITÉ', 'SECURITE'])[1];
    else if (one && starts(one, 'EVALUATION')) seq.evaluation = labelled(one, ['ÉVALUATION', 'EVALUATION'])[1];
    else if (one && starts(one, 'FPS')) seq.fps = labelled(one, ['FPS'])[1];
    else if (starts(head[0] || [], 'SEANCE') && head.length >= 4) {
      // plan de séquence : S1 | objectif | situation clé | rôle / outil | points d'éval.
      for (const r of rows.slice(1)) {
        const n = parseInt(String(r[0]?.join('')).replace(/\D/g, ''), 10); if (!n) continue;
        const [objectif, situation, role, evalPts] = r.slice(1).map((c) => clean(c.join('\n')));
        if ([objectif, situation, role, evalPts].some(Boolean) || n <= count) Object.assign(seance(n), { objectif: objectif || '', situation: situation || '', role: role || '', evalPts: evalPts || '' });
      }
    } else if (starts(head[0] || [], 'FICHE SEANCE')) {
      ficheN++;
      const sc = head.map((c) => labelled(c, ['SÉANCE', 'SEANCE'])).find((x) => x && /\d/.test(x[1]));
      const n = sc ? parseInt(sc[1].replace(/\D/g, ''), 10) : ficheN;
      cur = seance(n).fiche ||= emptyFiche();
    } else if (cur && starts(head[0] || [], 'BUT DE LA SEANCE')) {
      cur.but = labelled(head[0], ['BUT DE LA SÉANCE', 'BUT DE LA SEANCE'])[1];
      if (head[1]) cur.critere = (labelled(head[1], ['CRITÈRE DE RÉUSSITE', 'CRITERE DE REUSSITE']) || ['', clean(head[1].join('\n'))])[1];
    } else if (cur && starts(head[0] || [], 'TEMPS')) {
      const steps = rows.slice(1).map((r) => {
        const [temps, quoi, orga, consignes, pm] = r.map((c) => clean(c.join('\n')));
        return { ...newStep(), temps: temps || '', quoi: quoi || '', orga: orga || '', consignes: [consignes, pm ? `(+/− ${pm})` : ''].filter(Boolean).join(' ') };
      }).filter((s) => s.temps || s.quoi || s.orga || s.consignes);
      // une trame vide (seulement « Accueil », « Échauffement », « Bilan ») n'est pas importée
      const real = steps.some((s) => s.temps || s.orga || s.consignes || (s.quoi && !DEFAULT_QUOI.includes(norm(s.quoi).toLowerCase())));
      if (real) cur.deroule = steps;
    } else if (cur && starts(head[0] || [], 'EN ACTION')) {
      cur.enAction = labelled(head[0], ['EN ACTION'])[1];
      if (head[1]) cur.change = labelled(head[1], ['CHANGÉ EN COURS DE ROUTE', 'CHANGE EN COURS DE ROUTE'])?.[1] || '';
    } else if (cur && starts(head[0] || [], 'BILAN')) {
      const get = (i, L) => (head[i] ? labelled(head[i], L)?.[1] || '' : '');
      const bilan = get(0, ['BILAN']), rep = get(1, ['À REPRENDRE', 'A REPRENDRE']), suivre = get(2, ['ÉLÈVES / GROUPES À SUIVRE', 'ELEVES / GROUPES A SUIVRE']), aj = get(3, ['À AJUSTER EN S+1', 'A AJUSTER EN S+1']);
      cur.aReprendre = [bilan && `Bilan : ${bilan}`, rep, suivre && `Élèves / groupes à suivre : ${suivre}`].filter(Boolean).join('\n');
      cur.aAjuster = aj;
    }
  }
  if (count > seq.seances.length) seance(count);
  if (!seq.seances.length) seance(9);
  return out;
}
