import type { AuthIssue } from '../components/account/authFlow';

const id = {
  menu: 'Akun saya', badge: 'AKUN ORBIÉ', googleFailed: 'Tombol Google gagal dimuat. Muat ulang halaman ini lalu coba lagi.',
  showPassword: 'Tampilkan {field}', locked: 'Tidak bisa diubah', busy: 'Memeriksa…',
  name: 'Nama', namePlaceholder: 'Nama kamu', email: 'Email', emailPlaceholder: 'nama@email.com',
  password: 'Kata sandi', repeat: 'Ulangi kata sandi', repeatPlaceholder: 'Ketik sekali lagi', passwordHint: 'Minimal 12 karakter.',
  issues: {
    nameRequired: 'Isi nama kamu.', emailRequired: 'Isi email kamu.', emailInvalid: 'Format email belum benar.',
    passwordRequired: 'Isi kata sandi.', passwordShort: 'Minimal 12 karakter.', repeatRequired: 'Ulangi kata sandinya.',
    passwordMismatch: 'Kedua kata sandi tidak sama.',
  } satisfies Record<AuthIssue, string>,
  login: {
    tab: 'ORBIÉ // MASUK', lead: 'Masuk ke ', accent: 'orbitmu.', body: 'Buka lagi desain yang kamu simpan di cloud.',
    artTitle: 'Racikanmu ikut ke mana pun.', perks: ['Simpan desain di cloud', 'Buka lagi di perangkat lain', 'Bagikan lewat tautan'],
    divider: 'atau pakai email', passwordPlaceholder: 'Kata sandi kamu',
    forgot: 'Lupa kata sandi? Hubungi admin lewat WhatsApp (segera hadir)', submit: 'Masuk',
    unavailable: 'Masuk dengan email belum tersedia. Pakai Google dulu.', wrong: 'Email atau kata sandi salah.',
    ask: 'Belum punya akun?', register: 'Daftar', guest: 'Studio 3D tetap bisa dipakai tanpa akun.', asGuest: 'Lanjut sebagai tamu',
  },
  register: {
    tab: 'ORBIÉ // DAFTAR', lead: 'Buat ', accent: 'akunmu.', body: 'Satu akun untuk semua racikan bag charm-mu.',
    artTitle: 'Mulai orbitmu sendiri.', perks: ['Simpan desain di cloud', 'Pindahkan desain dari browser ini', 'Bagikan lewat tautan'],
    divider: 'atau daftar dengan email', passwordPlaceholder: 'Buat kata sandi', submit: 'Buat akun',
    unavailable: 'Daftar dengan email belum tersedia. Pakai Google dulu.', ask: 'Sudah punya akun?', login: 'Masuk',
  },
  settings: {
    eyebrow: 'PENGATURAN AKUN', lead: 'Akun ', accent: 'kamu.', body: 'Atur data diri dan cara kamu masuk ke ORBIÉ.',
    profile: 'Profil akun', designs: 'desain di cloud', oneDesign: 'desain di cloud', openSaved: 'Buka Desain Tersimpan',
    personal: 'Data diri', personalBody: 'Nama dan kontak yang tersimpan di akunmu.',
    emailHint: 'Email dipakai untuk masuk dan tidak bisa diubah di sini.', whatsapp: 'Nomor WhatsApp (opsional)',
    save: 'Simpan perubahan', cancel: 'Batal', personalSoon: 'Ubah data diri segera hadir.',
    security: 'Keamanan', securityBody: 'Ganti kata sandi akunmu.',
    current: 'Kata sandi saat ini', currentPlaceholder: 'Kata sandi yang sekarang',
    next: 'Kata sandi baru', nextPlaceholder: 'Buat kata sandi baru', repeat: 'Ulangi kata sandi baru',
    change: 'Ganti kata sandi', securitySoon: 'Ganti kata sandi belum tersedia. Akunmu masuk lewat Google.',
    leave: 'Keluar dari akun', leaveBody: 'Desain di cloud tetap tersimpan dan bisa dibuka lagi setelah kamu masuk.',
  },
};

const en: typeof id = {
  menu: 'My account', badge: 'ORBIÉ ACCOUNT', googleFailed: 'The Google button could not load. Reload this page and try again.',
  showPassword: 'Show {field}', locked: 'Cannot be changed', busy: 'Checking…',
  name: 'Name', namePlaceholder: 'Your name', email: 'Email', emailPlaceholder: 'name@email.com',
  password: 'Password', repeat: 'Repeat password', repeatPlaceholder: 'Type it once more', passwordHint: 'At least 12 characters.',
  issues: {
    nameRequired: 'Enter your name.', emailRequired: 'Enter your email.', emailInvalid: 'This email format is not right yet.',
    passwordRequired: 'Enter a password.', passwordShort: 'At least 12 characters.', repeatRequired: 'Repeat the password.',
    passwordMismatch: 'The two passwords do not match.',
  },
  login: {
    tab: 'ORBIÉ // SIGN IN', lead: 'Sign in to ', accent: 'your orbit.', body: 'Reopen the designs you saved in the cloud.',
    artTitle: 'Your mix goes anywhere.', perks: ['Save designs in the cloud', 'Reopen them on other devices', 'Share with a link'],
    divider: 'or use email', passwordPlaceholder: 'Your password',
    forgot: 'Forgot your password? Contact the admin on WhatsApp (coming soon)', submit: 'Sign in',
    unavailable: 'Signing in with email is not available yet. Use Google for now.', wrong: 'Wrong email or password.',
    ask: 'No account yet?', register: 'Sign up', guest: 'The 3D Studio still works without an account.', asGuest: 'Continue as guest',
  },
  register: {
    tab: 'ORBIÉ // SIGN UP', lead: 'Create ', accent: 'your account.', body: 'One account for all your bag charm mixes.',
    artTitle: 'Start your own orbit.', perks: ['Save designs in the cloud', 'Move designs from this browser', 'Share with a link'],
    divider: 'or sign up with email', passwordPlaceholder: 'Create a password', submit: 'Create account',
    unavailable: 'Signing up with email is not available yet. Use Google for now.', ask: 'Already have an account?', login: 'Sign in',
  },
  settings: {
    eyebrow: 'ACCOUNT SETTINGS', lead: 'Your ', accent: 'account.', body: 'Manage your details and how you sign in to ORBIÉ.',
    profile: 'Account profile', designs: 'designs in the cloud', oneDesign: 'design in the cloud', openSaved: 'Open Saved Designs',
    personal: 'Personal details', personalBody: 'The name and contact stored in your account.',
    emailHint: 'Your email is used to sign in and cannot be changed here.', whatsapp: 'WhatsApp number (optional)',
    save: 'Save changes', cancel: 'Cancel', personalSoon: 'Editing personal details is coming soon.',
    security: 'Security', securityBody: 'Change your account password.',
    current: 'Current password', currentPlaceholder: 'Your password right now',
    next: 'New password', nextPlaceholder: 'Create a new password', repeat: 'Repeat new password',
    change: 'Change password', securitySoon: 'Changing the password is not available yet. Your account signs in with Google.',
    leave: 'Sign out', leaveBody: 'Your cloud designs stay saved and can be opened again after you sign in.',
  },
};

export const accountCopy = { id, en } as const;
