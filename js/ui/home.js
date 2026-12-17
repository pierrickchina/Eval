// Accueil : deux onglets « Classes » (tuiles) et « Outils » (outils libres), tri/filtre des classes.
import { app, registerView, go, render, syncChip } from '../app.js';
import { pinnedTools, togglePin, openFreeTool, resumeChip, createDemo, lastTask } from './foundations.js';
import { tabOf, seg } from './kit.js';
import { demoHidden } from './drawer.js';
import { h, btn, icon, openDialog, popMenu, toast, tintVars } from './dom.js';
import { asLogo, openAS } from './asView.js';
import { classIconSvg, classIconOf } from './classIcon.js';
import { fmtDate, todayISO, collator } from '../util.js';
import { duplicateEvaluation } from '../logic/evaluation.js';
import { SCHOOL_LEVELS } from '../data/schema.js';
import { TOOLS, toolColor, activitiesOf, TOOL_SECTIONS, TOOL_GROUPS, activityColor, toolActivityLabel } from '../logic/activities.js';
import { mainAS } from '../logic/as.js';
import { shareBackup, backupText, backupNeedsAttention, changesSinceBackup } from './backup.js';

const F = { level: '' }; // filtre conservé entre deux visites ; l'onglet (Classes / Outils) vit dans la route
const lvIdx = (l) => { const i = SCHOOL_LEVELS.indexOf(l); return i < 0 ? 99 : i; };

registerView('home', (r) => {
  const repo = app.repo;
  const classes = repo.list('classes').filter((c) => !demoHidden(c)); // 3.2 : classes de démonstration cachées
  const evals = repo.list('evaluations').filter((e) => !e.deleted);
  const levels = SCHOOL_LEVELS.filter((l) => classes.some((c) => c.level === l));
  if (F.level && !levels.includes(F.level)) F.level = '';
  const list = classes.filter((c) => !F.level || c.level === F.level).sort((a, b) => lvIdx(a.level) - lvIdx(b.level) || collator.compare(a.name, b.name));

  const TABS = [['classes', 'Classes'], ['tools', 'Outils']];
  const tab = tabOf(r, TABS);
  const tabs = seg(TABS, tab, (k) => go('home', k === 'classes' ? {} : { tab: k }));

  return h('div', { class: 'main' },
    h('div', { class: 'topbar' },
      h('div', { class: 'brand', 'aria-label': 'PEPS' }, h('img', { src: 'icons/logo.svg', alt: '', width: 34, height: 34 }), h('span', null, 'PEPS')),
      h('div', { class: 'grow evtitle' }, h('h1', null, tab === 'classes' ? 'Mes classes' : 'Outils')),
      syncChip(),
      classes.length || evals.length ? backupChip() : null,
      btn('Réglages', { icon: 'gear', onClick: () => go('settings') })),
    h('div', { class: 'toolbar' }, tabs,
      tab === 'classes' && classes.length ? h('select', { 'aria-label': 'Niveau', value: F.level, onChange: (e) => { F.level = e.target.value; render(); } },
        h('option', { value: '' }, 'Tous les niveaux'), levels.map((l) => h('option', { value: l }, l))) : null,
      resumeChip({ compact: true }),
      // 2.1 : fiches « Disciplinaire EPS » et « Blessures EPS » de l'équipe ; 2.8 : un vrai bouton, à droite, séparé des onglets
      h('span', { class: 'grow' }),
      h('button', { type: 'button', class: 'btn fichebtn', 'aria-label': 'Fiches Disciplinaire et Blessures EPS', 'aria-haspopup': 'menu', onClick: (e) => popMenu(e.currentTarget, [
        { label: 'Disciplinaire EPS', onClick: () => showFiche('Disciplinaire EPS', 'img/fiches/disciplinaire.jpg') },
        { label: 'Blessures EPS', onClick: () => showFiche('Blessures EPS', 'img/fiches/blessures.jpg') }]) }, icon('aid', 18), h('span', null, 'Fiches'), icon('down', 16))),
    syncWarn(),
    tab === 'classes' ? classesTab(list, classes, evals) : toolsTab());
});

