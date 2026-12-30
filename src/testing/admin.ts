import { Layer } from "effect";
import { FetchHttpClient } from "effect/http";
import { TestHost } from "effect/ui/testing";
import { adminBrowserLayer } from "@/browser-layer";

export const adminTestLayer = (handle: (request: Request) => Promise<Response>) =>
  adminBrowserLayer("https://admin.example.invalid").pipe(
    Layer.provideMerge(
      Layer.succeed(
        FetchHttpClient.Fetch,
        Object.assign(
          (input: RequestInfo | URL, init?: RequestInit) => handle(new Request(input, init)),
          { preconnect: () => {} },
        ),
      ),
    ),
    Layer.provideMerge(TestHost.layer()),
  );
