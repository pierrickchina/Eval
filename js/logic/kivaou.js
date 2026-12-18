// Kivaou (course d'orientation) : groupes partis, minuteurs, retours, résultats (balises) et bilan.
// Données rangées dans l'activité : act.kivaou = { settings, sessions: [{ id, date, groups: [groupe] }] }.
// Groupe : { id, n, form, sids: [], course: id du parcours, start: ms | null, end: ms | null, found, sought, maxMin, note? }.
// 3.1 : six formes de course (libre, défi, répartition, mass start, relais, évaluation) ; chaque parcours a ses balises ET son temps.
import { uid, now } from '../util.js';

/** Les six formes de course (ordre d'affichage). */
export const FORMS = [
  { k: 'libre', label: 'Libre' },
  { k: 'defi', label: 'Défi' },
  { k: 'repart', label: 'Répartition' },
  { k: 'mass', label: 'Mass start' },
  { k: 'relais', label: 'Relais' },
  { k: 'eval', label: 'Évaluation' },
];
export const formLabel = (k) => FORMS.find((f) => f.k === k)?.label || 'Libre';

/** Spécialités du relais : l'ordre se choisit à la création ; mêmes temps et balises pour les deux circuits. */
export const LEGS_DEFAULT = [
  { k: 'sprint', label: 'Sprint', color: '#d64545', maxMin: 8, balises: 4 },
  { k: 'distance', label: 'Distance', color: '#2f6fd1', maxMin: 12, balises: 4 },
  { k: 'orientation', label: 'Orientation', color: '#2e9e5b', maxMin: 12, balises: 6 },
];
/** Ancien relais (avant 3.1) : orientation, sprint, distance, dans cet ordre. */
export const RELAY_LEGS = [{ k: 'orientation', label: 'Orientation', color: '#2e9e5b' }, { k: 'sprint', label: 'Sprint', color: '#d64545' }, { k: 'distance', label: 'Distance', color: '#2f6fd1' }];

const P = (id, form, name, balises, maxMin, extra = {}) => ({ id, form, name, balises, maxMin, ...extra });
/** Parcours préréglés de chaque forme (modifiables dans les réglages, communs à l'équipe par le préréglage). */
export const COURSES_DEFAULT = [
  P('A', 'libre', 'Boucle A', 6, 20), P('B', 'libre', 'Boucle B', 6, 20), P('C', 'libre', 'Boucle C', 6, 20),
  P('defi', 'defi', 'Défi', 4, 12),
  P('rA', 'repart', 'Parcours A', 10, 20, { common: 5 }), P('rB', 'repart', 'Parcours B', 10, 20, { common: 5 }), P('rC', 'repart', 'Parcours C', 10, 20, { common: 5 }),
  P('m1', 'mass', 'Parcours 1', 8, 12), P('m2', 'mass', 'Parcours 2', 10, 15), P('m3', 'mass', 'Parcours 3', 11, 12),
  P('relais1', 'relais', 'Relais n°1', 0, 0), P('relais2', 'relais', 'Relais n°2', 0, 0),
  P('eA1', 'eval', 'Boucle A1', 5, 12, { loop: 'A' }), P('eA2', 'eval', 'Boucle A2', 5, 12, { loop: 'A' }),
  P('eB1', 'eval', 'Boucle B1', 6, 15, { loop: 'B' }), P('eB2', 'eval', 'Boucle B2', 6, 15, { loop: 'B' }),
  P('eC', 'eval', 'Boucle C', 8, 18, { loop: 'C' }),
];
export const MASS_MIN = 4; // mass start : au moins 4 balises par duo

export const KV_DEFAULT = {
  maxMin: 20, // temps maximum d'un groupe libre sans parcours (minutes)
  malusMin: 2, // malus par balise manquée (minutes)
  grouped: false, // départ groupé : un GO pour toute la classe
  courses: COURSES_DEFAULT,
  legs: LEGS_DEFAULT,
};
export const WARN_MS = [2 * 60000, 60000]; // orange à 2 min, rouge à 1 min

