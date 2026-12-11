// Fiches Duathlon : affichage des fiches élèves 4e / 3e importées (images), rien d'autre.
// Les élèves remplissent les fiches papier ; la note se calcule dans l'évaluation.
import { app, registerView } from '../app.js';
import { h } from './dom.js';
import { toolScreen, toolMenu } from './kit.js';

registerView('duathlon', (r) => {
  const cls = r.classId ? app.repo.get('classes', r.classId) : null;
  const grades = cls?.level === '3e' ? ['3e', '4e'] : ['4e', '3e']; // l'onglet principal = le niveau de la classe
  const grade = grades.includes(r.tab) ? r.tab : grades[0];
  return toolScreen(r, { cls: 'duathlon', title: 'Fiches Duathlon', sub: `Fiches élèves ${grade}`, tabs: grades.map((g) => [g, g]), menu: toolMenu({ help: 'duathlon' }),
    body: h('div', { class: 'scroll grow', 'data-keep': 'du' },
      h('div', { class: 'duimgs' }, [1, 2].map((p) => h('figure', null,
        h('img', { src: `img/duathlon/fiche-${grade}-${p}.jpg`, alt: `Fiche duathlon ${grade}, page ${p}`, loading: 'lazy' }))))) });
});
