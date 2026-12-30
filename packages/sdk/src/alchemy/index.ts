import * as Alchemy from "alchemy";
import * as Binding from "alchemy/Binding";
import * as Output from "alchemy/Output";
import * as Provider from "alchemy/Provider";
import { isResolved } from "alchemy/Diff";
import { Effect, Layer, Redacted, Schema } from "effect";
import { fail, makeClient, type Connection } from "./client.js";
export { origin, type Backend, type Connection } from "./client.js";

const id = Schema.String;
const project = Schema.Struct({
  id,
  name: Schema.String,
  data: Schema.Record(Schema.String, Schema.Unknown),
});
const domain = Schema.Struct({
  id,
  projectId: Schema.NullOr(id),
  hostname: Schema.String,
  active: Schema.Boolean,
});
const key = Schema.Struct({
  id,
  name: Schema.NullOr(Schema.String),
  configId: Schema.String,
  enabled: Schema.Boolean,
  permissions: Schema.Record(Schema.String, Schema.Array(Schema.String)),
});
const createdKey = Schema.Struct({
  id,
  key: Schema.RedactedFromValue(Schema.String),
});
const hook = Schema.Struct({
  id,
  url: Schema.String,
  secret: Schema.RedactedFromValue(Schema.String),
  enabled: Schema.Boolean,
});
const oauth = Schema.Struct({
  clientId: id,
  projectId: Schema.NullOr(id),
  name: Schema.NullOr(Schema.String),
  redirectUris: Schema.Array(Schema.String),
});
const createdClient = Schema.Struct({
  ...oauth.fields,
  clientSecret: Schema.RedactedFromValue(Schema.String),
});

type Parent = { project: { id: string } };
type Lookup = { id: string };
type Resource<
  K extends string,
  P extends object,
  A extends object,
  L = Lookup,
> = Alchemy.Resource<`KrakStack.Auth.${K}`, P, A, never, undefined, L>;
export type Project = Resource<
  "Project",
  { name: string },
  typeof project.Type & { url: string }
>;
export const Project = Alchemy.Resource<Project>("KrakStack.Auth.Project");
export type Domain = Resource<
  "Domain",
  Parent & { hostname: string },
  typeof domain.Type
>;
export const Domain = Alchemy.Resource<Domain>("KrakStack.Auth.Domain");
export type ServiceApiKey = Resource<
  "ServiceApiKey",
  Parent & { name?: string; permissions: readonly ["auth:proxy"] },
  typeof key.Type & { key: Redacted.Redacted<string> | null }
>;
export const ServiceApiKey = Alchemy.Resource<ServiceApiKey>(
  "KrakStack.Auth.ServiceApiKey",
);
export type Webhook = Resource<
  "Webhook",
  Parent & { url: string },
  typeof hook.Type,
  { projectId: string }
>;
export const Webhook = Alchemy.Resource<Webhook>("KrakStack.Auth.Webhook");
export type OAuthClient = Resource<
  "OAuthClient",
  Parent & { name: string; redirectUris: readonly string[] },
  typeof oauth.Type & { clientSecret: Redacted.Redacted<string> | null }
>;
export const OAuthClient = Alchemy.Resource<OAuthClient>(
  "KrakStack.Auth.OAuthClient",
);

const update = { action: "update" } as const;
const replace = { action: "replace" } as const;
const segment = encodeURIComponent;
const webhookPath = (projectId: string) =>
  `admin/projects/${segment(projectId)}/webhook`;

