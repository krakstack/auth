import { Context, Layer } from "effect";
import { FetchHttpClient } from "effect/http";
import { HttpApiClient } from "effect/http-api";
import { KrakstackAuthApi } from "./api";

export class KrakstackAuthApiClient extends Context.Service<
  KrakstackAuthApiClient,
  HttpApiClient.ForApi<typeof KrakstackAuthApi>
>()("KrakstackAuthApiClient") {
  static readonly layer = (baseUrl?: string) =>
    Layer.effect(this, HttpApiClient.make(KrakstackAuthApi, { baseUrl })).pipe(
      Layer.provide(FetchHttpClient.layer),
    );
  static readonly live = this.layer();
}

export const apiTarget = {
  api: KrakstackAuthApi,
  client: KrakstackAuthApiClient,
} as const;
