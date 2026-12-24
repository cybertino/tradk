import { createDocuments, defineDocument } from '@tradk/pdf';
import { useReactPdf } from '@tradk/pdf-react';

const letter = defineDocument({
  load: async (_context, { name }: { name: string }) => ({
    name,
    at: new Date('2026-01-02'),
  }),
  filename: ({ name }) => `letter-${name}.pdf`,
  template: () => import('./Letter.tsx'),
  samples: { ada: { name: 'Ada', at: new Date('2025-01-02') } },
});

export const documents = createDocuments({
  renderer: useReactPdf(),
  documents: { letter },
});
