import { resolve } from 'node:path';

import { CONFIG_FILE, loadAppFiles } from '../../lib/cliConfig.js';
import { importInstalled } from '../../lib/importInstalled.js';
import { parsePort, runPreview } from '../../lib/runPreview.js';

type PreviewPackage = typeof import('@tradk/email-preview');

export interface PreviewEmailsOptions {
  cwd: string;
  port?: string | undefined;
}

/** `tradk email dev`: shows the app's emails until it's stopped. */
export async function previewEmails(
  options: PreviewEmailsOptions,
): Promise<void> {
  const root = resolve(options.cwd);
  const port = parsePort(options.port, 3200);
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

  await runPreview('Emails', await startPreview({ root, emails, app, port }));
}
