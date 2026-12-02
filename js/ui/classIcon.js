// Icônes de classe (1.12) : 5 symboles tirés du logo PEPS × 5 palettes, choisis séparément.
// cls.icon = { shape: 'duo'|'left'|'right'|'round'|'bare', palette: 'sable'|'menthe'|'lavande'|'corail'|'ocean' }

export const ICON_SHAPES = [
  ['duo', 'Deux montagnes'], ['left', 'Montagne de gauche'], ['right', 'Montagne de droite'], ['round', 'En cercle'], ['bare', 'Sans fond'],
];
/** Palettes : [ciel, montagne claire, montagne foncée, face intermédiaire]. */
export const ICON_PALETTES = {
  sable: ['#D4EBF2', '#F6E3A0', '#DE8E6C', '#EDAA88'],
  menthe: ['#DDF0E4', '#C3E6B5', '#4E9A72', '#7DBE96'],
  lavande: ['#E7E1F7', '#D6CBF3', '#7A62C4', '#A592E0'],
  corail: ['#FBE3DF', '#F8D49A', '#C9564A', '#E58B7E'],
  ocean: ['#DCEAF7', '#C4E1EE', '#3E77B3', '#79A6D6'],
};
export const PALETTE_NAMES = { sable: 'Sable', menthe: 'Menthe', lavande: 'Lavande', corail: 'Corail', ocean: 'Océan' };
export const DEFAULT_ICON = { shape: 'duo', palette: 'sable' };

const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
let n = 0;

/** SVG de l'icône (carré 512, mêmes formes que le logo). */
export function classIconSvg(spec = DEFAULT_ICON, size = 56) {
  const shape = ICON_SHAPES.some(([k]) => k === spec?.shape) ? spec.shape : 'duo';
  const [sky, m1, m2, mid] = spec?.color ? paletteFromColor(spec.color) : ICON_PALETTES[spec?.palette] || ICON_PALETTES.sable;
  const svg = el('svg', { viewBox: '0 0 512 512', width: size, height: size, 'aria-hidden': 'true', class: 'clsicon' });
  const id = `ci${++n}`;
  const defs = el('defs', {});
  const clip = el('clipPath', { id });
  clip.append(shape === 'round' ? el('circle', { cx: 256, cy: 256, r: 250 }) : shape === 'bare' ? el('rect', { x: 0, y: 0, width: 512, height: 452 }) : el('rect', { width: 512, height: 512, rx: 116 }));
  defs.append(clip); svg.append(defs);
  if (shape !== 'bare') svg.append(shape === 'round' ? el('circle', { cx: 256, cy: 256, r: 250, fill: sky }) : el('rect', { width: 512, height: 512, rx: 116, fill: sky }));
  const g = el('g', { 'clip-path': `url(#${id})`, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' });
  const poly = (pts, fill) => g.append(el('polygon', { points: pts, fill, stroke: fill, 'stroke-width': 24 }));
  const line = (d) => g.append(el('path', { d, fill: 'none', stroke: mid, 'stroke-width': 34 }));
  if (shape === 'left') {
    poly('256,120 520,560 -8,560', m1); poly('256,120 520,560 330,560', m2); line('M-8 560 L256 120 L520 560');
  } else if (shape === 'right') {
    poly('256,120 520,560 -8,560', m2); poly('256,120 -8,560 182,560', m1); line('M-8 560 L256 120 L520 560');
  } else {
    // deux montagnes (logo) — légèrement remontées pour « sans fond » afin de rester lisibles
    const dy = shape === 'bare' ? -60 : 0;
    const P = (pts) => pts.split(' ').map((p) => { const [x, y] = p.split(',').map(Number); return `${x},${y + dy}`; }).join(' ');
    poly(P('196,150 283.9,287.4 109.4,560 -66.4,560'), m1);
    poly(P('336,206 562.6,560 458.4,560 283.9,287.4'), m2);
    poly(P('283.9,287.4 458.4,560 109.4,560'), mid);
    line(`M109.4 ${560 + dy} L336 ${206 + dy} L562.6 ${560 + dy}`);
    line(`M-66.4 ${560 + dy} L196 ${150 + dy} L458.4 ${560 + dy}`);
  }
  svg.append(g);
  return svg;
}

// ---------- 2.2 : les couleurs de l'icône découlent de la couleur de la classe ----------
function hexToHsl(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
  if (!m) return [200, 50, 70];
  const n = parseInt(m[1], 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  let h = 0, s = 0;
  if (d) {
    s = d / (1 - Math.abs(2 * l - 1));
    h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
  }
  return [Math.round(h), Math.round(s * 100), Math.round(l * 100)];
}
const hsl = (h, s, l) => `hsl(${Math.round((h + 360) % 360)} ${Math.round(s)}% ${Math.round(l)}%)`;
/** [ciel, montagne claire, montagne foncée, face intermédiaire], tous de la même famille de teinte. */
export function paletteFromColor(color) {
  const [hh, ss] = hexToHsl(color);
  const s = Math.max(ss, 25); // un gris garde un peu de couleur
  if (ss < 8) return ['hsl(220 14% 92%)', 'hsl(220 10% 80%)', 'hsl(220 10% 42%)', 'hsl(220 10% 62%)'];
  return [hsl(hh, Math.min(s, 70), 93), hsl(hh + 12, Math.min(s, 80), 80), hsl(hh - 6, Math.min(s, 55), 45), hsl(hh, Math.min(s, 65), 66)];
}
/** Icône d'une classe : symbole choisi (deux montagnes par défaut), couleurs tirées de la couleur de la classe. */
export function classIconOf(cls) {
  return { shape: cls?.icon?.shape || 'duo', color: cls?.color || '#a5d0f2' };
}

/**
 * Logo de l'AS (2.3, d'après la proposition retenue par l'enseignant) : le logo PEPS (ciel bleu clair, deux montagnes)
 * dans un anneau couleur terre cuite. Dessin vectoriel : net à toutes les tailles.
 */
export function asLogo(size = 56) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('width', size); svg.setAttribute('height', size); svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'aslogo');
  const id = `asc${Math.random().toString(36).slice(2, 7)}`;
  svg.innerHTML = `<defs><clipPath id="${id}"><circle cx="50" cy="50" r="40"/></clipPath></defs>`
    + '<circle cx="50" cy="50" r="40" fill="#D7ECF3"/>'
    + `<g clip-path="url(#${id})" stroke-linejoin="round">`
    // montagne de gauche : face éclairée jaune, face ombrée terre cuite claire
    + '<path d="M38 26 L70 96 L-4 96 Z" fill="#F6E3A0"/>'
    + '<path d="M38 26 L53 58 L33 96 L70 96 Z" fill="#EDAA88"/>'
    // montagne de droite : deux faces terre cuite
    + '<path d="M62 38 L100 96 L33 96 Z" fill="#EDAA88"/>'
    + '<path d="M62 38 L100 96 L78 96 L58 60 Z" fill="#DE8E6C"/>'
    // arêtes arrondies (comme le logo PEPS)
    + '<path d="M-4 96 L38 26 L53 58" fill="none" stroke="#EDAA88" stroke-width="5" stroke-linecap="round"/>'
    + '<path d="M33 96 L62 38 L100 96" fill="none" stroke="#EDAA88" stroke-width="5" stroke-linecap="round"/></g>'
    + '<circle cx="50" cy="50" r="43.5" fill="none" stroke="#E59A7A" stroke-width="7"/>';
  return svg;
}
