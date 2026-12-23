import {
  bindNamespace,
  defineMigration,
  defineMigrations,
  integer,
  json,
  now,
  randomUuid,
  string,
  Table,
  text,
  timestamp,
  TRADK_NAMESPACE,
  uuid,
} from '@tradk/db';

/** `failed` jobs don't run again by themselves. */
export type JobStatus = 'pending' | 'failed';

/** The outbox, and the table queue. */
export class Jobs extends Table('jobs') {
  id = uuid().primaryKey().default(randomUuid());
  name = string().notNull();
  payload = json().notNull();
  status = string().$type<JobStatus>().notNull().default('pending');
  /** How many times a worker took it. */
  attempt = integer().notNull().default(0);
  /** When it can run. */
  runAt = timestamp({ withTimezone: true }).notNull().default(now());
  /** The claim of the worker running it: changes each time it's taken. */
  lockedBy = uuid();
  /** Until when the worker has it; after that, another may take it. */
  lockedUntil = timestamp({ withTimezone: true });
  error = text();
  createdAt = timestamp({ withTimezone: true }).notNull().default(now());
}

bindNamespace([Jobs], TRADK_NAMESPACE);

const createJobs = defineMigration({
  id: '20261221000000_create_jobs',
  version: null,

  async up(ctx) {
    await ctx.createTable('jobs', {
      columns: [
        {
          name: 'id',
          type: { kind: 'uuid' },
          notNull: true,
          default: { generate: 'uuid' },
        },
        { name: 'name', type: { kind: 'string' }, notNull: true },
        { name: 'payload', type: { kind: 'json' }, notNull: true },
        {
          name: 'status',
          type: { kind: 'string' },
          notNull: true,
          default: 'pending',
        },
        {
          name: 'attempt',
          type: { kind: 'integer' },
          notNull: true,
          default: 0,
        },
        {
          name: 'run_at',
          type: { kind: 'timestamp', withTimezone: true },
          notNull: true,
          default: { generate: 'now' },
        },
        { name: 'locked_by', type: { kind: 'uuid' } },
        {
          name: 'locked_until',
          type: { kind: 'timestamp', withTimezone: true },
        },
        { name: 'error', type: { kind: 'text' } },
        {
          name: 'created_at',
          type: { kind: 'timestamp', withTimezone: true },
          notNull: true,
          default: { generate: 'now' },
        },
      ],
      primaryKey: { name: 'jobs_pkey', columns: ['id'] },
    });

    await ctx.createIndex('jobs', {
      name: 'jobs_status_run_at_idx',
      columns: ['status', 'run_at'],
    });
  },

  down: (ctx) => ctx.dropTable('jobs'),
});

/** The migrations of the framework's tables. */
export const systemMigrations = defineMigrations(import.meta.url, [createJobs]);
