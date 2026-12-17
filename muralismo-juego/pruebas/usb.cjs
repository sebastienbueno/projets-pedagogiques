// Vérifie la version clé USB : ouverte en file://, réseau coupé, console sans erreur ; le son (14 fichiers dans le HTML) s'ouvre au premier clic.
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
  const son = () => p.evaluate(() => window.__juego.sonido());
  const S0 = await son(); if (S0.estado !== 'cerrado') errores.push('le son s\'ouvre avant le premier geste : ' + JSON.stringify(S0));
  await p.mouse.click(30, 30); await p.waitForFunction(() => window.__juego.sonido().cargados === 14, null, { timeout: 120000 }).catch(() => {});
  const S1 = await son(); console.log('son au titre :', JSON.stringify(S1));
  if (S1.cargados !== 14 || S1.estado !== 'running' || S1.musica !== 'musica_titulo') errores.push('son au titre : ' + JSON.stringify(S1));
  await p.evaluate(() => window.__juego.ir.nivel(0)); await p.waitForTimeout(6000);
  const S2 = await son(); console.log('son au niveau 1 :', JSON.stringify(S2));
  if (S2.musica !== 'musica_titulo' || S2.ambiente !== 'ambiente_patio') errores.push('son au niveau 1 : ' + JSON.stringify(S2));
  if (process.argv[3]) await p.screenshot({ path: process.argv[3], quality: 85 });
  // le grand mur est dans le fichier : le niveau 3 s'y joue
  await p.evaluate(() => window.__juego.ir.nivel(2)); await p.waitForTimeout(6000);
  const lugar = await p.evaluate(() => window.__juego.lugar());
  if (lugar !== 'muro') errores.push('niveau 3 : lieu « ' + lugar + ' » au lieu du grand mur');
  console.log('niveau 3 :', lugar);
  const S3 = await son(); console.log('son au niveau 3 :', JSON.stringify(S3));
  if (S3.musica !== 'musica_niveles' || S3.ambiente !== 'ambiente_patio') errores.push('son au niveau 3 : ' + JSON.stringify(S3));
  await p.evaluate(() => window.__juego.ir.nivel(3)); await p.waitForTimeout(6000);
  const S4 = await son(); console.log('son au niveau 4 :', JSON.stringify(S4));
  if (S4.musica !== 'musica_niveles' || S4.ambiente !== 'ambiente_publico') errores.push('son au niveau 4 : ' + JSON.stringify(S4));
  await p.evaluate(() => window.__juego.ir.final()); await p.waitForTimeout(6000);
  const S5 = await son(); console.log('son à la fête :', JSON.stringify(S5));
  if (S5.musica !== 'musica_fiesta' || S5.ambiente !== 'ambiente_publico') errores.push('son à la fête : ' + JSON.stringify(S5));
  console.log('requêtes réseau :', red, '|', errores.length ? 'ERREURS\n' + errores.join('\n') : 'console : aucune erreur');
  await nav.close(); process.exit(errores.length ? 1 : 0);
})();
