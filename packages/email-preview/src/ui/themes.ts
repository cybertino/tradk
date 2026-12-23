/**
 * How a client shows an email:
 * - `light`: the email's light styles.
 * - `dark`: its dark styles, in clients that support them (e.g. Apple Mail).
 * - `recoloured`: clients that ignore those may invert the colours themselves.
 *   Each does it its own way, so this is only a rough idea.
 */
export type Theme = 'light' | 'dark' | 'recoloured';

const DARK = /\(\s*prefers-color-scheme\s*:\s*dark\s*\)/gi;
const LIGHT = /\(\s*prefers-color-scheme\s*:\s*light\s*\)/gi;

const ALWAYS = '(min-width: 0px)';
const NEVER = '(max-width: 0px)';

const RECOLOURED =
  'html { background: #fff; filter: invert(1) hue-rotate(180deg); } ' +
  'img { filter: invert(1) hue-rotate(180deg); }';

export function hasDarkStyles(html: string): boolean {
  return html.search(DARK) >= 0;
}

/** The email as the theme shows it, whatever the browser's own theme is. */
export function withTheme(html: string, theme: Theme): string {
  const dark = theme === 'dark';
  const themed = html
    .replace(DARK, dark ? ALWAYS : NEVER)
    .replace(LIGHT, dark ? NEVER : ALWAYS);
  const style =
    `:root { color-scheme: only ${dark ? 'dark' : 'light'}; } ` +
    (theme === 'recoloured' ? RECOLOURED : '');

  return insertIntoHead(
    themed,
    `<base target="_blank"><style>${style}</style>`,
  );
}

function insertIntoHead(html: string, content: string): string {
  return /<\/head>/i.test(html)
    ? html.replace(/<\/head>/i, () => `${content}</head>`)
    : content + html;
}
