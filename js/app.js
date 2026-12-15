// État global de l'application, routeur minimal et rendu.
import { h, icon, popMenu, hasDialog, closeTopDialog, closeAllOverlays, toast } from './ui/dom.js';

export const app = {
  repo: null,
  route: { name: 'home' },
  stack: [], // historique unique des écrans (Retour = écran précédent, partout)
  tabs: null, // onglets de l'écran affiché : { first } (Retour ramène d'abord à l'onglet principal)
  views: {},
  sync: null, // contrôleur de synchronisation (voir sync/controller.js)
  syncState: 'local',
};

let root;
export const registerView = (name, fn) => { app.views[name] = fn; };

export function mount(el) {
  root = el;
  // Suivi des champs « tapés mais pas encore validés » (data-fid) pour ne jamais perdre une saisie lors d'un re-rendu.
  // La phase de capture garantit que le drapeau est retiré AVANT le traitement de la validation par le champ.
  el.addEventListener('input', (e) => { if (e.target.dataset?.fid) e.target.dataset.dirty = '1'; });
  // Un champ « brouillon » (data-draft) n'a pas de validation propre : son texte n'existe que dans la page
  // jusqu'à l'action explicite (ex. bouton Ajouter). Un simple changement de focus ne le « valide » donc pas.
  el.addEventListener('change', (e) => { const d = e.target.dataset; if (d?.fid && !('draft' in d)) delete d.dirty; }, true);
  // 2.6 : l'élément touché est mémorisé pour le « faire pulser » s'il change (voir motion())
  el.addEventListener('pointerdown', (e) => {
    const t = e.target.closest?.('button, [role="button"], td.cell');
    tap = t && el.contains(t) ? { path: pathOf(t), cls: t.className, txt: t.textContent, svg: t.querySelector('svg')?.innerHTML || '', at: Date.now() } : null;
    setAnchor(e.target);
  }, true);
  // 2.9 : après un toucher, l'élément touché est remis à sa place (même si quelque chose s'ajoute au-dessus)
  el.addEventListener('click', () => { requestAnimationFrame(holdAnchor); setTimeout(holdAnchor, 120); setTimeout(holdAnchor, 400); }, true);
  // un geste de défilement de l'utilisateur annule le recalage
  for (const ev of ['wheel', 'touchmove']) el.addEventListener(ev, () => { anchor = null; }, { passive: true, capture: true });
}

/** 2.9 : un texte marqué .fit rétrécit pour tenir dans son cadre (jamais sous 10 px). */
export function fitTexts(scope = root) {
  for (const el of scope.querySelectorAll('.fit')) {
    el.style.fontSize = '';
    let size = parseFloat(getComputedStyle(el).fontSize);
    while (size > 10 && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1)) { size -= 1; el.style.fontSize = `${size}px`; }
  }
}
globalThis.addEventListener?.('resize', () => { if (root) fitTexts(); });

