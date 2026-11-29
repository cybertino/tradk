import { DbDriver } from '@tradk/db';
import { TradkModule } from '@tradk/module';

export interface TradkAppOptions {
  db: DbDriver;
  modules: TradkModule[];
}

class TradkApp {
  constructor(private readonly options: TradkAppOptions) {}

  async run() {
    this.options.db.connect();
  }
}

export function createApp(options: TradkAppOptions) {
  return new TradkApp(options);
}
