// Tests 3.0 : changement de classe (historique gardé), journal simple, homonymes (voir aussi v21).
import test from 'node:test';
import assert from 'node:assert/strict';
import { moveStudentToClass, classNotes } from '../js/logic/classes.js';
import { endSession } from '../js/logic/sequence.js';
import { studentHistory } from '../js/logic/evaluation.js';

test('3.0 · changer de classe : même identifiant, oublis suivis, ancien élève dans l\'ancienne classe', () => {
  const a = { id: 'A', students: [{ id: 's1', first: 'Ali', initial: 'B', active: true }], forgets: { s1: ['2026-11-02'] } };
  const b = { id: 'B', students: [], forgets: { } };
  const ev = { id: 'e1', classId: 'A', date: '2026-11-03', model: { competences: [{ id: 'c1', max: 20 }] }, students: [{ id: 's1', first: 'Ali', initial: 'B' }], results: { s1: { c1: { score: 12, validated: true } } }, status: {} };
  const moved = moveStudentToClass(a, b, 's1', 5);
  assert.equal(moved.id, 's1'); assert.equal(b.students[0].active, true);
  assert.equal(a.students[0].active, false); assert.equal(a.students[0].movedTo, 'B');
  assert.deepEqual(b.forgets.s1, ['2026-11-02']);
  assert.equal(studentHistory([ev], 's1').length, 1, 'ses notes restent à lui');
  assert.ok(classNotes([ev], a).rows.some((r) => r.student.id === 's1'), 'visible comme ancien élève dans l\'ancienne classe');
  assert.equal(moveStudentToClass(a, a, 's1'), null);
});

test('3.0 · Fin de séance : outils utilisés notés dans le journal et la séance, onglets rangés', () => {
  const cls = { today: { date: '2026-12-11', open: [{ type: 'tables' }], draft: { now: 'x', next: '' } }, journal: [] };
  const e = endSession(cls, { act: null, students: [{ id: 's1' }], statusOf: () => 'present', tools: ['Tables', 'Équipes'], d: '2026-12-11' });
  assert.deepEqual(e.tools, ['Tables', 'Équipes']);
  assert.deepEqual(cls.today.open, []);
});

test('3.0 · fiche élève : appel des séances, oublis, rôles, tables, tournois', async () => {
  const { studentFile } = await import('../js/logic/fiche.js');
  const cls = { id: 'c', students: [{ id: 's1' }], forgets: { s1: ['2026-11-02', '2026-11-09'] },
    journal: [{ date: '2026-11-02', absent: ['s1'], inapte: [] }, { date: '2026-11-09', absent: [], inapte: ['s1'] }, { date: '2026-11-16', absent: [], inapte: [] }],
    activities: [{ name: 'Tennis de table', tools: [], ladders: { tables: { duos: [], sessions: [
      { id: 'a', date: '2026-11-02', createdAt: 1, unit: 'solo', tables: [{ n: 5, units: ['s1', 'x'] }], ranking: {} },
      { id: 'b', date: '2026-11-09', createdAt: 2, unit: 'solo', tables: [{ n: 4, units: ['s1', 'y'] }], ranking: {} }] } } }] };
  const F = studentFile(cls, 's1');
  assert.equal(F.forgets, 2); assert.equal(F.absent, 1); assert.equal(F.inapte, 1); assert.equal(F.sessions, 3);
  assert.deepEqual(F.ladders, [{ act: 'Tennis de table', label: 'Tables', path: [5, 4] }]);
  assert.deepEqual(F.roles, []); assert.deepEqual(F.tournaments, []);
});
