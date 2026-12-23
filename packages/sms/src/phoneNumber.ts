import {
  parsePhoneNumberFromString,
  type CountryCode,
} from 'libphonenumber-js/mobile';

export type { CountryCode };

/**
 * `+61412345678` for `0412 345 678` in Australia. A number that has its
 * country's code can be from anywhere. `undefined` if it isn't a mobile one.
 */
export function phoneNumber(
  phone: string,
  country: CountryCode | undefined,
): string | undefined {
  const number = parsePhoneNumberFromString(phone, country);

  return number?.isValid() ? number.number : undefined;
}
