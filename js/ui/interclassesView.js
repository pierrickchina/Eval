// Outil Interclasses (outil libre) : liste des événements, création, classements (sponsors) et titres.
// 3.2 : un événement = un tournoi à deux poules (Frisbee / Disque, Filles / Garçons), joué dans l'écran du Tournoi
// (onglets Scores · Déroulé · Qui joue où · Classements · Titres · Correction, rien ne s'arrête quand on change d'onglet).
import { app, registerView, go, render } from '../app.js';
import { h, icon, openDialog, toast } from './dom.js';
import { todayISO, uid, collator } from '../util.js';
import { vestOf } from '../logic/teams.js';
import * as TN from '../logic/tournament.js';
import * as IC from '../logic/interclasses.js';
import { toolScreen, toolMenu, stepper, optRow, seg, block, sessionCards, newTile } from './kit.js';
import { registerPreset, presetOrDefault } from './presets.js';

const save = (rec) => app.repo.save('freetools', rec);
/** Événements (les anciens, à deux tournois, sont fusionnés en un tournoi à deux poules). */
export function icRecs() {
  const list = app.repo.list('freetools').filter((x) => x.type === 'interclasses');
  for (const x of list) if (IC.migrateRec(x)) save(x);
  return list.sort((a, b) => (b.ic.createdAt || 0) - (a.ic.createdAt || 0));
}
export function icRec(id) {
  const rec = app.repo.get('freetools', id);
  if (!rec || rec.deleted) return null;
  if (IC.migrateRec(rec)) save(rec);
  return rec;
}
const dot = (color) => h('i', { class: 'tdot', style: { background: vestOf(color).hex } });

registerView('interclasses', (r) => {
  const rec = r.icId ? icRec(r.icId) : null;
  // l'événement s'ouvre dans l'écran du Tournoi (onglets communs)
  if (rec) { queueMicrotask(() => go('tournoi', { scope: 'ic', icId: rec.id, tid: rec.t.id, from: r.from, ...(r.tab && r.tab !== 'play' ? { tab: r.tab } : {}) }, { replace: true })); return h('div'); }
  return listView(r);
});

/** 🏠 Accueil des interclasses (liste des événements). */
export const icHome = (r, on = false) => h('div', { class: 'insttabs', role: 'tablist' },
  h('button', { type: 'button', class: `insttab home ${on ? 'on' : ''}`, onClick: () => go('interclasses', { from: r.from }) }, icon('home', 16), 'Accueil'));

function listView(r) {
  const items = icRecs().map((x) => {
    const t = x.t;
    const played = t.matches.filter((m) => m.done).length, all = t.matches.length;
    return { id: x.id, date: x.ic.date, title: x.ic.name, done: played && played === all ? true : played ? false : undefined,
      lines: [`${IC.IC_SPORTS[x.ic.sport].label} ${x.ic.level}`, `${x.ic.classes.length} classes`, `${t.courts} terrain${t.courts > 1 ? 's' : ''}`, `${played}/${all} matchs`],
      extra: h('span', { class: 'icpair' }, t.pools.map((p) => h('span', { class: `icchip side-${p.id}` }, p.name))),
      open: () => go('interclasses', { icId: x.id, from: r.from }),
      menu: [{ label: 'Supprimer', danger: true, onClick: async () => { await app.repo.remove('freetools', x.id); render(); toast(`« ${x.ic.name} » supprimé.`, { action: 'Annuler', ms: 8000, onAction: async () => { await app.repo.restore('freetools', x.id); render(); } }); } }] };
  });
  return toolScreen(r, { title: 'Interclasses', sub: 'Tournois entre classes', menu: toolMenu({ help: 'interclasses' }), fallback: () => go('home'), tabsNode: icHome(r, true),
    body: h('div', { class: 'scroll grow listpad', 'data-keep': 'ics' }, sessionCards(items, { empty: 'Pas encore d’interclasse : touchez « Nouvel interclasse ».',
      add: newTile('Nouvel interclasse', 'Ultimate pour les 6e et les 4e, basket pour les 5e et les 3e : chaque classe a une équipe dans chaque poule', setupDialog) })) });
}

