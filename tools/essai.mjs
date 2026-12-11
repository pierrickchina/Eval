// 2.9.1 · Prépare la version d'essai : copie l'appli actuelle dans le dossier « essai/ ».
// Une fois publiée, elle s'ouvre sur …/Eval/essai/ : données à part dans la tablette, pas de synchro Drive, bandeau « Version d'essai ».
// Usage : node tools/essai.mjs   (puis enregistrer et publier le dossier essai/ ; « node tools/essai.mjs --retirer » le supprime)
import fs from 'node:fs';

const OUT = 'essai';
fs.rmSync(OUT, { recursive: true, force: true });
if (process.argv.includes('--retirer')) { console.log('Dossier essai/ supprimé.'); process.exit(0); }
for (const p of ['index.html', 'sw.js', 'confidentialite.html', 'css', 'js', 'icons', 'img', 'fonts']) fs.cpSync(p, `${OUT}/${p}`, { recursive: true });
// Icône et nom différents sur l'écran d'accueil de la tablette
const m = JSON.parse(fs.readFileSync('manifest.webmanifest', 'utf8'));
Object.assign(m, { id: './essai/', name: 'PEPS essai', short_name: 'PEPS essai', theme_color: '#F6E3A0', background_color: '#F6E3A0' });
fs.writeFileSync(`${OUT}/manifest.webmanifest`, JSON.stringify(m, null, 2));
console.log('Version d\'essai prête dans essai/ (à publier avec le reste).');
