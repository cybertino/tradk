import { isEncodedDate, isObject } from '../shared/data.js';
import { h } from './dom.js';

type Change = (value: unknown) => void;

/**
 * Fields for an email's data, made from the data itself. `onChange` gets the
 * whole data after each change.
 */
export function dataForm(data: unknown, onChange: Change): HTMLElement {
  return field('', data, onChange);
}

function field(label: string, value: unknown, onChange: Change): HTMLElement {
  if (isEncodedDate(value)) {
    return dateField(label, value.$date, onChange);
  }

  if (Array.isArray(value)) {
    return listField(label, value, onChange);
  }

  if (isObject(value)) {
    return objectField(label, value, onChange);
  }

  if (typeof value === 'boolean') {
    return checkbox(label, value, onChange);
  }

  if (typeof value === 'number') {
    return numberField(label, value, onChange);
  }

  return textField(label, value as string | null, onChange);
}

function objectField(
  label: string,
  value: Record<string, unknown>,
  onChange: Change,
): HTMLElement {
  let current = value;

  const fields = Object.entries(value).map(([key, item]) =>
    field(key, item, (changed) => {
      current = { ...current, [key]: changed };
      onChange(current);
    }),
  );

  return label === ''
    ? h('div', { className: 'fields' }, ...fields)
    : group(label, fields);
}

/** A list, whose items can be removed, or repeated to see a longer one. */
function listField(
  label: string,
  value: unknown[],
  onChange: Change,
): HTMLElement {
  const holder = h('div', {});

  const show = (items: unknown[]): void => {
    let current = items;

    const replace = (changed: unknown[]): void => {
      show(changed);
      onChange(changed);
    };

    const fields = items.map((item, index) =>
      h(
        'div',
        { className: 'item' },
        field(String(index + 1), item, (changed) => {
          current = current.with(index, changed);
          onChange(current);
        }),
        h(
          'div',
          { className: 'item-actions' },
          button('Repeat', () =>
            replace(current.toSpliced(index + 1, 0, current[index])),
          ),
          button('Remove', () => replace(current.toSpliced(index, 1))),
        ),
      ),
    );

    holder.replaceChildren(group(`${label} (${items.length})`, fields));
  };

  show(value);

  return holder;
}

function checkbox(
  label: string,
  checked: boolean,
  onChange: Change,
): HTMLElement {
  const input = h('input', { type: 'checkbox', checked });

  input.oninput = () => onChange(input.checked);

  return h('label', { className: 'field inline' }, input, label);
}

function numberField(
  label: string,
  value: number,
  onChange: Change,
): HTMLElement {
  const input = h('input', { type: 'number', step: 'any' });

  input.value = String(value);
  input.oninput = () => {
    if (input.value !== '') {
      onChange(input.valueAsNumber);
    }
  };

  return labelled(label, input);
}

/** An empty field is `null` if the value was. */
function textField(
  label: string,
  value: string | null,
  onChange: Change,
): HTMLElement {
  const long = (value?.length ?? 0) > 60;
  const input = long
    ? h('textarea', { rows: 3 })
    : h('input', { type: 'text' });

  input.value = value ?? '';
  input.placeholder = value === null ? 'null' : '';
  input.oninput = () =>
    onChange(input.value === '' && value === null ? null : input.value);

  return labelled(label, input);
}

/** In UTC, as the data has it. */
function dateField(label: string, iso: string, onChange: Change): HTMLElement {
  const input = h('input', { type: 'datetime-local' });

  input.value = iso.slice(0, 16);
  input.oninput = () => {
    if (input.value !== '') {
      onChange({ $date: `${input.value}:00.000Z` });
    }
  };

  return labelled(`${label} (UTC)`, input);
}

function group(label: string, fields: HTMLElement[]): HTMLElement {
  return h('details', { open: true }, h('summary', {}, label), ...fields);
}

function labelled(label: string, input: HTMLElement): HTMLElement {
  return h('label', { className: 'field' }, h('span', {}, label), input);
}

function button(label: string, onclick: () => void): HTMLElement {
  return h('button', { type: 'button', onclick }, label);
}
