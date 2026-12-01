// Tests 2.2 : stratégie TT, texte compétition AS, règle sport collectif, import Trame EPS, préférences, Kivaou défi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as ST from '../js/logic/strategie.js';
import * as AS from '../js/logic/as.js';
import * as KV from '../js/logic/kivaou.js';
import { tablesFromXml, trameToSequence } from '../js/import/trame.js';
import { readPrefs, writePrefs } from '../js/data/repo.js';
import { paletteFromColor } from '../js/ui/classIcon.js';
import { wo8Cfg } from '../js/data/ctplus.js';

test('stratégie : point fort = valeur la plus haute, ex aequo possibles', () => {
  assert.deepEqual(ST.pointsForts({ reg: 2, place: 5, effet: 5 }), ['place', 'effet']);
  assert.deepEqual(ST.pointsForts({}), []);
  assert.equal(ST.nextValue(null), 1); assert.equal(ST.nextValue(5), null); assert.equal(ST.nextValue(3), 4);
  const ex = ST.exemples('fort', 'serv');
  assert.equal(ex.length, 2); assert.match(ex[0].text, /je bloque/); assert.match(ex[1].text, /j'attaque dès la remise en jeu/);
  assert.equal(ST.exemples(null, null).length, 0);
});

test('AS : texte de compétition sur le modèle de l\'enseignant', () => {
  const t = { ...AS.newTeam('Handball', 'M'), date: '2026-11-18', rdv: '12h15', repasLieu: 'aux Lilas', retour: 'entre 16h et 16h30' };
  const txt = AS.teamText(t);
  assert.match(txt, /^Bonjour à tous et toutes,/);
  assert.match(txt, /Nous emmenons une équipe de handball minimes garçons à un match ce mercredi 18 novembre\./);
  assert.match(txt, /- Rendez-vous devant le collège au Pré-Saint-Gervais à 12h15\./);
  assert.match(txt, /le mangeront à l'arrivée aux Lilas\./);
  assert.match(txt, /- Retour prévu entre 16h et 16h30\./);
  assert.match(txt, /Merci à tous de me confirmer votre présence/);
  assert.match(txt, /Cordialement$/);
  assert.match(AS.teamText({ ...AS.newTeam('Futsal', 'all'), genre: 'X' }), /équipe de futsal à un match\./);
});

test('AS : handball ou futsal => activité principale « Sport collectif »', () => {
  assert.deepEqual(AS.fixCollectif({ main: 'Boxe', sec: ['Handball'] }), { main: 'Sport collectif', sec: ['Handball'] });
  assert.deepEqual(AS.fixCollectif({ main: 'Futsal', sec: [] }), { main: 'Sport collectif', sec: ['Futsal'] });
  assert.equal(AS.fixCollectif({ main: 'Yoga', sec: ['Boxe'] }).main, 'Yoga');
});

const cell = (...ps) => `<w:tc>${ps.map((p) => `<w:p><w:r><w:t>${p}</w:t></w:r></w:p>`).join('')}</w:tc>`;
const row = (...cs) => `<w:tr>${cs.join('')}</w:tr>`;
const tbl = (...rs) => `<w:tbl>${rs.join('')}</w:tbl>`;
test('Trame EPS (.docx) : en-tête, plan, fiche séance', () => {
  const xml = '<w:body>'
    + tbl(row(cell('FICHE SÉQUENCE'), cell('CLASSE', '4e'), cell('APSA', 'CO'), cell('Nb séances', '7')))
    + tbl(row(cell('LA CLASSE · POINTS D’APPUI', 'Classe motivée'), cell('VIGILANCES'), cell('À SUIVRE · PAI / PAP, inaptes → rôle')))
    + tbl(row(cell('Fil Rouge', 'Parcours de plus en plus difficiles')))
    + tbl(row(cell('SÉANCE'), cell('Objectif'), cell('SITUATION CLÉ'), cell('RÔLE / OUTIL NOUVEAU'), cell('POINTS ÉVAL.')), row(cell('S1'), cell('Découverte'), cell('Petits parcours'), cell('Kivaou'), cell('')), row(cell('S2'), cell(''), cell(''), cell(''), cell('')))
    + tbl(row(cell('SÉCURITÉ', 'Rester par 2')))
    + tbl(row(cell('FICHE SÉANCE'), cell('CLASSE', '4e'), cell('SÉANCE', '2')))
    + tbl(row(cell('BUT DE LA SÉANCE', 'Orienter sa carte'), cell('CRITÈRE DE RÉUSSITE', '5 balises')))
    + tbl(row(cell('TEMPS'), cell('QUOI'), cell('ORGANISATION / MATÉRIEL'), cell('CONSIGNES CLÉS'), cell('+ / −')), row(cell('10′'), cell('Échauffement'), cell('Plots'), cell('Trottiner'), cell('')))
    + tbl(row(cell('BILAN', 'Bien'), cell('À REPRENDRE', 'Les légendes'), cell('ÉLÈVES / GROUPES À SUIVRE'), cell('À AJUSTER EN S+1', 'Moins de balises')))
    + '</w:body>';
  const r = trameToSequence(tablesFromXml(xml));
  assert.equal(r.level, '4e'); assert.equal(r.activity, 'CO');
  assert.equal(r.profile.appui, 'Classe motivée');
  assert.equal(r.sequence.filRouge, 'Parcours de plus en plus difficiles');
  assert.equal(r.sequence.securite, 'Rester par 2');
  assert.equal(r.sequence.seances.length, 7);
  assert.equal(r.sequence.seances[0].situation, 'Petits parcours');
  const f = r.sequence.seances[1].fiche;
  assert.equal(f.but, 'Orienter sa carte'); assert.equal(f.critere, '5 balises');
  assert.equal(f.deroule.length, 1); assert.equal(f.deroule[0].orga, 'Plots');
  assert.match(f.aReprendre, /Bilan : Bien/); assert.equal(f.aAjuster, 'Moins de balises');
});

test('Sauvegarde : préférences de l\'appareil (aller-retour)', () => {
  const mk = (o = {}) => { const m = new Map(Object.entries(o)); return { get length() { return m.size; }, key: (i) => [...m.keys()][i], getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m }; };
  const a = mk({ 'eps-zoom': '{"x":1}', 'eps-route': 'r', 'eps-selfeval-lock': '{}', autre: '1', 'eps-mini-fold': '1' });
  const p = readPrefs(a);
  assert.deepEqual(Object.keys(p).sort(), ['eps-mini-fold', 'eps-zoom']);
  const b = mk({ 'eps-zoom': 'local' });
  assert.equal(writePrefs(p, false, b), 1); assert.equal(b.getItem('eps-zoom'), 'local');
  assert.equal(writePrefs(p, true, b), 2); assert.equal(b.getItem('eps-zoom'), '{"x":1}');
});

test('Kivaou : défi lié, arrivée trop rapide', () => {
  const K = { settings: { maxMin: 20, malusMin: 2, courses: [{ id: 'A', name: 'A', balises: 6 }] }, sessions: [] };
  const s = KV.todaySession(K, '2026-12-01');
  const [a, b] = KV.addDuel(K, s, ['x'], ['y'], 'A');
  assert.equal(KV.partnerOf(s, a), b);
  KV.go(a, 1000); KV.go(b, 1000); KV.arrive(a, 120000);
  assert.equal(KV.settled(s, a), false);
  KV.arrive(b, 130000);
  assert.equal(KV.settled(s, a), true);
  const g = KV.addGroup(K, s, ['z'], 'A'); KV.go(g, 1000); KV.arrive(g, 30000);
  assert.equal(KV.tooShort(g), true);
});

test('Icônes de classe : couleurs tirées de la couleur choisie ; 8 min WO', () => {
  const p = paletteFromColor('#a5d0f2');
  assert.equal(p.length, 4); assert.ok(p.every((x) => x.startsWith('hsl(')));
  assert.deepEqual([wo8Cfg(1).work, wo8Cfg(1).rest, wo8Cfg(3).work, wo8Cfg(3).rest, wo8Cfg(2).stations, wo8Cfg(2).rounds], [35, 25, 45, 15, 4, 2]);
});
