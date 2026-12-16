// Joue le niveau 4 en entier (entrée du public, les cinq lignes du cartel, erreurs et aide, fin) jusqu'à l'écran final,
// et prend les captures. Tout est automatique, sans bouton Acción : le héros est posé à côté d'un plateau, puis il marche
// (une touche) ou est posé dans l'anneau du pupitre.
// Usage : node pruebas/nivel4.cjs [dossier] [con-rivera]   (« con-rivera » : contrôle privé, jamais dans le dépôt)
const path = require('path'), fs = require('fs');
const { abrir } = require('./navegador.cjs');
const SALIDA = process.argv[2] || path.join(__dirname, 'capturas', 'etapa7'), conRivera = process.argv[3] === 'con-rivera';
fs.mkdirSync(SALIDA, { recursive: true });
(async () => {
  const { p, cerrar } = await abrir({ conRivera });
  const t0 = Date.now(), log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0) + ' s', ...a);
  const fallos = [], comprobar = (ok, texto) => { log(ok ? 'ok   ' : 'ÉCHEC', texto); if (!ok) fallos.push(texto); };
  const foto = async (n, ms = 1200) => { await p.waitForTimeout(ms); await p.screenshot({ path: path.join(SALIDA, n + '.jpg'), quality: 88 }); log('capture', n); };
  const asentar = async () => {
    let a = null;
    for (let i = 0; i < 60; i++) {
      const b = await p.evaluate(() => [...window.__patio.camara.position.toArray(), window.__patio.camara.fov, ...window.__patio.camara.quaternion.toArray()]);
      if (a && Math.max(...b.map((x, j) => Math.abs(x - a[j]))) < 0.002) return;
      a = b; await p.waitForTimeout(500);
    }
  };
  const fotoQuieta = async (n) => { await asentar(); await foto(n, 200); };
  const ver = () => p.evaluate(() => { const v = window.__juego.nivel.ver(), h = window.__juego.nivel.heroe.position; return { ...v, x: h.x, y: h.y, z: h.z }; });
  const a = (x, z) => p.evaluate(([x, z]) => window.__juego.nivel.heroe.position.set(x, 0.09, z), [x, z]);
  const espera = (f, ms = 300000) => p.waitForFunction(new Function(`const v = window.__juego.nivel.ver(), h = window.__juego.nivel.heroe.position; return ${f};`), null, { timeout: ms });
  const texto = () => p.evaluate(() => document.querySelector('#consigna')?.textContent.replace(/\s+/g, ' ').trim() ?? '');
  // l'encre sur la feuille du cartel : nombre de points qui ne sont plus de la couleur du papier (hors cadre)
  const tinta = () => p.evaluate(() => { const h = window.__juego.nivel.hoja, d = h.getContext('2d').getImageData(20, 20, h.width - 40, h.height - 40).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 200) n++; return n; });
  const coger = async (buena) => { await espera('!v.pausa'); const w = await ver(), k = w.cubos.find((q) => q.buena === buena); await a(k.x, k.z - 0.85); await espera('v.carga'); };
  const alAtril = async () => { const w = await ver(); await a(w.aro.x, w.aro.z + 0.4); await espera('v.pausa'); };

  await p.evaluate(() => window.__juego.ir.nivel(3));
  comprobar(await p.evaluate(() => getComputedStyle(document.getElementById('accion')).display) === 'none', 'le bouton Acción n\'est pas affiché');
  let v = await ver();
  comprobar(v.visitantes.length === 8 && v.visitantes.every((q) => Math.abs(q.x) > 7), `huit visiteurs, au bord de la cour au départ`);
  await foto('1_entra_el_publico', 3500);
  await p.waitForFunction(() => /PRESENTO el mural\. ELIJO la palabra correcta\./.test(document.querySelector('#consigna')?.textContent.replace(/\s+/g, ' ') || ''), null, { timeout: 300000 });
  await fotoQuieta('2_la_consigna');
  await espera("v.parte === 'a' && !v.pausa");
  v = await ver();
  comprobar(v.visitantes.every((q) => q.clip === 'Idle' && Math.abs(Math.hypot(q.x, q.z + 1.15) - 4.2) < 0.05), 'les huit visiteurs sont arrêtés en demi-cercle autour du pupitre');
  comprobar(!v.maestra, 'la maîtresse n\'est pas là pendant l\'exercice');
  comprobar(await texto() === 'Es un ____ de Diego Rivera.' && v.cubos.map((k) => k.palabra).sort().join() === 'cuadro,libro,mural', `ligne 1 : ${await texto()} | plateaux : ${v.cubos.map((k) => k.palabra).join(', ')}`);
  const vacia = await tinta(); comprobar(v.escritas === 0 && vacia === 0, `la plaque du pupitre est vide (${vacia} point d'encre)`);
  await fotoQuieta('3_inicio');

  // Ligne 1 : deux erreurs (la bonne étiquette clignote), puis la bonne réponse en marchant jusqu'au pupitre
  for (let e = 0; e < 2; e++) { await coger(false); await alAtril(); if (e === 0) await foto('4_error', 2300); await espera('!v.pausa'); }
  v = await ver(); comprobar(v.errores === 2 && v.ayuda === 'mural' && v.escritas === 0, `deux erreurs : l'étiquette qui clignote est « ${v.ayuda} », rien n'est écrit`);
  await fotoQuieta('5_ayuda');
  await coger(true); await fotoQuieta('6_llevo_la_palabra');
  await a(0, 3.2); await p.keyboard.down('ArrowUp'); await espera('v.pausa', 240000); await p.keyboard.up('ArrowUp');
  v = await ver(); comprobar(Math.abs(v.x) < 0.3 && v.z < 0.9, `le héros a traversé le public par le passage du milieu jusqu'au pupitre (x = ${v.x.toFixed(2)}, z = ${v.z.toFixed(2)})`);
  await espera('v.escritas === 1'); await fotoQuieta('7_la_linea_se_escribe');
  comprobar(await texto() === 'Es un mural de Diego Rivera.', 'phrase complète : ' + await texto());
  let antes = await tinta(); comprobar(antes > 2000, `la ligne est inscrite sur la plaque (${antes} points d'encre)`);

  // Lignes 2 à 5 : bonnes réponses du premier coup
  const FRASES = ['Rivera pintó este mural en 1923.', 'Está en un edificio público.', 'A la derecha, la maestra enseña a leer.', 'El mural cuenta la educación del pueblo.'];
  for (let i = 1; i < 5; i++) {
    await espera(`v.n === ${i} && !v.pausa`); v = await ver();
    comprobar(v.cubos.length === (i === 4 ? 2 : 3), `ligne ${i + 1} : ${await texto()} | plateaux : ${v.cubos.map((k) => k.palabra).join(', ')}`);
    if (i === 4) await fotoQuieta('8_dos_bandejas');
    await coger(true); await alAtril(); await espera(`v.escritas === ${i + 1}`);
    if (i < 4) comprobar(await texto() === FRASES[i - 1], 'phrase complète : ' + await texto());
    const ahora = await tinta(); comprobar(ahora > antes + 1500, `ligne ${i + 1} inscrite (${ahora} points d'encre)`); antes = ahora;
  }
  // Fin : le cartel complet, puis la fête, puis l'écran final
  await espera("v.parte === 'fin'"); await fotoQuieta('9_el_cartel_completo');
  comprobar(await texto() === '', 'cartel complet : aucun autre texte à l\'écran');
  await espera('v.maestra'); v = await ver();
  comprobar(v.visitantes.every((q) => q.clip === 'Applaudissements_debout'), 'les visiteurs applaudissent');
  await p.waitForFunction(() => { const c = window.__patio.camara.position, F = window.__juego.nivel.vistas.FIESTA.pos; return Math.hypot(c.x - F[0], c.y - F[1], c.z - F[2]) < 0.03; }, null, { timeout: 300000 });
  await foto('10_la_fiesta', 1500);
  await p.waitForFunction(() => window.__juego.estado.pantalla === 'final', null, { timeout: 300000 });
  const fin = await p.evaluate(() => ({ cuentas: window.__juego.estado.cuentas, abiertos: window.__juego.estado.abiertos, texto: document.getElementById('pantalla').innerText.replace(/\s+/g, ' ').trim() }));
  comprobar(fin.cuentas[3] === 4 && fin.abiertos === 3, `niveau terminé : ${fin.cuentas[3]} réussites du premier coup sur 5 (attendu 4)`);
  comprobar(/¡Muy bien!/.test(fin.texto) && /¡Mural terminado!/i.test(fin.texto) && /Otra vez/i.test(fin.texto), 'écran final : ' + fin.texto);
  await foto('11_pantalla_final', 2500);
  const errores = await cerrar();
  console.log(fallos.length ? 'ÉCHECS\n' + fallos.join('\n') : 'niveau 4 : tout est conforme');
  process.exit(errores || fallos.length ? 1 : 0);
})().catch((e) => { console.error(String(e)); process.exit(1); });
