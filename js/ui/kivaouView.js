// Outil Kivaou (course d'orientation) : qui va où, minuteurs par groupe, retours, résultats et bilan.
// Écran de sécurité : en un coup d'œil, qui n'est pas rentré. Aucune saisie au clavier pendant la séance.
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
import { heartbeat, keepAwake, setText, toolScreen, toolMenu, stepper as kStepper, checkRow, settingsDialog, sessionCards, block, pastelHue, pastel, sessionTabs, newSessionBtn } from './kit.js';

const V = { showBack: false, sessionId: null, sortBy: 'rank', alarmed: new Set() };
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

// ---------- Battement : chiffres, couleurs, alarme de dépassement ----------

function tick() {
  // 2.1 : on réutilise le contexte calculé au dernier rendu (pas de relecture de la classe toutes les 0,5 s)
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
    if (!g.end) setText(el.querySelector('.kvdigits'), LEFT_TXT(c.K, g, t));
  }
  if (changed) render();
}

// ---------- Écran ----------

registerView('kivaou', (r) => {
  const c = ctxFor(r);
  if (!c) { queueMicrotask(() => go('home')); return h('div'); }
  V.ctx = c; V.ctxRoute = r;
  const today = todayISO();
  // séance en cours (« ⋮ › Nouvelle séance » en ouvre une autre, la précédente reste dans le bilan)
  let s = c.K.sessions.find((x) => x.id === c.K.currentId);
  // 2.3 : une séance d'un autre jour peut être reprise (Accueil de l'outil › sa carte › Reprendre)
  if (!s || (s.date !== today && s.resumedOn !== today)) { s = KV.todaySession(c.K, today); c.K.currentId = s.id; }
  const tab = ['bilan', 'seances'].includes(r.tab) ? r.tab : 'course';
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
  const openSession = (x) => {
    if (x.id === s.id) { go('kivaou', { ...r, tab: undefined }); return; }
    openDialog({ title: `Séance du ${fmtDate(x.date)}`, body: h('p', null, 'Voir son bilan, ou la reprendre pour continuer aujourd\'hui (les groupes déjà rentrés sont gardés).'),
      actions: [{ label: 'Voir le bilan', onClick: () => { V.sessionId = x.id; go('kivaou', { ...r, tab: 'bilan' }); } },
        { label: 'Reprendre cette séance', primary: true, onClick: () => { apply(() => { x.resumedOn = today; c.K.currentId = x.id; }); go('kivaou', { ...r, tab: undefined }); } }] });
  };
  // 2.7 : « Nouvelle séance » est sur l'Accueil de l'outil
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
    settings: () => settingsDialog({ title: 'Réglages · Kivaou', value: c.K.settings, edit: kivaouEdit, preset: 'kivaou', toPreset: ({ lastCourse: _l, ...P }) => P,
      onSave: (S) => { c.K.settings = S; c.save(); } }),
    help: 'kivaou' });
  const screen = (body) => toolScreen(r, { cls: 'kivaou', title: 'Kivaou', sub: `${c.act.name} · ${c.cls.name} · ${fmtDate(s.date)} · ${c.K.settings.maxMin} min max`, onBack: tab === 'seances' ? onBack : null, bar: INST.pinButton(r, { type: 'kivaou', label: 'Kivaou' }), menu,
    tabsNode: sessionTabs(r, fmtDate(s.date).replace(/ \d{4}$/, '')), tabs: tab === 'seances' ? null : [['course', 'Course'], ['bilan', 'Bilan']], // 2.7 : 🏠 Accueil · Séance du jour (Course · Bilan)
    tools: tab === 'course' ? [
      c.K.settings.grouped && ready.length ? btn(`GO pour tous (${ready.length})`, { icon: 'play', cls: 'primary kvgoall', onClick: () => apply(() => { const t0 = Date.now(); for (const g of ready) KV.go(g, t0); buzz('change'); }) }) : null,
      btn('Nouveau groupe', { icon: 'plus', cls: `kvnewgrp ${c.K.settings.grouped && ready.length ? '' : 'primary'}`, onClick: () => groupDialog(c, s, apply) })] : [], // 2.8 : sur téléphone, dans ⋮
    body });
  if (tab === 'bilan') return screen(h('div', { class: 'scroll grow listpad', 'data-keep': 'kv-bilan' }, bilanNode(c, shown, true)));
  if (tab === 'seances') {
    // 2.3 : les séances sont enregistrées à chaque geste (et donc en quittant l'outil) ; on peut en reprendre une
    const list = [...c.K.sessions].filter((x) => x.groups.length || x.id === s.id).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.createdAt || 0) - (a.createdAt || 0)));
    return screen(h('div', { class: 'scroll grow listpad insthome', 'data-keep': 'kv-ses' }, newSessionBtn('Nouvelle séance', 'Tout repart à zéro ; la séance actuelle reste ici', newSes), sessionCards(list.map((x) => {
      const back = x.groups.filter((g) => g.end).length, outN = KV.outGroups(x).length;
      return { id: x.id, date: x.date, title: x.id === s.id ? 'Séance en cours' : `${x.groups.length} groupe${x.groups.length > 1 ? 's' : ''}`, current: x.id === s.id,
        done: x.groups.length ? !outN && back === x.groups.length && !x.groups.some((g) => !g.start) : undefined,
        lines: [`${back} rentré${back > 1 ? 's' : ''}`, outN ? `${outN} dehors` : null, x.groups.some((g) => g.end && g.found == null) ? 'balises à saisir' : null],
        open: () => openSession(x),
        remove: x.id === s.id ? null : () => { const i = c.K.sessions.indexOf(x); apply(() => { c.K.sessions.splice(i, 1); }); toast('Séance supprimée.', { action: 'Annuler', ms: 8000, onAction: () => apply(() => { c.K.sessions.splice(i, 0, x); }) }); } };
    }))));
  }

  // bandeau de sécurité, toujours en haut
  const late = out.filter((g) => KV.stateOf(c.K, g, t) === 'over');
  const banner = s.groups.some((g) => g.start)
    ? h('div', { class: `kvbanner ${late.length ? 'late' : out.length ? 'out' : 'ok'}` },
      out.length ? [h('b', null, `${out.length} groupe${out.length > 1 ? 's' : ''} pas rentré${out.length > 1 ? 's' : ''}`), late.length ? h('span', null, ` · en retard : ${late.map((g) => g.sids.map(c.name).join(', ')).join(' / ')}`) : null]
        : h('b', null, 'Tout le monde est rentré'))
    : null;
  // 2.2 : ordre stable (numéro du groupe) : les cartes ne bougent plus toutes seules, seulement quand un groupe est validé
  const seen = new Set();
  const active = s.groups.filter((g) => !KV.settled(s, g)).sort((a, b) => a.n - b.n)
    .filter((g) => { const k = g.pair || g.rep; if (!k) return true; if (seen.has(k)) return false; seen.add(k); return true; });
  const backs = s.groups.filter((g) => KV.settled(s, g)).sort((a, b) => b.end - a.end);
  // arrivée en moins d'une minute : groupe supprimé (fausse manipulation), avec annulation
  const arriveNow = (g) => {
    KV.arrive(g); buzz('tap');
    if (!g.pair && KV.tooShort(g)) {
      const i = s.groups.indexOf(g); s.groups.splice(i, 1);
      toast('Moins d\'une minute : groupe supprimé.', { action: 'Annuler', ms: 8000, onAction: () => apply(() => { s.groups.splice(i, 0, g); KV.undoArrive(g); }) });
    }
  };
  const namesNode = (g) => h('div', { class: `kvnames ${g.relay ? 'relay' : ''}` }, g.sids.map((sid, i) => h('span', { class: 'kvname', style: g.relay && KV.RELAY_LEGS[i] ? { '--leg': KV.RELAY_LEGS[i].color } : null }, c.name(sid))));
  const card = (g) => {
    const st = KV.stateOf(c.K, g, t);
    const crs = KV.courseOf(c.K, g.course);
    const p = KV.partnerOf(s, g);
    if (p) return duelCard(g, p);
    if (g.rep) return repCard(KV.batchOf(s, g));
    return h('section', { class: `kvcard pastel ${st}`, style: pastel(pastelHue(g.id)), 'data-gid': g.id, 'data-st': st },
      h('header', null, h('b', { class: 'kvcourse' }, crs.name), g.relay ? h('span', { class: 'kvn' }, 'Relais') : null,
        iconBtn('more', 'Groupe', (e) => popMenu(e.currentTarget, [
          { label: 'Modifier les élèves / le parcours…', onClick: () => groupDialog(c, s, apply, g) },
          g.start ? { label: 'Annuler le départ', onClick: () => apply(() => { g.start = null; V.alarmed.delete(g.id); }) } : null,
          { label: 'Supprimer le groupe', danger: true, onClick: () => { const i = s.groups.indexOf(g); apply(() => { s.groups.splice(i, 1); }); toast('Groupe supprimé.', { action: 'Annuler', ms: 8000, onAction: () => apply(() => { s.groups.splice(i, 0, g); }) }); } },
        ].filter(Boolean)), 'sm')),
      namesNode(g),
      g.start ? [
        h('div', { class: 'kvdigits' }, LEFT_TXT(c.K, g, t)),
        h('div', { class: 'kvmeta' }, `Parti à ${clock(g.start)}${st === 'over' ? ' · temps dépassé' : ''}`),
        h('button', { type: 'button', class: 'kvbtn arrive', onClick: () => apply(() => arriveNow(g)) }, icon('check', 26), 'Arrivé'),
      ] : [
        h('div', { class: 'kvmeta' }, c.K.settings.grouped ? 'En attente du départ groupé' : 'Prêt à partir'),
        c.K.settings.grouped ? null : h('button', { type: 'button', class: 'kvbtn go', onClick: () => apply(() => { KV.go(g); buzz('tap'); }) }, icon('play', 26), 'GO'),
      ]);
  };
  // 2.2 · Défi : deux demi-cartes liées, un seul GO, un STOP par côté (le temps d'arrivée reste affiché)
  const duelCard = (a, b) => {
    const half = (g) => {
      const st = KV.stateOf(c.K, g, t);
      return h('div', { class: `kvhalf ${st}`, 'data-gid': g.id, 'data-st': st }, namesNode(g),
        g.start ? h('div', { class: 'kvdigits' }, g.end ? mmss(g.end - g.start) : LEFT_TXT(c.K, g, t)) : null,
        g.start && !g.end ? h('button', { type: 'button', class: 'kvbtn arrive', onClick: () => apply(() => { KV.arrive(g); buzz('tap'); }) }, icon('check', 22), 'STOP') : null,
        g.end ? h('div', { class: 'kvmeta' }, `Arrivé à ${clock(g.end)}`, h('button', { type: 'button', class: 'linkbtn', onClick: () => apply(() => KV.undoArrive(g)) }, ' annuler')) : null);
    };
    return h('section', { class: 'kvcard kvduel', 'data-pair': a.pair },
      h('header', null, h('b', { class: 'kvcourse' }, `Défi · ${KV.courseOf(c.K, a.course).name}`),
        iconBtn('more', 'Défi', (e) => popMenu(e.currentTarget, [
          a.start ? { label: 'Annuler le départ', onClick: () => apply(() => { for (const g of [a, b]) { g.start = null; g.end = null; V.alarmed.delete(g.id); } }) } : null,
          { label: 'Supprimer le défi', danger: true, onClick: () => { const prev = s.groups.slice(); apply(() => { s.groups = s.groups.filter((g) => g !== a && g !== b); }); toast('Défi supprimé.', { action: 'Annuler', ms: 8000, onAction: () => apply(() => { s.groups = prev; }) }); } },
        ].filter(Boolean)), 'sm')),
      h('div', { class: 'kvduelrow' }, half(a), h('div', { class: 'kvvs' }, 'contre'), half(b)),
      a.start ? null : (c.K.settings.grouped ? h('div', { class: 'kvmeta' }, 'En attente du départ groupé')
        : h('button', { type: 'button', class: 'kvbtn go', onClick: () => apply(() => { const t0 = Date.now(); KV.go(a, t0); KV.go(b, t0); buzz('tap'); }) }, icon('play', 26), 'GO')));
  };
  // 2.3 · Répartition : toutes les équipes sur une carte, un GO commun ; un chrono et un STOP par duo
  const repCard = (teams) => {
    const started = teams[0].start;
    const team = (g) => {
      const st = KV.stateOf(c.K, g, t);
      return h('div', { class: `kvteam ${st}`, 'data-gid': g.id, 'data-st': st },
        h('header', null, h('b', null, KV.courseOf(c.K, g.course).name), g.start && !g.end ? h('span', { class: 'kvdigits' }, LEFT_TXT(c.K, g, t)) : null,
          g.end ? h('span', { class: 'kvteamtime' }, `Équipe : ${mmss(g.end - g.start)}`) : null),
        g.duos.map((d, i) => h('div', { class: `kvduo ${g.dend[i] ? 'in' : g.start ? 'out' : ''}` },
          h('span', { class: 'kvduonames' }, d.map(c.name).join(' · ')),
          g.dend[i] ? [h('b', { class: 'kvduotime' }, mmss(g.dend[i] - g.start)), h('button', { type: 'button', class: 'linkbtn', onClick: () => apply(() => KV.undoDuo(g, i)) }, 'annuler')]
            : g.start ? h('button', { type: 'button', class: 'kvbtn arrive sm', onClick: () => apply(() => { KV.arriveDuo(g, i); buzz('tap'); }) }, icon('check', 18), 'STOP') : null)));
    };
    return h('section', { class: 'kvcard kvrep', 'data-rep': teams[0].rep },
      h('header', null, h('b', { class: 'kvcourse' }, `Répartition · ${teams.length} équipe${teams.length > 1 ? 's' : ''}`),
        iconBtn('more', 'Répartition', (e) => popMenu(e.currentTarget, [
          started ? { label: 'Annuler le départ', onClick: () => apply(() => { for (const g of teams) { g.start = null; g.end = null; g.dend = g.dend.map(() => null); V.alarmed.delete(g.id); } }) } : null,
          { label: 'Supprimer la répartition', danger: true, onClick: () => { const prev = s.groups.slice(); apply(() => { s.groups = s.groups.filter((g) => !teams.includes(g)); }); toast('Répartition supprimée.', { action: 'Annuler', ms: 8000, onAction: () => apply(() => { s.groups = prev; }) }); } },
        ].filter(Boolean)), 'sm')),
      h('div', { class: 'kvteams' }, teams.map(team)),
      started ? null : h('button', { type: 'button', class: 'kvbtn go', onClick: () => apply(() => { const t0 = Date.now(); for (const g of teams) KV.go(g, t0); buzz('tap'); }) }, icon('play', 26), 'GO pour toutes les équipes'));
  };
  const small = (g) => {
    const res = KV.resultOf(c.K, g);
    return h('button', { type: 'button', class: `kvsmall ${res.late ? 'late' : ''}`, onClick: () => resultDialog(c, g, apply, s) },
      h('b', null, g.sids.map(c.name).join(' · ')), h('span', null, `${g.pair ? 'Défi · ' : g.relay ? 'Relais · ' : g.rep ? 'Répartition · ' : ''}${KV.courseOf(c.K, g.course).name}`),
      h('span', null, `${mmss(res.time)}${res.late ? ' (hors temps)' : ''}`),
      h('span', { class: g.found == null ? 'todo' : '' }, g.found == null ? 'balises à saisir' : `${g.found}/${g.sought} balises`));
  };
  // 2.6 : élèves pas encore partis (en petit), parcours déjà faits aujourd'hui (encore plus petit) ; toucher = nouveau départ
  const waitNode = () => {
    const busy = KV.busyStudents(s);
    const wait = c.students.filter((x) => !busy.has(x.id) && practices(c.cls, x.id));
    if (!wait.length || !s.groups.length) return null;
    return h('div', { class: 'kvwait' }, h('span', { class: 'kvwaith' }, `Pas encore partis · ${wait.length}`),
      wait.map((x) => { const n = KV.runsOf(s, x.id);
        return h('button', { type: 'button', class: `kvw ${n ? '' : 'zero'}`, onClick: () => groupDialog(c, s, apply, null, x.id) }, studentLabel(x), h('small', null, n ? `${n} parcours` : 'aucun parcours')); }));
  };
  return screen([banner,
    h('div', { class: 'scroll grow kvbody', 'data-keep': 'kv' },
      // beaucoup de groupes : cartes resserrées pour tout voir sur un écran
      active.length ? h('div', { class: `kvgrid ${active.length > 9 ? 'd3' : active.length > 6 ? 'd2' : ''}` }, active.map(card))
        : h('div', { class: 'empty' }, h('h2', null, s.groups.length ? 'Aucun groupe dehors' : 'Pas encore de groupe'), h('p', null, 'Touchez « Nouveau groupe » : les élèves, le parcours, « Prêt », puis GO sur la carte.'), btn('Nouveau groupe', { icon: 'plus', cls: 'primary', onClick: () => groupDialog(c, s, apply) })),
      waitNode(),
      backs.length ? h('div', { class: 'kvbacks' },
        h('button', { type: 'button', class: 'kvbackhead', onClick: () => { V.showBack = !V.showBack; render(); } }, icon(V.showBack ? 'up' : 'plus', 18), `Rentrés (${backs.length})`, backs.some((g) => g.found == null) ? h('span', { class: 'muted small' }, ' · touchez un groupe pour saisir ses balises') : null),
        V.showBack ? h('div', { class: 'kvsmalls' }, backs.map(small)) : null) : null)]);
});

