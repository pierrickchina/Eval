// Test 2.1 dans Chromium : Séance du jour (inapte jusqu'au, brouillon, fin de séance), Séquence, Défi de classe,
// Badminton (terrains, raquettes, zones de chute), circuit training (créer une séance, mode élève), AS (appel, compétitions),
// Kivaou (GO pour tous + 21 minutes plus tard), Précédent, export tableur, pas d'erreur console.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const URL = process.argv[2] || 'http://127.0.0.1:8765/index.html';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true, locale: 'fr-FR', acceptDownloads: true });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => { errors.push('pageerror: ' + e.message); console.log('PAGEERR', e.message); });
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
let n = 0; const log = (m) => console.log(`✓ ${String(++n).padStart(2, '0')} ${m}`);
await page.clock.install();
await page.addInitScript(() => { try { localStorage.setItem('eps-skip-tour', '1'); localStorage.setItem('eps-skip-welcome', '1'); localStorage.setItem('eps-display', JSON.stringify({ motion: 'reduced' })); } catch { /* */ } });
await page.goto(URL); await page.waitForSelector('.toolbar .seg, .empty h2');
const go = (name, p = {}) => page.evaluate(async ([name, p]) => (await import('./js/app.js')).go(name, p), [name, p]);
const route = () => page.evaluate(() => ({ ...window.__app.route }));
const cls = (id) => page.evaluate((id) => JSON.parse(JSON.stringify(window.__app.repo.get('classes', id))), id);

const ids = await page.evaluate(async () => {
  const { newActivity } = await import('./js/logic/activities.js');
  const r = window.__app.repo; const uid = () => Math.random().toString(36).slice(2, 10);
  const names = ['Ali', 'Bea', 'Cam', 'Dan', 'Eli', 'Fay', 'Gus', 'Hoa'];
  const c = { id: uid(), name: '3e C', level: '3e', color: '#cfe3ff', year: '2026-2027', students: names.map((f) => ({ id: uid(), first: f, initial: '', active: true })), createdAt: Date.now() };
  const hb = newActivity('Handball', ['evaluation', 'sequence', 'equipes'], Date.now());
  const bd = newActivity('Badminton', ['terrains', 'raquettes', 'volant'], Date.now() - 1000);
  const ct = newActivity('Circuit training', ['circuit', 'defi'], Date.now() - 2000);
  const co = newActivity('Course d\'orientation', ['kivaou'], Date.now() - 3000);
  c.activities = [hb, bd, ct, co]; await r.save('classes', c);
  return { c: c.id, hb: hb.id, bd: bd.id, ct: ct.id, co: co.id, s: c.students.map((s) => s.id) };
});
const A = (act, more = {}) => ({ from: 'classPage', classId: ids.c, scope: 'act', actId: ids[act], ...more });

// 1. Séquence : créer, remplir la S1 ; la fiche s'affiche dans la Séance du jour
await go('sequence', A('hb')); await page.waitForSelector('text=Pas encore de séquence');
await page.click('text=Créer la séquence'); await page.waitForSelector('.sqplan');
await page.fill('[data-fid="plan-objectif-' + (await page.evaluate((id) => window.__app.repo.get('classes', id).activities[0].sequence.seances[0].id, ids.c)) + '"]', 'Conserver le ballon');
await page.click('h3:has-text("Fil rouge")');
await page.click('.toolbar .seg >> text=Séances'); await page.waitForSelector('.sqfiche');
await page.click('text=Trame type'); await page.waitForSelector('.sqstep');
assert.equal(await page.locator('.sqstep').count(), 4);
await go('classPage', { id: ids.c, tab: 'today' }); await page.waitForSelector('.tdfiche');
assert.match(await page.textContent('.tdfiche-p'), /S1 · Handball/);
assert.match(await page.textContent('.tdfiche'), /Conserver le ballon/);
assert.match(await page.textContent('.tdfiche'), /Échauffement/);
log('séquence créée ; la fiche de la S1 s\'affiche en premier dans la Séance du jour (cases remplies seulement)');

