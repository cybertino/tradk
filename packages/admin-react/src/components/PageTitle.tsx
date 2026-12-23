import { ArrowLeftIcon } from 'lucide-react';
import { type ReactNode, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

import { defineSlot } from '../features/slots/utils/slots.js';
import { useLayout } from '../hooks/useLayout.js';
import { Link } from '../features/pages/components/Link.js';
import { HeaderButton } from '../primitives/HeaderButton.js';
import { useAdmin } from '../hooks/useAdmin.js';
import { usePagePlace } from '../hooks/usePagePlace.js';
import { Breadcrumbs } from './Breadcrumbs.js';

export interface PageTitleProps {
  children: ReactNode;
}

/** The page's heading, and where the page is. It's shown in the layout's header, after a link back to the list for a page under one. */
export function DefaultPageTitle({ children }: PageTitleProps) {
  const { titleOutlet } = useLayout();
  const heading = useKeptTitle();

  const title = (
    <>
      <h1
        ref={heading}
        className="truncate text-base leading-tight font-semibold tracking-wide uppercase"
      >
        {children}
      </h1>
      <Breadcrumbs>{children}</Breadcrumbs>
    </>
  );

  return titleOutlet ? (
    createPortal(
      <div className="flex h-full items-center gap-1">
        <BackLink title={children} />
        <div className="grid min-w-0 flex-1 grid-cols-1 gap-1">{title}</div>
      </div>,
      titleOutlet,
    )
  ) : (
    <div className="mb-6 grid grid-cols-1 gap-1">{title}</div>
  );
}

/** Remembers what the heading says, for the breadcrumbs of the pages under this one. */
function useKeptTitle() {
  const { location, titles } = useAdmin();
  const heading = useRef<HTMLHeadingElement>(null);

  useLayoutEffect(() => {
    titles.set(location.path, heading.current?.textContent ?? '');
  });

  return heading;
}

/** To the page that this one is under, e.g. from an order to Orders, as it was: a list with its filters and page. */
function BackLink({ title }: { title: ReactNode }) {
  const place = usePagePlace(title);
  const { lastVisitOf, parent, titles } = useAdmin();

  const item = place?.isUnderItem ? place.item : undefined;
  const to = parent ?? item?.path;

  if (to === undefined) {
    return null;
  }

  const name = parent === undefined ? item?.title : titles.get(parent);

  return (
    <HeaderButton
      // At the very edge, without the header's padding
      className="-ml-4 lg:-ml-8"
      aria-label={name ? `Back to ${name}` : 'Back'}
      render={
        <Link
          to={lastVisitOf(to)}
          restoreScroll
          className="hover:no-underline"
        />
      }
    >
      <ArrowLeftIcon className="size-5 sm:size-7" />
    </HeaderButton>
  );
}

export const PageTitle = defineSlot('PageTitle', DefaultPageTitle);
