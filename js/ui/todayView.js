// Onglet « Séance du jour » de la classe (1.13, refonte 2.1).
// En premier : la fiche séance du jour (seulement les cases remplies). Puis l'appel (présent → absent → inapte, d'un toucher),
// repliable. À côté : brouillon, tirage au sort, dernières équipes (repliables) et « Fin de séance ».
// Les caractéristiques de la classe (points d'appui, vigilances…) ne s'affichent jamais ici.
import { app, go, render } from '../app.js';
import { h, btn, icon, iconBtn, toast, openDialog, tintVars, popMenu } from './dom.js';
import { collator, fmtDate, todayISO } from '../util.js';
import { studentLabel, genderRank } from '../data/schema.js';
import { planBadges } from './badges.js';
import { activitiesOf, TOOLS, toolColor, toolLabel, toolFits, hasTool, touchTool } from '../logic/activities.js';
import * as INST from './instances.js';
import { teamsOnly, teamLabel, teamColorId, vestOf, duplicateSet, studentsOf, setStatus, generate } from '../logic/teams.js';
import { buzz } from './foundations.js';
import { seg, heartbeat, setText } from './kit.js';
import { miniChrono } from './chronoView.js';
import * as TD from '../logic/today.js';
import * as SQ from '../logic/sequence.js';
import { outGroups } from '../logic/kivaou.js';

const D = { last: null, shown: null, sort: 'name' };
// Panneaux repliables : le choix est gardé sur la tablette
const FOLD = { tools: 'eps-tools-fold', teams: 'eps-teams-fold', list: 'eps-list-fold', fiche: 'eps-fiche-fold', draft: 'eps-draft-fold' };
const folded = (k) => { try { return localStorage.getItem(FOLD[k]) === '1'; } catch { return false; } };
const setFolded = (k, v) => { try { localStorage.setItem(FOLD[k], v ? '1' : '0'); } catch { /* */ } };

/** Dernière composition d'équipes de la classe (toutes activités), avec son activité. */
export function latestTeams(cls) {
  let best = null;
  for (const a of activitiesOf(cls)) for (const s of a.equipes?.sets || []) if (!best || (s.createdAt || 0) > (best.set.createdAt || 0)) best = { act: a, set: s };
  return best;
}
const lastUse = (a) => Math.max(a.createdAt || 0, ...a.tools.map((t) => t.lastUsed || 0));

/** Activité du jour : celle choisie aujourd'hui, sinon la plus récente qui a une séquence, sinon la plus récente. */
export function activityOfDay(cls) {
  const acts = [...activitiesOf(cls)].sort((a, b) => lastUse(b) - lastUse(a));
  const t = TD.todayOf(cls);
  return acts.find((a) => a.id === t.actId) || acts.find((a) => SQ.sequenceOf(a)) || acts[0] || null;
}

/** Panneau repliable : titre (toucher = replier / déplier), boutons d'en-tête, contenu. */
function foldPanel(k, title, { cls = '', extra = null, body, mini = null }) {
  const f = folded(k);
  const toggle = () => { setFolded(k, !f); render(); };
  return h('section', { class: `panel tdpanel ${cls} ${f ? 'folded' : ''}` },
    h('div', { class: 'tdphead' },
      h('button', { type: 'button', class: 'tdfold', 'aria-expanded': String(!f), 'aria-label': f ? `Afficher : ${title}` : `Masquer : ${title}`, onClick: toggle }, h('h3', null, title), icon(f ? 'down' : 'up', 20)),
      f ? mini : extra),
    f ? null : body);
}

