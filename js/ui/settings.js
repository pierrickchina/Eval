// Réglages : modèles, classes, général (trimestres, notation, auto-évaluation, affichage, application), sauvegarde (+ Drive).
import { displayPanel, demoPanel, importModelButton, shareModel } from './foundations.js';
import { app, registerView, go, render, syncChip, updateSyncChips  } from '../app.js';
import { h, btn, icon, iconBtn, openDialog, popMenu, toast, confirmDialog, pickFile } from './dom.js';
import { collator, uid, clone, now, nextSchoolYear } from '../util.js';
import { SCHOOL_LEVELS, defaultLevels, newClass, newStudent } from '../data/schema.js';
import { installLibrary, originalOf } from '../data/library.js';
import { toolPresets, savePreset, resetPreset, PRESETS, presetOrDefault } from './presets.js';
import { toolScreen, inlineEditor } from './kit.js';
import { TOOLS } from '../logic/activities.js';
import { shareBackup, downloadBackup, backupText, changesSinceBackup, makeSafetyCopy, safetyList, restoreSafetyCopy, sendToOtherDevice, deviceName, newestLocal } from './backup.js';
import { guidedTestDialog } from './guidedTest.js';
import { DEFAULT_CODE } from './selfEval.js';
import { getTrimesters, defaultTrimesters } from '../logic/classes.js';
import { schoolYear } from '../util.js';
import { validateModel } from '../logic/model.js';
import { parsePronote, readTextFile } from '../import/pronote.js';
import { allActModels, actKey } from '../logic/actmodels.js';
import { newActModelDialog, deleteActModel } from './actModelView.js';

const TABS = [['models', 'Modèles'], ['classes', 'Classes'], ['presets', 'Préréglages équipe EPS'], ['general', 'Général'], ['data', 'Sauvegarde']];

registerView('settings', (r) => {
  const tab = TABS.some(([k]) => k === r.tab) ? r.tab : 'models';
  const body = tab === 'models' ? modelsTab() : tab === 'classes' ? classesTab() : tab === 'presets' ? presetsTab() : dataTab(tab);
  return toolScreen(r, { title: 'Réglages', tabs: TABS, bar: syncChip(), fallback: () => go('home'),
    body: h('div', { class: `settings scroll ${tab === 'general' || tab === 'data' ? 'cols' : ''}`, 'data-keep': 'settings-' + tab }, body) });
});

async function softDelete(store, rec, label) {
  await app.repo.remove(store, rec.id);
  render();
  toast(`${label} supprimé(e).`, { action: 'Annuler', ms: 9000, onAction: async () => { await app.repo.restore(store, rec.id); render(); } });
}

// ---------- Préréglages de l'équipe EPS (un par outil, pour toutes les activités) ----------
// 2.0 : chaque outil déclare son préréglage (presets.js) ; on le modifie ici avec le même éditeur que dans l'outil.

