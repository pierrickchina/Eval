// 2.1 — Modèle d'activité (Réglages › Modèles) : une activité, un onglet par niveau, des sections qui s'ouvrent et se ferment.
// Chaque niveau : évaluations, rôles (Certificat de rôle), équipes / clubs / duos / groupes, sécurité, FPS.
// Quand on crée l'activité dans une classe, les réglages du niveau de la classe sont repris (rôles, équipes).
import { app, registerView, go, render } from '../app.js';
import { h, btn, icon, iconBtn, openDialog, toast, confirmDialog } from './dom.js';
import { toolScreen, inlineEditor, checkRow } from './kit.js';
import { PRESETS, presetOrDefault } from './presets.js';
import { MODEL_LEVELS, actModelOf, saveActModel, emptyLevel, evalModelsFor, actKey } from '../logic/actmodels.js';
import { defaultRoles, KINDS } from '../logic/arbitre.js';
import { secuImages, fpsImages, SECU_GENERALE } from '../data/parcours.js';
import { viewImage } from './sequenceView.js';

const OPEN = new Set(['evals']);

function modelFor(name) {
  return actModelOf(app.repo, name) || { name, levels: {} };
}

registerView('actModel', (r) => {
  const name = r.act || 'Activité';
  const M = modelFor(name);
  // 2.4 : niveaux sans évaluation grisés ; à l'ouverture, le premier niveau qui a une évaluation
  const hasEval = (k) => evalModelsFor(app.repo, name, k).length > 0;
  const tab = MODEL_LEVELS.some(([k]) => k === r.tab) ? r.tab : (MODEL_LEVELS.find(([k]) => hasEval(k)) || MODEL_LEVELS[0])[0];
  M.levels ??= {};
  const L = M.levels[tab] || emptyLevel();
  const commit = async (fn) => { fn(L); M.levels[tab] = L; await saveActModel(app.repo, M); };
  const sec = (id, title, sub, body) => {
    const open = OPEN.has(id);
    return h('section', { class: `panel sqsec ${open ? 'open' : ''}` },
      h('button', { type: 'button', class: 'sqhead', 'aria-expanded': String(open), onClick: () => { if (open) OPEN.delete(id); else OPEN.add(id); render(); } },
        h('h3', null, title, sub ? h('span', { class: 'sqcount' }, sub) : null), icon(open ? 'up' : 'down', 20)),
      open ? body : null);
  };
  const lvLabel = MODEL_LEVELS.find(([k]) => k === tab)[1];

  // Évaluations : les modèles d'évaluation de l'activité pour ce niveau
  const evals = evalModelsFor(app.repo, name, tab);
  const evalBody = [evals.length ? evals.map((m) => h('div', { class: 'listrow' },
    h('div', { class: 'grow' }, h('b', null, m.name), h('div', { class: 'muted small' }, Object.keys(m.levels || {}).join(' · '))),
    btn('Modifier', { cls: 'small', onClick: () => go('modelEdit', { id: m.id }) })))
    : h('p', { class: 'muted small' }, `Aucune grille d'évaluation ${tab === 'np' ? '' : `en ${lvLabel} `}pour cette activité.`),
  h('div', { class: 'row wrap' },
    btn('Nouvelle grille d\'évaluation', { icon: 'plus', cls: 'small', onClick: () => go('modelEdit', { id: null, activity: name }) }),
    btn('Importer un tableau de compétences (CSV / Excel)', { icon: 'upload', cls: 'small', onClick: () => go('import', { activity: name }) }))];

  // Rôles (Certificat de rôle)
  const roles = L.roles || defaultRoles(name);
  // 2.4 : rôles détaillés et en couleurs : type, les 4 niveaux (du plus simple au plus expert), les critères
  const LVC = ['na', 'ec', 'ac', 'de'];
  const rolesBody = [h('div', { class: 'amroles' }, roles.map((ro) => h('article', { class: `amrole k-${ro.kind || 'arbitre'}` },
    h('header', null, h('span', { class: 'amrico' }, icon(KINDS[ro.kind]?.icon || 'whistle', 20)), h('b', null, ro.label), h('span', { class: 'amrkind' }, KINDS[ro.kind]?.label || '')),
    h('div', { class: 'amrlv' }, (ro.levels || []).map((l, i) => h('span', { class: `lvchip ${LVC[i] || ''}` }, h('small', null, String(i + 1)), l))),
    (ro.criteria || []).length ? h('ul', { class: 'amrcrit' }, ro.criteria.map((c) => h('li', null, h('b', null, `${c.name} : `), c.text))) : null))),
  h('div', { class: 'row wrap' }, btn('Modifier les rôles…', { icon: 'edit', cls: 'small', onClick: () => rolesDialog(roles, async (v) => { await commit((x) => { x.roles = v; }); render(); }) }),
    L.roles ? btn('Revenir aux rôles par défaut', { cls: 'small soft', onClick: async () => { await commit((x) => { x.roles = null; }); render(); } }) : null),
  h('p', { class: 'muted small' }, 'Repris dans le Certificat de rôle de l\'activité quand vous la créez dans une classe de ce niveau.')];

  // Équipes : même éditeur que le préréglage Équipes
  const own = !!L.teams;
  const teamsBody = [checkRow('Réglages d\'équipes propres à cette activité', own, async (v) => { await commit((x) => { x.teams = v ? presetOrDefault('equipes') : null; }); render(); },
    own ? '' : ' — sinon le préréglage Équipes de l\'équipe EPS'),
  own && PRESETS.equipes ? inlineEditor(L.teams, PRESETS.equipes.edit, (v) => commit((x) => { x.teams = v; })) : null];

  const secu = [...SECU_GENERALE, ...secuImages(name)];
  const fps = fpsImages(name, tab === 'np' ? null : tab);
  const text = (k, ph) => h('textarea', { class: 'sqta', rows: 3, placeholder: ph, 'data-fid': `am-${k}-${tab}`, value: L[k] || '', onChange: (e) => commit((x) => { x[k] = e.target.value; }) });
  const gallery = (imgs) => (imgs.length ? h('div', { class: 'sqimgs' }, imgs.map((src) => h('button', { type: 'button', class: 'sqimgbtn', onClick: () => viewImage(src) }, h('img', { src, alt: '', loading: 'lazy' })))) : h('p', { class: 'muted small' }, 'Pas de diapositive du Parcours de formation pour cette activité.'));

  const screenNode = toolScreen({ ...r, tab }, { cls: 'actmodel', title: `Modèle · ${name}`, sub: 'Un onglet par niveau', tabs: MODEL_LEVELS, tabsBack: false, fallback: () => go('settings', { tab: 'models' }),
    menu: h('span'),
    body: h('div', { class: 'scroll grow listpad sqpage', 'data-keep': `am-${tab}` },
      sec('evals', 'Évaluations', `${evals.length}`, evalBody),
      sec('roles', 'Rôles (Certificat de rôle)', `${roles.length}`, rolesBody),
      sec('teams', 'Équipes, clubs, duos, groupes', own ? 'propres à l\'activité' : 'préréglage', teamsBody),
      sec('secu', 'Sécurité', secu.length ? 'Parcours de formation' : '', [text('secu', 'Consignes de sécurité à ajouter…'), gallery(secu)]),
      sec('fps', 'Forme de pratique scolaire (FPS)', fps.length ? 'Parcours de formation' : '', [text('fps', 'Détails de la FPS…'), gallery(fps)])) });
  // onglets de niveau : une couleur par niveau, grisés quand il n'y a pas d'évaluation
  screenNode.querySelectorAll('.toolbar .seg button').forEach((b, i) => { const k = MODEL_LEVELS[i]?.[0]; if (!k) return; b.classList.add(`lvtab-${k}`); if (!hasEval(k)) { b.classList.add('noeval'); b.title = 'Pas d\'évaluation pour ce niveau'; } });
  return screenNode;
});

