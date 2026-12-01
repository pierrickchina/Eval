// 2.2 — Petite pastille flottante : quand on quitte un outil alors qu'un chrono ou un minuteur tourne, le temps reste affiché
// en bas de l'écran, partout dans l'application, jusqu'à la fin. La toucher rouvre l'outil.
import { app, go } from '../app.js';
import { h } from './dom.js';
import { buzz } from './foundations.js';

// clé → { route, text(): string, state(): 'run'|'warn'|'done'|'idle', active(): bool, label }
const ITEMS = new Map();
let box = null, timer = null;
const last = new Map();

export function floatSet(key, prov) { ITEMS.set(key, prov); ensure(); tick(); }
export function floatClear(key) { ITEMS.delete(key); last.delete(key); tick(); }

function ensure() {
  if (!box) { box = h('div', { class: 'floattimers', 'aria-live': 'polite' }); document.body.append(box); }
  if (!timer) timer = setInterval(tick, 500);
}

function tick() {
  if (!box) return;
  const here = app.route?.name;
  const pills = [];
  for (const [key, p] of ITEMS) {
    if (!p.active()) { ITEMS.delete(key); continue; }
    const st = p.state();
    if (st === 'done' && last.get(key) !== 'done') buzz('end'); // la fin sonne même hors de l'outil
    last.set(key, st);
    if (p.route.name === here || p.hidden?.(app.route)) continue; // dans l'outil : pas de pastille
    pills.push(h('button', { type: 'button', class: `floattimer ${st}`, onClick: () => go(p.route.name, { ...p.route }) },
      h('span', { class: 'ftl' }, p.label), h('b', null, p.text())));
  }
  box.replaceChildren(...pills);
  if (!ITEMS.size) { clearInterval(timer); timer = null; }
}
