# « Los muros hablan » — plan de l'étape 1, cahier des charges version 2 (à valider)

Rien n'est codé. Cette branche contient le `.gitignore`, les ressources de l'archive (sans les deux images de Rivera), le monde 3D du patio et ce plan.

## 1. Écarts entre l'existant (étape 1, version 1) et la version 2

Aucun code de jeu n'existait : les écarts portent sur le `.gitignore`, les ressources et le plan.

| Sujet | Version 1 | Version 2 | État |
|---|---|---|---|
| `.gitignore` | ignorait seulement `obras_rivera_solo_clase/` | ignore aussi `secuencia_solo_clase/` | corrigé |
| Références | 9 captures | 10 captures (`sesion_3_ejercicio_y_regla.jpg` ajoutée, `sesion_1_tabla.jpg` et `sesion_3_friso.jpg` remplacées) | corrigé |
| Patio | prévu à l'étape 6, « décor provisoire » dans `escena.js` | fourni (`patio/`, `.spz`), intégré à l'étape 3, **aucun décor de remplacement** | plan refait |
| Mur des fresques | mur 3D fabriqué, habillé de `yeso.svg` | le mur réel de la galerie du fond ; aucun mur construit | plan refait |
| Sol | non précisé | celui du monde 3D ; plan de collision invisible | plan refait |
| Plaques d'enduit | découpées dans `yeso.svg` | teinte et grain du mur réel (gris chaud, à l'ombre) | plan refait |
| Plateaux de l'échafaudage | boîtes | matériau bois du modèle lui-même | plan refait |
| Ordre des étapes | 3 écrans de DA non prévus | étape 2 = validation de la DA sur trois écrans | plan refait |

`MANIFEST.json`, `OBRAS.json`, `da_kit.css` et `da_kit.js` sont identiques à la version 1.

## 2. Ce que je retiens (références, kit, vues du patio)

1. Tout est posé sur l'enduit de chaux et cerné du trait brun-noir ; cinq pigments en aplat, ombres décalées sans flou, angles droits.
2. La hiérarchie ne change jamais : ruban rouge manuscrit, titre en capitales Slab avec un mot rouge et un coup de pinceau ocre, cartel crème pour ce qui se lit (Atkinson gras), étiquette de couleur pleine pour nommer (« MANGA 3 », « UN MURAL »).
3. Le soubassement à greca porte toute l'interface permanente (niches, boutons ronds crème) ; les personnages 3D sont posés dessus comme des figurines devant le mur.
4. Le patio est gris et froid, sous un ciel blanc ; les murs d'enduit sont dans l'ombre des galeries (gris chaud moyen, pas blanc). Une fresque ou une plaque trop claire s'y verrait tout de suite : elles devront recevoir la lumière de la galerie.
5. Le patio ne tient que vu de la cour vers le fond : caméra tournée vers −Z, jamais vers l'avant, et les fresques se regardent à travers les arcs.

**Non fait : `secuencia_solo_clase/` n'est pas dans l'archive** (voir 6.1). Je n'ai donc vu ni les transitions ni les animations des supports.

## 3. Droits

- `muralismo-juego/.gitignore` ignore `obras_rivera_solo_clase/` et `secuencia_solo_clase/`, à toute profondeur. Il a été validé dans git **avant** la copie des ressources.
- `git status` après copie : seules apparaissent les trois captures de référence et `assets/patio/`. Aucune ligne ne contient « rivera » ni « secuencia » ; `git check-ignore` confirme que les deux images sont ignorées.
- Les dix captures de référence ne montrent aucune œuvre de Rivera.

## 4. Le monde 3D reçu (`assets/patio/patio_recortado.spz`)

