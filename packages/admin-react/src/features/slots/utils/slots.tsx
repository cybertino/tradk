import type { ComponentType } from 'react';

import { useAdmin } from '../../../hooks/useAdmin.js';
import { ReplacedSlot } from '../components/ReplacedSlot.js';
import type { Slot } from '../slot.types.js';

/**
 * Makes a component that apps can replace. Use the result everywhere, also in
 * plugins, so a replacement is used everywhere too:
 *
 *   export const CustomerCard = defineSlot('CustomerCard', DefaultCustomerCard);
 */
export function defineSlot<P extends object>(
  name: string,
  Default: ComponentType<P>,
): Slot<P> {
  const slot: Slot<P> = (props) => {
    const entry = useAdmin().components.get(slot);

    if (!entry) {
      return <Default {...props} />;
    }

    return <ReplacedSlot key={entry.id} entry={entry} props={props} />;
  };

  slot.displayName = name;

  return slot;
}
