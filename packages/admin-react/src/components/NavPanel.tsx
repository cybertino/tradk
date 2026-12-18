import { useState } from 'react';

import { Link } from '../features/pages/components/Link.js';
import type { NavSection } from '../features/pages/page.types.js';
import { currentPlace } from '../features/pages/utils/navigation.js';
import { defineSlot } from '../features/slots/utils/slots.js';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '../primitives/Accordion.js';
import {
  SidebarContent,
  SidebarMenu,
  sidebarMenuButtonVariants,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from '../primitives/Sidebar.js';
import { cn } from '../utils/cn.js';

export interface NavPanelProps {
  navigation: NavSection[];
}

/** The sections fold. The current page's opens by itself, and the others stay as they were left. */
export function DefaultNavPanel({ navigation }: NavPanelProps) {
  const [open, setOpen] = useOpenSections(
    currentPlace(navigation)?.section.title,
  );

  return (
    <nav aria-label="Menu" className="flex min-h-0 flex-1 flex-col">
      <SidebarContent className="px-5 py-4">
        <Accordion
          multiple
          value={open}
          onValueChange={setOpen}
          render={<SidebarMenu />}
        >
          {navigation.map((section) => (
            <NavPanelSection key={section.title} section={section} />
          ))}
        </Accordion>
      </SidebarContent>
    </nav>
  );
}

export const NavPanel = defineSlot('NavPanel', DefaultNavPanel);

function NavPanelSection({ section }: { section: NavSection }) {
  const { title, icon: Icon, items } = section;

  return (
    <AccordionItem
      value={title}
      className="not-last:border-b-0"
      render={<SidebarMenuItem />}
    >
      <AccordionTrigger
        className={cn(
          sidebarMenuButtonVariants(),
          'py-0 hover:no-underline [&>svg]:text-current [&>svg:last-child]:ml-auto [&>svg:last-child]:size-4',
        )}
      >
        {Icon && <Icon />}
        {title}
      </AccordionTrigger>

      <AccordionContent>
        <SidebarMenuSub>
          {items.map((item) => (
            <SidebarMenuSubItem key={item.path}>
              <SidebarMenuSubButton
                isActive={item.active}
                render={<Link to={item.path} current={item.active} />}
              >
                {item.title}
              </SidebarMenuSubButton>
            </SidebarMenuSubItem>
          ))}
        </SidebarMenuSub>
      </AccordionContent>
    </AccordionItem>
  );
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
