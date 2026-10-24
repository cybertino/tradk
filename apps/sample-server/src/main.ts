import Fastify from "fastify";
import { mergeModules, type PlatformContext } from "@tradk/core";
import { createDb } from "./db/client.js";
import config from "./tradk.config.js";

const runtime = mergeModules(config.modules);
const db = createDb(config.database.url);

const ctx: PlatformContext = {
  db,
  atoms: runtime.atoms,
  operations: runtime.operations,
};

const fastify = Fastify({ logger: true });

fastify.get("/health", async () => ({ status: "ok" }));

for (const module of runtime.modules) {
  if (module.routes) {
    await fastify.register(async (instance) => {
      await module.routes!(instance, ctx);
    });
  }
}

const port = Number(process.env.PORT ?? 3000);
await fastify.listen({ port, host: "0.0.0.0" });
