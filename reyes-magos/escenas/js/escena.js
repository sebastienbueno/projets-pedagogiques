// Préparation commune d'une scène : studio, minutage des mots, sous-titres, lecture.
import { creerStudio, minutageEstime, SousTitres } from './base.js';

export const PHRASES = [
  'El 6 de enero es el día en que los Reyes Magos traen regalos a los niños y niñas que se han portado bien*.',
  'Los más pequeños escriben sus cartas a los Reyes Magos para pedirles regalos.',
  'La cabalgata de Reyes se celebra en todas las ciudades españolas la tarde del 5 de enero.',
  'Los tres Reyes Magos desfilan en carrozas por las calles lanzando caramelos a todos los niños.',
  'El día 6 de enero es festivo en toda España.',
];

export async function preparerScene(numero, options = {}) {
  const cadre = document.getElementById('cadre');
  const studio = creerStudio(cadre);
  // Horodatage réel de la voix s'il existe (datos/frase-N.json), sinon estimation.
  let mots = null;
  try { const r = await fetch(`datos/frase-${numero}.json`); if (r.ok) mots = (await r.json()).mots; } catch { /* pas encore de voix */ }
  if (!mots) mots = minutageEstime(PHRASES[numero - 1]);
  const st = new SousTitres(cadre, mots, options);
  const duree = Math.max(8, Math.min(12, st.fin + 1.3));
  return { cadre, studio, st, mots, duree, t: (mot, n) => st.debutDe(mot, n) };
}

// Fondu d'ouverture, de fermeture et autour des changements de plan.
export function fondu(t, duree, coupes = []) {
  let f = Math.max(1 - t / 0.5, (t - (duree - 0.4)) / 0.4, 0);
  for (const c of coupes) f = Math.max(f, 1 - Math.abs(t - c) / 0.3);
  return Math.min(1, f);
}

export function lancerScene(image, duree, mots) {
  window.image = image; window.DUREE = duree; window.MOTS = mots; window.pret = true;
  if (!new URLSearchParams(location.search).has('rendu')) {
    const t0 = performance.now();
    const boucle = () => { image(((performance.now() - t0) / 1000) % duree); requestAnimationFrame(boucle); };
    boucle();
  }
}
