// Outil Interclasses (outil libre) : création de l'événement, pilotage (saisie des scores par le Tournoi), sponsors, titres,
// onglets Classements / Titres (1.12 : plus de mode projection, l'écran se projette tel quel). Classes A à E (+).
import { interclassesSheets, shareXlsx } from './exports.js';
import { app, registerView, go, render } from '../app.js';
import { h, btn, iconBtn, openDialog, popMenu, toast } from './dom.js';
import { fmtDate, todayISO, uid, collator } from '../util.js';
import { vestOf } from '../logic/teams.js';
import * as TN from '../logic/tournament.js';
import * as IC from '../logic/interclasses.js';
import { toolScreen, toolMenu, stepper, optRow, seg, checkRow, block } from './kit.js';
import { registerPreset, presetOrDefault } from './presets.js';

const recs = () => app.repo.list('freetools').filter((x) => x.type === 'interclasses').sort((a, b) => (b.ic.createdAt || 0) - (a.ic.createdAt || 0));
const save = (rec) => app.repo.save('freetools', rec);
const dot = (color) => h('i', { class: 'tdot', style: { background: vestOf(color).hex } });

registerView('interclasses', (r) => {
  const rec = r.icId ? app.repo.get('freetools', r.icId) : null;
  if (rec && !rec.deleted) return eventView(r, rec);
  return listView(r);
});

function listView(r) {
  const list = recs();
  const newBtn = () => btn('Nouvel interclasse', { icon: 'plus', cls: 'primary', onClick: setupDialog });
  return toolScreen(r, { title: 'Interclasses', sub: 'Tournois entre classes', bar: list.length ? newBtn() : null, menu: toolMenu({ help: 'interclasses' }), fallback: () => go('home'),
    body: list.length ? h('div', { class: 'scroll grow listpad', 'data-keep': 'ics' }, list.map((x) => {
      const more = iconBtn('more', 'Actions', (e) => { e.stopPropagation(); popMenu(more, [{ label: 'Supprimer', danger: true, onClick: async () => { await app.repo.remove('freetools', x.id); render(); toast(`« ${x.ic.name} » supprimé.`, { action: 'Annuler', ms: 9000, onAction: async () => { await app.repo.restore('freetools', x.id); render(); } }); } }]); }, 'sm');
      const played = x.ts.reduce((a, t) => a + t.matches.filter((m) => m.done).length, 0), all = x.ts.reduce((a, t) => a + t.matches.length, 0);
      return h('div', { class: 'evrow', role: 'button', tabindex: 0, onClick: () => go('interclasses', { icId: x.id }) },
        h('div', { class: 'grow' }, h('div', { class: 't' }, x.ic.name), h('div', { class: 'muted small' }, `${fmtDate(x.ic.date)} · ${IC.IC_SPORTS[x.ic.sport].label} ${x.ic.level} · ${x.ic.classes.length} classes · ${played}/${all} matchs`)),
        h('span', { class: 'icpair' }, x.ts.map((t) => h('span', { class: `icchip side-${t.side}` }, t.label))), more);
    }))
      : h('div', { class: 'empty' }, h('h2', null, 'Aucun interclasse'), h('p', null, 'Ultimate pour les 6e et les 4e, basket pour les 5e et les 3e : chaque classe est un club à deux équipes. Les scores se saisissent comme dans le Tournoi.'), newBtn()) });
}

function setupDialog() {
  const P = presetOrDefault('interclasses');
  const st = { sport: 'ultimate', level: '4e', classes: [], ...P, date: todayISO() };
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
      ...icEdit(st, paint),
      h('label', { class: 'field' }, 'Date', h('input', { type: 'date', value: st.date, onChange: (e) => { st.date = e.target.value || todayISO(); } })));
  };
  paint();
  openDialog({ title: 'Nouvel interclasse', body, wide: true, actions: [{ label: 'Annuler' }, { label: 'Créer', primary: true, onClick: async () => {
    if (st.classes.length < 2) return toast('Choisissez au moins deux classes.');
    const name = `Interclasse ${IC.IC_SPORTS[st.sport].label} ${st.level}`;
    const made = IC.newInterclasses({ name, date: st.date, sport: st.sport, level: st.level, classes: st.classes, shared: st.shared, sponsorPts: st.sponsor,
      settings: { halfMin: st.halfMin, board: st.board, pts: { w: st.w, d: st.d, l: st.l }, equalize: st.equalize, halves: 1, finals: 'none', change: { on: false, mode: 'mid', custom: '' } } });
    const rec = { id: uid(), type: 'interclasses', ...made };
    await app.repo.save('freetools', rec);
    go('interclasses', { icId: rec.id });
  } }] });
}

