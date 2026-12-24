import { SidePanelView } from '@tradk/admin-react';
import { MailIcon } from 'lucide-react';
import type { ReactNode } from 'react';

/** A tab of the side panel for the emails and SMS that the shop sent. */
export function MessagesView({ children }: { children: ReactNode }) {
  return (
    <SidePanelView title="Messages" icon={<MailIcon />}>
      {children}
    </SidePanelView>
  );
}