const PRESET_ORDER = ['chrono', 'equipes', 'tournoi', 'interclasses', 'rotation', 'circuit', 'defi', 'terrains', 'tables', 'rings', 'kivaou', 'mariokart', 'kabaddi', 'boxefps'];
const P_OPEN = new Set();
function presetsTab() {
  const all = toolPresets();
  const tools = [...PRESET_ORDER.filter((t) => PRESETS[t]), ...Object.keys(PRESETS).filter((t) => !PRESET_ORDER.includes(t))];
  return [
    h('p', { class: 'muted small', style: { margin: '0 0 10px' } }, 'Les réglages de départ de chaque outil, pour toute l\'équipe EPS et toutes les activités. Ils partent dans la sauvegarde et la synchronisation. Dans un outil : ⋮ › « Enregistrer comme préréglage », ou la case de la fenêtre Réglages.'),
    ...tools.map((tool) => {
      const P = PRESETS[tool], T = TOOLS[tool] || { label: tool, icon: 'gear' };
      const custom = !!all[tool];
      const cur = presetOrDefault(tool);
      const open = P_OPEN.has(tool);
      return h('section', { class: `panel pracc ${open ? 'open' : ''}` },
        h('button', { type: 'button', class: 'prhead', 'aria-expanded': String(open), onClick: () => { open ? P_OPEN.delete(tool) : P_OPEN.add(tool); render(); } },
          icon(T.icon, 26), h('div', { class: 'grow' }, h('b', null, T.label), h('div', { class: 'muted small' }, P.summary(cur))),
          h('span', { class: `prtag ${custom ? 'on' : ''}` }, custom ? 'Personnalisé' : 'D\'origine'), icon(open ? 'up' : 'down', 20)),
        open ? h('div', { class: 'prbody' },
          inlineEditor(cur, P.edit, async (v) => { await savePreset(null, tool, v); render(); }),
          h('div', { class: 'row', style: { justifyContent: 'flex-end', marginTop: '8px' } },
            btn('Restaurer', { icon: 'reset', disabled: !custom, onClick: async () => { const snap = all[tool]; await resetPreset(tool); render(); toast(`${T.label} : réglages d'origine.`, { action: 'Annuler', ms: 8000, onAction: async () => { await savePreset(null, tool, snap); render(); } }); } }))) : null);
    }),
  ];
}

// ---------- Modèles ----------

const libOpts = () => ({ uid, defaultLevels, step: (app.repo.getMeta('settings', {}) || {}).step || 0.5 });
function resetLibraryModel(m) {
  confirmDialog(`Les corrections apportées au modèle « ${m.activity} » seront remplacées par la grille du Projet EPS. Les évaluations déjà créées ne changent pas.`, 'Remettre l\'origine', { danger: false }).then(async (ok) => {
    if (!ok) return; const o = originalOf(m, libOpts()); if (!o) return; await app.repo.save('models', o); toast('Version d\'origine remise.'); render();
  });
}
function libraryDialog() {
  const missing = () => { const have = new Set(app.repo.list('models').filter((m) => m.library).map((m) => m.activity)); return ['Mario Kart', 'Duathlon', 'Circuit training', 'Acrosport', 'Danse', 'Gymnastique', 'Basket', 'Ultimate', 'Tennis de table', 'Boxe française', 'Lutte', 'Vélo'].filter((a) => !have.has(a)); };
  const miss = missing();
  openDialog({ title: 'Bibliothèque Projet EPS', body: h('div', { class: 'dlg-body' },
    h('p', null, 'Les grilles du Projet EPS du collège sont livrées avec PEPS : Mario Kart 5e, Duathlon 4e et 3e, Circuit training 3e, Acrosport 5e, Danse 5e et 4e, Gymnastique 6e, Basket 5e et 3e, Ultimate 6e et 4e, Tennis de table 6e à 3e, Boxe française 3e, Lutte 6e, Vélo 5e.'),
    h('p', { class: 'muted small' }, 'Vous pouvez les corriger librement (Modifier) ; le menu ⋮ d\'un modèle permet de remettre sa version d\'origine. En 6e, les barèmes proposés sont indicatifs : l\'évaluation se fait surtout par niveaux de maîtrise.'),
    h('p', null, miss.length ? `Modèles absents (supprimés) : ${miss.join(', ')}.` : 'Tous les modèles de la bibliothèque sont présents.')),
    actions: [{ label: 'Fermer' }, miss.length ? { label: 'Rajouter les modèles absents', primary: true, onClick: async () => { const n = await installLibrary(app.repo, { ...libOpts(), force: true }); toast(`${n} modèle(s) rajouté(s).`); render(); } } : null].filter(Boolean) });
}