/** Réglages de jeu d'un interclasse (fenêtre de création et Réglages › Préréglages : même éditeur). */
function icEdit(S, repaint) {
  const set = (k) => (v) => { S[k] = v; repaint(); };
  return [block('Matchs', [
    h('div', { class: 'field' }, 'Terrain', seg([[true, '1 seul terrain : les tournois alternent'], [false, '1 terrain par tournoi']], S.shared, set('shared'), 'wrap')),
    S.shared ? checkRow('Égaliser le temps entre les deux tournois', !!S.equalize, (v) => { S.equalize = v; }) : null,
    h('div', { class: 'field' }, 'Saisie des scores', seg([['suivi', 'Sans table de marque (résultats seulement)'], ['table', 'Table de marque sur la tablette']], S.board, set('board'), 'wrap')),
    optRow('Durée d\'un match', stepper('Durée', S.halfMin, set('halfMin'), { min: 2, max: 30, unit: ' min' })),
  ]), block('Plus de réglages', [
    optRow('Points : victoire', stepper('Victoire', S.w, set('w'), { min: 0, max: 10 })),
    optRow('Points : nul', stepper('Nul', S.d, set('d'), { min: 0, max: 10 })),
    optRow('Points : défaite', stepper('Défaite', S.l, set('l'), { min: 0, max: 10 })),
    optRow('Bonus sponsor', stepper('Bonus sponsor', S.sponsor, set('sponsor'), { min: 0, max: 10, unit: ' pt' })),
  ], { more: true })];
}
registerPreset('interclasses', { def: () => ({ shared: true, equalize: true, halfMin: 6, board: 'suivi', w: 3, d: 2, l: 1, sponsor: 1 }), edit: icEdit,
  summary: (p) => `${p.halfMin} min · ${p.shared ? '1 terrain, en alternance' : '1 terrain par tournoi'} · ${p.board === 'table' ? 'table de marque' : 'sans table de marque'} · V ${p.w} / N ${p.d} / D ${p.l} · sponsor +${p.sponsor}` });

// ---------- Événement : classements de chaque tournoi (orange / violet), classement des classes, titres ----------

