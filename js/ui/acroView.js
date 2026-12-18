// 3.5 — Outil Acrosport (carnet d'une classe), bâti sur l'évaluation Acrosport 5e et l'appli « Acrosport DNB » de l'équipe.
// Accueil : une carte par groupe. Un groupe ouvert : Enchaînement (figures en photo, qui fait quoi, règles de création),
// Passage (figures en grand, pénalités + / −, chrono de la durée), Correction (bilan par élève, envoi à l'évaluation, fiche A4).
// Les règles de création sont celles de l'activité : modifiables ici (⋮) et dans la Séquence.
import * as INST from './instances.js';
import { app, registerView, go, render } from '../app.js';
import { h, btn, icon, iconBtn, toast, openDialog } from './dom.js';
import { todayISO, collator } from '../util.js';
import { studentLabel, LEVELS } from '../data/schema.js';
import { activitiesOf, activityEvals, touchTool, evTitle } from '../logic/activities.js';
import { practices } from '../logic/today.js';
import { teamsOnly, teamLabel } from '../logic/teams.js';
import { latestSet } from '../logic/tournament.js';
import { addObs, getCell } from '../logic/scoring.js';
import * as AC from '../logic/acro.js';
import { buzz } from './foundations.js';
import { printNode } from './printView.js';
import { toolScreen, toolMenu, seg, sessionCards, newTile, heartbeat, clockText, setText, checkRow } from './kit.js';

const K = { run: null, memOpen: new Set() }; // chrono du passage : { gid, t0 } ; groupes dont la liste d'élèves est dépliée
const LVL = Object.fromEntries((LEVELS || []).map((l) => [l.key, l]));

function ctxFor(r) {
  const cls = r.scope === 'act' ? app.repo.get('classes', r.classId) : null;
  const act = cls && !cls.deleted ? activitiesOf(cls).find((a) => a.id === r.actId) : null;
  if (!act) return null;
  const students = cls.students.filter((s) => s.active !== false).sort((a, b) => collator.compare(studentLabel(a), studentLabel(b)));
  const byId = new Map(cls.students.map((s) => [s.id, s]));
  return { cls, act, A: AC.acroOf(act), students, sub: `${act.name} · ${cls.name}`,
    name: (sid) => (byId.get(sid) ? studentLabel(byId.get(sid)) : '?'), gender: (sid) => byId.get(sid)?.gender || null,
    save: () => { touchTool(act, 'acro'); return app.repo.save('classes', cls); } };
}
const checksOf = (c, g) => AC.checkRules(c.A.rules, g, c.gender, c.name, c.A.ask);

registerView('acro', (r) => {
  const c = ctxFor(r);
  if (!c) return toolScreen(r, { title: 'Acrosport', body: h('div', { class: 'empty' }, h('h2', null, 'Outil du carnet d\'une classe'), h('p', null, 'Ajoutez-le à l\'activité Acrosport d\'une classe, dans son carnet de bord.')) });
  const R = INST.registry('acro', r);
  R.list = c.A.groups.map((x) => ({ id: x.id, title: x.name }));
  const g = r.iid ? c.A.groups.find((x) => x.id === r.iid) : null;
  if (g && R.open.at(-1) !== g.id) { INST.openTab(R, g.id); INST.saveRegistry('acro', r, R); }
  const tabsNode = INST.instanceTabs(r, { tool: 'acro', R });
  if (g) return groupView(r, c, g, tabsNode);
  const open = (x) => { const { name: _n, tab: _t, ...p } = r; go('acro', { ...p, iid: x.id }); };
  const menu = toolMenu({ items: [
    c.A.groups.length ? { label: 'Envoyer tous les groupes à l\'évaluation…', onClick: () => sendDialog(c, c.A.groups) } : null,
    c.A.groups.length ? { label: 'Imprimer les fiches des groupes', onClick: () => printNode(h('div', { class: 'acprint' }, c.A.groups.map((x) => ficheNode(c, x)))) } : null],
  settings: () => toolSettings(c), help: 'acro' });
  return toolScreen(r, { title: 'Acrosport', sub: c.sub, menu, tabsNode,
    body: h('div', { class: 'scroll grow listpad insthome', 'data-keep': 'acro-list' }, sessionCards(c.A.groups.map((x) => {
      const ch = checksOf(c, x), ok = ch.filter((y) => y.ok).length;
      return { id: x.id, title: x.name, lines: [x.members.map(c.name).join(', ') || 'pas encore d\'élève', `${x.figures.length} figure${x.figures.length > 1 ? 's' : ''}`, `règles : ${ok} / ${ch.length}`, x.theme || null],
        open: () => open(x),
        menu: [{ label: 'Supprimer', danger: true, onClick: async () => { const i = c.A.groups.indexOf(x); c.A.groups.splice(i, 1); await INST.removeInstance('acro', r, R, x.id); c.save(); render();
          toast(`${x.name} supprimé.`, { action: 'Annuler', ms: 8000, onAction: () => { c.A.groups.splice(i, 0, x); c.save(); render(); } }); } }] };
    }), { add: newTile('Nouveau groupe', 'Ses élèves, son enchaînement en photos, ses règles de création, son passage', () => groupDialog(c, open)),
      empty: 'Pas encore de groupe : touchez « Nouveau groupe » (ou créez-les d\'un coup depuis l\'outil Équipes).' })) });
});