Mesuré directement dans le fichier : 1 683 659 splats, sans harmoniques sphériques, 27 Mo. Étendue : x de −13,5 à 13,5 m, y de −1 à 12 m, z de −8 à 14 m. Hauteur du sol : environ 0,05 à 0,10 m dans la cour, 0,15 à 0,20 m dans la galerie du fond. Ces valeurs confirment `patio_plano.json` (axes, sol à 0,08 et 0,20 m). Le reste (arcs, piliers, mur à z = −6,69) sera vérifié dans le moteur à l'étape 3.

Lecture : bibliothèque **Spark 2.4.0** (World Labs, licence MIT), un fichier de 2,9 Mo à copier dans `vendor/`. Elle demande Three.js r180 ou plus : le dépôt a la r187.

## 5. Architecture

Modules ES, sans build. Three.js r187, GLTFLoader et SkeletonUtils repris de `socle-3d/vendor/three/`.

```
muralismo-juego/
  index.html              une page, un <canvas>, les calques d'interface
  .gitignore
  assets/                 l'archive décompressée, inchangée, + patio/patio_recortado.spz
  vendor/three/           three.module.min.js, GLTFLoader.js, SkeletonUtils.js
  vendor/spark/           spark.module.min.js
  css/juego.css           importe da_kit.css tel quel + mise en page
  js/
    main.js               démarrage, machine à états (titre, héros, carton, niveau, final, crédits)
    datos.js              tous les textes de la section 8, mot pour mot, et rien d'autre
    cargador.js           chargement avec barre, manifeste, échelle, pose au sol, orientation
    patio.js              chargement du .spz, sol et obstacles invisibles (patio_plano.json), limites
    escena.js             rendu, lumière jour / fin de journée, teinte chaude, brume chaux, ciel
    camara.js             suivi du héros, toujours tournée vers le fond, limites
    controles.js          clavier + joystick + bouton Acción, actifs en même temps
    personaje.js          héros, maîtresse, visiteurs : clips, fondus de 0,25 s, ombre ronde
    objetos.js            pots, bols, banc, cartels, échafaudage et ses plateaux, anneau ocre
    mural.js              fresque à 2 cm du mur réel, repli « mur nu + titre + auteur », plaques
    neto.js               couche nette : image ou texte dessiné par la page SOUS le rendu 3D, vu à travers un trou (voir plus bas)
    decorado.js           les fresques de chaque niveau (une au centre, ou deux dans les travées latérales au niveau 3)
    interfaz.js           cartel de consigne, étiquettes face caméra, soubassement, niches, gouttes, liston
    mecanicas.js          porter à une cible, choisir un pot, aller à un lieu, courir à un mur
    niveles/nivel1.js … nivel4.js
    foto.js               outil seulement (#foto-portada) : compose l'image fixe de l'accueil
    progreso.js           localStorage dans un try/catch
    (mode professeur)     pas de fichier à part : main.js ne le branche qu'avec #profe (« Niveles » tout ouvert, « Saltar », réponse attendue)
    sonido.js             son court de réussite, synthétisé (aucun fichier)
  herramientas/portada.cjs  rend l'image d'accueil (assets/interfaz/portada.jpg) en double définition
  herramientas/portada.py   étalonne cette image (appelé par portada.cjs)
  pruebas/
    prueba.mjs            navigateur sans interface : avec et sans Rivera, console sans erreur, niveau joué de bout en bout
    creditos.cjs          écran « Créditos » : les trois œuvres, avec les seuls champs d'OBRAS.json
    profe.cjs             mode professeur : rien de visible sans #profe ; avec lui, saut d'étape en étape jusqu'à l'écran final
    nivel2.cjs            joue le niveau 2 en entier (fresque et phrase à trou, places étiquetées, erreurs, aides, échafaudage, plateaux, fin)
    nivel3.cjs            joue le niveau 3 en entier (huit cartes, erreurs, bandeau qui clignote, plaques, pots, « La regla », fin)
    nivel4.cjs            joue le niveau 4 jusqu'à l'écran final (public, pupitre vide puis cinq lignes, aide, fête)
    encuadre.mjs          calcul seul : le héros et ses objectifs tiennent à l'écran, niveaux 1 à 4
    capturas/             captures sans Rivera, comparées aux références et aux vues du patio
```

