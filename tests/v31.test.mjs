// Tests 3.1 : Kivaou (formes de course, parcours avec temps, mass start, relais, balises communes, niveaux proposés).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as KV from '../js/logic/kivaou.js';

const T0 = 1e6; // heure de départ des tests (0 voudrait dire « pas parti »)
const fresh = () => ({ settings: KV.normalizeSettings({ maxMin: 20, malusMin: 2, courses: [{ id: 'A', name: 'Mass start 2', balises: 6 }] }), sessions: [] });

test('3.1 · réglages : anciens parcours gardés (forme libre, temps), formes ajoutées, spécialités du relais', () => {
  const K = fresh();
  assert.equal(KV.courseOf(K, 'A').form, 'libre'); assert.equal(KV.courseOf(K, 'A').maxMin, 20);
  for (const f of KV.FORMS) assert.ok(KV.coursesOf(K, f.k).length, f.k);
  assert.deepEqual(KV.coursesOf(K, 'mass').map((c) => [c.name, c.balises, c.maxMin]), [['Parcours 1', 8, 12], ['Parcours 2', 10, 15], ['Parcours 3', 11, 12]]);
  assert.deepEqual(KV.coursesOf(K, 'defi').map((c) => [c.balises, c.maxMin]), [[4, 12]]);
  assert.equal(K.settings.legs.length, 3);
  const again = KV.normalizeSettings(JSON.parse(JSON.stringify(K.settings)));
  assert.equal(again.courses.length, K.settings.courses.length, 'rien n\'est ajouté deux fois');
});

test('3.1 · chaque parcours a son temps : alerte selon le temps du parcours', () => {
  const K = fresh(); const s = KV.todaySession(K, '2026-12-15');
  const g = KV.addGroup(K, s, ['a'], 'defi'); KV.go(g, T0);
  assert.equal(g.maxMin, 12);
  assert.equal(KV.stateOf(K, g, T0 + 9 * 60000), 'run');
  assert.equal(KV.stateOf(K, g, T0 + 10.5 * 60000), 'warn2');
  assert.equal(KV.stateOf(K, g, T0 + 13 * 60000), 'over');
  const free = KV.addGroup(K, s, ['b'], null); assert.equal(free.maxMin, 20, 'libre sans parcours : temps des réglages');
});

test('3.1 · mass start : balises partagées, 4 minimum par duo ; STOP par duo', () => {
  assert.deepEqual(KV.splitBalises(8), [4, 4]); assert.deepEqual(KV.splitBalises(9), [5, 4]); assert.deepEqual(KV.splitBalises(11), [6, 5]);
  const K = fresh(); const s = KV.todaySession(K, '2026-12-15');
  const g = KV.addDuoGroup(K, s, ['a', 'b', 'c', 'd'], 'm3', 'mass');
  assert.deepEqual(g.dsought, [6, 5]);
  KV.setShare(g, 0, 8); assert.deepEqual(g.dsought, [7, 4], 'jamais moins de 4 pour l\'autre duo');
  KV.setShare(g, 0, 2); assert.deepEqual(g.dsought, [4, 7]);
  KV.go(g, T0); KV.arriveDuo(g, 0, T0 + 5 * 60000); g.dfound[0] = 4;
  assert.ok(!g.end);
  assert.deepEqual(KV.busyStudents(s), new Set(['c', 'd']), 'le duo rentré peut repartir');
  const r = KV.runnersOf(K, g);
  assert.equal(r[0].found, 4); assert.equal(r[0].sought, 4); assert.equal(r[0].time, 5 * 60000); assert.equal(r[2].done, false);
});

test('3.1 · répartition : 5 balises communes validées pour les deux duos + 5 propres', () => {
  const K = fresh(); const s = KV.todaySession(K, '2026-12-15');
  const g = KV.addDuoGroup(K, s, ['a', 'b', 'c', 'd'], 'rA', 'repart');
  assert.equal(g.csought, 5); assert.deepEqual(g.dsought, [5, 5]);
  KV.go(g, T0); KV.arriveDuo(g, 1, T0 + 8 * 60000);
  g.cfound = 4; g.dfound[1] = 5; // le 2e duo rentre en premier : on saisit tout de suite
  assert.ok(KV.needsBalises(K, g) === false);
  KV.arriveDuo(g, 0, T0 + 9 * 60000);
  assert.ok(KV.needsBalises(K, g), 'le 1er duo rentré attend ses balises propres');
  g.dfound[0] = 3;
  const r = KV.runnersOf(K, g);
  assert.equal(r.find((x) => x.sid === 'a').found, 7); assert.equal(r.find((x) => x.sid === 'c').found, 9);
  assert.equal(r.find((x) => x.sid === 'a').sought, 10);
});