function modelsTab() {
  // 2.1 : un modèle = une activité (onglets par niveau). Les grilles d'évaluation sont rangées dans leur activité.
  const evModels = app.repo.list('models').filter((m) => !m.deleted);
  const acts = new Map();
  for (const m of evModels) { const k = actKey(m.activity); if (!acts.has(k)) acts.set(k, { name: (m.activity || 'Activité').trim(), evals: [], model: null }); acts.get(k).evals.push(m); }
  for (const m of Object.values(allActModels(app.repo))) { const k = actKey(m.name); if (!acts.has(k)) acts.set(k, { name: m.name, evals: [], model: m }); else acts.get(k).model = m; }
  const list = [...acts.values()].sort((a, b) => collator.compare(a.name, b.name));
  const evalMenu = (m) => [
    { label: `Modifier la grille « ${m.name} »`, onClick: () => go('modelEdit', { id: m.id }) },
    { label: 'Partager cette grille (fichier sans données d\'élèves)', onClick: () => shareModel(m) },
    m.library ? { label: 'Remettre la version d\'origine', onClick: () => resetLibraryModel(m) } : null,
    { label: 'Dupliquer la grille', onClick: async () => { const c = clone(m); c.id = uid(); c.name += ' (copie)'; for (const lv of Object.values(c.levels)) for (const comp of lv.competences) comp.id = uid(); delete c.deleted; delete c.library; delete c.libraryVersion; c.createdAt = now(); await app.repo.save('models', c); render(); } },
    { label: `Supprimer la grille « ${m.name} »`, danger: true, onClick: () => softDelete('models', m, `Modèle « ${m.name} »`) },
  ].filter(Boolean);
  return [
    h('div', { class: 'row wrap', style: { marginBottom: '12px' } },
      btn('Nouvelle activité', { icon: 'plus', cls: 'primary', onClick: () => newActModelDialog() }),
      h('span', { class: 'muted small grow' }, 'Un modèle = une activité, avec un onglet par niveau : évaluations, rôles, équipes, sécurité, FPS. Les grilles se créent ou s\'importent dans chaque modèle.'),
      (() => { const more = iconBtn('more', 'Autres actions', () => popMenu(more, [
        { label: 'Remettre une grille du Projet EPS (bibliothèque)…', onClick: () => libraryDialog() },
        { label: 'Importer une grille partagée (fichier)…', onClick: () => { const [inp] = importModelButton(() => { inp.remove(); render(); }); document.body.append(inp); inp.click(); } }]), 'sm'); return more; })()),
    list.length ? h('div', { class: 'panel' }, list.map((a) => {
      const levels = SCHOOL_LEVELS.filter((l) => a.evals.some((m) => m.levels?.[l]) || a.model?.levels?.[l]);
      const bad = a.evals.some((m) => !validateModel(m).ok);
      const open = () => go('actModel', { act: a.name });
      const more = iconBtn('more', 'Actions', () => popMenu(more, [{ label: 'Ouvrir le modèle', onClick: open }, ...a.evals.flatMap(evalMenu),
        a.model ? { label: 'Supprimer les réglages de l\'activité', danger: true, onClick: () => deleteActModel(a.name) } : null].filter(Boolean)), 'sm');
      return h('div', { class: 'listrow', role: 'button', tabindex: 0, onClick: (e) => { if (!e.target.closest('button')) open(); } },
        h('div', { class: 'grow' }, h('b', null, a.name),
          h('div', { class: 'chips', style: { marginTop: '4px' } }, levels.map((l) => h('span', { class: 'tag' }, l)),
            h('span', { class: 'tag soft' }, `${a.evals.length} grille${a.evals.length > 1 ? 's' : ''}`),
            a.evals.some((m) => m.library) ? h('span', { class: 'tag lib', title: 'Grille du Projet EPS livrée avec PEPS (modifiable)' }, 'Projet EPS') : null,
            bad ? h('span', { class: 'tag', style: { background: 'var(--danger-soft)' } }, 'à corriger') : null)),
        btn('Ouvrir', { cls: 'small', onClick: open }), more);
    })) : h('div', { class: 'empty' }, h('h2', null, 'Aucun modèle'), h('p', null, 'Créez une activité ou importez votre tableau de compétences.')),
  ];
}

// ---------- Classes ----------

