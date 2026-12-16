import { createServer } from './server.js';
import { tradk } from './tradk.js';

await tradk.start();

const server = await createServer();

/** Stops the server first, so no request runs without a database. */
async function shutdown(signal: string): Promise<void> {
  console.log(`${signal} received, stopping`);

  await server.close();
  await tradk.stop();

  process.exit(0);
}

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);

console.log(`Listening on ${await server.listen({ port: 3000 })}`);
