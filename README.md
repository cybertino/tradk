# Tradk

Minimal PoC scaffold per [docs/tradk-architecture-plan.md](docs/tradk-architecture-plan.md) (stage 1):
core Drizzle schema + Fastify bootstrap + one manually-wired module.

## Structure

- `packages/core` — `@tradk/core`: country-independent schema (Order/Product/Customer/Payment/Inventory), module contract, `defineConfig`
- `apps/server` — Fastify app: loads `tradk.config.ts`, merges modules, boots HTTP server

## Setup

```bash
pnpm install
cp apps/server/.env.example apps/server/.env
docker compose up -d postgres

pnpm db:generate   # generate SQL migrations from the core schema
pnpm db:migrate    # apply them

pnpm dev           # start the server
```

Then:

```bash
curl http://localhost:3000/health
curl "http://localhost:3000/example/greet?name=tradk"
```

## Status

Stage 1 (PoC) only — no module loader, CLI, or country packages yet.