// ---------- Création des groupes ----------

function groupDialog(c, open) {
  const used = new Set(c.A.groups.flatMap((x) => x.members));
  const st = { name: `Groupe ${c.A.groups.length + 1}`, sids: new Set() };
  const set = latestSet(c.act.equipes?.sets);
  const body = h('div', { class: 'dlg-body setbody' });
  const paint = () => body.replaceChildren(
    h('label', { class: 'field' }, 'Nom du groupe', h('input', { type: 'text', value: st.name, onChange: (e) => { st.name = e.target.value.trim() || st.name; } })),
    h('div', { class: 'field' }, 'Élèves', h('div', { class: 'chips acpick' }, c.students.filter((x) => practices(c.cls, x.id) || !used.has(x.id)).map((x) => h('button', { type: 'button', class: `chipbtn ${st.sids.has(x.id) ? 'on' : ''} ${used.has(x.id) ? 'used' : ''}`,
      onClick: () => { if (st.sids.has(x.id)) st.sids.delete(x.id); else st.sids.add(x.id); paint(); } }, studentLabel(x))))),
    h('p', { class: 'muted small' }, 'En gris : déjà dans un groupe. Les groupes se changent ensuite dans l\'onglet Enchaînement.'),
    set && !c.A.groups.length ? h('div', { class: 'acfromteams' }, btn('Créer un groupe par équipe de l\'outil Équipes', { icon: 'teams', onClick: () => {
      dlg.close();
      const made = teamsOnly(set).filter((t) => t.members.length).map((t) => AC.newGroup(teamLabel(set, t), t.members));
      c.A.groups.push(...made); c.save(); toast(`${made.length} groupes créés d'après les équipes.`); render();
    } })) : null);
  paint();
  const dlg = openDialog({ title: 'Nouveau groupe', wide: true, body, actions: [{ label: 'Annuler' }, { label: 'Créer', primary: true, onClick: () => {
    const x = AC.newGroup(st.name, [...st.sids]); c.A.groups.push(x); c.save(); open(x);
  } }] });
}

// ---------- Règles de création (aussi dans la Séquence) ----------

