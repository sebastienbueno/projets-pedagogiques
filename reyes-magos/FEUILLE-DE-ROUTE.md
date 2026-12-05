# Los Reyes Magos — feuille de route des scènes animées

Cinq scènes de 8 à 12 s (MP4, voix espagnole, sous-titres synchronisés).
Dossier de travail : `reyes-magos/escenas/`.

## Style commun (à coller à la fin de chaque texte Meshy)

stylized 3D animated film look, soft rounded shapes, hand-painted textures, warm and friendly, deep night blue, gold and garnet red palette, no text, no logo

## Meshy — personnages (générer, alléger à 100K, « Rig », télécharger le GLB ; aucune animation à choisir)

- [x] **Melchor** — validé (lance transformée en bâton royal, sans rig)
- [x] **Gaspar** — validé
- [x] **Baltasar** — validé
- [x] **Niño** (`nino.glb`) — reçu, rig vérifié — Spanish boy about 8 years old, winter coat and scarf, happy face, full body, A-pose, arms away from the body, empty open hands
- [x] **Niña** (`nina.glb`) — reçue, rig vérifié — Spanish girl about 8 years old, winter coat and woolly hat, happy face, full body, A-pose, arms away from the body, empty open hands

## Meshy — objets (générer, télécharger le GLB ; ni rig ni allègement obligatoire)

- [x] **Chameau** (`camello.glb`) — reçu — Dromedary camel standing, ornate garnet and gold saddle blanket with tassels, full body, side stance — *scène pilote*
- [x] **Carroza** (`carroza.glb`) — reçue — Three Kings parade float, ornate wheeled platform with a golden throne, star decorations and light bulbs, garnet drapes, empty, no characters
- [x] **Buzón real** (`buzon-real.glb`) — reçu — Ornate royal mailbox on a stand, garnet red with gold trim, a crown on top, a letter slot, no text
- [x] **Bureau** (`escritorio.glb`) — reçu — Child's wooden desk with a chair and a small desk lamp, empty desktop

## Skybox AI — décors (export équirectangulaire JPG, résolution maximale)

- [x] **Nuit sur les toits** (`noche-tejados.jpg`) — reçu (style « M3 Digital Painting », 4096 × 2048) — Starry winter night over the rooftops of a small Spanish town, one very bright star in the sky, deep blue night, warm lit windows, stylized animated film look, no people, no text — *scène pilote*
- [x] **Chambre d'enfant** (`habitacion.jpg`) — reçue (4096 × 2048) — Cozy child's bedroom at night in Spain, large window with a starry sky, warm lamp light, string lights, blue and white tile pattern detail on the wall, stylized animated film look, no people, no text — *scène pilote*
- [x] **Rue de la cabalgata** (`calle-cabalgata.jpg`) — reçue (4096 × 2048) — Spanish old town street at night decorated with golden Christmas string lights and lanterns, balconies, wide empty cobblestone street, stylized animated film look, no people, no vehicles, no text

## Voix

- [ ] Choix de la voix par le professeur : synthèse A (femme) ou B (homme), échantillons dans `escenas/pruebas/voces/`, **ou** son propre enregistrement (`frase-1` à `frase-5` dans `escenas/audio/`)
- [x] Phrase 1 fournie (voix de synthèse A, `escenas/outils/voz.py`) — *scène pilote*
- [x] Phrases 2 à 5 (voix de synthèse A, mots horodatés dans `escenas/datos/`)

## Production (Claude)

- [x] Moteur de gestes (attente, salut, lancer) et outil de rendu MP4
- [x] Vidéo de test des trois Rois
- [x] Réglages : lumière de contour et salut moins ample pour Baltasar, lancer moins haut
- [x] Scène pilote (phrase 1), version muette à minutage estimé : six images + MP4
- [x] Scène pilote validée par le professeur, puis voix et calage réel des mots
- [x] Scènes 2 à 5, version muette à minutage estimé (voix et calage réel des mots restent à faire)
- [x] Contrôles (piste audio, durées, débordements sur images fixes) et images fixes de fin — reste à juger à l'écoute : la voix et le calage des mots

## Les cinq phrases

1. El 6 de enero es el día en que los Reyes Magos traen regalos a los niños y niñas que se han portado bien*.
2. Los más pequeños escriben sus cartas a los Reyes Magos para pedirles regalos.
3. La cabalgata de Reyes se celebra en todas las ciudades españolas la tarde del 5 de enero.
4. Los tres Reyes Magos desfilan en carrozas por las calles lanzando caramelos a todos los niños.
5. El día 6 de enero es festivo en toda España.
