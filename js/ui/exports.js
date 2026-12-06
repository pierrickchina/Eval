// 2.1 — Exports en tableur (.xlsx, un onglet par tableau, titres en gras) : à ouvrir dans Google Sheets.
// Sur la tablette, le fichier passe par « Partager » (Drive, Gmail…) ; sinon il est téléchargé.
import { app } from '../app.js';
import { toast } from './dom.js';
import { makeXlsx } from '../import/xlsxWrite.js';
import { collator, fmtDate } from '../util.js';
import { studentLabel } from '../data/schema.js';
import { activitiesOf } from '../logic/activities.js';
import { studentTotals } from '../logic/scoring.js';
import { overview, KINDS as LADDER } from '../logic/ladder.js';
import { journalOf } from '../logic/sequence.js';
import { classRanking } from '../logic/interclasses.js';
import { standings } from '../logic/tournament.js';

const r2 = (v) => (v == null ? '' : Math.round(v * 100) / 100);

/** Partage (ou télécharge) un classeur. */
export async function shareXlsx(filename, sheets) {
  const blob = makeXlsx(sheets);
  const name = filename.replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim() + '.xlsx';
  const file = new File([blob], name, { type: blob.type });
  try {
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: name }); return; }
  } catch (e) { if (e?.name === 'AbortError') return; }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
  toast('Tableur enregistré : ouvrez-le dans Google Sheets (ou Excel).');
}

const students = (cls) => cls.students.filter((s) => s.active !== false).sort((a, b) => collator.compare(studentLabel(a), studentLabel(b)));

/** Tout ce qui se lit en tableau dans une classe : notes, présences, puis les résultats de chaque activité. */
export function classSheets(cls) {
  const list = students(cls);
  const sheets = [];
  // Notes
  const evs = app.repo.list('evaluations').filter((e) => e.classId === cls.id && !e.deleted).sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  if (evs.length) {
    sheets.push({ name: 'Notes', rows: [['Élève', ...evs.map((e) => `${e.title || e.model?.activity || 'Évaluation'}${e.date ? ` (${fmtDate(e.date)})` : ''}`)],
      ...list.map((s) => [studentLabel(s), ...evs.map((e) => { const t = studentTotals(e, s.id); return t.status !== 'present' ? (t.status === 'absent' ? 'ABS' : 'INAP') : t.noScore ? '' : r2(t.final ?? t.provisional); })])] });
  }
  // Présences (journal des fins de séance)
  const J = journalOf(cls).filter((j) => Array.isArray(j.absent)).sort((a, b) => (a.date < b.date ? -1 : 1));
  if (J.length) {
    const actName = (id) => activitiesOf(cls).find((a) => a.id === id)?.name || '';
    sheets.push({ name: 'Présences', rows: [['Élève', ...J.map((j) => `${fmtDate(j.date)}${j.actId ? ` · ${actName(j.actId)}` : ''}`), 'Présences', 'Taux'],
      ...list.map((s) => { const cells = J.map((j) => (j.absent.includes(s.id) ? 'Absent' : j.inapte?.includes(s.id) ? 'Inapte' : 'Présent')); const here = cells.filter((x) => x !== 'Absent').length;
        return [studentLabel(s), ...cells, `${here}/${J.length}`, `${Math.round((here / J.length) * 100)} %`]; })] });
    sheets.push({ name: 'Bilans de séance', rows: [['Date', 'Activité', 'Séance', 'En action / changé', 'À reprendre', 'Pour la prochaine fois'],
      ...J.map((j) => [fmtDate(j.date), actName(j.actId), j.n ? `S${j.n}` : '', j.notes || '', j.aReprendre || '', j.next || ''])] });
  }
  for (const act of activitiesOf(cls)) {
    for (const kind of ['tables', 'rings']) {
      const L = act.ladders?.[kind];
      if (!L?.sessions?.length) continue;
      const { sessions, rows } = overview(L, list.map((s) => s.id));
      const byId = new Map(list.map((s) => [s.id, s]));
      sheets.push({ name: `${LADDER[kind].label} ${act.name}`, rows: [['Élève', ...sessions.map((s) => fmtDate(s.date)), 'Niveau moyen (0 = haut)'],
        ...rows.map((r) => [studentLabel(byId.get(r.sid)), ...r.cells.map((x) => (!x ? '' : x.inapte ? 'inapte' : `${LADDER[kind].abbr}${x.n}${x.rank ? ` (${x.rank}e/${x.of})` : ''}`)), r.level == null ? '' : r2(r.level)])] });
    }
    const V = act.vma?.results;
    if (V && Object.keys(V).length) sheets.push({ name: `VMA ${act.name}`, rows: [['Élève', 'Palier', 'VMA (km/h)'], ...list.filter((s) => V[s.id]).map((s) => [studentLabel(s), V[s.id].stage, V[s.id].vma])] });
    if (act.defi?.sessions?.length) sheets.push(...defiSheets(act.defi, act.name));
    if (act.raquettes) sheets.push(...raquetteSheets(act.raquettes, list, act.name));
  }
  return sheets;
}

