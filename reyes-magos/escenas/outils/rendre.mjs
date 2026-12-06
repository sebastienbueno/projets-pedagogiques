// Rend une page de scène en vidéo MP4, image par image.
// Usage : node reyes-magos/escenas/outils/rendre.mjs <page.html> <sortie.mp4> [images/s] [audio]
// La page doit exposer window.image(t), window.DUREE et window.pret.
// Aucun serveur n'est lancé : les fichiers du dépôt sont servis directement au navigateur.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const [page_, sortie, ips = '30', audio] = process.argv.slice(2);
const IPS = Number(ips);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.glb': 'model/gltf-binary', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ttf': 'font/ttf', '.json': 'application/json', '.css': 'text/css' };

const nav = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await nav.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) console.error('Console :', m.text()); });
page.on('pageerror', (e) => console.error('Erreur page :', e.message));
await page.route('http://depot/**', (r) => {
  const f = path.join(racine, decodeURIComponent(new URL(r.request().url()).pathname));
  if (!f.startsWith(racine) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
  r.fulfill({ body: fs.readFileSync(f), contentType: MIME[path.extname(f)] || 'application/octet-stream' });
});
await page.goto('http://depot/' + path.relative(racine, path.resolve(page_)).split(path.sep).join('/') + '?rendu=1');
await page.waitForFunction('window.pret === true', null, { timeout: 180000 });
await page.evaluate(() => document.fonts.ready);
const duree = await page.evaluate('window.DUREE');
const taille = await page.evaluate(() => { const c = document.getElementById('cadre').getBoundingClientRect(); return { x: 0, y: 0, width: c.width, height: c.height }; });

const args = ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(IPS), '-c:v', 'png', '-i', '-'];
if (audio) args.push('-i', audio, '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-ac', '2');
args.push('-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-preset', 'medium', '-movflags', '+faststart', sortie);
const ff = spawn('ffmpeg', args, { stdio: ['pipe', 'inherit', 'inherit'] });
const total = Math.round(duree * IPS);
for (let i = 0; i < total; i++) {
  await page.evaluate((t) => window.image(t), i / IPS);
  const png = await page.screenshot({ clip: taille, type: 'png' });
  if (!ff.stdin.write(png)) await new Promise((ok) => ff.stdin.once('drain', ok));
  if (i % 60 === 0) console.log(`image ${i}/${total}`);
}
const ffFini = new Promise((ok) => ff.on('close', ok)); // à poser avant la fin : ffmpeg peut se fermer très vite
ff.stdin.end();
// Image fixe de fin (avant le fondu), pour un document de secours.
await page.evaluate((t) => window.image(t), duree - 0.7);
await page.screenshot({ clip: taille, type: 'png', path: sortie.replace(/\.mp4$/, '-fin.png') });
await ffFini;
await nav.close();
console.log('Vidéo écrite :', sortie);
