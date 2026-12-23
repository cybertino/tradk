import { useLayout } from '../hooks/useLayout.js';
import { HeaderActions } from './HeaderActions.js';
import { SidePanelTrigger } from './SidePanel.js';

/** Above the page. The page's `<PageTitle>` and `<PageActions>` are rendered in it. */
export function Header() {
  const { setTitleOutlet, setActionsOutlet } = useLayout();

  return (
    <header className="sticky top-0 z-10 flex h-(--header-height) shrink-0 items-center border-b bg-card pl-4 lg:pl-8">
      <div
        ref={setTitleOutlet}
        className="mr-4 h-full min-w-0 flex-1 content-center"
      />
      <div
        ref={setActionsOutlet}
        className="flex h-full shrink-0 empty:hidden"
      />
      <HeaderActions />
      <SidePanelTrigger />
    </header>
  );
}
