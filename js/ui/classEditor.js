// Éditeur de groupe classe : nom, niveau, couleur, élèves (sauvegarde automatique).
import { app, registerView, go, render, back as navBack } from '../app.js';
import { h, btn, icon, iconBtn, toast, openDialog, popMenu, pickFile, confirmDialog } from './dom.js';
import { collator, now } from '../util.js';
import { classIconSvg, classIconOf, ICON_SHAPES } from './classIcon.js';
import { SCHOOL_LEVELS, CLASS_COLORS, newClass, newStudent, studentLabel, GENDERS, GENDER_CYCLE, genderLabel, genderRank, parseStudentLine, PLANS } from '../data/schema.js';
import { PROFILE_FIELDS, profileOf } from '../logic/sequence.js';
import { parsePronote, looksLikePronote, readPronoteFile } from '../import/pronote.js';
import { moveStudentToClass } from '../logic/classes.js';
import { currentAct, activityEvals } from '../logic/activities.js';
import { addStudentToEvaluation } from '../logic/evaluation.js';

let CE = null; // { cls }

registerView('classEdit', ({ id, from }) => {
  const leave = () => { CE = null; navBack(() => (from === 'classPage' && id ? go('classPage', { id }) : go('settings', { tab: 'classes' }))); };
  if (!CE || CE.key !== (id ?? 'new')) {
    let cls = id ? app.repo.get('classes', id) : null;
    if (!cls) {
      cls = newClass('', '6e', CLASS_COLORS[app.repo.list('classes').length % CLASS_COLORS.length]);
      cls._fresh = true;
    }
    CE = { key: id ?? 'new', cls };
  }
  const c = CE.cls;
  const persist = async () => {
    delete c._fresh;
    await app.repo.save('classes', c);
  };
  const exists = !c._fresh;
  const active = c.students.filter((s) => s.active !== false);
  const left = c.students.filter((s) => s.active === false);

  // prénoms identiques sans initiale : à signaler
  const dupKey = (s) => studentLabel(s).trim().toLowerCase(); // 3.0 : même prénom ET même initiale
  const counts = {};
  active.forEach((s) => { counts[dupKey(s)] = (counts[dupKey(s)] || 0) + 1; });
  const needsInitial = (s) => counts[dupKey(s)] > 1;

  const firstInput = h('input', { type: 'text', 'data-fid': 'add-first', 'data-draft': '1', placeholder: 'Prénom', 'aria-label': 'Prénom du nouvel élève', style: { flex: 1, minWidth: '160px' }, autofocus: !!(CE.focusAdd) });
  const initInput = h('input', { type: 'text', 'data-fid': 'add-init', 'data-draft': '1', placeholder: 'Initiale', 'aria-label': 'Initiale du nom', maxlength: 2, style: { width: '90px' } });
  const addNow = async () => {
    const first = firstInput.value.trim();
    if (!first) return firstInput.focus();
    if (!c.name.trim()) { toast('Donnez d\'abord un nom à la classe.'); return; }
    const ns = newStudent(first, initInput.value.trim().slice(0, 2));
    c.students.push(ns);
    for (const i of [firstInput, initInput]) { i.value = ''; delete i.dataset.dirty; } // saisie validée : ne pas la reporter
    await persist();
    CE.focusAdd = true;
    render();
    offerRunningEvals(c, ns); // 3.0 : élève arrivé en cours d'année
    setTimeout(() => document.querySelector('[aria-label="Prénom du nouvel élève"]')?.focus(), 30);
  };
  firstInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); initInput.focus(); } });
  initInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addNow(); } });

  const studentRow = (s) => {
    return h('div', { class: `listrow ${needsInitial(s) ? 'warnrow' : ''}` },
      h('span', { class: 'muted small', style: { width: '26px', textAlign: 'right' } }, active.indexOf(s) + 1),
      h('input', { type: 'text', 'data-fid': 'f-' + s.id, value: s.first, 'aria-label': 'Prénom', style: { flex: 1, minWidth: '120px' }, onChange: async (e) => { s.first = e.target.value.trim() || s.first; await persist(); render(); } }),
      h('input', { type: 'text', 'data-fid': 'i-' + s.id, value: s.initial || '', 'aria-label': 'Initiale du nom (1 ou 2 lettres)', maxlength: 2, placeholder: needsInitial(s) ? (s.initial ? '2 lettres' : 'requise') : '', style: { width: '90px', textAlign: 'center', textTransform: 'capitalize' },
        onChange: async (e) => { s.initial = e.target.value.trim().slice(0, 2); await persist(); render(); } }),
      h('button', { type: 'button', class: `gbtn g-${s.gender || 'x'}`, title: `Genre : ${genderLabel(s.gender)} (toucher pour changer)`, 'aria-label': `Genre de ${s.first} : ${genderLabel(s.gender)}`,
        onClick: async () => { s.gender = GENDER_CYCLE[(GENDER_CYCLE.indexOf(s.gender || null) + 1) % GENDER_CYCLE.length]; if (!s.gender) delete s.gender; await persist(); render(); } }, GENDERS[s.gender]?.short || '–'),
      // 2.1 : repères PAP / PAI / PPS (toucher pour cocher / décocher)
      h('span', { class: 'planbtns' }, PLANS.map((p) => { const on = (s.plans || []).includes(p); return h('button', { type: 'button', class: `planbtn ${on ? 'on' : ''} p-${p.toLowerCase()}`, 'aria-pressed': String(on), title: `${p} (toucher pour ${on ? 'retirer' : 'cocher'})`,
        onClick: async () => { const L = new Set(s.plans || []); if (on) L.delete(p); else L.add(p); s.plans = PLANS.filter((x) => L.has(x)); if (!s.plans.length) delete s.plans; await persist(); render(); } }, p); })),
      iconBtn('up', 'Monter', () => moveStudent(s, -1), 'sm'),
      iconBtn('down', 'Descendre', () => moveStudent(s, 1), 'sm'),
      exists ? iconBtn('share', 'Changer de classe', () => changeClass(c, s), 'sm') : null,
      iconBtn('trash', 'L\'élève quitte la classe', () => removeStudent(s), 'sm'));
  };

  const moveStudent = async (s, d) => {
    const act = c.students.filter((x) => x.active !== false);
    const a = act.indexOf(s), b = a + d;
    if (b < 0 || b >= act.length) return;
    const ia = c.students.indexOf(act[a]), ib = c.students.indexOf(act[b]);
    [c.students[ia], c.students[ib]] = [c.students[ib], c.students[ia]];
    await persist(); render();
  };

  const sortStudents = async (cmp) => {
    const act = c.students.filter((x) => x.active !== false).sort(cmp);
    c.students = [...act, ...c.students.filter((x) => x.active === false)];
    await persist(); render();
  };

  const removeStudent = async (s) => {
    const used = app.repo.list('evaluations').some((e) => e.students.some((x) => x.id === s.id));
    if (used) { s.active = false; s.leftAt = now(); }
    else c.students.splice(c.students.indexOf(s), 1);
    await persist(); render();
    toast(used ? `${s.first} a quitté la classe (ses résultats sont conservés).` : `${s.first} supprimé(e).`, {
      action: 'Annuler', ms: 8000,
      onAction: async () => { if (used) { s.active = true; delete s.leftAt; } else c.students.push(s); await persist(); render(); } });
  };

  return h('div', { class: 'main' },
    h('div', { class: 'topbar' },
      iconBtn('back', 'Retour', leave, '', { 'data-back': '1' }),
      h('h1', { class: 'grow' }, exists ? c.name || 'Classe' : 'Nouvelle classe'),
      h('span', { class: 'muted small' }, exists ? 'Enregistré automatiquement' : ''),
      btn('Terminer', { icon: 'check', cls: 'primary', onClick: leave })),
    h('div', { class: 'settings scroll', 'data-keep': 'classedit' },
      h('div', { class: 'panel' },
        h('div', { class: 'row wrap' },
          h('label', { class: 'field', style: { flex: '1 1 200px' } }, 'Nom de la classe',
            h('input', { type: 'text', 'data-fid': 'c-name', value: c.name, placeholder: 'ex. 6e A', autofocus: !exists, onChange: async (e) => { c.name = e.target.value.trim(); if (c.name) await persist(); render(); } })),
          h('label', { class: 'field' }, 'Niveau scolaire',
            h('select', { value: c.level, onChange: async (e) => { c.level = e.target.value; if (c.name) await persist(); render(); } }, SCHOOL_LEVELS.map((l) => h('option', { value: l }, l)))),
          h('label', { class: 'field' }, 'Année scolaire',
            h('input', { type: 'text', 'data-fid': 'c-year', value: c.year || '', style: { width: '130px' }, onChange: async (e) => { c.year = e.target.value.trim(); if (c.name) await persist(); } }))),
        h('div', { style: { marginTop: '12px' } }, h('div', { class: 'muted small', style: { fontWeight: 600, marginBottom: '6px' } }, 'Couleur'),
          h('div', { class: 'swatches' }, CLASS_COLORS.map((col) => h('button', { type: 'button', class: `swatch ${c.color === col ? 'on' : ''}`, style: { background: col }, 'aria-label': 'Couleur ' + col,
            onClick: async () => { c.color = col; if (c.name) await persist(); render(); } })),
          h('input', { type: 'color', value: c.color, 'aria-label': 'Couleur personnalisée', style: { width: '44px', height: '44px', padding: 0, border: 0, background: 'none' },
            onChange: async (e) => { c.color = e.target.value; if (c.name) await persist(); render(); } }))),
        iconPicker(c, persist),
        // 3.2 : une classe d'essai se cache avec les classes de démonstration (Réglages › Général)
        h('label', { class: 'row checkrow', style: { marginTop: '12px' } }, h('input', { type: 'checkbox', class: 'bigchk', checked: !!c.demo, onChange: async (e) => { c.demo = e.target.checked || undefined; if (c.name) await persist(); } }),
          h('span', null, h('b', null, 'Classe d\'essai'), h('small', { class: 'muted' }, ' — se cache avec les classes de démonstration (Réglages › Général)')))),
      // 2.1 : caractéristiques de la classe, communes à toutes les séquences (jamais affichées dans la Séance du jour)
      h('div', { class: 'panel' }, h('h3', { style: { marginTop: 0 } }, 'Caractéristiques de la classe'),
        h('p', { class: 'muted small' }, 'Les mêmes d\'une séquence à l\'autre. Elles apparaissent dans la fiche séquence seulement si elles sont remplies.'),
        PROFILE_FIELDS.map(([k, label]) => h('label', { class: 'field' }, label, h('textarea', { rows: 2, 'data-fid': `prof-${k}`, value: profileOf(c)[k] || '',
          onChange: async (e) => { profileOf(c)[k] = e.target.value; if (c.name) await persist(); } })))),

      h('div', { class: 'panel' }, h('h3', null, `Élèves (${active.length})`),
        h('div', { class: 'row wrap', style: { marginBottom: '8px' } }, firstInput, initInput,
          btn('Ajouter', { icon: 'plus', cls: 'primary', onClick: addNow }),
          btn('Coller une liste…', { onClick: () => pasteDialog(c, persist) }),
          btn('Importer de Pronote', { icon: 'upload', onClick: () => pronoteImport(c, persist) }),
          active.length > 1 ? (() => { const b = btn('Trier', { icon: 'down', onClick: () => popMenu(b, [
            { label: 'Par prénom (A → Z)', onClick: () => sortStudents((x, y) => collator.compare(studentLabel(x), studentLabel(y))) },
            { label: 'Par genre, puis prénom', onClick: () => sortStudents((x, y) => genderRank(x.gender) - genderRank(y.gender) || collator.compare(studentLabel(x), studentLabel(y))) },
          ]) }); return b; })() : null),
        h('p', { class: 'muted small', style: { margin: '0 0 6px' } }, 'Entrée valide le prénom, puis l\'initiale ajoute l\'élève. L\'initiale n\'est utile que pour distinguer deux élèves de même prénom. La pastille G / F / A indique le genre (facultatif, « – » = non renseigné) : il sert à la mixité des équipes et aux barèmes filles / garçons. Un élève ajouté en cours d\'année est disponible dans les nouvelles évaluations seulement.'),
        active.length ? active.map(studentRow) : h('p', { class: 'muted' }, 'Aucun élève pour l\'instant.'),
        active.some(needsInitial) ? h('p', { class: 'small', style: { color: '#8a5a00' } }, 'Deux élèves ont le même nom affiché : donnez-leur l\'initiale du nom, ou ses 2 premières lettres (« Be », « Bo »), pour les distinguer.') : null),

      left.length ? h('div', { class: 'panel' }, h('h3', null, 'Anciens élèves (historique conservé)'),
        left.map((s) => h('div', { class: 'listrow' }, h('span', { class: 'grow' }, studentLabel(s)),
          btn('Réintégrer', { cls: 'small', onClick: async () => { s.active = true; delete s.leftAt; await persist(); render(); } })))) : null));
});

