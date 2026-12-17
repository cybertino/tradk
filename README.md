# Tradk

A modular commerce platform. A core (e.g. a shop) brings tables, actions and
migrations, and plugins extend them. Your app picks the core and the plugins, and
serves its own endpoints with its own framework.

## Packages

- `@tradk/framework` — `defineCore()`, `definePlugin()` and `defineAction()` for authors, `createTradk()` for apps
- `@tradk/db` — tables, relations, queries and migrations; `@tradk/postgres` is its Postgres driver
- `@tradk/fastify` — Fastify plugins: an execution context for each request, and the routes of a contract
- `@tradk/next` — the routes of a contract as a Next.js route handler
- `@tradk/api` — contracts: `defineRoute()`, a typed client, and `implement()` for the server
- `@tradk/cli` — `tradk`: generates and applies migrations
- `@tradk/shop` — the shop core
- `@tradk/admin-react` — the admin's UI: pages, navigation and a registry of replaceable components (prototype)
- `@tradk/shop-api` — the shop's HTTP API (prototype): `/app` for its visitors and `/admin` for its staff. Both are
  contracts without server code, with ready-made handlers in `/app/server` and `/admin/server`
- `@tradk/shop-admin` — the admin's pages for the shop (prototype: products, orders and customers)
- `@tradk/loyalty` — an example plugin: a column, what it adds to an action, and its component for the admin in `/react`

`apps/demo-shop` is a whole shop in one Next.js app: its pages, its admin, both
APIs and their contracts (`src/contract`). If your server is an app of its own,
keep the contracts there and let the other apps import them.

```bash
pnpm test:db
pnpm build
pnpm --filter @tradk/demo-shop db
pnpm dev
```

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
