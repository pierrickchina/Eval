// 2.1 — Outil « Séquence » d'une activité, construit sur la Trame EPS.
// Onglet Séquence : fil rouge, plan de séquence (S1…), caractéristiques de la classe (si remplies), sécurité, évaluation, FPS.
// Onglet Séances : une carte par séance ; la fiche séance (but, critère, déroulé, bilan) s'ouvre d'un toucher.
// La fiche de la séance du jour s'affiche en premier dans la Séance du jour de la classe.
import { app, registerView, go, render } from '../app.js';
import { h, btn, icon, iconBtn, toast, openDialog, confirmDialog, download, pickFile } from './dom.js';
import { readDocxTables, trameToSequence } from '../import/trame.js';
import { fmtDate, todayISO } from '../util.js';
import { activitiesOf, touchTool } from '../logic/activities.js';
import { toolScreen, toolMenu, stepper } from './kit.js';
import * as SQ from '../logic/sequence.js';
import { secuImages, fpsImages, SECU_GENERALE } from '../data/parcours.js';
import { actLevel } from '../logic/actmodels.js';
import { rulesEditor } from './acroView.js';

const V = { open: new Set(['plan']) };

function ctxFor(r) {
  const cls = app.repo.get('classes', r.classId);
  const act = cls && !cls.deleted ? activitiesOf(cls).find((a) => a.id === r.actId) : null;
  return act ? { cls, act, save: () => { touchTool(act, 'sequence'); return app.repo.save('classes', cls); } } : null;
}

/** Zone de texte qui enregistre en quittant le champ (data-fid : la saisie survit aux re-rendus). */
const area = (obj, k, c, { rows = 2, ph = '', fid } = {}) => h('textarea', { class: 'sqta', rows, placeholder: ph, 'data-fid': fid || `${k}-${obj.id || 'seq'}`, value: obj[k] || '',
  onChange: (e) => { obj[k] = e.target.value; c.save(); } });

/** Section repliable (sections ouvertes gardées pendant la séance d'utilisation). */
// 2.4 : chaque rubrique a sa couleur discrète (bord + pastille), dans les tons de l'application
const SEC_ICON = { acro: 'acro', fil: 'flag', plan: 'seq', profile: 'users', secu: 'aid', eval: 'check', fps: 'target' };
function section(id, title, body, { count = '', always = false } = {}) {
  const open = always || V.open.has(id);
  title = h('span', { class: 'sqtitle' }, h('span', { class: 'sqico' }, icon(SEC_ICON[id] || 'note', 18)), title);
  return h('section', { class: `panel sqsec sec-${id} ${open ? 'open' : ''}` },
    always ? h('h3', null, title) : h('button', { type: 'button', class: 'sqhead', 'aria-expanded': String(open), onClick: () => { if (open) V.open.delete(id); else V.open.add(id); render(); } },
      h('h3', null, title, count ? h('span', { class: 'sqcount' }, count) : null), icon(open ? 'up' : 'down', 20)),
    open ? body : null);
}
const gallery = (imgs) => (imgs.length ? h('div', { class: 'sqimgs' }, imgs.map((src) => h('a', { href: src, target: '_blank', rel: 'noopener', onClick: (e) => { e.preventDefault(); viewImage(src); } }, h('img', { src, alt: '', loading: 'lazy' })))) : null);
export function viewImage(src) {
  openDialog({ title: '', wide: true, body: h('img', { src, alt: '', class: 'sqbig' }), actions: [{ label: 'Fermer', primary: true }] });
}