function setupDialog() {
  const P = presetOrDefault('interclasses');
  const st = { sport: 'ultimate', level: '4e', ...IC.IC_DEFAULTS, ...P, date: todayISO() };
  if (P.shared === false && P.courts == null) st.courts = 2;
  st.n = 5; // classes A à E par défaut ; « + » ajoute F, G…
  const letters = () => 'ABCDEFGHIJ'.split('').slice(0, st.n).map((x) => `${st.level.replace('e', '')}${x}`);
  st.classes = letters();
  const body = h('div', { class: 'dlg-body kvdlg' });
  const pick = (k, items, after) => seg(items, st[k], (v) => { st[k] = v; after?.(); paint(); }, 'wrap');
  const paint = () => {
    const S = IC.IC_SPORTS[st.sport];
    const pool = letters();
    body.replaceChildren(
      h('div', { class: 'field' }, 'Sport', pick('sport', Object.entries(IC.IC_SPORTS).map(([k, x]) => [k, x.label]), () => { st.level = IC.IC_SPORTS[st.sport].levels[0]; st.classes = letters(); })),
      h('div', { class: 'field' }, 'Niveau', pick('level', S.levels.map((l) => [l, l]), () => { st.classes = letters(); })),
      h('div', { class: 'field' }, `Classes (${st.classes.length}) : chacune a une équipe ${S.tourneys[0].toLowerCase()} et une équipe ${S.tourneys[1].toLowerCase()}`,
        h('div', { class: 'kvpick' }, pool.map((c) => h('button', { type: 'button', class: `kvchip ${st.classes.includes(c) ? 'on' : ''}`, onClick: () => { st.classes = st.classes.includes(c) ? st.classes.filter((x) => x !== c) : [...st.classes, c].sort(collator.compare); paint(); } }, c)),
          st.n < 10 ? h('button', { type: 'button', class: 'kvchip add', 'aria-label': 'Ajouter une classe', onClick: () => { st.n++; st.classes = [...st.classes, letters().at(-1)]; paint(); } }, '+') : null,
          st.n > 2 ? h('button', { type: 'button', class: 'kvchip add', 'aria-label': 'Retirer la dernière classe', onClick: () => { const last = letters().at(-1); st.n--; st.classes = st.classes.filter((x) => x !== last); paint(); } }, '−') : null)),
      ...icEdit(st, paint, false, st.classes.length),
      h('label', { class: 'field' }, 'Date', h('input', { type: 'date', value: st.date, onChange: (e) => { st.date = e.target.value || todayISO(); } })));
  };
  paint();
  openDialog({ title: 'Nouvel interclasse', body, wide: true, actions: [{ label: 'Annuler' }, { label: 'Créer', primary: true, onClick: async () => {
    if (st.classes.length < 2) return toast('Choisissez au moins deux classes.');
    const name = `Interclasse ${IC.IC_SPORTS[st.sport].label} ${st.level}`;
    const made = IC.newInterclasses({ name, date: st.date, sport: st.sport, level: st.level, classes: st.classes, sponsorPts: st.sponsor,
      settings: { halfMin: st.halfMin, board: st.board, pts: { w: st.w, d: st.d, l: st.l }, courts: st.courts, perTeam: st.perTeam, meet: st.meet, finals: st.finals, clock: st.clock, rest: st.rest, halves: 1 } });
    const rec = { id: uid(), type: 'interclasses', ...made };
    await app.repo.save('freetools', rec);
    go('interclasses', { icId: rec.id });
  } }] });
}

