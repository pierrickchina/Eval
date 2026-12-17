// Outils Tables (tennis de table) et Rings (boxe, combat) : séances, répartition, inaptes, classement final, tableau général.
// Pas de feuilles de poule ni de points sur la tablette : seul le classement final de chaque table est rangé.
import * as INST from './instances.js';
import { classSheets, shareXlsx } from './exports.js';
import { app, registerView, go, render } from '../app.js';
import { h, btn, iconBtn, openDialog, toast } from './dom.js';
import { toolScreen, toolMenu, stepper, optRow, seg as kSeg, sessionCards, block, newTile, presetSettings } from './kit.js';
import { registerPreset, presetOrDefault } from './presets.js';
import { fmtDate, todayISO, collator, uid } from '../util.js';
import { studentLabel } from '../data/schema.js';
import { activitiesOf, touchTool } from '../logic/activities.js';
import * as LD from '../logic/ladder.js';
import { attachDrag } from './drag.js';
import { whistleBadge } from './badges.js';
import { practices } from '../logic/today.js';
import { lastMdOrder } from '../logic/md.js';

const saveClass = (cls) => app.repo.save('classes', cls);
const V = { rank: false };
// 2.6 : une couleur pastel par table / ring (toujours la même pour un numéro, jamais deux voisines pareilles)
const TABLE_HUES = [205, 150, 30, 275, 350, 95, 185, 50];

function ctxFor(r, kind) {
  const cls = app.repo.get('classes', r.classId);
  const act = cls && !cls.deleted ? activitiesOf(cls).find((a) => a.id === r.actId) : null;
  if (!act) return null;
  const L = LD.ladderOf(act, kind);
  const students = cls.students.filter((s) => s.active !== false).sort((a, b) => collator.compare(studentLabel(a), studentLabel(b)));
  const byId = new Map(cls.students.map((s) => [s.id, s]));
  const forb = act.forbidden ||= {};
  return {
    cls, act, L, kind, K: LD.KINDS[kind], students, byId,
    name: (sid) => (byId.get(sid) ? studentLabel(byId.get(sid)) : '?'),
    forbidden: (sid) => !!forb[sid],
    whistle: (sid) => whistleBadge(act, sid, 14),
    toggleForbidden: (sid) => { if (forb[sid]) delete forb[sid]; else forb[sid] = Date.now(); },
    save: () => { touchTool(act, kind); return saveClass(cls); },
  };
}

for (const kind of Object.keys(LD.KINDS)) registerView(kind, (r) => view(r, kind));

function view(r, kind) {
  const c = ctxFor(r, kind);
  if (!c) { queueMicrotask(() => go('home')); return h('div'); }
  INST.openToday(r, 'sid', c.L.sessions); // 2.8 : la séance du jour s'il y en a une
  if (r.sid) { const s = c.L.sessions.find((x) => x.id === r.sid); if (s) return sessionView(r, c, s); }
  return listView(r, c);
}

// ---------- Liste des séances ----------

/** 2.7 · 🏠 Accueil puis un onglet par séance ouverte (✕ pour la fermer), comme Mario Kart ou Défi. */
function ldTabs(r, c, s = null) {
  const R = INST.registry(c.kind, r);
  R.list = c.L.sessions.map((x) => ({ id: x.id, title: fmtDate(x.date) }));
  if (s && !R.open.includes(s.id)) { INST.openTab(R, s.id); INST.saveRegistry(c.kind, r, R); }
  R.open = R.open.filter((id) => R.list.some((x) => x.id === id));
  return INST.instanceTabs(r, { tool: c.kind, R, param: 'sid' });
}

function listView(r, c) {
  const sessions = LD.sortedSessions(c.L).reverse();
  const menu = toolMenu({ items: [c.K.duos ? { label: 'Duos…', onClick: () => duosDialog(c) } : null, { label: 'Exporter (tableur)', onClick: () => shareXlsx(`${c.K.label} ${c.cls.name}`, classSheets(c.cls).filter((x) => x.name.startsWith(c.K.label))) }], settings: presetSettings(c.kind), help: c.kind });
  return toolScreen(r, { title: c.K.label, sub: `${c.act.name} · ${c.cls.name}`, menu,
    tabsNode: ldTabs(r, c), tabs: sessions.length ? [['sessions', 'Séances'], ['overview', 'Tableau général']] : null,
    body: r.tab === 'overview' && sessions.length ? h('div', { class: 'scroll grow listpad', 'data-keep': 'ld-over' }, overviewNode(c))
      : h('div', { class: 'scroll grow listpad', 'data-keep': 'ld-list' }, sessionsNode(r, c, sessions, newTile('Nouvelle séance', `Répartir les élèves sur ${c.kind === 'rings' ? 'les rings' : 'les tables'} (8 au plus) ; à la séance suivante, le 1er monte et le dernier descend`, () => setupDialog(r, c)))) });
}

