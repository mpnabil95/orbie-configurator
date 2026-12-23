import enCopy from './en';
import idCopy, { type SiteCopy } from './id';

export type Locale = 'id' | 'en';

export const DEFAULT_LOCALE: Locale = 'id';
export const LOCALES: readonly Locale[] = ['id', 'en'];

export function isLocale(value: unknown): value is Locale {
  return value === 'id' || value === 'en';
}

export function getCopy(locale: Locale = DEFAULT_LOCALE): SiteCopy {
  return locale === 'en' ? enCopy : idCopy;
}
