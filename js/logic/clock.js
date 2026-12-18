// Temps des outils (2.0) : un seul format d'affichage et un seul chronomètre enregistrable pour toute l'application.
// Fonctions pures (testées) ; l'affichage et le battement sont dans ui/kit.js.

/** mm:ss (h:mm:ss au-delà d'une heure). Un décompte (up = false) arrondit vers le haut : 00:01 reste jusqu'à zéro. */
export function clockText(ms, up = true) {
  const s = Math.max(0, up ? Math.floor(ms / 1000) : Math.ceil(ms / 1000));
  const h2 = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const p2 = (n) => String(n).padStart(2, '0');
  return h2 ? `${h2}:${p2(m)}:${p2(sec)}` : `${p2(m)}:${p2(sec)}`;
}

/** Instant de référence : l'heure passée en paramètre si c'en est une vraie (horodatage), sinon maintenant.
 *  Garde-fou : une fonction passée à forEach reçoit un index (0, 1…) en 2e argument, jamais une heure. */
const at = (t) => (typeof t === 'number' && t > 1e12 ? t : Date.now());

/** Chronomètre enregistrable { base, startedAt } : juste même si l'écran se verrouille (on part de l'heure). */
export const clk = {
  make: () => ({ base: 0, startedAt: null }),
  ms: (c, t) => (c?.base || 0) + (c?.startedAt ? Math.max(0, at(t) - c.startedAt) : 0),
  on: (c) => !!c?.startedAt,
  start(c, t) { if (!c.startedAt) c.startedAt = at(t); },
  pause(c, t) { if (c.startedAt) { c.base = clk.ms(c, t); c.startedAt = null; } },
  toggle(c, t) { if (c.startedAt) clk.pause(c, t); else clk.start(c, t); },
  reset(c) { c.base = 0; c.startedAt = null; },
  /** Décompte de `total` ms : s'arrête pile à zéro. Vrai au moment où le temps est atteint. */
  ended(c, total, t) { if (c.startedAt && clk.ms(c, t) >= total) { c.base = total; c.startedAt = null; return true; } return false; },
};

/** 3.3 · Seuils proportionnels à la durée : orange à 15 min ou au quart (le plus court), rouge à 5 min ou au dixième. */
export const warnAt = (duration) => Math.min(15 * 60000, duration * 0.25);
export const alertAt = (duration) => Math.min(5 * 60000, duration * 0.1);
/** Minuteur jusqu'à une heure (« 10:42 ») : durée = heure visée − maintenant ; null si l'heure est passée. */
export function untilMs(hhmm, t = Date.now()) {
  const [H, M] = String(hhmm || '').split(':').map((x) => parseInt(x, 10));
  if (!Number.isFinite(H) || !Number.isFinite(M)) return null;
  const d = new Date(t); d.setHours(H, M, 0, 0);
  const ms = d.getTime() - t;
  return ms > 0 ? ms : null;
}
