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
  // Una consigna por momento del nivel, con la traducción de las palabras que no están en la secuencia.
  // (Estas cinco consignas no vienen del cuaderno: propuestas para explicar las pruebas, pendientes de validar por el profesor.)
  momentos: {
    paseo: { consigna: 'SALTO con Acción.', glosa: [['salto', 'je saute']] },
    arcos: { consigna: 'PASO por el arco correcto.', glosa: [['paso por', 'je passe par'], ['el arco', "l'arche"]] },
    aros: { consigna: 'SALTO por el anillo correcto.', glosa: [['salto', 'je saute'], ['el anillo', "l'anneau"]] },
    caravana: { consigna: 'ALCANZO el camello correcto.', glosa: [['alcanzo', 'je rattrape'], ['el camello', 'le chameau']] },
    sujeto: { consigna: 'ELIJO el sujeto correcto.', glosa: [['el sujeto', 'le sujet']] },
  },
  glosaFrase: [['de noche', 'la nuit'], ['la estrella', "l'étoile"]],
  // para las escenas con más de tres opciones: terminaciones de los verbos en -ar y un sujeto por persona
  terminaciones: ['o', 'as', 'a', 'amos', 'áis', 'an'],
  sujetos: ['Yo', 'Tú', 'Melchor', 'Nosotros', 'Vosotros', 'Los Reyes'],
  regla: 'La regla',
  verbo: 'MIRAR',
  formas: ['miro', 'miras', 'mira', 'miramos', 'miráis', 'miran'],
  // [antes del hueco, infinitivo, después del hueco, forma correcta, otras dos formas, (tres últimas escenas) otros dos sujetos]
  frases: [
    ['Los Reyes', 'viajar', 'de noche.', 'viajan', ['viaja', 'viajamos']],
    ['Yo', 'mirar', 'la estrella.', 'miro', ['mira', 'miras']],
    ['Melchor', 'llevar', 'un regalo.', 'lleva', ['llevan', 'llevo']],
    ['Nosotros', 'buscar', 'a Jesús.', 'buscamos', ['buscan', 'buscáis']],
    ['Tú', 'mirar', 'la estrella.', 'miras', ['miro', 'miran']],
    ['Vosotros', 'llevar', 'regalos.', 'lleváis', ['llevamos', 'llevan']],
    ['Gaspar y Baltasar', 'buscar', 'la estrella.', 'buscan', ['busca', 'buscamos']],
    ['Yo', 'viajar', 'de noche.', 'viajo', ['viaja', 'viajas'], ['Tú', 'Melchor']],
    ['Baltasar', 'mirar', 'la estrella.', 'mira', ['miran', 'miro'], ['Yo', 'Los Reyes']],
    ['Nosotros', 'viajar', 'de noche.', 'viajamos', ['viajáis', 'viajan'], ['Vosotros', 'Los Reyes']],
  ],
};

