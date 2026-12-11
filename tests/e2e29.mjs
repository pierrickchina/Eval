// Test 2.9 dans Chromium : Séance du jour (icônes, « Refaire avec les présents », compteurs discrets),
// AS en cartes (nom automatique, onglet), Prise en main, nom de l'évaluation au toucher.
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
  const TM = await import('./js/logic/teams.js');
  const TD = await import('./js/logic/today.js');
  const r = window.__app.repo; const uid = () => Math.random().toString(36).slice(2, 10);
  const c = { id: uid(), name: '5e B', level: '5e', color: '#b8d8f2', year: '2026-2027', students: ['Ali', 'Bea', 'Cam', 'Dan', 'Eva', 'Fred'].map((f) => ({ id: uid(), first: f, initial: 'L', active: true })), createdAt: Date.now() };
  const hb = newActivity('Handball', ['equipes'], Date.now());
  hb.equipes = { sets: [] };
  const set = TM.newSet({ name: 'Leçon 2', date: '2026-12-01' });
  const t1 = TM.addTeam(set), t2 = TM.addTeam(set);
  t1.members = c.students.slice(0, 3).map((s) => s.id); t2.members = c.students.slice(3).map((s) => s.id);
  hb.equipes.sets.push(set);
  c.activities = [hb];
  TD.todayOf(c).status[c.students[0].id] = 'absent';
  await r.save('classes', c);
  return { c: c.id, hb: hb.id, set: set.id, absent: c.students[0].id };
});

// 1. Séance du jour : tirage et chrono en petites icônes, compteurs discrets
await go('classPage', { id: ids.c, tab: 'today' }); await page.waitForSelector('.tdbar');
assert.equal(await page.locator('.tdb-draw .iconbtn').count(), 1);
assert.equal(await page.locator('.tdb-chrono .iconbtn').count(), 1);
assert.equal(await page.locator('.tdb-chrono .btn:not(.iconbtn)').count(), 0, 'plus de boutons « 1 min »… dans la barre');
await page.click('.tdb-chrono .iconbtn'); await page.waitForSelector('.popmenu >> text=Minuteur 3 min'); await page.keyboard.press('Escape');
await page.click('.tdb-draw .iconbtn'); await page.waitForSelector('.tdb-name');
const fs = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.tdlist .tdc b')).fontSize));
assert.ok(fs <= 14, `compteurs petits (${fs}px)`);
log('Séance du jour : tirage et chrono en icônes, compteurs discrets');

// 2. Dernières équipes › Refaire avec les présents
await page.click('.tdroll >> text=Appel fait'); 
await page.click('button:has-text("Refaire avec les présents")');
await page.waitForFunction((old) => window.__app.route.name === 'equipes' && window.__app.route.setId && window.__app.route.setId !== old, ids.set);
const placed = await page.evaluate(([cid, aid, sid]) => { const c = window.__app.repo.get('classes', cid); const a = c.activities.find((x) => x.id === aid); const s = a.equipes.sets.at(-1); return { n: a.equipes.sets.length, teams: s.teams.filter((t) => t.kind === 'team').length, absentPlaced: s.teams.some((t) => t.members.includes(sid)), total: s.teams.reduce((k, t) => k + t.members.length, 0) }; }, [ids.c, ids.hb, ids.absent]);
assert.deepEqual(placed, { n: 2, teams: 2, absentPlaced: false, total: 5 });
log('« Refaire avec les présents » : nouvelle composition, 2 équipes, l\'absent n\'y est pas');

// 3. AS : compétitions en cartes, nom automatique, une équipe = un onglet
await page.evaluate(async () => { const { openAS } = await import('./js/ui/asView.js'); await openAS(); });
await page.waitForSelector('.astitle');
await page.click('.toolbar .seg >> text=Compétitions'); await page.waitForSelector('.newtile:has-text("Nouvelle équipe")');
assert.equal(await page.locator('.sescard').count(), 0, 'aucune équipe créée toute seule');
await page.click('.newtile:has-text("Nouvelle équipe")'); await page.waitForSelector('.asteamhead');
await page.click('.asteamhead .seg >> text=Minimes');
await page.waitForSelector('.insttab.on:has-text("Handball minimes G")');
await page.click('.insttab.home'); await page.waitForSelector('.sescard:has-text("Handball minimes G")');
log('AS : tuile « Nouvelle équipe », carte « Handball minimes G », onglet à côté d\'Accueil');

// 4. Prise en main : 3 étapes
await page.evaluate(async () => { (await import('./js/ui/help.js')).showPriseEnMain(); });
await page.waitForSelector('.pemstep');
assert.equal(await page.locator('.pemstep').count(), 3);
assert.match(await page.textContent('.pemsteps'), /Rejoindre l'équipe EPS/);
await page.click('.dlg-foot >> text=Terminé');
log('Prise en main : Drive, équipe EPS, classes');

assert.deepEqual(errors, [], 'aucune erreur');
log('aucune erreur dans la console');
await browser.close();
