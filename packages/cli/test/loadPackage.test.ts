import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { loadAppMigrations } from '../src/lib/loadApp.js';
import { loadPackage } from '../src/lib/loadPackage.js';
import type { PackageJson } from '../src/lib/packageJson.js';

let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'tradk-cli-'));
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

/** A built package in `root`; returns its directory. */
function writePackage(path: string, pkg: PackageJson, source: string): string {
  const dir = join(root, path);

  mkdirSync(dir, { recursive: true });
  writeFileSync(
    join(dir, 'package.json'),
    JSON.stringify({ type: 'module', main: 'index.js', ...pkg }),
  );
  writeFileSync(join(dir, 'index.js'), source);

  return dir;
}

function writeCore(name: string): void {
  const source = `export default { name: 'shop', tables: { Orders: 'orders of ${name}' }, actions: {} };`;

  writePackage(
    `node_modules/${name}`,
    { name, version: '1.0.0', tradk: { core: true } },
    source,
  );
}

/** A plugin that returns what it was given, to see which core it got. */
function loadPlugin(pkg: PackageJson) {
  const source = `export default (core) => ({
    name: 'delivery',
    tables: { Shipments: 'shipments' },
    extend: { tables: { Orders: core.tables.Orders } },
  });`;

  return loadPackage(
    writePackage('plugin', { main: 'index.js', ...pkg }, source),
    { main: 'index.js', ...pkg },
  );
}

describe('loadPackage', () => {
  it('loads a core', async () => {
    const pkg = { main: 'index.js', tradk: { core: true } };
    const dir = writePackage(
      'core',
      pkg,
      "export default { name: 'shop', tables: {}, actions: {} };",
    );

    expect(await loadPackage(dir, pkg)).toMatchObject({
      definition: { name: 'shop' },
    });
  });

  it('loads a plugin for any core, if it says so', async () => {
    const pkg = { main: 'index.js', tradk: { core: false } };
    const dir = writePackage(
      'plugin',
      pkg,
      "export default () => ({ name: 'log', tables: { Entries: 'entries' } });",
    );
    const { definition, core } = await loadPackage(dir, pkg);

    expect(definition).toMatchObject({
      name: 'log',
      tables: { Entries: 'entries' },
    });
    expect(core).toBeUndefined();
  });

  it('rejects a core its plugins could not find', async () => {
    const pkg = { main: 'index.js' };
    const dir = writePackage(
      'core',
      pkg,
      "export default { name: 'shop', tables: {}, actions: {} };",
    );

    await expect(loadPackage(dir, pkg)).rejects.toThrow('"core": true');
  });

  it('gives a plugin the core from its peer dependencies', async () => {
    writeCore('shop');
    writePackage('node_modules/zod', { name: 'zod' }, '');

    const loaded = await loadPlugin({
      peerDependencies: { zod: '*', shop: '^1.0.0' },
    });

    expect(loaded).toMatchObject({
      definition: {
        name: 'delivery',
        tables: { Shipments: 'shipments' },
        extensions: ['orders of shop'],
      },
      core: { name: 'shop' },
    });
  });

  it('rejects a plugin without one core in its peer dependencies', async () => {
    writeCore('shop');
    writeCore('marketplace');

    await expect(loadPlugin({})).rejects.toThrow(
      "core isn't in its peerDependencies",
    );
    await expect(loadPlugin({ dependencies: { shop: '*' } })).rejects.toThrow(
      'Add shop',
    );
    await expect(
      loadPlugin({ peerDependencies: { shop: '*', marketplace: '*' } }),
    ).rejects.toThrow('shop and marketplace');
  });
});

describe('loadAppMigrations', () => {
  it("reads them from the app's `tradk`", async () => {
    const dir = writePackage(
      'app',
      {},
      "export const tradk = { migrations: () => [{ name: 'shop' }] };",
    );

    expect(await loadAppMigrations(dir, 'index.js')).toEqual([
      { name: 'shop' },
    ]);
  });

  it('explains what is wrong with `app`', async () => {
    const dir = writePackage('app', {}, 'export default {};');

    await expect(loadAppMigrations(dir, 'index.js')).rejects.toThrow(
      'has to export',
    );
    await expect(loadAppMigrations(dir, 'dist/tradk.js')).rejects.toThrow(
      "isn't built",
    );
  });
});
