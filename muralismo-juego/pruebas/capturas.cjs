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
  await p.waitForTimeout(9000); await foto('3_juego');
  console.log('images par seconde dans le patio (rendu logiciel, sans valeur pour la tablette)', await p.evaluate(() => window.__juego.medidas.fps.toFixed(1)));
  // jouer : le héros va au pot, le prend, puis le porte à un cartel (positions données par le test)
  const ir = (x, z) => p.evaluate(([x, z]) => window.__juego.nivel.heroe.position.set(x, 0, z), [x, z]);
  const alCartel = async (bueno) => {
    await ir(0.5, 4.2); await p.waitForTimeout(300); await p.keyboard.press('Space'); await p.waitForTimeout(300);
    const c = await p.evaluate((bueno) => { const n = window.__juego.nivel, i = bueno ? n.correcto() : 1 - n.correcto(), q = n.carteles[i].position; return [q.x * 0.8, q.z + 0.9]; }, bueno);
    await ir(c[0], c[1]); await p.evaluate((d) => { window.__juego.nivel.heroe.rotation.y = d; }, c[0] > 0 ? 2.2 : -2.2);
    await p.waitForTimeout(900);
  };
  await alCartel(false); await foto('4_juego_llevando');
  await p.keyboard.press('Space'); await p.waitForTimeout(250); await foto('5_juego_error');
  if (process.argv[4] === 'fondo') { await p.waitForTimeout(1000); await foto('5b_un_segundo_despues'); }
  await alCartel(false); await p.keyboard.press('Space'); await p.waitForTimeout(700);
  await p.evaluate(() => { const j = window.__juego; j.ui.zocalo({ cuentas: j.estado.cuentas, actual: 0, regla: () => {} }); j.ui.mostrarRegla([['SER:', '¿qué es? ¿cómo es?'], ['ESTAR:', '¿dónde?']]); });
  await p.waitForTimeout(800); await foto('6_juego_ayuda_y_regla');
  await p.evaluate(() => window.__juego.ui.quitarRegla());
  await alCartel(true); await p.keyboard.press('Space'); await p.waitForTimeout(450); await foto('7_juego_acierto');
  await p.evaluate(() => window.__juego.ir.final()); await p.waitForTimeout(3500); await foto('8_final');
  console.log(errores.length ? 'ERREURS DE CONSOLE\n' + errores.join('\n') : 'console : aucune erreur');
  await nav.close(); servidor.close();
  process.exit(errores.length ? 1 : 0);
})();