// ---------- Fenêtres (sans clavier) ----------

/**
 * Nouveau groupe (2.2) : trois façons de faire.
 *  - Groupe : on touche les élèves, puis « Prêt ».
 *  - Défi : on touche les élèves, « Contre », puis les adversaires : une carte double, un seul GO.
 *  - Relais : trois élèves, dans l'ordre : orientation (vert), sprint (rouge), distance (bleu).
 */
function groupDialog(c, s, apply, g = null, pre = null) {
  const busy = KV.busyStudents(s);
  const runsTag = (sid) => { const n = KV.runsOf(s, sid); return h('small', { class: 'kvruns' }, n ? `${n} parcours` : '—'); };
  const st = { mode: g?.relay ? 'relais' : 'group', side: 'a', sids: new Set(g ? g.sids : pre ? [pre] : []), sidsB: new Set(), course: g ? g.course : (c.K.settings.lastCourse || c.K.settings.courses[0]?.id), teams: [], ti: 0 };
  const repCourses = c.K.settings.courses.filter((x) => x.id !== 'defi');
  const newTeam = () => ({ sids: [], course: repCourses[st.teams.length % Math.max(1, repCourses.length)]?.id || st.course });
  const body = h('div', { class: 'dlg-body kvdlg' });
  const legOf = (sid) => (st.mode === 'relais' ? [...st.sids].indexOf(sid) : -1);
  const tap = (x) => {
    if (st.mode === 'repart') {
      const T = st.teams[st.ti];
      if (T.sids.includes(x.id)) T.sids = T.sids.filter((y) => y !== x.id);
      else { for (const o of st.teams) o.sids = o.sids.filter((y) => y !== x.id); T.sids.push(x.id); }
      paint(); return;
    }
    const A = st.mode === 'defi' && st.side === 'b' ? st.sidsB : st.sids, O = A === st.sids ? st.sidsB : st.sids;
    if (A.has(x.id)) A.delete(x.id);
    else {
      if (st.mode === 'relais' && A.size >= 3) { toast('Relais : trois élèves.'); return; }
      O.delete(x.id); A.add(x.id);
    }
    paint();
  };
  const chip = (x) => {
    if (st.mode === 'repart') {
      const ti = st.teams.findIndex((T) => T.sids.includes(x.id));
      return h('button', { type: 'button', class: `kvchip big ${ti === st.ti ? 'on' : ti >= 0 ? 'other' : ''}`, onClick: () => tap(x) }, ti >= 0 ? h('small', { class: 'kvleg' }, `É${ti + 1}`) : null, studentLabel(x), runsTag(x.id));
    }
    const inA = st.sids.has(x.id), inB = st.sidsB.has(x.id), leg = legOf(x.id);
    const L = leg >= 0 ? KV.RELAY_LEGS[leg] : null;
    return h('button', { type: 'button', class: `kvchip big ${inA ? 'on' : ''} ${inB ? 'onb' : ''}`, style: L ? { '--leg': L.color } : null, onClick: () => tap(x) },
      L ? h('small', { class: 'kvleg' }, `${leg + 1}. ${L.label}`) : null, studentLabel(x), runsTag(x.id));
  };
  const paint = () => {
    const pool = c.students.filter((x) => (!busy.has(x.id) && practices(c.cls, x.id)) || st.sids.has(x.id) || st.sidsB.has(x.id) || st.teams.some((T) => T.sids.includes(x.id)));
    body.replaceChildren(...[
      g ? null : h('div', { class: 'seg' }, [['group', 'Groupe'], ['defi', 'Défi'], ['relais', 'Relais'], ['repart', 'Répartition']].map(([k, l]) => h('button', { type: 'button', class: st.mode === k ? 'on' : '',
        onClick: () => { st.mode = k; st.side = 'a'; st.sidsB.clear(); if (k === 'relais') st.sids = new Set([...st.sids].slice(0, 3)); if (k === 'repart' && !st.teams.length) { st.teams = [{ ...newTeam(), sids: [...st.sids] }]; st.ti = 0; } paint(); } }, l))),
      st.mode === 'repart' ? h('div', { class: 'kvrepteams' }, st.teams.map((T, i) => h('div', { class: `kvrepteam ${i === st.ti ? 'on' : ''}`, onClick: () => { st.ti = i; paint(); } },
        h('div', { class: 'row' }, h('b', null, `Équipe ${i + 1}`), h('div', { class: 'seg sm' }, repCourses.map((x) => h('button', { type: 'button', class: T.course === x.id ? 'on' : '', onClick: (e) => { e.stopPropagation(); T.course = x.id; st.ti = i; paint(); } }, x.name)))),
        h('div', { class: 'kvrepduos' }, T.sids.length ? KV.duosOf(T.sids).map((d) => h('span', { class: 'kvrepduo' }, d.map(c.name).join(' + '))) : h('span', { class: 'muted small' }, 'Touchez les élèves, deux par deux'))),
      ), h('button', { type: 'button', class: 'kvrepadd', onClick: () => { st.teams.push(newTeam()); st.ti = st.teams.length - 1; paint(); } }, icon('plus', 18), 'Équipe')) : null,
      st.mode === 'repart' ? h('p', { class: 'muted small' }, `Les élèves partent en duos (dans l'ordre où vous les touchez). Un GO pour toutes les équipes, un STOP par duo ; le temps de l'équipe est celui du dernier duo rentré. ${KV.REP_BALISES} balises par parcours.`) : null,
      st.mode === 'defi' ? h('div', { class: 'kvsides' },
        h('button', { type: 'button', class: `kvside ${st.side === 'a' ? 'on' : ''}`, onClick: () => { st.side = 'a'; paint(); } }, h('b', null, `Équipe 1 (${st.sids.size})`), h('span', null, [...st.sids].map(c.name).join(', ') || 'touchez des élèves')),
        h('span', { class: 'kvvs' }, 'contre'),
        h('button', { type: 'button', class: `kvside b ${st.side === 'b' ? 'on' : ''}`, onClick: () => { st.side = 'b'; paint(); } }, h('b', null, `Équipe 2 (${st.sidsB.size})`), h('span', null, [...st.sidsB].map(c.name).join(', ') || 'touchez « Contre »'))) : null,
      st.mode === 'relais' ? h('p', { class: 'muted small' }, 'Touchez trois élèves dans l\'ordre : 1. orientation (vert), 2. sprint (rouge), 3. distance (bleu).') : null,
      h('div', { class: 'field' }, st.mode === 'repart' ? `Élèves de l'équipe ${st.ti + 1}` : st.mode === 'defi' ? (st.side === 'a' ? 'Élèves de l\'équipe 1' : 'Adversaires (équipe 2)') : `Élèves (${st.sids.size})`, h('div', { class: 'kvpick' }, pool.map(chip))),
      st.mode === 'defi' && st.side === 'a' ? btn('Contre', { icon: 'link', cls: 'primary', disabled: !st.sids.size, onClick: () => { st.side = 'b'; paint(); } }) : null,
      st.mode === 'repart' ? null : h('div', { class: 'field' }, 'Parcours', h('div', { class: 'kvpick' }, c.K.settings.courses.map((x) =>
        h('button', { type: 'button', class: `kvchip course ${st.course === x.id ? 'on' : ''}`, onClick: () => { st.course = x.id; paint(); } }, x.name, h('small', null, ` ${x.balises} balises`)))))].filter(Boolean));
  };
  paint();
  const save = () => () => {
    if (st.mode === 'repart') {
      const teams = st.teams.filter((T) => T.sids.length);
      if (!teams.length) { toast('Ajoutez des élèves dans au moins une équipe.'); return false; }
      apply(() => { KV.addRepartition(c.K, s, teams); });
      return undefined;
    }
    if (!st.sids.size) { toast('Choisissez au moins un élève.'); return false; }
    if (st.mode === 'defi' && !st.sidsB.size) { toast('Choisissez les adversaires (touchez « Contre »).'); return false; }
    if (st.mode === 'relais' && st.sids.size !== 3) { toast('Relais : choisissez trois élèves.'); return false; }
    apply(() => {
      c.K.settings.lastCourse = st.course;
      if (g) { g.sids = [...st.sids]; if (g.course !== st.course) { g.course = st.course; g.sought = KV.courseOf(c.K, st.course).balises || g.sought; } }
      else if (st.mode === 'defi') KV.addDuel(c.K, s, [...st.sids], [...st.sidsB], st.course);
      else KV.addGroup(c.K, s, [...st.sids], st.course, st.mode === 'relais' ? { relay: true } : {});
    });
  };
  openDialog({ title: g ? 'Modifier le groupe' : 'Nouveau départ', body, wide: true, actions: g ? [{ label: 'Annuler' }, { label: 'Enregistrer', primary: true, onClick: save() }]
    : [{ label: 'Annuler' }, { label: 'Prêt', primary: true, onClick: save() }] }); // le départ se fait par le GO de la carte
}

