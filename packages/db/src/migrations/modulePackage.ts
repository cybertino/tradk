import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The module a migrations index belongs to, from its package.json. */
export interface ModulePackage {
  name: string;
  version: string;
  /** Not installed under `node_modules`: the module is developed here (e.g. a workspace package). */
  local: boolean;
}

/** Finds the package.json above `url` (a file inside the module, e.g. `import.meta.url`). */
export function modulePackage(url: string): ModulePackage {
  const dir = packageDir(dirname(fileURLToPath(url)));
  const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as {
    name?: string;
    version?: string;
  };

  if (!pkg.name || !pkg.version) {
    throw new Error(`${join(dir, 'package.json')} needs a "name" and a "version".`);
  }

  return {
    name: pkg.name,
    version: pkg.version,
    local: !realpathSync(dir).split(sep).includes('node_modules'),
  };
}

function packageDir(from: string): string {
  for (let dir = from; ; dir = dirname(dir)) {
    if (existsSync(join(dir, 'package.json'))) return dir;

    if (dirname(dir) === dir) {
      throw new Error(`No package.json found above ${from}.`);
    }
  }
}
