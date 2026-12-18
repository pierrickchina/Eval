// 2.1 — Association sportive : onglets de la classe AS (Appel, Inscrits, Compétitions) et logo.
import { app, go, render } from '../app.js';
import { h, btn, icon, iconBtn, openDialog, popMenu, toast, confirmDialog, pickFile } from './dom.js';
import { collator, fmtDate, todayISO, uid } from '../util.js';
import { studentLabel, GENDERS } from '../data/schema.js';
import { seg, checkRow, sessionCards, newTile } from './kit.js';
import { readXlsx } from '../import/xlsx.js';
import { parseCSV, decodeText } from '../import/csv.js';
import * as AS from '../logic/as.js';
import { buzz } from './foundations.js';

const save = (cls) => app.repo.save('classes', cls);
const V = { sort: 'first', filter: 'Tous', showOthers: false, appelId: null };

export { asLogo } from './classIcon.js'; // 2.3 : le logo vit avec les icônes de classe

const active = (cls) => cls.students.filter((s) => s.active !== false);
const catBadge = (s) => { const c = AS.catCode(s); return c ? h('span', { class: `ascat c-${(AS.catOf(s) || '').toLowerCase()}` }, c) : null; };
const imgBadge = (s) => (s.image === false ? h('span', { class: 'asnoimg', title: 'Pas de droit à l\'image' }, icon('nocamera', 14), 'pas de photo') : null);

// =====================================================================
// Appel
// =====================================================================
export function asAppelTab(cls) {
  const list = AS.appelsOf(cls);
  const today = todayISO();
  const todays = list.filter((a) => a.date === today);
  let a = list.find((x) => x.id === V.appelId) || todays.at(-1) || null;
  const pick = (x) => { V.appelId = x.id; V.showOthers = false; if (x.date === today) { AS.applyAppel(cls, x); save(cls); } render(); };
  const create = () => {
    const st = { sport: 'Tous', cat: 'all' };
    const box = h('div');
    const paint = () => box.replaceChildren(
      h('div', { class: 'field' }, 'Sport du jour', h('div', { class: 'seg wrap' }, ['Tous', 'Sport collectif', ...AS.AS_SPORTS].map((x) => h('button', { type: 'button', class: st.sport === x ? 'on' : '', onClick: () => { st.sport = x; paint(); } }, x)))),
      h('div', { class: 'field' }, 'Catégorie', seg([['all', 'Tous'], ['B', 'Benjamins'], ['M', 'Minimes']], st.cat, (k) => { st.cat = k; paint(); })),
      h('p', { class: 'muted small' }, `${active(cls).filter((s) => AS.expected(s, st)).length} élèves attendus. Les autres sont masqués (absents) ; une flèche les fait apparaître.`));
    paint();
    openDialog({ title: `Appel du ${fmtDate(today)}${todays.length ? ` · séance ${todays.length + 1}` : ''}`, wide: true, body: box, actions: [{ label: 'Annuler' }, { label: 'Commencer l\'appel', primary: true, onClick: () => { const x = AS.newAppel(cls, st); pick(x); } }] });
  };
  const head = h('div', { class: 'row wrap asappelbar' },
    btn(todays.length ? 'Nouvel appel aujourd\'hui (2e séance)' : 'Appel d\'aujourd\'hui', { icon: 'plus', cls: todays.length ? '' : 'primary', onClick: create }),
    list.length ? h('select', { 'aria-label': 'Appels précédents', onChange: (e) => pick(list.find((x) => x.id === e.target.value)) },
      [...list].sort((x, y) => (x.date < y.date ? 1 : x.date > y.date ? -1 : y.slot - x.slot)).map((x) => h('option', { value: x.id, selected: x === a }, `${fmtDate(x.date)}${x.slot > 1 ? ` (séance ${x.slot})` : ''} · ${x.sport}${x.cat !== 'all' ? ` · ${AS.CATS[x.cat]}` : ''} · ${x.present.length} présents`))) : null);
  if (!a) return h('div', { class: 'scroll grow listpad' }, head, h('div', { class: 'empty' }, h('h2', null, 'Pas encore d\'appel aujourd\'hui'), h('p', null, 'Choisissez le sport du jour et la catégorie : seuls les élèves concernés s\'affichent. L\'appel devient la liste des élèves de la séance (Équipes, Tournoi, Tables…).')));
  const toggle = (s) => { const i = a.present.indexOf(s.id); if (i >= 0) a.present.splice(i, 1); else a.present.push(s.id); if (a.date === today) AS.applyAppel(cls, a); buzz('tap'); save(cls); render(); };
  const studs = active(cls).sort((x, y) => collator.compare(studentLabel(x), studentLabel(y)));
  const exp = studs.filter((s) => AS.expected(s, a) || a.present.includes(s.id));
  const others = studs.filter((s) => !exp.includes(s));
  const tile = (s) => { const on = a.present.includes(s.id); return h('button', { type: 'button', class: `tdst ${on ? 'present' : 'absent'}`, onClick: () => toggle(s) },
    h('b', null, studentLabel(s), catBadge(s)), h('span', null, on ? 'Présent' : 'Absent', h('small', { class: 'muted' }, ` · ${AS.sportsOf(s).at(-1) || ''}${s.classe ? ` · ${s.classe}` : ''}`))); };
  return h('div', { class: 'scroll grow listpad asappel', 'data-keep': 'as-appel' }, head,
    h('div', { class: 'row wrap' }, h('b', null, `${fmtDate(a.date)}${a.slot > 1 ? ` · séance ${a.slot}` : ''} · ${a.sport}${a.cat !== 'all' ? ` · ${AS.CATS[a.cat]}` : ''}`),
      h('span', { class: 'tdc present' }, h('b', null, String(a.present.length)), ' présents'),
      a.date !== today ? h('span', { class: 'muted small' }, 'Appel d\'un autre jour (consultation et correction)') : h('span', { class: 'muted small' }, 'Toucher un prénom : présent ↔ absent')),
    h('div', { class: 'tdgrid' }, exp.map(tile)),
    others.length ? h('button', { type: 'button', class: 'tdfold asothers', 'aria-expanded': String(V.showOthers), onClick: () => { V.showOthers = !V.showOthers; render(); } },
      h('h3', null, `Autres inscrits (${others.length}) : autre sport ou autre catégorie`), icon(V.showOthers ? 'up' : 'down', 20)) : null,
    V.showOthers ? h('div', { class: 'tdgrid' }, others.map(tile)) : null,
    h('div', { class: 'row' }, h('span', { class: 'grow' }), btn('Supprimer cet appel', { icon: 'trash', cls: 'small soft', onClick: async () => {
      const i = list.indexOf(a); list.splice(i, 1); V.appelId = null; if (a.date === today) { cls.today = null; } await save(cls); render();
      toast('Appel supprimé.', { action: 'Annuler', ms: 8000, onAction: async () => { list.splice(i, 0, a); await save(cls); render(); } });
    } })));
}

