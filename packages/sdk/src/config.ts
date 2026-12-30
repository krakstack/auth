import { Config, Context, Effect, Layer, Redacted } from "effect";

export const normalizeBaseUrl = (value: string) => value.replace(/\/$/, "");

export const defaultBaseUrl = () => {
  return normalizeBaseUrl(
    Effect.runSync(baseUrlConfig.pipe(Config.withDefault("http://localhost:3000"))),
  );
};

const baseUrlConfig = Config.String("KRAKSTACK_AUTH_URL").pipe(
  Config.orElse(() => Config.String("VITE_KRAKSTACK_AUTH_URL")),
);

export type ClientConfig = {
  readonly baseUrl: string;
  readonly apiKey: Redacted.Redacted;
};

export class AuthClientConfig extends Context.Service<AuthClientConfig>()(
  "@krak-stack/auth/AuthClientConfig",
  {
    make: (options: Partial<ClientConfig> = {}) =>
      Effect.gen(function* () {
        const baseUrl = options.baseUrl ?? (yield* baseUrlConfig);
        const apiKey = options.apiKey ?? (yield* Config.Redacted("KRAKSTACK_AUTH_SERVICE_API_KEY"));

        return {
          baseUrl: normalizeBaseUrl(baseUrl),
          apiKey,
        };
      }),
  },
) {
  static readonly layer = (options: Partial<ClientConfig> = {}) =>
    Layer.effect(this, this.make(options));
}
