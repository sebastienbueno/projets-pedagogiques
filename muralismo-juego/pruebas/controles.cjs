// Les commandes sur PC (clavier et souris) et sur tablette (toucher), niveau par niveau :
//  - PC : les flèches déplacent l'héroïne (niveau 1) ; la souris tire la manette ; niveau 3 : la mire suit la souris et un clic
//    lance la peinture ; niveau 4 : la loupe suit la souris et s'arrête sur la bonne réponse ;
//  - tablette : la manette au doigt déplace l'héroïne, la mire, la loupe ; le bouton Acción lance ; toucher la scène ne lance rien.
// Usage : node pruebas/controles.cjs pc|tableta
const { abrir } = require('./navegador.cjs');
const modo = process.argv[2] || 'pc', tactil = modo === 'tableta';
(async () => {
  const { p, cerrar } = await abrir(tactil ? { ancho: 1280, alto: 800, tactil: true } : { ancho: 1440, alto: 900 });
  const t0 = Date.now(), log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0) + ' s', ...a);
  const fallos = [], comprobar = (ok, texto) => { log(ok ? 'ok   ' : 'ÉCHEC', texto); if (!ok) fallos.push(texto); };
  const ver = () => p.evaluate(() => window.__juego.nivel.ver());
  const espera = (f, ms = 400000) => p.waitForFunction(new Function(`const v = window.__juego.nivel?.ver?.(); return v && (${f});`), null, { timeout: ms });
  const heroe = () => p.evaluate(() => { const h = window.__juego.nivel.heroe.position; return { x: h.x, z: h.z }; });
  // un point du patio à l'écran (pixels de la page)
  const aPagina = (q) => p.evaluate(([x, y, z]) => { const v = window.__juego.nivel.heroe.position.clone().set(x, y, z).project(window.__patio.camara), r = document.getElementById('lienzo').getBoundingClientRect(); return { x: r.left + (v.x * 0.5 + 0.5) * r.width, y: r.top + (-v.y * 0.5 + 0.5) * r.height }; }, [q.x, q.y, q.z]);
  const centro = (sel) => p.evaluate((s) => { const b = document.querySelector(s).getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, r: b.width / 2 }; }, sel);
  const saltarIntro = async (f) => { for (let i = 0; i < 40 && !(await p.evaluate(new Function(`const v = window.__juego.nivel?.ver?.(); return v && (${f});`))); i++) { await p.evaluate(() => window.__juego.nivel.saltar?.()); await p.waitForTimeout(1500); } await espera(f); };
  // la manette : à la souris (glisser) ou au doigt (événements tactiles)
  const cdp = tactil ? await p.context().newCDPSession(p) : null;
  const tirar = async (dx, dy, ms) => {
    const c = await centro('#palanca'), a = { x: c.x + dx * c.r * 0.8, y: c.y + dy * c.r * 0.8 };
    if (tactil) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: c.x, y: c.y }] });
      for (let k = 1; k <= 5; k++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: c.x + (a.x - c.x) * k / 5, y: c.y + (a.y - c.y) * k / 5 }] });
      await p.waitForTimeout(ms);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else { await p.mouse.move(c.x, c.y); await p.mouse.down(); await p.mouse.move(a.x, a.y, { steps: 5 }); await p.waitForTimeout(ms); await p.mouse.up(); }
  };
  const tocar = async (q) => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [q] }); await p.waitForTimeout(80); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };

  // --- Niveau 1 : l'héroïne marche
  await p.evaluate(() => window.__juego.ir.nivel(0));
  await saltarIntro("!v.pausa && v.parte === 'a'");
  let h0 = await heroe();
  if (!tactil) {
    await p.keyboard.down('ArrowRight'); await p.waitForTimeout(3000); await p.keyboard.up('ArrowRight');
    let h1 = await heroe(); comprobar(h1.x > h0.x + 0.3, `niveau 1, flèche droite : l'héroïne avance (${h0.x.toFixed(2)} → ${h1.x.toFixed(2)})`); h0 = h1;
  }
  await tirar(-1, 0, 3000);
  let h1 = await heroe(); comprobar(h1.x < h0.x - 0.3, `niveau 1, manette tirée à gauche ${tactil ? 'au doigt' : 'à la souris'} : l'héroïne va à gauche (${h0.x.toFixed(2)} → ${h1.x.toFixed(2)})`);

  // --- Niveau 3 : la mire et la peinture
  await p.evaluate(() => window.__juego.ir.nivel(2));
  await saltarIntro("v.parte === 'a' && !v.pausa && v.enMano");
  let v = await ver();
  if (!tactil) {
    const b = v.bueno, q = await aPagina({ x: b.x, y: b.y, z: v.mira.z });
    await p.mouse.move(q.x - 40, q.y - 40); await p.mouse.move(q.x, q.y, { steps: 4 }); await p.waitForTimeout(800); v = await ver();
    comprobar(v.blanco && v.blanco.i === b.i && v.blanco.nombre === b.zona, `niveau 3, la souris sur « ${b.zona} » : la mire y est (${v.blanco?.nombre})`);
    const n0 = v.lanzados; await p.mouse.click(q.x, q.y);
    await espera(`v.lanzados === ${n0 + 1}`); comprobar(true, 'niveau 3, un clic sur la scène lance la peinture');
    await espera("v.n === 1 || v.errores > 0"); v = await ver();
    comprobar(v.n === 1 && v.errores === 0, `niveau 3, la peinture lancée à la souris touche la bonne partie (carte ${v.n + 1}, ${v.errores} erreur)`);
  } else {
    const m0 = v.mira; await tirar(1, -1, 2500); v = await ver();
    comprobar(Math.hypot(v.mira.x - m0.x, v.mira.y - m0.y) > 0.5, `niveau 3, la manette au doigt déplace la mire (${m0.x.toFixed(1)}, ${m0.y.toFixed(1)} → ${v.mira.x.toFixed(1)}, ${v.mira.y.toFixed(1)})`);
    const n0 = v.lanzados, s = await aPagina({ x: v.mira.x, y: v.mira.y + 0.6, z: v.mira.z });
    await tocar(s); await p.waitForTimeout(1500); v = await ver();
    comprobar(v.lanzados === n0, 'niveau 3, toucher la scène ne lance rien');
    await espera('!v.pausa && v.enMano'); await tocar(await centro('#accion'));
    await espera(`v.lanzados === ${n0 + 1}`); comprobar(true, 'niveau 3, le bouton Acción au doigt lance la peinture');
  }

  // --- Niveau 4 : la loupe
  await p.evaluate(() => window.__juego.ir.nivel(3));
  await saltarIntro("v.parte === 'a' && !v.pausa");
  v = await ver();
  if (!tactil) {
    const b = v.palabras.find((k) => k.buena), q = await aPagina({ x: b.x, y: b.y, z: v.lupa.z });
    await p.mouse.move(q.x + 60, q.y + 60); await p.mouse.move(q.x, q.y, { steps: 4 }); await p.waitForTimeout(800); v = await ver();
    comprobar(Math.hypot(v.lupa.x - b.x, v.lupa.y - b.y) < 0.3 && v.progreso > 0, `niveau 4, la souris sur « ${b.palabra} » : la loupe y est (${v.lupa.x.toFixed(2)}, ${v.lupa.y.toFixed(2)}), son bord se remplit`);
    await espera('v.escritas === 1'); comprobar(true, 'niveau 4, la loupe gardée à la souris sur la bonne réponse : la ligne s\'inscrit');
  } else {
    const l0 = v.lupa; await tirar(-1, 0, 2500); v = await ver();
    comprobar(l0.x - v.lupa.x > 0.8, `niveau 4, la manette au doigt déplace la loupe (${l0.x.toFixed(1)} → ${v.lupa.x.toFixed(1)})`);
  }
  const errores = await cerrar();
  console.log(fallos.length ? 'ÉCHECS\n' + fallos.join('\n') : `commandes (${modo}) : tout est conforme`);
  process.exit(errores || fallos.length ? 1 : 0);
})().catch((e) => { console.error(String(e)); process.exit(1); });
