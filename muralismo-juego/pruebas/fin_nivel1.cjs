// Fin du niveau 1 et passage au niveau 2, sur la version clé USB, avec un écran tactile émulé.
// Usage : node pruebas/fin_nivel1.cjs [aprendiz_chica|aprendiz_chico] [capture.jpg] [fichier.html]
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const f = path.resolve(process.argv[4] || path.join(__dirname, '../usb/los_muros_hablan.html')), heroe = process.argv[2] || 'aprendiz_chico';
  const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await nav.newContext({ viewport: { width: 1600, height: 1000 }, hasTouch: true, isMobile: true, offline: true });
  const p = await ctx.newPage(); const errores = [];
  p.on('console', (m) => { if (m.type() === 'error') errores.push(m.text()); });
  p.on('pageerror', (e) => errores.push(String(e)));
  const t0 = Date.now(), log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0) + ' s', ...a);
  await p.goto('file://' + f + '#q=0');
  await p.waitForFunction(() => window.__juego?.listo, null, { timeout: 300000 });
  await p.evaluate((h) => { window.__juego.estado.heroe = h; window.__juego.ir.nivel(0); }, heroe);
  await p.waitForTimeout(3000); await p.evaluate(() => window.__juego.nivel.saltar());
  await p.waitForFunction(() => window.__juego.nivel.ver().parte === 'a' && !window.__juego.nivel.ver().pausa, null, { timeout: 240000 });
  await p.evaluate(() => window.__juego.nivel.irB(3)); await p.waitForTimeout(2000); log('dernière phrase de la partie B');
  const v = await p.evaluate(() => window.__juego.nivel.ver()), k = v.cubos.find((q) => q.buena);
  const a = (x, z) => p.evaluate(([x, z]) => window.__juego.nivel.heroe.position.set(x, z < -2.75 ? 0.21 : 0.09, z), [x, z]);
  // prise et dépôt automatiques : le héros est posé à côté de l'outil, puis dans l'anneau au pied du mur
  await a(k.x + 0.6, k.z + 0.6); await p.waitForFunction(() => window.__juego.nivel.ver().carga, null, { timeout: 120000 });
  log('porte un outil (sans bouton) | bouton Acción :', await p.evaluate(() => getComputedStyle(document.getElementById('accion')).display));
  await a(0, -4.9); log('entre dans l\'anneau au pied du mur');
  for (const etapa of ['fin', 'carton', 'nivel']) {
    const ok = await p.waitForFunction((e) => (e === 'fin' ? window.__juego.nivel?.ver?.().parte === 'fin' : window.__juego.estado.pantalla === e), etapa, { timeout: 400000 }).then(() => true, () => false);
    log(etapa, ok ? 'atteint' : 'PAS ATTEINT', '| écran :', await p.evaluate(() => window.__juego.estado.pantalla), '| i/s :', await p.evaluate(() => window.__juego.medidas.fps.toFixed(1)));
    if (!ok) break;
  }
  if (await p.evaluate(() => window.__juego.estado.pantalla) === 'nivel') {
    // Niveau 2 : le joystick doit être visible et faire avancer le héros (sur tablette, c'est la seule commande)
    await p.waitForTimeout(3000);
    const vis = await p.evaluate(() => { const e = document.getElementById('palanca'); return e ? getComputedStyle(e).visibility + ' ' + getComputedStyle(e.parentElement).visibility : 'absent'; });
    const b = await p.locator('#palanca').boundingBox(), z0 = await p.evaluate(() => window.__juego.nivel.heroe.position.z);
    await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.down(); await p.mouse.move(b.x + b.width / 2, b.y + 10, { steps: 4 });
    await p.waitForTimeout(4000); await p.mouse.up();
    const z1 = await p.evaluate(() => window.__juego.nivel.heroe.position.z);
    log('niveau 2 : joystick', vis, '| le héros avance de', (z0 - z1).toFixed(2), 'm');
    if (!(vis === 'visible visible' && z0 - z1 > 0.3)) errores.push('niveau 2 : le héros ne peut pas bouger');
  }
  await p.waitForTimeout(1000); if (process.argv[3]) await p.screenshot({ path: process.argv[3], quality: 80 });
  console.log(errores.length ? 'ERREURS\n' + errores.join('\n') : 'console : aucune erreur');
  await nav.close(); process.exit(errores.length ? 1 : 0);
})().catch((e) => { console.error(String(e)); process.exit(1); });