function classesTab() {
  const classes = app.repo.list('classes').sort((a, b) => collator.compare(b.year || '', a.year || '') || collator.compare(a.name, b.name));
  return [
    h('div', { class: 'row wrap', style: { marginBottom: '12px' } },
      btn('Nouvelle classe', { icon: 'plus', cls: 'primary', onClick: () => go('classEdit', { id: null }) }),
      btn('Importer une classe (Pronote, CSV)', { icon: 'upload', onClick: () => importClassFromPronote() }),
      h('span', { class: 'muted small' }, 'Pronote › liste des élèves › export CSV. PEPS ne garde que le prénom, l\'initiale du nom, le genre et les repères PAP / PAI / PPS : jamais le nom complet, la date de naissance ou l\'adresse.')),
    classes.length ? h('div', { class: 'panel' }, classes.map((c) => {
      const act = c.students.filter((s) => s.active !== false).length;
      const more = iconBtn('more', 'Actions', () => popMenu(more, [
        { label: 'Modifier', onClick: () => go('classEdit', { id: c.id }) },
        { label: 'Passer à l\'année suivante…', onClick: () => nextYear(c) },
        { label: 'Supprimer', danger: true, onClick: () => softDelete('classes', c, `Classe « ${c.name} »`) },
      ]), 'sm');
      return h('div', { class: 'listrow' },
        h('i', { class: 'dotc', style: { background: c.color } }),
        h('div', { class: 'grow' }, h('b', null, c.name), h('span', { class: 'muted' }, ` — ${c.level}${c.year ? ' · ' + c.year : ''}`),
          h('div', { class: 'muted small' }, `${act} élève${act > 1 ? 's' : ''}`)),
        btn('Modifier', { cls: 'small', onClick: () => go('classEdit', { id: c.id }) }), more);
    })) : h('div', { class: 'empty' }, h('h2', null, 'Aucune classe'), h('p', null, 'Créez une classe puis ajoutez ses élèves.')),
  ];
}

/** Dates des trimestres, par année scolaire (utilisées par le filtre de la page Classe). */
function trimestersPanel(classes) {
  const years = [...new Set([schoolYear(), ...classes.map((c) => c.year).filter(Boolean)])].sort().reverse();
  const st = trimestersPanel.st ??= { year: years[0] };
  if (!years.includes(st.year)) st.year = years[0];
  const all = () => ({ ...(app.repo.getMeta('settings', {}) || {}) });
  const trims = getTrimesters(all(), st.year);
  const saveTrims = (arr) => { const s = all(); s.trimesters = { ...(s.trimesters || {}), [st.year]: arr }; return app.repo.setMeta('settings', s); };
  return h('div', { class: 'panel' }, h('h3', null, 'Trimestres'),
    h('p', { class: 'muted small', style: { margin: '0 0 8px' } }, 'Dates de début et de fin de chaque trimestre, utilisées pour filtrer les notes d\'une classe. Dates proposées à titre indicatif : vérifiez-les avec le calendrier de votre collège.'),
    h('label', { class: 'field', style: { maxWidth: '220px', marginBottom: '8px' } }, 'Année scolaire',
      h('select', { value: st.year, onChange: (e) => { st.year = e.target.value; render(); } }, years.map((y) => h('option', { value: y }, y)))),
    trims.map((t, i) => h('div', { class: 'row wrap', style: { marginBottom: '6px' } },
      h('b', { style: { width: '110px' } }, `Trimestre ${i + 1}`),
      h('label', { class: 'row' }, 'du', h('input', { type: 'date', value: t.start, onChange: async (e) => { const a = trims.map((x) => ({ ...x })); a[i].start = e.target.value || t.start; await saveTrims(a); render(); } })),
      h('label', { class: 'row' }, 'au', h('input', { type: 'date', value: t.end, onChange: async (e) => { const a = trims.map((x) => ({ ...x })); a[i].end = e.target.value || t.end; await saveTrims(a); render(); } })))),
    btn('Remettre les dates proposées', { cls: 'small', onClick: async () => { await saveTrims(defaultTrimesters(st.year)); render(); } }));
}

