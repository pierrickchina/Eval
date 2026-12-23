// Lecture CSV (guillemets, retours à la ligne dans les cellules, séparateur détecté).

export function detectDelimiter(text) {
  const head = text.split(/\r?\n/).slice(0, 5).join('\n');
  const counts = [',', ';', '\t'].map((d) => [d, (head.match(new RegExp(d === '\t' ? '\t' : `\\${d}`, 'g')) || []).length]);
  counts.sort((a, b) => b[1] - a[1]);
  return counts[0][1] ? counts[0][0] : ',';
}

export function parseCSV(text, delimiter) {
  text = text.replace(/^﻿/, '');
  const d = delimiter || detectDelimiter(text);
  const rows = [];
  let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') {
        if (text[i + 1] === '"') { cell += '"'; i++; } else q = false;
      } else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === d) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      rows.push(row); row = [];
    } else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

const DOS = 'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜø£Ø×ƒáíóúñÑ'; // page 850, octets 0x80 à 0xA5
/**
 * Décode un fichier CSV, quel que soit le « type de CSV » choisi dans Excel (3.6.2) : UTF-8, Texte Unicode (UTF-16),
 * Windows, Macintosh (Excel sur iPad et Mac) ou MS-DOS. Les accents français ne sont pas aux mêmes octets : on les compte.
 */
export function decodeText(buf) {
  const u8 = new Uint8Array(buf);
  if (u8[0] === 0xFF && u8[1] === 0xFE) return new TextDecoder('utf-16le').decode(u8);
  if (u8[0] === 0xFE && u8[1] === 0xFF) return new TextDecoder('utf-16be').decode(u8);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(u8);
  } catch {
    const count = (...codes) => u8.reduce((n, b) => n + codes.includes(b), 0);
    const low = u8.reduce((n, b) => n + (b >= 0x80 && b < 0xA0), 0), high = u8.reduce((n, b) => n + (b >= 0xC0), 0);
    if (low <= high) return new TextDecoder('windows-1252').decode(u8);
    if (count(0x82, 0x8A, 0x90) > count(0x8E, 0x8F, 0x83)) return Array.from(u8, (b) => (b < 0x80 ? String.fromCharCode(b) : DOS[b - 0x80] || '?')).join(''); // é, è, É
    return new TextDecoder('macintosh').decode(u8);
  }
}
