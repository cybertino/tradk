import { useQuery } from '@tanstack/react-query';

import { Skeleton } from '../../../primitives/Skeleton.js';
import type { ComponentEntry } from '../slot.types.js';
import { loadInBatch } from '../utils/batches.js';

/** How long added props are used again without loading them, e.g. when going back to a list. */
const FRESH_FOR = 30_000;

interface ReplacedProps {
  entry: ComponentEntry;
  props: object;
}

/** A slot's component that the app replaced, with the props it adds. */
export function ReplacedSlot({ entry, props }: ReplacedProps) {
  const { component: Component } = entry;

  if (entry.getBatchProps || asyncEntries.has(entry)) {
    return <Loaded entry={entry} props={props} />;
  }

  const added = entry.getProps?.(props);

  if (added instanceof Promise) {
    // From now on its props are loaded, and not on each render. This result is the first one's.
    asyncEntries.set(entry, { key: keyOf(props), added });
    added.catch(() => {});

    return <Loaded entry={entry} props={props} />;
  }

  return <Component {...props} {...added} />;
}

/** The entries whose `getProps` is async, with what it returned when that turned out. */
const asyncEntries = new WeakMap<
  ComponentEntry,
  { key: string; added: Promise<object> } | null
>();

function Loaded({ entry, props }: ReplacedProps) {
  const { component: Component, loading: Loading = DefaultLoading } = entry;

  const { data, error } = useQuery({
    queryKey: ['slot', entry.id, keyOf(props)],
    queryFn: () => loadAdded(entry, props),
    staleTime: FRESH_FOR,
  });

  if (data) {
    return <Component {...props} {...data} />;
  }

  return error ? <LoadError error={error} /> : <Loading {...props} />;
}

function loadAdded(entry: ComponentEntry, props: object): Promise<object> {
  if (entry.getBatchProps) {
    return loadInBatch(entry, props);
  }

  const first = asyncEntries.get(entry);

  asyncEntries.set(entry, null);

  return first?.key === keyOf(props)
    ? first.added
    : Promise.resolve(entry.getProps!(props));
}

/** The data in the props. Functions aren't part of it, nor are React elements, which can't be JSON. */
function keyOf(props: object): string {
  return JSON.stringify(props, (_key, value) =>
    value?.$$typeof ? undefined : value,
  );
}

function DefaultLoading() {
  return <Skeleton className="h-14" aria-busy="true" />;
}

function LoadError({ error }: { error: Error }) {
  return (
    <div className="text-sm text-destructive" role="alert">
      {error.message}
    </div>
  );
}
