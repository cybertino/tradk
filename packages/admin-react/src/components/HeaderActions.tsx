import { defineSlot } from '../features/slots/utils/slots.js';

/** What's at the end of the header. Empty, for the app to fill: who's signed in, a link to the shop. */
export function DefaultHeaderActions() {
  return null;
}

export const HeaderActions = defineSlot('HeaderActions', DefaultHeaderActions);