export function todayTab(cls) {
  const allPresent = () => { const T0 = TD.todayOf(cls); const snap = { ...T0.status }; T0.status = {}; app.repo.save('classes', cls); render();
    toast('Tout le monde est présent aujourd\'hui (les inaptitudes longues restent).', { action: 'Annuler', ms: 8000, onAction: () => { T0.status = snap; app.repo.save('classes', cls); render(); } }); };
  const byName = (a, b) => collator.compare(studentLabel(a), studentLabel(b));
  const withGender = cls.students.some((s) => s.gender);
  const students = cls.students.filter((s) => s.active !== false).sort(D.sort === 'gender' && withGender ? (a, b) => genderRank(a.gender) - genderRank(b.gender) || byName(a, b) : byName);
  const c = TD.countsToday(cls, students);
  const save = () => app.repo.save('classes', cls);
  const T = TD.todayOf(cls);
  const act = activityOfDay(cls);
  const seq = SQ.sequenceOf(act);
  const se = seq ? SQ.currentSeance(seq) : null;
  const prev = seq ? SQ.previousSeance(seq) : null;
  const reminder = SQ.reminderFor(cls, act?.id);

  // ---------- Fiche séance du jour (seulement ce qui est rempli) ----------
  const actPick = activitiesOf(cls).length > 1 ? h('select', { class: 'tdact', 'aria-label': 'Activité du jour', onChange: (e) => { T.actId = e.target.value; save(); render(); } },
    [...activitiesOf(cls)].sort((a, b) => lastUse(b) - lastUse(a)).map((a) => h('option', { value: a.id, selected: a.id === act?.id }, a.name))) : null;
  const openSeq = (sid) => go('sequence', { from: 'classPage', classId: cls.id, scope: 'act', actId: act.id, ...(sid ? { tab: 'seances', sid } : {}) });
  const line = (label, v) => (SQ.isFilled(v) ? h('div', { class: 'tdfl' }, h('b', null, label), h('span', null, v)) : null);
  const ficheBody = () => {
    const f = se?.fiche || SQ.emptyFiche();
    const rows = (f.deroule || []).filter((x) => SQ.isFilled([x]));
    const cols = [['temps', 'Temps'], ['quoi', 'Quoi'], ['orga', 'Organisation / matériel'], ['consignes', 'Consignes']].filter(([k]) => rows.some((x) => String(x[k] || '').trim()));
    const ajuster = prev?.fiche?.aAjuster;
    return h('div', { class: 'tdfiche' },
      ajuster ? h('div', { class: 'tdremind' }, icon('pin', 16), h('b', null, `À ajuster (S${prev.n}) : `), ajuster) : null,
      !ajuster && reminder ? h('div', { class: 'tdremind' }, icon('pin', 16), h('b', null, `Pour cette séance (${fmtDate(reminder.date)}) : `), reminder.next) : null,
      line('Objectif', se?.objectif), line('Situation clé', se?.situation), line('Rôle / outil nouveau', se?.role),
      line('But', f.but), line('Critère de réussite', f.critere),
      rows.length ? h('table', { class: 'tddrl' }, h('thead', null, h('tr', null, cols.map(([, l]) => h('th', null, l)))),
        h('tbody', null, rows.map((x) => h('tr', null, cols.map(([k]) => h('td', null, x[k] || '')))))) : null,
      !SQ.seanceHasContent(se) ? h('p', { class: 'muted small' }, se ? 'Cette séance n\'est pas encore préparée.' : seq ? 'Toutes les séances de la séquence sont terminées.' : 'Pas de séquence pour cette activité.') : null);
  };
  const ficheTitle = se ? `S${se.n} · ${act.name}` : act ? act.name : 'Séance';
  const fiche = act ? foldPanel('fiche', ficheTitle, { cls: 'tdfiche-p',
    extra: [actPick, seq ? btn(se ? 'Préparer' : 'Séquence', { icon: 'edit', cls: 'small', onClick: () => openSeq(se?.id) })
      : btn('Créer la séquence', { icon: 'plus', cls: 'small', onClick: () => openSeq() })],
    mini: actPick,
    body: ficheBody() }) : null;

  // ---------- Appel ----------
  const tapStudent = (s) => { TD.setToday(cls, s.id, TD.nextStatus(TD.statusToday(cls, s.id))); buzz('tap'); save(); render(); };
  const untilDialog = (s) => {
    const cur = TD.inapteUntil(cls, s.id) || '';
    const plus = (days) => { const d = new Date(); d.setDate(d.getDate() + days); return todayISO(d); };
    const inp = h('input', { type: 'date', value: cur || plus(7), min: todayISO() });
    const set = (v) => { TD.setInapteUntil(cls, s.id, v); save(); render(); };
    openDialog({ title: `${studentLabel(s)} · inapte jusqu'au…`, body: [
      h('div', { class: 'row wrap' }, [['1 semaine', 7], ['2 semaines', 14], ['1 mois', 30], ['3 mois', 91]].map(([l, d]) => btn(l, { cls: 'small', onClick: () => { inp.value = plus(d); } }))),
      h('label', { class: 'field' }, 'Date de fin (incluse)', inp),
      h('p', { class: 'muted small' }, 'L\'élève redevient présent tout seul le lendemain. Les outils de la classe en tiennent compte.')],
    actions: [cur ? { label: 'Lever l\'inaptitude', onClick: () => set(null) } : null, { label: 'Annuler' }, { label: 'Enregistrer', primary: true, onClick: () => set(inp.value || null) }].filter(Boolean) });
  };
  const tile = (s) => {
    const st = TD.statusToday(cls, s.id);
    const until = st === 'inapte' ? TD.inapteUntil(cls, s.id) : null;
    return h('div', { class: `tdst ${st}`, role: 'button', tabindex: 0, 'data-sid': s.id, onClick: () => tapStudent(s), onKeydown: (e) => { if (e.key === 'Enter') tapStudent(s); } },
      h('b', null, studentLabel(s), planBadges(s)),
      h('span', null, TD.TODAY_ST[st]),
      st === 'inapte' ? h('button', { type: 'button', class: 'tduntil', onClick: (e) => { e.stopPropagation(); untilDialog(s); } }, until ? `jusqu'au ${fmtDate(until).replace(/ \d{4}$/, '')}` : 'jusqu\'au…') : null);
  };
  const counts = h('div', { class: 'tdcounts' }, ['present', 'absent', 'inapte'].map((k) => h('span', { class: `tdc ${k}` }, h('b', null, String(c[k])), ` ${TD.TODAY_ST[k]}${c[k] > 1 ? 's' : ''}`)));
  // 3.0 · Deux temps : d'abord l'appel en grand ; une fois fait (ou replié sans être fait, pour préparer la séance),
  // il tient en une ligne et les outils de la séance passent en haut. Rien n'est gardé d'un jour à l'autre.
  // 3.1 : l'appel s'ouvre et se ferme librement (bouton en haut), qu'il soit validé ou non
  const rollOpen = T.rollOpen ?? (!T.rollDone && !T.rollFolded);
  const setRoll = (done, open) => { T.rollDone = done; T.rollOpen = open; T.rollFolded = !open; save(); render(); };
  const list = h('section', { class: 'panel tdpanel tdlist tdroll' },
    h('div', { class: 'tdphead' }, h('h3', { class: 'grow' }, 'Appel'), counts,
      btn('Fermer l\'appel', { icon: 'up', cls: 'small soft tdrollclose', onClick: () => setRoll(!!T.rollDone, false) }),
      withGender ? seg([['name', 'A → Z'], ['gender', 'Par genre']], D.sort, (k) => { D.sort = k; render(); }, 'sm') : null),
    h('div', { class: 'tdhint' }, 'Appel rapide pour les outils (le vrai appel reste dans Pronote). Toucher un prénom : présent → absent → inapte.'),
    h('div', { class: 'tdgrid' }, students.map(tile)),
    h('div', { class: 'tdrollfoot' },
      c.absent + c.inapte ? btn('Tout le monde présent', { cls: 'soft', onClick: () => allPresent() }) : null,
      h('span', { class: 'grow' }),
      btn('Appel fait', { icon: 'check', cls: 'primary tdcours', onClick: () => setRoll(true, false) })));
  const who = (st) => students.filter((s) => TD.statusToday(cls, s.id) === st).map(studentLabel).join(', ');
  const whoLine = [c.absent ? `Absent${c.absent > 1 ? 's' : ''} : ${who('absent')}` : null, c.inapte ? `Inapte${c.inapte > 1 ? 's' : ''} : ${who('inapte')}` : null].filter(Boolean).join('. ');
  const summary = h('section', { class: 'panel tdsum' },
    h('b', { class: 'tdsumbig' }, T.rollDone ? `${c.present} présent${c.present > 1 ? 's' : ''}` : 'Appel pas encore fait'),
    h('span', { class: 'tdsumwho' }, whoLine || (T.rollDone ? 'Tout le monde est là.' : `${students.length} élèves, tous comptés présents dans les outils.`)),
    btn(T.rollDone ? 'Modifier l\'appel' : 'Ouvrir l\'appel', { icon: T.rollDone ? 'edit' : 'down', onClick: () => setRoll(!!T.rollDone, true) }));


  // ---------- Tirage ----------
  const pick = () => { const s = TD.draw(cls, students, D.last); if (!s) return toast('Aucun élève présent.'); D.last = s.id; D.shown = s.id; buzz('change'); render(); };
  const shown = students.find((s) => s.id === D.shown);
  // 2.7.1 : tirage et chrono dans la barre du bas, à côté de « Fin de séance »
  const draw = h('div', { class: 'tdb-draw' }, iconBtn('shuffle', shown ? 'Tirer un autre élève' : 'Tirer un élève au sort', pick), // 2.9 : une petite icône
    shown ? h('b', { class: 'tdb-name' }, studentLabel(shown)) : null);

  // ---------- Dernières équipes (compactes) ----------
  const lt = latestTeams(cls);
  const openTeams = lt ? iconBtn('teams', 'Ouvrir les équipes', () => go('equipes', { from: 'classPage', classId: cls.id, scope: 'act', actId: lt.act.id, setId: lt.set.id, direct: 1 }), 'sm') : null;
  const teams = foldPanel('teams', 'Dernières équipes', { cls: 'tdteams',
    extra: openTeams, mini: openTeams,
    body: lt ? [h('div', { class: 'muted small' }, `${lt.act.name} · ${lt.set.name || 'Composition'}`),
      h('div', { class: 'tdtlist' }, teamsOnly(lt.set).map((t) => h('div', { class: 'tdteam', style: { '--v': vestOf(teamColorId(lt.set, t)).hex } },
        h('b', null, teamLabel(lt.set, t)), h('span', null, t.members.map((sid) => { const s = cls.students.find((x) => x.id === sid); return s ? (TD.practices(cls, sid) ? studentLabel(s) : `(${studentLabel(s)})`) : null; }).filter(Boolean).join(', '))))),
      btn('Refaire avec les présents', { icon: 'shuffle', cls: 'small soft', onClick: () => redoTeams(cls, lt) })]
      : h('p', { class: 'muted small' }, 'Aucune composition pour l\'instant (outil Équipes d\'une activité).') });

  // ---------- 2.2 : petit chrono / minuteur (les mêmes panneaux que l'outil Chronomètre) ----------
  const MC = miniChrono;
  const mp = MC.panel();
  const chronoRoute = { name: 'chrono', from: 'classPage', classId: cls.id };
  const mcApply = (fn) => { fn(); if (MC.running()) MC.float(chronoRoute, (rt) => rt.name === 'classPage' && rt.tab === 'today'); render(); };
  if (mp) heartbeat(() => { const el = document.querySelector('.tdmc b.mcd'); if (el) { setText(el, MC.text(mp)); el.parentElement.dataset.st = MC.state(mp); } }, 300);
  const runningMc = mp && (MC.state(mp) === 'run' || MC.state(mp) === 'warn');
  const mini = mp ? h('div', { class: 'tdmc tdb-chrono', 'data-st': MC.state(mp) },
    h('b', { class: 'mcd' }, MC.text(mp)),
    iconBtn(runningMc ? 'pause' : 'play', runningMc ? 'Pause' : 'Démarrer', () => mcApply(() => MC.toggle(mp)), 'sm'),
    mp.mode === 'timer' ? btn('+1 min', { cls: 'small', onClick: () => mcApply(() => MC.plus(mp, 60000)) }) : null,
    iconBtn('reset', 'Remettre à zéro', () => mcApply(() => MC.reset(mp)), 'sm'),
    iconBtn('expand', 'Afficher en grand', () => { if (MC.running()) MC.float(chronoRoute); go('chrono', { from: 'classPage', classId: cls.id }); }, 'sm'),
    iconBtn('trash', 'Retirer', () => mcApply(() => MC.remove(mp)), 'sm'))
    : h('div', { class: 'tdb-chrono' }, iconBtn('chrono', 'Chrono ou minuteur', (e) => popMenu(e.currentTarget, [ // 2.9 : une petite icône, le choix dans le menu
      { label: 'Chronomètre', onClick: () => mcApply(() => MC.add('chrono', 0)) },
      ...[1, 3, 5, 10].map((m) => ({ label: `Minuteur ${m} min`, onClick: () => mcApply(() => MC.add('timer', m * 60000)) }))])));

  // 2.3 · Outils de la séance : raccourcis vers les outils choisis pour aujourd'hui (ajoutés au carnet au besoin)
  T.tools ??= [];
  // 2.4 · AS : Équipes et Tournoi sont d'office dans la séance (l'appel fait la liste des présents)
  if (cls.as && act && !T.asTools) { T.asTools = true; for (const type of ['equipes', 'tournoi']) if (!T.tools.some((x) => x.type === type && x.actId === act.id)) T.tools.push({ type, actId: act.id }); }
  // 2.4 : + ce qui a été préparé pour la séance de la séquence (📌 « Ajouter à la séance… » dans un outil)
  const linked = INST.pinnedFor(cls, act).filter((x) => TOOLS[x.type] && activitiesOf(cls).some((a) => a.id === x.actId));
  const toolsPanel = foldPanel('tools', 'Outils de la séance', { cls: 'tdtools',
    mini: linked.length ? h('b', { class: 'mcmini' }, String(linked.length)) : null,
    body: h('div', { class: 'tdtoolgrid' },
      linked.map((x) => { const a = activitiesOf(cls).find((y) => y.id === x.actId);
        const openIt = () => openFromToday(cls, a, x);
        return h('button', { type: 'button', class: 'tdtool', style: tintVars(toolColor(x.type)), onClick: openIt },
          icon(TOOLS[x.type].icon, 22), h('span', { class: 'tdtoolt' }, h('b', null, x.label || toolLabel(x.type)),
            h('small', null, [x.label ? toolLabel(x.type) : null, toolStatus(cls, a, x.type), x.fromSeance ? `prévu S${x.fromSeance}` : null].filter(Boolean).join(' · ') || a.name))); }),
      act ? h('button', { type: 'button', class: 'tdtool add', onClick: () => addTodayTool(cls, act) }, icon('plus', 22), h('b', null, 'Outil')) : null) });
  const done = SQ.journalOf(cls).some((j) => j.date === todayISO() && j.actId === (act?.id || null));
  // 3.0 : appel en grand au début ; ensuite une ligne d'appel, puis outils de la séance et dernières équipes ; à côté, la fiche ;
  // en bas : Fin de séance (bouton principal une fois l'appel replié), tirage au sort, chrono
  return h('div', { class: 'today td2 grow' },
    h('div', { class: 'tdmain scroll', 'data-keep': 'td-main' }, rollOpen ? list : [summary, h('div', { class: 'tdcenter' }, toolsPanel, teams)]),
    h('aside', { class: 'tdside scroll', 'data-keep': 'td-side' }, fiche),
    h('div', { class: 'tdbar' },
      btn(done ? 'Séance terminée · modifier le bilan' : 'Fin de séance', { icon: 'check', cls: `${done || rollOpen ? '' : 'primary'} tdend`, onClick: () => endDialog(cls, act, students) }),
      draw, mini));
}