// ---------- 2.9 · Écran stable : l'élément touché reste au même endroit de l'écran ----------
let anchor = null;
const ANCHOR_SEL = 'button, [role="button"], td, label, a, .listrow, .sescard, .st, input, select';
const routeKey = () => { const { tab, name, id, classId, actId, sid } = app.route; return JSON.stringify([name, tab, id, classId, actId, sid]); };
// la ligne (ou carte) qui contient l'élément : son début de texte et la place de l'élément dedans
const CTX_SEL = '.listrow, tr, li, .sescard, .panel, section';
const ctxOf = (t) => { const c = t.parentElement?.closest(CTX_SEL); if (!c) return ''; const same = [...c.querySelectorAll(t.tagName)].filter((x) => sigOf(x) === sigOf(t)); return `${c.textContent.trim().slice(0, 24)}#${same.indexOf(t)}`; };
const sigOf = (t) => `${t.tagName}|${typeof t.className === 'string' ? t.className.replace(/\b(on|sel|active|current|pulse)\b/g, '').trim() : ''}`;
function setAnchor(target) {
  const t = target?.closest?.(ANCHOR_SEL);
  if (!t || !root.contains(t) || t.closest('.topbar, .dlg')) { anchor = null; return; }
  anchor = { el: t, sig: sigOf(t), txt: t.textContent.trim().slice(0, 60), ctx: ctxOf(t), y: t.getBoundingClientRect().top, route: routeKey(), at: Date.now() };
}
const scrollerOf = (el) => {
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY;
    if ((o === 'auto' || o === 'scroll') && p.scrollHeight > p.clientHeight + 1) return p;
  }
  return document.scrollingElement;
};
/** Retrouve l'élément touché après un nouveau dessin : même genre, même texte (sinon le plus proche de sa place). */
function anchorNow() {
  if (anchor.el.isConnected) return anchor.el;
  let best = null, dist = Infinity;
  for (const x of root.querySelectorAll(ANCHOR_SEL)) {
    if (sigOf(x) !== anchor.sig) continue;
    const same = (x.textContent.trim().slice(0, 60) === anchor.txt ? 1 : 0) + (anchor.ctx && ctxOf(x) === anchor.ctx ? 2 : 0);
    const d = Math.abs(x.getBoundingClientRect().top - anchor.y) - same * 1e6;
    if (d < dist) { dist = d; best = x; }
  }
  return best;
}
export function holdAnchor() {
  if (!anchor || Date.now() - anchor.at > 1500 || routeKey() !== anchor.route) return;
  const el = anchorNow();
  if (!el) return;
  const dy = el.getBoundingClientRect().top - anchor.y;
  if (Math.abs(dy) < 1) return;
  const sc = scrollerOf(el);
  sc.scrollTop += dy;
}

// ---------- 2.6 · Mouvement : pulsation, icône qui se transforme, entrée en balayage ----------
// Règles : plus une action est fréquente, moins elle est animée (une pulsation de 0,25 s) ; seuls les changements
// d'écran font entrer les cartes. « Réduire les animations » (Réglages) et le réglage du système coupent tout (CSS).
let tap = null, lastScreen = '';
const pathOf = (el) => { const p = []; for (let x = el; x && x !== root; x = x.parentElement) p.unshift([...x.parentElement.children].indexOf(x)); return p; };
const atPath = (p) => { let x = root; for (const i of p) { x = x?.children[i]; if (!x) return null; } return x; };
const once = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); el.addEventListener('animationend', () => el.classList.remove(cls), { once: true }); };
function motion() {
  const { tab: _t, ...r } = app.route;
  const key = JSON.stringify(r);
  if (key !== lastScreen) { lastScreen = key; tap = null; return; } // 2.7.1 : nouvel écran sans animation (balayage retiré)
  if (!tap || Date.now() - tap.at > 1500) return;
  const el = atPath(tap.path); const t = tap; tap = null;
  if (!el || el.closest('.dlg')) return;
  const svg = el.querySelector('svg');
  if (svg && t.svg && svg.innerHTML !== t.svg && el.textContent === t.txt) once(svg, 'morph'); // l'icône se transforme
  else if (el.className !== t.cls || el.textContent !== t.txt) once(el, 'pulse'); // l'élément grossit un instant : « enregistré »
}

// ---------- Bouton « Précédent » (tablette Samsung) ----------
// Précédent remonte d'un niveau (fiche élève → tableau → accueil ; réglages → accueil) au lieu de fermer l'application.
// Au niveau de l'accueil, un 1er appui prévient, un 2e appui quitte.