registerView('sequence', (r) => {
  const c = ctxFor(r);
  if (!c) { queueMicrotask(() => go('home')); return h('div'); }
  const { cls, act } = c;
  const seq = act.sequence;
  const apply = (fn) => { fn(); c.save(); render(); };
  const menu = toolMenu({ items: [
    { label: 'Importer une séquence (Trame EPS .docx ou fichier PEPS)…', onClick: () => importSeq(c) },
    seq ? { label: 'Exporter la séquence (fichier)', onClick: () => { download(`Séquence ${act.name} ${cls.level || ''}.json`.replace(/\s+/g, ' '), JSON.stringify(SQ.exportSequence(act, cls.level), null, 1)); } } : null,
    seq ? { label: seq.on === false ? 'Utiliser la séquence (Séance du jour)' : 'Ne plus afficher dans la Séance du jour', onClick: () => apply(() => { seq.on = seq.on === false; }) } : null],
  danger: seq ? [{ label: 'Supprimer la séquence', danger: true, onClick: async () => {
    if (!(await confirmDialog(`Supprimer la séquence de ${act.name} (${cls.name}) ? Le journal de la classe est gardé.`, 'Supprimer', { danger: true }))) return;
    const old = act.sequence; apply(() => { delete act.sequence; });
    toast('Séquence supprimée.', { action: 'Annuler', ms: 8000, onAction: () => apply(() => { act.sequence = old; }) });
  } }] : [], help: 'sequence' });
  const TABS = [['plan', 'Séquence'], ['seances', 'Séances']];
  const screen = (body) => toolScreen(r, { cls: 'sequence', title: `Séquence · ${act.name}`, sub: `${cls.name}${seq?.title ? ` · ${seq.title}` : ''}`, tabs: seq ? TABS : null, menu, body });

  if (!seq) {
    const st = { n: 9 };
    const box = h('div');
    const paint = () => box.replaceChildren(stepper('Nombre de séances', st.n, (v) => { st.n = v; paint(); }, { min: 1, max: 20, big: true }));
    paint();
    return screen(h('div', { class: 'empty' }, h('h2', null, 'Pas encore de séquence'),
      h('p', null, 'Une séquence = un fil rouge et un plan de séances. La fiche de la séance du jour s\'affiche ensuite en premier dans la Séance du jour.'),
      box,
      h('div', { class: 'row', style: { justifyContent: 'center', flexWrap: 'wrap' } },
        btn('Créer la séquence', { icon: 'plus', cls: 'primary', onClick: () => apply(() => { act.sequence = SQ.newSequence(st.n); act.sequence.title = [act.name, cls.level].filter(Boolean).join(' · '); }) }),
        btn('Importer (Trame EPS .docx ou fichier PEPS)', { icon: 'upload', onClick: () => importSeq(c) })),
      h('p', { class: 'muted small' }, 'Trame EPS préparée sur ordinateur : dans Google Docs, Fichier › Télécharger › Microsoft Word (.docx), puis importez le fichier ici.')));
  }
  if (!seq.title) { seq.title = [act.name, cls.level].filter(Boolean).join(' · '); c.save(); } // 2.4 : titre prérempli « Activité · niveau »
  if (r.tab === 'seances') return screen(seancesTab(r, c, seq)); // 2.4 : l'onglet décide (une séance ouverte change bien d'onglet)
  return screen(planTab(c, seq));
});

// ---------- Onglet Séquence ----------
function planTab(c, seq) {
  const { cls, act } = c;
  const L = actLevel(app.repo, act.name, cls.level);
  const prof = cls.profile || {};
  const profRows = SQ.PROFILE_FIELDS.filter(([k]) => SQ.isFilled(prof[k]));
  const addSeance = () => { seq.seances.push(SQ.newSeance(seq.seances.length + 1)); c.save(); render(); };
  const delSeance = (se) => {
    const i = seq.seances.indexOf(se);
    seq.seances.splice(i, 1); seq.seances.forEach((x, j) => { x.n = j + 1; }); c.save(); render();
    toast(`Séance S${se.n} retirée.`, { action: 'Annuler', ms: 8000, onAction: () => { seq.seances.splice(i, 0, se); seq.seances.forEach((x, j) => { x.n = j + 1; }); c.save(); render(); } });
  };
  const planTable = h('div', { class: 'sqplan' },
    h('div', { class: 'sqprow head' }, h('span', null, ''), SQ.PLAN_FIELDS.map(([, l]) => h('span', null, l)), h('span')),
    seq.seances.map((se) => h('div', { class: `sqprow ${se.doneAt ? 'done' : ''}` },
      h('button', { type: 'button', class: 'sqn', title: 'Ouvrir la fiche séance', onClick: () => go('sequence', { ...app.route, tab: 'seances', sid: se.id }) }, `S${se.n}`, se.doneAt ? icon('check', 14) : null),
      SQ.PLAN_FIELDS.map(([k]) => area(se, k, c, { rows: 2, fid: `plan-${k}-${se.id}` })),
      iconBtn('trash', `Retirer S${se.n}`, () => delSeance(se), 'sm'))),
    btn('Ajouter une séance', { icon: 'plus', cls: 'small', onClick: addSeance }));
  const secu = [...SECU_GENERALE, ...secuImages(act.name)];
  const fps = fpsImages(act.name, cls.level);
  return h('div', { class: 'scroll grow listpad sqpage', 'data-keep': 'sq-plan' },
    section('fil', 'Fil rouge', [h('label', { class: 'field' }, 'Titre de la séquence', h('input', { type: 'text', 'data-fid': 'sq-title', value: seq.title || '', placeholder: [act.name, cls.level].filter(Boolean).join(' · '), onChange: (e) => { seq.title = e.target.value; c.save(); render(); } })),
      area(seq, 'filRouge', c, { rows: 3, ph: 'Le fil rouge de la séquence…', fid: 'sq-fil' })], { always: true }),
    section('plan', 'Plan de séquence', planTable, { count: `${seq.seances.length} séances` }),
    profRows.length ? section('profile', 'Caractéristiques de la classe', [profRows.map(([k, l]) => h('div', { class: 'tdfl' }, h('b', null, l), h('span', null, prof[k]))),
      h('p', { class: 'muted small' }, 'À modifier dans la classe (Réglages de la classe).')]) : null,
    section('secu', 'Sécurité', [L?.secu ? h('div', { class: 'sqmodel' }, L.secu) : null, area(seq, 'securite', c, { rows: 2, ph: 'Précisions pour cette classe…', fid: 'sq-secu' }), gallery(secu)], { count: secu.length ? 'Parcours de formation' : '' }),
    /acro/i.test(act.name) ? section('acro', 'Règles de création (Acrosport)', [rulesEditor(act, () => c.save()), h('p', { class: 'muted small' }, 'Activez, désactivez, reformulez ou ajoutez des règles : l\'outil Acrosport les vérifie pour chaque groupe.')], { count: `${(act.acro?.rules || []).filter((x) => x.on).length || 10} règles` }) : null,
    section('eval', 'Évaluation', area(seq, 'evaluation', c, { rows: 3, ph: 'Ce qui est évalué, quand, comment…', fid: 'sq-eval' })),
    section('fps', 'Forme de pratique scolaire (FPS)', [L?.fps ? h('div', { class: 'sqmodel' }, L.fps) : null, area(seq, 'fps', c, { rows: 3, ph: 'La FPS de cette séquence…', fid: 'sq-fps' }), gallery(fps)], { count: fps.length ? 'Parcours de formation' : '' }));
}

