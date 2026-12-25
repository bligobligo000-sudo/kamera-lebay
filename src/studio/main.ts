import '../gaya.css';
import './studio.css';
import { bagikanBlob, bisaBagikan, namaBerkas, unduhBlob } from '../rekam';
import {
  GalatStudio,
  ambilInfo,
  ambilStatus,
  mulaiKerja,
  unggahBerkas,
  type Hasil,
  type InfoStudio,
  type Jenis,
  type Pilihan,
  type Unggahan,
} from './api';
import { bacaInfoVideo, bisaSiapkanVideo, siapkanFoto, siapkanVideo, ukuranKeluaran, type InfoVideo } from './siapkan';
import { fotoBertanda, videoBertanda, type SuaraAsli } from './tanda';

const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector(sel) as T;

const el = {
  jatah: $('#jatah'),
  belumSiap: $('#belum-siap'),
  segmenJenis: [...document.querySelectorAll<HTMLButtonElement>('[data-jenis]')],
  segmenKelompok: [...document.querySelectorAll<HTMLButtonElement>('[data-kelompok]')],
  pemilih: $('#pemilih'),
  btnPilih: $<HTMLButtonElement>('#btn-pilih'),
  btnKamera: $<HTMLButtonElement>('#btn-kamera'),
  catatanJenis: $('#catatan-jenis'),
  pratinjau: $('#pratinjau'),
  pratinjauMedia: $('#pratinjau-media'),
  potong: $('#potong'),
  potongMulai: $<HTMLInputElement>('#potong-mulai'),
  potongNilai: $('#potong-nilai'),
  potongCatatan: $('#potong-catatan'),
  btnGanti: $<HTMLButtonElement>('#btn-ganti'),
  daftarPilihan: $('#daftar-pilihan'),
  ringkasan: $('#ringkasan-pilihan'),
  setuju: $<HTMLInputElement>('#setuju'),
  btnBuat: $<HTMLButtonElement>('#btn-buat'),
  proses: $('#proses'),
  prosesJudul: $('#proses-judul'),
  prosesBilah: $('#proses-bilah'),
  prosesTeks: $('#proses-teks'),
  hasil: $('#hasil'),
  hasilMedia: $('#hasil-media'),
  btnUnduh: $<HTMLButtonElement>('#btn-unduh'),
  btnBagikan: $<HTMLButtonElement>('#btn-bagikan'),
  btnLagi: $<HTMLButtonElement>('#btn-lagi'),
  riwayat: $('#riwayat'),
  daftarRiwayat: $('#daftar-riwayat'),
  toast: $('#toast'),
  dlgInfo: $<HTMLDialogElement>('#dlg-info'),
  fileFoto: $<HTMLInputElement>('#file-foto'),
  fileFotoKamera: $<HTMLInputElement>('#file-foto-kamera'),
  fileVideo: $<HTMLInputElement>('#file-video'),
  fileVideoKamera: $<HTMLInputElement>('#file-video-kamera'),
};

/** Bahan yang sudah dipilih pengguna. `unggahan` diisi setelah terkirim agar bisa dipakai ulang. */
interface Bahan {
  jenis: Jenis;
  berkas: File;
  urlPratinjau: string;
  video?: InfoVideo;
  unggahan?: Unggahan;
  mulaiUnggah?: number;
}

interface CatatanRiwayat {
  id: string;
  jenis: Jenis;
  label: string;
  sebelum?: string;
  hasil?: Hasil;
  gagal?: string;
  waktu: number;
  mulai?: number;
}

const state = {
  info: null as InfoStudio | null,
  jenis: 'foto' as Jenis,
  kelompok: 'ekspresi' as 'ekspresi' | 'baju',
  ekspresi: null as string | null,
  baju: null as string | null,
  bahan: null as Bahan | null,
  sibuk: false,
  hasilAktif: null as { catatan: CatatanRiwayat; suara: SuaraAsli | null } | null,
  blobSimpan: null as Blob | null,
};

const KUNCI_RIWAYAT = 'kamera-lebay.studio.riwayat';
const UMUR_HASIL = 7 * 86400 * 1000;

