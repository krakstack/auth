---
slug: configuration
path: /docs/configuration
title: Référence de configuration
description: Distinguez les valeurs publiques de compilation, les secrets d'exécution requis et la configuration propre aux fonctionnalités.
icon: lucide:settings
order: 50
locale: fr
section: operations
type: reference
---

# Référence de configuration

Krakstack Auth mélange actuellement des valeurs Vite définies à la compilation et la configuration serveur d'exécution. Une valeur `VITE_*` modifiée après la construction du client ne met pas à jour le code navigateur.

## Valeurs publiques de compilation

| Variable                              | Usage                                                |
| ------------------------------------- | ---------------------------------------------------- |
| `VITE_SITE_URL`                       | Origine publique intégrée aux ressources navigateur  |

Le workflow officiel fournit les valeurs de l'instance officielle. L'image publiée n'est donc pas actuellement démontrée comme artefact générique configurable uniquement à l'exécution. Construisez une image propre au déploiement jusqu'à la disponibilité d'une configuration publique dynamique.

## Valeurs principales d'exécution

Lors d’une mise à niveau, conservez la valeur précédente de `VITE_KRAKSTACK_AUTH_ORGANIZATION_ID` pour la migration 10. Celle-ci enregistre dans la base la partition existante des journaux d’audit et d’activité. Les nouvelles installations peuvent omettre cette variable.

| Variable                       | Exigence                                                                  |
| ------------------------------ | ------------------------------------------------------------------------- |
| `DATABASE_URL`                 | Connexion PostgreSQL requise                                              |
| `APP_SECRET`                  | Secret auth stable et aléatoire requis                                    |
| `VITE_SITE_URL`               | Origine HTTPS publique stable; localhost sert uniquement au développement |
| `PORT`                         | Port du serveur, `3000` par défaut                                        |

## Stockage

L’API utilise `@distilled.cloud/s3` pour stocker les logos. Configurez `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` et `S3_BUCKET`. `S3_REGION`, `S3_ENDPOINT` et `S3_SESSION_TOKEN` sont facultatifs.

## Courriel et connexion sociale

En production, les flux courriel utilisent SES. Configurez `SES_REGION`, `SES_ACCESS_KEY_ID` et `SES_SECRET_ACCESS_KEY`. Définissez `AUTH_EMAIL_FROM` ou `NOTIFICATION_EMAIL_FROM`; `AUTH_EMAIL_NAME` change le nom affiché.

Définissez `GOOGLE_CLIENT_ID` et `GOOGLE_CLIENT_SECRET` ensemble. Une option de projet ne peut pas activer un fournisseur non configuré.

## Domaines gérés

Utilisez `AUTH_CLOUDFLARE_ZONE_ID` ou `CLOUDFLARE_ZONE_ID` avec `CLOUDFLARE_API_TOKEN` ou la paire clé API/courriel. `AUTH_DOMAIN_CNAME_TARGET` remplace la cible CNAME générée.

## Télémétrie

Définissez `OTEL_SERVICE_NAME` et `OTEL_EXPORTER_OTLP_ENDPOINT` pour OTLP. `OTEL_TRACES_EXPORTER` peut inclure `console` pendant un diagnostic. N'envoyez jamais identifiants, témoins, jetons, codes courriel ou clés API brutes dans la télémétrie.
