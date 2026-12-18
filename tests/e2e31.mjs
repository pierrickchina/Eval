// Test 3.1 dans Chromium : Kivaou (forme préréglée, mass start avec GO commun, commentaire, Modifier sans remise à zéro),
// Fin de séance qui prévient des groupes dehors, appel qui s'ouvre et se ferme librement, onglets de la séance,
// grille CO 4e et niveau proposé d'après Kivaou, couleur de l'espace.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.argv[2] || 'http://127.0.0.1:8765/index.html';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true, locale: 'fr-FR' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
let n = 0; const log = (m) => console.log(`✓ ${String(++n).padStart(2, '0')} ${m}`);
await page.addInitScript(() => { try { localStorage.setItem('eps-skip-tour', '1'); localStorage.setItem('eps-skip-welcome', '1'); localStorage.setItem('eps-display', JSON.stringify({ motion: 'reduced' })); } catch { /* */ } });
await page.goto(BASE); await page.waitForSelector('.toolbar .seg, .empty h2');
const go = (name, p = {}) => page.evaluate(async ([name, p]) => (await import('./js/app.js')).go(name, p), [name, p]);
const cls = () => page.evaluate((id) => window.__app.repo.get('classes', id), ids.c);

const ids = await page.evaluate(async () => {
  const { newActivity } = await import('./js/logic/activities.js');
  const r = window.__app.repo; const uid = () => Math.random().toString(36).slice(2, 10);
  const c = { id: uid(), name: '4e A', level: '4e', color: '#b8d8f2', year: '2026-2027', students: ['Ali', 'Bea', 'Cam', 'Dan', 'Eli', 'Fay'].map((f) => ({ id: uid(), first: f, initial: 'L', active: true })), createdAt: Date.now() };
  const co = newActivity('Course d\'orientation', ['kivaou', 'evaluation'], Date.now());
  c.activities = [co]; await r.save('classes', c);
  return { c: c.id, co: co.id };
});
const A = { from: 'classPage', classId: ids.c, scope: 'act', actId: ids.co };

// 1. Mass start : 4 élèves = 2 duos, balises partagées, un GO commun ; le groupe suivant reprend la même forme
await go('kivaou', A); await page.waitForSelector('.kivaou');
await page.click('.toolbar >> text=Nouveau groupe'); await page.click('.dlg .kvforms >> text=Mass start');
for (const x of ['Ali', 'Bea', 'Cam', 'Dan']) await page.click(`.kvpick .kvchip >> text=${x}`);
await page.click('.kvchip.course >> text=Parcours 3');
await page.click('.dlg-foot button:text-is("Prêt")'); await page.waitForSelector('.kvduos');
assert.match(await page.textContent('.kvduos'), /6 bal\..*5 bal\./s, '11 balises : 6 et 5');
assert.equal(await page.locator('.kvduos >> text=GO').count(), 0, 'pas de GO par carte : départ commun');
await page.click('.toolbar >> text=Nouveau groupe');
assert.match(await page.locator('.dlg .kvforms button.on').textContent(), /Mass start/, 'préréglé sur la forme du groupe précédent');
assert.match(await page.locator('.dlg .kvchip.course.on').textContent(), /Parcours 1/, '3.3 : parcours proposé (Parcours 3 déjà pris aujourd\'hui)');
await page.click('.dlg-foot >> text=Annuler');
await page.click('.toolbar >> text=GO mass start'); await page.waitForSelector('.kvduos .kvduo.out');
log('mass start : deux duos, balises partagées (6/5), préréglage du groupe suivant, GO commun');

// 2. Commentaire et Modifier : la course continue
const start0 = (await cls()).activities[0].kivaou.sessions[0].groups[0].start;
await page.click('.kvduos header [aria-label="Groupe"]'); await page.click('.popmenu >> text=Ajouter un commentaire');
await page.fill('.dlg textarea', 'Duo 2 parti sans boussole'); await page.click('.dlg-foot >> text=Enregistrer');
await page.waitForSelector('.kvduos .kvnote');
await page.click('.kvduos header [aria-label="Groupe"]'); await page.click('.popmenu >> text=Modifier');
await page.click('.kvchip.course >> text=Parcours 2'); await page.click('.dlg-foot >> text=Enregistrer');
const g = (await cls()).activities[0].kivaou.sessions[0].groups[0];
assert.equal(g.start, start0, 'départ gardé'); assert.equal(g.course, 'm2');
log('⋮ : commentaire sur la carte, Modifier le parcours sans remettre la course à zéro');

