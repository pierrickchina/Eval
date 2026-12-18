// 3.5 — Lot 4 : Acrosport (logique pure). Données inventées.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as AC from '../js/logic/acro.js';
import { toolsForActivity } from '../js/logic/activities.js';

const G = { a: 'F', b: 'G', c: 'F', d: 'G' };
const make = () => {
  const act = { name: 'Acrosport' };
  const A = AC.acroOf(act);
  const g = AC.newGroup('Groupe 1', ['a', 'b', 'c', 'd']);
  A.groups.push(g);
  return { act, A, g };
};

test('Acrosport : 36 figures avec photo, 10 exigences par défaut', () => {
  assert.equal(AC.FIGS.length, 36);
  for (const f of AC.FIGS) assert.ok(fs.existsSync(new URL(`../${AC.figImg(f.code)}`, import.meta.url)), f.code);
  const sw = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  for (const f of AC.FIGS) assert.ok(sw.includes(`'${AC.figImg(f.code)}'`), `hors connexion : ${f.code}`);
  const { A } = make();
  assert.equal(A.rules.length, 10);
  assert.ok(A.rules.every((r) => r.on));
  assert.ok(toolsForActivity('Acrosport').includes('acro'));
});

test('Acrosport : règles vérifiées (groupe mixte, durée, thème, participation, familles), règles à cocher', () => {
  const { A, g } = make();
  const res = () => Object.fromEntries(AC.checkRules(A.rules, g, (s) => G[s]).map((x) => [x.rule.id, x.ok]));
  let r = res();
  assert.equal(r.groupe, true);
  assert.equal(r.duree, false);
  assert.equal(r.familles, false);
  assert.equal(r.orient, false);
  g.duration = '1:45'; g.theme = 'Cirque'; g.music = 'Valse'; g.checks.orient = true;
  for (const fam of ['H', 'R', 'E', 'ATR']) AC.addFigure(g, `Q${fam}1`).sids = ['a', 'b', 'c', 'd'];
  AC.addFigure(g, 'DH2').sids = ['a', 'b']; AC.addFigure(g, 'DR2').sids = ['c', 'd'];
  AC.addFigure(g, 'TE3').sids = ['a', 'b', 'c']; AC.addFigure(g, 'TATR3').sids = ['b', 'c', 'd'];
  r = res();
  assert.deepEqual([r.duree, r.theme, r.familles, r.orient], [true, true, true, true]);
  assert.equal(r.partic, false, 'pas encore de figure dynamique');
  for (const s of ['a', 'b', 'c', 'd']) AC.addFigure(g, 'Roue').sids = [s];
  assert.equal(res().partic, true);
  // règle désactivée, règle ajoutée
  A.rules.find((x) => x.id === 'espace').on = false;
  A.rules.push(AC.newRule('Salut au public'));
  const ids = AC.checkRules(A.rules, g, (s) => G[s]).map((x) => x.rule.id);
  assert.ok(!ids.includes('espace'));
  assert.equal(ids.length, 10);
  // mixité inconnue : à cocher
  const ch = AC.checkRules(A.rules, g, () => null).find((x) => x.rule.id === 'groupe');
  assert.equal(ch.manual, true);
  assert.equal(ch.ok, false);
});

test('Acrosport : difficulté, pénalités et degrés proposés', () => {
  const { g } = make();
  AC.addFigure(g, 'TE3').sids = ['a', 'b', 'c'];
  AC.addFigure(g, 'TATR3').sids = ['a', 'b', 'd'];
  AC.addFigure(g, 'DH2').sids = ['c', 'd'];
  AC.addFigure(g, 'DR1').sids = ['c', 'd'];
  assert.equal(AC.diffPoints(g, 'a'), 4.5); // 2 figures C
  assert.equal(AC.diffPoints(g, 'c'), 3);   // 1 C + 1 B
  assert.equal(AC.proposeGym(g, 'a'), 'ac');
  g.pen = { chute: 1, tenu: 2 };            // − 2
  assert.equal(AC.penTotal(g), 2);
  assert.equal(AC.proposeGym(g, 'a'), 'ec');
  assert.equal(AC.proposeChoreo([{ ok: true }, { ok: true }]), 'ac');
  assert.equal(AC.proposeChoreo([{ ok: true }, { ok: false }]), 'ec');
  assert.equal(AC.proposeChoreo([{ ok: false }, { ok: false }, { ok: true }]), 'na');
  assert.equal(AC.parseDur("2'30"), 150);
  assert.equal(AC.parseDur('95 s'), 95);
  assert.deepEqual(AC.targetComps({ model: { competences: [{ id: 'x', name: 'Gymnaste / Acrobate' }, { id: 'y', name: 'Chorégraphe' }, { id: 'z', name: 'Gymnaste en groupe' }] } }), { gym: 'x', choreo: 'y' });
});

test('3.6 · Acrosport : joker, figures liées, flèches, thème / musique / durée demandés', () => {
  const g = AC.newGroup('G', ['a', 'b', 'c', 'd']);
  const f1 = AC.addFigure(g, 'DH1'), f2 = AC.addFigure(g, 'DR1'), f3 = AC.addFigure(g, 'QH1');
  assert.equal(AC.cycleMember(f1, 'a'), 'fait'); assert.equal(AC.cycleMember(f2, 'a'), 'fait');
  assert.deepEqual(AC.linkConflicts(g), [], 'pas liées : pas de conflit');
  f1.link = true; f1.after = 'Roue';
  assert.deepEqual(AC.linkConflicts(g), [{ sid: 'a', a: 0, b: 1 }]);
  assert.equal(AC.cycleMember(f2, 'a'), 'jok'); assert.deepEqual(AC.linkConflicts(g), [], 'joker permis');
  assert.equal(AC.cycleMember(f2, 'a'), null); assert.deepEqual(f2.jok, []);
  assert.ok(AC.moveFigure(g, 1, 1)); assert.deepEqual(g.figures.map((x) => x.code), ['DH1', 'QH1', 'DR1']);
  assert.equal(g.figures[0].link, true, 'la chaîne reste entre les places 1 et 2'); assert.ok(!AC.moveFigure(g, 2, 1));
  void f3;
  const A = AC.acroOf({});
  AC.setAsk(A, 'theme', false); assert.equal(A.rules.find((r) => r.id === 'theme').on, true);
  AC.setAsk(A, 'music', false); assert.equal(A.rules.find((r) => r.id === 'theme').on, false);
  AC.setAsk(A, 'duration', false); assert.equal(A.rules.find((r) => r.id === 'duree').on, false);
  AC.setAsk(A, 'music', true); g.music = '';
  const th = AC.checkRules(A.rules, g, () => null, (x) => x, A.ask).find((x) => x.rule.id === 'theme');
  assert.equal(th.ok, false); assert.equal(th.detail, 'Manque : musique');
});
