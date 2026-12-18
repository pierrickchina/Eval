// 3.3 — Lots 1 et 2 (3.3.1 : Kivaou) de l'audit : chrono (seuils, « jusqu'à »), Kivaou (parcours proposé), Équipes (compétence),
// VMA (plots), Défi (note progressive), AS (export OPUS), Tournoi (passes, simulation, poules par niveau).
// Données inventées uniquement.
import test from 'node:test';
import assert from 'node:assert/strict';
import { warnAt, alertAt, untilMs } from '../js/logic/clock.js';
import * as KV from '../js/logic/kivaou.js';
import { levelScores, competenceNames } from '../js/logic/teams.js';
import * as VM from '../js/logic/vma.js';
import { baremeNote } from '../js/logic/scoring.js';
import * as AS from '../js/logic/as.js';
import * as TN from '../js/logic/tournament.js';

test('Chrono : seuils proportionnels et minuteur jusqu\'à une heure', () => {
  assert.equal(warnAt(60 * 60000), 15 * 60000); // 1 h : orange à 15 min
  assert.equal(alertAt(60 * 60000), 5 * 60000); // rouge à 5 min
  assert.equal(warnAt(4 * 60000), 60000); // 4 min : orange à 1 min (le quart)
  assert.equal(alertAt(4 * 60000), 24000); // rouge à 24 s (le dixième)
  const t = new Date(2026, 11, 18, 10, 0, 0).getTime();
  assert.equal(untilMs('10:42', t), 42 * 60000);
  assert.equal(untilMs('09:30', t), null);
  assert.equal(untilMs('', t), null);
});

test('Kivaou : dernier parcours à faire (sinon le parcours du groupe précédent reste choisi)', () => {
  const K = KV.kivaouOf({}, KV.KV_DEFAULT);
  const old = { id: 's1', date: '2026-12-01', groups: [] };
  K.sessions = [old, { id: 's2', date: '2026-12-08', groups: [] }];
  old.groups.push({ form: 'repart', course: 'rA', sids: ['ali', 'bea'], start: 1, end: 2 });
  assert.equal(KV.lastToDo(K, 'repart', ['ali', 'bea']), null, 'encore deux parcours à faire');
  old.groups.push({ form: 'repart', course: 'rB', sids: ['ali', 'bea'], start: 3, end: 4 });
  assert.equal(KV.lastToDo(K, 'repart', ['ali', 'bea']), 'rC');
  assert.equal(KV.lastToDo(K, 'repart', ['ali', 'cam']), null, 'Cam n\'a rien couru');
  // évaluation : par boucle
  old.groups.push({ form: 'eval', course: 'eA1', sids: ['eli'], start: 1, end: 2 }, { form: 'eval', course: 'eB2', sids: ['eli'], start: 3, end: 4 });
  assert.equal(KV.courseOf(K, KV.lastToDo(K, 'eval', ['eli'])).loop, 'C');
  assert.equal(KV.lastToDo(K, 'repart', []), null);
});

test('Équipes : niveau d\'après une compétence (même nom dans plusieurs évaluations)', () => {
  const cls = { id: 'c', students: [{ id: 'a', first: 'Ali', active: true }, { id: 'b', first: 'Bea', active: true }] };
  const ev = (id, cid, max, ra, rb) => ({ id, classId: 'c', date: '2026-12-0' + id.slice(1), students: cls.students, model: { competences: [{ id: cid, name: 'Passe ', max }, { id: 'z', name: 'Autre', max: 4 }] },
    results: { a: { [cid]: { score: ra } }, b: { [cid]: { score: rb } } } });
  const evals = [ev('e1', 'p1', 4, 4, 1), ev('e2', 'p2', 8, 6, 2)];
  assert.deepEqual(competenceNames(evals), ['Passe', 'Autre']);
  const m = levelScores(cls, evals, 'comp:Passe');
  assert.equal(m.get('a'), (1 + 0.75) / 2);
  assert.equal(m.get('b'), (0.25 + 0.25) / 2);
});

test('VMA : repère des plots (tour de 180 m → 11 plots, 1 plot par minute ≈ 1 km/h)', () => {
  const p = VM.plotsOf(180);
  assert.equal(p.n, 11);
  assert.ok(Math.abs(p.gap - 16.36) < 0.01);
  assert.equal(VM.plotsPerMin(8.4, 180), 8.5);
  assert.equal(VM.plotsText(8.5), '8 plots et demi');
  assert.equal(VM.plotsText(1), '1 plot');
});

test('Défi : note progressive entre deux paliers', () => {
  const B = [[100, 20], [80, 18], [60, 14], [40, 10], [20, 8], [0, 6]];
  assert.equal(baremeNote(B, 79), 14);
  assert.equal(baremeNote(B, 79, true), 17.8);
  assert.equal(baremeNote(B, 70, true), 16);
  assert.equal(baremeNote(B, 100, true), 20);
  assert.equal(baremeNote(B, 0, true), 6);
});

