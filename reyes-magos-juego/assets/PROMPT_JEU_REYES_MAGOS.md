# Jeu 3D « El viaje de los Reyes Magos » — cahier des charges pour Claude Code

Tu vas construire un jeu 3D pédagogique d'espagnol, jouable dans un navigateur. Lis tout ce document avant d'écrire une ligne de code. Les contenus linguistiques (section 6) sont à reprendre **mot pour mot** : ils correspondent exactement à ce que les élèves ont appris en classe.

## 1. Contexte

- **Public** : élèves de 5e (12 ans), niveau A1, débutants en espagnol.
- **Usage** : séance 4 d'une séquence sur les Reyes Magos. Une heure en salle informatique, **un élève par poste**, puis rejouable à la maison.
- **Durée visée** : 30 à 35 minutes pour les quatre niveaux, environ 8 minutes par niveau.
- **But** : réinvestir toute la séquence dans un vrai jeu, avec de vraies mécaniques (se déplacer, guider, piloter, viser), pas du point-and-click.
- **Ce que les élèves savent** (et rien d'autre) :
  - Séance 1 : la fête en Espagne comparée à la France ; décrire un Roi (la barba, el pelo, blanco/a, castaño/a, negro/a).
  - Séance 2 : d'où viennent les Rois (Europa, Asia, África).
  - Séance 3 : le tableau de Velázquez, situer dans une image (a la izquierda, a la derecha, en el centro, delante, detrás) ; « Los Reyes llevan regalos para Jesús. » ; « Los Reyes vienen de todo el mundo para adorar a Jesús. » ; le présent des verbes réguliers en -AR à toutes les personnes (mirar, viajar, buscar, llevar).

## 2. Avant de coder : trois étapes obligatoires

1. **Inventaire.** Ce projet contient déjà les modèles de l'animation de la séance 1 : la carroza, les enfants, la rue de la cabalgata, le ciel du désert, et d'anciennes versions des Rois et des chameaux. Liste-les avec leur chemin, leur poids et leur nombre de triangles.
2. **Décompresse le ZIP joint** dans `assets/` du jeu. Son contenu est décrit dans `MANIFEST.json` (un objet par modèle : poids, triangles, boîte englobante, animations, hauteur cible, remarques).
3. **Réponds-moi avec ce plan avant de commencer** : le tableau d'inventaire, les fichiers que tu vas réutiliser pour le niveau 4, et toute incohérence constatée. N'avance pas tant que je n'ai pas validé.

**Règle de priorité** : pour les trois Rois et le chameau, utilise **uniquement les fichiers du ZIP** (ils sont riggés et animés). Les anciennes versions présentes dans le projet ne doivent pas servir.

## 3. Contraintes techniques

- **Three.js**, modules ES, sans étape de build obligatoire. Toutes les bibliothèques sont **copiées en local** dans le dépôt (aucun CDN, aucun appel réseau externe, aucune police distante).
- **Machine de référence : tablette Xiaomi Pad 7** (navigateur Chrome), et les ordinateurs du collège. Objectif : 30 images par seconde au minimum.
  - `renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))`.
  - Pas d'ombres portées dynamiques : une ombre ronde sous chaque personnage suffit.
  - `InstancedMesh` pour tout ce qui est répété (enfants, bonbons, palmiers).
  - Un seul niveau en mémoire à la fois ; libère géométries et textures en changeant de niveau.
  - Écran de chargement avec barre de progression par niveau.
- **Commandes, les deux en permanence** :
  - Clavier : flèches ou ZQSD/WASD pour se déplacer, Espace ou E pour l'action.
  - Tactile : joystick virtuel en bas à gauche, gros bouton « Acción » en bas à droite. Zones tactiles d'au moins 64 px.
- **Caméra** à la 3e personne, derrière le héros, sans réglage à faire par l'élève.
- **Sauvegarde** de la progression dans `localStorage`, toujours dans un `try/catch`. Le jeu doit fonctionner même si le stockage est refusé.
- **Aucune donnée d'élève** : pas de nom demandé, pas de compte, rien d'envoyé nulle part.
- **Modèles** : GLB avec textures WebP (`EXT_texture_webp`). Les modèles viennent de Meshy et sont presque tous normalisés à 1,9 m de haut : applique `échelle = altura_objetivo_m / altura_nativa` du manifeste. Vérifie l'orientation (l'avant) de chaque modèle au chargement.
- **Animations des Rois** (mêmes noms dans les trois fichiers) : `Idle`, `Walking`, `Saluer`, `Lancer`, `Kneeling`. N'utilise pas `walk` (le personnage sort de sa position) ni `Running`. Fondus de 0,25 s entre deux clips.
  - `Kneeling` : `LoopOnce` + `clampWhenFinished`. **Pour Gaspar, arrête le clip à 40 % de sa durée** : au-delà, sa cape se soulève.
