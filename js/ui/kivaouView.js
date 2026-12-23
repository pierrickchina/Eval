// Outil Kivaou (course d'orientation) : qui va où, minuteurs par groupe, retours, résultats et bilan.
// Écran de sécurité : en un coup d'œil, qui n'est pas rentré. Aucune saisie au clavier pendant la course.
// 3.1 : six formes de course, tous les groupes sur un seul écran (les cartes se resserrent), une couleur par groupe,
// un seul temps affiché pour un départ commun, balises par duo et par relayeur, commentaire, modification sans remise à zéro.
import * as INST from './instances.js';
import { app, registerView, go, render } from '../app.js';
import { h, btn, icon, iconBtn, openDialog, popMenu, toast, confirmDialog } from './dom.js';
import { fmtDate, todayISO, collator, uid } from '../util.js';
import { studentLabel } from '../data/schema.js';
import { activitiesOf, touchTool } from '../logic/activities.js';
import { buzz } from './foundations.js';
import { practices } from '../logic/today.js';
import { registerPreset, presetOrDefault } from './presets.js';
import * as KV from '../logic/kivaou.js';
import { heartbeat, keepAwake, setText, toolScreen, toolMenu, stepper as kStepper, checkRow, settingsDialog, sessionCards, block, pastel, sessionTabs, newSessionBtn, frozenSort, resortAll } from './kit.js';

const V = { showBack: false, sessionId: null, sortBy: 'rank', alarmed: new Set() };
const HUES = [205, 150, 30, 275, 350, 95, 185, 50, 320, 240, 120, 10];
const hueOf = (g) => HUES[((g.n || 1) - 1) % HUES.length]; // 3.1 : groupes voisins = couleurs différentes
const saveClass = (cls) => app.repo.save('classes', cls);
const pad = (n) => String(n).padStart(2, '0');
const mmss = (ms) => { const s = Math.round(Math.abs(ms) / 1000); return `${pad(Math.floor(s / 60))}:${pad(s % 60)}`; };
export const clock = (t) => { const d = new Date(t); return `${pad(d.getHours())}h${pad(d.getMinutes())}`; };
const LEFT_TXT = (K, g, t) => { const l = KV.leftMs(K, g, t); return l < 0 ? `+${mmss(l)}` : mmss(l); };

function ctxFor(r) {
  const cls = app.repo.get('classes', r.classId);
  const act = cls && !cls.deleted ? activitiesOf(cls).find((a) => a.id === r.actId) : null;
  if (!act) return null;
  const K = KV.kivaouOf(act, presetOrDefault('kivaou'));
  const students = cls.students.filter((s) => s.active !== false).sort((a, b) => collator.compare(studentLabel(a), studentLabel(b)));
  const byId = new Map(cls.students.map((s) => [s.id, s]));
  return { cls, act, K, students, name: (sid) => (byId.get(sid) ? studentLabel(byId.get(sid)) : '?'), save: () => { touchTool(act, 'kivaou'); return saveClass(cls); } };
}
/** Départs communs : heure de départ partagée par au moins deux groupes encore dehors. */
const commonStarts = (s) => {
  const m = new Map();
  for (const g of KV.outGroups(s)) m.set(g.start, (m.get(g.start) || 0) + 1);
  return new Set([...m].filter(([, n]) => n >= 2).map(([t]) => t));
};

// ---------- Battement : chiffres, couleurs, alarme de dépassement ----------

function tick() {
  const c = V.ctx && V.ctxRoute === app.route ? V.ctx : ctxFor(app.route); if (!c) return;
  const s = c.K.sessions.find((x) => x.id === V.sessionId); if (!s) return;
  const t = Date.now();
  let changed = false;
  for (const g of s.groups) {
    const el = document.querySelector(`[data-gid="${g.id}"]`);
    const st = KV.stateOf(c.K, g, t);
    if (st === 'over' && !V.alarmed.has(g.id)) { V.alarmed.add(g.id); buzz('end'); changed = true; }
    if (!el) continue;
    if (el.dataset.st !== st) changed = true;
    if (!g.end) el.querySelectorAll('.kvdigits, .kvleft b').forEach((x) => setText(x, LEFT_TXT(c.K, g, t)));
  }
  document.querySelectorAll('.kvcommon [data-t0]').forEach((x) => setText(x, mmss(t - Number(x.dataset.t0))));
  if (changed) render();
}

/** 3.1 · Tout sur un écran : les cartes se resserrent (5 tailles) jusqu'à ce que tout tienne. */
function fitKv() {
  const body = document.querySelector('.kvbody'), grid = body?.querySelector('.kvgrid');
  if (!grid) return;
  if (window.innerWidth < 600) { grid.dataset.fit = '0'; return; } // téléphone : une colonne, on défile vers le bas
  for (let lv = 0; lv <= 4; lv++) {
    grid.dataset.fit = String(lv);
    if (body.scrollHeight <= body.clientHeight + 2) break;
  }
}

// ---------- Écran ----------

