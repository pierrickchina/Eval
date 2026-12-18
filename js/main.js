// Point d'entrée : initialisation, écrans, hors connexion (service worker), installation.
import { savedRoute, app, mount, go, render, updateSyncChips, initBack } from './app.js';
import { createStore } from './data/db.js';
import { Repo } from './data/repo.js';
import { h, toast } from './ui/dom.js';
import './ui/home.js';
import './ui/evalView.js';
import './ui/settings.js';
import './ui/modelEditor.js';
import './ui/classEditor.js';
import './ui/importWizard.js';
import './ui/selfEval.js';
import './ui/classesView.js';
import './ui/chronoView.js';
import './ui/teamsView.js';
import './ui/tournoiView.js';
import './ui/ladderView.js';
import './ui/mkView.js';
import './ui/circuitView.js';
import './ui/kivaouView.js';
import './ui/duathlonView.js';
import './ui/kabaddiView.js';
import './ui/monteeView.js';
import './ui/interclassesView.js';
import './ui/arbitreView.js';
import './ui/vmaView.js';
import './ui/rotationView.js';
import './ui/sequenceView.js';
import './ui/actModelView.js';
import './ui/defiView.js';
import './ui/badmintonView.js';
import './ui/strategieView.js';
import './ui/mdView.js';
import './ui/tirsView.js';
import './ui/tourView.js';
import './ui/ult6View.js';
import './ui/acroView.js';
import { noteRoute, applyDisplay, maybeTour, decorateTopbar } from './ui/foundations.js';
import { screenChanged } from './ui/kit.js';
import { resumeRoute } from './ui/selfEval.js';
import { SyncController } from './sync/controller.js';
import { makeSafetyCopy } from './ui/backup.js';
import { ensureActivities } from './logic/activities.js';
import { installLibrary, upgradeLibrary, originalOf } from './data/library.js';
import { defaultLevels } from './data/schema.js';
import { uid, ESSAI } from './util.js';
import { initZoom } from './ui/zoom.js';

// 2.8 · Filet de sécurité : une erreur imprévue est notée et signalée (une fois par minute au plus), l'appli continue
let lastOops = 0;
function oops(e) {
  console.error(e);
  if (Date.now() - lastOops < 60000) return;
  lastOops = Date.now();
  toast('Un petit souci est survenu. Vos données sont enregistrées ; si l\'écran semble bloqué, revenez à l\'accueil.', { ms: 8000 });
}
window.addEventListener('error', (ev) => { if (ev.error) oops(ev.error); }); // les images manquantes n'ont pas d'« error »
window.addEventListener('unhandledrejection', (ev) => oops(ev.reason));

window.__APP_VERSION = '3.5';
applyDisplay(); // taille du texte / contraste choisis dans les réglages
const rootEl = document.getElementById('app');
mount(rootEl);
initZoom(rootEl); // 2.1 : pincement à deux doigts = taille du contenu de l'écran