function eventView(r, rec) {
  const titles = IC.titlesFor(rec.ic.sport, rec.ic.level);
  const apply = (fn) => { fn(); render(); save(rec); };
  const medal = (rank) => h('span', { class: `icrank r${rank}` }, String(rank));
  const tCard = (t) => {
    const rows = TN.finalStandings(t);
    const nDone = t.matches.filter((m) => m.done).length;
    return h('section', { class: `ictour side-${t.side}` },
      h('header', null, h('h3', null, t.label), h('span', null, `${nDone}/${t.matches.length} matchs · ${TN.matchMinutes(t)} min`)),
      h('div', { class: 'icrows' }, rows.map((x) => { const tm = t.teams.find((y) => y.id === x.id); const on = !!t.bonus?.[tm.id];
        return h('div', { class: `icrow ${x.played && x.rank === 1 ? 'lead' : ''}` }, medal(x.rank), h('span', { class: 'icname' }, dot(tm.color), tm.name),
          h('span', { class: 'icmeta' }, `${x.played} j.`), h('b', { class: 'icpts' }, `${x.pts}`),
          h('button', { type: 'button', class: `icsponsor ${on ? 'on' : ''}`, 'aria-pressed': String(on), title: 'Bonus sponsor', onClick: () => apply(() => IC.setSponsor(rec, t, tm.id, !on)) }, on ? `✓ +${rec.ic.sponsorPts}` : `Sponsor +${rec.ic.sponsorPts}`)); })));
  };
  const ranking = IC.classRanking(rec);
  const ptsIn = (t, classId) => { const tm = t.teams.find((x) => x.classId === classId); const row = tm && TN.standings(t).find((x) => x.id === tm.id); return row ? row.pts : 0; };
  const classCard = h('section', { class: 'ictour icall' },
    h('header', null, h('h3', null, 'Classement des classes'), h('span', null, 'les deux équipes de la classe, sponsor compris')),
    h('div', { class: 'icrows' }, ranking.map((c) => h('div', { class: `icrow ${c.rank === 1 && c.pts ? 'lead' : ''}` }, medal(c.rank), h('span', { class: 'icname' }, dot(c.color), c.name),
      ...rec.ts.map((t) => h('span', { class: `icpart side-${t.side}`, title: t.label }, String(ptsIn(t, c.id)))), h('b', { class: 'icpts' }, `${c.pts} pts`)))));
  const coach = IC.coachClass(rec);
  const tab = r.tab === 'titles' ? 'titles' : 'rank';
  return toolScreen(r, { cls: 'interclasses', title: rec.ic.name, sub: `${fmtDate(rec.ic.date)} · ${rec.ic.classes.length} classes · ${rec.ts[0].shared ? '1 terrain, tournois en alternance' : '1 terrain par tournoi'}`,
    tabs: [['rank', 'Classements'], ['titles', 'Titres']], fallback: () => go('interclasses', {}),
    bar: btn('Matchs et scores', { icon: 'trophy', cls: 'primary', onClick: () => go('tournoi', { scope: 'ic', icId: rec.id, tid: rec.ts[0].id }) }),
    menu: toolMenu({ items: [{ label: 'Exporter (tableur)', onClick: () => shareXlsx(rec.ic.name, interclassesSheets(rec)) }], help: 'interclasses' }),
    body: tab === 'titles' ? h('div', { class: 'scroll grow listpad', 'data-keep': 'ic-t' },
      h('div', { class: 'panel ictitles' }, h('h3', null, 'Titres à gagner'),
        ...rec.ts.map((t) => { const w = IC.winnerOf(t); const lead = TN.finalStandings(t)[0]; const tm = (id) => t.teams.find((x) => x.id === id)?.name;
          return h('div', { class: 'listrow' }, h('span', { class: `icchip side-${t.side}` }, t.label), h('b', { class: 'grow' }, titles.best), h('span', null, w ? w.name : lead?.played ? `en tête : ${tm(lead.id)}` : '…')); }),
        h('div', { class: 'listrow' }, h('b', { class: 'grow' }, titles.coach), h('span', null, coach ? `${coach.name} (gagne les deux tournois)` : 'si une classe gagne les deux tournois')),
        h('div', { class: 'listrow' }, h('b', { class: 'grow' }, titles.fair), h('select', { onChange: (e) => apply(() => { rec.ic.titles.fair = e.target.value || null; }) }, h('option', { value: '' }, 'À désigner'), rec.ic.classes.map((c) => h('option', { value: c.id, selected: rec.ic.titles.fair === c.id }, c.name)))),
        h('div', { class: 'listrow' }, h('b', { class: 'grow' }, `${titles.mvp} (joueuse)`), h('input', { type: 'text', value: rec.ic.titles.mvpF, placeholder: 'Prénom + initiale', onChange: (e) => apply(() => { rec.ic.titles.mvpF = e.target.value.trim(); }) })),
        h('div', { class: 'listrow' }, h('b', { class: 'grow' }, `${titles.mvp} (joueur)`), h('input', { type: 'text', value: rec.ic.titles.mvpG, placeholder: 'Prénom + initiale', onChange: (e) => apply(() => { rec.ic.titles.mvpG = e.target.value.trim(); }) }))))
      : h('div', { class: 'icgrid', 'data-keep': 'ic' }, rec.ts.map(tCard), classCard) });
}
