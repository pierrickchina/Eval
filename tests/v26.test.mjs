// Tests 2.6 : interclasses (même ordre des rencontres, déroulé, réglages en cours), Kivaou (parcours par élève),
// évaluation (note proposée d'après les brouillons).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as IC from '../js/logic/interclasses.js';
import * as TN from '../js/logic/tournament.js';
import * as KV from '../js/logic/kivaou.js';
import { proposeFromObs, proposeAll, getCell, cellState } from '../js/logic/scoring.js';

const mkIC = (shared = true) => IC.newInterclasses({ name: 'IC', date: '2026-12-09', sport: 'ultimate', level: '4e', classes: ['4A', '4B', '4C', '4D', '4E'], shared, settings: { halfMin: 6, board: 'table' } });
const clsPair = (t, m) => [m.a, m.b].map((id) => t.teams.find((x) => x.id === id).classId).join('-');

test('interclasses : le 2e tournoi reprend l\'ordre des rencontres et les arbitres du 1er', () => {
  const { ts } = mkIC();
  assert.equal(ts[0].matches.length, ts[1].matches.length);
  ts[0].matches.forEach((m, i) => {
    const n = ts[1].matches[i];
    assert.equal(clsPair(ts[0], m), clsPair(ts[1], n));
    assert.equal(ts[0].teams.find((x) => x.id === m.ref)?.classId, ts[1].teams.find((x) => x.id === n.ref)?.classId);
    assert.notEqual(m.id, n.id);
    assert.ok(ts[1].teams.some((x) => x.id === n.a)); // équipes du 2e tournoi, pas du 1er
  });
});

test('déroulé : alternance frisbee / disque sur un terrain, même rencontre l\'une après l\'autre', () => {
  const made = mkIC(true);
  const rec = { ic: made.ic, ts: made.ts };
  const rows = IC.rundown(rec);
  assert.equal(rows.length, rec.ts[0].matches.length * 2);
  for (let i = 0; i < rows.length; i += 2) {
    assert.equal(rows[i].t.side, 'A'); assert.equal(rows[i + 1].t.side, 'B');
    assert.equal(clsPair(rows[i].t, rows[i].m), clsPair(rows[i + 1].t, rows[i + 1].m));
  }
});

test('réglages en cours : durée, points, sponsor, table de marque changent sans perdre les scores', () => {
  const made = mkIC(true);
  const rec = { ic: made.ic, ts: made.ts };
  const m = rec.ts[0].matches[0]; m.done = true; m.sa = 3; m.sb = 1;
  IC.setSponsor(rec, rec.ts[0], rec.ts[0].teams[0].id, true);
  IC.applySettings(rec, { ...IC.settingsOfRec(rec), halfMin: 8, board: 'suivi', w: 4, d: 2, l: 1, sponsor: 2 });
  assert.equal(rec.ts[0].halfMin, 8); assert.equal(rec.ts[1].board, 'suivi');
  assert.ok(rec.ts[0].matches[0].done); assert.equal(rec.ts[0].matches[0].sa, 3);
  assert.equal(rec.ts[0].bonus[rec.ts[0].teams[0].id], 2);
  const winner = TN.standings(rec.ts[0]).find((x) => x.id === m.a);
  assert.equal(winner.pts, 4 + 2 * (rec.ts[0].teams[0].id === m.a ? 1 : 0));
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
