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
  glosaA: [['la jaima', 'la tente']],
  glosaB: [['el camello', 'le chameau'], ['verde', 'vert'], ['azul', 'bleu'], ['rojo', 'rouge']],
  camellos: [
    { frase: 'El camello verde es para el Rey con la barba blanca.', camello: 'melchor', rey: 'melchor' },
    { frase: 'El camello azul es para el Rey con el pelo negro.', camello: 'baltasar', rey: 'baltasar' },
    { frase: 'El camello rojo es para el Rey que no viene de Europa y no viene de África.', camello: 'gaspar', rey: 'gaspar' },
  ],
};

export const NIVEL2 = {
  consigna: 'ELIJO el verbo correcto.',
  glosa: [['de noche', 'la nuit'], ['la estrella', "l'étoile"]],
  regla: 'La regla',
  verbo: 'MIRAR',
  formas: ['miro', 'miras', 'mira', 'miramos', 'miráis', 'miran'],
  // [antes del hueco, infinitivo, después del hueco, forma correcta, otras dos formas]
  frases: [
    ['Los Reyes', 'viajar', 'de noche.', 'viajan', ['viaja', 'viajamos']],
    ['Yo', 'mirar', 'la estrella.', 'miro', ['mira', 'miras']],
    ['Melchor', 'llevar', 'un regalo.', 'lleva', ['llevan', 'llevo']],
    ['Nosotros', 'buscar', 'a Jesús.', 'buscamos', ['buscan', 'buscáis']],
    ['Tú', 'mirar', 'la estrella.', 'miras', ['miro', 'miran']],
    ['Vosotros', 'llevar', 'regalos.', 'lleváis', ['llevamos', 'llevan']],
    ['Gaspar y Baltasar', 'buscar', 'la estrella.', 'buscan', ['busca', 'buscamos']],
    ['Yo', 'viajar', 'de noche.', 'viajo', ['viaja', 'viajas']],
    ['Baltasar', 'mirar', 'la estrella.', 'mira', ['miran', 'miro']],
    ['Nosotros', 'viajar', 'de noche.', 'viajamos', ['viajáis', 'viajan']],
  ],
};
