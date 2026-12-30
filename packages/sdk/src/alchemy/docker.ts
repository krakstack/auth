import * as Docker from "@alchemy.run/docker";
import * as Alchemy from "alchemy";
import * as Output from "alchemy/Output";
import { Effect, Layer, Redacted } from "effect";

// oxlint-disable-next-line effecttsgo/lazy-effect -- match the Alchemy Docker provider factory.
export const providers = () =>
  Layer.merge(Docker.providers(), Alchemy.RandomProvider());

export interface BackendOptions {
  readonly image: string | Docker.Image | Docker.RemoteImage;
  readonly origins: readonly string[];
  readonly port?: number;
  readonly adminOrganizationId?: string;
}

/** Standalone local backend. Only the HTTP port is published to the host. */
export const Backend = Effect.fn(function* (
  id: string,
  options: BackendOptions,
) {
  const port = options.port ?? 3001;
  const url = `http://localhost:${port}`;
  const network = yield* Docker.Network(`${id}Network`);
  const password = yield* Alchemy.makeRandom(`${id}Password`);
  const data = yield* Docker.Volume(`${id}PostgresData`);
  const postgres = yield* Docker.Container(`${id}Postgres`, {
    image: "postgres:18-alpine",
    environment: {
      POSTGRES_DB: "auth",
      POSTGRES_USER: "krakstack",
      POSTGRES_PASSWORD: password,
    },
    volumes: [{ hostPath: data.name, containerPath: "/var/lib/postgresql" }],
    networks: [{ name: network.name, aliases: ["db"] }],
    healthcheck: {
      cmd: "pg_isready -h 127.0.0.1 -U krakstack -d auth",
      interval: "5 seconds",
    },
    restart: "unless-stopped",
    start: true,
  });
  const adminKey = yield* Alchemy.makeRandom(`${id}AdminKey`);
  const origins = [url, ...options.origins].join(",");
  const server = yield* Docker.Container(id, {
    image: options.image,
    networks: [{ name: network.name }],
    ports: [{ external: `127.0.0.1:${port}`, internal: 3000 }],
    environment: {
      DATABASE_URL: Output.map(
        Output.all(password, postgres.name),
        ([secret, host]) =>
          Redacted.make(
            `postgresql://krakstack:${Redacted.value(secret)}@${host}:5432/auth`,
          ),
      ),
      APP_SECRET: yield* Alchemy.makeRandom(`${id}AppSecret`),
      BETTER_AUTH_SECRET: yield* Alchemy.makeRandom(`${id}SessionSecret`),
      AUTH_ADMIN_KEY: adminKey,
      VITE_KRAKSTACK_AUTH_ORGANIZATION_ID:
        options.adminOrganizationId ?? "local",
      VITE_KRAKSTACK_AUTH_URL: url,
      VITE_SITE_URL: url,
      BETTER_AUTH_URL: url,
      BETTER_AUTH_TRUSTED_ORIGINS: origins,
      BETTER_AUTH_VALID_AUDIENCES: origins,
      AUTH_WORKFLOW_RUNNER: "single",
      OTEL_SERVICE_NAME: "krakstack-auth-local",
      OTEL_SDK_DISABLED: "true",
      OTEL_EXPORTER_OTLP_ENDPOINT: "http://localhost:4318",
    },
    restart: "unless-stopped",
    start: true,
  });
  return { url: Output.map(server.ports, () => url), adminKey };
});
