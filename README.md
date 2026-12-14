# Art & Code Studios

Portfolio photographique de Johann Cédric à Ouagadougou. Le site présente une sélection de photos, une galerie par événement et les coordonnées du studio.

## Organisation du projet

| Emplacement | Rôle |
| --- | --- |
| `docs/index.html` | Accueil, sélection, prestations et contact |
| `docs/galerie.html` | Événements classés par nom, chacun avec son aperçu en mosaïque (jusqu’à trois photos). Le titre ouvre l’album complet et un clic sur une photo ouvre la visionneuse de cet album. |
| `docs/assets/galerie/` | Vignettes et grands formats WebP |
| `docs/assets/js/catalogue.js` | Titres, noms d’albums, descriptions et chemins vers les images |
| `docs/assets/css/` | Styles de l’accueil et de la galerie |
| `docs/assets/js/` | Navigation, galerie, préchargement et formulaires |
| `docs/assets/img/`, `brand/`, `fonts/` | Photo de présentation, favicon et police |
| `scripts/` | Import des albums et export WebP |
| `serveur.mjs` | Serveur Node.js et API des avis et du contact |
| `originaux/` | Originaux et archives du dossier de travail local, ignorés par Git |
| `.donnees/` | Base SQLite locale et messages reçus, ignorés par Git |

## Parcourir la galerie sur mobile

Ouvrir une photo puis glisser sur l’image. Les flèches du clavier suivent les mêmes directions.

| Glissement du doigt | Résultat |
| --- | --- |
| Vers la gauche ou la droite | Photo suivante ou précédente du même album |
| Vers le haut ou le bas | Album suivant ou précédent dans l’ordre de la galerie |

Les deux parcours sont circulaires. La visionneuse mémorise la dernière photo vue dans chaque album jusqu’à sa fermeture. La mosaïque reste accessible à sa position initiale en refermant la photo.

L’accueil charge en arrière-plan les couvertures des albums lorsque la connexion le permet. L’import ajoute au catalogue un petit aperçu WebP de chaque photo, disponible dès que le catalogue est chargé. La visionneuse prépare les images voisines et les aperçus des deux albums adjacents. Le grand format remplace l’aperçu dès qu’il est décodé. Sa netteté dépend donc du débit et du cache. En mode économie de données, la visionneuse demande uniquement le grand format de la photo ouverte.

## Publier sur GitHub Pages

1. Extraire le ZIP et ajouter le **contenu** du dossier `Portfolio-GitHub-Pages` à la racine d’un nouveau dépôt GitHub public, par exemple `portfolio-photographe`. Vérifier que `docs/index.html` est accessible dans le dépôt. Le fichier caché `docs/.nojekyll` indique à Pages de publier directement les fichiers statiques.
2. Dans **Settings → Pages**, choisir **Deploy from a branch**, puis la branche **main** et le dossier **/docs**. Enregistrer.
3. Ouvrir le lien affiché dans **Settings → Pages** dès la fin du déploiement. Vérifier le bouton **Voir toute la galerie**, un filtre d’album, la visionneuse et le lien e-mail.
4. Pour une mise à jour, publier les fichiers modifiés sur la même branche. Pour un nouvel album, envoyer le catalogue et ses nouveaux WebP dans le même commit.

Sur GitHub Pages, les visiteurs contactent le studio depuis les liens e-mail et téléphone. Le formulaire et les avis apparaissent lorsque le site se connecte à l’API du serveur Node. Si tu réutilises un ancien dépôt, vérifie son historique avant de le rendre public. Le ZIP est préparé pour repartir avec un dépôt neuf et contient uniquement les fichiers à importer.

[Configuration officielle de GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## Prévisualiser et utiliser les formulaires

Ouvrir `docs/index.html` dans un navigateur pour visualiser l’édition statique. Pour utiliser les formulaires, installer Node.js 24 LTS ou ultérieur et lancer depuis la racine du projet :

```powershell
node serveur.mjs
```

Ouvrir `http://127.0.0.1:4187`. Les avis sont publics dans ce mode. Les messages de contact sont enregistrés dans SQLite. Pour les consulter sur la machine qui héberge le serveur :

```powershell
node serveur.mjs --messages
```

Le contact est consultable avec cette commande. Une notification par e-mail nécessite un service d’envoi supplémentaire. Pour déployer le mode complet, utiliser un hébergement Node en HTTPS et configurer `HOST=0.0.0.0`, le `PORT` fourni et `PORTFOLIO_DATA_DIR` vers un volume persistant. Sauvegarder la base SQLite de ce volume.

## Ajouter un reportage

Installer Python 3 et Pillow (`py -m pip install Pillow` sous Windows) puis regrouper les fichiers JPEG, PNG ou WebP de l’événement dans un dossier. Les originaux peuvent être rangés dans `originaux/photos/`. Depuis la racine :

```powershell
node scripts/importer-album.mjs "D:/Photos/Festival" "Festival de décembre"
```

Si Python est installé ailleurs, définir `PORTFOLIO_PYTHON` avec le chemin de son exécutable. L’import applique le profil couleur de l’original et produit des WebP en sRGB, jusqu’à 800 px pour la vignette et 2 048 px pour la visionneuse. Un second import dans le même album ignore les fichiers déjà inscrits au catalogue. Relire ensuite les titres et descriptions dans `docs/assets/js/catalogue.js`. Une photo peut être retirée de la galerie en supprimant son entrée du catalogue. L’accueil utilise sa propre sélection dans `docs/index.html`.

Les images du portfolio, les ressources de marque et les données de contact sont celles du projet d’origine. Vérifier les autorisations de publication des photos avant de mettre en ligne de nouveaux reportages.

La palette commune de l’accueil et de la galerie se trouve dans `docs/assets/css/palette.css`. Le bleu marine du logo (#092F5E) structure les fonds. Le rouge orangé (#ED3106) marque la sélection active, avec des variantes plus sombres pour les boutons et plus claires pour le texte sur fond bleu.
