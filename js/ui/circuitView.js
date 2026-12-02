// Outil Circuit training : Chrono (cadenas, préréglages, circuit affiché) · Exercices (fiches, tri, hasard, matériel) · Circuits (créés et nommés).
import { app, registerView, go, render } from '../app.js';
import { h, btn, icon, iconBtn, openDialog, popMenu, toast } from './dom.js';
import { uid } from '../util.js';
import { buzz } from './foundations.js';
import { presetFor, registerPreset } from './presets.js';
import { clockText, setText, heartbeat, keepAwake, toolScreen, toolMenu, stepper, optRow, block } from './kit.js';
import { activitiesOf } from '../logic/activities.js';
import { CT_PRESETS, CT_DEFAULT, CT_LIMITS, totalOf, setParam, toggleLock, intervalAt } from '../logic/intervals.js';
import { EX_TYPES, MATERIAL, PICTS, exById, usable, randomExercise } from '../data/exercises.js';
import { exitCode } from './selfEval.js';
import { floatSet, floatClear } from './floatTimer.js';
import { BUILTIN_CIRCUITS, PROJECTS, projectOf, projectCfg, wo8Cfg, WO8_LEVELS, CONSEILS, CONSEIL_KINDS, QUIZ } from '../data/ctplus.js';

const CFG_KEY = 'eps-circuit2';
const loadCfg = () => { try { return { ...CT_DEFAULT, ...(JSON.parse(localStorage.getItem(CFG_KEY) || 'null') || {}) }; } catch { return { ...CT_DEFAULT }; } };
const C = { cfg: loadCfg(), base: 0, startedAt: null, lastKey: null, type: null, lastRandom: null, routeKey: null };
const saveCfg = () => { try { localStorage.setItem(CFG_KEY, JSON.stringify(C.cfg)); } catch { /* sans importance */ } };
const elapsed = (t = Date.now()) => C.base + (C.startedAt ? t - C.startedAt : 0);
const running = () => !!C.startedAt;
const LABEL = { prep: 'Prêts ?', work: 'Travail', rest: 'Récupération', roundRest: 'Récupération entre tours', done: 'Terminé' };
const circuits = () => app.repo.getMeta('ctCircuits', null) || [];
const saveCircuits = (list) => app.repo.setMeta('ctCircuits', list);
const material = () => app.repo.getMeta('ctMaterial', null) || {};
// 2.1 : circuits de l'équipe EPS (lecture seule) + circuits créés + circuit proposé (« Créer une séance »)
const allCircuits = () => [...BUILTIN_CIRCUITS, ...circuits()];
const circuitOf = (id) => (id === 'tmp' && C.cfg.tmpIds?.length ? { id: 'tmp', name: C.cfg.tmpName || 'Séance proposée', ids: C.cfg.tmpIds } : allCircuits().find((x) => x.id === id) || null);
// Type de travail des exercices : affiché ou masqué (gardé sur la tablette)
const showTypes = () => { try { return localStorage.getItem('eps-ct-types') !== '0'; } catch { return true; } };
const setShowTypes = (v) => { try { localStorage.setItem('eps-ct-types', v ? '1' : '0'); } catch { /* */ } };
const typesToggle = () => btn(showTypes() ? 'Types de travail : affichés' : 'Types de travail : masqués', { icon: 'eye', cls: `small ${showTypes() ? '' : 'soft'}`, onClick: () => { setShowTypes(!showTypes()); render(); } });
const fmtDur = (s) => (s % 60 ? `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s` : `${s / 60} min`);


/** Image d'un exercice : la photo de la fiche, ou le pictogramme dessiné. */
export function exPicture(e, cls = 'exapic') {
  if (e.img) return h('img', { class: cls, src: e.img, alt: e.name, loading: 'lazy' });
  const s = h('span', { class: `${cls} pict`, role: 'img', 'aria-label': e.name }); s.innerHTML = PICTS[e.pict] || ''; return s;
}
const typeDots = (e) => (showTypes() ? h('span', { class: 'extypes' }, e.types.map((t) => h('i', { style: { background: EX_TYPES[t].color }, title: EX_TYPES[t].label }))) : null);
const typeText = (e) => (showTypes() ? h('span', { class: 'ctype' }, e.types.map((t) => h('i', { style: { '--tc': EX_TYPES[t].color, '--ts': EX_TYPES[t].soft } }, EX_TYPES[t].label))) : null);

// ---------- Battement ----------

function tick() {
  const st = intervalAt(C.cfg, elapsed());
  const key = `${st.phase}-${st.round}-${st.station}-${st.slot || 0}`;
  if (key !== C.lastKey) {
    if (C.lastKey && running()) buzz(st.phase === 'done' ? 'end' : 'change');
    C.lastKey = key;
    if (st.phase === 'done') { C.base = elapsed(); C.startedAt = null; }
    if (!app.route.tab) render();
    return;
  }
  setText(document.querySelector('.ctdigits'), clockText(st.left, false));
  setText(document.querySelector('.cttotal'), `Reste ${clockText(st.totalLeft, false)}`);
}

// ---------- Écran ----------

