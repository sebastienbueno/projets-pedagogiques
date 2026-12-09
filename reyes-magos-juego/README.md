# El viaje de los Reyes Magos — jeu 3D (5e, séance 4)

Jeu d'espagnol en quatre niveaux, jouable dans un navigateur, clavier et tactile. Cahier des charges : `assets/PROMPT_JEU_REYES_MAGOS.md`.

- **État** : écran titre, choix du héros, niveau 1 (« Los tres Reyes ») et niveau 2 (« El camino de la estrella » : chevauchée, trois épreuves — arches, anneaux, caravane) ; niveaux 3 et 4 à venir.
- **Lancer** : servir le dépôt en HTTP et ouvrir `reyes-magos-juego/index.html`. Rien n'est chargé depuis Internet (Three.js et la police sont dans `vendor/`).
- **Textes** : tous dans `js/textos.js`, repris mot pour mot du cahier des charges ; les traductions du vocabulaire hors séquence y sont aussi (`glosa…`).
- **Essais automatiques** (Playwright) : `node outils/prueba-nivel1.mjs <préfixe des captures> [melchor|gaspar|baltasar]` et `node outils/prueba-nivel2.mjs <préfixe> [roi]` jouent chaque niveau de bout en bout.
- **Contrôle d'un modèle** : `outils/visor.html?m=../assets/objetos/jaima.glb` (quatre vues, axes x rouge, y vert, z bleu).

Ajouts par rapport au ZIP : `assets/cielos/cielo_desierto_noche_3072x1536.jpg` et `assets/cielos/arena.jpg` (ciel Skybox fourni ensuite et sable qui en est extrait), `assets/objetos/casa.glb` (maison Meshy pour la rue du niveau 4, textures réduites à 1024 px en WebP). La texture de `assets/personajes/gaspar.glb` a été réparée (peau du visage).
