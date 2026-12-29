import { expect, it } from "@effect/vitest";
import { Effect, Layer } from "effect";
import { Query } from "effect/ui";
import { ListProjects, UpdateProjectEmail } from "./index";
import type { Project } from "../schema";

it.effect("refreshes the project list after an email command and keeps other settings intact", () =>
  Effect.gen(function* () {
    const payload = { templates: { "sign-in": { fr: { title: "Bienvenue" } } } };
    const args = { scopeKey: "session", id: "edited", payload };
    const base = {
      id: "edited",
      name: "App",
      logo: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      data: { authOptions: { emailOtp: true } },
    };
    let project: Project = base;
    const program = Effect.gen(function* () {
      expect(yield* ListProjects.get(args)).toEqual([base]);
      const command = UpdateProjectEmail.make(args);
      project = { ...base, data: { ...base.data, email: payload } };
      yield* Query.invalidate(...command.invalidates);
      expect(yield* ListProjects.get(args)).toEqual([
        { ...base, data: { ...base.data, email: payload } },
      ]);
    });
    yield* program.pipe(
      Effect.provide(
        Layer.merge(
          Query.layer(),
          ListProjects.toLayer(() => Effect.succeed([project])),
        ),
      ),
    );
  }),
);
