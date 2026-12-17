// Captures de l'étape 3 : patio, fresques sur le mur réel, caméra, lumière.
// Usage : node pruebas/etapa3.cjs [dossier] [con-rivera]   (« con-rivera » : contrôle privé, jamais dans le dépôt)
const path = require('path');
const { abrir } = require('./navegador.cjs');
const SALIDA = process.argv[2] || path.join(__dirname, 'capturas', 'etapa3'), conRivera = process.argv[3] === 'con-rivera';
(async () => {
  const { p, cerrar } = await abrir({ conRivera });
  const foto = async (n) => { await p.waitForTimeout(1500); await p.screenshot({ path: path.join(SALIDA, n + '.jpg'), quality: 88 }); console.log('capture', n); };
  const J = (f, a) => p.evaluate(f, a);
  const REF = [[0, 1.99, 10], [0, 2.2, -6.7], 50];
  const relucir = () => J(() => window.__juego.nivel.murales.forEach((m) => { m.luz(); m.pintar(); }));

  // Niveau 1 : avant / après la lumière chaude, depuis la caméra de référence
  await J(() => window.__juego.ir.nivel(0)); await p.waitForTimeout(4000);
  await J((r) => { window.__juego.camara.fijar(...r); window.__juego.ambiente('dia', { calida: false }); }, REF); await relucir(); await foto('1_luz_antes');
  await J(() => window.__juego.ambiente('dia')); await relucir(); await foto('2_luz_despues');
  // Quatre plaques découvertes
  await J(async () => { const m = window.__juego.nivel.mural; for (const n of ['p9', 'p8', 'p7', 'p6']) await m.descubrir(n); }); await foto('3_nivel1_conjunto');
  // Au pied du mur, caméra de jeu
  await J(() => { const j = window.__juego; j.camara.soltar(); j.nivel.heroe.position.set(0.9, 0, -4.6); j.nivel.heroe.rotation.y = 2.6; }); await p.waitForTimeout(2500); await foto('4_nivel1_al_pie_del_muro');
  // Pendant une action : une plaque tombe
  J(() => window.__juego.nivel.mural.descubrir('p5')); await p.waitForTimeout(350); await p.screenshot({ path: path.join(SALIDA, '5_nivel1_placa_cayendo.jpg'), quality: 88 }); console.log('capture 5');
  // Ciel
  await J(() => window.__juego.camara.fijar([0, 1.9, 9.5], [0, 7.5, -6.7], 60)); await foto('6_cielo_dia');

  // Niveau 2 : les quatre zones
  await J(() => window.__juego.ir.nivel(1)); await p.waitForTimeout(3000);
  await J((r) => window.__juego.camara.fijar(...r), REF); await J(() => window.__juego.nivel.murales[0].descubrir('derecha_maestra')); await foto('7_nivel2_conjunto');

  // Niveau 3 : deux murs, fin de journée. Fresques décalées (proposition), puis centrées dans leur arc (pour comparer).
  await J(() => window.__juego.ir.nivel(2)); await p.waitForTimeout(3500);
  await J(async () => { for (const m of window.__juego.nivel.murales) { await m.descubrir('p3'); await m.descubrir('p2'); } }); await foto('8_nivel3_frescos_desplazados');
  await J(() => { window.__juego.x3 = 5.8; window.__juego.ir.nivel(2); }); await p.waitForTimeout(3500);
  await J(async () => { for (const m of window.__juego.nivel.murales) { await m.descubrir('p3'); await m.descubrir('p2'); } }); await foto('9_nivel3_frescos_centrados_en_el_arco');
  await J(() => window.__juego.camara.fijar([0, 1.9, 9.5], [0, 7.5, -6.7], 60)); await foto('10_cielo_tarde');
  process.exit(await cerrar() ? 1 : 0);
})();