const stepper = (val, set, { min = 0, max = 99, unit = '', label = 'Valeur' } = {}) => kStepper(label, val, set, { min, max, unit, big: true });

function resultDialog(c, g, apply, s = null) {
  const st = { found: g.found ?? g.sought ?? 0, sought: g.sought ?? KV.courseOf(c.K, g.course).balises ?? 0 };
  const body = h('div', { class: 'dlg-body kvdlg' });
  const paint = () => body.replaceChildren(
    h('p', { class: 'kvnames' }, g.sids.map(c.name).join(' · ')),
    h('div', { class: 'field' }, 'Balises validées', stepper(st.found, (v) => { st.found = v; paint(); }, { max: st.sought })),
    h('div', { class: 'field' }, 'Balises cherchées', stepper(st.sought, (v) => { st.sought = v; st.found = Math.min(st.found, v); paint(); }, { min: 1 })),
    h('p', { class: 'muted small' }, `Malus : ${c.K.settings.malusMin} min par balise manquée.`));
  paint();
  const ses = s || c.K.sessions.find((x) => x.groups.includes(g));
  openDialog({ title: KV.courseOf(c.K, g.course).name, body, actions: [
    { label: 'Supprimer ce résultat', danger: true, onClick: () => { const i = ses.groups.indexOf(g); apply(() => { ses.groups.splice(i, 1); }); toast('Résultat supprimé.', { action: 'Annuler', ms: 8000, onAction: () => apply(() => { ses.groups.splice(i, 0, g); }) }); } },
    { label: 'Pas encore rentré', onClick: () => apply(() => KV.undoArrive(g)) },
    { label: 'Enregistrer', primary: true, onClick: () => apply(() => { g.found = st.found; g.sought = st.sought; }) }] });
}