test('3.1 · relais : ordre choisi, un élève peut courir deux fois, STOP lance le suivant', () => {
  const K = fresh(); const s = KV.todaySession(K, '2026-12-15');
  const g = KV.addRelay(K, s, [{ sid: 'a', leg: 'orientation' }, { sid: 'b', leg: 'sprint' }, { sid: 'a', leg: 'distance' }], 'relais1');
  KV.go(g, T0);
  assert.equal(KV.curLeg(g), 0); assert.equal(KV.maxMsOf(K, g), 12 * 60000);
  KV.arriveLeg(g, T0 + 10 * 60000);
  assert.equal(KV.curLeg(g), 1); assert.equal(KV.maxMsOf(K, g), 8 * 60000);
  assert.equal(KV.stateOf(K, g, T0 + 17 * 60000), 'warn1', 'minuteur du sprint parti à 10 min');
  KV.arriveLeg(g, T0 + 16 * 60000); KV.arriveLeg(g, T0 + 26 * 60000);
  assert.equal(g.end, T0 + 26 * 60000);
  const r = KV.runnersOf(K, g);
  assert.deepEqual(r.map((x) => x.time / 60000), [10, 6, 10]);
  assert.equal(KV.runsOf(s, 'a'), 2);
  KV.undoLeg(g); assert.equal(g.end, null); assert.equal(KV.curLeg(g), 2);
});

test('3.1 · évaluation CO : boucles faites et niveau proposé (seuils de la grille)', () => {
  assert.equal(KV.coLevel('A', 7.5 * 60000, 5), 'de');
  assert.equal(KV.coLevel('A', 9.5 * 60000, 5), 'ac');
  assert.equal(KV.coLevel('A', 11 * 60000, 3), 'ec');
  assert.equal(KV.coLevel('A', 11 * 60000, 2), 'na');
  assert.equal(KV.coLevel('B', 13 * 60000, 6), 'ac');
  assert.equal(KV.coLevel('C', 13.5 * 60000, 8), 'de');
  assert.equal(KV.coLevel('C', 19.5 * 60000, 8), 'ec', '1 à 2 min de trop : plafonné');
  assert.equal(KV.coLevel('C', 21 * 60000, 8), 'na', 'plus de 2 min de trop');
  const K = fresh(); const s = KV.todaySession(K, '2026-12-15');
  const g = KV.addGroup(K, s, ['a', 'b'], 'eA2'); KV.go(g, T0); KV.arrive(g, T0 + 9 * 60000); g.found = 5;
  assert.deepEqual(KV.loopsDone(K, 'a'), { A: 1 });
  const sug = KV.coSuggestion(K, 'a', 'A');
  assert.equal(sug.level, 'ac'); assert.match(sug.why, /Boucle A2 · 09:00 · 5\/5/);
  assert.equal(KV.coSuggestion(K, 'a', 'B'), null);
});

test('3.1 · bibliothèque : grille CO 4e ajoutée aux installations existantes, sans toucher au reste', async () => {
  const L = await import('../js/data/library.js');
  const { defaultLevels } = await import('../js/data/schema.js');
  let k = 0; const uid = () => 'u' + (k++);
  const store = new Map(); const meta = new Map([['libraryVersion', 2]]);
  const repo = { list: () => [...store.values()], save: async (_s, m) => store.set(m.id, m), getMeta: (key, d) => (meta.has(key) ? meta.get(key) : d), setMeta: async (key, v) => meta.set(key, v) };
  const out = await L.upgradeLibrary(repo, { uid, defaultLevels });
  assert.deepEqual(out.updated, ['Course d\'orientation']);
  const co = [...store.values()].find((m) => m.activity === 'Course d\'orientation');
  const comps = co.levels['4e'].competences;
  assert.equal(comps.reduce((s, x) => s + x.max, 0), 20);
  assert.deepEqual(comps.filter((x) => x.perf).map((x) => x.perf.loop), ['A', 'B', 'C']);
  assert.equal(await L.installLibrary(repo, { uid, defaultLevels }), 0, 'déjà à jour');
});
