import type { Mailer } from '@tradk/email';
import {
  startServer,
  type AppFilesOptions,
  type Preview,
} from '@tradk/template-preview';

import { createApi, type MailerSource } from './api.js';

export type { Preview };

export interface PreviewOptions extends AppFilesOptions {
  /** The file that exports the app's `mailer`, relative to `root`. */
  emails: string;
  /** 0: any free one. */
  port: number;
}

/**
 * Serves a page that shows the app's emails, with data that can be changed,
 * and sends tests of them.
 */
export function startPreview({
  emails: file,
  ...options
}: PreviewOptions): Promise<Preview> {
  return startServer<MailerSource>({
    ...options,
    title: 'Emails',
    directory: new URL('../../', import.meta.url),
    api: createApi,

    async getSource(load) {
      const { mailer } = await load<{ mailer?: Mailer }>(file);

      if (typeof mailer?.render !== 'function') {
        throw new Error(
          `${file} has to export \`const mailer = createMailer(...)\`.`,
        );
      }

      return { mailer, items: mailer.emails, load: mailer.load };
    },
  });
}