registerView('circuit', (r) => {
  heartbeat(tick, 200);
  if (running()) keepAwake();
  const act = r.scope === 'act' ? activitiesOf(app.repo.get('classes', r.classId) || { activities: [] }).find((a) => a.id === r.actId) : null;
  // préréglage de l'équipe EPS, appliqué à l'ouverture de l'outil (si le chrono ne tourne pas)
  const rk = `${r.classId || ''}/${r.actId || ''}`;
  if (rk !== C.routeKey) { C.routeKey = rk; const p = presetFor(null, 'circuit'); if (!elapsed()) { C.cfg = { ...C.cfg, ...(p || {}), locks: {}, circuit: null }; saveCfg(); } } // 2.3 : on arrive toujours sur « Aucun circuit »
  floatClear('circuit');
  const onBack = async (leave) => {
    if (C.student) { toast('Mode élève : « Quitter le mode élève » et le code enseignant.'); return; }
    if (running()) { // 2.2 : le circuit continue, une pastille reste affichée partout
      const at = () => intervalAt(C.cfg, elapsed());
      floatSet('circuit', { route: { ...r }, label: 'Circuit training', active: () => running() && at().phase !== 'done',
        text: () => { const st = at(); return `${LABEL[st.phase] || ''} ${clockText(st.left, false)}`; }, state: () => (at().phase === 'work' ? 'run' : 'warn') });
      leave(); return;
    }
    C.base = 0; C.startedAt = null; C.lastKey = null; C.routeKey = null; leave();
  };
  const menu = C.student ? null : toolMenu({ preset: { tool: 'circuit', value: () => { const { locks: _l, circuit: _c, ...p } = C.cfg; return p; } }, help: 'circuit' });
  const tab = r.tab || 'chrono';
  return toolScreen(r, {
    cls: `circuit tab-${tab}`, title: 'Circuit training', onBack, menu,
    sub: act ? act.name : `${C.cfg.work} s / ${C.cfg.rest} s · ${C.cfg.stations} exercices × ${C.cfg.rounds} tour${C.cfg.rounds > 1 ? 's' : ''}`,
    tabs: C.student ? null : [['chrono', 'Chrono'], ['exos', 'Exercices'], ['circuits', 'Circuits'], ['seance', 'Créer une séance'], ['conseils', 'Conseils']],
    tools: C.student ? [studentQuit()] : [],
    body: C.student && C.student !== 'chrono' ? studentTab() : tab === 'exos' ? exercisesTab() : tab === 'circuits' ? circuitsTab() : tab === 'seance' ? seanceTab() : tab === 'conseils' ? conseilsTab() : chronoTab(),
  });
});

// ---------- Onglet Chrono ----------

