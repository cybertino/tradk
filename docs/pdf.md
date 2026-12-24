# PDFs

Quotes, order summaries, reports: documents belong to the app, like its
[emails](emails.md). `@tradk/pdf` loads the data and gives the file, and a renderer
makes it. There's one so far, `@tradk/pdf-react`, with `@react-pdf/renderer`.

## Writing one

```ts
// src/documents/quote.ts
export const quote = defineDocument({
  load: async (_context, { quoteId }: { quoteId: string }) => ({
    quote: await shop.actions.getQuote(quoteId),
  }),
  filename: ({ quote }) => `quote-${quote.id}.pdf`,
  template: () => import('./Quote.tsx'),
  samples: { typical: { quote: { ... } } },
});

// src/server/documents.ts
export const documents = createDocuments({
  renderer: useReactPdf({ fonts }),
  documents: { quote },
});
```

The template is the default export of its file: a component that takes what `load`
returns, and gives a `<Document>`. Its elements (`Page`, `View`, `Text`) come from
`@react-pdf/renderer`: there's no HTML in it, and only some of CSS.

```ts
// In a context, e.g. of a request
const { filename, contentType, content } = await documents.render('quote', {
  quoteId,
});
```

It fails with `NO_DOCUMENT` if `load` returns `undefined`. The file isn't stored: the
next one is made of the data and the template as they are then. An invoice mustn't
change, so an app that issues them has to keep the file.

A document of a few pages takes a fraction of a second. Make long reports in a
[job](jobs.md).

## Things to know about react-pdf

- **Fonts**: the ones built in PDFs (Helvetica) only have the letters of Western
  Europe. Others come from TTF or WOFF files. `fontFamily` can be a list: the first
  that has a letter shows it. See `src/server/pdfFonts.ts` in the demo shop.
- **`lineHeight`** adds up when a page is laid out more than once, which text with
  `render` (page numbers) causes: it can even move off the page. Use `gap`.
- `fixed` repeats an element on each page, e.g. a table's head. `wrap={false}` keeps
  one from being split.

## Preview

`tradk pdf dev`, with `@tradk/pdf-preview` in the app's `devDependencies` and the
documents' file as `documents` in `tradk.yaml`. It shows a document in the browser's
own viewer, again after each change of its files, with a sample's data, which can be
changed, or real data from the app's database. The viewer goes back to the first page
each time.

## Attaching them to emails

```ts
defineEmail({
  ...,
  attachments: async ({ orderId }) => [
    await documents.render('orderSummary', { orderId }),
  ],
});
```

The worker makes them just before the email is sent. See [emails](emails.md#attachments).

## Another renderer

A `PdfRenderer` has a `name` and `render(template, data)`, which returns the file's
bytes. `@tradk/pdf` doesn't know React, so e.g. one that prints HTML with Chromium could
take templates of any framework. Templates are written for one renderer.
