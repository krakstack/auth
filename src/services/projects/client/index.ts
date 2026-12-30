import { Effect, Layer, Redacted, Schema } from "effect";
import { Command, UiHttpApi } from "effect/ui";
import { apiTarget, KrakstackAuthApiClient } from "@/api-client";
import { Scope } from "@/services/admin/client/schema";
import { assetPath } from "@/lib/assets";
import { DashboardStatsQuery } from "@krak-stack/auth/admin";
import { CreateProjectPayload } from "../schema";
import {
  AuthEmailPreviewPayload,
  AuthEmailTestPayload,
  AuthEmailSettings,
} from "@/services/auth-emails/schema";
const target = { ...apiTarget, group: "projects" } as const;
export class ListProjects extends UiHttpApi.QueryService<ListProjects>()("Auth/ListProjects", {
  ...target,
  endpoint: "listProjects",
  args: Scope,
  request: () => ({}),
  staleTime: 0,
}) {}
export class ProjectStats extends UiHttpApi.QueryService<ProjectStats>()("Auth/ProjectStats", {
  ...target,
  endpoint: "projectStats",
  args: Schema.Struct({
    ...Scope.fields,
    id: Schema.NonEmptyString,
    query: DashboardStatsQuery,
  }).annotate({ identifier: "ProjectStatsArgs" }),
  request: ({ id, query }) => ({ params: { id }, query }),
  staleTime: 0,
}) {}
export class PreviewProjectEmail extends UiHttpApi.QueryService<PreviewProjectEmail>()(
  "Auth/PreviewProjectEmail",
  {
    ...target,
    endpoint: "previewProjectEmail",
    args: Schema.Struct({
      ...Scope.fields,
      id: Schema.NonEmptyString,
      payload: AuthEmailPreviewPayload,
    }).annotate({ identifier: "PreviewProjectEmailArgs" }),
    request: ({ id, payload }) => ({ params: { id }, payload }),
    staleTime: 0,
  },
) {}
export class TestProjectEmail extends UiHttpApi.CommandService<TestProjectEmail>()(
  "Auth/TestProjectEmail",
  {
    ...target,
    endpoint: "testProjectEmail",
    args: Schema.Struct({
      ...Scope.fields,
      id: Schema.NonEmptyString,
      payload: AuthEmailTestPayload,
    }).annotate({ identifier: "TestProjectEmailArgs" }),
    request: ({ id, payload }) => ({ params: { id }, payload }),
  },
) {}
export class DeleteProject extends UiHttpApi.CommandService<DeleteProject>()("Auth/DeleteProject", {
  ...target,
  endpoint: "deleteProject",
  args: Schema.Struct({ ...Scope.fields, id: Schema.NonEmptyString }).annotate({
    identifier: "DeleteProjectArgs",
  }),
  request: ({ id }) => ({ params: { id } }),
  invalidates: () => [ListProjects],
}) {}
export class UpdateProjectEmail extends UiHttpApi.CommandService<UpdateProjectEmail>()(
  "Auth/UpdateProjectEmail",
  {
    ...target,
    endpoint: "updateProjectEmail",
    args: Schema.Struct({
      ...Scope.fields,
      id: Schema.NonEmptyString,
      payload: AuthEmailSettings,
    }).annotate({ identifier: "UpdateProjectEmailArgs" }),
    request: ({ id, payload }) => ({ params: { id }, payload }),
    invalidates: () => [ListProjects],
  },
) {}
export const Image = Schema.Redacted(Schema.File, { disallowJsonEncode: true });
export class SaveProject extends Command.Service<SaveProject>()("Projects/Save", {
  args: {
    id: Schema.optional(Schema.String),
    file: Schema.optional(Image),
    payload: CreateProjectPayload,
  },
  success: Schema.Void,
  error: Schema.Literal("failed"),
  invalidates: () => [ListProjects],
}) {
  static layer = this.toLayer(
    Effect.gen(function* () {
      const { projects } = yield* KrakstackAuthApiClient;
      return ({ id, file, payload }) =>
        Effect.gen(function* () {
          let logo = payload.logo;
          if (file) {
            const data = new FormData();
            data.append("file", Redacted.value(file));
            logo = assetPath((yield* projects.uploadProjectLogo({ payload: data })).url);
          }
          if (id) yield* projects.updateProject({ params: { id }, payload: { ...payload, logo } });
          else yield* projects.createProject({ payload: { ...payload, logo } });
        }).pipe(Effect.mapError(() => "failed" as const));
    }),
  );
}
export const projectsLayer = Layer.mergeAll(
  SaveProject.layer,
  ListProjects.layer,
  ProjectStats.layer,
  PreviewProjectEmail.layer,
  TestProjectEmail.layer,
  DeleteProject.layer,
  UpdateProjectEmail.layer,
);