function chronoTab() {
  const cfg = C.cfg;
  const st = intervalAt(cfg, elapsed());
  C.lastKey = `${st.phase}-${st.round}-${st.station}-${st.slot || 0}`;
  const started = elapsed() > 0;
  const circ = cfg.circuit ? circuitOf(cfg.circuit) : null;
  const exAt = (station) => (circ && station ? exById(circ.ids[(station - 1) % circ.ids.length]) : null);
  const cur = st.phase === 'work' ? exAt(st.station) : null;
  const nxt = exAt(st.next || (st.phase === 'prep' ? 1 : null));
  const set = (k, v) => { C.cfg = setParam(C.cfg, k, v); saveCfg(); render(); };
  const lockBtn = (k) => h('button', { type: 'button', class: `ctlock ${cfg.locks?.[k] ? 'on' : ''}`, 'aria-label': cfg.locks?.[k] ? 'Déverrouiller' : 'Verrouiller', title: cfg.locks?.[k] ? 'Verrouillé : ne bouge pas' : 'Verrouiller ce réglage', disabled: running(),
    onClick: () => { C.cfg = toggleLock(C.cfg, k); saveCfg(); render(); } }, icon('lock', 16));
  const row = (k, label, unit, val = cfg[k]) => {
    const [lo, hi, stp] = CT_LIMITS[k];
    const locked = !!cfg.locks?.[k] || (k === 'stations' && circ);
    const row = optRow(label, stepper(label, val, (v) => set(k, v), { min: lo, max: hi, step: stp, text: k === 'total' ? fmtDur(val) : `${val}${unit}`, disabled: running() || locked }),
      k === 'stations' && circ ? h('span', { class: 'muted small' }, 'circuit') : lockBtn(k));
    row.classList.toggle('locked', locked);
    return row;
  };
  const total = totalOf(cfg);
  const target = cfg.locks?.total;
  const preset = CT_PRESETS.find((p) => Object.entries(p.cfg).every(([k, v]) => cfg[k] === v));
  return h('div', { class: `ctlayout ${started || C.student ? 'running' : ''}` },
    h('section', { class: `ctimer ph-${st.phase}` },
      h('div', { class: 'ctphase' }, st.slot ? `Élève ${st.slot} / ${st.relay}` : LABEL[st.phase], st.phase === 'work' || st.phase === 'rest' ? h('span', null, ` · exercice ${st.station}/${st.stations}${st.rounds > 1 ? ` · ${cfg.relay > 1 ? 'bloc' : 'tour'} ${st.round}/${st.rounds}` : ''}`) : null),
      st.slot ? h('div', { class: 'ctrelay' }, Array.from({ length: st.relay }, (_, k) => h('i', { class: k + 1 < st.slot ? 'done' : k + 1 === st.slot ? 'on' : '' }, String(k + 1))), h('span', null, 'Les autres comptent et notent sur la feuille')) : null,
      cur ? h('div', { class: 'ctnow' }, exPicture(cur, 'ctpic'), h('b', null, cur.name), typeText(cur)) : null,
      h('div', { class: 'ctdigits' }, clockText(st.left, false)),
      nxt && st.phase !== 'done' ? h('div', { class: 'ctnext' }, 'Ensuite : ', h('b', null, nxt.name)) : null,
      h('div', { class: 'cttotal' }, `Reste ${clockText(st.totalLeft, false)}`),
      h('div', { class: 'cctrl' },
        btn(running() ? 'Pause' : started && st.phase !== 'done' ? 'Reprendre' : 'Démarrer', { icon: running() ? 'pause' : 'play', cls: 'primary bigbtn', disabled: st.phase === 'done',
          onClick: () => { if (running()) { C.base = elapsed(); C.startedAt = null; } else C.startedAt = Date.now(); buzz('change'); render(); } }),
        btn('Zéro', { icon: 'reset', cls: 'bigbtn', disabled: !started, onClick: () => { C.base = 0; C.startedAt = null; C.lastKey = null; render(); } }))),
    C.student || started ? null : h('aside', { class: 'ctset panel' },
      block('Séance', [
        h('div', { class: 'seg wrap ctpresets' }, CT_PRESETS.map((p) => h('button', { type: 'button', class: preset?.id === p.id ? 'on' : '', disabled: running(),
          onClick: () => { C.cfg = { ...C.cfg, ...p.cfg, locks: {} }; if (circuitOf(C.cfg.circuit)) C.cfg.stations = circuitOf(C.cfg.circuit).ids.length; saveCfg(); render(); } }, p.label))),
        h('select', { 'aria-label': 'Circuit', disabled: running(), onChange: (e) => { C.cfg.circuit = e.target.value || null; const c2 = circuitOf(C.cfg.circuit); if (c2?.cfg) C.cfg = { ...C.cfg, ...c2.cfg, locks: {} }; if (c2) C.cfg = setParam(C.cfg, 'stations', c2.ids.length); saveCfg(); render(); } },
          h('option', { value: '' }, 'Aucun circuit (chrono seul)'), [...(cfg.tmpIds?.length ? [circuitOf('tmp')] : []), ...allCircuits()].map((x) => h('option', { value: x.id, selected: x.id === cfg.circuit }, `${x.name} (${x.ids.length})`)))]),
      block('Temps', [row('work', cfg.relay > 1 ? 'Travail (par élève)' : 'Travail', ' s'), row('rest', cfg.relay > 1 ? 'Transition' : 'Récupération', ' s'), row('stations', 'Exercices', ''), row('rounds', cfg.relay > 1 ? 'Blocs' : 'Tours', ''),
        cfg.rounds > 1 ? row('roundRest', cfg.relay > 1 ? 'Pause entre blocs' : 'Récup. entre tours', ' s') : null,
        row('total', 'Durée totale', '', target || total),
        target && Math.abs(target - total) > 0 ? h('p', { class: 'muted small' }, `Durée réelle : ${fmtDur(total)}`) : null]),
      block('Plus de réglages', [
        optRow('Relais (élèves)', stepper('Relais', cfg.relay > 1 ? cfg.relay : 1, (v) => { C.cfg = { ...C.cfg, relay: v > 1 ? v : 0, locks: {} }; saveCfg(); render(); }, { min: 1, max: 8, text: cfg.relay > 1 ? `${cfg.relay}` : 'non', disabled: running() })),
        optRow('Préparation', stepper('Préparation', cfg.prep, (v) => { C.cfg.prep = v; saveCfg(); render(); }, { min: 0, max: 30, step: 5, unit: ' s', disabled: running() })),
        typesToggle(),
        h('p', { class: 'muted small' }, 'Cadenas : le réglage ne bouge plus ; les autres s\'ajustent pour tenir la durée.')], { more: true })));
}

// ---------- Onglet Exercices ----------

function exercisesTab() {
  const have = material();
  if (!showTypes()) C.type = null; // 2.2 : types masqués → pas de tri par axe
  const list = usable(have).filter((e) => !C.type || e.types.includes(C.type));
  const chips = !showTypes() ? null : h('div', { class: 'extfilter' },
    h('button', { type: 'button', class: `extchip ${!C.type ? 'on' : ''}`, onClick: () => { C.type = null; render(); } }, `Tous (${usable(have).length})`),
    Object.entries(EX_TYPES).map(([k, t]) => h('button', { type: 'button', class: `extchip ${C.type === k ? 'on' : ''}`, style: { '--tc': t.color, '--ts': t.soft }, onClick: () => { C.type = C.type === k ? null : k; render(); } },
      h('i', { style: { background: t.color } }), `${t.label} (${usable(have).filter((e) => e.types.includes(k)).length})`)));
  const mat = h('div', { class: 'exmat' }, h('b', null, 'Matériel disponible :'), Object.entries(MATERIAL).map(([k, l]) => h('label', { class: 'row' },
    h('input', { type: 'checkbox', checked: have[k] !== false, style: { width: '22px', height: '22px' }, onChange: async (e) => { await app.repo.setMeta('ctMaterial', { ...material(), [k]: e.target.checked }); render(); } }), h('span', null, l))));
  return h('div', { class: 'scroll grow listpad', 'data-keep': 'exos' },
    h('div', { class: 'row wrap', style: { alignItems: 'center', gap: '10px', marginBottom: '10px' } }, chips, typesToggle(),
      btn(C.type ? `Au hasard : ${EX_TYPES[C.type].label.toLowerCase()}` : 'Au hasard', { icon: 'shuffle', cls: 'primary', onClick: () => { const e = randomExercise(C.type, have, C.lastRandom); if (e) { C.lastRandom = e.id; exerciseDialog(e, true); } } })),
    mat,
    h('div', { class: 'exgrid' }, list.map((e) => h('button', { type: 'button', class: 'excard', onClick: () => exerciseDialog(e) },
      exPicture(e), h('div', { class: 'exname' }, h('span', { class: 'exn' }, String(e.n)), h('b', null, e.name)), typeDots(e)))));
}

