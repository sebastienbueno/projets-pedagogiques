// Joue le niveau 1 en entier (présentation, parties A et B, erreurs et aides, fin) et prend les captures.
// Le héros est posé à côté des outils et dans les anneaux : la prise et le dépôt sont automatiques, sans bouton Acción.
// Usage : node pruebas/nivel1.cjs [dossier] [con-rivera]   (« con-rivera » : contrôle privé, jamais dans le dépôt)
const path = require('path');
const { abrir } = require('./navegador.cjs');
const SALIDA = process.argv[2] || path.join(__dirname, 'capturas', 'etapa4'), conRivera = process.argv[3] === 'con-rivera';
(async () => {
  const { p, cerrar } = await abrir({ conRivera });
  const foto = async (n, ms = 1200) => { await p.waitForTimeout(ms); await p.screenshot({ path: path.join(SALIDA, n + '.jpg'), quality: 88 }); console.log('capture', n); };
  // En rendu logiciel, quelques images par seconde : avant une capture de jeu, on attend que la caméra soit arrivée.
  const asentar = async () => {
    let a = null;
    for (let i = 0; i < 60; i++) {
      const b = await p.evaluate(() => window.__patio.camara.position.toArray());
      if (a && Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) < 0.01) return;
      a = b; await p.waitForTimeout(500);
    }
  };
  const fotoQuieta = async (n) => { await asentar(); await foto(n, 200); };
  const ver = () => p.evaluate(() => window.__juego.nivel.ver());
  const a = (x, z) => p.evaluate(([x, z]) => { const h = window.__juego.nivel.heroe; h.position.set(x, z < -2.75 ? 0.21 : 0.09, z); }, [x, z]);
  const porta = (si = true) => p.waitForFunction((si) => window.__juego.nivel.ver().carga === si, si, { timeout: 240000 });
  const libre = (f = '!v.pausa') => p.waitForFunction(new Function(`const v = window.__juego.nivel.ver(); return ${f};`), null, { timeout: 240000 });

  await foto('1_portada', 9000);
  await p.evaluate(() => window.__juego.ir.nivel(0));
  await foto('2_presentacion_camara', 2500);
  await foto('3_presentacion_la_maestra_muestra', 9000);
  await p.evaluate(() => window.__juego.nivel.saltar()); await libre("v.parte === 'a' && !v.pausa");
  await fotoQuieta('4_parte_a_inicio');

  for (let i = 0; i < 6; i++) {
    let v = await ver();
    if (i === 2 || i === 4) await fotoQuieta(`4${i === 2 ? 'b' : 'c'}_parte_a_el_cubo_siempre_visible`);   // le pot, où qu'il soit, reste à l'écran
    const coger = async () => { v = await ver(); await a(v.cubos[0].x + 0.6, v.cubos[0].z + 0.5); await porta(); };
    await coger();
    if (i === 0) await fotoQuieta('5_parte_a_llevo_el_cubo');
    if (i === 1) {   // deux erreurs : la phrase d'erreur, puis l'aide
      await a(v.malo.x, v.malo.z + 0.4); await porta(false); await foto('6_parte_a_error', 500); await libre();
      await coger(); await a(v.malo.x, v.malo.z + 0.4); await porta(false); await libre(); await foto('7_parte_a_ayuda', 800);
      await coger();
    }
    if (i === 0) { await a(v.bueno.x * 0.62, v.bueno.z + 1.0); await fotoQuieta('8_parte_a_ante_el_cartel'); }   // encore hors de l'anneau : il porte toujours le pot
    await a(v.bueno.x, v.bueno.z + 0.4); await porta(false);
    if (i === 0) await foto('9_parte_a_acierto_la_placa_cae', 2600);
    await libre(`(v.parte === 'a' && v.n === ${i + 1} || v.parte === 'b') && !v.pausa`);
  }
  await fotoQuieta('10_parte_b_el_taller');
  for (let i = 0; i < 4; i++) {
    let v = await ver();
    if (i === 1 || i === 2) await fotoQuieta(`10${i === 1 ? 'b_parte_b_pigmentos' : 'c_parte_b_un_objeto_de_cada'}`);   // d'autres outils à chaque phrase
    // les trois postes de l'atelier sont éloignés : le héros se place juste à côté de l'outil voulu
    const cogerExacto = async (buena) => { v = await ver(); const k = v.cubos.find((q) => q.buena === buena); await a(k.x + 0.6, k.z + 0.6); await porta(); };
    if (i === 1) {
      for (let e = 0; e < 2; e++) { await cogerExacto(false); await a(0, -4.9); await porta(false); if (e === 0) await foto('11_parte_b_error', 2300); await libre(); }
      await foto('12_parte_b_boton_la_regla', 600);
      await p.click('#zocalo .boton', { noWaitAfter: true }); await foto('13_parte_b_la_regla', 800);
    }
    await cogerExacto(true);
    if (i === 0) await fotoQuieta('14_parte_b_llevo_la_palabra');
    await a(0, -4.9); await porta(false);
    if (i === 0) { await foto('15_parte_b_de_rodillas', 900); await foto('16_parte_b_acierto', 2400); }
    await libre(`v.parte === 'fin' || (v.n === ${i + 1} && !v.pausa)`);
  }
  await foto('17_fin_del_nivel', 5000);
  await p.waitForFunction(() => window.__juego.estado.pantalla === 'carton', null, { timeout: 240000 });
  console.log('niveau terminé, réussites du premier coup :', await p.evaluate(() => window.__juego.estado.cuentas[0]), '/ 10');
  await foto('18_carton_nivel_2', 900);
  process.exit(await cerrar() ? 1 : 0);
})().catch((e) => { console.error(String(e)); process.exit(1); });