- **Chameau** : `horse_Idle1` et `horse_Walk`.
- **Baltasar** est un modèle sombre : ajoute-lui une légère lumière de remplissage pour qu'il reste lisible de nuit.

## 4. Règles d'interface (non négociables)

- **Tout le texte du jeu est en espagnol.** Aucune phrase en français à l'écran.
- **Une seule consigne à la fois**, courte, toujours visible en haut de l'écran, à la première personne comme en classe : « LLEVO… », « ELIJO… », « LANZO… ».
- **Le moins de texte possible.** Pas de tutoriel écrit : les commandes sont montrées par un pictogramme animé au début du niveau 1.
- **Gros caractères, fort contraste**, police sans empattement très lisible (Atkinson Hyperlegible, fichier local). Plusieurs élèves ont des troubles « dys ».
- **Pas d'émojis ni de smileys.**
- **Pas de chronomètre qui punit, pas de vies, pas de « game over ».** Une erreur ne fait jamais recommencer un niveau.
- **En cas d'erreur** : un retour sobre (« No. Leo otra vez. »), la phrase reste affichée, l'élève réessaie. Après deux erreurs sur le même item, une aide apparaît (précisée pour chaque niveau).
- **En cas de réussite** : un son court, une animation brève, et la phrase complète reste affichée deux secondes avant la suite.
- **N'invente aucun mot ni aucune phrase** en dehors de la section 6. Si tu as besoin d'un texte qui n'y figure pas, demande-moi.
- Direction artistique de l'interface : nuit bleu profond, titres dorés, liseré d'azulejos, comme le reste de la séquence.

## 5. Déroulement général

1. **Écran titre** : « El viaje de los Reyes Magos », bouton « Jugar ».
2. **Choix du héros** : les trois Rois côte à côte, en animation `Idle`, avec leur nom. L'élève en choisit un ; il le garde pendant tout le jeu.
3. **Quatre niveaux à la suite**, chacun introduit par un carton de deux secondes (numéro et titre).
4. **Écran final** : « ¡Felices Reyes! », le nombre de réussites du premier coup par niveau, et un bouton « Jugar otra vez ».
5. Une fois un niveau terminé, il devient accessible depuis un menu des niveaux.

## 6. Les quatre niveaux

### Données de référence des Rois

| Rey | Pelo | Barba | Viene de | Couleur du modèle |
|---|---|---|---|---|
| Melchor | blanco | blanca | Europa | vert |
| Gaspar | castaño | castaña | Asia | rouge |
| Baltasar | negro | negra | África | bleu nuit |

### Niveau 1 — « Los tres Reyes » (désert, nuit)

**Décor** : le ciel du désert déjà présent dans le projet, un sol de sable, une oasis avec des palmiers, trois jaimas (`jaima.glb` dupliquée et teintée en vert, rouge, bleu). Au-dessus de chaque jaima, une bannière : EUROPA, ASIA, ÁFRICA. Les trois chameaux attendent près de l'oasis, selle teintée en vert, rouge, bleu.

**Mécanique** : toucher un personnage ou un chameau avec le bouton Acción le fait suivre le héros ; l'amener au bon endroit le dépose.

**Partie A — les origines.** Les deux autres Rois attendent à l'oasis, loin de leur tente.
- Consigne : « LLEVO a cada Rey a su jaima. »
- Le héros doit aussi aller lui-même à sa propre jaima.
- Réussite, selon le Roi : « Melchor viene de Europa. » / « Gaspar viene de Asia. » / « Baltasar viene de África. »
- Aide après deux erreurs : la phrase correspondante s'affiche au-dessus du Roi.

**Partie B — les chameaux.** Une phrase à la fois, dans cet ordre :
1. « El camello verde es para el Rey con la barba blanca. » → Melchor
2. « El camello azul es para el Rey con el pelo negro. » → Baltasar
3. « El camello rojo es para el Rey que no viene de Europa y no viene de África. » → Gaspar
- Consigne : « LLEVO el camello a su Rey. »
- Aide après deux erreurs : le nom du Roi apparaît au-dessus de sa tête.

**Fin** : les trois Rois montent sur leurs chameaux, l'étoile apparaît dans le ciel.

