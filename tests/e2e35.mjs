// Test 3.5 dans Chromium (tablette paysage) : Acrosport — groupe, figures en photo, règles, passage, envoi à l'évaluation,
// règles de création dans la Séquence. Données inventées.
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
  const EV = await import('./js/logic/evaluation.js');
  const r = window.__app.repo; const uid = () => Math.random().toString(36).slice(2, 10);
  const c = { id: uid(), name: '5e Z', level: '5e', color: '#b8d8f2', year: '2026-2027', students: [['Ali', 'G'], ['Bea', 'F'], ['Cam', 'G'], ['Dan', 'F'], ['Eva', 'F']].map(([f, g]) => ({ id: uid(), first: f, initial: 'Z', gender: g, active: true })), createdAt: Date.now() };
  const ac = newActivity('Acrosport', toolsForActivity('Acrosport'), Date.now());
  c.activities = [ac]; await r.save('classes', c);
  const model = r.list('models').find((m) => /acrosport/i.test(m.activity) && m.levels?.['5e']);
  const ev = EV.createEvaluation({ cls: c, model, date: '2026-12-18' }); ev.activityId = ac.id;
  await r.save('evaluations', ev);
  return { c: c.id, ac: ac.id, ev: ev.id, tools: ac.tools.map((t) => t.type) };
});
assert.ok(ids.tools.includes('acro'), 'outil proposé dans l\'activité Acrosport');
const A = (extra = {}) => ({ from: 'classPage', classId: ids.c, scope: 'act', actId: ids.ac, ...extra });
const cls = () => page.evaluate((id) => window.__app.repo.get('classes', id), ids.c);

// 1. Groupe de 4, mixte
await go('acro', A()); await page.waitForSelector('.newtile');
await page.click('.newtile'); await page.waitForSelector('.acpick');
for (const p of ['Ali Z.', 'Bea Z.', 'Cam Z.', 'Dan Z.']) await page.click(`.acpick button >> text=${p}`);
await page.click('.dlg-foot .btn.primary'); await page.waitForSelector('.acench');
assert.match(await page.locator('.accheck.ok').first().innerText(), /Groupe de 4 élèves ou plus, mixte/);
log('Acrosport : groupe créé, mixité vérifiée seule');

// 2. Figure ajoutée depuis le catalogue en photos, élèves touchés
await page.click('.acaddfig'); await page.waitForSelector('.accatfig img');
assert.equal(await page.locator('.accatfig').count(), 12, 'duo : 4 familles × 3 niveaux');
await page.click('.accat .seg >> text=Quatuor');
await page.locator('.accatfig').first().click();
await page.waitForSelector('.acfig img');
assert.ok(await page.locator('.acfig img').evaluate((i) => i.complete && i.naturalWidth > 0), 'photo affichée');
for (const p of ['Ali Z.', 'Bea Z.', 'Cam Z.', 'Dan Z.']) await page.locator('.acfig .acwho').first().locator(`button >> text=${p}`).click();
assert.match(await page.locator('.acfig').first().innerText(), /4 \/ 4 élèves/);
log('Acrosport : figure choisie en photo, élèves qui la font');

// 3. Règle à cocher, puis règles modifiées (désactiver, ajouter)
await page.locator('.accheck:has-text("Espace orienté") input').check();
assert.equal((await cls()).activities[0].acro.groups[0].checks.orient, true);
await page.click('.topbar .iconbtn.boxed'); await page.click('.popmenu >> text=Réglages…'); await page.click('.acsetrules summary'); // 3.6 : dans les réglages de l'outil
await page.locator('.dlg .acrule').nth(9).locator('input[type=checkbox]').uncheck(); // 10e : utilisation de l'espace
await page.fill('.acrule.add input', 'Salut au public'); await page.click('.acrule.add .btn');
await page.click('.dlg-foot .btn >> text=Fermer');
const rules = (await cls()).activities[0].acro.rules;
assert.equal(rules.find((x) => x.id === 'espace').on, false);
assert.ok(rules.some((x) => x.label === 'Salut au public'));
assert.ok(await page.locator('.accheck:has-text("Salut au public")').count());
// 3.6 : thème et musique non demandés → cases absentes, règle liée décochée
await page.click('.topbar .iconbtn.boxed'); await page.click('.popmenu >> text=Réglages…');
await page.locator('.dlg .checkrow:has-text("Un thème") input').uncheck();
assert.equal((await cls()).activities[0].acro.rules.find((x) => x.id === 'theme').on, true, 'musique encore demandée');
await page.locator('.dlg .checkrow:has-text("Une musique") input').uncheck();
assert.equal((await cls()).activities[0].acro.rules.find((x) => x.id === 'theme').on, false, 'règle liée décochée');
await page.click('.dlg-foot .btn >> text=Fermer');
assert.equal(await page.locator('.acfields input[data-fid^="ac-theme"]').count(), 0, 'plus de case Thème');
log('Acrosport : réglages de l\'outil, thème et musique non demandés');

