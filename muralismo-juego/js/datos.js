// Tous les textes du jeu, repris mot pour mot du cahier des charges (sections 7 et 8). Rien d'autre,
// sauf les consignes et les démonstrations des niveaux 3 et 4, la glose « * paysans » et les deux phrases ajoutées au niveau 3, les lieux à chercher du niveau 4 (validés par l'enseignant le 17 décembre 2026, après l'essai de la version 188), la mission de l'accueil (« mision ») et, au niveau 1, la question de la partie A et les étiquettes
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
      consigna: ['APUNTO', 'al lugar correcto.'],
      // la démonstration (phrases validées par l'enseignant le 17 décembre 2026)
      demo: ['Leo la frase y busco el lugar en el mural.', 'Muevo la palanca para apuntar. Lanzo la pintura con Acción.', 'La pintura limpia el mural.'],
      carteles: ['RIVERA', 'OROZCO'],
      // [carte, fresque (0 Rivera, 1 Orozco), partie à viser] : six cartes de la section 8 (niveaux 2 et 3), choisies par
      // l'enseignant le 17 décembre 2026 (les cartes précédentes visaient des détails « trop spécifiques »)
      items: [
        ['La maestra está a la derecha.', 0, 'derecha'], ['El soldado está a la izquierda.', 0, 'izquierda'],
        ['Los alumnos están en el centro.', 0, 'centro'], ['Los campesinos* están al fondo.', 0, 'fondo', '* paysans'],
        ['El soldado está muerto.', 1, 'muerto'], ['rojo y negro', 1, 'rojo'],
      ],
      // Les grandes parties de chaque fresque : [x0, y0, x1, y1] en fractions de la fresque affichée (redressée), origine en
      // haut à gauche. Celle qu'aucune carte ne désigne (les deux soldats à genoux, en bas d'Orozco) sert à la démonstration.
      zonas: [
        { izquierda: [0, 0.04, 0.38, 1], fondo: [0.38, 0, 1, 0.45], centro: [0.38, 0.45, 0.7, 1], derecha: [0.7, 0.45, 1, 1] },
        { rojo: [0, 0, 0.32, 0.45], muerto: [0.32, 0, 1, 0.45], abajo: [0, 0.45, 1, 1] },
      ],
      ejemplo: [1, 'abajo'],
    },
    b: {
      consigna: ['ELIJO', 'el verbo correcto.'],
      items: [
        ['Orozco ____ (nacer) en 1883.', 'nació', ['nace', 'pintó'], 1],
        ['Orozco ____ (vivir) la Revolución.', 'vivió', ['vive', 'nació'], 1],
        ['En 1926 Orozco ____ (pintar) «La trinchera».', 'pintó', ['pinta', 'vivió'], 1],
        ['Rivera ____ (pintar) «La maestra rural» en 1923.', 'pintó', ['pinta', 'nació'], 0],
        // deux phrases ajoutées par l'enseignant le 17 décembre 2026, pour allonger la partie
        ['Rivera ____ (nacer) en 1886.', 'nació', ['nace', 'vivió'], 0],
        ['Rivera ____ (vivir) en México.', 'vivió', ['vive', 'pintó'], 0],
      ],
      regla: [['-AR:', 'pintar → pintó'], ['-ER, -IR:', 'nacer, vivir → nació, vivió']],
      demo: 'Lanzo la pintura al verbo correcto.',   // validée le 17 décembre 2026
      cubos: ['nace', 'nació', 'vive', 'vivió', 'pinta', 'pintó'],   // les six seaux de la nacelle, à chaque phrase
    },
    fin: 'Rivera cuenta la educación, pero Orozco cuenta la guerra.',
  },
  {
    titulo: 'La inauguración', cielo: 'dia', obra: 'rivera_la_maestra_rural',
    a: {
      consigna: ['PRESENTO', 'el mural.', 'ELIJO', 'la palabra correcta.'],
      // validées par l'enseignant le 17 décembre 2026
      apertura: 'Hoy es la inauguración. Presento el mural restaurado al público.',
      demo: 'Muevo la lupa con la palanca. Miro el mural y elijo la palabra correcta.',
      items: [
        ['Es un ____ de Diego Rivera.', 'mural', ['cuadro', 'libro']],
        ['Rivera ____ este mural en 1923.', 'pintó', ['pinta', 'nació']],
        ['____ en un edificio público.', 'Está', ['Es', 'Hay']],
        ['A la derecha, la maestra ____ a leer.', 'enseña', ['protege', 'pinta']],
        ['El mural cuenta ____ del pueblo.', 'la educación', ['la guerra']],
      ],
      // Entre les lignes du cartel, chercher un lieu de la fresque à la loupe (demandé et validé par l'enseignant le 17 décembre
      // 2026) : [phrase de la section 8, place (zones du niveau 3), cadre tracé à la réussite (marcos du niveau 2)]
      lugares: {
        consigna: ['BUSCO', 'el lugar con la lupa.'],
        items: [
          ['El soldado está a la izquierda.', 'izquierda', 'izquierda_soldado'],
          ['Los alumnos están en el centro.', 'centro', 'centro_alumnos'],
          ['La maestra está a la derecha.', 'derecha', 'derecha_maestra'],
        ],
      },
      // l'ordre de jeu : une ligne du cartel, un lieu, etc. ; « La maestra está a la derecha. » juste avant « A la derecha, la maestra enseña »
      orden: [['cartel', 0], ['lugar', 0], ['cartel', 1], ['lugar', 1], ['cartel', 2], ['lugar', 2], ['cartel', 3], ['cartel', 4]],
    },
  },
];

// Les quatre pigments des niches et des gouttes
export const PIGMENTOS = ['#B5402A', '#2C5C8A', '#5F7D4A', '#D9962B'];

// L'expression écrite de fin, dans le cahier (sujet, étapes, aide et mots utiles validés par l'enseignant le 17 décembre 2026,
// sur le modèle de « La plaza de Navidad » : 80 mots en 3e ; une ligne en français, comme dans ce modèle)
export const CUADERNO = {
  cinta: 'En tu cuaderno · Expresión escrita',
  titulo: 'Presenta «La trinchera» de Orozco',
  pasos: [
    ['El mural', '¿Qué es? ¿Quién lo pintó y cuándo?'],
    ['Lo que vemos', '¿Qué hay a la izquierda, en el centro, a la derecha, al fondo?'],
    ['Lo que cuenta', '¿Qué cuenta el mural? Compara con «La maestra rural» con pero.'],
  ],
  palabras: 80,
  usa: 'es un mural de… · pintó · está / están · cuenta… · pero',
  frances: 'Écris dans ton cahier, avec tes mots, en suivant les trois étapes.',
  utiles: ['Palabras útiles', [['el muralista'], ['la Revolución'], ['el soldado'], ['la guerra'], ['el pueblo'], ['muerto'], ['triste'], ['la violencia', 'la violence'], ['los brazos', 'les bras']]],
};
