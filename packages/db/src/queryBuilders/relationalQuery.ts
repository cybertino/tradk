import type { AnyModelClass, ModelRelationKeys } from '../model.js';
import type { RelationTarget } from '../relations.js';
import type {
  CompiledQuery,
  InferSelectModel,
  SqlExpression,
} from '../types.js';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type Instance<C extends AnyModelClass> = InstanceType<C>;
type Row<C extends AnyModelClass> = InferSelectModel<C['table']>;

/**
 * `with` option: which relations to load. `true` loads the related rows;
 * `{ with: { ... } }` loads them with their own relations, to any depth.
 *
 *   { orders: true }
 *   { orders: { with: { customer: true } } }
 */
export type WithConfig<C extends AnyModelClass> = {
  [K in ModelRelationKeys<Instance<C>>]?:
    | true
    | { with?: WithConfig<RelationTarget<Instance<C>[K]>> };
};

/**
 * Rejects keys that aren't relations, at every level (excess-property
 * checks don't apply to inferred type parameters).
 */
export type ExactWith<C extends AnyModelClass, TWith> = {
  [K in keyof TWith]: K extends ModelRelationKeys<Instance<C>>
    ? TWith[K] extends { with: infer TNested }
      ? { with: ExactWith<RelationTarget<Instance<C>[K]>, TNested> }
      : TWith[K]
    : never;
};

/** Wraps a related row as the relation loads it: row, row | null, or row[]. */
type WrapRelation<R, TRow> = R extends { kind: 'many' }
  ? TRow[]
  : R extends { _: { nullable: true } }
    ? TRow | null
    : TRow;

/**
 * One result row of model `C` with the relations in `TWith`. A single
 * mapped type, because recursive types are only deferred inside those.
 */
export type InferModelResult<C extends AnyModelClass, TWith> = {
  [K in
    | keyof Row<C>
    | (keyof TWith & ModelRelationKeys<Instance<C>>)]: K extends ModelRelationKeys<
    Instance<C>
  >
    ? WrapRelation<
        Instance<C>[K],
        InferModelResult<
          RelationTarget<Instance<C>[K]>,
          K extends keyof TWith
            ? TWith[K] extends { with: infer TNested }
              ? TNested
              : {}
            : {}
        >
      >
    : K extends keyof Row<C>
      ? Row<C>[K]
      : never;
};

// ---------------------------------------------------------------------------
// Builders
// ---------------------------------------------------------------------------

export interface FindManyConfig<TWith> {
  with?: TWith;
  where?: SqlExpression;
  limit?: number;
  offset?: number;
}

export type FindFirstConfig<TWith> = Omit<FindManyConfig<TWith>, 'limit'>;

/** `db.query(Model)`: rows of the model's table, optionally with relations. */
export class RelationalQueryBuilder<C extends AnyModelClass> {
  constructor(protected readonly model: C) {}

  findMany<const TWith extends WithConfig<C> = {}>(
    config?: FindManyConfig<TWith & ExactWith<C, TWith>>,
  ): RelationalQuery<InferModelResult<C, TWith>[]> {
    throw new Error('Not implemented');
  }

  findFirst<const TWith extends WithConfig<C> = {}>(
    config?: FindFirstConfig<TWith & ExactWith<C, TWith>>,
  ): RelationalQuery<InferModelResult<C, TWith> | undefined> {
    throw new Error('Not implemented');
  }
}

export class RelationalQuery<TResult> implements PromiseLike<TResult> {
  toSQL(): CompiledQuery {
    throw new Error('Not implemented');
  }

  execute(): Promise<TResult> {
    throw new Error('Not implemented');
  }

  then<TOk = TResult, TErr = never>(
    onFulfilled?: ((value: TResult) => TOk | PromiseLike<TOk>) | null,
    onRejected?: ((reason: unknown) => TErr | PromiseLike<TErr>) | null,
  ): Promise<TOk | TErr> {
    return this.execute().then(onFulfilled, onRejected);
  }
}