const clone = (x) => JSON.parse(JSON.stringify(x));
/**
 * 3.1 · Mise à niveau des réglages (sans rien perdre) : chaque parcours reçoit sa forme et son temps ;
 * les formes sans aucun parcours reçoivent ceux de départ ; les spécialités du relais sont ajoutées.
 */
export function normalizeSettings(S) {
  S.courses ??= [];
  for (const c of S.courses) {
    c.form ??= c.id === 'defi' ? 'defi' : 'libre';
    c.maxMin ??= S.maxMin || 20;
  }
  for (const f of FORMS) if (!S.courses.some((c) => c.form === f.k)) S.courses.push(...clone(COURSES_DEFAULT.filter((c) => c.form === f.k)));
  S.legs ??= clone(LEGS_DEFAULT);
  S.maxMin ??= 20; S.malusMin ??= 2;
  return S;
}

export function kivaouOf(act, defaults = KV_DEFAULT) {
  act.kivaou ??= { settings: clone(defaults), sessions: [] };
  normalizeSettings(act.kivaou.settings);
  return act.kivaou;
}
/** Séance du jour (créée au besoin). */
export function todaySession(K, date) {
  let s = K.sessions.find((x) => x.date === date);
  if (!s) { s = { id: uid(), date, groups: [], createdAt: now() }; K.sessions.push(s); }
  return s;
}
export const courseOf = (K, id) => K.settings.courses.find((c) => c.id === id) || { id, name: id ? '?' : 'Sans parcours', balises: 0, form: 'libre' };
export const coursesOf = (K, form) => K.settings.courses.filter((c) => (c.form || 'libre') === form);
/** Forme d'un groupe (les groupes d'avant 3.1 n'en ont pas). */
export const formOf = (g) => g.form || (g.pair ? 'defi' : g.rep ? 'repart' : g.relay ? 'relais' : 'libre');
/** Relais 3.1 (ordre choisi, un STOP lance le suivant) ; les anciens relais restent des groupes simples. */
export const isLegRelay = (g) => Array.isArray(g.order);
export const isDuoGroup = (g) => Array.isArray(g.duos);

export function addGroup(K, s, sids, course, extra = {}) {
  const crs = courseOf(K, course);
  const g = { id: uid(), n: (Math.max(0, ...s.groups.map((x) => x.n)) + 1), form: extra.form || crs.form || 'libre', sids: sids.slice(), course: course || null, start: null, end: null, found: null,
    sought: crs.balises || null, maxMin: crs.maxMin || K.settings.maxMin, ...extra };
  s.groups.push(g);
  return g;
}
/** Défi : deux groupes liés (même parcours, un seul GO, un STOP chacun). */
export function addDuel(K, s, sidsA, sidsB, course) {
  const pair = uid();
  return [addGroup(K, s, sidsA, course, { pair, form: 'defi' }), addGroup(K, s, sidsB, course, { pair, form: 'defi' })];
}
export const partnerOf = (s, g) => (g.pair ? s.groups.find((x) => x.pair === g.pair && x !== g) || null : null);
/** Un groupe est « rentré » pour l'affichage quand lui (et son adversaire de défi) est arrivé. */
export const settled = (s, g) => !!g.end && (!partnerOf(s, g) || !!partnerOf(s, g).end);

