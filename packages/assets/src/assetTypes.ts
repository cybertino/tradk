import type { AssetType } from './assetType.js';
import {
  isMediaContainer,
  isText,
  isWebp,
  isZip,
  startsWith,
  startsWithText,
} from './signatures.js';

const AVIF_BRANDS = ['avif', 'avis'];

const isMp4 = isMediaContainer(
  (brand) => /^(iso.|mp4.|M4V.|avc1|dash)$/.test(brand) || brand === 'MSNV',
);

function officeDocument(extension: string, contentType: string): AssetType {
  return { contentType, extensions: [extension], matches: isZip };
}

/**
 * The formats there are, by name, to choose from. Those that can have scripts
 * or macros aren't here: SVG, HTML, and Office's old and macro formats.
 */
export const assetTypes = {
  // Images that all browsers show
  jpeg: {
    contentType: 'image/jpeg',
    extensions: ['jpg', 'jpeg'],
    inline: true,
    matches: startsWith(0xff, 0xd8, 0xff),
  },
  png: {
    contentType: 'image/png',
    extensions: ['png'],
    inline: true,
    matches: startsWith(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a),
  },
  webp: {
    contentType: 'image/webp',
    extensions: ['webp'],
    inline: true,
    matches: isWebp,
  },
  avif: {
    contentType: 'image/avif',
    extensions: ['avif'],
    inline: true,
    matches: isMediaContainer((brand) => AVIF_BRANDS.includes(brand)),
  },
  gif: {
    contentType: 'image/gif',
    extensions: ['gif'],
    inline: true,
    matches: startsWithText('GIF87a', 'GIF89a'),
  },

  // Videos
  mp4: {
    contentType: 'video/mp4',
    extensions: ['mp4', 'm4v'],
    inline: true,
    matches: isMp4,
  },
  webm: {
    contentType: 'video/webm',
    extensions: ['webm'],
    inline: true,
    matches: startsWith(0x1a, 0x45, 0xdf, 0xa3),
  },
  /** What iPhones record. Not all browsers play it. */
  mov: {
    contentType: 'video/quicktime',
    extensions: ['mov'],
    inline: true,
    matches: isMediaContainer((brand) => brand === 'qt  '),
  },

  // Documents
  pdf: {
    contentType: 'application/pdf',
    extensions: ['pdf'],
    inline: true,
    matches: startsWithText('%PDF-'),
  },
  docx: officeDocument(
    'docx',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ),
  xlsx: officeDocument(
    'xlsx',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ),
  pptx: officeDocument(
    'pptx',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  ),
  odt: officeDocument('odt', 'application/vnd.oasis.opendocument.text'),
  ods: officeDocument('ods', 'application/vnd.oasis.opendocument.spreadsheet'),
  odp: officeDocument('odp', 'application/vnd.oasis.opendocument.presentation'),
  txt: {
    contentType: 'text/plain; charset=utf-8',
    extensions: ['txt'],
    inline: true,
    matches: isText,
  },
  csv: {
    contentType: 'text/csv; charset=utf-8',
    extensions: ['csv'],
    matches: isText,
  },
} satisfies Record<string, AssetType>;

const { jpeg, png, webp, avif, gif, mp4, webm, mov } = assetTypes;
const { pdf, docx, xlsx, pptx, odt, ods, odp, txt, csv } = assetTypes;

export const imageTypes: AssetType[] = [jpeg, png, webp, avif, gif];

export const videoTypes: AssetType[] = [mp4, webm, mov];

export const documentTypes: AssetType[] = [
  pdf,
  docx,
  xlsx,
  pptx,
  odt,
  ods,
  odp,
  txt,
  csv,
];

/** What can be uploaded by default. */
export const commonTypes: AssetType[] = [
  ...imageTypes,
  ...videoTypes,
  ...documentTypes,
];