registerView('kivaou', (r) => {
  const c = ctxFor(r);
  if (!c) { queueMicrotask(() => go('home')); return h('div'); }
  V.ctx = c; V.ctxRoute = r;
  const today = todayISO();
  let s = c.K.sessions.find((x) => x.id === c.K.currentId);
  if (!s || (s.date !== today && s.resumedOn !== today)) { s = KV.todaySession(c.K, today); c.K.currentId = s.id; }
  const tab = ['bilan', 'seances', 'correct'].includes(r.tab) ? r.tab : 'course';
  if (tab === 'course' || !c.K.sessions.some((x) => x.id === V.sessionId)) V.sessionId = s.id;
  const shown = c.K.sessions.find((x) => x.id === V.sessionId) || s;
  heartbeat(tick, 500);
  const apply = (fn) => { fn(); render(); c.save(); };
  const t = Date.now();
  const out = KV.outGroups(s);
  if (out.length) keepAwake(); // des groupes sont dehors : l'écran de sécurité reste allumé
  const onBack = async (leave) => {
    if (out.length && !(await confirmDialog(`${out.length} groupe${out.length > 1 ? 's ne sont pas rentrés' : ' n\'est pas rentré'}. Tout le monde est rentré ?`, 'Quitter quand même', { danger: true }))) return;
    leave();
  };
  const ready = s.groups.filter((g) => !g.start);
  // départ commun : toute la classe (réglage « départ groupé ») ou tous les mass start prêts
  const readyCommon = c.K.settings.grouped ? ready : ready.filter((g) => KV.formOf(g) === 'mass');
  const openSession = (x) => {
    if (x.id === s.id) { go('kivaou', { ...r, tab: undefined }); return; }
    openDialog({ title: `Séance du ${fmtDate(x.date)}`, body: h('p', null, 'Voir son bilan, ou la reprendre pour continuer aujourd\'hui (les groupes déjà rentrés sont gardés).'),
      actions: [{ label: 'Voir le bilan', onClick: () => { V.sessionId = x.id; go('kivaou', { ...r, tab: 'bilan' }); } },
        { label: 'Reprendre cette séance', primary: true, onClick: () => { apply(() => { x.resumedOn = today; c.K.currentId = x.id; }); go('kivaou', { ...r, tab: undefined }); } }] });
  };
  const newSes = async () => {
    if (out.length && !(await confirmDialog(`${out.length} groupe(s) ne sont pas rentrés. Ouvrir quand même une nouvelle séance ?`, 'Nouvelle séance', { danger: true }))) return;
    const prevId = c.K.currentId;
    const ns = { id: uid(), date: today, groups: [], createdAt: Date.now() };
    apply(() => { c.K.sessions.push(ns); c.K.currentId = ns.id; V.sessionId = ns.id; });
    toast('Nouvelle séance : la précédente est gardée sur l’Accueil.', { action: 'Annuler', ms: 8000, onAction: () => apply(() => { c.K.sessions = c.K.sessions.filter((x) => x !== ns || x.groups.length); c.K.currentId = prevId; V.sessionId = prevId; }) });
    go('kivaou', { ...r, tab: undefined });
  };
  const menu = toolMenu({ items: [
    tab === 'course' ? { label: 'Nouveau groupe', onClick: () => groupDialog(c, s, apply) } : null,
    { label: c.K.settings.grouped ? 'Départ groupé : activé' : 'Départ groupé : désactivé', active: c.K.settings.grouped, onClick: () => apply(() => { c.K.settings.grouped = !c.K.settings.grouped; }) },
  ],
  settings: () => settingsDialog({ title: 'Réglages · Kivaou', value: c.K.settings, edit: kivaouEdit, preset: 'kivaou', toPreset: ({ lastCourse: _l, last: _x, ...P }) => P,
    onSave: (S) => { c.K.settings = KV.normalizeSettings(S); c.save(); } }),
  help: 'kivaou' });
  const goAll = () => apply(() => { const t0 = Date.now(); for (const g of readyCommon) KV.go(g, t0); buzz('change'); });
  const screen = (body) => toolScreen(r, { cls: 'kivaou', title: 'Kivaou', sub: `${c.act.name} · ${c.cls.name} · ${fmtDate(s.date)}`, onBack: tab === 'seances' ? onBack : null, bar: INST.pinButton(r, { type: 'kivaou', label: 'Kivaou' }), menu,
    tabsNode: sessionTabs(r, fmtDate(s.date).replace(/ \d{4}$/, '')), tabs: tab === 'seances' ? null : [['course', 'Course'], ['bilan', 'Bilan'], ['correct', 'Correction']],
    tools: tab === 'course' ? [
      readyCommon.length ? btn(`GO ${c.K.settings.grouped ? 'pour tous' : 'mass start'} (${readyCommon.length})`, { icon: 'play', cls: 'primary kvgoall', onClick: goAll }) : null,
      btn('Nouveau groupe', { icon: 'plus', cls: `kvnewgrp ${readyCommon.length ? '' : 'primary'}`, onClick: () => groupDialog(c, s, apply) })] : [],
    body });
  if (tab === 'correct') return screen(h('div', { class: 'scroll grow listpad', 'data-keep': 'kv-corr' }, correctNode(c, shown, apply)));
  if (tab === 'bilan') return screen(h('div', { class: 'scroll grow listpad', 'data-keep': 'kv-bilan' }, bilanNode(c, shown, true)));
  if (tab === 'seances') {
    const list = [...c.K.sessions].filter((x) => x.groups.length).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.createdAt || 0) - (a.createdAt || 0)));
    return screen(h('div', { class: 'scroll grow listpad insthome', 'data-keep': 'kv-ses' }, newSessionBtn('Nouvelle séance', 'Tout repart à zéro ; la séance actuelle reste ici', newSes), sessionCards(list.map((x) => {
      const back = x.groups.filter((g) => g.end).length, outN = KV.outGroups(x).length;
      return { id: x.id, date: x.date, title: x.id === s.id ? 'Séance en cours' : `${x.groups.length} groupe${x.groups.length > 1 ? 's' : ''}`, current: x.id === s.id,
        done: x.groups.length ? !outN && back === x.groups.length && !x.groups.some((g) => !g.start) : undefined,
        lines: [`${back} rentré${back > 1 ? 's' : ''}`, outN ? `${outN} dehors` : null, x.groups.some((g) => g.end && KV.needsBalises(c.K, g)) ? 'balises à saisir' : null],
        open: () => openSession(x),
        remove: async () => { // 3.6.2 : la séance en cours aussi (une séance vide la remplace)
          if (outN && !(await confirmDialog(`${outN} groupe(s) de cette séance ne sont pas rentrés. La supprimer quand même ?`, 'Supprimer', { danger: true }))) return;
          const i = c.K.sessions.indexOf(x), cur = c.K.currentId; apply(() => { c.K.sessions.splice(i, 1); });
          toast('Séance supprimée.', { action: 'Annuler', ms: 8000, onAction: () => apply(() => { c.K.sessions.splice(i, 0, x); c.K.currentId = cur; }) }); } };
    }))));
  }

  // bandeau de sécurité, toujours en haut ; départs communs : un seul temps affiché
  const late = out.filter((g) => KV.stateOf(c.K, g, t) === 'over');
  const common = commonStarts(s);
  const banner = s.groups.some((g) => g.start)
    ? h('div', { class: `kvbanner ${late.length ? 'late' : out.length ? 'out' : 'ok'}` },
      out.length ? [h('b', null, `${out.length} groupe${out.length > 1 ? 's' : ''} pas rentré${out.length > 1 ? 's' : ''}`), late.length ? h('span', null, ` · en retard : n° ${late.map((g) => g.n).join(', ')}`) : null]
        : h('b', null, 'Tout le monde est rentré'),
      [...common].sort().map((t0) => h('span', { class: 'kvcommon' }, `Départ commun à ${clock(t0)} · `, h('b', { 'data-t0': t0 }, mmss(t - t0)))))
    : null;
  // ordre stable (numéro du groupe) : les cartes ne bougent pas toutes seules
  const seen = new Set();
  const active = s.groups.filter((g) => !KV.settled(s, g)).sort((a, b) => a.n - b.n)
    .filter((g) => { if (!g.pair) return true; if (seen.has(g.pair)) return false; seen.add(g.pair); return true; });
  const backs = s.groups.filter((g) => KV.settled(s, g)).sort((a, b) => b.end - a.end);
  const arriveNow = (g) => {
    KV.arrive(g); buzz('tap');
    if (!g.pair && KV.tooShort(g)) {
      const i = s.groups.indexOf(g); s.groups.splice(i, 1);
      toast('Moins d\'une minute : groupe supprimé.', { action: 'Annuler', ms: 8000, onAction: () => apply(() => { s.groups.splice(i, 0, g); KV.undoArrive(g); }) });
    }
  };
  const groupMenu = (g, label, list = [g]) => iconBtn('more', label, (e) => popMenu(e.currentTarget, [
    { label: 'Modifier (élèves, parcours)…', onClick: () => groupDialog(c, s, apply, g) },
    { label: g.note ? 'Commentaire : modifier…' : 'Ajouter un commentaire…', onClick: () => noteDialog(c, g, apply) },
    g.start && !g.end && KV.isLegRelay(g) && KV.curLeg(g) > 0 ? { label: 'Annuler le dernier relais', onClick: () => apply(() => KV.undoLeg(g)) } : null,
    g.start ? { label: 'Annuler le départ', onClick: () => apply(() => { for (const x of list) { x.start = null; x.end = null; if (x.dend) x.dend = x.dend.map(() => null); if (x.lend) x.lend = x.lend.map(() => null); V.alarmed.delete(x.id); } }) } : null,
    { label: 'Supprimer', danger: true, onClick: () => { const prev = s.groups.slice(); apply(() => { s.groups = s.groups.filter((x) => !list.includes(x)); }); toast('Groupe supprimé.', { action: 'Annuler', ms: 8000, onAction: () => apply(() => { s.groups = prev; }) }); } },
  ].filter(Boolean)), 'sm');
  const goBtn = (list, label = 'GO') => (readyCommon.includes(list[0]) ? h('div', { class: 'kvmeta' }, 'Attend le départ commun')
    : h('button', { type: 'button', class: 'kvbtn go', onClick: () => apply(() => { const t0 = Date.now(); for (const g of list) KV.go(g, t0); buzz('tap'); }) }, icon('play', 24), label));
  /** Temps qui reste : en grand, ou en petit si le groupe est parti avec d'autres (le temps commun est en haut). */
  const timeNode = (g) => (common.has(g.start) ? h('div', { class: 'kvleft' }, 'reste ', h('b', null, LEFT_TXT(c.K, g, t))) : h('div', { class: 'kvdigits' }, LEFT_TXT(c.K, g, t)));
  const loopsTag = (sid) => { const L = KV.loopsDone(c.K, sid); return h('small', { class: 'kvloops', title: 'Boucles faites' }, ['A', 'B', 'C'].map((k) => h('i', { class: L[k] ? 'ok' : '' }, k))); };
  const namesNode = (g) => h('div', { class: `kvnames ${g.relay ? 'relay' : ''}` }, g.sids.map((sid, i) => h('span', { class: 'kvname', style: g.relay && !KV.isLegRelay(g) && KV.RELAY_LEGS[i] ? { '--leg': KV.RELAY_LEGS[i].color } : null },
    c.name(sid), KV.formOf(g) === 'eval' ? loopsTag(sid) : null)));
  const head = (g, label, menuNode) => h('header', null, h('span', { class: 'kvnum' }, String(g.n)), h('b', { class: 'kvcourse' }, label), menuNode);
  const title = (g) => `${KV.formLabel(KV.formOf(g))}${g.course || KV.formOf(g) !== 'libre' ? ` · ${KV.courseOf(c.K, g.course).name}` : ''}`;

  const card = (g) => {
    const st = KV.stateOf(c.K, g, t);
    const p = KV.partnerOf(s, g);
    if (p) return duelCard(g, p);
    const attrs = { class: `kvcard pastel ${st}`, style: pastel(hueOf(g)), 'data-gid': g.id, 'data-st': st };
    if (KV.isDuoGroup(g)) return duoCard(g, attrs);
    if (KV.isLegRelay(g)) return relayCard(g, attrs);
    return h('section', attrs, head(g, title(g), groupMenu(g, 'Groupe')), namesNode(g),
      g.note ? h('div', { class: 'kvnote' }, `✎ ${g.note}`) : null,
      g.start ? [timeNode(g),
        h('button', { type: 'button', class: 'kvbtn arrive', onClick: () => apply(() => arriveNow(g)) }, icon('check', 24), 'Arrivé')]
        : goBtn([g]));
  };
  // Défi : deux demi-cartes liées, un seul GO, un STOP par côté
  const duelCard = (a, b) => {
    const half = (g) => {
      const st = KV.stateOf(c.K, g, t);
      return h('div', { class: `kvhalf ${st}`, 'data-gid': g.id, 'data-st': st }, namesNode(g),
        g.start ? (g.end ? h('div', { class: 'kvdigits' }, mmss(g.end - g.start)) : timeNode(g)) : null,
        g.start && !g.end ? h('button', { type: 'button', class: 'kvbtn arrive sm', onClick: () => apply(() => { KV.arrive(g); buzz('tap'); }) }, icon('check', 20), 'STOP') : null,
        g.end ? h('div', { class: 'kvmeta' }, `Arrivé à ${clock(g.end)}`, h('button', { type: 'button', class: 'linkbtn', onClick: () => apply(() => KV.undoArrive(g)) }, ' annuler'),
          h('button', { type: 'button', class: `kvbal ${g.found == null ? 'todo' : ''}`, onClick: () => resultDialog(c, g, apply, s) }, g.found == null ? 'Balises' : `${g.found}/${g.sought}`)) : null);
    };
    const st = KV.stateOf(c.K, a, t);
    return h('section', { class: `kvcard kvduel pastel ${st}`, style: pastel(hueOf(a)), 'data-pair': a.pair },
      head(a, `Défi · ${KV.courseOf(c.K, a.course).name}`, groupMenu(a, 'Défi', [a, b])),
      h('div', { class: 'kvduelrow' }, half(a), h('div', { class: 'kvvs' }, 'contre'), half(b)),
      a.start ? null : goBtn([a, b]));
  };
  // Répartition et mass start : un chrono pour le groupe, un STOP par duo ; balises dès qu'un duo rentre
  const duoCard = (g, attrs) => {
    const share = KV.formOf(g) === 'mass' && g.dsought;
    return h('section', { ...attrs, class: `${attrs.class} kvduos` }, head(g, title(g), groupMenu(g, 'Groupe')),
      g.note ? h('div', { class: 'kvnote' }, `✎ ${g.note}`) : null,
      g.duos.map((d, i) => h('div', { class: `kvduo ${g.dend[i] ? 'in' : g.start ? 'out' : ''}` },
        h('span', { class: 'kvduonames' }, d.map(c.name).join(' · '), share ? h('small', { class: 'kvshare' }, ` ${g.dsought[i]} bal.`) : null),
        g.dend[i] ? [h('b', { class: 'kvduotime' }, mmss(g.dend[i] - g.start)),
          g.dfound ? h('button', { type: 'button', class: `kvbal ${balTxt(g, i) === 'Balises' ? 'todo' : ''}`, onClick: () => resultDialog(c, g, apply, s, i) }, balTxt(g, i)) : null]
          : g.start ? h('button', { type: 'button', class: 'kvbtn arrive sm', onClick: () => apply(() => { KV.arriveDuo(g, i); buzz('tap'); }) }, icon('check', 18), 'STOP') : null)),
      g.start ? (g.end ? null : timeNode(g)) : goBtn([g]));
  };
  // Relais : le coureur en piste a son STOP ; STOP = le suivant part aussitôt
  const relayCard = (g, attrs) => {
    const cur = KV.curLeg(g);
    return h('section', { ...attrs, class: `${attrs.class} kvrelay` }, head(g, title(g), groupMenu(g, 'Relais')),
      g.note ? h('div', { class: 'kvnote' }, `✎ ${g.note}`) : null,
      g.sids.map((sid, i) => { const L = KV.legOf(c.K, g.order[i]); const done = !!g.lend[i];
        return h('div', { class: `kvlegrow ${i === cur ? 'now' : done ? 'in' : ''}`, style: { '--leg': L.color } },
          h('span', { class: 'kvlegk' }, L.label), h('span', { class: 'kvduonames' }, c.name(sid)),
          done ? [h('b', { class: 'kvduotime' }, mmss(g.lend[i] - KV.legStart(g, i))),
            h('button', { type: 'button', class: `kvbal ${g.lfound[i] == null ? 'todo' : ''}`, onClick: () => resultDialog(c, g, apply, s, i) }, g.lfound[i] == null ? 'Balises' : `${g.lfound[i]}/${g.lsought[i]}`)]
            : i === cur ? h('button', { type: 'button', class: 'kvbtn arrive sm', onClick: () => apply(() => { KV.arriveLeg(g); buzz('tap'); }) }, icon('check', 18), 'STOP')
              : h('small', { class: 'muted' }, g.start ? 'attend' : ''));
      }),
      g.start ? (g.end ? null : timeNode(g)) : goBtn([g]));
  };
  const small = (g) => {
    const res = KV.resultOf(c.K, g);
    const todo = KV.needsBalises(c.K, g) || (!KV.isDuoGroup(g) && !KV.isLegRelay(g) && g.found == null && g.sought);
    return h('button', { type: 'button', class: `kvsmall pastel ${res.late ? 'late' : ''}`, style: pastel(hueOf(g)), onClick: () => resultDialog(c, g, apply, s) },
      h('b', null, g.sids.filter((x, i, a) => a.indexOf(x) === i).map(c.name).join(' · ')), h('span', null, title(g)),
      h('span', null, `${mmss(res.time)}${res.late ? ' (hors temps)' : ''}`),
      h('span', { class: todo ? 'todo' : '' }, todo ? 'balises à saisir' : g.found != null ? `${g.found}/${g.sought} balises` : 'balises saisies'),
      g.note ? h('span', { class: 'kvnote' }, `✎ ${g.note}`) : null);
  };
  // élèves pas encore partis (en petit) ; toucher = nouveau départ
  const waitNode = () => {
    const busy = KV.busyStudents(s);
    const wait = c.students.filter((x) => !busy.has(x.id) && practices(c.cls, x.id));
    if (!wait.length || !s.groups.length) return null;
    return h('div', { class: 'kvwait' }, h('span', { class: 'kvwaith' }, `Pas encore partis · ${wait.length}`),
      wait.map((x) => { const n = KV.runsOf(s, x.id);
        return h('button', { type: 'button', class: `kvw ${n ? '' : 'zero'}`, onClick: () => groupDialog(c, s, apply, null, x.id) }, studentLabel(x), h('small', null, n ? `${n} parcours` : 'aucun parcours')); }));
  };
  requestAnimationFrame(fitKv);
  return screen([banner,
    h('div', { class: 'scroll grow kvbody', 'data-keep': 'kv' },
      active.length ? h('div', { class: 'kvgrid', 'data-fit': '0' }, active.map(card))
        : h('div', { class: 'empty' }, h('h2', null, s.groups.length ? 'Aucun groupe dehors' : 'Pas encore de groupe'), h('p', null, 'Touchez « Nouveau groupe » : la forme, les élèves, le parcours, « Prêt », puis GO sur la carte.')),
      waitNode(),
      backs.length ? h('div', { class: 'kvbacks' },
        h('button', { type: 'button', class: 'kvbackhead', onClick: () => { V.showBack = !V.showBack; render(); } }, icon(V.showBack ? 'up' : 'plus', 18), `Rentrés (${backs.length})`, backs.some((g) => KV.needsBalises(c.K, g) || (g.found == null && g.sought && !KV.isDuoGroup(g) && !KV.isLegRelay(g))) ? h('span', { class: 'muted small' }, ' · touchez un groupe pour saisir ses balises') : null),
        V.showBack ? h('div', { class: 'kvsmalls' }, backs.map(small)) : null) : null)]);
});
window.addEventListener('resize', () => { if (app.route?.name === 'kivaou') fitKv(); });

