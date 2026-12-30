import { hasTestDatabase } from "@/lib/test-config";
import { describe, expect, it } from "@effect/vitest";
import { Effect, Layer } from "effect";
import { CloudflareLive } from "./cloudflare";
import { SqlClient } from "effect/sql";

import { sqlTestLayer } from "@/services/database";
import { Projects } from "@/services/projects";
import { testEventsLayer } from "@/services/audit/test-layer";
import { Domains } from ".";

describe.skipIf(!hasTestDatabase)(
  "Domains SQL persistence",
  () => {
    it.effect(
      "enriches unmanaged domains and preserves ambiguous-host authorization",
      () =>
        Effect.gen(function* () {
          const domains = yield* Domains;
          const projects = yield* Projects;
          const project = yield* projects.create({
            payload: { name: `Domain ${crypto.randomUUID()}`, data: {} },
          });
          const hostname = `${project.id}.example.com`;
          yield* Effect.gen(function* () {
            const central = "http://localhost:3001";
            const app = "http://localhost:5173";
            const trusted = (url = central) =>
              domains.trustedOriginsForRequest({
                request: new Request(url, { headers: { origin: app } }),
              });
            expect(yield* domains.allowedHostsForRequest()).toEqual([
              "localhost:3001",
            ]);
            expect(yield* trusted()).toEqual([central]);
            const local = yield* domains.create({
              payload: {
                hostname: "localhost:5173",
                rootHostname: "localhost:5173",
                projectId: project.id,
                managed: false,
              },
            });
            expect(yield* trusted()).toEqual([central, app]);
            expect(yield* trusted("http://localhost:3000")).toEqual([central]);
            if (local) yield* domains.delete({ id: local.id });
            expect(yield* trusted()).toEqual([central]);
            const first = yield* domains.create({
              payload: {
                hostname,
                rootHostname: "example.com",
                projectId: project.id,
                managed: false,
              },
            });
            expect(first).not.toBeNull();
            if (!first) return yield* Effect.die("Domain creation failed");
            expect(first.projectName).toBe(project.name);
            expect(first.active).toBe(true);
            expect(first.createdAt).toBeInstanceOf(Date);
            expect(yield* domains.records({ id: first.id })).toEqual([]);
            const request = new Request(`https://${hostname}/api/auth/ok`);
            expect((yield* domains.registeredForRequest({ request }))?.id).toBe(
              first.id,
            );
            const duplicate = yield* domains.create({
              payload: {
                hostname,
                rootHostname: "example.com",
                projectId: project.id,
                managed: false,
              },
            });
            expect(duplicate?.id).toBe(first.id);
            const sibling = yield* domains.create({
              payload: {
                hostname,
                rootHostname: "other.example.com",
                projectId: project.id,
                managed: false,
              },
            });
            expect(sibling?.hostnameId).toBe(first.hostnameId);
            expect(yield* domains.registeredForRequest({ request })).toBeNull();
            const updated = yield* domains.update({
              id: first.id,
              payload: {
                hostname: `updated-${hostname}`,
                rootHostname: "example.com",
                projectId: project.id,
                managed: false,
              },
            });
            expect(updated?.hostname).toBe(`updated-${hostname}`);
            expect(updated?.updatedAt).toBeInstanceOf(Date);
            expect(yield* domains.delete({ id: first.id })).toMatchObject({
              id: first.id,
            });
            expect(yield* domains.get({ id: first.id })).toBeNull();
            if (sibling) yield* domains.delete({ id: sibling.id });
          }).pipe(
            Effect.ensuring(
              Effect.gen(function* () {
                const sql = yield* SqlClient.SqlClient;
                yield* sql`DELETE FROM domains WHERE project_id = ${project.id}`;
                yield* projects.delete({ id: project.id });
              }).pipe(Effect.orDie),
            ),
          );
        }).pipe(
          Effect.provide(
            Projects.baseLayer.pipe(
              Layer.provideMerge(testEventsLayer),
              Layer.provideMerge(Domains.testLayer),
              Layer.provideMerge(sqlTestLayer),
              Layer.provideMerge(CloudflareLive),
            ),
          ),
        ),
    );
  },
);
