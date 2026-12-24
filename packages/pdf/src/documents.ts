import { ActionError, defineAction } from '@tradk/framework';

import type { PdfDocument, PdfPayload } from './document.js';
import type { PdfRenderer } from './renderer.js';

export type PdfDocuments = Record<string, PdfDocument>;

export interface DocumentsOptions<D extends PdfDocuments> {
  renderer: PdfRenderer;
  documents: D;
}

/** A PDF, e.g. for a response, an email's attachment or a storage. */
export interface PdfFile {
  filename: string;
  contentType: 'application/pdf';
  content: Uint8Array;
}

export interface Documents<D extends PdfDocuments = PdfDocuments> {
  readonly documents: D;
  /**
   * Makes a document of what the database has now. Call it in a context. Fails
   * with `NO_DOCUMENT` if its `load()` returns nothing.
   */
  render<K extends keyof D>(
    name: K,
    payload: PdfPayload<D[K]>,
  ): Promise<PdfFile>;
  /** What the document's template shows for a payload. Call it in a context. */
  load(name: keyof D, payload: unknown): Promise<object | undefined>;
  /** Makes a document of the given data, e.g. of a sample. */
  renderData(name: keyof D, data: object): Promise<PdfFile>;
}

interface LoadInput {
  document: PdfDocument;
  payload: unknown;
}

/** As an action, for the context, which `load` takes as actions do. */
const loadDocument = defineAction(
  async (context, { document, payload }: LoadInput) =>
    (await document.load(context, payload)) as object | undefined,
);

/**
 * Makes the app's PDFs:
 *
 *   export const documents = createDocuments({
 *     renderer: useReactPdf(),
 *     documents: { quote },
 *   });
 *
 *   const { filename, content } = await documents.render('quote', { quoteId });
 *
 * Nothing is stored: the next one is made of the data and the template as they
 * are then. Keep the file of a document that mustn't change, e.g. an invoice.
 */
export function createDocuments<D extends PdfDocuments>({
  renderer,
  documents,
}: DocumentsOptions<D>): Documents<D> {
  const made: Documents<D> = {
    documents,

    async render(name, payload) {
      const data = await made.load(name, payload);

      if (!data) {
        throw new ActionError(
          'NO_DOCUMENT',
          `There's nothing to make the document "${String(name)}" of.`,
        );
      }

      return made.renderData(name, data);
    },

    load: (name, payload) =>
      loadDocument({ document: documents[name]!, payload }),

    async renderData(name, data) {
      const document = documents[name]!;
      const { default: template } = await document.template();

      return {
        filename: document.filename(data),
        contentType: 'application/pdf',
        content: await renderer.render(template, data),
      };
    },
  };

  return made;
}
