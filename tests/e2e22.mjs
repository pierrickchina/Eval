// Test 2.7 dans Chromium : outils « à séance » (Montée, VMA, Terrains, Kivaou, Tables) au même modèle
// que les outils à cartes : 🏠 Accueil (« Nouvelle séance » + cartes) puis l'onglet de la séance ; l'outil s'ouvre sur la séance.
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

const ids = await page.evaluate(async () => {
  const { newActivity } = await import('./js/logic/activities.js');
  const r = window.__app.repo; const uid = () => Math.random().toString(36).slice(2, 10);
  const c = { id: uid(), name: '4e A', level: '4e', color: '#b8d8f2', year: '2026-2027', students: ['Ali', 'Bea', 'Cam', 'Dan'].map((f) => ({ id: uid(), first: f, initial: 'L', active: true })), createdAt: Date.now() };
  const tt = newActivity('Tennis de table', ['tables', 'montee', 'vma'], Date.now());
  c.activities = [tt]; await r.save('classes', c);
  return { c: c.id, tt: tt.id };
});
const A = { from: 'classPage', classId: ids.c, scope: 'act', actId: ids.tt };

// 1. Montée : l'outil s'ouvre sur l'échelle ; 🏠 Accueil → « Nouvelle séance » garde une photo
await go('montee', A); await page.waitForSelector('.mtladder');
assert.equal(await page.locator('.insttab.on .insttabt').textContent(), 'Échelle');
await page.click('.insttab.home'); await page.waitForSelector('.newtile');
assert.equal(await page.locator('.sescard').count(), 0, 'personne n\'a bougé : pas de séance');
await page.evaluate(async (ids) => { const c = window.__app.repo.get('classes', ids.c); c.activities[0].montee.place = { matchs: { [c.students[0].id]: 4 } }; await window.__app.repo.save('classes', c); }, ids);
await go('montee', { ...A, tab: 'seances' }); await page.waitForSelector('.sescard');
await page.click('.newtile'); await page.waitForTimeout(200);
assert.equal(await page.locator('.sescard').count(), 2, 'photo gardée');
await page.click('.insttab:not(.home) .insttabt'); await page.waitForSelector('.mtladder');
log('Montée : 🏠 Accueil · Échelle ; « Nouvelle séance » garde une photo, l\'échelle continue');

// 2. VMA : Accueil · Test du jour (Test · Allures)
await go('vma', A); await page.waitForSelector('.vmlayout');
assert.ok(await page.locator('.toolbar .seg >> text=Allures').count());
await page.click('.insttab.home'); await page.waitForSelector('.newtile');
assert.equal((await route()).tab, 'seances');
await page.click('.newtile'); await page.waitForSelector('.vmlayout');
log('VMA : 🏠 Accueil · Test du jour, « Nouveau test » ramène au test');

// 3. Tables : Accueil avec Séances · Tableau général ; chaque séance ouverte a son onglet
await go('tables', A); await page.click('.newtile:has-text("Nouvelle séance")'); await page.click('.dlg-foot >> text=Créer la séance'); await page.waitForSelector('.ldgrid, .ldplan');
await page.click('.insttab.home'); await page.waitForSelector('.newtile');
assert.ok(await page.locator('.toolbar .seg >> text=Tableau général').count());
log('Tables : 🏠 Accueil (« Nouvelle séance », Séances, Tableau général) · onglet de la séance');

assert.deepEqual(errors, [], errors.join('\n'));
log('aucune erreur dans la console');
await browser.close();
