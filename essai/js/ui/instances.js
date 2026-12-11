// 2.4 · Accueil d'outil + onglets temporaires + « Ajouter à la séance ».
// Un outil « à instances » (Mario Kart, Kabaddi, Tournoi, Groupements…) a :
//  - un onglet Accueil : des cartes (une par instance) et un bouton « Nouveau… » ;
//  - un onglet temporaire par instance ouverte, avec ✕ pour le fermer (4 au plus : le plus ancien se ferme seul) ;
//  - dans le carnet d'une classe, un bouton 📌 « Ajouter à la séance… » (aujourd'hui, ou une séance de la séquence).
// Registre (meta partagée) : `inst:<outil>:<actId|free>` = { list: [{ id, title, createdAt, updatedAt }], open: [ids] }.
import { app, go, render } from '../app.js';
import { h, icon, openDialog, toast } from './dom.js';
import { uid, todayISO } from '../util.js';
import { activitiesOf } from '../logic/activities.js';
import * as SQ from '../logic/sequence.js';
import * as TD from '../logic/today.js';

export const MAX_OPEN = 4;
const ctxOf = (r) => (r.scope === 'act' || r.actId ? r.actId : 'free');
const regKey = (tool, r) => `inst:${tool}:${ctxOf(r)}`;

/** Registre des instances d'un outil ; `legacy` : une ancienne donnée unique devient la première instance. */
export function registry(tool, r, legacy = null) {
  let R = app.repo.getMeta(regKey(tool, r), null);
  if (!R) {
    R = { list: [], open: [] };
    if (legacy) R.list.push({ id: 'main', title: legacy.title, createdAt: legacy.createdAt || Date.now(), updatedAt: Date.now() });
  }
  R.list ??= []; R.open ??= [];
  R.open = R.open.filter((id) => R.list.some((x) => x.id === id));
  return R;
}
export const saveRegistry = (tool, r, R) => app.repo.setMeta(regKey(tool, r), R);

/** Nouvelle instance : ajoutée au registre et ouverte. */
export async function createInstance(tool, r, R, title, extra = {}) {
  const x = { id: uid(), title, createdAt: Date.now(), updatedAt: Date.now(), ...extra };
  R.list.push(x);
  openTab(R, x.id);
  await saveRegistry(tool, r, R);
  return x;
}
export function openTab(R, id) {
  R.open = [...R.open.filter((x) => x !== id), id];
  while (R.open.length > MAX_OPEN) R.open.shift();
}
export async function closeTab(tool, r, R, id) {
  R.open = R.open.filter((x) => x !== id);
  await saveRegistry(tool, r, R);
}
export async function removeInstance(tool, r, R, id) {
  R.list = R.list.filter((x) => x.id !== id);
  R.open = R.open.filter((x) => x !== id);
  await saveRegistry(tool, r, R);
}

/**
 * Rangée d'onglets : « Accueil » puis un onglet par instance ouverte (avec ✕).
 * param : nom du paramètre de route qui désigne l'instance (iid, tid, setId…).
 */
export function instanceTabs(r, { tool, R, param = 'iid', home = 'Accueil', route = r.name, titleOf = (x) => x.title }) {
  const cur = r[param];
  const goTo = (id) => { const { name: _n, tab: _t, [param]: _p, ...p } = r; go(route, id ? { ...p, [param]: id } : p); };
  const tabs = R.open.map((id) => R.list.find((x) => x.id === id)).filter(Boolean);
  return h('div', { class: 'insttabs', role: 'tablist' },
    h('button', { type: 'button', class: `insttab home ${!cur ? 'on' : ''}`, onClick: () => goTo(null) }, icon('home', 16), home),
    tabs.map((x) => h('div', { class: `insttab ${cur === x.id ? 'on' : ''}` },
      h('button', { type: 'button', class: 'insttabt', onClick: () => goTo(x.id) }, titleOf(x)),
      h('button', { type: 'button', class: 'insttabx', 'aria-label': `Fermer ${titleOf(x)}`, onClick: async () => { await closeTab(tool, r, R, x.id); if (cur === x.id) goTo(null); else render(); } }, icon('close', 16)))));
}

