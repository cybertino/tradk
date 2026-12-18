import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { useLayout } from '../hooks/useLayout.js';

/**
 * What can be done on the page now, shown in the layout's header. Any component of a page can have some, a plugin's
 * too, and they're there for as long as it renders them:
 *
 *   {changed && (
 *     <PageActions>
 *       <HeaderButton icon={<Undo2Icon />} onPress={reset}>
 *         Discard
 *       </HeaderButton>
 *     </PageActions>
 *   )}
 */
export function PageActions({ children }: { children: ReactNode }) {
  const { actionsOutlet } = useLayout();

  return actionsOutlet ? (
    createPortal(children, actionsOutlet)
  ) : (
    <div className="mb-6 flex">{children}</div>
  );
}
