// Écran « Créditos » : les trois œuvres avec les seuls champs d'OBRAS.json ; toucher ramène au titre.
// Sans les images de Rivera (cet écran n'affiche que du texte). Capture dans pruebas/capturas/creditos.jpg.
const path = require('path');
const { abrir } = require('./navegador.cjs');
const OBRAS = Object.values(require('../assets/obras/OBRAS.json').obras);
(async () => {
  const { p, cerrar } = await abrir({ ancho: 1600, alto: 900 });
  let fallos = 0;
  const comprobar = (ok, texto) => { console.log(ok ? 'ok   ' : 'ÉCHEC', texto); if (!ok) fallos++; };
  await p.waitForSelector('[data-a="creditos"]', { timeout: 300000 });
  await p.waitForTimeout(2500);
  await p.click('[data-a="creditos"]');
  await p.waitForSelector('.obra', { timeout: 60000 });
  await p.waitForTimeout(1200);
  const fichas = await p.evaluate(() => [...document.querySelectorAll('.obra')].map((o) => [...o.children].map((e) => e.textContent)));
  comprobar(fichas.length === OBRAS.length, `${fichas.length} fiches pour ${OBRAS.length} œuvres`);
  OBRAS.forEach((o, i) => comprobar(JSON.stringify(fichas[i]) === JSON.stringify([o.autor, o.titulo, o.fecha, o.lugar, o.credito_foto]), `fiche ${i + 1} : ${fichas[i]?.join(' | ')}`));
  const fuera = await p.evaluate(() => [...document.querySelectorAll('.obra')].some((o) => { const r = o.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth; }));
  comprobar(!fuera, 'les fiches tiennent dans la largeur');
  await p.screenshot({ path: path.join(__dirname, 'capturas', 'creditos.jpg'), quality: 85, type: 'jpeg' });
  await p.mouse.click(40, 40);
  await p.waitForSelector('[data-a="jugar"]', { timeout: 60000 });
  comprobar(true, 'toucher ramène au titre');
  const errores = await cerrar();
  console.log(fallos || errores ? 'ÉCHECS' : 'crédits : tout est conforme');
  process.exit(fallos || errores ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
