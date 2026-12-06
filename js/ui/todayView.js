// Onglet « Séance du jour » de la classe (1.13, refonte 2.1).
// En premier : la fiche séance du jour (seulement les cases remplies). Puis l'appel (présent → absent → inapte, d'un toucher),
// repliable. À côté : brouillon, tirage au sort, dernières équipes (repliables) et « Fin de séance ».
// Les caractéristiques de la classe (points d'appui, vigilances…) ne s'affichent jamais ici.
import { app, go, render } from '../app.js';
import { h, btn, icon, iconBtn, toast, openDialog, tintVars } from './dom.js';
import { collator, fmtDate, todayISO, debounce } from '../util.js';
import { studentLabel, genderRank } from '../data/schema.js';
import { planBadges } from './badges.js';
import { activitiesOf, TOOLS, toolColor, toolLabel, toolFits, hasTool } from '../logic/activities.js';
import { useTool } from './carnet.js';
import * as INST from './instances.js';
import { teamsOnly, teamLabel, teamColorId, vestOf } from '../logic/teams.js';
import { buzz } from './foundations.js';
import { seg, heartbeat, setText } from './kit.js';
import { miniChrono } from './chronoView.js';
import * as TD from '../logic/today.js';
import * as SQ from '../logic/sequence.js';

