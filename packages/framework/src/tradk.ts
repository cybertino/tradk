import {
  bindExtension,
  bindNamespace,
  extendTables,
  getTableConfig,
  getTableName,
  snakeCase,
  type AnyTableClass,
  type AnyTableExtension,
  type ColumnGroup,
  type DbDriver,
  type MigrationList,
  type PackageMigrations,
} from '@tradk/db';

import type { AnyAction } from './action.js';
import { runExecution, type InstalledExtension } from './context.js';
import type { Core } from './core.js';
import type { ActionExtension, PluginDefinition } from './plugin.js';
import type { AppActions, AppPlugins, AppTables, Plugins } from './types.js';

export interface TradkOptions<C extends Core, P extends Plugins<C>> {
  db: DbDriver;
  core: C;
  /** By the key the app uses for each: in code (`order.delivery`) and in the database. */
  plugins?: P;
}

/** A plugin's definition, with the app's key for it. */
interface InstalledPlugin {
  key: string;
  definition: PluginDefinition;
}

/** A core with the app's plugins, and their database. Knows nothing about HTTP. */
export class Tradk<C extends Core, P extends Plugins<C>> {
  /** The core's tables, with the plugins' columns under their keys. */
  readonly tables: AppTables<C, P>;
  /** The core's actions, which also take the plugins' data and return what they add. */
  readonly actions: AppActions<C, P>;
  /** The plugins' own tables and actions. */
  readonly plugins: AppPlugins<P>;

  private readonly installed: InstalledPlugin[];
  private readonly extensions: Map<AnyAction, InstalledExtension[]>;
  /** The app's tables in place of the core's, in the actions' queries. */
  private readonly appTables: Map<AnyTableClass, AnyTableClass>;

  /** @internal Use `createTradk()`. */
  constructor(private readonly options: TradkOptions<C, P>) {
    const { core } = options;

    this.installed = definePlugins(core, options.plugins ?? {});

    bindNamespaces(core, this.installed);
    checkPlugins(core, this.installed);

    this.tables = appTables(core, this.installed) as AppTables<C, P>;
    this.appTables = replacedTables(core.tables, this.tables);
    this.extensions = actionExtensions(core, this.installed);
    this.actions = core.actions as AppActions<C, P>;
    this.plugins = ownParts(this.installed) as AppPlugins<P>;
  }

  /**
   * Only connects to the database, for an app whose migrations are applied when
   * it's deployed (`tradk migration apply`), e.g. on Next.js. Can be repeated.
   */
  connect(): void {
    this.options.db.connect();
  }

  /** Connects to the database and applies the pending migrations of the core and the plugins. */
  async start(): Promise<void> {
    const { db } = this.options;

    this.connect();

    for (const migration of await db.applyMigrations(this.migrations())) {
      console.log(`Applied ${migration.package}/${migration.id}`);
    }
  }

  /** Disconnects from the database. Stop the server first, so no request needs it. */
  async stop(): Promise<void> {
    await this.options.db.disconnect();
  }

  /** Runs `fn` in a context, which the actions it calls (and awaits) use. */
  run<R>(fn: () => R): R {
    const execution = {
      context: { db: this.options.db.createContext(this.appTables) },
      extensionsOf: (action: AnyAction) => this.extensions.get(action) ?? [],
    };

    return runExecution(execution, fn);
  }

  /**
   * The migrations of the core and the plugins, with the app's keys: what
   * `start()` applies, and `tradk migration apply`.
   */
  migrations(): PackageMigrations[] {
    const { core } = this.options;
    const own = core.migrations
      ? [{ ...core.migrations, namespace: core.name }]
      : [];

    const plugins = this.installed.flatMap(({ key, definition }) =>
      definition.migrations
        ? [pluginMigrations(key, definition.migrations)]
        : [],
    );

    return [...own, ...plugins];
  }
}

/**
 *   export const tradk = createTradk({ db: usePostgres({ ... }), core: shop, plugins: { delivery } });
 *
 *   await tradk.start();
 */
export function createTradk<C extends Core, P extends Plugins<C> = {}>(
  options: TradkOptions<C, P>,
): Tradk<C, P> {
  return new Tradk(options);
}

// ---------------------------------------------------------------------------
// Assembling
// ---------------------------------------------------------------------------

function definePlugins(core: Core, plugins: Plugins): InstalledPlugin[] {
  return Object.entries(plugins).map(([key, plugin]) => ({
    key,
    definition: plugin(core),
  }));
}

/** Each plugin's own tables are in a namespace of its own, named by its key. */
function bindNamespaces(core: Core, plugins: InstalledPlugin[]): void {
  bindNamespace(Object.values(core.tables), core.name);

  for (const { key, definition } of plugins) {
    bindNamespace(Object.values(definition.tables ?? {}), snakeCase(key));
  }
}

