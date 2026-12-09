# El viaje de los Reyes Magos — jeu 3D (5e, séance 4)

Jeu d'espagnol en quatre niveaux, jouable dans un navigateur, clavier et tactile. Cahier des charges : `assets/PROMPT_JEU_REYES_MAGOS.md`.

- **État** : écran titre, choix du héros, niveau 1 (« Los tres Reyes »), niveau 2 (« El camino de la estrella » : chevauchée, trois épreuves — arches, anneaux, caravane) et niveau 3 (« Belén » : décor en Gaussian splat, placer les Rois, porter les cadeaux, phrase finale) ; niveau 4 à venir.
- **Lancer** : servir le dépôt en HTTP et ouvrir `reyes-magos-juego/index.html`. Rien n'est chargé depuis Internet (Three.js, Spark et la police sont dans `vendor/`).
- **Textes** : tous dans `js/textos.js`, repris mot pour mot du cahier des charges ; les traductions du vocabulaire hors séquence y sont aussi (`glosa…`).
- **Essais automatiques** (Playwright) : `node outils/prueba-nivel1.mjs <préfixe des captures> [melchor|gaspar|baltasar]` puis `prueba-nivel2.mjs` et `prueba-nivel3.mjs` (mêmes arguments) jouent chaque niveau de bout en bout.
- **Niveau 3** : le splat `assets/belen/belen_ligero_870k.spz` est affiché avec Spark 2.4.0 (`vendor/spark/`, qui a besoin de `vendor/three/addons/postprocessing/Pass.js`). Au chargement, `js/nivel3.js` éteint les taches qui flottent dans la cour et devant elle ; la caméra ne tourne pas. Ce niveau est dessiné à 1,25 pixel par pixel d'écran au plus, et moins encore s'il passe sous 25 images par seconde. `outils/belen.html` montre le splat seul depuis la caméra de référence (paramètres `pos`, `mira`, `rot`, `pre`, `corte`, `plano=1`).
- **Contrôle d'un modèle** : `outils/visor.html?m=../assets/objetos/jaima.glb` (quatre vues, axes x rouge, y vert, z bleu).

Ajouts par rapport au ZIP : `assets/cielos/cielo_desierto_noche_3072x1536.jpg` et `assets/cielos/arena.jpg` (ciel Skybox fourni ensuite et sable qui en est extrait), `assets/objetos/casa.glb` (maison Meshy pour la rue du niveau 4, textures réduites à 1024 px en WebP). La texture de `assets/personajes/gaspar.glb` a été réparée (peau du visage).
