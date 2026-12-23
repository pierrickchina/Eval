// 3.6.2 · Import Pronote : tous les « types de CSV » d'Excel, classeur .xlsx, jamais les noms à la place des prénoms. Données inventées.
import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeText } from '../js/import/csv.js';
import { parsePronote, looksLikePronote, readPronoteFile } from '../js/import/pronote.js';
import { makeXlsx } from '../js/import/xlsxWrite.js';

const MAC = { é: 0x8E, è: 0x8F, É: 0x83, ë: 0x91, ç: 0x8D, ï: 0x95 }, DOS = { é: 0x82, è: 0x8A, É: 0x90, ë: 0x89, ç: 0x87, ï: 0x8B };
const enc = (t, map) => new Uint8Array([...t].map((c) => (c.charCodeAt(0) < 128 ? c.charCodeAt(0) : map ? map[c] : c.charCodeAt(0)))).buffer;
const utf16 = (t) => { const a = new Uint8Array(2 + t.length * 2); a.set([0xFF, 0xFE]); [...t].forEach((c, i) => { a[2 + i * 2] = c.charCodeAt(0) & 255; a[3 + i * 2] = c.charCodeAt(0) >> 8; }); return a.buffer; };
const two = 'Nom;Prénom;Sexe\r\nZEDA;Zoé;Féminin\r\nZORG;Loïc;Masculin\r\n';
const want = [{ first: 'Zoé', initial: 'Z', gender: 'F' }, { first: 'Loïc', initial: 'Z', gender: 'G' }];
const file = (buf) => ({ arrayBuffer: async () => buf });

test('CSV Windows, Macintosh (iPad), MS-DOS, UTF-8, Texte Unicode : mêmes élèves', async () => {
  for (const [name, buf] of Object.entries({ windows: enc(two), mac: enc(two, MAC), dos: enc(two, DOS), utf8: new TextEncoder().encode(two).buffer, bom: new TextEncoder().encode('\uFEFF' + two).buffer, unicode: utf16(two.replaceAll(';', '\t')) }))
    assert.deepEqual(await readPronoteFile(file(buf)), want, name);
  const one = 'Élèves;Sexe\nZEDA Zoé;Féminin\nZORG Loïc;Masculin\n';
  for (const map of [null, MAC, DOS]) assert.deepEqual(parsePronote(decodeText(enc(one, map))), want);
});

test('colonnes échangées, virgules, tabulations, titre au-dessus, .xlsx', async () => {
  assert.deepEqual(parsePronote('Prénom,Nom,Sexe\nZoé,ZEDA,Féminin\nLoïc,ZORG,Masculin'), want);
  assert.deepEqual(parsePronote('Classe 3e Z\t\t\nNom\tPrénom\tSexe\nZEDA\tZoé\tFéminin\nZORG\tLoïc\tMasculin'), want);
  const x = await makeXlsx([{ name: 'F1', rows: [['Nom', 'Prénom', 'Sexe'], ['ZEDA', 'Zoé', 'Féminin'], ['ZORG', 'Loïc', 'Masculin']] }]);
  const u8 = x instanceof Blob ? await x.arrayBuffer() : x.buffer ?? x;
  assert.deepEqual(await readPronoteFile(file(u8)), want);
});

test('que des noms de famille : refusé ; liste ordinaire collée : pas prise pour du Pronote', () => {
  assert.throws(() => parsePronote('Nom;Sexe\nZEDA;Féminin\nDE ZORG;Masculin'), /noms de famille/);
  assert.throws(() => parsePronote('ZEDA;Zoé'), /introuvable/);
  assert.ok(looksLikePronote('Élèves\tSexe\nZEDA Zoé\tFéminin'));
  assert.ok(!looksLikePronote('Léa M\nTom\nNoémie\nInès'));
});
