import path from 'node:path';
import type { PdfFont } from '@tradk/pdf-react';

/** The families of the documents' theme, by the names of their files. */
const FAMILIES = {
  'Noto Sans': 'latin',
  'Noto Sans Latin Extended': 'latin-ext',
  'Noto Sans Cyrillic': 'cyrillic',
  'Noto Sans Greek': 'greek',
};

export function pdfFonts(): PdfFont[] {
  return Object.entries(FAMILIES).map(([family, subset]) => ({
    family,
    fonts: [400, 700].map((fontWeight) => ({
      fontWeight,
      src: fontFile(subset, fontWeight),
    })),
  }));
}

/** By its path, since a bundler can't follow fonts. Commands run in the app's directory. */
function fontFile(subset: string, weight: number): string {
  return path.join(
    process.cwd(),
    'node_modules/@fontsource/noto-sans/files',
    `noto-sans-${subset}-${weight}-normal.woff`,
  );
}