/** Balises d'un duo, en court (« 7/10 » ; « Balises » si rien n'est saisi). */
function balTxt(g, i) {
  const own = g.dfound?.[i], com = g.csought != null ? g.cfound : 0;
  if (own == null || com == null) return 'Balises';
  return `${(com || 0) + own}/${(g.csought || 0) + g.dsought[i]}`;
}

// ---------- Fenêtres (sans clavier, sauf le commentaire) ----------

/**
 * Nouveau groupe (3.1) : six formes. La fenêtre s'ouvre préréglée sur la forme et le parcours du groupe précédent :
 * on change d'un toucher. Les élèves se touchent dans l'ordre (duos 1-2, 3-4 ; relais : 1er, 2e, 3e).
 */
function groupDialog(c, s, apply, g = null, pre = null) {
  const K = c.K;
  const busy = KV.busyStudents(s);
  const last = K.settings.last || {};
  const st = { form: g ? KV.formOf(g) : (last.form || 'libre'), side: 'a', picks: g ? [...g.sids] : pre ? [pre] : [], picksB: [], course: null, runners: [] };
  if (g?.pair) { const p = KV.partnerOf(s, g); st.picksB = p ? [...p.sids] : []; }
  if (g && KV.isLegRelay(g)) st.runners = g.sids.map((sid, i) => ({ sid, leg: g.order[i] }));
  // Préréglé sur le parcours du groupe précédent de la même forme ; 3.3.1 : s'il ne reste qu'un parcours à faire
  // pour ces élèves (sauf mass start), c'est lui. Un parcours touché à la main n'est plus changé.
  const pickCourse = () => {
    const list = KV.coursesOf(K, st.form);
    const want = g ? g.course : st.manual ? st.course : last.course?.[st.form];
    st.course = list.some((x) => x.id === want) ? want : (st.form === 'libre' && !want && g ? null : list[0]?.id || null);
    st.last1 = false;
    if (!g && !st.manual && st.form !== 'mass') {
      const one = KV.lastToDo(K, st.form, st.form === 'relais' ? st.runners.map((r) => r.sid) : [...st.picks, ...st.picksB]);
      if (one) { st.course = one; st.last1 = true; }
    }
  };
  pickCourse();
  const legsOrder = () => (K.settings.legs || KV.LEGS_DEFAULT).map((l) => l.k);
  const body = h('div', { class: 'dlg-body kvdlg' });
  const MAX = { eval: 2, relais: 3 };
  const tap = (x) => {
    if (st.form === 'relais') {
      const free = legsOrder().find((k) => !st.runners.some((r) => r.leg === k));
      if (!free) { toast('Relais : trois relayeurs. Touchez un relayeur pour le retirer.'); return; }
      st.runners.push({ sid: x.id, leg: free }); pickCourse(); paint(); return; // un élève peut courir deux fois (absents)
    }
    const A = st.form === 'defi' && st.side === 'b' ? st.picksB : st.picks, O = A === st.picks ? st.picksB : st.picks;
    const i = A.indexOf(x.id);
    if (i >= 0) A.splice(i, 1);
    else {
      if (MAX[st.form] && A.length >= MAX[st.form]) { toast(`${KV.formLabel(st.form)} : ${MAX[st.form]} élèves au plus.`); return; }
      const j = O.indexOf(x.id); if (j >= 0) O.splice(j, 1);
      A.push(x.id);
    }
    pickCourse(); paint();
  };
  const runsTag = (sid) => { const n = KV.runsOf(s, sid); return h('small', { class: 'kvruns' }, n ? `${n} parcours` : '—'); };
  const chip = (x) => {
    if (st.form === 'relais') {
      const legs = st.runners.map((r, i) => (r.sid === x.id ? i : -1)).filter((i) => i >= 0);
      const L = legs.length ? KV.legOf(K, st.runners[legs[0]].leg) : null;
      return h('button', { type: 'button', class: `kvchip big ${legs.length ? 'on' : ''}`, style: L ? { '--leg': L.color } : null, onClick: () => tap(x) },
        legs.length ? h('small', { class: 'kvleg' }, legs.map((i) => `${i + 1}. ${KV.legOf(K, st.runners[i].leg).label}`).join(' + ')) : null, studentLabel(x), runsTag(x.id));
    }
    const ia = st.picks.indexOf(x.id), ib = st.picksB.indexOf(x.id);
    const duoTag = ['repart', 'mass'].includes(st.form) && ia >= 0 ? `Duo ${Math.min(Math.floor(ia / 2) + 1, Math.max(1, KV.duosOf(st.picks).length))}` : null;
    const loops = st.form === 'eval' ? KV.loopsDone(K, x.id) : null;
    return h('button', { type: 'button', class: `kvchip big ${ia >= 0 ? 'on' : ''} ${ib >= 0 ? 'onb' : ''}`, onClick: () => tap(x) },
      duoTag ? h('small', { class: 'kvleg' }, duoTag) : null, studentLabel(x),
      loops ? h('small', { class: 'kvloops' }, ['A', 'B', 'C'].map((k) => h('i', { class: loops[k] ? 'ok' : '' }, k))) : runsTag(x.id));
  };
  const hint = {
    libre: 'Un ou plusieurs élèves, sur un parcours ou sans parcours.',
    defi: 'Touchez le 1er duo, « Contre », puis le 2e duo : une carte double, un seul GO.',
    repart: 'Touchez 4 élèves : duo 1 = les deux premiers, duo 2 = les deux suivants. Les balises communes sont validées pour les deux duos.',
    mass: 'Touchez 4 élèves (deux duos). Départ commun : un GO pour tous les mass start. Balises partagées, au moins 4 par duo.',
    relais: 'Touchez les relayeurs dans l\'ordre de passage ; touchez la spécialité d\'un relayeur pour la changer. Un élève peut courir deux fois s\'il manque quelqu\'un.',
    eval: 'Seul ou à deux. A ✓ B C : boucles déjà faites.',
  };
  const paint = () => {
    const inGroup = new Set([...st.picks, ...st.picksB, ...st.runners.map((r) => r.sid), ...(g ? g.sids : [])]);
    const pool = c.students.filter((x) => (!busy.has(x.id) && practices(c.cls, x.id)) || inGroup.has(x.id));
    const courses = KV.coursesOf(K, st.form);
    body.replaceChildren(...[
      g ? null : h('div', { class: 'seg kvforms' }, KV.FORMS.map((f) => h('button', { type: 'button', class: st.form === f.k ? 'on' : '',
        onClick: () => { st.form = f.k; st.side = 'a'; st.picksB = []; st.manual = false; if (f.k === 'relais') { st.runners = st.picks.slice(0, 3).map((sid, i) => ({ sid, leg: legsOrder()[i] })); } else if (MAX[f.k]) st.picks = st.picks.slice(0, MAX[f.k]); pickCourse(); paint(); } }, f.label))),
      h('p', { class: 'muted small' }, hint[st.form]),
      st.form === 'relais' && st.runners.length ? h('div', { class: 'kvrunners' }, st.runners.map((rr, i) => h('div', { class: 'kvrunner', style: { '--leg': KV.legOf(K, rr.leg).color } },
        h('b', null, `${i + 1}.`), h('span', { class: 'grow' }, c.name(rr.sid)),
        h('div', { class: 'seg sm' }, legsOrder().map((k) => h('button', { type: 'button', class: rr.leg === k ? 'on' : '', onClick: () => { const o = st.runners.find((y) => y.leg === k); if (o) o.leg = rr.leg; rr.leg = k; paint(); } }, KV.legOf(K, k).label))),
        iconBtn('close', 'Retirer', () => { st.runners.splice(i, 1); pickCourse(); paint(); }, 'sm')))) : null,
      st.form === 'defi' ? h('div', { class: 'kvsides' },
        h('button', { type: 'button', class: `kvside ${st.side === 'a' ? 'on' : ''}`, onClick: () => { st.side = 'a'; paint(); } }, h('b', null, `Duo 1 (${st.picks.length})`), h('span', null, st.picks.map(c.name).join(', ') || 'touchez des élèves')),
        h('span', { class: 'kvvs' }, 'contre'),
        h('button', { type: 'button', class: `kvside b ${st.side === 'b' ? 'on' : ''}`, onClick: () => { st.side = 'b'; paint(); } }, h('b', null, `Duo 2 (${st.picksB.length})`), h('span', null, st.picksB.map(c.name).join(', ') || 'touchez « Contre »'))) : null,
      h('div', { class: 'field' }, st.form === 'defi' ? (st.side === 'a' ? 'Élèves du duo 1' : 'Élèves du duo 2') : 'Élèves', h('div', { class: 'kvpick' }, pool.map(chip))),
      st.form === 'defi' && st.side === 'a' && !g ? btn('Contre', { icon: 'link', cls: 'primary', disabled: !st.picks.length, onClick: () => { st.side = 'b'; paint(); } }) : null,
      h('div', { class: 'field' }, st.form === 'relais' ? 'Circuit' : 'Parcours', h('div', { class: 'kvpick' },
        st.form === 'libre' ? h('button', { type: 'button', class: `kvchip course ${st.course == null ? 'on' : ''}`, onClick: () => { st.course = null; st.manual = true; paint(); } }, 'Sans parcours', h('small', null, ` ${K.settings.maxMin} min`)) : null,
        courses.map((x) => h('button', { type: 'button', class: `kvchip course ${st.course === x.id ? 'on' : ''}`, onClick: () => { st.course = x.id; st.manual = true; paint(); } }, x.name,
          st.form === 'relais' ? null : h('small', null, ` ${x.balises} bal. · ${x.maxMin} min`)))),
        st.last1 && courses.length > 1 ? h('small', { class: 'muted' }, 'Dernier parcours à faire pour ces élèves.') : null)].filter(Boolean));
  };
  paint();
  const save = () => {
    const f = st.form;
    const n = f === 'relais' ? st.runners.length : st.picks.length;
    if (!n) { toast('Choisissez au moins un élève.'); return false; }
    if (f === 'defi' && !st.picksB.length) { toast('Choisissez le 2e duo (touchez « Contre »).'); return false; }
    if (f === 'relais' && n !== 3) { toast('Relais : trois relayeurs.'); return false; }
    if (['repart', 'mass'].includes(f) && n < 2) { toast('Au moins un duo.'); return false; }
    apply(() => {
      K.settings.last = { form: f, course: { ...(K.settings.last?.course || {}), [f]: st.course } }; // préréglé pour le groupe suivant
      if (g) return editGroup(c, s, g, st);
      if (f === 'defi') KV.addDuel(K, s, st.picks, st.picksB, st.course);
      else if (f === 'relais') KV.addRelay(K, s, st.runners, st.course);
      else if (f === 'repart' || f === 'mass') KV.addDuoGroup(K, s, st.picks, st.course, f);
      else KV.addGroup(K, s, st.picks, st.course, { form: f });
    });
    return undefined;
  };
  openDialog({ title: g ? 'Modifier le groupe' : 'Nouveau départ', body, wide: true, actions: g ? [{ label: 'Annuler' }, { label: 'Enregistrer', primary: true, onClick: save }]
    : [{ label: 'Annuler' }, { label: 'Prêt', primary: true, onClick: save }] }); // le départ se fait par le GO de la carte
}

