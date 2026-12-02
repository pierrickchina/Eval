// 2.1 — Badminton : Terrains (qui joue où, simple ou double), Raquettes (une raquette numérotée par élève, état au prêt),
// Zones de chute (carte de chaleur des volants tombés). Les absents et inaptes de la Séance du jour ne sont jamais placés.
import { raquetteSheets, shareXlsx } from './exports.js';
import { app, registerView, render, go } from '../app.js';
import { h, btn, iconBtn, openDialog, popMenu, confirmDialog, toast } from './dom.js';
import { uid, todayISO, fmtDate, collator } from '../util.js';
import { studentLabel } from '../data/schema.js';
import { activitiesOf, touchTool } from '../logic/activities.js';
import { practices } from '../logic/today.js';
import { toolScreen, toolMenu, stepper, optRow, seg, settingsDialog, sessionCards } from './kit.js';
import { registerPreset, presetOrDefault } from './presets.js';
import { buzz } from './foundations.js';
import { attachDrag } from './drag.js';

function classCtx(r, tool) {
  const cls = app.repo.get('classes', r.classId);
  const act = cls && !cls.deleted ? activitiesOf(cls).find((a) => a.id === r.actId) : null;
  if (!act) return null;
  const students = cls.students.filter((s) => s.active !== false).sort((a, b) => collator.compare(studentLabel(a), studentLabel(b)));
  const byId = new Map(cls.students.map((s) => [s.id, s]));
  return { cls, act, students, name: (sid) => (byId.get(sid) ? studentLabel(byId.get(sid)) : '?'), save: () => { touchTool(act, tool); return app.repo.save('classes', cls); } };
}
const needClass = (r, title) => toolScreen(r, { title, body: h('div', { class: 'empty' }, h('h2', null, 'Outil du carnet d\'une classe'), h('p', null, 'Ajoutez-le à l\'activité Badminton d\'une classe, dans son carnet de bord.')) });

// =====================================================================
// Terrains
// =====================================================================
registerPreset('terrains', { def: () => ({ courts: 6, format: 'simple' }),
  edit: (S, repaint) => [optRow('Terrains', stepper('Terrains', S.courts, (v) => { S.courts = v; repaint(); }, { min: 1, max: 12 })),
    optRow('Format', seg([['simple', 'Simple'], ['double', 'Double']], S.format, (k) => { S.format = k; repaint(); }))],
  summary: (p) => `${p.courts} terrains · ${p.format === 'double' ? 'double' : 'simple'}` });

