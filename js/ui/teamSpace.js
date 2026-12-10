// 2.9 · Réglages › Données : espace commun de l'équipe EPS (créer, inviter, rejoindre, quitter).
import { app, render } from '../app.js';
import { h, btn, toast, openDialog, confirmDialog } from './dom.js';
import { teamOf, sheetUrl, createTeam, inviteColleague, joinTeam, leaveTeam, TEAM_FILE, SHEET_NAME, DEFAULT_PICKER_KEY } from '../sync/team.js';

const run = async (label, fn) => {
  try { await fn(); render(); } catch (e) { toast(`${label} : ${e.message || e}`, { ms: 9000 }); render(); }
};

function inviteDialog(ctl) {
  const inp = h('input', { type: 'email', placeholder: 'adresse Google du collègue', style: { width: '100%' } });
  openDialog({ title: 'Inviter un collègue', body: [h('p', { class: 'muted small' }, 'Le dossier « PEPS — équipe EPS » lui est partagé : il reçoit un courriel de Google avec la marche à suivre.'), inp],
    actions: [{ label: 'Annuler' }, { label: 'Inviter', primary: true, onClick: () => {
      const email = inp.value.trim();
      if (!/^\S+@\S+\.\S+$/.test(email)) { toast('Adresse incomplète.'); return false; }
      run('Invitation', async () => { await inviteColleague(ctl, email); toast(`Invitation envoyée à ${email}.`); });
      return true;
    } }] });
}

export function teamBlock(ctl) {
  const team = teamOf(app.repo);
  const settings = app.repo.getMeta('settings', {}) || {};
  const last = app.repo.getMeta('teamLastSync', 0);
  const what = 'Inscrits de l\'AS, équipes de compétition, appels AS et état des raquettes';
  const keyField = h('label', { class: 'field', style: { marginTop: '10px' } }, 'Clé du sélecteur de fichiers Google (pour rejoindre)',
    h('input', { type: 'text', value: settings.googlePickerKey || '', placeholder: DEFAULT_PICKER_KEY ? 'clé intégrée à PEPS' : 'AIza…', onChange: (e) => app.repo.setMeta('settings', { ...(app.repo.getMeta('settings', {}) || {}), googlePickerKey: e.target.value.trim() }) }));
  return h('div', { class: 'kblock teamspace' }, h('div', { class: 'ktitle' }, 'Équipe EPS · espace commun'),
    !ctl?.connected ? h('p', { class: 'muted small' }, `${what} : communs à tous les collègues. Connectez-vous d'abord à Google Drive.`)
      : !team ? [
        h('p', { class: 'muted small', style: { margin: '4px 0 8px' } }, `${what} deviennent communs à tous les collègues, avec un Google Sheet « ${SHEET_NAME} » tenu à jour. Une seule personne crée l'espace, les autres le rejoignent.`),
        h('div', { class: 'row wrap' },
          btn('Rejoindre l\'équipe EPS', { icon: 'teams', cls: 'primary', onClick: () => run('Rejoindre', async () => { if (await joinTeam(ctl)) toast('Espace commun rejoint : l\'AS est maintenant celle de l\'équipe.'); }) }),
          btn('Créer l\'espace de l\'équipe', { icon: 'plus', onClick: async () => {
            if (!(await confirmDialog(`Un dossier « PEPS — équipe EPS » est créé dans votre Drive, avec « ${TEAM_FILE} » et le Sheet « ${SHEET_NAME} ». Vous y inviterez ensuite vos collègues. Créer ?`, 'Créer'))) return;
            run('Création', async () => { await createTeam(ctl); toast('Espace commun créé. Invitez maintenant vos collègues.'); });
          } })),
        keyField]
        : [
          h('p', { class: 'muted small', style: { margin: '4px 0 8px' } }, `${what} : communs à l'équipe${last ? ` · dernière synchro ${new Date(last).toLocaleString('fr-FR')}` : ''}. Le Sheet est refait par PEPS : n'y écrivez pas à la main.`),
          h('div', { class: 'row wrap' },
            h('a', { class: 'btn', href: sheetUrl(team), target: '_blank', rel: 'noopener' }, `Ouvrir « ${SHEET_NAME} »`),
            team.owner ? btn('Inviter un collègue', { icon: 'plus', onClick: () => inviteDialog(ctl) }) : null,
            btn('Quitter l\'espace commun', { cls: 'soft', onClick: async () => {
              if (!(await confirmDialog('Ne plus partager l\'AS et les raquettes avec l\'équipe sur cet appareil ? Vos données restent ici et dans le fichier commun.', 'Quitter'))) return;
              run('Quitter', async () => { await leaveTeam(app.repo); toast('Espace commun quitté.'); });
            } }))]);
}
