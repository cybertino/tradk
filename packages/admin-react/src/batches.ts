import type { RegistryEntry } from './registry.js';

interface Batch {
  all: object[];
  result: Promise<(props: object) => object>;
}

const pending = new WeakMap<RegistryEntry, Batch>();

/** Loads the props to add for one component, in one call with the others that appear now. */
export async function loadInBatch(
  entry: RegistryEntry,
  props: object,
): Promise<object> {
  const batch = pending.get(entry) ?? startBatch(entry);

  batch.all.push(props);

  return (await batch.result)(props);
}

function startBatch(entry: RegistryEntry): Batch {
  const all: object[] = [];

  const result = new Promise((resolve) => setTimeout(resolve)).then(() => {
    pending.delete(entry);

    return entry.getBatchProps!(all);
  });

  const batch = { all, result };
  pending.set(entry, batch);

  return batch;
}
