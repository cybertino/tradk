/**
 * Built-in PostgreSQL data types (see https://www.postgresql.org/docs/current/datatype.html).
 *
 * Values are the canonical SQL type names as used in DDL. Modifiers such as
 * length, precision/scale or array suffixes (`[]`) are applied separately.
 */
export const PgDataType = {
  // Numeric
  SMALLINT: 'smallint',
  INTEGER: 'integer',
  BIGINT: 'bigint',
  DECIMAL: 'decimal',
  NUMERIC: 'numeric',
  REAL: 'real',
  DOUBLE_PRECISION: 'double precision',
  SMALLSERIAL: 'smallserial',
  SERIAL: 'serial',
  BIGSERIAL: 'bigserial',

  // Monetary
  MONEY: 'money',

  // Character
  CHAR: 'char',
  VARCHAR: 'varchar',
  TEXT: 'text',

  // Binary
  BYTEA: 'bytea',

  // Date / time
  DATE: 'date',
  TIME: 'time',
  TIMETZ: 'timetz',
  TIMESTAMP: 'timestamp',
  TIMESTAMPTZ: 'timestamptz',
  INTERVAL: 'interval',

  // Boolean
  BOOLEAN: 'boolean',

  // Geometric
  POINT: 'point',
  LINE: 'line',
  LSEG: 'lseg',
  BOX: 'box',
  PATH: 'path',
  POLYGON: 'polygon',
  CIRCLE: 'circle',

  // Network address
  CIDR: 'cidr',
  INET: 'inet',
  MACADDR: 'macaddr',
  MACADDR8: 'macaddr8',

  // Bit string
  BIT: 'bit',
  VARBIT: 'varbit',

  // Text search
  TSVECTOR: 'tsvector',
  TSQUERY: 'tsquery',

  // UUID
  UUID: 'uuid',

  // XML
  XML: 'xml',

  // JSON
  JSON: 'json',
  JSONB: 'jsonb',
  JSONPATH: 'jsonpath',

  // Range
  INT4RANGE: 'int4range',
  INT8RANGE: 'int8range',
  NUMRANGE: 'numrange',
  TSRANGE: 'tsrange',
  TSTZRANGE: 'tstzrange',
  DATERANGE: 'daterange',

  // Multirange
  INT4MULTIRANGE: 'int4multirange',
  INT8MULTIRANGE: 'int8multirange',
  NUMMULTIRANGE: 'nummultirange',
  TSMULTIRANGE: 'tsmultirange',
  TSTZMULTIRANGE: 'tstzmultirange',
  DATEMULTIRANGE: 'datemultirange',

  // Object identifier
  OID: 'oid',

  // Log sequence number / snapshots
  PG_LSN: 'pg_lsn',
  PG_SNAPSHOT: 'pg_snapshot',
} as const;

export type PgDataType = (typeof PgDataType)[keyof typeof PgDataType];
