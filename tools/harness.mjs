// Banc de captures PEPS : données de démonstration, écrans en paysage, portrait ou téléphone, contrôle « une seule page ».
// Serveur d'abord : npm run serve (à la racine du dépôt)
// node tools/harness.mjs <dossier> [paysage|portrait|both|phone] [filtre regex sur le nom des écrans]
// Variables : PW_CHROME=<chemin de Chrome> (sinon le Chromium de Playwright), THEME=dark.
import { createRequire } from 'node:module';
import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const OUT = process.argv[2] || 'shots';
const MODE = process.argv[3] || 'both';
const FILTER = process.argv[4] || '';
fs.mkdirSync(OUT, { recursive: true });
const URL = 'http://127.0.0.1:8765/index.html';
const browser = await chromium.launch(process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {});
const sizes = MODE === 'both' ? [[1280, 800, 'L'], [800, 1280, 'P']] : MODE === 'portrait' ? [[800, 1280, 'P']] : MODE === 'phone' ? [[390, 844, 'T']] : [[1280, 800, 'L']];
const report = [];
for (const [w, hgt, tag] of sizes) {
  const ctx = await browser.newContext({ viewport: { width: w, height: hgt }, hasTouch: true, locale: 'fr-FR' });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  // 2.8 : hasard fixé (tirages, identifiants) : deux séries de captures sont comparables au pixel près
  await page.addInitScript(() => {
    let x = 20261210; Math.random = () => { x = (x + 0x6d2b79f5) | 0; let t = Math.imul(x ^ (x >>> 15), 1 | x); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    let n = 0; if (globalThis.crypto) crypto.randomUUID = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;
  });
  await page.addInitScript((theme) => { localStorage.setItem('eps-skip-tour', '1'); localStorage.setItem('eps-skip-welcome', '1'); localStorage.setItem('eps-display', JSON.stringify({ motion: 'reduced', theme })); }, process.env.THEME || 'light');
  await page.goto(URL); await page.waitForSelector('.toolbar .seg, .empty h2');
  const ids = await page.evaluate(async () => {
    const realNow = Date.now; const t9 = new Date(); t9.setHours(9, 0, 0, 0); Date.now = () => t9.getTime(); // 2.8 : données identiques d'une capture à l'autre
    const { newActivity } = await import('./js/logic/activities.js');
    const T = await import('./js/logic/teams.js'); const TN = await import('./js/logic/tournament.js'); const IC = await import('./js/logic/interclasses.js');
    const r = window.__app.repo; const uid = () => Math.random().toString(36).slice(2, 10);
    const names = ['Ali', 'Bea', 'Cam', 'Dan', 'Eli', 'Fay', 'Gus', 'Hoa', 'Ines', 'Jul', 'Kim', 'Leo', 'Mia', 'Noa', 'Oscar', 'Paz', 'Quentin', 'Rose', 'Sami', 'Tess', 'Ugo', 'Vera', 'Wael', 'Yasmine'];
    const c = { id: uid(), name: '4e A', level: '4e', color: '#cfe3ff', year: '2026-2027', students: names.map((f, i) => ({ id: uid(), first: f, initial: 'B', active: true, gender: i % 2 ? 'F' : 'G' })), createdAt: Date.now() };
    const hb = newActivity('Handball', ['evaluation', 'equipes', 'tournoi', 'chrono', 'arbitre', 'rotation'], Date.now());
    const set = T.newSet({ name: 'Leçon 1', date: '2026-11-20' });
    for (let i = 0; i < 6; i++) { const t = T.addTeam(set); t.members = c.students.slice(i * 4, i * 4 + 4).map((s) => s.id); }
    hb.equipes = { sets: [set] };
    const teams = T.teamsOnly(set).map((t) => ({ id: uid(), name: T.teamLabel(set, t), color: t.color, teamId: t.id, members: t.members }));
    const tn = TN.newTournament({ name: 'Tournoi du jour', date: '2026-11-28', teams: TN.colorNames(teams), scope: 'act', settings: { courts: 2, perTeam: 4, finals: 'final' }, ctx: { classId: c.id, actId: hb.id, setId: set.id }, seed: 11 });
    tn.matches.filter((m) => m.slot === 0).forEach((m) => { m.done = true; m.sa = 5; m.sb = 3; }); const m1 = tn.matches.find((m) => m.slot === 1); m1.sa = 2; m1.sb = 1;
    hb.tournois = [tn];
    const tt = newActivity('Tennis de table', ['evaluation', 'tables', 'md', 'montee'], Date.now() - 2000);
    const MD = await import('./js/logic/md.js');
    const md = MD.newSession({ date: '2026-11-28', units: c.students.slice(0, 22).map((x) => ({ id: x.id, members: [x.id] })), settings: { minutes: 3 } });
    md.courts.forEach((co, i) => { md.res[i] = co.players[i % 2]; }); MD.advance(md); md.res = { 0: md.courts[0].players[1], 2: md.courts[2].players[0] };
    tt.md = { sessions: [md] };
    const bx = newActivity('Boxe française', ['evaluation', 'rings', 'boxefps', 'kabaddi'], Date.now() - 3000);
    const du = newActivity('Duathlon', ['evaluation', 'vma', 'chrono', 'duathlon'], Date.now() - 9000);
    const co = newActivity('Course d\'orientation', ['kivaou'], Date.now() - 9500);
    const mk = newActivity('Jeux athlétiques', ['mariokart'], Date.now() - 9600);
    const SQ = await import('./js/logic/sequence.js');
    hb.sequence = SQ.newSequence(6); const s1 = hb.sequence.seances[0];
    Object.assign(s1, { objectif: 'Conserver le ballon en progressant', situation: 'Match 4 c 4 + 2 jokers' });
    Object.assign(s1.fiche, { but: 'Marquer en ayant fait au moins 3 passes', critere: '3 buts sur 5 possessions', deroule: [{ id: 'a', temps: '5′', quoi: 'Accueil, appel, sécurité', orga: 'Gradins', consignes: '' }, { id: 'b', temps: '10′', quoi: 'Échauffement passes', orga: 'Par 3, 1 ballon', consignes: 'Passe à hauteur de poitrine' }, { id: 'c', temps: '20′', quoi: 'Match 4 c 4 + 2 jokers', orga: '2 terrains', consignes: '3 passes avant de tirer' }] });
    c.profile = { appui: 'Classe dynamique', vigilances: 'Bavardages', suivre: '' };
    c.students[2].plans = ['PAP']; c.students[5].plans = ['PAI', 'PPS'];
    c.activities = [hb, tt, bx, du, co, mk];
    // 3.1 : une séance Kivaou chargée (mass start en départ commun, relais, évaluation), pour vérifier que tout tient sur un écran
    const KV = await import('./js/logic/kivaou.js');
    const K = KV.kivaouOf(co); const ks = KV.todaySession(K, new Date().toISOString().slice(0, 10)); K.currentId = ks.id;
    const sid = c.students.map((x) => x.id); const now = realNow(); const t0 = now - 6 * 60000;
    for (let i = 0; i < 4; i++) { const g = KV.addDuoGroup(K, ks, sid.slice(i * 4, i * 4 + 4), ['m1', 'm2', 'm3', 'm1'][i], 'mass'); g.start = t0; }
    KV.addDuoGroup(K, ks, sid.slice(16, 20), 'rA', 'repart').start = now - 18.5 * 60000;
    const rl = KV.addRelay(K, ks, [{ sid: sid[20], leg: 'sprint' }, { sid: sid[21], leg: 'distance' }, { sid: sid[20], leg: 'orientation' }], 'relais1'); rl.start = now - 10 * 60000; rl.lend[0] = now - 3 * 60000;
    const ev1 = KV.addGroup(K, ks, [sid[22], sid[23]], 'eA1'); ev1.start = now - 11.2 * 60000; ev1.note = 'Partis sans carton';
    KV.addGroup(K, ks, [sid[0]], 'A');
    const bd = newActivity('Badminton', ['evaluation', 'terrains', 'raquettes', 'volant'], Date.now() - 9700); c.activities.push(bd);
    const ct = newActivity('Circuit training', ['evaluation', 'circuit', 'defi'], Date.now() - 9800); c.activities.push(ct);
    // 3.4 : Carte de tirs (hand), Tour du monde (TT), Défis Ultimate 6e — données inventées
    { const TI = await import('./js/logic/tirs.js'); const TM = await import('./js/logic/tour.js');
      const ts = TI.newSession('2026-12-18', 'hand'); for (let i = 0; i < 30; i++) TI.addShot(ts, ((i * 37) % 100) / 100, ((i * 53) % 70) / 100, i % 3 !== 0, c.students[i % 4].id, i % 2); ts.who = c.students[0].id; ts.names = true; ts.teams = ['Rouges', 'Bleus'];
      const tb = TI.newSession('2026-12-11', 'basket'); for (let i = 0; i < 24; i++) TI.addShot(tb, ((i * 41) % 100) / 100, ((i * 29) % 80) / 100, i % 3 !== 0, null, i % 2); hb.tirs = { sessions: [ts, tb] }; hb.tools.push({ type: 'tirs', addedAt: 1, lastUsed: 1 });
      const tm = TM.newSession('2026-12-18', c.students.slice(0, 14).map((x) => x.id), 6); c.students.slice(0, 14).forEach((x, i) => { tm.tours[x.id] = i % 7; }); tt.tour = { sessions: [tm] }; tt.tools.push({ type: 'tour', addedAt: 1, lastUsed: 1 });
      window.__u6 = { tm: tm.id, ts: ts.id, tb: tb.id }; }
    // 3.5 : Acrosport — deux groupes, enchaînement, pénalités (données inventées)
    const acA = newActivity('Acrosport', ['evaluation', 'acro', 'sequence'], Date.now() - 9950); c.activities.push(acA);
    { const AC = await import('./js/logic/acro.js'); const SQ = await import('./js/logic/sequence.js'); const A = AC.acroOf(acA); acA.sequence = SQ.newSequence(6);
      const g1 = AC.newGroup('Groupe 1', c.students.slice(0, 4).map((x) => x.id)); const m = g1.members; g1.theme = 'Le cirque'; g1.music = 'Valse'; g1.duration = '1:50'; g1.checks = { orient: true, liaisons: true };
      [['QH1', m], ['QR2', m], ['TE3', m.slice(0, 3)], ['TATR2', m.slice(1)], ['DH2', m.slice(0, 2)], ['DR3', m.slice(2)], ['Roue', [m[0]]], ['Pirouette', [m[1]]]].forEach(([code, sids]) => { AC.addFigure(g1, code).sids = sids; });
      g1.pen = { chute: 1, tenu: 1 }; g1.figures[4].link = true; g1.figures[3].after = 'Roulade avant'; g1.figures[0].after = 'Montage'; g1.figures[6].jok = [m[2]];
      const g2 = AC.newGroup('Groupe 2', c.students.slice(4, 9).map((x) => x.id)); AC.addFigure(g2, 'DE1').sids = g2.members.slice(0, 2);
      A.groups.push(g1, g2); window.__acro = { g1: g1.id }; }
    tt.strategie = { v: Object.fromEntries(c.students.slice(0, 10).map((x, i) => [x.id, { reg: 1 + (i % 5), place: 1 + ((i + 2) % 5), fort: 1 + ((i + 3) % 5), serv: 3, effet: 1 + ((i * 2) % 5) }])), faible: { [c.students[0].id]: 'serv' } };
    c.today = { date: new Date().toISOString().slice(0, 10), status: { [c.students[0].id]: 'absent' } };
    await r.save('classes', c);
    // 2.9.1 : une évaluation remplie (Handball), pour capturer l'écran Évaluation
    const EV = await import('./js/logic/evaluation.js'); const SC = await import('./js/logic/scoring.js');
    const model = r.list('models').find((m) => m.levels?.['4e']);
    const ev = EV.createEvaluation({ cls: c, model, date: '2026-12-01' }); ev.activityId = hb.id;
    ev.students.slice(0, 14).forEach((s, i) => ev.model.competences.forEach((k, j) => { SC.setScore(ev, s.id, k.id, (k.max * ((i + j) % 4)) / 3); if ((i + j) % 3) SC.validateCell(ev, s.id, k.id, true); }));
    await r.save('evaluations', ev); window.__evId = ev.id;
    const AS = await import('./js/logic/as.js');
    const asc = AS.newASClass();
    const fn = ['Ali', 'Bea', 'Cam', 'Dan', 'Eli', 'Fay', 'Gus', 'Hoa', 'Ines', 'Jul', 'Kim', 'Leo'];
    const cl = ['6A', '5B', '4C', '3D'];
    asc.students = fn.map((f, i) => ({ id: uid(), first: f, initial: 'Z', active: true, classe: cl[i % 4], gender: i % 3 ? 'G' : 'F', main: i % 2 ? 'Sport collectif' : ['Boxe', 'Yoga', 'Tennis de table'][i % 3], sec: i % 2 ? [i % 4 === 1 ? 'Futsal' : 'Handball'] : [], image: i !== 4, certifs: i === 1 ? { arbitre: { futsal: 'District' }, reporter: 'Établissement' } : undefined }));
    asc.students.slice(0, 6).forEach((x, i) => { x.licence = `99000${i}`; if (i % 2) x.jo = `J-1${i}`; }); // 3.6.1 : numéros inventés
    const ap = AS.newAppel(asc, { sport: 'Futsal', cat: 'all' }); AS.applyAppel(asc, ap);
    asc.asTeams = [{ ...AS.newTeam('Futsal', 'M'), date: '2026-12-02', lieu: 'Gymnase Jean-Jaurès', rdv: '12 h 30 au collège', members: asc.students.slice(0, 5).map((x, i) => ({ sid: x.id, roles: i ? [] : ['cap'] })) }];
    await r.save('classes', asc); window.__asId = asc.id;
    const made = IC.newInterclasses({ name: 'Interclasse Ultimate 4e', date: '2026-11-28', sport: 'ultimate', level: '4e', classes: ['4A', '4B', '4C', '4D', '4E'], shared: true, settings: { halfMin: 6, board: 'table' } });
    made.t.matches[0].done = true; made.t.matches[0].sa = 4; made.t.matches[0].sb = 2;
    const ic = { id: uid(), type: 'interclasses', ...made }; await r.save('freetools', ic);
    const made2 = IC.newInterclasses({ name: 'Interclasse Basket 3e', date: '2026-11-28', sport: 'basket', level: '3e', classes: ['3A', '3B', '3C', '3D'], shared: true, settings: { halfMin: 6, board: 'suivi' } });
    const ic2 = { id: uid(), type: 'interclasses', ...made2 }; await r.save('freetools', ic2);
    const ft = TN.newTournament({ name: 'Tournoi libre', date: '2026-11-28', teams: TN.colorNames([0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => ({ id: uid(), name: '', color: ['rouge', 'bleu-clair', 'jaune', 'vert', 'orange', 'violet', 'rose', 'noir', 'bleu-fonce'][i], pool: i < 5 ? 'A' : 'B' }))), pools: [{ id: 'A', name: 'Filles' }, { id: 'B', name: 'Garçons' }], settings: { courts: 3, finals: 'cross', board: 'table', passes: true }, scope: 'free', seed: 4 });
    ft.matches.filter((m) => m.slot === 0).forEach((m) => { m.done = true; m.sa = 2; m.sb = 1; });
    await r.save('freetools', { id: uid(), type: 'tournoi', t: ft });
    Date.now = realNow;
    return { ev: window.__evId, as: window.__asId, bd: bd.id, ct: ct.id, ...window.__u6, acA: acA.id, ...window.__acro, c: c.id, hb: hb.id, tt: tt.id, bx: bx.id, du: du.id, co: co.id, mk: mk.id, tn: tn.id, md: md.id, ic: ic.id, ic2: ic2.id, ict: made.t.id, ic2t: made2.t.id, ft: ft.id };
  });
  const A = (act, more = {}) => ({ from: 'classPage', classId: ids.c, scope: 'act', actId: ids[act], ...more });
  const routes = [
    ['home', {}], ['home-outils', {}, async () => page.click('.seg button:has-text("Outils")')],
    ['classe', ['classPage', { id: ids.c }]], ['classe-today', ['classPage', { id: ids.c, tab: 'today' }]], ['classe-today-cours', ['classPage', { id: ids.c, tab: 'today' }], async () => { await page.click('.tdroll >> text=Appel fait'); }], ['classe-results', ['classPage', { id: ids.c, tab: 'results' }]],
    ['classe-forgets', ['classPage', { id: ids.c, tab: 'forgets' }]], ['classe-notes', ['classPage', { id: ids.c, tab: 'notes' }]],
    ['tournoi-liste', ['tournoi', A('hb')]], ['tournoi-jeu', ['tournoi', A('hb', { tid: ids.tn })]], ['tournoi-libre', ['tournoi', { from: 'home', scope: 'free' }]],
    ['md-liste', ['md', A('tt')]], ['md-jeu', ['md', A('tt', { iid: ids.md })]], ['md-correct', ['md', A('tt', { iid: ids.md, tab: 'correct' })]], ['md-new', ['md', { from: 'home', scope: 'free' }], async () => { await page.click('.newtile'); await page.click('.dlg .seg >> text=Par équipe'); }], ['tournoi-libre-jeu', ['tournoi', { from: 'home', scope: 'free', tid: ids.ft }]], ['tournoi-deroule', ['tournoi', A('hb', { tid: ids.tn, tab: 'deroule' })]], ['tournoi-qui', ['tournoi', { from: 'home', scope: 'free', tid: ids.ft, tab: 'qui' }]], ['tournoi-rank', ['tournoi', { from: 'home', scope: 'free', tid: ids.ft, tab: 'rank' }]], ['tournoi-correct', ['tournoi', A('hb', { tid: ids.tn, tab: 'correct' })]], ['tournoi-court', ['tournoi', A('hb', { tid: ids.tn })], async () => { await page.click('.topbar .iconbtn.boxed'); await page.click('.popmenu >> text=Réglages…'); await page.click('.dlg >> text=Un par terrain'); await page.click('.dlg-foot .btn.primary'); }], ['dlg-tournoi-reglages', ['tournoi', A('hb', { tid: ids.tn })], async () => { await page.click('.topbar .iconbtn.boxed'); await page.click('.popmenu >> text=Réglages…'); }], ['dlg-kivaou-reglages', ['kivaou', A('co')], async () => { await page.click('.topbar .iconbtn.boxed'); await page.click('.popmenu >> text=Réglages…'); }], ['tournoi-new-classe', ['tournoi', A('hb')], async () => { await page.click('.newtile'); await page.waitForTimeout(300); await page.click('.tn-src button:has-text("Je choisis")'); await page.waitForTimeout(200); }], ['tournoi-new', ['tournoi', { from: 'home', scope: 'free' }], async () => { await page.click('text=Nouveau tournoi'); await page.click('.tn-setup .field .seg >> text=2'); }],
    ['ic-liste', ['interclasses', {}]], ['ic-event', ['interclasses', { icId: ids.ic }]], ['ic-titres', ['interclasses', { icId: ids.ic, tab: 'titles' }]],
    ['ic-jeu', ['tournoi', { scope: 'ic', icId: ids.ic, tid: ids.ict }]], ['ic-rank', ['tournoi', { scope: 'ic', icId: ids.ic, tid: ids.ict, tab: 'rank' }]], ['ic2-jeu', ['tournoi', { scope: 'ic', icId: ids.ic2, tid: ids.ic2t }]],
    ['equipes', ['equipes', A('hb', { latest: 1 })]], ['equipes-libre', ['equipes', { from: 'home', scope: 'free' }]],
    ['chrono', ['chrono', { from: 'home', scope: 'free' }]], ['chrono-fin', ['chrono', { from: 'home', scope: 'free' }], async () => { await page.click('.empty .btn >> text=Minuteur 5 min'); await page.click('.cpanel .btn >> text=Démarrer'); }], ['tournoi-new-niveau', ['tournoi', { from: 'home', scope: 'free' }], async () => { await page.click('text=Nouveau tournoi'); await page.click('.tn-setup .field .seg >> text=2'); await page.click('.tn-more > summary'); await page.click('.tn-more label:has-text("Tenir compte du niveau")'); }], ['rotation', ['rotation', A('hb')]], ['boxefps', ['boxefps', A('bx')]], ['boxefps-fiche', ['boxefps', A('bx', { tab: 'fiche' })]],
    ['vma', ['vma', A('du')]], ['vma-allures', ['vma', A('du', { tab: 'allures' })]], ['vma-libre', ['vma', { from: 'home', scope: 'free' }]],
    ['circuit', ['circuit', { from: 'home', scope: 'free' }]], ['circuit-exos', ['circuit', { from: 'home', scope: 'free', tab: 'exos' }]],
    ['kabaddi', ['kabaddi', A('bx')]], ['mariokart', ['mariokart', A('mk')]], ['kivaou', ['kivaou', A('co')]], ['kivaou-plein', ['kivaou', A('co')]], ['kivaou-correct', ['kivaou', A('co', { tab: 'correct' })]], ['vma-correct', ['vma', A('du', { tab: 'correct' })]], ['tables-correct', ['tables', A('tt')], async () => { await page.click('button:has-text("Nouvelle séance")'); await page.click('.dlg-foot .btn.primary'); await page.waitForTimeout(200); await page.click('.toolbar .seg >> text=Correction'); await page.waitForTimeout(200); }], ['kivaou-accueil', ['kivaou', A('co', { tab: 'seances' })]], ['montee-accueil', ['montee', A('tt', { tab: 'seances' })]], ['vma-accueil', ['vma', A('du', { tab: 'seances' })]], ['terrains-accueil', ['terrains', A('bd', { tab: 'seances' })]],
    ['tables', ['tables', A('tt')]], ['tables-seance', ['tables', A('tt')], async () => { await page.click('button:has-text("Nouvelle séance")'); await page.click('.dlg-foot .btn.primary'); await page.waitForTimeout(200); const cf = page.locator('.topbar > button:visible:has-text("Classement final")'); if (await cf.count()) await cf.click(); else { await page.locator('.topbar > .iconbtn.boxed').last().click(); await page.click('.popmenu >> text=Classement final'); } }], ['rings', ['rings', A('bx')]], ['montee', ['montee', A('tt')]], ['arbitre', ['arbitre', A('hb')]], ['duathlon', ['duathlon', A('du')]],
    ['sequence', ['sequence', A('hb')]], ['sequence-seances', ['sequence', A('hb', { tab: 'seances' })]], ['notes', ['classPage', { id: ids.c, tab: 'notes' }]], ['actmodel', ['actModel', { act: 'Tennis de table' }], async () => { await page.click('text=Rôles (Certificat de rôle)'); }],
    ['tirs-jeu', ['tirs', A('hb', { iid: ids.ts })]], ['tirs-correct', ['tirs', A('hb', { iid: ids.ts, tab: 'correct' })]], ['tirs-accueil', ['tirs', A('hb')]], ['tirs-basket', ['tirs', A('hb', { iid: ids.tb })]],
    ['tour-jeu', ['tour', A('tt', { iid: ids.tm })]], ['tour-correct', ['tour', A('tt', { iid: ids.tm, tab: 'correct' })]],
    ['acro-accueil', ['acro', A('acA')]], ['acro-ench', ['acro', A('acA', { iid: ids.g1 })]], ['acro-passage', ['acro', A('acA', { iid: ids.g1, tab: 'passage' })]], ['acro-correct', ['acro', A('acA', { iid: ids.g1, tab: 'correct' })]],
    ['dlg-acro-catalogue', ['acro', A('acA', { iid: ids.g1 })], async () => { await page.click('.acaddfig'); await page.waitForTimeout(400); }], ['dlg-acro-regles', ['acro', A('acA')], async () => { await page.click('.topbar .iconbtn.boxed'); await page.click('.popmenu >> text=Réglages…'); await page.click('.acsetrules summary'); }],
    ['acro-sequence', ['sequence', A('acA')], async () => { await page.click('.sqhead:has-text("Règles de création")'); await page.locator('.sec-acro').scrollIntoViewIfNeeded(); }],
    ['terrains', ['terrains', A('bd')]], ['raquettes', ['raquettes', A('bd')]], ['volant', ['volant', A('bd')]], ['defi', ['defi', A('ct')]], ['defi-play', ['defi', A('ct')], async () => { await page.click('button:has-text("Nouveau défi")'); await page.locator('.dfin').first().fill('120'); await page.locator('.dfin').first().blur(); await page.locator('.dfin').nth(1).fill('80'); await page.locator('.dfin').nth(1).blur(); }], ['vma-allures', ['vma', { from: 'home', scope: 'free', tab: 'allures' }]], ['ct-seance', ['circuit', { from: 'home', scope: 'free', tab: 'seance' }]], ['ct-conseils', ['circuit', { from: 'home', scope: 'free', tab: 'conseils' }]], ['ct-circuits', ['circuit', { from: 'home', scope: 'free', tab: 'circuits' }]], ['ct-coach', ['circuit', A('ct', { tab: 'seance' })], async () => { await page.click('text=À remplir'); await page.locator('.ctfill select').first().selectOption({ index: 1 }); await page.click('button:has-text("Vérifier")'); }], ['ct-chrono-circ', ['circuit', A('ct')], async () => { await page.locator('.ctpicker').selectOption({ index: 1 }); }],
    ['as-appel', ['classPage', { id: ids.as, tab: 'appel' }]], ['dlg-as-inscrit', ['classPage', { id: ids.as, tab: 'inscrits' }], async () => { await page.click('button:has-text("Ajouter un élève")'); }], ['dlg-as-appel', ['classPage', { id: ids.as, tab: 'appel' }], async () => { await page.click('.asappelbar .btn'); }], ['as-inscrits', ['classPage', { id: ids.as, tab: 'inscrits' }]], ['as-compet', ['classPage', { id: ids.as, tab: 'competitions' }]], ['as-hub', ['classPage', { id: ids.as, tab: 'hub' }]],
    ['strategie', ['strategie', A('tt')]], ['strat-ex', ['strategie', A('tt', { tab: 'exemples' })]], ['strat-fiche', ['strategie', A('tt', { tab: 'fiche' })]], ['strat-donnees', ['strategie', A('tt', { tab: 'donnees' })], async () => { await page.locator('.stselect').first().selectOption({ index: 2 }); await page.locator('.stplus').first().click(); }], ['classedit', ['classEdit', { id: ids.c, from: 'classPage' }]], ['reglages-modeles', ['settings', { tab: 'models' }]], ['as-team', ['classPage', { id: ids.as, tab: 'competitions' }], async () => { await page.click('button:has-text("Nouvelle équipe")'); for (const n of [0, 1, 2]) await page.locator('.aspoolbtn').first().click(); }], ['quiz', ['circuit', { from: 'home', scope: 'free', tab: 'conseils' }], async () => { await page.click('button:has-text("Vote de la classe")'); await page.click('.ctqcount.v .ctqbig'); await page.click('.dlg-foot >> text=Réponse'); }],
    ['evaluation', ['eval', { id: ids.ev }]], ['evaluation-saisie', ['eval', { id: ids.ev }], async () => { await page.locator('table.grid tbody tr').nth(2).locator('td.cell').nth(1).click(); }],
    ['dlg-pronote', ['settings', { tab: 'classes' }], async () => { await page.click('button:has-text("Importer une classe de Pronote")'); await page.waitForTimeout(300); }],
    ['reglages', ['settings', {}]], ['reglages-presets', ['settings', { tab: 'presets' }]], ['reglages-general', ['settings', { tab: 'general' }]], ['reglages-classes', ['settings', { tab: 'classes' }]],
  ];
  // 3.6 : revue de toutes les fenêtres Réglages (⋮ › Réglages…), « dlg-set-<écran> »
  for (const n of ['tournoi-jeu', 'ic-jeu', 'md-jeu', 'chrono', 'rotation', 'boxefps', 'vma', 'circuit', 'kabaddi', 'mariokart', 'kivaou', 'tables-seance', 'rings', 'montee', 'arbitre', 'duathlon', 'tirs-jeu', 'tour-jeu', 'acro-accueil', 'terrains', 'raquettes', 'volant', 'defi', 'strategie', 'equipes']) {
    const r = routes.find((x) => x[0] === n);
    if (r) routes.push([`dlg-set-${n}`, r[1], async () => { if (r[2]) await r[2](); await page.click('.topbar .iconbtn.boxed'); await page.click('.popmenu >> text=Réglages…', { timeout: 1500 }); }]);
  }
  for (const [name, target, act] of routes) {
    if (FILTER && !FILTER.split('|').some((f) => name.includes(f))) continue;
    try {
      if (Array.isArray(target)) await page.evaluate(async ([n, p]) => (await import('./js/app.js')).go(n, p), target);
      else await page.evaluate(async () => (await import('./js/app.js')).go('home', {}));
      if (act) await act();
      await page.waitForTimeout(350);
      if (!['as-team', 'quiz'].includes(name) && !name.startsWith('dlg-')) await page.evaluate(() => document.querySelectorAll('.backdrop').forEach((b) => b.remove()));
      const over = await page.evaluate(() => {
        const se = document.scrollingElement; const main = document.querySelector('#app > *');
        return { page: se.scrollHeight - innerHeight, main: main ? Math.round(main.getBoundingClientRect().bottom - innerHeight) : 0, wide: se.scrollWidth - innerWidth };
      });
      // 2.5 : éléments rognés au bord droit (coupés par un parent, hors zone qui défile)
      over.cut = await page.evaluate(() => {
        const scrolls = (el) => { for (let p = el.parentElement; p; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if ((o === 'auto' || o === 'scroll') && p.scrollWidth > p.clientWidth + 1) return true; } return false; };
        const out = new Set();
        for (const el of document.querySelectorAll('#app *')) {
          const r = el.getBoundingClientRect();
          if (r.width && r.right > innerWidth + 2 && r.left < innerWidth && !scrolls(el)) out.add(`${el.tagName.toLowerCase()}.${[...el.classList].join('.')}`);
        }
        return [...out].slice(0, 4).join(' ');
      });
      const bad = over.page > 1 || over.main > 1 || over.wide > 1 || over.cut;
      if (over.cut) over.wide = `${over.wide}, rogné : ${over.cut}`;
      // 2.7 : charte, un seul bouton principal coloré visible dans les barres
      const prim = await page.evaluate(() => [...document.querySelectorAll('.topbar .btn.primary, .toolbar .btn.primary')].filter((b) => b.offsetParent).map((b) => b.textContent.trim()));
      const fatal = await page.evaluate(() => document.querySelector('.fatal pre')?.textContent?.split('\n').slice(0, 2).join(' | '));
      report.push(`${tag} ${name}${bad ? `  ⚠ dépasse (page ${over.page}px, main ${over.main}px, large ${over.wide}px)` : ''}${fatal ? `  ✖ ${fatal}` : ''}${prim.length > 1 ? `  ◆ ${prim.length} boutons principaux : ${prim.join(' / ')}` : ''}`);
      await page.screenshot({ path: `${OUT}/${tag}-${name}.png` });
    } catch (e) { report.push(`${tag} ${name} ERREUR ${e.message.split('\n')[0]}`); }
  }
  if (errs.length) report.push(`${tag} erreurs console : ${[...new Set(errs)].join(' | ')}`);
  await ctx.close();
}
await browser.close();
console.log(report.join('\n'));
