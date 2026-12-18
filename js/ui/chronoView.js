// Outil Chronomètre : de 1 à 4 panneaux (chronomètre ou minuteur), très grands chiffres, rien n'est enregistré.
// Utilisable seul (onglet Outils) ou comme raccourci dans une activité : même écran dans les deux cas.
// Préréglage (2.0) : les durées rapides proposées et le pas du bouton « + min ».
import { registerView, render } from '../app.js';
import { h, btn, icon, iconBtn, openDialog, toast } from './dom.js';
import { uid } from '../util.js';
import { buzz } from './foundations.js';
import { floatSet, floatClear } from './floatTimer.js';
import { registerPreset, presetOrDefault } from './presets.js';
import { warnAt, alertAt, untilMs } from '../logic/clock.js';
import { clk, clockText, setText, heartbeat, keepAwake, toolScreen, toolMenu, stepper, optRow, settingsDialog, presetSave, block } from './kit.js';

export { clockText } from './kit.js'; // compatibilité (anciens imports)
const MAX = 4;
const C = { panels: [], display: false };

// ---------- Calculs (temps réel : on part de l'heure, donc juste même si l'écran se verrouille un instant) ----------
export const elapsed = (p, t = Date.now()) => clk.ms(p, t);
export const remaining = (p, t = Date.now()) => p.duration - elapsed(p, t);

/** État visuel d'un panneau : 'idle' | 'run' | 'warn' (orange) | 'alert' (rouge fixe) | 'done' (zéro, rouge qui clignote). */
export function panelState(p, t = Date.now()) {
  if (p.mode === 'timer') {
    const r = remaining(p, t);
    if (r <= 0) return 'done';
    if (clk.on(p) || elapsed(p, t) > 0) {
      if (r <= alertAt(p.duration)) return 'alert';
      if (r <= warnAt(p.duration)) return 'warn';
    }
  }
  return clk.on(p) ? 'run' : 'idle';
}
/** « 10 h 42 » */
export const hhmmText = (ms) => { const d = new Date(ms); return `${d.getHours()} h ${String(d.getMinutes()).padStart(2, '0')}`; };
const newPanel = (mode, ms = 0) => { const n = C.panels.length + 1; return { id: uid(), name: mode === 'timer' ? `Minuteur ${n}` : `Chrono ${n}`, mode, duration: ms, ...clk.make() }; };
const start = (p, t = Date.now()) => { if (!(p.mode === 'timer' && remaining(p, t) <= 0)) clk.start(p, t); };
const add = (mode, ms, dlg) => { C.panels.push(newPanel(mode, ms)); dlg?.close(); render(); };

function tick() {
  const t = Date.now();
  for (const el of document.querySelectorAll('[data-pid]')) {
    const p = C.panels.find((x) => x.id === el.dataset.pid);
    if (!p) continue;
    setText(el.querySelector('.cdigits'), p.mode === 'timer' ? clockText(remaining(p, t), false) : clockText(elapsed(p, t)));
    const st = panelState(p, t);
    if (el.dataset.st !== st) { if (st === 'done' && ['run', 'warn', 'alert'].includes(el.dataset.st)) buzz('end'); el.dataset.st = st; el.className = `cpanel ${st}`; }
  }
}

// ---------- Fenêtres ----------
function addDialog() {
  if (C.panels.length >= MAX) return;
  const P = presetOrDefault('chrono');
  let mm = '', ss = '', until = '';
  const dlg = openDialog({
    title: 'Ajouter un panneau',
    body: [
      btn('Chronomètre (compte vers le haut)', { icon: 'chrono', cls: 'primary bigbtn', onClick: () => add('chrono', 0, dlg) }),
      h('div', { class: 'muted small' }, 'Minuteur (décompte jusqu\'à zéro) :'),
      h('div', { class: 'row wrap' }, P.quick.map((m) => btn(`${m} min`, { cls: 'bigbtn', onClick: () => add('timer', m * 60000, dlg) }))),
      h('div', { class: 'row wrap', style: { alignItems: 'flex-end' } },
        h('label', { class: 'field', style: { width: '110px' } }, 'Minutes', h('input', { type: 'number', inputmode: 'numeric', min: 0, max: 600, placeholder: '0', onInput: (e) => { mm = e.target.value; } })),
        h('label', { class: 'field', style: { width: '110px' } }, 'Secondes', h('input', { type: 'number', inputmode: 'numeric', min: 0, max: 59, placeholder: '0', onInput: (e) => { ss = e.target.value; } })),
        btn('Minuteur de cette durée', { onClick: () => { const s = (parseInt(mm, 10) || 0) * 60 + (parseInt(ss, 10) || 0); if (s > 0) add('timer', s * 1000, dlg); } })),
      h('div', { class: 'row wrap', style: { alignItems: 'flex-end' } },
        h('label', { class: 'field', style: { width: '140px' } }, 'Jusqu\'à', h('input', { type: 'time', 'aria-label': 'Heure de fin', onInput: (e) => { until = e.target.value; } })),
        btn('Minuteur jusqu\'à cette heure', { onClick: () => {
          const ms = untilMs(until);
          if (!ms) { toast(until ? 'Cette heure est déjà passée.' : 'Choisissez l\'heure de fin.'); return; }
          const p = newPanel('timer', ms); C.panels.push(p); start(p); dlg.close(); render(); // l'heure de fin est fixe : il démarre tout de suite
        } }))],
    actions: [{ label: 'Annuler' }],
  });
}
function renameDialog(p) {
  let name = p.name;
  openDialog({ title: 'Nom du panneau', body: h('input', { type: 'text', value: p.name, autofocus: true, 'aria-label': 'Nom', onInput: (e) => { name = e.target.value; } }),
    actions: [{ label: 'Annuler' }, { label: 'Enregistrer', primary: true, onClick: () => { p.name = name.trim() || p.name; render(); } }] });
}