/** Éditeur des règles de création d'une activité : activer, désactiver, reformuler, ajouter, supprimer (Annuler 8 s). */
export function rulesEditor(act, save) {
  const A = AC.acroOf(act);
  const box = h('div', { class: 'acrules' });
  const paint = () => {
    const rows = A.rules.map((ru) => h('div', { class: `acrule ${ru.on ? '' : 'off'}` },
      h('input', { type: 'checkbox', checked: ru.on || null, 'aria-label': 'Règle active', onChange: (e) => { ru.on = e.target.checked; save(); paint(); } }),
      h('textarea', { rows: 1, value: ru.label, 'aria-label': 'Texte de la règle', onChange: (e) => { ru.label = e.target.value.trim() || ru.label; save(); } }),
      ru.auto ? h('small', { class: 'acauto', title: 'Vérifiée par PEPS' }, 'auto') : h('small', { class: 'muted' }, 'à cocher'),
      ru.custom ? iconBtn('trash', 'Supprimer la règle', () => { const i = A.rules.indexOf(ru); A.rules.splice(i, 1); save(); paint(); toast('Règle supprimée.', { action: 'Annuler', ms: 8000, onAction: () => { A.rules.splice(i, 0, ru); save(); paint(); } }); }, 'sm') : h('span')));
    const inp = h('input', { type: 'text', placeholder: 'Nouvelle règle…', 'aria-label': 'Nouvelle règle' });
    box.replaceChildren(...rows, h('div', { class: 'acrule add' }, inp, btn('Ajouter', { icon: 'plus', cls: 'small', onClick: () => { const t = inp.value.trim(); if (!t) return; A.rules.push(AC.newRule(t)); save(); paint(); } })),
      h('div', { class: 'row' }, btn('Revenir aux 10 exigences', { cls: 'small ghost', onClick: () => { const old = A.rules; A.rules = AC.DEFAULT_RULES.map((x) => ({ ...x })); save(); paint(); toast('Règles d\'origine remises.', { action: 'Annuler', ms: 8000, onAction: () => { A.rules = old; save(); paint(); } }); } })));
  };
  paint();
  return box;
}
/** 3.6 · Réglages de l'outil (tous les groupes) : thème, musique, durée demandés ; règles de création (dépliables). Enregistré aussitôt. */
function toolSettings(c) {
  const box = h('div', { class: 'dlg-body setbody' });
  const save = () => c.save();
  const paint = () => box.replaceChildren(
    h('h3', { class: 'acseth' }, 'Chaque groupe renseigne'),
    [['theme', 'Un thème'], ['music', 'Une musique'], ['duration', 'Une durée']].map(([k, l]) => checkRow(l, !!c.A.ask[k], (v) => { AC.setAsk(c.A, k, v); save(); paint(); })),
    h('p', { class: 'muted small' }, 'Décoché : la case disparaît des fiches de groupe et la règle de création liée se décoche.'),
    h('details', { class: 'acsetrules', open: K.rulesOpen || null, onToggle: (e) => { K.rulesOpen = e.currentTarget.open; } },
      h('summary', null, h('b', null, 'Règles de création'), h('span', { class: 'muted small' }, ` ${c.A.rules.filter((x) => x.on).length} actives · aussi dans la Séquence`)),
      rulesEditor(c.act, () => { save(); }),
      h('p', { class: 'muted small' }, '« auto » : PEPS vérifie seul ; les autres se cochent dans l\'onglet Enchaînement.')));
  paint();
  openDialog({ title: 'Réglages · Acrosport', wide: true, body: box, actions: [{ label: 'Fermer', primary: true, onClick: () => render() }], onClose: () => render() });
}

// ---------- Groupe ----------

function groupView(r, c, g, tabsNode) {
  const apply = (fn) => { fn(); c.save(); render(); };
  const tab = ['passage', 'correct'].includes(r.tab) ? r.tab : 'ench';
  if (tab === 'passage') heartbeat(tick, 250);
  const rename = () => { const inp = h('input', { type: 'text', value: g.name }); openDialog({ title: 'Nom du groupe', body: inp, actions: [{ label: 'Annuler' }, { label: 'Enregistrer', primary: true, onClick: () => apply(() => { g.name = inp.value.trim() || g.name; }) }] }); };
  const menu = toolMenu({ items: [
    { label: 'Ajouter une figure…', onClick: () => catalogDialog(c, g, apply) },
    { label: 'Imprimer la fiche du groupe', onClick: () => printNode(ficheNode(c, g)) },
    { label: 'Envoyer à l\'évaluation…', onClick: () => sendDialog(c, [g]) }],
  settings: () => toolSettings(c), help: 'acro' });
  const body = tab === 'passage' ? passageNode(c, g, apply) : tab === 'correct' ? correctNode(c, g, apply) : enchNode(c, g, apply);
  return toolScreen(r, { cls: 'acro', title: g.name, sub: c.sub, menu, tabsNode, onRename: rename, // 3.6 : toucher le nom
    tabs: [['ench', 'Enchaînement'], ['passage', 'Passage'], ['correct', 'Correction']],
    fallback: () => { const { iid: _i, tab: _t, name: _n, ...p } = r; go('acro', p); },
    body: h('div', { class: 'scroll grow listpad', 'data-keep': `acro-${tab}-${g.id}` }, body) });
}

