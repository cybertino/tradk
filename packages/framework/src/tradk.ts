import {
  bindExtension,
  bindNamespace,
  extendTables,
  getTableConfig,
  getTableName,
  snakeCase,
  TRADK_NAMESPACE,
  type AnyTableClass,
  type AnyTableExtension,
  type ColumnGroup,
  type DbDriver,
  type MigrationList,
  type PackageMigrations,
} from '@tradk/db';

import type { AnyAction } from './action.js';
import {
  currentExecution,
  runExecution,
  type InstalledExtension,
  type InstalledHandler,
} from './context.js';
import type { Core } from './core.js';
import type { Event, EventHandler } from './event.js';
import type { Job } from './jobs/job.js';
import { systemMigrations } from './jobs/jobsTable.js';
import { Outbox } from './jobs/outbox.js';
import type { JobQueue } from './jobs/queue.js';
import { work, type WorkOptions } from './jobs/worker.js';
import { warnOfPendingMigrations } from './pendingMigrations.js';
import type {
  ActionExtension,
  EventHandlers,
  PluginDefinition,
} from './plugin.js';
import type { AppActions, AppPlugins, AppTables, Plugins } from './types.js';

export interface TradkOptions<C extends Core, P extends Plugins<C>> {
  db: DbDriver;
  core: C;
  /** By the key the app uses for each: in code (`order.delivery`) and in the database. */
  plugins?: P;
  /** The app's handlers of the core's events, which run after the plugins'. */
  on?: EventHandlers<C>;
  /** The app's own jobs, by their names in the queue. */
  jobs?: Record<string, Job>;
  /** Where jobs go to the workers. The table `tradk.jobs` by default. */
  queue?: JobQueue;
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
  private readonly handlers: Map<Event, InstalledHandler[]>;
  /** Each job by its name in the queue. */
  private readonly jobs: Map<string, Job>;
  private readonly jobNames: Map<Job, string>;
  private readonly outbox: Outbox;
  private resentAtStart = false;
  private checkedMigrations = false;
  /** The app's tables in place of the core's, in the actions' queries. */
  private readonly appTables: Map<AnyTableClass, AnyTableClass>;

  /** @internal Use `createTradk()`. */
  constructor(private readonly options: TradkOptions<C, P>) {
    const { core } = options;

    this.installed = definePlugins(core, options.plugins ?? {});

    bindNamespaces(core, this.installed);
    checkPlugins(core, this.installed);
    checkHandlers(core, 'The app', appHandlers(options));

    this.tables = appTables(core, this.installed) as AppTables<C, P>;
    this.appTables = replacedTables(core.tables, this.tables);
    this.extensions = actionExtensions(core, this.installed);
    this.handlers = eventHandlers(core, this.installed, appHandlers(options));
    this.jobs = jobsByName(core, this.installed, options.jobs ?? {});
    this.jobNames = new Map([...this.jobs].map(([name, job]) => [job, name]));
    this.outbox = new Outbox(
      () => this.options.db.createContext(),
      options.queue,
    );
    this.actions = core.actions as AppActions<C, P>;
    this.plugins = ownParts(this.installed) as AppPlugins<P>;
  }

  /**
   * Only connects to the database, for an app whose migrations are applied when
   * it's deployed (`tradk migration apply`), e.g. on Next.js. Can be repeated.
   * Unless `NODE_ENV` is `production`, it warns about those that aren't.
   */
  connect(): void {
    this.options.db.connect();
    this.checkMigrations();
    this.resendAtStart();
  }

  /** Connects to the database and applies the pending migrations of the core and the plugins. */
  async start(): Promise<void> {
    const { db } = this.options;

    db.connect();

    for (const migration of await db.applyMigrations(this.migrations())) {
      console.log(`Applied ${migration.package}/${migration.id}`);
    }

    // The outbox is a table of the migrations
    this.resendAtStart();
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
      handlersOf: (event: Event) => this.handlers.get(event) ?? [],
      jobName: (job: Job) => this.jobName(job),
      outbox: this.outbox,
    };

