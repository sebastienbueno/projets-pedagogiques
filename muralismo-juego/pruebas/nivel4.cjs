// Joue le niveau 4 en entier (l'ouverture, la démonstration, les cinq lignes du cartel et les trois lieux à chercher, erreurs et
// aide, fin) jusqu'à l'écran
// final, et prend les captures. Le geste du niveau : la loupe. En plein jour, toutes les réponses sont écrites sur la fresque, chacune
// près de ce qu'elle désigne ; la manette (ici les flèches) promène une loupe qui montre la fresque agrandie ; garder la loupe sur
// la bonne réponse l'inscrit sur le cartel. Ni bouton Acción ni objet à porter.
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
  const ver = () => p.evaluate(() => window.__juego.nivel.ver());
  const espera = (f, ms = 400000) => p.waitForFunction(new Function(`const v = window.__juego.nivel?.ver?.(); return v && (${f});`), null, { timeout: ms });
  const texto = () => p.evaluate(() => document.querySelector('#consigna')?.textContent.replace(/\s+/g, ' ').trim() ?? '');
  const dice = (r) => p.waitForFunction((r) => new RegExp(r).test(document.querySelector('#consigna')?.textContent.replace(/\s+/g, ' ') || ''), r, { timeout: 400000 });
  // l'encre sur la feuille du cartel : nombre de points qui ne sont plus de la couleur du papier (hors cadre)
  const tinta = () => p.evaluate(() => { const h = window.__juego.nivel.hoja, d = h.getContext('2d').getImageData(20, 20, h.width - 40, h.height - 40).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 200) n++; return n; });
  // toutes les réponses lisibles : dans l'image, sous la consigne, sans se chevaucher
  const lisibles = async (n) => {
    const cajas = await p.evaluate(() => [...document.querySelectorAll('.rotulo.respuesta>span')].map((e) => e.getBoundingClientRect()).map((b) => ({ l: b.left, r: b.right, t: b.top, b: b.bottom })));
    const cons = await p.evaluate(() => document.querySelector('#consigna .cartel').getBoundingClientRect().bottom), ancho = await p.evaluate(() => innerWidth);
    const choque = cajas.some((a, i) => cajas.some((b, j) => j > i && a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b));
    comprobar(cajas.length === n && cajas.every((b) => b.l > 0 && b.r < ancho && b.t > cons) && !choque, `les ${n} réponses sont lisibles, sous la consigne, sans se chevaucher`);
  };
  const LIBRE = { x: -2.8, y: 6.1 };   // un coin de la fresque loin de toutes les réponses
  const zona = (k) => p.evaluate((k) => { const n = window.__juego.nivel, q = n.mural.punto(n.zonas[k]); return { x: q.x, y: q.y }; }, k);
  const enReposo = (v) => p.evaluate((l) => { const r = window.__juego.nivel.reposo; return Math.hypot(l.x - r.x, l.y - r.y) < 0.05; }, v.lupa);
  const apuntar = (q) => p.evaluate(([x, y]) => window.__juego.nivel.apuntar(x, y), [q.x, q.y]);
  // La loupe y va aux flèches du clavier
  const TECLAS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'], baja = new Set();
  const teclas = async (quiero) => { for (const k of TECLAS) { if (quiero.has(k) && !baja.has(k)) { await p.keyboard.down(k); baja.add(k); } else if (!quiero.has(k) && baja.has(k)) { await p.keyboard.up(k); baja.delete(k); } } };
  const mover = async (q, hasta = () => false) => {
    for (let i = 0; i < 1500; i++) {
      const v = await ver(), dx = q.x - v.lupa.x, dy = q.y - v.lupa.y;
      if (hasta(v) || (Math.abs(dx) < 0.2 && Math.abs(dy) < 0.2)) break;
      const s = new Set(); if (dx > 0.15) s.add('ArrowRight'); if (dx < -0.15) s.add('ArrowLeft'); if (dy > 0.15) s.add('ArrowUp'); if (dy < -0.15) s.add('ArrowDown');
      await teclas(s); await p.waitForTimeout(40);
    }
    await teclas(new Set());
  };

  await p.evaluate(() => window.__juego.ir.nivel(3));
  comprobar(await p.evaluate(() => getComputedStyle(document.getElementById('accion')).display) === 'none', 'le bouton Acción n\'est pas affiché');
  comprobar(await p.evaluate(() => window.__juego.lugar?.() === 'muro'), 'le niveau se joue devant le grand mur');
  await dice('Hoy es la inauguración\\. Presento el mural restaurado al público\\.');
  comprobar(true, 'ouverture : « Hoy es la inauguración. Presento el mural restaurado al público. »');
  let v = await ver();
  comprobar(v.invitados.length === 8 && new Set(v.invitados.map((q) => q.alto)).size === 8 && await p.evaluate(() => window.__juego.nivel.trajes()) === 8, 'huit invités tous différents : huit tailles, huit tenues');
  comprobar(v.bancos === 12 && v.maestra === 'Idle', 'le décor : douze bancs en trois rangs ; la maîtresse est là');
  await foto('1_la_apertura', 2500);
  await espera('v.demo');
  v = await ver();
  comprobar(Math.hypot(v.heroe.x - 3.75, v.heroe.z + 2.7) < 0.1, 'l\'héroïne est au pupitre');
  await dice('Muevo la lupa con la palanca\\. Miro el mural y elijo la palabra correcta\\.');
  comprobar(true, 'démonstration : « Muevo la lupa con la palanca. Miro el mural y elijo la palabra correcta. »');
  await foto('3_demostracion', 2500);
  await espera("v.parte === 'a' && !v.pausa"); v = await ver();
  comprobar(/Es un ____ de Diego Rivera\. ?PRESENTO el mural\. ELIJO la palabra correcta\./.test(await texto()) && v.palabras.map((q) => q.palabra).sort().join() === 'cuadro,libro,mural', `ligne 1 : ${await texto()} | mots sur le mur : ${v.palabras.map((q) => q.palabra).join(', ')}`);
  const vacia = await tinta(); comprobar(v.escritas === 0 && vacia === 0, `la plaque du pupitre est vide (${vacia} point d'encre)`);
  comprobar(v.lupa.visible && await p.evaluate(() => getComputedStyle(window.__juego.nivel.lente).display !== 'none'), 'la loupe est à l\'écran');
  const libro = v.palabras.find((q) => q.palabra === 'libro');
  comprobar(Math.hypot(libro.x - 1.701, libro.y - 3.461) < 0.05, `« libro » est écrit près du livre de la maîtresse (${libro.x.toFixed(2)}, ${libro.y.toFixed(2)})`);
  await lisibles(3);
  await foto('4_linea_1', 1500);
  // la loupe part du mur nu, à droite de la fresque : sans la bouger, rien n'est choisi
  comprobar(await enReposo(v), 'la loupe part du mur nu, à droite de la fresque');
  await p.waitForTimeout(4000); v = await ver();
  comprobar(v.progreso === 0 && v.errores === 0 && v.escritas === 0 && !v.pausa, 'sans bouger la loupe : rien n\'est choisi');

  // Ligne 1, aux flèches. Un mauvais mot : « No. Leo otra vez. » ; y rester ne répond pas deux fois
  const malo = v.palabras.find((q) => !q.buena);
  await mover(malo, (w) => w.errores === 1 || w.progreso > 0.3);
  await espera('v.errores === 1'); await foto('5_error', 300);
  comprobar(/No\. Leo otra vez\./.test(await texto()), `mauvais mot (« ${malo.palabra} ») : ${await texto()}`);
  await espera('!v.pausa'); await p.waitForTimeout(2500); v = await ver();
  comprobar(v.errores === 1 && !v.pausa && v.ayuda === '' && v.escritas === 0, 'la loupe restée sur la réponse refusée ne répond pas une seconde fois ; pas encore d\'aide');
  // la loupe quitte la réponse et y revient : seconde erreur, la bonne réponse clignote
  await apuntar(LIBRE); await p.waitForTimeout(400); await apuntar(malo);
  await espera('v.errores === 2 && !v.pausa'); v = await ver();
  comprobar(v.ayuda === 'mural' && v.escritas === 0, `deux erreurs : le mot qui clignote est « ${v.ayuda} », rien n'est écrit`);
  await apuntar(LIBRE); await foto('6_ayuda', 700);
  // la bonne réponse, aux flèches : le bord de la loupe se remplit, le public applaudit, la ligne s'inscrit
  const bueno = v.palabras.find((q) => q.buena);
  await mover(bueno, (w) => w.progreso > 0.4); v = await ver();
  comprobar(v.progreso > 0, `la loupe sur « ${bueno.palabra} » : le bord de la loupe se remplit (${(v.progreso * 100).toFixed(0)} %)`);
  await foto('7_la_lupa', 0);
  await dice('Es un mural de Diego Rivera\\.'); v = await ver();
  comprobar(v.invitados.every((q) => q.clip === 'Applaudissements_debout'), 'phrase complète : « Es un mural de Diego Rivera. », le public applaudit');
  await foto('8_aplausos', 200);
  await espera('v.escritas === 1'); await foto('9_la_linea_se_escribe', 1500);
  let antes = await tinta(); comprobar(antes > 2000, `la ligne est inscrite sur la plaque (${antes} points d'encre)`);

  // Premier lieu à chercher : « El soldado está a la izquierda. » ; la loupe immobile sur la mauvaise partie : erreur ; deux erreurs : le cadre clignote
  await espera("v.n === 1 && !v.pausa"); v = await ver();
  comprobar(v.tipo === 'lugar' && v.lugar === 'izquierda' && /El soldado está a la izquierda\. ?BUSCO el lugar con la lupa\./.test(await texto()) && v.palabras.length === 0 && await enReposo(v),
    `premier lieu : ${await texto()} | aucun mot sur le mur, la loupe au départ`);
  await foto('9b_lugar', 1200);
  await mover(await zona('centro')); v = await ver();
  comprobar(v.zona === 'centro' && v.errores === 0, 'la loupe déplacée aux flèches jusqu\'au centre : pas encore de réponse');
  await espera('v.errores === 1'); await foto('9c_lugar_error', 300);
  comprobar(/No\. Leo otra vez\./.test(await texto()), 'la loupe immobile au centre : ' + await texto());
  await espera('!v.pausa'); await p.waitForTimeout(3500); v = await ver();
  comprobar(v.errores === 1 && v.ayuda === '', 'la loupe restée au centre ne répond pas une seconde fois ; pas encore d\'aide');
  await apuntar(await zona('fondo'));
  await espera('v.errores === 2 && !v.pausa'); v = await ver();
  comprobar(v.ayuda === 'izquierda', `deux erreurs : la partie qui clignote est « ${v.ayuda} »`);
  await p.waitForFunction(() => window.__juego.nivel.ver().marco === 'ayuda', null, { timeout: 60000 }); await foto('9d_lugar_ayuda', 0);
  await apuntar(await zona('izquierda'));
  await p.waitForFunction(() => document.querySelector('#consigna')?.textContent.replace(/\s+/g, ' ').trim() === 'El soldado está a la izquierda.', null, { timeout: 400000 }); v = await ver();
  comprobar(v.marco === 'izquierda_soldado' && v.invitados.every((q) => q.clip === 'Applaudissements_debout') && v.escritas === 1,
    `la bonne partie : le cadre entoure le soldat (${v.marco}), le public applaudit, rien ne s'écrit sur le cartel`);
  comprobar(await p.evaluate(() => document.querySelector('#consigna b')?.textContent) === 'a la izquierda', 'le lieu est en gras dans la phrase');
  await foto('9e_lugar_marco', 400);

  // Les questions suivantes : bonnes réponses du premier coup (lignes 2 à 5 du cartel, deux lieux)
  const PASOS = [['cartel', 'Rivera pintó este mural en 1923.', 'nació,pinta,pintó'], ['lugar', 'Los alumnos están en el centro.', 'centro'],
    ['cartel', 'Está en un edificio público.', 'Es,Está,Hay'], ['lugar', 'La maestra está a la derecha.', 'derecha'],
    ['cartel', 'A la derecha, la maestra enseña a leer.', 'enseña,pinta,protege'], ['cartel', 'El mural cuenta la educación del pueblo.', 'la educación,la guerra']];
  let linea = 1;
  for (let j = 0; j < PASOS.length; j++) {
    const [tipo, frase, mots] = PASOS[j], i = j + 2;
    await espera(`v.n === ${i} && !v.pausa`); v = await ver();
    comprobar(await enReposo(v), `question ${i + 1} : la loupe repart du mur nu`);
    if (tipo === 'lugar') {
      comprobar(v.tipo === 'lugar' && v.lugar === mots && v.palabras.length === 0 && /BUSCO el lugar con la lupa\./.test(await texto()), `question ${i + 1}, lieu : ${await texto()}`);
      await apuntar(await zona(mots));
      await p.waitForFunction((f) => document.querySelector('#consigna')?.textContent.replace(/\s+/g, ' ').trim() === f, frase, { timeout: 400000 });
      comprobar(true, 'phrase complète : ' + frase);
      if (mots === 'derecha') await foto('9f_la_maestra', 300);
      continue;
    }
    linea++;
    comprobar(v.palabras.map((k) => k.palabra).sort().join() === mots, `ligne ${linea} : ${await texto()} | mots sur le mur : ${v.palabras.map((k) => k.palabra).join(', ')}`);
    await lisibles(linea === 5 ? 2 : 3);
    if (linea === 4) {   // « enseña » près de la maîtresse, « protege » près du soldat
      const e = v.palabras.find((k) => k.palabra === 'enseña'), pr = v.palabras.find((k) => k.palabra === 'protege');
      comprobar(e.x > 1 && e.y > 3.5 && pr.x < -1 && pr.y > 4.5, `« enseña » près de la maîtresse (${e.x.toFixed(1)}, ${e.y.toFixed(1)}), « protege » près du soldat (${pr.x.toFixed(1)}, ${pr.y.toFixed(1)})`);
      await foto('10_ensena_protege', 1500);
    }
    if (linea === 5) await foto('11_dos_palabras', 1500);
    await apuntar(v.palabras.find((k) => k.buena));
    await p.waitForFunction((f) => document.querySelector('#consigna')?.textContent.replace(/\s+/g, ' ').trim() === f, frase, { timeout: 400000 });
    comprobar(true, 'phrase complète : ' + frase);
    await espera(`v.escritas === ${linea}`);
    let ahora = await tinta(); for (let k = 0; k < 60 && ahora <= antes + 1500; k++) { await p.waitForTimeout(500); ahora = await tinta(); }   // la ligne s'écrit de gauche à droite
    comprobar(ahora > antes + 1500, `ligne ${linea} inscrite (${ahora} points d'encre)`); antes = ahora;
  }
  // Fin : le cartel complet, puis la fête, puis l'écran final
  await espera("v.parte === 'fin'"); await foto('12_el_cartel_completo', 4000);
  comprobar(await texto() === '' && !(await ver()).lupa.visible, 'cartel complet : aucun autre texte à l\'écran, plus de loupe');
  await espera("v.maestra === 'Pointer'"); v = await ver();
  comprobar(v.invitados.every((i) => i.clip === 'Applaudissements_debout'), 'la maîtresse montre le cartel ; les huit invités applaudissent');
  await p.waitForFunction(() => { const c = window.__patio.camara.position, F = window.__juego.nivel.vistas.FIESTA.pos; return Math.hypot(c.x - F[0], c.y - F[1], c.z - F[2]) < 0.03; }, null, { timeout: 400000 });
  await foto('13_la_fiesta', 1500);
  await p.waitForFunction(() => window.__juego.estado.pantalla === 'final', null, { timeout: 400000 });
  const fin = await p.evaluate(() => ({ cuentas: window.__juego.estado.cuentas, abiertos: window.__juego.estado.abiertos, texto: document.getElementById('pantalla').innerText.replace(/\s+/g, ' ').trim() }));
  comprobar(fin.cuentas[3] === 6 && fin.abiertos === 3, `niveau terminé : ${fin.cuentas[3]} réussites du premier coup sur 8 (attendu 6)`);
  comprobar(/¡Muy bien!/.test(fin.texto) && /¡Mural terminado!/i.test(fin.texto), 'la fête finale : ' + fin.texto);
  // la fête : devant les deux fresques, l'héroïne lève les bras, la maîtresse parle, les huit invités applaudissent
  let f = await ver();
  comprobar(f.parte === 'fiesta' && f.murales === 2 && f.heroe === 'Victoire' && f.maestra === 'Talk_Passionately' && f.invitados.length === 8 && f.invitados.every((c) => c === 'Applaudissements_debout'),
    `la fête : deux fresques, l'héroïne ${f.heroe}, la maîtresse ${f.maestra}, ${f.invitados.length} invités qui applaudissent`);
  await foto('14_la_fiesta', 3000);
  // puis la page du cahier, à côté de « La trinchera »
  await espera("v.parte === 'cuaderno'"); await p.waitForTimeout(1500);
  const cuad = await p.evaluate(() => document.querySelector('.cuaderno')?.innerText.replace(/\s+/g, ' ').trim() ?? '');
  comprobar(/En tu cuaderno · Expresión escrita/i.test(cuad) && /Presenta «La trinchera» de Orozco/.test(cuad) && /El mural/.test(cuad) && /Lo que vemos/.test(cuad) && /Lo que cuenta/.test(cuad) && /Escribe 80 palabras/.test(cuad) && /Palabras útiles/.test(cuad) && /Otra vez/i.test(cuad),
    'la page du cahier : ' + cuad);
  const caja = await p.evaluate(() => { const b = document.querySelector('.cuaderno').getBoundingClientRect(), z = document.getElementById('zocalo').getBoundingClientRect(); return { b: b.bottom, z: z.top, r: b.right, w: innerWidth }; });
  comprobar(caja.b < caja.z && caja.r < caja.w, `la page tient dans l'image, au-dessus du soubassement (${Math.round(caja.b)} < ${Math.round(caja.z)} px)`);
  await foto('15_el_cuaderno', 500);
  await p.click('.cuaderno [data-a=otra]');
  await p.waitForFunction(() => window.__juego.estado.pantalla === 'titulo', null, { timeout: 60000 });
  comprobar(true, '« Otra vez » ramène au titre');
  const errores = await cerrar();
  console.log(fallos.length ? 'ÉCHECS\n' + fallos.join('\n') : 'niveau 4 : tout est conforme');
  process.exit(errores || fallos.length ? 1 : 0);
})().catch((e) => { console.error(String(e)); process.exit(1); });
