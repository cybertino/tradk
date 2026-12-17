import { z } from 'zod';

const IdParam = z.object({ id: z.uuid() });

/** The `:id` of a route. */
export function idParam(request: { params: unknown }): string {
  return IdParam.parse(request.params).id;
}
