import {
  ConfirmButton,
  ErrorMessage,
  PageActions,
  PageTitle,
  useAction,
  useAdmin,
  useForm,
} from '@tradk/admin-react';
import { Trash2Icon } from 'lucide-react';
import { useState } from 'react';

import type { ShopAdminRoutes } from '../../../routes.js';
import type { BaseFacet } from '../facet.types.js';
import {
  draftOf,
  facetChangesOf,
  type FacetDraft,
  removedValues,
} from '../utils/facetDraft.js';
import { FacetForm, productsText } from './FacetForm.js';

interface FacetDetailProps {
  facet: BaseFacet;
  routes: ShopAdminRoutes;
  path: string;
}

export function FacetDetail({ facet, routes, path }: FacetDetailProps) {
  const { run, running } = useAction(routes.updateFacet);
  const { errors, fail, reset } = useForm();

  // Only once something was changed
  const [changed, setChanged] = useState<FacetDraft>();
  const draft = changed ?? draftOf(facet);

  function discard(): void {
    setChanged(undefined);
    reset();
  }

  async function save(tidy: FacetDraft): Promise<void> {
    const [, error] = await run({
      params: { id: facet.id },
      body: facetChangesOf(facet, tidy),
    });

    if (error?.code === 'LIST_CHANGED') {
      fail({
        ...error,
        message:
          'The values have changed in the meantime. Discard your changes to see them.',
      });
    } else if (error) {
      fail(error, { code: 'Another facet has this code.' });
    } else {
      discard();
    }
  }

  return (
    <>
      <PageTitle>{facet.name}</PageTitle>

      <DeleteFacet facet={facet} route={routes.deleteFacet} path={path} />

      <FacetForm
        // Locked again once another code is saved
        key={facet.code}
        draft={draft}
        onChange={setChanged}
        submit="Save"
        running={running}
        changed={changed !== undefined}
        errors={errors}
        onSubmit={save}
        onDiscard={discard}
      >
        <RemovedValues facet={facet} draft={draft} />
      </FacetForm>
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
    <div role="status" className="mt-3 space-y-1 text-sm text-destructive">
      {used.map(({ id, name, productCount }) => (
        <p key={id}>
          Saving removes "{name}" from {productsText(productCount)}.
        </p>
      ))}
    </div>
  );
}

interface DeleteFacetProps {
  facet: BaseFacet;
  route: ShopAdminRoutes['deleteFacet'];
  path: string;
}

function DeleteFacet({ facet, route, path }: DeleteFacetProps) {
  const { navigate } = useAdmin();
  const { errors, fail } = useForm();
  const { run, running } = useAction(route, {
    onSuccess: () => navigate(path),
  });
  const { id, productCount } = facet;

  async function remove(): Promise<void> {
    const [, error] = await run({ params: { id } });

    if (error) {
      fail(error);
    }
  }

  return (
    <>
      <PageActions>
        <ConfirmButton
          icon={<Trash2Icon />}
          question={
            productCount === 0
              ? 'Delete the facet?'
              : `Delete the facet, also from ${productsText(productCount)}?`
          }
          confirm="Delete with its values"
          disabled={running}
          onConfirm={remove}
        >
          Delete
        </ConfirmButton>
      </PageActions>

      {errors.form && <ErrorMessage message={errors.form} />}
    </>
  );
}