registerView('terrains', (r) => {
  const c = classCtx(r, 'terrains');
  if (!c) return needClass(r, 'Terrains');
  const { act, students } = c;
  act.terrains ??= { settings: presetOrDefault('terrains'), place: {} };
  const D = act.terrains;
  const S = D.settings;
  const apply = (fn) => { fn(); c.save(); render(); };
  // 2.3 : une répartition par jour ; celle d'un jour précédent est rangée dans « Toutes les séances »,
  // et la séance du jour repart en placement libre.
  const today = todayISO();
  D.sessions ??= [];
  if (D.date && D.date !== today) {
    if (Object.keys(D.place).length) D.sessions.push({ id: uid(), date: D.date, place: { ...D.place }, format: S.format, courts: S.courts });
    D.place = {}; D.date = today; c.save();
  }
  D.date ||= today;
  if (r.tab === 'sessions') return terrainsSessions(r, c, D, apply);
  // les élèves qui ne pratiquent pas aujourd'hui quittent leur terrain
  for (const sid of Object.keys(D.place)) if (!practices(c.cls, sid) || D.place[sid] > S.courts) delete D.place[sid];
  const present = students.filter((s) => practices(c.cls, s.id));
  const per = S.format === 'double' ? 4 : 2;
  const on = (n) => present.filter((s) => D.place[s.id] === n);
  const pool = present.filter((s) => !D.place[s.id]);
  const shuffle = () => apply(() => {
    const ids = present.map((s) => s.id).sort(() => Math.random() - 0.5);
    D.place = {};
    const k = Math.min(S.courts, Math.max(1, Math.ceil(ids.length / per)));
    ids.forEach((sid, i) => { D.place[sid] = (i % k) + 1; });
    buzz('change');
  });
  // 2.2 : on glisse les prénoms (toucher ne fait rien) ; placement libre par défaut
  const chip = (s) => h('div', { class: 'schip', 'data-sid': s.id, role: 'button', tabindex: 0 }, studentLabel(s));
  const courts = Array.from({ length: S.courts }, (_, i) => i + 1).map((n) => {
    const list = on(n);
    return h('section', { class: `bdcourt ${list.length > per ? 'over' : ''}`, 'data-zone': String(n) },
      h('header', null, h('b', null, `T${n}`), h('span', { class: 'muted small' }, `${list.length}/${per}`)),
      h('div', { class: 'bdplayers' }, list.map(chip)));
  });
  const menu = toolMenu({ items: [{ label: 'Tout retirer des terrains', onClick: () => apply(() => { D.place = {}; }) }],
    settings: () => settingsDialog({ title: 'Réglages · Terrains', value: S, edit: (x, rp) => [optRow('Terrains', stepper('Terrains', x.courts, (v) => { x.courts = v; rp(); }, { min: 1, max: 12 })), optRow('Format', seg([['simple', 'Simple'], ['double', 'Double']], x.format, (k) => { x.format = k; rp(); }))],
      preset: 'terrains', onSave: (v) => { D.settings = v; c.save(); } }),
    help: 'terrains' });
  return toolScreen(r, { cls: 'terrains', title: 'Terrains', sub: `${act.name} · ${c.cls.name} · ${S.format === 'double' ? 'double' : 'simple'}`, menu,
    tabs: [['terrains', 'Séance du jour'], ['sessions', 'Toutes les séances']],
    tools: [seg([['simple', 'Simple'], ['double', 'Double']], S.format, (k) => apply(() => { S.format = k; })),
      stepper('Terrains', S.courts, (v) => apply(() => { S.courts = v; }), { min: 1, max: 12, text: `${S.courts} terrains` }),
      btn('Répartir au hasard', { icon: 'shuffle', cls: 'primary', onClick: shuffle })],
    body: (() => {
      const root = h('div', { class: 'bdroot' }, h('div', { class: 'zone tz zfree bdpool', 'data-zone': 'pool' },
        h('b', { class: 'zlabel' }, `À placer (${pool.length})`), pool.length ? pool.map(chip) : h('span', { class: 'muted small' }, 'Tout le monde joue.'),
        h('span', { class: 'bdhint muted' }, 'Glissez un prénom sur un terrain')),
      h('div', { class: 'bdgrid scroll', 'data-keep': 'bd', style: { '--n': S.courts } }, courts));
      attachDrag(root, (sid, zone) => apply(() => { if (zone === 'pool') delete D.place[sid]; else D.place[sid] = Number(zone); }), () => {});
      return root;
    })() });
});

/** 2.3 · Terrains : les répartitions des séances précédentes ; on peut en reprendre une pour aujourd'hui. */
function terrainsSessions(r, c, D, apply) {
  const name = (sid) => { const s = c.cls.students.find((x) => x.id === sid); return s ? studentLabel(s) : '?'; };
  const show = (x) => {
    const courts = [...new Set(Object.values(x.place))].sort((a, b) => a - b);
    openDialog({ title: `Terrains · ${fmtDate(x.date)}`, wide: true,
      body: h('div', { class: 'bdgrid', style: { '--n': Math.min(courts.length, 4) } }, courts.map((n) => h('section', { class: 'bdcourt' }, h('header', null, h('b', null, `T${n}`)),
        h('div', { class: 'bdplayers' }, Object.entries(x.place).filter(([, v]) => v === n).map(([sid]) => h('div', { class: 'schip' }, name(sid))))))),
      actions: [{ label: 'Fermer' }, { label: 'Reprendre cette répartition aujourd\'hui', primary: true, onClick: () => { apply(() => { D.place = { ...x.place }; }); go('terrains', { ...r, tab: undefined }); } }] });
  };
  const items = [
    Object.keys(D.place).length ? { id: 'today', date: D.date, title: 'Séance du jour', current: true, lines: [`${Object.keys(D.place).length} élèves placés`], open: () => go('terrains', { ...r, tab: undefined }) } : null,
    ...[...D.sessions].sort((a, b) => (a.date < b.date ? 1 : -1)).map((x) => ({ id: x.id, date: x.date, title: `${new Set(Object.values(x.place)).size} terrains · ${x.format === 'double' ? 'double' : 'simple'}`,
      lines: [`${Object.keys(x.place).length} élèves`], open: () => show(x),
      remove: () => { const i = D.sessions.indexOf(x); apply(() => { D.sessions.splice(i, 1); }); toast('Séance supprimée.', { action: 'Annuler', ms: 8000, onAction: () => apply(() => { D.sessions.splice(i, 0, x); }) }); } }))].filter(Boolean);
  return toolScreen(r, { cls: 'terrains', title: 'Terrains', sub: `${c.act.name} · ${c.cls.name}`, tabs: [['terrains', 'Séance du jour'], ['sessions', 'Toutes les séances']],
    body: h('div', { class: 'scroll grow listpad', 'data-keep': 'bd-ses' }, sessionCards(items, { empty: 'Les répartitions des séances précédentes s\'afficheront ici.' })) });
}