// =====================================================================
// Inscrits
// =====================================================================
export function asListTab(cls) {
  const sorts = { first: (a, b) => collator.compare(studentLabel(a), studentLabel(b)),
    classe: (a, b) => collator.compare(a.classe || '', b.classe || '') || collator.compare(studentLabel(a), studentLabel(b)),
    sport: (a, b) => collator.compare(AS.sportsOf(a).join(), AS.sportsOf(b).join()) || collator.compare(studentLabel(a), studentLabel(b)),
    cat: (a, b) => collator.compare(AS.catCode(a), AS.catCode(b)) || collator.compare(studentLabel(a), studentLabel(b)) };
  const studs = active(cls).filter((s) => V.filter === 'Tous' || AS.doesSport(s, V.filter)).sort(sorts[V.sort] || sorts.first);
  const certs = (s) => {
    const C = s.certifs || {}; const out = [];
    for (const k of ['hand', 'futsal']) if (C.arbitre?.[k]) out.push(`JA ${k === 'hand' ? 'hand' : 'futsal'} · ${C.arbitre[k]}`);
    if (C.reporter) out.push(`Reporter · ${C.reporter}`);
    for (const [k, v] of Object.entries(C.coach || {})) if (v) out.push(`Coach ${k} · ${v}`);
    if (s.jo) out.push(`Jeune officiel n° ${s.jo}`); // 3.6.1 : d'après OPUS
    return out.map((x) => h('span', { class: 'ascert' }, x));
  };
  const row = (s) => { const p = AS.asPresence(cls, s.id);
    return h('div', { class: 'listrow asrow', role: 'button', tabindex: 0, onClick: () => studentDialog(cls, s) },
      h('div', { class: 'asname' }, h('b', null, studentLabel(s)), AS.isPlaceholder(s) ? h('span', { class: 'asfake', title: 'Ligne à vérifier : sans doute une ligne d’en-tête importée. Touchez-la pour la corriger ou la supprimer.' }, 'À vérifier') : h('span', { class: 'muted small' }, s.classe || '')),
      catBadge(s), h('span', { class: 'assport' }, AS.sportsOf(s).join(' · ') || h('i', { class: 'muted' }, '—')),
      h('span', { class: 'ascerts' }, certs(s), s.tests?.futsal != null ? h('span', { class: 'ascert t' }, `Test futsal ${s.tests.futsal}`) : null, s.tests?.hand != null ? h('span', { class: 'ascert t' }, `Test hand ${s.tests.hand}`) : null, s.cross ? h('span', { class: 'ascert t' }, `Cross : ${s.cross}`) : null),
      h('span', { class: 'asmeta' }, s.licence ? h('span', { class: 'aslic', title: 'Numéro de licence UNSS' }, `Lic. ${s.licence}`) : null, imgBadge(s)), // toujours une case : la ligne ne se décale pas
      h('span', { class: 'aspres' }, p ? `${p.pct} %` : '–')); };
  return h('div', { class: 'scroll grow listpad', 'data-keep': 'as-list' },
    h('div', { class: 'row wrap', style: { marginBottom: '8px' } },
      seg([['first', 'Prénom'], ['classe', 'Classe'], ['sport', 'Activité'], ['cat', 'Catégorie']], V.sort, (k) => { V.sort = k; render(); }, 'sm'),
      h('select', { 'aria-label': 'Filtrer par activité', onChange: (e) => { V.filter = e.target.value; render(); } }, ['Tous', 'Sport collectif', ...AS.AS_SPORTS].map((x) => h('option', { value: x, selected: V.filter === x }, x))),
      h('span', { class: 'grow' }),
      btn('Importer les inscriptions', { icon: 'upload', onClick: () => importInscriptions(cls) }),
      btn('Ajouter un élève', { icon: 'plus', cls: 'primary', onClick: () => { const s = { id: uid(), first: 'Prénom', initial: '', active: true, classe: '', main: 'Sport collectif', sec: [] }; cls.students.push(s); save(cls); studentDialog(cls, s, true); } })),
    h('div', { class: 'muted small', style: { marginBottom: '6px' } }, `${studs.length} inscrit${studs.length > 1 ? 's' : ''} · présence = séances où l'élève était attendu`),
    studs.length ? h('div', { class: 'panel aslist' }, studs.map(row)) : h('div', { class: 'empty' }, h('h2', null, 'Pas encore d’inscrit'), h('p', null, 'Importez votre tableau d\'inscriptions (Sheets : Fichier › Télécharger › .xlsx).')));
}