/** Remonte d'un niveau. Renvoie false si on est déjà à l'accueil (rien à faire). */
export function goBack() {
  if (app.route.name === 'selfEval') { app.selfEvalBack?.(); return true; } // mode élève : jamais de sortie par Précédent
  const drw = document.querySelector('.drawerwrap'); // 2.4 : menu ☰ ouvert → on le ferme
  if (drw) { drw.remove(); return true; }
  if (hasDialog()) { closeTopDialog(); return true; }
  const sheet = root?.querySelector('[data-sheet-close]'); // 2.2 : panneau de saisie d'un élève ouvert → retour à la liste
  if (sheet) { sheet.click(); return true; }
  // 2.3 : page d'une classe : onglet ouvert → Carnet de bord → accueil
  if (app.route.name === 'classPage') {
    if (app.tabs && app.route.tab && app.route.tab !== app.tabs.first) { const { name: _n, tab: _t, ...p } = app.route; go('classPage', { ...p, tab: app.tabs.first }, { isBack: true }); }
    else go('home', {}, { isBack: true });
    return true;
  }
  if (app.tabs && app.route.tab && app.route.tab !== app.tabs.first) { back(); return true; } // onglet secondaire → onglet principal
  // 2.2 : l'application ne se ferme que depuis l'accueil (la page d'une classe revient à l'accueil).
  if (app.route.name === 'home') return false;
  const b = [...(root?.querySelectorAll('[data-back]') || [])].at(-1); // le plus « profond » dans la page
  if (b && !b.disabled) { b.click(); return true; }
  back(); // écran sans bouton Retour visible : on remonte quand même, jamais de fermeture
  return true;
}

export function initBack() {
  try {
    history.replaceState({ base: 1 }, '');
    history.pushState({ guard: 1 }, '');
  } catch { return; }
  window.addEventListener('popstate', (e) => {
    if (!e.state?.base) return;
    if (goBack()) { try { if (history.state?.base) history.pushState({ guard: 1 }, ''); } catch { /* ignore */ } }
    else toast('Appuyez encore une fois sur Précédent pour quitter.', { ms: 2500 });
  });
}

const snap = (r) => { try { return JSON.parse(JSON.stringify(r)); } catch { return { name: r.name }; } };
const same = (a, b) => JSON.stringify(snap(a)) === JSON.stringify(snap(b));
const IDS = ['id', 'setId', 'sid', 'tid', 'icId'];
/** Même écran : simple changement d'onglet, ou fiche « sœur » (dupliquée, leçon suivante…) → remplace au lieu d'empiler. */
const onlyTab = (a, b) => {
  if (a.name !== b.name) return false;
  const keys = new Set([...Object.keys(snap(a)), ...Object.keys(snap(b))]);
  const diff = [...keys].filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
  return diff.every((k) => k === 'tab' || (IDS.includes(k) && a[k] && b[k]));
};
/** Écrans de passage (éditeurs, création) : jamais gardés dans l'historique. */
const TRANSIENT = new Set(['classEdit', 'modelEdit', 'import', 'selfEval']);
const transient = (r) => TRANSIENT.has(r.name) || !!r.setup;
/** next est le « parent » de cur (même outil, moins de détail : la liste après la fiche) : on remonte, on n'empile pas. */
const isParent = (next, cur) => next.name === cur.name && Object.keys(snap(next)).every((k) => JSON.stringify(cur[k]) === JSON.stringify(next[k])) && Object.keys(snap(cur)).filter((k) => JSON.stringify(cur[k]) !== JSON.stringify(next[k])).every((k) => next[k] == null && [...IDS, 'direct', 'latest'].includes(k));

/**
 * Change d'écran. L'écran quitté est mémorisé (sauf retour, remplacement, simple changement d'onglet).
 * Revenir à un écran déjà dans l'historique coupe l'historique à cet endroit : aucune boucle possible.
 */
