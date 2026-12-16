# Ruang Produktif AI Office — AI Connected Starter

## Yang sudah disiapkan
- Website kantor virtual V2 sebagai halaman utama.
- Endpoint server `/api/agent` untuk mengirim tugas ke model AI.
- Lima peran pegawai dengan instruksi sistem berbeda.
- Endpoint `/api/health` untuk cek koneksi.
- Workers AI binding; tidak perlu OpenAI API key.
- UI menampilkan hasil dan mencatat tugas ke localStorage browser.

## Batasan
- Ini belum dideploy; file project perlu dipasang ke akun Cloudflare milik Anda.
- AI merespons ketika tugas dikirim. Ini belum berarti agen bekerja terus-menerus tanpa tugas.
- Belum ada database cloud, antrean tugas terjadwal, autentikasi pengguna, pembuatan file video, atau autopost TikTok.
- Model dapat berubah ketersediaannya; jika model contoh tidak tersedia di akun/region, ganti konstanta MODEL pada `src/index.js` ke model teks yang tersedia di katalog Workers AI.
- Workers AI Free memiliki alokasi 10.000 Neurons per hari menurut halaman harga Cloudflare yang berlaku saat pembuatan starter. Jika melewati kuota pada paket Free, permintaan AI berikutnya gagal sampai reset; detail model dan harga dapat berubah.

## Cara deploy (sekali setup)
1. Buat/login akun Cloudflare.
2. Di komputer, instal Node.js versi LTS.
3. Ekstrak ZIP ini.
4. Buka terminal di folder hasil ekstrak, jalankan `npm install`.
5. Jalankan `npx wrangler login`, lalu izinkan akses ke akun Cloudflare.
6. Jalankan `npx wrangler deploy`.
7. Wrangler akan menampilkan alamat `https://...workers.dev`. Buka alamat itu.
8. Buka tab **Pegawai AI**, tekan **Cek koneksi AI**, lalu kirim instruksi uji coba.

Tidak perlu memasukkan OpenAI API Key. Workers AI dipanggil dari server melalui binding `env.AI`, bukan dari browser. Jangan menaruh rahasia API di HTML/frontend.

## Pengembangan selanjutnya
Tambahkan D1 untuk data tugas lintas perangkat, Queues/Workflows untuk pekerjaan latar belakang, login, batas pemakaian per pengguna, dan integrasi TikTok resmi bila tersedia/diotorisasi.