function nextYear(c) {
  const o = { year: nextSchoolYear(c.year), name: c.name, level: c.level };
  openDialog({
    title: 'Passer à l\'année suivante',
    body: [
      h('p', { class: 'dlg-msg' }, 'Crée une nouvelle classe avec les mêmes élèves (identifiants conservés : leur historique les suit). L\'ancienne classe et ses évaluations restent intactes. Vous pourrez ensuite retirer les élèves qui partent et ajouter les nouveaux.'),
      h('label', { class: 'field' }, 'Nom de la classe', h('input', { type: 'text', value: o.name, onInput: (e) => { o.name = e.target.value; } })),
      h('label', { class: 'field' }, 'Niveau', h('select', { value: o.level, onChange: (e) => { o.level = e.target.value; } }, SCHOOL_LEVELS.map((l) => h('option', { value: l }, l)))),
      h('label', { class: 'field' }, 'Année scolaire', h('input', { type: 'text', value: o.year, onInput: (e) => { o.year = e.target.value; } })),
    ],
    actions: [{ label: 'Annuler' }, { label: 'Créer la classe', primary: true, onClick: async () => {
      const n = clone(c);
      n.id = uid(); n.name = o.name.trim() || c.name; n.level = o.level; n.year = o.year.trim(); n.createdAt = now(); delete n.deleted;
      n.students = c.students.filter((s) => s.active !== false).map((s) => ({ ...s }));
      delete n.forgets; delete n.infos; // oublis et infos restent sur l'ancienne classe (année terminée)
      await app.repo.save('classes', n);
      go('classEdit', { id: n.id });
    } }],
  });
}

// ---------- Données ----------

