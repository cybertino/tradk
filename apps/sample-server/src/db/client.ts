import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { coreSchema } from "../../../../packages/sample-core/dist/index.js";

export function createDb(url: string) {
  const client = postgres(url);
  return drizzle(client, { schema: coreSchema });
}

export type Db = ReturnType<typeof createDb>;