const D = { last: null, shown: null, sort: 'name' };
// Panneaux repliables : le choix est gardé sur la tablette
const FOLD = { tools: 'eps-tools-fold', mini: 'eps-mini-fold', draw: 'eps-draw-fold', teams: 'eps-teams-fold', list: 'eps-list-fold', fiche: 'eps-fiche-fold', draft: 'eps-draft-fold' };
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
    const plus = (days) => { const d = new Date(); d.setDate(d.getDate() + days); return d.toISOString().slice(0, 10); };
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
  const list = foldPanel('list', `Élèves (${students.length})`, { cls: 'tdlist',
    extra: [counts, withGender ? seg([['name', 'A → Z'], ['gender', 'Par genre']], D.sort, (k) => { D.sort = k; render(); }, 'sm') : null],
    mini: counts,
    body: [h('div', { class: 'tdhint' }, 'Toucher un prénom : présent → absent → inapte'),
      h('div', { class: 'tdgrid' }, students.map(tile))] });

  // ---------- Brouillon ----------
  T.draft ??= { now: '', next: '' };
  const saveDraft = debounce(() => save(), 600);
  const area = (k, ph) => h('textarea', { class: 'tddraft', rows: 3, placeholder: ph, 'data-fid': `draft-${k}`, value: T.draft[k] || '', onInput: (e) => { T.draft[k] = e.target.value; saveDraft(); } });
  const draftFilled = SQ.isFilled(T.draft.now) || SQ.isFilled(T.draft.next);
  const draft = foldPanel('draft', 'Brouillon', { cls: 'tddraftp',
    mini: draftFilled ? h('span', { class: 'tddot', title: 'Le brouillon contient des notes' }) : null,
    body: [area('now', 'Pendant la séance : ce qui marche, ce qui change…'), area('next', 'Pour la prochaine fois…')] });

  // ---------- Tirage ----------
  const pick = () => { const s = TD.draw(cls, students, D.last); if (!s) return toast('Aucun élève présent.'); D.last = s.id; D.shown = s.id; buzz('change'); render(); };
  const shown = students.find((s) => s.id === D.shown);
  const draw = foldPanel('draw', 'Tirer un élève au sort', { cls: 'tddraw',
    mini: btn(shown ? 'Un autre' : 'Tirer', { icon: 'shuffle', cls: 'primary small', onClick: () => { pick(); setFolded('draw', false); render(); } }),
    body: [shown ? h('div', { class: 'tdname' }, studentLabel(shown)) : h('p', { class: 'muted small' }, 'Parmi les élèves qui pratiquent aujourd\'hui.'),
      btn(shown ? 'Un autre' : 'Tirer au sort', { icon: 'shuffle', cls: 'primary bigbtn', onClick: pick })] });

  // ---------- Dernières équipes (compactes) ----------
  const lt = latestTeams(cls);
  const openTeams = lt ? iconBtn('teams', 'Ouvrir les équipes', () => go('equipes', { from: 'classPage', classId: cls.id, scope: 'act', actId: lt.act.id, setId: lt.set.id, direct: 1 }), 'sm') : null;
  const teams = foldPanel('teams', 'Dernières équipes', { cls: 'tdteams',
    extra: openTeams, mini: openTeams,
    body: lt ? [h('div', { class: 'muted small' }, `${lt.act.name} · ${lt.set.name || 'Composition'}`),
      h('div', { class: 'tdtlist' }, teamsOnly(lt.set).map((t) => h('div', { class: 'tdteam', style: { '--v': vestOf(teamColorId(lt.set, t)).hex } },
        h('b', null, teamLabel(lt.set, t)), h('span', null, t.members.map((sid) => { const s = cls.students.find((x) => x.id === sid); return s ? (TD.practices(cls, sid) ? studentLabel(s) : `(${studentLabel(s)})`) : null; }).filter(Boolean).join(', ')))))]
      : h('p', { class: 'muted small' }, 'Aucune composition pour l\'instant (outil Équipes d\'une activité).') });

  // ---------- 2.2 : petit chrono / minuteur (les mêmes panneaux que l'outil Chronomètre) ----------
  const MC = miniChrono;
  const mp = MC.panel();
  const chronoRoute = { name: 'chrono', from: 'classPage', classId: cls.id };
  const mcApply = (fn) => { fn(); if (MC.running()) MC.float(chronoRoute, (rt) => rt.name === 'classPage' && rt.tab === 'today'); render(); };
  if (mp) heartbeat(() => { const el = document.querySelector('.tdmc b.mcd'); if (el) { setText(el, MC.text(mp)); el.parentElement.dataset.st = MC.state(mp); } }, 300);
  const mini = foldPanel('mini', 'Chrono', { cls: 'tdmini',
    mini: mp ? h('b', { class: 'mcmini' }, MC.text(mp)) : null,
    body: mp ? h('div', { class: 'tdmc', 'data-st': MC.state(mp) },
      h('b', { class: 'mcd' }, MC.text(mp)),
      h('div', { class: 'row wrap' },
        btn(MC.state(mp) === 'run' || MC.state(mp) === 'warn' ? 'Pause' : 'Démarrer', { icon: MC.state(mp) === 'run' || MC.state(mp) === 'warn' ? 'pause' : 'play', cls: 'primary small', onClick: () => mcApply(() => MC.toggle(mp)) }),
        mp.mode === 'timer' ? btn('+1 min', { cls: 'small', onClick: () => mcApply(() => MC.plus(mp, 60000)) }) : null,
        iconBtn('reset', 'Remettre à zéro', () => mcApply(() => MC.reset(mp)), 'sm'),
        iconBtn('expand', 'Afficher en grand', () => { if (MC.running()) MC.float(chronoRoute); go('chrono', { from: 'classPage', classId: cls.id }); }, 'sm'),
        iconBtn('trash', 'Retirer', () => mcApply(() => MC.remove(mp)), 'sm')))
      : h('div', { class: 'row wrap' }, btn('Chrono', { icon: 'chrono', cls: 'small', onClick: () => mcApply(() => MC.add('chrono', 0)) }),
        [1, 3, 5, 10].map((m) => btn(`${m} min`, { cls: 'small', onClick: () => mcApply(() => MC.add('timer', m * 60000)) }))) });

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
        const openIt = () => (x.params ? go(TOOLS[x.type].route, { from: 'classPage', classId: cls.id, scope: 'act', actId: a.id, ...x.params }) : useTool(cls, a, x.type));
        return h('button', { type: 'button', class: 'tdtool', style: tintVars(toolColor(x.type)), onClick: openIt },
          icon(TOOLS[x.type].icon, 22), h('span', { class: 'tdtoolt' }, h('b', null, x.label || toolLabel(x.type)),
            h('small', null, [x.label ? toolLabel(x.type) : null, toolStatus(cls, a, x.type), x.fromSeance ? `prévu S${x.fromSeance}` : null].filter(Boolean).join(' · ') || a.name))); }),
      act ? h('button', { type: 'button', class: 'tdtool add', onClick: () => addTodayTool(cls, act) }, icon('plus', 22), h('b', null, 'Outil')) : null) });
  const done = SQ.journalOf(cls).some((j) => j.date === todayISO() && j.actId === (act?.id || null));
  return h('div', { class: 'today grow' },
    h('div', { class: 'tdmain scroll', 'data-keep': 'td-main' }, fiche, list),
    h('aside', { class: 'tdside scroll', 'data-keep': 'td-side' },
      btn(done ? 'Séance terminée · modifier le bilan' : 'Fin de séance', { icon: 'check', cls: `${done ? '' : 'primary'} tdend`, onClick: () => endDialog(cls, act, students) }),
      toolsPanel, mini, draft, draw, teams,
      c.absent + c.inapte ? btn('Tout le monde présent', { cls: 'small soft', onClick: () => { const snap = { ...T.status }; T.status = {}; save(); render(); toast('Tout le monde est présent aujourd\'hui (les inaptitudes longues restent).', { action: 'Annuler', ms: 8000, onAction: () => { T.status = snap; save(); render(); } }); } }) : null));
}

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

