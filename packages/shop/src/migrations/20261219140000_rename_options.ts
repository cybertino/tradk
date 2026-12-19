import { defineMigration } from '@tradk/db';

/**
 * rename_options
 *
 * `options` said too little. They're `product_options` now, so the table that
 * had that name, with the options of each product, is `product_option_links`.
 */
export default defineMigration({
  id: '20261219140000_rename_options',
  version: null,

  async up(ctx) {
    await ctx.renameTable('product_options', 'product_option_links');

    await ctx.renameConstraint(
      'product_option_links',
      'product_options_pkey',
      'product_option_links_pkey',
    );

    await ctx.renameConstraint(
      'product_option_links',
      'product_options_product_id_fkey',
      'product_option_links_product_id_fkey',
    );

    await ctx.renameConstraint(
      'product_option_links',
      'product_options_option_id_fkey',
      'product_option_links_option_id_fkey',
    );

    await ctx.renameIndex(
      'product_option_links',
      'product_options_option_id_idx',
      'product_option_links_option_id_idx',
    );

    await ctx.renameTable('options', 'product_options');

    await ctx.renameConstraint(
      'product_options',
      'options_pkey',
      'product_options_pkey',
    );

    await ctx.renameConstraint(
      'product_options',
      'options_product_id_code_key',
      'product_options_product_id_code_key',
    );

    await ctx.renameConstraint(
      'product_options',
      'options_product_id_fkey',
      'product_options_product_id_fkey',
    );

    await ctx.renameTable('option_values', 'product_option_values');

    await ctx.renameConstraint(
      'product_option_values',
      'option_values_pkey',
      'product_option_values_pkey',
    );

    await ctx.renameConstraint(
      'product_option_values',
      'option_values_option_id_code_key',
      'product_option_values_option_id_code_key',
    );

    await ctx.renameConstraint(
      'product_option_values',
      'option_values_option_id_fkey',
      'product_option_values_option_id_fkey',
    );
  },

  async down(ctx) {
    await ctx.renameTable('product_option_values', 'option_values');

    await ctx.renameConstraint(
      'option_values',
      'product_option_values_pkey',
      'option_values_pkey',
    );

    await ctx.renameConstraint(
      'option_values',
      'product_option_values_option_id_code_key',
      'option_values_option_id_code_key',
    );

    await ctx.renameConstraint(
      'option_values',
      'product_option_values_option_id_fkey',
      'option_values_option_id_fkey',
    );

    await ctx.renameTable('product_options', 'options');

    await ctx.renameConstraint(
      'options',
      'product_options_pkey',
      'options_pkey',
    );

    await ctx.renameConstraint(
      'options',
      'product_options_product_id_code_key',
      'options_product_id_code_key',
    );

    await ctx.renameConstraint(
      'options',
      'product_options_product_id_fkey',
      'options_product_id_fkey',
    );

    await ctx.renameTable('product_option_links', 'product_options');

    await ctx.renameConstraint(
      'product_options',
      'product_option_links_pkey',
      'product_options_pkey',
    );

    await ctx.renameConstraint(
      'product_options',
      'product_option_links_product_id_fkey',
      'product_options_product_id_fkey',
    );

    await ctx.renameConstraint(
      'product_options',
      'product_option_links_option_id_fkey',
      'product_options_option_id_fkey',
    );

    await ctx.renameIndex(
      'product_options',
      'product_option_links_option_id_idx',
      'product_options_option_id_idx',
    );
  },
});
