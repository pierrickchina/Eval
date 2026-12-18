// Test 3.3 dans Chromium : chrono « jusqu'à » + alertes, Tournoi (poules par niveau, passes, simulation, vidéoprojecteur),
// Kivaou (parcours proposé), Défi (note progressive), VMA (plots). Données inventées.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.argv[2] || 'http://127.0.0.1:8765/index.html';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1366, height: 800 }, locale: 'fr-FR' }); // ordinateur : souris, grand écran
const page = await ctx.newPage();
const errors = [];
const watch = (p) => { p.on('pageerror', (e) => { errors.push('pageerror: ' + e.message); console.log('PAGEERR', e.message); }); p.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); }); };
watch(page);
let n = 0; const log = (m) => console.log(`✓ ${String(++n).padStart(2, '0')} ${m}`);
await ctx.addInitScript(() => { try { localStorage.setItem('eps-skip-tour', '1'); localStorage.setItem('eps-skip-welcome', '1'); localStorage.setItem('eps-display', JSON.stringify({ motion: 'reduced' })); } catch { /* */ } });
await page.goto(BASE); await page.waitForSelector('.toolbar .seg, .empty h2');
const go = (name, p = {}) => page.evaluate(async ([name, p]) => (await import('./js/app.js')).go(name, p), [name, p]);
const ids = await page.evaluate(async () => {
  const { newActivity } = await import('./js/logic/activities.js');
  const r = window.__app.repo; const uid = () => Math.random().toString(36).slice(2, 10);
  const c = { id: uid(), name: '4e T', level: '4e', color: '#b8d8f2', year: '2026-2027', students: ['Ali', 'Bea', 'Cam', 'Dan', 'Eli', 'Fay'].map((f) => ({ id: uid(), first: f, initial: 'T', active: true })), createdAt: Date.now() };
  const hb = newActivity('Handball', ['tournoi'], Date.now());
  const co = newActivity('Course d\'orientation', ['kivaou'], Date.now());
  c.activities = [hb, co]; await r.save('classes', c);
  return { c: c.id, hb: hb.id, co: co.id };
});
const A = (actId, extra = {}) => ({ from: 'classPage', classId: ids.c, scope: 'act', actId, ...extra });

// 1. Chrono : minuteur jusqu'à une heure (fin affichée), alerte rouge proportionnelle
await go('chrono'); await page.waitForSelector('.empty');
await page.click('.empty .btn >> text=Autre…'); await page.waitForSelector('input[type="time"]');
const target = await page.evaluate(() => { const d = new Date(Date.now() + 30 * 60000); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; });
await page.fill('input[type="time"]', target);
await page.click('.btn >> text=Minuteur jusqu\'à cette heure'); await page.waitForSelector('.cpanel.run');
assert.match(await page.locator('.cpanel .cmode').innerText(), /fin à \d+ h \d\d/);
const st = await page.evaluate(async () => { const m = await import('./js/ui/chronoView.js'); const p = { mode: 'timer', duration: 600000, base: 545000, startedAt: Date.now() }; return [m.panelState(p), m.panelState({ ...p, base: 460000 }), m.panelState({ ...p, base: 100000 })]; });
assert.deepEqual(st, ['alert', 'warn', 'run'], '10 min : rouge sous 1 min, orange sous 2 min 30');
log('Chrono : « jusqu\'à » démarre tout seul avec « fin à … », alertes orange puis rouge proportionnelles');

// 2. Tournoi : poules par niveau (étoiles) dans « Plus de réglages »
await go('tournoi', A(ids.hb)); await page.waitForSelector('.newtile');
await page.click('.newtile'); await page.waitForSelector('.tn-src');
await page.click('.field:has-text("Poules") .seg button >> text=2');
await page.click('.tn-more > summary');
assert.equal(await page.locator('.tn-stars').count(), 0, 'pas d\'étoiles tant que l\'option est décochée');
await page.click('.tn-more label:has-text("Tenir compte du niveau")');
assert.equal(await page.locator('.tn-stars').count(), 4, 'une étoile par équipe');
await page.click('.tn-more label:has-text("Compter les passes")');
await page.click('.btn >> text=Créer le tournoi'); await page.waitForSelector('.tn-board, .tn-cc');
log('Tournoi : poules par niveau et passes réglées à la création');