export const providers = (options: Connection) =>
  Layer.unwrap(
    Effect.gen(function* () {
      const { json, remove, url } = yield* makeClient(options);
      const projects = "admin/projects",
        domains = "admin/domains",
        keys = "admin/api-keys",
        clients = "admin/oauth/clients";
      const listProjects = Effect.gen(function* () {
        const backend = yield* url;
        return (yield* json(Schema.Array(project), "GET", projects)).map(
          (value) => ({ ...value, url: backend }),
        );
      });
      const getProject = (id: string) =>
        listProjects.pipe(
          Effect.map((rows) => rows.find((row) => row.id === id)),
        );
      const listDomains = json(Schema.Array(domain), "GET", domains);
      const getDomain = (id: string) =>
        listDomains.pipe(
          Effect.map((rows) => rows.find((row) => row.id === id)),
        );
      const getKey = (
        id: string,
        secret: Redacted.Redacted<string> | null = null,
      ) =>
        json(Schema.Array(key), "GET", keys).pipe(
          Effect.map((rows) => {
            const row = rows.find(
              (row) => row.id === id && row.configId === "service",
            );
            return row && { ...row, key: secret };
          }),
        );
      const getHook = (projectId: string) =>
        json(Schema.NullOr(hook), "GET", webhookPath(projectId)).pipe(
          Effect.map((row) => row ?? undefined),
        );
      const getClient = (
        id: string,
        secret: Redacted.Redacted<string> | null = null,
      ) =>
        json(Schema.Array(oauth), "GET", clients).pipe(
          Effect.map((rows) => {
            const row = rows.find((row) => row.clientId === id);
            return row && { ...row, clientSecret: secret };
          }),
        );
      return Layer.mergeAll(
        Provider.succeed(Project, {
          lookup: ({ id }) => getProject(id),
          read: ({ output }) =>
            output
              ? Effect.gen(function* () {
                  if (output.url && output.url !== (yield* url))
                    return yield* fail(
                      "Backend changed. Use a separate Alchemy stage for each Auth server.",
                    );
                  return yield* getProject(output.id);
                })
              : Effect.undefined,
          diff: ({ news, output }) =>
            Effect.gen(function* () {
              if (!output) return;
              if (output.url && output.url !== (yield* url))
                return yield* fail(
                  "Use a separate Alchemy stage for each Auth server.",
                );
              if (isResolved(news) && news.name !== output.name) return update;
            }),
          reconcile: ({ news, output }) =>
            Effect.gen(function* () {
              const row = yield* json(
                project,
                output ? "PATCH" : "POST",
                output ? `${projects}/${segment(output.id)}` : projects,
                { name: news.name, data: output?.data ?? {} },
              );
              return { ...row, url: yield* url };
            }),
          delete: ({ output }) => remove(`${projects}/${segment(output.id)}`),
        }),
        Provider.succeed(Domain, {
          lookup: ({ id }) => getDomain(id),
          read: ({ output }) =>
            output ? getDomain(output.id) : Effect.undefined,
          diff: ({ news, output }) =>
            Effect.sync(() =>
              isResolved(news) &&
              output &&
              (news.hostname !== output.hostname ||
                news.project.id !== output.projectId)
                ? update
                : undefined,
            ),
          reconcile: ({ news, output }) =>
            Effect.gen(function* () {
              const {
                hostname,
                project: { id: projectId },
              } = news;
              const existing = (yield* listDomains).find(
                (row) => row.hostname === hostname && row.id !== output?.id,
              );
              if (existing) {
                return yield* fail(`Domain ${hostname} is already registered`);
              }
              return yield* json(
                domain,
                output ? "PATCH" : "POST",
                output ? `${domains}/${segment(output.id)}` : domains,
                { hostname, rootHostname: hostname, projectId, managed: false },
              );
            }),
          delete: ({ output }) => remove(`${domains}/${segment(output.id)}`),
        }),
        Provider.succeed(ServiceApiKey, {
          lookup: ({ id }) => getKey(id),
          read: ({ output }) =>
            output ? getKey(output.id, output.key) : Effect.undefined,
          diff: ({ news, output }) =>
            Effect.sync(() => {
              if (!isResolved(news) || !output) return;
              const grants = output.permissions[news.project.id];
              if (
                !output.key ||
                Object.keys(output.permissions).length !== 1 ||
                grants?.length !== 1 ||
                grants[0] !== "auth:proxy"
              )
                return replace;
              if (
                !output.enabled ||
                output.name !== (news.name ?? "Auth proxy")
              )
                return update;
            }),
          reconcile: ({ news, output }) =>
            Effect.gen(function* () {
              const name = news.name ?? "Auth proxy";
              if (output)
                return {
                  ...(yield* json(
                    key,
                    "PATCH",
                    `${keys}/${segment(output.id)}`,
                    { name, enabled: true },
                  )),
                  key: output.key,
                };
              const permissions = { [news.project.id]: news.permissions };
              const created = yield* json(
                createdKey,
                "POST",
                "create-api-key",
                { configId: "service", name, permissions },
              );
              return {
                ...created,
                name,
                configId: "service",
                enabled: true,
                permissions,
              };
            }),
          delete: ({ output }) => remove(`${keys}/${segment(output.id)}`),
        }),
        Provider.succeed(Webhook, {
          lookup: ({ projectId }) => getHook(projectId),
          read: ({ olds, output }) =>
            output
              ? getHook(olds.project.id).pipe(
                  Effect.map((row) =>
                    row?.id === output.id ? row : undefined,
                  ),
                )
              : Effect.undefined,
          diff: ({ news, olds, output }) =>
            Effect.sync(() =>
              !isResolved(news)
                ? undefined
                : news.project.id !== olds.project.id
                  ? replace
                  : output && (!output.enabled || news.url !== output.url)
                    ? update
                    : undefined,
            ),
          reconcile: ({ news, output }) =>
            Effect.gen(function* () {
              const current = yield* getHook(news.project.id);
              if (current && current.id !== output?.id)
                return yield* fail("The project already has a webhook");
              return yield* json(hook, "PUT", webhookPath(news.project.id), {
                url: news.url,
              });
            }),
          delete: ({ olds, output }) =>
            remove(`${webhookPath(olds.project.id)}/${segment(output.id)}`),
        }),
        Provider.succeed(OAuthClient, {
          lookup: ({ id }) => getClient(id),
          read: ({ output }) =>
            output
              ? getClient(output.clientId, output.clientSecret)
              : Effect.undefined,
          diff: ({ news, output }) =>
            Effect.sync(() =>
              isResolved(news) &&
              output &&
              (news.project.id !== output.projectId ||
                news.name !== output.name ||
                news.redirectUris.join("\n") !== output.redirectUris.join("\n"))
                ? update
                : undefined,
            ),
          reconcile: ({ news, output }) => {
            const body = {
              projectId: news.project.id,
              name: news.name,
              redirectUris: news.redirectUris,
            };
            return output
              ? json(
                  oauth,
                  "PATCH",
                  `${clients}/${segment(output.clientId)}`,
                  body,
                ).pipe(
                  Effect.map((row) => ({
                    ...row,
                    clientSecret: output.clientSecret,
                  })),
                )
              : json(createdClient, "POST", clients, body);
          },
          delete: ({ output }) =>
            remove(`${clients}/${segment(output.clientId)}`),
        }),
      );
    }),
  );

