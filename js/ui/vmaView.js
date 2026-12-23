// Outil Test VMA « Léger navette 20 m » (1.12) : la tablette donne les bips, affiche le palier et la vitesse.
// Un toucher sur le prénom (dans une classe) ou sur « Arrêt » (outil libre) note le palier atteint et la VMA.
// Onglet Allures : distance à parcourir selon le % de VMA.
import { app, registerView, go, render } from '../app.js';
import { archiveItem, archiveScreen } from './archive.js';
import { h, btn, popMenu, toast, confirmDialog } from './dom.js';
import { collator, todayISO } from '../util.js';
import { studentLabel } from '../data/schema.js';
import { activitiesOf, touchTool } from '../logic/activities.js';
import { buzz } from './foundations.js';
import { clockText, setText, heartbeat, keepAwake, toolScreen, toolMenu, stepper, optRow, sessionTabs } from './kit.js';
import * as VM from '../logic/vma.js';
import { practices } from '../logic/today.js';

// Le test en cours vit en mémoire (un test dure < 20 min ; il ne se reprend pas après fermeture).
const T = { startedAt: null, countdown: null, lastLeg: -1, lastStage: 0, vma: 12 };
const keyOf = (r) => (r.scope === 'act' ? null : 'vma:free');
const elapsedS = () => (T.startedAt ? (Date.now() - T.startedAt) / 1000 : 0);
const running = () => !!T.startedAt || T.countdown != null;

function ctxOf(r) {
  if (r.scope === 'act') {
    const cls = app.repo.get('classes', r.classId);
    const act = cls ? activitiesOf(cls).find((a) => a.id === r.actId) : null;
    if (!act) return null;
    act.vma ??= { results: {} };
    return { cls, act, results: act.vma.results, save: () => { touchTool(act, 'vma'); return app.repo.save('classes', cls); } };
  }
  const st = app.repo.getMeta(keyOf(r), null) || { list: [] };
  return { free: true, st, save: () => app.repo.setMeta(keyOf(r), st) };
}

function tick() {
  if (T.countdown != null) {
    const left = Math.ceil((T.countdown - Date.now()) / 1000);
    if (left > 0) setText(document.querySelector('.vmbig'), String(left));
    else { T.countdown = null; T.startedAt = Date.now(); T.lastLeg = 0; T.lastStage = 1; buzz('go'); render(); }
    return;
  }
  if (!T.startedAt) return;
  const t = elapsedS(), s = VM.stateAt(t);
  if (s.done) { buzz('stop'); stop(); render(); return; }
  if (s.totalLegs !== T.lastLeg) { // fin d'un aller de 20 m : bip ; changement de palier : 3 bips
    T.lastLeg = s.totalLegs;
    if (s.stage !== T.lastStage) { T.lastStage = s.stage; buzz('stage'); render(); return; }
    buzz('leg');
  }
  const bar = document.querySelector('.vmbar i'); if (bar) bar.style.width = `${Math.min(100, ((t - s.legStart) / (s.legEnd - s.legStart)) * 100)}%`;
  setText(document.querySelector('.vmclock'), clockText(t * 1000, false));
  setText(document.querySelector('.vmleg'), `Aller ${s.leg + 1} / ${s.legsInStage}`);
}
function stop() { T.startedAt = null; T.countdown = null; }

