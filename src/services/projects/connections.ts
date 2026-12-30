import { SecureRandom } from "effect/crypto";
import { Effect, Schema } from "effect";
import { SqlClient, SqlSchema } from "effect/sql";

import { IdRow } from "@/db/schema";

const normalizeProjectId = (projectId: string | null | undefined) => {
  const trimmed = projectId?.trim();
  return trimmed ? trimmed : null;
};

const projectExists = Effect.fn("Projects.projectExists")(function* (
  projectId: string,
) {
  const sql = yield* SqlClient.SqlClient;
  const [value] = yield* SqlSchema.findAll({
    Request: Schema.String,
    Result: IdRow,
    execute: (id) => sql`SELECT id FROM project WHERE id = ${id} LIMIT 1`,
  })(projectId);

  return Boolean(value);
});

export const connectProjectUser = Effect.fn("Projects.connectProjectUser")(
  function* ({
    projectId,
    userId,
  }: {
    projectId: string | null | undefined;
    userId: string | null | undefined;
  }) {
    const normalizedProjectId = normalizeProjectId(projectId);
    const normalizedUserId = userId?.trim();
    if (!normalizedProjectId || !normalizedUserId) return;
    if (!(yield* projectExists(normalizedProjectId))) return;

    const sql = yield* SqlClient.SqlClient;
    const id = yield* SecureRandom.SecureRandom.use((random) =>
      random.uuidV7(),
    ).pipe(Effect.provide(SecureRandom.layerWebCrypto));
    yield* SqlSchema.void({
      Request: Schema.Struct({
        projectId: Schema.String,
        userId: Schema.String,
      }).annotate({ identifier: "ProjectUserConnection" }),
      execute: ({
        projectId,
        userId,
      }) => sql`INSERT INTO project_user (id, project_id, user_id)
        VALUES (${id}, ${projectId}, ${userId}) ON CONFLICT DO NOTHING`,
    })({ projectId: normalizedProjectId, userId: normalizedUserId });
  },
);

export const connectProjectOrganization = Effect.fn(
  "Projects.connectProjectOrganization",
)(function* ({
  projectId,
  organizationId,
}: {
  projectId: string | null | undefined;
  organizationId: string | null | undefined;
}) {
  const normalizedProjectId = normalizeProjectId(projectId);
  const normalizedOrganizationId = organizationId?.trim();
  if (!normalizedProjectId || !normalizedOrganizationId) return;
  if (!(yield* projectExists(normalizedProjectId))) return;

  const sql = yield* SqlClient.SqlClient;
  const id = yield* SecureRandom.SecureRandom.use((random) =>
    random.uuidV7(),
  ).pipe(Effect.provide(SecureRandom.layerWebCrypto));
  yield* SqlSchema.void({
    Request: Schema.Struct({
      projectId: Schema.String,
      organizationId: Schema.String,
    }).annotate({ identifier: "ProjectOrganizationConnection" }),
    execute: ({
      projectId,
      organizationId,
    }) => sql`INSERT INTO project_organization (id, project_id, organization_id)
        VALUES (${id}, ${projectId}, ${organizationId}) ON CONFLICT DO NOTHING`,
  })({
    projectId: normalizedProjectId,
    organizationId: normalizedOrganizationId,
  });
});

export const connectProjectSession = Effect.fn(
  "Projects.connectProjectSession",
)(function* ({
  projectId,
  userId,
  activeOrganizationId,
}: {
  projectId: string | null | undefined;
  userId: string | null | undefined;
  activeOrganizationId: string | null | undefined;
}) {
  yield* connectProjectUser({ projectId, userId });
  yield* connectProjectOrganization({
    projectId,
    organizationId: activeOrganizationId,
  });
});