// ---------- Utilitas ----------
let waktuToast = 0;
function toast(pesan: string, lama = 3200) {
  el.toast.textContent = pesan;
  el.toast.classList.add('tampil');
  clearTimeout(waktuToast);
  waktuToast = window.setTimeout(() => el.toast.classList.remove('tampil'), lama);
}

const tunda = (ms: number) => new Promise((r) => setTimeout(r, ms));
const detikTeks = (d: number) => `${d.toFixed(1).replace('.', ',')} dtk`;
const menitDetik = (d: number) => `${Math.floor(d / 60)}:${String(Math.floor(d % 60)).padStart(2, '0')}`;

function bacaRiwayat(): CatatanRiwayat[] {
  try {
    const isi = JSON.parse(localStorage.getItem(KUNCI_RIWAYAT) || '[]') as CatatanRiwayat[];
    return isi.filter((c) => Date.now() - c.waktu < UMUR_HASIL);
  } catch {
    return [];
  }
}

function simpanRiwayat(catatan: CatatanRiwayat) {
  const daftar = [catatan, ...bacaRiwayat().filter((c) => c.id !== catatan.id)].slice(0, 20);
  try {
    localStorage.setItem(KUNCI_RIWAYAT, JSON.stringify(daftar));
  } catch {
    /* penyimpanan peramban tidak tersedia — riwayat dilewati */
  }
  tampilkanRiwayat();
}

function labelPilihan(ekspresi: string | null, baju: string | null) {
  const cari = (daftar: Pilihan[] | undefined, id: string | null) => daftar?.find((p) => p.id === id);
  return [cari(state.info?.ekspresi, ekspresi), cari(state.info?.baju, baju)]
    .filter(Boolean)
    .map((p) => `${p!.ikon} ${p!.label}`)
    .join(' + ');
}

// ---------- Info & jatah ----------
async function muatInfo() {
  try {
    state.info = await ambilInfo();
  } catch (e) {
    el.belumSiap.hidden = false;
    el.belumSiap.textContent = e instanceof GalatStudio ? `⚠️ ${e.message}` : '⚠️ Server Studio tidak bisa dihubungi.';
    return;
  }
  el.belumSiap.hidden = state.info.siap;
  tampilkanJatah();
  tampilkanPilihan();
}

function tampilkanJatah() {
  const i = state.info;
  if (!i?.siap) {
    el.jatah.hidden = true;
    return;
  }
  el.jatah.hidden = false;
  el.jatah.textContent = `🎁 Gratis hari ini: ${i.foto.sisa ?? 0} foto · ${i.video.sisa ?? 0} video lagi untukmu`;
  perbaruiTombol();
}

// ---------- Langkah 1: bahan ----------
function aturJenis(jenis: Jenis) {
  if (state.sibuk) return;
  state.jenis = jenis;
  for (const b of el.segmenJenis) b.setAttribute('aria-selected', String(b.dataset.jenis === jenis));
  el.btnPilih.textContent = jenis === 'foto' ? '🖼️ Pilih foto dari galeri' : '🎞️ Pilih video dari galeri';
  el.btnKamera.textContent = jenis === 'foto' ? '📸 Ambil foto' : '🎥 Rekam video';
  const maks = state.info?.video.maksDetik ?? 5;
  el.catatanJenis.textContent =
    jenis === 'foto'
      ? 'Foto wajah yang jelas, menghadap kamera. Hasil foto ±20 detik.'
      : `Video akan dipotong ${maks} detik. Hasil video ±2–3 menit. Untuk video, pilih satu perubahan saja.`;
  if (state.bahan && state.bahan.jenis !== jenis) buangBahan();
  if (jenis === 'video' && state.ekspresi && state.baju) state.baju = null;
  tampilkanPilihan();
}

function buangBahan() {
  if (state.bahan) URL.revokeObjectURL(state.bahan.urlPratinjau);
  state.bahan = null;
  el.pratinjau.hidden = true;
  el.pemilih.hidden = false;
  el.pratinjauMedia.replaceChildren();
  perbaruiTombol();
}

