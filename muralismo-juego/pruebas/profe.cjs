// Mode professeur (#profe) : rien de visible sans lui ; avec lui, tous les niveaux ouverts, « Saltar » et la réponse attendue.
// Toujours sans les images de Rivera : les captures vont dans le dépôt (pruebas/capturas/profe/).
// Usage : node pruebas/profe.cjs
const { abrir } = require('./navegador.cjs'); const path = require('path'), fs = require('fs');
const DIR = path.join(__dirname, 'capturas/profe'); fs.mkdirSync(DIR, { recursive: true });
const t0 = Date.now(), log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0) + ' s', ...a);
const fallos = [], comprobar = (ok, texto) => { log(ok ? 'ok  ' : 'ÉCHEC', texto); if (!ok) fallos.push(texto); };

const util = (p) => ({
  pulsar: (sel) => p.click(sel, { noWaitAfter: true, timeout: 180000 }),
  pantalla: (n) => p.waitForFunction((n) => window.__juego.estado.pantalla === n, n, { timeout: 400000 }),
  ver: () => p.evaluate(() => window.__juego.nivel.ver()),
  libre: (parte) => p.waitForFunction((q) => { const v = window.__juego.nivel?.ver?.(); return v && v.parte === q && !v.pausa; }, parte, { timeout: 400000 }),
  profe: () => p.evaluate(() => ({ saltar: !!document.querySelector('[data-a=saltar]'), respuesta: document.querySelector('#respuesta')?.textContent ?? null })),
  foto: (n) => p.screenshot({ path: path.join(DIR, n + '.jpg'), quality: 82 }),
});

