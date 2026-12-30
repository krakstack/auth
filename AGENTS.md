# KrakStack Auth

Read `AGENTS.md` and `AGENTS.effect-ui.md` in the `@krakstack` reference, or use the [shared guide on GitHub](https://github.com/krakcons/krakstack/blob/main/AGENTS.md). Read `PROJECT_AGENTS.md` if present. Local rules take precedence.

- The site uses Effect UI HTML and `Route.union`. The SDK ships both React and Effect UI HTML components. See [Agent references](docs/agents.md) and the applicable renderer guide in `@krakstack` when changing SDK components.
- Use the auth provider's Effect UI queries and commands for shared SDK session and organization state. Use UiHttpApi queries and commands in service client directories for other server state.
- Database row schemas and Effect SQL migrations live in `src/db/`.
- The application MCP is served at `/api/mcp` and uses `@krak-stack/httpapi-mcp`.
- Use Bun 1.5.0's `bun check` for TypeScript changes when practical.
