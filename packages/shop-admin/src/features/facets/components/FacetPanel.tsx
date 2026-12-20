import {
  ErrorMessage,
  SidePanelItem,
  useAdmin,
  useSource,
} from '@tradk/admin-react';
import { Skeleton } from '@tradk/admin-react/primitives';
import { useState } from 'react';

import type { ShopAdminRoutes } from '../../../routes.js';
import { FacetCreate } from './FacetCreate.js';
import { FacetDetail } from './FacetDetail.js';

/** In place of an id. */
const NEW = 'new';

interface FacetPanelProps {
  /** From the URL: a facet's, or `new`. Open while there's one. */
  id: string | undefined;
  routes: ShopAdminRoutes;
  /** Of the list, with its filter. */
  path: string;
  onCreated(): void;
}

/** Next to the list: a new facet, or one to change. It's loaded on its own, so it needn't be in the list. */
export function FacetPanel({ id, routes, path, onCreated }: FacetPanelProps) {
  const { navigate } = useAdmin();

  // It's still shown while it slides out
  const [shown, setShown] = useState(id);

  if (id !== undefined && id !== shown) {
    setShown(id);
  }

  const open = id !== undefined;
  const isNew = shown === NEW;
  const { data, error } = useSource(
    routes.getFacet,
    { params: { id: shown ?? '' } },
    // Once it's closed it may have been deleted
    { enabled: open && !isNew },
  );
  // Until another one has loaded, it's the one before
  const facet = data?.id === shown ? data : undefined;
  const done = () => navigate(path, { force: true });

  return (
    <SidePanelItem
      open={open}
      title={isNew ? 'New facet' : (facet?.name ?? 'Facet')}
      onClose={() => navigate(path)}
      onClosed={() => setShown(undefined)}
    >
      {isNew && (
        <FacetCreate
          route={routes.createFacet}
          open={open}
          onDone={onCreated}
        />
      )}

      {facet && (
        <FacetDetail
          key={facet.id}
          facet={facet}
          routes={routes}
          open={open}
          onDone={done}
        />
      )}

      {!isNew && !facet && <Pending error={error} />}
    </SidePanelItem>
  );
}

/** An old link may be of a facet that was deleted. */
function Pending({ error }: { error: (Error & { code?: string }) | null }) {
  if (!error) {
    return <Skeleton className="h-32" aria-busy="true" />;
  }

  return (
    <ErrorMessage
      message={
        error.code === 'NOT_FOUND'
          ? "This facet doesn't exist. It may have been deleted."
          : error.message
      }
    />
  );
}