// =====================================================================
// Raquettes : un numéro par élève pour la séquence, état au prêt
// =====================================================================
export const RQ_STATES = {
  ok: { label: 'Satisfaisant', color: '#2e9b4f', soft: '#d8f0df' },
  watch: { label: 'À surveiller', color: '#e0a800', soft: '#fbefc5' },
  bad: { label: 'Dégradé', color: '#e8743d', soft: '#fde1d2' },
  out: { label: 'Hors service', color: '#c0262b', soft: '#fbdadb' },
};
const lastState = (D, n) => { const L = D.log.filter((x) => x.n === n); return L.length ? L[L.length - 1] : null; };

registerView('raquettes', (r) => {
  const c = classCtx(r, 'raquettes');
  if (!c) return needClass(r, 'Raquettes');
  const { act, students } = c;
  act.raquettes ??= { total: 32, num: {}, log: [] };
  const D = act.raquettes;
  const today = todayISO();
  const apply = (fn) => { fn(); c.save(); render(); };
  const tab = r.tab === 'materiel' ? 'materiel' : 'pret';
  const todayOf = (sid) => D.log.filter((x) => x.sid === sid && x.date === today).at(-1) || null;
  const numberAll = () => apply(() => { const used = new Set(Object.values(D.num)); let n = 1; for (const s of students) { if (D.num[s.id]) continue; while (used.has(n)) n++; D.num[s.id] = n; used.add(n); } D.total = Math.max(D.total, ...Object.values(D.num)); });
  const loan = (s) => {
    let n = D.num[s.id] || null;
    const box = h('div');
    const paint = () => box.replaceChildren(
      h('div', { class: 'row' }, h('b', null, 'Raquette n°'), stepper('Numéro', n || 1, (v) => { n = v; paint(); }, { min: 1, max: Math.max(60, D.total), big: true }),
        n && Object.entries(D.num).some(([sid, x]) => x === n && sid !== s.id) ? h('span', { class: 'muted small' }, `déjà à ${c.name(Object.entries(D.num).find(([sid, x]) => x === n && sid !== s.id)[0])}`) : null),
      h('p', { class: 'muted small' }, 'L\'élève garde ce numéro pour toute la séquence. Quel est l\'état de la raquette ?'),
      h('div', { class: 'rqstates' }, Object.entries(RQ_STATES).map(([k, v]) => h('button', { type: 'button', class: 'rqstate', style: { '--rc': v.color, '--rs': v.soft }, onClick: () => {
        apply(() => { D.num[s.id] = n || 1; D.total = Math.max(D.total, D.num[s.id]); D.log.push({ id: uid(), date: today, sid: s.id, n: D.num[s.id], state: k, at: Date.now() }); });
        buzz('tap'); dlg.close();
      } }, v.label))));
    paint();
    const dlg = openDialog({ title: `${studentLabel(s)} · prêt de raquette`, wide: true, body: box, actions: [{ label: 'Annuler' }] });
  };
  const menu = toolMenu({ items: [{ label: 'Numéroter les élèves sans numéro (A → Z)', onClick: numberAll },
    { label: 'Exporter (tableur)', onClick: () => shareXlsx(`Raquettes ${c.cls.name}`, raquetteSheets(D, students)) },
    { label: 'Nombre de raquettes…', onClick: () => settingsDialog({ title: 'Raquettes', value: { total: D.total }, edit: (S, rp) => optRow('Raquettes', stepper('Raquettes', S.total, (v) => { S.total = v; rp(); }, { min: 1, max: 99 })), onSave: (S) => { D.total = S.total; c.save(); } }) }],
  danger: [{ label: 'Effacer les numéros (nouvelle séquence)', danger: true, onClick: async () => { if (await confirmDialog('Effacer tous les numéros attribués ? L\'historique de l\'état des raquettes est gardé.', 'Effacer', { danger: true })) apply(() => { D.num = {}; }); } }],
  help: 'raquettes' });
  const screen = (body, tools = []) => toolScreen(r, { cls: 'raquettes', title: 'Raquettes', sub: `${act.name} · ${c.cls.name}`, tabs: [['pret', 'Prêt du jour'], ['materiel', 'Matériel']], tools, menu, body });

  if (tab === 'materiel') {
    const nums = Array.from({ length: D.total }, (_, i) => i + 1);
    const repair = nums.filter((n) => ['bad', 'out'].includes(lastState(D, n)?.state));
    const owner = (n) => { const e = Object.entries(D.num).find(([, x]) => x === n); return e ? c.name(e[0]) : null; };
    const row = (n) => { const L = lastState(D, n); const st = L ? RQ_STATES[L.state] : null; const hist = D.log.filter((x) => x.n === n);
      return h('div', { class: 'listrow' }, h('b', { class: 'rqn' }, `n°${n}`), h('span', { class: 'grow' }, owner(n) || h('i', { class: 'muted' }, 'non attribuée')),
        st ? h('span', { class: 'rqtag', style: { '--rc': st.color, '--rs': st.soft } }, st.label) : h('span', { class: 'muted small' }, 'pas encore prêtée'),
        hist.length ? h('span', { class: 'muted small' }, `${hist.length} prêt${hist.length > 1 ? 's' : ''} · ${fmtDate(L.date).replace(/ \d{4}$/, '')}`) : null,
        L && ['bad', 'out', 'watch'].includes(L.state) ? btn('Réparée / remplacée', { cls: 'small', onClick: () => apply(() => { D.log.push({ id: uid(), date: today, sid: null, n, state: 'ok', at: Date.now(), repair: true }); }) }) : null); };
    return screen(h('div', { class: 'scroll grow listpad', 'data-keep': 'rq-mat' },
      h('h3', { class: 'toolsec' }, `À réparer ou remplacer (${repair.length})`),
      repair.length ? h('div', { class: 'panel' }, repair.map(row)) : h('p', { class: 'muted' }, 'Aucune raquette dégradée ou hors service.'),
      h('h3', { class: 'toolsec' }, `Toutes les raquettes (${D.total})`),
      h('div', { class: 'panel' }, nums.map(row))));
  }
  const present = students.filter((s) => practices(c.cls, s.id));
  const done = present.filter((s) => todayOf(s.id)).length;
  return screen(h('div', { class: 'scroll grow listpad', 'data-keep': 'rq-pret' },
    h('p', { class: 'muted small' }, `Touchez le prénom de l'élève qui prend sa raquette, puis l'état. ${done}/${present.length} prêts aujourd'hui.`),
    h('div', { class: 'rqgrid' }, present.map((s) => { const t = todayOf(s.id); const st = t ? RQ_STATES[t.state] : null;
      return h('button', { type: 'button', class: `rqtile ${st ? 'done' : ''}`, style: st ? { '--rc': st.color, '--rs': st.soft } : {}, onClick: () => loan(s) },
        h('span', { class: 'rqnum' }, D.num[s.id] ? `n°${D.num[s.id]}` : '–'), h('b', null, studentLabel(s)), h('span', { class: 'small' }, st ? st.label : 'à prêter')); }))),
  Object.keys(D.num).length < students.length ? [btn('Numéroter (A → Z)', { icon: 'racket', onClick: numberAll })] : []);
});

