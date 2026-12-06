// Test 2.3 dans Chromium : fil d'Ariane et couleur de la classe, Précédent (onglet → carnet → accueil), AS Compétitions (visuel + mot),
// Kivaou répartition et séances, Tables / Terrains / Mario Kart « Toutes les séances », Séance du jour « + Outil »,
// réglages en blocs, sauvegarde (copies, envoi à l'autre appareil), test guidé, rendu téléphone, pas d'erreur console.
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
  const c = { id: uid(), name: '4e B', level: '4e', color: '#f4a7b9', year: '2026-2027', students: names.map((f) => ({ id: uid(), first: f, initial: 'K', active: true })), createdAt: Date.now() };
  const co = newActivity('Course d\'orientation', ['kivaou'], Date.now());
  const tt = newActivity('Tennis de table', ['tables'], Date.now() - 1000);
  const bd = newActivity('Badminton', ['terrains'], Date.now() - 2000);
  const ja = newActivity('Jeux athlétiques', ['mariokart'], Date.now() - 3000);
  bd.terrains = { settings: { courts: 3, format: 'simple' }, place: { [c.students[0].id]: 1, [c.students[1].id]: 1 }, date: '2026-11-20' };
  c.activities = [co, tt, bd, ja]; await r.save('classes', c);
  return { c: c.id, co: co.id, tt: tt.id, bd: bd.id, ja: ja.id, s: c.students.map((s) => s.id) };
});
const A = (act, more = {}) => ({ from: 'classPage', classId: ids.c, scope: 'act', actId: ids[act], ...more });

