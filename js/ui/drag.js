import { h, icon } from './dom.js';
// Glisser-déposer tactile commun (Équipes, Tables, Rings) : un appui court = menu, un glissé = déplacement vers une zone [data-zone].
// 2.4 · Sélection multiple : un appui (sans bouger) sélectionne / désélectionne un élève ;
// glisser un élève sélectionné emmène toute la sélection. La sélection survit aux re-rendus de l'écran.
const SEL = new Set();
let selRoute = null;
/** 3.0 : nombre d'élèves sélectionnés, et sélection d'un élève depuis un menu (Équipes). */
export const selCount = () => SEL.size;
export const selectChip = (id) => SEL.add(id);
export function attachDrag(root, onDrop, onTap, { chip = '.schip', key = 'sid', multi = false } = {}) {
  if (multi) {
    const rk = location.hash + (window.__app?.route?.name || '');
    if (rk !== selRoute) { SEL.clear(); selRoute = rk; }
    const paint = () => {
      root.querySelectorAll(chip).forEach((el) => el.classList.toggle('sel', SEL.has(el.dataset[key])));
      root.querySelector('.selbar')?.remove();
      if (SEL.size) root.append(h('div', { class: 'selbar' }, `${SEL.size} sélectionné${SEL.size > 1 ? 's' : ''} : glissez-en un pour tous les déplacer`,
        h('button', { type: 'button', class: 'iconbtn', 'aria-label': 'Tout désélectionner', onClick: () => { SEL.clear(); paint(); } }, icon('close', 18))));
    };
    requestAnimationFrame(paint);
    const tap0 = onTap;
    onTap = (id, el) => { if (tap0?.(id, el) === 'handled') return; if (SEL.has(id)) SEL.delete(id); else SEL.add(id); paint(); };
    const drop0 = onDrop;
    onDrop = (id, zone) => { const ids = SEL.has(id) && SEL.size > 1 ? [...SEL] : [id]; SEL.clear(); for (const x of ids) drop0(x, zone); };
  }
  root.addEventListener('pointerdown', (e) => {
    const chipEl = e.target.closest(chip);
    if (!chipEl || e.button > 0) return;
    const sid = chipEl.dataset[key], sx = e.clientX, sy = e.clientY;
    let ghost = null, moved = false, over = null;
    try { chipEl.setPointerCapture(e.pointerId); } catch { /* ok */ }
    const zoneAt = (x, y) => { if (ghost) ghost.style.display = 'none'; const z = document.elementFromPoint(x, y)?.closest('[data-zone]'); if (ghost) ghost.style.display = ''; return z; };
    const onMove = (ev) => {
      if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 8) {
        moved = true;
        document.body.classList.add('dragchip'); ghost = chipEl.cloneNode(true); ghost.classList.add('ghost'); document.body.append(ghost); chipEl.classList.add('dragging');
      }
      if (!moved) return;
      ghost.style.left = ev.clientX + 'px'; ghost.style.top = ev.clientY + 'px';
      const z = zoneAt(ev.clientX, ev.clientY);
      if (z !== over) { over?.classList.remove('over'); over = z; over?.classList.add('over'); }
      if (z && z.scrollWidth > z.clientWidth) { const zb = z.getBoundingClientRect(); if (ev.clientX < zb.left + 40) z.scrollLeft -= 14; else if (ev.clientX > zb.right - 40) z.scrollLeft += 14; } // zones à une seule ligne : défilement latéral
      const sc = z?.closest('.scroll'); // défilement automatique près des bords
      if (sc) { const b = sc.getBoundingClientRect(); if (ev.clientY < b.top + 50) sc.scrollTop -= 14; else if (ev.clientY > b.bottom - 50) sc.scrollTop += 14; }
    };
    const end = (ev) => {
      chipEl.removeEventListener('pointermove', onMove); chipEl.removeEventListener('pointerup', end); chipEl.removeEventListener('pointercancel', cancel);
      if (!moved) { onTap(sid, chipEl); return; }
      const z = zoneAt(ev.clientX, ev.clientY);
      document.body.classList.remove('dragchip'); over?.classList.remove('over'); ghost.remove(); chipEl.classList.remove('dragging');
      if (z) onDrop(sid, z.dataset.zone);
    };
    const cancel = () => { chipEl.removeEventListener('pointermove', onMove); chipEl.removeEventListener('pointerup', end); chipEl.removeEventListener('pointercancel', cancel); document.body.classList.remove('dragchip'); over?.classList.remove('over'); ghost?.remove(); chipEl.classList.remove('dragging'); };
    chipEl.addEventListener('pointermove', onMove); chipEl.addEventListener('pointerup', end); chipEl.addEventListener('pointercancel', cancel);
  });
}

