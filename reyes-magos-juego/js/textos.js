// Todos los textos del juego. Vienen, palabra por palabra, del cuaderno de la secuencia.
export const TITULO = 'El viaje de los Reyes Magos';
export const NO = 'No. Leo otra vez.';
export const NIVELES = ['Los tres Reyes', 'El camino de la estrella', 'Belén', 'La cabalgata'];

export const REYES = {
  melchor:  { nombre: 'Melchor',  viene: 'EUROPA', color: 'verde', tinte: 0x1f9a52, frase: 'Melchor viene de Europa.' },
  gaspar:   { nombre: 'Gaspar',   viene: 'ASIA',   color: 'rojo',  tinte: 0xd22a2a, frase: 'Gaspar viene de Asia.' },
  baltasar: { nombre: 'Baltasar', viene: 'ÁFRICA', color: 'azul',  tinte: 0x2456d8, frase: 'Baltasar viene de África.' },
};
export const IDS = ['melchor', 'gaspar', 'baltasar'];

export const NIVEL1 = {
  consignaA: 'LLEVO a cada Rey a su jaima.',
  consignaB: 'LLEVO el camello a su Rey.',
  // palabras que no están en la secuencia, con su traducción
  glosaA: [['la jaima', 'la tente'], ['cada', 'chaque']],
  glosaB: [['el camello', 'le chameau'], ['verde', 'vert'], ['azul', 'bleu'], ['rojo', 'rouge']],
  camellos: [
    { frase: 'El camello verde es para el Rey con la barba blanca.', camello: 'melchor', rey: 'melchor' },
    { frase: 'El camello azul es para el Rey con el pelo negro.', camello: 'baltasar', rey: 'baltasar' },
    { frase: 'El camello rojo es para el Rey que no viene de Europa y no viene de África.', camello: 'gaspar', rey: 'gaspar' },
  ],
};
