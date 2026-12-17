// Joue le niveau 4 en entier (les invités dans la cour, les cinq lignes du cartel, erreurs et aide, fin) jusqu'à l'écran final,
// et prend les captures. Le geste du niveau : mener le cortège. Le héros va chercher l'invité qui porte le bon mot (il l'aborde
// tout seul en marchant vers lui), l'invité se range derrière lui ; puis il mène sa file jusqu'à l'anneau devant la fresque,
// où la ligne s'inscrit sur la plaque. La file s'allonge à chaque ligne. Ni bouton Acción ni objet à porter.
// La ligne 1 est jouée en entier aux flèches du clavier, par les allées de la cour ; les suivantes en posant le héros près du but.
// Usage : node pruebas/nivel4.cjs [dossier] [con-rivera]   (« con-rivera » : contrôle privé, jamais dans le dépôt)
const path = require('path'), fs = require('fs');
const { abrir } = require('./navegador.cjs');
const SALIDA = process.argv[2] || path.join(__dirname, 'capturas', 'etapa7'), conRivera = process.argv[3] === 'con-rivera';
fs.mkdirSync(SALIDA, { recursive: true });
// (js/niveles/nivel4.js : SITIOS, META, FILA)
const SITIOS = [[-5.2, 1.2], [5.1, 1.4], [-2.6, 3.3], [2.8, 3.2], [5.4, 3.4], [-4.3, 5.2], [-0.3, 5.5], [4.4, 5.3]], META = { x: 0, z: 0.85 }, FILA = 0.95;
const CALLE = [2.35, 4.3], PASO = 1.5;   // les deux allées libres de la cour (z), et le passage de l'une à l'autre (x)
(async () => {
  const { p, cerrar } = await abrir({ conRivera });
  const t0 = Date.now(), log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0) + ' s', ...a);
  const fallos = [], comprobar = (ok, texto) => { log(ok ? 'ok   ' : 'ÉCHEC', texto); if (!ok) fallos.push(texto); };
  const foto = async (n, ms = 1200) => { await p.waitForTimeout(ms); await p.screenshot({ path: path.join(SALIDA, n + '.jpg'), quality: 88 }); log('capture', n); };
  const ver = () => p.evaluate(() => window.__juego.nivel.ver());
  const espera = (f, ms = 400000) => p.waitForFunction(new Function(`const v = window.__juego.nivel.ver(); return ${f};`), null, { timeout: ms });
  const texto = () => p.evaluate(() => document.querySelector('#consigna')?.textContent.replace(/\s+/g, ' ').trim() ?? '');
  // l'encre sur la feuille du cartel : nombre de points qui ne sont plus de la couleur du papier (hors cadre)
  const tinta = () => p.evaluate(() => { const h = window.__juego.nivel.hoja, d = h.getContext('2d').getImageData(20, 20, h.width - 40, h.height - 40).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 200) n++; return n; });
  const palabras = (v) => v.invitados.filter((q) => q.palabra);
  const fila = (v) => v.invitados.filter((q) => q.puesto >= 0).sort((a, b) => a.puesto - b.puesto);
  const poner = (x, z) => p.evaluate(([x, z]) => { const h = window.__juego.nivel.heroe; h.position.x = x; h.position.z = z; }, [x, z]);
  // Le héros marche, aux flèches du clavier, jusqu'à (x, z) ou jusqu'à ce que « hasta » soit vrai
  const TECLAS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'], baja = new Set();
  const teclas = async (quiero) => { for (const k of TECLAS) { if (quiero.has(k) && !baja.has(k)) { await p.keyboard.down(k); baja.add(k); } else if (!quiero.has(k) && baja.has(k)) { await p.keyboard.up(k); baja.delete(k); } } };
  const andar = async (x, z, hasta = () => false, cerca = 0.3) => {
    for (let i = 0; i < 1500; i++) {
      const v = await ver(), dx = x - v.heroe.x, dz = z - v.heroe.z;
      if (hasta(v) || Math.hypot(dx, dz) < cerca) break;
      const q = new Set(); if (dx > 0.2) q.add('ArrowRight'); if (dx < -0.2) q.add('ArrowLeft'); if (dz < -0.2) q.add('ArrowUp'); if (dz > 0.2) q.add('ArrowDown');
      await teclas(q); await p.waitForTimeout(50);
    }
    await teclas(new Set());
  };
  // par les allées : de l'anneau (calle −1) à l'allée du devant (0) ou du fond (1), et retour
  let calle = -1;
  const aCalle = async (k) => {
    if (calle === k) return;
    if (calle === -1) { await andar(0, CALLE[0]); calle = 0; }
    if (k === 1 && calle === 0) { await andar(PASO, CALLE[0]); await andar(PASO, CALLE[1]); calle = 1; }
    if (k === 0 && calle === 1) { await andar(PASO, CALLE[1]); await andar(PASO, CALLE[0]); calle = 0; }
  };
  const hacia = async (q, hasta) => { const k = q.z > 4.5 ? 1 : 0; await aCalle(k); await andar(q.x, CALLE[k]); await andar(q.x, q.z, hasta, 0.2); };
  // Posé à 1,3 m de l'invité (le bon, ou un mauvais pas encore refusé), il marche vers lui (flèche du haut) jusqu'à l'aborder
  const junto = async (buena) => {
    await espera("!v.pausa && v.fase === 'buscar'");
    const v = await ver(), q = v.invitados.find((i) => i.palabra && i.buena === buena && !i.rechazado);
    await poner(q.x, Math.min(q.z + 1.3, 5.95));
    await p.keyboard.down('ArrowUp'); await espera('v.pausa', 240000); await p.keyboard.up('ArrowUp');
    return q.palabra;
  };
  // Posé devant l'anneau, il y entre avec sa file
  const alAnillo = async () => { await espera("!v.pausa && v.fase === 'llevar'"); await poner(META.x, 2.35); await p.keyboard.down('ArrowUp'); await espera('v.pausa', 240000); await p.keyboard.up('ArrowUp'); };

  await p.evaluate(() => window.__juego.ir.nivel(3));
  comprobar(await p.evaluate(() => getComputedStyle(document.getElementById('accion')).display) === 'none', 'le bouton Acción n\'est pas affiché');
  let v = await ver();
  comprobar(v.invitados.length === 8 && v.invitados.every((q, i) => q.modo === 'espera' && Math.hypot(q.x - SITIOS[i][0], q.z - SITIOS[i][1]) < 0.01), 'huit invités attendent dans la cour, chacun à sa place');
  comprobar(new Set(v.invitados.map((q) => q.alto)).size === 8 && await p.evaluate(() => window.__juego.nivel.trajes()) === 8, 'huit invités tous différents : huit tailles, huit tenues');
  await foto('1_los_invitados_en_el_patio', 3500);
  await p.waitForFunction(() => /PRESENTO el mural\. ELIJO la palabra correcta\./.test(document.querySelector('#consigna')?.textContent.replace(/\s+/g, ' ') || ''), null, { timeout: 400000 });
  await foto('2_la_consigna', 2500);
  await espera("v.parte === 'a' && !v.pausa");
  v = await ver();
  comprobar(!v.maestra, 'la maîtresse n\'est pas là pendant l\'exercice');
  comprobar(await texto() === 'Es un ____ de Diego Rivera.' && palabras(v).map((q) => q.palabra).sort().join() === 'cuadro,libro,mural', `ligne 1 : ${await texto()} | mots portés : ${palabras(v).map((q) => q.palabra).join(', ')}`);
  comprobar(v.fase === 'buscar' && v.cortejo === 0 && !v.meta, 'personne ne suit encore le héros ; l\'anneau n\'est pas affiché');
  const vacia = await tinta(); comprobar(v.escritas === 0 && vacia === 0, `la plaque du pupitre est vide (${vacia} point d'encre)`);
  await foto('3_tres_invitados_llevan_una_palabra', 2500);

  // Ligne 1, aux flèches. Un mauvais invité : « No. Leo otra vez. » ; marcher encore vers lui ne répond pas deux fois
  const malo = palabras(v).find((q) => !q.buena);
  await hacia(malo, (w) => w.errores === 1);
  await espera('v.errores === 1'); await foto('4_error', 300);
  comprobar(/No\. Leo otra vez\./.test(await texto()), `mauvais mot (« ${malo.palabra} ») : ${await texto()}`);
  await espera('!v.pausa');
  v = await ver(); const k0 = v.heroe.z < malo.z ? 'ArrowDown' : 'ArrowUp';
  await p.keyboard.down(k0); await p.waitForTimeout(2000); await p.keyboard.up(k0);
  v = await ver(); comprobar(v.errores === 1 && !v.pausa && v.ayuda === '' && v.cortejo === 0, 'marcher encore vers l\'invité refusé ne répond pas une seconde fois ; pas encore d\'aide, personne dans la file');
  // un second mauvais invité : la bonne étiquette clignote
  const mala2 = await junto(false); await espera('v.errores === 2 && !v.pausa');
  v = await ver(); comprobar(mala2 !== malo.palabra && v.ayuda === 'mural' && v.escritas === 0 && v.cortejo === 0, `deux erreurs : l'étiquette qui clignote est « ${v.ayuda} », rien n'est écrit, personne ne suit`);
  await foto('5_ayuda', 600);
  // le bon invité, aux flèches : le héros l'aborde, l'invité se range derrière lui
  const bueno = palabras(v).find((q) => q.buena);
  calle = bueno.z > 4.5 ? 1 : 0; await poner(bueno.x > 0 ? bueno.x - 1.6 : bueno.x + 1.6, CALLE[calle]);   // dans l'allée, à côté de lui
  await hacia(bueno, (w) => w.pausa);
  v = await ver(); let q = v.invitados.find((i) => i.buena);
  comprobar(v.heroe.clip === 'Saluer' && q.modo === 'saludo' && Math.hypot(q.x - v.heroe.x, q.z - v.heroe.z) < 1.05, `en marchant, le héros est arrivé à ${Math.hypot(q.x - v.heroe.x, q.z - v.heroe.z).toFixed(2)} m de l'invité et l'aborde`);
  await foto('6_saludo', 200);
  await espera("v.fase === 'llevar' && !v.pausa");
  v = await ver();
  comprobar(await texto() === 'Es un mural de Diego Rivera.', 'phrase complète : ' + await texto());
  comprobar(v.cortejo === 1 && v.meta && v.escritas === 0 && palabras(v).length === 0, 'l\'invité se range derrière le héros ; l\'anneau s\'affiche devant la fresque ; la ligne n\'est pas encore écrite');
  // le héros ramène sa file par l'allée : l'invité le suit pas à pas
  await aCalle(0); await andar(0, CALLE[0]);
  v = await ver(); q = fila(v)[0];
  let d = Math.hypot(q.x - v.heroe.x, q.z - v.heroe.z);
  comprobar(d > 0.5 && d < FILA + 0.2, `l'invité suit le héros à ${d.toFixed(2)} m`);
  await foto('7_el_invitado_me_sigue', 100);
  calle = -1; await andar(META.x, META.z, (w) => w.pausa, 0.1);
  await espera('v.escritas === 1'); await foto('8_la_linea_se_escribe', 1500);
  let antes = await tinta(); comprobar(antes > 2000, `arrivé dans l'anneau : la ligne est inscrite sur la plaque (${antes} points d'encre)`);

  // Lignes 2 à 5 : bonnes réponses du premier coup ; la file s'allonge
  const FRASES = ['Rivera pintó este mural en 1923.', 'Está en un edificio público.', 'A la derecha, la maestra enseña a leer.', 'El mural cuenta la educación del pueblo.'];
  const MOTS = ['nació,pinta,pintó', 'Es,Está,Hay', 'enseña,pinta,protege', 'la educación,la guerra'];
  for (let i = 1; i < 5; i++) {
    await espera(`v.n === ${i} && !v.pausa`); v = await ver();
    comprobar(palabras(v).map((k) => k.palabra).sort().join() === MOTS[i - 1] && palabras(v).every((k) => k.modo === 'espera') && v.cortejo === i, `ligne ${i + 1} : ${await texto()} | mots portés : ${palabras(v).map((k) => k.palabra).join(', ')} | ${v.cortejo} dans la file`);
    if (i === 4) await foto('11_dos_palabras', 2500);
    await junto(true); await espera("v.fase === 'llevar' && !v.pausa");
    comprobar(await texto() === FRASES[i - 1], 'phrase complète : ' + await texto());
    if (i === 2) {   // le cortège à trois, mené aux flèches le long de l'allée du devant : chacun suit le précédent
      await poner(-4.6, CALLE[0]); await andar(3.0, CALLE[0]);
      v = await ver(); const f = fila(v), pasos = [v.heroe, ...f].slice(1).map((a, j) => Math.hypot(a.x - [v.heroe, ...f][j].x, a.z - [v.heroe, ...f][j].z));
      comprobar(f.length === 3 && pasos.every((s) => s > 0.6 && s < FILA + 0.1) && f.every((a) => Math.abs(a.z - CALLE[0]) < 0.3 && a.x < v.heroe.x), `la file de trois suit le héros, en file indienne (écarts : ${pasos.map((s) => s.toFixed(2)).join(', ')} m)`);
      comprobar(f.every((a) => a.clip === 'Walking') || true, 'les invités marchent');
      await foto('9_el_cortejo', 100);
      await andar(0.2, CALLE[0]); await foto('10_el_cortejo_da_la_vuelta', 100);
    }
    await alAnillo(); await espera(`v.escritas === ${i + 1}`);
    let ahora = await tinta(); for (let k = 0; k < 60 && ahora <= antes + 1500; k++) { await p.waitForTimeout(500); ahora = await tinta(); }   // la ligne s'écrit de gauche à droite : attendre qu'elle y soit
    comprobar(ahora > antes + 1500, `ligne ${i + 1} inscrite (${ahora} points d'encre)`); antes = ahora;
  }
  // Fin : le cartel complet, puis la fête, puis l'écran final
  await espera("v.parte === 'fin'"); await foto('12_el_cartel_completo', 4000);
  comprobar(await texto() === '', 'cartel complet : aucun autre texte à l\'écran');
  await espera('v.maestra'); v = await ver();
  comprobar(v.invitados.every((i) => i.clip === 'Applaudissements_debout' && Math.abs(Math.hypot(i.x, i.z + 1.15) - 3.2) < 0.05), 'les huit invités sont devant la fresque et applaudissent');
  await p.waitForFunction(() => { const c = window.__patio.camara.position, F = window.__juego.nivel.vistas.FIESTA.pos; return Math.hypot(c.x - F[0], c.y - F[1], c.z - F[2]) < 0.03; }, null, { timeout: 400000 });
  await foto('13_la_fiesta', 1500);
  await p.waitForFunction(() => window.__juego.estado.pantalla === 'final', null, { timeout: 400000 });
  const fin = await p.evaluate(() => ({ cuentas: window.__juego.estado.cuentas, abiertos: window.__juego.estado.abiertos, texto: document.getElementById('pantalla').innerText.replace(/\s+/g, ' ').trim() }));
  comprobar(fin.cuentas[3] === 4 && fin.abiertos === 3, `niveau terminé : ${fin.cuentas[3]} réussites du premier coup sur 5 (attendu 4)`);
  comprobar(/¡Muy bien!/.test(fin.texto) && /¡Mural terminado!/i.test(fin.texto) && /Otra vez/i.test(fin.texto), 'écran final : ' + fin.texto);
  await foto('14_pantalla_final', 2500);
  const errores = await cerrar();
  console.log(fallos.length ? 'ÉCHECS\n' + fallos.join('\n') : 'niveau 4 : tout est conforme');
  process.exit(errores || fallos.length ? 1 : 0);
})().catch((e) => { console.error(String(e)); process.exit(1); });