// ---------- Duos : répartition et mass start (un chrono commun, un STOP par duo) ----------
/** Duos dans l'ordre de sélection ; un élève restant rejoint le dernier duo (trio). */
export function duosOf(sids) {
  const out = [];
  for (let i = 0; i < sids.length; i += 2) out.push(sids.slice(i, i + 2));
  if (out.length > 1 && out.at(-1).length === 1) out.at(-2).push(...out.pop());
  return out;
}
/** Mass start : partage des balises entre les duos, au moins 4 chacun (9 → 5 et 4, jamais 6 et 3). */
export function splitBalises(n, k = 2) {
  if (k <= 1) return [n];
  const base = Math.floor(n / k), rest = n % k;
  const out = Array.from({ length: k }, (_, i) => base + (i < rest ? 1 : 0));
  return out;
}
/** Change la part d'un duo (mass start) : l'autre duo prend le reste ; chacun garde au moins 4 balises. */
export function setShare(g, i, v, min = MASS_MIN) {
  const total = g.dsought.reduce((a, b) => a + b, 0);
  const others = g.dsought.length - 1;
  const val = Math.max(min, Math.min(total - min * others, v));
  if (others === 1) { g.dsought[i] = val; g.dsought[1 - i] = total - val; }
  else g.dsought[i] = val;
  for (let j = 0; j < g.dfound.length; j++) if (g.dfound[j] != null) g.dfound[j] = Math.min(g.dfound[j], g.dsought[j]);
}
/** Répartition (5 balises communes + 5 par duo) ou mass start (balises partagées entre les duos). */
export function addDuoGroup(K, s, sids, course, form) {
  const crs = courseOf(K, course);
  const duos = duosOf(sids);
  const extra = { form, duos, dend: duos.map(() => null), dfound: duos.map(() => null) };
  if (form === 'mass') extra.dsought = splitBalises(crs.balises || MASS_MIN * duos.length, duos.length);
  else { const common = crs.common ?? 5; extra.csought = common; extra.cfound = null; extra.dsought = duos.map(() => Math.max(0, (crs.balises || 10) - common)); }
  return addGroup(K, s, duos.flat(), course, extra);
}
/** Ancienne répartition (2.3) : plusieurs équipes liées par un même identifiant. */
export const REP_BALISES = 10;
export const batchOf = (s, g) => (g.rep ? s.groups.filter((x) => x.rep === g.rep) : [g]);
export function addRepartition(K, s, teams) {
  const rep = uid();
  return teams.map((t) => {
    const duos = duosOf(t.sids);
    return addGroup(K, s, duos.flat(), t.course, { form: 'repart', rep, duos, dend: duos.map(() => null), sought: REP_BALISES });
  });
}
export function arriveDuo(g, i, t = now()) {
  if (!g.start || g.dend[i]) return;
  g.dend[i] = t;
  if (g.dend.every(Boolean)) g.end = Math.max(...g.dend);
}
export function undoDuo(g, i) { g.dend[i] = null; g.end = null; }

// ---------- Relais 3.1 : trois coureurs dans l'ordre choisi ; STOP = le suivant part aussitôt ----------
export const legOf = (K, k) => (K.settings.legs || LEGS_DEFAULT).find((l) => l.k === k) || LEGS_DEFAULT.find((l) => l.k === k);
/** runners : [{ sid, leg }] dans l'ordre de passage (un élève peut courir deux fois s'il manque quelqu'un). */
export function addRelay(K, s, runners, course) {
  return addGroup(K, s, runners.map((x) => x.sid), course, { form: 'relais', order: runners.map((x) => x.leg), lend: runners.map(() => null),
    lfound: runners.map(() => null), lsought: runners.map((x) => legOf(K, x.leg).balises), legMax: runners.map((x) => legOf(K, x.leg).maxMin), sought: null });
}
/** Coureur en piste (indice) ; -1 si le relais n'est pas parti ou est fini. */
export const curLeg = (g) => (!g.start || g.end ? -1 : g.lend.findIndex((x) => !x));
/** Départ du relayeur i. */
export const legStart = (g, i) => (i === 0 ? g.start : g.lend[i - 1]);
export function arriveLeg(g, t = now()) {
  const i = curLeg(g); if (i < 0) return;
  g.lend[i] = t;
  if (i === g.lend.length - 1) g.end = t;
}
export function undoLeg(g) {
  const i = g.end ? g.lend.length - 1 : curLeg(g) - 1;
  if (i < 0) return;
  g.lend[i] = null; g.end = null;
}

/** Arrivée trop rapide (moins d'une minute) : sans doute une fausse manipulation. */
export const tooShort = (g) => !!(g.start && g.end && g.end - g.start < 60000);
export const go = (g, t = now()) => { if (!g.start) { g.start = t; g.end = null; } };
export const arrive = (g, t = now()) => { if (g.start && !g.end) g.end = t; };
export const undoArrive = (g) => { g.end = null; };

