// 2.4 · Menu ☰ : un tiroir qui glisse depuis la gauche, par-dessus l'écran.
// En haut : Accueil, les classes, l'AS, les outils libres. En bas : « Vous êtes ici », le chemin jusqu'à la page actuelle.
import { app, go } from '../app.js';
import { h, icon } from './dom.js';
import { collator } from '../util.js';
import { TOOLS, activitiesOf } from '../logic/activities.js';
import { mainAS } from '../logic/as.js';
import { classIconSvg, classIconOf, asLogo } from './classIcon.js';
import { SCHOOL_LEVELS } from '../data/schema.js';
import { showFirstSteps } from './help.js';
import { getDisplay, setDisplay } from './foundations.js';

/** Libellé de l'outil d'une route (Tournoi, Kivaou…), d'après le registre des outils. */
export function toolOfRoute(name) {
  const k = Object.keys(TOOLS).find((t) => TOOLS[t].route === name || t === name);
  return k ? TOOLS[k].label : null;
}

/**
 * Chemin dans l'arborescence : Accueil › Classe › Activité › Outil › Onglet.
 * Chaque étape : { label, go() }.
 */
export function pathOf(route = app.route) {
  const out = [{ label: 'Accueil', icon: 'home', go: () => go('home') }];
  const cid = route.name === 'classPage' ? route.id : route.classId;
  const cls = cid ? app.repo.get('classes', cid) : null;
  if (cls) {
    out.push({ label: cls.as ? 'Association sportive' : cls.name, go: () => go('classPage', { id: cls.id }) });
    const act = route.actId ? activitiesOf(cls).find((a) => a.id === route.actId) : null;
    if (act) out.push({ label: act.name.replace(/\s*·\s*AS$/, ''), go: () => go('classPage', { id: cls.id }) });
  } else if (route.name !== 'home' && route.name !== 'classPage' && toolOfRoute(route.name)) {
    out.push({ label: 'Outils libres', go: () => go('home', { tab: 'tools' }) });
  } else if (['settings', 'actModel', 'modelEdit', 'classEdit', 'import'].includes(route.name)) {
    out.push({ label: 'Réglages', go: () => go('settings') });
  }
  const tool = route.name !== 'classPage' && route.name !== 'home' ? toolOfRoute(route.name) : null;
  if (tool) out.push({ label: tool, go: () => { const { name, tab: _t, ...p } = route; go(name, p); } });
  // onglet ouvert (lu dans l'écran : bouton actif de la ligne d'onglets)
  const tab = document.querySelector('.toolbar .seg > button.on, .toolbar .seg > button[aria-selected="true"]')?.textContent?.trim();
  if (tab && route.tab && out.at(-1).label !== tab) out.push({ label: tab, go: () => {} });
  return out;
}

let open = null;
export function closeDrawer() { open?.remove(); open = null; }

export function openDrawer() {
  closeDrawer();
  const classes = app.repo.list('classes').filter((c) => !c.deleted);
  const lv = (l) => { const i = SCHOOL_LEVELS.indexOf(l); return i < 0 ? 99 : i; };
  const regular = classes.filter((c) => !c.as).sort((a, b) => lv(a.level) - lv(b.level) || collator.compare(a.name, b.name));
  const asCls = mainAS(classes);
  const cur = app.route.name === 'classPage' ? app.route.id : app.route.classId;
  const pick = (fn) => () => { closeDrawer(); fn(); };
  const item = (ic, label, fn, on = false, extra = null) => h('button', { type: 'button', class: `drwitem ${on ? 'on' : ''}`, onClick: pick(fn) }, ic, h('span', null, label), extra);
  const path = pathOf();
  const panel = h('nav', { class: 'drawer', 'aria-label': 'Menu' },
    h('div', { class: 'drwhead' }, h('img', { src: 'icons/logo.svg', alt: '', width: 30, height: 30 }), h('b', null, 'PEPS'),
      h('button', { type: 'button', class: 'iconbtn', 'aria-label': 'Fermer le menu', onClick: closeDrawer }, icon('close', 22))),
    h('div', { class: 'drwscroll' },
      item(icon('home', 22), 'Accueil', () => go('home'), app.route.name === 'home'),
      h('div', { class: 'drwtitle' }, 'Classes'),
      regular.map((c) => item(classIconSvg(classIconOf(c), 28), c.name, () => go('classPage', { id: c.id }), c.id === cur, h('small', null, c.level))),
      asCls ? item(asLogo(28), 'Association sportive', () => go('classPage', { id: asCls.id }), asCls.id === cur) : null,
      h('div', { class: 'drwtitle' }, 'Outils'),
      item(icon('grid', 22), 'Outils libres', () => go('home', { tab: 'tools' }), app.route.name === 'home' && app.route.tab === 'tools'),
      item(icon('gear', 22), 'Réglages', () => go('settings'), app.route.name === 'settings'),
      item(icon('help', 22), 'Premiers pas', showFirstSteps), // 2.8 (P4)
      // 2.8 (P9) : taille du texte à portée de main (aussi dans Réglages › Général)
      h('div', { class: 'drwtitle' }, 'Taille du texte'),
      h('div', { class: 'seg drwtext' }, [['normal', 'Normal'], ['large', 'Grand'], ['xlarge', 'Très grand']].map(([k, l]) => h('button', { type: 'button', class: getDisplay().text === k ? 'on' : '', 'aria-pressed': String(getDisplay().text === k),
        onClick: (e) => { setDisplay({ text: k }); e.currentTarget.parentNode.querySelectorAll('button').forEach((b) => { const on = b === e.currentTarget; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }); } }, l))),
      path.length > 1 ? [h('div', { class: 'drwtitle' }, 'Vous êtes ici'),
        h('div', { class: 'drwpath' }, path.map((p, i) => h('button', { type: 'button', class: `drwstep ${i === path.length - 1 ? 'here' : ''}`, style: { '--d': i }, onClick: pick(p.go) },
          h('span', { class: 'drwdot' }), p.label)))] : null));
  open = h('div', { class: 'drawerwrap', onClick: (e) => { if (e.target === open) closeDrawer(); } }, panel);
  document.body.append(open);
  requestAnimationFrame(() => open?.classList.add('in'));
}

/** Bouton ☰ ajouté au début de chaque bandeau. */
export function menuButton() {
  return h('button', { type: 'button', class: 'iconbtn menubtn', 'aria-label': 'Menu', onClick: openDrawer }, icon('menu', 24));
}