export function exerciseDialog(e, random = false) {
  const body = h('div', { class: 'dlg-body exdetail' },
    h('div', { class: 'exhead' }, typeDots(e), h('span', { class: 'muted small' }, e.types.map((t) => EX_TYPES[t].label).join(' · ')), e.material ? h('span', { class: 'tag' }, MATERIAL[e.material]) : null),
    h('div', { class: 'expics' }, exPicture(e, 'exbig'), e.img2 ? h('img', { class: 'exbig', src: e.img2, alt: `${e.name} (niveau 2)` }) : null),
    h('ul', { class: 'exhow' }, e.how.map(([t, safe]) => h('li', { class: safe ? 'safe' : '' }, t))),
    e.levels.length ? h('div', { class: 'exlevels' }, e.levels.map((l, i) => h('div', null, h('b', null, `Niveau ${i + 1} : `), l))) : null,
    h('p', { class: 'muted small' }, 'En gras : consignes de sécurité.'));
  openDialog({ title: `${random ? 'Tiré au hasard · ' : ''}${e.n}. ${e.name}`, body, wide: true,
    actions: random ? [{ label: 'Fermer' }, { label: 'Un autre', primary: true, onClick: () => { const n = randomExercise(C.type, material(), e.id); if (n) { C.lastRandom = n.id; setTimeout(() => exerciseDialog(n, true), 0); } } }] : [{ label: 'Fermer', primary: true }] });
}

// ---------- Onglet Circuits ----------

function circuitsTab() {
  const list = circuits();
  const row = (x) => {
    const more = iconBtn('more', 'Actions', (ev) => { ev.stopPropagation(); popMenu(more, [
      { label: 'Afficher dans le chrono', onClick: () => { C.cfg.circuit = x.id; C.cfg = setParam(C.cfg, 'stations', x.ids.length); saveCfg(); const { name, tab: _t, ...p } = app.route; go(name, p); } },
      { label: 'Modifier…', onClick: () => circuitDialog(x) },
      { label: 'Dupliquer', onClick: async () => { await saveCircuits([...circuits(), { ...x, id: uid(), name: `${x.name} (copie)` }]); render(); } },
      { label: 'Supprimer', danger: true, onClick: async () => { const all = circuits(); await saveCircuits(all.filter((y) => y.id !== x.id)); if (C.cfg.circuit === x.id) { C.cfg.circuit = null; saveCfg(); } render(); toast(`Circuit « ${x.name} » supprimé.`, { action: 'Annuler', ms: 8000, onAction: async () => { await saveCircuits(all); render(); } }); } },
    ]); }, 'sm');
    return h('div', { class: `evrow ctcard ${C.cfg.circuit === x.id ? 'on' : ''}`, role: 'button', tabindex: 0, onClick: () => circuitDialog(x) },
      h('div', { class: 'grow' }, h('div', { class: 't' }, x.name, C.cfg.circuit === x.id ? h('span', { class: 'tag' }, 'dans le chrono') : null),
        h('div', { class: 'ctstrip' }, x.ids.map((id, i) => { const e = exById(id); return e ? h('span', { class: 'ctpill', style: { '--tc': EX_TYPES[e.types[0]].color, '--ts': EX_TYPES[e.types[0]].soft } }, `${i + 1}. ${e.name}`) : null; }))),
      more);
  };
  const showIn = (x) => { C.cfg.circuit = x.id; if (x.cfg) C.cfg = { ...C.cfg, ...x.cfg, locks: {} }; C.cfg = setParam(C.cfg, 'stations', x.ids.length); saveCfg(); const { name, tab: _t, ...p } = app.route; go(name, p); };
  const builtin = (x) => {
    const more = iconBtn('more', 'Actions', (ev) => { ev.stopPropagation(); popMenu(more, [
      { label: 'Afficher dans le chrono', onClick: () => showIn(x) },
      { label: 'Dupliquer pour le modifier', onClick: async () => { await saveCircuits([...circuits(), { id: uid(), name: `${x.name} (copie)`, ids: x.ids.slice() }]); render(); } }]); }, 'sm');
    return h('div', { class: `evrow ctcard ${C.cfg.circuit === x.id ? 'on' : ''}`, role: 'button', tabindex: 0, onClick: () => showIn(x) },
      h('div', { class: 'grow' }, h('div', { class: 't' }, x.name, h('span', { class: 'tag lib' }, 'Projet EPS'), C.cfg.circuit === x.id ? h('span', { class: 'tag' }, 'dans le chrono') : null,
        h('span', { class: 'muted small' }, ` · ${x.cfg.work} s / ${x.cfg.rest} s${x.cfg.rounds > 1 ? ` · ${x.cfg.rounds} tours` : ''}`)),
      h('div', { class: 'ctstrip' }, x.ids.map((id, i) => { const e = exById(id); return e ? h('span', { class: 'ctpill', style: showTypes() ? { '--tc': EX_TYPES[e.types[0]].color, '--ts': EX_TYPES[e.types[0]].soft } : {} }, `${i + 1}. ${e.name}`) : null; }))),
      more);
  };
  return h('div', { class: 'scroll grow listpad', 'data-keep': 'circuits' },
    h('h3', { class: 'toolsec' }, 'Circuits de l\'équipe EPS'), BUILTIN_CIRCUITS.map(builtin),
    h('h3', { class: 'toolsec' }, 'Mes circuits'),
    h('div', { class: 'row wrap', style: { marginBottom: '10px' } }, btn('Nouveau circuit', { icon: 'plus', cls: 'primary', onClick: () => circuitDialog(null) }),
      h('span', { class: 'muted small' }, 'Un circuit = une suite d\'exercices nommée. Choisi dans le chrono, il affiche l\'exercice en cours et le suivant.')),
    list.length ? list.map(row) : h('div', { class: 'empty' }, h('h2', null, 'Aucun circuit'), h('p', null, 'Créez un circuit : un nom, puis touchez les exercices dans l\'ordre.')));
}