/** 3.1 · Modifier un groupe sans remettre sa course à zéro (départ et arrivées gardés). */
function editGroup(c, s, g, st) {
  const crs = KV.courseOf(c.K, st.course);
  if (g.course !== st.course) { g.course = st.course; g.maxMin = crs.maxMin || c.K.settings.maxMin; if (!KV.isDuoGroup(g) && !KV.isLegRelay(g)) g.sought = crs.balises || g.sought; }
  if (KV.isLegRelay(g)) {
    g.sids = st.runners.map((r) => r.sid);
    st.runners.forEach((r, i) => { if (g.order[i] !== r.leg) { g.order[i] = r.leg; g.legMax[i] = KV.legOf(c.K, r.leg).maxMin; g.lsought[i] = KV.legOf(c.K, r.leg).balises; } });
  } else if (KV.isDuoGroup(g)) {
    const duos = KV.duosOf(st.picks);
    const keep = (arr, v) => duos.map((_, i) => (arr?.[i] !== undefined ? arr[i] : v));
    g.dend = keep(g.dend, null); g.dfound = g.dfound ? keep(g.dfound, null) : g.dfound;
    if (g.dsought) g.dsought = KV.formOf(g) === 'mass' && duos.length !== g.duos.length ? KV.splitBalises(g.dsought.reduce((a, b) => a + b, 0), duos.length) : keep(g.dsought, g.dsought[0]);
    g.duos = duos; g.sids = duos.flat();
  } else {
    g.sids = [...st.picks];
    const p = KV.partnerOf(s, g);
    if (p && st.picksB.length) p.sids = [...st.picksB];
    if (p) { p.course = g.course; p.maxMin = g.maxMin; p.sought = g.sought; }
  }
}