// ---------- Onglet Séances ----------
function seancesTab(r, c, seq) {
  const se = seq.seances.find((x) => x.id === r.sid) || SQ.currentSeance(seq) || seq.seances[0];
  const list = h('div', { class: 'sqlist scroll', 'data-keep': 'sq-list' }, seq.seances.map((x) => h('button', { type: 'button', class: `sqcard ${x === se ? 'on' : ''} ${x.doneAt ? 'done' : ''}`, onClick: () => go('sequence', { ...r, tab: 'seances', sid: x.id }) },
    h('b', null, `S${x.n}`, x.doneAt ? h('span', { class: 'sqdone' }, icon('check', 13), fmtDate(x.doneAt).replace(/ \d{4}$/, '')) : null),
    h('span', null, x.objectif || x.fiche?.but || h('i', { class: 'muted' }, 'à préparer')))));
  return h('div', { class: 'sqsplit' }, list, se ? ficheEditor(r, c, seq, se) : h('div'));
}

function ficheEditor(r, c, seq, se) {
  se.fiche ??= SQ.emptyFiche();
  const f = se.fiche;
  const apply = (fn) => { fn(); c.save(); render(); };
  const step = (x, i) => h('div', { class: 'sqstep' },
    h('input', { type: 'text', class: 'sqtime', placeholder: 'Temps', 'data-fid': `st-t-${x.id}`, value: x.temps || '', onChange: (e) => { x.temps = e.target.value; c.save(); } }),
    ...[['quoi', 'Quoi'], ['orga', 'Organisation / matériel'], ['consignes', 'Consignes']].map(([k, ph]) => area(x, k, c, { rows: 2, ph, fid: `st-${k}-${x.id}` })),
    h('div', { class: 'sqstepbtns' },
      iconBtn('up', 'Monter', () => apply(() => { if (i > 0) [f.deroule[i - 1], f.deroule[i]] = [f.deroule[i], f.deroule[i - 1]]; }), 'sm'),
      iconBtn('copy', 'Dupliquer', () => apply(() => { f.deroule.splice(i + 1, 0, { ...x, id: SQ.newStep().id }); }), 'sm'),
      iconBtn('trash', 'Supprimer', () => apply(() => { f.deroule.splice(i, 1); }), 'sm')));
  let dlg = null;
  const copyFrom = () => { dlg = openDialog({ title: `Reprendre une autre séance dans S${se.n}`, body: h('div', { class: 'col' }, seq.seances.filter((x) => x !== se && SQ.seanceHasContent(x)).map((x) => btn(`S${x.n} · ${x.objectif || x.fiche?.but || ''}`.slice(0, 70), { onClick: (e) => {
    apply(() => { se.fiche = { ...JSON.parse(JSON.stringify(x.fiche)), enAction: '', change: '', aReprendre: '', aAjuster: '' }; se.fiche.deroule.forEach((d) => { d.id = SQ.newStep().id; }); });
    void e; dlg?.close();
  } }))), actions: [{ label: 'Fermer' }] }); };
  return h('div', { class: 'sqfiche scroll', 'data-keep': `sq-f-${se.id}` },
    h('div', { class: 'sqfhead' }, h('h2', null, `Séance ${se.n}`),
      se.doneAt ? h('span', { class: 'sqdone big' }, icon('check', 16), `terminée le ${fmtDate(se.doneAt)}`) : null,
      se.doneAt && se.toolsUsed?.length ? h('span', { class: 'muted small' }, `Outils utilisés : ${se.toolsUsed.join(', ')}`) : null, // 3.0 : journal simple
      h('span', { class: 'grow' }),
      btn('Reprendre une séance…', { icon: 'copy', cls: 'small', onClick: copyFrom }),
      btn(se.doneAt ? 'À refaire' : 'Marquer terminée', { icon: se.doneAt ? 'undo' : 'check', cls: 'small', onClick: () => apply(() => { se.doneAt = se.doneAt ? null : todayISO(); }) })),
    h('div', { class: 'sqgrid2' }, SQ.PLAN_FIELDS.slice(0, 2).map(([k, l]) => h('label', { class: 'field' }, l, area(se, k, c, { rows: 2, fid: `f-${k}-${se.id}` })))),
    h('div', { class: 'sqgrid2' }, SQ.FICHE_FIELDS.map(([k, l]) => h('label', { class: 'field' }, l, area(f, k, c, { rows: 2, fid: `f-${k}-${se.id}` })))),
    h('h3', null, 'Déroulé'),
    h('div', { class: 'sqsteps' }, f.deroule.map(step)),
    h('div', { class: 'row wrap' },
      btn('Ajouter une étape', { icon: 'plus', cls: 'small', onClick: () => apply(() => { f.deroule.push(SQ.newStep()); }) }),
      f.deroule.length ? null : btn('Trame type (accueil, échauffement, situation, bilan)', { cls: 'small soft', onClick: () => apply(() => {
        f.deroule.push(...[['5′', 'Accueil, appel, sécurité'], ['10′', 'Échauffement'], ['20′', 'Situation d\'apprentissage'], ['5′', 'Bilan avec les élèves']].map(([t, q]) => ({ ...SQ.newStep(), temps: t, quoi: q })));
      }) })),
    h('h3', null, 'Bilan'),
    h('div', { class: 'sqgrid2' }, SQ.BILAN_FIELDS.map(([k, l]) => h('label', { class: 'field' }, l, area(f, k, c, { rows: 2, fid: `f-${k}-${se.id}` })))),
    h('p', { class: 'muted small' }, 'Le brouillon et « Fin de séance » de la Séance du jour remplissent le bilan ; « À ajuster » s\'affiche à la séance suivante.'));
}

