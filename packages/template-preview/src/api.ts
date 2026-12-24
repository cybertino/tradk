/** What a preview's page asks its server, and gets back. */

export interface ItemInfo {
  name: string;
  /** Data by name, encoded with `encodeData()`. */
  samples: Record<string, unknown>;
}

export interface ItemList {
  items: ItemInfo[];
  /** Whether items can be loaded with real data: the app is known. */
  canLoad: boolean;
}

export interface LoadRequest {
  name: string;
  payload: unknown;
}

/** An item with data, e.g. to render it. */
export interface ItemRequest {
  name: string;
  /** Encoded with `encodeData()`. */
  data: unknown;
}

export interface Failure {
  error: string;
}
