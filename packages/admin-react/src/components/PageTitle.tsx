import { ArrowLeftIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { defineSlot } from '../features/slots/utils/slots.js';
import { useLayout } from '../hooks/useLayout.js';
import { Link } from '../features/pages/components/Link.js';
import { useAdmin } from '../hooks/useAdmin.js';
import { usePagePlace } from '../hooks/usePagePlace.js';
import { Breadcrumbs } from './Breadcrumbs.js';

export interface PageTitleProps {
  children: ReactNode;
}

/** The page's heading, and where the page is. It's shown in the layout's header, after a link back to the list for a page under one. */
export function DefaultPageTitle({ children }: PageTitleProps) {
  const { titleOutlet } = useLayout();

  const title = (
    <>
      <h1 className="truncate text-base leading-tight font-semibold tracking-wide uppercase">
        {children}
      </h1>
      <Breadcrumbs>{children}</Breadcrumbs>
    </>
  );

  return titleOutlet ? (
    createPortal(
      <div className="flex items-center gap-2">
        <BackLink title={children} />
        <div className="grid min-w-0 flex-1 grid-cols-1 gap-1">{title}</div>
      </div>,
      titleOutlet,
    )
  ) : (
    <div className="mb-6 grid grid-cols-1 gap-1">{title}</div>
  );
}

/** To the menu's page that this one is under, e.g. from an order to Orders, as it was: a list with its filters and page. */
function BackLink({ title }: { title: ReactNode }) {
  const place = usePagePlace(title);
  const { lastVisitOf } = useAdmin();

  if (!place?.isUnderItem) {
    return null;
  }

  return (
    <Link
      to={lastVisitOf(place.item.path)}
      restoreScroll
      aria-label={`Back to ${place.item.title}`}
      className="-ml-2 flex size-9 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-foreground/6 hover:text-foreground"
    >
      <ArrowLeftIcon className="size-5" />
    </Link>
  );
}

export const PageTitle = defineSlot('PageTitle', DefaultPageTitle);
