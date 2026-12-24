import type { ActionContext } from '@tradk/framework';

/**
 * A module whose default export is the template: a component that takes the
 * document's data, for the renderer that the app uses.
 */
export interface PdfTemplate<TData> {
  default: (data: TData) => unknown;
}

export interface PdfDocument<TPayload = any, TData extends object = any> {
  /** What the template shows. `undefined` if there's no such document. */
  load(context: ActionContext, payload: TPayload): Promise<TData | undefined>;
  /** What it's saved as, e.g. `quote-42.pdf`. */
  filename(data: NoInfer<TData>): string;
  /**
   * Imported when a document is rendered, so the rest of the app doesn't load
   * the template, or need to understand its files.
   */
  template(): Promise<PdfTemplate<TData>>;
  /** Data by name, for the preview (`tradk pdf dev`). */
  samples?: Record<string, NoInfer<TData>>;
}

export type PdfPayload<D> = D extends PdfDocument<infer P, any> ? P : never;

/**
 *   export const quote = defineDocument({
 *     load: async (_context, { quoteId }: { quoteId: string }) => ({ quote: await getQuote(quoteId) }),
 *     filename: ({ quote }) => `quote-${quote.id}.pdf`,
 *     template: () => import('./Quote.tsx'),
 *   });
 *
 * List it in `createDocuments({ documents })`.
 */
export function defineDocument<TPayload, TData extends object>(
  document: PdfDocument<TPayload, TData>,
): PdfDocument<TPayload, TData> {
  return document;
}