Choix à noter :

- **Prise et dépôt automatiques** (demande de l'enseignant, 15 décembre 2026, qui remplace « ramasser avec Acción » du cahier des charges) : le héros prend l'outil en passant à côté et le dépose en entrant dans l'anneau peint au sol ; un mauvais anneau compte comme une erreur. Au niveau 1, le bouton Acción n'est pas affiché.
- **Niveau 2, « El andamio »** (refait le 15 décembre 2026 après l'essai de l'enseignant sur tablette) : la première version suivait la section 8 à la lettre (fresque cachée par quatre plaques, phrase complète, places au pied du mur) ; jugée confuse, car les phrases décrivaient une fresque qu'on ne voyait pas, et la maîtresse du jeu, à gauche, contredisait « La maestra está a la derecha ». Principe retenu avec l'enseignant : **partie A**, la fresque est entière dès le début ; phrase à trou (« La maestra está ____. ») ; quatre places en ligne dans la cour, étiquetées « a la izquierda », « en el centro », « a la derecha », « al fondo » (celle-ci au pied de l'échelle : le héros grimpe tout seul sur l'échafaudage) ; vue fixe où tiennent ensemble la phrase, la fresque, les places et leurs étiquettes ; au début de chaque phrase, un plan rapproché montre d'abord la fresque en grand ; s'arrêter 0,6 s sur une place vaut réponse (un second anneau grandit), la traverser ne compte pas ; réussite : un cadre ocre entoure les personnages sur la fresque (`marcos` dans `js/datos.js`) et la phrase complète de la section 8 s'affiche ; après deux erreurs, la bonne étiquette clignote. Plus de plaques à ce niveau, et **aucun personnage du jeu autre que le héros** (la maîtresse n'y figure plus). Aucun mot nouveau : phrases et étiquettes sont des morceaux des phrases de la section 8. Sans l'image de Rivera (mur nu avec titre et auteur), la partie A reste jouable mais on ne peut pas y répondre en observant : c'est le repli prévu, pas la situation de classe. L'échafaudage est devant le pilier droit de l'arc central (x = 2,75), l'arc reste dégagé. **Partie B** inchangée : plateaux de pigments étiquetés, pris en passant et portés au pied du mur ; deux plateaux seulement pour la dernière phrase (point 12) ; après deux erreurs, la bonne étiquette clignote (aide reprise du niveau 1, la section 8 n'en décrit pas pour cette partie).
- **Fresques nettes** (16 décembre 2026, après l'essai du niveau 2 : fresque « trop petite et pixelisée ») : sur tablette, l'image 3D est calculée à densité réduite puis agrandie, ce qui brouillait la fresque. La fresque (et la feuille du pupitre au niveau 4) est maintenant dessinée par la page elle-même, à la pleine définition de l'écran, sous le rendu 3D, qui y perce un trou exactement à sa place (`js/neto.js`) ; les personnages et les piliers passent toujours devant. Le fichier image n'est ni agrandi ni modifié. Niveau 2, partie A : le plan rapproché du début de chaque phrase montre la fresque sur 850 px de haut (sur 1080), la phrase à côté ; dans la vue de jeu, où doivent tenir les quatre places, elle fait 326 px : c'est la limite de la perspective, pas de la netteté.
- **Niveau 3, « Los dos muros »** (16 décembre 2026, à valider) : vue fixe où tiennent les deux fresques (travées latérales, x = ±7,3 pour qu'aucun pilier ne les coupe), leurs bandeaux « RIVERA » et « OROZCO », la carte et la consigne au centre. Le pied des murs latéraux n'est pas accessible (pots de fleurs du monde 3D) : on répond en entrant dans l'anneau ocre peint devant l'arc, côté cour. Partie A : entrer dans un anneau vaut réponse ; réussite : gros plan sur le mur, une plaque tombe, le héros revient en courant au centre ; après deux erreurs, le bon bandeau clignote. Partie B : trois bancs (un seul ne laissait pas la place de trois étiquettes lisibles), un pot étiqueté sur chacun, pris en passant ; il faut le bon verbe ET le mur du peintre nommé dans la phrase ; après deux erreurs, « La regla » s'affiche, et le bon bandeau clignote si c'est le mur qui était faux. Le mur de gauche du monde 3D est environ 15 cm plus près que les autres et des points épars flottent devant lui : la fresque de gauche est avancée d'autant et ces points ne sont pas affichés à ce niveau (le fichier du patio n'est pas modifié) ; la retombée de la voûte, elle, reste affichée et passe devant le coin haut de chaque fresque latérale.
- **Niveau 4, « La inauguración »** (16 décembre 2026, à valider) : les huit visiteurs entrent par les côtés et s'arrêtent en demi-cercle à 4,2 m du pupitre, en laissant un passage au milieu ; ceintures reteintes à l'affichage avec les pigments de la palette. Trois bancs derrière le public, un plateau étiqueté sur chacun (deux pour la dernière ligne). Le héros porte un plateau dans l'anneau au pied du pupitre : gros plan sur la plaque, la ligne s'y inscrit (texte net, même procédé que les fresques). Après deux erreurs, la bonne étiquette clignote. Fin : dix secondes sur les cinq lignes, puis le public applaudit, le héros lève les bras, la maîtresse arrive de la galerie et montre le cartel ; elle n'est pas dans la cour pendant l'exercice. Dans la vue de jeu, le cartel de consigne passe devant le haut de la fresque : à revoir ensemble si cela gêne.
- **Deux fichiers clé USB** : `los_muros_hablan_vN.html` pour les élèves, `los_muros_hablan_profe_vN.html` pour l'enseignant (mode professeur actif d'office, aucune progression enregistrée ; il montre les réponses, à ne pas remettre aux élèves).
- **Essais sur le fichier clé USB uniquement** (décision du 14 décembre 2026) : pas de lien de test en ligne ; le jeu ne passe sur GitHub que le 1er janvier 2028. Chaque fichier remis porte un numéro de version (`los_muros_hablan_vN.html`), rappelé en petit sur l'écran d'accueil.

