# Mes drosophiles

Petite app web pour gérer la rotation des pots de drosophiles qui nourrissent mes dendrobates.

Elle dit quoi faire chaque jour, dans l'ordre :

- quel pot lancer, et avec quel pot source ;
- avec quel pot nourrir ;
- quel pot vider et laver ;
- quels pots à pupes surveiller.

Chaque action peut être datée (aujourd'hui, hier, avant-hier ou une autre date).

## Utilisation

Ouvrir https://hugodcf.github.io/duo/drosophiles/ dans Safari, puis Partager → « Sur l'écran d'accueil ». L'app fonctionne ensuite hors ligne.

Les données restent sur le téléphone (stockage du navigateur). Réglages → « Copier ma sauvegarde » pour les garder ou les passer sur un autre appareil.

## Délais utilisés (24 à 26 °C)

| Espèce | Premières mouches | Fin de production | Surveillance des pupes |
|---|---|---|---|
| Melanogaster | J+12 | J+35 | 7 jours |
| Hydei | J+24 | J+50 | 10 jours |

## Fichiers

- `index.html` : toute l'app (HTML, CSS et JavaScript)
- `manifest.webmanifest`, `icon-*.png` : installation sur l'écran d'accueil
- `sw.js` : fonctionnement hors ligne
