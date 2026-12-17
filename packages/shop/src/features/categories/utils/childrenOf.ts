import { eq, isNull, type AnyColumn, type SqlExpression } from '@tradk/db';

/** A condition for the categories in `parentId`; `null` is for the roots. */
export function childrenOf(parentId: string | null) {
  return (category: { parentId: AnyColumn }): SqlExpression =>
    parentId === null
      ? isNull(category.parentId)
      : eq(category.parentId, parentId);
}
