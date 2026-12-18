import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { defineSlot } from '../features/slots/utils/slots.js';
import { useLayout } from '../hooks/useLayout.js';
import { Breadcrumbs } from './Breadcrumbs.js';

export interface PageTitleProps {
  children: ReactNode;
}

/** The page's heading, and where the page is. It's shown in the layout's header. */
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
      <div className="grid grid-cols-1 gap-1">{title}</div>,
      titleOutlet,
    )
  ) : (
    <div className="mb-6 grid grid-cols-1 gap-1">{title}</div>
  );
}

export const PageTitle = defineSlot('PageTitle', DefaultPageTitle);