- **Aucune surface de décor fabriquée.** Sol, murs, arcades : uniquement le monde 3D. Le sol de collision, les piliers et les pots de fleurs sont des volumes invisibles.
- **Fresques** : un plan à 2 cm du mur réel, éclairé comme la galerie (assombri et réchauffé par la lumière, sans toucher au fichier image).
- **Plaques** : teinte prise sur le mur réel à l'endroit de la fresque, grain et fissures fins, bords irréguliers ; chute en poussière en 0,8 s.
- **Étiquettes et cartels** : éléments HTML projetés, donc face à la caméra et dans les polices du kit ; masqués quand l'objet passe derrière un pilier.
- **Ombres de contact** : disque sombre doux posé sur le sol réel, de la teinte des ombres du patio.
- **Enduit de l'interface** : `yeso.svg` dessiné une fois dans un canvas au chargement (ses filtres sont coûteux sur tablette).

## 6. Incohérences et points à trancher

### Bloquants ou à risque

1. **`secuencia_solo_clase/` manque.** Les deux archives jointes sont identiques et ne contiennent pas ce dossier. Sans lui, l'étape 2 se fera seulement d'après les dix captures.
2. **Niveau 3 : les piliers coupent les fresques.** Avec la caméra centrée (x = 0, z = 10) et les fresques centrées dans les arcs latéraux (x = ±5,9), le pilier intérieur cache environ 0,8 m sur 3,3 m de chaque fresque (calcul d'après `patio_plano.json`). Deux solutions à comparer sur captures à l'étape 3 : décaler les fresques vers l'extérieur (centre vers x = ±6,8, elles paraissent alors centrées dans l'arc vu du milieu), ou faire glisser la caméra vers l'axe de l'arc quand le héros s'en approche.
3. **Niveau 3 : le pied des murs latéraux n'est pas accessible** (pots de fleurs devant les deux arcs, entrée de la galerie seulement par l'arc central). « CORRO al muro correcto » et « porte le pot au pied du mur du peintre » se joueraient devant l'arc, côté cour, sur un anneau ocre.
4. **Performance : 1,68 million de splats** sur la tablette. Je ne peux pas le mesurer ici (pas de carte graphique dans mon environnement) : il faudra un essai sur une Xiaomi Pad 7 dès l'étape 3, avec une page de mesure. Si c'est trop lent, les leviers sont la résolution de rendu et le nombre de splats affichés.
5. **Clé USB.** Le fichier du patio ajoute 27 Mo et la bibliothèque de lecture utilise du WebAssembly et des tâches de fond, que Chrome bloque souvent en `file://`. La version empaquetée doit être essayée sur tablette dès l'étape 3, pas à l'étape 7.
6. **Ciel.** Si le ciel blanc fait partie du fichier (des splats), le remplacer demande de masquer ces splats à l'affichage, sans modifier le fichier. À vérifier à l'étape 3.

