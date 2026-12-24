import { ActionError } from '@tradk/framework';

export type AssetErrorCode =
  /** `details`: `filename`. */
  | 'ASSET_TYPE_NOT_ALLOWED'
  /** The file isn't what its name says. `details`: `filename`. */
  | 'ASSET_CONTENT_INVALID'
  /** `details`: `filename`, and `maxSize` in bytes. */
  | 'ASSET_TOO_LARGE';

export function assetError(
  code: AssetErrorCode,
  message: string,
  details: Record<string, unknown>,
): ActionError<AssetErrorCode> {
  return new ActionError(code, message, details);
}