test('AS : export des licenciés OPUS (classe vide, « O », plusieurs activités, licence ; rien de privé gardé)', () => {
  const rows = [
    ['Numéro de licence', 'Nom', 'Prénom', 'Date de naissance', 'Catégorie', 'Email', 'Téléphone', 'Classe', 'Niveau Classe', 'Numéro JO', 'Activités UNSS', 'Droit image', 'Élève en situtation de handicap'],
    ['L-001', 'Test', 'Zoé', '01/01/2000', 'MF', 'z@exemple.fr', '0000000000', '', '4ème', 'J-77', 'Cross country, Futsal, Handball', 'O', 'N'],
    ['L-002', 'Essai', 'Léo', '01/01/2000', 'BG', '', '', '', '5ème', '', 'Boxe française savate', 'N', ''],
  ];
  const L = AS.parseInscriptions(rows);
  assert.equal(L[0].classe, '4e'); assert.equal(L[0].licence, 'L-001'); assert.equal(L[0].jo, 'J-77'); assert.ok(!('image' in L[0]), '3.6.1 : droit à l\'image d\'OPUS jamais repris');
  assert.equal(L[0].main, 'Sport collectif'); assert.deepEqual(L[0].sec, ['Futsal', 'Handball']);
  assert.equal(L[1].main, 'Boxe'); assert.ok(!('image' in L[1])); assert.ok(!('jo' in L[1])); assert.equal(L[1].initial, 'E');
  const json = JSON.stringify(L);
  for (const bad of ['0000000000', '01/01/2000', 'exemple.fr', 'Test', 'Essai']) assert.ok(!json.includes(bad), `rien de privé : ${bad}`);
  // un niveau seul ne remplace pas une classe connue
  // 3.6.1 : ce qui vient du Google Sheet n'est pas modifié par OPUS (droit à l'image, activité) ; licence et n° JO ajoutés
  const cls = { students: [{ id: 'x', first: 'Zoé', initial: 'T', classe: '4B', active: true, image: false, main: 'Tennis de table', sec: [] }] };
  AS.mergeInscriptions(cls, L);
  const z = cls.students.find((s) => s.id === 'x');
  assert.equal(z.classe, '4B'); assert.equal(z.licence, 'L-001'); assert.equal(z.jo, 'J-77'); assert.ok(!('fromLevel' in z)); assert.ok(!('opus' in z));
  assert.equal(z.image, false, 'droit à l\'image du Sheet gardé'); assert.equal(z.main, 'Tennis de table', 'activité du Sheet gardée'); assert.deepEqual(z.sec, ['Futsal', 'Handball'], 'case vide complétée');
  assert.ok(!('opus' in cls.students.find((s) => s.first === 'Léo')));
  // le Google Sheet, lui, met à jour le droit à l'image
  AS.mergeInscriptions(cls, AS.parseInscriptions([['Prénom', 'Nom', 'Classe', 'Droit à l\'image'], ['Zoé', 'Test', '4B', 'oui']]));
  assert.equal(z.image, true); assert.equal(z.jo, 'J-77');
});

const tourney = (n = 4, extra = {}) => TN.newTournament({ name: 'T', date: '2026-12-18', teams: Array.from({ length: n }, (_, i) => ({ id: `t${i}`, name: `E${i}`, color: 'rouge' })), seed: 5, ...extra });

test('Tournoi : passes réussies / ratées, annulables, sans effet sur le classement', () => {
  const t = tourney();
  const m = t.matches[0];
  TN.addPass(m, 'a', true); TN.addPass(m, 'a', true); TN.addPass(m, 'a', false); TN.addPoint(m, 'a', 1);
  assert.deepEqual(TN.matchPasses(m, 'a'), { ok: 2, ko: 1, pct: 67 });
  TN.undoPoint(m); // le point
  TN.undoPoint(m); // la passe ratée
  assert.equal(m.sa, 0);
  assert.deepEqual(TN.matchPasses(m, 'a'), { ok: 2, ko: 0, pct: 100 });
  assert.equal(TN.teamPasses(t, m.a).pct, 100);
  assert.equal(TN.teamPasses(t, 'personne').pct, null);
});

test('Tournoi : simulation (finales comprises) puis effacement', () => {
  const t = tourney(4, { settings: { finals: 'both' } });
  let x = 0; const rng = () => ((x = (x * 9301 + 49297) % 233280) / 233280);
  const n = TN.simulate(t, rng);
  assert.equal(n, t.matches.length);
  assert.ok(t.matches.every((m) => m.done && m.sim));
  assert.equal(TN.clearSim(t), n);
  assert.ok(t.matches.every((m) => !m.done && !m.sim && !m.sa && !m.sb));
  assert.ok(t.matches.filter((m) => m.phase !== 'poule').every((m) => !m.a && !m.b));
});

test('Tournoi : poules d\'après le niveau, en serpentin', () => {
  const teams = [3, 3, 2, 2, 1, 1].map((stars, i) => ({ id: `t${i}`, stars }));
  TN.levelPools(teams, ['A', 'B'], () => 0.5);
  const by = (p) => teams.filter((x) => x.pool === p).map((x) => x.stars).sort().join('');
  assert.equal(by('A'), '123'); assert.equal(by('B'), '123');
});
