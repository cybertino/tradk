import type { Documents } from '@tradk/pdf';
import {
  itemData,
  startServer,
  type AppFilesOptions,
  type GetSource,
  type ItemRequest,
  type Preview,
  type PreviewSource,
} from '@tradk/template-preview';

import type { Rendered } from '../shared/api.js';

export type { Preview };

export interface PreviewOptions extends AppFilesOptions {
  /** The file that exports the app's `documents`, relative to `root`. */
  documents: string;
  /** 0: any free one. */
  port: number;
}

interface DocumentsSource extends PreviewSource {
  documents: Documents;
}

/** Serves a page that shows the app's PDFs, with data that can be changed. */
export function startPreview({
  documents: file,
  ...options
}: PreviewOptions): Promise<Preview> {
  return startServer<DocumentsSource>({
    ...options,
    title: 'Documents',
    directory: new URL('../../', import.meta.url),
    api: (getSource) => ({
      '/api/render': (body: ItemRequest) => render(getSource, body),
    }),

    async getSource(load) {
      const { documents } = await load<{ documents?: Documents }>(file);

      if (typeof documents?.renderData !== 'function') {
        throw new Error(
          `${file} has to export \`const documents = createDocuments(...)\`.`,
        );
      }

      return { documents, items: documents.documents, load: documents.load };
    },
  });
}

async function render(
  getSource: GetSource<DocumentsSource>,
  request: ItemRequest,
): Promise<Rendered> {
  const source = await getSource();
  const { filename, content } = await source.documents.renderData(
    request.name,
    itemData(source, request),
  );

  return { filename, content: Buffer.from(content).toString('base64') };
}
