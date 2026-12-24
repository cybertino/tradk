/** A kind of file that can be uploaded. */
export interface AssetType {
  /** E.g. `image/png`. */
  contentType: string;
  /** Without dots, in lower case. The first one is for the stored file. */
  extensions: [string, ...string[]];
  /**
   * Whether browsers may show it, on the shop's own address. Only for what
   * can't run scripts: others, e.g. HTML and SVG, are downloaded.
   */
  inline?: boolean;
  /** In bytes, in place of the `maxSize` for all. */
  maxSize?: number;
  /** Whether a file starts as this type does. Without it, its extension is enough. */
  matches?(start: Uint8Array): boolean;
}

/** How much of a file `matches()` gets, if it has as much. */
export const START_LENGTH = 4096;

export function extensionOf(filename: string): string {
  const dot = filename.lastIndexOf('.');

  return dot === -1 ? '' : filename.slice(dot + 1).toLowerCase();
}

export function typeOf(
  types: AssetType[],
  filename: string,
): AssetType | undefined {
  const extension = extensionOf(filename);

  return types.find(({ extensions }) => extensions.includes(extension));
}
