// Moteur de synchronisation (indépendant de Google) : plan, conflits, fusion.
// Règle d'or : on n'écrase JAMAIS silencieusement une donnée plus récente.
import { now, clone } from '../util.js';
import { DATA_STORES, keyOf } from '../data/repo.js';

export class RemoteChangedError extends Error {}

const stable = (rec) => {
  const { updatedAt: _u, deviceId: _d, ...rest } = rec;
  return JSON.stringify(rest);
};

/** Compare deux jeux d'enregistrements (Map clé→{store,rec}) à partir de la base de dernière synchro. */
export function planSync(local, remote, base) {
  const plan = { toLocal: [], toRemote: [], conflicts: [], same: [] };
  for (const key of new Set([...local.keys(), ...remote.keys()])) {
    const L = local.get(key), R = remote.get(key);
    if (L && !R) { plan.toRemote.push(L); continue; }
    if (R && !L) { plan.toLocal.push(R); continue; }
    // « Identiques » = même contenu, ou même version produite par le même appareil.
    // (Deux appareils différents avec le même horodatage mais un contenu différent ne sont PAS identiques.)
    // 2.5 : même contenu mais tampons différents → on adopte celui du distant (sinon « en attente » pour toujours)
    const sameStamp = L.rec.updatedAt === R.rec.updatedAt;
    if (stable(L.rec) === stable(R.rec) || (sameStamp && L.rec.deviceId === R.rec.deviceId) || (L.rec.deleted && R.rec.deleted)) { (sameStamp ? plan.same : plan.toLocal).push(sameStamp ? L : R); continue; }
    const b = base[key];
    if (b === L.rec.updatedAt) plan.toLocal.push(R);        // seul le distant a changé
    else if (b === R.rec.updatedAt) plan.toRemote.push(L);  // seul le local a changé
    else plan.conflicts.push({ key, store: L.store, local: L.rec, remote: R.rec });
  }
  return plan;
}

/** Fusion fine de deux versions d'une évaluation : cellule par cellule (la plus récente gagne). */
export function mergeEvaluations(a, b, deviceId = a.deviceId) {
  const [newer, older] = a.updatedAt >= b.updatedAt ? [a, b] : [b, a];
  const out = clone(newer);
  // élèves : ceux de la version récente d'abord, puis ceux seulement présents dans l'autre
  const ids = new Set(out.students.map((s) => s.id));
  for (const s of older.students) if (!ids.has(s.id)) out.students.push(clone(s));
  // résultats
  out.results = {};
  const sids = new Set([...Object.keys(a.results || {}), ...Object.keys(b.results || {})]);
  for (const sid of sids) {
    const ra = a.results?.[sid] || {}, rb = b.results?.[sid] || {};
    const cids = new Set([...Object.keys(ra), ...Object.keys(rb)]);
    for (const cid of cids) {
      const ca = ra[cid], cb = rb[cid];
      const win = !ca ? cb : !cb ? ca : (ca.u || 0) >= (cb.u || 0) ? ca : cb;
      (out.results[sid] ??= {})[cid] = clone(win);
    }
  }
  // statuts
  out.status = {};
  out.statusU = {};
  const all = new Set([...Object.keys(a.statusU || {}), ...Object.keys(b.statusU || {}), ...Object.keys(a.status || {}), ...Object.keys(b.status || {})]);
  for (const sid of all) {
    const ua = a.statusU?.[sid] || 0, ub = b.statusU?.[sid] || 0;
    const from = ua >= ub ? a : b;
    if (from.status?.[sid]) out.status[sid] = from.status[sid];
    out.statusU[sid] = Math.max(ua, ub);
  }
  // remarques par élève : la plus récente gagne
  out.notes = {};
  for (const sid of new Set([...Object.keys(a.notes || {}), ...Object.keys(b.notes || {})])) {
    const na = a.notes?.[sid], nb = b.notes?.[sid];
    out.notes[sid] = clone(!na ? nb : !nb ? na : (na.u || 0) >= (nb.u || 0) ? na : nb);
  }
  // auto-évaluations : par élève, la plus récente gagne
  out.selfEval = {};
  for (const sid of new Set([...Object.keys(a.selfEval || {}), ...Object.keys(b.selfEval || {})])) {
    const sa = a.selfEval?.[sid], sb = b.selfEval?.[sid];
    out.selfEval[sid] = clone(!sa ? sb : !sb ? sa : (sa.u || 0) >= (sb.u || 0) ? sa : sb);
  }
  // strictement plus récent que les deux versions fusionnées (même à la même milliseconde)
  out.updatedAt = Math.max(now(), a.updatedAt || 0, b.updatedAt || 0) + 1;
  out.deviceId = deviceId;
  return out;
}

