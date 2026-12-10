// Test 2.8 dans Chromium : navigation commune (carte → accueil de l'outil → classe), carte du jour, grande tuile,
// pastille de synchro, ☰ › Premiers pas et taille du texte, appui long sur une carte, « Annuler » après suppression.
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
  const { todayISO } = await import('./js/util.js');
  const r = window.__app.repo; const uid = () => Math.random().toString(36).slice(2, 10);
  const c = { id: uid(), name: '4e A', level: '4e', color: '#b8d8f2', year: '2026-2027', students: ['Ali', 'Bea', 'Cam', 'Dan'].map((f) => ({ id: uid(), first: f, initial: 'L', active: true })), createdAt: Date.now() };
  const tt = newActivity('Tennis de table', ['tables'], Date.now());
  const L = LD.ladderOf(tt, 'tables');
  const old = LD.newSession(L, { date: '2026-11-20', format: 'simple', place: 'niveau', students: c.students.map((x) => x.id) });
  c.activities = [tt]; await r.save('classes', c);
  return { c: c.id, tt: tt.id, old: old.id, today: todayISO() };
});
const A = { from: 'classPage', classId: ids.c, scope: 'act', actId: ids.tt };

// 1. pas de séance du jour → l'accueil de l'outil, grande tuile en tête ; une séance du jour → elle s'ouvre
await go('tables', { ...A, latest: 1 }); await page.waitForSelector('.newtile:has-text("Nouvelle séance")');
assert.equal((await route()).sid, undefined);
assert.ok(await page.locator('.insttab.home.on').count(), 'onglet 🏠 Accueil');
log('ouverture sans carte du jour : accueil de l\'outil, tuile « Nouvelle séance » en tête');
await page.evaluate(async ([cid, aid]) => {
  const LD = await import('./js/logic/ladder.js'); const { todayISO } = await import('./js/util.js');
  const r = window.__app.repo; const c = r.get('classes', cid); const a = c.activities.find((x) => x.id === aid);
  LD.newSession(LD.ladderOf(a, 'tables'), { date: todayISO(), format: 'simple', place: 'niveau', students: c.students.map((x) => x.id) });
  await r.save('classes', c);
}, [ids.c, ids.tt]);
await go('tables', { ...A, latest: 1 }); await page.waitForSelector('.ldgrid, .ldplan');
assert.ok((await route()).sid);
log('ouverture avec une séance du jour : elle s\'ouvre directement');

// 2. ← : séance → accueil de l'outil → classe
await page.click('[aria-label="Retour"]'); await page.waitForSelector('.newtile');
assert.equal((await route()).name, 'tables'); assert.equal((await route()).sid, undefined);
await page.click('[aria-label="Retour"]'); await page.waitForFunction(() => window.__app.route.name === 'classPage');
log('← : séance → accueil de l\'outil → classe');

// 3. pastille de synchro dans la barre de chaque écran
await go('tables', A); await page.waitForSelector('.topbar .syncchip.mini');
await go('home'); await page.waitForSelector('.topbar .syncchip');
log('pastille de synchro visible dans la barre');

// 4. appui long sur une carte = son menu
await go('tables', A); await page.waitForSelector('.sescard');
const box = await page.locator('.sescard').first().boundingBox();
await page.mouse.move(box.x + 120, box.y + box.height / 2); await page.mouse.down(); await page.waitForTimeout(750);
await page.waitForSelector('.popmenu'); await page.mouse.up();
assert.equal((await route()).sid, undefined, 'l\'appui long n\'ouvre pas la carte');
assert.ok(await page.locator('.popmenu >> text=Supprimer').count());
log('appui long sur une carte : son menu, sans l\'ouvrir');
await page.click('.popmenu >> text=Supprimer'); await page.waitForSelector('.toast >> text=Annuler');
log('supprimer : tout de suite, avec « Annuler »');
await page.click('.toast >> text=Annuler'); await page.waitForTimeout(300);
assert.equal(await page.locator('.sescard').count(), 2);
log('« Annuler » : la séance revient');

// 5. ☰ › Premiers pas, taille du texte
await page.click('.menubtn'); await page.waitForSelector('.drawer');
await page.click('.drwtext >> text=Grand'); await page.waitForFunction(() => document.documentElement.dataset.text === 'large');
await page.click('.drwtext >> text=Normal'); await page.waitForFunction(() => document.documentElement.dataset.text === 'normal');
log('☰ › Taille du texte : Grand puis Normal');
await page.click('.drwitem >> text=Premiers pas'); await page.waitForSelector('.firststeps li');
assert.equal(await page.locator('.firststeps li').count(), 8);
await page.click('.dlg-foot >> text=Compris');
log('☰ › Premiers pas : 8 lignes');

// 6. « Quoi de neuf » : texte prêt pour cette version
const wn = await page.evaluate(async () => { const m = await import('./js/ui/help.js'); return (m.WHATS_NEW[window.__APP_VERSION] || []).length; });
assert.equal(wn, 3, '« Quoi de neuf » : 3 lignes pour la version en cours');
log('« Quoi de neuf » : 3 lignes pour cette version');

assert.deepEqual(errors, []);
console.log('\nAucune erreur JavaScript.');
await browser.close();
