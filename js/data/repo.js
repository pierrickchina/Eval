// Dépôt de données : cache mémoire + écriture immédiate dans le stockage local.
// Chaque enregistrement porte updatedAt + deviceId (utilisés pour la synchronisation).
import { uid, now, clone } from '../util.js';
import { SCHEMA_VERSION } from './schema.js';

export const DATA_STORES = ['models', 'classes', 'evaluations', 'freetools'];
export const keyOf = (store, id) => `${store}:${id}`;
// v1.12 : réglages « partagés » (préréglages, circuits, compteurs d'outils, favoris…) recopiés dans un enregistrement
// freetools {type:'meta'} pour partir dans la sauvegarde et la synchronisation Drive. Les clés propres à l'appareil restent locales.
export const LOCAL_META = new Set(['deviceId', 'syncBase', 'teamSyncBase', 'teamLastSync', 'teamSheetSig', 'lastSync', 'driveConnected', 'driveEmail', 'safetyBackup', 'safetyBackups', 'deviceName', 'lastBackup', 'appVersion', 'levelRule', 'libraryVersion', 'tourDone', 'mig112']);
export const metaRecId = (key) => `meta:${key}`;
const isMetaRec = (name, rec) => name === 'freetools' && rec?.type === 'meta';

export class Repo {
  constructor(store) {
    this.store = store;
    this.data = Object.fromEntries(DATA_STORES.map((s) => [s, new Map()]));
    this.meta = new Map();
    this.listeners = new Set();
    this._queue = Promise.resolve();
    this.deviceId = null;
    this.ancestors = new Map(); // 2.8 : clé « store:id » → dernière version synchronisée (voir sync/engine.js)
  }

  async init() {
    await this.store.open();
    for (const s of DATA_STORES) for (const r of await this.store.getAll(s)) this.data[s].set(r.id, r);
    for (const r of await this.store.getAll('meta')) this.meta.set(r.id, r.value);
    for (const r of await this.store.getAll('ancestors').catch(() => [])) this.ancestors.set(r.id, r.rec);
    if (!this.meta.has('deviceId')) await this.setMeta('deviceId', uid());
    this.deviceId = this.meta.get('deviceId');
    // réglages arrivés par la synchro / l'import : la copie « enregistrement » fait foi
    for (const r of this.data.freetools.values()) if (r.type === 'meta' && !r.deleted && JSON.stringify(this.meta.get(r.key)) !== JSON.stringify(r.value)) { this.meta.set(r.key, clone(r.value)); this._write(() => this.store.put('meta', { id: r.key, value: r.value })); }
    // migration : réglages partagés jamais recopiés
    for (const [k, v] of this.meta) if (!LOCAL_META.has(k) && !this.data.freetools.has(metaRecId(k))) this.save('freetools', { id: metaRecId(k), type: 'meta', key: k, value: clone(v) }, { silent: true });
    return this;
  }

  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  _emit(info) {
    for (const fn of this.listeners) fn(info);
  }

  // Les écritures démarrent IMMÉDIATEMENT (IndexedDB exécute les transactions dans leur ordre de création) :
  // rien n'attend dans une file au moment où la page se ferme. flush() attend la fin de toutes les écritures.
  _write(fn) {
    let p;
    try { p = Promise.resolve(fn()); } catch (e) { p = Promise.reject(e); }
    this._queue = this._queue.then(() => p, () => p).catch(() => {});
    // 2.8 : un enregistrement raté (mémoire pleine, navigation privée…) est signalé au lieu d'être perdu en silence
    p.catch((e) => { console.error('Enregistrement impossible :', e); this.onWriteError?.(e); });
    return p;
  }
  flush() { return this._queue; }

  all(name) { return [...this.data[name].values()]; }
  list(name) { return this.all(name).filter((r) => !r.deleted); }
  get(name, id) { return this.data[name].get(id) || null; }

  /** Enregistre (met à jour updatedAt/deviceId sauf keepStamp). */
  save(name, rec, { keepStamp = false, silent = false } = {}) {
    if (!keepStamp) {
      rec.updatedAt = now();
      rec.deviceId = this.deviceId;
    }
    this.data[name].set(rec.id, rec);
    if (isMetaRec(name, rec) && keepStamp) { // réglage reçu (synchro / import) : on l'applique
      if (rec.deleted) this.meta.delete(rec.key); else this.meta.set(rec.key, clone(rec.value));
      const k = rec.key, v = rec.value, del = rec.deleted;
      this._write(() => (del ? this.store.delete('meta', k) : this.store.put('meta', { id: k, value: v })));
    }
    if (!silent) this._emit({ store: name, id: rec.id });
    return this._write(() => this.store.put(name, rec));
  }

  remove(name, id) {
    const rec = this.get(name, id);
    if (!rec) return Promise.resolve();
    rec.deleted = true;
    return this.save(name, rec);
  }

  restore(name, id) {
    const rec = this.get(name, id);
    if (!rec) return Promise.resolve();
    delete rec.deleted;
    return this.save(name, rec);
  }