export const NIVEL3 = {
  consignaA: 'LLEVO a cada Rey a su lugar.',
  consignaB: 'LLEVO el regalo.',
  glosaA: [['su lugar', 'sa place']],
  glosaB: [['el cofre', 'le coffre'], ['la copa', 'la coupe'], ['el frasco', 'le flacon']],
  // izquierda y derecha se entienden desde la cámara
  lugares: [
    { frase: 'Melchor está a la izquierda.', rey: 'melchor', lado: 'izquierda' },
    { frase: 'Baltasar está a la derecha.', rey: 'baltasar', lado: 'derecha' },
    { frase: 'Gaspar está delante.', rey: 'gaspar', lado: 'delante' },
  ],
  lados: { izquierda: 'IZQUIERDA', derecha: 'DERECHA', delante: 'DELANTE' },
  // --- Añadidos para alargar el nivel (pendientes de validar por el profesor). Solo reutilizan frases del cuaderno. ---
  // Parte B2: el Rey se describe con los datos del nivel 1 en vez de nombrarse.
  consignaB2: 'LLEVO el regalo al Rey.',
  descripciones: {
    melchor: ['El Rey con la barba blanca', 'El Rey con el pelo blanco', 'El Rey que viene de Europa'],
    gaspar: ['El Rey con la barba castaña', 'El Rey con el pelo castaño', 'El Rey que viene de Asia'],
    baltasar: ['El Rey con la barba negra', 'El Rey con el pelo negro', 'El Rey que viene de África'],
  },
  // Parte C, preguntas sobre el cuadro: « ____ está a la derecha. », « Gaspar lleva ____. »…
  dondeEsta: { izquierda: 'a la izquierda', derecha: 'a la derecha', delante: 'delante' },
  observar: { consigna: 'MIRO a los Reyes y ELIJO.', glosa: null },
  regalos: { cofre: 'EL COFRE', copa: 'LA COPA', frasco: 'EL FRASCO' },
  entregas: [
    { frase: 'Melchor lleva el cofre.', rey: 'melchor', regalo: 'cofre' },
    { frase: 'Gaspar lleva la copa.', rey: 'gaspar', regalo: 'copa' },
    { frase: 'Baltasar lleva el frasco.', rey: 'baltasar', regalo: 'frasco' },
  ],
  final: {
    consigna: 'ELIJO el verbo correcto.',
    hueco: 'Los Reyes ____ regalos para Jesús.',
    formas: ['llevan', 'lleva', 'llevamos'], correcta: 'llevan',
    // tres frases con LLEVAR (las dos primeras son del nivel 2), con 3, 4 y 5 carteles
    frases: [
      { hueco: 'Melchor ____ un regalo.', correcta: 'lleva', completa: 'Melchor lleva un regalo.', formas: ['lleva', 'llevan', 'llevo'] },
      { hueco: 'Vosotros ____ regalos.', correcta: 'lleváis', completa: 'Vosotros lleváis regalos.', formas: ['lleváis', 'llevamos', 'llevan', 'llevas'] },
      { hueco: 'Los Reyes ____ regalos para Jesús.', correcta: 'llevan', completa: 'Los Reyes llevan regalos para Jesús.', formas: ['llevan', 'lleva', 'llevamos', 'llevo', 'lleváis'] },
    ],
    completa: 'Los Reyes llevan regalos para Jesús.',
    cierre: 'Los Reyes vienen de todo el mundo para adorar a Jesús.',
    verbo: 'LLEVAR', tabla: ['llevo', 'llevas', 'lleva', 'llevamos', 'lleváis', 'llevan'],
  },
};

export const NIVEL4 = {
  consignaA: 'LANZO caramelos a los niños.',
  consignaB: '¿España o Francia? LANZO un caramelo.',
  glosaA: [['lanzo', 'je lance']],
  paises: { espana: 'ESPAÑA', francia: 'FRANCIA' },
  frases: [
    { frase: 'Los Reyes Magos traen los regalos.', pais: 'espana' },
    { frase: 'Papá Noel trae los regalos.', pais: 'francia' },
    { frase: 'Los regalos llegan el 6 de enero.', pais: 'espana' },
    { frase: 'Los regalos llegan el 25 de diciembre.', pais: 'francia' },
    { frase: 'Los niños escriben a los Reyes Magos.', pais: 'espana' },
    { frase: 'Los niños escriben a Papá Noel.', pais: 'francia' },
    { frase: 'El 5 de enero hay una cabalgata.', pais: 'espana' },
    { frase: 'El 6 de enero comen la galette des Rois.', pais: 'francia' },
  ],
};
export const FINAL = { titulo: '¡Felices Reyes!', otraVez: 'Jugar otra vez' };
export const NO_CARGA = 'No carga. Toca para probar otra vez.';
export const PROFE = { saltar: 'Saltar', menu: 'Menú', deNuevo: 'Empezar de nuevo' };
