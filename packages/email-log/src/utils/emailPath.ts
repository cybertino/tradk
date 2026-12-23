/** Where all emails are in the admin. */
export const EMAILS_PATH = '/sent-emails';

export const EMAIL_PATH = `${EMAILS_PATH}/:id`;

/** Where an email's page is. If another page than the list links to it, that's `from`, to go back to. */
export function emailPath(id: string, from: string): string {
  const path = `${EMAILS_PATH}/${encodeURIComponent(id)}`;

  return from === EMAILS_PATH
    ? path
    : `${path}?${new URLSearchParams({ from })}`;
}

/** The URL may have anything, so only a path in the admin counts: `//example.com` is another site. */
export function parentPath(from: string | undefined): string | undefined {
  return from && /^\/(?![/\\])/.test(from) ? from : undefined;
}
