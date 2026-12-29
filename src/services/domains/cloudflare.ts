import {
  Credentials,
  OAuthRefreshError,
  resolveFromEnv,
} from "@distilled.cloud/cloudflare/Credentials";
import { Effect, Layer } from "effect";
import { FetchHttpClient } from "effect/http";

// Only managed hostnames require Cloudflare credentials. Resolve them on use
// so an unconfigured integration cannot prevent the API from starting.
export const CloudflareLive = Layer.mergeAll(
  FetchHttpClient.layer,
  Layer.succeed(
    Credentials,
    resolveFromEnv.pipe(
      Effect.mapError((cause) => new OAuthRefreshError({ message: cause.message, cause })),
    ),
  ),
);
