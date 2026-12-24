import { cn } from '../utils/cn.js';
import { formatDateTime } from '../utils/dateTime.js';

/** An attempt to send a message that failed. */
export interface FailedAttempt {
  /** Which one it was, from 1. */
  attempt: number;
  failedAt: Date;
  /** What it was sent with. */
  transport: string;
  reason: string;
}

export interface DeliveryStatusProps {
  /** `retrying`: it failed, and will be tried again. */
  status: 'sent' | 'retrying' | 'failed';
  /** All of them, with the one that sent it. */
  attempts: number;
  failures: FailedAttempt[];
}

/**
 * Whether a message (an email, an SMS) was sent, if that didn't go smoothly:
 * the last error, and the others on a click. Nothing if the first attempt sent it.
 */
export function DeliveryStatus({
  status,
  attempts,
  failures,
}: DeliveryStatusProps) {
  if (status === 'sent' && failures.length === 0) {
    return null;
  }

  const last = failures.at(-1);

  return (
    <div className="grid gap-1 text-sm">
      <p
        className={cn(
          'font-medium',
          status === 'sent' ? 'text-muted-foreground' : 'text-destructive',
        )}
      >
        {statusText(status, attempts)}
      </p>

      {status !== 'sent' && last && (
        <p className="wrap-anywhere">{last.reason}</p>
      )}

      {(status === 'sent' || failures.length > 1) && (
        <Failures failures={failures} />
      )}
    </div>
  );
}

function statusText(
  status: DeliveryStatusProps['status'],
  attempts: number,
): string {
  const count = attempts === 1 ? '1 attempt' : `${attempts} attempts`;

  switch (status) {
    case 'sent':
      return `Sent after ${count}`;

    case 'retrying':
      return `Not sent yet after ${count}, will be tried again`;

    case 'failed':
      return `Not sent after ${count}`;
  }
}

/** Above the row's link, if it has one: that's all over the row. */
function Failures({ failures }: { failures: FailedAttempt[] }) {
  return (
    <details className="relative z-10 w-fit text-muted-foreground">
      <summary className="cursor-pointer hover:text-foreground">
        What failed
      </summary>

      <ol className="mt-1 grid gap-1">
        {failures.map(({ attempt, failedAt, transport, reason }) => (
          <li key={attempt} className="wrap-anywhere">
            {attempt}. {formatDateTime(failedAt, { seconds: true })},{' '}
            {transport}: {reason}
          </li>
        ))}
      </ol>
    </details>
  );
}
