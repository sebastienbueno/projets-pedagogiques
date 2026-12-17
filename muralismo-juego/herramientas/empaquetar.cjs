// Version clé USB : tout le jeu dans un seul fichier HTML, utilisable par double-clic, sans serveur ni réseau.
// Usage : node herramientas/empaquetar.cjs [sin-rivera] [profe] [definitiva]
// « definitiva » : la version finale validée par l'enseignant, nommée los_muros_hablan_version_definitiva[_profe].html (sans copie numérotée)      (demande esbuild : npm i esbuild, hors du dépôt)
// « profe » : le fichier de l'enseignant, où le mode professeur est actif d'office (à ne pas remettre aux élèves : il montre les réponses).
// Le fichier produit (usb/los_muros_hablan.html) contient les fresques de Rivera si elles sont présentes :
// il est ignoré par git et ne doit jamais être publié avant le 1er janvier 2028.
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..'), A = path.join(R, 'assets');
const sinRivera = process.argv.includes('sin-rivera'), ensayo = process.argv.includes('ensayo'), profe = process.argv.includes('profe'), definitiva = process.argv.includes('definitiva');   // « ensayo » : compteur de mesure toujours affiché
const MIME = { json: 'application/json', glb: 'model/gltf-binary', spz: 'application/octet-stream', jpg: 'image/jpeg', svg: 'image/svg+xml', woff2: 'font/woff2', ttf: 'font/ttf', mp3: 'audio/mpeg' };
const dato = (f) => `data:${MIME[f.split('.').pop()]};base64,${fs.readFileSync(f).toString('base64')}`;

// Numéro de version : le nombre de commits de la branche (« + » si des modifications ne sont pas encore validées).
// Il figure dans le nom du fichier remis à l'enseignant et, en petit, sur l'écran d'accueil : deux fichiers ne se confondent plus.
let version = '';
try {
  const git = (c) => require('child_process').execSync('git ' + c, { cwd: R }).toString().trim();
  version = 'v' + git('rev-list --count HEAD') + (git('status --porcelain -- js css assets vendor herramientas index.html') ? '+' : '');   // les captures des tests ne comptent pas
} catch (e) { /* sans git : pas de numéro */ }

const obras = JSON.parse(fs.readFileSync(path.join(A, 'obras/OBRAS.json')));
const lista = ['MANIFEST.json', 'obras/OBRAS.json', 'patio/patio_plano.json', 'patio/patio_recortado.spz', 'muro/muro_grande.spz', 'cielos/cielo_dia.jpg', 'cielos/cielo_tarde.jpg',
  ...fs.readdirSync(path.join(A, 'personajes')).filter((f) => f.endsWith('.glb')).map((f) => 'personajes/' + f),
  ...fs.readdirSync(path.join(A, 'objetos')).filter((f) => f.endsWith('.glb')).map((f) => 'objetos/' + f),
  ...fs.readdirSync(path.join(A, 'audio')).filter((f) => f.endsWith('.mp3')).map((f) => 'audio/' + f),
  ...Object.values(obras.obras).map((o) => o.archivo)];
const incluido = {};
for (const f of lista) {
  if (/secuencia_solo_clase/.test(f) || (sinRivera && /rivera/.test(f)) || !fs.existsSync(path.join(A, f))) { console.log('absent :', f); continue; }
  incluido['assets/' + f] = dato(path.join(A, f));
}
const css = (f) => fs.readFileSync(f, 'utf8').replace(/url\(([^)]+)\)/g, (_, u) => `url(${dato(path.resolve(path.dirname(f), u.replace(/['"]/g, '')))})`);

require('esbuild').build({
  entryPoints: [path.join(R, 'js/main.js')], bundle: true, format: 'esm', minify: true, write: false, logLevel: 'error',
  alias: { three: path.join(R, 'vendor/three/build/three.module.min.js'), spark: path.join(R, 'vendor/spark/spark.module.min.js') },
  plugins: [{ name: 'addons', setup(b) { b.onResolve({ filter: /^three\/addons\// }, (a) => ({ path: path.join(R, 'vendor/three/addons', a.path.slice(13)) })); } }],
}).then((r) => {
  const cerrar = (s) => s.replace(/<\/script/gi, '<\\/script');
  let html = fs.readFileSync(path.join(R, 'index.html'), 'utf8');
  html = html.replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, h) => `<style>${css(path.join(R, h))}</style>`)
    .replace(/<script type="importmap">[\s\S]*?<\/script>\n/, '')
    .replace(/<script src="([^"]+)"><\/script>/, (_, s) => `<script>${cerrar(fs.readFileSync(path.join(R, s), 'utf8'))}</script>\n<script>window.__ENSAYO=${ensayo};window.__PROFE=${profe};window.__VERSION=${JSON.stringify(version + (version && profe ? ' · profe' : ''))};window.__INCLUIDO=${JSON.stringify(incluido)}</script>`)
    .replace(/<script type="module" src="[^"]+"><\/script>/, () => `<script type="module">${cerrar(r.outputFiles[0].text)}</script>`);
  fs.mkdirSync(path.join(R, 'usb'), { recursive: true });
  const salida = path.join(R, 'usb', `los_muros_hablan${definitiva ? '_version_definitiva' : ''}${profe ? '_profe' : ''}${sinRivera ? '_sin_rivera' : ''}.html`);
  fs.writeFileSync(salida, html);
  console.log(salida, (fs.statSync(salida).size / 1048576).toFixed(1), 'Mo');
  if (version && !sinRivera && !definitiva) {   // la copie à remettre porte son numéro ; les copies numérotées précédentes sont retirées
    const viejas = profe ? /^los_muros_hablan_profe_v\d+\+?\.html$/ : /^los_muros_hablan_v\d+\+?\.html$/;
    for (const f of fs.readdirSync(path.dirname(salida))) if (viejas.test(f)) fs.unlinkSync(path.join(path.dirname(salida), f));
    const copia = salida.replace('.html', '_' + version + '.html'); fs.copyFileSync(salida, copia); console.log(copia);
  }
});