const isIdList = (v) => Array.isArray(v) && v.length > 0 && v.every((x) => x && typeof x === 'object' && x.id != null);
const isObj = (v) => v != null && typeof v === 'object' && !Array.isArray(v);
const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
/** Deux listes d'éléments { id } (une liste vide compte comme telle si l'autre en est une). */
const idLists = (x, y) => Array.isArray(x) && Array.isArray(y) && (isIdList(x) || isIdList(y)) && [x, y].every((l) => !l.length || isIdList(l));
/** Contient une liste d'éléments { id } (séances, tournois, équipes…) : à ne jamais perdre, même sans version commune. */
const holdsList = (v) => isIdList(v) || (isObj(v) && Object.values(v).some(holdsList));

/**
 * 2.8 · Fusion d'une valeur, à tous les niveaux.
 * n = version la plus récente, o = l'autre, p = dernière version commune (undefined si inconnue).
 * Avec p : ce qui n'a changé que d'un côté est repris ; un élément supprimé d'un côté (et pas modifié de l'autre) reste supprimé ;
 *          si les deux ont changé la même chose, la plus récente gagne.
 * Sans p (1re synchro après la mise à jour) : la plus récente gagne, les listes d'éléments sont réunies (rien n'est perdu).
 */
function mergeValue(n, o, p, depth = 0) {
  if (idLists(n, o)) return mergeList(n, o, Array.isArray(p) ? p : undefined, depth);
  if (isObj(n) && isObj(o)) {
    const P = isObj(p) ? p : undefined;
    const out = {};
    for (const k of new Set([...Object.keys(n), ...Object.keys(o)])) {
      const pk = P?.[k];
      if (k in n && k in o) out[k] = mergeValue(n[k], o[k], pk, depth + 1);
      else if (k in n) { if (!(P && k in P && same(n[k], pk))) out[k] = clone(n[k]); } // retiré de l'autre côté sans y avoir touché ici → retiré
      else if (P) { if (!(k in P && same(o[k], pk))) out[k] = clone(o[k]); } // ajouté (ou modifié) de l'autre côté → repris
      else if (depth === 0 || holdsList(o[k])) out[k] = clone(o[k]); // sans version commune : champs absents repris (1er niveau), listes toujours
    }
    return out;
  }
  if (p !== undefined && same(n, p)) return clone(o); // seul l'autre côté a changé
  return clone(n);
}
function mergeList(n, o, p, depth) {
  const byId = (l) => new Map((l || []).map((x) => [x.id, x]));
  const N = byId(n), O = byId(o), P = p ? byId(p) : null;
  const out = [];
  for (const x of n) {
    if (O.has(x.id)) out.push(isObj(x) && isObj(O.get(x.id)) ? mergeValue(x, O.get(x.id), P?.get(x.id), depth + 1) : clone(x));
    else if (!(P?.has(x.id) && same(x, P.get(x.id)))) out.push(clone(x)); // supprimé de l'autre côté, inchangé ici → supprimé
  }
  for (const x of o) {
    if (N.has(x.id)) continue;
    if (!(P?.has(x.id) && same(x, P.get(x.id)))) out.push(clone(x)); // ajouté de l'autre côté (ou modifié alors qu'on l'avait supprimé)
  }
  return out;
}

/**
 * Fusion automatique de deux versions d'un même élément modifié sur deux appareils (plus de fenêtre de conflit).
 * 2.5 : la plus récente gagne, ce qui n'existe que dans l'autre est ajouté.
 * 2.8 : fusion à tous les niveaux (une séance, un tournoi, une équipe… à l'intérieur d'une activité) et, quand l'appareil
 *       connaît la dernière version commune (`ancestor`), les suppressions sont respectées au lieu de réapparaître.
 * Une suppression de l'élément entier plus récente que la modification l'emporte (supprimé partout, restaurable) ; l'inverse aussi.
 */
export function mergeRecords(store, a, b, deviceId, ancestor = null) {
  if (store === 'evaluations' && !a.deleted && !b.deleted) return mergeEvaluations(a, b, deviceId);
  const [newer, older] = (a.updatedAt || 0) >= (b.updatedAt || 0) ? [a, b] : [b, a];
  let out = clone(newer);
  if (!newer.deleted && !older.deleted) {
    const { updatedAt: _u, deviceId: _d, ...P } = ancestor && !ancestor.deleted ? ancestor : {};
    out = mergeValue(newer, older, ancestor && !ancestor.deleted ? P : undefined);
    delete out.deleted;
  }
  out.updatedAt = Math.max(now(), a.updatedAt || 0, b.updatedAt || 0) + 1;
  out.deviceId = deviceId;
  return out;
}

