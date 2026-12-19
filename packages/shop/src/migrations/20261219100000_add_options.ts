import { defineMigration } from '@tradk/db';

/**
 * add_options
 *
 * What variants differ by were facets, and are options now. The facets that
 * products used as options are copied with the same ids, so the variants and
 * their `options_key` stay as they are. The facets stay too, for the filters.
 */
export default defineMigration({
  id: '20261219100000_add_options',
  version: null,

  async up(ctx) {
    await ctx.createTable('options', {
      columns: [
        {
          name: 'id',
          type: { kind: 'uuid' },
          notNull: true,
          default: { generate: 'uuid' },
        },
        { name: 'product_id', type: { kind: 'uuid' } },
        { name: 'code', type: { kind: 'string' }, notNull: true },
        { name: 'name', type: { kind: 'string' }, notNull: true },
        {
          name: 'sort_order',
          type: { kind: 'integer' },
          notNull: true,
          default: 0,
        },
        {
          name: 'created_at',
          type: { kind: 'timestamp', withTimezone: true },
          notNull: true,
          default: { generate: 'now' },
        },
        {
          name: 'updated_at',
          type: { kind: 'timestamp', withTimezone: true },
          notNull: true,
          default: { generate: 'now' },
        },
      ],
      primaryKey: { name: 'options_pkey', columns: ['id'] },
      unique: [
        {
          name: 'options_product_id_code_key',
          columns: ['product_id', 'code'],
          nullsNotDistinct: true,
        },
      ],
    });

    await ctx.createTable('option_values', {
      columns: [
        {
          name: 'id',
          type: { kind: 'uuid' },
          notNull: true,
          default: { generate: 'uuid' },
        },
        { name: 'option_id', type: { kind: 'uuid' }, notNull: true },
        { name: 'code', type: { kind: 'string' }, notNull: true },
        { name: 'name', type: { kind: 'string' }, notNull: true },
        {
          name: 'sort_order',
          type: { kind: 'integer' },
          notNull: true,
          default: 0,
        },
        {
          name: 'created_at',
          type: { kind: 'timestamp', withTimezone: true },
          notNull: true,
          default: { generate: 'now' },
        },
        {
          name: 'updated_at',
          type: { kind: 'timestamp', withTimezone: true },
          notNull: true,
          default: { generate: 'now' },
        },
      ],
      primaryKey: { name: 'option_values_pkey', columns: ['id'] },
      unique: [
        {
          name: 'option_values_option_id_code_key',
          columns: ['option_id', 'code'],
        },
      ],
    });

    await ctx.addForeignKey('options', {
      name: 'options_product_id_fkey',
      columns: ['product_id'],
      references: { table: 'products', columns: ['id'] },
      onDelete: 'cascade',
    });

    await ctx.addForeignKey('option_values', {
      name: 'option_values_option_id_fkey',
      columns: ['option_id'],
      references: { table: 'options', columns: ['id'] },
      onDelete: 'cascade',
    });

    await ctx.copyRows({
      from: 'facets',
      to: 'options',
      columns: {
        id: 'id',
        code: 'code',
        name: 'name',
        sort_order: 'sort_order',
        created_at: 'created_at',
        updated_at: 'updated_at',
      },
      where: {
        column: 'id',
        in: { table: 'product_options', column: 'facet_id' },
      },
    });

    await ctx.copyRows({
      from: 'facet_values',
      to: 'option_values',
      columns: {
        id: 'id',
        option_id: 'facet_id',
        code: 'code',
        name: 'name',
        sort_order: 'sort_order',
        created_at: 'created_at',
        updated_at: 'updated_at',
      },
      where: { column: 'facet_id', in: { table: 'options', column: 'id' } },
    });

    await ctx.dropForeignKey(
      'product_options',
      'product_options_facet_id_fkey',
    );

    await ctx.dropForeignKey(
      'variant_facet_values',
      'variant_facet_values_facet_value_id_fkey',
    );

    await ctx.dropForeignKey(
      'variant_facet_values',
      'variant_facet_values_variant_id_fkey',
    );

    await ctx.renameColumn('product_options', 'facet_id', 'option_id');

    await ctx.renameIndex(
      'product_options',
      'product_options_facet_id_idx',
      'product_options_option_id_idx',
    );

    await ctx.renameTable('variant_facet_values', 'variant_option_values');

    await ctx.renameColumn(
      'variant_option_values',
      'facet_value_id',
      'option_value_id',
    );

    await ctx.renameConstraint(
      'variant_option_values',
      'variant_facet_values_pkey',
      'variant_option_values_pkey',
    );

    await ctx.renameIndex(
      'variant_option_values',
      'variant_facet_values_facet_value_id_idx',
      'variant_option_values_option_value_id_idx',
    );

    await ctx.addForeignKey('product_options', {
      name: 'product_options_option_id_fkey',
      columns: ['option_id'],
      references: { table: 'options', columns: ['id'] },
    });

    await ctx.addForeignKey('variant_option_values', {
      name: 'variant_option_values_variant_id_fkey',
      columns: ['variant_id'],
      references: { table: 'product_variants', columns: ['id'] },
      onDelete: 'cascade',
    });

    await ctx.addForeignKey('variant_option_values', {
      name: 'variant_option_values_option_value_id_fkey',
      columns: ['option_value_id'],
      references: { table: 'option_values', columns: ['id'] },
    });
  },

  /** Fails if a facet already has the code of an option that was created since, as facets have no product. */
  async down(ctx) {
    await ctx.copyRows({
      from: 'options',
      to: 'facets',
      columns: {
        id: 'id',
        code: 'code',
        name: 'name',
        sort_order: 'sort_order',
        created_at: 'created_at',
        updated_at: 'updated_at',
      },
      where: { column: 'id', not: true, in: { table: 'facets', column: 'id' } },
    });

    await ctx.copyRows({
      from: 'option_values',
      to: 'facet_values',
      columns: {
        id: 'id',
        facet_id: 'option_id',
        code: 'code',
        name: 'name',
        sort_order: 'sort_order',
        created_at: 'created_at',
        updated_at: 'updated_at',
      },
      where: {
        column: 'id',
        not: true,
        in: { table: 'facet_values', column: 'id' },
      },
    });

    await ctx.dropForeignKey(
      'product_options',
      'product_options_option_id_fkey',
    );

    await ctx.dropForeignKey(
      'variant_option_values',
      'variant_option_values_option_value_id_fkey',
    );

    await ctx.dropForeignKey(
      'variant_option_values',
      'variant_option_values_variant_id_fkey',
    );

    await ctx.renameColumn('product_options', 'option_id', 'facet_id');

    await ctx.renameIndex(
      'product_options',
      'product_options_option_id_idx',
      'product_options_facet_id_idx',
    );

    await ctx.renameTable('variant_option_values', 'variant_facet_values');

    await ctx.renameColumn(
      'variant_facet_values',
      'option_value_id',
      'facet_value_id',
    );

    await ctx.renameConstraint(
      'variant_facet_values',
      'variant_option_values_pkey',
      'variant_facet_values_pkey',
    );

    await ctx.renameIndex(
      'variant_facet_values',
      'variant_option_values_option_value_id_idx',
      'variant_facet_values_facet_value_id_idx',
    );

    await ctx.addForeignKey('product_options', {
      name: 'product_options_facet_id_fkey',
      columns: ['facet_id'],
      references: { table: 'facets', columns: ['id'] },
    });

    await ctx.addForeignKey('variant_facet_values', {
      name: 'variant_facet_values_variant_id_fkey',
      columns: ['variant_id'],
      references: { table: 'product_variants', columns: ['id'] },
      onDelete: 'cascade',
    });

    await ctx.addForeignKey('variant_facet_values', {
      name: 'variant_facet_values_facet_value_id_fkey',
      columns: ['facet_value_id'],
      references: { table: 'facet_values', columns: ['id'] },
    });

    await ctx.dropTable('option_values');

    await ctx.dropTable('options');
  },
});