### Niveau 2 — « El camino de la estrella » (désert, nuit)

**Mécanique** : course en avant automatique, à vitesse modérée. Le héros est sur son chameau (`horse_Walk`) et l'élève le déplace à gauche ou à droite. Devant lui, trois arches côte à côte (`arco_piedra.glb`) ; chacune porte une forme verbale écrite sur son panneau (texture dessinée sur un canvas). Il faut passer sous la bonne.

- Consigne : « ELIJO el verbo correcto. »
- La phrase à trous est affichée en haut dès que les arches sont visibles, avec l'infinitif entre parenthèses. L'élève doit avoir **au moins cinq secondes** pour lire avant d'atteindre les arches.
- L'ordre des trois formes sur les arches est tiré au hasard.
- **Erreur** : le chameau s'arrête, la bonne forme s'illumine, la phrase complète s'affiche, puis la course reprend. La phrase ratée revient à la fin de la file.
- Aide après deux erreurs au total : un bouton « La regla » ouvre le tableau de MIRAR (miro, miras, mira, miramos, miráis, miran) en mettant le jeu en pause.

| n° | Phrase | Bonne forme | Deux autres formes |
|---|---|---|---|
| 1 | Los Reyes ____ (viajar) de noche. | viajan | viaja, viajamos |
| 2 | Yo ____ (mirar) la estrella. | miro | mira, miras |
| 3 | Melchor ____ (llevar) un regalo. | lleva | llevan, llevo |
| 4 | Nosotros ____ (buscar) a Jesús. | buscamos | buscan, buscáis |
| 5 | Tú ____ (mirar) la estrella. | miras | miro, miran |
| 6 | Vosotros ____ (llevar) regalos. | lleváis | llevamos, llevan |
| 7 | Gaspar y Baltasar ____ (buscar) la estrella. | buscan | busca, buscamos |
| 8 | Yo ____ (viajar) de noche. | viajo | viaja, viajas |
| 9 | Baltasar ____ (mirar) la estrella. | mira | miran, miro |
| 10 | Nosotros ____ (viajar) de noche. | viajamos | viajáis, viajan |

**Fin** : le soleil se lève, on arrive à Belén.

### Niveau 3 — « Belén » (aube)

**Décor** : le monde 3D généré avec World Labs, fourni en Gaussian splat (`belen/belen_ligero_870k.spz`). Lis `belen/belen_plano.json` : il donne les axes, les murs à transformer en collisions, la zone jouable, l'emplacement de l'étable et une caméra de référence. `belen/referencia_vista_frontal.jpg` montre ce que tu dois obtenir depuis cette caméra.

- Affiche le splat avec la bibliothèque **Spark** (`@sparkjsdev/spark`), copiée en local. Vérifie visuellement l'orientation : sol à y = 0, murets et collines vers −Z. Si le splat apparaît à l'envers, corrige par une rotation, puis compare avec l'image de référence.
- **Le décor n'existe que de face.** La caméra reste du côté +Z, regarde vers −Z, et ne tourne pas de plus de 55° de chaque côté. Elle suit le héros en translation seulement.
- Place `establo.glb` dans l'ouverture du mur du fond, façade ouverte vers la caméra, avec `pesebre.glb` et `maria_con_el_nino.glb` à l'intérieur.
- Si le splat fait tomber la tablette sous 25 images par seconde, préviens-moi : on passera à un maillage.
- Le fichier `belen_fino_2M.spz` (fourni à part) n'est chargé que sur un ordinateur puissant ; ne le rends pas obligatoire.

**Partie A — recomposer le tableau.** Trois marques lumineuses au sol devant l'étable : une à gauche, une à droite, une devant au centre. Les Rois arrivent ensemble par l'avant de la cour. Une phrase à la fois :
1. « Melchor está a la izquierda. »
2. « Baltasar está a la derecha. »
3. « Gaspar está delante. »
- Consigne : « LLEVO a cada Rey a su lugar. »
- Le héros se place lui-même quand la phrase le concerne ; il guide les deux autres comme au niveau 1.
- « Gauche » et « droite » s'entendent du point de vue de la caméra.
- Aide après deux erreurs : le mot (IZQUIERDA, DERECHA, DELANTE) s'affiche sur la marque concernée.

