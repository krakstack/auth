import { Config, ConfigProvider, Effect, Option, Redacted } from "effect";

// Better Auth reads settings synchronously, after the host has loaded its environment.
// The default Effect provider snapshots the environment on its first lookup.
export const readServerConfig = <A>(config: Config.Config<A>) =>
  Effect.runSync(config.parse(ConfigProvider.fromEnv()));

export const nodeEnvironment = () =>
  readServerConfig(Config.String("NODE_ENV").pipe(Config.withDefault("")));

export const siteUrl = () =>
  readServerConfig(Config.String("VITE_SITE_URL").pipe(Config.withDefault("")));

export const googleCredentials = Option.getOrUndefined(
  readServerConfig(
    Config.option(
      Config.all({
        clientId: Config.String("GOOGLE_CLIENT_ID"),
        clientSecret: Config.Redacted("GOOGLE_CLIENT_SECRET"),
      }),
    ),
  ),
);

export const googleConfigured = Boolean(
  googleCredentials?.clientId && Redacted.value(googleCredentials.clientSecret),
);