// ---------- Import ----------
async function importSeq(c) {
  const file = await pickFile('.json,application/json,.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document');
  if (!file) return;
  let list; let profile = null;
  try {
    if (/\.docx$/i.test(file.name)) {
      // 2.2 : Trame EPS remplie sur ordinateur (Google Docs › Télécharger › Microsoft Word)
      const r = trameToSequence(await readDocxTables(await file.arrayBuffer()));
      list = [{ activity: r.activity, level: r.level, sequence: r.sequence }]; profile = r.profile;
    } else list = SQ.parseSequenceFile(JSON.parse(await file.text()));
  } catch (e) { toast(e.message || 'Fichier illisible.'); return; }
  const { cls, act } = c;
  const lv = cls.level;
  const pick = list.find((x) => x.level === lv && SQ.isFilled(x.activity) && x.activity.toLowerCase() === act.name.toLowerCase()) || list.find((x) => x.level === lv) || list[0];
  if (act.sequence && !(await confirmDialog(`Remplacer la séquence actuelle de ${act.name} par celle du fichier (${pick.activity || '?'} ${pick.level || ''}, ${pick.sequence.seances.length} séances) ?`, 'Remplacer', { danger: true }))) return;
  const old = act.sequence;
  act.sequence = pick.sequence;
  // caractéristiques de la classe : seulement les cases encore vides
  if (profile) { const P = SQ.profileOf(cls); for (const [k, v] of Object.entries(profile)) if (v && !String(P[k] || '').trim()) P[k] = v; }
  await c.save(); render();
  toast(`Séquence importée : ${pick.sequence.seances.length} séances.`, { action: old ? 'Annuler' : null, ms: 8000, onAction: async () => { act.sequence = old; await c.save(); render(); } });
}