// 3.6 : deux duos liés (en même temps), joker, liaison, flèches
for (const code of ['DH1', 'DR1']) { await page.click('.acaddfig'); await page.locator('.accatfig').filter({ has: page.locator('img[alt="' + code + '"]') }).click(); await page.waitForSelector('.backdrop', { state: 'detached' }); }
await page.locator('.acfig').nth(1).locator('.acwho button >> text=Ali Z.').click();
await page.locator('.acfig').nth(2).locator('.acwho button >> text=Ali Z.').click();
await page.locator('.acjoin').nth(1).locator('.acchain').click();
assert.match(await page.locator('.acfig').nth(2).innerText(), /aussi dans la figure liée/);
await page.locator('.acfig').nth(2).locator('.acwho button >> text=Ali Z.').click(); // 2e toucher : joker
assert.match(await page.locator('.acfig').nth(2).locator('.acs.jok').innerText(), /Ali Z\. · J/);
assert.doesNotMatch(await page.locator('.acfig').nth(2).innerText(), /aussi dans la figure liée/);
await page.locator('.acjoin').nth(0).locator('.acliai').click(); await page.click('.dlg .chipbtn >> text=Roue');
let g = (await cls()).activities[0].acro.groups[0];
assert.equal(g.figures[0].after, 'Roue'); assert.equal(g.figures[1].link, true);
await page.locator('.acfig').nth(0).locator('.iconbtn[title="Reculer la figure"]').click();
g = (await cls()).activities[0].acro.groups[0];
assert.equal(g.figures[1].code[0], 'Q', 'quatuor descendu'); assert.equal(g.figures[0].after, 'Roue', 'la liaison reste à sa place');
log('Acrosport : figures liées, joker, liaison proposée, flèche vers le bas');
log('Acrosport : règle cochée, règles désactivée et ajoutée');

// 4. Passage : pénalités + / − à place fixe
await page.click('.toolbar .seg >> text=Passage'); await page.waitForSelector('.acpens');
const chute = page.locator('.acpen:has-text("Chute")');
const box0 = await chute.locator('button').last().boundingBox();
await chute.locator('button').last().click(); await chute.locator('button').last().click();
await page.locator('.acpen:has-text("Non tenu") button').last().click();
assert.equal(await page.locator('.acpentot b').innerText(), '− 2,5');
assert.deepEqual(await page.locator('.acpen:has-text("Chute") button').last().boundingBox(), box0, 'le bouton ne bouge pas');
await page.locator('.acpen:has-text("Chute") button').first().click();
assert.equal(await page.locator('.acpentot b').innerText(), '− 1,5');
log('Acrosport : pénalités + / −, total, bouton immobile');

// 5. Correction : bilan, envoi à l'évaluation (brouillons), deuxième envoi qui remplace
await page.click('.toolbar .seg >> text=Correction'); await page.waitForSelector('.acbilan');
await page.click('.accorr .btn >> text=Envoyer à l\'évaluation'); await page.click('.dlg-foot .btn >> text=Envoyer');
await page.waitForTimeout(200);
const obs = async () => page.evaluate((id) => { const ev = window.__app.repo.get('evaluations', id); return Object.values(ev.results).flatMap((x) => Object.values(x)).reduce((a, c) => a + (c.obs?.length || 0), 0); }, ids.ev);
assert.equal(await obs(), 8, '4 élèves × 2 compétences');
await page.click('.accorr .btn >> text=Envoyer à l\'évaluation'); await page.click('.dlg-foot .btn >> text=Envoyer');
await page.waitForTimeout(200);
assert.equal(await obs(), 8, 'le nouvel envoi remplace le précédent');
log('Acrosport : propositions envoyées en brouillon dans Gymnaste / Acrobate et Chorégraphe');

// 6. Séquence : les mêmes règles de création
await go('sequence', A()); await page.click('.btn >> text=Créer la séquence');
await page.click('.sqhead:has-text("Règles de création")');
assert.ok((await page.locator('.sec-acro .acrule textarea').evaluateAll((l) => l.map((i) => i.value))).includes('Salut au public'), 'règle ajoutée visible dans la Séquence');
log('Séquence : règles de création de l\'Acrosport modifiables');

assert.deepEqual(errors, [], 'aucune erreur');
await browser.close();
console.log('e2e35 : tout est bon');
