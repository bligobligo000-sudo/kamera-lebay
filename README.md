# 😜 Kamera Lebay

Kamera lucu di browser: **ubah ekspresi wajah** (senyum, ngakak, marah membara, nangis kejer, kaget, malu, jatuh cinta, bingung, mata berbinar) dan **ganti baju** (warna, motif loreng/batik/jersey/macan tutul/galaksi/emas, atau kostum) — langsung di kamera, lalu rekam & bagikan.

**Coba:** https://bligobligo000-sudo.github.io/kamera-lebay/

**Studio AI (hasil terlihat nyata):** https://bligobligo000-sudo.github.io/kamera-lebay/studio.html

## Prinsip
- **Kamera Lebay diproses di perangkat pengguna.** Video, wajah, dan suara tidak pernah dikirim ke server.
- **Studio AI** mengirim foto/video yang dipilih pengguna ke fal.ai untuk diproses; berkas asli dihapus otomatis setelah 1 hari, hasil setelah 7 hari.
- **Wajah tetap wajah asli** — hanya ekspresinya yang dilebih-lebihkan. Tidak ada fitur mengganti wajah menjadi orang lain.
- Setiap hasil foto/video diberi tanda **“Kamera Lebay · AI”**.

## Fitur
| Bagian | Isi |
|---|---|
| Ekspresi | 11 preset + **Lebay Otomatis** (ekspresi asli pengguna dilebih-lebihkan), penggeser kekuatan, mendukung 2 wajah |
| Efek | air mata, nangis kejer (air terjun), uap telinga, pipi merah, mata berbinar, mata hati, tanda marah, garis suram, keringat, tanda tanya, garis kaget, tulisan WKWK, getar layar |
| Cantik | kulit halus, cerah, tirus, mata besar, hidung ramping, dagu V — 4 preset + penggeser sendiri (diingat di perangkat) |
| Riasan | 7 gaya: natural, nude, ala Korea (bibir gradasi), pink manis, pesta, bold plum, gotik — lipstik, perona, eyeshadow, eyeliner, alis |
| Filter | 13 filter warna (Film Lama, Sinematik, Pop Art, TV Jadul, Mimpi, …) + penggeser kekuatan |
| Stiker | aksesoris kepala, kacamata, wajah, headphone, syal bulu (boa), kepala botak, wig badut keriting, antena — bisa digabung (satu per bagian) |
| Tempelan menyatu | stiker & meme mengikuti cahaya ruangan: terang, warna lampu, dan arah cahaya diperkirakan dari kulit wajah (gelap-terang + bayangan jatuh); kepala botak menghapus rambut di sekitar kepala (latar & kulit dahi ditambal) |
| Wajah Lucu | kepala besar, wajah mungil, mata alien, hidung jambu, bibir dower, pipi tembem, lonjong, gepeng |
| Meme | 18 filter sekali ketuk (paket bentuk wajah + riasan + aksesoris + efek gerak): **Gaya Prikitiw** (tren riasan Desember 2026: bald cap pirang, mata smoky, bibir gelap, headphone, syal pink, tulisan PRIKITIWW!/FREEKITIWW!! saat mangap), Prank Nangis (air mata bening berkilau), Botak Licin, Kepala Kentang, Muka Emoji (ikut kedip/senyum/mangap), Mata Melotot (bola mata boneka berfisika), Wajah Bayi, Jadi Kakek, Badut, Alien Hijau, Zombi, Kacamata Santuy (kacamata piksel jatuh), Mata Laser (cahaya merah ikut menerangi wajah), Wajah Meleleh (kulit dagu melar & menetes), Mulut Raksasa, Disensor, Zoom Dramatis, Scan Waktu — tombol <kbd>M</kbd> & Remote. Semua digambar sendiri; wajah tetap wajah pemakai (bukan tukar wajah) |
| Kejutan | animasi ala hadiah siaran langsung (tombol Q–P) termasuk ucapan terima kasih bernama; **Suasana** (salju, kelopak, dll.); **Gerak** (efek dipicu buka mulut, monyong, kedip, senyum) |
| Output Video | tombol **📺 Output**: jendela output bersih (`output.html`) untuk Window Capture di TikTok LIVE Studio/OBS — jendela itu juga menggerakkan pengolahan saat jendela utama tertutup; Mode Siaran; rekam |
| Latar | buram lembut/kuat, 9 latar buatan (studio, senja, kamar pink, kota malam, galaksi, panggung, langit, neon retro, mewah), foto sendiri, layar hijau/biru/hitam |
| Baju | 10 warna + pilih sendiri, 13 motif (lipatan kain asli tetap terlihat, motif ikut bergerak), 6 kostum mengikuti badan |
| Rambut | 7 warna + pelangi |
| Sumber Video | tombol **🎥**: pilih kamera mana pun — webcam, capture card HDMI (Cam Link, AVerMedia…), kamera virtual (OBS Virtual Camera, NDI), HP sebagai webcam (DroidCam, Iriun, Camo, Tautan Ponsel) — daftar diperbarui sendiri saat alat dicolok/dilepas, kabel lepas tersambung lagi otomatis; tangkap layar/jendela/tab; file video; alamat video MP4/WebM/HLS `.m3u8` (perlu CORS). Cermin & putar 90° per sumber (kamera tegak), tombol <kbd>C</kbd> & Remote untuk ganti kamera |
| Hasil | rekam video (dengan/tanpa suara), foto, simpan, bagikan |