function dataTab(which = 'data') {
  const repo = app.repo;
  const settings = repo.getMeta('settings', {}) || {};
  const setSetting = (k, v) => repo.setMeta('settings', { ...(repo.getMeta('settings', {}) || {}), [k]: v });
  const last = repo.getMeta('lastSync');
  const counts = `${repo.list('classes').length} classes · ${repo.list('models').length} modèles · ${repo.list('evaluations').length} évaluations`;
  const ctl = app.sync;

  const fileInput = h('input', { type: 'file', accept: '.json,.txt,application/json,text/plain', hidden: true, onChange: async (e) => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    let obj;
    try { obj = JSON.parse(await f.text()); } catch { return toast('Fichier illisible : ce n\'est pas un JSON valide.'); }
    importDialog(obj, f.name);
  } });

  const inst = window.__installPrompt;
  const P = [
    displayPanel(), demoPanel(),
    h('div', { class: 'panel bkpanel' },
      h('div', { class: `bkstate ${changesSinceBackup() ? 'warn' : 'ok'}` }, icon('cloud', 40),
        h('div', { class: 'grow' }, h('b', null, backupText()),
          h('div', null, changesSinceBackup() ? `${changesSinceBackup()} élément(s) modifié(s) depuis.` : 'Rien de nouveau depuis.'),
          h('div', { class: 'muted small' }, `Contenu : ${counts}, réglages et préréglages des outils.`)),
        btn('Sauvegarder maintenant', { icon: 'cloud', cls: 'primary bigbtn', onClick: async () => { await shareBackup(); render(); } })),
      h('p', { class: 'muted small', style: { margin: '10px 0' } }, '« Sauvegarder maintenant » ouvre le menu de partage de la tablette : choisissez Google Drive (le dossier de votre choix), Mes fichiers ou un mail. Les données restent aussi enregistrées automatiquement dans la tablette.'),
      h('div', { class: 'row wrap' },
        btn('Restaurer une sauvegarde…', { icon: 'upload', onClick: () => fileInput.click() }), fileInput,
        btn('Télécharger le fichier', { icon: 'download', onClick: async () => { await downloadBackup(); render(); } })),
      // 2.3 · Téléphone ↔ tablette : envoi par le menu de partage (Quick Share), puis Fusionner sur l'autre appareil
      h('div', { class: 'kblock bkdevice' }, h('div', { class: 'ktitle' }, 'Téléphone et tablette'),
        h('div', { class: 'row wrap' },
          btn('Envoyer à mon autre appareil', { icon: 'share', cls: 'primary', onClick: () => sendToOtherDevice() }),
          btn('Recevoir d\'un autre appareil…', { icon: 'upload', onClick: () => fileInput.click() }),
          h('label', { class: 'field', style: { width: '200px' } }, 'Nom de cet appareil', h('input', { type: 'text', value: deviceName(), onChange: (e) => { app.repo.setMeta('deviceName', e.target.value.trim() || deviceName()); } }))),
        h('p', { class: 'muted small' }, '« Envoyer » ouvre le menu de partage : choisissez Quick Share et l\'autre appareil. Sur l\'autre appareil, « Recevoir » puis le fichier reçu (dossier Téléchargements), et « Fusionner » : seule la version la plus récente de chaque élément est gardée.')),
      // 2.3 · Copies de sécurité internes (les 3 dernières)
      safetyList().length ? h('div', { class: 'kblock' }, h('div', { class: 'ktitle' }, 'Copies de sécurité de cet appareil'),
        safetyList().map((b) => h('div', { class: 'row wrap bkcopy' },
          h('span', { class: 'grow' }, h('b', null, new Date(b.at).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })), h('span', { class: 'muted small' }, ` · ${b.reason}`)),
          btn(/mise à jour|version/.test(b.reason) ? 'Revenir à la sauvegarde d\'avant la mise à jour' : 'Revenir à cette copie', { cls: 'small', onClick: async () => {
            if (!(await confirmDialog('Les données actuelles seront remplacées par cette copie (elles sont d\'abord gardées en copie de sécurité). Continuer ?', 'Revenir'))) return;
            try { await restoreSafetyCopy(b.at); toast('Copie de sécurité restaurée.'); updateSyncChips(); render(); } catch (e) { toast(e.message); }
          } }))),
        h('p', { class: 'muted small' }, 'Une copie est faite automatiquement avant chaque mise à jour de l\'application et avant « Remplacer tout ». Les 3 dernières sont gardées.')) : null,
      h('details', { class: 'bkdrive', open: !!ctl?.connected || undefined },
        h('summary', null, h('b', null, 'Synchronisation automatique avec Google Drive'), h('span', { class: 'muted small' }, ` · ${ctl?.statusText() || 'Local uniquement'}`)),
        h('p', { class: 'muted small', style: { margin: '8px 0' } }, 'Facultatif. Les données vont dans un dossier privé de l\'application sur votre Drive (invisible dans « Mon Drive »), même hors connexion : tout part au retour du réseau. Une version plus ancienne n\'écrase jamais une donnée plus récente.'),
        h('label', { class: 'field', style: { maxWidth: '640px' } }, 'Identifiant client OAuth Google (voir le guide README)',
          h('input', { type: 'text', placeholder: 'xxxxxxxx.apps.googleusercontent.com', value: settings.googleClientId || '', onChange: (e) => { setSetting('googleClientId', e.target.value.trim()); } })),
        h('div', { class: 'row wrap', style: { marginTop: '10px' } },
          btn(ctl?.connected ? 'Reconnecter' : 'Se connecter à Google Drive', { icon: 'cloud', onClick: () => ctl.connect() }),
          btn('Synchroniser maintenant', { icon: 'cloud', disabled: !ctl?.connected, onClick: () => ctl.syncNow({ manual: true }) }),
          h('label', { class: 'row' }, h('input', { type: 'checkbox', style: { width: '22px', height: '22px' }, checked: settings.autoSync !== false, onChange: (e) => { setSetting('autoSync', e.target.checked); } }), 'Automatique')),
        last ? h('p', { class: 'muted small', style: { margin: '8px 0 0' } }, `Dernière synchronisation : ${new Date(last).toLocaleString('fr-FR')}`) : null,
        ctl?.lastError ? h('p', { class: 'small', style: { color: 'var(--danger)', margin: '6px 0 0' } }, ctl.lastError) : null)),
    null,

    h('div', { class: 'panel' }, h('h3', null, 'Notation'),
      h('label', { class: 'field', style: { maxWidth: '360px', marginBottom: '12px' } }, 'Pas de saisie des notes (nouvelles évaluations)',
        h('select', { value: String(settings.step || 0.5), onChange: (e) => { setSetting('step', Number(e.target.value)); } },
          [[0.25, 'Quart de point (0,25)'], [0.5, 'Demi-point (0,5) — par défaut'], [1, 'Point entier (1)']].map(([v, l]) => h('option', { value: String(v) }, l)))),
      h('label', { class: 'row' }, h('input', { type: 'checkbox', style: { width: '22px', height: '22px' }, checked: !!settings.showProvisional,
        onChange: (e) => { setSetting('showProvisional', e.target.checked); } }),
      h('span', null, 'Afficher une estimation provisoire sur 20 quand toutes les compétences ne sont pas encore renseignées', h('div', { class: 'muted small' }, 'Désactivé par défaut : la note finale n\'est affichée que lorsque tout est renseigné.')))),

    h('div', { class: 'panel' }, h('h3', null, 'Code enseignant (modes élève)'),
      h('label', { class: 'field', style: { maxWidth: '260px' } }, 'Code pour quitter le mode élève',
        h('input', { type: 'text', inputmode: 'numeric', maxlength: 8, value: settings.selfCode || DEFAULT_CODE, onChange: (e) => { const v = e.target.value.trim(); setSetting('selfCode', v || DEFAULT_CODE); toast('Code enregistré.'); } })),
      h('p', { class: 'muted small', style: { margin: '8px 0 0' } }, 'Le même code sert pour sortir de l\'auto-évaluation (⋮ d\'une évaluation) et du mode élève du circuit training. Il protège la tablette devant les élèves, ce n\'est pas un secret absolu.')),

    h('div', { class: 'panel' }, h('h3', null, 'Application'),
      h('div', { class: 'row wrap' },
        inst ? btn('Installer sur cet appareil', { icon: 'download', cls: 'primary', onClick: async () => { inst.prompt(); await inst.userChoice; window.__installPrompt = null; render(); } }) : null,
        btn('Test guidé de la version', { icon: 'check', onClick: () => guidedTestDialog() }),
        btn('Rechercher une mise à jour', { onClick: async () => {
          const reg = await navigator.serviceWorker?.getRegistration();
          if (!reg) return toast('Le mode hors connexion n\'est pas actif (ouvrez l\'application via HTTPS).');
          await reg.update(); toast('Recherche effectuée. Une nouvelle version, si elle existe, vous sera proposée.');
        } })),
      h('p', { class: 'muted small', style: { margin: '10px 0 0' } },
        `Version ${window.__APP_VERSION || '2.3'} · ${navigator.onLine ? 'en ligne' : 'hors connexion'} · `,
        h('span', { id: 'persist-state' }, 'stockage…')),
    ),
  ];
  // P : 0 affichage, 1 découverte, 2 sauvegarde, 3 Drive, 4 notation, 5 auto-évaluation, 6 application
  return which === 'general'
    ? [P[4], P[5], P[0], P[1], trimestersPanel(app.repo.list('classes')), P[6]] // trimestres en avant-dernier
    : [P[2], P[3]];
}

