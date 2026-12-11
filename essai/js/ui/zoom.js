// 2.1 — Pincement à deux doigts : agrandit ou réduit le contenu de l'écran en cours (pas le bandeau ni les onglets).
// La taille est retenue pour chaque écran (et chaque onglet) sur cette tablette. Le zoom natif du navigateur est bloqué
// pour que chaque écran continue de tenir sur une seule page.
import { app } from '../app.js';
import './kit.js'; // kit.js pose ses crochets beforeRender / afterRender avant nous
import { toast } from './dom.js';

const KEY = 'eps-zoom';
const MIN = 0.8, MAX = 1.8;
let store = {};
try { store = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { store = {}; }

/** Clé de l'écran : nom de l'écran + onglet (ex. « classPage:today »). */
export const zoomKey = (r = app.route) => `${r.name}:${r.tab || ''}`;
export const zoomOf = (r = app.route) => store[zoomKey(r)] || 1;

let root = null;
function apply(z = zoomOf()) {
  if (!root) return;
  if (Math.abs(z - 1) < 0.01) root.style.removeProperty('--uz'); else root.style.setProperty('--uz', String(z));
}
function save(z) {
  const k = zoomKey();
  if (Math.abs(z - 1) < 0.03) delete store[k]; else store[k] = Math.round(z * 20) / 20;
  try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* stockage plein : sans importance */ }
}

export function initZoom(el) {
  root = el;
  const prev = app.afterRender;
  app.afterRender = () => { prev?.(); apply(); };
  let start = null; // { d, z }
  const dist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  el.addEventListener('touchstart', (e) => {
    if (e.touches.length === 2 && !document.querySelector('dialog[open], .dlg-wrap')) start = { d: dist(e.touches), z: zoomOf(), cur: zoomOf() };
  }, { passive: true });
  el.addEventListener('touchmove', (e) => {
    if (!start || e.touches.length !== 2) return;
    e.preventDefault();
    const z = Math.min(MAX, Math.max(MIN, start.z * (dist(e.touches) / start.d)));
    start.cur = z; apply(z);
  }, { passive: false });
  const end = () => {
    if (!start) return;
    const { z: z0, cur } = start; start = null;
    if (Math.abs(cur - z0) < 0.03) { apply(z0); return; }
    save(cur); apply();
    toast(`Taille de cet écran : ${Math.round(zoomOf() * 100)} %`, { action: 'Rétablir', ms: 4000, onAction: () => { save(1); apply(); } });
  };
  el.addEventListener('touchend', end, { passive: true });
  el.addEventListener('touchcancel', end, { passive: true });
}
