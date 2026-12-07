// Google Drive : authentification (Google Identity Services) et accès au fichier de synchro.
// 2.4 : les données vont dans un dossier « PEPS » visible dans « Mon Drive » de CHAQUE utilisateur (son propre compte).
// Autorisation drive.file : PEPS ne voit que les fichiers qu'il a créés lui-même, rien d'autre du Drive.
import { RemoteChangedError } from './engine.js';

/** 2.5 : la session Google a expiré ou a été refusée → pastille « Toucher pour reconnecter » (pas une erreur). */
export class AuthError extends Error {}

const SCOPE = 'https://www.googleapis.com/auth/drive.file';
const FILE_NAME = 'peps-sauvegarde.json';
const FOLDER_NAME = 'PEPS';
const FOLDER_MIME = 'application/vnd.google-apps.folder';
/** Identifiant du projet Google Cloud « PEPS » (public par nature : il identifie l'appli, pas l'utilisateur). */
export const DEFAULT_CLIENT_ID = '436944841202-cdefrun38cqr7htc667hub3esb3reogc.apps.googleusercontent.com';
const API = 'https://www.googleapis.com/drive/v3';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3';

function loadGis() {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts?.oauth2) return resolve();
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('Impossible de joindre Google (hors connexion ?).'));
    document.head.append(s);
  });
}

export class GoogleAuth {
  /** getHint : adresse Google mémorisée (login_hint) pour renouveler le jeton sans choisir le compte. */
  constructor(getClientId, getHint = () => '') {
    this.getClientId = getClientId;
    this.getHint = getHint;
    this.accessToken = null;
    this.expiresAt = 0;
    this.client = null;
    this.clientIdUsed = null;
  }

  hasValidToken() { return !!this.accessToken && Date.now() < this.expiresAt - 30000; }
  invalidate() { this.accessToken = null; this.expiresAt = 0; }

  /**
   * interactive=true : fenêtre Google (geste de l'utilisateur requis) ; le consentement n'est redemandé que si besoin.
   * interactive=false : renouvellement silencieux (prompt 'none') ; échoue (AuthError) s'il faut une action de l'utilisateur.
   */
  async token({ interactive = false } = {}) {
    if (this.hasValidToken()) return this.accessToken;
    const clientId = this.getClientId() || DEFAULT_CLIENT_ID;
    if (!clientId) throw new Error('Identifiant client Google manquant (Réglages › Données).');
    await loadGis();
    if (!this.client || this.clientIdUsed !== clientId) {
      this.clientIdUsed = clientId;
      this.client = google.accounts.oauth2.initTokenClient({ client_id: clientId, scope: SCOPE, callback: () => {} });
    }
    return new Promise((resolve, reject) => {
      this.client.callback = (resp) => {
        if (resp.error) return reject(new AuthError(resp.error_description || resp.error));
        this.accessToken = resp.access_token;
        this.expiresAt = Date.now() + (Number(resp.expires_in) || 3600) * 1000;
        resolve(this.accessToken);
      };
      this.client.error_callback = (err) => reject(new AuthError(err.type === 'popup_closed' ? 'Connexion annulée.' : `Connexion Google impossible (${err.type || 'erreur'}).`));
      const hint = this.getHint();
      this.client.requestAccessToken({ prompt: interactive ? '' : 'none', ...(hint ? { login_hint: hint } : {}) });
    });
  }
}

/** Implémente l'interface attendue par SyncEngine : getRemote() / putRemote(). */
export class DriveApi {
  constructor(auth) { this.auth = auth; }

  async _fetch(url, opts = {}) {
    const token = await this.auth.token();
    const r = await fetch(url, { ...opts, headers: { Authorization: `Bearer ${token}`, ...(opts.headers || {}) } });
    if (r.status === 401) { this.auth.invalidate(); throw new AuthError('Session Google expirée.'); }
    if (r.status === 403) throw new Error('Accès Google Drive refusé (API Drive non activée ou autorisation manquante).');
    if (r.status === 404) this.folderId = null; // dossier « PEPS » supprimé dans le Drive : on le recherchera
    if (!r.ok) throw new Error(`Google Drive : erreur ${r.status}.`);
    return r;
  }

  /** Adresse du compte connecté (sert de login_hint ; l'autorisation drive.file suffit). */
  async email() {
    const r = await this._fetch(`${API}/about?fields=user(emailAddress)`);
    return (await r.json()).user?.emailAddress || '';
  }

  /** Dossier « PEPS » (créé au premier envoi). */
  async _folder(create = false) {
    if (this.folderId) return this.folderId;
    const q = encodeURIComponent(`name='${FOLDER_NAME}' and mimeType='${FOLDER_MIME}' and trashed=false`);
    const r = await this._fetch(`${API}/files?q=${q}&fields=files(id)&orderBy=createdTime&pageSize=5`);
    const { files } = await r.json();
    if (files?.[0]) return (this.folderId = files[0].id);
    if (!create) return null;
    const c = await this._fetch(`${API}/files?fields=id`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: FOLDER_NAME, mimeType: FOLDER_MIME }) });
    return (this.folderId = (await c.json()).id);
  }

  async _find() {
    const folder = await this._folder(false);
    if (!folder) return null;
    const q = encodeURIComponent(`name='${FILE_NAME}' and '${folder}' in parents and trashed=false`);
    const r = await this._fetch(`${API}/files?q=${q}&fields=files(id,md5Checksum,modifiedTime)&orderBy=createdTime&pageSize=5`);
    const { files } = await r.json();
    return files?.[0] || null;
  }

  async getRemote() {
    const f = await this._find();
    if (!f) return { version: null, data: null };
    const r = await this._fetch(`${API}/files/${f.id}?alt=media`);
    const data = await r.json();
    return { version: f.md5Checksum || f.modifiedTime, data };
  }

  async putRemote(data, expectedVersion) {
    const f = await this._find();
    const current = f ? f.md5Checksum || f.modifiedTime : null;
    if (current !== expectedVersion) throw new RemoteChangedError(); // quelqu'un a écrit entre-temps
    const body = JSON.stringify(data);
    if (!f) {
      const b = 'epsboundary' + Math.random().toString(36).slice(2);
      const multipart = `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name: FILE_NAME, parents: [await this._folder(true)] })}\r\n--${b}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${b}--`;
      await this._fetch(`${UPLOAD}/files?uploadType=multipart`, { method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${b}` }, body: multipart });
    } else {
      await this._fetch(`${UPLOAD}/files/${f.id}?uploadType=media`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body });
    }
  }
}