const stepper = (val, set, { min = 0, max = 99, unit = '', label = 'Valeur' } = {}) => kStepper(label, val, set, { min, max, unit, big: true });

/** 3.1 · Commentaire d'un groupe (visible sur la carte et dans le bilan). */
function noteDialog(c, g, apply) {
  const ta = h('textarea', { rows: 3, placeholder: 'Ex. : s\'est perdu vers la balise 4, a aidé un camarade…', style: { width: '100%' } }, g.note || '');
  ta.value = g.note || '';
  openDialog({ title: `Commentaire · ${g.sids.map(c.name).join(', ')}`, body: h('div', { class: 'dlg-body' }, ta),
    actions: [{ label: 'Annuler' }, { label: 'Enregistrer', primary: true, onClick: () => apply(() => { g.note = ta.value.trim(); if (!g.note) delete g.note; }) }] });
  setTimeout(() => ta.focus(), 50);
}

/**
 * Balises d'un groupe rentré (ou d'un duo / relayeur rentré : only = son indice) et commentaire.
 * Répartition : balises communes (validées pour les deux duos) + balises propres ; mass start : part de chaque duo (4 minimum).
 */
function resultDialog(c, g, apply, s = null, only = null) {
  const K = c.K;
  const W = JSON.parse(JSON.stringify({ found: g.found, sought: g.sought, cfound: g.cfound, dfound: g.dfound, dsought: g.dsought, lfound: g.lfound }));
  const body = h('div', { class: 'dlg-body kvdlg' });
  const ta = h('textarea', { rows: 2, placeholder: 'Commentaire (facultatif)', style: { width: '100%' } }); ta.value = g.note || '';
  const show = (i) => only == null || only === i;
  const paint = () => {
    const parts = [];
    if (KV.isDuoGroup(g) && W.dfound) {
      if (g.csought != null) parts.push(h('div', { class: 'field' }, `Balises communes (validées pour les deux duos, sur ${g.csought})`, stepper(W.cfound ?? g.csought, (v) => { W.cfound = v; paint(); }, { max: g.csought, label: 'Balises communes' })));
      g.duos.forEach((d, i) => { if (!show(i) || !g.dend[i]) return;
        parts.push(h('div', { class: 'field' }, `${d.map(c.name).join(' · ')} : balises ${g.csought != null ? 'propres ' : ''}validées (sur ${W.dsought[i]})`,
          stepper(W.dfound[i] ?? W.dsought[i], (v) => { W.dfound[i] = v; paint(); }, { max: W.dsought[i], label: 'Balises validées' })));
        if (KV.formOf(g) === 'mass') parts.push(h('div', { class: 'field' }, 'Balises à chercher pour ce duo (4 minimum)', stepper(W.dsought[i], (v) => { KV.setShare(W, i, v); paint(); }, { min: KV.MASS_MIN, label: 'Part du duo' })));
      });
    } else if (KV.isLegRelay(g)) {
      g.sids.forEach((sid, i) => { if (!show(i) || !g.lend[i]) return;
        parts.push(h('div', { class: 'field' }, `${c.name(sid)} (${KV.legOf(K, g.order[i]).label}) : balises validées sur ${g.lsought[i]}`,
          stepper(W.lfound[i] ?? g.lsought[i], (v) => { W.lfound[i] = v; paint(); }, { max: g.lsought[i], label: 'Balises validées' }))); });
    } else {
      const sought = W.sought ?? KV.courseOf(K, g.course).balises ?? 0;
      parts.push(h('p', { class: 'kvnames' }, g.sids.map(c.name).join(' · ')),
        h('div', { class: 'field' }, 'Balises validées', stepper(W.found ?? sought, (v) => { W.found = v; paint(); }, { max: sought, label: 'Balises validées' })),
        h('div', { class: 'field' }, 'Balises cherchées', stepper(sought, (v) => { W.sought = v; W.found = Math.min(W.found ?? v, v); paint(); }, { min: 1, label: 'Balises cherchées' })),
        h('p', { class: 'muted small' }, `Malus : ${K.settings.malusMin} min par balise manquée.`));
    }
    body.replaceChildren(...parts, ta);
  };
  paint();
  const commit = () => apply(() => {
    if (KV.isDuoGroup(g) && W.dfound) {
      if (g.csought != null) g.cfound = W.cfound ?? g.csought;
      g.duos.forEach((_, i) => { if (show(i) && g.dend[i]) g.dfound[i] = W.dfound[i] ?? W.dsought[i]; });
      g.dsought = W.dsought;
    } else if (KV.isLegRelay(g)) g.sids.forEach((_, i) => { if (show(i) && g.lend[i]) g.lfound[i] = W.lfound[i] ?? g.lsought[i]; });
    else { g.sought = W.sought ?? KV.courseOf(K, g.course).balises ?? g.sought; g.found = W.found ?? g.sought; }
    g.note = ta.value.trim(); if (!g.note) delete g.note;
  });
  const ses = s || K.sessions.find((x) => x.groups.includes(g));
  const undo = only != null && KV.isDuoGroup(g) ? { label: 'Pas encore rentré', onClick: () => apply(() => KV.undoDuo(g, only)) }
    : only != null ? null : { label: 'Pas encore rentré', onClick: () => apply(() => (KV.isLegRelay(g) ? KV.undoLeg(g) : KV.isDuoGroup(g) ? g.dend.forEach((_, i) => KV.undoDuo(g, i)) : KV.undoArrive(g))) };
  openDialog({ title: `${KV.formLabel(KV.formOf(g))} · ${KV.courseOf(K, g.course).name}`, body, actions: [
    only == null ? { label: 'Supprimer ce résultat', danger: true, onClick: () => { const i = ses.groups.indexOf(g); apply(() => { ses.groups.splice(i, 1); }); toast('Résultat supprimé.', { action: 'Annuler', ms: 8000, onAction: () => apply(() => { ses.groups.splice(i, 0, g); }) }); } } : null,
    undo,
    { label: 'Enregistrer', primary: true, onClick: commit }].filter(Boolean) });
}

