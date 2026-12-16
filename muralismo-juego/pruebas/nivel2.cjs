// Joue le niveau 2 en entier (présentation, parties A et B, erreurs et aides, échafaudage, fin) et prend les captures.
// Partie A : fresque entière, phrase à trou, quatre places étiquetées. Tout est automatique, sans bouton Acción :
// le héros bouge (une touche), puis il est posé sur une place et s'y arrête ;
// en partie B, il est posé à côté d'un plateau puis dans l'anneau du pied du mur.
// Usage : node pruebas/nivel2.cjs [dossier] [con-rivera]   (« con-rivera » : contrôle privé, jamais dans le dépôt)
// DESDE=b ou DESDE=fin devant la commande : essai partiel (partie B seule, ou sa dernière phrase et la fin)
const path = require('path'), fs = require('fs');
const { abrir } = require('./navegador.cjs');
const SALIDA = process.argv[2] || path.join(__dirname, 'capturas', 'etapa5'), conRivera = process.argv[3] === 'con-rivera';
const SOLO_FIN = process.env.DESDE === 'fin', SOLO_B = SOLO_FIN || process.env.DESDE === 'b';   // essais partiels : la partie B seule, ou sa dernière phrase et la fin
fs.mkdirSync(SALIDA, { recursive: true });
(async () => {
  const { p, cerrar } = await abrir({ conRivera });
  const t0 = Date.now(), log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0) + ' s', ...a);
  const fallos = [], comprobar = (ok, texto) => { log(ok ? 'ok   ' : 'ÉCHEC', texto); if (!ok) fallos.push(texto); };
  const foto = async (n, ms = 1200) => { await p.waitForTimeout(ms); await p.screenshot({ path: path.join(SALIDA, n + '.jpg'), quality: 88 }); log('capture', n); };
  const asentar = async () => {
    let a = null;
    for (let i = 0; i < 60; i++) {
      const b = await p.evaluate(() => window.__patio.camara.position.toArray());
      if (a && Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) < 0.01) return;
      a = b; await p.waitForTimeout(500);
    }
  };
  const fotoQuieta = async (n) => { await asentar(); await foto(n, 200); };
  const ver = () => p.evaluate(() => { const v = window.__juego.nivel.ver(), h = window.__juego.nivel.heroe.position; return { ...v, x: h.x, y: h.y, z: h.z }; });
  const a = (x, z) => p.evaluate(([x, z]) => { const h = window.__juego.nivel.heroe; h.position.set(x, z < -2.75 ? 0.21 : 0.09, z); }, [x, z]);
  const espera = (f, ms = 300000) => p.waitForFunction(new Function(`const v = window.__juego.nivel.ver(), h = window.__juego.nivel.heroe.position; return ${f};`), null, { timeout: ms });
  const texto = () => p.evaluate(() => document.querySelector('#consigna')?.textContent.trim() ?? '');
  // Le héros doit avoir bougé depuis sa dernière réponse : une touche, jusqu'à ce qu'il ait fait un pas
  const mover = async () => {
    const v = await ver(), tecla = v.z < 0.3 ? 'ArrowDown' : 'ArrowUp';   // jamais contre le mur ni contre l'échafaudage
    await p.keyboard.down(tecla);
    await p.waitForFunction(([x, z]) => { const h = window.__juego.nivel.heroe.position; return Math.hypot(h.x - x, h.z - z) > 0.05; }, [v.x, v.z], { timeout: 120000 });
    await p.keyboard.up(tecla);
  };
  // Aller sur une place et s'y arrêter : la réponse part toute seule
  const ir = async (lugar) => { await espera('!v.pausa'); await mover(); const v = await ver(); await a(v.lugares[lugar].x, v.lugares[lugar].z + 0.1); await espera('v.pausa'); };

  await p.evaluate(() => window.__juego.ir.nivel(1));
  comprobar(await p.evaluate(() => getComputedStyle(document.getElementById('accion')).display) === 'none', 'le bouton Acción n\'est pas affiché');
  await foto('1_presentacion_camara', 2500);
  await p.waitForFunction(() => /VOY/.test(document.querySelector('#consigna')?.textContent || ''), null, { timeout: 300000 });
  await p.waitForFunction(() => /está ____/.test(document.querySelector('#consigna')?.textContent || ''), null, { timeout: 300000 });
  await fotoQuieta('2_parte_a_el_mural_y_la_frase');   // le plan sur la fresque, avec la première phrase
  await espera("v.parte === 'a' && !v.pausa");
  await fotoQuieta('3_parte_a_inicio');
  let v = await ver();
  if (!SOLO_B) {
  comprobar(/La maestra está ____\./.test(await texto()) && /VOY al lugar correcto\./.test(await texto()), 'première phrase et consigne : ' + await texto());
  const rotulos = await p.evaluate(() => [...document.querySelectorAll('.rotulo.abajo')].filter((r) => r.style.display !== 'none').map((r) => r.innerText.replace(/\s+/g, ' ').trim()));
  comprobar(rotulos.join(' | ') === 'a la izquierda | en el centro | a la derecha | al fondo', 'les quatre places portent leur étiquette : ' + rotulos.join(' | '));
  comprobar(await p.evaluate(() => window.__juego.nivel.mural.cubiertas.size) === 0, 'la fresque est entière dès le début (aucune plaque)');

  // Traverser une place sans s'y arrêter ne compte pas : le héros marche à travers l'anneau du centre
  await a(-0.9, v.lugares.centro.z); await p.keyboard.down('ArrowRight');
  await espera('h.x > 0.9 || v.pausa', 120000); await p.keyboard.up('ArrowRight');
  await p.waitForTimeout(4000); v = await ver(); comprobar(!v.pausa && v.errores === 0 && v.n === 0, `traverser l'anneau du centre sans s'arrêter ne répond pas (x = ${v.x.toFixed(2)})`);

  // Phrase 1 (à droite) : bonne réponse du premier coup ; un cadre entoure la zone sur la fresque
  await ir('derecha'); await foto('4_parte_a_de_rodillas', 600);
  await espera("v.marca === 'derecha_maestra'"); await fotoQuieta('5_parte_a_acierto');
  comprobar(/La maestra está a la derecha\./.test(await texto()), 'phrase complète à la réussite : ' + await texto());
  await espera("v.n === 1 && !v.pausa"); v = await ver();
  comprobar(v.marca === null && v.lugar === 'izquierda' && /El soldado está ____\./.test(await texto()), 'phrase 2 attendue à gauche, cadre retiré : ' + await texto());

  // Phrase 2 (à gauche) : deux erreurs au centre, puis l'aide (la bonne étiquette clignote)
  await ir('centro'); await p.waitForFunction(() => /No\. Leo otra vez\./.test(document.querySelector('#consigna')?.textContent || ''), null, { timeout: 300000 });
  await foto('6_parte_a_error', 300);
  await espera('!v.pausa'); v = await ver(); comprobar(v.errores === 1 && v.ayuda === '', 'une erreur : pas encore d\'aide');
  await ir('centro'); await espera('!v.pausa'); v = await ver();
  comprobar(v.errores === 2 && v.ayuda === 'izquierda', `deux erreurs : l'étiquette qui clignote est « ${v.ayuda} »`);
  await fotoQuieta('7_parte_a_ayuda');
  await ir('izquierda'); await espera("v.n === 2 && !v.pausa"); v = await ver();
  comprobar(v.ayuda === '' && v.lugar === 'centro', 'phrase 3 attendue au centre, aide retirée');

  // Phrase 3 (au centre) : une erreur en montant sur l'échafaudage (il redescend), puis la bonne place
  await ir('fondo'); await espera('h.y > 1.0'); await foto('8_parte_a_sube_al_andamio', 100);
  await espera('v.arriba'); await fotoQuieta('9_parte_a_en_el_andamio');
  await espera('!v.pausa'); v = await ver();
  comprobar(v.errores === 1 && !v.arriba && v.y < 0.2, `mauvaise réponse sur l'échafaudage : il est redescendu (y = ${v.y.toFixed(2)})`);
  await ir('centro'); await espera("v.n === 3 && !v.pausa"); v = await ver();
  comprobar(v.lugar === 'fondo' && /Los campesinos están ____\./.test(await texto()), 'phrase 4 attendue au fond : ' + await texto());

  // Phrase 4 (au fond) : sur l'échafaudage
  await ir('fondo'); await espera('v.arriba'); await espera("v.marca === 'fondo_campesinos'"); await fotoQuieta('10_parte_a_al_fondo');
  await espera("v.parte === 'b'"); await foto('11_parte_b_la_consigna', 2500);
  await espera("v.parte === 'b' && !v.pausa"); v = await ver();
  comprobar(v.y < 0.2 && v.cubos.length === 3, `partie B : le héros est redescendu, ${v.cubos.length} plateaux`);
  await fotoQuieta('12_parte_b_inicio');

  const cuentaA = await p.evaluate(() => window.__juego.estado.cuentas[1]);
  comprobar(cuentaA === 2, `réussites du premier coup en partie A : ${cuentaA} (attendu 2)`);
  } else { await p.evaluate((k) => window.__juego.nivel.irB(k), SOLO_FIN ? 2 : 0); await espera("v.parte === 'b' && !v.pausa"); }

  for (let i = SOLO_FIN ? 2 : 0; i < 3; i++) {
    v = await ver();
    comprobar(v.cubos.length === (i === 2 ? 2 : 3), `phrase ${i + 1} de la partie B : ${v.cubos.length} plateaux (${v.cubos.map((k) => k.palabra).join(', ')})`);
    const coger = async (buena) => { v = await ver(); const k = v.cubos.find((q) => q.buena === buena); await a(k.x + 0.5, k.z + 0.5); await espera('v.carga'); };
    if (i === 1) {   // deux erreurs : la bonne étiquette clignote
      for (let e = 0; e < 2; e++) { await coger(false); await a(0, -4.9); await espera('v.pausa'); if (e === 0) await foto('15_parte_b_error', 2300); await espera('!v.pausa'); }
      comprobar(await p.evaluate(() => !!document.querySelector('.rotulo.parpadea')), 'deux erreurs en partie B : la bonne étiquette clignote');
      await fotoQuieta('16_parte_b_ayuda');
    }
    if (i === 2) await fotoQuieta('17_parte_b_dos_bandejas');
    await coger(true);
    if (i === 0) await fotoQuieta('13_parte_b_llevo_la_palabra');
    await a(0, -4.9); await espera('v.pausa');
    if (i === 0) await foto('14_parte_b_acierto', 2600);
    await espera(`v.parte === 'fin' || (v.n === ${i + 1} && !v.pausa)`);
  }
  // le plan de fin : attendre que la caméra soit arrivée (le rendu logiciel est lent)
  await p.waitForFunction(() => { const c = window.__patio.camara.position; return Math.hypot(c.x, c.y - 2.2, c.z - 0.4) < 0.03; }, null, { timeout: 300000 });
  await foto('18_fin_del_nivel', 400);
  comprobar(/En «La maestra rural», la maestra está a la derecha y enseña a leer a todo el pueblo\./.test(await texto()), 'phrase de fin : ' + await texto());
  await p.waitForFunction(() => window.__juego.estado.pantalla === 'carton', null, { timeout: 300000 });
  const fin = await p.evaluate(() => ({ cuentas: window.__juego.estado.cuentas, abiertos: window.__juego.estado.abiertos, nivel: window.__juego.estado.nivel }));
  const esperadas = SOLO_FIN ? 1 : SOLO_B ? 2 : 4;
  comprobar(fin.cuentas[1] === esperadas && fin.abiertos === 2 && fin.nivel === 2, `niveau terminé : ${fin.cuentas[1]} réussites du premier coup sur 7 (attendu ${esperadas}), niveau 3 ouvert, carton du niveau ${fin.nivel + 1}`);
  await foto('19_carton_nivel_3', 900);
  const errores = await cerrar();
  console.log(fallos.length ? 'ÉCHECS\n' + fallos.join('\n') : 'niveau 2 : tout est conforme');
  process.exit(errores || fallos.length ? 1 : 0);
})().catch((e) => { console.error(String(e)); process.exit(1); });
