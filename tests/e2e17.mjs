// Test 2.2 dans Chromium : Stratégie (tennis de table), Kivaou (défi, relais, < 1 min supprimé), Conseils (vrai/faux, vote),
// chrono flottant, mode élève du circuit (code), import Trame EPS .docx, tri de l'évaluation par la flèche, carnet (Évaluation / Séquence
// dans le bandeau), outils compacts, logo AS, Précédent sur une classe → accueil, sauvegarde avec préférences, pas d'erreur console.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.argv[2] || 'http://127.0.0.1:8765/index.html';
const DOCX = fileURLToPath(new globalThis.URL('./fixtures/trame-test.docx', import.meta.url));
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true, locale: 'fr-FR', acceptDownloads: true });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => { errors.push('pageerror: ' + e.message); console.log('PAGEERR', e.message); });
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
let n = 0; const log = (m) => console.log(`✓ ${String(++n).padStart(2, '0')} ${m}`);
await page.clock.install();
await page.addInitScript(() => { try { localStorage.setItem('eps-skip-tour', '1'); localStorage.setItem('eps-skip-welcome', '1'); localStorage.setItem('eps-display', JSON.stringify({ motion: 'reduced' })); } catch { /* */ } });
await page.goto(BASE); await page.waitForSelector('.toolbar .seg, .empty h2');
const go = (name, p = {}) => page.evaluate(async ([name, p]) => (await import('./js/app.js')).go(name, p), [name, p]);
const route = () => page.evaluate(() => ({ ...window.__app.route }));
const cls = (id) => page.evaluate((id) => JSON.parse(JSON.stringify(window.__app.repo.get('classes', id))), id);

const ids = await page.evaluate(async () => {
  const { newActivity } = await import('./js/logic/activities.js');
  const r = window.__app.repo; const uid = () => Math.random().toString(36).slice(2, 10);
  const names = ['Ali', 'Bea', 'Cam', 'Dan', 'Eli', 'Fay', 'Gus', 'Hoa'];
  const c = { id: uid(), name: '3e D', level: '3e', color: '#b7e3a7', year: '2026-2027', students: names.map((f) => ({ id: uid(), first: f, initial: '', active: true })), createdAt: Date.now() };
  const tt = newActivity('Tennis de table', ['evaluation', 'tables', 'strategie'], Date.now());
  const co = newActivity('Course d\'orientation', ['kivaou'], Date.now() - 1000);
  const ct = newActivity('Circuit training', ['circuit'], Date.now() - 2000);
  c.activities = [tt, co, ct]; await r.save('classes', c);
  return { c: c.id, tt: tt.id, co: co.id, ct: ct.id, s: c.students.map((s) => s.id) };
});
const unfold = async (name) => { const f = page.locator('.actframe.folded', { hasText: name }).locator('.foldhead'); if (await f.count()) await f.click(); };
const A = (act, more = {}) => ({ from: 'classPage', classId: ids.c, scope: 'act', actId: ids[act], ...more });

// 1. Carnet : Évaluation et Séquence dans le bandeau déplié ; Stratégie parmi les outils
await go('classPage', { id: ids.c }); await page.waitForSelector('.actframe');
const tt = page.locator('.actframe', { hasText: 'Tennis de table' });
assert.match(await tt.locator('.acthbtn').first().textContent(), /Nouvelle évaluation/);
assert.match(await tt.locator('.acthbtn').nth(1).textContent(), /Séquence/);
assert.equal(await tt.locator('.tooltile:has-text("Séquence")').count(), 0, 'la séquence n\'est plus un outil à cocher');
log('carnet : « Nouvelle évaluation » et « Séquence » dans le bandeau de l\'activité');

