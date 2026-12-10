// Test 2.0 dans Chromium : base commune des outils.
// Onglets sous le bandeau et Retour (onglet principal d'abord), menu ⋮ identique, réglages + préréglage, genre des élèves
// (fiche classe, Séance du jour, mixité des équipes), tirage repliable, interclasses aux couleurs des tournois, une page par écran.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const URL = process.argv[2] || 'http://127.0.0.1:8765/index.html';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true, locale: 'fr-FR' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => { errors.push('pageerror: ' + e.message); console.log('PAGEERR', e.message); });
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
let n = 0; const log = (m) => console.log(`✓ ${String(++n).padStart(2, '0')} ${m}`);
await page.addInitScript(() => { try { localStorage.setItem('eps-skip-tour', '1'); localStorage.setItem('eps-skip-welcome', '1'); localStorage.setItem('eps-display', JSON.stringify({ motion: 'reduced' })); } catch {} });
await page.goto(URL); await page.waitForSelector('.toolbar .seg, .empty h2');
const go = (name, p = {}) => page.evaluate(async ([name, p]) => (await import('./js/app.js')).go(name, p), [name, p]);
const route = () => page.evaluate(() => ({ ...window.__app.route }));

const ids = await page.evaluate(async () => {
  const { newActivity } = await import('./js/logic/activities.js');
  const r = window.__app.repo; const uid = () => Math.random().toString(36).slice(2, 10);
  const names = ['Ali', 'Bea', 'Cam', 'Dan', 'Eli', 'Fay', 'Gus', 'Hoa'];
  const c = { id: uid(), name: '4e B', level: '4e', color: '#cfe3ff', year: '2026-2027', students: names.map((f) => ({ id: uid(), first: f, initial: '', active: true })), createdAt: Date.now() };
  const du = newActivity('Duathlon', ['evaluation', 'vma', 'chrono'], Date.now());
  const hb = newActivity('Handball', ['evaluation', 'equipes', 'tournoi'], Date.now() - 1000);
  c.activities = [du, hb]; await r.save('classes', c);
  return { c: c.id, du: du.id, hb: hb.id, s: c.students.map((s) => s.id) };
});

// 1. Onglets sous le bandeau, mémorisés ; Retour : onglet principal, puis écran précédent
await go('classPage', { id: ids.c }); await page.waitForSelector('.actframe');
await page.click('.actframe:has-text("Duathlon") .tooltile:has-text("Test VMA")'); await page.waitForSelector('.vmlayout');
assert.equal(await page.locator('.topbar .seg').count(), 0, 'plus d\'onglets dans le bandeau');
await page.click('.toolbar .seg >> text=Allures'); await page.waitForSelector('.vmtab');
assert.equal((await route()).tab, 'allures');
await page.click('[aria-label="Retour"]'); await page.waitForSelector('.vmlayout');
assert.equal((await route()).name, 'vma', 'Retour depuis Allures : onglet Test');
await page.click('[aria-label="Retour"]'); await page.waitForFunction(() => window.__app.route.name === 'vma' && window.__app.route.tab === 'seances');
await page.click('[aria-label="Retour"]'); await page.waitForSelector('[aria-label="Options de la classe"]');
log('onglets sous le bandeau ; Retour : Allures → Test → 🏠 Accueil du Test VMA → classe (2.8)');
await page.click('.toolbar .seg >> text=Oublis');
await page.goBack(); await page.waitForSelector('.hub'); // bouton Précédent de la tablette : onglet ouvert → Carnet de bord
assert.equal((await route()).tab, 'hub'); // 2.3
await page.goBack(); await page.waitForSelector('.home-grid'); // puis l'accueil
assert.equal((await route()).name, 'home');
await go('home', { tab: 'tools' }); await page.waitForSelector('h3.toolsec');
await page.goBack(); await page.waitForSelector('.clscard');
log('Précédent de la tablette : onglet secondaire → onglet principal (classe, accueil)');

// 2. Menu ⋮ : mêmes entrées dans le même ordre
const menuOf = async (r) => { await go(r.name, r); await page.waitForSelector('.topbar [aria-label="Options"]'); await page.click('.topbar [aria-label="Options"]'); const t = await page.locator('.popmenu button').allTextContents(); await page.keyboard.press('Escape'); await page.mouse.click(5, 790); return t; };
const A = (act, more = {}) => ({ from: 'classPage', classId: ids.c, scope: 'act', actId: ids[act], ...more });
const rot = await menuOf({ name: 'rotation', ...A('hb') });
await go('kabaddi', { from: 'home', scope: 'free' }); await page.click('.newtile'); await page.waitForSelector('.kbattack'); // 2.4 : une partie ouverte
const kab = await menuOf({ ...(await route()) });
for (const m of [rot, kab]) {
  const i = (l) => m.indexOf(l);
  assert.ok(i('Réglages…') >= 0 && i('Enregistrer comme préréglage') === i('Réglages…') + 1 && i('Aide') === m.length - 1, m.join(' | '));
}
log('menu ⋮ : … · Réglages… · Enregistrer comme préréglage · … · Aide (même ordre partout)');