async function terimaBerkas(berkas: File | undefined) {
  if (!berkas) return;
  const jenis = state.jenis;
  if (jenis === 'foto' && !berkas.type.startsWith('image/')) return toast('Pilih berkas foto ya.');
  if (jenis === 'video' && !berkas.type.startsWith('video/') && !/\.(mp4|mov|m4v|webm|mkv)$/i.test(berkas.name)) {
    return toast('Pilih berkas video ya.');
  }
  buangBahan();
  const bahan: Bahan = { jenis, berkas, urlPratinjau: URL.createObjectURL(berkas) };
  if (jenis === 'video') {
    if (!(await bisaSiapkanVideo())) {
      URL.revokeObjectURL(bahan.urlPratinjau);
      return toast('Browser ini belum bisa menyiapkan video. Pakai Chrome atau Safari terbaru.', 5000);
    }
    try {
      bahan.video = await bacaInfoVideo(berkas);
    } catch (e) {
      URL.revokeObjectURL(bahan.urlPratinjau);
      return toast(e instanceof Error ? e.message : 'Video tidak bisa dibaca.', 5000);
    }
  }
  state.bahan = bahan;
  tampilkanPratinjau();
  perbaruiTombol();
}

function tampilkanPratinjau() {
  const bahan = state.bahan;
  if (!bahan) return;
  el.pemilih.hidden = true;
  el.pratinjau.hidden = false;
  if (bahan.jenis === 'foto') {
    const img = new Image();
    img.src = bahan.urlPratinjau;
    img.alt = 'Foto yang dipilih';
    el.pratinjauMedia.replaceChildren(img);
    el.potong.hidden = true;
    return;
  }
  const info = bahan.video!;
  const maks = state.info?.video.maksDetik ?? 5;
  const { lebar, tinggi } = ukuranKeluaran(info);
  const bingkai = document.createElement('div');
  bingkai.className = 'bingkai-potong';
  bingkai.style.aspectRatio = `${lebar} / ${tinggi}`;
  const video = document.createElement('video');
  video.src = bahan.urlPratinjau;
  video.muted = true;
  video.playsInline = true;
  video.loop = false;
  video.autoplay = true;
  bingkai.append(video);
  el.pratinjauMedia.replaceChildren(bingkai);

  const bisaGeser = Math.max(0, info.durasi - maks);
  el.potong.hidden = false;
  el.potongMulai.max = String(Math.floor(bisaGeser * 10) / 10);
  el.potongMulai.value = '0';
  el.potongMulai.disabled = bisaGeser <= 0.05;
  const perbarui = () => {
    const mulai = Number(el.potongMulai.value);
    el.potongNilai.textContent = detikTeks(mulai);
    el.potongCatatan.textContent = `Dipakai detik ${detikTeks(mulai)} – ${detikTeks(Math.min(info.durasi, mulai + maks))} (dari ${detikTeks(info.durasi)}), ${lebar > tinggi ? 'mendatar 16:9' : 'tegak 9:16'}.`;
    video.currentTime = mulai;
    void video.play().catch(() => {});
  };
  el.potongMulai.oninput = perbarui;
  // Putar ulang hanya bagian yang dipakai.
  video.ontimeupdate = () => {
    const mulai = Number(el.potongMulai.value);
    if (video.currentTime > mulai + maks || video.currentTime < mulai - 0.3) video.currentTime = mulai;
  };
  video.onended = () => {
    video.currentTime = Number(el.potongMulai.value);
    void video.play().catch(() => {});
  };
  perbarui();
}

// ---------- Langkah 2: pilihan ----------
function aturKelompok(kelompok: 'ekspresi' | 'baju') {
  state.kelompok = kelompok;
  for (const b of el.segmenKelompok) b.setAttribute('aria-selected', String(b.dataset.kelompok === kelompok));
  tampilkanPilihan();
}