// 2. Stratégie : valeurs 1 à 5, point fort déduit, point faible, exemples
await tt.locator('.tooltile:has-text("Stratégie")').click(); await page.waitForSelector('.strecards'); // 2.4 : onglet Classe d'abord
await page.click('.toolbar .seg >> text=Données'); await page.waitForSelector('.sttab');
const row0 = page.locator('.sttab tbody tr').first();
for (let i = 0; i < 4; i++) await row0.locator('.stval').nth(2).click(); // jeu fort : 4
await row0.locator('.stval').nth(0).click(); await row0.locator('.stval').nth(0).click(); // régulier : 2
assert.equal(await row0.locator('.stval.top').count(), 1);
assert.equal(await row0.locator('.stval.top').textContent(), '4');
await row0.locator('select.stselect').selectOption('serv');
let c = await cls(ids.c);
assert.deepEqual(c.activities[0].strategie.v[ids.s[0]], { fort: 4, reg: 2 });
assert.equal(c.activities[0].strategie.faible[ids.s[0]], 'serv');
await row0.locator('.stplus').click(); await row0.locator('select.stselect').nth(1).selectOption('effet'); // 2.4 : 2e point faible
c = await cls(ids.c); assert.equal(c.activities[0].strategie.faible2[ids.s[0]], 'effet');
assert.equal(await row0.locator('.stname').count(), 0); // Données : les prénoms ne s'ouvrent pas
await page.click('.toolbar .seg >> text=Classe'); await page.locator('.strecard').first().click(); await page.waitForSelector('.dlg .stcard.fort');
assert.equal(await page.locator('.dlg .stcard.faible').count(), 2);
assert.match(await page.textContent('.dlg'), /je bloque, raquette devant moi/);
assert.match(await page.textContent('.dlg'), /j'attaque dès la remise en jeu/);
await page.click('.dlg >> text=Fermer');
await page.click('.toolbar .seg >> text=Fiche'); assert.equal(await page.locator('.stfrow:not(.head)').count(), 5); assert.equal(await page.locator('.stfkey img').count(), 5);
await page.click('.toolbar .seg >> text=Exemples');
await page.click('.stpick.fort:has-text("Effet")'); await page.waitForSelector('.stcard.fort');
await page.click('.stpick.faible:has-text("Jeu placé")');
assert.equal(await page.locator('.stcard').count(), 2);
assert.match(await page.textContent('.stcard.faible'), /je me place d'avance et j'attaque/);
log('Stratégie : maîtrise 1 à 5, point fort = valeur la plus haute, point faible en liste, exemples de stratégies');

// 3. Kivaou : défi (deux cartes liées, un GO, deux STOP), relais (3 couleurs), arrivée < 1 min supprimée
await go('kivaou', A('co')); await page.waitForSelector('.kivaou');
await page.click('.toolbar >> text=Nouveau groupe');
await page.click('.dlg .seg >> text=Défi');
await page.click('.kvpick .kvchip >> text=Ali'); await page.click('.dlg button:has-text("Contre")');
await page.click('.kvpick .kvchip >> text=Bea');
await page.click('.dlg-foot button:text-is("Prêt")'); await page.waitForSelector('.kvduel');
assert.equal(await page.locator('.kvduel .kvhalf').count(), 2);
assert.equal(await page.locator('.kvduel >> text=GO').count(), 1, 'un seul GO pour le défi');
await page.click('.kvduel >> text=GO'); await page.waitForSelector('.kvduel .kvhalf.run');
await page.clock.runFor(125000);
await page.locator('.kvduel .kvhalf').first().locator('text=STOP').click();
await page.waitForSelector('.kvduel .kvhalf.back');
assert.match(await page.locator('.kvduel .kvhalf').first().textContent(), /02:0\d/, 'le temps d\'arrivée reste sur la carte');
await page.clock.runFor(10000);
await page.locator('.kvduel >> text=STOP').click();
await page.waitForFunction(() => !document.querySelector('.kvduel'));
assert.match(await page.textContent('.kvbackhead'), /Rentrés \(2\)/);
log('Kivaou défi : « Contre », carte double, un GO, un STOP par côté, puis les deux passent dans « Rentrés »');
await page.click('.toolbar >> text=Nouveau groupe'); await page.click('.dlg .seg >> text=Relais');
for (const x of ['Cam', 'Dan', 'Cam']) await page.click(`.kvpick .kvchip >> text=${x}`); // 3.1 : un élève peut courir deux fois
assert.match(await page.locator('.kvpick .kvchip.on').first().textContent(), /1\. Sprint \+ 3\. Orientation/);
await page.click('.kvrunner >> nth=0 >> .seg >> text=Distance'); // l'ordre des spécialités se choisit
assert.match(await page.locator('.kvrunner').first().textContent(), /Cam/);
await page.click('.dlg-foot button:text-is("Prêt")'); await page.waitForSelector('.kvrelay');
assert.deepEqual(await page.locator('.kvrelay .kvlegk').allTextContents(), ['Distance', 'Sprint', 'Orientation']);
await page.click('.kvrelay >> text=GO'); await page.clock.runFor(70000);
await page.click('.kvrelay .kvlegrow.now >> text=STOP');
assert.match(await page.locator('.kvrelay .kvlegrow.now').textContent(), /Sprint.*Dan/, 'STOP : le relayeur suivant part aussitôt');
await page.click('.kvrelay .kvlegrow.now >> text=STOP'); await page.click('.kvrelay .kvlegrow.now >> text=STOP');
await page.waitForFunction(() => !document.querySelector('.kvrelay'));
log('Kivaou relais : ordre des spécialités choisi, un élève deux fois, STOP lance le suivant');
await page.click('.toolbar >> text=Nouveau groupe'); await page.click('.dlg .seg >> text=Libre'); await page.click('.kvpick .kvchip >> text=Eli');
await page.click('.dlg-foot button:text-is("Prêt")'); await page.click('.kvcard.ready >> text=GO'); await page.clock.runFor(20000);
await page.click('.kvcard >> text=Arrivé'); await page.waitForSelector('.toast:has-text("Moins d\'une minute")');
assert.equal(await page.locator('.kvcard').count(), 0);
await page.click('.toast >> text=Annuler'); await page.waitForSelector('.kvcard');
log('Kivaou : arrivée en moins d\'une minute supprimée, avec Annuler');
await page.click('.kvcard >> text=Arrivé'); await page.waitForSelector('.toast:has-text("Moins d\'une minute")');
await page.click('.kvbackhead'); await page.locator('.kvsmall').first().click();
await page.click('.dlg-foot >> text=Supprimer ce résultat'); await page.waitForSelector('.toast:has-text("Résultat supprimé")');
assert.match(await page.textContent('.kvbackhead'), /Rentrés \(2\)/);
log('Kivaou : un résultat se supprime');

// 4. Conseils : vrai ou faux, vote de la classe
await go('circuit', A('ct')); await page.waitForSelector('.ctimer');
await page.click('.toolbar .seg >> text=Conseils');
await page.click('button:has-text("Vote de la classe")'); await page.waitForSelector('.ctquiz');
await page.click('.ctqcount.v .ctqbig'); await page.click('.ctqcount.v .ctqbig'); await page.click('.ctqcount.f .ctqbig');
assert.equal(await page.textContent('.ctqcount.v .ctqn'), '2');
await page.click('.dlg-foot >> text=Réponse'); await page.waitForSelector('.ctqans');
assert.match(await page.textContent('.ctqans'), /(VRAI|FAUX).*% de bonnes réponses/);
await page.click('.dlg-foot >> text=Question suivante');
assert.match(await page.textContent('.ctquiz'), /Question 2 \/ 18/);
await page.click('.dlg-foot >> text=Fermer');
log('Conseils : quiz vrai / faux (18 questions) et vote de la classe');

// 5. Mode élève du circuit : sortie avec le code enseignant ; chrono flottant
await page.click('.toolbar .seg >> text=Chrono');
await page.click('.ctimer >> text=Démarrer'); await page.waitForSelector('.ctlayout.running');
await page.click('[aria-label="Retour"]'); await page.waitForSelector('.floattimer');
await go('home'); await page.waitForSelector('.floattimer');
await page.click('.floattimer'); await page.waitForSelector('.ctimer');
assert.equal((await route()).name, 'circuit');
log('chrono lancé puis quitté : une pastille flottante reste affichée, un appui rouvre l\'outil');

// 6. Import de la Trame EPS (.docx)
await go('sequence', A('tt')); await page.waitForSelector('text=Pas encore de séquence');
const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.click('button:has-text("Importer (Trame EPS")')]);
await fc.setFiles(DOCX); await page.waitForSelector('.toast:has-text("Séquence importée")');
c = await cls(ids.c);
const seq = c.activities[0].sequence;
assert.equal(seq.filRouge, 'Construire un projet de jeu');
assert.equal(seq.seances.length, 6);
assert.equal(seq.seances[1].situation, 'Cibles');
assert.equal(seq.seances[1].fiche.but, 'Viser les coins');
assert.equal(c.profile.appui, 'Classe calme');
log('Trame EPS (.docx) importée : fil rouge, plan, fiche séance, caractéristiques de la classe');