// ---------- 📌 Ajouter à la séance (carnet d'une classe) ----------
/** Éléments liés à une séance : aujourd'hui (cls.today.tools) ou une séance de la séquence (seance.tools). */
export function pinnedFor(cls, act) {
  const T = TD.todayOf(cls);
  const out = [...(T.tools || [])];
  const seq = act ? SQ.sequenceOf(act) : null;
  const s = seq ? SQ.currentSeance(seq) : null;
  for (const x of s?.tools || []) if (!out.some((y) => y.type === x.type && y.iid === x.iid)) out.push({ ...x, actId: act.id, fromSeance: s.n });
  return out;
}

/**
 * Bouton 📌 pour le bandeau d'un outil ouvert depuis une classe.
 * item : { type (clé de l'outil), iid (instance, facultatif), label, route, params }
 */
export function pinButton(r, item) {
  if (r.from !== 'classPage' || !r.classId || !r.actId) return null;
  const cls = app.repo.get('classes', r.classId);
  const act = cls ? activitiesOf(cls).find((a) => a.id === r.actId) : null;
  if (!act) return null;
  const same = (x) => x.type === item.type && (x.iid || null) === (item.iid || null);
  const T = TD.todayOf(cls);
  const seq = SQ.sequenceOf(act);
  const inToday = (T.tools || []).some((x) => same(x) && x.actId === act.id);
  const inSeance = (seq?.seances || []).find((s) => (s.tools || []).some(same));
  const on = inToday || !!inSeance;
  return h('button', { type: 'button', class: `btn seapin ${on ? 'on' : ''}`, title: 'Ajouter à la séance', onClick: () => {
    const save = async (msg) => { await app.repo.save('classes', cls); render(); toast(msg); };
    const entry = { type: item.type, iid: item.iid || null, label: item.label, params: item.params || (item.iid ? { iid: item.iid } : null) };
    const actions = [
      { label: inToday ? '✓ Aujourd\'hui (retirer)' : 'Aujourd\'hui', primary: !inToday, onClick: () => {
        T.tools ??= [];
        if (inToday) T.tools = T.tools.filter((x) => !(same(x) && x.actId === act.id)); else T.tools.push({ ...entry, actId: act.id });
        save(inToday ? 'Retiré de la séance du jour.' : 'Ajouté à la séance du jour : retrouvez-le dans « Séance du jour ».');
      } }];
    const body = [h('p', null, `« ${item.label} » : un raccourci apparaîtra dans la Séance du jour.`)];
    if (seq?.seances?.length) {
      body.push(h('div', { class: 'field' }, 'Ou le préparer pour une séance de la séquence',
        h('div', { class: 'pinseances' }, seq.seances.map((s) => {
          const has = (s.tools || []).some(same);
          return h('button', { type: 'button', class: `pinseance ${has ? 'on' : ''} ${s.doneAt ? 'done' : ''}`, onClick: () => {
            s.tools ??= [];
            if (has) s.tools = s.tools.filter((x) => !same(x)); else s.tools.push(entry);
            dlg.close(); save(has ? `Retiré de la séance ${s.n}.` : `Prévu pour la séance ${s.n} : il apparaîtra dans la Séance du jour ce jour-là.`);
          } }, h('b', null, `S${s.n}`), h('small', null, s.objectif || s.situation || (s.doneAt ? 'faite' : '—')));
        }))));
    }
    const dlg = openDialog({ title: 'Ajouter à la séance', body, actions: [{ label: 'Fermer' }, ...actions] });
  } }, icon('pin', 18), h('span', { class: 'seapinl' }, on ? (inToday ? 'Dans la séance du jour' : `Prévu S${inSeance.n}`) : 'Ajouter à la séance'));
}

/**
 * 2.8 · Règle 4 de la charte : un outil ouvert depuis la classe (r.latest) s'ouvre sur la carte du jour s'il y en a une,
 * sinon sur son accueil. list : éléments { id, date? , createdAt? } dans l'ordre de création.
 */
export function openToday(r, param, list, dateOf = (x) => x.date || (x.createdAt ? todayISO(new Date(x.createdAt)) : null)) {
  if (!r.latest) return;
  delete r.latest;
  const t = todayISO();
  const x = [...list].reverse().find((y) => dateOf(y) === t);
  if (x) r[param] = x.id;
}

/** Date courte pour les cartes. */
export const today = todayISO;
