# SDK browser tests

From `packages/sdk`:

```sh
bunx playwright install chromium
bun run test:e2e
```

Playwright exercises the SDK's sign-in, account and organization components
in Chromium using Vite fixtures and controlled HTTP responses.
The Paraglide Vite plugin generates fixture translations under ignored `tmp/`
without changing the application's generated runtime.

The repository root also forwards `bun run test:e2e` to this package.
Playwright retains traces and screenshots on failure under `test-results/`.