function studentDialog(cls, s, isNew = false) {
  const S = JSON.parse(JSON.stringify(s));
  S.certifs ??= {}; S.certifs.arbitre ??= {}; S.certifs.coach ??= {}; S.tests ??= {}; S.sec ??= [];
  const box = h('div', { class: 'col' });
  const sel = (val, opts, set, empty = '—') => h('select', { onChange: (e) => set(e.target.value || null) }, h('option', { value: '' }, empty), opts.map((o) => h('option', { value: o, selected: val === o }, o)));
  const paint = () => box.replaceChildren(...[ // (2.7.2 : sans « null » affiché en bas)
    h('div', { class: 'row wrap' },
      h('label', { class: 'field', style: { flex: 1 } }, 'Prénom', h('input', { type: 'text', value: S.first, onChange: (e) => { S.first = e.target.value.trim() || S.first; } })),
      h('label', { class: 'field' }, 'Initiale du nom', h('input', { type: 'text', maxlength: 2, value: S.initial || '', style: { width: '80px' }, onChange: (e) => { S.initial = e.target.value.trim().slice(0, 1).toUpperCase(); } })),
      h('label', { class: 'field' }, 'Classe', h('input', { type: 'text', value: S.classe || '', placeholder: '4A', style: { width: '90px' }, onChange: (e) => { S.classe = e.target.value.trim(); paint(); } })),
      h('label', { class: 'field' }, 'N° de licence', h('input', { type: 'text', value: S.licence || '', inputmode: 'numeric', style: { width: '150px' }, onChange: (e) => { S.licence = e.target.value.trim() || undefined; } })),
      h('label', { class: 'field' }, 'N° jeune officiel', h('input', { type: 'text', value: S.jo || '', inputmode: 'numeric', style: { width: '130px' }, onChange: (e) => { S.jo = e.target.value.trim() || undefined; } }))),
    h('div', { class: 'row wrap' },
      h('div', { class: 'field' }, 'Genre', seg([['G', GENDERS.G?.label || 'Garçon'], ['F', GENDERS.F?.label || 'Fille'], ['A', GENDERS.A?.label || 'Autre']], S.gender, (k) => { S.gender = k; paint(); }, 'sm')),
      h('div', { class: 'field' }, `Catégorie (${AS.catCode({ ...S, cat: null }) || 'selon la classe'})`, seg([['', 'Selon la classe'], ['B', 'Benjamin'], ['M', 'Minime'], ['A', 'Adulte']], S.cat || '', (k) => { S.cat = k || undefined; paint(); }, 'sm'))),
    h('div', { class: 'row wrap' },
      h('label', { class: 'field' }, 'Activité principale', sel(S.main, AS.AS_MAIN, (v) => { S.main = v; AS.fixCollectif(S); paint(); })),
      h('div', { class: 'field' }, 'Autres activités', h('div', { class: 'row wrap' }, AS.AS_SPORTS.map((x) => { const on = S.sec.includes(x); return h('button', { type: 'button', class: `chipbtn ${on ? 'on' : ''}`, onClick: () => { S.sec = on ? S.sec.filter((y) => y !== x) : [...S.sec, x]; AS.fixCollectif(S); paint(); } }, x); })))),
    h('p', { class: 'muted small' }, 'Handball ou futsal : l\'activité principale est « Sport collectif ».'),
    checkRow('Droit à l\'image', S.image !== false, (v) => { S.image = v; }),
    h('h3', null, 'Certifications UNSS'),
    h('div', { class: 'row wrap' },
      h('label', { class: 'field' }, 'Jeune arbitre handball', sel(S.certifs.arbitre.hand, AS.ARB_LEVELS, (v) => { S.certifs.arbitre.hand = v; })),
      h('label', { class: 'field' }, 'Jeune arbitre futsal', sel(S.certifs.arbitre.futsal, AS.ARB_LEVELS, (v) => { S.certifs.arbitre.futsal = v; })),
      h('label', { class: 'field' }, 'Jeune reporter', sel(S.certifs.reporter, AS.REP_LEVELS, (v) => { S.certifs.reporter = v; }))),
    h('div', { class: 'row wrap' }, AS.AS_SPORTS.map((x) => h('label', { class: 'field' }, `Jeune coach ${x}`, sel(S.certifs.coach[x], AS.COACH_LEVELS, (v) => { S.certifs.coach[x] = v; })))),
    h('div', { class: 'row wrap' },
      h('label', { class: 'field' }, 'Test d\'arbitrage futsal', h('input', { type: 'text', value: S.tests.futsal ?? '', placeholder: '15/20', style: { width: '110px' }, onChange: (e) => { S.tests.futsal = e.target.value.trim() || undefined; } })),
      h('label', { class: 'field' }, 'Test d\'arbitrage hand', h('input', { type: 'text', value: S.tests.hand ?? '', placeholder: '15/20', style: { width: '110px' }, onChange: (e) => { S.tests.hand = e.target.value.trim() || undefined; } })),
      h('label', { class: 'field', style: { flex: 1 } }, 'Cross UNSS', h('input', { type: 'text', value: S.cross || '', placeholder: 'participation, place, temps…', onChange: (e) => { S.cross = e.target.value.trim(); } }))),
    S.diplomes ? h('p', { class: 'muted small' }, `Tableau d'inscription : ${S.diplomes}`) : null].filter(Boolean));
  paint();
  openDialog({ title: isNew ? 'Nouvel inscrit' : studentLabel(s), wide: true, body: box, actions: [
    { label: 'Retirer de l\'AS', danger: true, onClick: async () => { s.active = false; await save(cls); render(); toast(`${studentLabel(s)} retiré(e) de l'AS.`, { action: 'Annuler', ms: 8000, onAction: async () => { s.active = true; await save(cls); render(); } }); } },
    { label: 'Annuler' }, { label: 'Enregistrer', primary: true, onClick: async () => { AS.fixCollectif(S); Object.assign(s, S); if (!S.cat) delete s.cat; if (!S.licence) delete s.licence; if (!S.jo) delete s.jo; await save(cls); render(); } }] });
}