    return runExecution(execution, fn);
  }

  /**
   * Runs as a worker: takes the jobs that actions enqueued and runs them,
   * until `signal` aborts. Connect (or start) first.
   */
  work(options: WorkOptions): Promise<void> {
    return work(
      {
        db: this.options.db.createContext(),
        queue: this.options.queue,
        outbox: this.outbox,
        jobs: this.jobs,
        runJob: (job, payload, run) =>
          this.run(async () => job.handler(currentContext(), payload, run)),
      },
      options,
    );
  }

  /**
   * Sends what's left in the outbox to the external queue: jobs that a
   * crash or a failed send left there. Returns how many. The app does it when
   * it connects, now and then as it sends jobs, and the worker all along;
   * call it on a schedule if the app can be idle long and jobs must go.
   */
  resendJobs(): Promise<number> {
    return this.outbox.resend();
  }

  /** Once per process, in the background. */
  private checkMigrations(): void {
    if (this.checkedMigrations || process.env.NODE_ENV === 'production') {
      return;
    }

    this.checkedMigrations = true;

    void warnOfPendingMigrations(this.options.db, this.migrations());
  }

  /** Once per process, in the background: what a crash left in the outbox. */
  private resendAtStart(): void {
    if (this.resentAtStart || !this.options.queue) {
      return;
    }

    this.resentAtStart = true;

    void this.outbox.resendInPassing();
  }

  private jobName(job: Job): string {
    const name = this.jobNames.get(job);

    if (!name) {
      throw new Error(
        "The job isn't listed in the `jobs` of the core, a plugin or the app.",
      );
    }

    return name;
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

    return [systemPackage(), ...own, ...plugins];
  }
}

/**
 *   export const tradk = createTradk({ db: usePostgres({ ... }), core: shop, plugins: { delivery }, on: { ... } });
 *
 *   await tradk.start();
 */
export function createTradk<C extends Core, P extends Plugins<C> = {}>(
  options: TradkOptions<C, P>,
): Tradk<C, P> {
  return new Tradk(options);
}

function currentContext() {
  return currentExecution().context;
}

// ---------------------------------------------------------------------------
// Assembling
// ---------------------------------------------------------------------------

/** The framework's own tables (the job queue's). */
function systemPackage(): PackageMigrations {
  return {
    ...systemMigrations,
    namespace: TRADK_NAMESPACE,
    system: true,
  };
}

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

/** Each event's handlers: the plugins', in the app's order, then the app's. */
function eventHandlers(
  core: Core,
  plugins: InstalledPlugin[],
  app: Record<string, EventHandler | undefined>,
): Map<Event, InstalledHandler[]> {
  const owners = [
    ...plugins.map(({ key, definition }) => ({
      owner: `The plugin "${key}"`,
      on: handlersOf(definition),
    })),
    { owner: 'The app', on: app },
  ];
  const handlers = new Map<Event, InstalledHandler[]>();

  for (const [name, event] of Object.entries(core.events ?? {})) {
    const installed = owners.flatMap(({ owner, on }) => {
      const handler = on[name];

      return handler ? [{ event: name, owner, handler }] : [];
    });

    handlers.set(event, installed);
  }

  return handlers;
}

/** Each job by its name: `<core>.<name>`, `<key>.<name>` for plugins, `<name>` for the app. */
function jobsByName(
  core: Core,
  plugins: InstalledPlugin[],
  app: Record<string, Job>,
): Map<string, Job> {
  const named = [
    ...prefixed(core.name, core.jobs ?? {}),
    ...plugins.flatMap(({ key, definition }) =>
      prefixed(key, definition.jobs ?? {}),
    ),
    ...Object.entries(app),
  ];
  const jobs = new Map<string, Job>();

  for (const [name, job] of named) {
    if (jobs.has(name)) {
      throw new Error(`Two jobs are named "${name}".`);
    }

    jobs.set(name, job);
  }

  return jobs;
}

function prefixed(prefix: string, jobs: Record<string, Job>): [string, Job][] {
  return Object.entries(jobs).map(([name, job]) => [`${prefix}.${name}`, job]);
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

function appHandlers(
  options: TradkOptions<Core, Plugins>,
): Record<string, EventHandler | undefined> {
  return (options.on ?? {}) as Record<string, EventHandler | undefined>;
}

function handlersOf(
  definition: PluginDefinition,
): Record<string, EventHandler | undefined> {
  return (definition.on ?? {}) as Record<string, EventHandler | undefined>;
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

  checkHandlers(core, `The plugin "${key}"`, handlersOf(definition));
}

function checkHandlers(
  core: Core,
  owner: string,
  on: Record<string, EventHandler | undefined>,
): void {
  for (const name of Object.keys(on)) {
    if (!core.events?.[name]) {
      throw new Error(
        `${owner} handles the event "${name}", which "${core.name}" doesn't have.`,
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