// 3. Fin de séance prévient ; appel ouvert / fermé librement
await go('classPage', { id: ids.c, tab: 'today' }); await page.waitForSelector('.tdroll');
await page.click('.tdrollclose'); await page.waitForSelector('.tdsum');
assert.match(await page.textContent('.tdsum'), /Appel pas encore fait/);
await page.click('.tdsum >> text=Ouvrir l\'appel'); await page.waitForSelector('.tdroll');
await page.click('.tdroll >> text=Appel fait'); await page.click('.tdsum >> text=Modifier l\'appel');
await page.click('.tdrollclose'); await page.waitForSelector('.tdsum');
assert.match(await page.textContent('.tdsum'), /présents/, 'fermer l\'appel le garde validé');
await page.click('.tdend'); await page.waitForSelector('.tdendwarn');
assert.match(await page.textContent('.tdendwarn'), /1 groupe n'est pas rentré/);
await page.click('.dlg-foot >> text=Annuler').catch(() => page.keyboard.press('Escape'));
log('Séance du jour : appel fermé / rouvert sans perdre « fait », Fin de séance prévient du groupe dehors');

// 4. Onglets de la séance : une carte ouverte dans un outil épinglé aujourd'hui y apparaît
await page.evaluate(async ([cid, aid]) => {
  const c = window.__app.repo.get('classes', cid); c.today.tools = [{ type: 'equipes', actId: aid }]; await window.__app.repo.save('classes', c);
}, [ids.c, ids.co]);
await go('equipes', A); await page.waitForSelector('.newtile, .insttabs');
await page.locator('.newtile').first().click(); await page.click('.dlg-foot >> text=Créer');
await page.waitForFunction(() => window.__app.route.setId);
await page.waitForFunction((cid) => (window.__app.repo.get('classes', cid).today.open || []).some((x) => x.type === 'equipes' && x.params?.setId), ids.c);
log('outil épinglé aujourd\'hui : la carte ouverte rejoint les onglets de la Séance du jour');

// 5. Grille CO 4e et niveau proposé d'après la boucle A faite dans Kivaou
const evId = await page.evaluate(async ([cid, aid]) => {
  const r = window.__app.repo; const KV = await import('./js/logic/kivaou.js'); const EV = await import('./js/logic/evaluation.js');
  const c = r.get('classes', cid); const a = c.activities[0];
  const K = KV.kivaouOf(a); const s = K.sessions[0];
  const g = KV.addGroup(K, s, [c.students[4].id], 'eA1'); g.start = Date.now() - 7.5 * 60000; g.end = Date.now(); g.found = 5;
  await r.save('classes', c);
  const m = r.list('models').find((x) => x.activity === 'Course d\'orientation');
  const ev = EV.createEvaluation({ cls: c, model: m, date: '2026-12-15' }); ev.activityId = aid; await r.save('evaluations', ev);
  return ev.id;
}, [ids.c, ids.co]);
await go('eval', { id: evId, from: 'classPage', classId: ids.c }); await page.waitForSelector('button.nm');
await page.click('button.nm:has-text("Eli")');
await page.waitForSelector('.perfrow:has-text("Kivaou")');
assert.match(await page.locator('.perfrow:has-text("Kivaou")').first().textContent(), /Boucle A1 · 07:30 · 5\/5/);
log('grille CO 4e installée ; boucle A faite dans Kivaou → niveau proposé dans l\'évaluation');

// 6. Couleur de l'espace
await go('home'); assert.equal(await page.evaluate(() => document.documentElement.dataset.space), 'home');
await go('kivaou', A); await page.waitForSelector('.kivaou');
assert.equal(await page.evaluate(() => document.documentElement.dataset.space), 'class');
log('une couleur discrète par espace (accueil, classe…)');

assert.deepEqual(errors, []);
log('aucune erreur dans la console');
await browser.close();
