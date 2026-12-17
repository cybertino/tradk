import { useQuery } from '@tanstack/react-query';
import type { ComponentType } from 'react';

import { useAdmin } from './context.js';
import { loadInBatch } from './batches.js';
import type { RegistryEntry, Slot } from './registry.js';

/** How long added props are used again without loading them, e.g. when going back to a list. */
const FRESH_FOR = 30_000;

/**
 * Makes a component that apps can replace. Use the result everywhere, also in
 * plugins, so a replacement is used everywhere too:
 *
 *   export const CustomerCard = defineSlot('CustomerCard', DefaultCustomerCard);
 */
export function defineSlot<P extends object>(
  name: string,
  Default: ComponentType<P>,
): Slot<P> {
  const slot: Slot<P> = (props) => {
    const entry = useAdmin().registry.get(slot);

    if (!entry) {
      return <Default {...props} />;
    }

    return <Replaced key={entry.id} entry={entry} props={props} />;
  };

  slot.displayName = name;

  return slot;
}

interface ReplacedProps {
  entry: RegistryEntry;
  props: object;
}

function Replaced({ entry, props }: ReplacedProps) {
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
  RegistryEntry,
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

function loadAdded(entry: RegistryEntry, props: object): Promise<object> {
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
  return <div className="tradk-skeleton" aria-busy="true" />;
}

function LoadError({ error }: { error: Error }) {
  return (
    <div className="tradk-error" role="alert">
      {error.message}
    </div>
  );
}
