// Test 2.4 dans Chromium : menu ☰ et arborescence, Précédent qui remonte l'arbre, accueil d'outil + onglets temporaires,
// 📌 « Ajouter à la séance », carnet (activité en cours ★, onglet Évaluation), Défi de classe (accueil, onglets),
// Zones de chute (deux côtés, score, simple / double), Séquence (titre prérempli, une séance ouvre l'onglet Séances),
// Réglages › Modèles (niveaux sans évaluation grisés), Raquettes (suivante libre), pas d'erreur console.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.argv[2] || 'http://127.0.0.1:8765/index.html';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true, locale: 'fr-FR' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => { errors.push('pageerror: ' + e.message); console.log('PAGEERR', e.message); });
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
let n = 0; const log = (m) => console.log(`✓ ${String(++n).padStart(2, '0')} ${m}`);
await page.addInitScript(() => { try { localStorage.setItem('eps-skip-tour', '1'); localStorage.setItem('eps-skip-welcome', '1'); localStorage.setItem('eps-display', JSON.stringify({ motion: 'reduced' })); } catch { /* */ } });
await page.goto(BASE); await page.waitForSelector('.toolbar .seg, .empty h2');
const go = (name, p = {}) => page.evaluate(async ([name, p]) => (await import('./js/app.js')).go(name, p), [name, p]);
const route = () => page.evaluate(() => ({ ...window.__app.route }));
const cls = (id) => page.evaluate((id) => JSON.parse(JSON.stringify(window.__app.repo.get('classes', id))), id);

const ids = await page.evaluate(async () => {
  const { newActivity } = await import('./js/logic/activities.js');
  const r = window.__app.repo; const uid = () => Math.random().toString(36).slice(2, 10);
  const names = ['Ali', 'Bea', 'Cam', 'Dan', 'Eli', 'Fay'];
  const c = { id: uid(), name: '5e C', level: '5e', color: '#b8d8f2', year: '2026-2027', students: names.map((f) => ({ id: uid(), first: f, initial: 'L', active: true })), createdAt: Date.now() };
  const hb = newActivity('Handball', ['evaluation', 'kabaddi', 'defi'], Date.now());
  const bd = newActivity('Badminton', ['raquettes', 'volant'], Date.now() - 5000);
  c.activities = [hb, bd]; await r.save('classes', c);
  return { c: c.id, hb: hb.id, bd: bd.id, s: c.students.map((s) => s.id) };
});
const A = (act, more = {}) => ({ from: 'classPage', classId: ids.c, scope: 'act', actId: ids[act], ...more });

// 1. Menu ☰ : accueil, classes, outils, « Vous êtes ici »
await go('kabaddi', A('hb')); await page.waitForSelector('.instnew');
await page.click('.topbar .menubtn'); await page.waitForSelector('.drawer');
assert.ok(await page.locator('.drawer .drwitem:has-text("5e C")').count(), 'la classe dans le menu');
const path = await page.locator('.drwpath .drwstep').allTextContents();
assert.ok(path.length >= 3 && /5e C/.test(path.join(' ')), path.join(' › '));
await page.goBack(); await page.waitForTimeout(150);
assert.equal(await page.locator('.drawer').count(), 0, 'Précédent ferme d\'abord le menu');
log('menu ☰ : classes, outils et « Vous êtes ici » ; Précédent le referme');

// 2. Accueil d'outil + onglets temporaires (Kabaddi), Précédent : partie → accueil de l'outil → classe
await page.click('.newtile'); await page.waitForSelector('.kbattack');
assert.equal(await page.locator('.insttab:not(.home)').count(), 1);
await page.click('.insttab.home'); await page.waitForSelector('.instnew'); await page.click('.newtile'); await page.waitForSelector('.kbattack');
assert.equal(await page.locator('.insttab:not(.home)').count(), 2, 'deux parties ouvertes en onglets');
await page.locator('.insttab:not(.home) .insttabx').first().click(); await page.waitForTimeout(100);
assert.equal(await page.locator('.insttab:not(.home)').count(), 1, 'onglet fermé par ✕');
await page.click('[aria-label="Retour"]'); await page.waitForSelector('.instnew');
assert.equal((await route()).iid, undefined);
await page.click('[aria-label="Retour"]'); await page.waitForTimeout(150);
assert.equal((await route()).name, 'classPage');
log('accueil d\'outil, onglets temporaires avec ✕, Précédent remonte l\'arborescence');

// 3. 📌 Ajouter à la séance : la partie apparaît dans la Séance du jour
await go('kabaddi', A('hb')); await page.locator('.sescard').first().click(); await page.waitForSelector('.kbattack');
await page.click('.seapin'); await page.click('.dlg >> text=Aujourd\'hui'); await page.waitForTimeout(150);
let c = await cls(ids.c);
assert.ok((c.today?.tools || []).some((x) => x.type === 'kabaddi' && x.iid), 'partie ajoutée à aujourd\'hui');
await go('classPage', { id: ids.c, tab: 'today' }); await page.waitForSelector('.tdgrid, .today');
await page.click('.tdroll >> text=Appel fait'); 
assert.ok(await page.locator('text=Kabaddi').count());
log('📌 « Ajouter à la séance » : la partie de Kabaddi est dans la Séance du jour');