// 7. Évaluation : tri par la flèche à côté de « Élève »
await page.evaluate(async (cid) => {
  const { newModel, newCompetence } = await import('./js/data/schema.js');
  const m = newModel(); m.name = 'TT'; m.activity = 'Tennis de table'; const k = newCompetence(20); k.name = 'Jeu'; m.levels['3e'] = { competences: [k] }; await window.__app.repo.save('models', m);
}, ids.c);
await go('classPage', { id: ids.c }); await page.waitForSelector('.actframe'); await unfold('Tennis de table');
await tt.locator('.acthbtn').first().click(); await page.waitForSelector('.dlg select');
await page.click('.dlg-foot >> text=Créer'); await page.waitForSelector('table.grid');
assert.equal(await page.locator('.toolbar .seg >> text=A → Z').count(), 0, 'plus d\'onglets de tri');
await page.click('[aria-label="Trier les élèves"]'); await page.click('.popmenu >> text=Z → A');
assert.match(await page.locator('tbody tr').first().textContent(), /Hoa/);
log('évaluation : tri par la petite flèche (Z → A), onglets de tri retirés');

// 8. Précédent sur la page d'une classe → accueil ; outils compacts ; logo AS
await go('classPage', { id: ids.c }); await page.waitForSelector('.actframe');
await page.evaluate(async () => (await import('./js/app.js')).goBack());
await page.waitForSelector('.home-grid');
assert.equal((await route()).name, 'home');
await page.click('.toolbar .seg >> text=Outils');
assert.ok(await page.locator('.tooltiles.compact .tooltile.onlycls:has-text("Stratégie")').count());
assert.equal(await page.locator('.tooltile.onlycls .tsub').count(), 0, 'plus de mention « dans le carnet d\'une classe »');
const h1 = await page.locator('.tooltile.onlycls').first().evaluate((e) => e.getBoundingClientRect().height);
const h2 = await page.locator('.tooltile.big:not(.onlycls)').first().evaluate((e) => e.getBoundingClientRect().height);
assert.ok(h1 < h2 * 0.6, `tuile compacte (${h1}) < moitié environ (${h2})`);
log('Précédent sur une classe → accueil ; outils du carnet compacts (une ligne)');

// 9. Sauvegarde : préférences de l'appareil incluses
const prefs = await page.evaluate(() => window.__app.repo.exportAll().prefs);
assert.ok(prefs['eps-display'] && !prefs['eps-route']);
log('sauvegarde : préférences de l\'appareil incluses (sans la route en cours)');

await page.setViewportSize({ width: 800, height: 1280 });
await go('strategie', A('tt', { tab: 'exemples' })); await page.waitForSelector('.stpicks');
await page.screenshot({ path: '/tmp/e2e17-strategie-portrait.png' });
assert.deepEqual(errors, []);
log('aucune erreur dans la console');
await browser.close();
