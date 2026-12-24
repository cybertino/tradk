import { defineMigration } from '@tradk/db';

/** An image's `url` becomes an asset of its own, which is somewhere else as far as the shop knows. */
export default defineMigration({
  id: '20261224061500_add_assets',
  version: null,
  breaking: true,

  async up(ctx) {
    await ctx.createTable('assets', {
      columns: [
        {
          name: 'id',
          type: { kind: 'uuid' },
          notNull: true,
          default: { generate: 'uuid' },
        },
        { name: 'storage', type: { kind: 'string' } },
        { name: 'key', type: { kind: 'text' }, notNull: true },
        { name: 'filename', type: { kind: 'text' } },
        { name: 'content_type', type: { kind: 'string' } },
        { name: 'size', type: { kind: 'bigint' } },
        {
          name: 'check_use_at',
          type: { kind: 'timestamp', withTimezone: true },
        },
        {
          name: 'created_at',
          type: { kind: 'timestamp', withTimezone: true },
          notNull: true,
          default: { generate: 'now' },
        },
      ],
      primaryKey: { name: 'assets_pkey', columns: ['id'] },
    });

    await ctx.createIndex('assets', {
      name: 'assets_check_use_at_idx',
      columns: ['check_use_at'],
    });

    // Each image gets an id, then an asset with it
    await ctx.addColumn('product_images', {
      name: 'asset_id',
      type: { kind: 'uuid' },
      notNull: true,
      default: { generate: 'uuid' },
    });

    await ctx.copyRows({
      from: 'product_images',
      to: 'assets',
      columns: { id: 'asset_id', key: 'url', created_at: 'created_at' },
    });

    await ctx.alterColumn('product_images', 'asset_id', { dropDefault: true });

    await ctx.addForeignKey('product_images', {
      name: 'product_images_asset_id_fkey',
      columns: ['asset_id'],
      references: { table: 'assets', columns: ['id'] },
    });

    await ctx.createIndex('product_images', {
      name: 'product_images_asset_id_idx',
      columns: ['asset_id'],
    });

    await ctx.dropColumn('product_images', 'url');
  },
});