function tampilkanPilihan() {
  const daftar = state.kelompok === 'ekspresi' ? state.info?.ekspresi : state.info?.baju;
  const terpilih = state.kelompok === 'ekspresi' ? state.ekspresi : state.baju;
  el.daftarPilihan.replaceChildren(
    ...(daftar ?? []).map((p) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip-pilihan';
      b.setAttribute('aria-pressed', String(p.id === terpilih));
      b.innerHTML = `<span class="ikon"></span><span class="nama"></span>`;
      b.querySelector('.ikon')!.textContent = p.ikon;
      b.querySelector('.nama')!.textContent = p.label;
      b.onclick = () => pilih(p.id);
      return b;
    }),
  );
  for (const b of el.segmenKelompok) {
    const ada = b.dataset.kelompok === 'ekspresi' ? state.ekspresi : state.baju;
    b.classList.toggle('ada-pilihan', Boolean(ada));
  }
  const label = labelPilihan(state.ekspresi, state.baju);
  el.ringkasan.textContent = label
    ? `Dipilih: ${label}`
    : state.jenis === 'foto'
      ? 'Boleh pilih 1 ekspresi dan 1 baju sekaligus.'
      : 'Untuk video, pilih 1 ekspresi ATAU 1 baju.';
  perbaruiTombol();
}

function pilih(id: string) {
  if (state.kelompok === 'ekspresi') {
    state.ekspresi = state.ekspresi === id ? null : id;
    if (state.jenis === 'video' && state.ekspresi) state.baju = null;
  } else {
    state.baju = state.baju === id ? null : id;
    if (state.jenis === 'video' && state.baju) state.ekspresi = null;
  }
  tampilkanPilihan();
}

// ---------- Langkah 3: buat ----------
function perbaruiTombol() {
  const i = state.info;
  const sisa = i ? (state.jenis === 'foto' ? i.foto.sisa : i.video.sisa) : 0;
  const siap = Boolean(i?.siap && state.bahan && (state.ekspresi || state.baju) && el.setuju.checked && !state.sibuk);
  el.btnBuat.disabled = !siap || sisa === 0;
  el.btnBuat.textContent =
    i?.siap && sisa === 0 ? `Jatah ${state.jenis} hari ini habis` : state.sibuk ? 'Sedang dibuat…' : '✨ Buat Sekarang';
}

function tampilkanProses(judul: string, rasio: number | null, teks = '') {
  el.proses.hidden = false;
  el.prosesJudul.textContent = judul;
  el.prosesBilah.style.width = rasio == null ? '' : `${Math.round(Math.min(1, Math.max(0, rasio)) * 100)}%`;
  el.prosesBilah.classList.toggle('mengalir', rasio == null);
  el.prosesTeks.textContent = teks;
}

async function buat() {
  const bahan = state.bahan;
  if (!bahan || state.sibuk) return;
  state.sibuk = true;
  perbaruiTombol();
  el.hasil.hidden = true;
  const ekspresi = state.ekspresi;
  const baju = bahan.jenis === 'video' && ekspresi ? null : state.baju;
  const maks = state.info?.video.maksDetik ?? 5;
  try {
    const mulai = bahan.jenis === 'video' ? Number(el.potongMulai.value) : 0;
    if (!bahan.unggahan || bahan.mulaiUnggah !== mulai) {
      let blob: Blob;
      if (bahan.jenis === 'foto') {
        tampilkanProses('Menyiapkan foto…', null);
        blob = await siapkanFoto(bahan.berkas);
      } else {
        tampilkanProses('Memotong video…', 0, 'Video disiapkan di perangkatmu.');
        blob = await siapkanVideo(bahan.berkas, bahan.video!, mulai, maks, (r) =>
          tampilkanProses('Memotong video…', r, `${Math.round(r * 100)}% — video disiapkan di perangkatmu.`),
        );
      }
      tampilkanProses('Mengunggah…', 0);
      bahan.unggahan = await unggahBerkas(bahan.jenis, blob, (r) =>
        tampilkanProses('Mengunggah…', r, `${Math.round(r * 100)}% dari ${(blob.size / 1048576).toFixed(1)} MB`),
      );
      bahan.mulaiUnggah = mulai;
    }
    tampilkanProses('Mengirim ke AI…', null);
    const kerja = await mulaiKerja({
      jenis: bahan.jenis,
      berkas: bahan.unggahan.fileUrl,
      tiket: bahan.unggahan.tiket,
      ...(ekspresi ? { ekspresi } : {}),
      ...(baju ? { baju } : {}),
      setuju: true,
    });
    const catatan: CatatanRiwayat = {
      id: kerja.id,
      jenis: bahan.jenis,
      label: labelPilihan(ekspresi, baju),
      sebelum: bahan.unggahan.fileUrl,
      waktu: Date.now(),
      mulai,
    };
    simpanRiwayat(catatan);
    void muatInfo();
    await tungguHasil(catatan, kerja.perkiraanDetik, { berkas: bahan.berkas, mulai });
  } catch (e) {
    el.proses.hidden = true;
    toast(e instanceof GalatStudio ? e.message : 'Ada yang gagal. Coba lagi ya.', 6000);
    if (e instanceof GalatStudio && e.status === 400 && /Unggah ulang/.test(e.message)) bahan.unggahan = undefined;
    console.error(e);
  } finally {
    state.sibuk = false;
    perbaruiTombol();
  }
}

