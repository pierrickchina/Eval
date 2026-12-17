// Outil Compteur Mario Kart (fiches MK V1, V2, V3) : chrono de course, tours, malus, objectif, pièces, cadeaux tirés au hasard, total.
// Mémorisé sur la tablette (par activité, ou pour l'outil libre) jusqu'à « Remettre à zéro ».
import { app, registerView, render, go } from '../app.js';
import * as INST from './instances.js';
import { archivedCards } from './archive.js';
import { h, btn, icon, iconBtn, popMenu, toast } from './dom.js';
import { floatSet } from './floatTimer.js';
import { clone, todayISO } from '../util.js';
import { vestOf, VEST_COLORS } from '../logic/teams.js';
import { levelInfo } from '../data/schema.js';
import { buzz, getDisplay } from './foundations.js';
import { registerPreset, presetOrDefault } from './presets.js';
import { activitiesOf } from '../logic/activities.js';
import * as MK from '../logic/mariokart.js';
import { clk, clockText, heartbeat, keepAwake, toolScreen, toolMenu, stepper, settingsDialog, block, sessionCards, newTile, frozenSort } from './kit.js';

const V = { fix: false };
// 2.4 : plusieurs courses (instances) ; l'ancienne course unique devient l'instance « main »
const ctxKey = (r) => `mk:${r.scope === 'act' ? r.actId : 'free'}`;
const keyOf = (r) => (r.iid && r.iid !== 'main' ? `${ctxKey(r)}:${r.iid}` : ctxKey(r));
const actOf = (r) => (r.scope === 'act' ? activitiesOf(app.repo.get('classes', r.classId) || { activities: [] }).find((a) => a.id === r.actId) : null);
const PRESET_KEYS = ['version', 'durationMin', 'bonus', 'objectives'];

function stateOf(r) {
  let st = app.repo.getMeta(keyOf(r), null);
  if (!st) st = Object.assign(MK.newMK(), presetOrDefault('mariokart'));
  return MK.normalizeMK(st);
}

function tick() {
  const st = stateOf(app.route);
  if (clk.ended(st.clock, st.durationMin * 60000)) { app.repo.setMeta(keyOf(app.route), st); buzz('end'); render(); return; }
  const left = st.durationMin * 60000 - clk.ms(st.clock);
  const el = document.querySelector('.mkclock');
  if (el) { const d = el.querySelector('b'), txt = clockText(left, false); if (d && d.textContent !== txt) d.textContent = txt; el.classList.toggle('warn', left <= 60000); }
}

/** Accueil de l'outil : les courses en cartes, « Nouvelle course » V1 / V2 / V3. */
function mkHome(r) {
  const legacy = app.repo.getMeta(ctxKey(r), null);
  const R = INST.registry('mariokart', r, legacy ? { title: `Course ${MK.MK_VERSIONS[legacy.version]?.label || ''}`.trim(), createdAt: legacy.updatedAt } : null);
  const act = actOf(r);
  const open = (id) => { INST.openTab(R, id); INST.saveRegistry('mariokart', r, R); go('mariokart', { ...r, iid: id, tab: undefined }); };
  const create = async (ver) => {
    const n = R.list.length + 1;
    const x = await INST.createInstance('mariokart', r, R, `Course ${n} · ${MK.MK_VERSIONS[ver].label}`);
    const st = MK.normalizeMK(Object.assign(MK.newMK(), presetOrDefault('mariokart'), { version: ver }));
    await app.repo.setMeta(keyOf({ ...r, iid: x.id }), st);
    go('mariokart', { ...r, iid: x.id, tab: undefined });
  };
  const items = [...R.list].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).map((x) => {
    const st = app.repo.getMeta(keyOf({ ...r, iid: x.id }), null);
    const g = st ? MK.normalizeMK(st).groups : [];
    return { id: x.id, date: todayISO(new Date(x.createdAt || Date.now())), title: x.title, current: R.open.includes(x.id), curLabel: 'Ouverte',
      lines: g.length ? [g.map((y) => `${y.name} ${MK.totalOf(st, y)} pts`).join(' · ')] : [], open: () => open(x.id),
      remove: async () => { const i = R.list.indexOf(x); await INST.removeInstance('mariokart', r, R, x.id); render(); toast('Course supprimée.', { action: 'Annuler', ms: 8000, onAction: async () => { R.list.splice(i, 0, x); await INST.saveRegistry('mariokart', r, R); render(); } }); } };
  });
  // 2.5 : anciennes séances enregistrées (2.3) = cartes de l'accueil ; « Rouvrir » en fait une nouvelle course
  items.push(...archivedCards('mariokart', r, async (x) => {
    const n = await INST.createInstance('mariokart', r, R, x.title || `Course ${R.list.length + 1}`);
    await app.repo.setMeta(keyOf({ ...r, iid: n.id }), MK.normalizeMK(x.data));
    go('mariokart', { ...r, iid: n.id, tab: undefined });
  }));
  return toolScreen(r, { cls: 'mk', title: 'Mario Kart', sub: act ? act.name : 'Compteur de course', tabsNode: INST.instanceTabs(r, { tool: 'mariokart', R }),
    body: h('div', { class: 'scroll grow listpad insthome', 'data-keep': 'mk-home' },
      sessionCards(items, { empty: 'Pas encore de course : touchez « Nouvelle course » V1, V2 ou V3.', add: Object.entries(MK.MK_VERSIONS).map(([k, v]) => newTile(`Nouvelle course ${v.label}`, v.hint || '', () => create(k))) })) });
}