/** 2.3 : cartes des séances (liste commune à tous les outils). */
function sessionsNode(r, c, sessions = LD.sortedSessions(c.L).reverse(), add = null) {
  const today = todayISO();
  return sessionCards(sessions.map((s) => {
    const k = s.tables.filter((t) => t.units.length).length;
    const ranked = s.tables.filter((t) => t.units.length > 1 && (s.ranking[t.n] || []).length === t.units.length).length;
    const need = s.tables.filter((t) => t.units.length > 1).length;
    return { id: s.id, date: s.date, title: `${LD.FORMATS[s.format]?.label || ''} · ${k} ${c.K.ones}`, current: s.date === today, done: need ? ranked === need : undefined,
      lines: [LD.PLACES[s.place]?.split(' (')[0], need ? `classement ${ranked}/${need}` : null, s.inapte.length ? `${s.inapte.length} inapte(s)` : null],
      open: () => go(c.kind, { ...r, sid: s.id, tab: undefined }), remove: () => deleteSession(c, s) };
  }), { add, empty: 'Pas encore de séance : touchez « Nouvelle séance ».' });
}

function deleteSession(c, s) {
  const i = c.L.sessions.indexOf(s);
  c.L.sessions.splice(i, 1); render(); c.save();
  toast('Séance supprimée.', { action: 'Annuler', ms: 8000, onAction: () => { c.L.sessions.splice(i, 0, s); render(); c.save(); } });
}

// ---------- Création d'une séance ----------

