// 2.9 · Espace commun de l'équipe EPS : seule l'AS (et les raquettes) part dans le fichier commun.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MemStore } from '../js/data/db.js';
import { Repo } from '../js/data/repo.js';
import { SyncEngine, RemoteChangedError } from '../js/sync/engine.js';
import { adoptTeamAS } from '../js/sync/team.js';

class FakeDrive {
  constructor() { this.data = null; this.version = 0; }
  async getRemote() { return { version: this.version, data: this.data ? structuredClone(this.data) : null }; }
  async putRemote(data, expected) { if (expected !== this.version) throw new RemoteChangedError(); this.data = structuredClone(data); return ++this.version; }
}
const select = (asId) => (store, rec) => (store === 'classes' && rec.id === asId) || (store === 'freetools' && rec.id === 'meta:raquettesInv');
const device = async (drive, asId) => { const repo = new Repo(new MemStore()); await repo.init(); return { repo, engine: new SyncEngine({ repo, api: drive, select: select(asId), baseKey: 'teamSyncBase', lastKey: 'teamLastSync' }) }; };

test('fichier commun : l\'AS et les raquettes seulement, jamais les classes ni les notes', async () => {
  const drive = new FakeDrive();
  const A = await device(drive, 'as1');
  await A.repo.save('classes', { id: 'as1', name: 'AS', as: true, students: [{ id: 's1', first: 'Léa', initial: 'D', active: true }] });
  await A.repo.save('classes', { id: 'c5b', name: '5B', students: [{ id: 'x', first: 'Zoé', initial: 'M' }] });
  await A.repo.save('evaluations', { id: 'ev', classId: 'c5b' });
  await A.repo.setMeta('raquettesInv', { total: 30, log: [] });
  await A.engine.run();
  assert.deepEqual(drive.data.records.classes.map((c) => c.id), ['as1']);
  assert.deepEqual(drive.data.records.evaluations, []);
  assert.deepEqual(drive.data.records.freetools.map((r) => r.id), ['meta:raquettesInv']);
  assert.equal(A.repo.getMeta('syncBase', null), null, 'la synchro personnelle garde sa propre mémoire');

  // un collègue rejoint : il reçoit l'AS de l'équipe ; ses inscrits passent dedans, son ancienne AS va à la corbeille
  const B = await device(drive, 'as1');
  await B.repo.save('classes', { id: 'asB', name: 'AS', as: true, students: [{ id: 'k', first: 'Yan', initial: 'K', active: true }, { id: 'p', first: 'Prénom', initial: 'N', active: true }] });
  await B.engine.run();
  assert.equal(await adoptTeamAS(B.repo, 'as1'), 1);
  assert.ok(B.repo.get('classes', 'asB').deleted);
  assert.deepEqual(B.repo.get('classes', 'as1').students.map((s) => s.first).sort(), ['Léa', 'Yan']);
  await B.engine.run();
  await A.engine.run();
  assert.deepEqual(A.repo.get('classes', 'as1').students.map((s) => s.first).sort(), ['Léa', 'Yan'], 'le nouvel inscrit arrive chez le premier collègue');
  assert.ok(!drive.data.records.classes.some((c) => c.id === 'asB'));
});