export function defiSheets(D, label = '') {
  const S = D.settings;
  return [{ name: `Défi ${label}`.trim(), rows: [['Date', 'Exercice', 'Objectif', ...Array.from({ length: S.groups }, (_, g) => `Groupe ${g + 1}`), 'Total'],
    ...D.sessions.flatMap((s) => S.exercises.map((e) => { const v = Array.from({ length: S.groups }, (_, g) => Number(s.results?.[g]?.[e.id]) || 0); return [fmtDate(s.date), e.name, e.goal, ...v, v.reduce((a, b) => a + b, 0)]; }))] }];
}
export function raquetteSheets(D, list, label = '') {
  const STATES = { ok: 'Bon état', watch: 'À surveiller', bad: 'Abîmée', out: 'Cassée', lost: 'Perdue' };
  const name = (sid) => { const s = list.find((x) => x.id === sid); return s ? studentLabel(s) : ''; };
  return [
    { name: `Raquettes ${label}`.trim(), rows: [['Raquette', 'Élève', 'Dernier état', 'Date'], ...Array.from({ length: D.total }, (_, i) => i + 1).map((n) => {
      const L = D.log.filter((x) => x.n === n).at(-1); const owner = Object.entries(D.num).find(([, x]) => x === n)?.[0];
      return [n, owner ? name(owner) : '', L ? STATES[L.state] : '', L ? fmtDate(L.date) : '']; })] },
    { name: `Prêts ${label}`.trim(), rows: [['Date', 'Raquette', 'Élève', 'État'], ...D.log.map((x) => [fmtDate(x.date), x.n, x.repair ? '(réparée)' : name(x.sid), STATES[x.state]])] },
  ];
}
export function interclassesSheets(rec) {
  const name = (t, id) => t.teams.find((x) => x.id === id)?.name || '';
  return [
    { name: 'Classement des classes', rows: [['Rang', 'Classe', 'Points'], ...classRanking(rec).map((c) => [c.rank, c.name || c.label || c.id, c.pts])] },
    ...rec.ts.map((t, i) => ({ name: t.name || `Tournoi ${i + 1}`, rows: [['Équipe', 'Joués', 'Gagnés', 'Nuls', 'Perdus', 'Pour', 'Contre', 'Diff.', 'Points'],
      ...standings(t).map((r) => [name(t, r.id), r.played, r.w, r.d, r.l, r.pf, r.pa, r.diff, r.pts])] })),
    ...rec.ts.map((t, i) => ({ name: `Matchs ${t.name || i + 1}`, rows: [['Équipe A', 'Score A', 'Score B', 'Équipe B'], ...t.matches.filter((m) => m.done).map((m) => [name(t, m.a), m.sa ?? '', m.sb ?? '', name(t, m.b)])] })),
  ];
}

/** AS : inscrits (sans données personnelles sensibles) et appels. */
export function asSheets(cls) {
  const list = students(cls);
  const A = (cls.asAppels || []).slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.slot - b.slot));
  const cat = (s) => { const c = s.cat || (/adulte/i.test(s.classe || '') ? 'A' : (() => { const m = String(s.classe || '').match(/([3-6])/); return m ? (Number(m[1]) >= 5 ? 'B' : 'M') : ''; })()); return c === 'A' ? 'Adulte' : c ? `${c}${s.gender === 'F' ? 'F' : s.gender === 'G' ? 'G' : ''}` : ''; };
  const cert = (s) => { const X = s.certifs || {}; return [X.arbitre?.hand && `JA hand ${X.arbitre.hand}`, X.arbitre?.futsal && `JA futsal ${X.arbitre.futsal}`, X.reporter && `Reporter ${X.reporter}`, ...Object.entries(X.coach || {}).filter(([, v]) => v).map(([k, v]) => `Coach ${k} ${v}`)].filter(Boolean).join(', '); };
  return [
    { name: 'Inscrits', rows: [['Élève', 'Classe', 'Catégorie', 'Activité principale', 'Autres activités', 'Droit image', 'Certifications', 'Test futsal', 'Test hand', 'Cross', 'Présences'],
      ...list.map((s) => { const L = A.filter((a) => a.present.includes(s.id)).length; return [studentLabel(s), s.classe || '', cat(s), s.main || '', (s.sec || []).join(', '), s.image === false ? 'non' : 'oui', cert(s), s.tests?.futsal ?? '', s.tests?.hand ?? '', s.cross || '', A.length ? `${L}/${A.length}` : '']; })] },
    { name: 'Appels', rows: [['Élève', ...A.map((a) => `${fmtDate(a.date)}${a.slot > 1 ? ` (${a.slot})` : ''} ${a.sport}`)], ...list.map((s) => [studentLabel(s), ...A.map((a) => (a.present.includes(s.id) ? 'P' : ''))])] },
    { name: 'Compétitions', rows: [['Équipe', 'Sport', 'Date', 'Lieu', 'Élève', 'Rôles'], ...(cls.asTeams || []).flatMap((t) => t.members.map((m) => [t.name, t.sport, t.date ? fmtDate(t.date) : '', t.lieu || '', studentLabel(list.find((x) => x.id === m.sid) || { first: '?' }), (m.roles || []).join(', ')]))] },
  ];
}
