import { SidePanelFooter, useAction, useForm } from '@tradk/admin-react';
import { useState } from 'react';

import type { ShopAdminRoutes } from '../../../routes.js';
import type { BaseFacet } from '../facet.types.js';
import {
  draftOf,
  facetChangesOf,
  type FacetDraft,
  productsText,
  removedValues,
} from '../utils/facetDraft.js';
import { DeleteFacet } from './DeleteFacet.js';
import { FacetForm } from './FacetForm.js';

interface FacetDetailProps {
  facet: BaseFacet;
  routes: ShopAdminRoutes;
  open: boolean;
  /** It was saved or deleted. */
  onDone(): void;
}

export function FacetDetail({ facet, routes, open, onDone }: FacetDetailProps) {
  const { run, running } = useAction(routes.updateFacet, { onSuccess: onDone });
  const { errors, fail } = useForm();

  // Only once something was changed
  const [changed, setChanged] = useState<FacetDraft>();
  const draft = changed ?? draftOf(facet);

  async function save(tidy: FacetDraft): Promise<void> {
    const [, error] = await run({
      params: { id: facet.id },
      body: facetChangesOf(facet, tidy),
    });

    if (error?.code === 'LIST_CHANGED') {
      fail({
        ...error,
        message:
          'The values have changed in the meantime. Close it and discard your changes to see them.',
      });
    } else if (error) {
      fail(error, { code: 'Another facet has this code.' });
    }
  }

  return (
    <>
      <FacetForm
        draft={draft}
        onChange={setChanged}
        submit="Save"
        disabled={running || changed === undefined}
        unsaved={open && changed !== undefined}
        errors={errors}
        onSubmit={save}
      >
        <RemovedValues facet={facet} draft={draft} />
      </FacetForm>

      <SidePanelFooter>
        <DeleteFacet
          facet={facet}
          route={routes.deleteFacet}
          onDeleted={onDone}
          onError={fail}
        />
      </SidePanelFooter>
    </>
  );
}

/** Says what saving takes from products. */
function RemovedValues({
  facet,
  draft,
}: {
  facet: BaseFacet;
  draft: FacetDraft;
}) {
  const used = removedValues(facet, draft).filter(
    ({ productCount }) => productCount > 0,
  );

  if (used.length === 0) {
    return null;
  }

  return (
    <div role="status" className="space-y-1 px-1 text-sm text-destructive">
      {used.map(({ id, name, productCount }) => (
        <p key={id}>
          Saving removes "{name}" from {productsText(productCount)}.
        </p>
      ))}
    </div>
  );
}