function pasteDialog(c, persist) {
  let text = '';
  openDialog({
    title: 'Coller une liste d\'élèves',
    body: [h('p', { class: 'dlg-msg' }, 'Un élève par ligne. Pour distinguer deux élèves de même prénom, ajoutez l\'initiale après le prénom : « Léa M ». Depuis un tableur, vous pouvez coller trois colonnes : prénom, initiale, genre (F, G ou A). La liste copiée depuis Pronote, avec sa ligne de titres, est reconnue aussi.'),
      h('textarea', { rows: 10, placeholder: 'Léa M\nLéa D\nTom\nInès', autofocus: true, onInput: (e) => { text = e.target.value; } })],
    actions: [{ label: 'Annuler' }, { label: 'Ajouter', primary: true, onClick: async () => {
      if (!c.name.trim()) { toast('Donnez d\'abord un nom à la classe.'); return false; }
      if (looksLikePronote(text)) {
        let rows;
        try { rows = parsePronote(text); } catch (e) { toast(e.message, { ms: 12000 }); return false; }
        importRows(c, persist, rows); return true;
      }
      const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      for (const l of lines) c.students.push(parseStudentLine(l));
      await persist();
      toast(`${lines.length} élève(s) ajouté(s).`);
      render();
    } }],
  });
}

