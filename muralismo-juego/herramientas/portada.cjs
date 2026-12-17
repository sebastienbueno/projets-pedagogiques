// Fabrique l'image fixe de l'écran d'accueil : assets/interfaz/portada.jpg (2048 × 910, la zone au-dessus du soubassement).
// À l'écran elle garde la hauteur de la zone et reste centrée : une tablette 3:2 en montre les 79 % du milieu, un écran 4:3
// les 70 % ; rien d'important dans les marges de gauche et de droite.
// Rendu du vrai patio et des vrais modèles, sans les images de Rivera (toujours bloquées ici) : seule la fresque d'Orozco y figure.
// Trois passes lues dans le canvas : l'image entière, le cache des modèles et celui de la fresque ; herramientas/portada.py
// les étalonne (contraste, saturation, ombres froides et lumières chaudes ; ni flou, ni halo, ni vignettage).
// Usage : node herramientas/portada.cjs                    image finale, rendue en double définition puis réduite
//         node herramientas/portada.cjs boceto x.jpg [json]  essai rapide en petite taille (le JSON remplace des clés de la composition)
// PORTADA_BRUTOS=dossier garde les trois passes brutes (pour reprendre l'étalonnage sans refaire le rendu).
const path = require('path'), fs = require('fs'), os = require('os'), { execFileSync } = require('child_process');
const { abrir } = require('../pruebas/navegador.cjs');

// La composition : un triptyque. Les deux apprentis au premier plan, dans la cour, au soleil (elle accourt avec le pot,
// il brandit le pinceau du côté extérieur) ; entre eux, sous l'arc central, la fresque qu'on restaure (une plaque d'enduit
// tombe en gravats), la maîtresse qui la montre, l'échafaudage. La galerie du fond est dans l'ombre : la fresque en ressort.
// L'axe de l'image reste libre en haut (titre) et en bas (mission, « Jugar ») : voir .fondo-portada dans css/juego.css.
const M = Math.PI / 2;
// La main se ferme : les trois phalanges des quatre doigts, par leur angle dans le repère de la main
// (0 : doigt tendu ; M : il sort de la paume ; 2 M : il revient vers le poignet).
const puno = (lado, angulos) => angulos.map((a, i) => ({ hueso: `${lado}Hand(Index|Middle|Ring|Pinky)${i + 1}`, hacia: [0, +Math.cos(a).toFixed(3), +Math.sin(a).toFixed(3)], en: `${lado}Hand` }));
const CFG = {
  cam: { pos: [0, 0.6, 4.2], mira: [0, 2.33, -5.8], fov: 40.5 },
  bruma: false, tinte: '#FFE6C2',
  mural: { alto: 3.9, abajo: 0.8, dz: 0.16, tono: [1.0, 0.97, 0.92] }, cubiertas: ['p2'], cae: ['p2', 1, [0.84, 0.74, 0.56]],
  // la galerie du fond dans une ombre fraîche : la cour au soleil et la fresque s'en détachent
  zonas: [
    { pos: [0, 3, -5.7], tam: [14, 5, 2.1], color: [0.45, 0.57, 0.9], borde: 0.3 },
    { pos: [0, -0.9, 0], tam: [20, 1, 20], color: [0.74, 0.7, 0.66], borde: 0.06 },   // le dallage de la cour, un peu assourdi
  ],
  sol: { dir: [0.7, -0.42, -0.45], fuerza: 0.55 },
  luz: { ambiente: 1.2, sol: 2.3, solPos: [-5.5, 6.2, 5.6], solColor: '#FFD49A', extra: [{ color: '#FFB060', i: 1.2, pos: [6, 3, -6], mira: [0, 1.2, 1] }] },
  objetos: [
    { n: 'andamio', x: 2.2, z: -5.9, r: -0.1 },
    { n: 'pigmentos', x: 1.35, z: -4.4, r: -0.3, sombra: 0.36 },
  ],
  personajes: [
    { n: 'maestra_muralista', x: -1.75, z: -2.75, r: 1.15, clip: 'Pointer', t: 1.2 },
    // elle court, le bras gauche tendu vers le bas et un peu écarté : le pot pend sous son poing fermé, à côté de la jambe
    { n: 'aprendiz_chica', x: -1.42, z: 1.25, r: 0.3, clip: 'Running', t: 0.2, sol: true, sombra: 0.4,
      pose: [{ hueso: 'LeftArm', hacia: [0.53, -0.84, -0.1] }, { hueso: 'LeftForeArm', hacia: [0.45, -0.89, 0] }, ...puno('Left', [1.4, 2.9, 3.8])],
      mano: { hueso: 'LeftHand', objeto: 'cubo_pintura', alto: 0.32, giro: 0.3, dy: -0.05 } },
    // il lève le bras gauche en V et serre le manche dans son poing (les doigts par-dessus, le pouce en travers), les poils en haut :
    // le manche est couché en travers de la paume (« pos »), tenu vers son milieu (« agarre »), incliné de 18° sur la ligne des jointures (« rot »)
    { n: 'aprendiz_chico', x: 1.38, z: 1.2, r: -0.3, clip: 'Victoire', t: 1.2, sol: true, sombra: 0.4,
      pose: [{ hueso: 'LeftArm', hacia: [0.326, 0.946, 0] }, { hueso: 'LeftForeArm', hacia: [0.515, 0.857, 0] }, { hueso: 'LeftHand', gira: [0, 0, -0.6] },
        ...puno('Left', [1.3, 2.3, 3.2]),
        { hueso: 'LeftHandThumb1', hacia: [-0.2, -0.25, 0.95], en: 'LeftHand' }, { hueso: 'LeftHandThumb2', hacia: [0.6, 0.6, 0.35], en: 'LeftHand' },
        { hueso: 'LeftHandThumb3', hacia: [0.8, 0.5, -0.2], en: 'LeftHand' }],
      mano: { hueso: 'LeftHand', objeto: 'brocha', alto: 0.058, rot: [-M, -1.2566, -2 * M], pos: [0, 0.064, 0.022], agarre: [0, 0.0226, -0.174] } },
  ],
};

