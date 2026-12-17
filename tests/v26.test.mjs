// Tests 2.6 : interclasses (même ordre des rencontres, déroulé, réglages en cours), Kivaou (parcours par élève),
// évaluation (note proposée d'après les brouillons).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as IC from '../js/logic/interclasses.js';
import * as TN from '../js/logic/tournament.js';
import * as KV from '../js/logic/kivaou.js';
import { proposeFromObs, proposeAll, getCell, cellState } from '../js/logic/scoring.js';

const mkIC = (courts = 1) => IC.newInterclasses({ name: 'IC', date: '2026-12-09', sport: 'ultimate', level: '4e', classes: ['4A', '4B', '4C', '4D', '4E'], settings: { halfMin: 6, board: 'table', courts }, seed: 5 });
const clsPair = (t, m) => [m.a, m.b].map((id) => t.teams.find((x) => x.id === id).classId).join('-');

test('interclasses : la 2e poule reprend l\'ordre des rencontres et les arbitres de la 1re', () => {
  const { t } = mkIC();
  const A = t.matches.filter((m) => m.pool === 'A').sort((x, y) => x.slot - y.slot), B = t.matches.filter((m) => m.pool === 'B').sort((x, y) => x.slot - y.slot);
  assert.equal(A.length, B.length);
  A.forEach((m, i) => {
    const n = B[i];
    assert.equal(clsPair(t, m), clsPair(t, n));
    assert.equal(t.teams.find((x) => x.id === m.ref)?.classId, t.teams.find((x) => x.id === n.ref)?.classId);
    assert.equal(t.teams.find((x) => x.id === n.a).pool, 'B');
  });
});

test('déroulé : alternance frisbee / disque sur un terrain ; 2 terrains : les deux poules en même temps', () => {
  const rec = mkIC(1);
  const rows = IC.rundown(rec);
  for (let i = 0; i < rows.length; i += 2) {
    assert.equal(rows[i].m.pool, 'A'); assert.equal(rows[i + 1].m.pool, 'B');
    assert.equal(clsPair(rec.t, rows[i].m), clsPair(rec.t, rows[i + 1].m));
  }
  const r2 = mkIC(2);
  for (const s of new Set(r2.t.matches.map((m) => m.slot))) assert.deepEqual(r2.t.matches.filter((m) => m.slot === s).map((m) => m.pool).sort(), ['A', 'B']);
});

test('réglages en cours : durée, points, sponsor, table de marque changent sans perdre les scores', () => {
  const rec = mkIC();
  const t = rec.t;
  const m = t.matches[0]; m.done = true; m.sa = 3; m.sb = 1;
  IC.setSponsor(rec, t.teams[0].id, true);
  IC.applySettings(rec, { ...IC.settingsOfRec(rec), halfMin: 8, board: 'suivi', w: 4, d: 2, l: 1, sponsor: 2 });
  assert.equal(t.halfMin, 8); assert.equal(t.board, 'suivi');
  assert.ok(t.matches[0].done); assert.equal(t.matches[0].sa, 3);
  assert.equal(t.bonus[t.teams[0].id], 2);
  const winner = TN.standings(t).find((x) => x.id === m.a);
  assert.equal(winner.pts, 4 + 2 * (t.teams[0].id === m.a ? 1 : 0));
});

test('Kivaou : parcours terminés par élève dans la séance (groupe, répartition)', () => {
  const K = KV.kivaouOf({}, KV.KV_DEFAULT);
  const s = KV.todaySession(K, '2026-12-09');
  const g1 = KV.addGroup(K, s, ['a', 'b'], K.settings.courses[0].id); KV.go(g1, 1000); KV.arrive(g1, 200000);
  const g2 = KV.addGroup(K, s, ['a'], K.settings.courses[0].id); KV.go(g2, 300000);
  const [rep] = KV.addRepartition(K, s, [{ sids: ['c', 'd', 'e', 'f'], course: K.settings.courses[0].id }]);
  KV.go(rep, 1000); KV.arriveDuo(rep, 0, 90000);
  assert.equal(KV.runsOf(s, 'a'), 1); // le 2e parcours n'est pas fini
  assert.equal(KV.runsOf(s, 'b'), 1);
  assert.equal(KV.runsOf(s, 'c'), 1); assert.equal(KV.runsOf(s, 'e'), 0);
  const per = KV.perStudent(K, s, ['a', 'z']);
  assert.equal(per[0].runs.length, 1); assert.equal(per[1].runs.length, 0);
});

test('évaluation : note proposée d\'après les brouillons (moyenne des paliers)', () => {
  const comp = { id: 'c1', name: 'C', max: 20, levels: [{ key: 'na', value: 0 }, { key: 'ec', value: 10 }, { key: 'ac', value: 16 }, { key: 'de', value: 20 }] };
  const ev = { step: 0.5, model: { competences: [comp] }, students: [{ id: 's1' }, { id: 's2' }, { id: 's3' }], results: {} };
  assert.equal(proposeFromObs(ev, 'c1', ['na', 'ec']), 5); // entre les deux paliers
  assert.equal(proposeFromObs(ev, 'c1', ['de', 'de']), 20); // dépassé
  assert.equal(proposeFromObs(ev, 'c1', ['de', 'ec']), 15); // ≈ acquis
  assert.equal(proposeFromObs(ev, 'c1', []), null);
  ev.results = { s1: { c1: { level: null, score: null, validated: false, obs: ['de', 'ec'] } }, s2: { c1: { level: 'na', score: 2, validated: true, obs: ['de'] } } };
  assert.equal(proposeAll(ev), 1); // la case déjà notée n'est pas écrasée
  assert.equal(getCell(ev, 's1', 'c1').score, 15);
  assert.equal(cellState(getCell(ev, 's1', 'c1')), 'draft');
  assert.equal(getCell(ev, 's2', 'c1').score, 2);
});