/** Réglages d'un interclasse (création et Réglages › Préréglages). n = nombre de classes (matchs par classe). */
export function icEdit(S, repaint, live = false, n = 5) {
  const set = (k) => (v) => { S[k] = v; repaint(); };
  const full = Math.max(1, (n - 1) * (S.meet || 1));
  return [block('Matchs', [
    optRow('Terrains', seg([[1, '1'], [2, '2'], [3, '3']], S.courts || 1, set('courts')), h('small', { class: 'muted' }, (S.courts || 1) % 2 ? 'les deux poules alternent' : 'les deux poules jouent en même temps')),
    optRow('Matchs par classe (dans chaque poule)', stepper('Matchs par classe', S.perTeam ?? full, (v) => { S.perTeam = v >= full ? null : v; repaint(); }, { min: 1, max: full, text: S.perTeam == null ? `tous (${full})` : String(S.perTeam) })),
    optRow('Contre la même classe', stepper('Rencontres contre la même classe', S.meet || 1, (v) => { S.meet = v; if (S.perTeam != null) S.perTeam = Math.min(S.perTeam, (n - 1) * v); repaint(); }, { min: 1, max: TN.MAX_MEET, text: `${S.meet || 1} fois max` })),
    optRow('Durée d\'un match', stepper('Durée', S.halfMin, set('halfMin'), { min: 2, max: 30, unit: ' min' })),
    optRow('Phase finale', seg([['none', 'Sans'], ['final', 'Finale'], ['both', '+ petite finale']], S.finals || 'none', set('finals'), 'wrap')),
    h('div', { class: 'field' }, 'Saisie des scores', seg([['suivi', 'Sans table de marque (résultats seulement)'], ['table', 'Table de marque sur la tablette']], S.board, set('board'), 'wrap')),
  ].filter((x) => !live || x)), block('Plus de réglages', [
    optRow('Chrono', seg([['common', 'Commun à tous les terrains'], ['court', 'Un par terrain']], S.clock || 'common', set('clock'), 'wrap')),
    optRow('Enchaîner deux matchs', seg([['avoid', 'Éviter'], ['ok', 'Autorisé']], S.rest || 'avoid', set('rest'))),
    optRow('Points : victoire', stepper('Victoire', S.w, set('w'), { min: 0, max: 10 })),
    optRow('Points : nul', stepper('Nul', S.d, set('d'), { min: 0, max: 10 })),
    optRow('Points : défaite', stepper('Défaite', S.l, set('l'), { min: 0, max: 10 })),
    optRow('Bonus sponsor', stepper('Bonus sponsor', S.sponsor, set('sponsor'), { min: 0, max: 10, unit: ' pt' })),
  ], { more: true })];
}
registerPreset('interclasses', { def: () => ({ ...IC.IC_DEFAULTS }), edit: (S, repaint) => icEdit(S, repaint),
  summary: (p) => `${p.halfMin} min · ${p.courts || (p.shared === false ? 2 : 1)} terrain(s) · ${p.board === 'table' ? 'table de marque' : 'sans table de marque'} · V ${p.w} / N ${p.d} / D ${p.l} · sponsor +${p.sponsor}` });

// ---------- Onglets Classements et Titres (dans l'écran du Tournoi) ----------

