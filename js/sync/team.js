// 2.9 · Espace commun de l'équipe EPS.
// Partagé entre collègues : l'AS (inscrits, équipes de compétition, appels) et l'inventaire des raquettes.
// Ces données vont, en plus de la sauvegarde personnelle, dans un fichier commun « PEPS équipe.json »
// (dossier « PEPS — équipe EPS » du Drive de celui qui le crée, partagé avec les collègues), avec la même fusion
// automatique que la synchronisation personnelle. Un Google Sheet « PEPS Appels AS » est refait à chaque synchro.
// Autorisation drive.file : un collègue donne accès aux 2 fichiers en les choisissant (sélecteur Google).
import { SyncEngine, RemoteChangedError } from './engine.js';
import * as AS from '../logic/as.js';
import { studentLabel } from '../data/schema.js';
import { collator } from '../util.js';

const API = 'https://www.googleapis.com/drive/v3';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3';
export const TEAM_FOLDER = 'PEPS — équipe EPS';
export const TEAM_FILE = 'PEPS équipe.json';
export const SHEET_NAME = 'PEPS Appels AS';
const SHEET_MIME = 'application/vnd.google-apps.spreadsheet';
/** Numéro du projet Google Cloud « PEPS » (le début de l'identifiant client) : public. */
export const PROJECT_NUMBER = '436944841202';
/** Clé d'API du sélecteur de fichiers Google : publique, limitée au site de PEPS. Réglages › Données peut la remplacer. */
export const DEFAULT_PICKER_KEY = 'AIzaSyDqM2X1ZP0Li1i-o3PUn_1ywSgHXNyC5SI'; // publique, limitée au site et à l'API Picker

export const teamOf = (repo) => repo.getMeta('team', null);
export const sheetUrl = (team) => `https://docs.google.com/spreadsheets/d/${team.sheetId}/edit`;
/** Ce qui part dans le fichier commun : la classe AS de l'équipe et l'inventaire des raquettes. */
const sharedSelect = (team) => (store, rec) => (store === 'classes' && rec.id === team.asId) || (store === 'freetools' && rec.id === 'meta:raquettesInv');

