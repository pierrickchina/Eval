// Tests 2.4 : groupements (types, conversion), activité en cours ★, tableaux 8 / 12 min du Circuit training, stratégie.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as TM from '../js/logic/teams.js';
import { newActivity, currentAct } from '../js/logic/activities.js';
import { PROJECTS, projectCfg } from '../js/data/ctplus.js';
import { totalOf } from '../js/logic/intervals.js';
import * as ST from '../js/logic/strategie.js';

const setOf = (groups) => {
  const s = TM.newSet({ name: 'Test' });
  s.teams = groups.map((m, i) => { const t = TM.newTeam({ name: `Équipe ${i + 1}` }); t.members = m; return t; });
  return s;
};

test('Groupements : type, libellé « Troupes » en danse / acrosport', () => {
  const s = setOf([['a', 'b']]);
  assert.equal(TM.kindOf(s), 'equipes');
  s.kind = 'groupes';
  assert.equal(TM.kindLabel(s, 'Danse'), 'Troupes');
  assert.equal(TM.kindLabel(s, 'Acrosport'), 'Troupes');
  assert.equal(TM.kindLabel(s, 'Handball'), 'Groupes');
});

test('Convertir des équipes en duos : deux par deux, un élève seul rejoint le dernier duo', () => {
  const s = TM.convertSet(setOf([['a', 'b', 'c'], ['d', 'e']]), 'duos');
  const duos = TM.teamsOnly(s).map((t) => t.members);
  assert.deepEqual(duos, [['a', 'b'], ['c', 'd', 'e']]);
  assert.equal(TM.kindOf(s), 'duos');
});

test('Convertir en clubs : un club = 2 équipes rassemblées', () => {
  const s = TM.convertSet(setOf([['a', 'b'], ['c', 'd'], ['e', 'f'], ['g', 'h']]), 'clubs');
  assert.equal(TM.kindOf(s), 'clubs');
  assert.equal(s.clubs.length, 2);
  assert.deepEqual(TM.teamsOnly(s).filter((t) => t.clubId === s.clubs[0].id).map((t) => t.members), [['a', 'b'], ['c', 'd']]);
  const all = TM.teamsOnly(s).flatMap((t) => t.members).sort();
  assert.deepEqual(all, ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']); // personne ne se perd
});

test('Activité en cours : ★ choisie à la main, sinon la plus récente', () => {
  const a1 = newActivity('Handball', ['evaluation'], 1000);
  const a2 = newActivity('Badminton', ['evaluation'], 5000);
  const cls = { id: 'c', activities: [a1, a2], students: [] };
  assert.equal(currentAct(cls).id, a2.id);
  cls.currentActId = a1.id;
  assert.equal(currentAct(cls).id, a1.id);
});

test('Coaching : les tableaux 8 et 12 minutes du projet (mêmes valeurs que la fiche)', () => {
  const P = Object.fromEntries(PROJECTS.map((p) => [p.id, p]));
  assert.deepEqual(P.puissance.d[8], { rounds: 2, work: 45, rest: 45 });
  assert.deepEqual(P.hypertrophie.d[8], { rounds: 3, work: 25, rest: 35 });
  assert.deepEqual(P.tonification.d[8], { rounds: 4, work: 25, rest: 20 });
  assert.deepEqual(P.puissance.d[12], { rounds: 3, work: 30, rest: 60 });
  assert.deepEqual(P.hypertrophie.d[12], { rounds: 4, work: 25, rest: 40 });
  assert.deepEqual(P.tonification.d[12], { rounds: 5, work: 25, rest: 25 });
  // la durée réelle dépend du nombre d'exercices choisis
  const c3 = projectCfg('tonification', 8, 3), c5 = projectCfg('tonification', 8, 5);
  assert.equal(c3.rounds, 4); assert.equal(c3.stations, 3);
  assert.ok(totalOf(c5) > totalOf(c3));
});

test('Stratégie : point fort déduit, deux points faibles possibles', () => {
  const act = { name: 'Tennis de table' };
  const D = ST.strategieOf(act);
  assert.deepEqual(D.faible2, {});
  assert.deepEqual(ST.pointsForts({ reg: 2, fort: 4, effet: 4 }), ['fort', 'effet']);
  assert.equal(ST.exemples(null, 'serv')[0].kind, 'faible');
});
