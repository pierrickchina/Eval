// 3.4 — Carte de tirs (basket, hand), sur le modèle des Zones de chute : on touche le demi-terrain là où l'élève tire,
// en mode « Réussi » ou « Raté ». Onglets : Tirs · Correction (bilan par tireur et par zone, tirs à corriger, oubli à ajouter).
import * as INST from './instances.js';
import { app, registerView, go, render } from '../app.js';
import { h, btn, icon, toast } from './dom.js';
import { fmtDate, todayISO, collator } from '../util.js';
import { studentLabel } from '../data/schema.js';
import { activitiesOf, touchTool } from '../logic/activities.js';
import { practices } from '../logic/today.js';
import * as T from '../logic/tirs.js';
import { buzz } from './foundations.js';
import { toolScreen, toolMenu, seg, sessionCards, newTile } from './kit.js';

const SVGNS = 'http://www.w3.org/2000/svg';
const UI = { ok: true };

function ctxFor(r) {
  if (r.scope === 'act') {
    const cls = app.repo.get('classes', r.classId);
    const act = cls && !cls.deleted ? activitiesOf(cls).find((a) => a.id === r.actId) : null;
    if (!act) return null;
    act.tirs ??= { sessions: [] };
    const students = cls.students.filter((s) => s.active !== false).sort((a, b) => collator.compare(studentLabel(a), studentLabel(b)));
    const byId = new Map(cls.students.map((s) => [s.id, s]));
    return { kind: 'act', cls, act, D: act.tirs, students, sub: `${act.name} · ${cls.name}`, name: (sid) => (sid ? (byId.get(sid) ? studentLabel(byId.get(sid)) : '?') : 'Équipe'),
      sport: /hand/i.test(act.name) ? 'hand' : 'basket', save: () => { touchTool(act, 'tirs'); return app.repo.save('classes', cls); } };
  }
  const D = app.repo.getMeta('tirs:free', null) || { sessions: [] };
  return { kind: 'free', D, students: [], sub: 'Outil libre, sans classe', name: () => 'Équipe', sport: 'basket', save: () => app.repo.setMeta('tirs:free', D) };
}
const titleOf = (s) => `Tirs ${T.SPORTS[s.sport].label.toLowerCase()} · ${fmtDate(s.date)}`;
const pctText = (st) => (st.n ? `${st.ok} / ${st.n} · ${st.pct} %` : '–');

registerView('tirs', (r) => {
  const c = ctxFor(r);
  if (!c) { queueMicrotask(() => go('home')); return h('div'); }
  const R = INST.registry('tirs', r);
  R.list = c.D.sessions.map((x) => ({ id: x.id, title: titleOf(x) }));
  INST.openToday(r, 'iid', c.D.sessions);
  const s = r.iid ? c.D.sessions.find((x) => x.id === r.iid) : null;
  if (s && R.open.at(-1) !== s.id) { INST.openTab(R, s.id); INST.saveRegistry('tirs', r, R); }
  const tabsNode = INST.instanceTabs(r, { tool: 'tirs', R });
  if (s) return sessionView(r, c, s, tabsNode);
  const open = (x) => { const { name: _n, tab: _t, ...p } = r; go('tirs', { ...p, iid: x.id }); };
  const add = newTile('Nouvelle carte de tirs', 'Touchez le terrain où l\'élève tire : réussi ou raté, bilan par zone', () => {
    const x = T.newSession(todayISO(), c.D.sessions.at(-1)?.sport || c.sport);
    c.D.sessions.push(x); c.save(); open(x);
  });
  const list = [...c.D.sessions].sort((a, b) => (a.date < b.date ? 1 : -1));
  return toolScreen(r, { title: 'Carte de tirs', sub: c.sub, menu: toolMenu({ help: 'tirs' }), tabsNode,
    body: h('div', { class: 'scroll grow listpad insthome', 'data-keep': 'tirs-list' }, sessionCards(list.map((x) => {
      const st = T.stats(x.sport, x.shots);
      return { id: x.id, date: x.date, title: titleOf(x), current: x.date === todayISO(),
        lines: [`${st.n} tir${st.n > 1 ? 's' : ''}`, st.n ? `${st.pct} % réussis` : null, `${new Set(x.shots.map((t) => t.sid).filter(Boolean)).size || ''} ${c.kind === 'act' && x.shots.some((t) => t.sid) ? 'tireurs' : ''}`.trim() || null],
        open: () => open(x),
        menu: [{ label: 'Supprimer', danger: true, onClick: async () => { const i = c.D.sessions.indexOf(x); c.D.sessions.splice(i, 1); await INST.removeInstance('tirs', r, R, x.id); c.save(); render();
          toast('Carte de tirs supprimée.', { action: 'Annuler', ms: 8000, onAction: () => { c.D.sessions.splice(i, 0, x); c.save(); render(); } }); } }] };
    }), { add, empty: 'Pas encore de carte de tirs : touchez « Nouvelle carte de tirs ».' })) });
});