/** Réglages Kivaou (fenêtre de l'outil et Réglages › Préréglages : même éditeur). */
function kivaouEdit(S, repaint) {
  // 2.3 : réglages en blocs (l'essentiel en haut, le reste replié)
  return [block('Course', [
    h('div', { class: 'field' }, 'Temps maximum', stepper(S.maxMin, (v) => { S.maxMin = v; repaint(); }, { min: 1, max: 120, unit: ' min', label: 'Temps maximum' })),
    checkRow('Départ groupé : un seul GO lance le chrono de toute la classe', !!S.grouped, (v) => { S.grouped = v; })]),
  block('Parcours', [h('div', { class: 'field' }, 'Parcours et nombre de balises',
      ...S.courses.map((x, i) => h('div', { class: 'listrow' },
        h('input', { type: 'text', value: x.name, 'aria-label': 'Nom du parcours', style: { flex: 1 }, onChange: (e) => { x.name = e.target.value.trim() || x.name; } }),
        stepper(x.balises, (v) => { x.balises = v; repaint(); }, { min: 1, max: 40, unit: ' bal.', label: 'Balises' }),
        iconBtn('trash', 'Retirer', () => { S.courses.splice(i, 1); repaint(); }, 'sm', { disabled: S.courses.length <= 1 }))),
      btn('Ajouter un parcours', { icon: 'plus', cls: 'small soft', onClick: () => { S.courses.push({ id: uid(), name: `Boucle ${String.fromCharCode(65 + S.courses.length - 1)}`, balises: 6 }); repaint(); } }))]),
  block('Plus de réglages', [h('div', { class: 'field' }, 'Malus par balise manquée', stepper(S.malusMin, (v) => { S.malusMin = v; repaint(); }, { min: 0, max: 30, unit: ' min', label: 'Malus' }))], { more: true })];
}
registerPreset('kivaou', { def: () => JSON.parse(JSON.stringify(KV.KV_DEFAULT)), edit: kivaouEdit,
  summary: (p) => `${p.maxMin} min max · malus ${p.malusMin} min · ${p.courses.map((c) => `${c.name} (${c.balises})`).join(', ')}${p.grouped ? ' · départ groupé' : ''}` });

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
  if (mode === 'eleve') { // 2.6 : détail par élève de la séance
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
  // par parcours : rang recalculé dans chaque parcours
  if (mode === 'course') { const by = {}; for (const x of rows) { if (!x.done) continue; by[x.course] ??= []; by[x.course].push(x); } for (const list of Object.values(by)) list.forEach((x, i) => { x.crank = i > 0 && list[i - 1].total === x.total && list[i - 1].late === x.late ? list[i - 1].crank : i + 1; }); }
  const names = (gid) => s.groups.find((g) => g.id === gid)?.sids.map(c.name).join(', ');
  return h('div', null,
    interactive ? h('div', { class: 'row wrap', style: { marginBottom: '10px' } },
      sessions.length > 1 ? h('select', { 'aria-label': 'Séance', onChange: (e) => { V.sessionId = e.target.value; render(); } }, sessions.map((x) => h('option', { value: x.id, selected: x.id === s.id }, label(x)))) : null,
      seg, h('span', { class: 'muted small' }, `Total = temps + ${c.K.settings.malusMin} min par balise manquée · hors temps : toujours derniers`)) : null,
    h('div', { style: { overflowX: 'auto' } }, h('table', { class: 'edit restab kvtab' },
      h('thead', null, h('tr', null, ['Rang', 'Élève', 'Avec', 'Parcours', 'Temps', 'Balises', 'Total'].map((x) => h('th', null, x)))),
      h('tbody', null, rows.map((x, i) => h('tr', { class: `${x.late ? 'late' : ''} ${(mode === 'group' && i && rows[i - 1].group !== x.group) || (mode === 'course' && i && rows[i - 1].course !== x.course) ? 'sep' : ''}` },
        h('td', null, x.done ? (x.late ? 'H.T.' : String(mode === 'course' ? x.crank : x.rank)) : '–'), h('td', null, h('b', null, c.name(x.sid))),
        h('td', { class: 'muted' }, (names(x.gid) || '').split(', ').filter((n) => n !== c.name(x.sid)).join(', ') || '–'), h('td', null, x.course),
        h('td', null, x.done ? mmss(x.time) : 'dehors'), h('td', null, x.found != null ? `${x.found}/${x.sought}` : '–'),
        h('td', null, x.done ? h('b', null, mmss(x.total)) : '–')))))));
}

/** Onglet « Résultats » de la classe : un tableau par séance Kivaou de l'activité. */
export function kivaouResults(cls, act) {
  if (!act.kivaou?.sessions?.some((s) => s.groups.some((g) => g.end))) return [];
  const c = ctxFor({ classId: cls.id, actId: act.id });
  return [...act.kivaou.sessions].filter((s) => s.groups.some((g) => g.end)).sort((a, b) => (a.date < b.date ? 1 : -1))
    .map((s) => h('div', { class: 'ldres' }, h('h3', null, `${act.name} · Kivaou · ${fmtDate(s.date)}`), bilanNode(c, s, false)));
}
