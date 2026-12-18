import type { ReactNode } from 'react';

import { defineSlot } from '../features/slots/utils/slots.js';
import { Breadcrumbs } from './Breadcrumbs.js';

export interface PageTitleProps {
  children: ReactNode;
  /** Next to it, e.g. a button. */
  actions?: ReactNode;
}

/** The page's heading, and where the page is. */
export function DefaultPageTitle({ children, actions }: PageTitleProps) {
  return (
    <div
      data-slot="page-title"
      className="mb-6 flex flex-wrap items-end justify-between gap-4"
    >
      <div className="grid gap-1.5">
        <h1 className="text-base font-semibold tracking-wide uppercase">
          {children}
        </h1>
        <Breadcrumbs>{children}</Breadcrumbs>
      </div>

      {actions}
    </div>
  );
}

export const PageTitle = defineSlot('PageTitle', DefaultPageTitle);
