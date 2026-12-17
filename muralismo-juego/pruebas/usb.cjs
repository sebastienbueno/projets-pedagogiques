// Vérifie la version clé USB : ouverte en file://, réseau coupé, console sans erreur.
// Usage : node pruebas/usb.cjs [fichier.html] [capture.jpg]
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const f = path.resolve(process.argv[2] || path.join(__dirname, '../usb/los_muros_hablan.html'));
  const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await nav.newContext({ viewport: { width: 1500, height: 1000 }, offline: true });
  const p = await ctx.newPage(); const errores = []; let red = 0;
  p.on('console', (m) => { if (m.type() === 'error') errores.push(m.text()); });
  p.on('pageerror', (e) => errores.push(String(e)));
  p.on('request', (q) => { if (/^https?:/.test(q.url())) red++; });
  await p.goto('file://' + f + '#q=0');
  await p.waitForFunction(() => window.__juego?.listo, null, { timeout: 300000 });
  await p.evaluate(() => window.__juego.ir.nivel(0)); await p.waitForTimeout(6000);
  if (process.argv[3]) await p.screenshot({ path: process.argv[3], quality: 85 });
  // le grand mur est dans le fichier : le niveau 3 s'y joue
  await p.evaluate(() => window.__juego.ir.nivel(2)); await p.waitForTimeout(6000);
  const lugar = await p.evaluate(() => window.__juego.lugar());
  if (lugar !== 'muro') errores.push('niveau 3 : lieu « ' + lugar + ' » au lieu du grand mur');
  console.log('niveau 3 :', lugar);
  console.log('requêtes réseau :', red, '|', errores.length ? 'ERREURS\n' + errores.join('\n') : 'console : aucune erreur');
  await nav.close(); process.exit(errores.length ? 1 : 0);
})();
