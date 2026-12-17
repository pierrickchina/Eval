// Test 2.6 dans Chromium : charte commune (barre du haut repliée dans ⋮, onglets de la classe gardés dans l'évaluation),
// évaluation (niveau → élève suivant, « Proposer » d'après les brouillons, mode élèves sans code avant la 1re validation),
// interclasses (déroulé alterné, réglages en cours), Kivaou (élèves pas encore partis), impression ajustée à une page A4.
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
  const { createEvaluation } = await import('./js/logic/evaluation.js');
  const IC = await import('./js/logic/interclasses.js');
  const r = window.__app.repo; const uid = () => Math.random().toString(36).slice(2, 10);
  const c = { id: uid(), name: '4e A', level: '4e', color: '#b8d8f2', year: '2026-2027', students: ['Ali', 'Bea', 'Cam', 'Dan'].map((f) => ({ id: uid(), first: f, initial: 'L', active: true })), createdAt: Date.now() };
  const co = newActivity('Course d\'orientation', ['kivaou', 'evaluation'], Date.now());
  c.activities = [co]; await r.save('classes', c);
  const m = r.list('models').find((x) => x.levels?.['4e']);
  const ev = createEvaluation({ cls: c, model: m, date: '2026-12-01' }); ev.id = 'ev1'; ev.activityId = co.id;
  await r.save('evaluations', ev);
  const made = IC.newInterclasses({ name: 'Interclasse Ultimate 4e', date: '2026-12-09', sport: 'ultimate', level: '4e', classes: ['4A', '4B', '4C', '4D'], shared: true, settings: { halfMin: 6, board: 'table' } });
  const ic = { id: uid(), type: 'interclasses', ...made }; await r.save('freetools', ic);
  return { c: c.id, co: co.id, ic: ic.id };
});
const A = { from: 'classPage', classId: ids.c, scope: 'act', actId: ids.co };

// 1. Évaluation ouverte depuis la classe : les onglets de la classe restent
await go('classPage', { id: ids.c }); await page.waitForSelector('.actframe');
await page.click('.toolbar .seg >> text=Évaluation'); await page.waitForSelector('td.cell');
assert.equal((await route()).name, 'eval');
assert.ok(await page.locator('.toolbar.ctabs .seg >> text=Carnet de bord').count(), 'onglets de la classe visibles');
log('onglet Évaluation : l\'évaluation s\'ouvre sans effacer les onglets de la classe');

// 2. Niveau → élève suivant ; brouillons → « Proposer »
const cell = (row, col) => page.locator(`tbody tr:nth-child(${row}) td.cell`).nth(col);
await cell(1, 0).click(); const who1 = await page.textContent('.sheet .who');
await page.click('.lvbtn.ac'); const who2 = await page.textContent('.sheet .who');
assert.notEqual(who1, who2, 'passe à l\'élève suivant');
assert.match(await cell(1, 0).getAttribute('class'), /lv-ac/);
await page.click('.lvdraft.de'); await page.click('.lvdraft.ec');
const prop = page.locator('.sheet .propose');
assert.ok(await prop.count(), 'bouton Proposer');
await prop.click(); await page.waitForTimeout(150);
assert.match(await cell(2, 0).getAttribute('class'), /lv-ac|lv-ec/);
log('niveau choisi → élève suivant ; ★ + ≈ en brouillon → « Proposer » met la note (non validée)');

// 3. Auto-évaluation : un onglet ; sortie libre tant que personne n'a validé
await page.click('.toolbar .seg >> text=Auto-évaluation'); await page.click('.dlg-foot .btn.primary'); await page.waitForSelector('.selflist');
await page.click('.selfhead >> text=Quitter'); await page.waitForSelector('td.cell');
assert.equal((await route()).name, 'eval', 'sortie sans code');
log('mode élèves : onglet dans l\'évaluation, sortie sans code avant la 1re auto-évaluation validée');

