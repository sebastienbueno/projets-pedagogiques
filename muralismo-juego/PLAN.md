# « Los muros hablan » — plan de l'étape 1 (à valider)

Rien n'est codé à ce stade. Cette branche contient seulement le `.gitignore`, les ressources de l'archive (sans les deux images de Rivera) et ce plan.

## 1. Ce que je retiens de la direction artistique

1. Tout est posé sur un mur d'enduit de chaux et cerné d'un trait brun-noir épais ; les couleurs sont cinq pigments en aplat, les ombres sont des aplats décalés, sans aucun flou.
2. La hiérarchie est toujours la même : ruban rouge manuscrit, titre en capitales Slab avec un mot rouge et un coup de pinceau ocre, cartel crème à angles droits pour ce qui se lit (Atkinson gras).
3. Le soubassement terre de Sienne à greca porte l'interface permanente (niches de score, boutons ronds crème), et les personnages 3D sont posés dessus comme des figurines devant le mur.

## 2. Droits (section 3 du cahier des charges)

- `muralismo-juego/.gitignore` ignore `assets/obras_rivera_solo_clase/`. Il a été créé et indexé **avant** la copie des ressources.
- `git status` : aucune ligne ne contient « rivera » ; `git check-ignore` confirme que les deux fichiers sont ignorés.
- Les neuf captures de référence ne montrent aucune œuvre de Rivera (la seule fresque visible est « La trinchera », d'Orozco).

## 3. Architecture

Modules ES, sans build. Three.js r187, GLTFLoader et SkeletonUtils copiés depuis `socle-3d/vendor/three/` du dépôt (aucun téléchargement).

```
muralismo-juego/
  index.html              une page, un <canvas>, les calques d'interface
  .gitignore
  assets/                 l'archive décompressée, inchangée
  vendor/three/           three.module.min.js, GLTFLoader.js, SkeletonUtils.js
  css/juego.css           importe da_kit.css tel quel + mise en page (tailles en unités d'écran)
  js/
    main.js               démarrage, machine à états (titre, héros, carton, niveau, final, crédits)
    datos.js              tous les textes de la section 8, mot pour mot, et rien d'autre
    cargador.js           chargement avec barre, manifeste, échelle, recentrage au sol, orientation
    escena.js             rendu, lumière jour / fin de journée, brume chaux, ciel, décor provisoire
    camara.js             suivi en translation, rotation limitée à 55°
    controles.js          clavier + joystick + bouton Acción, actifs en même temps
    personaje.js          héros, maîtresse, visiteurs : clips, fondus de 0,25 s, ombre ronde
    objetos.js            pots, bols, banc, cartels, échafaudage et ses deux plateaux, anneau ocre
    mural.js              fresque sur un plan à 2 cm du mur, repli « mur nu + titre + auteur », plaques
    interfaz.js           cartel de consigne, étiquettes face caméra, soubassement, niches, gouttes, liston
    mecanicas.js          les quatre mécaniques communes : porter à une cible, choisir un pot, aller à un lieu, courir à un mur
    niveles/nivel1.js … nivel4.js
    progreso.js           localStorage dans un try/catch
    profe.js              chargé seulement avec #profe
    sonido.js             son court de réussite, synthétisé (aucun fichier)
  pruebas/
    prueba.mjs            navigateur sans interface : avec et sans Rivera, console sans erreur, niveau joué de bout en bout
    capturas/             captures sans Rivera, comparées aux références
```

Choix techniques à noter :

- **Enduit** : `yeso.svg` repose sur des filtres de bruit, coûteux à recalculer sur tablette. Il est dessiné une seule fois dans un canvas au chargement, puis réutilisé comme image pour l'interface, le mur 3D et les plaques. Le fichier n'est pas modifié.
- **Étiquettes et cartels dans la scène** : éléments HTML positionnés par projection, donc toujours face à la caméra et dans les vraies polices du kit.
- **Plaques** : plans découpés dans la même image d'enduit que le mur, bords irréguliers ; fissure puis chute en poussière en 0,8 s (petits éclats en aplat couleur chaux).
- **Test automatique** : le jeu expose un état lisible (position du héros, cibles, item en cours) pour que le script joue réellement les niveaux au clavier.

## 4. Incohérences et points à trancher

1. **Les deux archives jointes sont identiques** (même empreinte). Une seule est utilisée.
2. **Hors connexion depuis une clé USB** : Chrome refuse les modules ES et le chargement des modèles quand la page est ouverte par double-clic (`file://`). Il faut soit un petit serveur local, soit une version « clé USB » empaquetée. À trancher selon la façon dont les tablettes ouvriront le jeu.
3. **Fusionner une pull request dans `main` publie le dossier sur GitHub Pages**, même sans lien depuis l'accueil. Pour respecter « pas de publication avant le 1er janvier 2028 », les pull requests doivent rester ouvertes, ou viser une branche longue `muralismo-juego` qui ne sera fusionnée qu'en 2028.
4. **Niveau 3** : les huit cartes de la partie A font tomber les huit plaques (quatre par mur). Il n'en reste aucune pour les quatre verbes de la partie B, alors qu'une réussite doit faire tomber une plaque.
5. **Niveau 2 partie B et niveau 4** : pas de plaque non plus (fresque déjà découverte). Et la niche du soubassement doit afficher « le nombre de plaques tombées » : au niveau 2 il y a 4 plaques pour 7 items, au niveau 4 aucune.
6. **Deux bols au lieu de trois** : « El mural cuenta ____ » n'a qu'une autre étiquette (« la guerra »), aux niveaux 2 et 4. Je n'invente pas de troisième mot : ces deux items auront deux bols.
7. **Échafaudage du niveau 2** : placé au centre contre le mur, il se trouve devant la zone des élèves et sur le tiers central où le héros doit aller.
8. **Visiteurs** : un `InstancedMesh` ne peut pas jouer d'animation de squelette. Les huit visiteurs seront huit copies partageant géométrie et texture. Les pots, eux, sont bien instanciés.
9. **Ceintures teintées** : la couleur de la ceinture est dans la texture du modèle. Je la reteinte à l'écran en repérant les pixels rouges ; le résultat sera à vérifier ensemble.
10. **Textes manquants** : rien n'est prévu pour l'écran de chargement (une barre seule, sans mot) ni pour le choix du héros (aucun texte, on touche un personnage). « Saltar » n'est pas dans la liste des textes autorisés mais figure dans la section 9 : je le garde pour le mode professeur seulement.
11. **Marche ou course** : `Walking` aux niveaux 1, 2 et 4, `Running` au niveau 3 (consigne « CORRO »).
12. **Polices** : la licence OFL demande que son texte accompagne les fichiers. Il n'est pas dans l'archive ; je l'ajoute dans `fuentes/`.
13. **Référence `quiz_3`** : la barre du chronomètre y est en dégradé. Le jeu n'a ni chronomètre ni dégradé : je suis la règle du jeu.
14. **Décor World Labs (étape 6)** : un fichier `.spz` demande une bibliothèque de lecture supplémentaire, à copier en local le moment venu.

## 5. Poids

Archive : 14,3 Mo. Triangles par niveau (estimation d'après le manifeste) : niveau 1 ≈ 70 000, niveau 2 ≈ 190 000 (échafaudage et pinceau à 56 000 chacun), niveau 3 ≈ 80 000, niveau 4 ≈ 160 000 dont 80 000 animés. Mesures réelles à chaque étape.
