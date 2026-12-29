# Changelog

Toutes les évolutions notables de `sport-hub-front` sont listées ici.
Format inspiré de [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/) ; versions au sens [SemVer](https://semver.org/lang/fr/).

## [1.0.3]

### Corrigé

- Déploiement : la vérification de santé du front passe par la passerelle sur `/sporthub/`, et le chemin par défaut du build est `/sporthub/`.
- CI : la release GitHub et son tag sont créés aussi pour les merges de release nommés `release: x.y.z`.

## [1.0.2]

### Ajouté

- Chemin de l'app configurable au build (`APP_BASE_PATH`, par exemple `/sporthub/`) pour servir le dashboard derrière une passerelle sur bonsai. L'URL de l'API se déduit de ce chemin.

### Corrigé

- Tests e2e alignés sur le comportement réel : mini-calendrier, import JSON, commentaire d'activité (204 sans corps quand il n'existe pas).

## [1.0.0]

Première mise en production du dashboard sur bonsai, derrière Tailscale.

### Ajouté

- Alimentation : menu Nutrition, base d'aliments consultable et modifiable, recettes (liste, consultation, création), calendrier alimentaire avec liste de courses, import JSON d'aliments et de recettes.
- Séances : heure de début obligatoire, carte des séances programmées, glucides et hydratation dans la création, la modification et l'import (format `plan-seances` v2).
- Tableau de bord : la répartition par sport lit la famille fournie par l'API, renforcement compris ; export JSON de la semaine affichée, avec navigation par semaine.
- Déploiement : image Docker du front servie par nginx, qui relaie `/api` vers l'API ; déploiement automatique à la mise en production.

### Modifié

- Dépendances mises à jour (Dependabot, jsdom 31, Angular, actions GitHub).

### Socle

- Socle Angular (zoneless, standalone, signals), ng-zorro-antd, thème clair et sombre à partir de tokens de design.
- Navigation par sidebar, interprétation uniforme des erreurs Problem Details.
- Composant graphique Chart.js partagé, husky et lint-staged pour formater avant chaque commit.

### Tableau de bord

- Cinq indicateurs clés avec mini-courbes, sélecteur de période 7 jours, 30 jours, 3 mois, 1 an.
- Volume d'entraînement, répartition par sport en donut (par famille de sport), zones d'entraînement.
- Carte Performances, courbes de FC colorées par zone, détails par séance avec FC et détail d'activité au clic.
- Compte à rebours jusqu'au prochain événement, dernières séances, mini-calendrier de la semaine.
- Calendrier d'entraînement mensuel, modale de détail d'activité avec commentaire.
- États de chargement, vide et erreur par carte, responsive et accessibilité, mouvement réduit.

### Calendrier et séances

- Calendrier semaine des créneaux libres et occupés, création au clic ou par glisser, quart d'heure par quart d'heure.
- Déplacement de créneaux et de séances par glisser-déposer, déplacement ou annulation d'une seule occurrence.
- Séances planifiées : fiche détaillée, édition des modules, durée modifiable depuis la vignette, séances réalisées protégées.
- Coche sur les séances réalisées, pauses affichées en bandeau.
- Génération du planning de la semaine, du mois ou jusqu'à un événement.
- Import de séances depuis un fichier JSON (glisser-déposer), création et modification pré-remplies depuis le JSON, export d'une séance avec son activité réalisée.
- Discipline d'une séance choisie par famille de sport (course, vélo, natation).

### Objectifs et réglages

- Écran de gestion des objectifs et événements.
- Cible hebdomadaire dans les paramètres personnels.

### Limites connues

- Les fonctionnalités d'intelligence artificielle du front (conseil du tableau de bord, bilan hebdomadaire) sont désactivées dans cette version, sans aucune requête vers l'API.
