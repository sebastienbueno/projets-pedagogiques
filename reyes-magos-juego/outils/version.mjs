// Pone un número de versión en todas las direcciones de los módulos y de la hoja de estilo, para que el navegador
// no mezcle archivos nuevos con archivos viejos guardados en caché.  Uso: node outils/version.mjs 12
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), v = process.argv[2];
if (!/^\d+$/.test(v || '')) { console.error('Falta el número de versión.'); process.exit(1); }
for (const f of fs.readdirSync(path.join(raiz, 'js'))) {
  const p = path.join(raiz, 'js', f), s = fs.readFileSync(p, 'utf8');
  fs.writeFileSync(p, s.replace(/((?:from\s+|import\s*\(\s*|import\s+)['"])(\.\.?\/[^'"?]+\.js)(?:\?v=\d+)?(['"])/g, `$1$2?v=${v}$3`));
}
const p = path.join(raiz, 'index.html');
fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/(css\/juego\.css|js\/main\.js)(\?v=\d+)?/g, `$1?v=${v}`));
