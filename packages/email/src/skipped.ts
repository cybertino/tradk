/** An email isn't sent, though nothing went wrong. */
export class Skipped extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}