function circuitDialog(x) {
  const st = { name: x?.name || `Circuit ${circuits().length + 1}`, ids: x ? x.ids.slice() : [], type: null };
  const body = h('div', { class: 'dlg-body ctdlg' });
  const paint = () => {
    const have = material();
    body.replaceChildren(
      h('label', { class: 'field' }, 'Nom du circuit', h('input', { type: 'text', value: st.name, onInput: (e) => { st.name = e.target.value; } })),
      h('div', { class: 'field' }, `Ordre (${st.ids.length} exercice${st.ids.length > 1 ? 's' : ''})`,
        h('div', { class: 'ctstrip' }, st.ids.length ? st.ids.map((id, i) => { const e = exById(id); return h('button', { type: 'button', class: 'ctpill', style: { '--tc': EX_TYPES[e.types[0]].color, '--ts': EX_TYPES[e.types[0]].soft }, title: 'Retirer', onClick: () => { st.ids.splice(i, 1); paint(); } }, `${i + 1}. ${e.name} ✕`); })
          : h('span', { class: 'muted small' }, 'Touchez les exercices ci-dessous dans l\'ordre.'))),
      h('div', { class: 'row wrap' },
        h('div', { class: 'extfilter' }, h('button', { type: 'button', class: `extchip ${!st.type ? 'on' : ''}`, onClick: () => { st.type = null; paint(); } }, 'Tous'),
          Object.entries(EX_TYPES).map(([k, t]) => h('button', { type: 'button', class: `extchip ${st.type === k ? 'on' : ''}`, style: { '--tc': t.color, '--ts': t.soft }, onClick: () => { st.type = st.type === k ? null : k; paint(); } }, h('i', { style: { background: t.color } }), t.label))),
        btn('1 de chaque type', { icon: 'shuffle', cls: 'small soft', onClick: () => { for (const k of Object.keys(EX_TYPES)) { const e = randomExercise(k, have, null); if (e) st.ids.push(e.id); } paint(); } })),
      h('div', { class: 'exgrid small' }, usable(have).filter((e) => !st.type || e.types.includes(st.type)).map((e) => h('button', { type: 'button', class: 'excard', onClick: () => { st.ids.push(e.id); paint(); } },
        exPicture(e), h('div', { class: 'exname' }, h('b', null, e.name)), typeDots(e)))));
  };
  paint();
  openDialog({ title: x ? 'Modifier le circuit' : 'Nouveau circuit', body, wide: true, actions: [{ label: 'Annuler' }, { label: 'Enregistrer', primary: true, onClick: async () => {
    if (!st.ids.length) { toast('Ajoutez au moins un exercice.'); return; }
    const rec = { id: x?.id || uid(), name: st.name.trim() || 'Circuit', ids: st.ids };
    const all = circuits(); const i = all.findIndex((y) => y.id === rec.id);
    if (i >= 0) all[i] = rec; else all.push(rec);
    await saveCircuits(all);
    if (C.cfg.circuit === rec.id) { C.cfg = setParam(C.cfg, 'stations', rec.ids.length); saveCfg(); }
    render();
  } }] });
}

// ---------- Préréglage (Réglages › Préréglages) ----------
function circuitEdit(S, repaint) {
  return [block('Séance', [
    optRow('Partir de', h('div', { class: 'seg wrap' }, CT_PRESETS.map((p) => h('button', { type: 'button', onClick: () => { Object.assign(S, p.cfg); repaint(); } }, p.label)))),
  ]), block('Temps', [
    ...[['work', 'Travail', ' s'], ['rest', 'Récupération', ' s'], ['stations', 'Exercices', ''], ['rounds', 'Tours', ''], ['roundRest', 'Récup. entre tours', ' s']].map(([k, lab, u]) => {
      const [lo, hi, st] = CT_LIMITS[k]; S[k] ??= 0;
      return optRow(lab, stepper(lab, S[k], (v) => { S[k] = v; repaint(); }, { min: lo, max: hi, step: st, unit: u }));
    }),
    h('p', { class: 'muted small' }, `Durée : ${fmtDur(totalOf(S))}`),
  ]), block('Plus de réglages', [optRow('Préparation', stepper('Préparation', S.prep ?? 5, (v) => { S.prep = v; repaint(); }, { min: 0, max: 30, step: 5, unit: ' s' }))], { more: true })];
}
registerPreset('circuit', { def: () => { const { locks: _l, circuit: _c, ...p } = CT_DEFAULT; return p; }, edit: circuitEdit,
  summary: (p) => `${p.work} s / ${p.rest} s · ${p.stations} exercices × ${p.rounds} tour(s)${p.relay > 1 ? ` · relais ${p.relay}` : ''}` });