async function tungguHasil(catatan: CatatanRiwayat, perkiraan: number, suara: SuaraAsli | null) {
  const jeda = catatan.jenis === 'foto' ? 2500 : 5000;
  let gagalBeruntun = 0;
  for (;;) {
    let st;
    try {
      st = await ambilStatus(catatan.id);
      gagalBeruntun = 0;
    } catch (e) {
      if (e instanceof GalatStudio && e.status === 404) throw e;
      if (++gagalBeruntun > 6) throw e;
      await tunda(jeda);
      continue;
    }
    if (st.status === 'selesai') {
      catatan.hasil = st.hasil;
      simpanRiwayat(catatan);
      el.proses.hidden = true;
      tampilkanHasil(catatan, suara);
      return;
    }
    if (st.status === 'gagal') {
      simpanRiwayat({ ...catatan, gagal: st.pesan });
      throw new GalatStudio(st.pesan);
    }
    const berjalan = st.detikBerjalan;
    const rasio = Math.min(0.95, berjalan / perkiraan);
    if (st.status === 'antre') {
      tampilkanProses('Menunggu giliran AI…', rasio, st.posisi ? `Antrean ke-${st.posisi + 1}. ${menitDetik(berjalan)} berlalu.` : `${menitDetik(berjalan)} berlalu.`);
    } else {
      tampilkanProses(
        catatan.jenis === 'foto' ? 'AI sedang mengubah foto…' : 'AI sedang mengubah video…',
        rasio,
        `${menitDetik(berjalan)} berlalu — biasanya ±${catatan.jenis === 'foto' ? '20 detik' : '2–3 menit'}.`,
      );
    }
    await tunda(jeda);
  }
}

