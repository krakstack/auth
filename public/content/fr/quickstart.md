---
slug: quickstart
path: /docs/quickstart
title: Démarrage rapide d'une application
description: Connectez une application Effect UI à une instance Krakstack Auth existante avec le proxy de même origine recommandé.
icon: lucide:terminal
order: 2
locale: fr
section: start
type: tutorial
---

# Démarrage rapide d'une application

Ce tutoriel vérifie la frontière entre l'application et le service auth avant d'ajouter les pages de connexion ou les API protégées. Il suppose qu'une instance Krakstack Auth est déjà accessible par HTTPS.

## Prérequis

- Une origine Krakstack Auth comme `https://auth.example.com`
- Une application Effect UI
- Bun et un stockage sûr pour les variables serveur
- Un ID de projet facultatif pour une marque ou des méthodes de connexion propres au projet

Le conteneur publié actuel est construit pour l'instance officielle et contient une configuration `VITE_*` définie à la compilation. Consultez la [configuration](/docs/configuration) avant de l'utiliser pour une autre origine.

## Installer le paquet serveur

```bash
bun add @krak-stack/auth effect
```

Ce démarrage utilise uniquement l'export serveur du proxy. La distribution des composants Effect UI possède des exigences supplémentaires décrites dans [Composants Effect UI et CSS](/docs/components).

## Configurer le service amont

```env
KRAKSTACK_AUTH_URL=https://auth.example.com
```

`KRAKSTACK_AUTH_URL` reste côté serveur. Ne créez pas de copie `VITE_*` pour le flux par proxy.

## Ajouter le proxy auth

Transmettez toutes les méthodes sous `/api/auth/*` depuis le gestionnaire de requêtes du serveur :

```ts
import { proxyAuthRequest } from "@krak-stack/auth/server";

const authUrl = process.env.KRAKSTACK_AUTH_URL;
if (!authUrl) throw new Error("KRAKSTACK_AUTH_URL is required");

export function handle(request: Request) {
  if (new URL(request.url).pathname.startsWith("/api/auth/")) {
    return proxyAuthRequest(request, authUrl);
  }
  return new Response(null, { status: 404 });
}
```

La cible provient uniquement de la configuration serveur de confiance. Ne transformez jamais cette route en proxy ouvert contrôlé par l'appelant.

Les applications qui utilisent déjà un routeur HTTP Effect peuvent composer le proxy avec leur couche HttpApi existante. Consultez [Composer avec une API Effect](/docs/proxy#composer-avec-une-api-effect).

## Vérifier la frontière

Démarrez l'application et ouvrez :

```text
https://app.example.com/api/auth/ok
```

Une réponse positive confirme que l'application atteint l'API auth par sa propre origine. Ce point vérifie la disponibilité du processus; il ne valide pas PostgreSQL, le courriel, le stockage ou les autres dépendances.

Continuez avec le [guide complet du proxy](/docs/proxy), puis ajoutez les [pages d'authentification](/docs/auth-pages).
