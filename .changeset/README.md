# SDK release notes

Use Changesets for changes to the published `@krak-stack/auth` SDK. Release notes
and the generated `packages/sdk/CHANGELOG.md` are tracked in Git. The private auth
application is not versioned or published by Changesets.

## Record a change

Run `bun run changeset`, select `@krak-stack/auth`, choose a patch, minor, or major
bump, and describe the consumer-facing change. Commit the generated Markdown file
in this directory with the implementation. Do not manually bump the SDK version.

## Prepare a release

From the repository root:

```sh
bun run changeset status
bun run version:packages
bun install
bun --cwd packages/sdk check
bun run test -- packages/sdk/src/components/auth-atoms.test.ts
```

`version:packages` consumes pending changesets, updates `packages/sdk/package.json`,
and generates the SDK changelog. Review and commit those changes together with
`bun.lock`. Run any additional focused tests required by the pending changes.

After versioning, the release notes have been consumed. Until the release changes
are committed, `changeset status` may report changed packages without changesets.
Do not add another version bump or an empty changeset to silence that warning;
review and commit the prepared release instead.

## Publish to npm

Merge the reviewed version bump into `main`. The [Publish auth SDK workflow](../.github/workflows/auth-release.yml)
checks that the stable version increased and is newer than npm's `latest`.
It builds the SDK through `prepack`, checks the tarball with `npm publish --dry-run`,
then publishes that same tarball with provenance. An unchanged or already
published version is skipped.

To retry a failed publish, run **Publish auth SDK** from GitHub Actions on `main`.
Verify the result with `npm view @krak-stack/auth@latest version`.

The npm trusted publisher for `@krak-stack/auth` must allow publishing from
`krakstack/auth`, workflow `auth-release.yml`, environment `npm-auth`.
Restrict that GitHub environment to the `main` branch. No npm token is needed.