export function go(name, params = {}, { replace = false, isBack = false } = {}) {
  isBack ||= app.backing;
  const next = { name, ...params };
  const cur = app.route;
  // 3.1 : dans un même outil ouvert depuis la Séance du jour, on reste dans le contexte de la séance
  if (cur?.td && name === cur.name && !('td' in params) && params.classId === cur.classId) next.td = cur.td;
  if (name === 'home') app.stack.length = 0;
  else if (!isBack && !replace && cur && !transient(cur) && !same(cur, next) && !onlyTab(cur, next) && !isParent(next, cur)) {
    const i = app.stack.findIndex((x) => same(x, next) || onlyTab(x, next));
    if (i >= 0) app.stack.length = i;
    else {
      const j = app.stack.findIndex((x) => same(x, cur) || onlyTab(x, cur)); // chaque écran une seule fois
      if (j >= 0) app.stack.length = j;
      app.stack.push(snap(cur)); if (app.stack.length > 40) app.stack.shift();
    }
  }
  // l'écran d'arrivée ne figure jamais lui-même en haut de l'historique
  while (app.stack.length && (same(app.stack.at(-1), next) || onlyTab(app.stack.at(-1), next))) app.stack.pop();
  if (cur?.name !== name || !same(cur, next)) closeAllOverlays();
  // 1.13 : actualiser la page ramène au même écran (avec son historique) ; jamais au milieu d'un éditeur
  if (!transient(next)) { try { localStorage.setItem('eps-route', JSON.stringify({ route: snap(next), stack: app.stack.map(snap), at: Date.now() })); } catch { /* */ } }
  app.route = next;
  app.onRoute?.(app.route);
  try {
    // Bouton « Précédent » de la tablette : on garde toujours une entrée « garde » devant l'entrée de base
    if (history.state?.base) history.pushState({ guard: 1 }, '', '#' + name);
    else history.replaceState(history.state ?? { guard: 1 }, '', '#' + name);
  } catch { /* ignore */ }
  try {
    // mémorise l'évaluation ouverte pour y revenir après un rechargement accidentel
    if (name === 'eval') localStorage.setItem('eps-last-route', JSON.stringify({ name, id: params.id }));
    else localStorage.removeItem('eps-last-route');
  } catch { /* stockage indisponible : sans importance */ }
  render();
}

/** Écran à rouvrir après une actualisation (moins de 12 h), sinon null. */
export function savedRoute() {
  try {
    const x = JSON.parse(localStorage.getItem('eps-route') || 'null');
    if (!x?.route?.name || !app.views[x.route.name] || Date.now() - (x.at || 0) > 12 * 3600e3) return null;
    return x;
  } catch { return null; }
}

/** Retour : depuis un onglet secondaire, l'onglet principal du même écran (2.0) ;
 *  sinon l'écran précédent de l'historique ; sinon fallback (ou l'accueil). */
/**
 * 2.4 · Arborescence : le parent d'un écran (Précédent remonte d'un niveau, quel que soit le chemin suivi).
 * Outil d'une classe → page de la classe ; outil libre → accueil (Outils) ; page d'une classe → accueil.
 * null : pas de règle d'arbre (écrans de réglages…), on suit l'historique.
 */
export function treeParent(r) {
  if (r.name === 'home') return null;
  if (r.name === 'classPage') return { name: 'home' };
  if (r.name === 'tournoi' && r.scope === 'ic' && r.icId) return { name: 'interclasses', list: true }; // 2.7.1 : les scores sont l'onglet principal → liste des interclasses
  if (r.classId && r.from === 'classPage') return { name: 'classPage', id: r.classId };
  if (r.from === 'home') return { name: 'home', tab: 'tools' };
  return null;
}
const CARD_PARAM = { tables: 'sid', rings: 'sid', equipes: 'setId', classPage: 'team' }; // 2.9 : classPage = équipe AS ouverte
const SESSION_TOOLS = new Set(['terrains', 'kivaou', 'montee', 'vma']);
export function back(fallback) {
  if (app.tabs && app.route.tab && app.route.tab !== app.tabs.first) { const { name, tab: _t, ...p } = app.route; go(name, p); return; }
  // 2.7.1 : outil ouvert depuis la Séance du jour → retour à la Séance du jour
  if (app.route.td && app.route.classId) { go('classPage', { id: app.route.classId, tab: 'today' }, { isBack: true }); return; }
  // 2.4 : un onglet temporaire (instance ouverte) ramène à l'accueil de l'outil
  // 2.8 : pour tous les outils à cartes (Tables, Rings, Équipes compris) ; outils « à séance » : séance en cours → 🏠 Accueil
  for (const k of ['iid', 'tid', CARD_PARAM[app.route.name]].filter(Boolean)) if (app.route[k] && app.route.name !== 'interclasses' && app.route.scope !== 'ic') { const { name, [k]: _x, tab: _t, direct: _d, ...p } = app.route; go(name, p, { isBack: true }); return; }
  if (SESSION_TOOLS.has(app.route.name) && app.route.tab !== 'seances') { const { name, tab: _t, ...p } = app.route; go(name, { ...p, tab: 'seances' }, { isBack: true }); return; }
  // navigation interne d'un outil (même écran, autre fiche) : on suit l'historique ; sinon on remonte l'arbre
  const top = app.stack.at(-1);
  const par = treeParent(app.route);
  if (par && !(top && top.name === app.route.name)) {
    // on reprend l'entrée de l'historique qui correspond au parent (elle garde l'onglet ouvert), sinon le parent seul
    let i = app.stack.length - 1;
    while (i >= 0 && !(app.stack[i].name === par.name && (par.id == null || app.stack[i].id === par.id) && (par.icId == null || app.stack[i].icId === par.icId) && (!par.list || !app.stack[i].icId))) i--;
    const target = i >= 0 ? app.stack[i] : (({ list: _l, ...p }) => p)(par);
    app.stack.length = Math.max(0, i);
    const { name, ...p } = target; go(name, p, { isBack: true }); return;
  }
  const prev = app.stack.pop();
  if (prev) { const { name, ...p } = prev; go(name, p, { isBack: true }); }
  else { app.backing = true; try { fallback ? fallback() : go('home'); } finally { app.backing = false; } }
}

