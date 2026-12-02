// Tests 2.3 : Kivaou répartition (duos, temps d'équipe = dernier duo), mot aux familles avec les élèves convoqués.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as KV from '../js/logic/kivaou.js';
import * as AS from '../js/logic/as.js';

test('Kivaou répartition : duos, un GO commun, STOP par duo, équipe rentrée au dernier duo', () => {
  assert.deepEqual(KV.duosOf(['a', 'b', 'c', 'd', 'e']), [['a', 'b'], ['c', 'd', 'e']]);
  assert.deepEqual(KV.duosOf(['a', 'b']), [['a', 'b']]);
  const K = { settings: { maxMin: 20, malusMin: 2, courses: [{ id: 'A', name: 'A', balises: 6 }, { id: 'B', name: 'B', balises: 6 }] }, sessions: [] };
  const s = KV.todaySession(K, '2026-12-02');
  const [t1, t2] = KV.addRepartition(K, s, [{ sids: ['a', 'b', 'c', 'd'], course: 'A' }, { sids: ['e', 'f'], course: 'B' }]);
  assert.equal(t1.sought, KV.REP_BALISES); assert.equal(t1.duos.length, 2); assert.equal(t1.rep, t2.rep);
  for (const g of [t1, t2]) KV.go(g, 1000);
  KV.arriveDuo(t1, 0, 1000 + 5 * 60000);
  assert.equal(t1.end, null);
  KV.arriveDuo(t1, 1, 1000 + 7 * 60000);
  assert.equal(t1.end, 1000 + 7 * 60000);
  assert.equal(KV.settled(s, t1), false, 'la répartition reste affichée tant qu\'une équipe est dehors');
  KV.arriveDuo(t2, 0, 1000 + 9 * 60000);
  assert.equal(KV.settled(s, t1), true);
  assert.equal(KV.resultOf(K, t1).time, 7 * 60000);
  KV.undoDuo(t1, 1); assert.equal(t1.end, null);
});

test('AS : le mot aux familles liste les élèves convoqués après l\'annonce', () => {
  const t = { ...AS.newTeam('Handball', 'M'), date: '2026-12-09', members: [{ sid: '1', roles: [] }, { sid: '2', roles: ['cap'] }] };
  const txt = AS.teamText(t, (sid) => ({ 1: 'Zoé M.', 2: 'Yan P.' })[sid]);
  assert.match(txt, /à un match ce mercredi 9 décembre\.\nÉlèves convoqués : Zoé M\., Yan P\.\nOrganisation :/);
  assert.doesNotMatch(AS.teamText(t), /convoqués/);
});