// ---------- Écran ----------
function panelEl(p, plus) {
  const st = panelState(p);
  const ctrl = h('div', { class: 'cctrl' },
    btn(clk.on(p) ? 'Pause' : (p.mode === 'timer' && remaining(p) <= 0) ? 'Terminé' : 'Démarrer', { icon: clk.on(p) ? 'pause' : 'play', cls: 'primary bigbtn', onClick: () => { if (clk.on(p)) clk.pause(p); else start(p); render(); } }),
    p.mode === 'timer' ? btn(`+${plus} min`, { cls: 'bigbtn', onClick: () => { p.duration += plus * 60000; render(); } }) : null,
    btn('Zéro', { icon: 'reset', cls: 'bigbtn', onClick: () => { clk.reset(p); render(); } }),
    iconBtn('trash', 'Supprimer ce panneau', () => { C.panels = C.panels.filter((x) => x.id !== p.id); render(); }, 'boxed'));
  return h('section', { class: `cpanel ${st}`, 'data-pid': p.id, 'data-st': st },
    h('button', { type: 'button', class: 'cname', onClick: () => renameDialog(p), 'aria-label': `Renommer ${p.name}` }, p.name, h('span', { class: 'cmode' }, p.mode === 'timer' ? (clk.on(p) && remaining(p) > 0 ? ` · fin à ${hhmmText(Date.now() + remaining(p))}` : ` · minuteur ${clockText(p.duration)}`) : ' · chronomètre')),
    h('div', { class: 'cdigits' }, p.mode === 'timer' ? clockText(remaining(p), false) : clockText(elapsed(p))),
    C.display ? null : ctrl);
}

registerView('chrono', (r) => {
  keepAwake(); // l'écran reste allumé tant que le chronomètre est affiché
  heartbeat(tick, 200);
  const P = presetOrDefault('chrono');
  const anyRunning = C.panels.some(clk.on);
  for (const p of C.panels) if (p.mode === 'timer' && remaining(p) <= 0) p.ack = true; // revenu dans l'outil : fin vue
  floatClear('chrono');
  const onBack = async (leave) => {
    if (C.display) { C.display = false; render(); return; }
    // 2.2 : un temps tourne → on garde les panneaux et une pastille flottante reste affichée partout
    if (anyRunning) { floatChrono({ ...r }); leave(); return; }
    C.panels = []; leave(); // rien ne tourne : tout s'efface en quittant
  };
  const menu = toolMenu({
    settings: () => settingsDialog({ title: 'Réglages · Chronomètre (pour toute l\'équipe EPS)', value: P, edit: chronoEdit, onSave: (S) => presetSave('chrono', S) }),
    help: 'chrono',
  });
  const screen = toolScreen(r, {
    cls: `chrono ${C.display ? 'display' : ''}`, title: 'Chronomètre', sub: `${C.panels.length} / ${MAX} panneaux`, onBack, menu, topCls: C.display ? 'hidden' : '',
    bar: [
      btn(anyRunning ? 'Tout en pause' : 'Tout démarrer', { icon: anyRunning ? 'pause' : 'play', disabled: !C.panels.length, onClick: () => { const t = Date.now(); for (const p of C.panels) { if (anyRunning) clk.pause(p, t); else start(p, t); } /* même instant pour tous */ render(); } }),
      btn('Ajouter', { icon: 'plus', cls: 'primary', disabled: C.panels.length >= MAX, onClick: addDialog }),
      iconBtn('eye', 'Mode affichage (masque les boutons)', () => { C.display = true; render(); }, 'boxed', { disabled: !C.panels.length }),
    ],
    body: C.panels.length
      ? h('div', { class: `cgrid n${C.panels.length}` }, C.panels.map((p) => panelEl(p, P.plusMin)))
      : h('div', { class: 'empty' }, h('h2', null, 'Pas encore de panneau'), h('p', null, 'Ajoutez un chronomètre ou un minuteur. Vous pouvez en afficher jusqu\'à 4 en même temps.'),
        h('div', { class: 'row wrap', style: { justifyContent: 'center' } }, btn('Chronomètre', { icon: 'chrono', cls: 'primary', onClick: () => add('chrono', 0) }),
          P.quick.map((m) => btn(`Minuteur ${m} min`, { onClick: () => add('timer', m * 60000) })), btn('Autre…', { icon: 'plus', onClick: addDialog }))),
  });
  if (C.display) { // 2.2 : un petit bouton discret pour revenir aux boutons (l'appui long ne marchait pas sur la tablette)
    screen.append(h('button', { type: 'button', class: 'cexitbtn', 'data-back': '1', onClick: () => { C.display = false; render(); }, 'aria-label': 'Quitter le mode affichage' }, icon('close', 18), ' Boutons'));
  }
  return screen;
});

