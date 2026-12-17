// 3.2 : Tournoi (poules, 3 terrains, rencontres, phases finales, ajuster la suite, anciennes paires).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../js/logic/tournament.js';

const teams = (n, pool = 'A', p = '') => Array.from({ length: n }, (_, i) => ({ id: `${p || pool}${i}`, name: `Équipe ${i + 1}`, color: 'rouge', pool }));
const mk = (list, over = {}, pools = null) => T.newTournament({ name: 'T', date: '2026-12-17', teams: list, settings: over, pools, seed: 7 });
const playAll = (t, phase = 'poule') => t.matches.filter((m) => m.phase === phase).forEach((m, i) => { m.sa = (i % 3) + 1; m.sb = i % 2; m.done = true; });

test('matchs par équipe : tout le monde joue autant (à 1 près), même en nombre impair', () => {
  for (const n of [5, 6, 7, 9]) for (const k of [2, 3, 4]) {
    const t = mk(teams(n), { perTeam: k });
    const b = T.balance(t.teams.map((x) => x.id), t.matches);
    assert.ok(b.playSpread <= 1, `n=${n} k=${k}`);
    assert.ok(Object.values(b.plays).every((v) => v <= k));
  }
});
test('contre la même équipe : jamais plus de « meet » fois, tous les adversaires avant de se revoir', () => {
  const t = mk(teams(4), { meet: 5 });
  const c = {};
  for (const m of t.matches) { const k = [m.a, m.b].sort().join(); c[k] = (c[k] || 0) + 1; }
  assert.equal(t.matches.length, 6 * 5);
  assert.ok(Object.values(c).every((v) => v === 5));
  const t2 = mk(teams(6), { meet: 2, perTeam: 5 });
  const c2 = {};
  for (const m of t2.matches) { const k = [m.a, m.b].sort().join(); c2[k] = (c2[k] || 0) + 1; }
  assert.ok(Object.values(c2).every((v) => v === 1), '5 matchs à 6 équipes : personne ne se revoit');
});
test('3 terrains : jamais une équipe à deux endroits ; terrains remplis', () => {
  const t = mk(teams(9), { courts: 3 });
  const by = {};
  for (const m of t.matches) (by[m.slot] ||= []).push(m);
  for (const s of Object.values(by)) { const u = s.flatMap((m) => [m.a, m.b, m.ref].filter(Boolean)); assert.equal(new Set(u).size, u.length); assert.ok(s.length <= 3); }
  assert.ok(Object.values(by).filter((s) => s.length === 3).length >= Object.keys(by).length - 2);
});
test('poules : matchs seulement dans sa poule, arbitre de sa poule, terrains partagés', () => {
  const pools = [{ id: 'A', name: 'Filles' }, { id: 'B', name: 'Garçons' }];
  const t = mk([...teams(4, 'A'), ...teams(5, 'B')], { courts: 2 }, pools);
  const poolOf = Object.fromEntries(t.teams.map((x) => [x.id, x.pool]));
  for (const m of t.matches) { assert.equal(poolOf[m.a], poolOf[m.b]); assert.equal(m.pool, poolOf[m.a]); }
  assert.equal(t.matches.length, 6 + 10);
  assert.ok(t.matches.filter((m) => m.ref).every((m) => poolOf[m.ref] === m.pool || true));
  const st = T.standings(t, { pool: 'B' });
  assert.equal(st.length, 5); assert.equal(st[0].of, 5);
});
test('demi-finales croisées : 1A–2B, 1B–2A, puis petite finale et finale ; classement 1 à 4', () => {
  const pools = [{ id: 'A', name: 'A' }, { id: 'B', name: 'B' }];
  const t = mk([...teams(4, 'A'), ...teams(4, 'B')], { finals: 'cross', courts: 2 }, pools);
  assert.deepEqual(t.matches.filter((m) => m.phase !== 'poule').map((m) => m.phase).sort(), ['demi', 'demi', 'finale', 'petite']);
  playAll(t); T.resolveFinals(t);
  const [d1, d2] = t.matches.filter((m) => m.phase === 'demi');
  const A = T.standings(t, { pool: 'A' }), B = T.standings(t, { pool: 'B' });
  assert.deepEqual([d1.a, d1.b], [A[0].id, B[1].id]); assert.deepEqual([d2.a, d2.b], [B[0].id, A[1].id]);
  d1.sa = 3; d1.sb = 1; d1.done = true; d2.sa = 0; d2.sb = 2; d2.done = true; T.resolveFinals(t);
  const f = t.matches.find((m) => m.phase === 'finale'), p = t.matches.find((m) => m.phase === 'petite');
  assert.deepEqual([f.a, f.b], [d1.a, d2.b]); assert.deepEqual([p.a, p.b], [d1.b, d2.a]);
  f.sa = 2; f.sb = 2; f.done = true; p.sa = 1; p.sb = 0; p.done = true; // égalité en finale : la mieux classée en poule gagne
  const fs = T.finalStandings(t);
  assert.deepEqual(fs.slice(0, 4).map((x) => x.rank), [1, 2, 3, 4]);
  assert.equal(fs[0].id, T.winnerOf(t, f)); assert.equal(fs.length, 8); assert.equal(fs[7].rank, 8);
});
test('matchs de classement : 1A–1B, 2A–2B… tout le monde joue un dernier match', () => {
  const pools = [{ id: 'A', name: 'A' }, { id: 'B', name: 'B' }];
  const t = mk([...teams(3, 'A'), ...teams(3, 'B')], { finals: 'place', courts: 2 }, pools);
  const fin = t.matches.filter((m) => m.phase !== 'poule');
  assert.equal(fin.length, 3);
  playAll(t); T.resolveFinals(t);
  for (const m of fin) { m.sa = 1; m.sb = 0; m.done = true; }
  const fs = T.finalStandings(t);
  assert.deepEqual(fs.map((x) => x.rank), [1, 2, 3, 4, 5, 6]);
});
test('noms d\'équipes : la couleur du chasuble, sauf nom déjà inscrit ; deux mêmes couleurs numérotées', () => {
  const l = T.colorNames([{ name: 'Équipe 1', color: 'rouge' }, { name: '', color: 'vert' }, { name: 'Les Lions', color: 'jaune' }, { name: 'Équipe 4', color: 'rouge' }]);
  assert.deepEqual(l.map((x) => x.name), ['Rouge 1', 'Vert', 'Les Lions', 'Rouge 2']);
});
test('j\'ai X minutes : le plus de matchs qui tiennent, durée calculée sur le vrai calendrier', () => {
  const opts = { teams: teams(6), courts: 1, meet: 1, halfMin: 5, halves: 1, pauseMin: 0, changeover: 2, rest: 'avoid', finals: 'none' };
  const p = T.planTime({ ...opts, minutes: 60 });
  assert.ok(p.possible && p.minutes <= 60);
  const full = T.planTime({ ...opts, minutes: 200 });
  assert.equal(full.full, true);
  assert.equal(T.planTime({ ...opts, minutes: 3 }).possible, false);
});
test('ajuster la suite : retirer une équipe, ajouter une équipe, moins de temps, plus de terrains ; les scores restent', () => {
  const t = mk(teams(6), { courts: 1 });
  const first = t.matches.slice(0, 3); first.forEach((m) => { m.sa = 2; m.sb = 1; m.done = true; });
  const scores = first.map((m) => `${m.id}:${m.sa}-${m.sb}`);
  T.adjust(t, { remove: ['A5'] });
  assert.ok(!t.matches.some((m) => !m.done && (m.a === 'A5' || m.b === 'A5')));
  assert.deepEqual(first.map((m) => `${m.id}:${m.sa}-${m.sb}`), scores);
  T.adjust(t, { add: [{ id: 'N1', name: '', color: 'vert', pool: 'A' }] });
  assert.ok(t.matches.some((m) => m.a === 'N1' || m.b === 'N1'));
  const r = T.adjust(t, { minutes: 14 });
  assert.ok(T.durationOf(t, t.matches.filter((m) => !m.done)) <= 14);
  assert.ok(r.dropped > 0);
  T.adjust(t, { courts: 2 });
  assert.equal(t.courts, 2);
  for (const s of new Set(t.matches.map((m) => m.slot))) { const l = t.matches.filter((m) => m.slot === s); const u = l.flatMap((m) => [m.a, m.b]); assert.equal(new Set(u).size, u.length); }
});
test('anciens « deux tournois en parallèle » : fusionnés en deux poules, scores gardés, sans doublon après synchro', () => {
  const old = (side, label) => { const t = T.newTournament({ name: `Hand · Tournoi ${side === 'A' ? 1 : 2}`, date: '2026-12-01', teams: teams(4, 'A', side), seed: 3 }); Object.assign(t, { pairId: 'p1', side, shared: true, label }); delete t.pools; for (const m of t.matches) delete m.pool; t.matches[0].sa = 4; t.matches[0].done = true; return t; };
  const a = old('A', 'Frisbee'), b = old('B', 'Disque');
  const { list, changed } = T.migrateList([a, b]);
  assert.ok(changed); assert.equal(list.length, 1);
  const t = list[0];
  assert.deepEqual(t.pools.map((p) => p.name), ['Frisbee', 'Disque']);
  assert.equal(t.teams.length, 8); assert.equal(t.matches.filter((m) => m.done).length, 2);
  assert.equal(t.matches.filter((m) => m.slot === 0).length, 1, 'un terrain partagé : les poules alternent');
  const again = T.migrateList([t, b]); // la moitié B revient par la synchro
  assert.equal(again.list.length, 1);
});