/** Rôles : libellé et 4 niveaux par rôle ; ajouter / retirer un rôle. */
function rolesDialog(roles, onSave) {
  const R = JSON.parse(JSON.stringify(roles));
  const box = h('div', { class: 'col' });
  const paint = () => box.replaceChildren(...R.map((ro, i) => h('div', { class: 'panel', style: { margin: 0 } },
    h('div', { class: 'row' }, h('select', { onChange: (e) => { ro.kind = e.target.value; } }, Object.entries(KINDS).map(([k, v]) => h('option', { value: k, selected: ro.kind === k }, v.label))),
      h('input', { type: 'text', value: ro.label, style: { flex: 1 }, onChange: (e) => { ro.label = e.target.value; } }),
      iconBtn('trash', 'Retirer ce rôle', () => { R.splice(i, 1); paint(); }, 'sm')),
    h('div', { class: 'sqgrid2' }, [0, 1, 2, 3].map((j) => h('input', { type: 'text', placeholder: `Niveau ${j + 1}`, value: ro.levels?.[j] || '', onChange: (e) => { ro.levels ??= []; ro.levels[j] = e.target.value; } }))))),
  btn('Ajouter un rôle', { icon: 'plus', cls: 'small', onClick: () => { R.push({ kind: 'coach', label: 'Coach', levels: ['', '', '', ''], criteria: [] }); paint(); } }));
  paint();
  openDialog({ title: 'Rôles de l\'activité', wide: true, body: box, actions: [{ label: 'Annuler' }, { label: 'Enregistrer', primary: true, onClick: () => onSave(R) }] });
}

/** Nouvelle activité (modèle vide) : demande le nom puis ouvre le modèle. */
export function newActModelDialog() {
  const inp = h('input', { type: 'text', placeholder: 'Badminton, Handball…', autofocus: true });
  openDialog({ title: 'Nouvelle activité', body: h('label', { class: 'field' }, 'Nom de l\'activité', inp), actions: [{ label: 'Annuler' }, { label: 'Créer', primary: true, onClick: async () => {
    const name = inp.value.trim(); if (!name) { toast('Donnez un nom.'); return false; }
    if (!actModelOf(app.repo, name)) await saveActModel(app.repo, { name, levels: {} });
    go('actModel', { act: name });
  } }] });
}
export const deleteActModel = async (name) => {
  if (!(await confirmDialog(`Supprimer les réglages du modèle « ${name} » (rôles, équipes, textes) ? Les grilles d'évaluation restent.`, 'Supprimer', { danger: true }))) return;
  const all = { ...(app.repo.getMeta('actModels', {}) || {}) }; delete all[actKey(name)]; await app.repo.setMeta('actModels', all); render();
};