const thumb = (f, big = false) => (AC.isDyn(f) ? h('div', { class: `acdyn ${big ? 'big' : ''}` }, icon('cycle', big ? 40 : 28), h('span', null, f.dyn))
  : h('img', { src: AC.figImg(f.code), alt: AC.figLabel(f), loading: 'lazy' }));
const lvBadge = (f) => (AC.isDyn(f) ? h('span', { class: 'aclv dyn' }, 'Dyn.') : h('span', { class: `aclv l${AC.figOf(f.code).lvl}` }, `${AC.EFF[AC.figOf(f.code).eff].n} · ${AC.LV[AC.figOf(f.code).lvl]}`));

const whoText = (c, f) => [f.sids.map(c.name).join(', '), (f.jok || []).length ? `joker : ${f.jok.map(c.name).join(', ')}` : ''].filter(Boolean).join(' · ');

/** Entre deux figures : la chaîne (faites en même temps) et le « + » de la liaison écrite (3.6). */
function joinNode(c, g, f, apply) {
  const write = () => {
    let v = f.after || '';
    const inp = h('input', { type: 'text', value: v, list: 'acliaisons', placeholder: 'ex. roulade avant', onInput: (e) => { v = e.target.value; } });
    openDialog({ title: 'Liaison vers la figure suivante', body: h('div', { class: 'dlg-body setbody' }, inp,
      h('div', { class: 'chips' }, AC.LIAISONS.map((x) => h('button', { type: 'button', class: 'chipbtn', onClick: (e) => { v = x; inp.value = x; e.currentTarget.closest('.dlg').querySelector('.btn.primary')?.click(); } }, x))),
      h('datalist', { id: 'acliaisons' }, AC.LIAISONS.map((x) => h('option', { value: x })))),
    actions: [f.after ? { label: 'Effacer', onClick: () => apply(() => { delete f.after; }) } : null, { label: 'Annuler' }, { label: 'Enregistrer', primary: true, onClick: () => apply(() => { v = v.trim(); if (v) f.after = v; else delete f.after; }) }].filter(Boolean) });
  };
  return h('div', { class: `acjoin ${f.link ? 'linked' : ''}` },
    h('button', { type: 'button', class: `acchain ${f.link ? 'on' : ''}`, 'aria-pressed': String(!!f.link), title: f.link ? 'Faites en même temps : touchez pour délier' : 'Lier : les deux figures se font en même temps', onClick: () => apply(() => { f.link = !f.link; }) }, icon('link', 20)),
    h('button', { type: 'button', class: 'acliai', title: 'Écrire la liaison', onClick: write }, f.after ? h('i', null, f.after) : icon('plus', 18)));
}

