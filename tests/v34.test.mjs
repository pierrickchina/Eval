// 3.4 — Lot 3 : Carte de tirs, Tour du monde (logique pure).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../js/logic/tirs.js';
import * as TM from '../js/logic/tour.js';
import { toolsForActivity, toolFits } from '../js/logic/activities.js';

test('Tirs : zones du basket et du hand, bilan par tireur et par zone', () => {
  assert.equal(T.zoneOf('basket', 0.5, 0.15), 'int');
  assert.equal(T.zoneOf('basket', 0.5, 0.45), 'mi');
  assert.equal(T.zoneOf('basket', 0.5, 0.8), 'ext');
  assert.equal(T.zoneOf('basket', 0.02, 0.1), 'ext'); // corner à 3 points
  assert.equal(T.zoneOf('hand', 0.5, 0.35), 'pres');
  assert.equal(T.zoneOf('hand', 0.5, 0.6), 'loin');
  assert.equal(T.zoneOf('hand', 0.05, 0.1), 'aile');
  const s = T.newSession('2026-12-18', 'basket');
  T.addShot(s, 0.5, 0.15, true, 'a'); T.addShot(s, 0.5, 0.15, false, 'a'); T.addShot(s, 0.5, 0.8, true, 'b');
  T.addForgotten(s, 'b', 'mi', false);
  const all = T.stats('basket', s.shots);
  assert.deepEqual([all.n, all.ok, all.pct], [4, 2, 50]);
  assert.deepEqual(all.zones.int, { n: 2, ok: 1, pct: 50 });
  const by = T.byShooter(s);
  assert.deepEqual(by.map((x) => [x.sid, x.n, x.pct]), [['a', 2, 50], ['b', 2, 50]]);
  assert.equal(s.shots[3].zone, 'mi');
});

test('Tour du monde : points à marquer 1 → max, couleur, annuler, correction, classement', () => {
  const s = TM.newSession('2026-12-18', ['a', 'b', 'c'], 6);
  assert.equal(TM.pointsFor(s.tours.a, s.max), 1);
  for (let i = 0; i < 8; i++) TM.win(s, 'a');
  assert.equal(TM.pointsFor(s.tours.a, s.max), 6); // plafonné
  assert.equal(TM.colorFor(0), 'sans');
  assert.equal(TM.colorFor(1), 'jaune');
  TM.win(s, 'b');
  assert.equal(TM.undo(s), 'b');
  assert.equal(s.tours.b, 0);
  TM.setTours(s, 'c', 3);
  assert.equal(s.log.filter((x) => x === 'c').length, 3);
  assert.deepEqual(TM.ranking(s).map((x) => [x.sid, x.rank]), [['a', 1], ['c', 2], ['b', 3]]);
});

test('Lot 3 : outils proposés selon l\'activité', () => {
  assert.ok(toolsForActivity('Basket-ball').includes('tirs'));
  assert.ok(toolsForActivity('Handball').includes('tirs'));
  assert.ok(!toolsForActivity('Ultimate').includes('ult6'), 'Défis Ultimate 6e retirés (3.6)');
  for (const a of ['Tennis de table', 'Badminton', 'Boxe française']) assert.ok(toolsForActivity(a).includes('tour'), a);
  assert.ok(!toolFits('tirs', 'Badminton'));
  assert.ok(toolFits('tour', 'Badminton'));
});