export class SyncEngine {
  /**
   * api : { getRemote() -> {version, data|null}, putRemote(data, expectedVersion) -> newVersion }
   *       putRemote lève RemoteChangedError si le fichier distant a changé entre-temps.
   */
  /** 2.9 : select(store, rec) = ne synchroniser qu'une partie (espace commun de l'équipe) ; baseKey / lastKey = mémoire propre à ce fichier. */
  constructor({ repo, api, select = null, baseKey = 'syncBase', lastKey = 'lastSync' }) {
    this.repo = repo;
    this.api = api;
    this.select = select || (() => true);
    this.baseKey = baseKey;
    this.lastKey = lastKey;
  }

  localMap() {
    const m = new Map();
    for (const s of DATA_STORES) for (const rec of this.repo.all(s)) if (this.select(s, rec)) m.set(keyOf(s, rec.id), { store: s, rec });
    return m;
  }

  static remoteMap(data) {
    const m = new Map();
    for (const s of DATA_STORES) for (const rec of data?.records?.[s] || []) m.set(keyOf(s, rec.id), { store: s, rec });
    return m;
  }

  /**
   * Synchronise. Un élément modifié des deux côtés est fusionné automatiquement (mergeRecords),
   * sauf décision explicite : resolutions = { [clé]: 'local' | 'remote' | 'merge' }.
   * beforeMerge() (facultatif) est attendu avant toute fusion : copie de sécurité.
   */
  async run({ resolutions = null, attempt = 0, beforeMerge = null } = {}) {
    const { version, data } = await this.api.getRemote();
    const remote = SyncEngine.remoteMap(data);
    const local = this.localMap();
    const base = this.repo.getMeta(this.baseKey, {});
    const plan = planSync(local, remote, base);
    if (plan.conflicts.length && beforeMerge) await beforeMerge(plan.conflicts);

    const toLocal = [...plan.toLocal];
    const toRemote = [...plan.toRemote];
    for (const c of plan.conflicts) {
      const choice = resolutions?.[c.key] || 'merge';
      if (choice === 'remote') toLocal.push({ store: c.store, rec: c.remote });
      else if (choice === 'merge') {
        const anc = this.repo.ancestor(c.key); // 2.8 : dernière version commune, si l'appareil la connaît
        const merged = mergeRecords(c.store, c.local, c.remote, this.repo.deviceId, anc && anc.updatedAt === base[c.key] ? anc : null);
        toLocal.push({ store: c.store, rec: merged });
        toRemote.push({ store: c.store, rec: merged });
      } else {
        // « local » : on garde la version locale, qui devient la version commune.
        // Son tampon est avancé pour être strictement plus récent que celui du distant.
        const rec = clone(c.local);
        rec.updatedAt = Math.max(c.local.updatedAt, c.remote.updatedAt) + 1;
        rec.deviceId = this.repo.deviceId;
        toLocal.push({ store: c.store, rec });
        toRemote.push({ store: c.store, rec });
      }
    }

    // Écriture locale (tampons conservés)
    for (const { store, rec } of toLocal) await this.repo.save(store, clone(rec), { keepStamp: true, silent: true });

    // Construction du nouveau fichier distant
    const out = data ? clone(data) : { app: 'eps-eval', schema: 1, records: {} };
    for (const s of DATA_STORES) out.records[s] = out.records[s] || [];
    for (const { store, rec } of toRemote) {
      const arr = out.records[store];
      const i = arr.findIndex((r) => r.id === rec.id);
      if (i >= 0) arr[i] = clone(rec);
      else arr.push(clone(rec));
    }
    out.savedAt = new Date().toISOString();
    out.deviceId = this.repo.deviceId;

    if (toRemote.length || !data) {
      try {
        await this.api.putRemote(out, version);
      } catch (e) {
        if (e instanceof RemoteChangedError && attempt < 2) return this.run({ resolutions, attempt: attempt + 1, beforeMerge: plan.conflicts.length ? null : beforeMerge });
        throw e;
      }
    }

    // Nouvelle base : ce qui est identique des deux côtés après la synchro
    const newBase = {};
    for (const s of DATA_STORES) {
      for (const rec of out.records[s]) {
        const loc = this.repo.get(s, rec.id);
        if (loc && loc.updatedAt === rec.updatedAt) newBase[keyOf(s, rec.id)] = rec.updatedAt;
      }
    }
    await this.repo.setMeta(this.baseKey, newBase);
    await this.repo.keepAncestors(newBase); // 2.8 : version commune de chaque élément, pour la prochaine fusion
    await this.repo.setMeta(this.lastKey, Date.now());
    this.repo._emit({ store: '*', sync: true });
    return { status: 'ok', pulled: toLocal.length, pushed: toRemote.length, merged: plan.conflicts.length };
  }
}
