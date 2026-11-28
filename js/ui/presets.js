// Préréglages de l'équipe EPS : UN préréglage par OUTIL, valable pour toutes les activités et toutes les classes.
// Rangés dans les réglages (meta « toolPresets »), sauvegardés et synchronisés avec le reste.
// 2.0 : chaque outil déclare son préréglage ici (valeur d'origine, éditeur, résumé) ; Réglages › Préréglages les liste tous,
// avec le même éditeur que la fenêtre « Réglages » de l'outil.
import { app } from '../app.js';

const KEY = 'toolPresets';
const clone = (x) => JSON.parse(JSON.stringify(x));

/** Tous les préréglages enregistrés : { tournoi: {...}, circuit: {...}, … } */
export const toolPresets = () => app.repo?.getMeta(KEY, null) || {};
/** Préréglage d'un outil (copie), ou null s'il n'a jamais été personnalisé. */
export function presetFor(_activityName, tool) {
  const p = toolPresets()[tool];
  return p ? clone(p) : null;
}
export async function savePreset(_activityName, tool, value) {
  await app.repo.setMeta(KEY, { ...clone(toolPresets()), [tool]: clone(value) });
}
/** « Restaurer » : l'outil reprend ses réglages d'origine. */
export async function resetPreset(tool) {
  const all = clone(toolPresets());
  delete all[tool];
  await app.repo.setMeta(KEY, all);
}

/** Registre : outil → { def() valeur d'origine, edit(S, repaint) éditeur, summary(p) résumé d'une ligne }. */
export const PRESETS = {};
export const registerPreset = (tool, spec) => { PRESETS[tool] = spec; };
/** Préréglage effectif : celui de l'équipe s'il existe, complété par les valeurs d'origine. */
export function presetOrDefault(tool) {
  const def = PRESETS[tool]?.def?.() || {};
  return { ...clone(def), ...(presetFor(null, tool) || {}) };
}
