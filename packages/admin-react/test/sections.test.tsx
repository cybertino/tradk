// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import type { ComponentType } from 'react';
import { afterEach, expect, it } from 'vitest';

import {
  Admin,
  definePage,
  defineRegistry,
  defineSectionSlot,
  defineSlot,
  type PluginSectionProps,
  type Registry,
  type SectionSlot,
} from '../src/index.js';

const row = { name: 'Ada', loyalty: { points: 7 }, reviews: { count: 2 } };

type Row = typeof row;

interface Sections {
  loyalty?: ComponentType<PluginSectionProps<Row['loyalty']>>;
  reviews?: ComponentType<PluginSectionProps<Row['reviews']>>;
}

const Section: SectionSlot<{ row: Row }, Sections> = defineSectionSlot<{
  row: Row;
}>('Section', (props, key) => ({
  value: props.row[key as 'loyalty' | 'reviews'],
}));

const Title = defineSlot<{ text: string }>('Title', ({ text }) => (
  <h1>{text}</h1>
));
const slots = { Section, Title };

const Points = ({ value }: PluginSectionProps<{ points: number }>) => (
  <p>{value.points} points</p>
);
const Reviews = ({ value }: PluginSectionProps<{ count: number }>) => (
  <p>{value.count} reviews</p>
);

const pages = {
  home: definePage({ path: '/', component: () => <Section row={row} /> }),
};

function show(registry?: Registry): void {
  render(<Admin pages={pages} apiUrl="/api" registry={registry} />);
}

afterEach(cleanup);

it('is empty by default', () => {
  show();

  expect(screen.queryByText(/points|reviews/)).toBeNull();
});

it("shows each plugin's component with its own data, in the order of the registry", () => {
  show(
    defineRegistry(slots, { Section: { reviews: Reviews, loyalty: Points } }),
  );

  expect(
    screen.getAllByText(/points|reviews/).map((element) => element.textContent),
  ).toEqual(['2 reviews', '7 points']);
});

it('also takes one component, with everything', () => {
  show(
    defineRegistry(slots, { Section: ({ row }) => <p>{row.name}'s points</p> }),
  );

  expect(screen.getByText("Ada's points")).toBeTruthy();
});

it('checks the types', () => {
  // @ts-expect-error There's no such plugin
  defineRegistry(slots, { Section: { loyalti: Points } });

  // @ts-expect-error Another plugin's component
  defineRegistry(slots, { Section: { loyalty: Reviews } });

  // @ts-expect-error Not a place for plugins' components
  expect(() => defineRegistry(slots, { Title: { loyalty: Points } })).toThrow(
    'Title',
  );
});
