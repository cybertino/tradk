import { describe, expect, it } from 'vitest';

import {
  defineMigration,
  type Migration,
  type MigrationVersion,
} from '../src/index.js';
import {
  buildMigrationSequence,
  type PackageMigrations,
} from '../src/migrations/sequence.js';

function migration(
  id: string,
  version: MigrationVersion | null,
  core?: string | false,
) {
  return defineMigration({ id, version, core, up() {} });
}

function shop(migrations: Migration[], version = '1.1.0'): PackageMigrations {
  return {
    name: '@test/shop',
    version,
    namespace: 'shop',
    migrations,
    local: true,
  };
}

function plugin(key: string, migrations: Migration[]): PackageMigrations {
  return {
    name: `@test/${key}`,
    version: '1.0.0',
    namespace: key,
    key,
    migrations,
    local: true,
  };
}

function order(packages: PackageMigrations[]): string[] {
  return buildMigrationSequence(packages).map((item) => item.migration.id);
}

describe('buildMigrationSequence()', () => {
  it("runs a plugin's migration after the core's version it was written for, and before later ones", () => {
    const core = shop([
      migration('2_first', '1.0.0'),
      migration('3_later', '1.1.0'),
    ]);

    expect(
      order([plugin('reviews', [migration('1_reviews', null, '1.0.0')]), core]),
    ).toEqual(['2_first', '1_reviews', '3_later']);
  });

  it("goes by age for the core's unreleased migrations", () => {
    const core = shop([
      migration('1_create', null),
      migration('3_rename', null),
    ]);

    expect(
      order([core, plugin('reviews', [migration('2_reviews', null, '1.0.0')])]),
    ).toEqual(['1_create', '2_reviews', '3_rename']);
  });

  it("keeps each plugin's own order", () => {
    const core = shop([
      migration('1_first', '1.0.0'),
      migration('2_later', '1.1.0'),
    ]);
    const reviews = plugin('reviews', [
      migration('3_new', null, '1.1.0'),
      migration('4_old', null, '1.0.0'),
    ]);
    const delivery = plugin('delivery', [
      migration('5_delivery', null, '1.0.0'),
    ]);

    expect(order([core, reviews, delivery])).toEqual([
      '1_first',
      '5_delivery',
      '2_later',
      '3_new',
      '4_old',
    ]);
  });

  it('needs a core that is new enough', () => {
    const reviews = plugin('reviews', [migration('1_reviews', null, '1.2.0')]);

    expect(() => order([shop([]), reviews])).toThrow(
      'requires @test/shop 1.2.0; 1.1.0 is installed',
    );
  });

  it("needs the core's version in a plugin's migrations", () => {
    expect(() =>
      order([shop([]), plugin('reviews', [migration('1_reviews', null)])]),
    ).toThrow('needs `core`');
  });

  it("takes a plugin's migrations that work with any core", () => {
    const core = shop([migration('1_create', '1.0.0')]);

    expect(
      order([core, plugin('log', [migration('2_log', null, false)])]),
    ).toEqual(['2_log', '1_create']);
  });

  it('accepts one core', () => {
    const marketplace = {
      ...shop([]),
      name: '@test/marketplace',
      namespace: 'marketplace',
    };

    expect(() => order([shop([]), marketplace])).toThrow(
      '@test/shop and @test/marketplace',
    );
  });

  it("runs the framework's own migrations first, apart from the core and its plugins", () => {
    const system: PackageMigrations = {
      name: '@test/framework',
      version: '1.0.0',
      namespace: 'tradk',
      migrations: [migration('9_jobs', null)],
      local: true,
      system: true,
    };
    const core = shop([migration('2_first', '1.0.0')]);

    expect(
      order([
        core,
        plugin('reviews', [migration('1_reviews', null, '1.0.0')]),
        system,
      ]),
    ).toEqual(['9_jobs', '2_first', '1_reviews']);
  });

  it('keeps the namespace "tradk" for the framework\'s own migrations', () => {
    expect(() => order([{ ...shop([]), namespace: 'tradk' }])).toThrow(
      'the namespace "tradk" is reserved',
    );
  });
});
