import { moved } from '../src/utils/moved.js';
import { expect, it } from 'vitest';

import {
  type DraftOption,
  newDraft,
  newOption,
  newValue,
  problemOf,
  type ProductDraft,
  tidied,
  titleOf,
  withOptions,
  withVariantsAt,
  combinationsOf,
} from '../src/features/products/utils/productDraft.js';

const option = (name: string, values: string): DraftOption =>
  tidied({ ...newOption(), name, values: [newValue(values)] });

const color = option('Color', 'Red, Blue');
const size = option('Size', 'S, M');

const titles = ({ options, variants }: ProductDraft) =>
  variants.map(({ valueIds }) => titleOf(options, valueIds));

const full = withVariantsAt(
  withOptions(newDraft(), [color, size]),
  combinationsOf([color, size]).slice(1),
);

it('gives the variant the first values of new options', () => {
  expect(titles(withOptions(newDraft(), [color]))).toEqual(['Red']);
  expect(titles(full)).toEqual(['Red / S', 'Red / M', 'Blue / S', 'Blue / M']);
});

it('removes the variants of a value that is removed', () => {
  const onlyM = { ...size, values: size.values.slice(1) };

  expect(titles(withOptions(full, [color, onlyM]))).toEqual([
    'Red / M',
    'Blue / M',
  ]);
});

it('keeps one of the variants that only an option told apart', () => {
  expect(titles(withOptions(full, [color]))).toEqual(['Red', 'Blue']);
  expect(titles(withOptions(full, []))).toEqual(['']);
});

it('keeps the variants when the options are moved', () => {
  const draft = withOptions(full, moved([color, size], 1, 0));

  expect(titles(draft)).toEqual(['S / Red', 'M / Red', 'S / Blue', 'M / Blue']);
});

it('always has a variant', () => {
  const draft = withOptions(newDraft(), [color]);
  const onlyBlue = { ...color, values: color.values.slice(1) };

  expect(titles(withOptions(draft, [onlyBlue]))).toEqual(['Blue']);
});

it('has a value for each name that was typed, and none that is empty', () => {
  const typed = {
    ...newOption(),
    name: ' Size ',
    values: [newValue('S, M,'), newValue(' '), newValue('L')],
  };
  const { name, values } = tidied(typed);

  expect([name, ...values.map((value) => value.name)]).toEqual([
    'Size',
    'S',
    'M',
    'L',
  ]);
  expect(values[0]!.id).toBe(typed.values[0]!.id);
});

it('tells what is wrong with an option', () => {
  expect(problemOf(color, [color, size])).toBeUndefined();
  expect(problemOf(newOption(), [])).toMatch('needs a name');
  expect(problemOf(color, [color, option('color', 'X')])).toMatch(
    'Another option',
  );
});