/** 3.0 · Notes de séance (l'ancien brouillon) : ouvertes depuis le menu ⋮ de l'onglet ; reprises dans le bilan de Fin de séance. */
export function draftDialog(cls) {
  const T = TD.todayOf(cls);
  T.draft ??= { now: '', next: '' };
  const v = { ...T.draft };
  const area = (k, label, ph) => h('label', { class: 'field' }, label, h('textarea', { rows: 4, placeholder: ph, value: v[k] || '', onInput: (e) => { v[k] = e.target.value; } }));
  openDialog({ title: 'Notes de séance', body: [area('now', 'Pendant la séance', 'Ce qui marche, ce qui change…'), area('next', 'Pour la prochaine fois', '…'),
    h('p', { class: 'muted small' }, 'Elles sont reprises dans le bilan de « Fin de séance ».')],
  actions: [{ label: 'Annuler' }, { label: 'Enregistrer', primary: true, onClick: async () => { T.draft = v; await app.repo.save('classes', cls); render(); } }] });
}

/** 2.9 : nouvelle composition pour aujourd'hui, même nombre d'équipes, avec les seuls élèves présents ; puis l'outil Équipes s'ouvre. */
async function redoTeams(cls, lt) {
  const c = duplicateSet(lt.set, { name: lt.set.name || 'Équipes', date: todayISO() });
  const studs = studentsOf(c, cls);
  for (const s of studs) { const st = TD.statusToday(cls, s.id); if (st !== 'present') setStatus(c, s.id, st === 'absent' ? 'absent' : 'dispense'); }
  generate(c, studs, { mode: 'random', teams: teamsOnly(c).length || 2 });
  lt.act.equipes.sets.push(c);
  touchTool(lt.act, 'equipes');
  await app.repo.save('classes', cls);
  go('equipes', { from: 'classPage', classId: cls.id, scope: 'act', actId: lt.act.id, setId: c.id, direct: 1 });
}

