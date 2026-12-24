/**
 * What makes a PDF of a template, e.g. `@tradk/pdf-react`. Each is a package of
 * its own, which anyone can write. Templates are written for one of them.
 */
export interface PdfRenderer {
  /** For people, e.g. `react-pdf`. */
  readonly name: string;
  /** `template` is the default export of the template's file. */
  render(template: unknown, data: object): Promise<Uint8Array>;
}