function classesTab(list, classes, evals) {
  if (!classes.length) {
    return h('div', { class: 'empty' }, h('h2', null, 'Bienvenue 👋'),
      h('p', null, 'Pour commencer, créez vos classes et vos modèles d\'évaluation dans les réglages.'),
      h('div', { class: 'row', style: { justifyContent: 'center', flexWrap: 'wrap' } },
        btn('Ouvrir les réglages', { icon: 'gear', cls: 'primary', onClick: () => go('settings') }),
        btn('Essayer avec une classe de démonstration', { onClick: createDemo })));
  }
  const asCls = mainAS(classes);
  // 2.1 : la classe AS, toujours en bas, avec son logo
  const asCard = h('div', { class: `card big clscard ascard ${asCls ? '' : 'new'}`, role: 'button', tabindex: 0, onClick: () => openAS(), onKeydown: (e) => { if (e.key === 'Enter') openAS(); } },
    // 2.3 : bandeau fin (logo + nom), toujours en bas, logo de la même taille que les icônes des classes
    h('div', { class: 'clshead' }, asLogo(64), h('div', { class: 'body' }, h('div', { class: 't' }, 'Association sportive'),
      asCls ? null : h('div', { class: 'd' }, 'Toucher pour créer la classe AS'))));
  return h('div', { class: 'home-grid scroll grow', 'data-keep': 'home' }, list.filter((c) => !c.as).map((c) => {
    const nEl = c.students.filter((x) => x.active !== false).length;
    const open = () => go('classPage', { id: c.id });
    const lt = lastTask(c);
    const acts = [...activitiesOf(c)].sort((a, b) => last(b) - last(a));
    return h('div', { class: 'card big clscard', role: 'button', tabindex: 0, style: { '--cc': c.color }, onClick: open, onKeydown: (e) => { if (e.key === 'Enter') open(); } },
      h('div', { class: 'clshead' }, classIconSvg(classIconOf(c), 64),
        h('div', { class: 'body' }, h('div', { class: 't' }, c.name),
          h('div', { class: 'd' }, [c.level, `${nEl} élève${nEl > 1 ? 's' : ''}`, acts.length ? `${acts.length} activité${acts.length > 1 ? 's' : ''}` : null].filter(Boolean).join(' · ')))),
      acts.length ? h('div', { class: 'clsacts' }, acts.slice(0, 4).map((a) => h('span', { class: 'clsact', style: { '--ac': activityColor(a) } }, a.name)), acts.length > 4 ? h('span', { class: 'clsact more' }, `+${acts.length - 4}`) : null) : h('div', { class: 'clsacts muted small' }, 'Aucune activité pour l\'instant'),
      lt ? h('button', { type: 'button', class: 'lasttask', onClick: (e) => { e.stopPropagation(); go(lt.route.name, lt.route); } }, icon('resume', 16), h('span', null, lt.label)) : null);
  }), asCard);
}
const last = (a) => Math.max(a.createdAt || 0, ...a.tools.map((t) => t.lastUsed || 0));

/** Outils : Favoris, Pour toutes les activités, Spécifiques à une activité (une seule grille, l'activité écrite sur la tuile). */
function toolsTab() {
  const pins = pinnedTools();
  const tile = ([type, t]) => {
    const pinned = pins.includes(type);
    // 2.3 : sur les tuiles compactes du carnet, abréviations courtes (TT, CO)
    const act = t.free ? toolActivityLabel(type) : toolActivityLabel(type).replace('Tennis de table', 'TT').replace('Course d\'orientation', 'CO');
    const star = t.available && t.free ? h('button', { type: 'button', class: `pinbtn ${pinned ? 'on' : ''}`, 'aria-label': pinned ? 'Retirer des favoris' : 'Mettre en favori (en tête des outils)', 'aria-pressed': String(pinned),
      onClick: async (e) => { e.stopPropagation(); await togglePin(type); render(); } }, icon('heart', 20)) : null; // 2.8 : ♥ (★ reste « dépassé »)
    return h('div', { class: `tooltile big ${t.available ? '' : 'soon'} ${t.available && !t.free ? 'onlycls' : ''}`, role: 'button', tabindex: 0, style: tintVars(toolColor(type)),
      onClick: () => (t.available && t.free ? openFreeTool(type) : toast(t.available ? 'Cet outil s\'ajoute à une activité, dans le carnet d\'une classe.' : `${t.label} : prévu pour plus tard.`)),
      onKeydown: (e) => { if (e.key === 'Enter') e.currentTarget.click(); } },
    h('div', { class: 'tilehead' }, icon(t.icon, t.free ? 34 : 24), star), h('b', null, t.label),
    t.free ? h('span', { class: 'small tsub' }, t.hint) : null,
    act ? h('span', { class: 'tact' }, act) : null);
  };
  const pick = (keys) => keys.filter((k) => TOOLS[k]?.available && !pins.includes(k)).map((k) => [k, TOOLS[k]]);
  const free1st = (a, b) => !!b[1].free - !!a[1].free;
  const specific = [...new Set(TOOL_GROUPS.flatMap((g) => g.tools))];
  // 2.2 : les outils du carnet (non libres) forment une grille compacte sous les outils libres, une ligne par outil
  // 2.4 : deux sections d'outils libres, puis une 3e, repliée, avec tous les outils du carnet de classe (non cliquables)
  const section = (title, items, cls = '') => {
    const free = items.filter(([, t]) => t.free);
    return free.length ? [h('h3', { class: `toolsec ${cls}` }, title), h('div', { class: `tooltiles big ${cls}` }, free.map(tile))] : [];
  };
  const onlyCls = [...pick(TOOL_SECTIONS.all), ...pick(specific)].filter(([, t]) => !t.free);
  return h('div', { class: 'scroll grow listpad', 'data-keep': 'tools' },
    ...section('Favoris', pins.filter((k) => TOOLS[k]).map((k) => [k, TOOLS[k]]), 'fav'),
    ...section('Pour toutes les activités', pick(TOOL_SECTIONS.all).sort(free1st)),
    ...section('Spécifiques à une activité', pick(specific).sort(free1st)),
    onlyCls.length ? h('details', { class: 'clstools' }, h('summary', null, h('b', null, `Outils du carnet de classe (${onlyCls.length})`), h('span', { class: 'muted small' }, ' · à ajouter dans le carnet de bord d\'une classe')),
      h('div', { class: 'tooltiles big compact' }, onlyCls.map(tile))) : null,
    h('p', { class: 'muted small' }, 'Les outils libres s\'utilisent sans classe. L\'évaluation, elle, se trouve dans le carnet de bord de chaque classe.'));
}

