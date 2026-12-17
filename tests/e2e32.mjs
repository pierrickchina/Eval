// Test 3.2 dans Chromium : Montante-descendante (création, vainqueurs, ronde suivante, correction),
// classes de démonstration cachées, onglets Correction (Kivaou, Test VMA, Kabaddi, Mario Kart).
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

const ids = await page.evaluate(async () => {
  const { newActivity } = await import('./js/logic/activities.js');
  const r = window.__app.repo; const uid = () => Math.random().toString(36).slice(2, 10);
  const names = ['Ali', 'Bea', 'Cam', 'Dan', 'Eli', 'Fay', 'Gus', 'Hoa', 'Ines', 'Jul'];
  const c = { id: uid(), name: '5e T', level: '5e', color: '#b8d8f2', year: '2026-2027', students: names.map((f) => ({ id: uid(), first: f, initial: 'T', active: true })), createdAt: Date.now() };
  const tt = newActivity('Tennis de table', ['md'], Date.now());
  const co = newActivity('Course d\'orientation', ['kivaou'], Date.now());
  const du = newActivity('Demi-fond', ['vma'], Date.now());
  c.activities = [tt, co, du]; await r.save('classes', c);
  const d = { id: uid(), name: 'Démo Z', level: '6e', color: '#eee', year: '2026-2027', demo: true, students: [{ id: uid(), first: 'Zoé', initial: 'D', active: true }], createdAt: Date.now() };
  await r.save('classes', d);
  return { c: c.id, tt: tt.id, co: co.id, du: du.id, d: d.id };
});
const A = (actId, extra = {}) => ({ from: 'classPage', classId: ids.c, scope: 'act', actId, ...extra });

// 1. Montante-descendante : création (10 élèves → 3 tables), vainqueurs, ronde suivante
await go('md', A(ids.tt)); await page.waitForSelector('.newtile');
await page.click('.newtile'); await page.waitForSelector('.dlg-foot .btn.primary');
await page.click('.dlg-foot .btn.primary >> text=Créer'); await page.waitForSelector('.mdcourt');
assert.equal(await page.locator('.mdcourt').count(), 3, '10 élèves → 3 tables');
assert.ok(await page.locator('.tn-validate[disabled]').count(), 'ronde suivante bloquée tant que tout n\'est pas rempli');
assert.equal(await page.getByText(/chifoumi|dernier point/i).count(), 0, 'pas de « dernier point ou chifoumi »');
for (let i = 0; i < 3; i++) await page.locator('.mdcourt').nth(i).locator('.mdu[data-role="p"]').first().click();
await page.waitForSelector('.tn-validate:not([disabled])');
await page.click('.tn-validate'); await page.waitForTimeout(200);
assert.equal(await page.locator('.mdu.win').count(), 0, 'nouvelle ronde sans vainqueur');
log('MD : 3 tables pour 10 élèves, vainqueurs touchés, ronde suivante composée');

// 2. MD : correction (bilan + rondes jouées)
await page.click('.toolbar .seg >> text=Correction'); await page.waitForSelector('.mdcorr');
assert.ok(await page.locator('.mdcorr table').count() >= 2, 'bilan + rondes jouées');
log('MD : onglet Correction avec bilan et rondes');

// 3. Classes de démonstration cachées sans être supprimées
await page.evaluate(async () => { await window.__app.repo.setMeta('showDemo', false); });
await go('home'); await page.waitForTimeout(300);
assert.equal(await page.getByText('Démo Z').count(), 0, 'classe démo cachée');
assert.ok(await page.evaluate((id) => !!window.__app.repo.get('classes', id), ids.d), 'classe démo gardée');
await page.evaluate(async () => { await window.__app.repo.setMeta('showDemo', true); });
log('Réglages : les classes de démonstration se cachent sans être supprimées');

// 4. Kivaou : passage oublié puis temps corrigé
await go('kivaou', A(ids.co, { tab: 'correct' })); await page.waitForSelector('.kvchead');
await page.click('.kvchead .btn >> text=Passage oublié'); await page.waitForSelector('.dlg-body .chipbtn');
await page.locator('.dlg-body .chipbtn').first().click();
await page.fill('.dlg-body input[placeholder="12:30"]', '10:00');
await page.click('.dlg-foot .btn.primary >> text=Ajouter'); await page.waitForSelector('.kvcorr .kvcin');
assert.equal(await page.inputValue('.kvcorr .kvcin'), '10:00');
await page.fill('.kvcorr .kvcin', '9:15'); await page.keyboard.press('Tab'); await page.waitForTimeout(200);
assert.equal(await page.inputValue('.kvcorr .kvcin'), '09:15');
log('Kivaou : passage oublié ajouté, temps corrigé (9:15) et gardé');

