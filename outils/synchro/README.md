# Synchro DuO

`sync.js` + le SDK Firebase sont réunis en un seul fichier `duo-sync.js` à la racine du site
(chargé par `index.html`, la coquille de l'app).

Reconstruire après une modification :

```
npm i firebase esbuild
npx esbuild outils/synchro/sync.js --bundle --minify --format=iife --target=es2020,safari15 --outfile=duo-sync.js
```

- `duo-config.js` : clés publiques du projet Firebase (elles ne sont pas secrètes : l'accès est protégé par les règles).
- `firestore.rules` : règles à coller dans la console Firebase (Firestore → Règles).
- `duo-duel.js` : règles du duel (sans réseau), partagées par la coquille et l'Accueil.
