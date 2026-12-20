import { PageTitle, useAction, useAdmin, useForm } from '@tradk/admin-react';
import { useState } from 'react';

import type { ShopAdminRoutes } from '../../../routes.js';
import { type FacetDraft, newFacet, newFacetOf } from '../utils/facetDraft.js';
import { FacetForm } from './FacetForm.js';

interface FacetCreateProps {
  route: ShopAdminRoutes['createFacet'];
  path: string;
}

export function FacetCreate({ route, path }: FacetCreateProps) {
  const { navigate } = useAdmin();
  const { run, running } = useAction(route, {
    onSuccess: ({ id }) => navigate(`${path}/${id}`),
  });
  const { errors, fail } = useForm();
  const [draft, setDraft] = useState(newFacet);

  async function create(facet: FacetDraft): Promise<void> {
    const [, error] = await run({ body: newFacetOf(facet) });

    if (error) {
      fail(error, { code: 'Another facet has this code.' });
    }
  }

  return (
    <>
      <PageTitle>New facet</PageTitle>

      <FacetForm
        draft={draft}
        onChange={setDraft}
        submit="Create"
        running={running}
        errors={errors}
        onSubmit={create}
      />
    </>
  );
}