function setupDialog(r, c) {
  const last = LD.lastSession(c.L);
  const P = presetOrDefault(c.kind); // préréglage de l'équipe EPS (1re séance)
  const mdOrder = lastMdOrder(c.act); // 3.2 : placer d'après la dernière montante-descendante
  const st = {
    date: todayISO(), format: last?.format && (c.K.duos || last.format === 'simple') ? last.format : c.K.duos && P.format ? P.format : 'simple',
    place: 'libre', duoMode: // 2.2 : placement libre présélectionné
    c.L.duos.length ? 'keep' : 'mixte',
    count: last ? last.tables.filter((t) => t.units.length).length : P.count || 0, absent: new Set(c.students.filter((x) => !practices(c.cls, x.id)).map((x) => x.id)), // 1.13 : Séance du jour
  };
  const body = h('div', { class: 'dlg-body ld-setup' });
  const seg = (k, opts, dis = () => false) => h('div', { class: 'seg wrap' }, opts.map(([v, l]) => h('button', { type: 'button', class: st[k] === v ? 'on' : '', disabled: dis(v), onClick: () => { st[k] = v; paint(); } }, l)));
  const paint = () => {
    const f = LD.FORMATS[st.format];
    const comparable = last && last.unit === f.unit;
    if (st.place === 'resultats' && !comparable) st.place = 'niveau';
    const present = c.students.filter((s) => !st.absent.has(s.id));
    const units = f.unit === 'duo' ? Math.ceil(present.length / 2) : present.length;
    const auto = LD.tableSizes(units, { min: f.min, max: f.max }).length;
    const k = st.count || auto;
    const w = (txt) => (c.kind === 'rings' ? txt.replace(/Tables/g, 'Rings').replace(/tables/g, 'rings').replace(/table/g, 'ring') : txt);
    body.replaceChildren(...[
      h('label', { class: 'field' }, 'Date', h('input', { type: 'date', value: st.date, onChange: (e) => { st.date = e.target.value || todayISO(); } })),
      c.K.duos ? h('div', { class: 'field' }, 'Forme', seg('format', Object.entries(LD.FORMATS).map(([k2, x]) => [k2, x.label])), h('span', { class: 'muted small' }, f.hint)) : null,
      f.unit === 'duo' ? h('div', { class: 'field' }, 'Duos', h('div', { class: 'radios' }, Object.entries(LD.DUO_MODES).map(([k2, l]) => h('label', { class: 'radio' },
        h('input', { type: 'radio', name: 'duomode', checked: st.duoMode === k2, disabled: k2 === 'keep' && !c.L.duos.length, onChange: () => { st.duoMode = k2; paint(); } }), ' ', l)))) : null,
      h('div', { class: 'field' }, 'Placement', h('div', { class: 'radios' }, Object.entries(LD.PLACES).map(([k2, l]) => h('label', { class: 'radio' },
        h('input', { type: 'radio', name: 'place', checked: st.place === k2, disabled: (k2 === 'resultats' && !comparable) || (k2 === 'md' && !mdOrder), onChange: () => { st.place = k2; paint(); } }), ' ', w(l),
        k2 === 'resultats' && !comparable ? h('span', { class: 'muted small' }, last ? ' — pas de séance précédente de cette forme' : ' — pas encore de séance') : null,
        k2 === 'md' && !mdOrder ? h('span', { class: 'muted small' }, ' — pas encore de montante-descendante dans cette activité') : null)))),
      h('div', { class: 'field' }, `Nombre de ${c.K.ones}`, h('div', { class: 'row' },
        stepper(`Nombre de ${c.K.ones}`, k, (v) => { st.count = v; paint(); }, { min: 1, max: LD.MAX_TABLES }),
        st.count ? btn('Auto', { cls: 'small soft', onClick: () => { st.count = 0; paint(); } }) : h('span', { class: 'muted small' }, `proposé : ${auto}`),
        h('span', { class: 'muted small' }, `${present.length} élèves présents · ${units ? Math.round(units / k * 10) / 10 : 0} ${f.unit === 'duo' ? 'duos' : 'joueurs'} par ${c.K.one.toLowerCase()}`))),
      h('details', { class: 'ld-abs' }, h('summary', null, `Absents à cette séance (${st.absent.size})`),
        h('div', { class: 'chips' }, c.students.map((s) => h('button', { type: 'button', class: `chipbtn ${st.absent.has(s.id) ? 'on' : ''}`, onClick: () => { st.absent.has(s.id) ? st.absent.delete(s.id) : st.absent.add(s.id); paint(); } }, studentLabel(s))))),
    ].filter(Boolean)); // (un « null » passé tel quel s'afficherait en texte)
    if (st._open) body.querySelector('details').open = true;
    body.querySelector('details').addEventListener('toggle', (e) => { st._open = e.target.open; });
  };
  paint();
  openDialog({ title: `Nouvelle séance · ${c.K.label}`, body, actions: [{ label: 'Annuler' }, { label: 'Créer la séance', primary: true, onClick: () => {
    const f = LD.FORMATS[st.format];
    const present = c.students.filter((s) => !st.absent.has(s.id)).map((s) => s.id);
    const s = LD.newSession(c.L, { date: st.date, format: st.format, place: st.place, order: mdOrder, count: st.count || 0, duoMode: f.unit === 'duo' ? st.duoMode : null, students: present });
    s.inapte = [...st.absent];
    c.save(); V.rank = false;
    go(c.kind, { ...r, sid: s.id });
    if (f.unit === 'duo' && st.duoMode === 'libre') setTimeout(() => duosDialog(c, s), 0); // duos libres : on les forme tout de suite
  } }] });
}

// ---------- Séance ----------

