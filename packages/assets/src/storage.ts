/** A part of a file, e.g. where a video is played from. Both are included. */
export interface ByteRange {
  start: number;
  end: number;
}

export interface StoredFile {
  /** The whole of it, or the range that was asked for. */
  content: ReadableStream<Uint8Array>;
}

export interface FileInfo {
  contentType: string;
  /** Whether browsers may show it, rather than download it. */
  inline: boolean;
}

/** A place for files: the server's disk, or a service like Amazon S3. */
export interface AssetStorage {
  /** Kept with each asset, so it has to stay the same: `local`, `s3`. */
  name: string;

  /** Stores a file. If the content fails half-way, nothing is left of it. */
  write(
    key: string,
    content: ReadableStream<Uint8Array>,
    info: FileInfo,
  ): Promise<void>;

  /** In bytes, or nothing if there's no such file. */
  size(key: string): Promise<number | undefined>;

  read(key: string, range?: ByteRange): Promise<StoredFile>;

  /** The keys of all files in a directory, also in those within it: `list('a')` has `a/b/c.jpg`. */
  list(directory: string): Promise<string[]>;

  /** Does nothing if there's no such file. */
  delete(key: string): Promise<void>;

  /** Where browsers get it, if not from the app's server. */
  url?(key: string): string;
}
