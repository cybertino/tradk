import { defineMigration } from '@tradk/db';

export default defineMigration({
  id: '20261217120000_add_points',
  version: null,
  core: '0.0.1',

  async up(ctx) {
    await ctx.coreTable('customers').addColumn({
      name: 'points',
      type: { kind: 'integer' },
      notNull: true,
      default: 0,
    });
  },

  async down(ctx) {
    await ctx.coreTable('customers').dropColumn('points');
  },
});
