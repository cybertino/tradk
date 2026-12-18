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
    <nav className="sticky top-0 h-screen overflow-y-auto border-r bg-sidebar px-5 py-6 text-sidebar-foreground">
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
      <AccordionTrigger className="px-3 py-2.5 text-sm text-sidebar-foreground hover:text-sidebar-accent-foreground hover:no-underline focus-visible:ring-sidebar-border data-panel-open:text-sidebar-accent-foreground [&>svg]:text-current">
        {title}
      </AccordionTrigger>

      <AccordionContent className="relative flex flex-col gap-1 pb-4 before:absolute before:top-0 before:bottom-4 before:left-4 before:border-l before:border-dashed before:border-sidebar-border">
        {items.map((item) => (
          <Link
            key={item.path}
            to={item.path}
            current={item.active}
            className="relative rounded-lg py-2 pr-3 pl-9 text-sm font-normal -outline-offset-1 hover:text-sidebar-accent-foreground hover:no-underline aria-[current=page]:bg-sidebar-accent aria-[current=page]:font-medium aria-[current=page]:text-sidebar-accent-foreground aria-[current=page]:before:absolute aria-[current=page]:before:top-1/2 aria-[current=page]:before:left-[13px] aria-[current=page]:before:size-[7px] aria-[current=page]:before:-translate-y-1/2 aria-[current=page]:before:rounded-full aria-[current=page]:before:bg-current"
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
