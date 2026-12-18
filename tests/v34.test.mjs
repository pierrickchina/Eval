// 3.4 — Lot 3 : Carte de tirs, Tour du monde, Défis Ultimate 6e (logique pure).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../js/logic/tirs.js';
import * as TM from '../js/logic/tour.js';
import * as U6 from '../js/logic/ult6.js';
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

test('Défis Ultimate 6e : niveau suivant, défi conseillé, dernière fiche, validation', () => {
  assert.equal(U6.nextLvl(1, 7), 2);
  assert.equal(U6.nextLvl(1, 5), 1);
  assert.equal(U6.nextLvl(0, 2), 0);
  assert.equal(U6.nextLvl(3, 9), 3);
  assert.equal(U6.suggestDefi(0, 4), 0); // niveau 0 non réussi → Défi 1
  assert.equal(U6.suggestDefi(0, 8), 1); // niveau 0 réussi → Défi 2
  assert.equal(U6.suggestDefi(2, 8), 3); // niveaux 2 et 3 réussis → Défi 4
  const act = { name: 'Ultimate' };
  const U = U6.ultOf(act);
  const s1 = U6.newSession('2026-12-01'), s2 = U6.newSession('2026-12-08');
  U.sessions.push(s1, s2);
  s1.fiches.a = { ...U6.blankFiche(U, 'a'), p1: 8 };          // temps 1 réussi au niveau 0 → niveau 1
  assert.equal(U6.l2Of(s1.fiches.a), 1);
  s1.fiches.a.p2 = 7;                                          // temps 2 réussi au niveau 1 → niveau 2
  assert.equal(U6.proposedOf(s1.fiches.a), 2);
  assert.equal(U6.levelOf(U, 'a'), 0);                         // rien ne change sans validation
  U.levels.a = 2;
  s2.fiches.a = U6.blankFiche(U, 'a');
  assert.equal(s2.fiches.a.l1, 2);
  assert.equal(U6.lastFiche(U, 'a').s, s1);                    // fiche vide ignorée
  s2.fiches.a.p1 = 3;
  assert.equal(U6.lastFiche(U, 'a').s, s2);
  assert.equal(U6.proposedOf(s2.fiches.a), 1);
});

test('Lot 3 : outils proposés selon l\'activité', () => {
  assert.ok(toolsForActivity('Basket-ball').includes('tirs'));
  assert.ok(toolsForActivity('Handball').includes('tirs'));
  assert.ok(toolsForActivity('Ultimate').includes('ult6'));
  for (const a of ['Tennis de table', 'Badminton', 'Boxe française']) assert.ok(toolsForActivity(a).includes('tour'), a);
  assert.ok(!toolFits('tirs', 'Badminton'));
  assert.ok(toolFits('tour', 'Badminton'));
});
