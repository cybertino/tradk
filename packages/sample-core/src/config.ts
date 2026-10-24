import type { PlatformModule } from "./module.js";

export interface TradkConfig {
  database: { url: string };
  modules: PlatformModule[];
}

export function defineConfig(config: TradkConfig): TradkConfig {
  return config;
}