function enchNode(c, g, apply) {
  const ask = c.A.ask;
  const field = (k, label, ph) => h('label', { class: 'field' }, label, h('input', { type: 'text', value: g[k], placeholder: ph, 'data-fid': `ac-${k}-${g.id}`, onChange: (e) => apply(() => { g[k] = e.target.value; }) }));
  const others = new Set(c.A.groups.filter((x) => x !== g).flatMap((x) => x.members));
  // 3.6 : liste des élèves repliable (dépliée tant que le groupe est vide)
  const open = K.memOpen.has(g.id) || !g.members.length;
  const members = h('details', { class: 'acmembers', open: open || null, onToggle: (e) => { if (e.currentTarget.open) K.memOpen.add(g.id); else K.memOpen.delete(g.id); } },
    h('summary', null, h('b', null, `Élèves (${g.members.length})`), h('span', { class: 'muted fit' }, g.members.map(c.name).join(', ') || 'touchez pour choisir')),
    h('div', { class: 'chips' }, c.students.filter((x) => g.members.includes(x.id) || (!others.has(x.id) && practices(c.cls, x.id))).map((x) => h('button', { type: 'button', class: `chipbtn acm ${g.members.includes(x.id) ? 'on' : ''}`,
      onClick: () => apply(() => { if (g.members.includes(x.id)) { g.members = g.members.filter((y) => y !== x.id); g.figures.forEach((f) => { f.sids = f.sids.filter((y) => y !== x.id); f.jok = (f.jok || []).filter((y) => y !== x.id); }); } else g.members.push(x.id); }) }, studentLabel(x)))));
  const conflicts = AC.linkConflicts(g);
  const card = (f, i) => {
    const need = AC.isDyn(f) ? 1 : AC.EFF[AC.figOf(f.code).eff].nb;
    const clash = conflicts.filter((x) => x.a === i || x.b === i);
    const st = (sid) => (f.sids.includes(sid) ? 'on' : (f.jok || []).includes(sid) ? 'jok' : '');
    return h('div', { class: `acfig ${(f.sids.length && !AC.isDyn(f) && f.sids.length !== need) || clash.length ? 'warn' : ''} ${f.link || g.figures[i - 1]?.link ? 'linked' : ''}` },
      h('div', { class: 'acfighead' }, h('b', null, i + 1), lvBadge(f), h('span', { class: 'grow' }),
        iconBtn('up', 'Avancer la figure', () => apply(() => AC.moveFigure(g, i, -1)), `sm ${i ? '' : 'hide'}`),
        iconBtn('down', 'Reculer la figure', () => apply(() => AC.moveFigure(g, i, 1)), `sm ${i < g.figures.length - 1 ? '' : 'hide'}`),
        iconBtn('close', 'Retirer la figure', () => { apply(() => g.figures.splice(i, 1)); toast('Figure retirée.', { action: 'Annuler', ms: 8000, onAction: () => apply(() => g.figures.splice(i, 0, f)) }); }, 'sm')),
      h('div', { class: 'acimg' }, thumb(f)),
      h('div', { class: 'acwho' }, g.members.map((sid) => h('button', { type: 'button', class: `acs ${st(sid)}`, title: 'Fait la figure → joker → ne la fait pas', onClick: () => apply(() => AC.cycleMember(f, sid)) }, st(sid) === 'jok' ? `${c.name(sid)} · J` : c.name(sid)))),
      h('small', { class: clash.length ? 'acclash' : 'muted' }, clash.length ? `${[...new Set(clash.map((x) => c.name(x.sid)))].join(', ')} : aussi dans la figure liée (joker possible)` : AC.isDyn(f) ? '\u00a0' : `${f.sids.length} / ${need} élèves`));
  };
  const figs = h('div', { class: 'acfigs' }, g.figures.flatMap((f, i) => [card(f, i), i < g.figures.length - 1 ? joinNode(c, g, f, apply) : null]),
    h('button', { type: 'button', class: 'acaddfig', onClick: () => catalogDialog(c, g, apply) }, icon('plus', 28), 'Ajouter une figure'));
  const fields = [ask.theme && field('theme', 'Thème', 'ex. Le cirque'), ask.music && field('music', 'Musique', 'Titre'), ask.duration && field('duration', 'Durée', 'ex. 1:45')].filter(Boolean);
  return h('div', { class: 'acench' },
    h('div', { class: 'acmain' },
      h('section', { class: 'panel acinfo' }, members, fields.length ? h('div', { class: 'acfields' }, fields) : null),
      h('section', { class: 'panel' }, h('h3', null, `Enchaînement (${g.figures.length} figure${g.figures.length > 1 ? 's' : ''})`),
        h('p', { class: 'muted small' }, 'Sous chaque figure, touchez les élèves : une fois = il la fait, deux fois = joker. Entre deux figures : 🔗 en même temps, + la liaison.'), figs)),
    rulesPanel(c, g, apply));
}