function sessionView(r, c, s) {
  const apply = (fn) => { fn(); render(); c.save(); };
  const prevMove = new Map(); // ↑ ↓ annoncés pour la séance suivante
  const full = s.tables.filter((x) => x.units.length);
  for (const t of full) { const { first, last } = LD.movers(s, t); if (first && t !== full[0]) prevMove.set(first, 'up'); if (last && t !== full.at(-1)) prevMove.set(last, 'down'); }
  const plan = c.kind === 'tables' && (c.L.view || 'plan') === 'plan';
  const chip = (u, t) => {
    const ms = LD.membersOf(c.L, u);
    const r2 = t ? (s.ranking[t.n] || []) : [];
    const rank = t ? r2.indexOf(u) + 1 : 0;
    const kids = [];
    ms.forEach((sid, i) => { if (i) kids.push(h('span', { class: 'plus' }, '+')); kids.push(h('span', { class: `ldn ${s.inapte.includes(sid) ? 'out' : ''}` }, c.name(sid), c.forbidden(sid) ? h('i', { class: 'nomat', title: 'Matériel interdit' }) : null, c.whistle(sid))); });
    return h('div', { class: `ldchip ${rank ? 'ranked' : ''} ${V.rank && t ? 'rankable' : ''}`, 'data-u': u, 'data-t': t ? String(t.n) : '', role: 'button', tabindex: 0 },
      rank ? h('b', { class: 'rk' }, String(rank)) : null, ...(ms.length ? kids : ['Duo vide']),
      rank && prevMove.get(u) ? h('span', { class: `mv ${prevMove.get(u)}`, title: prevMove.get(u) === 'up' ? 'Montera à la séance suivante' : 'Descendra à la séance suivante' }, prevMove.get(u) === 'up' ? '↑' : '↓') : null);
  };
  const card = (t) => h('section', { class: `ldcard pastel ${V.rank ? 'ranking' : ''}`, style: { '--pc': TABLE_HUES[(t.n - 1) % TABLE_HUES.length] }, 'data-zone': String(t.n) },
    h('header', null, h('b', null, `${c.K.one} ${t.n}`), h('span', { class: 'muted small' }, String(t.units.length)),
      V.rank && (s.ranking[t.n] || []).length ? btn('Effacer', { cls: 'small soft', onClick: () => apply(() => { delete s.ranking[t.n]; }) }) : null),
    h('div', { class: 'ldunits' }, t.units.length ? t.units.map((u) => chip(u, t)) /* l'ordre ne bouge pas pendant le classement */ : h('span', { class: 'muted small' }, V.rank ? '' : 'Vide · glissez un élève ici')));
  const tables = s.tables;
  const pool = s.pool || [];
  const side = h('aside', { class: 'ldside' },
    pool.length || s.place === 'libre' ? h('div', { class: 'ldbox pool', 'data-zone': 'pool' }, h('b', null, `À placer (${pool.length})`), h('div', { class: 'ldunits' }, pool.map((u) => chip(u, null)))) : null,
    h('div', { class: 'ldbox inapte', 'data-zone': 'inapte' }, h('b', null, `Inapte / absent (${s.inapte.length})`),
      h('div', { class: 'ldunits' }, s.inapte.length ? s.inapte.map((sid) => h('div', { class: 'ldchip out', role: 'button', tabindex: 0, 'data-u': `x:${sid}` }, c.name(sid), c.forbidden(sid) ? h('i', { class: 'nomat', title: 'Matériel interdit' }) : null, c.whistle(sid))) : h('span', { class: 'muted small' }, 'Personne'))));
  // classement complet : toutes les tables d'au moins 2 sont rangées
  const ranked = full.filter((t) => t.units.length > 1);
  const allRanked = ranked.length && ranked.every((t) => (s.ranking[t.n] || []).length === t.units.length);
  const anyRanked = ranked.some((t) => (s.ranking[t.n] || []).length);
  const isLast = LD.lastSession(c.L)?.id === s.id;
  const menu = toolMenu({ items: [
    c.K.duos && s.unit === 'duo' ? { label: 'Duos…', onClick: () => duosDialog(c) } : null,
    { label: `Ajouter ${c.kind === 'rings' ? 'un ring' : 'une table'}`, disabled: tables.length >= LD.MAX_TABLES, onClick: () => apply(() => { s.tables.push({ n: (Math.max(0, ...s.tables.map((t) => t.n)) + 1), units: [] }); }) },
    { label: `Retirer les ${c.K.ones} vides`, onClick: () => apply(() => { s.tables = s.tables.filter((t) => t.units.length); s.tables.forEach((t, i) => { if (t.n !== i + 1) { if (s.ranking[t.n]) { s.ranking[i + 1] = s.ranking[t.n]; delete s.ranking[t.n]; } t.n = i + 1; } }); }) },
    c.kind === 'tables' ? { label: plan ? 'Affichage : grille' : 'Affichage : plan de salle', onClick: () => apply(() => { c.L.view = plan ? 'grid' : 'plan'; }) } : null,
    { label: 'Matériel interdit…', onClick: () => forbiddenDialog(c, apply) },
    { label: 'Date de la séance…', onClick: () => dateDialog(s, apply) }],
    danger: [{ label: 'Supprimer la séance', danger: true, onClick: () => { deleteSession(c, s); go(c.kind, { ...r, sid: undefined }); } }],
    settings: presetSettings(c.kind), help: c.kind });
  // plan de salle (tennis de table) : tables 1 à 3 à droite (de haut en bas), 4 à 8 à gauche (de bas en haut)
  const board = plan
    ? h('div', { class: 'ldplan scroll', 'data-keep': 'ldgrid' },
      h('div', { class: 'ldcol left' }, tables.filter((t) => t.n >= 4).sort((a, b) => b.n - a.n).map(card)),
      h('div', { class: 'ldcol right' }, tables.filter((t) => t.n < 4).sort((a, b) => a.n - b.n).map(card)))
    : h('div', { class: 'ldgrid scroll', 'data-keep': 'ldgrid' }, tables.map(card));
  // 2.7 : 🏠 Accueil (séances, Tableau général) · un onglet par séance ouverte
  if (r.tab === 'sessions' || r.tab === 'overview') return listView({ ...r, sid: undefined }, c); // anciens liens
  const root = toolScreen(r, { cls: `ladder ${plan ? 'plan' : ''}`, title: `${c.K.label} · ${fmtDate(s.date)}`, sub: `${c.act.name} · ${c.cls.name} · ${LD.FORMATS[s.format].label}`, menu, tabsNode: ldTabs(r, c, s),
    fallback: r.direct ? undefined : () => go(c.kind, { ...r, sid: undefined }),
    bar: [INST.pinButton(r, { type: c.kind, iid: s.id, label: `${c.K.label} · ${fmtDate(s.date)}`, params: { sid: s.id } }), null, // 2.6 : enregistrement automatique, plus de bouton « Enregistrer, finir plus tard »
      btn(V.rank ? 'Terminer' : 'Classement final', { icon: V.rank ? 'check' : 'trophy', cls: V.rank && !allRanked ? 'primary' : '', onClick: () => { V.rank = !V.rank; render(); } }),
      isLast && anyRanked ? btn('Séance suivante', { icon: 'next', cls: allRanked ? 'primary' : '', onClick: () => { V.rank = false; setupDialog({ ...r, sid: undefined }, c); } }) : null],
    tabs: [['plan', 'Séance'], ['correct', 'Correction']],
    body: r.tab === 'correct' ? h('div', { class: 'scroll grow listpad', 'data-keep': 'ld-corr' }, correctNode(c, s, apply)) : [V.rank ? h('div', { class: 'ldhint' }, `Touchez les joueurs de chaque ${c.K.one.toLowerCase()} dans l'ordre du classement final (1er, 2e…) ; le dernier se range tout seul. Rien ne bouge aujourd'hui : à la séance suivante, ↑ le 1er monte, ↓ le dernier descend.`) : null,
      h('div', { class: 'ldlayout', 'data-keep': 'ldlay' }, board, side)] });
  if (r.tab === 'correct') return root;
  attachDrag(root, (u, zone) => apply(() => {
    if (u.startsWith('x:')) { const sid = u.slice(2); if (zone !== 'inapte') { LD.setInapte(c.L, s, sid, false); if (zone !== 'pool') { const back = LD.unitOfStudent(c.L, s, sid); if (back) LD.moveUnit(s, back, Number(zone)); } } return; }
    if (zone === 'inapte') { for (const sid of LD.membersOf(c.L, u)) LD.setInapte(c.L, s, sid, true); return; }
    LD.moveUnit(s, u, zone === 'pool' ? 'pool' : Number(zone));
  }), (u, el) => {
    // 2.2 : toucher un élève ne fait rien (on le glisse) ; seul le classement final se fait au toucher
    const t = el.dataset.t ? Number(el.dataset.t) : null;
    if (V.rank && t && !u.startsWith('x:')) { apply(() => LD.rankTap(s, t, u)); return 'handled'; }
    return V.rank ? 'handled' : undefined; // 2.4 : hors classement, un appui sélectionne (sélection multiple)
  }, { chip: '.ldchip[data-u]', key: 'u', multi: true });
  return root;
}

