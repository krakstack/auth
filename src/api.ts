import { ExtraApiGroup } from "@krak-stack/auth/extra";
import { HealthApiGroup } from "@krak-stack/registry/service-health";
import { DocsApiGroup } from "@krak-stack/registry/docs/api";
import { HttpApi, OpenApi } from "effect/http-api";

import { LocaleMiddleware } from "@/lib/localization";
import { AdminApiGroup } from "@/services/admin/api.group";
import { AuditApiGroup } from "@/services/audit/api.group";
import {
  BackendAuthDomainsApiGroup,
  BackendAuthOrganizationsApiGroup,
  BackendAuthUsersApiGroup,
} from "@/services/backend-auth/api.group";
import { AdminProjectWebhooksApiGroup } from "@/services/webhooks/api.group";
import { AdminProjectMcpApiGroup } from "@/services/project-mcp/api.group";
import {
  AdminOAuthClientsApiGroup,
  PublicOAuthClientsApiGroup,
} from "@/services/oauth/api.group";
import {
  AdminProjectsApiGroup,
  PublicProjectsApiGroup,
} from "@/services/projects/api.group";

export const KrakstackAuthApi = HttpApi.make("KrakstackAuthApi")
  .annotateMerge(
    OpenApi.annotations({
      title: "KrakStack Auth API",
      version: "1.0.0",
      description:
        "Authentication, administration, and trusted service endpoints for KrakStack Auth.",
    }),
  )
  .add(ExtraApiGroup)
  .add(PublicOAuthClientsApiGroup)
  .add(PublicProjectsApiGroup)
  .middleware(LocaleMiddleware)
  .add(AdminApiGroup.prefix("/auth"))
  .add(AuditApiGroup.prefix("/auth"))
  .add(AdminOAuthClientsApiGroup.prefix("/auth"))
  .add(AdminProjectsApiGroup.prefix("/auth"))
  .add(AdminProjectWebhooksApiGroup.prefix("/auth"))
  .add(AdminProjectMcpApiGroup.prefix("/auth"))
  .add(BackendAuthUsersApiGroup)
  .add(BackendAuthOrganizationsApiGroup)
  .add(BackendAuthDomainsApiGroup)
  .add(HealthApiGroup)
  .add(DocsApiGroup)
  .prefix("/api");