// ---------- Hasil ----------
function tampilkanHasil(catatan: CatatanRiwayat, suara: SuaraAsli | null) {
  if (!catatan.hasil) return;
  state.hasilAktif = { catatan, suara };
  state.blobSimpan = null;
  el.hasil.hidden = false;
  const label = document.createElement('p');
  label.className = 'label-hasil';
  label.textContent = catatan.label;
  if (catatan.hasil.tipe === 'foto') {
    el.hasilMedia.replaceChildren(bandingFoto(catatan.sebelum, catatan.hasil.url), label);
  } else {
    const video = document.createElement('video');
    video.src = catatan.hasil.url;
    video.controls = true;
    video.playsInline = true;
    video.loop = true;
    video.autoplay = true;
    video.muted = true;
    video.crossOrigin = 'anonymous';
    const sebelum = document.createElement('details');
    sebelum.className = 'sebelum';
    if (catatan.sebelum) {
      sebelum.innerHTML = '<summary>Lihat video sebelum diubah</summary>';
      const v = document.createElement('video');
      v.src = catatan.sebelum;
      v.controls = true;
      v.playsInline = true;
      v.muted = true;
      sebelum.append(v);
    }
    el.hasilMedia.replaceChildren(video, label, ...(catatan.sebelum ? [sebelum] : []));
  }
  el.btnBagikan.hidden = !('share' in navigator);
  el.btnLagi.hidden = state.bahan?.unggahan?.fileUrl !== catatan.sebelum;
  el.hasil.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/** Penggeser sebelum/sesudah untuk foto. */
function bandingFoto(sebelum: string | undefined, sesudah: string) {
  const wadah = document.createElement('div');
  wadah.className = 'banding';
  const imgSesudah = new Image();
  imgSesudah.src = sesudah;
  imgSesudah.alt = 'Hasil AI';
  wadah.append(imgSesudah);
  if (!sebelum) return wadah;
  const lapisan = document.createElement('div');
  lapisan.className = 'banding-sebelum';
  const imgSebelum = new Image();
  imgSebelum.src = sebelum;
  imgSebelum.alt = 'Sebelum';
  lapisan.append(imgSebelum);
  const garis = document.createElement('div');
  garis.className = 'banding-garis';
  garis.innerHTML = '<span>⇆</span>';
  const tag1 = document.createElement('span');
  tag1.className = 'tag-banding kiri';
  tag1.textContent = 'Sebelum';
  const tag2 = document.createElement('span');
  tag2.className = 'tag-banding kanan';
  tag2.textContent = 'Sesudah';
  wadah.append(lapisan, garis, tag1, tag2);
  const atur = (x: number) => {
    const r = wadah.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (x - r.left) / r.width));
    wadah.style.setProperty('--posisi', `${p * 100}%`);
  };
  wadah.style.setProperty('--posisi', '50%');
  wadah.addEventListener('pointerdown', (e) => {
    wadah.setPointerCapture(e.pointerId);
    atur(e.clientX);
  });
  wadah.addEventListener('pointermove', (e) => {
    if (wadah.hasPointerCapture(e.pointerId)) atur(e.clientX);
  });
  return wadah;
}

async function siapkanSimpanan(): Promise<{ blob: Blob; nama: string } | null> {
  const aktif = state.hasilAktif;
  if (!aktif?.catatan.hasil) return null;
  const { hasil } = aktif.catatan;
  if (state.blobSimpan) return { blob: state.blobSimpan, nama: namaBerkas(hasil.tipe === 'foto' ? 'jpg' : 'mp4') };
  const tombol = [el.btnUnduh, el.btnBagikan];
  for (const t of tombol) t.disabled = true;
  try {
    let blob: Blob;
    if (hasil.tipe === 'foto') {
      toast('Menyiapkan foto…');
      blob = await fotoBertanda(hasil.url);
    } else {
      blob = await videoBertanda(hasil.url, aktif.suara, (r) => {
        el.btnUnduh.textContent = `Menyiapkan… ${Math.round(r * 100)}%`;
      });
    }
    state.blobSimpan = blob;
    return { blob, nama: namaBerkas(hasil.tipe === 'foto' ? 'jpg' : 'mp4') };
  } catch (e) {
    console.error(e);
    // Cadangan: buka berkas hasil langsung (tanpa tanda tambahan).
    window.open(hasil.url, '_blank', 'noopener');
    toast('Hasil dibuka di tab baru — tekan lama lalu Simpan.', 5000);
    return null;
  } finally {
    for (const t of tombol) t.disabled = false;
    el.btnUnduh.textContent = '⬇️ Simpan';
  }
}

async function unduh() {
  const s = await siapkanSimpanan();
  if (!s) return;
  unduhBlob(s.blob, s.nama);
  toast('Tersimpan! 🎉');
}

async function bagikan() {
  const s = await siapkanSimpanan();
  if (!s) return;
  if (!bisaBagikan(s.blob, s.nama)) {
    unduhBlob(s.blob, s.nama);
    return toast('Perangkat ini tidak bisa berbagi langsung — hasil disimpan.');
  }
  try {
    await bagikanBlob(s.blob, s.nama);
  } catch (e) {
    if ((e as DOMException)?.name !== 'AbortError') toast('Gagal membagikan.');
  }
}

