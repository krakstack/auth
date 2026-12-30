import { expect, it } from "@effect/vitest";
import { Effect, Layer } from "effect";
import { Query } from "effect/ui";
import { vi } from "vitest";
import { KrakstackAuthApiClient } from "@/api-client";
import { DashboardStats } from "./index";

it.effect("sends the chart range and isolates concurrent dashboard reads by session", () =>
  Effect.gen(function* () {
    const requests: string[] = [];
    vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      requests.push(url.pathname + url.search);
      return Response.json({
        totalUsers: requests.length,
        totalOrganizations: 2,
        totalProjects: 1,
        totalDomains: 1,
        totalApiKeys: 0,
        totalOauthClients: 0,
        dailyActiveUsers: 3,
        dailyActiveUsersByDay: [],
        signupsByDay: [],
        projectConnections: [],
      });
    });
    try {
      const load = (scopeKey: string, days: "7" | "30") =>
        DashboardStats.get({ scopeKey, query: { days } });
      const [first, second] = yield* Effect.all([load("a", "7"), load("b", "7"), load("a", "30")], {
        concurrency: "unbounded",
      }).pipe(
        Effect.provide(
          Layer.merge(
            Query.layer(),
            DashboardStats.layer.pipe(
              Layer.provide(KrakstackAuthApiClient.layer("https://example.invalid")),
            ),
          ),
        ),
      );
      expect(first.totalUsers).not.toBe(second.totalUsers);
      expect(requests.sort()).toEqual(
        ["30", "7", "7"].map((d) => `/api/auth/admin/dashboard-stats?days=${d}`),
      );
    } finally {
      vi.unstubAllGlobals();
    }
  }),
);