const medal = (rank) => h('span', { class: `icrank r${rank}` }, String(rank));
/** Classement de chaque poule (avec le bouton sponsor) et classement des classes. */
export function icRankNode(rec, apply) {
  const t = rec.t;
  const fs = TN.finalStandings(t);
  const pCard = (p) => {
    const rows = fs.filter((x) => x.pool === p.id);
    const nDone = t.matches.filter((m) => m.pool === p.id && m.done).length, nAll = t.matches.filter((m) => m.pool === p.id).length;
    return h('section', { class: `ictour side-${p.id}` },
      h('header', null, h('h3', null, p.name), h('span', null, `${nDone}/${nAll} matchs · ${TN.matchMinutes(t)} min`)),
      h('div', { class: 'icrows' }, rows.map((x) => { const tm = t.teams.find((y) => y.id === x.id); const on = !!t.bonus?.[tm.id];
        return h('div', { class: `icrow ${x.played && x.rank === 1 ? 'lead' : ''}` }, medal(x.rank), h('span', { class: 'icname' }, dot(tm.color), tm.name),
          h('span', { class: 'icmeta' }, `${x.played} j.${(({ pct }) => (pct == null ? '' : ` · passes ${pct} %`))(TN.teamPasses(t, x.id))}`), h('b', { class: 'icpts' }, `${x.pts}`),
          h('button', { type: 'button', class: `icsponsor ${on ? 'on' : ''}`, 'aria-pressed': String(on), title: 'Bonus sponsor', onClick: () => apply(() => IC.setSponsor(rec, tm.id, !on)) }, on ? `✓ +${rec.ic.sponsorPts}` : `Sponsor +${rec.ic.sponsorPts}`)); })));
  };
  const ranking = IC.classRanking(rec);
  const classCard = h('section', { class: 'ictour icall' },
    h('header', null, h('h3', null, 'Classement des classes'), h('span', null, 'les deux équipes de la classe, sponsor compris')),
    h('div', { class: 'icrows' }, ranking.map((c) => h('div', { class: `icrow ${c.rank === 1 && c.pts ? 'lead' : ''}` }, medal(c.rank), h('span', { class: 'icname' }, dot(c.color), c.name),
      ...t.pools.map((p) => h('span', { class: `icpart side-${p.id}`, title: p.name }, String(IC.classPts(rec, p.id, c.id)))), h('b', { class: 'icpts' }, `${c.pts} pts`)))));
  return h('div', { class: 'icgrid', 'data-keep': 'ic' }, t.pools.map(pCard), classCard);
}
/** Titres de l'événement : meilleure équipe de chaque poule, coach, fair-play, MVP (prénom + initiale). */
export function icTitlesNode(rec, apply) {
  const t = rec.t;
  const titles = IC.titlesFor(rec.ic.sport, rec.ic.level);
  const coach = IC.coachClass(rec);
  const fs = TN.finalStandings(t);
  return h('div', { class: 'scroll grow listpad', 'data-keep': 'ic-t' },
    h('div', { class: 'panel ictitles' }, h('h3', null, 'Titres à gagner'),
      ...t.pools.map((p) => { const w = IC.winnerOf(rec, p.id); const lead = fs.find((x) => x.pool === p.id && x.rank === 1); const tm = (id) => t.teams.find((x) => x.id === id)?.name;
        return h('div', { class: 'listrow' }, h('span', { class: `icchip side-${p.id}` }, p.name), h('b', { class: 'grow' }, titles.best), h('span', null, w ? w.name : lead?.played ? `en tête : ${tm(lead.id)}` : '…')); }),
      h('div', { class: 'listrow' }, h('b', { class: 'grow' }, titles.coach), h('span', null, coach ? `${coach.name} (gagne les deux poules)` : 'si une classe gagne les deux poules')),
      h('div', { class: 'listrow' }, h('b', { class: 'grow' }, titles.fair), h('select', { onChange: (e) => apply(() => { rec.ic.titles.fair = e.target.value || null; }) }, h('option', { value: '' }, 'À désigner'), rec.ic.classes.map((c) => h('option', { value: c.id, selected: rec.ic.titles.fair === c.id }, c.name)))),
      h('div', { class: 'listrow' }, h('b', { class: 'grow' }, `${titles.mvp} (joueuse)`), h('input', { type: 'text', value: rec.ic.titles.mvpF, placeholder: 'Prénom + initiale', onChange: (e) => apply(() => { rec.ic.titles.mvpF = e.target.value.trim(); }) })),
      h('div', { class: 'listrow' }, h('b', { class: 'grow' }, `${titles.mvp} (joueur)`), h('input', { type: 'text', value: rec.ic.titles.mvpG, placeholder: 'Prénom + initiale', onChange: (e) => apply(() => { rec.ic.titles.mvpG = e.target.value.trim(); }) }))));
}