/** Fin de séance : appel enregistré (taux de présence), brouillon rangé dans le bilan, « à ajuster » rappelé la prochaine fois. */
function endDialog(cls, act, students) {
  const T = TD.todayOf(cls);
  const c = TD.countsToday(cls, students);
  const seq = SQ.sequenceOf(act);
  const se = seq ? SQ.currentSeance(seq) : null;
  const prevJ = SQ.journalOf(cls).find((j) => j.date === todayISO() && j.actId === (act?.id || null));
  const v = { notes: T.draft?.now || prevJ?.notes || se?.fiche?.enAction || '', aReprendre: prevJ?.aReprendre || se?.fiche?.aReprendre || '', next: T.draft?.next || prevJ?.next || se?.fiche?.aAjuster || '' };
  const ta = (k, label, ph) => h('label', { class: 'field' }, label, h('textarea', { rows: 3, placeholder: ph, value: v[k], onInput: (e) => { v[k] = e.target.value; } }));
  openDialog({ title: `Fin de séance${se ? ` · S${se.n}` : ''}${act ? ` · ${act.name}` : ''}`, wide: true, body: [
    h('p', { class: 'tdendsum' }, `Appel : ${c.present} présent${c.present > 1 ? 's' : ''} · ${c.absent} absent${c.absent > 1 ? 's' : ''} · ${c.inapte} inapte${c.inapte > 1 ? 's' : ''}`),
    ta('notes', 'En action / changé en cours de route', 'Ce qui s\'est passé, ce qui a changé…'),
    ta('aReprendre', 'À reprendre', 'Ce qui n\'est pas acquis…'),
    ta('next', 'À ajuster pour la prochaine séance', 'S\'affichera en haut de la prochaine Séance du jour'),
    h('p', { class: 'muted small' }, se ? `La séance S${se.n} sera marquée terminée : la Séance du jour affichera ensuite la S${se.n + 1}.` : 'Le bilan est gardé dans le journal de la classe.')],
  actions: [{ label: 'Annuler' }, { label: 'Terminer la séance', primary: true, onClick: async () => {
    const snap = JSON.stringify({ journal: cls.journal || [], seq: act?.sequence || null, draft: T.draft || null });
    SQ.endSession(cls, { act, students, statusOf: (sid) => TD.statusToday(cls, sid), ...v });
    await app.repo.save('classes', cls); buzz('end'); render();
    toast('Séance terminée : appel et bilan enregistrés.', { action: 'Annuler', ms: 9000, onAction: async () => {
      const o = JSON.parse(snap); cls.journal = o.journal; if (act) { if (o.seq) act.sequence = o.seq; else delete act.sequence; } T.draft = o.draft || { now: '', next: '' };
      await app.repo.save('classes', cls); render(); } });
  } }] });
}