export const App = Effect.fn("AuthAlchemy.App")(function* (
  id: string,
  props: {
    name: string;
    origin: string;
    webhookUrl?: string;
  },
) {
  const site = new URL(props.origin);
  const project = yield* Project(id, { name: props.name });
  const domain = yield* Domain(`${id}Domain`, {
    project,
    hostname: site.host,
  });
  const serviceKey = yield* ServiceApiKey(`${id}ServiceKey`, {
    project,
    permissions: ["auth:proxy"],
  });
  const webhook = yield* Webhook(`${id}Webhook`, {
    project,
    url: props.webhookUrl ?? `${site.origin}/api/webhooks/auth`,
  });
  return {
    project,
    domain,
    serviceKey,
    webhook,
    env: {
      KRAKSTACK_AUTH_URL: Output.map(
        Output.all(project.url, domain.id),
        ([url]) => url,
      ),
      VITE_KRAKSTACK_AUTH_PROJECT_ID: project.id,
      KRAKSTACK_AUTH_SERVICE_API_KEY: Output.map(serviceKey.key, (key) => {
        if (!key) throw new Error("Missing Auth service key");
        return key;
      }),
      KRAKSTACK_AUTH_WEBHOOK_SECRET: webhook.secret,
    },
  };
});

export type App = Effect.Success<ReturnType<typeof App>>;
const bind = Effect.fn("AuthAlchemy.bind")(function* (app: App) {
  return {
    url: yield* app.env.KRAKSTACK_AUTH_URL,
    projectId: yield* app.env.VITE_KRAKSTACK_AUTH_PROJECT_ID,
    serviceKey: yield* app.env.KRAKSTACK_AUTH_SERVICE_API_KEY,
    webhookSecret: yield* app.env.KRAKSTACK_AUTH_WEBHOOK_SECRET,
  };
});
export interface Connect extends Binding.Service<
  Connect,
  "KrakStack.Auth.Connect",
  typeof bind
> {}
export const Connect = Binding.Service<Connect>("KrakStack.Auth.Connect");
export const ConnectHttp = Layer.succeed(Connect, bind);
