// Test 2.9.1 dans Chromium : version d'essai (données à part, pas de Drive, bandeau), alerte « pas synchronisé depuis 7 jours »,
// chasubles d'une seule couleur. Prérequis : serveur lancé (npm run serve) et « node tools/essai.mjs » fait.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = process.argv[2] || 'http://127.0.0.1:8765/';
assert.ok(fs.existsSync('essai/index.html'), 'lancer d\'abord : node tools/essai.mjs');
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true, locale: 'fr-FR' });
const errors = [];
let n = 0; const log = (m) => console.log(`✓ ${String(++n).padStart(2, '0')} ${m}`);
await ctx.addInitScript(() => { try { localStorage.setItem('eps-skip-tour', '1'); localStorage.setItem('eps-skip-welcome', '1'); } catch { /* */ } });
const open = async (url) => {
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await p.goto(url); await p.waitForFunction(() => window.__app?.repo);
  return p;
};

// 1. La vraie version : pas de bandeau ; on y crée une classe
const main = await open(ROOT + 'index.html');
assert.equal(await main.locator('.essai-band').count(), 0);
await main.evaluate(() => window.__app.repo.save('classes', { id: 'vraie', name: '6e Vraie', level: '6e', color: '#cfe3ff', year: '2026-2027', students: [{ id: 's1', first: 'Ali', initial: 'B', active: true }], createdAt: 1 }));
log('version normale : pas de bandeau');

// 2. La version d'essai : bandeau, base à part (la classe de la vraie version n'y est pas), Drive refusé, écran entier visible
const essai = await open(ROOT + 'essai/index.html');
assert.match(await essai.locator('.essai-band').innerText(), /Version d'essai/);
assert.equal(await essai.evaluate(() => window.__app.repo.get('classes', 'vraie')), null, 'les données de la vraie version ne sont pas dans l\'essai');
const dbs = await essai.evaluate(async () => (await indexedDB.databases()).map((d) => d.name));
assert.ok(dbs.includes('eps-eval') && dbs.includes('eps-eval-essai'), dbs.join(', '));
await essai.evaluate(() => window.__app.repo.setMeta('driveConnected', true));
assert.equal(await essai.evaluate(() => window.__app.sync.connected), false, 'jamais connecté à Drive dans l\'essai');
await essai.evaluate(() => window.__app.sync.connect());
await essai.waitForSelector('.toast:has-text("pas de connexion à Google Drive")');
const fits = await essai.evaluate(() => document.getElementById('app').getBoundingClientRect().bottom <= innerHeight + 1);
assert.ok(fits, 'l\'écran tient sous le bandeau');
log('version d\'essai : bandeau, données à part, Drive refusé');

// 3. Vraie version : la classe est toujours là, aucune donnée de l'essai
await main.reload(); await main.waitForFunction(() => window.__app?.repo);
assert.ok(await main.evaluate(() => window.__app.repo.get('classes', 'vraie')));
log('la vraie version garde ses données');

// 4. Alerte de synchro : Drive connecté, dernière synchro il y a 9 jours
await main.evaluate(async () => {
  const r = window.__app.repo; window.__app.sync.syncNow = async () => {}; // pas d'appel à Google pendant le test
  await r.setMeta('driveConnected', true); await r.setMeta('lastSync', Date.now() - 9 * 86400000);
  (await import('./js/app.js')).go('home', {});
});
assert.match(await main.locator('.syncwarn').innerText(), /depuis 9 jours/);
await main.evaluate(async () => { await window.__app.repo.setMeta('lastSync', Date.now() - 2 * 86400000); (await import('./js/app.js')).render(); });
assert.equal(await main.locator('.syncwarn').count(), 0, 'pas d\'alerte à 2 jours');
await main.evaluate(async () => { await window.__app.repo.setMeta('driveConnected', false); });
log('alerte « pas synchronisé depuis 9 jours », rien à 2 jours');

// 5. Chasubles : l'icône des équipes n'a plus de partie orange fixe
const fills = await main.evaluate(async () => {
  const { icon } = await import('./js/ui/dom.js');
  return { vest: [...icon('vest').querySelectorAll('path')].map((p) => p.getAttribute('fill')), teams: [...icon('teams').querySelectorAll('path')].map((p) => p.getAttribute('fill')) };
});
assert.equal(fills.vest.length, 1, 'un seul chasuble');
assert.ok(!fills.teams.includes('#f08a5d'), 'plus de chasuble orange dans l\'icône de l\'outil');
log('chasubles : une seule couleur');

// 6. Hors connexion : chaque version garde son propre cache, aucune n'efface celui de l'autre
await essai.evaluate(() => navigator.serviceWorker.ready); await main.evaluate(() => navigator.serviceWorker.ready);
await main.waitForFunction(async () => { const k = await caches.keys(); return k.some((x) => x.startsWith('eps-essai-')) && k.some((x) => x.startsWith('eps-eval-')); }, null, { timeout: 30000 });
log('deux caches hors connexion séparés');

assert.deepEqual(errors, []);
console.log('OK e2e 2.9.1');
await browser.close();