/** Temps maximum (ms) du groupe ; pour un relais, celui du coureur en piste. */
export function maxMsOf(K, g) {
  if (isLegRelay(g)) { const i = Math.max(0, curLeg(g)); return (g.legMax[i] || K.settings.maxMin) * 60000; }
  return (g.maxMin || courseOf(K, g.course).maxMin || K.settings.maxMin) * 60000;
}
/** Point de départ du minuteur : départ du groupe, ou du relayeur en piste. */
const clockStart = (g) => (isLegRelay(g) && curLeg(g) > 0 ? legStart(g, curLeg(g)) : g.start);

/** État d'un groupe : ready (pas parti), run, warn2 (≤ 2 min), warn1 (≤ 1 min), over (temps dépassé), back (rentré). */
export function stateOf(K, g, t = now()) {
  if (!g.start) return 'ready';
  if (g.end) return 'back';
  const left = clockStart(g) + maxMsOf(K, g) - t;
  if (left < 0) return 'over';
  if (left <= WARN_MS[1]) return 'warn1';
  if (left <= WARN_MS[0]) return 'warn2';
  return 'run';
}
export const leftMs = (K, g, t = now()) => clockStart(g) + maxMsOf(K, g) - (g.end || t);
export const outGroups = (s) => s.groups.filter((g) => g.start && !g.end);
/** Élèves disponibles pour un nouveau groupe : ni partis, ni déjà dans un groupe prêt à partir. */
export function busyStudents(s) {
  const out = new Set();
  for (const g of s.groups) {
    if (g.end) continue;
    if (isDuoGroup(g) && g.start) g.duos.forEach((d, i) => { if (!g.dend[i]) d.forEach((x) => out.add(x)); });
    else g.sids.forEach((x) => out.add(x));
  }
  return out;
}

// ---------- Résultats par coureur (un élève, un passage) ----------
/**
 * Lignes de résultat d'un groupe : une par élève (et par relais couru).
 * { sid, time, found, sought, late, done, leg?, duo? }
 */
export function runnersOf(K, g) {
  const malus = K.settings.malusMin * 60000;
  const row = (sid, time, found, sought, maxMs, extra = {}) => {
    const done = time != null;
    const missed = sought != null && found != null ? Math.max(0, sought - found) : 0;
    return { sid, time, found, sought, done, late: done && time > maxMs, total: done ? time + missed * malus : null, ...extra };
  };
  if (isLegRelay(g)) {
    return g.sids.map((sid, i) => row(sid, g.lend[i] && legStart(g, i) ? g.lend[i] - legStart(g, i) : null, g.lfound[i], g.lsought[i], (g.legMax[i] || 0) * 60000, { leg: g.order[i], li: i }));
  }
  if (isDuoGroup(g)) {
    const max = maxMsOf(K, g);
    return g.duos.flatMap((d, i) => {
      const time = g.dend[i] && g.start ? g.dend[i] - g.start : null;
      const common = g.csought != null;
      const found = common ? (g.cfound == null && g.dfound?.[i] == null ? null : (g.cfound || 0) + (g.dfound?.[i] || 0)) : (g.dfound ? g.dfound[i] : g.found);
      const sought = common ? g.csought + (g.dsought?.[i] || 0) : (g.dsought ? g.dsought[i] : g.sought);
      return d.map((sid) => row(sid, time, found, sought, max, { duo: i }));
    });
  }
  const time = g.start && g.end ? g.end - g.start : null;
  return g.sids.map((sid) => row(sid, time, g.found, g.sought, maxMsOf(K, g)));
}
/** Il reste des balises à saisir (un duo ou un coureur rentré sans balises). */
export function needsBalises(K, g) {
  if (isDuoGroup(g) && g.dfound) return g.duos.some((_, i) => g.dend[i] && ((g.dsought?.[i] && g.dfound[i] == null) || (g.csought && g.cfound == null)));
  return runnersOf(K, g).some((x) => x.done && x.sought && x.found == null);
}

