import { useLayoutEffect } from 'react';

import { useLayout } from '../hooks/useLayout.js';
import { SlidingPanel, type SlidingPanelProps } from './SlidingPanel.js';

export type SidePanelItemProps = SlidingPanelProps;

/**
 * For a list without a side panel: the item that's open, in a panel next to the list, which makes room for it. Only on
 * a narrow screen it covers the list:
 *
 *   <SidePanelItem open={facet !== undefined} title={facet?.name} onClose={close}>
 *     <SidePanelGroup title="Values">…</SidePanelGroup>
 *   </SidePanelItem>
 */
export function SidePanelItem(props: SidePanelItemProps) {
  const { open } = props;
  const { makeRoom } = useLayout();

  useLayoutEffect(() => (open ? makeRoom() : undefined), [open, makeRoom]);

  return <SlidingPanel {...props} className="lg:shadow-none" />;
}
