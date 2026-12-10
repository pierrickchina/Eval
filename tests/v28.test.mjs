// 2.8 · Synchro : fusion à tous les niveaux et à trois versions (locale, distante, dernière version commune).
import test from 'node:test';
import assert from 'node:assert/strict';
import { MemStore } from '../js/data/db.js';
import { Repo } from '../js/data/repo.js';
import { SyncEngine, RemoteChangedError, mergeRecords } from '../js/sync/engine.js';

const clone = (o) => structuredClone(o);
const cls0 = () => ({ id: 'c1', name: '4e A', updatedAt: 10, students: [{ id: 's1', first: 'Ali', initial: 'B' }, { id: 's2', first: 'Bea', initial: 'C' }],
  activities: [{ id: 'hb', name: 'Handball', tools: [{ type: 'tournoi' }], tournois: [{ id: 't0', name: 'Tournoi 0' }], equipes: { sets: [{ id: 'e0', name: 'Leçon 1' }] } }],
  today: { date: '2026-12-10', status: { s1: 'absent' } } });

test('sans version commune : un tournoi d\'un côté, des équipes de l\'autre, dans la même activité → les deux restent', () => {
  const a = cls0(); a.activities[0].tournois.push({ id: 't1', name: 'Tournoi tablette' }); a.updatedAt = 20;
  const b = cls0(); b.activities[0].equipes.sets.push({ id: 'e1', name: 'Leçon 2' }); b.updatedAt = 30;
  const m = mergeRecords('classes', a, b, 'd');
  assert.deepEqual(m.activities[0].tournois.map((x) => x.id).sort(), ['t0', 't1']);
  assert.deepEqual(m.activities[0].equipes.sets.map((x) => x.id), ['e0', 'e1']);
});

test('sans version commune : une clé retirée d\'un relevé (élève redevenu présent) ne réapparaît pas', () => {
  const a = cls0(); a.updatedAt = 20;
  const b = cls0(); delete b.today.status.s1; b.updatedAt = 30; // le plus récent : Ali présent
  assert.deepEqual(mergeRecords('classes', a, b, 'd').today.status, {});
});

test('avec version commune : chacun garde sa modification, les suppressions sont respectées', () => {
  const p = cls0();
  const a = clone(p); a.updatedAt = 20;
  a.name = '4e A bis'; // renommée sur la tablette
  a.activities[0].tournois = []; // tournoi supprimé sur la tablette
  const b = clone(p); b.updatedAt = 30;
  b.students[1].first = 'Béa'; // prénom corrigé sur le téléphone
  b.activities[0].equipes.sets.push({ id: 'e1', name: 'Leçon 2' });
  const m = mergeRecords('classes', a, b, 'd', p);
  assert.equal(m.name, '4e A bis', 'changé seulement sur la tablette (la plus ancienne) : repris');
  assert.equal(m.students[1].first, 'Béa');
  assert.deepEqual(m.activities[0].tournois, [], 'le tournoi supprimé ne revient pas');
  assert.deepEqual(m.activities[0].equipes.sets.map((x) => x.id), ['e0', 'e1']);
  assert.ok(m.updatedAt > 30); assert.equal(m.deviceId, 'd');
});

test('avec version commune : modifié d\'un côté, supprimé de l\'autre → gardé ; même champ changé des deux côtés → le plus récent', () => {
  const p = cls0();
  const a = clone(p); a.updatedAt = 20; a.activities[0].tournois[0].name = 'Finale'; a.name = 'Tablette';
  const b = clone(p); b.updatedAt = 30; b.activities[0].tournois = []; b.name = 'Téléphone';
  const m = mergeRecords('classes', a, b, 'd', p);
  assert.deepEqual(m.activities[0].tournois.map((x) => x.name), ['Finale']);
  assert.equal(m.name, 'Téléphone');
});