/** 2.9.1 : Google Drive connecté mais aucune synchro réussie depuis 7 jours ou plus : on le dit clairement (le point gris ne suffit pas). */
export function syncStaleDays(lastSync, t = Date.now()) {
  if (!lastSync) return null; // jamais synchronisé : la première synchro est en route
  const days = Math.floor((t - lastSync) / 86400000);
  return days >= 7 ? days : null;
}
function syncWarn() {
  const s = app.sync;
  const days = s?.connected ? syncStaleDays(app.repo.getMeta('lastSync', 0)) : null;
  if (days == null) return null;
  return h('button', { type: 'button', class: 'syncwarn', onClick: () => (app.syncState === 'reconnect' ? s.connect() : s.syncNow({ manual: true })) },
    icon('cloud', 20), h('span', null, h('b', null, `Pas synchronisé avec Google Drive depuis ${days} jours.`), ' Vos données ne sont que dans cet appareil. Toucher pour synchroniser.'));
}

/** Sauvegarde : une petite pastille dans la barre principale, juste avant « Réglages » (orange si une sauvegarde est conseillée). */
function backupChip() {
  const warn = backupNeedsAttention(), n = changesSinceBackup();
  const short = backupText().replace('Dernière sauvegarde : ', '').replace('Aucune sauvegarde pour l\'instant', 'jamais sauvegardé');
  return h('button', { type: 'button', class: `backupchip ${warn ? 'warn' : ''}`, title: `${backupText()}${n && warn ? ` · ${n} élément(s) modifié(s) depuis` : ''}. Toucher pour sauvegarder.`,
    onClick: async () => { await shareBackup(); render(); } },
  icon('download', 18), h('span', null, h('b', null, 'Sauvegarder'), h('small', null, short)));
}

// ---------- Duplication ----------

export function duplicateDialog(ev) {
  const repo = app.repo;
  const cls = repo.get('classes', ev.classId);
  const o = { date: todayISO(), groups: true, results: false, sync: !!cls && !cls.deleted };
  const chk = (key, label, hint) =>
    h('label', { class: 'row', style: { alignItems: 'flex-start' } },
      h('input', { type: 'checkbox', checked: o[key], style: { width: '22px', height: '22px', marginTop: '2px' }, onChange: (e) => { o[key] = e.target.checked; } }),
      h('span', null, label, hint ? h('div', { class: 'muted small' }, hint) : null));
  openDialog({
    title: 'Dupliquer l\'évaluation',
    body: [
      h('p', { class: 'muted', style: { margin: 0 } }, `${ev.classInfo.name} · ${ev.model.activity} (${fmtDate(ev.date)})`),
      h('label', { class: 'field' }, 'Date de la nouvelle évaluation', h('input', { type: 'date', value: o.date, onChange: (e) => { o.date = e.target.value || todayISO(); } })),
      chk('groups', 'Reprendre les équipes et groupes de niveau'),
      cls && !cls.deleted ? chk('sync', 'Mettre à jour la liste d\'élèves avec la classe actuelle', 'Inclut les élèves arrivés depuis ; retire ceux qui sont partis.') : null,
      chk('results', 'Copier aussi les résultats et statuts', 'Par défaut, la nouvelle évaluation démarre vide.'),
    ],
    actions: [{ label: 'Annuler' }, { label: 'Dupliquer', primary: true, onClick: async () => {
      const copy = duplicateEvaluation(ev, { date: o.date, cls: o.sync ? cls : null, keepGroups: o.groups, keepResults: o.results, syncStudents: o.sync });
      await repo.save('evaluations', copy);
      go('eval', { id: copy.id, from: 'classPage', classId: ev.classId });
    } }],
  });
}

/** Fiche de l'équipe EPS en grand (image telle quelle). */
function showFiche(title, src) {
  openDialog({ title, wide: true, body: h('img', { src, alt: title, class: 'fichebig' }), actions: [{ label: 'Fermer', primary: true }] });
}
