// Tests 2.0 : temps commun, genre des élèves (saisie collée, tri), génération mixte / non mixte, quotas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clk, clockText } from '../js/logic/clock.js';
import { parseGender, parseStudentLine, genderRank } from '../js/data/schema.js';
import { quotas, mixAssign, newSet, addTeam, generate, teamsOnly, VEST_COLORS } from '../js/logic/teams.js';

test('clockText : mm:ss, décompte arrondi vers le haut, heures', () => {
  assert.equal(clockText(0), '00:00');
  assert.equal(clockText(61_000), '01:01');
  assert.equal(clockText(500, false), '00:01');
  assert.equal(clockText(3_661_000), '1:01:01');
});

const T0 = 1_800_000_000_000; // un horodatage réel
test('clk : départ, pause, reprise, fin de décompte pile à zéro', () => {
  const c = clk.make();
  clk.start(c, T0 + 1000);
  assert.equal(clk.ms(c, T0 + 4000), 3000);
  clk.pause(c, T0 + 4000);
  assert.equal(clk.on(c), false);
  assert.equal(clk.ms(c, T0 + 99_000), 3000);
  clk.toggle(c, T0 + 10_000);
  assert.equal(clk.ended(c, 5000, T0 + 11_000), false);
  assert.equal(clk.ended(c, 5000, T0 + 13_000), true);
  assert.deepEqual(c, { base: 5000, startedAt: null });
  clk.reset(c);
  assert.equal(clk.ms(c), 0);
});

test('clk : « tout en pause » via forEach (index en 2e argument) ne fausse pas le temps', () => {
  const a = { base: 0, startedAt: Date.now() - 2000 }, b = { base: 0, startedAt: Date.now() - 2000 };
  [a, b].forEach(clk.pause);
  for (const c of [a, b]) { assert.equal(c.startedAt, null); assert.ok(c.base >= 1990 && c.base < 3000, String(c.base)); }
  [a, b].forEach(clk.start);
  for (const c of [a, b]) assert.ok(Math.abs(c.startedAt - Date.now()) < 1000);
});

test('genre : lecture souple et tri (filles, garçons, autres, non renseignés)', () => {
  assert.equal(parseGender('F'), 'F');
  assert.equal(parseGender('fille'), 'F');
  assert.equal(parseGender('Garçon'), 'G');
  assert.equal(parseGender('h'), 'G');
  assert.equal(parseGender('autre'), 'A');
  assert.equal(parseGender(''), null);
  assert.equal(parseGender('Léa'), null);
  assert.deepEqual(['G', null, 'A', 'F'].sort((a, b) => genderRank(a) - genderRank(b)), ['F', 'G', 'A', null]);
});

test('liste collée : « Léa M », colonnes de tableur avec genre', () => {
  const a = parseStudentLine('Léa M');
  assert.equal(a.first, 'Léa'); assert.equal(a.initial, 'M'); assert.equal(a.gender, undefined);
  const b = parseStudentLine('Tom\tD\tG');
  assert.equal(b.first, 'Tom'); assert.equal(b.initial, 'D'); assert.equal(b.gender, 'G');
  const c = parseStudentLine('Inès;;fille');
  assert.equal(c.first, 'Inès'); assert.equal(c.initial, ''); assert.equal(c.gender, 'F');
  const d = parseStudentLine('Sam;F');
  assert.equal(d.initial, 'F'); assert.equal(d.gender, undefined); // une seule lettre en 2e colonne = l'initiale
});

test('quotas : répartition au prorata, total respecté', () => {
  assert.deepEqual(quotas(6, [4, 4, 4]), [2, 2, 2]);
  const q = quotas(5, [4, 4, 4]);
  assert.equal(q.reduce((a, b) => a + b, 0), 5);
  assert.ok(Math.max(...q) - Math.min(...q) <= 1);
  assert.deepEqual(quotas(3, [0, 0]), [0, 0]);
});

const kids = (nF, nG, nX = 0) => [
  ...Array.from({ length: nF }, (_, i) => ({ id: `f${i}`, gender: 'F' })),
  ...Array.from({ length: nG }, (_, i) => ({ id: `g${i}`, gender: 'G' })),
  ...Array.from({ length: nX }, (_, i) => ({ id: `x${i}` })),
];
const gmap = (list) => new Map(list.map((s) => [s.id, s.gender || null]));

test('génération « mixité équilibrée » : filles et garçons répartis dans chaque équipe', () => {
  const students = kids(8, 8);
  const set = newSet({ name: 'T' });
  const res = generate(set, students, { mode: 'random', teams: 4, mix: 'mixed', gender: gmap(students), seed: 7 });
  assert.deepEqual(res.violated, []);
  const teams = teamsOnly(set);
  assert.equal(teams.length, 4);
  for (const t of teams) {
    assert.equal(t.members.length, 4);
    assert.equal(t.members.filter((id) => id.startsWith('f')).length, 2);
  }
});

test('génération « non mixte » : chaque équipe est d\'un seul genre', () => {
  const students = kids(6, 10);
  const set = newSet({ name: 'T' });
  generate(set, students, { mode: 'random', teams: 4, mix: 'single', gender: gmap(students), seed: 3 });
  const teams = teamsOnly(set);
  const all = teams.flatMap((t) => t.members);
  assert.equal(all.length, 16);
  for (const t of teams) {
    const kinds = new Set(t.members.map((id) => id[0]));
    assert.ok(kinds.size <= 1, `équipe mixte : ${t.members.join(',')}`);
  }
  assert.ok(teams.some((t) => t.members[0]?.startsWith('f')) && teams.some((t) => t.members[0]?.startsWith('g')));
});

test('génération : sans genre renseigné, mix est sans effet ; non renseignés complètent', () => {
  const students = kids(0, 0, 9);
  const set = newSet({ name: 'T' });
  generate(set, students, { mode: 'random', teams: 3, mix: 'mixed', gender: gmap(students), seed: 1 });
  assert.deepEqual(teamsOnly(set).map((t) => t.members.length), [3, 3, 3]);
  const s2 = kids(4, 4, 2);
  const out = mixAssign({ players: s2.map((s) => s.id), containers: [{ id: 'a', fixed: [] }, { id: 'b', fixed: [] }], sizes: [5, 5], mode: 'random', scores: new Map(), rng: Math.random, mix: 'mixed', gender: gmap(s2) });
  assert.equal(out.size, 10);
  for (const id of ['a', 'b']) assert.equal([...out].filter(([p, c]) => c === id && p.startsWith('f')).length, 2);
});

test('addTeam : couleurs dans l\'ordre des chasubles du préréglage', () => {
  const set = newSet({ name: 'T' });
  const ids = VEST_COLORS.map((c) => c.id).filter((id) => id !== 'sans');
  const palette = [ids[3], ids[1]];
  assert.equal(addTeam(set, palette).color, ids[3]);
  assert.equal(addTeam(set, palette).color, ids[1]);
  assert.equal(addTeam(set, palette).color, ids[0]);
});
