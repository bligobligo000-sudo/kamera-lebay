# 😜 Kamera Lebay

Kamera lucu di browser: **ubah ekspresi wajah** (senyum, ngakak, marah membara, nangis kejer, kaget, malu, jatuh cinta, bingung, mata berbinar) dan **ganti baju** (warna, motif loreng/batik/jersey/macan tutul/galaksi/emas, atau kostum) — langsung di kamera, lalu rekam & bagikan.

**Coba:** https://bligobligo000-sudo.github.io/kamera-lebay/

## Prinsip
- **Semua diproses di perangkat pengguna.** Video, wajah, dan suara tidak pernah dikirim ke server.
- **Wajah tetap wajah asli** — hanya ekspresinya yang dilebih-lebihkan. Tidak ada fitur mengganti wajah menjadi orang lain.
- Setiap hasil foto/video diberi tanda **“Kamera Lebay · AI”**.

## Fitur
| Bagian | Isi |
|---|---|
| Ekspresi | 11 preset + **Lebay Otomatis** (ekspresi asli pengguna dilebih-lebihkan), penggeser kekuatan, mendukung 2 wajah |
| Efek | air mata, nangis kejer (air terjun), uap telinga, pipi merah, mata berbinar, mata hati, tanda marah, garis suram, keringat, tanda tanya, garis kaget, tulisan WKWK, getar layar |
| Baju | 10 warna + pilih sendiri, 13 motif (lipatan kain asli tetap terlihat, motif ikut bergerak), 6 kostum mengikuti badan |
| Rambut | 7 warna + pelangi |
| Sumber | kamera depan/belakang, atau video dari galeri |
| Hasil | rekam video (dengan/tanpa suara), foto, simpan, bagikan |

## Cara kerja singkat
1. **MediaPipe Face Landmarker** membaca 478 titik wajah + 52 nilai ekspresi tiap frame.
2. Shader WebGL2 **menarik-dorong piksel** di sekitar titik wajah (sudut bibir, alis, kelopak, dagu) sesuai preset.
3. **Selfie Multiclass Segmenter** memisahkan area baju & rambut; warna/motif baru dikalikan bayangan kain asli.
4. **Pose Landmarker** melacak bahu & pinggul untuk menempelkan kostum; kostum dipotong sesuai bentuk baju sehingga tangan di depan badan tetap terlihat.
5. Efek digambar dengan Canvas 2D dalam koordinat wajah sehingga ikut bergerak.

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
- Font Baloo 2 (Google Fonts, SIL Open Font License).

Efek, motif, kostum, dan ikon dibuat khusus untuk Kamera Lebay.
