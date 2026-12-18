// 2.1 — Association sportive (AS) : une classe spéciale (cls.as = true), en bas de l'accueil.
// Élève AS : { id, first, initial, gender, classe: '4A', cat?: 'B'|'M'|'A' (forcée), main: 'Sport collectif', sec: ['Futsal'],
//              image: false (pas de droit à l'image), certifs: { arbitre: {hand, futsal}, reporter, coach: {activité: niveau} },
//              tests: { futsal: note, hand: note }, cross: '' }
// Catégorie : déduite de la classe (6e, 5e : benjamins ; 4e, 3e : minimes ; « Adulte »), corrigeable à la main.
// Appels : cls.asAppels = [{ id, date, slot, sport, cat, present: [sid], at }] ; l'appel choisi devient la Séance du jour
// (les autres élèves passent « absents »), donc Équipes, Tournoi, Tables… n'utilisent que les présents.
// Équipes de compétition : cls.asTeams = [{ id, name, sport, cat, date, lieu, rdv, retour, materiel, piquenique, meteo, members: [{ sid, roles }] }]
import { uid, todayISO, now, collator } from '../util.js';
import { newActivity } from './activities.js';
import { todayOf } from './today.js';

export const AS_ACTIVITIES = [
  ['Handball', ['equipes', 'tournoi', 'chrono', 'rotation']],
  ['Futsal', ['equipes', 'tournoi', 'chrono', 'rotation']],
  ['Tennis de table', ['tables', 'md', 'montee', 'chrono', 'rotation']],
  ['Boxe', ['rings', 'md', 'boxefps', 'kabaddi', 'chrono', 'rotation']],
  ['Yoga', ['chrono', 'rotation']],
  ['Multi-sport', ['equipes', 'tournoi', 'chrono', 'rotation']],
];
/** Activités de prédilection proposées à l'inscription. Futsal et handball : principale « Sport collectif ». */
export const AS_MAIN = ['Sport collectif', 'Tennis de table', 'Boxe', 'Yoga', 'Multi-sport'];
export const AS_SPORTS = ['Futsal', 'Handball', 'Tennis de table', 'Boxe', 'Yoga', 'Multi-sport'];
export const CATS = { B: 'Benjamins', M: 'Minimes', A: 'Adultes' };
export const ARB_LEVELS = ['District', 'Départemental', 'Académique', 'National'];
export const REP_LEVELS = ['Établissement', 'District', 'Départemental', 'Académique', 'National'];
export const COACH_LEVELS = ['Établissement', 'District', 'Départemental', 'Académique', 'National'];
export const ROLES = { cap: 'Capitaine', jo: 'Jeune officiel', coach: 'Jeune coach' };
export const AS_COLOR = '#f2b796';

export function newASClass(t = now()) {
  return { id: uid(), name: 'AS', as: true, level: 'Autres', color: AS_COLOR, year: '', students: [], createdAt: t,
    activities: AS_ACTIVITIES.map(([n, tools], i) => ({ ...newActivity(n, tools, t - i), color: ['#9dcfe0', '#a9d3b0', '#ead27a', '#efb0bc', '#c2b4ec', '#9fd9c8'][i] })),
    asAppels: [], asTeams: [] };
}

/**
 * 2.7.1 · La classe AS « principale » : celle qui a le plus d'élèves (à égalité, la plus ancienne).
 * Deux appareils ont pu créer chacun une AS avant leur première synchro : on n'ouvre jamais la copie vide.
 */
export function mainAS(classes) {
  const all = classes.filter((c) => c.as && !c.deleted);
  const size = (c) => (c.students || []).length;
  return all.sort((a, b) => size(b) - size(a) || (a.createdAt || 0) - (b.createdAt || 0))[0] || null;
}
/** AS en double et vides (aucun élève, aucun appel, aucune équipe) : à retirer sans rien perdre. */
export function emptyDuplicateAS(classes) {
  const main = mainAS(classes);
  return classes.filter((c) => c.as && !c.deleted && c !== main && !(c.students || []).length && !(c.asAppels || []).length && !(c.asTeams || []).length);
}

