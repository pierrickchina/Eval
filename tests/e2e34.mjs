// Test 3.4 dans Chromium (tablette paysage) : Carte de tirs, Tour du monde, Défis Ultimate 6e. Données inventées.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.argv[2] || 'http://127.0.0.1:8765/index.html';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'fr-FR', hasTouch: true });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => { errors.push('pageerror: ' + e.message); console.log('PAGEERR', e.message); });
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
let n = 0; const log = (m) => console.log(`✓ ${String(++n).padStart(2, '0')} ${m}`);
await ctx.addInitScript(() => { try { localStorage.setItem('eps-skip-tour', '1'); localStorage.setItem('eps-skip-welcome', '1'); localStorage.setItem('eps-display', JSON.stringify({ motion: 'reduced' })); } catch { /* */ } });
await page.goto(BASE); await page.waitForSelector('.toolbar .seg, .empty h2');
const go = (name, p = {}) => page.evaluate(async ([name, p]) => (await import('./js/app.js')).go(name, p), [name, p]);
const ids = await page.evaluate(async () => {
  const { newActivity, toolsForActivity } = await import('./js/logic/activities.js');
  const r = window.__app.repo; const uid = () => Math.random().toString(36).slice(2, 10);
  const c = { id: uid(), name: '6e Z', level: '6e', color: '#b8d8f2', year: '2026-2027', students: ['Ali', 'Bea', 'Cam', 'Dan'].map((f) => ({ id: uid(), first: f, initial: 'Z', active: true })), createdAt: Date.now() };
  const bk = newActivity('Basket', toolsForActivity('Basket'), Date.now());
  const tt = newActivity('Tennis de table', toolsForActivity('Tennis de table'), Date.now());
  const ul = newActivity('Ultimate', toolsForActivity('Ultimate'), Date.now());
  c.activities = [bk, tt, ul]; await r.save('classes', c);
  return { c: c.id, bk: bk.id, tt: tt.id, ul: ul.id, first: c.students[0].id };
});
const A = (actId, extra = {}) => ({ from: 'classPage', classId: ids.c, scope: 'act', actId, ...extra });
const cls = () => page.evaluate((id) => window.__app.repo.get('classes', id), ids.c);

// 1. Carte de tirs : réussi puis raté pour un élève, compteur, correction
await go('tirs', A(ids.bk)); await page.waitForSelector('.newtile');
await page.click('.newtile'); await page.waitForSelector('.tscourt');
await page.click('.tswho button >> text=Ali Z.');
const box = await page.locator('.tsbox .tscourt').boundingBox();
await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.85); // sous le panier : raquette
await page.click('.tsm.ko');
await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.15); // loin : 3 points
assert.match(await page.locator('.tscount').innerText(), /1 \/ 2 · 50 %/);
assert.equal(await page.locator('.tsbox .tsshot').count(), 2);
await page.click('.toolbar .seg >> text=Correction'); await page.waitForSelector('.tsbilan');
const bil = await page.locator('.tsbilan tbody tr').first().innerText();
assert.match(bil, /Ali Z\.[\s\S]*1 \/ 2 · 50 %[\s\S]*1 \/ 1 · 100 %[\s\S]*0 \/ 1 · 0 %/);
await page.click('.tsforgot .btn >> text=Ajouter');
assert.equal(await page.locator('.tslist tbody tr').count(), 3);
log('Carte de tirs : réussi / raté sur le terrain, compteur, bilan par zone, tir oublié');

// 2. Tour du monde : toucher un prénom fait monter les points et la couleur
await go('tour', A(ids.tt)); await page.waitForSelector('.newtile');
await page.click('.newtile'); await page.waitForSelector('.tmtile');
assert.equal(await page.locator('.tmtile').count(), 4);
const t0 = page.locator('.tmtile').first();
assert.equal(await t0.locator('.tmpts').innerText(), '1');
await t0.click(); await page.locator('.tmtile').first().click();
assert.equal(await page.locator('.tmtile').first().locator('.tmpts').innerText(), '3');
assert.ok(!(await page.locator('main, body').innerText()).toLowerCase().includes('handicap'), 'jamais le mot');
await page.click('.toolbar .seg >> text=Correction'); await page.waitForSelector('.tmtable');
await page.locator('.tmtable tbody tr').first().locator('.stepper button').first().click();
assert.equal((await cls()).activities[1].tour.sessions[0].tours[ids.first], 1);
log('Tour du monde : 1 → 3 points en deux tours, correction des tours');

// 3. Défis Ultimate 6e : consignes en grand, fiche d'observation, niveau proposé puis validé
await go('ult6', A(ids.ul)); await page.waitForSelector('.newtile');
await page.click('.newtile'); await page.waitForSelector('.u6card');
await page.click('.u6pick button >> text=Niveau 2');
assert.match(await page.locator('.u6card').innerText(), /Le défenseur intercepte ou touche le disque/);
await page.click('.toolbar .seg >> text=Fiches'); await page.waitForSelector('.u6who');
await page.click('.u6who >> text=Ali Z.'); await page.waitForSelector('.u6fiche');
await page.locator('.u6ten').first().locator('button >> text=8').click();
assert.match(await page.locator('.u6fiche').innerText(), /Vert · passe au niveau au-dessus/);
await page.click('.dlg .btn >> text=Enregistrer');
assert.match(await page.locator('.u6who.done').innerText(), /→ N1/);
await page.click('.toolbar .seg >> text=Suivi'); await page.waitForSelector('.u6table');
assert.equal((await cls()).activities[2].ult6.levels[ids.first], undefined, 'rien ne change sans validation');
await page.click('.u6val');
assert.equal((await cls()).activities[2].ult6.levels[ids.first], 1);
await page.click('.toolbar .seg >> text=Correction'); await page.waitForSelector('.u6corr table');
log('Défis Ultimate 6e : consignes, fiche, niveau proposé, validé par le professeur');

assert.deepEqual(errors, [], 'aucune erreur');
await browser.close();
console.log('e2e34 : tout est bon');