/** Parcours terminés par un élève dans la séance. */
export function runsOf(s, sid) {
  let n = 0;
  for (const g of s.groups) {
    if (!g.sids.includes(sid) || !g.start) continue;
    if (isLegRelay(g)) { g.sids.forEach((x, i) => { if (x === sid && g.lend[i]) n++; }); continue; }
    if (isDuoGroup(g)) { const i = g.duos.findIndex((d) => d.includes(sid)); if (i >= 0 ? g.dend[i] : g.end) n++; } else if (g.end) n++;
  }
  return n;
}
/** Boucles d'évaluation faites par un élève (toutes séances) : { A: n, B: n, C: n }. */
export function loopsDone(K, sid) {
  const out = {};
  for (const s of K.sessions) for (const g of s.groups) {
    if (formOf(g) !== 'eval' || !g.end || !g.sids.includes(sid)) continue;
    const loop = courseOf(K, g.course).loop; if (loop) out[loop] = (out[loop] || 0) + 1;
  }
  return out;
}

/**
 * 3.3 · Parcours proposé pour un nouveau groupe, dans toutes les formes de course :
 * d'abord celui que ces élèves ont le moins couru (toutes séances ; en évaluation, par boucle A/B/C),
 * puis celui où il y a le moins de groupes dans la séance (on répartit), puis l'ordre de la liste. null s'il n'y a aucun parcours.
 */
export function suggestCourse(K, s, form, sids = []) {
  const list = coursesOf(K, form);
  if (!list.length) return null;
  const key = (c) => (form === 'eval' && c.loop ? `loop:${c.loop}` : c.id);
  const ran = {}, here = {};
  const who = new Set(sids);
  for (const ses of K.sessions || []) for (const g of ses.groups) {
    if (formOf(g) !== form || !g.course) continue;
    const k = key(courseOf(K, g.course));
    if (ses === s) here[k] = (here[k] || 0) + 1;
    if (g.start) ran[k] = (ran[k] || 0) + g.sids.filter((x) => who.has(x)).length;
  }
  return list.map((c, i) => ({ c, i, a: ran[key(c)] || 0, b: here[key(c)] || 0 }))
    .sort((x, y) => x.a - y.a || x.b - y.b || x.i - y.i)[0].c.id;
}

/** Nom du passage d'un coureur (parcours, et spécialité pour un relais). */
const runName = (K, g, x) => `${courseOf(K, g.course).name}${x.leg ? ` · ${legOf(K, x.leg).label}` : ''}`;

/** Détail par élève d'une séance : [{ sid, runs: [{ course, time, late, found, sought }] }]. */
export function perStudent(K, s, sids) {
  return sids.map((sid) => ({ sid, runs: s.groups.flatMap((g) => runnersOf(K, g).filter((x) => x.sid === sid && x.done)
    .map((x) => ({ course: runName(K, g, x), time: x.time, late: x.late, found: x.found, sought: x.sought }))) }));
}

/** Résultat d'un groupe rentré : temps, balises manquées, total (temps + malus), hors temps. */
export function resultOf(K, g) {
  if (!g.start || !g.end) return null;
  const time = g.end - g.start;
  const rs = runnersOf(K, g);
  const found = rs.some((x) => x.found != null) ? rs.reduce((a, x) => a + (x.found || 0), 0) : null;
  const sought = rs.reduce((a, x) => a + (x.sought || 0), 0) || g.sought;
  const missed = sought != null && found != null ? Math.max(0, sought - found) : 0;
  const maxMs = isLegRelay(g) ? g.legMax.reduce((a, b) => a + b, 0) * 60000 : maxMsOf(K, g);
  const simple = !isLegRelay(g) && !isDuoGroup(g);
  return { time, missed: simple ? missed : 0, total: time + (simple ? missed : 0) * K.settings.malusMin * 60000, late: time > maxMs, scored: !needsBalises(K, g) && (found != null || !sought) };
}

/**
 * Bilan d'une séance : une ligne par élève et par passage. Les élèves hors temps sont toujours derniers,
 * quel que soit leur total ; sinon classement au total (temps + malus).
 */