/** Re-rend la vue courante en conservant la position de défilement des zones [data-keep]. */
export function render() {
  const keep = {};
  root.querySelectorAll('[data-keep]').forEach((el) => { keep[el.dataset.keep] = [el.scrollLeft, el.scrollTop]; });
  // Champ en cours de saisie (repéré par data-fid) : on le retrouve après le re-rendu, avec son texte
  const ae = document.activeElement;
  const fid = ae && root.contains(ae) ? ae.dataset?.fid : null;
  const typed = fid ? { value: ae.value, from: ae.selectionStart, to: ae.selectionEnd } : null;
  const dirty = [...root.querySelectorAll('[data-fid][data-dirty]')].map((e) => [e.dataset.fid, e.value]);
  const fn = app.views[app.route.name];
  app.tabs = null; // l'écran déclare ses onglets pendant le rendu (kit.tabOf)
  app.beforeRender?.();
  let view;
  try {
    view = fn ? fn(app.route) : h('p', null, 'Écran inconnu.');
  } catch (e) {
    console.error(e);
    view = h('div', { class: 'fatal' }, h('h2', null, 'Une erreur est survenue'), h('pre', null, String(e.stack || e)),
      h('button', { class: 'btn primary', onClick: () => go('home') }, 'Retour à l\'accueil'));
  }
  root.replaceChildren(view);
  app.afterRender?.();
  try { app.decorate?.(view, app.route); } catch (e) { console.warn(e); }
  root.querySelectorAll('[data-keep]').forEach((el) => {
    const k = keep[el.dataset.keep];
    if (k) { el.scrollLeft = k[0]; el.scrollTop = k[1]; }
  });
  for (const [id, value] of dirty) {
    const el = root.querySelector(`[data-fid="${CSS.escape(id)}"]`);
    if (el) { if (el.value !== value) el.value = value; el.dataset.dirty = '1'; } // saisie non encore validée
  }
  if (fid) {
    const el = root.querySelector(`[data-fid="${CSS.escape(fid)}"]`);
    if (el) {
      el.focus({ preventScroll: true });
      try { el.setSelectionRange(typed.from, typed.to); } catch { /* champ sans sélection */ }
    }
  }
  markScrollers();
  fitTopbars();
  fitTexts();
  holdAnchor(); // 2.9 : écran stable
  try { motion(); } catch { /* jamais bloquant */ }
  updateSyncChips();
}

/**
 * 2.6 · Règle 1 de la charte : la barre du haut tient sur une ligne, titre lisible.
 * Quand la place manque, les boutons de la barre passent un à un dans le menu ⋮ (le bouton principal en dernier).
 * Le menu les reprend en tête (dom.popMenu lit `topbar.folded`).
 */
