import { SlidingPanel, type SlidingPanelProps } from './SlidingPanel.js';

export type SidePanelFlyoutProps = SlidingPanelProps;

/**
 * For something on the page that's changed for a moment, e.g. the price of one variant: slides in from the right edge
 * over the side panel, also if the panel is closed. The rest of the page can still be used:
 *
 *   <SidePanelFlyout open={variant !== null} title="Red / M" onClose={close}>
 *     <SidePanelGroup title="Price">…</SidePanelGroup>
 *   </SidePanelFlyout>
 */
export function SidePanelFlyout(props: SidePanelFlyoutProps) {
  return <SlidingPanel {...props} />;
}