export function bilan(K, s) {
  const rows = [];
  for (const g of s.groups) {
    for (const x of runnersOf(K, g)) rows.push({ ...x, group: g.n, gid: g.id, course: runName(K, g, x), form: formOf(g), note: g.note || '' });
  }
  const done = rows.filter((x) => x.done).sort((a, b) => (a.late - b.late) || (a.total - b.total));
  done.forEach((x, i) => { x.rank = i > 0 && done[i - 1].total === x.total && done[i - 1].late === x.late ? done[i - 1].rank : i + 1; });
  return [...done, ...rows.filter((x) => !x.done)];
}

/** Bilan depuis le début, par élève : sorties, parcours faits, balises trouvées / cherchées, meilleur temps, hors temps. */
export function overall(K, sids) {
  return sids.map((sid) => {
    const out = { sid, runs: 0, found: 0, sought: 0, best: null, late: 0, byCourse: {} };
    for (const s of K.sessions) for (const g of s.groups) {
      for (const x of runnersOf(K, g)) {
        if (x.sid !== sid || !x.done) continue;
        out.runs++;
        const name = runName(K, g, x);
        out.byCourse[name] = (out.byCourse[name] || 0) + 1;
        if (x.found != null) { out.found += x.found; out.sought += x.sought || 0; }
        if (x.late) out.late++; else if (out.best == null || x.time < out.best) out.best = x.time;
      }
    }
    out.courses = Object.entries(out.byCourse).map(([k, n]) => (n > 1 ? `${k} ×${n}` : k)).join(', ');
    return out;
  });
}

