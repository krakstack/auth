import { Layer } from "effect";
import { KrakstackAuthApiClient } from "./api-client";
import { adminLayer } from "./services/admin/client";
import { domainsLayer } from "./services/domains/client";
import { projectsLayer } from "./services/projects/client";
import { projectMcpLayer } from "./services/project-mcp/client";
import { oauthLayer } from "./services/oauth/client";
import { webhooksLayer } from "./services/webhooks/client";
import { auditLayer } from "./services/audit/client";
export const adminBrowserLayer = (baseUrl?: string) =>
  Layer.mergeAll(
    adminLayer,
    domainsLayer,
    projectsLayer,
    projectMcpLayer,
    oauthLayer,
    webhooksLayer,
    auditLayer,
  ).pipe(
    Layer.provideMerge(
      baseUrl
        ? KrakstackAuthApiClient.layer(baseUrl)
        : KrakstackAuthApiClient.live,
    ),
  );
