import { tradk } from '../src/server/tradk.ts';

/** Runs the jobs that the shop enqueues (e.g. order mails), until it's stopped. */
async function run(): Promise<void> {
  const controller = new AbortController();

  process.once('SIGINT', () => controller.abort());
  process.once('SIGTERM', () => controller.abort());

  tradk.connect();
  console.log('The worker is running. Stop it with Ctrl+C.');

  await tradk.work({ signal: controller.signal });
  await tradk.stop();
}

await run();
