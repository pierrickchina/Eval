// 3.4 — Carte de tirs (basket, hand), sur le modèle des Zones de chute ; 3.6 : terrain entier, une moitié par équipe. On touche là où l'élève tire,
// en mode « Réussi » ou « Raté ». Onglets : Tirs · Correction (bilan par tireur et par zone, tirs à corriger, oubli à ajouter).
import * as INST from './instances.js';
import { app, registerView, go, render } from '../app.js';
import { h, btn, icon, toast, openDialog } from './dom.js';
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
  const add = newTile('Nouvelle carte de tirs', 'Basket ou hand, deux équipes : réussi ou raté, bilan par zone', () => sportDialog(c.D.sessions.at(-1)?.sport || c.sport, (sport) => {
    const x = T.newSession(todayISO(), sport);
    c.D.sessions.push(x); c.save(); open(x);
  }));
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

// ---------- Terrain entier (3.6) : panier de l'équipe A à gauche, de l'équipe B à droite ----------
// Chaque moitié est dessinée comme un demi-terrain (largeur u, profondeur v depuis la ligne de fond), tourné vers son panier.

const half = (W, D, side) => (side ? `matrix(0 -1 1 0 ${D} ${W})` : `matrix(0 1 -1 0 ${D} 0)`);
/** Position à l'écran d'un tir (x, y du demi-terrain, side). */
function screenPos(W, D, t) {
  const u = t.x * W, v = t.y * D;
  return T.sideOf(t) ? [2 * D - v, W - u] : [v, u];
}

