<a id="readme-top"></a>


<div align="center">


# 📦 Venditores


### Pengadaan vendor acara, dari proposal PDF sampai hari H.


Aplikasi web untuk panitia acara yang membantu mengatur pengadaan vendor dari awal sampai acara selesai.


[![Laravel][Laravel-badge]][Laravel-url]
[![React][React-badge]][React-url]
[![TypeScript][TypeScript-badge]][TypeScript-url]
[![Tailwind CSS][Tailwind-badge]][Tailwind-url]
[![Gemini][Gemini-badge]][Gemini-url]


[![Website][Website-badge]][Website-url]


[**Tim**](#-tim) · [**Fitur**](#-fitur) · [**Alur Kerja**](#-alur-kerja) · [**Menjalankan Project**](#-menjalankan-project)


</div>


## 👥 Tim


| Nama | NIM | Branch | Tugas |
|---|---|---|---|
| Wesley Goeinawan | 0706012410011 | `wes` | Struktur data (tabel, model, enum, factory), CRUD dan halaman event, tandai event selesai, status event dan pengadaan, tanda deadline, review hanya untuk vendor berakun, pencarian tanpa spasi, pengaturan profil dan password, deploy otomatis (GitHub Actions), dokumentasi README dan Supabase |
| Angga Dhammika Jaya | 0706012410017 | `ang` | Fondasi project (Laravel 13, routes), Supabase (Auth, PostgreSQL, Storage, Realtime), email, kebutuhan vendor dan penawaran, navigasi top bar, landing page dan branding, desain UI dan tampilan responsif, nama usaha dan harga per unit vendor, Gemini Lite |
| Keane Juan Suryanto | 0706012410004 | `kin` | Integrasi Gemini, analisis proposal, AI matching dan skor, pembagian anggaran, risiko deadline, batas pemakaian AI, pencarian vendor online (Tavily), akun vendor dan persetujuan admin, halaman vendor, review vendor per pesanan, History, harga penawaran per unit, sorting dan filter |


---


<details>
  <summary><b>📑 Daftar Isi</b></summary>
  <ol>
    <li><a href="#-tentang-project">Tentang Project</a></li>
    <li><a href="#-alur-kerja">Alur Kerja</a></li>
    <li>
      <a href="#-fitur">Fitur</a>
      <ul>
        <li><a href="#status-event">Status event</a></li>
        <li><a href="#status-pengadaan">Status pengadaan</a></li>
        <li><a href="#status-penawaran">Status penawaran</a></li>
        <li><a href="#peran-akun">Peran akun</a></li>
        <li><a href="#review-vendor">Review vendor</a></li>
        <li><a href="#ai-matching">AI matching</a></li>
        <li><a href="#risiko">Risiko</a></li>
        <li><a href="#batas-pemakaian-ai">Batas pemakaian AI</a></li>
      </ul>
    </li>
    <li>
      <a href="#-menjalankan-project">Menjalankan Project</a>
      <ul>
        <li><a href="#prasyarat">Prasyarat</a></li>
        <li><a href="#instalasi">Instalasi</a></li>
        <li><a href="#konfigurasi-env">Konfigurasi .env</a></li>
        <li><a href="#setelah-git-pull">Setelah git pull</a></li>
      </ul>
    </li>
    <li><a href="#-tim">Tim</a></li>
  </ol>
</details>


## 💡 Tentang Project


Panitia mengunggah **proposal PDF**, lalu **Google Gemini** menyusun daftar kebutuhan vendor beserta anggarannya. Setelah itu panitia mencari vendor, membandingkan penawaran dengan skor AI, memilih vendor, dan memantau risiko tiap event. Setelah acara selesai, panitia memberi review untuk vendor yang dipakai. Vendor punya akun sendiri untuk menawarkan produk atau jasanya, dan admin menyetujuinya sebelum panitia bisa melihatnya.


> 🌐 Website: **[venditores.fsd.my.id][Website-url]**




## 🔄 Alur Kerja


```mermaid
flowchart LR
    A[📄 Upload proposal PDF] --> B[🤖 Gemini analisis proposal]
    B --> C[📋 Kebutuhan vendor + anggaran Rupiah]
    C --> D[🔎 Vendor rekomendasi / cari online]
    D --> E[💬 Catat & bandingkan penawaran]
    E --> F[✅ Pilih vendor]
    F --> G[🏁 Tandai event selesai]
    G --> H[⭐ Review vendor di History]
```




## ✨ Fitur


| | Fitur | Penjelasan |
|:---:|---|---|
| 🔐 | **Akun** | Daftar sebagai **panitia** atau **vendor**, login, reset password, dan verifikasi email lewat **Supabase Auth**. |
| 📅 | **Event** | Cukup pilih proposal PDF (maks. 10 MB). Kolom nama, tanggal, lokasi, anggaran, dan deskripsi langsung terisi dari isi proposal. Semua bisa diubah. Daftar event bisa dicari, difilter per status, dan diurutkan. Event ditandai **Completed** lewat tombol **Mark as completed**, dan bisa dibatalkan lewat **Mark as not completed**. |
| 🤖 | **Analisis proposal** | Gemini membaca proposal lalu menulis ringkasan, skala acara, perkiraan peserta, dan kategori vendor beserta persentase anggaran. Persentase itu diubah menjadi Rupiah sehingga total alokasi selalu sama dengan anggaran event. |
| 📋 | **Kebutuhan vendor** | Tambah, ubah, hapus, dan tandai sebagai vital. Panel anggaran menunjukkan total, yang sudah dialokasikan, dan sisanya. |
| 🏪 | **Akun vendor** | Vendor mendaftar sendiri lalu mengisi menunya di **My menus**, masing-masing dengan harga per unit. Menu bisa diketik satu per satu, atau lewat **Upload menu (AI)**: vendor mengunggah PDF atau foto daftar menu, Gemini membaca setiap item beserta harganya, lalu vendor memeriksa dan menyimpannya. Akun vendor baru masuk ke **Waiting for approval** dan harus disetujui admin sekali. Setelah disetujui, menu baru atau yang diubah langsung terlihat panitia. Kalau ditolak, vendor melihat catatan dari admin, dan akunnya kembali ke antrean saat vendor menyimpan menu lagi. |
| ⭐ | **Vendor rekomendasi** | Vendor yang sudah disetujui admin, ditampilkan per vendor beserta menunya. Rating tetap per menu. Di halaman kebutuhan vendor, panitia klik **Check menus**, mencentang beberapa menu sekaligus dan mengisi jumlahnya, lalu klik **Add as quote**. Semua menu itu masuk sebagai satu penawaran dengan harga total (harga per unit × jumlah). |
| 🕘 | **History** | Menu History menampilkan event yang sudah **Completed** beserta vendor yang dipilih dan harganya. Vendor yang pernah dipakai juga muncul di tab **History** saat memilih vendor, dan bisa langsung dijadikan penawaran. |
| 💭 | **Review vendor** | Dari History, panitia memberi rating 1–5 dan komentar untuk vendor yang dipilih. Hanya vendor yang punya akun yang bisa direview. Lihat [Review vendor](#review-vendor). |
| 🔎 | **Cari vendor online** | Tombol **"Find vendors online"** mencari halaman web lewat **Tavily**, lalu Gemini menyusun vendor dari hasil pencarian itu sesuai kategori dan lokasi event, lengkap dengan harga perkiraan, kontak, website, dan sumbernya. Hasilnya bisa dijadikan penawaran lewat **"Add as quote"**. |
| 💬 | **Penawaran** | Catat manual, dari vendor rekomendasi, atau dari hasil pencarian online. Harga bisa diisi total atau per unit (harga × jumlah). Pilih dengan tombol **Choose**, atau tolak. |
| 🎯 | **AI matching** | Gemini menilai isi penawaran terhadap spesifikasi. Nama vendor tidak dikirim ke AI. Sistem menilai harga: makin murah makin tinggi. |
| ⏰ | **Risiko** | Dihitung dari sisa hari menuju acara, tanpa AI. Tanda **Urgent** berwarna merah muncul di samping nama event. |
| 🔍 | **Pencarian** | Kolom search di Events, Vendors, History, dan pemilih vendor tidak membedakan huruf besar dan spasi: `nasiuduk` tetap menemukan **Nasi Uduk**. |
| ⚡ | **Realtime** | Halaman ikut berubah tanpa refresh saat data berubah, misalnya review baru langsung muncul di halaman Vendors. |


### Status event


| Status | Arti |
|---|---|
| **Not completed** | Event masih disiapkan |
| **Completed** | Event sudah selesai dan muncul di History |


### Status pengadaan


```mermaid
flowchart LR
    A[Not started] --> B[Finding vendors] --> C[Vendor chosen]
```


| Status | Arti |
|---|---|
| **Not started** | Belum ada penawaran |
| **Finding vendors** | Sudah ada penawaran, belum ada yang dipilih |
| **Vendor chosen** | Satu vendor sudah dipilih |


Status selalu berubah otomatis mengikuti penawaran, dan ikut mundur kalau penawaran yang dipilih dihapus atau dibatalkan. Tombol **"Status help"** menjelaskan arti tiap status.


### Status penawaran


| Status | Arti |
|---|---|
| **Under review** | Belum diputuskan |
| **Chosen** | Vendor dipilih |
| **Declined** | Penawaran ditolak |


### Peran akun


| Peran | Bisa apa |
|---|---|
| **Panitia** | Event, anggaran, kebutuhan vendor, penawaran, History, melihat vendor rekomendasi, dan mereview vendor yang dipilih |
| **Vendor** | Hanya halaman **My menus**: tambah (manual atau upload dengan AI), ubah, dan hapus menu sendiri, melihat status persetujuan akun dan catatan admin, serta membaca review untuk setiap menunya |
| **Admin** | Hanya menu **Vendors**: di tab **Waiting for approval**, melihat akun vendor baru beserta menunya lalu menyetujui atau menolaknya (wajib memberi catatan kalau menolak). Di tab **Recommended**, melihat vendor yang sudah disetujui beserta menunya, mengubah dan menghapus menu, serta melihat review. Admin tidak punya event atau penawaran, dan tidak bisa memberi review |


### Review vendor


- Review ditulis dari **History**, untuk vendor yang dipilih (**Chosen**) di event yang sudah **Completed**. Satu pesanan satu review, dan bisa diubah.
- **Hanya vendor yang punya akun yang bisa direview**, yaitu penawaran yang dibuat lewat **Check menus → Add as quote** dari vendor rekomendasi (atau dari tab History untuk vendor itu).
- Kalau satu pesanan berisi beberapa menu, review pesanan itu ikut tercatat di setiap menunya, karena rating ditampilkan per menu.
- Vendor yang diketik manual atau dari **Find vendors online** tidak bisa direview, walaupun namanya sama dengan vendor terdaftar. Nama seperti "Bebek Purnama" bisa dipakai banyak usaha yang berbeda, jadi review hanya boleh masuk ke akun yang jelas pemiliknya.
- Kalau nama vendor di penawaran diubah, tautan ke akun vendor dilepas.


### AI matching


```
skor akhir = 60% skor spesifikasi (Gemini) + 40% skor harga (sistem)
```


Skor spesifikasi hanya dari isi penawaran ("Offer details"). Nama vendor tidak dinilai.


| Harga dibanding anggaran | Skor harga |
|---|---|
| Gratis | 100 |
| 50% dari anggaran | 85 |
| Pas anggaran | 70 |
| Lebih 10% | 50 |
| Lebih 35% atau lebih | 0 |


### Risiko


| Level | Sisa hari menuju acara |
|---|---|
| 🔴 **Urgent** | 30 hari atau kurang |
| 🟠 **Warning** | 60 hari atau kurang |
| 🟢 **Low** | lebih dari 60 hari |
| ⚪ **Date passed** | tanggal acara sudah lewat |


### Batas pemakaian AI


Per pengguna, per menit:


| Fitur | Batas |
|---|---|
| Analisis proposal | 5 kali |
| AI matching | 10 kali |
| Pencarian vendor | 10 kali |




## 🚀 Menjalankan Project


### Prasyarat


- **PHP 8.3** atau lebih baru, dengan ekstensi `pdo_sqlite`, `sqlite3`, `mbstring`, `openssl`, `fileinfo`, `curl`
- **Composer 2**
- **Node.js 22**
- **Git**


### Instalasi


```bash
git clone https://github.com/WesleyGoey/Venditores.git
cd Venditores


composer install
npm install
npm run build


cp .env.example .env
php artisan key:generate


touch database/database.sqlite
php artisan migrate


composer run dev
```


Buka 👉 **http://127.0.0.1:8000**


### Konfigurasi `.env`


| Variabel | Keterangan |
|---|---|
| `GEMINI_API_KEY` | Tanpa key, hanya fitur AI yang tidak jalan. |
| `GEMINI_MODEL` / `GEMINI_LITE_MODEL` | Model utama untuk membaca PDF proposal, dan model Lite yang lebih hemat untuk tugas teks saja. Bawaannya sudah diisi di `.env.example`. |
| `TAVILY_API_KEY` | Untuk **Find vendors online**. Daftar gratis di [tavily.com](https://tavily.com) (1.000 pencarian per bulan). |
| `MAIL_MAILER=log` | Email tidak dikirim, link verifikasi ada di `storage/logs/laravel.log`. |


> ⚠️ Jangan commit file `.env` ke GitHub.


### Supabase (production)


Laravel tetap menjadi backend. Supabase dipakai sebagai database PostgreSQL dan tempat menyimpan PDF proposal. Di lokal boleh tetap memakai SQLite dan disk `local`.


1. Buat project di [Supabase](https://supabase.com), region **Southeast Asia (Singapore)**.
2. **Database**: buka **Connect → Session pooler**, salin host, port, user, dan password ke `.env`:


   ```env
   DB_CONNECTION=pgsql
   DB_HOST=aws-0-ap-southeast-1.pooler.supabase.com
   DB_PORT=5432
   DB_DATABASE=postgres
   DB_USERNAME=postgres.<project-ref>
   DB_PASSWORD=<password database>
   DB_SSLMODE=require
   ```


   Pakai **Session pooler** (port 5432). Koneksi Direct hanya IPv6, dan Transaction pooler (port 6543) tidak mendukung prepared statement.
3. **Storage**: buat bucket **private** bernama `proposals`. Lalu di **Storage → Settings → S3 Connection**, buat access key dan isi:


   ```env
   PROPOSAL_DISK=supabase
   SUPABASE_STORAGE_KEY=<access key id>
   SUPABASE_STORAGE_SECRET=<secret access key>
   SUPABASE_STORAGE_REGION=ap-southeast-1
   SUPABASE_STORAGE_BUCKET=proposals
   SUPABASE_STORAGE_ENDPOINT=https://<project-ref>.storage.supabase.co/storage/v1/s3
   ```


4. **Auth**: akun (daftar, login, verifikasi email, reset password) dikelola **Supabase Auth**. Laravel tetap menyimpan sesi login dan tabel `users` yang terhubung lewat kolom `supabase_id`. Di **Settings → API Keys → Secret keys**, salin secret key ke `.env`:


   ```env
   SUPABASE_URL=https://<project-ref>.supabase.co
   SUPABASE_SECRET_KEY=sb_secret_...
   ```


   Secret key hanya untuk server. Jangan taruh di kode frontend atau di GitHub.


   Di **Authentication → URL Configuration**, isi **Site URL** dengan alamat website live, lalu tambahkan **Redirect URLs**: alamat live dan alamat lokal, misalnya `https://venditores.fsd.my.id/**` dan `http://127.0.0.1:8000/**`. Link di email konfirmasi dan reset password hanya boleh kembali ke alamat yang ada di daftar ini.


   Email bawaan Supabase dibatasi beberapa email per jam. Untuk pengguna sungguhan, isi SMTP sendiri di **Authentication → Emails → SMTP Settings**.
5. **Realtime**: halaman ikut berubah saat data berubah tanpa refresh. Setelah data tersimpan, Laravel mengirim sinyal "ada perubahan" lewat **Supabase Realtime Broadcast**. Browser mendengarkannya dengan `@supabase/supabase-js`, lalu memuat ulang datanya dari Laravel. Sinyal tidak membawa data, jadi hak akses tetap diatur Laravel. Salin **publishable key** dari **Settings → API Keys** (aman dipakai di browser), lalu isi:


   ```env
   SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   SUPABASE_REALTIME=true
   ```


   Pastikan **Realtime → Settings → Allow public access** menyala. Untuk melihat sinyalnya, buka **Realtime → Inspector**, ketik nama channel, lalu **Listen to channel**.
6. PHP harus punya ekstensi `pdo_pgsql` (cek dengan `php -m`).
7. Jalankan `php artisan config:clear` lalu `php artisan migrate`. Semua tabel akan muncul di **Table Editor** Supabase.


### Akun admin


Tidak ada seeder, akun demo, maupun akun admin bawaan, dan tidak ada password di kode. Daftarkan akunnya lewat halaman daftar dan konfirmasi emailnya, lalu jadikan admin dengan perintah di bawah. Akun yang hanya dibuat di Supabase tidak bisa dipakai, karena Laravel butuh baris di tabel `users` yang dibuat saat mendaftar. Di server dan di lokal:


```bash
php artisan user:make-admin email@contoh.com
```


### Setelah `git pull`


```bash
composer install
npm install
php artisan migrate
```




<!-- MARKDOWN LINKS & IMAGES -->
[Laravel-badge]: https://img.shields.io/badge/Laravel-FF2D20?style=for-the-badge&logo=laravel&logoColor=white
[Laravel-url]: https://laravel.com
[React-badge]: https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB
[React-url]: https://react.dev
[TypeScript-badge]: https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white
[TypeScript-url]: https://www.typescriptlang.org
[Tailwind-badge]: https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white
[Tailwind-url]: https://tailwindcss.com
[Gemini-badge]: https://img.shields.io/badge/Google_Gemini-8E75B2?style=for-the-badge&logo=googlegemini&logoColor=white
[Gemini-url]: https://ai.google.dev
[Website-badge]: https://img.shields.io/badge/🌐_Kunjungi_Website-venditores.fsd.my.id-0A66C2?style=for-the-badge
[Website-url]: https://venditores.fsd.my.id
