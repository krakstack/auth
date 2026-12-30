import * as Interaction from "alchemy/Interaction";
import * as Output from "alchemy/Output";
import { Data, Effect, Option, Redacted, Schema } from "effect";
import {
  FetchHttpClient,
  HttpClient,
  HttpClientRequest,
  HttpClientResponse,
  type HttpMethod,
} from "effect/http";

/** Private management connection returned by a hosting stack. */
export interface Backend {
  readonly url: string;
  readonly adminKey: Redacted.Redacted<string>;
}

export type Connection =
  | { readonly backend: Backend | Output.Output<Backend, never> }
  | {
      readonly url: string;
      readonly sessionCookie?: Redacted.Redacted<string>;
    };

export class AuthError extends Data.TaggedError("KrakstackAuthError")<{
  message: string;
}> {}
export const fail = (message: string) =>
  Effect.fail(new AuthError({ message }));

export const origin = (value: string) => {
  const url = URL.parse(/^[^/]+:\d+$/.test(value) ? `http://${value}` : value);
  if (
    !url ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash ||
    !(
      url.protocol === "https:" ||
      (url.protocol === "http:" &&
        ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))
    )
  ) {
    throw new AuthError({
      message: "Use an HTTPS Auth origin or a loopback HTTP origin.",
    });
  }
  return url.origin;
};

const send = Effect.fn("AuthAlchemy.send")(
  function* (
    url: string,
    headers: Record<string, string>,
    method: HttpMethod.HttpMethod,
    path: string,
    body?: unknown,
  ) {
    const request = HttpClientRequest.make(method)(`${url}/api/auth/${path}`, {
      headers: { ...headers, origin: url },
    });
    const response = yield* HttpClient.execute(
      body === undefined
        ? request
        : yield* HttpClientRequest.bodyJson(request, body),
    );
    return Option.getOrThrow(HttpClientResponse.toWeb(response));
  },
  Effect.provideService(FetchHttpClient.RequestInit, { redirect: "error" }),
  Effect.provide(FetchHttpClient.layer),
  (effect, url, _headers, method, path, _body?: unknown) =>
    effect.pipe(
      Effect.mapError(
        () =>
          new AuthError({ message: `Cannot reach ${url} (${method} ${path})` }),
      ),
      Effect.timeout("15 seconds"),
      Effect.filterOrElse(
        (response) => response.ok,
        (response) =>
          fail(
            `${method} ${path}: HTTP ${response.status}${[401, 403].includes(response.status) ? ". Sign in as an administrator or check the backend admin key." : ""}`,
          ),
      ),
    ),
);

export const makeClient = Effect.fn("AuthAlchemy.makeClient")(function* (
  options: Connection,
) {
  // Resolve stack references during the lifecycle, when Alchemy provides State.
  const interaction = yield* Interaction.Interaction;
  const connect = yield* Effect.cached(
    Effect.gen(function* () {
      const backend =
        "backend" in options
          ? yield* Output.evaluate<Backend>(options.backend, {})
          : options;
      const url = origin(backend.url);
      const headers: Record<string, string> = {};
      if ("adminKey" in backend) {
        headers.authorization = `Bearer ${Redacted.value(backend.adminKey)}`;
      } else {
        if (backend.sessionCookie) {
          headers.cookie = Redacted.value(backend.sessionCookie);
        } else {
          const email = yield* interaction.prompt.text({
            message: `Admin email for ${url}`,
          });
          const password = yield* interaction.prompt.password({
            message: `Admin password for ${url}`,
          });
          const login = yield* send(url, {}, "POST", "sign-in/email", {
            email,
            password,
            rememberMe: false,
          });
          const cookie = login.headers
            .getSetCookie()
            .map((value) => value.split(";")[0])
            .find((value) => value.includes(".session_token="));
          if (!cookie)
            return yield* fail(
              "Sign-in requires another step. Complete login in the browser and provide sessionCookie.",
            );
          headers.cookie = cookie;
        }
        // A successful Better Auth login alone does not imply an admin role.
        const check = yield* send(url, headers, "GET", "admin/projects");
        yield* Effect.promise(async () => {
          await check.body?.cancel();
        });
      }
      return { url, headers };
    }),
  );
  const request = Effect.fn("AuthAlchemy.request")(function* (
    method: HttpMethod.HttpMethod,
    path: string,
    body?: unknown,
  ) {
    const { url, headers } = yield* connect;
    return yield* send(url, headers, method, path, body);
  });
  const json = <A>(
    schema: Schema.Decoder<A>,
    method: HttpMethod.HttpMethod,
    path: string,
    body?: unknown,
  ) =>
    request(method, path, body).pipe(
      Effect.flatMap((response) => Effect.tryPromise(() => response.json())),
      Effect.flatMap(Schema.decodeUnknownEffect(schema)),
      Effect.catchTag("SchemaError", () =>
        fail(`Unexpected response from ${method} ${path}`),
      ),
    );
  return {
    json,
    remove: (path: string) => request("DELETE", path).pipe(Effect.asVoid),
    url: connect.pipe(Effect.map(({ url }) => url)),
  };
});