export function fitTopbars() {
  for (const bar of root.querySelectorAll('.topbar')) {
    bar.querySelectorAll(':scope > .folded').forEach((b) => b.classList.remove('folded'));
    bar.querySelector(':scope > .automore')?.remove();
    bar.folded = [];
    const title = bar.querySelector(':scope > .grow');
    const btns = [...bar.querySelectorAll(':scope > button.btn')].sort((a, b) => a.classList.contains('primary') - b.classList.contains('primary'));
    if (!title || !btns.length) continue;
    const min = innerWidth < 600 ? 120 : 220;
    const tight = () => title.getBoundingClientRect().width < min || bar.scrollWidth > bar.clientWidth + 1 || bar.offsetHeight > 76;
    // sur téléphone, un seul bouton visible (le principal) ; ailleurs, tout ce qui tient
    const keep = innerWidth < 600 ? 1 : btns.length;
    for (const b of btns) {
      if (!tight() && btns.length - bar.folded.length <= keep) break;
      b.classList.add('folded'); bar.folded.push(b);
    }
    if (bar.folded.length && !bar.querySelector(':scope > .iconbtn.boxed')) {
      const more = h('button', { type: 'button', class: 'iconbtn boxed automore', 'aria-label': 'Plus d\'actions', title: 'Plus d\'actions', onClick: () => popMenu(more, []) }, icon('more', 22));
      bar.append(more);
    }
  }
}
let fitT = 0;
globalThis.addEventListener?.('resize', () => { clearTimeout(fitT); fitT = setTimeout(() => root && fitTopbars(), 120); });

/** 2.5 · Barres et onglets qui défilent (téléphone) : l'onglet actif est montré, un fondu signale la suite. */
function markScrollers() {
  for (const el of root.querySelectorAll('.toolbar, .seg')) {
    const ovf = el.scrollWidth > el.clientWidth + 1;
    el.classList.toggle('ovf', ovf);
    if (!ovf) continue;
    const on = el.querySelector(':scope > button.on, :scope > .seg > button.on');
    if (on) { const x = on.getBoundingClientRect().left - el.getBoundingClientRect().left + el.scrollLeft; el.scrollLeft = Math.max(0, x - (el.clientWidth - on.offsetWidth) / 2); }
    const end = () => { el.classList.toggle('atend', el.scrollLeft + el.clientWidth >= el.scrollWidth - 2); el.classList.toggle('mid', el.scrollLeft > 2); };
    end(); el.addEventListener('scroll', end, { passive: true });
  }
}

// ---------- Pastille de synchronisation ----------

const SYNC_LABELS = {
  local: ['Local uniquement', 'gray'],
  synced: ['Synchronisé', 'green'],
  pending: ['Modifications en attente', 'amber'],
  syncing: ['Synchronisation en cours…', 'blue'],
  error: ['Erreur de synchronisation', 'red'],
  offline: ['Hors connexion', 'gray'],
  reconnect: ['Toucher pour reconnecter', 'amber'], // 2.5 : session Google expirée (1 h sans serveur)
};

export function syncChip() {
  const chip = h('button', { type: 'button', class: 'syncchip', onClick: () => (app.syncState === 'reconnect' ? app.sync.connect() : go('settings', { tab: 'data' })) });
  paintChip(chip);
  return chip;
}

function paintChip(chip) {
  const pending = app.repo?.pendingCount() ?? 0;
  let st = app.syncState;
  if (st === 'synced' && pending > 0) st = 'pending';
  const [label, color] = SYNC_LABELS[st] || SYNC_LABELS.local;
  chip.className = `syncchip ${color}${chip.dataset.mini ? ' mini' : ''}`; // 2.8 : « mini » = le point seul, dans la barre de chaque écran
  chip.title = label + (st === 'local' ? ' — touchez pour configurer Google Drive' : '');
  chip.replaceChildren(h('i', { class: 'dot' }), h('span', null, label));
}

export function updateSyncChips() {
  document.querySelectorAll('.syncchip').forEach(paintChip);
}
