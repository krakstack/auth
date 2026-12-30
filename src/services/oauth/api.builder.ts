import { Cause, Effect, Option, Schema } from "effect";
import { HttpApiBuilder, HttpApiError } from "effect/http-api";

import { KrakstackAuthApi } from "@/api";
import { BetterAuthRequest } from "@/services/auth/better-auth-request";
import { uploadImageFromMultipart } from "@/services/s3/upload";

import { OAuthClients } from ".";

const FailureWithCause = Schema.Struct({ cause: Schema.Unknown });

const internalServerError = (cause: unknown) => {
  const nestedCause = Option.map(
    Schema.decodeUnknownOption(FailureWithCause)(cause),
    (failure) => failure.cause,
  );
  Effect.runSync(
    Effect.logError(
      "Failed to handle OAuth client request:",
      Cause.isCause(cause)
        ? Cause.pretty(cause)
        : Option.isSome(nestedCause) && Cause.isCause(nestedCause.value)
          ? Cause.pretty(nestedCause.value)
          : cause,
    ),
  );
  return new HttpApiError.InternalServerError({});
};

export const publicOAuthClientsHandler = HttpApiBuilder.group(
  KrakstackAuthApi,
  "publicOAuthClients",
  (handlers) =>
    handlers.handle("getOAuthClientConfig", ({ params }) =>
      Effect.gen(function* () {
        const clients = yield* OAuthClients;
        const config = yield* clients
          .getPublicConfig({ clientId: params.clientId })
          .pipe(Effect.mapError(internalServerError));

        if (!config) return yield* new HttpApiError.NotFound({});
        return config;
      }),
    ),
);

export const adminOAuthClientsHandler = HttpApiBuilder.group(
  KrakstackAuthApi,
  "oauthClients",
  (handlers) =>
    handlers
      .handle("listOAuthClients", ({ request }) =>
        Effect.gen(function* () {
          const clients = yield* OAuthClients;
          return yield* clients
            .list()
            .pipe(
              Effect.provide(BetterAuthRequest.make(request)),
              Effect.mapError(internalServerError),
            );
        }),
      )
      .handle("createOAuthClient", ({ payload, request }) =>
        Effect.gen(function* () {
          const clients = yield* OAuthClients;
          return yield* clients
            .create({ payload })
            .pipe(
              Effect.provide(BetterAuthRequest.make(request)),
              Effect.mapError(internalServerError),
            );
        }),
      )
      .handle("updateOAuthClient", ({ params, payload, request }) =>
        Effect.gen(function* () {
          const clients = yield* OAuthClients;
          const client = yield* clients
            .update({
              clientId: params.clientId,
              payload,
            })
            .pipe(
              Effect.provide(BetterAuthRequest.make(request)),
              Effect.mapError(internalServerError),
            );

          if (!client) return yield* new HttpApiError.NotFound({});
          return client;
        }),
      )
      .handle("deleteOAuthClient", ({ params, request }) =>
        Effect.gen(function* () {
          const clients = yield* OAuthClients;
          const client = yield* clients
            .delete({ clientId: params.clientId })
            .pipe(
              Effect.provide(BetterAuthRequest.make(request)),
              Effect.mapError(internalServerError),
            );

          if (!client) return yield* new HttpApiError.NotFound({});
          return client;
        }),
      )
      .handle("uploadOAuthClientLogo", ({ payload }) =>
        Effect.gen(function* () {
          const url = yield* uploadImageFromMultipart({
            payload,
            prefix: "logos/oauth-clients",
            fallbackFileName: "logo",
            badRequest: () => new HttpApiError.BadRequest({}),
            internalServerError,
          });

          return { url };
        }),
      ),
);
