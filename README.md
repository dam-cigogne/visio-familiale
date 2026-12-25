# VISIO Familiale

Appels vidéo privés pour la famille. Un lien personnel par personne, sans compte. Rien n'est enregistré : image et son passent directement entre les appareils (WebRTC), le serveur les met seulement en relation.

- `src/worker.js` : Cloudflare Worker + Durable Object (personnes, appareils acceptés, écrans, appel)
- `public/app.js` : téléphone ; `public/ecran.js` : rétroprojecteur (`/ecran`) ; `public/visio.js` : liaisons vidéo, qualité, mesures
- `android/` : appli du rétroprojecteur, fabriquée par GitHub Actions, téléchargée par `/apk`
- `public/version.js` : numéro de version et historique

## Mise en ligne
Cloudflare > Workers > Créer > Importer un dépôt > `visio-familiale`. Garder le nom `visio-familiale` (l'APK pointe vers `visio-familiale.dam-cigogne.workers.dev`).

## Relais pour les réseaux qui bloquent (facultatif)
1. Cloudflare > Realtime > TURN : créer une clé « visio-familiale ».
2. Worker visio-familiale > Paramètres > Variables et secrets : ajouter deux **secrets**, `TURN_KEY_ID` (identifiant de la clé) et `TURN_KEY_API_TOKEN` (jeton).
3. Dans l'appli, Réglages > Essai doit afficher « installé ». Ne jamais mettre ces valeurs dans le dépôt.

## Lien maître
Le code ne contient que son empreinte. En cas de perte ou de fuite, remplacer `EMPREINTE_MAITRE` par l'empreinte SHA-256 d'une nouvelle clé.