test('réglage partagé (séances gardées d\'un outil) : suppression respectée avec la version commune', () => {
  const p = { id: 'meta:seances:montee:hb', type: 'meta', key: 'seances:montee:hb', updatedAt: 10, value: [{ id: 'x' }, { id: 'y' }] };
  const a = { ...clone(p), updatedAt: 20, value: [{ id: 'y' }] }; // x supprimée sur la tablette
  const b = { ...clone(p), updatedAt: 30, value: [{ id: 'x' }, { id: 'y' }, { id: 'z' }] }; // z ajoutée sur le téléphone
  assert.deepEqual(mergeRecords('freetools', a, b, 'd', p).value.map((v) => v.id), ['y', 'z']);
  assert.deepEqual(mergeRecords('freetools', a, b, 'd').value.map((v) => v.id).sort(), ['x', 'y', 'z'], 'sans version commune : rien n\'est perdu');
});

test('suppression de l\'élément entier : la plus récente des deux actions gagne (inchangé)', () => {
  const a = { ...cls0(), updatedAt: 40, deleted: true };
  assert.ok(mergeRecords('classes', a, { ...cls0(), updatedAt: 30 }, 'd').deleted);
  assert.ok(!mergeRecords('classes', { ...cls0(), updatedAt: 20, deleted: true }, { ...cls0(), updatedAt: 30 }, 'd').deleted);
});

// ---------- Deux appareils, un Drive simulé ----------
class FakeDrive {
  constructor() { this.data = null; this.version = 0; }
  async getRemote() { return { version: this.version, data: this.data ? structuredClone(this.data) : null }; }
  async putRemote(data, expected) { if (expected !== this.version) throw new RemoteChangedError(); this.data = structuredClone(data); return ++this.version; }
}
const tick = () => new Promise((r) => setTimeout(r, 3));
async function device(drive, store = new MemStore()) {
  const repo = new Repo(store); await repo.init();
  return { repo, store, engine: new SyncEngine({ repo, api: drive }) };
}

test('tablette et téléphone hors connexion sur la même classe : tout est gardé, la suppression aussi', async () => {
  const drive = new FakeDrive();
  const T = await device(drive), P = await device(drive);
  const c = cls0(); delete c.updatedAt;
  await T.repo.save('classes', c); await T.engine.run(); await P.engine.run();
  assert.ok(T.repo.ancestor('classes:c1') && P.repo.ancestor('classes:c1'), 'chaque appareil garde la version commune');
  // hors connexion : la tablette ajoute un tournoi et supprime l'élève s2 ; le téléphone fait des équipes
  const t = T.repo.get('classes', 'c1'); t.activities[0].tournois.push({ id: 't1', name: 'Tournoi du jour' }); t.students = t.students.filter((s) => s.id !== 's2');
  await T.repo.save('classes', t); await tick();
  const p = P.repo.get('classes', 'c1'); p.activities[0].equipes.sets.push({ id: 'e1', name: 'Leçon 2' });
  await P.repo.save('classes', p); await tick();
  await T.engine.run(); const r = await P.engine.run(); await T.engine.run();
  assert.equal(r.merged, 1);
  for (const D of [T, P]) {
    const x = D.repo.get('classes', 'c1');
    assert.deepEqual(x.activities[0].tournois.map((y) => y.id), ['t0', 't1']);
    assert.deepEqual(x.activities[0].equipes.sets.map((y) => y.id), ['e0', 'e1']);
    assert.deepEqual(x.students.map((s) => s.id), ['s1'], 'l\'élève retiré ne revient pas');
  }
});

test('la version commune est gardée dans l\'appareil (relue au redémarrage), jamais envoyée sur le Drive', async () => {
  const drive = new FakeDrive();
  const store = new MemStore();
  const A = await device(drive, store);
  await A.repo.save('classes', { ...cls0(), updatedAt: undefined }); await A.engine.run();
  const again = await device(drive, store);
  assert.ok(again.repo.ancestor('classes:c1'));
  assert.ok(!JSON.stringify(drive.data).includes('ancestors'));
  assert.ok(!('ancestors' in again.repo.exportAll()));
});

test('enregistrement raté : signalé au lieu d\'être perdu en silence', async () => {
  const store = new MemStore(); const repo = new Repo(store); await repo.init();
  const seen = []; repo.onWriteError = (e) => seen.push(e.message);
  store.put = async () => { throw new Error('QuotaExceededError'); };
  await repo.save('classes', { id: 'c9', name: 'X' }).catch(() => {});
  await repo.flush(); await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual(seen, ['QuotaExceededError']);
  assert.equal(repo.get('classes', 'c9').name, 'X', 'la donnée reste à l\'écran');
});
