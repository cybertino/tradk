/** In the time zone of the browser, e.g. `23 Dec 2026, 22:41`. */
export function formatDateTime(
  date: Date,
  { seconds = false }: { seconds?: boolean } = {},
): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);

  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value;

  const time = [part('hour'), part('minute')];

  if (seconds) {
    time.push(part('second'));
  }

  return `${part('day')} ${part('month')} ${part('year')}, ${time.join(':')}`;
}
