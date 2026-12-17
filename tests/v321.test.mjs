// 3.2.1 — Équilibre des rotations du Tournoi : chaque équipe joue au même rythme du début à la fin.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as TN from '../js/logic/tournament.js';

test('Tournoi : rythme équilibré (1 à 3 poules, 3 à 12 équipes, 1 à 3 terrains, rencontres, matchs par équipe)', () => {
  let worst = 0, cases = 0;
  for (const P of [1, 2, 3]) for (let n = 3; n <= 12; n++) for (const C of [1, 2, 3]) for (const meet of [1, 2]) for (const perTeam of [null, 2, 3]) {
    if (n / P < 2) continue;
    const teams = Array.from({ length: n }, (_, i) => ({ id: `t${i}`, pool: 'ABC'[i % P] }));
    for (const seed of [7, 99]) {
      const ms = TN.generateSchedule(teams, { courts: C, meet, perTeam, seed });
      const b = TN.balance(teams.map((x) => x.id), ms);
      worst = Math.max(worst, b.pace); cases++;
      // dans une poule, chacun joue autant (à 1 près)
      for (const p of 'ABC'.slice(0, P)) {
        const ids = teams.filter((x) => x.pool === p).map((x) => x.id);
        const v = ids.map((i) => b.plays[i]);
        assert.ok(Math.max(...v) - Math.min(...v) <= 1, `poule ${p}, ${n} équipes, ${C} terrains : ${v}`);
      }
      assert.ok(b.pace <= 1.6, `${P} poule(s), ${n} équipes, ${C} terrain(s), ${meet} rencontre(s), ${perTeam ?? 'tous'} matchs : une équipe attend trop (${b.pace})`);
    }
  }
  assert.ok(cases > 900);
});

test('Tournoi : une petite poule ne joue pas tout au début', () => {
  // poule A de 5, poule B de 3, 2 terrains : les équipes de B jouent jusqu'au bout
  const teams = [...Array.from({ length: 5 }, (_, i) => ({ id: `a${i}`, pool: 'A' })), ...Array.from({ length: 3 }, (_, i) => ({ id: `b${i}`, pool: 'B' }))];
  const ms = TN.generateSchedule(teams, { courts: 2, seed: 3 }).filter((m) => m.phase === 'poule');
  const S = Math.max(...ms.map((m) => m.slot)) + 1;
  const lastB = Math.max(...ms.filter((m) => m.pool === 'B').map((m) => m.slot));
  assert.ok(lastB >= S - 3, `dernier match de la poule B à la ronde ${lastB + 1} sur ${S}`);
});