// ---------- 2.1 · Onglet « Créer une séance » : projet + axe → circuit proposé ; mode élève ----------
const AXES = [...Object.entries(EX_TYPES).map(([k, t]) => [k, t.label, t.color]), ['mixte', 'Mixte (un peu de tout)', '#8a8fa3']];
const S = (() => { try { return { minutes: 12, project: 'tonification', axe: 'haut', n: 3, ...(JSON.parse(localStorage.getItem('eps-ct-seance') || 'null') || {}) }; } catch { return { minutes: 12, project: 'tonification', axe: 'haut', n: 3 }; } })();
const saveS = () => { try { localStorage.setItem('eps-ct-seance', JSON.stringify(S)); } catch { /* */ } };

/** Circuit proposé : n exercices de l'axe (mixte : on alterne les types), sans doublon, avec le matériel disponible. */
function propose(axe, n, have = material()) {
  const out = [];
  const types = axe === 'mixte' ? Object.keys(EX_TYPES) : [axe];
  for (let i = 0; i < n; i++) {
    const t = types[i % types.length];
    const pool = usable(have).filter((e) => e.types.includes(t) && !out.includes(e.id));
    const any = pool.length ? pool : usable(have).filter((e) => !out.includes(e.id));
    if (!any.length) break;
    out.push(any[Math.floor(Math.random() * any.length)].id);
  }
  return out;
}
/** Lance un circuit dans le chrono (onglet Chrono). */
function launch(ids, name, student = false) {
  C.cfg = { ...C.cfg, ...seanceCfg(ids.length), locks: {}, circuit: 'tmp', tmpIds: ids.slice(), tmpName: name };
  C.base = 0; C.startedAt = null; C.lastKey = null; saveCfg();
  if (student) { C.student = 'chrono'; render(); return; }
  const { name: rn, tab: _t, ...p } = app.route; go(rn, p);
}
const projectCard = (p, on, pick) => h('button', { type: 'button', class: `ctproj ${on ? 'on' : ''}`, style: { '--pc': p.color }, onClick: pick },
  h('b', null, p.label), h('span', null, `${p.speed} · niveau ${p.level}`),
  h('small', null, `12 min : ${p.d[12].rounds} circuits, ${p.d[12].work} s / ${p.d[12].rest} s`));

/** Réglages du chrono de la séance construite : 12 min = projet ; 8 min = 4 exercices × 2 tours, selon le niveau. */
const seanceCfg = (n) => (S.minutes === 8 ? wo8Cfg(S.level || 2) : projectCfg(S.project, 12, n));
const nOf = () => (S.minutes === 8 ? 4 : S.n);
const fmtTotal = (c) => { const t = totalOf({ ...c, prep: 0 }); return `${Math.floor(t / 60)} min${t % 60 ? ` ${t % 60} s` : ''}`; };

function seanceTab() {
  const P = projectOf(S.project);
  const n = nOf();
  const cfg = seanceCfg(n);
  const ids = S.ids?.length ? S.ids : null;
  const set = (k, v) => { S[k] = v; if (k !== 'ids') S.ids = null; saveS(); render(); };
  const eight = S.minutes === 8;
  return h('div', { class: 'scroll grow listpad ctseance', 'data-keep': 'ct-seance' },
    h('div', { class: 'row wrap ctseancetop' },
      h('div', { class: 'seg' }, [12, 8].map((m) => h('button', { type: 'button', class: S.minutes === m ? 'on' : '', onClick: () => set('minutes', m) }, `${m} min Workout`))),
      eight ? null : optRow('Exercices par circuit', stepper('Exercices', S.n, (v) => set('n', v), { min: 2, max: 6 })),
      h('span', { class: 'grow' }),
      btn('Mode élève', { icon: 'users', cls: 'primary', onClick: () => askStudent() })),
    eight ? [h('h3', { class: 'toolsec' }, '1. Le niveau'),
      h('div', { class: 'ctprojs' }, WO8_LEVELS.map((L) => h('button', { type: 'button', class: `ctproj ${(S.level || 2) === L.n ? 'on' : ''}`, style: { '--pc': ['#2e9b4f', '#e0a800', '#e5484d'][L.n - 1] }, onClick: () => set('level', L.n) },
        h('b', null, `Niveau ${L.n}`), h('span', null, `${L.work} s de travail / ${L.rest} s de récupération`), h('small', null, '4 exercices × 2 tours = 8 min'))))]
      : [h('h3', { class: 'toolsec' }, '1. Le projet'),
        h('div', { class: 'ctprojs' }, PROJECTS.map((p) => projectCard(p, p.id === S.project, () => set('project', p.id))))],
    h('h3', { class: 'toolsec' }, '2. L\'axe d\'entraînement'),
    h('div', { class: 'ctaxes' }, AXES.map(([k, l, col]) => h('button', { type: 'button', class: `ctaxe ${S.axe === k ? 'on' : ''}`, style: { '--ac': col }, onClick: () => set('axe', k) }, l))),
    h('h3', { class: 'toolsec' }, '3. Le circuit'),
    h('div', { class: 'row wrap' },
      btn(ids ? 'Proposer un autre circuit' : 'Proposer un circuit', { icon: 'shuffle', cls: ids ? '' : 'primary', onClick: () => { S.ids = propose(S.axe, n); saveS(); render(); } }),
      ids ? btn('Lancer dans le chrono', { icon: 'play', cls: 'primary', onClick: () => launch(ids, `${eight ? `8 min niv. ${S.level || 2}` : P.label} · ${AXES.find(([k]) => k === S.axe)[1]}`) }) : null,
      h('span', { class: 'muted small' }, `${eight ? `Niveau ${S.level || 2}` : `${P.speed} · niveau ${P.level}`} · ${cfg.rounds} ${eight ? 'tours' : 'circuits'} · ${cfg.work} s / ${cfg.rest} s · durée ${fmtTotal(cfg)}`)),
    ids ? h('div', { class: 'exgrid' }, ids.map((id, i) => { const e = exById(id); return e ? h('button', { type: 'button', class: 'excard', onClick: () => exerciseDialog(e) }, exPicture(e), h('div', { class: 'exname' }, h('span', { class: 'exn' }, String(i + 1)), h('b', null, e.name)), typeDots(e)) : null; })) : null);
}