registerView('vma', (r) => {
  const c = ctxOf(r);
  if (!c) { queueMicrotask(() => go('home')); return h('div'); }
  const run = running();
  if (run) { heartbeat(tick, 50); keepAwake(); }
  const s = VM.stateAt(elapsedS());
  const onBack = async (leave) => { if (run && !(await confirmDialog('Le test est en cours. Quitter l\'arrête.', 'Quitter', { danger: true }))) return; stop(); leave(); };
  const start = () => { buzz('ready'); T.countdown = Date.now() + 3000; T.lastLeg = -1; T.lastStage = 0; render(); };
  const finish = async () => { if (!(await confirmDialog('Arrêter le test pour tout le monde ?', 'Arrêter', { danger: true }))) return; stop(); render(); };
  const mark = (sid) => { // arrêt d'un élève : palier en cours
    if (!T.startedAt) { buzz('error'); return toast('Le test n\'a pas commencé.'); }
    const st = VM.stateAt(elapsedS());
    const res = { stage: st.stage, vma: VM.vmaOf(st.stage), dist: st.totalLegs * VM.LEG_M, date: todayISO() };
    if (c.free) c.st.list.push({ n: c.st.list.length + 1, ...res }); else c.results[sid] = res;
    buzz('tap'); c.save(); render();
  };
  const clear = () => {
    if (c.free) { const snap = c.st.list.slice(); c.st.list = []; c.save(); render(); toast('Liste effacée.', { action: 'Annuler', ms: 8000, onAction: () => { c.st.list = snap; c.save(); render(); } }); return; }
    const snap = { ...c.results }; for (const k of Object.keys(c.results)) delete c.results[k]; c.save(); render();
    toast('Résultats effacés.', { action: 'Annuler', ms: 8000, onAction: () => { Object.assign(c.results, snap); c.save(); render(); } });
  };
  // 2.3 : chaque test peut être gardé dans « Historique »
  const getData = () => (c.free ? { list: c.st.list.slice() } : { results: JSON.parse(JSON.stringify(c.results)) });
  const vmSummary = (x) => { const v = (x.list || Object.values(x.results || {})).map((y) => y.vma).filter(Boolean); return { title: `Test VMA · ${v.length} résultat${v.length > 1 ? 's' : ''}`, lines: v.length ? [`VMA de ${Math.min(...v)} à ${Math.max(...v)} km/h`] : [] }; };
  const empty = () => (c.free ? !c.st.list.length : !Object.keys(c.results).length);
  const resetData = () => { if (c.free) c.st.list = []; else for (const k of Object.keys(c.results)) delete c.results[k]; return c.save(); };
  const menu = toolMenu({
    items: [c.free ? null : { label: 'Voir les résultats de la classe', onClick: () => { stop(); go('classPage', { id: c.cls.id, tab: 'results' }); } }],
    danger: [{ label: c.free ? 'Effacer la liste des arrêts' : 'Effacer les résultats de la classe', danger: true, disabled: c.free ? !c.st.list.length : !Object.keys(c.results).length, onClick: clear }],
    help: 'vma',
  });
  // 2.7 : 🏠 Accueil (tests gardés, « Nouveau test ») · Test du jour (Test · Allures)
  const tabs = [['test', 'Test'], ['allures', 'Allures'], ['correct', 'Correction']];
  const keep = archiveItem({ tool: 'vma', r, data: getData, summary: vmSummary, empty, reset: resetData });
  if (r.tab === 'seances') {
    return archiveScreen({ tool: 'vma', r, cls: 'vma', title: 'Test VMA', sub: 'Léger navette 20 m', label: 'Test du jour', onBack,
      newSession: { label: 'Nouveau test', hint: 'Garde les résultats actuels et repart d’une liste vide', onClick: async () => { if (!empty()) await keep.onClick(); go('vma', { ...r, tab: undefined }); } },
      current: empty() ? null : vmSummary(getData()), currentData: getData, clear: resetData,
      restore: async (data) => { if (c.free) c.st.list = data.list || []; else { for (const k of Object.keys(c.results)) delete c.results[k]; Object.assign(c.results, data.results || {}); } await c.save(); } });
  }
  return toolScreen(r, {
    cls: 'vma', title: 'Test VMA', sub: `Léger navette 20 m${c.act ? ` · ${c.act.name} · ${c.cls.name}` : ''}`, tabs, tabsNode: sessionTabs(r, 'Test du jour'), menu, onBack,
    body: r.tab === 'correct' ? h('div', { class: 'scroll grow listpad', 'data-keep': 'vm-corr' }, correctNode(c)) : r.tab === 'allures' ? allures(c) : h('div', { class: 'vmlayout' }, testPanel(s, run, start, finish), c.free ? freeList(c, mark, run) : classList(c, mark, run)),
  });
});

function testPanel(s, running, start, finish) {
  if (T.countdown != null) return h('section', { class: 'vmpanel' }, h('div', { class: 'vmlbl' }, 'Départ dans'), h('div', { class: 'vmbig' }, String(Math.max(1, Math.ceil((T.countdown - Date.now()) / 1000)))));
  if (!running) return h('section', { class: 'vmpanel' },
    h('div', { class: 'vmlbl' }, 'Palier 1'), h('div', { class: 'vmbig' }, `${VM.fmtKmh(VM.START_KMH)} km/h`),
    h('p', { class: 'muted' }, 'Un bip à chaque aller de 20 m ; trois bips quand on change de palier (+0,5 km/h chaque minute).'),
    btn('Départ', { icon: 'play', cls: 'primary vmgo', onClick: start }));
  return h('section', { class: 'vmpanel run' },
    h('div', { class: 'vmlbl' }, `Palier ${s.stage}`),
    h('div', { class: 'vmbig' }, `${VM.fmtKmh(s.kmh)} km/h`),
    h('div', { class: 'vmbar' }, h('i')),
    h('div', { class: 'vmrow' }, h('span', { class: 'vmleg' }, `Aller ${s.leg + 1} / ${s.legsInStage}`), h('span', { class: 'vmclock' }, clockText(elapsedS() * 1000, false))),
    btn('Arrêter le test', { icon: 'pause', cls: 'vmstop', onClick: finish }));
}

