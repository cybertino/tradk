import { createHash } from 'node:crypto';

/**
 * Every name in the database is in snake_case, so all packages look the same
 * there and nothing needs quoting in SQL.
 */
const SNAKE_CASE = /^[a-z][a-z0-9]*(_[a-z0-9]+)*$/;

/** `categoryId` → `category_id`, `imageURLSmall` → `image_url_small`. */
export function snakeCase(name: string): string {
  return name
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/([A-Z])([A-Z][a-z])/g, '$1_$2')
    .toLowerCase();
}

/** Fails unless `name` is in snake_case; `where` names its source for the message. */
export function checkDatabaseName(name: string, where: string): void {
  if (SNAKE_CASE.test(name)) {
    return;
  }

  const suggestion = suggestName(name);
  const hint = SNAKE_CASE.test(suggestion)
    ? `Use "${suggestion}".`
    : 'It has to start with a letter and contain only lowercase letters, digits and _.';

  throw new Error(
    `${where}: the database name "${name}" must be in snake_case. ${hint}`,
  );
}

/** The closest valid name: `order-Items` → `order_items`. */
function suggestName(name: string): string {
  return snakeCase(name)
    .split(/[^a-z0-9]+/)
    .filter((word) => word !== '')
    .join('_');
}

// ---------------------------------------------------------------------------
// Extensions: names in another package's table
// ---------------------------------------------------------------------------

/** Postgres's limit; longer names are shortened with a hash. */
const MAX_NAME = 63;

/** Whether an extension can use `prefix`: it's a key in code, and starts database names. */
export function isPrefix(prefix: unknown): prefix is string {
  return typeof prefix === 'string' && /^[a-z][a-zA-Z0-9]*$/.test(prefix);
}

/** A column of an extension: `rev` and `similarId` make `rev_similar_id`. */
export function extensionColumnName(prefix: string, name: string): string {
  return `${snakeCase(prefix)}_${snakeCase(name)}`;
}

/**
 * A constraint of an extension: `products_similar_id_fkey` is
 * `rev_products_similar_id_fkey`. It depends only on the name in the plugin's
 * migration, so it stays the same when the core renames the table. A name
 * that's too long gets a stable hash instead of its tail.
 */
export function extensionConstraintName(prefix: string, name: string): string {
  const full = `${snakeCase(prefix)}_${name}`;

  if (full.length <= MAX_NAME) {
    return full;
  }

  const hash = createHash('sha1').update(full).digest('hex').slice(0, 8);

  return `${full.slice(0, MAX_NAME - hash.length - 1)}_${hash}`;
}
