import type { ItemList, LoadRequest } from './api.js';
import type { AppModules } from './appModules.js';
import { decodeData, encodeData } from './data.js';

/** What the app has to show, e.g. the emails of its mailer. */
export interface PreviewSource {
  items: Record<string, { samples?: Record<string, object> }>;
  /** An item's data for a payload. Runs in the app's context. */
  load(name: string, payload: unknown): Promise<object | undefined>;
}

/** Gets what the app has now: its files may have changed. */
export type GetSource<S extends PreviewSource> = () => Promise<S>;

export async function listItems(
  modules: AppModules,
  getSource: GetSource<PreviewSource>,
): Promise<ItemList> {
  const { items } = await getSource();

  return {
    canLoad: modules.canLoad,
    items: Object.entries(items).map(([name, { samples = {} }]) => ({
      name,
      samples: encodeData(samples) as Record<string, unknown>,
    })),
  };
}

/** An item's data for a payload, from the app's database. */
export async function loadData(
  modules: AppModules,
  getSource: GetSource<PreviewSource>,
  { name, payload }: LoadRequest,
): Promise<{ data: unknown }> {
  const source = await getSource();

  checkItem(source, name);

  const tradk = await modules.tradk();
  const data = await tradk.run(() => source.load(name, payload));

  if (!data) {
    throw new Error('There is nothing for this: `load()` returned no data.');
  }

  return { data: encodeData(data) };
}

/** The data that the page sent, once it's known that the app has the item. */
export function itemData(
  source: PreviewSource,
  { name, data }: { name: string; data: unknown },
): object {
  checkItem(source, name);

  return decodeData(data) as object;
}

function checkItem({ items }: PreviewSource, name: string): void {
  if (!Object.hasOwn(items, name)) {
    throw new Error(`The app has no "${name}".`);
  }
}