// ---------- Préréglage : durées rapides et pas du bouton « + » ----------
function chronoEdit(S, repaint) {
  return [block('Minuteurs', [
    h('div', { class: 'field' }, 'Durées rapides des minuteurs',
      h('div', { class: 'row wrap' }, S.quick.map((m, i) => stepper(`Durée ${i + 1}`, m, (v) => { S.quick[i] = v; repaint(); }, { min: 1, max: 90, unit: ' min' })),
        S.quick.length < 6 ? btn('Ajouter', { icon: 'plus', cls: 'small soft', onClick: () => { S.quick.push(15); repaint(); } }) : null,
        S.quick.length > 1 ? btn('Retirer la dernière', { cls: 'small soft', onClick: () => { S.quick.pop(); repaint(); } }) : null)),
  ]), block('Plus de réglages', [optRow('Bouton « + » des minuteurs', stepper('Pas', S.plusMin, (v) => { S.plusMin = v; repaint(); }, { min: 1, max: 10, unit: ' min' }))], { more: true })];
}
registerPreset('chrono', { def: () => ({ quick: [1, 2, 3, 5, 10], plusMin: 1 }), edit: chronoEdit,
  summary: (p) => `Minuteurs rapides : ${p.quick.join(', ')} min · bouton +${p.plusMin} min` });

// ---------- 2.2 : pastille flottante et petit chrono de la Séance du jour ----------
const shown = (p, t = Date.now()) => (p.mode === 'timer' ? clockText(Math.max(0, remaining(p, t)), false) : clockText(elapsed(p, t)));
/** Panneau le plus parlant : un minuteur fini non vu, sinon le minuteur qui finit le plus tôt, sinon un chrono qui tourne. */
function mainPanel() {
  const t = Date.now();
  const done = C.panels.find((p) => p.mode === 'timer' && remaining(p, t) <= 0 && !p.ack);
  if (done) return done;
  const timers = C.panels.filter((p) => p.mode === 'timer' && clk.on(p)).sort((a, b) => remaining(a, t) - remaining(b, t));
  return timers[0] || C.panels.find(clk.on) || null;
}
export function floatChrono(route, hidden) {
  floatSet('chrono', {
    route, hidden, active: () => !!mainPanel(),
    label: (() => { const p = mainPanel(); return p ? p.name : 'Chrono'; })(),
    text: () => { const p = mainPanel(); return p ? (panelState(p) === 'done' ? 'Terminé' : shown(p)) : ''; },
    state: () => { const p = mainPanel(); return p ? panelState(p) : 'idle'; },
  });
}
/** Petit chrono / minuteur pour la Séance du jour (mêmes panneaux que l'outil Chronomètre). */
export const miniChrono = {
  panel: () => C.panels[0] || null,
  add: (mode, ms) => { C.panels.unshift(newPanel(mode, ms)); C.panels = C.panels.slice(0, MAX); },
  toggle: (p) => { if (clk.on(p)) clk.pause(p); else start(p); },
  reset: (p) => { clk.reset(p); p.ack = false; },
  remove: (p) => { C.panels = C.panels.filter((x) => x !== p); },
  plus: (p, ms) => { if (p.mode === 'timer') p.duration += ms; },
  text: (p) => shown(p),
  state: (p) => panelState(p),
  running: () => C.panels.some(clk.on),
  float: (route, hidden) => floatChrono(route, hidden),
};
