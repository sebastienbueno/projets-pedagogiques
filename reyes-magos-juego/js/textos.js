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
  // Partes B y C: consignas añadidas a la sección 6 y validadas por el profesor.
  consignaB: 'LLEVO el regalo a Jesús.',
  consignaC: 'LLEVO la estrella al Rey.',
  glosaC: [['la estrella', "l'étoile"]],
  glosaA: [['su lugar', 'sa place']],
  glosaB: [['el cofre', 'le coffre'], ['la copa', 'la coupe'], ['el frasco', 'le flacon']],
  // izquierda y derecha se entienden desde la cámara
  lugares: [
    { frase: 'Melchor está a la izquierda.', rey: 'melchor', lado: 'izquierda' },
    { frase: 'Baltasar está a la derecha.', rey: 'baltasar', lado: 'derecha' },
    { frase: 'Gaspar está delante.', rey: 'gaspar', lado: 'delante' },
  ],
  lados: { izquierda: 'IZQUIERDA', derecha: 'DERECHA', delante: 'DELANTE' },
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
    completa: 'Los Reyes llevan regalos para Jesús.',
    cierre: 'Los Reyes vienen de todo el mundo para adorar a Jesús.',
    verbo: 'LLEVAR', tabla: ['llevo', 'llevas', 'lleva', 'llevamos', 'lleváis', 'llevan'],
  },
};

// Tres partes. A: las ocho frases, una por parada (¿España o Francia?). B: cuatro frases que hay que formar, trozo a trozo,
// con las pancartas de los niños. C: en la plaza, cada niño que recibe un caramelo trae una frase y va bajo su país; al final, las ocho frases juntas.
// Nada nuevo salvo la consigna de B, validada por el profesor: los trozos salen palabra por palabra de las ocho frases.
export const NIVEL4 = {
  consignaA: 'LANZO caramelos a los niños.',
  consignaB: '¿España o Francia? LANZO un caramelo.',
  consignaFormar: 'FORMO la frase.',
  glosaA: [['lanzo', 'je lance']],
  glosaFormar: [['formo', 'je forme']],
  // parte C (validado por el profesor): completar la frase
  consignaCompletar: 'COMPLETO la frase.',
  glosaCompletar: [['completo', 'je complète']],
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
  // mismo orden que frases: los tres trozos de cada una. Las frases van por parejas (España, Francia) sobre el mismo tema.
  trozos: [
    ['Los Reyes Magos', 'traen', 'los regalos.'],
    ['Papá Noel', 'trae', 'los regalos.'],
    ['Los regalos', 'llegan', 'el 6 de enero.'],
    ['Los regalos', 'llegan', 'el 25 de diciembre.'],
    ['Los niños', 'escriben', 'a los Reyes Magos.'],
    ['Los niños', 'escriben', 'a Papá Noel.'],
    ['El 5 de enero', 'hay', 'una cabalgata.'],
    ['El 6 de enero', 'comen', 'la galette des Rois.'],
  ],
  // parte B, las dos últimas frases del alumno: cuatro trozos (lista validada por el profesor)
  trozosFinos: [
    ['Los Reyes Magos', 'traen', 'los', 'regalos.'],
    ['Papá Noel', 'trae', 'los', 'regalos.'],
    ['Los regalos', 'llegan', 'el 6', 'de enero.'],
    ['Los regalos', 'llegan', 'el 25', 'de diciembre.'],
    ['Los niños', 'escriben', 'a', 'los Reyes Magos.'],
    ['Los niños', 'escriben', 'a', 'Papá Noel.'],
    ['El 5', 'de enero', 'hay', 'una cabalgata.'],
    ['El 6', 'de enero', 'comen', 'la galette des Rois.'],
  ],
  // parte C, por tema (quién trae, cuándo, a quién escriben, la fiesta): el trozo de `trozos` que falta (0 = el primero, 2 = el último)
  // y el tercer rótulo que se propone, además del bueno y del de la frase del otro país: [frase, trozo] de `trozos`
  huecos: [0, 2, 2, 2],
  terceros: [[4, 0], [6, 0], [6, 2], [0, 2]],
};
// « ¡Muy bien! »: elegido por el profesor para felicitar al alumno en la pantalla de victoria
export const FINAL = { felicidad: '¡Muy bien!', titulo: '¡Felices Reyes!', otraVez: 'Jugar otra vez' };
export const NO_CARGA = 'No carga. Toca para probar otra vez.';
export const PROFE = { saltar: 'Saltar', menu: 'Menú', deNuevo: 'Empezar de nuevo' };

// « Mi cuaderno »: la expresión escrita que el alumno hace en su cuaderno después del juego (o en casa). Botón y consigna validados por el profesor.
// Un tema cercano al de la evaluación de la secuencia, pero no el mismo: los Reyes del juego (niveles 1 a 3) y España / Francia (nivel 4).
// (Títulos, consignas y frases propuestos a partir de las frases del juego: pendientes de validar por el profesor.)
// En las frases: un texto, null = hueco, [infinitivo] = hueco con el verbo que hay que conjugar.
export const CUADERNO = {
  boton: 'Mi cuaderno', consigna: 'ESCRIBO en mi cuaderno.', glosa: [['mi cuaderno', 'mon cahier']], ayuda: 'Ayuda:',
  partes: [
    { titulo: 'PRESENTO A MI REY', elijo: 'Elijo un Rey:', reyes: ['melchor', 'gaspar', 'baltasar'], consigna: 'COMPLETO las frases sobre mi Rey. Conjugo el verbo.',
      frases: [['Presento a', null, '.'], ['Tiene el pelo', null, 'y la barba', null, '.'], ['Viene de', null, '.'], ['Lleva', null, 'para Jesús.'], ['Mi Rey', ['viajar'], 'para adorar a Jesús.']],
      ayuda: ['blanco', 'castaño', 'negro', 'blanca', 'castaña', 'negra', 'Europa', 'Asia', 'África', ['el cofre', 'le coffre'], ['la copa', 'la coupe'], ['el frasco', 'le flacon']] },
    { titulo: 'LA TRADICIÓN EN ESPAÑA Y EN FRANCIA', consigna: 'COMPLETO las frases. Conjugo el verbo.',
      grupos: [
        { pais: 'ESPAÑA', frases: [['Los niños', ['escribir'], 'a los', null, '.'], ['El', null, 'hay una cabalgata. Los Reyes', ['lanzar'], 'caramelos.'], ['Los Reyes Magos', ['traer'], 'los regalos el', null, '.']] },
        { pais: 'FRANCIA', frases: [['Papá Noel', ['traer'], 'los regalos el', null, '.']] },
      ],
      ayuda: ['Reyes Magos', '5 de enero', '6 de enero', '25 de diciembre', ['la cabalgata', 'le défilé'], ['los regalos', 'les cadeaux']] },
  ],
};
