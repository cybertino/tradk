// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';

import { dataForm } from '../src/ui/dataForm.js';

const data = {
  name: 'Ada',
  phone: null,
  paid: false,
  at: { $date: '2026-01-02T03:04:05.000Z' },
  items: [{ title: 'Mug', price: 12.5 }],
};

function type(input: HTMLInputElement, value: string): void {
  input.value = value;
  input.dispatchEvent(new Event('input'));
}

function open() {
  const onChange = vi.fn();
  const form = dataForm(data, onChange);

  // A click only changes a checkbox that's in the page
  document.body.replaceChildren(form);

  const input = (label: string) =>
    [...form.querySelectorAll('label')]
      .find((item) => item.textContent!.startsWith(label))!
      .querySelector('input')!;
  const button = (label: string) =>
    [...form.querySelectorAll('button')].find(
      (item) => item.textContent === label,
    )!;

  return { onChange, input, button };
}

describe('dataForm()', () => {
  it('changes values, and keeps their types', () => {
    const { onChange, input } = open();

    type(input('name'), 'Bob');
    type(input('price'), '20');
    type(input('at'), '2026-05-06T07:08');
    input('paid').click();

    expect(onChange).toHaveBeenLastCalledWith({
      name: 'Bob',
      phone: null,
      paid: true,
      at: { $date: '2026-05-06T07:08:00.000Z' },
      items: [{ title: 'Mug', price: 20 }],
    });
  });

  it('gives an empty value back as null', () => {
    const { onChange, input } = open();

    type(input('phone'), '123');
    expect(onChange).toHaveBeenLastCalledWith({ ...data, phone: '123' });

    type(input('phone'), '');
    expect(onChange).toHaveBeenLastCalledWith(data);
  });

  it('repeats and removes the items of a list', () => {
    const { onChange, input, button } = open();

    type(input('title'), 'Cup');
    button('Repeat').click();

    const cup = { title: 'Cup', price: 12.5 };

    expect(onChange).toHaveBeenLastCalledWith({ ...data, items: [cup, cup] });

    button('Remove').click();
    button('Remove').click();

    expect(onChange).toHaveBeenLastCalledWith({ ...data, items: [] });
  });
});
