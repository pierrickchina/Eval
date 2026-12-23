// Test 3.6.2 dans Chromium : retours de l'équipe — toute séance se supprime (en cours comprise) dans tous les outils,
// import Pronote depuis un CSV Macintosh (Excel sur iPad), bande opaque en haut sur iPad. Données inventées.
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
  const { newActivity } = await import('./js/logic/activities.js');
  const r = window.__app.repo; const uid = () => Math.random().toString(36).slice(2, 10);
  const c = { id: uid(), name: '3e Z', level: '3e', color: '#b8d8f2', year: '2026-2027', students: ['Ali', 'Bea', 'Cam', 'Dan', 'Eva', 'Fay', 'Gus', 'Hoa'].map((f, i) => ({ id: uid(), first: f, initial: 'Z', gender: i % 2 ? 'F' : 'G', active: true })), createdAt: Date.now() };
  const sid = c.students.map((s) => s.id);
  const T = await import('./js/logic/teams.js'), TN = await import('./js/logic/tournament.js'), MD = await import('./js/logic/md.js'), KV = await import('./js/logic/kivaou.js');
  const TI = await import('./js/logic/tirs.js'), TM = await import('./js/logic/tour.js'), AC = await import('./js/logic/acro.js');
  const day = (await import('./js/util.js')).todayISO();
  const a = newActivity('Tout', ['montee', 'vma', 'terrains', 'kivaou', 'equipes', 'tournoi', 'md', 'tirs', 'tour', 'acro', 'tables', 'rings', 'defi', 'mariokart', 'kabaddi'], Date.now());
  a.montee = { sheet: 'matchs', sheets: {}, place: { matchs: { [sid[0]]: 4 } } };
  a.terrains = { settings: { courts: 6, format: 'simple' }, place: { [sid[0]]: 1, [sid[1]]: 1 }, date: day, sessions: [] };
  const K = KV.kivaouOf(a), ks = KV.todaySession(K, day); K.currentId = ks.id; KV.addGroup(K, ks, [sid[0]], 'A');
  const set = T.newSet({ name: 'Leçon 1', date: day }); T.addTeam(set); T.addTeam(set); a.equipes = { sets: [set] };
  a.tournois = [TN.newTournament({ name: 'T1', date: day, teams: TN.colorNames([0, 1, 2, 3].map(() => ({ id: uid(), name: '', members: [] }))), scope: 'act', settings: { courts: 1, perTeam: 2 }, ctx: { classId: c.id, actId: a.id } })];
  a.md = { sessions: [MD.newSession({ date: day, units: sid.map((x) => ({ id: x, members: [x] })), settings: { minutes: 3 } })] };
  a.tirs = { sessions: [TI.newSession(day, 'hand')] }; a.tour = { sessions: [TM.newSession(day, sid, 6)] };
  AC.acroOf(a).groups.push(AC.newGroup('Groupe 1', sid.slice(0, 4)));
  c.activities = [a]; await r.save('classes', c);
  return { c: c.id, a: a.id, sid };
});
const A = (extra = {}) => ({ from: 'classPage', classId: ids.c, scope: 'act', actId: ids.a, ...extra });
const cards = () => page.locator('.sescard').count();

// 1. VMA : un résultat (rangé par l'outil) ; tables, rings, défi, Mario Kart, Kabaddi : créés à l'écran
await go('vma', A({ tab: 'correct' })); await page.waitForSelector('.vmcorr, .listpad');
await page.evaluate(async (ids) => { const c = window.__app.repo.get('classes', ids.c); const a = c.activities[0]; const v = { stage: 5, vma: 10.5, dist: 600, date: '2026-12-20' }; if (a.vma?.results) a.vma.results[ids.sid[0]] = v; else a.vma = { results: { [ids.sid[0]]: v } }; await window.__app.repo.save('classes', c); }, ids);
for (const t of ['tables', 'rings']) { await go(t, A()); await page.click('.newtile'); await page.click('.dlg-foot >> text=Créer la séance'); await page.waitForSelector('.ldgrid, .ldplan'); }
for (const t of ['defi', 'mariokart', 'kabaddi']) { await go(t, A()); await page.locator('.newtile').first().click(); await page.waitForTimeout(250); }

