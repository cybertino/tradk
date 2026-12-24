import { assets } from '../../../server/assets';

/** A file that was uploaded in the admin. */
export const GET = (request: Request): Promise<Response> =>
  assets.respond(request);