function rulesPanel(c, g, apply) {
  const ch = checksOf(c, g);
  return h('section', { class: 'panel acchecks' }, h('h3', null, `Règles de création ${ch.filter((x) => x.ok).length} / ${ch.length}`),
    ch.map((x) => h('div', { class: `accheck ${x.ok ? 'ok' : 'ko'}` },
      x.manual ? h('input', { type: 'checkbox', checked: x.ok || null, 'aria-label': x.rule.label, onChange: (e) => apply(() => { g.checks[x.key] = e.target.checked; }) }) : h('span', { class: 'acmark' }, icon(x.ok ? 'check' : 'close', 18)),
      h('div', null, h('b', null, x.rule.label), h('small', null, x.detail)))));
}

function catalogDialog(c, g, apply) {
  const st = { eff: 'D' };
  const body = h('div', { class: 'accat' });
  let dlg;
  const add = (x) => { dlg.close(); apply(() => AC.addFigure(g, x)); buzz('tap'); };
  const paint = () => body.replaceChildren(seg([['D', 'Duo'], ['T', 'Trio'], ['Q', 'Quatuor'], ['Y', 'Dynamique']], st.eff, (k) => { st.eff = k; paint(); }, 'wrap'),
    st.eff === 'Y' ? h('div', { class: 'chips' }, AC.DYN.map((n) => h('button', { type: 'button', class: 'chipbtn', onClick: () => add(n) }, n)))
      : h('div', { class: 'accatgrid' }, Object.entries(AC.FAM).map(([fk, fn]) => h('div', { class: 'accatcol' }, h('b', null, fn),
        AC.FIGS.filter((f) => f.eff === st.eff && f.fam === fk).map((f) => h('button', { type: 'button', class: 'accatfig', onClick: () => add(f.code) },
          h('img', { src: AC.figImg(f.code), alt: f.code, loading: 'lazy' }), h('span', { class: `aclv l${f.lvl}` }, `${AC.LV[f.lvl]} · ${f.lvl} pt${f.lvl > 1 ? 's' : ''}`)))))));
  paint();
  dlg = openDialog({ title: 'Ajouter une figure', wide: true, body, actions: [{ label: 'Fermer' }] });
}

// ---------- Passage ----------

function tick() {
  const el = document.querySelector('[data-clk="acro"]');
  if (el && K.run) setText(el, clockText(Date.now() - K.run.t0, false));
}

function penRow(g, apply, size = '') {
  return h('div', { class: `acpens ${size}` }, AC.PENALTIES.map((p) => h('div', { class: 'acpen' },
    h('b', null, p.label), h('small', null, `− ${String(p.v).replace('.', ',')}`),
    h('div', { class: 'acpenctl' },
      h('button', { type: 'button', 'aria-label': `${p.label} : moins`, disabled: !g.pen[p.k], onClick: () => apply(() => { g.pen[p.k] = Math.max(0, (g.pen[p.k] || 0) - 1); }) }, icon('minus', 22)),
      h('output', null, g.pen[p.k] || 0),
      h('button', { type: 'button', 'aria-label': `${p.label} : plus`, onClick: () => { apply(() => { g.pen[p.k] = (g.pen[p.k] || 0) + 1; }); buzz('tap'); } }, icon('plus', 22))))),
  h('div', { class: 'acpentot' }, h('small', null, 'Pénalités'), h('b', null, `− ${String(AC.penTotal(g)).replace('.', ',')}`)));
}