// 4. Carnet : activité en cours ★, onglet Évaluation
await go('classPage', { id: ids.c }); await page.waitForSelector('.actframe');
assert.match(await page.locator('.actframe').first().textContent(), /Handball/);
await page.locator('.actframe:has-text("Badminton") .actstar, .actframe.folded:has-text("Badminton") .foldhead').first().click();
await page.waitForTimeout(100);
const star = page.locator('.actframe:has-text("Badminton") .actstar'); if (await star.count()) await star.first().click();
await page.waitForTimeout(150); c = await cls(ids.c);
assert.equal(c.currentActId, ids.bd, 'Badminton devient l\'activité en cours');
await go('classPage', { id: ids.c }); await page.waitForSelector('.actframe.current');
assert.match(await page.locator('.actframe.current').first().textContent(), /Badminton/);
const tabs = await page.locator('.toolbar .seg').first().locator('button').allTextContents();
assert.equal(tabs.at(-1), 'Oublis');
log('carnet : ★ activité en cours en tête, Oublis en dernier onglet');

// 5. Défi de classe : accueil + onglets
await go('defi', A('hb')); await page.waitForSelector('.instnew');
await page.click('.newtile'); await page.waitForSelector('.dftable');
assert.equal(await page.locator('.dftable thead th.dfg').count(), 5, 'un en-tête coloré par groupe');
await page.locator('.dfin').first().fill('100'); await page.locator('.dfin').first().press('Tab');
await page.click('.insttab.home'); await page.waitForSelector('.sescard');
assert.match(await page.locator('.sescard').first().textContent(), /100 \/ 6000/);
log('Défi de classe : accueil (cartes), défi en onglet, groupes en couleurs');

// 6. Zones de chute : deux côtés, score, faute de l'adversaire, simple / double
await go('volant', A('bd')); await page.waitForSelector('canvas.vzcourt'); await page.waitForTimeout(200);
const box = await page.locator('canvas.vzcourt').boundingBox();
await page.mouse.click(box.x + 0.25 * box.width, box.y + 0.5 * box.height); // dedans, côté A → point pour B
await page.mouse.click(box.x + 0.75 * box.width, box.y + 0.02 * box.height); // couloir du double côté B → dehors en simple → point pour B
assert.equal((await page.textContent('.vzside.side-B .vzscore')).trim(), '2');
await page.click('.vzside.side-A .vzfoul');
assert.equal((await page.textContent('.vzside.side-A .vzscore')).trim(), '1');
await page.click('.toolbar .seg >> text=Double'); await page.waitForSelector('canvas.vzcourt');
assert.equal((await page.textContent('.vzside.side-B .vzscore')).trim(), '1', 'en double, le couloir est dedans : le point va à A');
assert.equal((await page.textContent('.vzside.side-A .vzscore')).trim(), '2');
await page.click('.toolbar >> text=Annuler'); await page.waitForTimeout(100);
assert.equal((await page.textContent('.vzside.side-A .vzscore')).trim(), '1', 'Annuler retire la dernière action (la faute)');
log('Zones de chute : deux côtés et leur score, « +1 faute de l\'adversaire », simple / double, Annuler');

// 7. Raquettes : suivante libre (pas déjà donnée, ni cassée)
await go('raquettes', A('bd')); await page.waitForSelector('.rqtile');
await page.locator('.rqtile').nth(0).click(); await page.click('.rqstate >> text=Bon état');
await page.locator('.rqtile').nth(1).click();
assert.match(await page.textContent('.dlg'), /Raquette n°/);
assert.equal((await page.locator('.dlg .stepper output').first().textContent()).trim(), '2');
await page.click('.dlg-foot >> text=Annuler');
log('Raquettes : la suivante libre est proposée (n°2 après le n°1 déjà donné)');

// 8. Séquence : titre prérempli, une séance ouvre l'onglet Séances
await go('sequence', A('hb')); await page.click('text=Créer la séquence'); await page.waitForSelector('.sqplan');
assert.equal(await page.inputValue('[data-fid="sq-title"]'), 'Handball · 5e');
await page.locator('.sqn').nth(1).click(); await page.waitForSelector('.sqsplit');
assert.equal((await route()).tab, 'seances');
await page.click('.toolbar .seg >> text=Séquence'); await page.waitForSelector('.sqplan');
log('Séquence : titre « Activité · niveau », une séance du plan ouvre l\'onglet Séances (et on revient au plan)');

// 9. Réglages › Modèles : niveaux sans évaluation grisés, premier niveau évalué présélectionné
await go('actModel', { act: 'Jeux athlétiques' }); await page.waitForSelector('.actmodel .seg'); // grille du Projet EPS en 5e seulement
assert.equal(await page.locator('.actmodel .seg button.on').textContent(), '5e', 'premier niveau avec une évaluation');
assert.ok(await page.locator('.actmodel .seg button.lvtab-6e.noeval').count(), '6e grisé');
assert.ok(await page.locator('.actmodel .seg button.lvtab-3e.noeval').count(), '3e grisé');
log('Modèles : niveaux sans évaluation grisés, premier niveau évalué ouvert');

assert.deepEqual(errors, []);
console.log('\nAucune erreur JavaScript.');
await browser.close();
