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

/** Where the page is: `Sales / Orders / Order #1`. `children` is its own name, for one under a page of the menu. */
export function Breadcrumbs({ children }: { children: ReactNode }) {
  const { location, navigation } = useAdmin();
  const place = currentPlace(navigation);

  if (!place) {
    return null;
  }

  const { section, item } = place;
  const isUnderItem = item.path !== location.path;

  return (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem>{section.title}</BreadcrumbItem>
        <BreadcrumbSeparator>/</BreadcrumbSeparator>

        {isUnderItem && (
          <>
            <BreadcrumbItem>
              <BreadcrumbLink render={<Link to={item.path} />}>
                {item.title}
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator>/</BreadcrumbSeparator>
          </>
        )}

        <BreadcrumbItem>
          <BreadcrumbPage>{isUnderItem ? children : item.title}</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  );
}
