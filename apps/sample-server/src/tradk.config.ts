import { defineConfig } from "@tradk/core";
import { exampleGreeting } from "./modules/example/index.js";

export default defineConfig({
  database: { url: process.env.DATABASE_URL ?? "postgres://tradk:tradk@localhost:5432/tradk" },
  modules: [exampleGreeting({ greeting: "Hello" })],
});
