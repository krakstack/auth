import { Layer, Schema } from "effect";
import { UiHttpApi } from "effect/ui";
import { apiTarget } from "@/api-client";
import { Scope } from "@/services/admin/client/schema";
import { ProjectMcpSettings } from "../schema";
const target = { ...apiTarget, group: "projectMcp" } as const;
export class GetProjectMcp extends UiHttpApi.QueryService<GetProjectMcp>()("Auth/GetProjectMcp", {
  ...target,
  endpoint: "getProjectMcp",
  args: Schema.Struct({ ...Scope.fields, projectId: Schema.NonEmptyString }).annotate({
    identifier: "GetProjectMcpArgs",
  }),
  request: ({ projectId }) => ({ params: { projectId } }),
  staleTime: 0,
}) {}
export class ConfigureProjectMcp extends UiHttpApi.CommandService<ConfigureProjectMcp>()(
  "Auth/ConfigureProjectMcp",
  {
    ...target,
    endpoint: "configureProjectMcp",
    args: Schema.Struct({
      ...Scope.fields,
      projectId: Schema.NonEmptyString,
      payload: ProjectMcpSettings,
    }).annotate({ identifier: "ConfigureProjectMcpArgs" }),
    request: ({ projectId, payload }) => ({ params: { projectId }, payload }),
    invalidates: () => [GetProjectMcp],
  },
) {}
export const projectMcpLayer = Layer.mergeAll(GetProjectMcp.layer, ConfigureProjectMcp.layer);
