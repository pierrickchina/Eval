// Test 2.7.1 dans Chromium : outil ouvert depuis la Séance du jour = onglet temporaire à côté de « Séance du jour »,
// ← revient à la séance ; ← d'un modèle (Réglages) ; pas de balayage à l'arrivée sur un écran.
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
await page.addInitScript(() => { try { localStorage.setItem('eps-skip-tour', '1'); localStorage.setItem('eps-skip-welcome', '1'); } catch { /* */ } });
await page.goto(BASE); await page.waitForSelector('.toolbar .seg, .empty h2');
const go = (name, p = {}) => page.evaluate(async ([name, p]) => (await import('./js/app.js')).go(name, p), [name, p]);
const route = () => page.evaluate(() => ({ ...window.__app.route }));

const ids = await page.evaluate(async () => {
  const { newActivity } = await import('./js/logic/activities.js');
  const LD = await import('./js/logic/ladder.js');
  const r = window.__app.repo; const uid = () => Math.random().toString(36).slice(2, 10);
  const c = { id: uid(), name: '4e A', level: '4e', color: '#b8d8f2', year: '2026-2027', students: ['Ali', 'Bea', 'Cam', 'Dan'].map((f) => ({ id: uid(), first: f, initial: 'L', active: true })), createdAt: Date.now() };
  const tt = newActivity('Tennis de table', ['tables'], Date.now());
  c.activities = [tt]; await r.save('classes', c);
  return { c: c.id, tt: tt.id };
});

// 1. pas de balayage à l'arrivée sur un écran
await go('home'); await page.waitForTimeout(100);
assert.equal(await page.locator('.reveal').count(), 0);
log('aucune animation de balayage à l\'arrivée sur un écran');

// 2. Séance du jour : + Outil → Tables ; le raccourci ouvre l'outil en onglet temporaire
await go('classPage', { id: ids.c, tab: 'today' }); await page.waitForSelector('.tdbar');
assert.ok(await page.locator('.tdbar >> text=Fin de séance').count() && await page.locator('.tdbar [aria-label="Tirer un élève au sort"]').count(), 'barre du bas');
await page.click('.tdroll >> text=Appel fait'); await page.click('.tdtool.add'); await page.click('.dlg .addtile >> text=Tables');
await page.locator('.tdtool:not(.add)').first().click(); await page.waitForTimeout(300);
let rt = await route();
assert.equal(rt.name, 'tables'); assert.ok(rt.td, 'ouvert depuis la séance');
assert.equal(await page.locator('.tdtabs .insttab.home >> text=Séance du jour').count(), 1);
assert.equal(await page.locator('.tdtabs .insttab.on').count(), 1, 'onglet temporaire actif');
log('raccourci de la séance → l\'outil s\'ouvre en onglet temporaire, à côté de « Séance du jour »');

// 3. ← revient à la Séance du jour, l'onglet temporaire y reste ; ✕ le ferme
await page.click('[aria-label="Retour"]'); await page.waitForSelector('.tdbar');
rt = await route(); assert.equal(rt.tab, 'today');
assert.equal(await page.locator('.toolbar .tdtabs .insttab').count(), 1, 'onglet temporaire visible sur la page de la classe');
await page.click('.toolbar .tdtabs .insttabt'); await page.waitForTimeout(300);
assert.equal((await route()).name, 'tables');
await page.click('.tdtabs .insttab.home'); await page.waitForSelector('.tdbar');
await page.click('.toolbar .tdtabs .insttabx'); await page.waitForTimeout(200);
assert.equal(await page.locator('.toolbar .tdtabs').count(), 0);
log('← ramène à la Séance du jour ; l\'onglet temporaire rouvre l\'outil ; ✕ le ferme');

// 4. Réglages › un modèle d'activité : ← revient aux Réglages
await go('settings', { tab: 'models' }); await page.waitForSelector('.modelrow');
await page.locator('.modelrow').first().click(); await page.waitForTimeout(200);
assert.equal((await route()).name, 'actModel');
await page.click('[aria-label="Retour"]'); await page.waitForTimeout(200);
assert.equal((await route()).name, 'settings');
log('Réglages : ← depuis un modèle ramène aux Réglages');

assert.deepEqual(errors, [], errors.join('\n'));
log('aucune erreur dans la console');
await browser.close();
