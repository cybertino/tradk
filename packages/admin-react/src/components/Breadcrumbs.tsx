import type { ReactNode } from 'react';

import { Link } from '../features/pages/components/Link.js';
import { currentPlace } from '../features/pages/utils/navigation.js';
import { useAdmin } from '../hooks/useAdmin.js';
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
  const { location, navigation } = useAdmin();
  const place = currentPlace(navigation);

  if (!place) {
    return null;
  }

  const { section, item } = place;
  // With an item in the side panel the URL is another, but the page is the same
  const isUnderItem = item.path !== location.path && children !== item.title;

  return (
    <Breadcrumb className="max-sm:hidden">
      <BreadcrumbList className="flex-nowrap overflow-hidden whitespace-nowrap">
        <BreadcrumbItem>{section.title}</BreadcrumbItem>
        <BreadcrumbSeparator />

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

        <BreadcrumbItem className="min-w-0">
          <BreadcrumbPage className="truncate">
            {isUnderItem ? children : item.title}
          </BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  );
}
