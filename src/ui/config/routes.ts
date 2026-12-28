/** Beranda, Studio 3D, Katalog, Desain Tersimpan, the public page of a shared design, and the account pages. */
export const ROUTE_PATHS = {
  home: '/',
  studio: '/studio',
  catalog: '/katalog',
  saved: '/desain-tersimpan',
  shared: '/design/:shareCode',
  login: '/masuk',
  register: '/daftar',
  verifyEmail: '/verifikasi-email',
  account: '/akun',
} as const;

export const HOME_ANCHORS = {
  components: '/#komponen',
  flow: '/#alur',
  pricing: '/#harga',
  faq: '/#faq',
} as const;

/** Address to send to other people. */
export function shareLink(shareCode: string): string {
  const base = `${window.location.origin}${import.meta.env.BASE_URL}`.replace(/\/$/, '');
  return base + ROUTE_PATHS.shared.replace(':shareCode', encodeURIComponent(shareCode));
}
