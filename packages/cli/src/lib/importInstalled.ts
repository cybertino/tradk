import { createRequire } from 'node:module';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/** Imports a package as the project resolves it: the CLI doesn't depend on it. */
export async function importInstalled<M>(
  projectDir: string,
  packageName: string,
): Promise<M> {
  const require = createRequire(join(projectDir, 'package.json'));
  let path: string;

  try {
    path = require.resolve(packageName);
  } catch {
    throw new Error(
      `${packageName} isn't installed in ${projectDir}. Add it as a dependency.`,
    );
  }

  return (await import(pathToFileURL(path).href)) as M;
}