registerView('mariokart', (r) => {
  INST.openToday(r, 'iid', INST.registry('mariokart', r).list);
  if (!r.iid) return mkHome(r);
  const st = stateOf(r);
  heartbeat(tick);
  const save = () => { st.updatedAt = Date.now(); return app.repo.setMeta(keyOf(r), st); };
  const apply = (fn, kind = 'tap') => { fn(); buzz(V.fix ? 'undo' : kind); save(); render(); }; // save d'abord : la mémoire est lue au rendu
  const d = () => (V.fix ? -1 : 1);
  const act = actOf(r);
  const ver = st.version;
  const running = clk.on(st.clock);
  if (running) keepAwake();
  const left = st.durationMin * 60000 - clk.ms(st.clock);
  // 2.8 : la course continue hors de l'écran ; une pastille permet d'y revenir
  if (running) {
    const rr = { ...r }, now = () => { const s = stateOf(rr); return { on: clk.on(s.clock), left: s.durationMin * 60000 - clk.ms(s.clock) }; };
    floatSet(`mk:${keyOf(r)}`, { route: rr, label: 'Mario Kart', active: () => { const x = now(); return x.on && x.left > -60000; },
      text: () => clockText(Math.max(0, now().left), false), state: () => { const x = now().left; return x <= 0 ? 'done' : x <= 60000 ? 'warn' : 'run'; } });
  }
  const card = (g) => {
    const v = vestOf(g.color);
    const cb = h('button', { type: 'button', class: 'vestbtn', 'aria-label': 'Couleur', style: { background: v.hex } });
    cb.addEventListener('click', () => popMenu(cb, VEST_COLORS.filter((c) => c.id !== 'sans').map((c) => ({ label: c.label, active: c.id === g.color, onClick: () => apply(() => { g.color = c.id; }) }))));
    const need = MK.objectiveLaps(st, g), met = MK.objectiveMet(st, g);
    const objBtn = h('button', { type: 'button', class: `mkobj ${g.objective ? (met ? 'met' : 'on') : ''}`, onClick: (e) => popMenu(e.currentTarget, [
      { label: 'Pas d\'objectif', active: !g.objective, onClick: () => apply(() => { g.objective = null; g.objOk = null; }) },
      ...MK.CC.map((cc) => ({ label: `${cc}cc (${MK.CC_POINTS[cc]} pt${MK.CC_POINTS[cc] > 1 ? 's' : ''})${st.objectives[cc]?.[g.size] != null ? ` · ${st.objectives[cc][g.size]} tours` : ''}`, active: g.objective === cc, onClick: () => apply(() => { g.objective = cc; g.objOk = null; }) })),
      '-',
      ...[3, 4, 5].map((n) => ({ label: `Groupe de ${n} élèves`, active: g.size === n, onClick: () => apply(() => { g.size = n; }) })),
      g.objective && need == null ? { label: g.objOk ? 'Objectif : non validé' : 'Objectif : validé', onClick: () => apply(() => { g.objOk = !g.objOk; }) } : null,
    ].filter(Boolean)) }, g.objective ? `${g.objective}cc${need != null ? ` · ${g.laps}/${need} tours` : ''}${met ? ' ✓' : ''}` : 'Objectif : aucun');
    return h('section', { class: 'mkcard', style: { '--v': v.hex } },
      h('header', null, h('input', { type: 'text', class: 'tname', value: g.name, 'aria-label': 'Nom du groupe', onChange: (e) => { g.name = e.target.value.trim() || g.name; save(); } }), cb),
      h('div', { class: 'mklaps' },
        h('button', { type: 'button', class: 'mkbig', 'aria-label': `${V.fix ? 'Retirer' : 'Ajouter'} un tour à ${g.name}`, onClick: () => apply(() => MK.addLap(g, d())) },
          h('b', null, String(g.laps)), h('span', null, g.laps === 1 ? 'tour' : 'tours')),
        h('button', { type: 'button', class: 'mkminus', 'aria-label': `Retirer un tour à ${g.name}`, disabled: !g.laps, onClick: () => apply(() => MK.addLap(g, -1), 'undo') }, '−')),
      h('div', { class: 'mkline' },
        h('span', { class: 'mklab' }, 'Malus'),
        h('div', { class: 'stepper' },
          h('button', { type: 'button', 'aria-label': 'Malus : moins', disabled: !g.malus, onClick: () => apply(() => MK.addMalus(g, -1), 'undo') }, icon('minus', 16)),
          h('output', null, String(g.malus || 0)),
          h('button', { type: 'button', 'aria-label': 'Malus : plus', onClick: () => apply(() => MK.addMalus(g, 1)) }, icon('plus', 16))),
        objBtn),
      ver === 'v3' ? h('div', { class: 'mkline' },
        h('span', { class: 'mklab' }, `Pièces ${g.coins || 0}`),
        [1, 2, 3].map((n) => h('button', { type: 'button', class: 'mkcoin', onClick: () => apply(() => { const won = MK.addCoins(g, V.fix ? -n : n); if (won) { g.gifts += won; toast(`${g.name} : ${MK.COINS_PER_GIFT} pièces, un cadeau !`, { ms: 2500 }); } }) }, `${V.fix ? '−' : '+'}${n}`))) : null,
      ver !== 'v1' ? h('div', { class: 'mkline' },
        btn(ver === 'v3' ? (g.gifts ? `Tirer un cadeau (${g.gifts})` : 'Tirer un cadeau') : 'Tirer un cadeau', { icon: 'gift', cls: `mkgift ${ver === 'v3' && g.gifts ? 'primary' : ''}`, disabled: ver === 'v3' && !g.gifts,
          onClick: () => giftDraw(st, g, () => { if (ver === 'v3') g.gifts = Math.max(0, g.gifts - 1); save(); render(); }) })) : null,
      ver === 'v1' ? null : h('div', { class: 'mkbonus' }, st.bonus.map((b) => h('button', { type: 'button', class: `mkb ${g.bonus[b] ? 'on' : ''}`, title: MK.MK_BONUS_DESC[b] || '', onClick: () => apply(() => MK.addBonus(g, b, d())) },
        h('span', null, b), h('b', null, String(g.bonus[b] || 0))))),
      h('div', { class: 'mktotal' }, h('span', { class: 'muted small' }, `Groupe performant : ${levelInfo(MK.lapsLevel(g.laps)).label.toLowerCase()}`), h('b', null, `${MK.totalOf(st, g)} pts`)));
  };
  const menu = toolMenu({
    settings: () => mkSettingsDialog(st, (S) => { Object.assign(st, S); save(); }),
    preset: { tool: 'mariokart', value: () => Object.fromEntries(PRESET_KEYS.map((k) => [k, st[k]])) },
    danger: [{ label: 'Remettre à zéro', danger: true, onClick: () => { const snap = clone(st); MK.resetMK(st); save(); render(); toast('Compteurs remis à zéro.', { action: 'Annuler', ms: 8000, onAction: () => { Object.assign(st, snap); save(); render(); } }); } }],
    help: 'mariokart',
  });
  const started = clk.ms(st.clock) > 0;
  const R = INST.registry('mariokart', r);
  const me = R.list.find((x) => x.id === r.iid);
  if (me && !R.open.includes(r.iid)) { INST.openTab(R, r.iid); INST.saveRegistry('mariokart', r, R); }
  return toolScreen(r, { cls: 'mk', title: `Mario Kart ${MK.MK_VERSIONS[ver].label}`, sub: act ? act.name : 'Compteur de course', menu, tabsNode: INST.instanceTabs(r, { tool: 'mariokart', R }),
    bar: [INST.pinButton(r, { type: 'mariokart', iid: r.iid, label: me?.title || 'Mario Kart' }),h('div', { class: `mkclock ${left <= 60000 ? 'warn' : ''} ${left <= 0 ? 'done' : ''}` }, h('b', null, clockText(Math.max(0, left), false)),
      btn(running ? 'Pause' : left <= 0 ? 'Terminé' : started ? 'Reprendre' : 'Départ', { icon: running ? 'pause' : 'play', cls: `mkgo ${running ? '' : 'primary'}`, disabled: left <= 0, onClick: () => apply(() => clk.toggle(st.clock), 'change') }),
      started && !running ? iconBtn('reset', 'Remettre le chrono à zéro', () => apply(() => clk.reset(st.clock), 'undo')) : null)],
    tabs: [['race', 'Course'], ['correct', 'Bilan et correction']],
    tools: r.tab === 'correct' ? [] : [h('span', { class: 'muted small' }, 'Groupes'), stepper('Nombre de groupes', st.groups.length, (n) => apply(() => MK.setGroupCount(st, n)), { min: 1, max: 8 }),
      btn(V.fix ? 'Correction : −1' : 'Corriger', { icon: 'undo', cls: V.fix ? 'danger' : '', onClick: () => { V.fix = !V.fix; render(); } })],
    body: r.tab === 'correct' ? h('div', { class: 'scroll grow listpad', 'data-keep': 'mk-corr' }, correctNode(st, save)) : [V.fix ? h('div', { class: 'ldhint warnbg' }, 'Mode correction : chaque toucher retire 1 (tours, pièces et bonus). Touchez « Correction » pour revenir.') : null,
      h('div', { class: `mkgrid scroll n${st.groups.length}`, 'data-keep': 'mkgrid' }, st.groups.map(card))] });
});