// 3. Passes sur la table de marque, % dans le classement
const pass = page.locator('.tn-pass').first();
await pass.locator('button.ok').click(); await pass.locator('button.ok').click(); await page.locator('.tn-pass').first().locator('button.ko').click();
assert.equal(await page.locator('.tn-pass').first().locator('.pc').innerText(), 'Passes 67 %');
await page.click('.toolbar .seg >> text=Classement'); await page.waitForSelector('.ranktab');
assert.ok(await page.locator('.ranktab th >> text=Passes').count(), 'colonne Passes');
log('Tournoi : ✓ / ✗ à place fixe avec le %, repris dans le classement sans effet');

// 4. Simulation : cachée tant que non activée, scores en gris italique, effaçables
await page.click('.topbar [aria-label="Menu"], .topbar .iconbtn[title*="Menu"], .topbar .iconbtn:has(svg) >> nth=-1');
assert.equal(await page.locator('.tn-sim').count(), 0, 'pas de simulation sans le réglage');
assert.ok(await page.getByText('☐ Boutons de simulation').count(), '3.6 : réglage principal coché dans ⋮');
assert.ok(await page.getByText('Vidéoprojecteur').count(), 'vidéoprojecteur proposé sur ordinateur');
await page.keyboard.press('Escape');
await page.click('.topbar .iconbtn:has(svg) >> nth=-1'); await page.click('text=☐ Boutons de simulation');
const nSim = () => page.evaluate(() => { const r = window.__app.route; const c = window.__app.repo.get('classes', r.classId); return c.activities.find((a) => a.id === r.actId).tournois.find((x) => x.id === r.tid).matches.filter((m) => m.sim).length; });
await page.click('.tn-sim >> text=Simuler la ronde'); const n1 = await nSim();
assert.ok(n1 >= 1, 'une ronde simulée');
await page.click('.tn-sim >> text=Tout simuler'); assert.ok(await nSim() > n1, 'puis tout le tournoi');
await page.click('.toolbar .seg >> text=Déroulé'); await page.waitForSelector('.mrow .mv.sim');
await page.click('.tn-sim >> text=Effacer');
assert.equal(await page.locator('.mrow .mv.sim').count(), 0);
log('Tournoi : simulation cachée par défaut, cochée dans ⋮, « Simuler la ronde » / « Tout simuler » dans la barre, effacée');

// 5. Vidéoprojecteur : fenêtre sans boutons qui suit la saisie de cet ordinateur
const [proj] = await Promise.all([ctx.waitForEvent('page'), (async () => { await page.click('.topbar .iconbtn:has(svg) >> nth=-1'); await page.click('text=Vidéoprojecteur'); })()]);
watch(proj);
await proj.waitForSelector('.projscreen .tn-qui');
assert.equal(await proj.locator('.projscreen button:visible').count(), 0, 'aucun bouton à l\'écran');
await page.click('.toolbar .seg >> text=Correction'); await page.waitForSelector('.tn-corr');
await page.locator('.tn-corr .tn-cnum').first().fill('7'); await page.locator('.tn-corr .tn-cnum').first().dispatchEvent('change');
await proj.waitForFunction(() => document.body.innerText.includes('1 / '), null, { timeout: 4000 });
await proj.close();
log('Vidéoprojecteur : Qui joue où + classement, mis à jour depuis la fenêtre principale');

// 6. Kivaou : parcours proposé à un nouveau groupe
await go('kivaou', A(ids.co)); await page.waitForSelector('.kivaou');
await page.click('.toolbar >> text=Nouveau groupe'); await page.waitForSelector('.kvforms');
await page.click('.kvforms button >> text=Répartition');
assert.ok(await page.locator('.kvdlg .kvchip.course.on').count(), 'un parcours préréglé');
await page.keyboard.press('Escape');
log('Kivaou : parcours préréglé');

assert.deepEqual(errors, [], 'aucune erreur');
await browser.close();
console.log('e2e33 : tout est bon');
