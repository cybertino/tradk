import { describe, expect, it } from 'vitest';

import { hasDarkStyles, withTheme } from '../src/ui/themes.js';

const html =
  '<html><head><style>@media (prefers-color-scheme:dark) { p { color: #fff } }</style></head><body>$&</body></html>';

describe('withTheme()', () => {
  it("applies the email's dark styles in the dark theme only", () => {
    expect(withTheme(html, 'dark')).toContain('@media (min-width: 0px)');
    expect(withTheme(html, 'light')).toContain('@media (max-width: 0px)');
    expect(withTheme(html, 'recoloured')).toContain('@media (max-width: 0px)');
  });

  it('keeps the rest of the email', () => {
    expect(withTheme(html, 'light')).toContain('<body>$&</body>');
    expect(withTheme('<p>No head</p>', 'dark')).toContain('<p>No head</p>');
  });
});

it('hasDarkStyles() tells if there are any', () => {
  expect(hasDarkStyles(html)).toBe(true);
  expect(hasDarkStyles(html)).toBe(true);
  expect(hasDarkStyles('<p>Hi</p>')).toBe(false);
});
