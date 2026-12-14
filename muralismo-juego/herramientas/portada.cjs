// Fabrique l'image fixe de l'écran d'accueil : assets/interfaz/portada.jpg (1920 × 910, la zone au-dessus du soubassement).
// Rendu du vrai patio et des vrais modèles, sans les images de Rivera (toujours bloquées ici), sans flou ni dégradé.
// Usage : node herramientas/portada.cjs            image finale, rendue en double définition puis réduite
//         node herramientas/portada.cjs boceto x.jpg  essai rapide en petite taille
const path = require('path'), { execFileSync } = require('child_process');
const { abrir } = require('../pruebas/navegador.cjs');

// La composition. La partie gauche de l'image passe sous le tableau du titre : les personnages sont à droite.
const CFG = {
  cam: { pos: [0, 1.15, 3.0], mira: [0, 1.85, -6.7], fov: 48 }, desvio: 0.27,
  cubiertas: ['p1', 'p5', 'p6'], grieta: ['p5', 0.55],
  objetos: [
    { n: 'andamio', x: 2.05, z: -5.95, r: -0.1 },
    { n: 'pigmentos', x: 0.9, z: -5.3, r: -0.3, sombra: 0.36 },
    { n: 'brocha', x: -0.3, z: -5.4, r: 0.7, sombra: 0.26 },
  ],
  personajes: [
    { n: 'maestra_muralista', x: -1.0, z: -4.4, r: 0.9, clip: 'Pointer', t: 1.2 },
    { n: 'aprendiz_chico', x: -0.8, z: 0.4, r: 0.4, clip: 'Saluer', t: 0.9, mano: { hueso: 'LeftHand', objeto: 'cubo_pintura', giro: 0.3 } },
    { n: 'aprendiz_chica', x: 0.85, z: 0.1, r: -0.45, clip: 'Saluer', t: 1.3 },
  ],
};

(async () => {
  const boceto = process.argv[2] === 'boceto', salida = boceto ? process.argv[3] : path.join(__dirname, '../assets/interfaz/portada.jpg');
  const d = boceto ? 1 : 2, [w, h] = boceto ? [960, 455] : [1920, 910];
  const { p, cerrar } = await abrir({ ancho: 1920, alto: 1080, densidad: d, hash: '#q=0&foto-portada', listo: () => window.__foto });
  // essai : un JSON en 4e argument remplace des clés de la composition, ou des personnages par leur nom (ex. {"aprendiz_chica":{"clip":"Victoire","t":1}})
  const extra = boceto && process.argv[4] ? JSON.parse(process.argv[4]) : {};
  for (const q of CFG.personajes) if (extra[q.n]) { Object.assign(q, extra[q.n]); delete extra[q.n]; }
  await p.evaluate(([cfg, tam]) => window.__foto.componer({ ...cfg, tam }), [{ ...CFG, ...extra }, [w, h, d]]);
  await p.waitForTimeout(boceto ? 6000 : 20000);   // le temps que les splats du patio se précisent
  const brut = salida.replace(/\.jpg$/, '_brut.png');
  await p.screenshot({ path: brut, clip: { x: 0, y: 0, width: w, height: h }, timeout: 300000 });
  // Réduction (moyenne de pixels, aucun flou ajouté) et JPEG
  execFileSync('python3', ['-I', '-c', `
from PIL import Image; import sys, os
im = Image.open(sys.argv[1]).convert('RGB')
im = im.resize((int(sys.argv[3]), int(sys.argv[4])), Image.BOX) if im.size != (int(sys.argv[3]), int(sys.argv[4])) else im
im.save(sys.argv[2], quality=86, optimize=True, progressive=True); os.remove(sys.argv[1])
`, brut, salida, String(w), String(h)]);
  console.log('image :', salida);
  process.exit(await cerrar() ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
