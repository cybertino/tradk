# Tradk

A modular commerce platform. A core (e.g. a shop) brings tables, actions and
migrations, and plugins extend them. Your app picks the core and the plugins, and
serves its own endpoints with its own framework.

## Packages

- `@tradk/framework` — `defineCore()`, `definePlugin()` and `defineAction()` for authors, `createTradk()` for apps
- `@tradk/db` — tables, relations, queries and migrations; `@tradk/postgres` is its Postgres driver
- `@tradk/fastify` — Fastify plugins: an execution context for each request, and the routes of a contract
- `@tradk/next` — the routes of a contract as a Next.js route handler
- `@tradk/api` — contracts: `defineRoute()`, a typed client (`createClient()`), and `createApi()` and `defineHandlers()` for the server
- `@tradk/cli` — `tradk`: generates and applies migrations, and previews emails and PDFs
- `@tradk/assets` — the shop's files, by default in a local directory ([docs](docs/assets.md)); `@tradk/assets-s3` keeps
  them in Amazon S3, and `@tradk/assets-sharp` makes smaller versions of images
- `@tradk/pdf` — the app's PDFs, made of templates ([docs](docs/pdf.md)); `@tradk/pdf-react` makes them of React
  components, and `@tradk/pdf-preview` is the page of `tradk pdf dev`
- `@tradk/template-preview` — what the pages of `tradk email dev` and `tradk pdf dev` have in common
- `@tradk/email-log` — a plugin that remembers the emails that were sent
- `@tradk/email` — the app's emails, sent by its worker ([docs](docs/emails.md)); `@tradk/email-smtp` sends them
  through a mail server, `@tradk/email-ses` with Amazon SES, and `@tradk/email-preview` is the page of `tradk email dev`
- `@tradk/sms` — the app's SMS, sent by its worker ([docs](docs/sms.md)); `@tradk/sms-aws` sends them with AWS,
  and `@tradk/sms-log` is a plugin that remembers them
- `@tradk/shop` — the shop core
- `@tradk/admin-react` — the admin's UI: pages, navigation and the app's components for its slots (prototype)
- `@tradk/shop-admin` — the admin's pages for the shop (prototype: products, orders and customers) in `/react`,
  and the routes they call in `/routes`: a start for the app's contract
- `@tradk/loyalty` — an example plugin: a column, what it adds to an action, and its component for the admin in `/react`

Contracts, the server that implements them, the admin and the shop's pages are
the app's own: any of them can change. Cores give actions that do as much as they
can, also lists and searches, which return the plugins' columns too. Packages
give tools and presets to start from.

A core's code is grouped by feature (`packages/shop/src/features/orders`), and
each feature by kind:

- `tables/` — its tables
- `actions/` — its actions: the app calls them and plugins extend them
- `internal/` — actions that only its own actions call, e.g. `lockQuote()`: the
  core doesn't export them
- `utils/` — functions without the database, e.g. `problemOf()`

`shared/` has what several features use, grouped the same way.

`apps/demo-shop` is a whole shop in one Next.js app: its pages, its admin, both
APIs (`src/server`) and their contracts (`src/contract`). If your server is an app
of its own, keep the contracts there and let the other apps import them.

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