function passageNode(c, g, apply) {
  const run = K.run?.gid === g.id;
  const chrono = h('div', { class: 'acchrono' },
    h('div', { class: 'clk', 'data-clk': run ? 'acro' : '' }, run ? clockText(Date.now() - K.run.t0, false) : (AC.parseDur(g.duration) != null ? AC.durText(AC.parseDur(g.duration)) : '0\'00')),
    btn(run ? 'Arrêter : durée' : 'Chronométrer le passage', { icon: run ? 'pause' : 'play', cls: run ? 'primary' : '', onClick: () => {
      if (run) { const s = Math.round((Date.now() - K.run.t0) / 1000); K.run = null; apply(() => { g.duration = AC.durText(s).replace('\'', ':'); }); toast(`Durée du passage : ${AC.durText(s)}.`); } else { K.run = { gid: g.id, t0: Date.now() }; render(); }
    } }));
  return h('div', { class: 'acpass' },
    h('div', { class: 'acpasstop' }, h('div', null, h('h2', null, g.name), h('small', { class: 'muted' }, [c.A.ask.theme && g.theme, c.A.ask.music && g.music].filter(Boolean).join(' · ') || g.members.map(c.name).join(', '))), chrono),
    penRow(g, apply, 'big'),
    h('div', { class: 'acstrip' }, g.figures.length ? g.figures.flatMap((f, i) => [h('div', { class: `acstripfig ${f.link || g.figures[i - 1]?.link ? 'linked' : ''}` }, h('b', null, i + 1), thumb(f, true), lvBadge(f), h('small', null, whoText(c, f))),
      i < g.figures.length - 1 && (f.link || f.after) ? h('div', { class: 'acstripjoin' }, f.link ? icon('link', 20) : null, f.after ? h('i', null, f.after) : null) : null])
      : h('p', { class: 'muted' }, 'Pas encore de figure : onglet Enchaînement.')));
}

// ---------- Correction, envoi à l'évaluation, fiche A4 ----------

function bilanRows(c, g) {
  const ch = checksOf(c, g), choreo = AC.proposeChoreo(ch);
  return AC.participation(g).map((p) => ({ ...p, diff: AC.diffPoints(g, p.sid), gym: AC.proposeGym(g, p.sid), choreo }));
}
const lvText = (k) => (k ? `${LVL[k]?.symbol || ''} ${LVL[k]?.label || k}` : '–');

function correctNode(c, g, apply) {
  const rows = bilanRows(c, g);
  return h('div', { class: 'accorr' },
    h('section', { class: 'panel' }, h('div', { class: 'panelhead' }, h('h3', null, 'Bilan du groupe'),
      h('div', { class: 'row' }, btn('Fiche A4', { icon: 'print', cls: 'small', onClick: () => printNode(ficheNode(c, g)) }), btn('Envoyer à l\'évaluation', { icon: 'next', cls: 'small primary', onClick: () => sendDialog(c, [g]) }))),
    h('div', { class: 'acscroll' }, h('table', { class: 'edit acbilan' }, h('thead', null, h('tr', null, ['Élève', 'Duo', 'Trio', 'Quatuor', 'Dyn.', 'Difficulté / 6', 'Gymnaste / Acrobate', 'Chorégraphe'].map((x) => h('th', null, x)))),
      h('tbody', null, rows.map((x) => h('tr', null, h('td', { class: 'l' }, c.name(x.sid)), ['D', 'T', 'Q', 'Y'].map((k) => h('td', { class: x.has[k] ? '' : 'miss' }, x.has[k] || '–')),
        h('td', null, String(x.diff).replace('.', ',')), h('td', null, lvText(x.gym)), h('td', null, lvText(x.choreo))))))),
    h('p', { class: 'muted small' }, `Proposé : Gymnaste / Acrobate d'après la difficulté (figures différentes de l'élève : 2 de niveau B → 3 ; 2 de niveau C → 4,5 ; 4 de niveau C → 6) moins les pénalités du groupe (− ${String(AC.penTotal(g)).replace('.', ',')}) ; Chorégraphe d'après les règles de création respectées. Rien n'est noté : « Envoyer » ajoute une observation (brouillon) dans l'évaluation, que vous validez.`)),
    h('section', { class: 'panel' }, h('h3', null, 'Pénalités du passage'), penRow(g, apply)),
    rulesPanel(c, g, apply));
}

