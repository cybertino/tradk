import { z } from 'zod';

/** A `Date` on both sides, sent as an ISO string. */
export const dateTime = () =>
  z.codec(z.iso.datetime(), z.date(), {
    decode: (value) => new Date(value),
    encode: (value) => value.toISOString(),
  });
