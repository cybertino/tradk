# Tradk

A modular commerce platform. A core (e.g. a shop) brings tables, actions and
migrations, and plugins extend them. Your app picks the core and the plugins, and
serves its own endpoints with its own framework.

## Packages

- `@tradk/framework` — `defineCore()`, `definePlugin()` and `defineAction()` for authors, `createTradk()` for apps
- `@tradk/db` — tables, relations, queries and migrations; `@tradk/postgres` is its Postgres driver
- `@tradk/fastify` — Fastify plugin: an execution context for each request
- `@tradk/cli` — `tradk`: generates and applies migrations
- `@tradk/shop` — the shop core

`apps/sandbox` is an example app on Fastify.

## Development

```bash
pnpm install
pnpm build
```

Tests need a Postgres in Docker:

```bash
pnpm test:db
pnpm test
```

Open work is in [docs/todo.md](docs/todo.md).
