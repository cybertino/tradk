import { createDocuments, defineDocument } from '@tradk/pdf';
import { expect, it } from 'vitest';

import { useReactPdf } from '../src/index.js';

const letter = defineDocument({
  load: async (_context, data: { name: string; pages: number }) => data,
  filename: () => 'letter.pdf',
  template: () => import('./fixtures/Letter.js'),
});

const documents = createDocuments({
  renderer: useReactPdf(),
  documents: { letter },
});

it('makes a PDF of a React component', async () => {
  const { content } = await documents.renderData('letter', {
    name: 'Ada',
    pages: 2,
  });
  const source = Buffer.from(content).toString('latin1');

  expect(source.startsWith('%PDF-')).toBe(true);
  expect(source).toContain('/Count 2');
});
