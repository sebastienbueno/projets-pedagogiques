// Captures des écrans, dans un navigateur sans interface. Usage : node pruebas/capturas.cjs [dossier de sortie]
// Les images de Rivera sont bloquées : aucune capture ne peut en contenir.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const RAIZ = path.join(__dirname, '..'), SALIDA = process.argv[2] || path.join(__dirname, 'capturas');
const [ANCHO, ALTO] = (process.argv[3] || '1600x900').split('x').map(Number);
const TIPOS = { html: 'text/html', js: 'text/javascript', cjs: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', jpg: 'image/jpeg', png: 'image/png', woff2: 'font/woff2', ttf: 'font/ttf', glb: 'model/gltf-binary' };
const servidor = http.createServer((q, r) => {
  const f = path.join(RAIZ, decodeURIComponent(q.url.split('?')[0].split('#')[0]).replace(/^\/$/, '/index.html'));
  if (/solo_clase/.test(f) || !f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  const s = fs.statSync(f);
  r.writeHead(200, { 'content-type': TIPOS[f.split('.').pop()] || 'application/octet-stream', 'content-length': s.size });
  fs.createReadStream(f).pipe(r);
});
(async () => {
  await new Promise((ok) => servidor.listen(0, ok));
  const url = `http://localhost:${servidor.address().port}/`;
  const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await nav.newPage({ viewport: { width: ANCHO, height: ALTO }, deviceScaleFactor: 1 });
  const errores = [];
  p.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errores.push(m.text()); });
  p.on('pageerror', (e) => errores.push(String(e)));
  await p.goto(url);
  await p.waitForFunction(() => window.__juego?.listo, null, { timeout: 180000 });
  const foto = async (n) => { await p.screenshot({ path: path.join(SALIDA, n + '.jpg'), quality: 88 }); console.log('capture', n); };
  const fuentes = await p.evaluate(() => ['Slab', 'Liston', 'AH'].map((f) => f + ':' + document.fonts.check(`40px ${f}`)).join(' '));
  console.log('polices', fuentes);

  await p.waitForTimeout(2500); await foto('1_titulo');
  await p.evaluate(() => window.__juego.ir.heroes()); await p.waitForTimeout(1200); await foto('1b_heroes');
  await p.evaluate(() => window.__juego.ir.carton(0)); await p.waitForTimeout(1200); await foto('2_carton');
  await p.waitForFunction(() => window.__juego.estado.pantalla === 'nivel'); if (process.argv[4] === 'fondo') await p.evaluate(() => { document.body.style.background = '#ff00ff'; }); // diagnostic : le fond de page ne doit pas transparaître
  // Le niveau joué en entier, avec ses captures, est dans pruebas/nivel1.cjs : ici, l'écran de jeu seul
  await p.evaluate(() => window.__juego.nivel.saltar());
  await p.waitForFunction(() => window.__juego.nivel.ver().parte === 'a', null, { timeout: 240000 });
  await p.waitForTimeout(2500); await foto('3_juego');
  console.log('images par seconde dans le patio (rendu logiciel, sans valeur pour la tablette)', await p.evaluate(() => window.__juego.medidas.fps.toFixed(1)));
  if (process.argv[4] === 'fondo') { await p.evaluate(() => window.__juego.nivel.accion()); await p.waitForTimeout(1500); await foto('5b_un_segundo_despues'); }
  await p.evaluate(() => window.__juego.ir.final()); await p.waitForTimeout(3500); await foto('8_final');
  console.log(errores.length ? 'ERREURS DE CONSOLE\n' + errores.join('\n') : 'console : aucune erreur');
  await nav.close(); servidor.close();
  process.exit(errores.length ? 1 : 0);
})();