if (typeof navigator !== 'undefined' && navigator.storage?.persisted) {
  setInterval(async () => {
    const el = document.getElementById('persist-state');
    if (el) el.textContent = (await navigator.storage.persisted()) ? 'stockage protégé contre l\'effacement automatique' : 'stockage standard';
  }, 1500);
}

function importDialog(obj, fname) {
  if (obj?.app !== 'eps-eval') return toast('Ce fichier n\'est pas une sauvegarde de l\'application.');
  const n = (obj.classes?.length || 0) + ' classes, ' + (obj.models?.length || 0) + ' modèles, ' + (obj.evaluations?.length || 0) + ' évaluations';
  const run = (mode) => async () => {
    try {
      const r = await app.repo.importAll(obj, { mode });
      toast(mode === 'replace' ? 'Sauvegarde restaurée.' : `Fusion terminée : ${r.added} ajouté(s), ${r.updated} mis à jour, ${r.keptLocal} conservé(s) (plus récents ici).`, { ms: 7000 });
      updateSyncChips(); render();
    } catch (e) { toast(e.message); }
  };
  openDialog({
    title: 'Importer une sauvegarde',
    body: [h('p', { class: 'dlg-msg' }, `${fname} — ${n}${obj.exportedAt ? ' · exportée le ' + new Date(obj.exportedAt).toLocaleString('fr-FR') : ''}${obj.deviceName ? ` · depuis « ${obj.deviceName} »` : ''}.`),
      obj.exportedAt && newestLocal() > Date.parse(obj.exportedAt) ? h('p', { class: 'dlg-msg bkwarn' }, icon('help', 16), ' Cet appareil a des modifications plus récentes que ce fichier. « Fusionner » les garde ; « Remplacer tout » les perdrait.') : null,
      h('p', { class: 'dlg-msg' }, h('b', null, 'Fusionner'), ' (recommandé) : ajoute ce qui manque et ne remplace une donnée de cette tablette que si la sauvegarde est plus récente.'),
      h('p', { class: 'dlg-msg' }, h('b', null, 'Remplacer tout'), ' : efface les données de cette tablette puis restaure la sauvegarde.')],
    actions: [{ label: 'Annuler' },
      { label: 'Remplacer tout', danger: true, onClick: async () => { if (await confirmDialog('Toutes les données actuelles de cette tablette seront remplacées par la sauvegarde (une copie de sécurité est gardée). Continuer ?', 'Remplacer')) { await makeSafetyCopy('avant « Remplacer tout »'); await run('replace')(); } else return false; } },
      { label: 'Fusionner', primary: true, onClick: run('merge') }],
  });
}