/** 2.2 : matériel interdit jusqu'à la fin de la séquence (avant : menu au toucher d'un élève). */
function forbiddenDialog(c, apply) {
  const box = h('div', { class: 'chips' });
  const paint = () => box.replaceChildren(...c.students.map((x) => h('button', { type: 'button', class: `chipbtn ${c.forbidden(x.id) ? 'on' : ''}`, onClick: () => { apply(() => c.toggleForbidden(x.id)); paint(); } }, c.name(x.id))));
  paint();
  openDialog({ title: 'Matériel interdit (jusqu\'à la fin de la séquence)', body: box, actions: [{ label: 'Terminé', primary: true }] });
}

function dateDialog(s, apply) {
  let d = s.date;
  openDialog({ title: 'Date de la séance', body: h('label', { class: 'field' }, 'Date', h('input', { type: 'date', value: d, onChange: (e) => { d = e.target.value || d; } })),
    actions: [{ label: 'Annuler' }, { label: 'Enregistrer', primary: true, onClick: () => apply(() => { s.date = d; }) }] });
}

// ---------- Duos (gardés d'une séance à l'autre, modifiables) ----------

function duosDialog(c) {
  const dlg = openDialog({ title: 'Duos', body: h('div'), actions: [{ label: 'Terminé', primary: true, onClick: () => { render(); } }] });
  const save = () => { c.save(); paint(); };
  const sel = (d, k) => h('select', { 'aria-label': k === 'a' ? 'Joueur 1' : 'Joueur 2', onChange: (e) => {
    const sid = e.target.value || null;
    const other = c.L.duos.find((x) => x !== d && (x.a === sid || x.b === sid));
    if (other) { const kk = other.a === sid ? 'a' : 'b'; other[kk] = d[k]; if (!other.a) { other.a = other.b; other.b = null; } }
    d[k] = sid; if (!d.a) { d.a = d.b; d.b = null; }
    c.L.duos = c.L.duos.filter((x) => x.a);
    save();
  } }, h('option', { value: '' }, '—'), c.students.map((s) => h('option', { value: s.id, selected: d[k] === s.id }, studentLabel(s))));
  const paint = () => {
    const inDuo = new Set(c.L.duos.flatMap((d) => [d.a, d.b]));
    const loose = c.students.filter((s) => !inDuo.has(s.id));
    dlg.content.replaceChildren(
      h('p', { class: 'muted small', style: { margin: 0 } }, 'Les duos sont gardés d\'une séance à l\'autre. Choisir un élève déjà en duo échange les deux élèves.'),
      ...c.L.duos.map((d, i) => h('div', { class: 'listrow' }, h('b', { style: { width: '2.2em' } }, `${i + 1}.`), sel(d, 'a'), h('span', null, '+'), sel(d, 'b'),
        iconBtn('trash', 'Séparer ce duo', () => { c.L.duos = c.L.duos.filter((x) => x !== d); save(); }, 'sm'))),
      loose.length ? h('p', { class: 'small' }, h('b', null, 'Sans duo : '), loose.map((s) => studentLabel(s)).join(', ')) : '',
      btn('Nouveau duo', { icon: 'plus', cls: 'small soft', disabled: !loose.length, onClick: () => { c.L.duos.push({ id: uid(), a: loose[0].id, b: loose[1]?.id || null }); save(); } }));
  };
  paint();
}

