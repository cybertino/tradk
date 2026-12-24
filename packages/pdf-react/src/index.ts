import type { PdfRenderer } from '@tradk/pdf';
import type { Font } from '@react-pdf/renderer';
import type { ComponentType } from 'react';

/** What `Font.register()` takes: a family with one file, or one for each weight and style. */
export type PdfFont = Parameters<typeof Font.register>[0];

export interface ReactPdfOptions {
  /**
   * Fonts for `fontFamily`, from TTF or WOFF files. PDFs have a few fonts built
   * in, e.g. Helvetica, but those only have the letters of Western Europe.
   */
  fonts?: PdfFont[];
}

/**
 * Makes PDFs of React components, whose elements come from
 * `@react-pdf/renderer`. The template returns its `<Document>`:
 *
 *   createDocuments({ renderer: useReactPdf(), documents: { quote } });
 */
export function useReactPdf({ fonts = [] }: ReactPdfOptions = {}): PdfRenderer {
  let loaded: ReturnType<typeof loadLibrary> | undefined;

  return {
    name: 'react-pdf',

    async render(template, data) {
      const { renderToBuffer, createElement } = await (loaded ??=
        loadLibrary(fonts));

      return renderToBuffer(
        createElement(template as ComponentType<object>, data) as never,
      );
    },
  };
}

/** Here, so an app that makes no PDFs doesn't load it. */
async function loadLibrary(fonts: PdfFont[]) {
  const [{ Font, renderToBuffer }, { createElement }] = await Promise.all([
    import('@react-pdf/renderer'),
    import('react'),
  ]);

  for (const font of fonts) {
    Font.register(font);
  }

  return { renderToBuffer, createElement };
}
