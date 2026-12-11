// 3.0 · Fiche élève complète : tout ce que PEPS sait d'un élève dans sa classe, en dehors des notes
// (les notes restent dans le résumé de l'année). Logique pure, testée. Aucun texte généré : des faits.
import { forgetCount } from './classes.js';
import { badgesOf } from './arbitre.js';
import { ladderOf, overview } from './ladder.js';
import { palmares } from './results.js';

const ACT_LADDERS = [['tables', 'Tables'], ['rings', 'Rings']];

/** { forgets, absent, inapte, roles: [texte], ladders: [{ act, label, path: [n…] }], tournaments: [{ act, name, rank, of }] } */
export function studentFile(cls, sid) {
  const J = (cls.journal || []).filter((j) => Array.isArray(j.absent));
  const out = {
    forgets: forgetCount(cls, sid),
    absent: J.filter((j) => j.absent.includes(sid)).length,
    inapte: J.filter((j) => (j.inapte || []).includes(sid)).length,
    sessions: J.length,
    roles: [], ladders: [], tournaments: [],
  };
  for (const act of cls.activities || []) {
    for (const b of badgesOf(act.arbitre, sid)) out.roles.push(`${act.name} : ${b.title}`);
    for (const [kind, label] of ACT_LADDERS) {
      const L = act.ladders?.[kind] ? ladderOf(act, kind) : null;
      if (!L?.sessions?.length) continue;
      const row = overview(L, [sid]).rows[0];
      const path = row.cells.filter((c) => c?.n).map((c) => c.n);
      if (path.length) out.ladders.push({ act: act.name, label, path });
    }
    for (const t of palmares(act, sid)) out.tournaments.push({ act: act.name, name: t.name, rank: t.rank, of: t.of });
  }
  return out;
}
