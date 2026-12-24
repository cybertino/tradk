import { resolve } from 'node:path';
import {
  createServer,
  isRunnableDevEnvironment,
  type AliasOptions,
  type ViteDevServer,
} from 'vite';

/** What the preview needs of the app's `createTradk()`. */
export interface App {
  connect(): void;
  stop(): Promise<void>;
  run<R>(fn: () => R): R;
}

export interface AppFilesOptions {
  /** The app's directory. */
  root: string;
  /** The file that exports the app's `tradk`, to load real data. Relative to `root`. */
  app?: string | undefined;
  /** Where to load packages from instead, e.g. from their sources in tests. */
  alias?: AliasOptions;
}

/**
 * How long to wait for more changes, in ms. The watcher drops those that
 * follow within 50 ms, e.g. when an editor formats a file it has just saved.
 */
const SETTLE = 60;

/** Files that a template may be made of. */
const SOURCE = /\.(?:[cm]?[jt]sx?|json|css)$/;

/**
 * Loads the app's files from their sources, again after each change. Vite
 * only compiles them: the app isn't started, and doesn't have to use Vite.
 */
export class AppModules {
  private app: Promise<App> | undefined;

  private constructor(
    private readonly vite: ViteDevServer,
    private readonly options: AppFilesOptions,
  ) {}

  static async open(options: AppFilesOptions): Promise<AppModules> {
    const vite = await createServer({
      root: options.root,
      configFile: false,
      appType: 'custom',
      logLevel: 'error',
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: { ignored: ['**/.next/**', '**/dist/**', '**/coverage/**'] },
      },
      optimizeDeps: { noDiscovery: true },
      resolve: { tsconfigPaths: true, alias: options.alias ?? [] },
      oxc: { jsx: { runtime: 'automatic' } },
      // Packages are loaded by Node.js, so they're the same for all of the app
      ssr: { external: true },
    });

    return new AppModules(vite, options);
  }

  get canLoad(): boolean {
    return this.options.app !== undefined;
  }

  /** Calls `listener` when a source file changes, once it can be loaded again. */
  onChange(listener: () => void): void {
    let timer: ReturnType<typeof setTimeout> | undefined;

    const changed = (): void => {
      this.forget();
      listener();
    };

    this.vite.watcher.on('all', (_event, file) => {
      if (SOURCE.test(file)) {
        clearTimeout(timer);
        timer = setTimeout(changed, SETTLE);
      }
    });
  }

  /** What a file exports now, by its path from the app's directory. */
  load<M>(file: string): Promise<M> {
    return this.environment().runner.import(resolve(this.options.root, file));
  }

  /** The app, connected to its database. It's kept: only other files are loaded again. */
  tradk(): Promise<App> {
    this.app ??= this.connect().catch((error: unknown) => {
      this.app = undefined;

      throw error;
    });

    return this.app;
  }

  async close(): Promise<void> {
    const app = await this.app?.catch(() => undefined);

    await app?.stop();
    await this.vite.close();
  }

  private async connect(): Promise<App> {
    const file = this.options.app;

    if (!file) {
      throw new Error('Set `app` in tradk.yaml to load real data.');
    }

    const { tradk } = await this.load<{ tradk?: App }>(file);

    if (typeof tradk?.run !== 'function') {
      throw new Error(
        `${file} has to export \`const tradk = createTradk(...)\`.`,
      );
    }

    tradk.connect();

    return tradk;
  }

  private forget(): void {
    const { moduleGraph, runner } = this.environment();

    moduleGraph.invalidateAll();
    runner.clearCache();
  }

  private environment() {
    const { ssr } = this.vite.environments;

    if (!ssr || !isRunnableDevEnvironment(ssr)) {
      throw new Error("This version of Vite can't run the app's files.");
    }

    return ssr;
  }
}
