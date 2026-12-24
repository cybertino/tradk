/** An SMS isn't sent, and trying again by itself wouldn't help. */
export class NotSent extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

/** Nothing went wrong either. */
export class Skipped extends NotSent {}