### À confirmer

7. **Taille des fresques à l'écran.** Depuis la caméra de référence (16,7 m du mur), une fresque de 3,4 m occupe environ un cinquième de la hauteur d'écran. La caméra suivra donc le héros et s'approchera avec lui ; les questions sur l'image se liront de près.
8. **Fresque sur un mur à l'ombre** : elle sera plus sombre que le fichier. C'est la condition pour qu'elle ne dénote pas.
9. **Échafaudage** : le manifeste dit « plataformas simples (cajas) » ; je suis le cahier des charges (bois du modèle).
10. **Visiteurs** : un `InstancedMesh` ne joue pas d'animation de squelette. Huit copies partageant géométrie et texture ; les pots sont instanciés.
11. **Ceintures teintées** : la couleur est dans la texture ; reteinte à l'affichage, résultat à vérifier ensemble.
12. **Deux bols au lieu de trois** pour « El mural cuenta ____ » (niveaux 2 et 4) : je n'invente pas de troisième mot.
13. **Textes** : « Saltar » réservé au mode professeur. Crédits (écran fait le 16 décembre 2026) : seulement les champs d'`OBRAS.json` ; s'il faut créditer aussi les polices, les modèles et le patio, il me faut les mots.
14. **Kit** : le texte du ruban est en `#FFF3D6`, hors de la palette annoncée ; je reprends le kit tel quel. La barre en dégradé de `quiz_3` n'est pas reprise (ni chronomètre ni dégradé dans le jeu).
15. **Polices** : j'ajoute le texte de la licence OFL dans `fuentes/`.
16. **Branches** : les pull requests visent `muralismo-juego`, jamais `main`.

## 7. Poids

Archive : 14,3 Mo de modèles et d'images. Patio : 27 Mo, chargé à tous les niveaux. Bibliothèques : environ 4 Mo. Triangles par niveau (d'après le manifeste) : niveau 1 ≈ 190 000 au plus (atelier de la partie B : pinceau, pot et plateau de pigments), accueil : une image fixe (assets/interfaz/portada.jpg, 2048 × 910, 390 Ko, rendue par herramientas/portada.cjs avec les vrais modèles et le patio, sans Rivera, puis étalonnée par herramientas/portada.py : contraste, saturation, ombres froides et lumières chaudes, sans flou ni halo ; elle garde la hauteur de la zone et reste centrée, le titre, la mission et « Jugar » se placent sur son axe), aucune 3D, niveau 2 ≈ 190 000, niveau 3 ≈ 116 000 au plus (partie B : trois bancs et trois pots), niveau 4 ≈ 238 000 dont 80 000 pour les huit visiteurs animés (le plus lourd ; fluidité à mesurer sur la tablette), plus le patio. Mesures réelles à chaque étape.
