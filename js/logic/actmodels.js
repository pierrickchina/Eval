// 2.1 — Modèles d'activité : un modèle = une activité, avec un onglet par niveau (6e, 5e, 4e, 3e, non précisé).
// Chaque niveau regroupe : les évaluations (modèles d'évaluation existants), les réglages des rôles (Certificat de rôle),
// les critères des équipes / clubs / duos / groupes (même format que le préréglage Équipes), la sécurité et la FPS.
// Stockage : meta 'actModels' = { [clé]: { name, levels: { [niveau]: { roles, teams, secu, fps } } } }.
// Priorité des réglages dans une classe : ceux de l'activité (copiés à sa création) > préréglage de l'outil > valeurs de départ.
export const MODEL_LEVELS = [['6e', '6e'], ['5e', '5e'], ['4e', '4e'], ['3e', '3e'], ['np', 'Non précisé']];
export const actKey = (name) => String(name || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ');
export const levelKey = (lv) => (['6e', '5e', '4e', '3e'].includes(lv) ? lv : 'np');
export const emptyLevel = () => ({ roles: null, teams: null, secu: '', fps: '' });

export function allActModels(repo) { return repo.getMeta('actModels', {}) || {}; }
export function actModelOf(repo, name) { return allActModels(repo)[actKey(name)] || null; }
/** Réglages d'un niveau (avec repli sur « non précisé »), ou null. */
export function actLevel(repo, name, level) {
  const m = actModelOf(repo, name); if (!m) return null;
  const L = m.levels || {};
  const own = L[levelKey(level)] || null, np = L.np || null;
  if (!own && !np) return null;
  const pick = (k) => (own && own[k] != null && own[k] !== '' ? own[k] : np ? np[k] : null);
  return { roles: pick('roles'), teams: pick('teams'), secu: pick('secu') || '', fps: pick('fps') || '' };
}
export async function saveActModel(repo, model) {
  const all = { ...allActModels(repo) };
  all[actKey(model.name)] = model;
  await repo.setMeta('actModels', all);
}
export async function removeActModel(repo, name) {
  const all = { ...allActModels(repo) }; delete all[actKey(name)]; await repo.setMeta('actModels', all);
}
/** Noms d'activité connus : modèles d'activité + modèles d'évaluation (regroupés par activité). */
export function knownActivities(repo) {
  const names = new Map();
  for (const m of repo.list('models')) if (!m.deleted && m.activity) names.set(actKey(m.activity), m.activity.trim());
  for (const m of Object.values(allActModels(repo))) names.set(actKey(m.name), m.name);
  return [...names.values()];
}
/** Modèles d'évaluation d'une activité pour un niveau (np = tous). */
export function evalModelsFor(repo, name, lv) {
  return repo.list('models').filter((m) => !m.deleted && actKey(m.activity) === actKey(name) && (lv === 'np' || !m.levels || m.levels[lv]));
}
/** À la création d'une activité dans une classe : reprend les réglages du niveau de la classe (rôles, équipes). */
export function applyActModel(repo, act, level) {
  const L = actLevel(repo, act.name, level);
  if (!L) return false;
  if (L.teams) act.presets = { ...(act.presets || {}), equipes: JSON.parse(JSON.stringify(L.teams)) };
  if (L.roles?.length && !act.arbitre?.roles?.length) act.arbitre = { ...(act.arbitre || {}), roles: JSON.parse(JSON.stringify(L.roles)).map((r, i) => ({ ...r, id: r.id || `r${i + 1}` })) };
  return true;
}
/** Préréglage d'un outil pour une activité : celui de l'activité s'il existe (2.1). */
export const actPreset = (act, tool, fallback) => (act?.presets?.[tool] ? { ...fallback, ...act.presets[tool] } : fallback);
