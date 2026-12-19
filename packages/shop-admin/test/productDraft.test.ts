import { expect, it } from 'vitest';

import {
  type DraftOption,
  newDraft,
  newOption,
  problemOf,
  type ProductDraft,
  titleOf,
  withOptions,
  withValues,
  withVariantsAt,
  combinationsOf,
} from '../src/features/products/utils/productDraft.js';

const option = (name: string, values: string): DraftOption =>
  withValues({ ...newOption(), name }, values);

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

it('always has a variant', () => {
  const draft = withOptions(newDraft(), [color]);
  const onlyBlue = { ...color, values: color.values.slice(1) };

  expect(titles(withOptions(draft, [onlyBlue]))).toEqual(['Blue']);
});

it('tells what is wrong with an option', () => {
  expect(problemOf(color, [color, size])).toBeUndefined();
  expect(problemOf(newOption(), [])).toMatch('needs a name');
  expect(problemOf(color, [color, option('color', 'X')])).toMatch(
    'Another option',
  );
});
