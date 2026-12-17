// Tous les textes du jeu, repris mot pour mot du cahier des charges (sections 7 et 8). Rien d'autre,
// sauf les démonstrations des niveaux 3 et 4 (validées par l'enseignant le 17 décembre 2026), la mission de l'accueil (« mision ») et, au niveau 1, la question de la partie A et les étiquettes
// en phrases complètes (« Está en un museo. »), demandées par l'enseignant et soumises à sa validation.

export const TXT = {
  titulo: ['Los muros', 'hablan'], sesion: 'Sesión 4 · El juego',
  jugar: 'Jugar', niveles: 'Niveles', creditos: 'Créditos', accion: 'Acción',
  otraVez: 'Otra vez', regla: 'La regla', no: 'No. Leo otra vez.', bien: '¡Muy bien!',
  terminado: ['¡Mural', 'terminado!'], nivel: 'Nivel', saltar: 'Saltar',
  mision: [['SOY', 'aprendiz de muralista.'], ['ELIJO', 'la palabra correcta.'], ['RESTAURO', 'los murales.']],
};

export const NIVELES = [
  {
    titulo: 'El patio', cielo: 'dia', obra: 'rivera_alfabetizacion',
    a: {
      pregunta: '¿Un cuadro o un mural?',
      consigna: ['LLEVO', 'la pintura al cartel correcto.'],
      carteles: ['UN CUADRO', 'UN MURAL'],
      items: [
        ['Está en un museo.', 0], ['Está en un edificio público.', 1], ['Es pequeño.', 0],
        ['Es monumental.', 1], ['Es para pocas personas.', 0], ['Es para todos.', 1],
      ],
    },
    b: {
      consigna: ['ELIJO', 'la palabra correcta.'],
      items: [
        ['El muralismo mexicano empieza en ____.', '1921', ['1883', '1926']],
        ['Un mural ____ monumental.', 'es', ['está', 'hay'], true],
        ['Un mural ____ en un edificio público.', 'está', ['es', 'hay'], true],
        ['Es un arte para ____.', 'todos', ['pocas personas', 'un museo']],
      ],
      regla: [['SER:', '¿qué es? ¿cómo es?'], ['ESTAR:', '¿dónde?']],
    },
    fin: 'Es un arte para todos: cuenta la historia nacional y sirve para educar.',
  },
  {
    titulo: 'El andamio', cielo: 'dia', obra: 'rivera_la_maestra_rural',
    a: {
      consigna: ['VOY', 'al lugar correcto.'],
      // [phrase à trou, réponse, place, zone de la fresque (OBRAS.json)] : la phrase complète est celle de la section 8
      items: [
        ['La maestra está ____.', 'a la derecha', 'derecha', 'derecha_maestra'],
        ['El soldado está ____.', 'a la izquierda', 'izquierda', 'izquierda_soldado'],
        ['Los alumnos están ____.', 'en el centro', 'centro', 'centro_alumnos'],
        ['Los campesinos están ____.', 'al fondo', 'fondo', 'fondo_campesinos'],
      ],
      lugares: { izquierda: 'a la izquierda', centro: 'en el centro', derecha: 'a la derecha', fondo: 'al fondo' },   // étiquettes des quatre places
      // Le cadre tracé sur la fresque à la réussite : [x0, y0, x1, y1] en fractions de la fresque affichée (redressée), autour des personnages de la phrase
      marcos: {
        derecha_maestra: [[0.64, 0.38, 0.94, 0.75]],
        izquierda_soldado: [[0.02, 0.04, 0.43, 0.77]],
        centro_alumnos: [[0.18, 0.47, 0.615, 0.97], [0.615, 0.59, 0.99, 0.97]],
        fondo_campesinos: [[0.33, 0.03, 0.98, 0.45]],
      },
    },
    b: {
      consigna: ['ELIJO', 'la palabra correcta.'],
      items: [
        ['La maestra ____ a leer.', 'enseña', ['protege', 'pinta']],
        ['El soldado ____ la escuela.', 'protege', ['enseña', 'pinta']],
        ['El mural cuenta ____ del pueblo.', 'la educación', ['la guerra']],
      ],
    },
    fin: 'En «La maestra rural», la maestra está a la derecha y enseña a leer a todo el pueblo.',
  },
  {
    titulo: 'Los dos muros', cielo: 'tarde', obras: ['rivera_la_maestra_rural', 'orozco_la_trinchera'],
    a: {
      consigna: ['APUNTO', 'al detalle correcto.'],
      // la démonstration (phrases validées par l'enseignant le 17 décembre 2026)
      demo: ['Leo la frase y busco el detalle en el mural.', 'Muevo la palanca para apuntar. Lanzo la pintura con Acción.', 'La pintura limpia el mural.'],
      carteles: ['RIVERA', 'OROZCO'],
      // [carte, fresque (0 Rivera, 1 Orozco), détail à viser]
      items: [
        ['amarillo', 0, 'campo'], ['rojo y negro', 1, 'rojo'],
        ['El soldado protege la escuela.', 0, 'soldado'], ['El soldado está muerto.', 1, 'muerto'],
        ['Cuenta la educación.', 0, 'alumnos'], ['Cuenta la guerra.', 1, 'cananas'],
        ['«La maestra rural»', 0, 'maestra'], ['«La trinchera»', 1, 'zanja'],
      ],
      // Les détails de chaque fresque : [x0, y0, x1, y1] en fractions de la fresque affichée (redressée), origine en haut à
      // gauche. Ceux qu'aucune carte ne désigne sont des leurres ; la démonstration nettoie « pies ».
      zonas: [
        { campo: [0.42, 0, 1, 0.1], soldado: [0.02, 0.04, 0.4, 0.66], fondo: [0.42, 0.12, 0.98, 0.35],
          alumnos: [0.4, 0.4, 0.62, 0.66], maestra: [0.64, 0.37, 0.93, 0.66], campesinos: [0.14, 0.68, 1, 0.97] },
        { rojo: [0.6, 0, 0.93, 0.13], vigas: [0.03, 0.08, 0.3, 0.38], cananas: [0.32, 0.04, 0.58, 0.28],
          muerto: [0.6, 0.15, 1, 0.42], rodillas: [0.58, 0.44, 0.98, 0.7], pies: [0, 0.62, 0.3, 0.88], zanja: [0.4, 0.73, 0.98, 0.98] },
      ],
      ejemplo: [1, 'pies'],
    },
    b: {
      consigna: ['ELIJO', 'el verbo correcto.'],
      items: [
        ['Orozco ____ (nacer) en 1883.', 'nació', ['nace', 'pintó'], 1],
        ['Orozco ____ (vivir) la Revolución.', 'vivió', ['vive', 'nació'], 1],
        ['En 1926 Orozco ____ (pintar) «La trinchera».', 'pintó', ['pinta', 'vivió'], 1],
        ['Rivera ____ (pintar) «La maestra rural» en 1923.', 'pintó', ['pinta', 'nació'], 0],
      ],
      regla: [['-AR:', 'pintar → pintó'], ['-ER, -IR:', 'nacer, vivir → nació, vivió']],
      demo: 'Los cubos pasan. Lanzo la pintura al verbo correcto.',   // validée le 17 décembre 2026
      cubos: ['nace', 'nació', 'vive', 'vivió', 'pinta', 'pintó'],   // les six seaux de la nacelle, à chaque phrase
    },
    fin: 'Rivera cuenta la educación, pero Orozco cuenta la guerra.',
  },
  {
    titulo: 'La inauguración', cielo: 'tarde', obra: 'rivera_la_maestra_rural',
    a: {
      consigna: ['PRESENTO', 'el mural.', 'ELIJO', 'la palabra correcta.'],
      // validées par l'enseignant le 17 décembre 2026
      apertura: 'Hoy es la inauguración. Presento el mural restaurado al público.',
      demo: 'Muevo el foco con la palanca. Ilumino la palabra correcta.',
      items: [
        ['Es un ____ de Diego Rivera.', 'mural', ['cuadro', 'libro']],
        ['Rivera ____ este mural en 1923.', 'pintó', ['pinta', 'nació']],
        ['____ en un edificio público.', 'Está', ['Es', 'Hay']],
        ['A la derecha, la maestra ____ a leer.', 'enseña', ['protege', 'pinta']],
        ['El mural cuenta ____ del pueblo.', 'la educación', ['la guerra']],
      ],
    },
  },
];

// Les quatre pigments des niches et des gouttes
export const PIGMENTOS = ['#B5402A', '#2C5C8A', '#5F7D4A', '#D9962B'];
