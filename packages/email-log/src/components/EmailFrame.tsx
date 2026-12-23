/** For the links, which would open in the frame otherwise. */
const BASE = '<base target="_blank">';

/**
 * Shows an email apart from the admin: its scripts don't run and its styles
 * stay in it. A page that a link opens works as usual.
 */
export function EmailFrame({ html }: { html: string }) {
  return (
    <iframe
      title="The email"
      sandbox="allow-popups allow-popups-to-escape-sandbox"
      referrerPolicy="no-referrer"
      srcDoc={withBase(html)}
      className="h-[calc(100dvh-var(--header-height)-4rem)] min-h-96 w-full rounded-lg border bg-white"
    />
  );
}

function withBase(html: string): string {
  return /<head[^>]*>/i.test(html)
    ? html.replace(/<head[^>]*>/i, (head) => head + BASE)
    : BASE + html;
}
