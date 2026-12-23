// Séances gardées des outils « à séance du jour » (Montée de niveau, Test VMA, et les anciennes séances de Mario Kart et Kabaddi).
// L'état en cours est enregistré à chaque geste ; « Nouvelle séance » en garde une copie datée, visible en carte
// sur l'Accueil de l'outil (onglet 🏠), et repart à zéro. Une séance gardée peut être rouverte.
// Rangement : meta partagée `seances:<outil>:<actId|free>` = [{ id, date, savedAt, title, lines, data }].
import { app, go, render } from '../app.js';
import { h, openDialog, toast } from './dom.js';
import { uid, todayISO, fmtDate } from '../util.js';
import { toolScreen, sessionCards, sessionTabs, newSessionBtn } from './kit.js';

const keyOf = (tool, r) => `seances:${tool}:${r.scope === 'act' || r.actId ? r.actId : 'free'}`;
export const archiveOf = (tool, r) => app.repo.getMeta(keyOf(tool, r), null) || [];
const store = (tool, r, list) => app.repo.setMeta(keyOf(tool, r), list);

/** Garde une copie datée de l'état courant. */
export async function archiveSave(tool, r, { data, title, lines = [] }) {
  const list = archiveOf(tool, r);
  list.push({ id: uid(), date: todayISO(), savedAt: Date.now(), title, lines, data: JSON.parse(JSON.stringify(data)) });
  await store(tool, r, list);
}

/**
 * Entrée de menu « Enregistrer la séance et repartir à zéro ».
 * opts : { tool, r, data(), summary(data) → { title, lines }, reset(), empty() }
 */
export function archiveItem(opts) {
  return { label: opts.label || 'Enregistrer la séance et repartir à zéro', disabled: opts.empty?.(), onClick: async () => {
    const data = opts.data();
    await archiveSave(opts.tool, opts.r, { data, ...opts.summary(data) });
    await opts.reset?.();
    render();
    toast('Séance gardée : retrouvez-la dans l’Accueil de l’outil.');
  } };
}

/**
 * 2.5 · Outils avec accueil (Mario Kart, Kabaddi) : les anciennes séances enregistrées (2.3) deviennent des cartes
 * de l'accueil. « Rouvrir » en fait une nouvelle partie (reopen(x) → promesse) et la retire des archives.
 */
export function archivedCards(tool, r, reopen) {
  return [...archiveOf(tool, r)].sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0)).map((x) => ({ id: x.id, date: x.date, title: x.title, lines: x.lines, done: true,
    open: () => openDialog({ title: `${x.title || 'Séance'} · ${fmtDate(x.date)}`, body: h('div', null, (x.lines || []).map((l) => h('p', null, l))),
      actions: [{ label: 'Fermer' }, { label: 'Rouvrir', primary: true, onClick: async () => {
        await store(tool, r, archiveOf(tool, r).filter((y) => y.id !== x.id));
        await reopen(x);
      } }] }),
    remove: async () => { const all = archiveOf(tool, r); const i = all.findIndex((y) => y.id === x.id); all.splice(i, 1); await store(tool, r, all); render();
      toast('Séance supprimée.', { action: 'Annuler', ms: 8000, onAction: async () => { const a2 = archiveOf(tool, r); a2.splice(i, 0, x); await store(tool, r, a2); render(); } }); } }));
}

/**
 * 2.7 · Accueil d'un outil « à séance » (onglet 🏠 Accueil) : « Nouvelle séance », la séance en cours, les séances gardées.
 * opts : { tool, r, title, sub, label (onglet de la séance), menu, restore(data) (promesse), current: { title, lines } | null,
 *          currentData(), clear() (promesse : efface la séance en cours, annulable par restore), newSession: { label, hint, onClick } }
 */
export function archiveScreen(opts) {
  const { tool, r } = opts;
  const list = archiveOf(tool, r);
  const open = (x) => openDialog({ title: `${x.title || 'Séance'} · ${fmtDate(x.date)}`,
    body: h('div', null, (x.lines || []).map((l) => h('p', null, l)), h('p', { class: 'muted small' }, 'Rouvrir remet cette séance dans l\'outil. La séance en cours est d\'abord enregistrée ici, rien n\'est perdu.')),
    actions: [{ label: 'Fermer' }, { label: 'Rouvrir cette séance', primary: true, onClick: async () => {
      if (opts.current) await archiveSave(tool, r, { data: opts.currentData(), ...opts.current });
      const all = archiveOf(tool, r).filter((y) => y.id !== x.id);
      await store(tool, r, all);
      await opts.restore(JSON.parse(JSON.stringify(x.data)));
      go(r.name, { ...r, tab: undefined });
    } }] });
  const items = [
    opts.current ? { id: 'now', date: todayISO(), title: opts.current.title, current: true, lines: opts.current.lines, open: () => go(r.name, { ...r, tab: undefined }),
      remove: async () => { const snap = JSON.parse(JSON.stringify(opts.currentData())); await opts.clear(); render(); // 3.6.2 : la séance en cours se supprime aussi
        toast('Séance en cours supprimée.', { action: 'Annuler', ms: 8000, onAction: async () => { await opts.restore(snap); render(); } }); } } : null,
    ...[...list].sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0)).map((x) => ({ id: x.id, date: x.date, title: x.title, lines: x.lines, done: true, open: () => open(x),
      remove: async () => { const all = archiveOf(tool, r); const i = all.findIndex((y) => y.id === x.id); all.splice(i, 1); await store(tool, r, all); render();
        toast('Séance supprimée.', { action: 'Annuler', ms: 8000, onAction: async () => { const a2 = archiveOf(tool, r); a2.splice(i, 0, x); await store(tool, r, a2); render(); } }); } }))].filter(Boolean);
  const nw = opts.newSession;
  return toolScreen(r, { cls: opts.cls || '', title: opts.title, sub: opts.sub, tabsNode: sessionTabs(r, opts.label), menu: opts.menu, onBack: opts.onBack,
    body: h('div', { class: 'scroll grow listpad insthome', 'data-keep': `ses-${tool}` }, nw ? newSessionBtn(nw.label, nw.hint, nw.onClick) : null,
      sessionCards(items, { empty: 'Pas encore de séance gardée : touchez « Nouvelle séance ».' })) });
}
