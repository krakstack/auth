import { PgTypes } from "@effect/sql-pg";
import { Result } from "effect";

// Keep pg's numeric infinity sentinels. Effect's default decoder loses their
// sign by returning an invalid Date. Ordinary timestamps use its UTC codec.
export const databaseTypes = PgTypes.makeRegistry();
for (const oid of [PgTypes.OID.timestamp, PgTypes.OID.timestamptz]) {
  databaseTypes.register(oid, {
    encode: (value) => PgTypes.encode(value, oid),
    decode: (bytes) => {
      if (bytes.byteLength === 8) {
        const micros = new DataView(bytes.buffer, bytes.byteOffset, 8).getBigInt64(0);
        if (micros === 0x7fffffffffffffffn) return Result.succeed(Infinity);
        if (micros === -0x8000000000000000n) return Result.succeed(-Infinity);
      }
      return PgTypes.decode(bytes, oid, 1);
    },
  });
}
