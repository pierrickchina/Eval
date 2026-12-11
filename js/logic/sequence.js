// 2.1 — Séquence d'une activité (inspirée de la « Trame EPS ») et fiche séance ; journal de la classe et fin de séance.
//
// act.sequence = {
//   on: true,                       // séquence utilisée (sinon l'outil reste discret)
//   title, filRouge,                // fil rouge et plan de séquence : le cœur de la fiche
//   securite, evaluation, fps,      // textes libres (la sécurité et la FPS du Parcours de formation s'affichent en plus)
//   seances: [{ id, n, objectif, situation, role, evalPts, fiche: FICHE, doneAt }],
// }
// FICHE = { but, critere, deroule: [{ id, temps, quoi, orga, consignes }], enAction, change, aReprendre, aAjuster }
//
// Classe : cls.profile = { appui, vigilances, suivre }  (caractéristiques de la classe, communes à toutes les séquences)
//          cls.journal = [{ date, actId, seanceId, n, notes, next, absent: [sid], inapte: [sid], present }]
//          cls.today.draft = { now, next } (brouillon de la séance) ; cls.today.actId (activité du jour)
import { uid, todayISO } from '../util.js';

export const FICHE_FIELDS = [
  ['but', 'But'], ['critere', 'Critère de réussite'],
];
export const BILAN_FIELDS = [
  ['enAction', 'En action / changé en cours de route'], ['aReprendre', 'À reprendre'], ['aAjuster', 'À ajuster pour la séance suivante'],
];
export const PLAN_FIELDS = [
  ['objectif', 'Objectif'], ['situation', 'Situation clé'], ['role', 'Rôle / outil nouveau'], ['evalPts', 'Points d\'évaluation'],
];
export const PROFILE_FIELDS = [
  ['appui', 'Points d\'appui'], ['vigilances', 'Vigilances'], ['suivre', 'Élèves à suivre (PAI, PAP, inaptes et leur rôle…)'],
];

export const emptyFiche = () => ({ but: '', critere: '', deroule: [], enAction: '', change: '', aReprendre: '', aAjuster: '' });
export const newSeance = (n) => ({ id: uid(), n, objectif: '', situation: '', role: '', evalPts: '', fiche: emptyFiche(), doneAt: null });
export const newStep = () => ({ id: uid(), temps: '', quoi: '', orga: '', consignes: '' });

export function newSequence(count = 9) {
  return { on: true, title: '', filRouge: '', securite: '', evaluation: '', fps: '', seances: Array.from({ length: count }, (_, i) => newSeance(i + 1)), createdAt: Date.now() };
}
export const sequenceOf = (act) => (act?.sequence && act.sequence.on !== false ? act.sequence : null);

const filled = (v) => (Array.isArray(v) ? v.some((x) => Object.entries(x).some(([k, y]) => k !== 'id' && String(y || '').trim())) : !!String(v || '').trim());
/** La fiche séance a-t-elle quelque chose à afficher ? */
export const ficheHasContent = (f) => !!f && [...FICHE_FIELDS.map(([k]) => f[k]), f.deroule].some(filled);
export const seanceHasContent = (s) => !!s && (PLAN_FIELDS.some(([k]) => filled(s[k])) || ficheHasContent(s.fiche));
export const isFilled = filled;

/** Séance du jour : celle terminée aujourd'hui, sinon la première non terminée. */
export function currentSeance(seq, d = todayISO()) {
  if (!seq?.seances?.length) return null;
  return seq.seances.find((s) => s.doneAt === d) || seq.seances.find((s) => !s.doneAt) || null;
}
/** Dernière séance terminée avant aujourd'hui (pour « À ajuster » rappelé à la séance suivante). */
export function previousSeance(seq, d = todayISO()) {
  const done = (seq?.seances || []).filter((s) => s.doneAt && s.doneAt < d).sort((a, b) => (a.doneAt < b.doneAt ? 1 : -1) || b.n - a.n);
  return done[0] || null;
}

export const profileOf = (cls) => (cls.profile ??= { appui: '', vigilances: '', suivre: '' });
export const journalOf = (cls) => (Array.isArray(cls.journal) ? cls.journal : (cls.journal = []));

/** Rappel « pour cette séance » : la dernière note « pour la prochaine fois » d'une séance passée (même activité de préférence). */
export function reminderFor(cls, actId, d = todayISO()) {
  const past = journalOf(cls).filter((j) => j.date < d && String(j.next || '').trim()).sort((a, b) => (a.date < b.date ? 1 : -1));
  return past.find((j) => j.actId === actId) || past[0] || null;
}

/**
 * Fin de séance : enregistre l'appel du jour et le bilan dans le journal ; si une séance de la séquence est en cours,
 * complète sa fiche (en action, à reprendre, à ajuster) et la marque terminée.
 * statusOf(sid) → 'present' | 'absent' | 'inapte'. Retourne l'entrée du journal.
 */
export function endSession(cls, { act, students, statusOf, notes = '', next = '', aReprendre = '', tools = [], d = todayISO() }) {
  const absent = [], inapte = [];
  for (const s of students) { const st = statusOf(s.id); if (st === 'absent') absent.push(s.id); else if (st === 'inapte') inapte.push(s.id); }
  const seq = sequenceOf(act);
  const se = seq ? currentSeance(seq, d) : null;
  const J = journalOf(cls);
  const i = J.findIndex((j) => j.date === d && j.actId === (act?.id || null));
  const entry = { date: d, actId: act?.id || null, seanceId: se?.id || null, n: se?.n || null, notes, next, aReprendre, tools, absent, inapte, present: students.length - absent.length - inapte.length, at: Date.now() };
  if (i >= 0) J[i] = entry; else J.push(entry);
  if (se) {
    se.fiche ??= emptyFiche();
    se.fiche.enAction = notes; se.fiche.aReprendre = aReprendre; se.fiche.aAjuster = next;
    se.doneAt = d;
    se.toolsUsed = tools; // 3.0 : journal simple, les outils utilisés ce jour-là
  }
  if (cls.today) { cls.today.draft = { now: '', next: '' }; cls.today.open = []; } // 3.0 : les onglets d'outils ouverts depuis la séance sont rangés
  return entry;
}

// ---------- Import / export (fichier de séquence préparé à l'avance) ----------
export const SEQ_FILE = 'peps-sequence';
export function exportSequence(act, level = '') {
  return { type: SEQ_FILE, version: 1, activity: act.name, level, sequence: JSON.parse(JSON.stringify(act.sequence || newSequence())) };
}
/** Lit un fichier de séquence (objet JSON). Les identifiants sont refaits ; les dates de fin effacées. */
export function parseSequenceFile(obj) {
  const list = Array.isArray(obj) ? obj : obj?.type === SEQ_FILE ? [obj] : Array.isArray(obj?.sequences) ? obj.sequences : null;
  if (!list?.length) throw new Error('Ce fichier n\'est pas une séquence PEPS.');
  return list.map((x) => {
    const s = x.sequence || x;
    const seq = { ...newSequence(0), ...s, on: true };
    seq.seances = (s.seances || []).map((se, i) => ({ ...newSeance(i + 1), ...se, id: uid(), n: se.n || i + 1, doneAt: null,
      fiche: { ...emptyFiche(), ...(se.fiche || {}), deroule: (se.fiche?.deroule || []).map((st) => ({ ...newStep(), ...st, id: uid() })) } }));
    return { activity: x.activity || '', level: x.level || '', sequence: seq };
  });
}