// 4. Barre du haut : sur téléphone, les boutons passent dans ⋮ (titre lisible, une seule ligne)
await page.setViewportSize({ width: 390, height: 844 });
await go('kivaou', A); await page.waitForSelector('.kivaou');
const bar = await page.evaluate(() => { const b = document.querySelector('.topbar'); return { h: b.offsetHeight, w: b.querySelector('.grow').getBoundingClientRect().width }; });
assert.ok(bar.h <= 76, `barre sur une ligne (${bar.h}px)`); assert.ok(bar.w >= 100, 'titre lisible');
log('téléphone : barre du haut sur une ligne, titre lisible');

// 5. Kivaou : élèves pas encore partis, avec leurs parcours
await page.evaluate(async ([cid, aid]) => {
  const KV = await import('./js/logic/kivaou.js'); const r = window.__app.repo; const c = r.get('classes', cid); const a = c.activities.find((x) => x.id === aid);
  const K = KV.kivaouOf(a); const s = KV.todaySession(K, (await import('./js/util.js')).todayISO()); K.currentId = s.id;
  const g = KV.addGroup(K, s, [c.students[0].id], K.settings.courses[0].id); KV.go(g, Date.now() - 300000); KV.arrive(g, Date.now() - 100000);
  KV.go(KV.addGroup(K, s, [c.students[1].id], K.settings.courses[0].id));
  await r.save('classes', c);
}, [ids.c, ids.co]);
await go('home'); await go('kivaou', A); await page.waitForSelector('.kvwait');
assert.match(await page.textContent('.kvwaith'), /Pas encore partis · 3/);
assert.match(await page.textContent('.kvwait'), /1 parcours/);
log('Kivaou : élèves pas encore partis en petit, parcours du jour sous chaque prénom');
await page.setViewportSize({ width: 1280, height: 800 });

// 6. Interclasses : Déroulé (alternance, même rencontre), réglages modifiés en cours
await go('interclasses', { icId: ids.ic, tab: 'deroule' }); await page.waitForSelector('.tn-list.big .mrow');
const rows = await page.locator('.tn-list.big .mrow').evaluateAll((els) => els.slice(0, 4).map((e) => [e.querySelector('.icchip.side-A') ? 'A' : 'B', [...e.querySelectorAll('.mt')].map((x) => x.textContent).join('-')]));
assert.deepEqual(rows.map((x) => x[0]), ['A', 'B', 'A', 'B']);
assert.equal(rows[0][1], rows[1][1], 'même rencontre au frisbee puis au disque');
await page.locator('.topbar .iconbtn.boxed').last().click(); await page.click('.popmenu >> text=Réglages…');
await page.locator('.dlg .seg >> text=Sans (résultats seulement)').click(); await page.click('.dlg-foot >> text=Enregistrer');
await page.waitForTimeout(200);
assert.ok(await page.locator('.toolbar .seg >> text=Scores').count(), 'table de marque retirée en cours d\'événement');
await page.click('.toolbar .seg >> text=Scores'); await page.waitForSelector('.tn-suivi');
assert.equal((await route()).name, 'tournoi'); assert.ok(await page.locator('.toolbar .seg >> text=Déroulé').count(), 'mêmes onglets sur l\'écran des scores');
log('interclasses : déroulé alterné, réglages modifiés en cours, onglets communs');

// 7. Impression : la feuille élèves tient sur une page A4
const z = await page.evaluate(async (icId) => {
  const { fitA4 } = await import('./js/ui/printView.js'); const { h } = await import('./js/ui/dom.js');
  const root = document.createElement('div'); root.id = 'print-test'; document.body.append(root);
  root.append(h('div', null, Array.from({ length: 80 }, (_, i) => h('p', null, `Ligne ${i}`))));
  const zz = fitA4(root); const out = root.style.zoom; root.remove(); return [zz, out];
}, ids.ic);
assert.ok(z[0] < 1 && Number(z[1]) < 1, 'contenu long réduit pour tenir sur une page');
log('impression : contenu trop long réduit à l\'échelle d\'une page A4');

assert.deepEqual(errors, [], errors.join('\n'));
log('aucune erreur dans la console');
await browser.close();
