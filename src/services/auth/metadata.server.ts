import {
  oauthProviderAuthServerMetadata,
  oauthProviderOpenIdConfigMetadata,
} from "@better-auth/oauth-provider";
import { Effect, Layer } from "effect";
import { HttpRouter, HttpServerRequest, HttpServerResponse } from "effect/http";
import { BetterAuthRequest } from "./better-auth-request";

const metadata = (
  make: (
    auth: BetterAuthRequest["Service"]["auth"],
    options: { headers: HeadersInit },
  ) => (request: Request) => Promise<Response>,
) =>
  Effect.gen(function* () {
    const request = yield* HttpServerRequest.HttpServerRequest;
    const { auth } = yield* BetterAuthRequest.pipe(
      Effect.provide(BetterAuthRequest.make(request)),
    );
    const handler = make(auth, {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET",
      },
    });
    const web = yield* HttpServerRequest.toWeb(request);
    return HttpServerResponse.fromWeb(
      yield* Effect.promise(() => handler(web)),
    );
  });

const authorizationServer = metadata(oauthProviderAuthServerMetadata);
export const metadataRoutes = Layer.mergeAll(
  HttpRouter.add(
    "GET",
    "/.well-known/openid-configuration",
    metadata(oauthProviderOpenIdConfigMetadata),
  ),
  HttpRouter.add(
    "GET",
    "/.well-known/oauth-authorization-server",
    authorizationServer,
  ),
  HttpRouter.add(
    "GET",
    "/.well-known/oauth-authorization-server/api/auth",
    authorizationServer,
  ),
);
