import { DeliveryStatus } from '@tradk/admin-react';

import type { ListedEmail } from '../types.js';
import { attemptOf } from '../utils/emailTexts.js';

/** Why an email isn't sent, or what failed before it was. */
export function EmailStatus({ email }: { email: ListedEmail }) {
  const { status, attempts, failures } = email;

  return (
    <DeliveryStatus
      status={status}
      attempts={attempts}
      failures={failures.map(attemptOf)}
    />
  );
}