// =====================================================================
// Zones de chute du volant : carte de chaleur légère (grille de densité dessinée sur un canvas)
// =====================================================================
const COURT = { L: 13.4, W: 6.1 };
const keyOf = (r) => `volant:${r.scope === 'act' ? r.actId : 'free'}`;
const VZ = { mode: 'heat' };

function heatColor(t) { // 0..1 → bleu → vert → jaune → rouge
  const stops = [[0, [40, 90, 200]], [0.35, [40, 180, 120]], [0.65, [240, 210, 60]], [1, [225, 50, 40]]];
  for (let i = 1; i < stops.length; i++) if (t <= stops[i][0]) { const [a, ca] = stops[i - 1], [b, cb] = stops[i]; const k = (t - a) / (b - a); return ca.map((x, j) => Math.round(x + (cb[j] - x) * k)); }
  return stops.at(-1)[1];
}
function drawCourt(cv, pts, horizontal) {
  const ctx = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#1f5f3f'; ctx.fillRect(0, 0, W, H);
  // (u, v) : u le long du terrain (0 → 1), v en largeur (0 → 1)
  const P = (u, v) => (horizontal ? [u * W, v * H] : [v * W, (1 - u) * H]);
  // chaleur
  if (pts.length && VZ.mode === 'heat') {
    const gx = horizontal ? 80 : 36, gy = horizontal ? 36 : 80;
    const grid = new Float32Array(gx * gy);
    const sig = 0.06; let max = 0;
    for (let y = 0; y < gy; y++) for (let x = 0; x < gx; x++) {
      const cx = (x + 0.5) / gx, cy = (y + 0.5) / gy;
      let d = 0;
      for (const [u, v] of pts) { const [px, py] = horizontal ? [u, v] : [v, 1 - u]; const dx = (px - cx) * (horizontal ? COURT.L / COURT.W : 1), dy = (py - cy) * (horizontal ? 1 : COURT.L / COURT.W); d += Math.exp(-(dx * dx + dy * dy) / (2 * sig * sig)); }
      grid[y * gx + x] = d; if (d > max) max = d;
    }
    // petite image de densité, agrandie avec lissage : des taches douces pour un coût minime
    const off = document.createElement('canvas'); off.width = gx; off.height = gy;
    const oc = off.getContext('2d'); const img = oc.createImageData(gx, gy);
    for (let i = 0; i < gx * gy; i++) {
      const t = grid[i] / max; if (t < 0.06) continue;
      const [rr, gg, bb] = heatColor(t);
      img.data.set([rr, gg, bb, Math.round(255 * Math.min(0.85, 0.2 + t * 0.75))], i * 4);
    }
    oc.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(off, 0, 0, W, H);
  }
  // lignes
  ctx.strokeStyle = 'rgba(255,255,255,.92)'; ctx.lineWidth = 3;
  const line = (u1, v1, u2, v2) => { const [a, b] = P(u1, v1), [c2, d] = P(u2, v2); ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c2, d); ctx.stroke(); };
  const ss = 1.98 / COURT.L, ls = 0.76 / COURT.L, sg = 0.46 / COURT.W;
  line(0, 0, 1, 0); line(0, 1, 1, 1); line(0, 0, 0, 1); line(1, 0, 1, 1);
  line(0, sg, 1, sg); line(0, 1 - sg, 1, 1 - sg);
  line(0.5 - ss, 0, 0.5 - ss, 1); line(0.5 + ss, 0, 0.5 + ss, 1);
  line(ls, 0, ls, 1); line(1 - ls, 0, 1 - ls, 1);
  line(0, 0.5, 0.5 - ss, 0.5); line(0.5 + ss, 0.5, 1, 0.5);
  ctx.lineWidth = 6; ctx.strokeStyle = '#f4f4f4'; line(0.5, -0.02, 0.5, 1.02); // filet
  // points
  if (VZ.mode === 'dots' || pts.length < 4) for (const [u, v] of pts) { const [x, y] = P(u, v); ctx.fillStyle = '#ffd34d'; ctx.strokeStyle = '#3a2a00'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
}