function classList(c, mark, running) {
  const students = c.cls.students.filter((x) => x.active !== false).sort((a, b) => collator.compare(studentLabel(a), studentLabel(b)));
  const inRun = students.filter((x) => !c.results[x.id] && practices(c.cls, x.id)); // 1.13 : absents / dispensés / inaptes du jour exclus
  const out = students.filter((x) => c.results[x.id]).sort((a, b) => c.results[b.id].stage - c.results[a.id].stage);
  return h('section', { class: 'vmside' },
    h('h3', null, running ? `En course (${inRun.length}) — touchez le prénom à l'arrêt` : `Élèves (${students.length})`),
    h('div', { class: 'vmchips' }, inRun.map((x) => h('button', { type: 'button', class: 'vmchip', disabled: !running, onClick: () => mark(x.id) }, studentLabel(x)))),
    out.length ? [h('h3', null, 'Résultats'), h('div', { class: 'vmres' }, out.map((x) => { const rr = c.results[x.id]; return h('button', { type: 'button', class: 'vmresrow', onClick: (e) => popMenu(e.currentTarget, [{ label: 'Retirer ce résultat', onClick: () => { delete c.results[x.id]; c.save(); render(); } }]) },
      h('b', null, studentLabel(x)), h('span', null, `palier ${rr.stage}`), h('strong', null, `${VM.fmtKmh(rr.vma)} km/h`)); }))] : null);
}

function freeList(c, mark, running) {
  return h('section', { class: 'vmside' },
    btn('Arrêt d\'un élève', { icon: 'plus', cls: 'primary vmarret', disabled: !running, onClick: () => mark() }),
    h('p', { class: 'muted small' }, 'Chaque toucher note le palier atteint. Dans le carnet d\'une classe, on touche directement le prénom.'),
    c.st.list.length ? h('div', { class: 'vmres' }, c.st.list.slice().reverse().map((x) => h('div', { class: 'vmresrow' }, h('b', null, `n° ${x.n}`), h('span', null, `palier ${x.stage}`), h('strong', null, `${VM.fmtKmh(x.vma)} km/h`)))) : null);
}

// 2.1 : distances individuelles d'après le test VMA de la classe (tour de terrain réglable, 180 m par défaut)
const DI = (() => { try { return { pct: 90, sec: 30, lap: 180, ...(JSON.parse(localStorage.getItem('eps-vma-dist') || 'null') || {}) }; } catch { return { pct: 90, sec: 30, lap: 180 }; } })();
const saveDI = () => { try { localStorage.setItem('eps-vma-dist', JSON.stringify(DI)); } catch { /* */ } };
// 2.4 : allures « par distance » (mètres en un temps donné) ou « par tour » (temps pour faire un tour de terrain)
const lapTime = (vma, pct, lap) => Math.round(lap / ((vma * pct) / 100 / 3.6));
const fmtSec = (s) => (s >= 60 ? `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')}` : `${s} s`);
const modeSeg = () => h('div', { class: 'seg vmmode' }, [['tour', `Par tour de ${DI.lap} m`], ['dist', 'Par distance']].map(([k, l]) =>
  h('button', { type: 'button', class: (DI.mode || 'tour') === k ? 'on' : '', onClick: () => { DI.mode = k; saveDI(); render(); } }, l)));