// ---------- 3.1 · Évaluation CO 4e : niveau proposé d'après les boucles A, B, C ----------
// Seuils de la grille de l'équipe (onglet « Paramètres ») ; dépassement de 1 à 2 min : plafonné à « en cours » ;
// plus de 2 min : non acquis. Rien n'est noté tout seul : l'enseignant confirme.
const RANK = { na: 0, ec: 1, ac: 2, de: 3 };
export const CO_RULES = {
  A: { max: 12, levels: [['de', 5, 8], ['ac', 5, 10], ['ec', 3, null]] },
  B: { max: 15, levels: [['de', 6, 12], ['ac', 5, null], ['ec', 3, null]] },
  C: { max: 18, levels: [['de', 8, null], ['ac', 6, null], ['ec', 4, null]] },
};
export function coLevel(loop, timeMs, found) {
  const R = CO_RULES[loop]; if (!R || found == null) return null;
  const min = timeMs / 60000;
  let lv = 'na';
  for (const [k, n, tmax] of R.levels) if (found >= n && (tmax == null || min <= tmax)) { lv = k; break; }
  const over = min - R.max;
  if (over > 2) lv = 'na'; else if (over > 0 && RANK[lv] > RANK.ec) lv = 'ec';
  return lv;
}
const mmss = (ms) => { const s = Math.round(ms / 1000); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
/** Meilleur passage d'un élève sur une boucle (forme Évaluation) : { level, why } ou null. */
export function coSuggestion(K, sid, loop) {
  let best = null;
  for (const s of K.sessions) for (const g of s.groups) {
    const crs = courseOf(K, g.course);
    if (formOf(g) !== 'eval' || crs.loop !== loop) continue;
    const x = runnersOf(K, g).find((y) => y.sid === sid && y.done);
    if (!x || x.found == null) continue;
    const level = coLevel(loop, x.time, x.found);
    if (!best || RANK[level] > RANK[best.level] || (RANK[level] === RANK[best.level] && s.date >= best.date)) {
      best = { level, date: s.date, why: `${crs.name} · ${mmss(x.time)} · ${x.found}/${x.sought} balises` };
    }
  }
  return best;
}

// ---------- 3.2 · Correction après la séance (temps, balises, parcours, passages oubliés, réglages) ----------
/** Temps d'un passage (ms) : le groupe, le duo ou le relayeur ; les relayeurs suivants gardent leur propre temps. */
export function editTime(g, x, ms, base) {
  ms = Math.max(0, Math.round(ms));
  if (isLegRelay(g)) {
    g.start ??= base;
    const i = x.li ?? 0;
    for (let j = 0; j < i; j++) if (!g.lend[j]) g.lend[j] = legStart(g, j) + (g.legMax[j] || 1) * 60000; // relayeur précédent sans temps : son temps maximum
    const nv = legStart(g, i) + ms, d = g.lend[i] ? nv - g.lend[i] : 0;
    g.lend[i] = nv;
    for (let j = i + 1; j < g.lend.length; j++) if (g.lend[j]) g.lend[j] += d;
    g.end = g.lend.every(Boolean) ? g.lend.at(-1) : null;
    return;
  }
  if (isDuoGroup(g)) {
    g.start ??= base;
    g.dend[x.duo ?? 0] = g.start + ms;
    g.end = g.dend.every(Boolean) ? Math.max(...g.dend) : null;
    return;
  }
  g.start ??= g.end ? g.end - ms : base;
  g.end = g.start + ms;
}
/** Balises trouvées / cherchées d'un passage. */
export function editBalises(g, x, found, sought) {
  const f = found == null ? null : Math.max(0, found), so = sought == null ? null : Math.max(0, sought);
  if (isLegRelay(g)) { g.lfound[x.li ?? 0] = f; if (so != null) g.lsought[x.li ?? 0] = so; return; }
  if (isDuoGroup(g) && g.dfound) {
    const i = x.duo ?? 0;
    if (g.csought != null) { g.cfound ??= 0; g.dfound[i] = f == null ? null : Math.max(0, f - g.cfound); if (so != null) g.dsought[i] = Math.max(0, so - g.csought); return; }
    g.dfound[i] = f; if (so != null) { g.dsought ??= g.duos.map(() => g.sought || 0); g.dsought[i] = so; }
    return;
  }
  g.found = f; if (so != null) g.sought = so;
}
/** Autre parcours pour un groupe : balises et temps maximum suivent le parcours (les balises trouvées restent). */
export function editCourse(K, g, courseId) {
  const old = courseOf(K, g.course), crs = courseOf(K, courseId);
  g.course = courseId;
  g.maxMin = crs.maxMin || K.settings.maxMin;
  if (!isLegRelay(g) && !isDuoGroup(g) && (g.sought == null || g.sought === old.balises)) g.sought = crs.balises || null;
}
/** Passage oublié : un groupe rentré, avec son temps et ses balises. */
export function addRun(K, s, sids, course, ms, found, base) {
  const g = addGroup(K, s, sids, course);
  g.start = base; g.end = base + Math.max(0, ms); g.found = found ?? null;
  return g;
}
/** Retirer un passage : l'élève quitte un groupe simple ; un duo ou un relais disparaît en entier. */
export function removeRun(s, g, sid) {
  if (!isLegRelay(g) && !isDuoGroup(g) && g.sids.length > 1) { g.sids = g.sids.filter((x) => x !== sid); return 'eleve'; }
  s.groups = s.groups.filter((x) => x !== g);
  return 'groupe';
}
/** Appliquer les réglages actuels (balises, temps maximum, relais) à une séance déjà courue : temps et noms gardés. */
export function applySettings(K, s) {
  let n = 0;
  for (const g of s.groups) {
    const crs = courseOf(K, g.course);
    if (isLegRelay(g)) { g.legMax = g.order.map((k) => legOf(K, k).maxMin); g.lsought = g.order.map((k) => legOf(K, k).balises); n++; continue; }
    g.maxMin = crs.maxMin || K.settings.maxMin;
    if (isDuoGroup(g) && g.dsought) {
      if (formOf(g) === 'mass') g.dsought = splitBalises(crs.balises || MASS_MIN * g.duos.length, g.duos.length);
      else if (g.csought != null) { g.csought = crs.common ?? 5; g.dsought = g.duos.map(() => Math.max(0, (crs.balises || 10) - g.csought)); }
    } else if (!isDuoGroup(g) && crs.balises) g.sought = crs.balises;
    n++;
  }
  return n;
}