// ---------- Mode élève : les élèves construisent leur entraînement ; sortie par appui long ----------
/** 2.2 : code enseignant à 4 chiffres (Réglages) pour sortir du mode élève. */
const teacherCode = () => exitCode(); // même code que l'auto-évaluation (Réglages › Général)
function codeDialog({ title, text, onOk, create = false }) {
  const inp = h('input', { type: 'password', inputmode: 'numeric', pattern: '[0-9]*', maxlength: 8, autocomplete: 'off', class: 'codein', 'aria-label': 'Code à 4 chiffres' });
  openDialog({ title, body: [h('p', { class: 'muted small' }, text), inp], actions: [{ label: 'Annuler' }, { label: create ? 'Enregistrer' : 'Valider', primary: true, onClick: () => {
    const v = inp.value.trim();
    if (!create && v !== teacherCode()) { buzz('error'); toast('Code incorrect.'); inp.value = ''; return false; }
    return onOk(v);
  } }] });
  setTimeout(() => inp.focus(), 50);
}
function askStudent() { C.student = 'project'; C.sel = []; render(); toast('Mode élève : pour sortir, « Quitter le mode élève » puis le code enseignant (Réglages › Général).', { ms: 5000 }); }
function studentQuit() {
  return btn('Quitter le mode élève', { icon: 'close', cls: 'small soft ctquit', onClick: () => codeDialog({ title: 'Quitter le mode élève', text: 'Code enseignant :',
    onOk: () => { C.student = null; C.base = 0; C.startedAt = null; buzz('change'); render(); } }) });
}
function studentTab() {
  const step = C.student;
  const have = material();
  C.sel ??= [];
  const next = (st) => { C.student = st; render(); };
  const head = (n, title) => h('div', { class: 'ctsthead' }, h('span', { class: 'ctstn' }, String(n)), h('h2', null, title));
  if (step === 'project') {
    if (S.minutes === 8) return h('div', { class: 'scroll grow listpad ctstudent' }, head(1, 'Choisis ton niveau'),
      h('div', { class: 'ctprojs big' }, WO8_LEVELS.map((L) => h('button', { type: 'button', class: `ctproj ${(S.level || 2) === L.n ? 'on' : ''}`, style: { '--pc': ['#2e9b4f', '#e0a800', '#e5484d'][L.n - 1] }, onClick: () => { S.level = L.n; saveS(); next('axe'); } },
        h('b', null, `Niveau ${L.n}`), h('span', null, `${L.work} s de travail / ${L.rest} s de récupération`)))));
    return h('div', { class: 'scroll grow listpad ctstudent' }, head(1, 'Choisis ton projet'),
      h('div', { class: 'ctprojs big' }, PROJECTS.map((p) => projectCard(p, p.id === S.project, () => { S.project = p.id; saveS(); next('axe'); }))));
  }
  if (step === 'axe') {
    return h('div', { class: 'scroll grow listpad ctstudent' }, head(2, 'Choisis ton axe d\'entraînement'),
      h('div', { class: 'ctaxes big' }, AXES.map(([k, l, col]) => h('button', { type: 'button', class: `ctaxe ${S.axe === k ? 'on' : ''}`, style: { '--ac': col }, onClick: () => { S.axe = k; saveS(); C.sel = []; next('exos'); } }, l))),
      btn('Retour', { icon: 'back', onClick: () => next('project') }));
  }
  // step === 'exos' : choisir N exercices de l'axe
  const N = nOf();
  const pool = usable(have).filter((e) => S.axe === 'mixte' || e.types.includes(S.axe));
  const typesUsed = new Set(C.sel.flatMap((id) => exById(id)?.types || []));
  const ok = C.sel.length === N && (S.axe !== 'mixte' || typesUsed.size >= Math.min(3, N));
  const msg = C.sel.length < N ? `Choisis encore ${N - C.sel.length} exercice${N - C.sel.length > 1 ? 's' : ''}.`
    : S.axe === 'mixte' && !ok ? 'Mixte : prends des exercices d\'au moins 3 types différents.' : 'C\'est prêt !';
  return h('div', { class: 'scroll grow listpad ctstudent' }, head(3, `Choisis ${N} exercices · ${AXES.find(([k]) => k === S.axe)[1]}`),
    h('div', { class: 'row wrap ctstsel' }, C.sel.map((id, i) => h('button', { type: 'button', class: 'ctpill', onClick: () => { C.sel.splice(i, 1); render(); } }, `${i + 1}. ${exById(id).name} ✕`)),
      h('span', { class: `ctstmsg ${ok ? 'ok' : ''}` }, msg),
      h('span', { class: 'grow' }),
      btn('Retour', { icon: 'back', cls: 'small', onClick: () => next('axe') }),
      btn('C\'est parti !', { icon: 'play', cls: 'primary', disabled: !ok, onClick: () => launch(C.sel, `Mon entraînement · ${projectOf(S.project).label}`, true) })),
    h('div', { class: 'exgrid' }, pool.map((e) => h('button', { type: 'button', class: `excard ${C.sel.includes(e.id) ? 'picked' : ''}`, disabled: C.sel.length >= N && !C.sel.includes(e.id),
      onClick: () => { const i = C.sel.indexOf(e.id); if (i >= 0) C.sel.splice(i, 1); else if (C.sel.length < N) C.sel.push(e.id); render(); } },
    exPicture(e), h('div', { class: 'exname' }, h('b', null, e.name)), typeDots(e)))));
}

