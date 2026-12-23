import type { AnyTableExtension, MigrationList } from '@tradk/db';
import {
  loadDefinition,
  loadCoreDefinition,
  type LoadedDefinition,
} from './loadDefinition.js';
import {
  packageDir,
  readPackageJson,
  type PackageJson,
} from './packageJson.js';

/** A core or plugin, and for a plugin also its core, whose tables it can use. */
export interface LoadedPackage {
  definition: LoadedDefinition;
  core?: LoadedDefinition;
}

/** What the CLI reads from a plugin: `definePlugin()`'s function, and what it returns. */
type LoadedPlugin = (core: unknown) => {
  name: string;
  tables?: Record<string, unknown>;
  migrations?: MigrationList;
  extend?: { tables?: Record<string, AnyTableExtension> };
};

/** Loads the core or plugin in `dir`, which has to be built. */
export async function loadPackage(
  dir: string,
  pkg: PackageJson,
): Promise<LoadedPackage> {
  const definition = await loadDefinition(dir, pkg);

  if (typeof definition === 'function') {
    return loadPlugin(dir, pkg, definition as LoadedPlugin);
  }

  if (!pkg.tradk?.core) {
    throw new Error(
      'Add `"tradk": { "core": true }` to the core\'s package.json, so its plugins can find it.',
    );
  }

  return { definition: definition as LoadedDefinition };
}

/** A plugin describes itself when it's given its core, as the app does. */
async function loadPlugin(
  dir: string,
  pkg: PackageJson,
  plugin: LoadedPlugin,
): Promise<LoadedPackage> {
  const core = pkg.tradk?.core === false ? undefined : await loadCore(dir, pkg);
  const { name, tables, migrations, extend } = plugin(core);

  return {
    definition: {
      name,
      tables,
      migrations,
      extensions: Object.values(extend?.tables ?? {}),
    },
    core,
  };
}

async function loadCore(
  pluginDir: string,
  plugin: PackageJson,
): Promise<LoadedDefinition> {
  const dir = packageDir(pluginDir, coreName(pluginDir, plugin))!;

  return loadCoreDefinition(dir, readPackageJson(dir)!);
}

/** The one peer dependency that is a core (`"tradk": { "core": true }` in its package.json). */
function coreName(pluginDir: string, plugin: PackageJson): string {
  const peers = coresIn(pluginDir, plugin.peerDependencies);
  const [name] = peers;

  if (peers.length > 1) {
    throw new Error(
      `A plugin extends one core, but its peerDependencies have ${peers.join(' and ')}.`,
    );
  }

  if (name) {
    return name;
  }

  const [misplaced] = coresIn(pluginDir, {
    ...plugin.dependencies,
    ...plugin.devDependencies,
  });

  if (misplaced) {
    throw new Error(
      `Add ${misplaced}, the plugin's core, to its peerDependencies (not \`dependencies\`), ` +
        'so the plugin uses the same copy as the app.',
    );
  }

  throw new Error(
    "The plugin's core isn't in its peerDependencies. It has to be installed, " +
      'and have `"tradk": { "core": true }` in its package.json. If the plugin uses nothing of a core, ' +
      'add `"tradk": { "core": false }` to its own.',
  );
}

function coresIn(
  fromDir: string,
  dependencies: Record<string, string> = {},
): string[] {
  return Object.keys(dependencies).filter((name) => {
    const dir = packageDir(fromDir, name);

    return dir !== undefined && readPackageJson(dir)?.tradk?.core === true;
  });
}