// ---------- 2.7.1 · Outils ouverts depuis la Séance du jour : onglets temporaires à côté de « Séance du jour » ----------
const tdKey = (x) => `${x.type}:${x.actId}:${JSON.stringify(x.params || {})}`;
const tdRoute = (cls, x) => [TOOLS[x.type].route, { from: 'classPage', classId: cls.id, scope: 'act', actId: x.actId,
  ...(x.params || { latest: 1 }), td: tdKey(x) }];
/** Ouvre un raccourci de la séance (la carte préparée si elle existe) dans un onglet temporaire. */
async function openFromToday(cls, act, x) {
  const T = TD.todayOf(cls);
  const it = { type: x.type, actId: act.id, params: x.params || null, label: x.label || toolLabel(x.type) };
  T.open = [...(T.open || []).filter((y) => tdKey(y) !== tdKey(it)), it].slice(-6); // 3.1 : jusqu'à 6 onglets
  if (!hasTool(act, x.type)) { const t0 = Date.now(); act.tools.push({ type: x.type, addedAt: t0, lastUsed: t0 }); }
  touchTool(act, x.type);
  await app.repo.save('classes', cls);
  go(...tdRoute(cls, it));
}
/** Onglets temporaires ouverts aujourd'hui ; cur = clé de l'onglet affiché. */
function tdOpenTabs(cls, cur) {
  const T = TD.todayOf(cls);
  return (T.open || []).filter((x) => TOOLS[x.type]).map((x) => h('div', { class: `insttab ${cur === tdKey(x) ? 'on' : ''}` },
    h('button', { type: 'button', class: 'insttabt', onClick: () => go(...tdRoute(cls, x)) }, x.label),
    h('button', { type: 'button', class: 'insttabx', 'aria-label': `Fermer ${x.label}`, onClick: async () => {
      T.open = T.open.filter((y) => tdKey(y) !== tdKey(x)); await app.repo.save('classes', cls);
      if (cur === tdKey(x)) go('classPage', { id: cls.id, tab: 'today' }); else render();
    } }, icon('close', 16))));
}
// 3.1 · Onglets selon le contexte : venu de la séance, une carte ouverte ou créée dans l'outil rejoint les onglets de la séance ;
// venu de l'outil, une carte d'un outil épinglé aujourd'hui y apparaît aussi. On la retrouve donc des deux côtés.
const CARD_KEYS = ['iid', 'sid', 'setId', 'tid'];
app.tdSync = (r) => {
  const type = Object.keys(TOOLS).find((k) => TOOLS[k].route === r.name);
  const cls = type && r.classId && r.actId ? app.repo.get('classes', r.classId) : null;
  if (!cls || cls.deleted) return;
  const key = CARD_KEYS.find((k) => r[k]);
  if (!key) return;
  const T = TD.todayOf(cls);
  if (!r.td && !(T.tools || []).some((x) => x.type === type && x.actId === r.actId)) return;
  const it = { type, actId: r.actId, params: { [key]: r[key] }, label: toolLabel(type) };
  const k = tdKey(it);
  if ((T.open || []).some((y) => tdKey(y) === k)) { if (r.td) r.td = k; return; }
  const list = (T.open || []).filter((y) => !(r.td && tdKey(y) === r.td && !y.params) && !(y.type === type && y.actId === r.actId && !y.params));
  T.open = [...list, it].slice(-6);
  if (r.td) r.td = k;
  app.repo.save('classes', cls);
};
/** Rangée d'un outil ouvert depuis la séance : 📅 Séance du jour, puis les onglets temporaires (remplace les onglets de l'outil). */
app.tdTabsNode = (r) => {
  const cls = app.repo.get('classes', r.classId);
  if (!cls) return null;
  return h('div', { class: 'insttabs tdtabs', role: 'tablist' },
    h('button', { type: 'button', class: 'insttab home', onClick: () => go('classPage', { id: cls.id, tab: 'today' }) }, icon('calendar', 16), 'Séance du jour'),
    tdOpenTabs(cls, r.td));
};
/** Sur la page de la classe : les onglets temporaires à côté des onglets de la classe. */
app.tdOpenTabsNode = (cls) => { const n = tdOpenTabs(cls, null); return n.length ? h('div', { class: 'insttabs tdtabs' }, n) : null; };

