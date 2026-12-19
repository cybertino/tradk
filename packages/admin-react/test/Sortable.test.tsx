// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { Sortable, SortableItem } from '../src/index.js';

const onMove = vi.fn();

/** Each item is 40 high. */
beforeEach(() => {
  onMove.mockReset();
  render(
    <Sortable count={3} onMove={onMove}>
      {['A', 'B', 'C'].map((name, i) => (
        <SortableItem key={name} index={i} label={name}>
          {name}
        </SortableItem>
      ))}
    </Sortable>,
  );

  ['A', 'B', 'C'].forEach((name, i) => {
    itemOf(name).getBoundingClientRect = () => new DOMRect(0, i * 40, 100, 40);
  });
});

afterEach(cleanup);

const handleOf = (name: string) =>
  screen.getByRole('button', { name: new RegExp(`^Move ${name}`) });
const itemOf = (name: string) => handleOf(name).parentElement!;

/** jsdom's pointer events don't have all that's in the options. */
function point(target: Element | Window, type: string, clientY: number): void {
  const event = new MouseEvent(type, { bubbles: true, button: 0, clientY });

  Object.assign(event, { pointerId: 1, isPrimary: true });
  fireEvent(target, event);
}

function drag(name: string, by: number): void {
  point(handleOf(name), 'pointerdown', 100);
  point(window, 'pointermove', 100 + by);
}

it('moves an item to where it is dropped', () => {
  drag('A', 45);

  expect(itemOf('A').style.translate).toBe('0px 45px');
  expect(itemOf('B').style.translate).toBe('0px -40px');
  expect(itemOf('C').style.translate).toBe('');
  expect(onMove).not.toHaveBeenCalled();

  point(window, 'pointerup', 145);

  expect(onMove.mock.calls).toEqual([[0, 1]]);
  expect(itemOf('A').style.translate).toBe('');

  // It's over
  point(window, 'pointermove', 300);
  expect(itemOf('A').style.translate).toBe('');
});

it('keeps an item within the list', () => {
  drag('C', -1000);

  expect(itemOf('C').style.translate).toBe('0px -80px');

  point(window, 'pointerup', -900);

  expect(onMove.mock.calls).toEqual([[2, 0]]);
});

it('moves nothing if the item is dropped at its place or the drag is cancelled', () => {
  drag('A', 10);
  point(window, 'pointerup', 110);

  drag('A', 100);
  fireEvent.keyDown(handleOf('A'), { key: 'Escape' });
  point(window, 'pointerup', 200);

  expect(onMove).not.toHaveBeenCalled();
});

it('moves an item with the arrow keys, but not out of the list', () => {
  fireEvent.keyDown(handleOf('A'), { key: 'ArrowUp' });
  fireEvent.keyDown(handleOf('B'), { key: 'ArrowDown' });

  expect(onMove.mock.calls).toEqual([[1, 2]]);
});
