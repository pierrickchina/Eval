// Contrôleur de synchronisation : état affiché, déclenchement automatique, conflits.
import { app, render, updateSyncChips } from '../app.js';
import { toast } from '../ui/dom.js';
import { debounce, ESSAI } from '../util.js';
import { SyncEngine } from './engine.js';
import { GoogleAuth, DriveApi, AuthError } from './drive.js';
import { makeSafetyCopy } from '../ui/backup.js';
import { emptyDuplicateAS } from '../logic/as.js';
import { teamSync, teamOf } from './team.js';

export class SyncController {
  constructor(repo) {
    this.repo = repo;
    this.lastError = '';
    this.running = false;
    this.auth = new GoogleAuth(() => (repo.getMeta('settings', {}) || {}).googleClientId || '', () => repo.getMeta('driveEmail', ''));
    this.api = new DriveApi(this.auth);
    this.engine = new SyncEngine({ repo, api: this.api });
    this.schedule = debounce(() => this.syncNow(), 4000);

    repo.onChange((info) => {
      updateSyncChips();
      if (info?.sync) return; // fin d'une synchro : ne pas relancer
      if (this.connected && ((repo.getMeta('settings', {}) || {}).autoSync !== false)) {
        this.schedule();
        if (app.syncState === 'synced') this.setState('pending');
      }
    });
    window.addEventListener('online', () => { if (this.connected) this.syncNow(); else this.setState('local'); });
    window.addEventListener('offline', () => { if (this.connected) this.setState('offline'); });
    setInterval(() => { if (this.connected && navigator.onLine && ((repo.getMeta('settings', {}) || {}).autoSync !== false)) this.syncNow(); }, 5 * 60 * 1000);
    this.setState(this.connected ? (navigator.onLine ? (repo.pendingCount() ? 'pending' : 'synced') : 'offline') : 'local');
    // 2.4 : à l'ouverture de l'appli, et quand on la quitte (écran éteint, autre appli), on synchronise si possible
    if (this.connected && navigator.onLine) setTimeout(() => this.syncNow(), 2500);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && this.connected && repo.pendingCount()) this.syncNow(); });
  }

  /** Se déconnecter : les données restent dans l'appareil et dans le Drive, la synchronisation s'arrête. */
  async disconnect() {
    try { if (this.auth.accessToken && window.google?.accounts?.oauth2) google.accounts.oauth2.revoke(this.auth.accessToken, () => {}); } catch { /* */ }
    this.auth.invalidate();
    await this.repo.setMeta('driveConnected', false);
    this.setState('local');
    toast('Déconnecté de Google Drive. Vos données restent dans la tablette et dans votre Drive.');
    render();
  }

  get connected() { return !ESSAI && !!this.repo.getMeta('driveConnected'); } // 2.9.1 : jamais de synchro dans la version d'essai

  setState(s) {
    app.syncState = s;
    updateSyncChips();
  }

  statusText() {
    return { local: 'Local uniquement (non connecté à Google Drive)', synced: 'Synchronisé', pending: 'Modifications en attente', syncing: 'Synchronisation en cours…', error: 'Erreur de synchronisation', offline: 'Hors connexion — modifications conservées', reconnect: 'Session Google à renouveler — touchez la pastille' }[app.syncState];
  }

  async connect() {
    if (ESSAI) { toast('Version d\'essai : pas de connexion à Google Drive, pour ne jamais mélanger avec vos vraies données.', { ms: 8000 }); return; }
    try {
      await this.auth.token({ interactive: true });
      await this.repo.setMeta('driveConnected', true);
      try { await this.repo.setMeta('driveEmail', await this.api.email()); } catch { /* sans adresse : simple choix du compte la prochaine fois */ }
      toast('Connecté à Google Drive.');
      await this.syncNow({ manual: true });
    } catch (e) {
      this.lastError = e.message;
      toast(e.message, { ms: 8000 });
      this.setState(this.connected ? 'error' : 'local');
      render();
    }
  }

  async syncNow({ manual = false } = {}) {
    if (this.running || !this.connected) return;
    if (!navigator.onLine) { this.setState('offline'); if (manual) toast('Hors connexion : les modifications sont conservées et partiront au retour du réseau.'); return; }
    this.running = true;
    this.lastError = '';
    this.setState('syncing');
    try {
      if (!this.auth.hasValidToken()) await this.auth.token({ interactive: false }); // 2.5 : renouvellement silencieux
      // 2.5 : un élément modifié sur deux appareils est fusionné tout seul ; copie de sécurité juste avant
      const res = await this.engine.run({ beforeMerge: () => makeSafetyCopy('avant une fusion de synchronisation') });
      // 2.9 : puis l'espace commun de l'équipe EPS (AS, raquettes) et le Sheet des appels
      if (teamOf(this.repo)) { const t = await teamSync(this); if (t?.pulled) res.pulled += t.pulled; }
      // 2.7.1 : une AS vide créée sur un autre appareil avant sa première synchro est retirée (restaurable)
      for (const c of emptyDuplicateAS(this.repo.list('classes'))) await this.repo.remove('classes', c.id);
      this.setState(this.repo.pendingCount() ? 'pending' : 'synced');
      if (res.pulled) render();
      if (manual) toast(`Synchronisation terminée (${res.pushed} envoyé(s), ${res.pulled} reçu(s)${res.merged ? `, ${res.merged} fusionné(s)` : ''}).`);
    } catch (e) {
      if (e instanceof AuthError) { this.lastError = ''; this.setState('reconnect'); if (manual) toast('Session Google à renouveler : touchez la pastille orange « Toucher pour reconnecter ».', { ms: 6000 }); return; }
      this.lastError = e.message;
      this.setState('error');
      if (manual) toast(e.message, { ms: 8000 });
    } finally {
      this.running = false;
      if (app.route.name === 'settings') render();
    }
  }
}
