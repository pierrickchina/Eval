// Test 2.5 dans Chromium : anciennes séances Kabaddi / Mario Kart en cartes sur l'accueil (plus d'onglet « Toutes les séances »),
// onglet Évaluation qui ouvre directement l'unique évaluation (Précédent → carnet, sans boucle), pas d'erreur console.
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
  const MK = await import('./js/logic/mariokart.js');
  const r = window.__app.repo; const uid = () => Math.random().toString(36).slice(2, 10);
  const c = { id: uid(), name: '4e A', level: '4e', color: '#b8d8f2', year: '2026-2027', students: ['Ali', 'Bea', 'Cam'].map((f) => ({ id: uid(), first: f, initial: 'L', active: true })), createdAt: Date.now() };
  const ja = newActivity('Jeux athlétiques', ['mariokart', 'evaluation'], Date.now());
  c.activities = [ja]; await r.save('classes', c);
  // une séance enregistrée en 2.3 (onglet « Toutes les séances »)
  const st = MK.normalizeMK(Object.assign(MK.newMK(), { version: 'v1' })); st.groups[0].laps = 7;
  await r.setMeta(`seances:mariokart:${ja.id}`, [{ id: 'old1', date: '2026-11-20', savedAt: 1, title: 'Mario Kart V1 · ancienne', lines: ['Groupe 1 7 pts'], data: st }]);
  return { c: c.id, ja: ja.id };
});
const A = { from: 'classPage', classId: ids.c, scope: 'act', actId: ids.ja };

// 1. Mario Kart : l'ancienne séance est une carte de l'accueil ; « Rouvrir » en fait une nouvelle course
await go('mariokart', A); await page.waitForSelector('.instnew');
assert.ok(await page.locator('.sescard:has-text("ancienne")').count(), 'ancienne séance en carte');
await page.click('.sescard:has-text("ancienne")'); await page.click('.dlg-foot >> text=Rouvrir'); await page.waitForSelector('.mkgrid');
assert.equal(await page.locator('.mkbig b').first().textContent(), '7');
assert.equal(await page.locator('.toolbar .seg >> text=Toutes les séances').count(), 0, 'plus d\'onglet « Toutes les séances »');
const left = await page.evaluate((k) => window.__app.repo.getMeta(k, []).length, `seances:mariokart:${ids.ja}`);
assert.equal(left, 0, 'retirée des archives');
log('Mario Kart : ancienne séance en carte sur l\'accueil, rouverte comme nouvelle course');

// 2. Onglet Évaluation : une seule évaluation → ouverte directement ; Précédent → carnet
await page.evaluate(async ([cid, aid]) => {
  const { createEvaluation } = await import('./js/logic/evaluation.js');
  const r = window.__app.repo; const m = r.list('models').find((x) => x.levels?.['4e']); const c = r.get('classes', cid);
  const ev = createEvaluation({ cls: c, model: m, date: '2026-12-01' }); ev.id = 'ev1'; ev.activityId = aid;
  await r.save('evaluations', ev);
}, [ids.c, ids.ja]);
await go('classPage', { id: ids.c }); await page.waitForSelector('.actframe');
await page.click('.toolbar .seg >> text=Évaluation'); await page.waitForTimeout(300);
assert.equal((await route()).name, 'eval', 'ouverte directement');
await page.click('[aria-label="Retour"]'); await page.waitForTimeout(300);
const r2 = await route();
assert.equal(r2.name, 'classPage'); assert.notEqual(r2.tab, 'eval', 'retour au carnet, pas à l\'onglet');
log('onglet Évaluation : l\'unique évaluation s\'ouvre directement, Précédent ramène au carnet');

// 3. Session Google expirée (renouvellement silencieux refusé) → pastille « Toucher pour reconnecter », pas d'erreur
await page.evaluate(async () => {
  const { AuthError } = await import('./js/sync/drive.js');
  const s = window.__app.sync; window.__reco = 0;
  s.auth.hasValidToken = () => false;
  s.auth.token = async ({ interactive } = {}) => { if (interactive) { window.__reco++; return 'jeton'; } throw new AuthError('interaction requise'); };
  s.engine.api = { async getRemote() { return { version: 1, data: null }; }, async putRemote() {} };
  await window.__app.repo.setMeta('driveConnected', true);
  await s.syncNow();
});
await go('home'); await page.waitForSelector('.syncchip');
assert.match(await page.textContent('.syncchip'), /Toucher pour reconnecter/);
await page.click('.syncchip'); await page.waitForTimeout(400);
assert.equal(await page.evaluate(() => window.__reco), 1, 'toucher la pastille relance la connexion Google');
log('session Google expirée : pastille « Toucher pour reconnecter », un toucher suffit');

assert.deepEqual(errors, [], errors.join('\n'));
log('aucune erreur dans la console');
await browser.close();