(async () => {
  const boceto = process.argv[2] === 'boceto', salida = boceto ? path.resolve(process.argv[3]) : path.join(__dirname, '../assets/interfaz/portada.jpg');
  const d = boceto ? 1 : 2, [w, h] = boceto ? [1280, 569] : [2048, 910];
  const { p, cerrar } = await abrir({ ancho: 1920, alto: 1080, hash: '#q=0&foto-portada', listo: () => window.__foto });
  const extra = boceto && process.argv[4] ? JSON.parse(process.argv[4]) : {};
  for (const q of CFG.personajes) if (extra[q.n]) { Object.assign(q, extra[q.n]); delete extra[q.n]; }
  await p.evaluate(([cfg, tam]) => window.__foto.componer({ ...cfg, tam }), [{ ...CFG, splats: boceto ? 900000 : 2500000, ...extra }, [w, h, d]]);
  await p.waitForTimeout(boceto ? 7000 : 25000);   // le temps que les splats du patio se précisent
  const brutos = process.env.PORTADA_BRUTOS || fs.mkdtempSync(path.join(os.tmpdir(), 'portada-')), pasos = {};
  for (const paso of ['todo', 'modelos', 'obra']) {
    const url = await p.evaluate((k) => (k === 'todo' ? window.__foto.todo() : window.__foto.mate(k)), paso);
    pasos[paso] = path.join(brutos, `${path.basename(salida, '.jpg')}_${paso}.png`);
    fs.writeFileSync(pasos[paso], Buffer.from(url.split(',')[1], 'base64'));
  }
  execFileSync('python3', ['-I', path.join(__dirname, 'portada.py'), pasos.todo, pasos.modelos, pasos.obra, salida, String(w), String(h)], { stdio: 'inherit' });
  if (!process.env.PORTADA_BRUTOS) fs.rmSync(brutos, { recursive: true });
  console.log('image :', salida);
  process.exit(await cerrar() ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
