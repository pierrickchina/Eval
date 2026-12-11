// 2.9.1 · Compatibilité : les sauvegardes fictives figées des anciennes versions (tests/fixtures/sauvegarde-X.json,
// fabriquées par tools/fixture.mjs avec le code de chaque version) doivent être relues sans rien perdre.
// À CHAQUE changement de format : ajouter la conversion, puis vérifier ici que toutes les anciennes passent.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MemStore } from '../js/data/db.js';
import { Repo } from '../js/data/repo.js';
import { ensureActivities } from '../js/logic/activities.js';
import { classNotes } from '../js/logic/classes.js';
import { studentTotals } from '../js/logic/scoring.js';

const dir = new URL('./fixtures/', import.meta.url);
const files = fs.readdirSync(dir).filter((f) => /^sauvegarde-.+\.json$/.test(f));

test('au moins deux anciennes sauvegardes figées sont testées', () => assert.ok(files.length >= 2, files.join(', ')));

for (const f of files) {
  test(`${f} : relue sans perte, notes calculables`, async () => {
    const old = JSON.parse(fs.readFileSync(new URL(f, dir), 'utf8'));
    const repo = new Repo(new MemStore());
    await repo.init();
    await repo.importAll(old, { mode: 'replace' });
    // les réparations faites au démarrage de l'appli ne doivent rien retirer
    const r = ensureActivities(repo.list('classes'), repo.list('evaluations'));
    for (const c of r.classes) await repo.save('classes', c);
    for (const e of r.evals) await repo.save('evaluations', e);

    const cls = repo.get('classes', 'fx-classe');
    const oldCls = old.classes.find((c) => c.id === 'fx-classe');
    assert.equal(cls.students.length, oldCls.students.length, 'élèves');
    assert.deepEqual(cls.forgets, oldCls.forgets, 'oublis');
    assert.equal(JSON.stringify(cls.today), JSON.stringify(oldCls.today), 'appel du jour');
    assert.deepEqual(cls.activities[0].equipes.sets[0].teams.map((t) => t.members), oldCls.activities[0].equipes.sets[0].teams.map((t) => t.members), 'équipes');
    assert.ok(!cls.students.some((s) => /\s/.test(s.initial || '')), 'prénom + initiale seulement');

    const ev = repo.list('evaluations')[0];
    const oldEv = old.evaluations[0];
    assert.deepEqual(ev.results, oldEv.results, 'résultats de l\'évaluation');
    assert.deepEqual(ev.status, oldEv.status, 'statuts (absent…)');
    assert.ok(cls.activities.some((a) => a.id === ev.activityId), 'évaluation rangée dans une activité de la classe');
    for (const s of ev.students) {
      const t = studentTotals(ev, s.id);
      if (t.filled) assert.ok(Number.isFinite(t.final ?? t.points), `note calculable pour ${s.first}`);
    }
    const notes = classNotes(repo.list('evaluations'), cls);
    assert.ok(notes.rows.length >= 7, 'tableau des notes de la classe');
    assert.equal(repo.list('models').length, old.models.length, 'modèles');
  });
}
