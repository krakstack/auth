import { Schema } from "effect";
import {
  HttpApiEndpoint,
  HttpApiError,
  HttpApiGroup,
  OpenApi,
} from "effect/http-api";

import { AdminAuthMiddleware } from "@/services/auth/middleware";
import { ProjectMcp, ProjectMcpParams, ProjectMcpSettings } from "./schema";

export const AdminProjectMcpApiGroup = HttpApiGroup.make("projectMcp")
  .annotate(OpenApi.Title, "Project MCP")
  .annotate(
    OpenApi.Description,
    "Manage the MCP configuration for each project.",
  )
  .add(
    HttpApiEndpoint.get("getProjectMcp", "/admin/projects/:projectId/mcp", {
      params: ProjectMcpParams,
      success: Schema.NullOr(ProjectMcp),
      error: [HttpApiError.InternalServerError],
    }).annotateMerge(
      OpenApi.annotations({
        summary: "Get MCP settings",
        description:
          "Returns the project's MCP settings or null if unconfigured.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.put(
      "configureProjectMcp",
      "/admin/projects/:projectId/mcp",
      {
        params: ProjectMcpParams,
        payload: ProjectMcpSettings,
        success: ProjectMcp,
        error: [
          HttpApiError.BadRequest,
          HttpApiError.NotFound,
          HttpApiError.InternalServerError,
        ],
      },
    ).annotateMerge(
      OpenApi.annotations({
        summary: "Configure MCP",
        description: "Saves and returns the project's MCP settings.",
      }),
    ),
  )
  .middleware(AdminAuthMiddleware);