// 1. Bandeau à la couleur de la classe, fil d'Ariane, Précédent
await go('classPage', { id: ids.c }); await page.waitForSelector('.actframe');
assert.ok(await page.locator('.topbar.clsbar').count(), 'bandeau de la classe teinté');
await page.click('.toolbar .seg >> text=Séance du jour'); await page.waitForSelector('.today');
await go('kivaou', A('co')); await page.waitForSelector('.kivaou');
assert.deepEqual(await page.locator('.topbar .crumb').allTextContents(), ['4e B', 'Course d\'orientation']);
assert.match(await page.locator('.topbar.actbar').getAttribute('style'), /--ac: #f4a7b9/);
await page.click('.toolbar .seg >> text=Bilan');
await page.goBack(); await page.waitForFunction(() => window.__app.route.name === 'kivaou' && !window.__app.route.tab);
await page.goBack(); await page.waitForFunction(() => window.__app.route.name === 'classPage' && window.__app.route.tab === 'today');
await page.goBack(); await page.waitForFunction(() => window.__app.route.name === 'classPage' && window.__app.route.tab === 'hub');
await page.goBack(); await page.waitForSelector('.home-grid');
log('bandeau couleur de la classe, fil d\'Ariane ; Précédent : onglet → outil → Séance du jour → Carnet → accueil');
await go('kivaou', A('co')); await page.waitForSelector('.kivaou');
await page.click('.topbar .crumb >> text=4e B'); await page.waitForSelector('.hub');
log('fil d\'Ariane : « 4e B » ouvre le carnet de la classe');

// 2. Kivaou · Répartition : un GO, un STOP par duo, temps de l'équipe = dernier duo
await go('kivaou', A('co')); await page.waitForSelector('.kivaou');
await page.click('.toolbar >> text=Nouveau groupe'); await page.click('.dlg .seg >> text=Répartition');
for (const x of ['Ali', 'Bea', 'Cam', 'Dan']) await page.click(`.kvpick .kvchip >> text=${x}`);
await page.click('.kvrepadd');
for (const x of ['Eli', 'Fay']) await page.click(`.kvpick .kvchip >> text=${x}`);
assert.equal(await page.locator('.kvrepteam').first().locator('.kvrepduo').count(), 2);
await page.click('.dlg-foot button:text-is("Prêt")'); await page.waitForSelector('.kvrep');
assert.equal(await page.locator('.kvrep .kvteam').count(), 2);
assert.equal(await page.locator('.kvrep >> text=GO pour toutes les équipes').count(), 1);
await page.click('.kvrep >> text=GO pour toutes les équipes'); await page.waitForSelector('.kvrep .kvduo.out');
await page.clock.runFor(5 * 60000);
await page.locator('.kvteam').first().locator('.kvduo').first().locator('text=STOP').click();
await page.clock.runFor(2 * 60000);
await page.locator('.kvteam').first().locator('.kvduo').nth(1).locator('text=STOP').click();
await page.waitForSelector('.kvteamtime');
assert.match(await page.textContent('.kvteamtime'), /07:0\d/, 'temps de l\'équipe = dernier duo rentré');
await page.locator('.kvteam').nth(1).locator('text=STOP').click();
await page.waitForFunction(() => !document.querySelector('.kvrep'));
log('Kivaou répartition : équipes, duos, un GO commun, STOP par duo, temps d\'équipe = dernier duo');

// 3. Kivaou · Toutes les séances, reprise d'une séance d'un autre jour
await page.evaluate(async (id) => { const c = window.__app.repo.get('classes', id); c.activities[0].kivaou.sessions.push({ id: 'old1', date: '2026-11-20', groups: [{ id: 'g1', n: 1, sids: [], course: 'A', start: 1, end: 2, found: null, sought: 6 }], createdAt: 1 }); await window.__app.repo.save('classes', c); }, ids.c);
await page.click('.toolbar .seg >> text=Toutes les séances'); await page.waitForSelector('.sescard');
assert.equal(await page.locator('.sescard').count(), 2);
await page.locator('.sescard', { hasText: '1 groupe' }).click(); await page.click('.dlg-foot >> text=Reprendre cette séance');
await page.waitForFunction(() => window.__app.route.name === 'kivaou' && !window.__app.route.tab);
const kv = (await page.evaluate((id) => window.__app.repo.get('classes', id).activities[0].kivaou.currentId, ids.c));
assert.equal(kv, 'old1');
log('Kivaou : onglet « Toutes les séances » (cartes), reprise d\'une ancienne séance');

// 4. Tables : onglet « Toutes les séances » dans la séance
await go('tables', A('tt')); await page.click('.empty >> text=Nouvelle séance'); await page.click('.dlg-foot >> text=Créer la séance'); await page.waitForSelector('.ldgrid, .ldplan');
await page.click('.toolbar .seg >> text=Toutes les séances'); await page.waitForSelector('.sescard.current');
await page.click('.sescard .sesbody'); await page.waitForSelector('.ldgrid, .ldplan');
log('Tables : onglets Séance · Toutes les séances · Tableau général');

// 5. Terrains : la répartition d'un jour précédent est rangée ; reprise
await go('terrains', A('bd')); await page.waitForSelector('.bdroot');
assert.equal(await page.locator('.bdcourt .schip').count(), 0, 'nouvelle séance : placement libre');
await page.click('.toolbar .seg >> text=Toutes les séances'); await page.waitForSelector('.sescard');
await page.click('.sescard'); await page.click('.dlg-foot >> text=Reprendre cette répartition');
await page.waitForSelector('.bdcourt .schip');
assert.equal(await page.locator('.bdcourt .schip').count(), 2);
log('Terrains : séances précédentes rangées par date, reprise d\'une répartition');

// 6. Mario Kart : enregistrer la séance, la retrouver, la rouvrir
await go('mariokart', A('ja')); await page.click('.instnewbtn >> nth=0'); await page.waitForSelector('.mkgrid'); // 2.4 : accueil → Nouvelle course
await page.locator('.mkbig').first().click(); await page.locator('.mkbig').first().click();
await page.click('.topbar [aria-label="Options"]'); await page.click('.popmenu >> text=Enregistrer la séance et repartir à zéro');
await page.waitForSelector('.toast:has-text("Séance enregistrée")');
assert.equal(await page.locator('.mkbig b').first().textContent(), '0');
await page.click('.toolbar .seg >> text=Toutes les séances'); await page.waitForSelector('.sescard');
await page.click('.sescard'); await page.click('.dlg-foot >> text=Rouvrir cette séance'); await page.waitForSelector('.mkgrid');
assert.equal(await page.locator('.mkbig b').first().textContent(), '2');
log('Mario Kart : séance enregistrée, retrouvée dans « Toutes les séances », rouverte');

// 7. Séance du jour › + Outil
await go('classPage', { id: ids.c, tab: 'today' }); await page.waitForSelector('.tdtools');
await page.click('.tdtool.add'); await page.waitForSelector('.dlg .addgrid');
await page.click('.dlg button:has-text("Voir tous les outils")'); await page.click('.dlg .addtile:has-text("Chronomètre")');
await page.waitForSelector('.tdtool:has-text("Chronomètre")');
const c1 = await page.evaluate((id) => JSON.parse(JSON.stringify(window.__app.repo.get('classes', id))), ids.c);
assert.ok(c1.today.tools.some((x) => x.type === 'chrono'));
assert.ok(c1.activities.find((a) => a.id === c1.today.tools[0].actId).tools.some((t) => t.type === 'chrono'), 'ajouté au carnet');
await page.click('.tdtool:has-text("Chronomètre")'); await page.waitForFunction(() => window.__app.route.name === 'chrono');
log('Séance du jour : « + Outil » ajoute un raccourci (et l\'outil au carnet), le raccourci ouvre l\'outil');

// 8. AS · Compétitions
await page.evaluate(async () => { const { openAS } = await import('./js/ui/asView.js'); await openAS(); });
await page.waitForSelector('.astitle');
const asId = await page.evaluate(() => window.__app.route.id);
await page.evaluate(async (id) => { const c = window.__app.repo.get('classes', id); c.students.push({ id: 'x1', first: 'Zoé', initial: 'M', active: true, classe: '4A', main: 'Sport collectif', sec: ['Handball'], cat: 'M' }, { id: 'x2', first: 'Yan', initial: 'P', active: true, classe: '4B', main: 'Sport collectif', sec: ['Handball'], cat: 'M' }); await window.__app.repo.save('classes', c); }, asId);
await page.click('.toolbar .seg >> text=Compétitions'); await page.click('button:has-text("Nouvelle équipe")');
await page.waitForSelector('.aspoolbtn'); await page.click('.aspoolbtn:has-text("Zoé")'); await page.waitForSelector('.astmember:has-text("Zoé")'); await page.click('.aspoolbtn:has-text("Yan")'); await page.waitForSelector('.astmember:has-text("Yan")');
assert.equal(await page.locator('.astmember').count(), 2);
await page.click('.astmember:has-text("Zoé")'); await page.click('.popmenu >> text=Capitaine');
await page.waitForSelector('.astmember .asrole');
await page.click('button:has-text("Mot aux familles")'); await page.fill('.dlg input[type=date]', '2026-12-09'); await page.click('.dlg-foot >> text=Voir le mot');
const txt = await page.inputValue('.astext');
assert.match(txt, /à un match ce mercredi 9 décembre\.\nÉlèves convoqués : Zoé M\., Yan P\.\n/);
await page.click('.dlg >> text=Fermer');
log('AS : équipe en visuel, inscrits en dessous, rôle par appui, mot aux familles avec les élèves convoqués');

// 9. Réglages en blocs, sauvegarde, test guidé
await go('settings', { tab: 'presets' }); await page.waitForSelector('.pracc');
await go('settings', { tab: 'data' }); await page.waitForSelector('.bkdevice');
assert.ok(await page.locator('text=Envoyer à mon autre appareil').count());
await go('settings', { tab: 'general' }); await page.waitForSelector('text=Rechercher une mise à jour'); // 2.4 : la mise à jour reste, le test guidé est retiré
assert.equal(await page.locator('button:has-text("Test guidé de la version")').count(), 0);
log('Réglages : envoi à l\'autre appareil, « Rechercher une mise à jour » (test guidé retiré)');

// 10. Téléphone : pas de débordement horizontal
await page.setViewportSize({ width: 390, height: 844 });
for (const [name, p] of [['home', {}], ['classPage', { id: ids.c }], ['classPage', { id: ids.c, tab: 'today' }], ['kivaou', A('co')]]) {
  await go(name, p); await page.waitForTimeout(150);
  const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(over <= 1, `${name} : ${over}px de trop en largeur`);
}
await page.screenshot({ path: '/tmp/e2e18-phone.png' });
log('téléphone : accueil, classe, Séance du jour, Kivaou sans débordement');

assert.deepEqual(errors, []);
log('aucune erreur dans la console');
await browser.close();