## Cara kerja singkat
1. **MediaPipe Face Landmarker** membaca 478 titik wajah + 52 nilai ekspresi tiap frame.
2. Shader WebGL2 **menarik-dorong piksel** di sekitar titik wajah (sudut bibir, alis, kelopak, dagu) sesuai preset.
3. **Selfie Multiclass Segmenter** memisahkan area baju & rambut; warna/motif baru dikalikan bayangan kain asli.
4. **Pose Landmarker** melacak bahu & pinggul untuk menempelkan kostum; kostum dipotong sesuai bentuk baju sehingga tangan di depan badan tetap terlihat.
5. Efek digambar dengan Canvas 2D dalam koordinat wajah sehingga ikut bergerak.
6. **Cantik & riasan**: masker kulit dan warna riasan digambar dari titik wajah ke kanvas kecil, lalu shader meratakan
   pori memakai mipmap video (tepi tegas tetap) dan mewarnai riasan dengan terang-gelap kulit asli.
7. **Latar virtual & filter** memakai masker latar dari Selfie Segmenter; latar buatan & filter dihitung di shader.

Uji tanpa MediaPipe: dengan `?debug`, `window.__kameraLebay.tiruan = { titik, ekspresi, masker }` menggantikan hasil
deteksi (dipakai uji otomatis dengan kamera palsu berisi gambar diam).

## Studio AI
Halaman `studio.html`: pengguna memilih foto atau video (dipotong 5 detik, 720p, di perangkat), memilih **ekspresi**
(senyum, ngakak, marah, nangis kejer, kaget, dll.) dan/atau **baju** (batik, jas, superhero, baju adat, dll.), lalu AI
mengubahnya secara realistis.

- Server: `api/studio.mjs` (Vercel Function, region Singapura). Menyimpan kunci fal.ai, membatasi jatah harian per
  orang & total, memeriksa durasi MP4, dan **hanya menerima pilihan dari `api/_studio/preset.mjs`** — perintah ke AI
  dibuat di server, pengguna tidak bisa mengetik perintah sendiri.
- Model (bisa diganti lewat variabel lingkungan): foto `fal-ai/nano-banana/edit`, video `decart/lucy-edit/pro`.
- Variabel lingkungan Vercel:

| Nama | Isi |
|---|---|
| `FAL_KEY` | kunci API fal.ai (wajib) |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Upstash Redis untuk jatah harian (wajib) |
| `STUDIO_FOTO_PER_ORANG` / `STUDIO_FOTO_PER_HARI` | bawaan 5 / 100 |
| `STUDIO_VIDEO_PER_ORANG` / `STUDIO_VIDEO_PER_HARI` | bawaan 1 / 10 |
| `STUDIO_VIDEO_MAKS_DETIK` | bawaan 5 |
| `STUDIO_MODEL_FOTO`, `STUDIO_MODEL_VIDEO_EKSPRESI`, `STUDIO_MODEL_VIDEO_BAJU` | ganti model fal.ai |

Pratinjau lokal tanpa biaya (AI tiruan): `npm run build && npm run studio-lokal` → http://localhost:4320/studio.html.
Uji server: `npm run uji`.

## Menjalankan di komputer
```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # hasil di folder dist/
```
Setiap push ke `main` otomatis diterbitkan ke GitHub Pages (`.github/workflows/terbitkan.yml`).

## Kebutuhan browser
Chrome/Edge/Firefox/Safari terbaru dengan **WebGL2** dan **WebAssembly**. Browser dengan “mode keamanan ketat” yang mematikan JIT/WebAssembly tidak bisa menjalankan AI-nya.

## Pihak ketiga
- [MediaPipe Tasks Vision](https://github.com/google-ai-edge/mediapipe) beserta modelnya — Google, lisensi Apache 2.0.
- [Mediabunny](https://mediabunny.dev) — memotong & menyusun video di browser (MPL-2.0).
- Studio AI memakai layanan [fal.ai](https://fal.ai) (Nano Banana / Lucy Edit).
- Font Baloo 2 (Google Fonts, SIL Open Font License).
- [ONNX Runtime Web](https://onnxruntime.ai) — menjalankan AI Nyata di browser (MIT).
- [hls.js](https://github.com/video-dev/hls.js) — memutar alamat siaran HLS `.m3u8` di browser selain Safari (Apache 2.0), dimuat hanya bila dipakai.
- **AI Nyata** adalah model kecil buatan sendiri yang belajar dari contoh hasil
  [LivePortrait](https://github.com/KlingTeam/LivePortrait) (KlingTeam, MIT) atas foto
  [FairFace](https://github.com/joojs/fairface) (CC BY 4.0). Pemotong wajah LivePortrait memakai InsightFace
  (khusus nonkomersial) hanya saat membuat data latih; model InsightFace tidak disertakan di Kamera Lebay.

Efek, motif, kostum, dan ikon dibuat khusus untuk Kamera Lebay.
