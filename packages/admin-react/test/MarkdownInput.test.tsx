// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';

import { DefaultMarkdownInput } from '../src/components/MarkdownInput.js';

// The editor scrolls to what's typed, and jsdom has no layout
Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
Range.prototype.getBoundingClientRect = () => new DOMRect();

afterEach(cleanup);

const onChange = vi.fn();

function Form({ start }: { start: string }) {
  const [value, setValue] = useState(start);

  return (
    <>
      <DefaultMarkdownInput
        label="Description"
        value={value}
        onChange={(next) => {
          onChange(next);
          setValue(next);
        }}
      />
      <button onClick={() => setValue(start)}>Discard</button>
    </>
  );
}

const press = (name: string) =>
  fireEvent.click(screen.getByRole('button', { name }));

it('shows Markdown formatted, and gives Markdown back', async () => {
  render(<Form start={'Made of **cotton**.\n\n- Soft\n- Warm'} />);

  const editor = await screen.findByRole('textbox', { name: 'Description' });

  expect(editor.querySelector('strong')?.textContent).toBe('cotton');
  expect(editor.querySelectorAll('li')).toHaveLength(2);
  expect(onChange).not.toHaveBeenCalled();

  press('Heading');

  expect(onChange).toHaveBeenLastCalledWith(
    '## Made of **cotton**.\n\n- Soft\n- Warm',
  );

  press('Discard');

  await waitFor(() => expect(editor.querySelector('h2')).toBeNull());
});

it('adds a link, and nothing for an empty text', async () => {
  render(<Form start="" />);
  await screen.findByRole('textbox', { name: 'Description' });

  press('Link');
  fireEvent.change(screen.getByLabelText('Link address'), {
    target: { value: 'https://example.com' },
  });
  press('Confirm');

  expect(onChange.mock.lastCall![0]).toMatch(/https:\/\/example\.com/);

  // Toggled twice, it's an empty paragraph again
  cleanup();
  render(<Form start="" />);
  await screen.findByRole('textbox', { name: 'Description' });
  press('Heading');
  press('Heading');

  expect(onChange).toHaveBeenLastCalledWith('');
});
