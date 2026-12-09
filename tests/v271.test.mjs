// Tests 2.7.1 : classe AS en double (créée sur un appareil avant sa première synchro).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mainAS, emptyDuplicateAS, newASClass } from '../js/logic/as.js';

test('AS en double : on garde celle qui a des élèves, la copie vide est à retirer', () => {
  const full = newASClass(1000); full.students = Array.from({ length: 79 }, (_, i) => ({ id: `s${i}`, first: 'A', initial: 'B' }));
  const empty = newASClass(5000);
  const cls = [{ id: 'c1', name: '4A', students: [] }, empty, full];
  assert.equal(mainAS(cls), full);
  assert.deepEqual(emptyDuplicateAS(cls), [empty]);
  // une copie qui a un appel n'est jamais retirée automatiquement
  empty.asAppels = [{ id: 'a1' }];
  assert.deepEqual(emptyDuplicateAS(cls), []);
  // une seule AS : rien à retirer
  assert.deepEqual(emptyDuplicateAS([full]), []);
  assert.equal(mainAS([]), null);
});
