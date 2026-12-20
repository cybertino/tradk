import { useAction, useForm } from '@tradk/admin-react';
import { useState } from 'react';

import type { ShopAdminRoutes } from '../../../routes.js';
import { type FacetDraft, newFacet, newFacetOf } from '../utils/facetDraft.js';
import { FacetForm } from './FacetForm.js';

interface FacetCreateProps {
  route: ShopAdminRoutes['createFacet'];
  open: boolean;
  onDone(): void;
}

export function FacetCreate({ route, open, onDone }: FacetCreateProps) {
  const { run, running } = useAction(route, { onSuccess: onDone });
  const { errors, fail } = useForm();
  const [changed, setChanged] = useState<FacetDraft>();
  const [empty] = useState(newFacet);

  async function create(facet: FacetDraft): Promise<void> {
    const [, error] = await run({ body: newFacetOf(facet) });

    if (error) {
      fail(error, { code: 'Another facet has this code.' });
    }
  }

  return (
    <FacetForm
      draft={changed ?? empty}
      onChange={setChanged}
      submit="Create"
      disabled={running}
      unsaved={open && changed !== undefined}
      errors={errors}
      onSubmit={create}
    />
  );
}