// ---------- Onglet Conseils : cartes, tirage au hasard ----------
const K = { kind: null, last: null };
function conseilsTab() {
  const list = CONSEILS.filter((c) => !K.kind || c.k === K.kind);
  const card = (c, big = false) => h('article', { class: `ctconseil ${big ? 'big' : ''}`, style: { '--kc': CONSEIL_KINDS[c.k].color, '--ks': CONSEIL_KINDS[c.k].soft } },
    h('span', { class: 'ctck' }, CONSEIL_KINDS[c.k].label), h('h3', null, c.t), h('p', null, c.x));
  const draw = () => { const pool = list.filter((c) => c !== K.last); const c = pool[Math.floor(Math.random() * pool.length)] || list[0]; K.last = c; buzz('change');
    openDialog({ title: 'Le conseil du jour', wide: true, body: card(c, true), actions: [{ label: 'Fermer' }, { label: 'Un autre', primary: true, onClick: () => { setTimeout(draw, 0); } }] }); };
  return h('div', { class: 'scroll grow listpad', 'data-keep': 'ct-conseils' },
    h('div', { class: 'row wrap', style: { marginBottom: '10px' } },
      h('div', { class: 'seg' }, [[null, 'Tous'], ...Object.entries(CONSEIL_KINDS).map(([k, v]) => [k, v.label])].map(([k, l]) => h('button', { type: 'button', class: K.kind === k ? 'on' : '', onClick: () => { K.kind = k; render(); } }, l))),
      btn('Tirer un conseil au hasard', { icon: 'shuffle', cls: 'primary', onClick: draw }),
      btn('Vrai ou faux ?', { icon: 'help', onClick: () => quizDialog('quiz') }),
      btn('Vote de la classe', { icon: 'users', onClick: () => quizDialog('vote') })),
    h('div', { class: 'ctconseils' }, list.map((c) => card(c))));
}

/**
 * 2.2 · Quiz (3e) : une affirmation, vrai ou faux ?
 *  - « Vrai ou faux » : la classe répond, on touche « Réponse » pour voir la correction et le conseil.
 *  - « Vote » : on compte les mains levées (Vrai / Faux) avant de dévoiler la réponse.
 */
function quizDialog(mode0 = 'quiz') {
  const pool = QUIZ.filter((x) => !K.kind || x.k === K.kind);
  const order = pool.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const st = { mode: mode0, i: 0, shown: false, v: 0, f: 0 };
  const body = h('div', { class: 'ctquiz' });
  const paint = () => {
    const x = order[st.i]; const kind = CONSEIL_KINDS[x.k]; const tip = CONSEILS.find((c) => c.t === x.c);
    const count = (val, label, cls) => h('div', { class: `ctqcount ${cls}` },
      h('button', { type: 'button', class: 'ctqbig', onClick: () => { st[val]++; paint(); } }, h('b', null, label), h('span', { class: 'ctqn' }, String(st[val]))),
      h('button', { type: 'button', class: 'linkbtn', disabled: !st[val], onClick: () => { st[val] = Math.max(0, st[val] - 1); paint(); } }, '− 1'));
    body.replaceChildren(...[
      h('div', { class: 'row wrap ctqtop' }, h('div', { class: 'seg sm' }, [['quiz', 'Vrai ou faux'], ['vote', 'Vote de la classe']].map(([k, l]) => h('button', { type: 'button', class: st.mode === k ? 'on' : '', onClick: () => { st.mode = k; paint(); } }, l))),
        h('span', { class: 'muted small' }, `Question ${st.i + 1} / ${order.length}`)),
      h('article', { class: 'ctqcard', style: { '--kc': kind.color, '--ks': kind.soft } }, h('span', { class: 'ctck' }, kind.label), h('p', { class: 'ctqq' }, x.q)),
      st.mode === 'vote' ? h('div', { class: 'ctqvote' }, count('v', 'Vrai', 'v'), count('f', 'Faux', 'f')) : null,
      st.shown ? h('div', { class: `ctqans ${x.a ? 'v' : 'f'}` }, h('b', null, x.a ? 'VRAI' : 'FAUX'),
        st.mode === 'vote' && st.v + st.f ? h('span', null, ` · ${Math.round(100 * (x.a ? st.v : st.f) / (st.v + st.f))} % de bonnes réponses`) : null,
        tip ? h('p', null, h('b', null, `${tip.t} : `), tip.x) : null) : null].filter(Boolean));
  };
  paint();
  openDialog({ title: 'Vrai ou faux ?', wide: true, body, actions: [{ label: 'Fermer' },
    { label: 'Réponse', onClick: () => { st.shown = true; buzz('change'); paint(); return false; } },
    { label: 'Question suivante', primary: true, onClick: () => { st.i = (st.i + 1) % order.length; st.shown = false; st.v = 0; st.f = 0; paint(); return false; } }] });
}