/** État court d'un outil pour son raccourci (Kivaou : groupes dehors ; Tables : séance du jour…). */
function toolStatus(cls, act, type) {
  const today = todayISO();
  if (type === 'kivaou') { const s = act.kivaou?.sessions?.find((x) => x.date === today); if (!s?.groups.length) return ''; const out = s.groups.filter((g) => g.start && !g.end).length; return out ? `${out} dehors` : `${s.groups.length} groupe(s)`; }
  if (type === 'tables' || type === 'rings') { const L = act.ladders?.[type]; const s = L?.sessions?.find((x) => x.date === today); return s ? `séance du jour · ${s.tables.filter((t) => t.units.length).length} ${type === 'rings' ? 'rings' : 'tables'}` : ''; }
  if (type === 'terrains') { const n = Object.keys(act.terrains?.place || {}).length; return act.terrains?.date === today && n ? `${n} élèves placés` : ''; }
  if (type === 'evaluation') { const n = app.repo.list('evaluations').filter((e) => e.classId === cls.id && e.activityId === act.id).length; return n ? `${n} évaluation${n > 1 ? 's' : ''}` : ''; }
  return '';
}

/** « + Outil » : d'abord les outils déjà dans le carnet de l'activité, puis (« Voir tous les outils ») ceux qui conviennent. */
function addTodayTool(cls, act, all = false) {
  const T = TD.todayOf(cls);
  const ok = (t) => TOOLS[t]?.available && !TOOLS[t].freeOnly && !['sequence', 'evaluation'].includes(t);
  const inCarnet = act.tools.map((t) => t.type).filter(ok);
  const fitting = Object.keys(TOOLS).filter((t) => ok(t) && !inCarnet.includes(t) && toolFits(t, act.name));
  const others = Object.keys(TOOLS).filter((t) => ok(t) && !inCarnet.includes(t) && !fitting.includes(t));
  const pick = async (type) => {
    dlg.close();
    if (!hasTool(act, type)) { const t0 = Date.now(); act.tools.push({ type, addedAt: t0, lastUsed: t0 }); }
    T.tools ??= [];
    if (!T.tools.some((x) => x.type === type && x.actId === act.id)) T.tools.push({ type, actId: act.id });
    await app.repo.save('classes', cls); render();
  };
  const tile = (type) => h('button', { type: 'button', class: 'addtile', style: tintVars(toolColor(type)), onClick: () => pick(type) }, icon(TOOLS[type].icon, 30), h('b', null, toolLabel(type)));
  const dlg = openDialog({ title: `Ajouter un outil à la séance · ${act.name}`, wide: true, body: [
    h('div', { class: 'ktitle' }, 'Dans le carnet de cette activité'),
    inCarnet.length ? h('div', { class: 'addgrid' }, inCarnet.map(tile)) : h('p', { class: 'muted small' }, 'Aucun outil pour l\'instant.'),
    all || !fitting.length ? [fitting.length ? [h('div', { class: 'ktitle' }, 'Autres outils pour cette activité (ajoutés aussi au carnet)'), h('div', { class: 'addgrid' }, fitting.map(tile))] : null,
      others.length ? [h('div', { class: 'ktitle' }, 'Tous les autres outils'), h('div', { class: 'addgrid' }, others.map(tile))] : null]
      : btn(`Voir tous les outils (${fitting.length + others.length})`, { icon: 'more', onClick: () => { dlg.close(); addTodayTool(cls, act, true); } })],
  actions: [{ label: 'Fermer' }] });
}

