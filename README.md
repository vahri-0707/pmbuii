# Prototipe PMB UII

[Buka prototipe publik di GitHub Pages](https://vahri-0707.github.io/pmbuii/). Akun, pembayaran, dan verifikasi menggunakan data simulasi di browser.

Jalankan `npm ci --omit=optional` lalu `npm start` dari folder ini dengan Node.js 24. Buka [katalog publik](http://localhost:5173/) atau [portal pendaftar](http://localhost:5173/portal). Server melayani berkas lokal di port 5173. Gunakan `PMB_PORT` untuk memilih port lain.

GitHub Actions membangun dan menerbitkan perubahan dari branch `main`. Jalankan `PAGES_BASE_PATH=/pmbuii npm run build` untuk menghasilkan versi statisnya di `dist/`.

## Alur

Pilih Informatika atau klik **Daftar sekarang**. Buat NIU untuk mencoba alur pengunjung baru, atau lanjutkan dengan isian demo yang sudah tersedia. Buat tagihan, klik **Cek status pembayaran**, pilih JPG atau PNG untuk pas foto, lalu kirim berkas. Isian dan progres tersimpan selama sesi browser. Pembayaran disimulasikan. Pemilihan berkas hanya menyimpan nama dan ukuran pada sesi browser.

Formulir menyediakan simulasi transfer virtual account dan QRIS. Pilihan tersimpan per program studi dan tampil pada tagihan serta bukti pembayaran.

Pilih **State demo** di bagian bawah layar untuk mencoba semua tahap dan hasil. Pilih **Kembali ke alur** untuk membuka kembali halaman sebelumnya dengan progres sesi utama.

Tautan berikut langsung menyimulasikan keputusan tim PMB:

- [Menunggu verifikasi](http://localhost:5173/portal?status=menunggu-verifikasi)
- [Perlu revisi](http://localhost:5173/portal?status=perlu-revisi)
- [Diterima](http://localhost:5173/portal?status=diterima)
- [Tidak diterima](http://localhost:5173/portal?status=tidak-diterima)

## Tampilan

Label konteks di atas judul dan label grup navigasi memakai `--text-overline` (11 px dengan tinggi baris 16 px) dan ditampilkan dalam huruf kapital. Warna mengikuti konteks label.

Ikon filled PMB dan UII Gateway memakai set yang sama di `src/pmb-icons.js`. Warna dan ukuran mengikuti komponen tempat ikon ditampilkan.

Tata letak memakai aturan Auto Layout Figma sebagai dasar Flexbox dan Grid. Renderer menerapkan token semantik dan varian komponen shadcn melalui `src/theme.css`. Judul bagian seperti Pilihan pendaftaran, Siapkan sebelum mendaftar, dan Status pendaftaran memakai `--text-card` (16 px dengan tinggi baris 22 px). Judul portal berukuran 22 px dengan tinggi baris 28 px. Judul utama detail program studi berukuran 24 px di desktop dan 22 px di ponsel. Field dan tombol standar setinggi 36 px dengan area sentuh 44 px pada perangkat layar sentuh. Inter Variable disajikan dari aset lokal dengan lisensi OFL.

## Prototipe UII Gateway

**Portal Gateway** di bilah demo PMB membuka [alur interaktif](http://localhost:5173/gateway). **State Gateway** membuka [penjelajah delapan kondisi](http://localhost:5173/gateway/state), masing-masing dengan tata letak desktop dan ponsel. Gunakan **Lihat tanpa kontrol demo** untuk membandingkan layar dengan Figma.

| Data demo | Nilai |
| --- | --- |
| ID akun atau NIM | `24123456` |
| Kata sandi awal | `DemoUII123!` |
| Kode autentikator | `123456` |
| Kode WhatsApp | `654321` |

**ID & OTP demo** menampilkan petunjuk dan menyediakan tombol untuk mengisi data pada layar aktif. Untuk menguji gagal masuk, gunakan kata sandi yang salah. Untuk menguji pemulihan, buka **Lupa kata sandi?**, gunakan kode WhatsApp demo, lalu simpan kata sandi contoh yang baru. Kata sandi baru berlaku sampai halaman dimuat ulang atau **Restart demo** ditekan. Pengiriman kode dan verifikasi berjalan di memori tab. Tombol **Buka UII Gateway** mengakhiri simulasi masuk.
