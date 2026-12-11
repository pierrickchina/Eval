// Tests 2.1 : Séance du jour (inapte jusqu'au…), séquence et fin de séance, Pronote, AS, défi, xlsx.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as TD from '../js/logic/today.js';
import * as SQ from '../js/logic/sequence.js';
import * as AS from '../js/logic/as.js';
import { parsePronote, splitName } from '../js/import/pronote.js';
import { makeXlsx } from '../js/import/xlsxWrite.js';
import { projectCfg } from '../js/data/ctplus.js';
import { BUILTIN_CIRCUITS } from '../js/data/ctplus.js';
import { EXERCISES } from '../js/data/exercises.js';
import { todayISO } from '../js/util.js';

const plus = (d) => { const x = new Date(); x.setDate(x.getDate() + d); return x.toISOString().slice(0, 10); };

test('Inapte : dispensé = inapte ; inapte jusqu\'au… puis présent ; présent lève l\'inaptitude', () => {
  const cls = { students: [{ id: 'a' }, { id: 'b' }] };
  cls.today = { date: todayISO(), status: { a: 'dispense' } };
  assert.equal(TD.statusToday(cls, 'a'), 'inapte');
  assert.equal(TD.nextStatus('dispense'), 'present');
  TD.setInapteUntil(cls, 'b', plus(7));
  cls.today.status = {};
  assert.equal(TD.statusToday(cls, 'b'), 'inapte', 'inaptitude longue');
  cls.inaptes.b = plus(-1);
  assert.equal(TD.statusToday(cls, 'b'), 'present', 'date passée : de nouveau présent');
  TD.setInapteUntil(cls, 'b', plus(3)); TD.setToday(cls, 'b', 'present');
  assert.equal(TD.statusToday(cls, 'b'), 'present'); assert.ok(!cls.inaptes.b);
  assert.deepEqual(TD.CYCLE, ['present', 'absent', 'inapte']);
});

test('Séquence : séance du jour, fin de séance (bilan, appel), à ajuster la fois suivante, taux de présence', () => {
  const act = { id: 'h', name: 'Handball', sequence: SQ.newSequence(3) };
  const cls = { students: [{ id: 'a' }, { id: 'b' }], activities: [act], today: { date: todayISO(), status: { b: 'absent' }, draft: { now: 'ok', next: 'plus de passes' } } };
  assert.equal(SQ.currentSeance(act.sequence).n, 1);
  const e = SQ.endSession(cls, { act, students: cls.students, statusOf: (sid) => TD.statusToday(cls, sid), notes: 'ok', next: 'plus de passes' });
  assert.deepEqual(e.absent, ['b']); assert.equal(e.n, 1);
  assert.equal(act.sequence.seances[0].doneAt, todayISO());
  assert.equal(act.sequence.seances[0].fiche.aAjuster, 'plus de passes');
  assert.equal(SQ.currentSeance(act.sequence).n, 1, 'le jour même : la séance terminée reste affichée');
  act.sequence.seances[0].doneAt = '2000-01-01';
  assert.equal(SQ.currentSeance(act.sequence).n, 2); assert.equal(SQ.previousSeance(act.sequence).n, 1);
  const back = SQ.parseSequenceFile(JSON.parse(JSON.stringify(SQ.exportSequence(act, '4e'))));
  assert.equal(back[0].sequence.seances.length, 3); assert.equal(back[0].level, '4e'); assert.ok(back[0].sequence.seances.every((s) => !s.doneAt));
});

test('Pronote : prénom + initiale, genre, PAP / PAI / PPS ; jamais le nom complet', () => {
  const csv = 'Élèves;Né(e) le;Sexe;Adresse;;;;;Classe\n"DUPONT MARTIN Léa";"01/02/2013";"Féminin";"";;;;"PAP";"4A"\n"NGUYEN Tom";"";"Masculin";"";;;;"PPS, GEVA-SCO";""\n';
  const L = parsePronote(csv);
  assert.deepEqual(L[0], { first: 'Léa', initial: 'D', gender: 'F', plans: ['PAP'] });
  assert.deepEqual(L[1], { first: 'Tom', initial: 'N', gender: 'G', plans: ['PPS'] });
  assert.ok(!JSON.stringify(L).includes('DUPONT'));
  assert.deepEqual(splitName('EL BEKHTI Jalil'), { first: 'Jalil', initial: 'E' });
});

test('AS : catégorie selon la classe, sport collectif, appel (attendus), import sans données sensibles', () => {
  const s1 = { id: '1', first: 'A', classe: '6B', gender: 'F', main: 'Sport collectif', sec: ['Futsal'] };
  const s2 = { id: '2', first: 'B', classe: '3E', gender: 'G', main: 'Boxe', sec: [] };
  assert.equal(AS.catCode(s1), 'BF'); assert.equal(AS.catCode(s2), 'MG');
  assert.ok(AS.doesSport(s1, 'Futsal')); assert.ok(!AS.doesSport(s1, 'Handball')); assert.ok(AS.doesSport(s1, 'Sport collectif'));
  const cls = { students: [s1, s2].map((s) => ({ ...s, active: true })) };
  const a = AS.newAppel(cls, { sport: 'Futsal', cat: 'all' });
  assert.deepEqual(a.present, ['1']);
  AS.applyAppel(cls, a);
  assert.ok(TD.practices(cls, '1')); assert.ok(!TD.practices(cls, '2'));
  const rows = [['Nom', 'Prénom', 'Classe', 'Date de naissance', 'Catégorie', 'Activité', 'Droit image', 'Numéro'], ['MARTIN', 'Zoé', '4A', '01/01/2013', 'MF', 'Handball', 'FALSE', '0600000000']];
  const L = AS.parseInscriptions(rows);
  assert.equal(L[0].initial, 'M'); assert.equal(L[0].main, 'Sport collectif'); assert.deepEqual(L[0].sec, ['Handball']); assert.equal(L[0].image, false);
  assert.ok(!JSON.stringify(L).includes('0600000000') && !JSON.stringify(L).includes('2013') && !JSON.stringify(L).includes('MARTIN'));
  const txt = AS.teamText({ ...AS.newTeam('Futsal', 'M'), piquenique: true, members: [{ sid: '1', roles: ['cap'] }] }, () => 'A Z.');
  assert.match(txt, /pique-nique/); assert.match(txt, /Élèves convoqués : A Z\.\n/); // 2.3 : les élèves sont listés
});