**Partie B — les cadeaux.** Les trois objets sont posés sur une pierre à l'entrée de la cour, chacun avec son étiquette : EL COFRE, LA COPA, EL FRASCO. Une phrase à la fois :
1. « Melchor lleva el cofre. »
2. « Gaspar lleva la copa. »
3. « Baltasar lleva el frasco. »
- Consigne : « LLEVO el regalo al Rey. »
- Le héros ramasse l'objet avec Acción et l'apporte au bon Roi. Ajoute un filet de fumée à la coupe.

**Partie C — la phrase finale.** Trois étiquettes à choisir : llevan, lleva, llevamos.
- « Los Reyes ____ regalos para Jesús. » → llevan
- Réussite : les trois Rois jouent `Kneeling`, l'étoile brille au-dessus de l'étable, et la phrase s'affiche : « Los Reyes vienen de todo el mundo para adorar a Jesús. »

### Niveau 4 — « La cabalgata » (ville espagnole, nuit du 5 janvier)

**Décor** : la rue, la carroza et les enfants déjà présents dans le projet ; `cielos/cielo_ciudad_noche_2576x1288.jpg` en ciel (seule la moitié haute est visible) ; des `farola.glb` le long de la rue, avec une lumière chaude dans la lanterne.

**Mécanique** : le héros est debout sur la carroza, qui avance lentement toute seule. L'élève vise en touchant ou en cliquant une cible ; le Roi joue `Lancer` et un `caramelo.glb` part en cloche vers la cible. Bonbons de plusieurs couleurs.

**Partie A — les bonbons.**
- Consigne : « LANZO caramelos a los niños. »
- Dix enfants à atteindre. Un enfant touché sautille. Le Roi joue `Saluer` entre deux lancers. Aucun texte à lire : c'est le moment de pur jeu.

**Partie B — España o Francia.** Deux grandes bannières, une de chaque côté de la rue : ESPAÑA et FRANCIA. Une phrase à la fois ; l'élève lance un bonbon sur la bonne bannière.
- Consigne : « ¿España o Francia? LANZO un caramelo. »

| n° | Phrase | Réponse |
|---|---|---|
| 1 | Los Reyes Magos traen los regalos. | España |
| 2 | Papá Noel trae los regalos. | Francia |
| 3 | Los regalos llegan el 6 de enero. | España |
| 4 | Los regalos llegan el 25 de diciembre. | Francia |
| 5 | Los niños escriben a los Reyes Magos. | España |
| 6 | Los niños escriben a Papá Noel. | Francia |
| 7 | El 5 de enero hay una cabalgata. | España |
| 8 | El 6 de enero comen la galette des Rois. | Francia |

- Ordre tiré au hasard. Aide après deux erreurs : la bonne bannière clignote.

**Fin** : pluie de bonbons, puis l'écran final.

## 7. Mode professeur

Avec `#profe` à la fin de l'adresse :
- tous les niveaux sont accessibles tout de suite ;
- un bouton « Saltar » passe à l'étape suivante ;
- un panneau discret affiche la réponse attendue de l'item en cours.

Rien de tout cela n'apparaît sans `#profe`.

## 8. Livraison, par étapes validées

Je valide chaque étape avant la suivante. Ne construis pas tout d'un coup.

1. **Étape 1** : l'inventaire et le plan (section 2).
2. **Étape 2** : écran titre, choix du héros et **niveau 1 complet**, jouable au clavier et au tactile.
3. **Étape 3** : niveau 2.
4. **Étape 4** : niveau 3 (c'est le plus risqué techniquement, à cause du splat).
5. **Étape 5** : niveau 4, écran final, mode professeur.

À chaque étape :
- travaille sur une **branche dédiée** et ouvre une pull request ; ne pousse rien sur la branche principale ;
- range le jeu dans un dossier à part, `reyes-magos-juego/`, sans modifier les autres pages du site ni la page d'accueil ;
- lance un test automatique dans un navigateur sans interface : chargement sans erreur de console, niveau terminable de bout en bout, capture d'écran de chaque partie ;
- donne-moi le lien de prévisualisation, le poids total téléchargé par niveau et le nombre d'images par seconde mesuré ;
- **dis-moi franchement ce qui ne marche pas ou reste approximatif.** Je préfère un défaut signalé à un défaut caché.

## 9. Ce qu'il ne faut pas faire

- Ajouter des phrases, des mots ou des questions qui ne sont pas dans la section 6.
- Mettre du français à l'écran.
- Ajouter un chronomètre, des vies, un classement ou une demande de prénom.
- Charger quoi que ce soit depuis Internet.
- Utiliser les anciens modèles des Rois ou des chameaux.
- Modifier la page d'accueil du site ou les autres jeux.