// 4 bis (3.2.1). Kivaou : un 2e passage, puis + balise ×3 sur la 2e ligne : elle ne bouge pas sous le doigt
await page.click('.kvchead .btn >> text=Passage oublié'); await page.waitForSelector('.dlg-body .chipbtn');
await page.locator('.dlg-body .chipbtn').nth(1).click();
await page.fill('.dlg-body input[placeholder="12:30"]', '15:00');
await page.click('.dlg-foot .btn.primary >> text=Ajouter'); await page.waitForTimeout(200);
await page.click('.kvchead .seg >> text=Classement'); await page.waitForTimeout(150);
const second = await page.locator('.kvcorr tbody tr').nth(1).locator('td').first().textContent();
for (let i = 0; i < 3; i++) { await page.locator('.kvcorr tbody tr').nth(1).locator('button[aria-label="Une balise de plus"]').click(); await page.waitForTimeout(120); }
assert.equal(await page.locator('.kvcorr tbody tr').nth(1).locator('td').first().textContent(), second, 'la ligne reste à sa place');
await page.locator('.kvcorr tbody tr').nth(1).locator('.kvcfound').fill('5'); await page.keyboard.press('Tab'); await page.waitForTimeout(150);
assert.equal(await page.locator('.kvcorr tbody tr').nth(1).locator('.kvcfound').inputValue(), '5');
log('Kivaou : la ligne corrigée ne bouge pas (+ balise ×3, puis « 5 » tapé directement)');

// 4 ter (3.2.1). Tournoi dans une classe sans équipes préparées : nombre d'équipes au choix
await go('tournoi', A(ids.tt)); await page.waitForSelector('.newtile');
await page.click('.newtile'); await page.waitForSelector('.tn-src');
assert.ok(await page.locator('.tn-src button.on:has-text("Je choisis le nombre")').count(), 'sans équipes préparées : nombre au choix');
assert.equal(await page.locator('.tn-poolpanel .listrow').count(), 4, '4 équipes par défaut');
log('Tournoi en classe : nombre d\'équipes au choix, sans passer par l\'outil Équipes');

// 5. Test VMA : palier donné à un élève oublié
await go('vma', A(ids.du, { tab: 'correct' })); await page.waitForSelector('.corrtab');
await page.locator('.corrtab .tn-sbtn.plus').first().click(); await page.waitForTimeout(150);
assert.match(await page.locator('.corrtab tbody tr').first().textContent(), /11 km\/h/);
log('Test VMA : un élève oublié reçoit le palier 6 (11 km/h), modifiable');

// 6. Kabaddi et Mario Kart (outils libres) : onglet Correction
await go('kabaddi', { from: 'home', scope: 'free' }); await page.waitForSelector('.newtile');
await page.click('.newtile'); await page.waitForSelector('.kbtab');
await page.click('.toolbar .seg >> text=Correction'); await page.waitForSelector('.kbcorr');
await page.locator('.kbcorr .kbcell').first().click(); await page.waitForSelector('.dlg-foot');
await page.locator('.dlg-body button[aria-label$=": plus"]').first().click();
await page.click('.dlg-foot .btn.primary >> text=Enregistrer'); await page.waitForTimeout(200);
assert.equal(await page.locator('.kbcorr .kbcell').first().textContent(), '100');
log('Kabaddi : une attaque corrigée (+100) dans le tableau Attaque × Défense');
await go('mariokart', { from: 'home', scope: 'free' }); await page.waitForSelector('.newtile');
await page.click('.newtile'); await page.waitForSelector('.mkcard');
await page.click('.toolbar .seg >> text=Bilan et correction'); await page.waitForSelector('.restab');
await page.locator('.restab button[aria-label^="Tours de"][aria-label$="plus"]').first().click(); await page.waitForTimeout(150);
assert.match(await page.locator('.restab tbody').textContent(), /2 pts/);
log('Mario Kart : un tour ajouté après la course, total recalculé');

assert.deepEqual(errors, []);
console.log('Tout est bon.');
await browser.close();
