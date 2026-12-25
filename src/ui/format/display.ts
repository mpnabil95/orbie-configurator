import type { AllowedColor, Product } from '../../domain/controlledData';
import type { Locale } from '../i18n';

export function formatSimulatedIdr(amount: number): string {
  const absolute = Math.trunc(Math.abs(amount)).toString();
  const grouped = absolute.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `Rp ${amount < 0 ? '-' : ''}${grouped}`;
}

export function localizeProductName(product: Product, locale: Locale): string {
  return locale === 'en' ? product.nameEn : product.nameId;
}

export function localizeColorLabel(color: AllowedColor, locale: Locale): string {
  return locale === 'en' ? color.labelEn : color.labelId;
}

export function replaceTemplate(
  template: string,
  values: Readonly<Record<string, string | number>>,
): string {
  return Object.entries(values).reduce(
    (result, [key, value]) => result.replace(`{${key}}`, () => String(value)),
    template,
  );
}
