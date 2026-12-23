import { resolve } from 'node:path';

import { CONFIG_FILE, loadAppFiles } from '../../lib/cliConfig.js';
import { importInstalled } from '../../lib/importInstalled.js';

type PreviewPackage = typeof import('@tradk/email-preview');

const DEFAULT_PORT = 3200;

export interface PreviewEmailsOptions {
  cwd: string;
  port?: string | undefined;
}

/** `tradk email dev`: shows the app's emails until it's stopped. */
export async function previewEmails(
  options: PreviewEmailsOptions,
): Promise<void> {
  const root = resolve(options.cwd);
  const port = parsePort(options.port);
  const { app, emails } = loadAppFiles(root);

  if (!emails) {
    throw new Error(
      `\`emails\` in ${CONFIG_FILE} is missing: the file with createMailer(), e.g. \`emails: src/server/mailer.ts\`.`,
    );
  }

  const { startPreview } = await importInstalled<PreviewPackage>(
    root,
    '@tradk/email-preview',
  );
  const preview = await startPreview({ root, emails, app, port });

  console.log(`Emails: ${preview.url}\nStop it with Ctrl+C.`);

  await stopped();
  await preview.close();
}

function parsePort(port: string | undefined): number {
  const parsed = Number(port ?? DEFAULT_PORT);

  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 65535) {
    throw new Error(`--port ${port}: expected a port, e.g. ${DEFAULT_PORT}.`);
  }

  return parsed;
}

function stopped(): Promise<void> {
  return new Promise((resolve) => {
    process.once('SIGINT', () => resolve());
    process.once('SIGTERM', () => resolve());
  });
}