/** 3.0 · Outils de la classe utilisés aujourd'hui (toutes activités), pour la ligne du journal. */
function toolsUsedToday(cls) {
  const d = todayISO(), out = new Set();
  for (const a of activitiesOf(cls)) for (const t of a.tools) if (t.lastUsed && todayISO(new Date(t.lastUsed)) === d && TOOLS[t.type] && t.type !== 'sequence') out.add(toolLabel(t.type));
  return [...out];
}

/** Fin de séance : appel enregistré (taux de présence), brouillon rangé dans le bilan, « à ajuster » rappelé la prochaine fois. */
function endDialog(cls, act, students) {
  const T = TD.todayOf(cls);
  const c = TD.countsToday(cls, students);
  const seq = SQ.sequenceOf(act);
  const se = seq ? SQ.currentSeance(seq) : null;
  const prevJ = SQ.journalOf(cls).find((j) => j.date === todayISO() && j.actId === (act?.id || null));
  const v = { notes: T.draft?.now || prevJ?.notes || se?.fiche?.enAction || '', aReprendre: prevJ?.aReprendre || se?.fiche?.aReprendre || '', next: T.draft?.next || prevJ?.next || se?.fiche?.aAjuster || '' };
  const ta = (k, label, ph) => h('label', { class: 'field' }, label, h('textarea', { rows: 3, placeholder: ph, value: v[k], onInput: (e) => { v[k] = e.target.value; } }));
  const tools = toolsUsedToday(cls);
  // 3.1 · sécurité : des groupes Kivaou encore dehors aujourd'hui
  const out = activitiesOf(cls).flatMap((a) => (a.kivaou?.sessions || []).filter((s) => s.date === todayISO() || s.resumedOn === todayISO()).flatMap(outGroups)).length;
  openDialog({ title: `Fin de séance${se ? ` · S${se.n}` : ''}${act ? ` · ${act.name}` : ''}`, wide: true, body: [
    out ? h('p', { class: 'tdendwarn' }, icon('flag', 18), ` Kivaou : ${out} groupe${out > 1 ? 's ne sont pas rentrés' : ' n\'est pas rentré'}. Vérifiez que tout le monde est là.`) : null,
    h('p', { class: 'tdendsum' }, `Appel : ${c.present} présent${c.present > 1 ? 's' : ''} · ${c.absent} absent${c.absent > 1 ? 's' : ''} · ${c.inapte} inapte${c.inapte > 1 ? 's' : ''}`),
    tools.length ? h('p', { class: 'tdendsum' }, `Outils utilisés : ${tools.join(', ')}`) : null,
    ta('notes', 'En action / changé en cours de route', 'Ce qui s\'est passé, ce qui a changé…'),
    ta('aReprendre', 'À reprendre', 'Ce qui n\'est pas acquis…'),
    ta('next', 'À ajuster pour la prochaine séance', 'S\'affichera en haut de la prochaine Séance du jour'),
    h('p', { class: 'muted small' }, se ? `La séance S${se.n} sera marquée terminée : la Séance du jour affichera ensuite la S${se.n + 1}.` : 'Le bilan est gardé dans le journal de la classe.')],
  actions: [{ label: 'Annuler' }, { label: 'Terminer la séance', primary: true, onClick: async () => {
    const snap = JSON.stringify({ journal: cls.journal || [], seq: act?.sequence || null, draft: T.draft || null, open: T.open || [] });
    SQ.endSession(cls, { act, students, statusOf: (sid) => TD.statusToday(cls, sid), tools, ...v });
    await app.repo.save('classes', cls); buzz('end'); render();
    toast('Séance terminée : appel et bilan enregistrés.', { action: 'Annuler', ms: 8000, onAction: async () => {
      const o = JSON.parse(snap); cls.journal = o.journal; if (act) { if (o.seq) act.sequence = o.seq; else delete act.sequence; } T.draft = o.draft || { now: '', next: '' }; T.open = o.open;
      await app.repo.save('classes', cls); render(); } });
  } }] });
}