async function importInscriptions(cls) {
  const file = await pickFile('.xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  if (!file) return;
  let sheets;
  try {
    const buf = await file.arrayBuffer();
    sheets = /\.xlsx$/i.test(file.name) ? await readXlsx(buf) : [{ name: file.name, rows: parseCSV(decodeText(buf)) }];
  } catch (e) { toast(`Fichier illisible : ${e.message || e}`); return; }
  let list = null, lastErr = null;
  for (const sh of sheets) { try { list = AS.parseInscriptions(sh.rows); break; } catch (e) { lastErr = e; } }
  if (!list) { toast(lastErr?.message || 'Aucun inscrit trouvé.'); return; }
  if (!(await confirmDialog(`${list.length} inscrits trouvés. Seuls le prénom, l'initiale du nom, la classe (ou le niveau), la catégorie, les activités, le droit à l'image, les diplômes et le numéro de licence sont gardés (ni téléphone, ni date de naissance, ni courriel, ni adresse, ni photo, ni santé). Fichier des licenciés d'OPUS accepté : il ajoute le numéro de licence et de jeune officiel, complète les cases vides, et ne touche ni au droit à l'image ni à ce qui vient du Google Sheet. Les inscrits déjà présents sont mis à jour.`, 'Importer'))) return;
  const { added, updated } = AS.mergeInscriptions(cls, list);
  await save(cls); render();
  toast(`Inscriptions : ${added} ajouté(s), ${updated} mis à jour.`);
}

// =====================================================================
// Équipes de compétition
// =====================================================================
// ---------- 2.3 · Compétitions : l'équipe en visuel en haut, les inscrits en dessous ----------
const TV = { open: [] }; // 2.9 : équipes ouvertes en onglets
const ROLE_SHORT = { cap: 'C', jo: 'JO', coach: 'JC' };
export function asTeamsTab(cls, r = {}) {
  const T = AS.teamsOf(cls);
  const nameOf = (sid) => { const s = cls.students.find((x) => x.id === sid); return s ? studentLabel(s) : '?'; };
  const apply = (fn) => { fn(); render(); return save(cls); }; // rendu immédiat : plusieurs touchers rapides comptent tous
  // 2.9 : système de cartes ; une équipe ouverte devient un onglet à côté de « Accueil »
  const goTeam = (id) => { const { name: _n, team: _t, ...p } = app.route; if (id) TV.open = [...TV.open.filter((x) => x !== id), id].slice(-4); go('classPage', id ? { ...p, tab: 'competitions', team: id } : { ...p, tab: 'competitions' }); };
  TV.open = TV.open.filter((id) => T.some((x) => x.id === id));
  const t = r.team ? T.find((x) => x.id === r.team) : null;
  if (t && !TV.open.includes(t.id)) TV.open.push(t.id);
  const tabsRow = h('div', { class: 'insttabs', role: 'tablist' },
    h('button', { type: 'button', class: `insttab home ${!t ? 'on' : ''}`, onClick: () => goTeam(null) }, icon('home', 16), 'Accueil'),
    TV.open.map((id) => T.find((x) => x.id === id)).filter(Boolean).map((x) => h('div', { class: `insttab ${t === x ? 'on' : ''}` },
      h('button', { type: 'button', class: 'insttabt', onClick: () => goTeam(x.id) }, AS.teamName(x)),
      h('button', { type: 'button', class: 'insttabx', 'aria-label': `Fermer ${AS.teamName(x)}`, onClick: () => { TV.open = TV.open.filter((y) => y !== x.id); if (t === x) goTeam(null); else render(); } }, icon('close', 16)))));
  const create = async () => { const n = AS.newTeam(); T.push(n); await save(cls); goTeam(n.id); }; // une équipe n'est créée que sur demande
  const removeTeam = (x) => { const i = T.indexOf(x); apply(() => { T.splice(i, 1); TV.open = TV.open.filter((y) => y !== x.id); });
    toast(`Équipe « ${AS.teamName(x)} » supprimée.`, { action: 'Annuler', ms: 8000, onAction: () => apply(() => { T.splice(Math.min(i, T.length), 0, x); }) }); };
  const duplicate = (x) => apply(() => { const c = { ...JSON.parse(JSON.stringify(x)), id: uid(), name: x.name ? `${x.name} (copie)` : '', createdAt: Date.now() }; T.push(c); });
  if (!t) {
    const sorted = [...T].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    return h('div', { class: 'scroll grow listpad astab', 'data-keep': 'as-teams' }, tabsRow,
      sessionCards(sorted.map((x) => ({ id: x.id, title: AS.teamName(x), date: x.date || null,
        lines: [`${x.members.length} élève${x.members.length > 1 ? 's' : ''}`, x.lieu || null], open: () => goTeam(x.id),
        menu: [{ label: 'Dupliquer l\'équipe', onClick: () => duplicate(x) }, { label: 'Supprimer l\'équipe', danger: true, onClick: () => removeTeam(x) }] })),
      { add: newTile('Nouvelle équipe', 'Sport, catégorie et genre : le nom se fait tout seul (ex. Handball minimes G)', create), empty: 'Pas encore d\'équipe de compétition.' }));
  }
  AS.teamDefaults(t);
  const pool = active(cls).filter((s) => !AS.isPlaceholder(s) && AS.doesSport(s, t.sport) && (t.cat === 'all' || !t.cat || AS.catOf(s) === t.cat) && !t.members.some((m) => m.sid === s.id))
    .sort((a, b) => collator.compare(studentLabel(a), studentLabel(b)));
  const memberCard = (m) => h('button', { type: 'button', class: 'astmember', onClick: (e) => popMenu(e.currentTarget, [
    ...Object.entries(AS.ROLES).map(([k, l]) => ({ label: `${m.roles.includes(k) ? '✓ ' : ''}${l}`, onClick: () => apply(() => { m.roles = m.roles.includes(k) ? m.roles.filter((x) => x !== k) : [...m.roles, k]; }) })),
    { label: 'Retirer de l\'équipe', danger: true, onClick: () => apply(() => { t.members = t.members.filter((x) => x !== m); }) }]) },
    h('b', null, nameOf(m.sid)), h('span', { class: 'astroles' }, m.roles.map((x) => h('i', { class: `asrole r-${x}` }, ROLE_SHORT[x]))));
  const auto = AS.autoTeamName(t);
  return h('div', { class: 'scroll grow listpad astab', 'data-keep': 'as-teams' }, tabsRow,
    h('section', { class: 'kblock asteam' },
      h('div', { class: 'row wrap asteamhead' },
        h('label', { class: 'field' }, 'Nom de l\'équipe', h('input', { type: 'text', value: AS.teamName(t) === auto ? '' : t.name, placeholder: auto, onChange: (e) => apply(() => { t.name = e.target.value.trim(); }) })),
        h('label', { class: 'field' }, 'Sport', h('select', { onChange: (e) => apply(() => { t.sport = e.target.value; }) }, ['Sport collectif', ...AS.AS_SPORTS].map((x) => h('option', { value: x, selected: t.sport === x }, x)))),
        h('div', { class: 'field' }, 'Catégorie', seg([['B', 'Benjamins'], ['M', 'Minimes'], ['all', 'Tous']], t.cat || 'all', (k) => apply(() => { t.cat = k; }), 'sm')),
        h('div', { class: 'field' }, 'Équipe', seg([['G', 'Garçons'], ['F', 'Filles'], ['X', 'Mixte']], t.genre, (k) => apply(() => { t.genre = k; }), 'sm')),
        h('span', { class: 'grow' }),
        btn('Mot aux familles', { icon: 'megaphone', cls: 'primary', onClick: () => wordDialog(cls, t, nameOf) }),
        iconBtn('more', 'Équipe', (e) => popMenu(e.currentTarget, [
          { label: 'Dupliquer l\'équipe', onClick: () => duplicate(t) },
          { label: 'Supprimer l\'équipe', danger: true, onClick: () => { removeTeam(t); goTeam(null); } }]))),
      h('div', { class: 'ktitle' }, `L'équipe · ${t.members.length} élève${t.members.length > 1 ? 's' : ''} — touchez un élève pour son rôle`),
      t.members.length ? h('div', { class: 'astmembers' }, t.members.map(memberCard)) : h('p', { class: 'muted' }, 'Touchez les inscrits ci-dessous pour les ajouter.')),
    h('div', { class: 'ktitle' }, `Inscrits · ${t.sport}${t.cat && t.cat !== 'all' ? ` · ${AS.CATS[t.cat]}` : ''}`),
    pool.length ? h('div', { class: 'aspool' }, pool.map((s) => h('button', { type: 'button', class: 'aspoolbtn', onClick: () => apply(() => { t.members.push({ sid: s.id, roles: [] }); }) }, icon('plus', 18), h('b', null, studentLabel(s)), catBadge(s))))
      : h('p', { class: 'muted small' }, 'Plus personne à ajouter pour ce sport et cette catégorie.'));
}

/** Mot aux familles : on demande les détails de la compétition à ce moment-là, puis on montre le texte à copier. */
function wordDialog(cls, t, nameOf) {
  const S = AS.teamDefaults(JSON.parse(JSON.stringify(t)));
  const box = h('div', { class: 'col' });
  const inp = (k, label, ph = '', type = 'text', w = null) => h('label', { class: 'field', style: w ? { width: w } : { flex: 1 } }, label, h('input', { type, value: S[k] || '', placeholder: ph, onChange: (e) => { S[k] = e.target.value; } }));
  const paint = () => box.replaceChildren(...[
    h('div', { class: 'row wrap' }, inp('date', 'Date du match', '', 'date', '170px'), inp('lieu', 'Lieu du match', 'Gymnase des Lilas')),
    h('div', { class: 'row wrap' }, inp('rdvLieu', 'Rendez-vous (lieu)', 'devant le collège'), inp('rdv', 'Heure', '12h15', 'text', '110px'), inp('retour', 'Retour prévu', 'entre 16h et 16h30')),
    h('div', { class: 'field' }, 'Repas', seg([['both', 'Pique-nique ou déjà déjeuné'], ['pn', 'Pique-nique'], ['done', 'Déjeuner avant'], ['none', 'Ne pas en parler']], S.repas, (k) => { S.repas = k; paint(); }, 'sm')),
    S.repas === 'both' || S.repas === 'pn' ? inp('repasLieu', 'Pique-nique mangé à l\'arrivée…', 'aux Lilas') : null,
    inp('materiel', 'Pensez à prévoir…')].filter(Boolean));
  paint();
  openDialog({ title: `Mot aux familles · ${AS.teamName(t)}`, wide: true, body: box, actions: [{ label: 'Annuler' },
    { label: 'Voir le mot', primary: true, onClick: async () => { Object.assign(t, S); await save(cls); render(); textDialog(t, nameOf); } }] });
}

function textDialog(t, nameOf = null) {
  const txt = AS.teamText(AS.teamDefaults({ ...t }), nameOf);
  const ta = h('textarea', { class: 'astext', rows: 15, value: txt });
  openDialog({ title: `Mot aux familles · ${AS.teamName(t)}`, wide: true, body: [h('p', { class: 'muted small' }, 'Modifiable avant de copier, puis à coller dans votre mail aux familles.'), ta],
    actions: [{ label: 'Fermer' }, { label: 'Copier le texte', primary: true, onClick: async () => {
      try { await navigator.clipboard.writeText(ta.value); toast('Texte copié : collez-le dans votre messagerie.'); } catch { ta.select(); document.execCommand?.('copy'); toast('Texte sélectionné : copiez-le.'); }
      return false;
    } }] });
}

/** Crée la classe AS (une seule) et l'ouvre. */
export async function openAS() {
  // 2.7.1 : appareil relié à Drive mais jamais synchronisé → on récupère d'abord l'AS existante (sinon une AS vide en double)
  if (app.sync?.connected && !app.repo.getMeta('lastSync') && navigator.onLine) { toast('Récupération de vos données Drive…'); await app.sync.syncNow(); }
  let cls = AS.mainAS(app.repo.list('classes'));
  if (!cls) { cls = AS.newASClass(); await app.repo.save('classes', cls); toast('Classe AS créée : Handball, Futsal, Tennis de table, Boxe, Yoga, Multi-sport.'); }
  go('classPage', { id: cls.id, tab: 'appel' });
}
