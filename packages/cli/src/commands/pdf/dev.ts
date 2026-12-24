import { resolve } from 'node:path';

import { CONFIG_FILE, loadAppFiles } from '../../lib/cliConfig.js';
import { importInstalled } from '../../lib/importInstalled.js';
import { parsePort, runPreview } from '../../lib/runPreview.js';

type PreviewPackage = typeof import('@tradk/pdf-preview');

export interface PreviewPdfsOptions {
  cwd: string;
  port?: string | undefined;
}

/** `tradk pdf dev`: shows the app's PDFs until it's stopped. */
export async function previewPdfs(options: PreviewPdfsOptions): Promise<void> {
  const root = resolve(options.cwd);
  const port = parsePort(options.port, 3300);
  const { app, documents } = loadAppFiles(root);

  if (!documents) {
    throw new Error(
      `\`documents\` in ${CONFIG_FILE} is missing: the file with createDocuments(), e.g. \`documents: src/server/documents.ts\`.`,
    );
  }

  const { startPreview } = await importInstalled<PreviewPackage>(
    root,
    '@tradk/pdf-preview',
  );

  await runPreview(
    'Documents',
    await startPreview({ root, documents, app, port }),
  );
}