const inLaps = (m, lap) => { const t = Math.floor(m / lap), rest = m - t * lap; return t ? `${t} tour${t > 1 ? 's' : ''}${rest ? ` + ${rest} m` : ''}` : `${rest} m`; };
function classDistances(c) {
  const res = c.results || {};
  const list = (c.cls?.students || []).filter((x) => x.active !== false && res[x.id]).sort((a, b) => res[b.id].vma - res[a.id].vma || collator.compare(studentLabel(a), studentLabel(b)));
  if (!list.length) return h('p', { class: 'muted small' }, 'Les distances individuelles apparaissent ici après le test VMA de la classe (onglet Test).');
  const set = (k, v) => { DI[k] = v; saveDI(); render(); };
  const byLap = (DI.mode || 'tour') === 'tour';
  const dist = (vma) => (byLap ? lapTime(vma, DI.pct, DI.lap) : VM.allure(vma, DI.pct, DI.sec));
  // groupes : même distance (arrondie à 5 m) = même plot
  const groups = new Map(); for (const x of list) { const d = dist(res[x.id].vma); if (!groups.has(d)) groups.set(d, []); groups.get(d).push(x); }
  return h('section', { class: 'panel vmdist' },
    h('h3', null, 'Distances individuelles de la classe'),
    h('div', { class: 'row wrap' },
      h('div', { class: 'seg' }, [70, 80, 90, 100, 110].map((p) => h('button', { type: 'button', class: DI.pct === p ? 'on' : '', onClick: () => set('pct', p) }, `${p} %`))),
      byLap ? null : h('div', { class: 'seg' }, [[15, '15 s'], [30, '30 s'], [60, '1 min'], [120, '2 min'], [180, '3 min'], [360, '6 min']].map(([v, l]) => h('button', { type: 'button', class: DI.sec === v ? 'on' : '', onClick: () => set('sec', v) }, l))),
      byLap ? null : optRow('Tour de terrain', stepper('Tour', DI.lap, (v) => set('lap', v), { min: 50, max: 500, step: 10, unit: ' m' }))),
    h('p', { class: 'muted small' }, byLap ? `Temps pour faire un tour de ${DI.lap} m à ${DI.pct} % de sa VMA. Même temps = même groupe.` : `Chaque élève court ${DI.sec < 60 ? `${DI.sec} s` : `${DI.sec / 60} min`} à ${DI.pct} % de sa VMA. Même distance = même plot.`),
    h('div', { class: 'vmgroups' }, [...groups.entries()].sort((a, b) => (byLap ? a[0] - b[0] : b[0] - a[0])).map(([d, xs]) => h('div', { class: 'vmgroup' },
      h('div', { class: 'vmgd' }, byLap ? [h('b', null, fmtSec(d)), h('span', null, `par tour · ${VM.plotsText(VM.plotsPerMin((DI.lap / d) * 3.6, DI.lap))} / min`)] : [h('b', null, `${d} m`), DI.sec >= 60 ? h('span', null, inLaps(d, DI.lap)) : null]),
      h('div', { class: 'vmgn' }, xs.map((x) => h('span', null, studentLabel(x), h('small', null, ` ${VM.fmtKmh(res[x.id].vma)}`))))))));
}
function allures(c) {
  const pcts = [60, 70, 80, 90, 100, 110], secs = [[30, '30 s'], [60, '1 min'], [120, '2 min'], [180, '3 min'], [360, '6 min']];
  const byLap = (DI.mode || 'tour') === 'tour';
  const laps = [1, 2, 3, 4, 5];
  return h('div', { class: 'scroll grow listpad vmall' },
    h('div', { class: 'row wrap', style: { alignItems: 'center', gap: '10px', marginBottom: '8px' } }, modeSeg(),
      byLap ? optRow('Tour de terrain', stepper('Tour', DI.lap, (v) => { DI.lap = v; saveDI(); render(); }, { min: 50, max: 500, step: 10, unit: ' m' })) : null),
    c && !c.free ? classDistances(c) : null,
    optRow('VMA', stepper('VMA', T.vma, (v) => { T.vma = v; render(); }, { min: 6, max: 22, step: 0.5, text: `${VM.fmtKmh(T.vma)} km/h` })),
    byLap ? h('table', { class: 'edit vmtab' }, h('thead', null, h('tr', null, h('th', null, '% VMA'), h('th', null, 'Vitesse'), h('th', null, 'Plots / min'), laps.map((n) => h('th', null, `${n} tour${n > 1 ? 's' : ''} (${n * DI.lap} m)`)))),
      h('tbody', null, pcts.map((p) => h('tr', { class: p === 100 ? 'hl' : '' }, h('th', null, `${p} %`), h('td', null, `${VM.fmtKmh(Math.round(T.vma * p) / 100)} km/h`), h('td', null, VM.plotsText(VM.plotsPerMin((T.vma * p) / 100, DI.lap))), laps.map((n) => h('td', null, fmtSec(lapTime(T.vma, p, n * DI.lap))))))))
      : h('table', { class: 'edit vmtab' }, h('thead', null, h('tr', null, h('th', null, '% VMA'), h('th', null, 'Vitesse'), secs.map(([, l]) => h('th', null, l)))),
        h('tbody', null, pcts.map((p) => h('tr', { class: p === 100 ? 'hl' : '' }, h('th', null, `${p} %`), h('td', null, `${VM.fmtKmh(Math.round(T.vma * p) / 100)} km/h`), secs.map(([sec]) => h('td', null, `${VM.allure(T.vma, p, sec)} m`)))))),
    h('p', { class: 'muted small' }, byLap ? 'Temps à respecter pour chaque tour (au plot de départ).' : 'Distances arrondies à 5 m.'),
    byLap ? plotsNote() : null);
}
/** 3.3 · Repère des plots : comment poser les plots pour que « plots par minute ≈ km/h ». */
function plotsNote() {
  const { n, gap } = VM.plotsOf(DI.lap);
  const ex = Math.round(T.vma * 70) / 100;
  return h('div', { class: 'panel vmplots' }, h('h3', null, 'Repère des plots'),
    h('p', null, `Posez ${n} plots sur votre tour de ${DI.lap} m, un tous les ${VM.fmtKmh(Math.round(gap * 10) / 10)} m. Alors 1 plot passé par minute ≈ 1 km/h.`),
    h('p', { class: 'muted small' }, `Exemple : VMA ${VM.fmtKmh(T.vma)}, objectif 70 % → ${VM.fmtKmh(ex)} km/h → ${VM.plotsText(VM.plotsPerMin(ex, DI.lap))} par minute. Au coup de sifflet de chaque minute, l'élève compte les plots passés.`));
}