// 2. Appel : présent → absent → inapte ; inapte jusqu'au… ; brouillon ; fin de séance
await page.click(`.tdst[data-sid="${ids.s[0]}"]`);
await page.click(`.tdst[data-sid="${ids.s[1]}"]`); await page.click(`.tdst[data-sid="${ids.s[1]}"]`);
assert.match(await page.textContent(`.tdst[data-sid="${ids.s[1]}"]`), /Inapte/);
await page.click(`.tdst[data-sid="${ids.s[1]}"] .tduntil`); await page.click('.dlg >> text=2 semaines'); await page.click('.dlg >> text=Enregistrer');
await page.waitForFunction((sid) => /jusqu'au \d/.test(document.querySelector(`.tdst[data-sid="${sid}"]`)?.textContent || ''), ids.s[1]);
assert.ok((await cls(ids.c)).inaptes[ids.s[1]], 'inaptitude longue enregistrée');
await page.locator('.topbar > .iconbtn.boxed').last().click(); await page.click('.popmenu >> text=Notes de séance'); // 3.0 : brouillon dans ⋮
await page.locator('.dlg textarea').nth(1).fill('Plus de passes avant de tirer'); await page.click('.dlg >> text=Enregistrer');
await page.click('.tdend'); await page.waitForSelector('.dlg');
assert.match(await page.textContent('.dlg'), /6 présents · 1 absent · 1 inapte/);
await page.click('.dlg >> text=Terminer la séance');
await page.waitForFunction(() => /Séance terminée/.test(document.querySelector('.tdend')?.textContent || ''));
const c1 = await cls(ids.c);
assert.equal(c1.journal.length, 1); assert.deepEqual(c1.journal[0].absent, [ids.s[0]]); assert.equal(c1.journal[0].next, 'Plus de passes avant de tirer');
assert.ok(c1.activities[0].sequence.seances[0].doneAt);
log('appel (inapte jusqu\'au…), brouillon, fin de séance : journal, S1 terminée, « à ajuster » gardé');

// 3. Précédent : la page d'une classe ne se ferme pas toute seule vers l'accueil ; un outil revient en arrière
await go('defi', A('ct')); await page.waitForSelector('.instnew');
await page.goBack(); await page.waitForTimeout(150);
assert.equal((await route()).name, 'classPage', 'Précédent depuis un outil : retour à la classe');
log('Précédent : outil → classe');

// 4. Défi de classe : saisie, pourcentage et note
await go('defi', A('ct')); await page.click('.newtile'); await page.waitForSelector('.dftable'); // 2.4 : accueil → Nouveau défi
const inputs = page.locator('.dfin');
assert.equal(await inputs.count(), 40, '8 exercices × 5 groupes');
for (let i = 0; i < 5; i++) { await inputs.nth(i).fill('274'); await inputs.nth(i).press('Tab'); }
await page.waitForFunction(() => /1370/.test(document.querySelector('.dftable tbody tr')?.textContent || ''));
assert.match(await page.textContent('.dfsum'), /22 %/);
assert.match(await page.textContent('.dfsum'), /8,2\/20/); // 3.6 : note progressive par défaut
log('défi de classe : 1370 jumping jacks → 22 % de 6000, note 8/20 (barème du défi)');

// 5. Badminton
await go('terrains', A('bd')); await page.waitForSelector('.bdcourt');
await page.click('text=Répartir au hasard');
await page.waitForFunction(() => document.querySelectorAll('.bdcourt .schip').length === 6);
log('terrains : 6 élèves présents répartis (absent et inapte exclus)');
await go('raquettes', A('bd')); await page.waitForSelector('.rqtile');
await page.click('.topbar [aria-label="Options"]'); await page.click('.popmenu >> text=Numéroter les élèves sans numéro');
await page.locator('.rqtile').first().click(); await page.click('.rqstate >> text=Abîmée');
await page.click('.toolbar .seg >> text=Inventaire'); await page.waitForSelector('text=À surveiller, abîmées, cassées ou perdues (1)');
// 2.4 : inventaire commun au collège, visible dans l'outil libre « Raquettes »
await go('raquettes', { from: 'home', scope: 'free' }); await page.waitForSelector('text=À surveiller, abîmées, cassées ou perdues (1)');
log('raquettes : numéros, état au prêt, inventaire commun (outil libre)');
await go('volant', A('bd')); await page.waitForSelector('canvas.vzcourt');
await page.waitForTimeout(100); await page.clock.runFor(200);
const box = await page.locator('canvas.vzcourt').boundingBox();
for (const [x, y] of [[0.2, 0.3], [0.25, 0.35], [0.8, 0.7]]) await page.mouse.click(box.x + x * box.width, box.y + y * box.height);
assert.match(await page.textContent('.vzcount'), /3 volants/);
log('zones de chute : 3 volants touchés, carte enregistrée');

// 6. Circuit training : créer une séance, mode élève (sortie par appui long seulement)
await go('circuit', A('ct', { tab: 'seance' })); await page.waitForSelector('.cttable'); // 2.4 : onglet Coaching, le tableau du projet
assert.deepEqual(await page.locator('.cttable thead th').allTextContents(), ['', 'vitesse exécution', 'niveau exercice', 'nbre circuits', 'tps exercice', 'tps recup']);
await page.click('.cttable tr:has-text("projet : gain de puissance")'); await page.click('.ctseance >> text=Proposer');
await page.waitForSelector('.ctseance .ctpill');
await page.click('text=Créer et lancer'); await page.waitForSelector('.ctimer');
assert.match(await page.locator('select[aria-label="Circuit"] option:checked').textContent(), /Gain de puissance · 12 min/);
assert.ok(await page.locator('.toolbar .seg >> text=Séances coaching').count(), 'onglet Séances coaching');
await go('circuit', A('ct', { tab: 'seance' })); await page.click('.ctseance >> text=À remplir');
await page.locator('.ctfill select').first().selectOption('explosif'); await page.click('text=Vérifier');
assert.equal(await page.locator('.cttable td.ok').count(), 1); assert.equal(await page.locator('.cttable td.ko').count(), 14);
log('coaching : tableau à remplir, « Vérifier » colore en vert / rouge');
await page.click('text=Mode élève'); await page.waitForSelector('.ctstudent');
await page.click('[aria-label="Retour"]'); await page.waitForTimeout(100);
assert.equal(await page.locator('.ctstudent').count(), 1, 'Retour bloqué en mode élève');
const q = page.locator('.ctquit'); const qb = await q.boundingBox();
await page.mouse.move(qb.x + 10, qb.y + 10); await page.mouse.down(); await page.clock.runFor(1300); await page.mouse.up();
await page.waitForSelector('.ctstudent'); // le mode élève ne se quitte qu'avec le code enseignant
log('circuit training : projet → circuit proposé → chrono ; mode élève verrouillé (appui long pour sortir)');

// 7. Kivaou : GO pour tous, puis 21 minutes plus tard (veille simulée) → temps dépassé
await go('kivaou', A('co')); await page.waitForSelector('.kivaou, .toolbar');
await page.evaluate(async (id) => { const r = window.__app.repo; const c = r.get('classes', id); const K = (await import('./js/logic/kivaou.js')); const k = K.kivaouOf(c.activities[3]); k.settings.grouped = true; const s = K.todaySession(k, new Date().toISOString().slice(0, 10)); K.addGroup(k, s, [c.students[2].id], 'A'); K.addGroup(k, s, [c.students[3].id], 'B'); await r.save('classes', c); (await import('./js/app.js')).render(); }, ids.c);
await page.click('text=GO pour tous'); await page.waitForSelector('.kvbanner.out');
await page.clock.fastForward(21 * 60000); await page.clock.runFor(1000);
await page.waitForSelector('.kvbanner.late');
log('Kivaou : GO pour tous, et 21 minutes plus tard les deux groupes sont signalés en retard');

// 8. AS : création, appel du jour, compétition
await go('home'); await page.waitForSelector('.ascard');
await page.click('.ascard'); await page.waitForSelector('text=Appel d\'aujourd\'hui');
const asId = (await route()).id;
await page.evaluate(async (id) => { const r = window.__app.repo; const c = r.get('classes', id); const uid = () => Math.random().toString(36).slice(2, 10);
  c.students = [['Zoé', '6A', 'F', 'Sport collectif', ['Futsal']], ['Yan', '4B', 'G', 'Boxe', []], ['Xia', '3C', 'F', 'Sport collectif', ['Handball']]].map(([f, k, g, m, sec]) => ({ id: uid(), first: f, initial: 'Q', active: true, classe: k, gender: g, main: m, sec }));
  await r.save('classes', c); (await import('./js/app.js')).render(); }, asId);
await page.click('text=Appel d\'aujourd\'hui'); await page.click('.dlg .seg >> text=Futsal'); await page.click('.dlg >> text=Commencer l\'appel');
await page.waitForSelector('.asappel .tdgrid');
assert.equal(await page.locator('.asappel .tdgrid').first().locator('.tdst').count(), 1, 'seul l\'élève de futsal est affiché');
await page.click('.asothers'); assert.equal(await page.locator('.asappel .tdst').count(), 3);
log('AS : appel futsal = seuls les élèves de futsal, les autres derrière la flèche');
await page.click('.toolbar .seg >> text=Compétitions'); await page.click('button:has-text("Nouvelle équipe")');
await page.waitForSelector('.aspool'); await page.locator('.aspoolbtn').first().click(); await page.waitForSelector('.astmember'); // 2.3 : l'élève monte dans l'équipe
await page.click('.astmember'); await page.click('.popmenu >> text=Capitaine'); await page.waitForSelector('.astmember .asrole');
await page.click('button:has-text("Mot aux familles")'); await page.click('.dlg-foot >> text=Voir le mot'); await page.waitForSelector('.astext');
assert.match(await page.inputValue('.astext'), /Nous emmenons une équipe de handball garçons à un match\./); // 2.2 : modèle de l'enseignant
assert.match(await page.inputValue('.astext'), /Élèves convoqués : /); // 2.3
await page.click('.dlg >> text=Fermer');
log('AS : équipe de compétition et texte à copier pour les familles');

// 9. Export tableur
await go('classPage', { id: ids.c }); await page.waitForSelector('[aria-label="Options de la classe"]');
const [dl] = await Promise.all([page.waitForEvent('download'), (async () => { await page.click('[aria-label="Options de la classe"]'); await page.click('.popmenu >> text=Exporter (tableur)'); })()]);
assert.match(dl.suggestedFilename(), /\.xlsx$/);
log('export tableur : fichier .xlsx');

assert.deepEqual(errors, [], 'aucune erreur');
log('aucune erreur dans la console');
await browser.close();