test('Circuit training : projets 12 / 8 min et circuits de l\'équipe (exercices existants)', () => {
  assert.deepEqual(projectCfg('puissance', 12), { work: 30, rest: 60, stations: 3, rounds: 3, roundRest: 60, relay: 0 });
  assert.deepEqual(projectCfg('tonification', 8), { work: 25, rest: 20, stations: 3, rounds: 4, roundRest: 20, relay: 0 });
  const ids = new Set(EXERCISES.map((e) => e.id));
  for (const c of BUILTIN_CIRCUITS) for (const id of c.ids) assert.ok(ids.has(id), `${c.name} : ${id}`);
});

test('Export tableur : un .xlsx valide (zip)', async () => {
  const b = makeXlsx([{ name: 'Notes', rows: [['Élève', 'Note'], ['Léa D.', 15.5]] }]);
  const u = new Uint8Array(await b.arrayBuffer());
  assert.equal(u[0], 0x50); assert.equal(u[1], 0x4b);
  assert.ok(b.size > 500);
});

test('2.9 · AS : fausses lignes ignorées à l\'import, nom d\'équipe automatique', () => {
  const rows = [['Nom', 'Prénom', 'Classe', 'Catégorie', 'Activité'], ['Nom', 'Prénom', '', '', ''], ['DURAND', 'Léa', '5B', 'BF', 'Futsal']];
  const L = AS.parseInscriptions(rows);
  assert.equal(L.length, 1); assert.equal(L[0].first, 'Léa');
  assert.ok(AS.isPlaceholder({ first: 'Prénom' })); assert.ok(!AS.isPlaceholder({ first: 'Léa' }));
  assert.equal(AS.teamName({ ...AS.newTeam('Handball', 'M'), genre: 'G' }), 'Handball minimes G');
  assert.equal(AS.teamName({ ...AS.newTeam('Futsal', 'M'), genre: 'F' }), 'Futsal minimes F');
  assert.equal(AS.teamName({ name: 'Handball Minimes', sport: 'Handball', cat: 'M', genre: 'F' }), 'Handball minimes F'); // ancien nom automatique
  assert.equal(AS.teamName({ name: 'Les Lions', sport: 'Handball', cat: 'M', genre: 'F' }), 'Les Lions');
});

test('2.9 · Sheet des appels AS : prénom + initiale, une colonne par jour, présent toute la journée', async () => {
  const { appelRows, appelCsv } = await import('../js/sync/team.js');
  const cls = { students: [{ id: 'a', first: 'Léa', initial: 'D', classe: '5B', main: 'Sport collectif', sec: ['Futsal'], active: true }, { id: 'b', first: 'Yan', initial: 'K', classe: '4A', main: 'Sport collectif', sec: ['Futsal'], active: true }, { id: 'p', first: 'Prénom', initial: 'N', active: true, main: 'Sport collectif', sec: ['Futsal'] }],
    asAppels: [{ id: '1', date: '2026-12-09', sport: 'Futsal', cat: 'all', present: ['a'] }, { id: '2', date: '2026-12-09', sport: 'Futsal', cat: 'all', present: [] }, { id: '3', date: '2026-12-10', sport: 'Futsal', cat: 'all', present: ['b'] }] };
  const R = appelRows(cls);
  assert.deepEqual(R[0], ['Élève', 'Classe', '09/12/2026', '10/12/2026', 'Présences']);
  assert.deepEqual(R[1], ['Léa D.', '5B', 'P', 'A', '1']); // présente au 1er appel du 9 : présente toute la journée
  assert.deepEqual(R[2], ['Yan K.', '4A', 'A', 'P', '1']);
  assert.equal(R.length, 3, 'la ligne « Prénom » n\'est pas reprise');
  assert.match(appelCsv(cls), /^Élève,Classe,09\/12\/2026/);
});

test('3.0 · homonymes : 2 lettres du nom à l\'import, nom jamais gardé ; libellé « Ali Be. »', async () => {
  const { studentLabel } = await import('../js/data/schema.js');
  const L = parsePronote('Élèves;Sexe\n"BENALI Ali";"Masculin"\n"BOUZID Ali";"Masculin"\n"BOUZID Sami";"Masculin"\n');
  assert.deepEqual(L.map((x) => x.initial), ['Be', 'Bo', 'B']);
  assert.ok(!JSON.stringify(L).includes('BENALI') && !JSON.stringify(L).includes('last'));
  assert.equal(studentLabel({ first: 'Ali', initial: 'be' }), 'Ali Be.');
  assert.equal(studentLabel({ first: 'Ali', initial: 'b' }), 'Ali B.');
});
