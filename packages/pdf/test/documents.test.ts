import { createTradk, defineCore } from '@tradk/framework';
import { beforeAll, describe, expect, expectTypeOf, it } from 'vitest';

import {
  createDocuments,
  defineDocument,
  type PdfRenderer,
} from '../src/index.js';

/** Without a database: `load()` doesn't use it. */
const context = {
  transaction: (fn: (tx: unknown) => unknown) => fn(context),
};
const db = {
  connect() {},
  async disconnect() {},
  createContext: () => context,
};

const renderer: PdfRenderer = {
  name: 'test',

  async render(template, data) {
    const text = (template as (data: object) => string)(data);

    return new TextEncoder().encode(text);
  },
};

const letter = defineDocument({
  load: async (_context, { name }: { name: string }) =>
    name === 'nobody' ? undefined : { name },
  filename: ({ name }) => `letter-${name}.pdf`,
  template: async () => ({
    default: ({ name }: { name: string }) => `Dear ${name}`,
  }),
});

const documents = createDocuments({ renderer, documents: { letter } });

let tradk: { run<R>(fn: () => R): R };

beforeAll(() => {
  tradk = createTradk({
    db: db as never,
    core: defineCore({ name: 'shop', tables: {}, actions: {} }),
  });
});

describe('createDocuments()', () => {
  it('loads and renders a document', async () => {
    const file = await tradk.run(() =>
      documents.render('letter', { name: 'Ada' }),
    );

    expect(file).toMatchObject({
      filename: 'letter-Ada.pdf',
      contentType: 'application/pdf',
    });
    expect(new TextDecoder().decode(file.content)).toBe('Dear Ada');
  });

  it('renders given data, without a context', async () => {
    const { filename } = await documents.renderData('letter', { name: 'Bob' });

    expect(filename).toBe('letter-Bob.pdf');
  });

  it("fails if there's nothing to show", async () => {
    await expect(
      tradk.run(() => documents.render('letter', { name: 'nobody' })),
    ).rejects.toMatchObject({ code: 'NO_DOCUMENT' });
  });

  it('knows the payload of each document', () => {
    expectTypeOf(documents.render<'letter'>)
      .parameter(1)
      .toEqualTypeOf<{ name: string }>();
  });
});
