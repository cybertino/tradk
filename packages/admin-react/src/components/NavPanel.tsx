import { Link } from '../features/pages/components/Link.js';
import type { NavSection } from '../features/pages/page.types.js';
import { defineSlot } from '../features/slots/utils/slots.js';

export interface NavPanelProps {
  navigation: NavSection[];
}

export function DefaultNavPanel({ navigation }: NavPanelProps) {
  return (
    <nav className="flex flex-col gap-5 border-r border-sidebar-border bg-sidebar px-3 py-6 text-sidebar-foreground">
      {navigation.map(({ title, items }) => (
        <section key={title} className="flex flex-col gap-0.5">
          <h2 className="px-3 pb-1 text-xs font-medium text-muted-foreground">
            {title}
          </h2>

          {items.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              current={item.active}
              className="rounded-md px-3 py-1.5 text-sm no-underline hover:bg-sidebar-accent hover:text-sidebar-accent-foreground hover:no-underline aria-[current=page]:bg-sidebar-accent aria-[current=page]:font-medium"
            >
              {item.title}
            </Link>
          ))}
        </section>
      ))}
    </nav>
  );
}

export const NavPanel = defineSlot('NavPanel', DefaultNavPanel);