/** Icône de la classe (2.2) : on choisit le symbole ; ses couleurs suivent la couleur de la classe. */
function iconPicker(c, persist) {
  const cur = classIconOf(c);
  const set = async (patch) => { c.icon = { shape: cur.shape, ...patch }; if (c.name) await persist(); render(); };
  return h('div', { style: { marginTop: '14px' } },
    h('div', { class: 'muted small', style: { fontWeight: 600, marginBottom: '6px' } }, 'Icône'),
    h('div', { class: 'iconpick' }, ICON_SHAPES.map(([k, label]) => h('button', { type: 'button', class: `ipk ${cur.shape === k ? 'on' : ''}`, 'aria-label': label, title: label, onClick: () => set({ shape: k }) }, classIconSvg({ ...cur, shape: k }, 48)))),
    h('p', { class: 'muted small' }, 'Les couleurs de l\'icône suivent la couleur de la classe. Le duo orange et bleu est réservé à l\'AS.'));
}

// ---------- 2.1 : import Pronote (prénom + initiale, genre, PAP / PAI / PPS) ----------
/** 3.6.2 : où cliquer dans Pronote, puis le choix du fichier → élèves lus (rien si on annule ou si le fichier est refusé). Commun à la classe et aux Réglages. */
export function pickPronote(onRows) {
  const choose = async () => {
    const file = await pickFile('.csv,.txt,.xlsx,text/csv');
    if (!file) return;
    let rows;
    try { rows = await readPronoteFile(file); } catch (e) { toast(e.message || 'Fichier illisible.', { ms: 12000 }); return; }
    onRows(rows, file);
  };
  openDialog({ title: 'Importer de Pronote', body: [
    h('ol', { class: 'prosteps' },
      h('li', null, 'Dans Pronote, affichez la liste des élèves de la classe.'),
      h('li', null, 'En haut à droite de la liste, touchez l\'icône à droite de la loupe : ',
        h('span', { class: 'proicons', 'aria-hidden': 'true' }, h('i', null, icon('search', 20)), h('i', { class: 'on' }, icon('copy', 20))), ' Pronote enregistre un fichier CSV.'),
      h('li', null, 'Choisissez ce fichier ici, ', h('b', null, 'directement'), ' : pas besoin de l\'ouvrir dans Excel.')),
    h('p', { class: 'muted small' }, 'Un fichier repassé par Excel marche aussi (CSV ou .xlsx), s\'il garde la ligne de titres. PEPS ne garde que le prénom, l\'initiale du nom, le genre et PAP / PAI / PPS.')],
  actions: [{ label: 'Annuler' }, { label: 'Choisir le fichier', primary: true, onClick: () => { choose(); } }] });
}
/** Trois élèves lus, pour vérifier d'un coup d'œil avant d'importer. */
export const pronoteSample = (rows) => `Par exemple : ${rows.slice(0, 3).map(studentLabel).join(', ')}.`;
const pronoteImport = (c, persist) => pickPronote((rows) => importRows(c, persist, rows));
async function importRows(c, persist, rows) {
  const norm = (x) => String(x || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const key = (x) => `${norm(x.first)}|${norm(x.initial)}`;
  const have = new Map(c.students.filter((x) => x.active !== false).map((x) => [key(x), x]));
  const add = rows.filter((x) => !have.has(key(x)));
  const upd = rows.filter((x) => have.has(key(x)));
  if (!(await confirmDialog(`${rows.length} élèves dans le fichier : ${add.length} à ajouter, ${upd.length} déjà dans la classe (genre et PAP / PAI / PPS complétés). ${pronoteSample(rows)} Seuls le prénom et l'initiale du nom sont gardés.`, 'Importer'))) return;
  for (const x of add) c.students.push({ ...newStudent(x.first, x.initial), ...(x.gender ? { gender: x.gender } : {}), ...(x.plans ? { plans: x.plans } : {}) });
  for (const x of upd) { const s = have.get(key(x)); if (x.gender && !s.gender) s.gender = x.gender; if (x.plans) s.plans = [...new Set([...(s.plans || []), ...x.plans])]; }
  await persist(); render();
  toast(`Import Pronote : ${add.length} ajouté(s), ${upd.length} complété(s).`);
}

/** 3.0 · Évaluations en cours d'une classe : celles de son activité du moment (comme l'onglet Évaluation). */
function runningEvals(cls) {
  const evals = app.repo.list('evaluations');
  const act = currentAct(cls, evals);
  return act ? activityEvals(evals, cls, act).filter((e) => !e.deleted) : [];
}
/** 3.0 · Élève arrivé (ou changé de classe) : l'ajouter aussi aux évaluations en cours ? */
function offerRunningEvals(cls, s) {
  const list = runningEvals(cls).filter((e) => !e.students.some((x) => x.id === s.id));
  if (!list.length) return;
  toast(`${studentLabel(s)} : l'ajouter aussi aux évaluations en cours (${list.length}) ?`, { ms: 12000, action: 'Ajouter', onAction: async () => {
    for (const e of list) if (addStudentToEvaluation(e, s)) await app.repo.save('evaluations', e);
    toast(`${studentLabel(s)} ajouté(e) à ${list.length} évaluation${list.length > 1 ? 's' : ''}.`);
  } });
}
/** 3.0 · Changer un élève de classe : il garde son identifiant, donc ses notes et ses oublis. */
function changeClass(from, s) {
  const targets = app.repo.list('classes').filter((x) => !x.deleted && !x.as && x.id !== from.id).sort((a, b) => collator.compare(a.name, b.name));
  if (!targets.length) return toast('Aucune autre classe.');
  const dlg = openDialog({ title: `${studentLabel(s)} change de classe`, body: [
    h('p', { class: 'muted small' }, 'Ses notes, ses oublis et son historique le suivent. Dans cette classe, il apparaîtra comme ancien élève.'),
    h('div', { class: 'addgrid' }, targets.map((to) => btn(to.name, { onClick: async () => {
      dlg.close();
      const snap = JSON.stringify([from, to]);
      const moved = moveStudentToClass(from, to, s.id);
      if (!moved) return;
      await app.repo.save('classes', from); await app.repo.save('classes', to); render();
      toast(`${studentLabel(s)} est maintenant en ${to.name}.`, { action: 'Annuler', ms: 8000, onAction: async () => {
        const [f0, t0] = JSON.parse(snap); Object.assign(from, f0); Object.assign(to, t0);
        await app.repo.save('classes', from); await app.repo.save('classes', to); render(); } });
      setTimeout(() => offerRunningEvals(to, moved), 8500);
    } })))],
  actions: [{ label: 'Annuler' }] });
}