// ---------- Google Sheet des appels ----------
const fr = (iso) => iso.split('-').reverse().join('/');
const csvCell = (v) => (/[",\n;]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
/**
 * Tableau des appels AS : une ligne par élève (prénom + initiale, classe), une colonne par jour, P ou A.
 * Règle : présent à au moins un appel AS du jour = présent toute la journée (deux professeurs le même jour).
 */
export function appelRows(cls) {
  const ap = AS.appelsOf(cls);
  const dates = [...new Set(ap.map((a) => a.date))].sort();
  const studs = cls.students.filter((s) => s.active !== false && !AS.isPlaceholder(s)).sort((a, b) => collator.compare(studentLabel(a), studentLabel(b)));
  const cell = (s, d) => {
    const L = ap.filter((a) => a.date === d);
    if (L.some((a) => a.present.includes(s.id))) return 'P';
    return L.some((a) => AS.expected(s, a)) ? 'A' : '';
  };
  return [['Élève', 'Classe', ...dates.map(fr), 'Présences'],
    ...studs.map((s) => { const cs = dates.map((d) => cell(s, d)); return [studentLabel(s), s.classe || '', ...cs, String(cs.filter((x) => x === 'P').length)]; })];
}
export const appelCsv = (cls) => appelRows(cls).map((r) => r.map(csvCell).join(',')).join('\n');

// ---------- Fichier commun ----------
/** Même interface que DriveApi (getRemote / putRemote) pour un fichier précis, partagé. */
class TeamFileApi {
  constructor(drive, fileId) { this.d = drive; this.fileId = fileId; }
  async _version() {
    const f = await (await this.d._fetch(`${API}/files/${this.fileId}?fields=md5Checksum,modifiedTime`)).json();
    return f.md5Checksum || f.modifiedTime;
  }
  async getRemote() {
    const version = await this._version();
    const txt = await (await this.d._fetch(`${API}/files/${this.fileId}?alt=media`)).text();
    return { version, data: txt.trim() ? JSON.parse(txt) : null };
  }
  async putRemote(data, expected) {
    if ((await this._version()) !== expected) throw new RemoteChangedError();
    await this.d._fetch(`${UPLOAD}/files/${this.fileId}?uploadType=media`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
  }
}

async function createFile(drive, meta, body, type) {
  const b = 'pepsteam' + Math.random().toString(36).slice(2);
  const multipart = `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: ${type}\r\n\r\n${body}\r\n--${b}--`;
  const r = await drive._fetch(`${UPLOAD}/files?uploadType=multipart&fields=id`, { method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${b}` }, body: multipart });
  return (await r.json()).id;
}

/** Crée l'espace commun à partir de l'AS de cet appareil (celui qui le crée en est le propriétaire). */
export async function createTeam(ctl) {
  const as = AS.mainAS(ctl.repo.list('classes'));
  if (!as) throw new Error('Créez d\'abord l\'AS (accueil › Classes) : c\'est elle qui sera partagée.');
  await ctl.auth.token({ interactive: true });
  const d = ctl.api;
  const folder = await (await d._fetch(`${API}/files?fields=id`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: TEAM_FOLDER, mimeType: 'application/vnd.google-apps.folder' }) })).json();
  const fileId = await createFile(d, { name: TEAM_FILE, parents: [folder.id], mimeType: 'application/json' }, JSON.stringify({ app: 'eps-eval', schema: 1, team: true, records: {} }), 'application/json');
  const sheetId = await createFile(d, { name: SHEET_NAME, parents: [folder.id], mimeType: SHEET_MIME }, appelCsv(as), 'text/csv');
  await ctl.repo.setMeta('team', { folderId: folder.id, fileId, sheetId, asId: as.id, owner: true, at: Date.now() });
  await ctl.repo.setMeta('teamSyncBase', {});
  await teamSync(ctl);
}

/** Le propriétaire invite un collègue (son adresse Google) : le dossier lui est partagé en modification. */
export async function inviteColleague(ctl, email) {
  const team = teamOf(ctl.repo);
  await ctl.auth.token({ interactive: true });
  await ctl.api._fetch(`${API}/files/${team.folderId}/permissions?sendNotificationEmail=true&emailMessage=${encodeURIComponent('Ouvrez PEPS › Réglages › Données › « Rejoindre l\'équipe EPS », puis choisissez les 2 fichiers « PEPS équipe.json » et « PEPS Appels AS ».')}`,
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'user', role: 'writer', emailAddress: email }) });
}

// ---------- Rejoindre : sélecteur de fichiers Google ----------
function loadPicker() {
  return new Promise((resolve, reject) => {
    const ready = () => window.gapi.load('picker', { callback: resolve, onerror: () => reject(new Error('Sélecteur Google indisponible.')) });
    if (window.gapi) return ready();
    const s = document.createElement('script');
    s.src = 'https://apis.google.com/js/api.js';
    s.onload = ready;
    s.onerror = () => reject(new Error('Impossible de joindre Google (hors connexion ?).'));
    document.head.append(s);
  });
}
async function pickFiles(token, key) {
  await loadPicker();
  const P = window.google.picker;
  return new Promise((resolve) => {
    const view = new P.DocsView(P.ViewId.DOCS).setQuery('PEPS').setIncludeFolders(false).setMode(P.DocsViewMode.LIST);
    new P.PickerBuilder().addView(view).enableFeature(P.Feature.MULTISELECT_ENABLED)
      .setOAuthToken(token).setDeveloperKey(key).setAppId(PROJECT_NUMBER).setLocale('fr')
      .setTitle(`Choisissez les 2 fichiers : « ${TEAM_FILE} » et « ${SHEET_NAME} »`)
      .setCallback((d) => { if (d.action === P.Action.PICKED) resolve(d.docs); else if (d.action === P.Action.CANCEL) resolve(null); })
      .build().setVisible(true);
  });
}

/** Un collègue rejoint l'espace commun : il choisit les 2 fichiers, puis son AS rejoint celle de l'équipe. */
export async function joinTeam(ctl) {
  const key = (ctl.repo.getMeta('settings', {}) || {}).googlePickerKey || DEFAULT_PICKER_KEY;
  if (!key) throw new Error('Clé du sélecteur Google absente : Réglages › Données › « Clé du sélecteur de fichiers ».');
  const token = await ctl.auth.token({ interactive: true });
  const docs = await pickFiles(token, key);
  if (!docs) return false;
  const file = docs.find((x) => x.name === TEAM_FILE || /\.json$/i.test(x.name || ''));
  const sheet = docs.find((x) => x.mimeType === SHEET_MIME);
  if (!file || !sheet) throw new Error(`Il faut choisir les 2 fichiers : « ${TEAM_FILE} » et « ${SHEET_NAME} ».`);
  const { data } = await new TeamFileApi(ctl.api, file.id).getRemote();
  const as = (data?.records?.classes || []).find((c) => c.as && !c.deleted);
  if (!as) throw new Error('Ce fichier ne contient pas encore l\'AS de l\'équipe : demandez au collègue qui l\'a créé de synchroniser.');
  await ctl.repo.setMeta('team', { fileId: file.id, sheetId: sheet.id, asId: as.id, owner: false, at: Date.now() });
  await ctl.repo.setMeta('teamSyncBase', {});
  await teamSync(ctl);
  await adoptTeamAS(ctl.repo, as.id);
  return true;
}

/** Après avoir rejoint : les inscrits de l'AS de cet appareil passent dans celle de l'équipe ; l'ancienne va à la corbeille (restaurable). */
export async function adoptTeamAS(repo, asId) {
  const main = repo.get('classes', asId);
  if (!main) return 0;
  let moved = 0;
  for (const c of repo.list('classes').filter((x) => x.as && !x.deleted && x.id !== asId)) {
    const list = (c.students || []).filter((s) => s.active !== false && !AS.isPlaceholder(s)).map(({ id: _i, active: _a, ...x }) => x);
    moved += AS.mergeInscriptions(main, list).added;
    await repo.remove('classes', c.id);
  }
  await repo.save('classes', main);
  return moved;
}

export async function leaveTeam(repo) {
  await repo.setMeta('team', null);
  await repo.setMeta('teamSyncBase', {});
}

/** Synchronise le fichier commun, puis refait le Sheet des appels s'il a changé. Appelé après la synchro personnelle. */
export async function teamSync(ctl) {
  const team = teamOf(ctl.repo);
  if (!team?.fileId) return null;
  const engine = new SyncEngine({ repo: ctl.repo, api: new TeamFileApi(ctl.api, team.fileId), select: sharedSelect(team), baseKey: 'teamSyncBase', lastKey: 'teamLastSync' });
  const res = await engine.run();
  const as = ctl.repo.get('classes', team.asId);
  if (as && team.sheetId) {
    const csv = appelCsv(as);
    if (csv !== ctl.repo.getMeta('teamSheetSig', '')) {
      await ctl.api._fetch(`${UPLOAD}/files/${team.sheetId}?uploadType=media`, { method: 'PATCH', headers: { 'Content-Type': 'text/csv' }, body: csv });
      await ctl.repo.setMeta('teamSheetSig', csv);
    }
  }
  return res;
}
