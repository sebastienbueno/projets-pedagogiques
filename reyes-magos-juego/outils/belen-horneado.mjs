// node outils/belen-horneado.mjs — vuelve a generar el decorado precalculado de Belén a partir del splat.
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url), { chromium } = require('playwright');
const juego = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), raiz = path.dirname(juego);
const nav = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), page = await nav.newPage({ viewport: { width: 1280, height: 640 } });
page.on('pageerror', e => console.error('Error:', e.message));
await page.route('http://depot/**', r => { const f = path.join(raiz, decodeURIComponent(new URL(r.request().url()).pathname)); fs.existsSync(f) ? r.fulfill({ path: f }) : r.fulfill({ status: 404, body: '' }); });
const A = path.join(juego, 'assets/belen/'), salida = {};
for (const c of ['vista', 'borde']) {
  await page.goto('http://depot/' + path.basename(juego) + '/outils/belen-horneado.html?capa=' + c); await page.waitForFunction('window.__listo === true', null, { timeout: 900000 });
  const h = await page.evaluate('window.__horneado'); salida[c] = { camara: h.camara, gx: h.gx, gy: h.gy, prof: h.prof };
  if (h.imagen) fs.writeFileSync(A + `belen_${c}.webp`, Buffer.from(h.imagen.split(',')[1], 'base64'));
}
// belen_vista.webp se saca de referencia_vista_frontal.jpg con outils/belen-vista.py (bordes difuminados)
fs.writeFileSync(A + 'belen_relieve.json', JSON.stringify(salida));
console.log('hecho', fs.statSync(A + 'belen_relieve.json').size);
await nav.close();
