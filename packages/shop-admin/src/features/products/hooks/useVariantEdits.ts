import { useAction } from '@tradk/admin-react';
import { useState } from 'react';

import type { ShopAdminRoutes } from '../../../routes.js';
import type { BaseProduct } from '../product.types.js';
import {
  type DraftOption,
  type DraftVariant,
  hasValues,
  isComplete,
  titleOf,
  type ValueIds,
  withOptions,
  withVariantsAt,
} from '../utils/productDraft.js';
import {
  changesOf,
  editedVariant,
  messageOf,
  optionsChangeOf,
  optionsOf,
  type VariantEdits,
} from '../utils/productEdits.js';

interface Edits {
  /** By the ids of the variants. */
  changes: Record<string, VariantEdits>;
  /** All that the product will have, if they were changed. */
  options?: DraftOption[];
  /** The values of variants that exist, by their ids, where the options were changed. */
  places: Record<string, ValueIds>;
  created: DraftVariant[];
  /** The ids of those to delete. */
  removed: string[];
}

const NONE: Edits = { changes: {}, places: {}, created: [], removed: [] };

/**
 * The options and variants of a product that exists, with what was changed in them and not saved yet. Only that is
 * saved, so what has changed in the meantime stays, e.g. the stock.
 */
export function useVariantEdits(product: BaseProduct, routes: ShopAdminRoutes) {
  const [edits, setEdits] = useState(NONE);
  const update = useAction(routes.updateVariant);
  const change = useAction(routes.setProductOptions);

  const { changes, places, created, removed } = edits;
  const options = edits.options ?? optionsOf(product);
  const stored = product.variants.map((variant) =>
    editedVariant(variant, changes[variant.id], places[variant.id]),
  );
  const kept = stored.filter(({ id }) => !removed.includes(id));
  const variants = [...kept, ...created];
  const rearranged =
    edits.options !== undefined || created.length + removed.length > 0;

  function changeVariants(ids: string[], values: VariantEdits): void {
    setEdits((current) =>
      ids.reduce((next, id) => withChanges(next, id, values), current),
    );
  }

  /** Returns the ids of the variants at these places. One that was removed comes back. */
  function createVariants(wanted: ValueIds[]): string[] {
    const gone = stored.filter(({ id }) => removed.includes(id));
    const backAt = (place: ValueIds) =>
      gone.find(({ valueIds }) => hasValues(valueIds, place))?.id;

    const back = wanted.flatMap((place) => {
      const id = backAt(place);

      return id === undefined ? [] : [{ id, place }];
    });
    const added = withVariantsAt(
      { options, variants },
      wanted.filter((place) => backAt(place) === undefined),
    ).variants.slice(variants.length);
    const backIds = back.map(({ id }) => id);

    setEdits({
      ...edits,
      places: {
        ...places,
        ...Object.fromEntries(back.map(({ id, place }) => [id, place])),
      },
      created: [...created, ...added],
      removed: removed.filter((id) => !backIds.includes(id)),
    });

    return [...backIds, ...added.map(({ id }) => id)];
  }

  function removeVariants(ids: string[]): void {
    setEdits({
      ...edits,
      created: created.filter(({ id }) => !ids.includes(id)),
      removed: stored
        .map(({ id }) => id)
        .filter((id) => removed.includes(id) || ids.includes(id)),
    });
  }

  /** As in a new product: variants get a new option's first value, and go away with theirs. */
  function setOptions(next: DraftOption[]): void {
    const fitting = withOptions({ options, variants }, next).variants;
    const isStored = ({ id }: DraftVariant) =>
      stored.some((other) => other.id === id);
    const staying = fitting.filter(isStored);

    setEdits({
      ...edits,
      options: next,
      places: Object.fromEntries(
        staying.map(({ id, valueIds }) => [id, valueIds]),
      ),
      created: fitting.filter((variant) => !isStored(variant)),
      removed: stored
        .map(({ id }) => id)
        .filter((id) => !staying.some((variant) => variant.id === id)),
    });
  }

  /** Why one wasn't saved. Those before it are. */
  async function saveChanged(): Promise<string | undefined> {
    for (const { id, valueIds } of kept) {
      const values = changes[id];

      if (values) {
        const [, error] = await update.run({
          params: { id },
          body: changesOf(values),
        });

        if (error) {
          const title = titleOf(options, valueIds);

          return title ? `${title}: ${messageOf(error)}` : messageOf(error);
        }

        setEdits((current) => withoutChanges(current, id));
      }
    }

    return undefined;
  }

  /** All together, or nothing. */
  async function saveOptions(slug: string): Promise<string | undefined> {
    const [, error] = await change.run({
      params: { id: product.id },
      body: optionsChangeOf(product, {
        options,
        kept,
        created,
        removed,
        slug,
      }),
    });

    if (error) {
      return messageOf(error);
    }

    setEdits(NONE);

    return undefined;
  }

  return {
    options,
    variants,
    changes,
    changed: rearranged || Object.keys(changes).length > 0,
    isComplete: (slug: string) => isComplete({ options, variants }, slug),
    change: changeVariants,
    create: createVariants,
    remove: removeVariants,
    setOptions,
    discard: () => setEdits(NONE),

    /** Returns why it didn't work. */
    save: async (slug: string): Promise<string | undefined> =>
      (await saveChanged()) ??
      (rearranged ? await saveOptions(slug) : undefined),
  };
}

function withChanges(edits: Edits, id: string, values: VariantEdits): Edits {
  const { changes, created } = edits;

  if (created.some((variant) => variant.id === id)) {
    return {
      ...edits,
      created: created.map((variant) =>
        variant.id === id ? { ...variant, ...values } : variant,
      ),
    };
  }

  return {
    ...edits,
    changes: { ...changes, [id]: { ...changes[id], ...values } },
  };
}

function withoutChanges(edits: Edits, id: string): Edits {
  const { [id]: _, ...changes } = edits.changes;

  return { ...edits, changes };
}