function sendDialog(c, groups) {
  const evals = activityEvals(app.repo.list('evaluations'), c.cls, c.act).filter((e) => { const t = AC.targetComps(e); return t.gym || t.choreo; });
  if (!evals.length) { toast('Aucune évaluation de cette activité avec Gymnaste / Acrobate ou Chorégraphe : créez d\'abord l\'évaluation Acrosport 5e.'); return; }
  let pick = evals[0].id;
  const body = h('div', { class: 'dlg-body setbody' },
    evals.length > 1 ? h('label', { class: 'field' }, 'Évaluation', h('select', { onChange: (e) => { pick = e.target.value; } }, evals.map((e) => h('option', { value: e.id }, evTitle(e))))) : h('p', null, `Évaluation : ${evTitle(evals[0])}`),
    h('p', { class: 'muted small' }, `Pour chaque élève de ${groups.length > 1 ? `${groups.length} groupes` : groups[0].name}, une observation est ajoutée (en brouillon) dans Gymnaste / Acrobate et Chorégraphe ; un nouvel envoi remplace le précédent. Vous gardez la main : la note se fixe dans l'évaluation.`));
  openDialog({ title: 'Envoyer à l\'évaluation', body, actions: [{ label: 'Annuler' }, { label: 'Envoyer', primary: true, onClick: async () => {
    const ev = evals.find((e) => e.id === pick);
    const n = sendToEval(c, groups, ev);
    await app.repo.save('evaluations', ev); c.save();
    toast(`${n} observation${n > 1 ? 's' : ''} ajoutée${n > 1 ? 's' : ''} dans « ${evTitle(ev)} ».`);
  } }] });
}

/** Ajoute les observations proposées ; l'envoi précédent du même groupe dans cette évaluation est d'abord retiré. */
export function sendToEval(c, groups, ev) {
  const T = AC.targetComps(ev);
  const inEv = new Set(ev.students.map((s) => s.id));
  let n = 0;
  for (const g of groups) {
    g.sent ??= {};
    const prev = g.sent[ev.id] || {};
    for (const [sid, byComp] of Object.entries(prev)) for (const [cid, key] of Object.entries(byComp)) {
      const cell = getCell(ev, sid, cid);
      const i = cell?.obs ? cell.obs.lastIndexOf(key) : -1;
      if (i >= 0) { cell.obs.splice(i, 1); if (!cell.obs.length) delete cell.obs; }
    }
    const now = {};
    for (const x of bilanRows(c, g)) {
      if (!inEv.has(x.sid)) continue;
      now[x.sid] = {};
      if (T.gym) { addObs(ev, x.sid, T.gym, x.gym); now[x.sid][T.gym] = x.gym; n++; }
      if (T.choreo && x.choreo) { addObs(ev, x.sid, T.choreo, x.choreo); now[x.sid][T.choreo] = x.choreo; n++; }
    }
    g.sent[ev.id] = now;
  }
  return n;
}

function ficheNode(c, g) {
  const ch = checksOf(c, g);
  return h('div', { class: 'acfiche' },
    h('h1', null, `Acrosport · ${g.name}`), h('p', null, `${c.cls.name} · ${todayISO().split('-').reverse().join('/')}`),
    h('p', null, h('b', null, 'Élèves : '), g.members.map(c.name).join(', ') || '–'),
    h('p', null, [c.A.ask.theme ? [h('b', null, 'Thème : '), g.theme || '…………', '   '] : null, c.A.ask.music ? [h('b', null, 'Musique : '), g.music || '…………', '   '] : null, c.A.ask.duration ? [h('b', null, 'Durée : '), g.duration || '……'] : null]),
    h('div', { class: 'acfichefigs' }, g.figures.map((f, i) => h('div', { class: 'acfichefig' }, h('b', null, `${i + 1}. ${AC.figLabel(f)}`), thumb(f), h('small', null, whoText(c, f)),
      f.link && i < g.figures.length - 1 ? h('small', null, `🔗 en même temps que la ${i + 2}`) : null, f.after ? h('i', { class: 'small' }, `puis : ${f.after}`) : null))),
    h('h2', null, 'Règles de création'),
    h('ul', { class: 'acfichelist' }, ch.map((x) => h('li', null, `${x.ok ? '☑' : '☐'} ${x.rule.label}`))),
    h('h2', null, 'Pénalités'),
    h('p', null, AC.PENALTIES.map((p) => `${p.label} (− ${String(p.v).replace('.', ',')}) : ${g.pen[p.k] || '____'}`).join('   ·   ')));
}
