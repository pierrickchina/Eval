// 3.2 — Montante-descendante : tailles des terrains, rotation, annulation, bilan.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as MD from '../js/logic/md.js';

const units = (n) => Array.from({ length: n }, (_, i) => ({ id: `u${i + 1}`, name: `J${i + 1}`, members: [`s${i + 1}`] }));

test('tailles : 3 par terrain, reste 1 au dernier, reste 2 au dernier et au premier', () => {
  assert.deepEqual(MD.sizes(9, 0), [3, 3, 3]);
  assert.deepEqual(MD.sizes(10, 0), [3, 3, 4]);
  assert.deepEqual(MD.sizes(11, 0), [4, 3, 4]);
  assert.deepEqual(MD.sizes(8, 2), [4, 4]);
  assert.equal(MD.proposedCourts(14), 4);
  assert.equal(MD.clampCourts(9, 1), 3, 'au plus 4 par terrain');
});

test('rotation : le gagnant monte, le perdant descend, l\'arbitre reste et joue ; au 1, le gagnant arbitre', () => {
  const s = MD.newSession({ date: '2026-12-17', units: units(9) });
  // T1 u1-u2 (arb u3), T2 u4-u5 (u6), T3 u7-u8 (u9)
  s.res = { 0: 'u1', 1: 'u4', 2: 'u7' };
  MD.advance(s);
  assert.deepEqual(s.courts[0], { players: ['u3', 'u4'], refs: ['u1'] }, 'au 1 : l\'arbitre joue contre celui qui monte, le gagnant arbitre');
  assert.deepEqual(s.courts[1], { players: ['u6', 'u7'], refs: ['u2'] }, 'monter et jouer, descendre et arbitrer');
  assert.deepEqual(s.courts[2], { players: ['u9', 'u8'], refs: ['u5'] }, 'dernier : le perdant reste et joue, celui qui descend arbitre');
  assert.equal(s.round, 2);
  MD.undo(s);
  assert.equal(s.round, 1); assert.equal(s.res[0], 'u1');
});

test('règle inverse : descendre et jouer', () => {
  const s = MD.newSession({ date: '2026-12-17', units: units(9), settings: { rule: 'down' } });
  s.res = { 0: 'u2', 1: 'u5', 2: 'u8' };
  MD.advance(s);
  assert.deepEqual(s.courts[1], { players: ['u6', 'u1'], refs: ['u8'] });
});

test('terrains à 4 : les deux arbitres jouent ensemble, les tailles se gardent', () => {
  const s = MD.newSession({ date: '2026-12-17', units: units(11) });
  assert.deepEqual(s.courts.map((c) => c.refs.length), [2, 1, 2]);
  for (let r = 0; r < 6; r++) { s.courts.forEach((c, i) => { s.res[i] = c.players[r % 2]; }); MD.advance(s); }
  assert.deepEqual(s.courts.map((c) => c.players.length + c.refs.length), [4, 3, 4]);
  const all = MD.orderOf(s.courts).sort();
  assert.equal(new Set(all).size, 11);
  const prev = JSON.parse(JSON.stringify(s.courts));
  s.res = { 0: prev[0].players[0], 1: prev[1].players[0], 2: prev[2].players[0] };
  MD.advance(s);
  assert.deepEqual(s.courts[0].players, prev[0].refs, 'au 1 : les 2 arbitres jouent');
});

test('arrivée, départ, échange ; bilan et ordre des élèves', () => {
  const s = MD.newSession({ date: '2026-12-17', units: units(9) });
  MD.rebalance(s, { remove: ['u5'] });
  assert.deepEqual(s.out, ['u5']); assert.equal(MD.orderOf(s.courts).length, 8);
  MD.swap(s, 'u5', 'u1');
  assert.ok(s.out.includes('u1')); assert.ok(MD.orderOf(s.courts).includes('u5'));
  s.courts.forEach((c, i) => { s.res[i] = c.players[0]; });
  MD.advance(s);
  const st = MD.standings(s);
  assert.equal(st[0].rank, 1); assert.ok(st.some((x) => x.out));
  assert.equal(MD.studentOrder(s).length, 8);
  assert.deepEqual(MD.orderUnits(units(3), ['s3', 's1', 's2']), ['u3', 'u1', 'u2']);
});
