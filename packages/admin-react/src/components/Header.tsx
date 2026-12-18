import { useLayout } from '../hooks/useLayout.js';
import { HeaderActions } from './HeaderActions.js';
import { SidePanelTrigger } from './SidePanel.js';

/** Above the page. The page's `<PageTitle>` and `<PageActions>` are rendered in it. */
export function Header() {
  const { setTitleOutlet, setActionsOutlet } = useLayout();

  return (
    <header className="sticky top-0 z-10 flex h-(--header-height) shrink-0 items-center gap-3 border-b bg-card px-4 lg:px-8">
      <div ref={setTitleOutlet} className="min-w-0 flex-1" />
      <div
        ref={setActionsOutlet}
        className="flex shrink-0 items-center gap-3 empty:hidden"
      />
      <HeaderActions />
      <SidePanelTrigger />
    </header>
  );
}