  getMeta(key, def = null) { return this.meta.has(key) ? this.meta.get(key) : def; }
  setMeta(key, value) {
    this.meta.set(key, value);
    const p = this._write(() => this.store.put('meta', { id: key, value }));
    if (!LOCAL_META.has(key)) this.save('freetools', { id: metaRecId(key), type: 'meta', key, value: clone(value) }, { silent: true });
    return p;
  }
  removeMeta(key) {
    this.meta.delete(key);
    const p = this._write(() => this.store.delete('meta', key));
    const rec = this.get('freetools', metaRecId(key));
    if (rec) { rec.deleted = true; delete rec.value; this.save('freetools', rec, { silent: true }); }
    return p;
  }

  /** 2.8 · Dernière version synchronisée d'un élément (clé « store:id »), ou null. */
  ancestor(key) { return this.ancestors.get(key) || null; }
  /** 2.8 · Après une synchro : garde une copie de chaque élément synchronisé dont la version a changé. */
  async keepAncestors(base) {
    for (const [key, stamp] of Object.entries(base)) {
      if (this.ancestors.get(key)?.updatedAt === stamp) continue;
      const [s, ...rest] = key.split(':'); const rec = this.get(s, rest.join(':'));
      if (!rec || rec.updatedAt !== stamp) continue;
      const copy = clone(rec);
      this.ancestors.set(key, copy);
      await this._write(() => this.store.put('ancestors', { id: key, rec: copy }));
    }
  }

  /** Nombre d'enregistrements modifiés depuis la dernière synchronisation. */
  pendingCount() {
    const base = this.getMeta('syncBase', {});
    let n = 0;
    for (const s of DATA_STORES) for (const r of this.data[s].values()) if (base[keyOf(s, r.id)] !== r.updatedAt) n++;
    return n;
  }

  // ---- Sauvegarde JSON complète ----
  // (les préférences de l'appareil, rangées dans localStorage, voyagent avec la sauvegarde depuis la 2.2)

  exportAll() {
    return {
      app: 'eps-eval',
      schema: SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      deviceId: this.deviceId,
      deviceName: this.getMeta('deviceName', null) || null, // 2.3 : « Tablette », « Téléphone »… (affiché à la réception)
      models: this.all('models').map(clone),
      classes: this.all('classes').map(clone),
      evaluations: this.all('evaluations').map(clone),
      freetools: this.all('freetools').map(clone),
      prefs: readPrefs(), // 2.2 : réglages d'affichage de l'appareil (zoom, chrono, volets repliés…)
    };
  }

  /**
   * mode 'merge'  : ajoute ce qui manque ; remplace seulement par une version PLUS RÉCENTE ;
   *                 ne remplace jamais une donnée locale plus récente.
   * mode 'replace': efface tout puis restaure la sauvegarde (action explicite de l'utilisateur).
   */
  async importAll(obj, { mode = 'merge' } = {}) {
    if (!obj || obj.app !== 'eps-eval') throw new Error("Ce fichier n'est pas une sauvegarde de l'application.");
    if (obj.schema > SCHEMA_VERSION) throw new Error('Sauvegarde créée par une version plus récente de l\'application.');
    const report = { added: 0, updated: 0, keptLocal: 0, total: 0 };
    if (mode === 'replace') {
      for (const s of DATA_STORES) {
        this.data[s].clear();
        await this._write(() => this.store.clear(s));
      }
    }
    for (const s of DATA_STORES) {
      for (const rec of obj[s] || []) {
        report.total++;
        const loc = this.get(s, rec.id);
        if (!loc) {
          await this.save(s, clone(rec), { keepStamp: true, silent: true });
          report.added++;
        } else if ((rec.updatedAt || 0) > (loc.updatedAt || 0)) {
          await this.save(s, clone(rec), { keepStamp: true, silent: true });
          report.updated++;
        } else if (rec.updatedAt !== loc.updatedAt) report.keptLocal++;
      }
    }
    writePrefs(obj.prefs, mode === 'replace');
    this._emit({ store: '*' });
    return report;
  }
}

// ---------- 2.2 : préférences de l'appareil dans la sauvegarde ----------
/** Clés localStorage passagères : jamais sauvegardées (route en cours, verrou du mode élève). */
const PREF_SKIP = /^eps-(route|last-route|resume|selfeval-lock|lock)/;
export function readPrefs(ls = globalThis.localStorage) {
  const out = {};
  try {
    for (let i = 0; i < ls.length; i++) { const k = ls.key(i); if (k && k.startsWith('eps-') && !PREF_SKIP.test(k)) out[k] = ls.getItem(k); }
  } catch { /* pas de stockage local (tests) */ }
  return out;
}
/** Restaure les préférences : en remplacement, toutes ; en fusion, seulement celles absentes de l'appareil. */
export function writePrefs(prefs, replace = false, ls = globalThis.localStorage) {
  if (!prefs || typeof prefs !== 'object') return 0;
  let n = 0;
  try {
    for (const [k, v] of Object.entries(prefs)) {
      if (!k.startsWith('eps-') || PREF_SKIP.test(k) || typeof v !== 'string') continue;
      if (replace || ls.getItem(k) == null) { ls.setItem(k, v); n++; }
    }
  } catch { /* pas de stockage local (tests) */ }
  return n;
}
