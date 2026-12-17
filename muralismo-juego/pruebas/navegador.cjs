// Outils communs aux tests : un petit serveur local et un navigateur sans interface.
// Par défaut, les images de Rivera sont bloquées ; les supports de classe le sont toujours.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const RAIZ = path.join(__dirname, '..');
const TIPOS = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', jpg: 'image/jpeg', png: 'image/png', woff2: 'font/woff2', ttf: 'font/ttf', glb: 'model/gltf-binary' };

// tactil : un écran tactile (tablette), en plus de la souris
exports.abrir = async ({ ancho = 1600, alto = 900, conRivera = false, densidad = 1, hash = '#q=0', tactil = false, listo = () => window.__juego?.listo } = {}) => {
  const servidor = http.createServer((q, r) => {
    const f = path.join(RAIZ, decodeURIComponent(q.url.split('?')[0].split('#')[0]).replace(/^\/$/, '/index.html'));
    const vetado = /secuencia_solo_clase/.test(f) || (!conRivera && /obras_rivera_solo_clase/.test(f));
    if (vetado || !f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': TIPOS[f.split('.').pop()] || 'application/octet-stream', 'content-length': fs.statSync(f).size });
    fs.createReadStream(f).pipe(r);
  });
  await new Promise((ok) => servidor.listen(0, ok));
  const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await nav.newPage({ viewport: { width: ancho, height: alto }, deviceScaleFactor: densidad, hasTouch: tactil });
  const errores = [];
  p.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errores.push(m.text()); });
  p.on('pageerror', (e) => errores.push(String(e)));
  await p.goto(`http://localhost:${servidor.address().port}/${hash}`);
  await p.waitForFunction(listo, null, { timeout: 180000 });
  const cerrar = async () => { await nav.close(); servidor.close(); console.log(errores.length ? 'ERREURS DE CONSOLE\n' + errores.join('\n') : 'console : aucune erreur'); return errores.length; };
  return { p, errores, cerrar };
};