const norm = (s) => String(s || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
/** Niveau (6, 5, 4, 3) d'une classe écrite « 4A », « 4e B », « 3ème »… ; null si adulte / inconnu. */
export const gradeOf = (classe) => { const m = String(classe || '').match(/([3-6])/); return m ? Number(m[1]) : null; };
export function catOf(s) {
  if (s.cat) return s.cat;
  if (/adulte|prof/i.test(s.classe || '')) return 'A';
  const g = gradeOf(s.classe);
  return g == null ? null : g >= 5 ? 'B' : 'M';
}
/** Code UNSS court : BG, BF, MG, MF (ou « Adulte »). */
export const catCode = (s) => { const c = catOf(s); return c === 'A' ? 'Adulte' : c ? `${c}${s.gender === 'F' ? 'F' : s.gender === 'G' ? 'G' : ''}` : ''; };
export const sportsOf = (s) => [s.main, ...(s.sec || [])].filter(Boolean);
/** L'élève fait-il ce sport ? (« Sport collectif » couvre futsal et handball ; « Tous » = tout le monde). */
export function doesSport(s, sport) {
  if (!sport || sport === 'Tous') return true;
  const L = sportsOf(s).map(norm);
  const x = norm(sport);
  if (L.includes(x)) return true;
  if ((x === 'futsal' || x === 'handball') && L.includes('sport collectif') && !(s.sec || []).length) return true;
  if (x === 'sport collectif') return L.some((y) => y === 'futsal' || y === 'handball' || y === 'sport collectif');
  return false;
}
export const inCat = (s, cat) => !cat || cat === 'all' || catOf(s) === cat;
export const expected = (s, appel) => doesSport(s, appel.sport) && inCat(s, appel.cat);

// ---------- Appels ----------
export const appelsOf = (cls) => (Array.isArray(cls.asAppels) ? cls.asAppels : (cls.asAppels = []));
export function newAppel(cls, { sport = 'Tous', cat = 'all', date = todayISO() } = {}) {
  const same = appelsOf(cls).filter((a) => a.date === date);
  const a = { id: uid(), date, slot: same.length + 1, sport, cat, present: cls.students.filter((s) => s.active !== false && expected(s, { sport, cat })).map((s) => s.id), at: now() };
  appelsOf(cls).push(a);
  return a;
}
/** L'appel choisi devient la Séance du jour : les non-présents sont « absents » pour tous les outils. */
export function applyAppel(cls, a) {
  const T = todayOf(cls);
  T.status = {};
  if (a.date !== T.date) return;
  for (const s of cls.students) if (s.active !== false && !a.present.includes(s.id)) T.status[s.id] = 'absent';
  T.appelId = a.id;
}
/** Taux de présence : présent / appels où l'élève était attendu (ou présent). */
export function asPresence(cls, sid) {
  const s = cls.students.find((x) => x.id === sid);
  const L = appelsOf(cls).filter((a) => a.present.includes(sid) || (s && expected(s, a)));
  if (!L.length) return null;
  return { here: L.filter((a) => a.present.includes(sid)).length, of: L.length, pct: Math.round((L.filter((a) => a.present.includes(sid)).length / L.length) * 100) };
}

// ---------- Import du tableau des inscriptions (export .xlsx / .csv du tableur) ----------
const yes = (v) => /^(true|vrai|oui|o|x|1|✓)$/i.test(String(v || '').trim()); // « O » : export OPUS (3.3)
/** 3.3 · Activités écrites « Cross country, Futsal, Handball » (OPUS) → activités de l'AS ; le cross est ignoré. */
const ACT_MAP = [[/futsal/, 'Futsal'], [/hand/, 'Handball'], [/tennis de table|ping/, 'Tennis de table'], [/boxe/, 'Boxe'], [/yoga/, 'Yoga'], [/multi/, 'Multi-sport']];
export function activitiesFrom(text) {
  const raw = String(text || '').trim();
  const list = [...new Set(raw.split(/[,;/]/).map((x) => ACT_MAP.find(([re]) => re.test(norm(x)))?.[1]).filter(Boolean))];
  const coll = list.filter((x) => x === 'Futsal' || x === 'Handball'), other = list.filter((x) => !coll.includes(x));
  if (coll.length) return { main: 'Sport collectif', sec: [...coll, ...other] };
  if (list.length) return { main: list[0], sec: list.slice(1) };
  return { main: /cross/i.test(raw) ? '' : raw, sec: [] }; // activité inconnue : gardée telle quelle (comme avant)
}
/** rows : lignes du tableur (1re = titres). Garde prénom + initiale, classe, catégorie, activité, droit à l'image, diplômes, numéro de licence.
 *  Ignore téléphone, date de naissance, courriel, adresse, photo, parents, santé ou handicap, paiement, liste de diffusion, maillots.
 *  3.3 : lit aussi l'export des licenciés d'OPUS (classe vide → niveau « 4ème », droit à l'image « O », plusieurs activités). */
/** 2.9 : fausse ligne (titre recopié, exemple « Prénom Nom ») : ni ajoutée à l'import, ni comptée. */
export const isPlaceholder = (s) => /^(pr[ée]nom|nom|[ée]l[èe]ve|exemple|x+)$/i.test(String(s.first || '').trim()) || /^(nom|n)$/i.test(String(s.nom || '').trim());
export function parseInscriptions(rows) {
  const hi = rows.findIndex((r) => r.some((c) => /^pr[ée]nom/i.test(String(c).trim())) && r.some((c) => /^nom$/i.test(String(c).trim())));
  if (hi < 0) throw new Error('Colonnes « Nom » et « Prénom » introuvables : choisissez l\'onglet des inscriptions.');
  const H = rows[hi].map((c) => norm(c));
  const col = (re) => H.findIndex((x) => re.test(x));
  const iN = col(/^nom$/), iP = col(/^prenom/), iC = col(/^classe/), iCat = col(/^categorie/), iA = col(/^activite/), iImg = col(/droit.*image/), iD = col(/diplome|qualification|role/), iLic = col(/licence/), iLvl = col(/^niveau.*classe/);
  // 3.6.1 : export des licenciés d'OPUS reconnu à ses colonnes ; son droit à l'image n'est jamais repris (seul le Google Sheet fait foi)
  const opus = [/^numero jo$/, /^activites unss$/, /^id licencie$/, /^compte-lol$/, /^type licence$/].some((re) => col(re) >= 0);
  const iJo = col(/^numero jo$/);
  const out = [];
  for (const r of rows.slice(hi + 1)) {
    const first = String(r[iP] || '').trim(), nom = String(r[iN] || '').trim();
    if (!first || !nom || isPlaceholder({ first, nom })) continue; // 2.9 : lignes d'en-tête répétées ou d'exemple
    const cat = String(r[iCat] || '').trim().toUpperCase();
    const gender = /^[BM]F$/.test(cat) ? 'F' : /^[BM]G$/.test(cat) ? 'G' : undefined;
    const lvl = gradeOf(iLvl >= 0 ? r[iLvl] : '');
    const classe = String(r[iC] || '').trim() || (/adulte/i.test(cat) ? 'Adulte' : '') || (lvl ? `${lvl}e` : '');
    const lic = iLic >= 0 ? String(r[iLic] || '').trim() : '';
    const jo = iJo >= 0 ? String(r[iJo] || '').trim() : '';
    const st = { first, initial: nom[0].toUpperCase(), classe, ...(gender ? { gender } : {}), ...activitiesFrom(r[iA]),
      ...(opus ? { opus: true } : { image: iImg >= 0 ? yes(r[iImg]) : true }), diplomes: iD >= 0 ? String(r[iD] || '').trim() : '', ...(lic ? { licence: lic } : {}), ...(jo ? { jo } : {}),
      ...(!String(r[iC] || '').trim() && lvl ? { fromLevel: true } : {}) };
    // catégorie écrite dans le tableau, gardée seulement si elle contredit la classe
    const c0 = /^B/.test(cat) ? 'B' : /^M/.test(cat) ? 'M' : /ADULTE/.test(cat) ? 'A' : null;
    if (c0 && c0 !== catOf(st)) st.cat = c0;
    out.push(st);
  }
  if (!out.length) throw new Error('Aucun inscrit trouvé.');
  return out;
}
/** Ajoute les nouveaux, met à jour les existants (même prénom + initiale). Retourne { added, updated }.
 *  3.6.1 : un import OPUS ne change pas ce qui est déjà rempli (Google Sheet) : il complète les cases vides et met à jour licence et n° de jeune officiel. */
export function mergeInscriptions(cls, list) {
  const key = (x) => `${norm(x.first)}|${norm(x.initial)}`;
  const have = new Map(cls.students.filter((s) => s.active !== false).map((s) => [key(s), s]));
  let added = 0, updated = 0;
  for (const x of list) {
    const s = have.get(key(x));
    const { fromLevel, opus, ...y } = x; // niveau seul (« 4e ») : ne remplace jamais une classe déjà connue (« 4B »)
    if (s && opus) {
      for (const k of ['classe', 'gender', 'main', 'diplomes', 'cat']) if (!s[k] && y[k]) s[k] = y[k];
      if (!(s.sec || []).length && (y.sec || []).length) s.sec = y.sec;
      if (y.licence) s.licence = y.licence;
      if (y.jo) s.jo = y.jo;
      updated++;
    } else if (s) { Object.assign(s, { classe: fromLevel ? s.classe || y.classe : y.classe || s.classe, gender: y.gender || s.gender, main: y.main || s.main, image: y.image, diplomes: y.diplomes || s.diplomes, licence: y.licence || s.licence, jo: y.jo || s.jo });
      if (!s.licence) delete s.licence; if (!s.jo) delete s.jo;
      if (!(s.sec || []).length) s.sec = y.sec; if (y.cat) s.cat = y.cat; updated++; }
    else { cls.students.push({ id: uid(), active: true, ...y }); added++; }
  }
  cls.students.sort((a, b) => collator.compare(a.first, b.first));
  return { added, updated };
}

// ---------- Équipes de compétition ----------
export const teamsOf = (cls) => (Array.isArray(cls.asTeams) ? cls.asTeams : (cls.asTeams = []));
export const GENRES = { G: 'garçons', F: 'filles', X: 'mixte' };
export const REPAS = {
  both: 'les élèves peuvent soit apporter un pique-nique, soit avoir déjà déjeuné avant de partir.',
  pn: 'les élèves apportent un pique-nique.',
  done: 'les élèves déjeunent avant de partir.',
  none: '',
};
/** 2.9 : nom d'une équipe d'après le sport, la catégorie et le genre : « Handball minimes G », « Futsal minimes F ». */
export function autoTeamName(t) {
  return [t.sport && t.sport !== 'Sport collectif' ? t.sport : 'Équipe', t.cat && CATS[t.cat] ? CATS[t.cat].toLowerCase() : null, t.genre === 'X' ? 'mixte' : t.genre || null].filter(Boolean).join(' ');
}
/** Nom affiché : celui écrit par l'enseignant, sinon le nom automatique (les anciens noms « Handball Minimes » suivent aussi). */
export function teamName(t) {
  const legacy = `${t.sport || ''} ${CATS[t.cat] || ''}`.trim();
  return t.name && t.name !== legacy && t.name !== 'Équipe' ? t.name : autoTeamName(t);
}
export const newTeam = (sport = 'Handball', cat = 'all') => ({ id: uid(), name: '', sport, cat, genre: 'G', date: '', lieu: '',
  rdvLieu: 'devant le collège au Pré-Saint-Gervais', rdv: '', repas: 'both', repasLieu: '', retour: '', materiel: 'la tenue de sport, des baskets d\'intérieur et une bouteille d\'eau', members: [], createdAt: now() });
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
/** « ce mercredi 18 novembre » */
export function dayText(iso) {
  if (!iso) return '';
  const d = new Date(`${iso}T12:00:00`);
  return `ce ${JOURS[d.getDay()]} ${d.getDate()} ${MOIS[d.getMonth()]}`;
}
/** Texte à copier-coller pour les familles, sur le modèle de l'enseignant. */
export function teamDefaults(t) {
  t.genre ??= 'G'; t.rdvLieu ??= 'devant le collège au Pré-Saint-Gervais'; t.repas ??= 'both'; t.repasLieu ??= '';
  if (!t.materiel || t.materiel === 'Tenue de sport, baskets, gourde') t.materiel = 'la tenue de sport, des baskets d\'intérieur et une bouteille d\'eau';
  return t;
}
/** Règle AS : handball ou futsal => activité principale « Sport collectif ». */
export function fixCollectif(s) {
  s.sec ||= [];
  if (s.sec.some((x) => x === 'Handball' || x === 'Futsal')) s.main = 'Sport collectif';
  if (/^(handball|futsal)$/i.test(s.main || '')) { const x = /futsal/i.test(s.main) ? 'Futsal' : 'Handball'; s.main = 'Sport collectif'; if (!s.sec.includes(x)) s.sec.unshift(x); }
  return s;
}
/** nameOf(sid) → « Ali Z. » : la liste des élèves convoqués suit l'annonce (2.3). */
export function teamText(t, nameOf = null) {
  const sport = String(t.sport || '').toLowerCase();
  const cat = t.cat && CATS[t.cat] && t.cat !== 'A' ? ` ${CATS[t.cat].toLowerCase().replace(/s$/, 's')}` : '';
  const genre = t.genre && GENRES[t.genre] && t.genre !== 'X' ? ` ${GENRES[t.genre]}` : '';
  const de = /^[aeiouyéè]/i.test(sport) ? 'd\'' : 'de ';
  const L = ['Bonjour à tous et toutes,'];
  L.push(`Nous emmenons une équipe ${de}${sport}${cat}${genre} à un match${t.date ? ` ${dayText(t.date)}` : ''}${t.lieu ? ` (${t.lieu})` : ''}.`);
  const names = nameOf ? (t.members || []).map((m) => nameOf(m.sid)).filter(Boolean) : [];
  if (names.length) L.push(`Élèves convoqués : ${names.join(', ')}`.replace(/\.?$/, '.')); // pas de double point après « P. »
  L.push('Organisation :');
  if (t.rdv || t.rdvLieu) L.push(`- Rendez-vous${t.rdvLieu ? ` ${t.rdvLieu}` : ''}${t.rdv ? ` à ${t.rdv}` : ''}.`);
  if (t.repas && REPAS[t.repas]) L.push(`- Repas : ${REPAS[t.repas]}${t.repasLieu && t.repas !== 'done' ? ` Ceux qui ont un pique-nique le mangeront à l'arrivée ${t.repasLieu}.` : ''}`);
  if (t.retour) L.push(`- Retour prévu ${t.retour}.`);
  L.push('');
  L.push('Merci à tous de me confirmer votre présence en répondant à ce mail dès que possible.');
  if (t.materiel) L.push(`Pensez à prévoir ${t.materiel}.`);
  L.push('Cordialement');
  return L.join('\n').replace(/ {2,}/g, ' ');
}
