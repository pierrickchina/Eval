// Lance tous les parcours tests/e2e*.mjs l'un après l'autre (Windows comme Linux) ; s'arrête au premier échec.
import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const files = readdirSync('tests').filter((f) => /^e2e\d*\.mjs$/.test(f)).sort((a, b) => (parseInt(a.slice(3)) || 0) - (parseInt(b.slice(3)) || 0));
for (const f of files) {
  console.log(`== tests/${f}`);
  if (spawnSync(process.execPath, [`tests/${f}`], { stdio: 'inherit' }).status !== 0) process.exit(1);
}