// ---------- 3.2 · Correction : palier d'un élève corrigé, effacé, ou ajouté s'il a été oublié ----------
function correctNode(c) {
  const save = () => { c.save(); render(); };
  const step = (cur, set, label) => h('span', { class: 'corrstep' },
    h('button', { type: 'button', class: 'tn-sbtn', 'aria-label': `${label} : un palier de moins`, disabled: !cur || cur <= 1, onClick: () => set(cur - 1) }, '−'),
    h('b', null, cur ? String(cur) : '–'),
    h('button', { type: 'button', class: 'tn-sbtn plus', 'aria-label': `${label} : un palier de plus`, disabled: cur >= VM.MAX_STAGE, onClick: () => set(cur ? cur + 1 : 6) }, '+'));
  const head = ['Palier', 'VMA', 'Distance', ''].map((x) => h('th', null, x));
  if (c.free) {
    return h('div', null, h('p', { class: 'muted small' }, 'Corrigez le palier d\'un arrêt (la VMA suit), effacez-le, ou ajoutez un arrêt oublié.'),
      btn('Ajouter un arrêt', { icon: 'plus', onClick: () => { c.st.list.push({ n: c.st.list.length + 1, ...VM.resultAt(6, todayISO()) }); save(); } }),
      h('table', { class: 'edit restab corrtab' }, h('thead', null, h('tr', null, h('th', null, 'N°'), head)),
        h('tbody', null, c.st.list.map((x, i) => h('tr', null, h('td', null, String(x.n)), h('td', null, step(x.stage, (v) => { Object.assign(x, VM.resultAt(v, x.date)); save(); }, `Arrêt ${x.n}`)),
          h('td', null, h('b', null, `${VM.fmtKmh(x.vma)} km/h`)), h('td', null, `${x.dist} m`),
          h('td', null, btn('', { icon: 'trash', cls: 'small soft', title: 'Effacer cet arrêt', onClick: () => { c.st.list.splice(i, 1); save(); toast('Arrêt effacé.', { action: 'Annuler', ms: 8000, onAction: () => { c.st.list.splice(i, 0, x); save(); } }); } })))))));
  }
  const students = c.cls.students.filter((x) => x.active !== false).sort((a, b) => collator.compare(studentLabel(a), studentLabel(b)));
  return h('div', null, h('p', { class: 'muted small' }, 'Corrigez le palier d\'un élève (la VMA et la distance suivent), effacez-le, ou donnez un palier à un élève oublié avec « + ».'),
    h('table', { class: 'edit restab corrtab' }, h('thead', null, h('tr', null, h('th', null, 'Élève'), head)),
      h('tbody', null, students.map((x) => { const rr = c.results[x.id];
        return h('tr', { class: rr ? '' : 'todo' }, h('td', null, h('b', null, studentLabel(x))),
          h('td', null, step(rr?.stage, (v) => { c.results[x.id] = VM.resultAt(v, rr?.date || todayISO()); save(); }, studentLabel(x))),
          h('td', null, rr ? h('b', null, `${VM.fmtKmh(rr.vma)} km/h`) : '–'), h('td', null, rr ? `${rr.dist} m` : '–'),
          h('td', null, rr ? btn('', { icon: 'trash', cls: 'small soft', title: `Effacer le résultat de ${studentLabel(x)}`, onClick: () => { delete c.results[x.id]; save(); toast('Résultat effacé.', { action: 'Annuler', ms: 8000, onAction: () => { c.results[x.id] = rr; save(); } }); } }) : null)); }))));
}
