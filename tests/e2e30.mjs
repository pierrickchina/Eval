// Test 3.0 dans Chromium : homonymes « Ali Be. », vue par compétence, fiche de l'élève, changement de classe,
// élève arrivé ajouté à l'évaluation en cours, appel en deux temps. Prérequis : serveur lancé (npm run serve).
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = process.argv[2] || 'http://127.0.0.1:8765/';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true, locale: 'fr-FR' });
await ctx.addInitScript(() => { try { localStorage.setItem('eps-skip-tour', '1'); localStorage.setItem('eps-skip-welcome', '1'); } catch { /* */ } });
const errors = [];
let n = 0; const log = (m) => console.log(`✓ ${String(++n).padStart(2, '0')} ${m}`);
const p = await ctx.newPage();
p.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await p.goto(ROOT + 'index.html'); await p.waitForSelector('.toolbar .seg, .empty h2'); // démarrage fini

// Données : 6e A (Ali Be., Ali Bo., Léa M.) avec une activité et une évaluation remplie ; 6e B vide
await p.evaluate(async () => {
  const r = window.__app.repo;
  const EV = await import('./js/logic/evaluation.js'); const SC = await import('./js/logic/scoring.js');
  const { newActivity } = await import('./js/logic/activities.js');
  const st = (id, first, initial) => ({ id, first, initial, active: true });
  const act = newActivity('Handball', ['evaluation']);
  const a = { id: 'A', name: '6e A', level: '6e', color: '#cfe3ff', year: '2026-2027', createdAt: 1, activities: [act], currentActId: act.id,
    students: [st('s1', 'Ali', 'Be'), st('s2', 'Ali', 'Bo'), st('s3', 'Léa', 'M')], forgets: { s1: ['2026-11-02'] },
    journal: [{ date: '2026-11-02', absent: ['s1'], inapte: [] }] };
  const b = { id: 'B', name: '6e B', level: '6e', color: '#ffe0cc', year: '2026-2027', createdAt: 2, students: [] };
  await r.save('classes', a); await r.save('classes', b);
  const { newCompetence } = await import('./js/data/schema.js');
  const comps = ['Course', 'Lancer'].map((name, i) => ({ ...newCompetence(10), id: 'c' + i, name }));
  const model = { id: 'm1', name: 'Handball 6e', activity: 'Handball', levels: { '6e': { competences: comps } } }; // grille notée, propre au test
  const ev = EV.createEvaluation({ cls: a, model, date: '2026-12-01' }); ev.activityId = act.id;
  ev.students.forEach((s, i) => ev.model.competences.forEach((c) => SC.setScore(ev, s.id, c.id, (c.max * i) / 2, 5)));
  await r.save('evaluations', ev);
});

// 1. Homonymes : libellés distincts
const labels = await p.evaluate(async () => { const { studentLabel } = await import('./js/data/schema.js'); return window.__app.repo.get('classes', 'A').students.map(studentLabel); });
assert.deepEqual(labels, ['Ali Be.', 'Ali Bo.', 'Léa M.']);
log('homonymes : « Ali Be. » et « Ali Bo. »');

// 2. Résultats › par compétence : toucher un nombre = les prénoms
await p.evaluate(async () => (await import('./js/app.js')).go('classPage', { id: 'A', tab: 'results' }));
await p.waitForSelector('.comptab');
await p.locator('.comptab .lvcount').first().click();
const names = await p.locator('.dialog, dialog, .dlg').last().innerText();
assert.match(names, /Ali|Léa/);
assert.ok(!/BENALI|Benali/.test(names));
await p.keyboard.press('Escape');
log('vue par compétence et prénoms au toucher');

// 3. Fiche de l'élève : appel et oublis
await p.evaluate(async () => { const { studentSummaryDialog } = await import('./js/ui/summaryView.js'); studentSummaryDialog('s1'); });
await p.waitForSelector('.fiche3');
const fiche = await p.locator('.fiche3').innerText();
assert.match(fiche, /1 absence/); assert.match(fiche, /Oublis de matériel\s*1/);
await p.keyboard.press('Escape');
log('fiche de l\'élève : absences et oublis');

// 4. Changer de classe : Ali Bo. passe en 6e B, garde ses notes
await p.evaluate(async () => (await import('./js/app.js')).go('classEdit', { id: 'A', from: 'classPage' }));
await p.locator('[aria-label="Changer de classe"]').nth(1).click();
await p.locator('button:has-text("6e B")').last().click();
await p.waitForSelector('.toast:has-text("est maintenant en 6e B")');
const moved = await p.evaluate(() => { const r = window.__app.repo; return { a: r.get('classes', 'A').students.find((s) => s.id === 's2').active, b: r.get('classes', 'B').students.map((s) => s.id) }; });
assert.equal(moved.a, false); assert.deepEqual(moved.b, ['s2']);
log('changement de classe (ancien élève dans 6e A, présent en 6e B)');

// 5. Élève arrivé : proposé pour l'évaluation en cours
await p.evaluate(async () => (await import('./js/app.js')).go('classEdit', { id: 'A', from: 'classPage' }));
await p.fill('[aria-label="Prénom du nouvel élève"]', 'Sami');
await p.fill('[aria-label="Initiale du nom"]', 'K');
await p.press('[aria-label="Initiale du nom"]', 'Enter');
await p.locator('.toast:has-text("évaluations en cours (1)") .toast-act').click();
await p.waitForFunction(() => window.__app.repo.list('evaluations')[0].students.some((s) => s.first === 'Sami'));
log('élève arrivé ajouté à l\'évaluation en cours');

// 6. Séance du jour : l'appel s'ouvre en grand, « Appel fait » le replie en résumé
await p.evaluate(async () => (await import('./js/app.js')).go('classPage', { id: 'A', tab: 'today' }));
await p.waitForSelector('.tdroll');
await p.click('.tdroll >> text=Appel fait');
await p.waitForSelector('.tdsum');
assert.equal(await p.locator('.tdroll').count(), 0);
log('appel en deux temps');

assert.deepEqual(errors, []);
await browser.close();
console.log('e2e30 : tout est bon');
