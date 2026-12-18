import { useState } from 'react';

import { Link } from '../features/pages/components/Link.js';
import type { NavSection } from '../features/pages/page.types.js';
import { defineSlot } from '../features/slots/utils/slots.js';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '../primitives/Accordion.js';

export interface NavPanelProps {
  navigation: NavSection[];
}

/** The sections fold. The current page's opens by itself, and the others stay as they were left. */
export function DefaultNavPanel({ navigation }: NavPanelProps) {
  const [open, setOpen] = useOpenSections(currentSection(navigation));

  return (
    <nav className="border-r border-sidebar-border bg-sidebar px-3 py-6 text-sidebar-foreground">
      <Accordion multiple value={open} onValueChange={setOpen}>
        {navigation.map((section) => (
          <NavPanelSection key={section.title} section={section} />
        ))}
      </Accordion>
    </nav>
  );
}

export const NavPanel = defineSlot('NavPanel', DefaultNavPanel);

function NavPanelSection({ section }: { section: NavSection }) {
  const { title, items } = section;

  return (
    <AccordionItem value={title} className="not-last:border-b-0">
      <AccordionTrigger className="px-3 py-2 text-xs text-muted-foreground hover:text-sidebar-foreground hover:no-underline">
        {title}
      </AccordionTrigger>

      <AccordionContent className="flex flex-col gap-0.5 pb-3">
        {items.map((item) => (
          <Link
            key={item.path}
            to={item.path}
            current={item.active}
            className="rounded-md px-3 py-1.5 text-sm no-underline -outline-offset-1 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground hover:no-underline aria-[current=page]:bg-sidebar-accent aria-[current=page]:font-medium"
          >
            {item.title}
          </Link>
        ))}
      </AccordionContent>
    </AccordionItem>
  );
}

function currentSection(navigation: NavSection[]): string | undefined {
  return navigation.find(({ items }) => items.some(({ active }) => active))
    ?.title;
}

/** The titles of the open sections. Going to another section's page opens that section too. */
function useOpenSections(current: string | undefined) {
  const [open, setOpen] = useState<string[]>(current ? [current] : []);
  const [previous, setPrevious] = useState(current);

  if (current !== previous) {
    setPrevious(current);

    if (current && !open.includes(current)) {
      setOpen([...open, current]);
    }
  }

  return [open, setOpen] as const;
}