function courtSvg(s, shots, onTap) {
  const sport = s.sport;
  const { W, D } = T.SPORTS[sport];
  const L = 2 * D;
  const el = (tag, at, txt) => { const e = document.createElementNS(SVGNS, tag); for (const [k, v] of Object.entries(at)) e.setAttribute(k, v); if (txt) e.textContent = txt; return e; };
  const svg = el('svg', { viewBox: `-0.3 -0.3 ${L + 0.6} ${W + 0.6}`, class: `tscourt full ${sport}`, role: 'img', 'aria-label': 'Terrain : touchez où le tir part, du côté de l\'équipe qui tire' });
  svg.append(el('rect', { x: 0, y: 0, width: D, height: W, class: 'tsfloor a' }), el('rect', { x: D, y: 0, width: D, height: W, class: 'tsfloor b' }));
  // nom des équipes en grand, en filigrane, au milieu de leur moitié
  [0, 1].forEach((k) => svg.append(el('text', { x: k ? D + D * 0.28 : D * 0.72, y: W / 2, class: `tsteam ${k ? 'b' : 'a'}`, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': sport === 'hand' ? 1.7 : 1.15 }, (s.teams || [])[k] || `Équipe ${'AB'[k]}`)));
  const Y = (v) => D - v; // repère du demi-terrain : ligne de fond en bas
  for (const side of [0, 1]) {
    const cid = `tsclip${sport}`; // les lignes (9 m du hand) ne débordent pas du terrain
    if (!side) { const cp = el('clipPath', { id: cid }); cp.append(el('rect', { x: 0, y: 0, width: W, height: D })); svg.append(cp); }
    const g = el('g', { transform: half(W, D, side), 'clip-path': `url(#${cid})` });
    const ln = (d, cls = 'tsline') => g.append(el('path', { d, class: cls }));
    if (sport === 'basket') {
      g.append(el('rect', { x: 5.05, y: Y(5.8), width: 4.9, height: 5.8, class: 'tskey' }));
      ln(`M5.05 ${Y(0)}V${Y(5.8)}H9.95V${Y(0)}`);
      ln(`M5.7 ${Y(5.8)}A1.8 1.8 0 0 1 9.3 ${Y(5.8)}`); // lancer franc : demi-cercle plein vers le centre
      ln(`M5.7 ${Y(5.8)}A1.8 1.8 0 0 0 9.3 ${Y(5.8)}`, 'tsline dash'); // … et en pointillé dans la raquette
      ln(`M0.9 ${Y(0)}V${Y(2.99)} M14.1 ${Y(0)}V${Y(2.99)} M0.9 ${Y(2.99)}A6.75 6.75 0 0 1 14.1 ${Y(2.99)}`);
      ln(`M6.25 ${Y(1.2)}V${Y(1.575)}A1.25 1.25 0 0 1 8.75 ${Y(1.575)}V${Y(1.2)}`, 'tsline thin'); // petit arc sous le panier
      g.append(el('path', { d: `M6.6 ${Y(1.2)}H8.4`, class: 'tsboard' })); // panneau
      g.append(el('path', { d: `M7.5 ${Y(1.2)}V${Y(1.15)}`, class: 'tsboard' }));
      g.append(el('circle', { cx: 7.5, cy: Y(1.6), r: 0.5, class: 'tsrim' }));
      g.append(el('path', { d: `M7.15 ${Y(1.95)}L7.5 ${Y(2.05)}L7.85 ${Y(1.95)}M7.5 ${Y(1.1)}V${Y(2.05)}`, class: 'tsnet' })); // filet
    } else {
      const arc = (r) => `M${8.5 - r} ${Y(0)}A${r} ${r} 0 0 1 8.5 ${Y(r)}H11.5A${r} ${r} 0 0 1 ${11.5 + r} ${Y(0)}`;
      g.append(el('path', { d: `${arc(6)}Z`, class: 'tskey' }));
      ln(arc(6)); ln(arc(9), 'tsline dash'); ln(`M9.5 ${Y(7)}H10.5`); // ligne des 7 m
      svg.append(g);
      const goal = el('g', { transform: half(W, D, side) }); goal.append(el('rect', { x: 8.5, y: Y(0), width: 3, height: 0.6, class: 'tsgoal' })); svg.append(goal);
      continue;
    }
    svg.append(g);
  }
  svg.append(el('path', { d: `M${D} 0V${W}`, class: 'tsline' }), el('circle', { cx: D, cy: W / 2, r: sport === 'hand' ? 2 : 1.8, class: 'tsline' }));
  svg.append(el('path', { d: `M0 0H${L}V${W}H0Z`, class: 'tsline' }));
  for (const t of shots) { const [cx, cy] = screenPos(W, D, t); svg.append(el('circle', { cx, cy, r: sport === 'hand' ? 0.5 : 0.4, class: `tsshot ${t.ok ? 'ok' : 'ko'}` })); }
  if (onTap) svg.addEventListener('pointerdown', (e) => {
    const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY;
    const q = p.matrixTransform(svg.getScreenCTM().inverse());
    if (q.x < 0 || q.x > L || q.y < 0 || q.y > W) return;
    const side = q.x < D ? 0 : 1;
    const u = side ? W - q.y : q.y, v = side ? L - q.x : q.x;
    onTap(u / W, v / D, side);
  });
  return svg;
}

// ---------- Séance ----------

/** 3.6 : nouvelle carte = on choisit le sport. */
function sportDialog(def, pick) {
  const dlg = openDialog({ title: 'Nouvelle carte de tirs',
    body: h('div', { class: 'tssports' }, [['basket', 'Basket', 'hoop'], ['hand', 'Hand', 'hand']].map(([k, l, ic]) =>
      h('button', { type: 'button', class: `tssport ${k === def ? 'def' : ''}`, onClick: () => { dlg.close(); pick(k); } }, icon(ic, 40), h('b', null, l)))),
    actions: [{ label: 'Annuler' }] });
}

function renameTeam(s, k, apply) {
  let v = (s.teams || [])[k] || `Équipe ${'AB'[k]}`;
  openDialog({ title: `Nom de l'équipe ${k ? 'de droite' : 'de gauche'}`, body: h('input', { type: 'text', value: v, onInput: (e) => { v = e.target.value; } }),
    actions: [{ label: 'Annuler' }, { label: 'Enregistrer', primary: true, onClick: () => apply(() => { s.teams ??= ['Équipe A', 'Équipe B']; s.teams[k] = v.trim() || `Équipe ${'AB'[k]}`; }) }] });
}

function sessionView(r, c, s, tabsNode) {
  const apply = (fn) => { fn(); c.save(); render(); };
  const tab = r.tab === 'correct' ? 'correct' : 'play';
  s.names ??= s.shots.some((t) => t.sid); // cartes de la 3.4 : prénoms gardés s'il y en a
  const menu = toolMenu({ items: [
    s.shots.length ? { label: 'Annuler le dernier tir', onClick: () => apply(() => s.shots.pop()) } : null],
  main: c.kind === 'act' ? { label: 'Prénom du tireur', on: !!s.names, toggle: () => apply(() => { s.names = !s.names; }) } : null,
  danger: s.shots.length ? [{ label: 'Effacer tous les tirs', danger: true, onClick: () => { const old = s.shots; apply(() => { s.shots = []; }); toast('Tirs effacés.', { action: 'Annuler', ms: 8000, onAction: () => apply(() => { s.shots = old; }) }); } }] : [],
  help: 'tirs' });
  return toolScreen(r, { cls: 'tirs', title: titleOf(s), sub: c.sub, menu, tabsNode,
    tabs: [['play', 'Tirs'], ['correct', 'Correction']],
    fallback: () => { const { iid: _i, tab: _t, name: _n, ...p } = r; go('tirs', p); },
    body: tab === 'correct' ? h('div', { class: 'scroll grow listpad', 'data-keep': `tirs-c-${s.id}` }, correctNode(c, s, apply)) : playNode(c, s, apply) });
}

function playNode(c, s, apply) {
  const names = c.kind === 'act' && s.names;
  const who = names && s.who && c.students.some((x) => x.id === s.who) ? s.who : null;
  const teamBox = (k) => h('div', { class: `tsteambox ${k ? 'b' : 'a'}` },
    h('button', { type: 'button', class: 'tsteamname', title: 'Changer le nom', onClick: () => renameTeam(s, k, apply) }, (s.teams || [])[k] || `Équipe ${'AB'[k]}`),
    h('b', { class: 'tsteamst fit' }), h('span', { class: 'tsteampct fit' }));
  const boxes = [teamBox(0), teamBox(1)];
  const paintCount = () => T.byTeam(s).forEach((x, k) => {
    boxes[k].querySelector('.tsteamst').textContent = x.n ? `${x.ok} / ${x.n}` : '0 tir';
    boxes[k].querySelector('.tsteampct').textContent = x.n ? `${x.pct} % réussis` : '\u00a0';
  });
  const box = h('div', { class: 'tsbox' });
  const paintCourt = () => box.replaceChildren(courtSvg(s, s.shots, (x, y, side) => {
    T.addShot(s, x, y, UI.ok, who, side); c.save(); buzz('tap'); paintCourt(); paintCount();
    document.querySelectorAll('.tsundo').forEach((b) => { b.disabled = false; });
  }));
  paintCourt(); paintCount();
  const okSeg = h('div', { class: 'tsmode', role: 'group', 'aria-label': 'Tir réussi ou raté' },
    [[true, 'Réussi', 'check'], [false, 'Raté', 'close']].map(([v, l, ic]) => h('button', { type: 'button', class: `tsm ${v ? 'ok' : 'ko'} ${UI.ok === v ? 'on' : ''}`, 'aria-pressed': String(UI.ok === v),
      onClick: (e) => { UI.ok = v; e.currentTarget.parentNode.querySelectorAll('.tsm').forEach((b) => { const on = b.classList.contains(v ? 'ok' : 'ko'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }); } }, icon(ic, 22), l)));
  const shooters = names ? h('div', { class: 'tswho' },
    h('button', { type: 'button', class: `chipbtn ${!who ? 'on' : ''}`, onClick: () => apply(() => { s.who = null; }) }, 'Sans prénom'),
    c.students.filter((x) => practices(c.cls, x.id) || s.shots.some((t) => t.sid === x.id)).map((x) => h('button', { type: 'button', class: `chipbtn ${who === x.id ? 'on' : ''}`, onClick: () => apply(() => { s.who = x.id; }) }, studentLabel(x)))) : null;
  return h('div', { class: 'tsplay full' },
    h('div', { class: 'tsbar' }, boxes[0], okSeg,
      btn('Annuler', { icon: 'undo', cls: 'tsundo', disabled: !s.shots.length, onClick: () => apply(() => s.shots.pop()) }), boxes[1]),
    box, shooters);
}

// ---------- Correction : bilan, tirs, oubli ----------

function correctNode(c, s, apply) {
  const Z = T.SPORTS[s.sport].zones;
  const keys = T.ZONE_KEYS(s.sport);
  const all = T.stats(s.sport, s.shots);
  const teamName = (k) => (s.teams || [])[k] || `Équipe ${'AB'[k]}`;
  const head = (first) => h('thead', null, h('tr', null, h('th', null, first), h('th', null, 'Tous les tirs'), keys.map((k) => h('th', null, Z[k]))));
  const line = (label, x, cls = '') => h('tr', { class: cls }, h('td', { class: 'l' }, label), h('td', null, pctText(x)), keys.map((k) => h('td', null, pctText(x.zones[k]))));
  const bilan = h('section', { class: 'panel' }, h('h3', null, 'Bilan par équipe'),
    h('table', { class: 'edit tsbilan' }, head('Équipe'), h('tbody', null, T.byTeam(s).map((x) => line(x.name, x, `side-${x.side ? 'b' : 'a'}`)), line('Total', all, 'tot'))),
    s.shots.some((t) => t.sid) ? [h('h3', null, 'Par tireur'), h('table', { class: 'edit tsbilan' }, head('Tireur'), h('tbody', null, T.byShooter(s).map((x) => line(c.name(x.sid), x))))] : null);
  const map = h('div', { class: 'tsmap' }, courtSvg(s, s.shots, null));
  const names = [[null, 'Sans prénom'], ...c.students.map((x) => [x.id, studentLabel(x)])];
  const nameSel = (val, set) => h('select', { 'aria-label': 'Tireur', onChange: (e) => set(e.target.value || null) }, names.map(([id, l]) => h('option', { value: id || '', selected: (val || null) === id || null }, l)));
  const zoneSel = (val, set) => h('select', { 'aria-label': 'Zone', onChange: (e) => set(e.target.value) }, keys.map((k) => h('option', { value: k, selected: val === k || null }, Z[k])));
  const sideSel = (val, set) => h('select', { 'aria-label': 'Équipe', onChange: (e) => set(+e.target.value) }, [0, 1].map((k) => h('option', { value: k, selected: val === k || null }, teamName(k))));
  const withNames = c.kind === 'act' && (s.names || s.shots.some((t) => t.sid));
  const rows = s.shots.map((t, i) => h('tr', null, h('td', null, i + 1),
    h('td', null, sideSel(T.sideOf(t), (v) => apply(() => { t.side = v; }))),
    withNames ? h('td', { class: 'l' }, nameSel(t.sid, (v) => apply(() => { t.sid = v; }))) : null,
    h('td', null, zoneSel(t.zone, (v) => apply(() => { t.zone = v; }))),
    h('td', null, seg([[true, 'Réussi'], [false, 'Raté']], t.ok, (v) => apply(() => { t.ok = v; }), 'sm')),
    h('td', null, btn('', { icon: 'trash', cls: 'small ghost', title: 'Supprimer ce tir', onClick: () => { const j = s.shots.indexOf(t); apply(() => s.shots.splice(j, 1)); toast('Tir supprimé.', { action: 'Annuler', ms: 8000, onAction: () => apply(() => s.shots.splice(j, 0, t)) }); } }))));
  const late = { side: 0, sid: s.who || null, zone: keys[0], ok: true };
  const forgot = h('div', { class: 'tsforgot' }, h('b', null, 'Tir oublié'), sideSel(0, (v) => { late.side = v; }),
    withNames ? nameSel(late.sid, (v) => { late.sid = v; }) : null, zoneSel(late.zone, (v) => { late.zone = v; }),
    h('div', { class: 'seg sm' }, [[true, 'Réussi'], [false, 'Raté']].map(([v, l]) => h('button', { type: 'button', class: v ? 'on' : '',
      onClick: (e) => { late.ok = v; [...e.currentTarget.parentNode.children].forEach((b) => b.classList.toggle('on', b === e.currentTarget)); } }, l))),
    btn('Ajouter', { icon: 'plus', cls: 'small', onClick: () => apply(() => T.addForgotten(s, late.sid, late.zone, late.ok, late.side)) }));
  const list = h('section', { class: 'panel' }, h('h3', null, 'Tirs'), forgot,
    s.shots.length ? h('table', { class: 'edit tslist' }, h('thead', null, h('tr', null, ['N°', 'Équipe', withNames ? 'Tireur' : null, 'Zone', 'Résultat', ''].filter((x) => x !== null).map((x) => h('th', null, x)))), h('tbody', null, rows))
      : h('p', { class: 'muted' }, 'Pas encore de tir.'));
  return h('div', { class: 'tscorr' }, map, bilan, list);
}
