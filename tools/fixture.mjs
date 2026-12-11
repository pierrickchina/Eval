// 2.9.1 · Fabrique une sauvegarde FICTIVE figée, pour vérifier que les versions suivantes la relisent sans rien perdre.
// Usage : node tools/fixture.mjs <url de l'appli> <fichier de sortie>
// (lancer une fois par version, sur le code de cette version ; le fichier va dans tests/fixtures/)
import fs from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const [BASE = 'http://127.0.0.1:8765/index.html', OUT = 'tests/fixtures/sauvegarde.json'] = process.argv.slice(2);

const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'fr-FR' })).newPage();
await page.addInitScript(() => { try { localStorage.setItem('eps-skip-tour', '1'); localStorage.setItem('eps-skip-welcome', '1'); } catch { /* */ } });
await page.goto(BASE);
await page.waitForFunction(() => window.__app?.repo);
const data = await page.evaluate(async () => {
  const EV = await import('./js/logic/evaluation.js');
  const SC = await import('./js/logic/scoring.js');
  const CL = await import('./js/logic/classes.js');
  const TD = await import('./js/logic/today.js');
  const TM = await import('./js/logic/teams.js');
  const { newActivity } = await import('./js/logic/activities.js');
  const r = window.__app.repo;
  const id = (i) => `fx-${i}`;
  // Élèves fictifs : prénom + initiale seulement
  const names = ['Ali', 'Bea', 'Cam', 'Dan', 'Eli', 'Fay', 'Gus', 'Hoa'];
  const cls = { id: 'fx-classe', name: '5e Test', level: '5e', color: '#cfe3ff', year: '2026-2027', createdAt: 1, students: names.map((f, i) => ({ id: id(i), first: f, initial: 'B', active: i !== 7 })) };
  const act = newActivity('Handball', ['evaluation', 'equipes'], 1000);
  act.equipes = { sets: [] };
  const set = TM.newSet({ name: 'Leçon 1', date: '2026-12-01' });
  const t1 = TM.addTeam(set), t2 = TM.addTeam(set);
  t1.members = [id(0), id(1), id(2)]; t2.members = [id(3), id(4), id(5)];
  act.equipes.sets.push(set);
  cls.activities = [act];
  CL.addForget(cls, id(2), '2026-12-01');
  TD.setToday(cls, id(0), 'absent');
  TD.setToday(cls, id(5), 'inapte');
  await r.save('classes', cls);
  // Une évaluation remplie avec une grille de la bibliothèque (5e)
  const model = r.list('models').find((m) => m.levels?.['5e']);
  const ev = EV.createEvaluation({ cls, model, date: '2026-12-01' });
  ev.activityId = act.id;
  ev.students.forEach((s, i) => ev.model.competences.forEach((c, j) => {
    if (i === 6) return; // une ligne vide
    SC.setScore(ev, s.id, c.id, (c.max * ((i + j) % 4)) / 3, 5);
    if (i % 2) SC.validateCell(ev, s.id, c.id, true, 6);
  }));
  SC.setStatus(ev, id(3), 'absent', 7);
  SC.setNote(ev, id(1), 'Remarque de test', 8);
  await r.save('evaluations', ev);
  await r.flush?.();
  const out = r.exportAll();
  delete out.prefs; // préférences de l'appareil : sans intérêt ici
  return out;
});
fs.writeFileSync(OUT, JSON.stringify(data, null, 1));
console.log(`Sauvegarde fictive écrite : ${OUT} (${data.classes.length} classe(s), ${data.evaluations.length} évaluation(s), ${data.models.length} modèle(s))`);
await browser.close();
