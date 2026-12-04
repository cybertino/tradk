import type { DbContext, MigrationList } from '@tradk/db';
import type { RouteHandler } from '@tradk/server';

declare module '@tradk/server' {
  interface AppContext {
    /** The app's database, provided by `@tradk/app` for each request. */
    db: DbContext;
  }
}

export interface TradkModule {
  /** The module's migrations, applied by the app on `start()`. */
  migrations?: MigrationList;
  /** The module's implemented routes (`implement(route, handler)`), served by the app's server. */
  routes?: RouteHandler[];
}