// 2. Dans chaque outil : la carte a un menu, « Supprimer » l'enlève, « Annuler » la remet
for (const t of ['montee', 'vma', 'terrains', 'kivaou', 'equipes', 'tournoi', 'md', 'tirs', 'tour', 'acro', 'tables', 'rings', 'defi', 'mariokart', 'kabaddi']) {
  await go(t, A({ tab: 'seances' })); await page.waitForTimeout(150);
  if (!(await cards())) { await page.click('.insttab.home'); await page.waitForTimeout(150); }
  const k = await cards(); assert.ok(k >= 1, `${t} : une carte`);
  assert.equal(await page.locator('.sescard [aria-label="Actions"]').count(), k, `${t} : toutes les cartes ont un menu`);
  await page.locator('.sescard [aria-label="Actions"]').first().click(); await page.click('.popmenu >> text=/^Supprimer/');
  await page.waitForFunction((k) => document.querySelectorAll('.sescard').length === k - 1, k, { timeout: 4000 }).catch(() => assert.fail(`${t} : pas supprimée`));
  await page.locator('.toast >> text=Annuler').last().click();
  await page.waitForFunction((k) => document.querySelectorAll('.sescard').length === k, k, { timeout: 4000 }).catch(() => assert.fail(`${t} : pas remise`));
  await page.evaluate(() => { document.getElementById('toasts').textContent = ''; });
}
const back = await page.evaluate((ids) => { const a = window.__app.repo.get('classes', ids.c).activities[0]; return [a.montee.place.matchs[ids.sid[0]], a.terrains.place[ids.sid[0]], a.kivaou.sessions.some((s) => s.groups.length)]; }, ids);
assert.deepEqual(back, [4, 1, true]);
log('15 outils : chaque séance, en cours comprise, se supprime et « Annuler » la remet telle quelle');

// 3. Import Pronote : la fenêtre montre où cliquer ; CSV Macintosh lu ; que des noms de famille = refusé
const MAC = { é: 0x8E, É: 0x83, è: 0x8F, ï: 0x95 };
const mac = (t) => Buffer.from([...t].map((c) => MAC[c] ?? c.charCodeAt(0)));
const choose = async (buffer) => { await page.click('button:has-text("Importer de Pronote")'); await page.waitForSelector('.prosteps .proicons i.on');
  const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.click('.dlg-foot >> text=Choisir le fichier')]); await fc.setFiles({ name: 'export.csv', mimeType: 'text/csv', buffer }); };
await go('classEdit', { id: ids.c });
await choose(mac('Nom;Sexe\r\nZEDA;F\r\nZORG;M\r\n')); await page.waitForSelector('.toast:has-text("noms de famille")');
assert.equal(await page.evaluate((id) => window.__app.repo.get('classes', id).students.length, ids.c), 8);
await page.waitForFunction(() => !document.querySelector('.backdrop'));
await choose(mac('Nom;Prénom;Sexe\r\nZEDA;Zoé;Féminin\r\nZORG;Loïc;Masculin\r\n')); await page.waitForSelector('.dlg:has-text("Zoé Z")');
await page.click('.dlg-foot >> text=Importer');
await page.waitForFunction((id) => window.__app.repo.get('classes', id).students.length === 10, ids.c);
assert.deepEqual(await page.evaluate((id) => window.__app.repo.get('classes', id).students.slice(8).map((s) => [s.first, s.initial, s.gender]), ids.c), [['Zoé', 'Z', 'F'], ['Loïc', 'Z', 'G']]);
log('Import Pronote : CSV Macintosh lu, noms seuls refusés, aperçu avant import');

// 4. iPad : la bande n'existe pas ailleurs ; une fois activée, elle est ce que WebKit cherche (fixe, opaque, > 10 px, pleine largeur) et rien ne dépasse
assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.iosband')).display), 'none');
const css = (await page.evaluate(() => fetch('css/style.css').then((r) => r.text()))).replace('@supports (-webkit-touch-callout: none)', '@supports (display: block)').replace('@media (display-mode: standalone) {\n    .iosband', '@media all {\n    .iosband');
await page.addStyleTag({ content: css }); await go('home');
for (const text of ['normal', 'xlarge']) {
  await page.evaluate((t) => { document.documentElement.dataset.text = t; }, text);
  const b = await page.evaluate(() => { const e = document.elementFromPoint(innerWidth / 2, 4), s = getComputedStyle(e), q = e.getBoundingClientRect(), app = document.querySelector('#app').getBoundingClientRect(); return { cls: e.className, pos: s.position, bg: s.backgroundColor, w: q.width / innerWidth, h: q.height, top: app.top, bottom: Math.round(app.bottom - innerHeight) }; });
  assert.equal(b.cls, 'iosband'); assert.equal(b.pos, 'fixed'); assert.match(b.bg, /^rgb\(/); assert.ok(b.w > 0.99 && b.h > 11.5, JSON.stringify(b)); assert.ok(b.top >= 11.5 && b.bottom <= 0, JSON.stringify(b));
}
log('iPad : bande opaque sous la barre d\'état, l\'appli commence dessous et tient dans l\'écran');

assert.deepEqual(errors, []); log('aucune erreur dans la console');
await browser.close();