// ---------- Terrain (demi-terrain, but en bas) ----------

function courtSvg(sport, shots, onTap) {
  const { W, D } = T.SPORTS[sport];
  const el = (tag, at) => { const e = document.createElementNS(SVGNS, tag); for (const [k, v] of Object.entries(at)) e.setAttribute(k, v); return e; };
  const svg = el('svg', { viewBox: `-0.08 -0.08 ${W + 0.16} ${D + 0.7}`, class: `tscourt ${sport}`, role: 'img', 'aria-label': 'Demi-terrain : touchez où l\'élève tire' });
  const Y = (y) => D - y; // y en mètres depuis la ligne de fond (en bas de l'écran)
  const ln = (d) => svg.append(el('path', { d, class: 'tsline' }));
  svg.append(el('rect', { x: 0, y: 0, width: W, height: D, class: 'tsfloor' }));
  if (sport === 'basket') {
    svg.append(el('rect', { x: 5.05, y: Y(5.8), width: 4.9, height: 5.8, class: 'tskey' }));
    ln(`M0.9 ${Y(0)}V${Y(2.99)} M14.1 ${Y(0)}V${Y(2.99)} M0.9 ${Y(2.99)}A6.75 6.75 0 0 1 14.1 ${Y(2.99)}`);
    ln(`M5.05 ${Y(5.8)}A1.8 1.8 0 0 0 9.95 ${Y(5.8)}`);
    ln(`M6.6 ${Y(1.2)}H8.4`); svg.append(el('circle', { cx: 7.5, cy: Y(1.575), r: 0.45, class: 'tsrim' }));
  } else {
    const arc = (r) => `M${8.5 - r} ${Y(0)}A${r} ${r} 0 0 1 8.5 ${Y(r)}H11.5A${r} ${r} 0 0 1 ${11.5 + r} ${Y(0)}`;
    svg.append(el('path', { d: `${arc(6)}Z`, class: 'tskey' }));
    ln(arc(6)); svg.append(el('path', { d: arc(9), class: 'tsline dash' }));
    svg.append(el('rect', { x: 8.5, y: Y(0), width: 3, height: 0.5, class: 'tsrim' }));
  }
  ln(`M0 0H${W}V${D}H0Z`);
  for (const t of shots) svg.append(el('circle', { cx: t.x * W, cy: Y(t.y * D), r: 0.42, class: `tsshot ${t.ok ? 'ok' : 'ko'}` }));
  if (onTap) svg.addEventListener('pointerdown', (e) => {
    const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY;
    const q = p.matrixTransform(svg.getScreenCTM().inverse());
    if (q.x < 0 || q.x > W || q.y < 0 || q.y > D) return;
    onTap(q.x / W, (D - q.y) / D);
  });
  return svg;
}

// ---------- Séance ----------