// ---------- Tableau général ----------

export function overviewNode(c) {
  const { sessions, rows } = LD.overview(c.L, c.students.map((s) => s.id));
  if (!sessions.length) return h('p', { class: 'muted' }, 'Pas encore de séance.');
  const tierLabel = c.kind === 'tables' ? { haut: 'Tables hautes', milieu: 'Tables intermédiaires', bas: 'Tables basses' } : { haut: 'Rings hauts', milieu: 'Rings intermédiaires', bas: 'Rings bas' };
  return h('div', { style: { overflowX: 'auto' } }, h('table', { class: 'edit restab ldover' },
    h('thead', null, h('tr', null, h('th', null, 'Élève'), sessions.map((s) => h('th', null, h('div', { class: 'rh' }, fmtDate(s.date)), h('div', { class: 'rs' }, LD.FORMATS[s.format]?.label))), h('th', null, 'Niveau moyen'))),
    h('tbody', null, rows.sort((a, b) => (a.level ?? 2) - (b.level ?? 2)).map((r) => h('tr', null, h('td', null, c.name(r.sid), c.forbidden(r.sid) ? h('i', { class: 'nomat', title: 'Matériel interdit' }) : null),
      r.cells.map((x) => h('td', { class: x ? '' : 'none' }, !x ? '–' : x.inapte ? h('span', { class: 'muted small' }, 'inapte') : [h('b', { title: `${c.K.one} ${x.n}` }, `${c.K.abbr}${x.n}`), x.rank ? h('span', { class: 'muted small' }, ` · ${x.rank}/${x.of}`) : null])),
      h('td', null, r.level == null ? '–' : tierLabel[LD.tierOf(r.level)]))))));
}

