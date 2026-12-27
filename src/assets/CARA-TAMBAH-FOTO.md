# Cara menambah foto popup "Inspeksi"

Taruh file di folder yang sesuai, lalu build ulang situsnya. Kode tidak perlu diubah.

- Format: **WebP persegi, 800×800 piksel**.
- Setiap popup punya 5 tempat foto. Tempat yang belum terisi menampilkan "Foto 4 menyusul" (sesuai nomornya).

## Desain LICHÉRA

Lokasi: `src/assets/lichera/<desain>/`

| Nama file | Isi |
|---|---|
| `A.webp` sampai `Z.webp` (huruf besar) | Foto satu huruf |
| `1.webp` sampai `5.webp` | Foto lain dari desain itu |

Urutan tampil: huruf sampul (sama dengan foto di kartu), foto bernomor 1–5, lalu huruf lain sesuai abjad. Hanya 5 yang pertama tampil. Foto huruf yang tidak dijual dilewati.

Desain baru perlu minimal satu foto huruf supaya mendapat kartu.

## Produk biasa

Lokasi: `src/assets/produk/<id produk>/`, nama file `1.webp` sampai `5.webp`. Foto tampil sesuai urutan nomor. Selama belum ada foto, popup memakai gambar produk yang sekarang.

Id produk:

- `base-01-star-ring`
- `base-02-round-spring-ring`
- `base-03-heart-carabiner`
- `base-04-lobster-clasp`
- `connector-01-jump-ring-6mm`
- `connector-01-jump-ring-10mm`
- `connector-02-figure-8`
- `connector-03-split-ring`
- `chain-01-metal-extender-4link`
- `chain-01-metal-extender-50mm`
- `chain-01-metal-extender-70mm`
- `chain-02-plastic-oval`
- `charm-01-double-starburst`
- `charm-02-crescent-moon-star`
- `charm-03-mini-star`