function sessionView(r, c, s, tabsNode) {
  const apply = (fn) => { fn(); c.save(); render(); };
  const tab = r.tab === 'correct' ? 'correct' : 'play';
  const menu = toolMenu({ items: [
    { label: `Terrain : ${s.sport === 'basket' ? 'hand' : 'basket'}`, onClick: () => apply(() => { s.sport = s.sport === 'basket' ? 'hand' : 'basket'; for (const t of s.shots) t.zone = T.zoneOf(s.sport, t.x, t.y); }) },
    s.shots.length ? { label: 'Annuler le dernier tir', onClick: () => apply(() => s.shots.pop()) } : null],
  danger: s.shots.length ? [{ label: 'Effacer tous les tirs', danger: true, onClick: () => { const old = s.shots; apply(() => { s.shots = []; }); toast('Tirs effacés.', { action: 'Annuler', ms: 8000, onAction: () => apply(() => { s.shots = old; }) }); } }] : [],
  help: 'tirs' });
  return toolScreen(r, { cls: 'tirs', title: titleOf(s), sub: c.sub, menu, tabsNode,
    tabs: [['play', 'Tirs'], ['correct', 'Correction']],
    fallback: () => { const { iid: _i, tab: _t, name: _n, ...p } = r; go('tirs', p); },
    body: tab === 'correct' ? h('div', { class: 'scroll grow listpad', 'data-keep': `tirs-c-${s.id}` }, correctNode(c, s, apply)) : playNode(c, s, apply) });
}