/** Tirage d'un cadeau avec une petite animation façon « boîte à objets » (images de la fiche MK bonus). */
function giftDraw(st, g, done) {
  const final = MK.drawGift(st);
  if (!final) return toast('Aucun bonus dans la liste (⋮ › Réglages).');
  MK.addBonus(g, final, 1);
  const pic = h('div', { class: 'mkpic' });
  const name = h('div', { class: 'mkroll' }, st.bonus[0]);
  const desc = h('p', { class: 'mkdesc' });
  const show = (b) => { name.textContent = b; const src = MK.bonusImg(b); pic.replaceChildren(src ? h('img', { src, alt: b }) : h('span', { class: 'mkq' }, '?')); };
  const ok = btn('OK', { cls: 'primary bigbtn', onClick: () => { ov.remove(); done(); } });
  ok.style.visibility = 'hidden';
  const ov = h('div', { class: 'mkoverlay', role: 'dialog', 'aria-label': 'Cadeau' }, h('div', { class: 'mkbox', style: { '--v': vestOf(g.color).hex } }, h('div', { class: 'mkboxt' }, `${g.name} · cadeau`), pic, name, desc, ok));
  document.body.append(ov);
  show(st.bonus[0]);
  const finish = () => { show(final); name.classList.add('final'); pic.classList.add('final'); desc.textContent = MK.MK_BONUS_DESC[final] || ''; ok.style.visibility = 'visible'; buzz('change'); };
  if (getDisplay().motion === 'reduced') return finish();
  let i = 0, delay = 60;
  const spin = () => {
    show(st.bonus[i++ % st.bonus.length]);
    buzz('tap');
    delay *= 1.16;
    if (delay > 320) return setTimeout(finish, 260);
    setTimeout(spin, delay);
  };
  spin();
}

