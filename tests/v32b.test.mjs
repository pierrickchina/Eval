// 3.2 — Corrections « après la séance » : Kivaou (temps, balises, parcours, passage oublié, réglages appliqués).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as KV from '../js/logic/kivaou.js';

const setup = () => {
  const act = {}; const K = KV.kivaouOf(act); const s = KV.todaySession(K, '2026-12-17');
  return { K, s, base: new Date('2026-12-17T12:00:00').getTime() };
};

test('Kivaou : corriger temps et balises d\'un groupe ; le total se recalcule', () => {
  const { K, s, base } = setup();
  const crs = K.settings.courses.find((c) => c.form === 'libre' && c.balises);
  const g = KV.addGroup(K, s, ['a', 'b'], crs.id);
  KV.go(g, base); KV.arrive(g, base + 600000);
  const x = KV.bilan(K, s).find((r) => r.sid === 'a');
  KV.editTime(g, x, 9 * 60000, base);
  KV.editBalises(g, x, crs.balises - 1, null);
  const y = KV.bilan(K, s).find((r) => r.sid === 'b');
  assert.equal(y.time, 9 * 60000, 'le temps vaut pour tout le groupe');
  assert.equal(y.total, 9 * 60000 + K.settings.malusMin * 60000);
});

test('Kivaou : relais — corriger un relayeur garde le temps des suivants', () => {
  const { K, s, base } = setup();
  const g = KV.addRelay(K, s, [{ sid: 'a', leg: 'orientation' }, { sid: 'b', leg: 'sprint' }, { sid: 'c', leg: 'distance' }], null);
  KV.go(g, base); KV.arriveLeg(g, base + 300000); KV.arriveLeg(g, base + 500000); KV.arriveLeg(g, base + 800000);
  const rows = KV.bilan(K, s);
  KV.editTime(g, rows.find((r) => r.sid === 'a'), 240000, base);
  const after = KV.bilan(K, s);
  assert.equal(after.find((r) => r.sid === 'a').time, 240000);
  assert.equal(after.find((r) => r.sid === 'b').time, 200000);
  assert.equal(after.find((r) => r.sid === 'c').time, 300000);
});

test('Kivaou : passage oublié, suppression, autre parcours, réglages actuels appliqués sans perdre les temps', () => {
  const { K, s, base } = setup();
  const [c1, c2] = K.settings.courses.filter((c) => c.form === 'libre' && c.balises);
  const g = KV.addRun(K, s, ['a', 'b'], c1.id, 420000, 5, base);
  assert.equal(KV.bilan(K, s).length, 2);
  KV.editCourse(K, g, c2.id);
  assert.equal(g.sought, c2.balises);
  c2.balises += 3; c2.maxMin = 5;
  assert.equal(KV.applySettings(K, s), 1);
  assert.equal(g.sought, c2.balises); assert.equal(g.end - g.start, 420000);
  assert.ok(KV.bilan(K, s)[0].late, 'hors temps recalculé (5 min max)');
  assert.equal(KV.removeRun(s, g, 'a'), 'eleve');
  assert.deepEqual(g.sids, ['b']);
  assert.equal(KV.removeRun(s, g, 'b'), 'groupe');
  assert.equal(s.groups.length, 0);
});