/** 2.2 : crée une classe directement depuis l'export CSV de Pronote. */
async function importClassFromPronote() {
  const file = await pickFile('.csv,.txt,text/csv');
  if (!file) return;
  let rows;
  try { rows = parsePronote(await readTextFile(file)); } catch (e) { toast(e.message || 'Fichier illisible.'); return; }
  const st = { name: file.name.replace(/\.[^.]+$/, '').replace(/export[_ -]?csv[_ -]?\d*/i, '').trim(), level: '5e' };
  const nameIn = h('input', { type: 'text', value: st.name, placeholder: '5e B', onInput: (e) => { st.name = e.target.value; } });
  const lvl = h('select', { onChange: (e) => { st.level = e.target.value; } }, SCHOOL_LEVELS.map((l) => h('option', { value: l, selected: l === st.level }, l)));
  openDialog({ title: `Nouvelle classe · ${rows.length} élèves`, body: [h('label', { class: 'field' }, 'Nom de la classe', nameIn), h('label', { class: 'field' }, 'Niveau', lvl)],
    actions: [{ label: 'Annuler' }, { label: 'Créer la classe', primary: true, onClick: async () => {
      if (!st.name.trim()) { toast('Donnez un nom à la classe.'); return false; }
      const c = newClass(st.name.trim(), st.level);
      c.year = schoolYear();
      c.students = rows.map((x) => ({ ...newStudent(x.first, x.initial), ...(x.gender ? { gender: x.gender } : {}), ...(x.plans ? { plans: x.plans } : {}) }));
      await app.repo.save('classes', c);
      go('classEdit', { id: c.id });
    } }] });
}