/** Éditeur Mario Kart (fenêtre Réglages de l'outil et Réglages › Préréglages). */
function mkEdit(S, repaint) {
  const cell = (cc, n) => {
    const v = S.objectives[cc][n];
    return h('div', { class: 'mkcell' },
      h('button', { type: 'button', 'aria-label': 'Moins', onClick: () => { S.objectives[cc][n] = v == null ? null : v <= 1 ? null : v - 1; repaint(); } }, '−'),
      h('output', null, v == null ? '—' : String(v)),
      h('button', { type: 'button', 'aria-label': 'Plus', onClick: () => { S.objectives[cc][n] = v == null ? 6 : Math.min(40, v + 1); repaint(); } }, '+'));
  };
  // 2.3 : réglages en blocs
  return [block('Course', [
    h('div', { class: 'field' }, 'Version', h('div', { class: 'seg' }, Object.entries(MK.MK_VERSIONS).map(([k, x]) => h('button', { type: 'button', class: S.version === k ? 'on' : '', onClick: () => { S.version = k; repaint(); } }, x.label))), h('span', { class: 'muted small' }, MK.MK_VERSIONS[S.version].hint)),
    h('div', { class: 'field' }, 'Durée de la course', stepper('Durée', S.durationMin, (v) => { S.durationMin = v; repaint(); }, { min: 1, max: 60, unit: ' min' })),
  ]), block('Plus de réglages', [
    h('div', { class: 'field' }, 'Objectifs : tours à faire (vide = à valider à la main)',
      h('table', { class: 'edit mkobjtab' }, h('thead', null, h('tr', null, h('th', null, ''), MK.CC.map((cc) => h('th', null, `${cc}cc`, h('div', { class: 'muted small' }, `${MK.CC_POINTS[cc]} pt · VMA ${MK.CC_VMA[cc]}`))))),
        h('tbody', null, [3, 4, 5].map((n) => h('tr', null, h('th', null, `${n} élèves`), MK.CC.map((cc) => h('td', null, cell(cc, n)))))))),
    h('div', { class: 'field' }, 'Bonus (cadeaux)', ...S.bonus.map((b, i) => h('div', { class: 'listrow' },
      h('input', { type: 'text', value: b, 'aria-label': 'Bonus', style: { flex: 1 }, onChange: (e) => { S.bonus[i] = e.target.value; } }),
      h('span', { class: 'muted small', style: { flex: 2 } }, MK.MK_BONUS_DESC[b] || ''),
      iconBtn('trash', 'Retirer', () => { S.bonus.splice(i, 1); repaint(); }, 'sm'))),
      h('div', { class: 'row' }, btn('Ajouter un bonus', { icon: 'plus', cls: 'small soft', onClick: () => { S.bonus.push('Nouveau bonus'); repaint(); } }), btn('Liste d\'origine', { cls: 'small soft', onClick: () => { S.bonus = MK.MK_BONUS.slice(); repaint(); } }))),
  ], { more: true })];
}
const mkPick = (st) => ({ version: st.version || 'v1', durationMin: st.durationMin || 12, bonus: st.bonus || MK.MK_BONUS.slice(), objectives: st.objectives || MK.emptyObjectives() });
const cleanBonus = (S) => { S.bonus = S.bonus.map((x) => x.trim()).filter(Boolean).filter((x, i, a) => a.indexOf(x) === i); return S; };
export function mkSettingsDialog(st, onSave) {
  settingsDialog({ title: 'Réglages · Mario Kart', value: mkPick(st), edit: mkEdit, preset: 'mariokart', toPreset: cleanBonus, onSave: (S) => onSave(cleanBonus(S)) });
}
registerPreset('mariokart', { def: () => mkPick(MK.newMK()), edit: mkEdit,
  summary: (p) => { const filled = Object.values(p.objectives || {}).flatMap((x) => Object.values(x)).filter((x) => x != null).length; return `${(p.version || 'v1').toUpperCase()} · ${p.durationMin} min · ${p.bonus?.length || 0} bonus · ${filled ? `${filled} objectif(s) rempli(s)` : 'objectifs à remplir'}`; } });