// 3. Réglages d'un outil : même fenêtre, case « Enregistrer aussi comme préréglage »
await go('rotation', A('hb')); await page.waitForSelector('.bxdial');
assert.equal(await page.locator('.rarrows .rhead').count(), 4);
await page.click('.topbar [aria-label="Options"]'); await page.click('.popmenu >> text=Réglages…');
await page.click('.dlg [aria-label="Temps : plus"]');
await page.click('.dlg .checkrow input');
await page.click('.dlg-foot >> text=Enregistrer');
await page.waitForFunction(() => window.__app.repo.getMeta('toolPresets')?.rotation?.durationMin === 7);
await page.waitForFunction(() => /7 min/.test(document.querySelector('.topbar .crumbs').textContent)); // 2.3 : fil d'Ariane + reste du sous-titre
log('réglages de l\'outil + « enregistrer aussi comme préréglage » (rotation : 7 min)');
await go('settings', { tab: 'presets' }); await page.waitForSelector('.pracc');
const tools = await page.locator('.prhead b').allTextContents();
for (const t of ['Chronomètre', 'Équipes et groupes', 'Tournoi', 'Interclasses', 'Tables', 'Rings', 'Rotation d\'ateliers']) assert.ok(tools.includes(t), `préréglage ${t}`);
assert.match(await page.textContent('.pracc:has-text("Rotation") .prtag'), /Personnalisé/);
log('préréglages : chronomètre, équipes, interclasses, tables et rings en plus');

// 4. Genre : pastille dans la fiche classe (non renseigné par défaut), tri Séance du jour, mixité des équipes
await go('classEdit', { id: ids.c, from: 'classPage' }); await page.waitForSelector('.gbtn');
assert.equal((await page.locator('.gbtn').allTextContents()).join(''), '––––––––');
for (let i = 0; i < 8; i++) { await page.locator('.gbtn').nth(i).click(); if (i % 2) await page.locator('.gbtn').nth(i).click(); } // G, F, G, F…
await page.waitForFunction((id) => window.__app.repo.get('classes', id).students.filter((s) => s.gender === 'F').length === 4, ids.c);
log('fiche classe : genre facultatif (– / G / F / A), un toucher pour changer');
await go('classPage', { id: ids.c, tab: 'today' }); await page.waitForSelector('.tdgrid');
await page.click('.tdlist .seg >> text=Par genre');
const order = await page.locator('.tdst b').allTextContents();
assert.deepEqual(order.slice(0, 4).sort(), ['Bea', 'Dan', 'Fay', 'Hoa'], 'les filles d\'abord');
log('Séance du jour : tri par genre');
assert.equal(await page.locator('.tdb-name').count(), 0);
await page.click('.tdb-draw .iconbtn'); await page.waitForSelector('.tdb-name'); // 2.7.1 : tirage dans la barre du bas
log('tirage au sort : dans la barre du bas, le prénom s’affiche à côté du bouton');

await go('equipes', A('hb')); await page.click('.newtile:has-text("Nouveau groupement")'); await page.click('.dlg-foot >> text=Créer'); await page.waitForSelector('.tgrid');
await page.click('.topbar [aria-label="Options"]'); await page.click('.popmenu >> text=Générer les équipes…');
await page.fill('.dlg input[type=number] >> nth=0', '2');
await page.click('.dlg .seg >> text=Mixité équilibrée');
await page.click('.dlg-foot >> text=Générer');
const mix = await page.evaluate((ids) => { const c = window.__app.repo.get('classes', ids.c); const set = c.activities.find((a) => a.id === ids.hb).equipes.sets[0];
  return set.teams.filter((t) => t.kind === 'team').map((t) => t.members.filter((s) => c.students.find((x) => x.id === s).gender === 'F').length); }, ids);
assert.deepEqual(mix, [2, 2]);
log('équipes : « mixité équilibrée » → 2 filles dans chaque équipe');

// 5. Interclasses : cartes aux couleurs des deux tournois, sponsor d'un toucher
await go('interclasses', {}); await page.click('.newtile:has-text("Nouvel interclasse")'); await page.click('.dlg-foot >> text=Créer');
await page.waitForSelector('.tn-body'); await page.click('.toolbar .seg >> text=Classements'); await page.waitForSelector('.ictour.side-A');
const bg = await page.$eval('.ictour.side-A > header', (e) => getComputedStyle(e).backgroundColor);
assert.notEqual(bg, 'rgba(0, 0, 0, 0)');
await page.click('.ictour.side-A .icsponsor >> nth=0');
await page.waitForSelector('.ictour.side-A .icsponsor.on');
log('interclasses : bandeaux orange / violet, bonus sponsor d\'un toucher');

// 6. Une seule page : aucun écran ne défile en entier (paysage et portrait)
for (const [w, hh] of [[1280, 800], [800, 1280]]) {
  await page.setViewportSize({ width: w, height: hh });
  for (const r of [{ name: 'tournoi', ...A('hb') }, { name: 'vma', ...A('du') }, { name: 'rotation', ...A('hb') }, { name: 'classPage', id: ids.c, tab: 'today' }, { name: 'chrono', from: 'home', scope: 'free' }]) {
    await go(r.name, r); await page.waitForTimeout(150);
    const over = await page.evaluate(() => document.scrollingElement.scrollHeight - innerHeight);
    assert.ok(over <= 1, `${r.name} ${w}×${hh} dépasse de ${over}px`);
  }
}
log('une seule page par écran, en paysage comme en portrait');

assert.deepEqual(errors, []);
log('aucune erreur dans la console');
await browser.close();