/** Réglages Kivaou (fenêtre de l'outil et Réglages › Préréglages : même éditeur). 3.1 : les parcours, forme par forme. */
function kivaouEdit(S, repaint) {
  KV.normalizeSettings(S);
  const row = (x) => h('div', { class: 'listrow kvcrs' },
    h('input', { type: 'text', value: x.name, 'aria-label': 'Nom du parcours', class: 'grow', onChange: (e) => { x.name = e.target.value.trim() || x.name; } }),
    x.form === 'relais' ? null : stepper(x.balises, (v) => { x.balises = v; if (x.common != null) x.common = Math.min(x.common, v); repaint(); }, { min: 1, max: 40, unit: ' bal.', label: 'Balises' }),
    x.form === 'repart' ? stepper(x.common ?? 5, (v) => { x.common = v; repaint(); }, { min: 0, max: x.balises, unit: ' comm.', label: 'Balises communes' }) : null,
    x.form === 'relais' ? null : stepper(x.maxMin, (v) => { x.maxMin = v; repaint(); }, { min: 1, max: 120, unit: ' min', label: 'Temps maximum' }),
    iconBtn('trash', 'Retirer', () => { S.courses.splice(S.courses.indexOf(x), 1); repaint(); }, 'sm', { disabled: KV.coursesOf({ settings: S }, x.form).length <= 1 }));
  const add = (f) => btn('Ajouter un parcours', { icon: 'plus', cls: 'small soft', onClick: () => {
    const n = KV.coursesOf({ settings: S }, f).length + 1;
    S.courses.push({ id: uid(), form: f, name: f === 'relais' ? `Relais n°${n}` : `Parcours ${n}`, balises: 6, maxMin: 15, ...(f === 'repart' ? { common: 5 } : {}), ...(f === 'eval' ? { loop: 'C' } : {}) }); repaint(); } });
  return [
    block('Course', [
      h('div', { class: 'field' }, 'Temps maximum sans parcours (forme libre)', stepper(S.maxMin, (v) => { S.maxMin = v; repaint(); }, { min: 1, max: 120, unit: ' min', label: 'Temps maximum' })),
      checkRow('Départ groupé : un seul GO lance le chrono de toute la classe', !!S.grouped, (v) => { S.grouped = v; })]),
    ...KV.FORMS.map((f) => block(`${f.label} · parcours`, [
      ...KV.coursesOf({ settings: S }, f.k).map(row),
      f.k === 'relais' ? h('div', { class: 'field' }, 'Spécialités (les mêmes pour chaque circuit)', S.legs.map((L) => h('div', { class: 'listrow kvcrs', style: { borderLeft: `6px solid ${L.color}` } },
        h('b', { class: 'grow' }, L.label),
        stepper(L.balises, (v) => { L.balises = v; repaint(); }, { min: 1, max: 40, unit: ' bal.', label: 'Balises' }),
        stepper(L.maxMin, (v) => { L.maxMin = v; repaint(); }, { min: 1, max: 60, unit: ' min', label: 'Temps maximum' })))) : null,
      add(f.k)], { more: f.k !== 'libre' })),
    block('Plus de réglages', [h('div', { class: 'field' }, 'Malus par balise manquée (forme libre et défi)', stepper(S.malusMin, (v) => { S.malusMin = v; repaint(); }, { min: 0, max: 30, unit: ' min', label: 'Malus' }))], { more: true })];
}
registerPreset('kivaou', { def: () => JSON.parse(JSON.stringify(KV.KV_DEFAULT)), edit: kivaouEdit,
  summary: (p) => { const S = KV.normalizeSettings(JSON.parse(JSON.stringify(p))); return `sans parcours ${S.maxMin} min max · ${KV.FORMS.map((f) => `${f.label} (${KV.coursesOf({ settings: S }, f.k).length})`).join(', ')} · malus ${S.malusMin} min${S.grouped ? ' · départ groupé' : ''}`; } });