function playNode(c, s, apply) {
  const who = c.kind === 'act' && s.who && c.students.some((x) => x.id === s.who) ? s.who : null;
  const mine = s.shots.filter((t) => (t.sid || null) === who);
  const counter = h('div', { class: 'tscount' });
  const paintCount = () => { const st = T.stats(s.sport, s.shots.filter((t) => (t.sid || null) === who)); counter.replaceChildren(h('b', null, c.name(who)), h('span', { class: 'fit' }, st.n ? `${st.ok} / ${st.n} · ${st.pct} %` : 'pas encore de tir')); };
  const box = h('div', { class: 'tsbox' });
  const paintCourt = () => box.replaceChildren(courtSvg(s.sport, s.shots.filter((t) => (t.sid || null) === who), (x, y) => {
    T.addShot(s, x, y, UI.ok, who); c.save(); buzz('tap'); paintCourt(); paintCount();
    document.querySelectorAll('.tsundo').forEach((b) => { b.disabled = false; });
  }));
  paintCourt(); paintCount();
  const okSeg = h('div', { class: 'tsmode', role: 'group', 'aria-label': 'Tir réussi ou raté' },
    [[true, 'Réussi', 'check'], [false, 'Raté', 'close']].map(([v, l, ic]) => h('button', { type: 'button', class: `tsm ${v ? 'ok' : 'ko'} ${UI.ok === v ? 'on' : ''}`, 'aria-pressed': String(UI.ok === v),
      onClick: (e) => { UI.ok = v; e.currentTarget.parentNode.querySelectorAll('.tsm').forEach((b) => { const on = b.classList.contains(v ? 'ok' : 'ko'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }); } }, icon(ic, 22), l)));
  const shooters = c.kind === 'act' ? h('div', { class: 'tswho' },
    h('button', { type: 'button', class: `chipbtn ${!who ? 'on' : ''}`, onClick: () => apply(() => { s.who = null; }) }, 'Équipe'),
    c.students.filter((x) => practices(c.cls, x.id) || s.shots.some((t) => t.sid === x.id)).map((x) => h('button', { type: 'button', class: `chipbtn ${who === x.id ? 'on' : ''}`, onClick: () => apply(() => { s.who = x.id; }) }, studentLabel(x)))) : null;
  return h('div', { class: 'tsplay' },
    h('div', { class: 'tsside' }, okSeg, counter,
      btn('Annuler', { icon: 'undo', cls: 'small tsundo', disabled: !mine.length && !s.shots.length, onClick: () => apply(() => { const i = s.shots.map((t) => (t.sid || null) === who).lastIndexOf(true); s.shots.splice(i >= 0 ? i : s.shots.length - 1, 1); }) }),
      h('p', { class: 'muted small' }, 'Choisissez Réussi ou Raté, puis touchez le terrain à l\'endroit du tir.')),
    box, shooters);
}

// ---------- Correction : bilan, tirs, oubli ----------

function correctNode(c, s, apply) {
  const Z = T.SPORTS[s.sport].zones;
  const keys = T.ZONE_KEYS(s.sport);
  const all = T.stats(s.sport, s.shots);
  const bilan = h('section', { class: 'panel' }, h('h3', null, 'Bilan'),
    h('table', { class: 'edit tsbilan' }, h('thead', null, h('tr', null, h('th', null, 'Tireur'), h('th', null, 'Tous les tirs'), keys.map((k) => h('th', null, Z[k])))),
      h('tbody', null, T.byShooter(s).map((x) => h('tr', null, h('td', { class: 'l' }, c.name(x.sid)), h('td', null, pctText(x)), keys.map((k) => h('td', null, pctText(x.zones[k]))))),
        h('tr', { class: 'tot' }, h('td', { class: 'l' }, 'Total'), h('td', null, pctText(all)), keys.map((k) => h('td', null, pctText(all.zones[k])))))));
  const map = h('div', { class: 'tsmap' }, courtSvg(s.sport, s.shots, null));
  const names = [[null, 'Équipe'], ...c.students.map((x) => [x.id, studentLabel(x)])];
  const nameSel = (val, set) => h('select', { 'aria-label': 'Tireur', onChange: (e) => set(e.target.value || null) }, names.map(([id, l]) => h('option', { value: id || '', selected: (val || null) === id || null }, l)));
  const zoneSel = (val, set) => h('select', { 'aria-label': 'Zone', onChange: (e) => set(e.target.value) }, keys.map((k) => h('option', { value: k, selected: val === k || null }, Z[k])));
  const rows = s.shots.map((t, i) => h('tr', null, h('td', null, i + 1),
    h('td', { class: 'l' }, c.kind === 'act' ? nameSel(t.sid, (v) => apply(() => { t.sid = v; })) : 'Équipe'),
    h('td', null, zoneSel(t.zone, (v) => apply(() => { t.zone = v; }))),
    h('td', null, seg([[true, 'Réussi'], [false, 'Raté']], t.ok, (v) => apply(() => { t.ok = v; }), 'sm')),
    h('td', null, btn('', { icon: 'trash', cls: 'small ghost', title: 'Supprimer ce tir', onClick: () => { const j = s.shots.indexOf(t); apply(() => s.shots.splice(j, 1)); toast('Tir supprimé.', { action: 'Annuler', ms: 8000, onAction: () => apply(() => s.shots.splice(j, 0, t)) }); } }))));
  const late = { sid: s.who || null, zone: keys[0], ok: true };
  const forgot = h('div', { class: 'tsforgot' }, h('b', null, 'Tir oublié'),
    c.kind === 'act' ? nameSel(late.sid, (v) => { late.sid = v; }) : null, zoneSel(late.zone, (v) => { late.zone = v; }),
    h('div', { class: 'seg sm' }, [[true, 'Réussi'], [false, 'Raté']].map(([v, l]) => h('button', { type: 'button', class: v ? 'on' : '',
      onClick: (e) => { late.ok = v; [...e.currentTarget.parentNode.children].forEach((b) => b.classList.toggle('on', b === e.currentTarget)); } }, l))),
    btn('Ajouter', { icon: 'plus', cls: 'small', onClick: () => apply(() => T.addForgotten(s, late.sid, late.zone, late.ok)) }));
  const list = h('section', { class: 'panel' }, h('h3', null, 'Tirs'), forgot,
    s.shots.length ? h('table', { class: 'edit tslist' }, h('thead', null, h('tr', null, ['N°', 'Tireur', 'Zone', 'Résultat', ''].map((x) => h('th', null, x)))), h('tbody', null, rows))
      : h('p', { class: 'muted' }, 'Pas encore de tir.'));
  return h('div', { class: 'tscorr' }, h('div', { class: 'tscorrtop' }, map, bilan), list);
}
