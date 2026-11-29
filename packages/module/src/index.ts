import type { MigrationList } from '@tradk/db';

export interface TradkModule {
  /** The module's migrations, applied by the app on `start()`. */
  migrations?: MigrationList;
}
