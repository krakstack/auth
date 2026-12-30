import { BunRuntime, BunServices } from "@effect/platform-bun";
import { Data, Effect, FileSystem, Path, Stdio, Stream } from "effect";
import { ChildProcess, ChildProcessSpawner } from "effect/process";

class CompilationError extends Data.TaggedError("CompilationError")<{ code: number }> {}

const build = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
  const root = yield* path.fromFileUrl(new URL(".", import.meta.url));
  const dist = path.resolve(root, "dist");
  const staging = path.resolve(dist, ".emit");
  yield* fs.remove(staging, { recursive: true, force: true });
  const tsc = yield* spawner.spawn(
    ChildProcess.make("bun", ["x", "tsc", "-p", "tsconfig.build.json"], {
      cwd: root,
      stdout: "inherit",
      stderr: "inherit",
    }),
  );
  const code = yield* tsc.exitCode;
  if (code !== 0) return yield* new CompilationError({ code });

  // Assemble and validate the whole output before replacing the previous build.
  const outputRoot = path.resolve(staging, "packages/sdk/src");
  const appOutput = path.resolve(outputRoot, "_ui");
  yield* fs.rename(path.resolve(staging, "src"), appOutput);
  const aliasTargets = new Set<string>();
  for (const file of yield* fs.glob("**/*.{js,d.ts}", { root: outputRoot })) {
    const output = path.resolve(outputRoot, file);
    const source = yield* fs.readFileString(output);
    const rewritten = source.replace(
      /(["'])@\/([\w/-]+)\1/g,
      (_, quote: string, specifier: string) => {
        const absolute = path.resolve(appOutput, `${specifier}.js`);
        aliasTargets.add(absolute);
        const target = path.relative(path.dirname(output), absolute);
        return `${quote}${target.startsWith(".") ? target : `./${target}`}${quote}`;
      },
    );
    if (rewritten !== source) yield* fs.writeFileString(output, rewritten);
  }
  for (const target of aliasTargets) yield* fs.access(target);
  for (const entry of yield* fs.readDirectory(dist)) {
    if (entry !== ".emit")
      yield* fs.remove(path.resolve(dist, entry), { recursive: true, force: true });
  }
  for (const entry of yield* fs.readDirectory(outputRoot)) {
    yield* fs.rename(path.resolve(outputRoot, entry), path.resolve(dist, entry));
  }
  yield* fs.remove(staging, { recursive: true, force: true });
}).pipe(Effect.scoped);

const main = Effect.gen(function* () {
  const args = yield* Stdio.Stdio.use((stdio) => stdio.args);
  if (!args.includes("--watch")) return yield* build;

  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const root = yield* path.fromFileUrl(new URL(".", import.meta.url));
  const sources = ["src", "../../src/components/effectcn", "../../src/lib"];
  yield* Stream.mergeAll(
    sources.map((source) => fs.watch(path.resolve(root, source), { recursive: true })),
    { concurrency: "unbounded" },
  ).pipe(
    Stream.debounce("50 millis"),
    Stream.prepend([null]),
    Stream.runForEach(() => build.pipe(Effect.catchCause(Effect.logError))),
  );
});

BunRuntime.runMain(main.pipe(Effect.provide(BunServices.layer)));
