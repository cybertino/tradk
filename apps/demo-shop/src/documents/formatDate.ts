const TIME_ZONE = process.env.SHOP_TIME_ZONE ?? 'UTC';

/** In the shop's time zone, as a document is the same for everyone. */
export function formatDate(date: Date): string {
  return new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'long',
    timeZone: TIME_ZONE,
  }).format(date);
}
