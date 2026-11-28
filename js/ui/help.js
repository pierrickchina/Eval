// Aide courte (3 lignes) par outil : entrée « Aide » du menu ⋮ de chaque outil.
import { h, openDialog } from './dom.js';
import { TOOLS } from '../logic/activities.js';

export function showHelp(type) {
  const t = TOOLS[type];
  if (!t?.help) return;
  openDialog({ title: t.label, body: h('ul', { class: 'helplist' }, t.help.map((l) => h('li', null, l))), actions: [{ label: 'Compris', primary: true }] });
}