(async () => {
  // --- Sans #profe : l'élève ne voit rien du mode professeur ---------------------------
  let s = await abrir({ ancho: 1600, alto: 1068, hash: '#q=0' }), u = util(s.p), e;
  e = await u.profe(); comprobar(!e.saltar && e.respuesta === null, 'élève, titre : ni « Saltar » ni réponse');
  await u.pulsar('[data-a=niveles]'); await u.pantalla('niveles'); await s.p.waitForTimeout(1500);
  e = await s.p.evaluate(() => [document.querySelectorAll('.nivel').length, document.querySelectorAll('.nivel.cerrado').length]);
  comprobar(e[0] === 4 && e[1] === 3, `élève, « Niveles » : ${e[0]} cartes dont ${e[1]} fermées (attendu 4 et 3)`);
  await u.foto('1_niveles_alumno');
  await u.pulsar('.nivel[data-n="2"]'); await s.p.waitForTimeout(1500);
  comprobar(await s.p.evaluate(() => window.__juego.estado.pantalla) === 'niveles', 'élève : une carte fermée ne lance rien');
  await u.pulsar('.nivel[data-n="0"]'); await u.pantalla('carton');
  e = await u.profe(); comprobar(!e.saltar && e.respuesta === null, 'élève, carton : ni « Saltar » ni réponse');
  await u.pantalla('nivel'); await s.p.waitForTimeout(3000); await s.p.evaluate(() => window.__juego.nivel.saltar()); await u.libre('a');
  e = await u.profe(); comprobar(!e.saltar && e.respuesta === null, 'élève, niveau 1 : ni « Saltar » ni réponse');
  if (await s.cerrar()) fallos.push('erreurs de console (élève)');

  // --- Avec #profe ----------------------------------------------------------------------
  s = await abrir({ ancho: 1600, alto: 1068, hash: '#profe&q=0' }); u = util(s.p);
  await u.pulsar('[data-a=niveles]'); await u.pantalla('niveles'); await s.p.waitForTimeout(1500);
  e = await s.p.evaluate(() => [document.querySelectorAll('.nivel').length, document.querySelectorAll('.nivel.cerrado').length]);
  comprobar(e[0] === 4 && e[1] === 0, `profe, « Niveles » : ${e[0]} cartes dont ${e[1]} fermées (attendu 4 et 0)`);
  await u.foto('2_niveles_profe');
  await u.pulsar('.nivel[data-n="0"]'); await u.pantalla('carton');
  comprobar((await u.profe()).saltar, 'profe, carton : « Saltar » présent');
  await u.pulsar('[data-a=saltar]'); await u.pantalla('nivel'); log('carton sauté');
  await s.p.waitForTimeout(2000); await u.pulsar('[data-a=saltar]'); await u.libre('a'); log('présentation sautée');

  // Partie A : la réponse affichée est le bon cartel ; six « Saltar » mènent à la partie B
  for (let i = 0; i < 6; i++) {
    const v = await u.ver(), r = (await u.profe()).respuesta, bueno = v.bueno.x < 0 ? 'UN CUADRO' : 'UN MURAL';
    comprobar(v.parte === 'a' && v.n === i && r === bueno && v.placas === 10 - i, `partie A, item ${i + 1} : réponse « ${r} » (attendu « ${bueno} »), ${v.placas} plaques`);
    if (i === 0) await u.foto('3_parte_a');
    await u.pulsar('[data-a=saltar]'); await s.p.waitForTimeout(600);
  }
  await u.libre('b'); log('partie B');
  const BUENAS = ['1921', 'es', 'está', 'todos'];
  for (let i = 0; i < 4; i++) {
    const v = await u.ver(), r = (await u.profe()).respuesta;
    comprobar(v.parte === 'b' && v.n === i && r === BUENAS[i] && v.placas === 4 - i, `partie B, phrase ${i + 1} : réponse « ${r} » (attendu « ${BUENAS[i]} »), ${v.placas} plaques`);
    if (i === 1) await u.foto('4_parte_b');
    await u.pulsar('[data-a=saltar]'); await s.p.waitForTimeout(600);
  }
  e = await u.ver(); comprobar(e.parte === 'fin' && e.placas === 0, `fin du niveau 1 : partie « ${e.parte} », ${e.placas} plaque restante`);
  comprobar((await u.profe()).respuesta === null, 'fin du niveau 1 : plus de réponse affichée');

  // Niveau 2 : la réponse affichée est le lieu attendu (partie A), puis le mot attendu (partie B)
  await u.pulsar('[data-a=saltar]'); await u.pantalla('carton');
  comprobar(await s.p.evaluate(() => window.__juego.estado.nivel) === 1, 'carton du niveau 2');
  await u.pulsar('[data-a=saltar]'); await u.pantalla('nivel'); log('carton sauté');
  await s.p.waitForTimeout(2000); await u.pulsar('[data-a=saltar]'); await u.libre('a'); log('présentation sautée');
  const LUGARES2 = ['a la derecha', 'a la izquierda', 'en el centro', 'al fondo'];
  for (let i = 0; i < 4; i++) {
    await u.libre('a');   // après le plan sur la fresque
    const v = await u.ver(), r = (await u.profe()).respuesta;
    comprobar(v.parte === 'a' && v.n === i && r === LUGARES2[i], `niveau 2, partie A, phrase ${i + 1} : réponse « ${r} » (attendu « ${LUGARES2[i]} »)`);
    if (i === 0) await u.foto('5_nivel_2');
    await u.pulsar('[data-a=saltar]'); await s.p.waitForTimeout(600);
  }
  await u.libre('b'); log('niveau 2, partie B');
  const BUENAS2 = ['enseña', 'protege', 'la educación'];
  for (let i = 0; i < 3; i++) {
    const v = await u.ver(), r = (await u.profe()).respuesta;
    comprobar(v.parte === 'b' && v.n === i && r === BUENAS2[i], `niveau 2, partie B, phrase ${i + 1} : réponse « ${r} » (attendu « ${BUENAS2[i]} »)`);
    if (i === 0) await u.foto('6_nivel_2_parte_b');
    await u.pulsar('[data-a=saltar]'); await s.p.waitForTimeout(600);
  }
  e = await u.ver(); comprobar(e.parte === 'fin', `fin du niveau 2 : partie « ${e.parte} »`);

  // Niveau 3 : la réponse affichée est la fresque et la partie attendues (partie A), puis le verbe attendu, qui est sur un des six objets (partie B)
  await u.pulsar('[data-a=saltar]'); await u.pantalla('carton');
  comprobar(await s.p.evaluate(() => window.__juego.estado.nivel) === 2, 'carton du niveau 3');
  await u.pulsar('[data-a=saltar]'); await u.pantalla('nivel'); log('carton sauté');
  await s.p.waitForTimeout(2000); await u.pulsar('[data-a=saltar]'); await u.libre('a'); log('présentation sautée');
  for (let i = 0; i < 6; i++) {
    await u.libre('a');
    const v = await u.ver(), r = (await u.profe()).respuesta, bueno = `${['RIVERA', 'OROZCO'][v.bueno.i]} · ${v.bueno.zona}`;
    comprobar(v.parte === 'a' && v.n === i && r === bueno && !v.pausa && v.enMano, `niveau 3, partie A, carte ${i + 1} (« ${v.carta} ») : réponse « ${r} » (attendu « ${bueno} »)`);
    if (i === 0) await u.foto('7_nivel_3');
    await u.pulsar('[data-a=saltar]'); await s.p.waitForTimeout(600);
  }
  await u.libre('b'); log('niveau 3, partie B');
  const BUENAS3 = ['nació', 'vivió', 'pintó', 'pintó', 'nació', 'vivió'];
  for (let i = 0; i < BUENAS3.length; i++) {
    await u.libre('b');
    const v = await u.ver(), r = (await u.profe()).respuesta;
    comprobar(v.parte === 'b' && v.n === i && r === BUENAS3[i] && v.cubos.length === 6 && v.cubos.filter((d) => d.buena).map((d) => d.palabra).join() === BUENAS3[i], `niveau 3, partie B, phrase ${i + 1} : réponse « ${r} » (attendu « ${BUENAS3[i]} »), sur un des six objets`);
    if (i === 0) await u.foto('8_nivel_3_parte_b');
    await u.pulsar('[data-a=saltar]'); await s.p.waitForTimeout(600);
  }
  e = await u.ver(); comprobar(e.parte === 'fin', `fin du niveau 3 : partie « ${e.parte} »`);

  // Niveau 4 : la réponse affichée est le mot attendu, qui est sur le mur ; à chaque « Saltar », la ligne s'écrit sur le cartel
  await u.pulsar('[data-a=saltar]'); await u.pantalla('carton');
  comprobar(await s.p.evaluate(() => window.__juego.estado.nivel) === 3, 'carton du niveau 4');
  await u.pulsar('[data-a=saltar]'); await u.pantalla('nivel'); log('carton sauté');
  await s.p.waitForTimeout(2000); await u.pulsar('[data-a=saltar]'); await u.libre('a'); log('présentation sautée');
  // huit questions : les cinq lignes du cartel, et entre elles trois lieux à chercher à la loupe
  const PASOS4 = [['cartel', 'mural'], ['lugar', 'a la izquierda'], ['cartel', 'pintó'], ['lugar', 'en el centro'], ['cartel', 'Está'], ['lugar', 'a la derecha'], ['cartel', 'enseña'], ['cartel', 'la educación']];
  let lineas = 0;
  for (let i = 0; i < PASOS4.length; i++) {
    await u.libre('a');
    const v = await u.ver(), r = (await u.profe()).respuesta, [tipo, buena] = PASOS4[i];
    const sobre = tipo === 'cartel' ? v.palabras.filter((d) => d.buena).map((d) => d.palabra).join() === buena : v.palabras.length === 0;
    comprobar(v.n === i && v.tipo === tipo && r === buena && v.escritas === lineas && sobre, `niveau 4, question ${i + 1} (${tipo === 'cartel' ? 'ligne du cartel' : 'lieu à chercher'}) : réponse « ${r} » (attendu « ${buena} »), ${v.escritas} ligne(s) écrite(s)`);
    if (i === 0) await u.foto('9_nivel_4');
    if (tipo === 'cartel') lineas++;
    await u.pulsar('[data-a=saltar]'); await s.p.waitForTimeout(600);
  }
  e = await u.ver(); comprobar(e.parte === 'fin' && e.escritas === 5, `fin du niveau 4 : partie « ${e.parte} », ${e.escritas} lignes écrites`);
  comprobar((await u.profe()).saltar, 'fin du niveau 4 : « Saltar » mène à l\'écran final');
  await u.pulsar('[data-a=saltar]'); await u.pantalla('final'); log('écran final');
  e = await u.profe(); comprobar(!e.saltar, 'écran final : plus de « Saltar »');
  comprobar(await s.p.evaluate(() => { try { return localStorage.getItem('muralismo-juego'); } catch (x) { return 'erreur'; } }) === null,
    'sauvegarde : le mode professeur n\'enregistre aucune progression');
  if (await s.cerrar()) fallos.push('erreurs de console (profe)');
  console.log(fallos.length ? 'ÉCHECS\n' + fallos.join('\n') : 'mode professeur : tout est conforme');
  console.log('FIN', fallos.length ? 1 : 0); process.exit(fallos.length ? 1 : 0);
})().catch((e) => { console.error(e); console.log('FIN 1'); process.exit(1); });
