import * as BunServices from "@effect/platform-bun/BunServices";
import { Config, Effect, FileSystem, Path } from "effect";
// oxlint-disable-next-line krak-stack/no-runtime-imports -- Match the host's temporary directory used by local sign-in tools.
import { tmpdir } from "node:os";
import { nodeEnvironment } from "@/lib/server-config";

export const writeLocalOtp = async (email: string, type: string, otp: string) => {
  if (nodeEnvironment() === "production") return;
  await Effect.runPromise(
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const directory = yield* Config.String("AUTH_LOCAL_OTP_DIRECTORY").pipe(
        Config.withDefault(path.resolve(tmpdir(), "krakstack-auth-otp")),
      );
      if (!directory) return;
      yield* fs.makeDirectory(directory, { mode: 0o700, recursive: true });
      yield* fs.writeFileString(
        path.resolve(directory, `${encodeURIComponent(email.toLowerCase())}.${type}.txt`),
        otp,
        { mode: 0o600 },
      );
    }).pipe(Effect.provide(BunServices.layer)),
  );
};
