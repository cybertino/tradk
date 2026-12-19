import {
  Table,
  many,
  randomUuid,
  uuid,
  string,
  text,
  boolean,
} from '@tradk/db';

import { createdAt, updatedAt } from '../../../shared/columns/timestamps.js';
import {
  Categories,
  ProductCategories,
} from '../../categories/tables/index.js';
import { FacetValues } from '../../facets/tables/index.js';
import { ProductFacetValues } from './productFacetValues.table.js';
import { ProductImages } from './productImages.table.js';
import { ProductOptionLinks } from './productOptionLinks.table.js';
import { ProductVariants } from './productVariants.table.js';

/** What the catalog shows. What's sold is always one of its variants. */
export class Products extends Table('products') {
  id = uuid().primaryKey().default(randomUuid());
  name = string().notNull();
  slug = string().notNull().unique();
  /** Markdown. */
  description = text();
  active = boolean().notNull().default(true);
  createdAt = createdAt();
  updatedAt = updatedAt();

  variants = many(() => ProductVariants)
    .inverseOf('product')
    .orderBy((variant) => variant.sortOrder);

  options = many(() => ProductOptionLinks)
    .inverseOf('product')
    .orderBy((option) => option.sortOrder);

  images = many(() => ProductImages)
    .inverseOf('product')
    .orderBy((image) => image.sortOrder);

  facetValues = many(() => FacetValues)
    .through(
      () => ProductFacetValues,
      (link) => [link.productId, link.facetValueId],
    )
    .orderBy((value) => value.sortOrder);

  categories = many(() => Categories).through(
    () => ProductCategories,
    (link) => [link.productId, link.categoryId],
  );
}
