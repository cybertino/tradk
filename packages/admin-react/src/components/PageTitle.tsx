import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { defineSlot } from '../features/slots/utils/slots.js';
import { useLayout } from '../hooks/useLayout.js';
import { Breadcrumbs } from './Breadcrumbs.js';

export interface PageTitleProps {
  children: ReactNode;
  /** Next to it, e.g. a button. */
  actions?: ReactNode;
}

/** The page's heading, and where the page is. It's shown in the layout's header. */
export function DefaultPageTitle({ children, actions }: PageTitleProps) {
  const { titleOutlet } = useLayout();

  const title = (
    <div className="flex items-center justify-between gap-4">
      <div className="grid min-w-0 gap-1">
        <h1 className="truncate text-base leading-tight font-semibold tracking-wide uppercase">
          {children}
        </h1>
        <Breadcrumbs>{children}</Breadcrumbs>
      </div>

      {actions}
    </div>
  );

  return titleOutlet ? (
    createPortal(title, titleOutlet)
  ) : (
    <div className="mb-6">{title}</div>
  );
}

export const PageTitle = defineSlot('PageTitle', DefaultPageTitle);
