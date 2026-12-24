import { createDocuments } from '@tradk/pdf';
import { useReactPdf } from '@tradk/pdf-react';

import { orderSummary } from '../documents/orderSummary.ts';
import { quote } from '../documents/quote.ts';
import { pdfFonts } from './pdfFonts.ts';

/** The shop's PDFs. They're made when someone asks for them, and not stored. */
export const documents = createDocuments({
  renderer: useReactPdf({ fonts: pdfFonts() }),
  documents: { quote, orderSummary },
});
