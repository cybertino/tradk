// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import type { ComponentType } from 'react';
import { afterEach, expect, it } from 'vitest';

import {
  Admin,
  definePage,
  defineComponents,
  defineSectionSlot,
  defineSlot,
  type PluginSectionProps,
  type AdminComponents,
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

function show(components?: AdminComponents): void {
  render(<Admin pages={pages} apiUrl="/api" components={components} />);
}

afterEach(cleanup);

it('is empty by default', () => {
  show();

  expect(screen.queryByText(/points|reviews/)).toBeNull();
});

it("shows each plugin's component with its own data, in the order of the app's components", () => {
  show(
    defineComponents(slots, { Section: { reviews: Reviews, loyalty: Points } }),
  );

  expect(
    screen.getAllByText(/points|reviews/).map((element) => element.textContent),
  ).toEqual(['2 reviews', '7 points']);
});

it('also takes one component, with everything', () => {
  show(
    defineComponents(slots, {
      Section: ({ row }) => <p>{row.name}'s points</p>,
    }),
  );

  expect(screen.getByText("Ada's points")).toBeTruthy();
});

it('checks the types', () => {
  // @ts-expect-error There's no such plugin
  defineComponents(slots, { Section: { loyalti: Points } });

  // @ts-expect-error Another plugin's component
  defineComponents(slots, { Section: { loyalty: Reviews } });

  // @ts-expect-error Not a place for plugins' components
  expect(() => defineComponents(slots, { Title: { loyalty: Points } })).toThrow(
    'Title',
  );
});
