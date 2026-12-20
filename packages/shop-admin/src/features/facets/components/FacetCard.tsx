import { Link } from '@tradk/admin-react';
import { useEffect, useRef } from 'react';

import type { FacetCardProps } from '../facet.types.js';

/** A row that's a link as a whole. */
export function DefaultFacetCard({
  facet: { name },
  path,
  opened,
}: FacetCardProps) {
  const row = useRef<HTMLDivElement>(null);

  // A long list may have it further down when its URL is opened
  useEffect(() => {
    if (opened) {
      row.current?.scrollIntoView?.({ block: 'nearest' });
    }
  }, [opened]);

  return (
    <div
      ref={row}
      className="relative flex min-h-12 items-center py-2 pr-4 pl-1.5 text-sm"
    >
      <Link
        to={path}
        current={opened}
        className="wrap-anywhere after:absolute after:inset-0 hover:no-underline"
      >
        {name}
      </Link>
    </div>
  );
}