// ---------- Bilan ----------

export function bilanNode(c, s, interactive = false) {
  const mode = interactive ? V.sortBy : 'rank';
  const seg = interactive ? h('div', { class: 'seg' }, [['rank', 'Classement'], ['eleve', 'Par élève'], ['group', 'Par groupe'], ['course', 'Par parcours'], ['all', 'Depuis le début']].map(([k, l]) => h('button', { type: 'button', class: mode === k ? 'on' : '', onClick: () => { V.sortBy = k; render(); } }, l))) : null;
  const sessions = [...c.K.sessions].filter((x) => x.groups.length).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.createdAt || 0) - (a.createdAt || 0)));
  const label = (x) => { const same = sessions.filter((y) => y.date === x.date); return `Séance du ${fmtDate(x.date)}${same.length > 1 ? ` (${same.length - same.indexOf(x)})` : ''}`; };
  if (mode === 'all') {
    const rows = KV.overall(c.K, c.students.map((x) => x.id));
    return h('div', null, h('div', { class: 'row wrap', style: { marginBottom: '10px' } }, seg, h('span', { class: 'muted small' }, `${sessions.length} séance(s) · une ligne par élève`)),
      h('div', { style: { overflowX: 'auto' } }, h('table', { class: 'edit restab kvtab' },
        h('thead', null, h('tr', null, ['Élève', 'Sorties', 'Parcours faits', 'Balises', 'Meilleur temps', 'Hors temps'].map((x) => h('th', null, x)))),
        h('tbody', null, rows.map((x) => h('tr', null, h('td', null, c.name(x.sid)), h('td', null, String(x.runs || '–')), h('td', null, x.courses || '–'),
          h('td', null, x.sought ? `${x.found}/${x.sought}` : '–'), h('td', null, x.best != null ? mmss(x.best) : '–'), h('td', null, x.late ? String(x.late) : '–')))))));
  }
  if (mode === 'eleve') {
    const rows = KV.perStudent(c.K, s, c.students.map((x) => x.id)).sort((a, b) => b.runs.length - a.runs.length || collator.compare(c.name(a.sid), c.name(b.sid)));
    return h('div', null, h('div', { class: 'row wrap', style: { marginBottom: '10px' } }, seg, h('span', { class: 'muted small' }, 'Parcours terminés dans la séance, élève par élève')),
      h('div', { style: { overflowX: 'auto' } }, h('table', { class: 'edit restab kvtab' },
        h('thead', null, h('tr', null, ['Élève', 'Parcours', 'Détail'].map((x) => h('th', null, x)))),
        h('tbody', null, rows.map((x) => h('tr', null, h('td', null, h('b', null, c.name(x.sid))), h('td', null, String(x.runs.length || '–')),
          h('td', { class: 'kvdet' }, x.runs.length ? x.runs.map((u) => h('span', { class: u.late ? 'late' : '' }, `${u.course} ${mmss(u.time)}${u.found != null ? ` · ${u.found}/${u.sought}` : ''}${u.late ? ' · H.T.' : ''}`)) : '–')))))));
  }
  const rows = KV.bilan(c.K, s);
  if (!rows.length) return h('div', null, interactive ? h('div', { class: 'row wrap', style: { marginBottom: '10px' } }, seg) : null, h('p', { class: 'muted' }, 'Pas encore de groupe pour cette séance.'));
  if (mode === 'group') rows.sort((a, b) => a.group - b.group || collator.compare(c.name(a.sid), c.name(b.sid)));
  if (mode === 'course') rows.sort((a, b) => collator.compare(a.course, b.course) || (a.done - b.done) * -1 || (a.late - b.late) || (a.total - b.total));
  if (mode === 'course') { const by = {}; for (const x of rows) { if (!x.done) continue; by[x.course] ??= []; by[x.course].push(x); } for (const list of Object.values(by)) list.forEach((x, i) => { x.crank = i > 0 && list[i - 1].total === x.total && list[i - 1].late === x.late ? list[i - 1].crank : i + 1; }); }
  const names = (gid, sid) => [...new Set(s.groups.find((g) => g.id === gid)?.sids || [])].filter((x) => x !== sid).map(c.name).join(', ');
  const notes = rows.some((x) => x.note);
  return h('div', null,
    interactive ? h('div', { class: 'row wrap', style: { marginBottom: '10px' } },
      sessions.length > 1 ? h('select', { 'aria-label': 'Séance', onChange: (e) => { V.sessionId = e.target.value; render(); } }, sessions.map((x) => h('option', { value: x.id, selected: x.id === s.id }, label(x)))) : null,
      seg, h('span', { class: 'muted small' }, `Total = temps + ${c.K.settings.malusMin} min par balise manquée · hors temps : toujours derniers`)) : null,
    h('div', { style: { overflowX: 'auto' } }, h('table', { class: 'edit restab kvtab' },
      h('thead', null, h('tr', null, ['Rang', 'Élève', 'Avec', 'Parcours', 'Temps', 'Balises', 'Total', notes ? 'Commentaire' : null].filter(Boolean).map((x) => h('th', null, x)))),
      h('tbody', null, rows.map((x, i) => h('tr', { class: `${x.late ? 'late' : ''} ${(mode === 'group' && i && rows[i - 1].group !== x.group) || (mode === 'course' && i && rows[i - 1].course !== x.course) ? 'sep' : ''}` },
        h('td', null, x.done ? (x.late ? 'H.T.' : String(mode === 'course' ? x.crank : x.rank)) : '–'), h('td', null, h('b', null, c.name(x.sid))),
        h('td', { class: 'muted' }, names(x.gid, x.sid) || '–'), h('td', null, x.course),
        h('td', null, x.done ? mmss(x.time) : 'dehors'), h('td', null, x.found != null ? `${x.found}/${x.sought}` : '–'),
        h('td', null, x.done ? h('b', null, mmss(x.total)) : '–'),
        notes ? h('td', { class: 'small' }, x.note || '') : null))))));
}

/** Onglet « Résultats » de la classe : un tableau par séance Kivaou de l'activité. */
export function kivaouResults(cls, act) {
  if (!act.kivaou?.sessions?.some((s) => s.groups.some((g) => g.end))) return [];
  const c = ctxFor({ classId: cls.id, actId: act.id });
  return [...act.kivaou.sessions].filter((s) => s.groups.some((g) => g.end)).sort((a, b) => (a.date < b.date ? 1 : -1))
    .map((s) => h('div', { class: 'ldres' }, h('h3', null, `${act.name} · Kivaou · ${fmtDate(s.date)}`), bilanNode(c, s, false)));
}