/** Pour l'onglet « Résultats » de la classe : un tableau par outil utilisé dans l'activité. */
export function ladderResults(cls, act) {
  return Object.keys(LD.KINDS).filter((k) => act.ladders?.[k]?.sessions?.length).map((k) => {
    const c = ctxFor({ classId: cls.id, actId: act.id }, k);
    return h('div', { class: 'ldres' }, h('h3', null, `${act.name} · ${c.K.label}`), overviewNode(c));
  });
}

// ---------- Préréglages : nombre de tables / rings (0 = automatique), forme de la 1re séance ----------
for (const kind of Object.keys(LD.KINDS)) {
  const K = LD.KINDS[kind];
  registerPreset(kind, {
    def: () => ({ count: 0, format: 'simple' }),
    edit: (S, repaint) => [block('Séance', [
      optRow(`Nombre de ${K.ones}`, stepper(`Nombre de ${K.ones}`, S.count || 0, (v) => { S.count = v; repaint(); }, { min: 0, max: LD.MAX_TABLES, text: S.count ? String(S.count) : 'auto' }),
        h('span', { class: 'muted small' }, 'auto : selon le nombre d\'élèves présents')),
      K.duos ? optRow('Forme de la 1re séance', kSeg(Object.entries(LD.FORMATS).map(([k, x]) => [k, x.label]), S.format || 'simple', (k) => { S.format = k; repaint(); }, 'wrap')) : null,
      h('p', { class: 'muted small' }, 'Ensuite, chaque séance reprend la précédente (même nombre, même forme).'),
    ])],
    summary: (p) => `${p.count ? `${p.count} ${K.ones}` : `nombre de ${K.ones} automatique`}${K.duos ? ` · ${LD.FORMATS[p.format || 'simple']?.label}` : ''}`,
  });
}

// ---------- 3.2 · Correction : classement de chaque table et changement de table, en tableau ----------
function correctNode(c, s, apply) {
  const name = (u) => LD.membersOf(c.L, u).map(c.name).join(' + ') || 'Duo vide';
  const setRank = (t, u, k) => apply(() => {
    const cur = (s.ranking[t.n] || []).filter((x) => x !== u);
    if (k) cur.splice(Math.min(k - 1, cur.length), 0, u);
    if (cur.length) s.ranking[t.n] = cur; else delete s.ranking[t.n];
  });
  // Place : un numéro de table/ring, ou « à placer »
  const placeSel = (u, cur) => h('select', { 'aria-label': `${c.K.one} de ${name(u)}`, onChange: (e) => apply(() => LD.moveUnit(s, u, e.target.value === 'pool' ? 'pool' : Number(e.target.value))) },
    h('option', { value: 'pool', selected: cur == null }, 'À placer'),
    s.tables.map((x) => h('option', { value: x.n, selected: x.n === cur }, `${c.K.one} ${x.n}`)));
  const full = s.tables.filter((t) => t.units.length);
  const pool = s.pool || [];
  return h('div', null, h('p', { class: 'muted small' }, 'Choisissez le rang de chaque joueur (1 = premier) ou changez-le de place. À la séance suivante, le 1er monte et le dernier descend.'),
    h('div', { class: 'ldcorr' }, full.map((t) => { const rk = s.ranking[t.n] || [];
      return h('section', { class: 'panel' }, h('h3', null, `${c.K.one} ${t.n}`),
        h('table', { class: 'edit' }, h('thead', null, h('tr', null, ['Joueur', 'Rang', 'Place'].map((x) => h('th', null, x)))),
          h('tbody', null, t.units.map((u) => h('tr', null, h('td', { class: 'l' }, h('b', null, name(u))),
            h('td', null, h('select', { 'aria-label': `Rang de ${name(u)}`, onChange: (e) => setRank(t, u, Number(e.target.value)) }, h('option', { value: 0 }, '–'),
              t.units.map((_, i) => h('option', { value: i + 1, selected: rk.indexOf(u) === i }, String(i + 1))))),
            h('td', null, placeSel(u, t.n)))))));
    }),
    pool.length ? h('section', { class: 'panel' }, h('h3', null, `À placer (${pool.length})`),
      h('table', { class: 'edit' }, h('tbody', null, pool.map((u) => h('tr', null, h('td', { class: 'l' }, h('b', null, name(u))), h('td', null, placeSel(u, null))))))) : null));
}