/** The core's tables with the plugins' columns, or as they are if there are none. */
function appTables(
  core: Core,
  plugins: InstalledPlugin[],
): Record<string, AnyTableClass> {
  const groups: Record<string, Record<string, ColumnGroup>> = {};

  for (const { key, definition } of plugins) {
    for (const [name, extension] of Object.entries(
      extendedTables(definition),
    )) {
      groups[name] = { ...groups[name], [key]: bindExtension(extension!, key) };
    }
  }

  return Object.keys(groups).length > 0
    ? extendTables(core.tables, groups)
    : core.tables;
}

/** Each of the core's tables that has the plugins' columns in the app, and the app's. */
function replacedTables(
  core: Record<string, AnyTableClass>,
  app: Record<string, AnyTableClass>,
): Map<AnyTableClass, AnyTableClass> {
  const replaced = Object.entries(core).filter(
    ([name, model]) => app[name] !== model,
  );

  return new Map(replaced.map(([name, model]) => [model, app[name]!]));
}

function actionExtensions(
  core: Core,
  plugins: InstalledPlugin[],
): Map<AnyAction, InstalledExtension[]> {
  const extensions = new Map<AnyAction, InstalledExtension[]>();

  for (const [name, action] of Object.entries(core.actions)) {
    const installed = plugins.flatMap(({ key, definition }) => {
      const extension = extendedActions(definition)[name];

      return extension ? [{ key, extension }] : [];
    });

    extensions.set(action, installed);
  }

  return extensions;
}

function ownParts(plugins: InstalledPlugin[]): Record<string, unknown> {
  return Object.fromEntries(
    plugins.map(({ key, definition: { tables = {}, actions = {} } }) => [
      key,
      { tables, actions },
    ]),
  );
}

function pluginMigrations(
  key: string,
  migrations: MigrationList,
): PackageMigrations {
  return { ...migrations, namespace: snakeCase(key), key };
}

function extendedTables(
  definition: PluginDefinition,
): Record<string, AnyTableExtension | undefined> {
  return definition.extend?.tables ?? {};
}

function extendedActions(
  definition: PluginDefinition,
): Record<string, ActionExtension | undefined> {
  return definition.extend?.actions ?? {};
}

// ---------------------------------------------------------------------------
// Checks
// ---------------------------------------------------------------------------

function checkPlugins(core: Core, plugins: InstalledPlugin[]): void {
  for (const plugin of plugins) {
    checkExtendedParts(core, plugin);
    checkCoreCopy(core, plugin);
    checkMigrations(plugin);
  }
}

function checkExtendedParts(
  core: Core,
  { key, definition }: InstalledPlugin,
): void {
  for (const name of Object.keys(extendedTables(definition))) {
    if (!core.tables[name]) {
      throw new Error(
        `The plugin "${key}" extends the table "${name}", which "${core.name}" doesn't have.`,
      );
    }
  }

  for (const name of Object.keys(extendedActions(definition))) {
    if (!core.actions[name]) {
      throw new Error(
        `The plugin "${key}" extends the action "${name}", which "${core.name}" doesn't have.`,
      );
    }
  }
}

/** The plugin's tables import the core, so with two copies installed they'd use tables the app doesn't. */
function checkCoreCopy(core: Core, { key, definition }: InstalledPlugin): void {
  const extended = Object.entries(extendedTables(definition));
  const extendsOther = extended.some(
    ([name, extension]) => extension!.extendedTable !== core.tables[name],
  );

  if (extendsOther || referencesOtherTables(core, definition)) {
    throw new Error(
      `The plugin "${key}" uses tables that aren't this app's "${core.name}". Either two copies of its package ` +
        "are installed (it should be the plugin's peer dependency), or the plugin is for another core.",
    );
  }
}

function referencesOtherTables(
  core: Core,
  definition: PluginDefinition,
): boolean {
  const own = Object.values(definition.tables ?? {}).map(
    (model) => model.table,
  );
  const known = new Set([
    ...Object.values(core.tables).map((model) => model.table),
    ...own,
  ]);
  const referenced = own.flatMap((table) =>
    getTableConfig(table).foreignKeys.flatMap((key) => key.foreignColumns),
  );

  return referenced.some((column) => !known.has(column.table!));
}

function checkMigrations({ key, definition }: InstalledPlugin): void {
  const tables = Object.values(definition.tables ?? {});
  const extended = Object.values(extendedTables(definition)).map(
    (extension) => extension!.extendedTable,
  );
  const names = [...tables, ...extended].map((model) =>
    getTableName(model.table),
  );

  if (names.length > 0 && !definition.migrations) {
    throw new Error(
      `The plugin "${key}" has no migrations, but needs them for: ${names.join(', ')}.`,
    );
  }
}
