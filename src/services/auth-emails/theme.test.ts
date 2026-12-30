import { Effect } from "effect";
import { renderAuthEmail } from "./render";
import { describe, expect, it } from "@effect/vitest";

describe("OTPEmail", () => {
  it.effect("renders project theme colors", () =>
    Effect.gen(function* () {
      const { html } = yield* renderAuthEmail({
        locale: "en",
        appName: "VolunteerConnector",
        action: { kind: "sign-in", otp: "123456" },
        logo: "https://example.org/volunteer-connector-logo.svg",
        theme: {
          background: "#F6F6F6",
          foreground: "#3E4B51",
          primary: "#F56476",
          muted: "#F9F9F9",
          border: "#D9D9D9",
        },
      });
      expect(html).toContain("VolunteerConnector");
      expect(html).toContain("rgb(246,246,246)");
      expect(html).toContain("rgb(62,75,81)");
      expect(html).toContain("rgb(249,249,249)");
    }),
  );
});
