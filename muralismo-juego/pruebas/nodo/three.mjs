// Pour Node : « three » désigne la copie locale de vendor/, comme l'importmap de index.html dans le navigateur.
import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent(`
  export async function resolve(s, c, next) {
    if (s === 'three') return { url: ${JSON.stringify(new URL('../../vendor/three/build/three.module.min.js', import.meta.url).href)}, shortCircuit: true };
    return next(s, c);
  }`));