// ---------- Riwayat ----------
function tampilkanRiwayat() {
  const daftar = bacaRiwayat();
  el.riwayat.hidden = daftar.length === 0;
  el.daftarRiwayat.replaceChildren(
    ...daftar.map((c) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'item-riwayat';
      if (c.hasil?.tipe === 'foto') {
        const img = new Image();
        img.src = c.hasil.url;
        img.alt = c.label;
        img.loading = 'lazy';
        b.append(img);
      } else if (c.hasil?.tipe === 'video') {
        const v = document.createElement('video');
        v.src = `${c.hasil.url}#t=0.5`;
        v.muted = true;
        v.playsInline = true;
        v.preload = 'metadata';
        b.append(v);
      } else {
        const tunggu = document.createElement('span');
        tunggu.className = 'riwayat-tunggu';
        tunggu.textContent = c.gagal ? '❌' : '⏳';
        b.append(tunggu);
      }
      const label = document.createElement('span');
      label.className = 'riwayat-label';
      label.textContent = `${c.jenis === 'video' ? '🎬' : '📷'} ${c.label}`;
      b.append(label);
      b.onclick = () => bukaRiwayat(c);
      return b;
    }),
  );
}

async function bukaRiwayat(c: CatatanRiwayat) {
  if (c.gagal) return toast(c.gagal, 5000);
  if (c.hasil) {
    const suara = state.bahan && state.bahan.unggahan?.fileUrl === c.sebelum ? { berkas: state.bahan.berkas, mulai: c.mulai ?? 0 } : null;
    return tampilkanHasil(c, suara);
  }
  if (state.sibuk) return toast('Tunggu yang sedang dibuat selesai dulu ya.');
  state.sibuk = true;
  perbaruiTombol();
  try {
    await tungguHasil(c, c.jenis === 'foto' ? 20 : 150, null);
  } catch (e) {
    el.proses.hidden = true;
    toast(e instanceof GalatStudio ? e.message : 'Hasil tidak bisa diambil.', 5000);
  } finally {
    state.sibuk = false;
    perbaruiTombol();
  }
}

// ---------- Sambungan ----------
for (const b of el.segmenJenis) b.onclick = () => aturJenis(b.dataset.jenis as Jenis);
for (const b of el.segmenKelompok) b.onclick = () => aturKelompok(b.dataset.kelompok as 'ekspresi' | 'baju');
el.btnPilih.onclick = () => (state.jenis === 'foto' ? el.fileFoto : el.fileVideo).click();
el.btnKamera.onclick = () => (state.jenis === 'foto' ? el.fileFotoKamera : el.fileVideoKamera).click();
for (const input of [el.fileFoto, el.fileFotoKamera, el.fileVideo, el.fileVideoKamera]) {
  input.onchange = () => {
    void terimaBerkas(input.files?.[0]);
    input.value = '';
  };
}
el.btnGanti.onclick = () => {
  if (!state.sibuk) buangBahan();
};
el.setuju.onchange = perbaruiTombol;
el.btnBuat.onclick = () => void buat();
el.btnUnduh.onclick = () => void unduh();
el.btnBagikan.onclick = () => void bagikan();
el.btnLagi.onclick = () => {
  el.hasil.hidden = true;
  document.querySelector('#langkah-2')!.scrollIntoView({ behavior: 'smooth', block: 'start' });
};
$('#btn-info').onclick = () => el.dlgInfo.showModal();
el.dlgInfo.querySelector('[data-tutup]')!.addEventListener('click', () => el.dlgInfo.close());

// Seret-lepas berkas di komputer.
document.addEventListener('dragover', (e) => e.preventDefault());
document.addEventListener('drop', (e) => {
  e.preventDefault();
  const berkas = e.dataTransfer?.files?.[0];
  if (!berkas || state.sibuk) return;
  aturJenis(berkas.type.startsWith('video/') ? 'video' : 'foto');
  void terimaBerkas(berkas);
});

aturJenis('foto');
tampilkanRiwayat();
void muatInfo().then(() => {
  // Lanjutkan pekerjaan yang belum selesai (mis. halaman sempat ditutup).
  const tertunda = bacaRiwayat().find((c) => !c.hasil && !c.gagal && Date.now() - c.waktu < 3600 * 1000);
  if (tertunda && state.info?.siap) void bukaRiwayat(tertunda);
});

if (new URLSearchParams(location.search).has('debug')) {
  Object.assign(window, { __studio: { state, el } });
}