// ---------- 3.2 · Correction : une ligne par passage, tout se modifie sans perdre les temps ni les noms ----------
const CO = { sort: 'course' };
const parseTime = (v) => { const m = String(v).trim().match(/^(\d+)(?:[:h'.,](\d{1,2}))?$/); return m ? (Number(m[1]) * 60 + Number(m[2] || 0)) * 1000 : null; };
function correctNode(c, s, apply) {
  const K = c.K;
  const base = new Date(`${s.date}T12:00:00`).getTime();
  const sessions = [...K.sessions].filter((x) => x.groups.length || x.id === s.id).sort((a, b) => (a.date < b.date ? 1 : -1));
  const all = KV.bilan(K, s);
  const by = { course: (a, b) => collator.compare(a.course, b.course) || collator.compare(c.name(a.sid), c.name(b.sid)),
    eleve: (a, b) => collator.compare(c.name(a.sid), c.name(b.sid)), group: (a, b) => a.group - b.group || collator.compare(c.name(a.sid), c.name(b.sid)),
    rank: (a, b) => (b.done - a.done) || (a.rank || 0) - (b.rank || 0) };
  // 3.2.1 : l'ordre reste figé pendant la correction (« Retrier » pour le refaire)
  const fz = frozenSort(`kv:${s.id}:${CO.sort}`, all, (x) => `${x.gid}:${x.sid}:${x.li ?? ''}`, by[CO.sort]);
  const rows = fz.rows;
  const gOf = (x) => s.groups.find((g) => g.id === x.gid);
  const simple = (g) => !KV.isLegRelay(g) && !KV.isDuoGroup(g);
  const timeIn = (x) => h('input', { type: 'text', inputmode: 'numeric', class: 'kvcin', value: x.done ? mmss(x.time) : '', placeholder: 'mm:ss', 'aria-label': `Temps de ${c.name(x.sid)}`,
    onChange: (e) => { const ms = parseTime(e.target.value); if (ms == null) { toast('Temps à écrire en minutes:secondes, par exemple 12:30.'); return render(); } apply(() => KV.editTime(gOf(x), x, ms, base)); } });
  const bal = (x) => { const g = gOf(x); const f = x.found, so = x.sought;
    const set = (nf, ns) => apply(() => KV.editBalises(g, x, nf, ns));
    return h('span', { class: 'kvcbal' },
      h('button', { type: 'button', class: 'tn-sbtn', 'aria-label': 'Une balise de moins', onClick: () => set(Math.max(0, (f ?? so ?? 0) - 1), null) }, '−'),
      h('input', { type: 'number', min: 0, class: 'kvcso kvcfound', value: f ?? '', placeholder: '–', 'aria-label': 'Balises trouvées', onChange: (e) => set(e.target.value === '' ? null : Math.max(0, Number(e.target.value)), null) }), h('span', null, ' / '),
      h('input', { type: 'number', min: 0, class: 'kvcso', value: so ?? '', 'aria-label': 'Balises cherchées', onChange: (e) => set(f, e.target.value === '' ? null : Number(e.target.value)) }),
      h('button', { type: 'button', class: 'tn-sbtn plus', 'aria-label': 'Une balise de plus', onClick: () => set(Math.min(so ?? 99, (f ?? 0) + 1), null) }, '+')); };
  const courseSel = (x) => { const g = gOf(x); if (!simple(g)) return h('span', null, x.course);
    return h('select', { 'aria-label': 'Parcours', onChange: (e) => apply(() => KV.editCourse(K, g, e.target.value)) },
      KV.FORMS.map((f) => { const list = KV.coursesOf(K, f.k); return list.length ? h('optgroup', { label: f.label }, list.map((cr) => h('option', { value: cr.id, selected: cr.id === g.course }, cr.name))) : null; })); };
  const del = (x) => btn('', { icon: 'trash', cls: 'small soft', title: 'Supprimer ce passage', onClick: () => {
    const g = gOf(x), old = JSON.parse(JSON.stringify(s.groups));
    const what = KV.removeRun(s, g, x.sid); c.save(); render();
    toast(what === 'eleve' ? `Passage de ${c.name(x.sid)} supprimé.` : 'Groupe supprimé.', { action: 'Annuler', ms: 8000, onAction: () => apply(() => { s.groups = old; }) });
  } });
  const head = h('div', { class: 'row wrap kvchead' },
    sessions.length > 1 ? h('select', { 'aria-label': 'Séance', onChange: (e) => { V.sessionId = e.target.value; render(); } }, sessions.map((x) => h('option', { value: x.id, selected: x.id === s.id }, `Séance du ${fmtDate(x.date)}`))) : null,
    h('div', { class: 'seg' }, [['course', 'Par parcours'], ['eleve', 'Par élève'], ['group', 'Par groupe'], ['rank', 'Classement']].map(([k, l]) => h('button', { type: 'button', class: CO.sort === k ? 'on' : '', onClick: () => { CO.sort = k; resortAll(`kv:${s.id}:`); render(); } }, l))),
    fz.moved ? btn('Retrier', { icon: 'reset', cls: 'primary', onClick: () => { fz.resort(); render(); } }) : null,
    h('span', { class: 'grow' }),
    btn('Passage oublié', { icon: 'plus', onClick: () => addRunDialog(c, s, apply, base) }),
    btn('Appliquer les réglages actuels', { icon: 'reset', onClick: async () => {
      if (!(await confirmDialog('Les balises cherchées et les temps maximum de cette séance reprennent les réglages actuels (⋮ › Réglages). Les temps des élèves, leurs noms et les balises trouvées sont gardés.', 'Appliquer', { danger: false }))) return;
      const old = JSON.parse(JSON.stringify(s.groups)); let n = 0; apply(() => { n = KV.applySettings(K, s); });
      toast(`Réglages appliqués à ${n} groupe${n > 1 ? 's' : ''}.`, { action: 'Annuler', ms: 8000, onAction: () => apply(() => { s.groups = old; }) }); } }));
  return h('div', null, head,
    h('p', { class: 'muted small' }, `Corrigez un temps (mm:ss), les balises, le parcours ou le commentaire : le total (temps + ${K.settings.malusMin} min par balise manquée), le hors temps et le niveau proposé se recalculent. Un temps de groupe vaut pour tout le groupe.`),
    rows.length ? h('div', { style: { overflowX: 'auto' } }, h('table', { class: 'edit restab kvtab kvcorr' },
      h('thead', null, h('tr', null, ['Élève', 'Gr.', 'Parcours', 'Forme', 'Temps', 'Balises', 'Total', 'Commentaire', ''].map((x) => h('th', null, x)))),
      h('tbody', null, rows.map((x) => h('tr', { class: x.late ? 'late' : '' },
        h('td', null, h('b', null, c.name(x.sid))), h('td', null, String(x.group)), h('td', null, courseSel(x)), h('td', { class: 'small' }, KV.formLabel(x.form)),
        h('td', null, timeIn(x)), h('td', null, bal(x)), h('td', null, x.done ? h('b', null, `${mmss(x.total)}${x.late ? ' H.T.' : ''}`) : '–'),
        h('td', null, h('input', { type: 'text', class: 'kvcnote', value: gOf(x).note || '', placeholder: '…', 'aria-label': 'Commentaire', onChange: (e) => apply(() => { gOf(x).note = e.target.value.trim(); }) })),
        h('td', null, del(x))))))) : h('p', { class: 'muted' }, 'Pas encore de passage dans cette séance : « Passage oublié » en ajoute un.'));
}
function addRunDialog(c, s, apply, base) {
  const K = c.K;
  const st = { sids: new Set(), course: K.settings.courses[0]?.id || null, time: '', found: '' };
  const body = h('div', { class: 'dlg-body setbody' });
  const paint = () => body.replaceChildren(
    h('div', { class: 'field' }, 'Élèves', h('div', { class: 'chips' }, c.students.map((x) => h('button', { type: 'button', class: `chipbtn ${st.sids.has(x.id) ? 'on' : ''}`, onClick: () => { if (st.sids.has(x.id)) st.sids.delete(x.id); else st.sids.add(x.id); paint(); } }, studentLabel(x))))),
    h('label', { class: 'field' }, 'Parcours', h('select', { onChange: (e) => { st.course = e.target.value; } }, K.settings.courses.map((cr) => h('option', { value: cr.id, selected: cr.id === st.course }, `${cr.name} (${KV.formLabel(cr.form)})`)))),
    h('div', { class: 'row' }, h('label', { class: 'field' }, 'Temps (mm:ss)', h('input', { type: 'text', inputmode: 'numeric', value: st.time, placeholder: '12:30', onInput: (e) => { st.time = e.target.value; } })),
      h('label', { class: 'field' }, 'Balises trouvées', h('input', { type: 'number', min: 0, value: st.found, onInput: (e) => { st.found = e.target.value; } }))));
  paint();
  openDialog({ title: 'Passage oublié', body, actions: [{ label: 'Annuler' }, { label: 'Ajouter', primary: true, onClick: () => {
    const ms = parseTime(st.time);
    if (!st.sids.size || ms == null) { toast('Choisissez au moins un élève et écrivez le temps (mm:ss).'); return false; }
    apply(() => KV.addRun(K, s, [...st.sids], st.course, ms, st.found === '' ? null : Number(st.found), base));
  } }] });
}
