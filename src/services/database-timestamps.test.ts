import { describe, expect, it } from "@effect/vitest";
import { PgTypes } from "@effect/sql-pg";
import { Result } from "effect";
import { databaseTypes } from "./database-timestamps";

const roundTrip = (value: Date | number, oid: number = PgTypes.OID.timestamp) => {
  const bytes = Result.getOrThrow(PgTypes.encode(value, oid, databaseTypes));
  return Result.getOrThrow(PgTypes.decode(bytes, oid, 1, databaseTypes));
};

describe("UTC PostgreSQL timestamps", () => {
  it("decodes stored timestamps without applying the process timezone", () => {
    expect(roundTrip(new Date("2026-11-09T17:52:41.328Z"))).toEqual(
      new Date("2026-11-09T17:52:41.328Z"),
    );
  });

  it("keeps expired rate-limit windows expired after decoding", () => {
    const lastRequest = roundTrip(new Date("2026-11-09T17:52:41.328Z"));
    const windowStart = new Date("2026-11-09T18:15:15.293Z");
    expect(lastRequest).toBeInstanceOf(Date);
    expect(Number(lastRequest)).toBeLessThan(windowStart.getTime());
  });

  it("preserves PostgreSQL infinity values", () => {
    for (const oid of [PgTypes.OID.timestamp, PgTypes.OID.timestamptz]) {
      expect(roundTrip(Infinity, oid)).toBe(Infinity);
      expect(roundTrip(-Infinity, oid)).toBe(-Infinity);
    }
  });
});
