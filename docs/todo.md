# TODO

Open work on the data layer (`@tradk/db`, `@tradk/postgres`) and the module
system (`@tradk/core`). Grouped by area; "Decide" items are open questions,
not tasks.

## Queries (`@tradk/db`)

- [ ] **Load relations in `.with()`.** Fully typed, but running a query with
      `.with()` throws "not implemented yet". Build it from
      `getRelations()` and Kysely's `jsonArrayFrom` / `jsonObjectFrom`
      (one query, nested subqueries). These helpers are dialect-specific
      (`kysely/helpers/postgres`, `/mysql`, `/sqlite`), so the dialect
      package has to provide them. Must cover `one`, `many`, `inverseOf` and
      `through` (many-to-many via a join table), and nested `with`.
- [ ] **`db.delete(source).where(...)`**, with `returning()` like insert/update.
- [ ] **Join along a relation**: `db.query(Order).join((o) => o.customer)`,
      taking the join condition from the model instead of writing `on`.
- [ ] **`rightJoin` / `fullJoin`** (they make the tables *before* them nullable).
- [ ] **Left join + nested `select` shape**: when there's no match, a nested
      object like `{ customer: { name } }` comes back as `{ name: null }`
      rather than `null`.
- [ ] **Aggregates** for `groupBy`: `count`, `sum`, `avg`, `min`, `max`
      helpers usable in `.select()`.
- [ ] **Nested transactions**: `db.transaction()` inside a transaction
      currently joins the outer one. Consider savepoints.
- [ ] **Dialect-specific features**: `returning()`, `onConflictDoNothing()` /
      `onConflictDoUpdate()` and `upsert()` use Postgres/SQLite syntax. MySQL
      has no `RETURNING`, and upserts there are
      `ON DUPLICATE KEY UPDATE col = VALUES(col)` without a conflict target
      (`.on()` would be ignored). Gate / translate per dialect once another
      dialect exists.

## Verification

- [ ] **Run against a real database.** So far only generated SQL was checked
      (`toSQL()`); execution, `returning()`, transactions and the value
      decoders are untested. `docker-compose.yml` already has a Postgres 16
      service (`docker compose up postgres`).
- [ ] **Automated tests** for the builders (SQL output and types), instead of
      the throwaway scripts used so far. Include the model internals: one
      table per class, subclasses sharing the parent's table, self-references,
      models in files that import each other (both load orders).

## Columns and values (`@tradk/postgres`, `@tradk/db`)

- [ ] **`uuid().defaultRandom()`** → `DEFAULT gen_random_uuid()` (now possible
      with `sql`). Removes the manual `id: crypto.randomUUID()` in
      `createCustomer` (marked "has to be automatic").
- [ ] **Factory options**: `varchar({ length })`, `numeric({ precision, scale })`,
      `timestamp({ withTimezone })`.
- [ ] **Decoder caveats**:
  - `bigint` / `numeric` / `decimal` are decoded to `number`; values above
    2^53 lose precision. Consider a `string` or `bigint` mode.
  - `money` is parsed from the server's locale format (e.g. `$1,234.56`).
  - `date` is kept as a `'YYYY-MM-DD'` string from a local-midnight `Date`;
    check timezone behaviour.
- [ ] **More column types**: `bytea`, `interval`, `json` / `jsonb` (with
      `$type<T>()`), arrays, enums, and the commented-out types in
      `columnSchemas.ts`.
- [ ] **Decide: database column names.** Without an explicit name, the DB name
      is the key (`"customerId"`). Either always pass names
      (`uuid('customer_id')`) or add an automatic camelCase → snake_case
      option.

## Models, tables and constraints

- [ ] **Decide: index / constraint names.** In models, a constraint field
      without a name is named `<table>_<field>` (`orders_byCustomer`), which
      changes if the field is renamed. Decide whether that's acceptable for
      migrations or names should be required.
- [ ] **`defineTable()` + table methods** (`table.index([...])`) still exist as
      the lower-level API next to models. Decide whether to keep them public.
      There, a self-referencing `.references()` needs an explicit return type
      (`.references((): AnyColumn => nodes.id)`); in models it doesn't.
- [ ] Table class field checks that only happen when the class is first read
      (not at compile time): a constraint using another model's column, a
      relation declared before its column, a subclass adding columns.
- [ ] A subclass's column fields are separate objects bound to the parent's
      table. A composite foreign key declared only in a subclass would not
      match by identity; subclasses are meant to add relations only.

## Relations and models

- [ ] **Many-to-many example in `core`**: add `Product` and an `OrderItem`
      join model, with
      `many(() => Product).through(columnsOf(OrderItem).orderId, columnsOf(OrderItem).productId)`.
      (Parked; `.through()` itself is implemented.)
- [ ] Some relation checks only happen at startup / when relations resolve
      (`getRelations()`), not at compile time: `one(() => X, column)`
      with a column of another table, a column with no foreign key and no
      matching primary key, and relation keys that clash with column names.
      Make sure they run early (e.g. when the app starts), not on first query.

## Migrations

- [ ] **Generate DDL** (`CREATE TABLE`, indexes, foreign keys) from
      `getTableConfig()`, e.g. with Kysely's schema builder.
- [ ] **Decide: schema diffing.** Kysely only runs migrations; generating them
      from changes needs our own diffing or a separate tool.

## Modules (`@tradk/core`)

- [ ] **Runtime for the module system.** Only types exist: nothing creates an
      `FnContext`, and `use` / `addHookTo` have no
      implementation (hooks are no-ops).
- [ ] **Decide: what `packages/module` is for** (currently empty) and whether
      the module tools in `core/src/tools` move there.

## Cleanup

- [ ] `DbEngine` in `packages/db/src/dbEngine.ts` is an empty, unused class.
- [ ] The `"./schema"` export in the `db` / `postgres` / `module`
      `package.json` files points to `dist/schema.js`, which doesn't exist.