async function boot() {
  // 2.9.1 : la version d'essai a sa propre base dans la tablette (même adresse que la vraie, donc nom différent)
  if (ESSAI) { document.body.classList.add('essai'); rootEl.before(h('div', { class: 'essai-band' }, 'Version d\'essai : données à part, pas de synchro Drive')); }
  const repo = new Repo(createStore(ESSAI ? 'eps-eval-essai' : 'eps-eval'));
  let lastWriteErr = 0; // 2.8 : enregistrement raté → prévenir (une fois par minute au plus)
  repo.onWriteError = () => { if (Date.now() - lastWriteErr > 60000) { lastWriteErr = Date.now(); toast('Attention : la dernière modification n’a pas pu être enregistrée dans la tablette (mémoire pleine ?). Faites une sauvegarde (Réglages › Sauvegarde).', { ms: 12000 }); } };
  try {
    await repo.init();
  } catch (e) {
    rootEl.replaceChildren(h('div', { class: 'fatal' }, h('h2', null, 'Stockage local indisponible'),
      h('p', null, 'L\'application ne peut pas enregistrer les données dans ce navigateur (mode privé ou stockage bloqué ?).'), h('pre', null, String(e))));
    return;
  }
  app.repo = repo;
  app.sync = new SyncController(repo);
  window.__app = app; // utile pour le dépannage et les tests
  if (PROJ) { startProjection(repo); return; }
  // 3.3 : une fenêtre « vidéoprojecteur » ouverte sur cet ordinateur suit chaque enregistrement (tournois, interclasses)
  try { const bc = new window.BroadcastChannel('peps-proj'); repo.onChange(({ store, id }) => { const rec = store === 'classes' || store === 'freetools' ? repo.get(store, id) : null; if (rec) bc.postMessage({ store, rec }); }); } catch { /* navigateur sans BroadcastChannel */ }

  navigator.storage?.persist?.().catch(() => {});

  // v1.9 : bibliothèque « Projet EPS » (grilles de l'équipe), installée une seule fois, modifiable ensuite.
  try {
    const lo = { uid, defaultLevels, step: (repo.getMeta('settings', {}) || {}).step || 0.5 };
    const up = await upgradeLibrary(repo, lo);
    for (const m of up.pending) {
      toast(`La grille « ${m.activity} » du Projet EPS a changé (fiches élèves). Vous l'aviez modifiée : la remplacer ?`, { ms: 20000, action: 'Remplacer', onAction: async () => { await repo.save('models', originalOf(m, lo)); toast('Grille mise à jour.'); render(); } });
    }
    const n = await installLibrary(repo, { uid, defaultLevels, step: (repo.getMeta('settings', {}) || {}).step || 0.5 });
    if (n && repo.list('evaluations').length) toast(`Nouveau : ${n} modèles d'évaluation du Projet EPS ajoutés (Réglages › Modèles).`, { ms: 8000 });
  } catch (e) { console.warn('Bibliothèque Projet EPS non installée :', e); }

  // Copie de sécurité interne au premier lancement d'une nouvelle version (les données sont intactes à ce stade)
  try {
    const prevVersion = repo.getMeta('appVersion');
    if (prevVersion !== window.__APP_VERSION) {
      // 2.8 (P3) : « Quoi de neuf », une seule fois ; 2.9 : jamais devant les élèves (auto-évaluation, mode élève du circuit) ni sur une autre fenêtre
      const whatsNew = () => {
        if (app.route?.name === 'selfEval' || document.querySelector('.ctquit, .backdrop')) { setTimeout(whatsNew, 4000); return; }
        import('./ui/help.js').then((m) => m.showWhatsNew(window.__APP_VERSION));
      };
      if (prevVersion) setTimeout(whatsNew, 1200);
      if (repo.list('evaluations').length || repo.list('classes').length || repo.list('models').length) await makeSafetyCopy(`avant la version ${window.__APP_VERSION}`);
      await repo.setMeta('appVersion', window.__APP_VERSION);
    }
  } catch (e) { console.warn('Copie de sécurité impossible :', e); }

  // v1.5 : chaque évaluation est rangée dans l'activité de même nom de sa classe ; l'ancien champ « infos » disparaît.
  // Idempotent (rejoué à chaque lancement : répare aussi les données arrivées par import ou synchronisation).
  try {
    const r = ensureActivities(repo.list('classes'), repo.list('evaluations'));
    for (const c of r.classes) await repo.save('classes', c);
    for (const e of r.evals) await repo.save('evaluations', e);
  } catch (e) { console.warn('Rangement des activités impossible :', e); }

  // Préréglages d'avant la 1.12 (« par activité ») : repris une seule fois, s'il n'y en a pas encore de nouveaux.
  try {
    const old = repo.getMeta('teamPresets', null);
    if (old && !repo.getMeta('toolPresets', null)) {
      const out = {};
      for (const k of Object.keys(old)) for (const [t, v] of Object.entries(old[k] || {})) if (t !== 'label' && !out[t]) out[t] = v;
      await repo.setMeta('toolPresets', out);
    }
  } catch (e) { console.warn('Reprise des préréglages impossible :', e); }

  // Reprise de l'évaluation en cours après un rechargement
  let first = { name: 'home' };
  try {
    const last = JSON.parse(localStorage.getItem('eps-last-route') || 'null');
    if (last?.name === 'eval' && repo.get('evaluations', last.id) && !repo.get('evaluations', last.id).deleted) first = last;
  } catch { /* ignore */ }
  initBack();
  app.onRoute = (r) => { screenChanged(r); noteRoute(r); };
  app.decorate = decorateTopbar;
  // 1.13 : après une actualisation, on revient sur le même écran (et son historique pour Retour)
  // (seulement pour une actualisation ; ouvrir l'appli depuis l'écran d'accueil de la tablette part de l'accueil)
  const isReload = (() => { try { return performance.getEntriesByType('navigation')[0]?.type === 'reload'; } catch { return false; } })();
  const saved = isReload ? savedRoute() : null;
  if (first.name === 'home' && saved) { first = saved.route; app.stack = (saved.stack || []).filter((x) => app.views[x.name]); }
  first = resumeRoute() || first; // mode élève actif : on y reste, même après un rechargement
  go(first.name, first, { isBack: true });
  if (first.name === 'home') setTimeout(() => maybeTour(), 400);

  window.addEventListener('online', updateSyncChips);
  window.addEventListener('offline', updateSyncChips);
  window.addEventListener('pagehide', () => repo.flush());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') repo.flush(); });
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); window.__installPrompt = e; });
  window.addEventListener('appinstalled', () => { window.__installPrompt = null; });

  registerServiceWorker();
}

// 3.3 · Fenêtre du vidéoprojecteur (ordinateur) : lecture seule, rien n'est enregistré ici ; elle reçoit les changements de la fenêtre principale.
const PROJ = (() => { try { const q = new window.URLSearchParams(location.search).get('proj'); return q ? JSON.parse(q) : null; } catch { return null; } })();
function startProjection(repo) {
  repo.save = () => Promise.resolve(); // jamais d'écriture depuis cette fenêtre
  repo.setMeta = () => Promise.resolve();
  document.body.classList.add('proj');
  document.title = 'PEPS · vidéoprojecteur';
  try { new window.BroadcastChannel('peps-proj').onmessage = (e) => { const { store, rec } = e.data || {}; if (repo.data[store] && rec?.id) { repo.data[store].set(rec.id, rec); render(); } }; } catch { /* */ }
  app.route = PROJ;
  render();
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || !/^https:|^http:\/\/localhost|^http:\/\/127\./.test(location.href)) return;
  navigator.serviceWorker.register('sw.js').then((reg) => {
    const offer = (worker) => toast('Une nouvelle version est disponible.', {
      action: 'Mettre à jour', ms: 60000,
      onAction: () => worker.postMessage('SKIP_WAITING'),
    });
    if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w); });
    });
  }).catch((e) => console.warn('Service worker non enregistré :', e));
  // Rechargement uniquement lors d'une MISE À JOUR acceptée par l'utilisateur, jamais à la 1re installation
  // (où le service worker prend simplement le contrôle de la page sans rien changer).
  const hadController = !!navigator.serviceWorker.controller;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    reloading = true;
    location.reload();
  });
}

boot();
