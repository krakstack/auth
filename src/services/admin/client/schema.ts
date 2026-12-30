import { Schema } from "effect";

export const Scope = Schema.Struct({
  scopeKey: Schema.NonEmptyString,
}).annotate({ identifier: "AdminScope" });

export const ProjectScope = Schema.Struct({
  ...Scope.fields,
  projectId: Schema.NonEmptyString,
}).annotate({ identifier: "ProjectScope" });
