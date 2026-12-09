// Petit outil de dev : ouvre PEPS (données de démo), joue une liste d'étapes, fait une capture. node tools/peek.mjs <sortie.png> <largeur> <hauteur> "<js à exécuter dans la page>"
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const [out, w = 390, hgt = 844, code = ''] = process.argv.slice(2);
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: +w, height: +hgt }, hasTouch: true, locale: 'fr-FR' })).newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.addInitScript(() => { localStorage.setItem('eps-skip-tour', '1'); localStorage.setItem('eps-skip-welcome', '1'); localStorage.setItem('eps-display', JSON.stringify({ motion: 'reduced' })); });
await page.goto('http://127.0.0.1:8765/index.html'); await page.waitForSelector('.toolbar .seg, .empty h2');
const res = code ? await page.evaluate(`(async () => { ${code} })()`) : null;
if (res != null) console.log(typeof res === "string" ? res : JSON.stringify(res));
await page.waitForTimeout(500);
await page.screenshot({ path: out });
page.on('console', () => {}); if (errs.length) console.log('erreurs :', errs.join(' | '));
await browser.close();
