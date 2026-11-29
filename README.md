# Prototipe PMB UII

[Buka prototipe publik di GitHub Pages](https://vahri-0707.github.io/pmbuii/). Akun, pembayaran, dan verifikasi menggunakan data simulasi di browser.

Jalankan `npm start` dari folder ini dengan Node.js 20+. Buka [katalog publik](http://localhost:5173/) atau [portal pendaftar](http://localhost:5173/portal). Server melayani berkas lokal di port 5173. Gunakan `PMB_PORT` untuk memilih port lain.

GitHub Actions membangun dan menerbitkan perubahan dari branch `main`. Jalankan `PAGES_BASE_PATH=/pmbuii npm run build` untuk menghasilkan versi statisnya di `dist/`.

## Alur

Pilih Informatika atau klik **Daftar sekarang**. Buat NIU untuk mencoba alur pengunjung baru, atau lanjutkan dengan isian demo yang sudah tersedia. Buat tagihan, klik **Cek status pembayaran**, pilih JPG atau PNG untuk pas foto, lalu kirim berkas. Isian dan progres tersimpan selama sesi browser. Pembayaran disimulasikan. Pemilihan berkas hanya menyimpan nama dan ukuran pada sesi browser.

Pilih **State demo** di bagian bawah layar untuk mencoba semua tahap dan hasil. Pilih **Kembali ke alur** untuk membuka kembali halaman sebelumnya dengan progres sesi utama.

Tautan berikut langsung menyimulasikan keputusan tim PMB:

- [Menunggu verifikasi](http://localhost:5173/portal?status=menunggu-verifikasi)
- [Perlu revisi](http://localhost:5173/portal?status=perlu-revisi)
- [Diterima](http://localhost:5173/portal?status=diterima)
- [Tidak diterima](http://localhost:5173/portal?status=tidak-diterima)

## Tampilan

Tata letak memakai aturan Auto Layout Figma sebagai dasar Flexbox dan Grid. Lebar halaman mengikuti viewport dan tinggi konten menyesuaikan teks serta jumlah elemen. Header dan sidebar portal desktop tetap terlihat, sementara panel konten bergulir. Font SF Pro Rounded menggunakan instalasi macOS lokal. Di perangkat tanpa font tersebut, browser menggunakan font sistem.

## Prototipe UII Gateway

**Portal Gateway** di bilah demo PMB membuka [alur interaktif](http://localhost:5173/gateway). **State Gateway** membuka [penjelajah delapan kondisi](http://localhost:5173/gateway/state), masing-masing dengan tata letak desktop dan ponsel. Gunakan **Lihat tanpa kontrol demo** untuk membandingkan layar dengan Figma.

| Data demo | Nilai |
| --- | --- |
| ID akun atau NIM | `24123456` |
| Kata sandi awal | `DemoUII123!` |
| Kode autentikator | `123456` |
| Kode WhatsApp | `654321` |

**ID & OTP demo** menampilkan petunjuk dan menyediakan tombol untuk mengisi data pada layar aktif. Untuk menguji gagal masuk, gunakan kata sandi yang salah. Untuk menguji pemulihan, buka **Lupa kata sandi?**, gunakan kode WhatsApp demo, lalu simpan kata sandi contoh yang baru. Kata sandi baru berlaku sampai halaman dimuat ulang atau **Restart demo** ditekan. Pengiriman kode dan verifikasi berjalan di memori tab. Tombol **Buka UII Gateway** mengakhiri simulasi masuk.