registerView('volant', (r) => {
  const c = r.scope === 'act' ? classCtx(r, 'volant') : null;
  const key = keyOf(r);
  const D = app.repo.getMeta(key, null) || { maps: [{ id: uid(), name: 'Carte 1', pts: [] }], cur: null };
  const save = () => app.repo.setMeta(key, D);
  const M = D.maps.find((m) => m.id === D.cur) || D.maps[0];
  const apply = (fn) => { fn(); save(); render(); };
  const horizontal = matchMedia('(orientation: landscape)').matches;
  const cv = h('canvas', { class: 'vzcourt', 'aria-label': 'Terrain : touchez où le volant est tombé' });
  const paint = () => drawCourt(cv, M.pts, horizontal);
  const fit = (tries = 0) => {
    const box = cv.parentElement;
    if (!box || !box.clientHeight) { if (tries < 20) setTimeout(() => fit(tries + 1), 30); return; }
    const ratio = horizontal ? COURT.L / COURT.W : COURT.W / COURT.L;
    const bw = box.clientWidth - 28, bh = box.clientHeight - 16;
    let w = bw, hh = w / ratio; if (hh > bh) { hh = bh; w = hh * ratio; }
    cv.style.width = `${Math.floor(w)}px`; cv.style.height = `${Math.floor(hh)}px`;
    const dpr = Math.min(2, devicePixelRatio || 1); cv.width = Math.floor(w * dpr); cv.height = Math.floor(hh * dpr);
    paint();
  };
  requestAnimationFrame(() => fit());
  cv.addEventListener('pointerdown', (e) => {
    const b = cv.getBoundingClientRect();
    const x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height;
    const [u, v] = horizontal ? [x, y] : [1 - y, x];
    M.pts.push([Math.round(u * 1000) / 1000, Math.round(v * 1000) / 1000]); save(); buzz('tap'); paint();
    const n = document.querySelector('.vzcount'); if (n) n.textContent = `${M.pts.length} volant${M.pts.length > 1 ? 's' : ''}`;
    document.querySelectorAll('.vztool').forEach((x) => { x.disabled = false; });
  });
  const addMap = (name) => apply(() => { const m = { id: uid(), name, pts: [] }; D.maps.push(m); D.cur = m.id; });
  const newMapMenu = (ev) => popMenu(ev.currentTarget, [{ label: 'Nouvelle carte (groupe)', onClick: () => addMap(`Carte ${D.maps.length + 1}`) },
    ...(c ? c.students.filter((s) => practices(c.cls, s.id) && !D.maps.some((m) => m.sid === s.id)).map((s) => ({ label: `Carte de ${studentLabel(s)}`, onClick: () => apply(() => { const m = { id: uid(), name: studentLabel(s), sid: s.id, pts: [] }; D.maps.push(m); D.cur = m.id; }) })) : [])]);
  const menu = toolMenu({ items: [
    { label: `Renommer « ${M.name} »…`, onClick: () => { const inp = h('input', { type: 'text', value: M.name }); openDialog({ title: 'Nom de la carte', body: inp, actions: [{ label: 'Annuler' }, { label: 'Enregistrer', primary: true, onClick: () => apply(() => { M.name = inp.value.trim() || M.name; }) }] }); } }],
  danger: [D.maps.length > 1 ? { label: `Supprimer la carte « ${M.name} »`, danger: true, onClick: () => apply(() => { D.maps = D.maps.filter((m) => m !== M); D.cur = D.maps[0].id; }) } : null].filter(Boolean),
  help: 'volant' });
  return toolScreen(r, { cls: 'volant', title: 'Zones de chute', sub: c ? `${c.act.name} · ${c.cls.name}` : 'Outil libre, sans classe', menu,
    tabs: null,
    tools: [h('div', { class: 'seg vzmaps' }, D.maps.map((m) => h('button', { type: 'button', class: m === M ? 'on' : '', onClick: () => apply(() => { D.cur = m.id; }) }, m.name))),
      iconBtn('plus', 'Nouvelle carte', newMapMenu),
      h('span', { class: 'grow' }),
      seg([['heat', 'Chaleur'], ['dots', 'Points']], VZ.mode, (k) => { VZ.mode = k; render(); }, 'sm'),
      btn('Annuler', { icon: 'undo', cls: 'small vztool', disabled: !M.pts.length, onClick: () => apply(() => { M.pts.pop(); }) }),
      btn('Effacer', { icon: 'trash', cls: 'small vztool', disabled: !M.pts.length, onClick: async () => { if (await confirmDialog(`Effacer les ${M.pts.length} volants de « ${M.name} » ?`, 'Effacer', { danger: true })) apply(() => { M.pts = []; }); } })],
    body: h('div', { class: 'vzwrap' }, cv, h('div', { class: 'vzcount' }, `${M.pts.length} volant${M.pts.length > 1 ? 's' : ''}`)) });
});
addEventListener('resize', () => { if (app.route?.name === 'volant') render(); });

