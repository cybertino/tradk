import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

/** Images that browsers show. No SVG: it can have scripts. */
const EXTENSIONS: Record<string, string> = {
  'image/avif': 'avif',
  'image/gif': 'gif',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const URL_PREFIX = '/uploads/';

/** Only names that `saveUpload()` gives, so no other file can be read or deleted. */
const NAME = /^[0-9a-f-]{36}\.(avif|gif|jpg|png|webp)$/;

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

/** The example keeps files next to itself. A shop with several servers would use a storage service, e.g. S3. */
const directory = () =>
  process.env.UPLOADS_DIR ?? path.join(process.cwd(), 'uploads');

/** Returns the image's URL, or nothing if it's of another type. */
export async function saveUpload(
  type: string,
  content: Uint8Array,
): Promise<string | undefined> {
  const extension = EXTENSIONS[type];

  if (!extension) {
    return undefined;
  }

  const name = `${randomUUID()}.${extension}`;

  await mkdir(directory(), { recursive: true });
  await writeFile(path.join(directory(), name), content);

  return URL_PREFIX + name;
}

export async function readUpload(
  name: string,
): Promise<{ type: string; content: Uint8Array<ArrayBuffer> } | undefined> {
  if (!NAME.test(name)) {
    return undefined;
  }

  const extension = path.extname(name).slice(1);
  const [type] = Object.entries(EXTENSIONS).find(
    ([, known]) => known === extension,
  )!;

  try {
    const content = new Uint8Array(
      await readFile(path.join(directory(), name)),
    );

    return { type, content };
  } catch {
    return undefined;
  }
}

/** Does nothing for images that are somewhere else. */
export async function deleteUpload(url: string): Promise<void> {
  const name = url.startsWith(URL_PREFIX) ? url.slice(URL_PREFIX.length) : '';

  if (NAME.test(name)) {
    await rm(path.join(directory(), name), { force: true });
  }
}
