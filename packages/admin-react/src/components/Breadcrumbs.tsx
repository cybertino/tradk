import type { ReactNode } from 'react';

import { Link } from '../features/pages/components/Link.js';
import { isSinglePage } from '../features/pages/utils/navigation.js';
import { useAdmin } from '../hooks/useAdmin.js';
import { usePagePlace } from '../hooks/usePagePlace.js';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '../primitives/Breadcrumb.js';

/** Where the page is: `Sales > Orders > Order #1`. Not on a phone, where the header has no room for it. `children` is its own name, for one under a page of the menu. */
export function Breadcrumbs({ children }: { children: ReactNode }) {
  const { parent, titles } = useAdmin();
  const place = usePagePlace(children);

  if (!place) {
    return null;
  }

  const { section, item, isUnderItem } = place;
  const single = isSinglePage(section);
  // Not known if the browser loaded this page first
  const parentTitle =
    parent && parent !== item.path ? titles.get(parent) : undefined;

  // It would only say what the title says
  if (single && !isUnderItem) {
    return null;
  }

  return (
    <Breadcrumb className="max-sm:hidden">
      <BreadcrumbList className="flex-nowrap overflow-hidden whitespace-nowrap">
        {!single && (
          <>
            <BreadcrumbItem>{section.title}</BreadcrumbItem>
            <BreadcrumbSeparator />
          </>
        )}

        {isUnderItem && (
          <>
            <BreadcrumbItem>
              <BreadcrumbLink render={<Link to={item.path} />}>
                {item.title}
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
          </>
        )}

        {parent && parentTitle && (
          <>
            <BreadcrumbItem>
              <BreadcrumbLink render={<Link to={parent} />}>
                {parentTitle}
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
          </>
        )}

        <BreadcrumbItem className="min-w-0">
          <BreadcrumbPage className="truncate">
            {isUnderItem ? children : item.title}
          </BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  );
}