// ---------- 3.2 · Bilan et correction : tours, malus, pièces, objectif ; total et classement recalculés ----------
function correctNode(st, save) {
  const done = () => { save(); render(); };
  const step = (label, v, set) => h('span', { class: 'corrstep' },
    h('button', { type: 'button', class: 'tn-sbtn', 'aria-label': `${label} : moins`, disabled: !v, onClick: () => { set(-1); done(); } }, '−'), h('b', null, String(v || 0)),
    h('button', { type: 'button', class: 'tn-sbtn plus', 'aria-label': `${label} : plus`, onClick: () => { set(1); done(); } }, '+'));
  const v3 = st.version === 'v3';
  const byTotal = st.groups.map((g) => ({ g, total: MK.totalOf(st, g) })).sort((a, b) => b.total - a.total);
  byTotal.forEach((x, i) => { x.rank = i && byTotal[i - 1].total === x.total ? byTotal[i - 1].rank : i + 1; });
  // 3.2.1 : ordre figé pendant la correction ; la place se met à jour, la ligne ne bouge pas
  const fz = frozenSort(`mk:${st.groups.map((g) => g.id).join()}`, byTotal, (x) => x.g.id, (a, b) => b.total - a.total);
  const rows = fz.rows;
  return h('div', null, h('p', { class: 'muted small' }, 'Total = tours × 2 − malus + points de l\'objectif validé. Corrigez ici après la course : le classement se recalcule.'),
    fz.moved ? btn('Retrier par total', { icon: 'reset', cls: 'primary', onClick: () => { fz.resort(); render(); } }) : null,
    h('div', { style: { overflowX: 'auto' } }, h('table', { class: 'edit restab mkcorr' },
      h('thead', null, h('tr', null, ['Place', 'Groupe', 'Tours', 'Malus', v3 ? 'Pièces' : null, 'Objectif', 'Total', 'Groupe performant'].filter(Boolean).map((x) => h('th', null, x)))),
      h('tbody', null, rows.map(({ g, total, rank }) => h('tr', null, h('td', null, String(rank)),
        h('td', null, h('i', { class: 'tdot', style: { background: vestOf(g.color).hex } }), h('b', null, g.name)),
        h('td', null, step(`Tours de ${g.name}`, g.laps, (d) => MK.addLap(g, d))),
        h('td', null, step(`Malus de ${g.name}`, g.malus, (d) => MK.addMalus(g, d))),
        v3 ? h('td', null, step(`Pièces de ${g.name}`, g.coins, (d) => { g.coins = Math.max(0, (g.coins || 0) + d); })) : null,
        h('td', null, h('select', { 'aria-label': `Objectif de ${g.name}`, onChange: (e) => { g.objective = e.target.value || null; g.objOk = null; done(); } }, h('option', { value: '' }, 'Aucun'), MK.CC.map((cc) => h('option', { value: cc, selected: g.objective === cc }, `${cc}cc`))),
          g.objective && MK.objectiveLaps(st, g) == null ? h('label', { class: 'row', style: { gap: '4px' } }, h('input', { type: 'checkbox', checked: !!g.objOk, onChange: (e) => { g.objOk = e.target.checked; done(); } }), 'validé') : g.objective ? h('small', { class: 'muted' }, MK.objectiveMet(st, g) ? ' ✓ atteint' : ' non atteint') : null),
        h('td', null, h('b', null, `${total} pts`)), h('td', { class: 'small' }, levelInfo(MK.lapsLevel(g.laps)).label)))))));
}
