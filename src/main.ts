import './gaya.css';
import type { FaceLandmarker, FaceLandmarkerResult, ImageSegmenter, PoseLandmarker } from '@mediapipe/tasks-vision';
import { CapWaktu, muatPendeteksiPose, muatPemisahBaju, muatPendeteksiWajah } from './vision';
import { PelacakWajah, T, keDunia, sudutBingkai, type JejakWajah } from './wajah';
import { PRESET, PencampurPreset, doronganPreset, efekOtomatis, type Dorongan, type Rona } from './ekspresi';
import { FONT_JUDUL, gambarEfekWajah, type EfekId } from './efek';
import {
  KOSTUM,
  MOTIF,
  WARNA_BAJU,
  WARNA_RAMBUT,
  bingkaiDariPose,
  haluskanBadan,
  hex,
  terapkanBingkaiBadan,
  type BingkaiBadan,
} from './baju';
import { Pengolah, type DataRender, type DataRona } from './renderer';
import { Perekam, bagikanBlob, bisaBagikan, bisaMerekam, ekstensiDari, namaBerkas, unduhBlob } from './rekam';
import { DAFTAR_LATAR, LATAR, URUTAN_LATAR, bukaSaluran, type Keadaan, type Latar, type Perintah } from './siaran';
import { MuridAI, PETA_AI, UKURAN_AI, selaraskan, type Selaras } from './murid';
import {
  KUNCI_CANTIK,
  LABEL_CANTIK,
  LUCU,
  PRESET_CANTIK,
  RIASAN,
  adaCantik,
  doronganCantik,
  doronganLucu,
  gambarMaskerKulit,
  gambarRiasan,
  lodKulit,
  type NilaiCantik,
} from './cantik';
import { FILTER } from './filter';
import { AKSESORIS, bagianAksesoris, gambarAksesoris, hapusRambutBotak, perbaruiAksesoris, type BagianAksesoris } from './aksesoris';
import { GERAK, KEJUTAN, PanggungKejutan, SUASANA } from './kejutan';
import {
  LayarMeme,
  MEME,
  bagianMeme,
  doronganMeme,
  gabungCantik,
  gambarMemeAtas,
  gambarMemeBenda,
  gambarMemeLangsung,
  gambarMemeTempel,
  getarMeme,
  lensaMeme,
} from './meme';
import { arahCahaya, aturMaskerSegmen, aturSumber, cahayaWajah, catatCahaya, catatLayar, maskerSegmen, mulaiLapisan, segarkanMasker, tutupLapisan } from './nyata';
import {
  INFO_JENIS,
  bacaDaftarAlat,
  bisaTangkapLayar,
  jenisAlat,
  lepasHLS,
  namaPermukaan,
  periksaAlamat,
  putarAlamat,
  type AlatVideo,
  type JenisSumber,
} from './sumber';

const $ = <E extends HTMLElement = HTMLElement>(sel: string) => document.querySelector(sel) as E;

// ---------- Status ----------

type Kualitas = 'hemat' | 'normal' | 'tajam';
const KUALITAS: Record<Kualitas, { label: string; w: number; h: number; segTiap: number }> = {
  hemat: { label: 'Hemat', w: 640, h: 480, segTiap: 3 },
  normal: { label: 'Normal', w: 1280, h: 720, segTiap: 2 },
  tajam: { label: 'Tajam', w: 1920, h: 1080, segTiap: 1 },
};
const URUTAN_KUALITAS: Kualitas[] = ['hemat', 'normal', 'tajam'];

type JenisBaju = 'asli' | 'warna' | 'motif' | 'kostum';
type Putar = 0 | 90 | 180 | 270;
const S = {
  sumber: null as null | JenisSumber,
  hadap: 'user' as 'user' | 'environment',
  /** Kamera / capture card yang dipilih sendiri (deviceId); kosong = kamera bawaan. Diingat di perangkat. */
  kameraId: bacaSimpanan('kamera-id', ''),
  /** Gambar dicerminkan (kamera depan/webcam) & diputar (kamera dipasang tegak). Diingat per sumber. */
  cermin: false,
  putar: 0 as Putar,
  kualitas: bacaSimpanan('kualitas', 'normal') as Kualitas,
  kekuatan: 1,
  baju: { jenis: 'asli' as JenisBaju, warna: '#e2262f', motif: 0, kostum: '' },
  subBaju: 'warna' as 'warna' | 'motif' | 'kostum',
  rambut: { id: '', warna: '#ff5fb0', pelangi: false },
  mic: false,
  siaran: false,
  latar: 'asli' as Latar,
  /** AI Nyata: ekspresi realistis oleh AI kecil di perangkat (bukan tarik-dorong kartun). */
  aiNyata: false,
  /** Mode Cantik: preset terpilih ('kustom' bila penggeser diubah sendiri) & nilainya. Diingat di perangkat. */
  cantik: { preset: bacaSimpanan('cantik', 'mati'), nilai: bacaNilaiCantik() },
  /** Preset cantik terakhir yang menyala, untuk tombol B. */
  cantikTerakhir: bacaSimpanan('cantik-terakhir', 'natural'),
  riasan: bacaSimpanan('riasan', 'tanpa'),
  filter: bacaSimpanan('filter', 'asli'),
  kuatFilter: Math.min(1, Math.max(0.1, Number(bacaSimpanan('kuat-filter', '0.8')) || 0.8)),
  stiker: [] as string[],
  lucu: 'asli',
  /** Filter Meme (paket lensa lucu), satu yang aktif. */
  meme: 'tanpa',
  ucapan: bacaSimpanan('ucapan', ''),
  sub: { cantik: 'cantik', stiker: 'aksesoris', kejutan: 'kejutan' } as Record<string, string>,
};
if (!KUALITAS[S.kualitas]) S.kualitas = 'normal';
if (!RIASAN.some((r) => r.id === S.riasan)) S.riasan = 'tanpa';
if (!FILTER.some((f) => f.id === S.filter)) S.filter = 'asli';

function bacaNilaiCantik(): NilaiCantik {
  const dasar = { ...PRESET_CANTIK[0].nilai };
  try {
    const simpan = JSON.parse(bacaSimpanan('cantik-nilai', '{}')) as Partial<NilaiCantik>;
    for (const k of KUNCI_CANTIK) if (typeof simpan[k] === 'number') dasar[k] = Math.min(1, Math.max(0, simpan[k]!));
  } catch {
    /* rusak: pakai bawaan */
  }
  return dasar;
}

function bacaSimpanan(kunci: string, cadangan: string) {
  try {
    return localStorage.getItem(`kamera-lebay:${kunci}`) ?? cadangan;
  } catch {
    return cadangan;
  }
}
function tulisSimpanan(kunci: string, nilai: string) {
  try {
    localStorage.setItem(`kamera-lebay:${kunci}`, nilai);
  } catch {
    /* mode privat: abaikan */
  }
}

// ---------- Elemen ----------

const layar = $<HTMLCanvasElement>('#layar');
const ctx = layar.getContext('2d', { alpha: false })!;
const videoKamera = document.createElement('video');
const videoBerkas = document.createElement('video');
for (const v of [videoKamera, videoBerkas]) {
  v.playsInline = true;
  v.setAttribute('playsinline', '');
  v.autoplay = true;
  // iOS Safari berhenti memperbarui frame video yang tidak ada di halaman — tempel tapi tak terlihat.
  v.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:0;pointer-events:none;z-index:-1';
  document.body.appendChild(v);
}
videoKamera.muted = true;
let videoAktif: HTMLVideoElement | null = null;

const kanvasKecil = document.createElement('canvas');
const ctxKecil = kanvasKecil.getContext('2d', { willReadFrequently: true })!;
// Frame video "dibekukan" di sini: frame yang sama dipakai untuk deteksi DAN untuk digambar,
// supaya tarik-dorong wajah tidak meleset saat perangkat lambat (video sudah maju beberapa frame).
const kanvasBingkai = document.createElement('canvas');
const ctxBingkai = kanvasBingkai.getContext('2d', { alpha: false })!;
let bingkaiSiap = false;
const kanvasKostum = document.createElement('canvas');
const ctxKostum = kanvasKostum.getContext('2d')!;
// Masker Mode Cantik & riasan: setengah ukuran layar (tepinya memang dibuat lembut).
const SKALA_MASKER = 0.5;
const kanvasKulit = document.createElement('canvas');
const ctxKulit = kanvasKulit.getContext('2d')!;
const kanvasRiasan = document.createElement('canvas');
const ctxRiasan = kanvasRiasan.getContext('2d')!;
let kunciMasker = '';
let adaFotoLatar = false;
const panggung = new PanggungKejutan();

let pengolah: Pengolah | null = null;
let galatGrafis = '';
try {
  pengolah = new Pengolah();
} catch (e) {
  galatGrafis = String((e as Error).message) === 'WEBGL2_TIDAK_ADA'
    ? 'Browser ini belum mendukung WebGL2. Coba Chrome, Edge, atau Safari versi terbaru.'
    : 'Grafis browser gagal disiapkan. Coba muat ulang atau pakai browser lain.';
  console.error(e);
}

// ---------- AI ----------

let wajah: FaceLandmarker | null = null;
let pemisah: ImageSegmenter | null = null;
let pose: PoseLandmarker | null = null;
let idxBaju = 4;
let idxRambut = 1;
let idxLatar = 0;
const capWajah = new CapWaktu();
const capPemisah = new CapWaktu();
const capPose = new CapWaktu();
const pelacak = new PelacakWajah();
const campur = new PencampurPreset('normal');
let wajahTerlihat: JejakWajah[] = [];
let badan: BingkaiBadan | null = null;
let badanTerakhir = 0;
let rataLBaju = 0.45;
let rataLRambut = 0.3;
let bingkaiMotif: [number, number, number, number] | null = null;
let murid: MuridAI | null = null;
let janjiMurid: Promise<MuridAI> | null = null;
let aiSibuk = false;
let aiAdaHasil = false;

const tanpaWasm = typeof WebAssembly === 'undefined';
const janjiWajah = tanpaWasm
  ? Promise.reject(new Error('WEBASSEMBLY_DIBLOKIR'))
  : muatPendeteksiWajah((p) => {
  $('#sambutan-bilah').style.width = `${Math.round(p * 100)}%`;
  $('#memuat-bilah').style.width = `${Math.round(p * 100)}%`;
  $('#sambutan-status').textContent = `Menyiapkan AI wajah… ${Math.round(p * 100)}%`;
});
janjiWajah
  .then((fl) => {
    wajah = fl;
    $('#sambutan-status').textContent = 'AI siap ✓';
    $('#sambutan-bilah').style.width = '100%';
  })
  .catch((e) => {
    console.error(e);
    if (tanpaWasm) {
      $('#sambutan-status').textContent = 'AI tidak bisa berjalan di browser ini.';
      tampilkanGalat(
        'Browser ini memblokir WebAssembly (mesin AI) — biasanya karena "mode keamanan ketat" atau aturan kantor/sekolah. Coba browser lain (Chrome/Safari di HP) atau matikan mode keamanan ketat untuk situs ini.',
      );
    } else $('#sambutan-status').textContent = 'AI gagal dimuat — periksa koneksi lalu muat ulang.';
  });

async function pastikanPemisah() {
  if (pemisah) return;
  toast('Menyiapkan pemisah baju & rambut…', 60_000);
  try {
    pemisah = await muatPemisahBaju((p) => toast(`Menyiapkan pemisah baju & rambut… ${Math.round(p * 100)}%`, 60_000));
    const label = pemisah.getLabels().map((l) => l.toLowerCase());
    const cari = (kata: string, cadangan: number) => {
      const i = label.findIndex((l) => l.includes(kata));
      return i >= 0 ? i : cadangan;
    };
    idxBaju = cari('cloth', 4);
    idxRambut = cari('hair', 1);
    idxLatar = cari('background', 0);
    toast('Siap! Tampakkan badan sampai dada 👕');
  } catch (e) {
    console.error(e);
    toast('Gagal memuat pemisah baju. Periksa koneksi.');
  }
}

async function pastikanPose() {
  if (pose) return;
  try {
    pose = await muatPendeteksiPose();
  } catch (e) {
    console.error(e);
    toast('Gagal memuat pelacak badan untuk kostum.');
  }
}

// ---------- Sumber video ----------

/** Aliran kamera / capture card / kamera virtual / tangkap layar yang sedang dipakai. */
let aliran: MediaStream | null = null;
let alatAktif: AlatVideo & { hadap: string } = { id: '', nama: '', jenis: 'webcam', hadap: '' };
let daftarAlat: AlatVideo[] = [];
let alatBerlabel = false;
/** Alat yang terputus (kabel capture card lepas, HP webcam mati…) — disambung lagi otomatis begitu terpasang kembali. */
let alatPutus = '';
/** Kamera terakhir sebelum tangkap layar, untuk kembali saat tangkap layar dihentikan. */
let kameraSebelum: string | null = null;
let namaSumber = '';

function hentikanAliran() {
  const lama = aliran;
  aliran = null;
  lama?.getTracks().forEach((t) => {
    t.onended = null;
    t.stop();
  });
  videoKamera.srcObject = null;
}

/** Galat sumber: di layar sambutan bila aplikasi belum jalan, selain itu cukup pesan singkat (siaran tidak terganggu). */
function galatSumber(pesan: string) {
  if ($('#sambutan').hidden) toast(pesan, 6000);
  else tampilkanGalat(pesan);
}

async function bukaKamera(id: string) {
  const k = KUALITAS[S.kualitas];
  const pilihan: MediaTrackConstraints = id ? { deviceId: { exact: id } } : { facingMode: S.hadap };
  const minta = (v: MediaTrackConstraints) => navigator.mediaDevices.getUserMedia({ video: v, audio: false });
  try {
    return await minta({ ...pilihan, width: { ideal: k.w }, height: { ideal: k.h }, frameRate: { ideal: 30, max: 30 } });
  } catch (e) {
    const nama = (e as DOMException).name;
    if (nama === 'NotAllowedError' || nama === 'SecurityError' || (nama === 'NotFoundError' && !id)) throw e;
    // HP yang tak bisa membuka 2 kamera sekaligus, atau capture card yang menolak ukuran/fps yang diminta:
    // lepas aliran lama lalu coba lagi tanpa syarat ukuran.
    hentikanAliran();
    return await minta(pilihan);
  }
}

async function mulaiKamera(id = S.kameraId): Promise<boolean> {
  if (!navigator.mediaDevices?.getUserMedia) {
    galatSumber(
      window.isSecureContext
        ? 'Browser ini tidak mendukung kamera. Coba Chrome atau Safari terbaru — atau pakai video dari galeri.'
        : 'Kamera hanya bisa dipakai lewat alamat https://. Buka lewat tautan resmi.',
    );
    return false;
  }
  let baru: MediaStream;
  try {
    baru = await bukaKamera(id);
  } catch (e) {
    const nama = (e as DOMException).name;
    if (id && (nama === 'NotFoundError' || nama === 'OverconstrainedError')) {
      if (id === S.kameraId) {
        S.kameraId = '';
        tulisSimpanan('kamera-id', '');
      }
      toast('Kamera yang dipilih tidak ditemukan — memakai kamera bawaan.', 4000);
      return mulaiKamera('');
    }
    galatSumber(
      nama === 'NotAllowedError'
        ? 'Izin kamera ditolak. Ketuk ikon gembok/kamera di bilah alamat → izinkan Kamera, lalu coba lagi.'
        : nama === 'NotFoundError' || nama === 'OverconstrainedError'
          ? 'Kamera tidak ditemukan. Pakai video dari galeri saja.'
          : nama === 'NotReadableError'
            ? 'Kamera sedang dipakai aplikasi lain. Tutup aplikasi itu lalu coba lagi.'
            : 'Kamera gagal dibuka. Coba muat ulang halaman.',
    );
    return false;
  }
  const trek = baru.getVideoTracks()[0];
  const set = trek.getSettings();
  const dariNama = jenisAlat(trek.label);
  if (set.facingMode === 'user' || set.facingMode === 'environment') S.hadap = set.facingMode;
  alatAktif = {
    id: set.deviceId ?? '',
    nama: trek.label || 'Kamera',
    hadap: set.facingMode ?? '',
    jenis: dariNama !== 'webcam' ? dariNama : set.facingMode === 'environment' ? 'belakang' : set.facingMode === 'user' ? 'depan' : 'webcam',
  };
  alatPutus = '';
  kameraSebelum = alatAktif.id;
  namaSumber = alatAktif.nama;
  await pakaiAliran(baru, 'kamera');
  return true;
}

/** Kamera dipilih sendiri dari daftar (atau dari Remote): diingat untuk kunjungan berikutnya. */
async function pilihKamera(id: string) {
  S.kameraId = id;
  tulisSimpanan('kamera-id', id);
  const ok = await mulaiKamera(id);
  if (!ok) return;
  setelahSumberSiap();
  if (alatAktif.jenis === 'virtual' && /obs/i.test(alatAktif.nama))
    toast('Masukan dari OBS Virtual Camera. Jangan tangkap jendela Kamera Lebay di scene yang sama, supaya gambar tidak berulang.', 6000);
  else if (!S.siaran) toast(`${INFO_JENIS[alatAktif.jenis].ikon} ${alatAktif.nama}`);
}

/** Tombol 🔄 / C: HP berganti kamera depan ↔ belakang; komputer berganti ke alat video berikutnya. */
function kameraBerikutnya() {
  if (S.sumber !== 'kamera') {
    void mulaiKamera(kameraSebelum ?? S.kameraId).then((ok) => ok && setelahSumberSiap());
    return;
  }
  if (alatAktif.hadap === 'user' || alatAktif.hadap === 'environment') {
    S.hadap = S.hadap === 'user' ? 'environment' : 'user';
    S.kameraId = '';
    tulisSimpanan('kamera-id', '');
    void mulaiKamera('');
    return;
  }
  if (daftarAlat.length < 2) return;
  const i = daftarAlat.findIndex((a) => a.id === alatAktif.id);
  void pilihKamera(daftarAlat[(i + 1) % daftarAlat.length].id);
}

/** Tangkap layar / jendela / tab. Harus dipanggil langsung dari klik (syarat browser). */
async function mulaiLayar() {
  if (!bisaTangkapLayar()) {
    toast('Tangkap layar hanya ada di Chrome / Edge / Firefox di komputer.', 4000);
    return false;
  }
  const k = KUALITAS[S.kualitas];
  let baru: MediaStream;
  try {
    baru = await navigator.mediaDevices.getDisplayMedia({
      video: { width: { ideal: k.w }, height: { ideal: k.h }, frameRate: { ideal: 30, max: 30 } },
      audio: false,
      // Jangan tawarkan tab Kamera Lebay sendiri (gambar berulang tanpa ujung).
      selfBrowserSurface: 'exclude',
      surfaceSwitching: 'include',
      monitorTypeSurfaces: 'include',
    } as DisplayMediaStreamOptions);
  } catch (e) {
    toast((e as DOMException).name === 'NotAllowedError' ? 'Tangkap layar dibatalkan.' : 'Tangkap layar gagal dimulai.', 3500);
    return false;
  }
  const trek = baru.getVideoTracks()[0];
  trek.contentHint = 'motion';
  namaSumber = namaPermukaan(trek);
  await pakaiAliran(baru, 'layar');
  setelahSumberSiap();
  return true;
}

async function pakaiAliran(baru: MediaStream, jenis: 'kamera' | 'layar') {
  if (aliran !== baru) hentikanAliran();
  lepasHLS();
  videoBerkas.pause();
  aliran = baru;
  const trek = baru.getVideoTracks()[0];
  trek.onended = () => {
    if (aliran === baru) sumberTerputus(jenis);
  };
  videoKamera.srcObject = baru;
  await videoKamera.play().catch(() => undefined);
  videoAktif = videoKamera;
  videoLalu = null;
  S.sumber = jenis;
  sumberBerganti();
}

function sumberTerputus(jenis: 'kamera' | 'layar') {
  if (jenis === 'layar') {
    toast('Tangkap layar dihentikan.', 3500);
    hentikanAliran();
    videoAktif = null;
    S.sumber = null;
    if (kameraSebelum !== null) void mulaiKamera(kameraSebelum);
    else if (!S.siaran) bukaDialogSumber();
    else perbaruiDialogSumber();
    return;
  }
  // Kamera/capture card lepas: gambar terakhir tetap tampil, disambung lagi otomatis saat terpasang kembali.
  alatPutus = alatAktif.id || '?';
  toast(`🔌 ${alatAktif.nama} terputus. Colokkan lagi — akan tersambung sendiri.`, 6000);
  void segarkanDaftarAlat();
}

async function segarkanDaftarAlat(dariPerubahan = false) {
  let hasil: Awaited<ReturnType<typeof bacaDaftarAlat>>;
  try {
    hasil = await bacaDaftarAlat();
  } catch {
    return;
  }
  const lama = daftarAlat;
  daftarAlat = hasil.alat;
  alatBerlabel = hasil.berlabel;
  if (dariPerubahan && hasil.berlabel) {
    const datang = hasil.alat.filter((a) => !lama.some((b) => b.id === a.id));
    if (alatPutus && hasil.alat.some((a) => a.id === alatPutus)) {
      const id = alatPutus;
      alatPutus = '';
      toast('🔌 Kamera tersambung lagi.');
      void mulaiKamera(id);
    } else if (datang.length && lama.length)
      toast(`${INFO_JENIS[datang[0].jenis].ikon} Alat video baru: ${datang[0].nama} — pilih di 🎥 Sumber.`, 5000);
  }
  perbaruiTombolSumber();
  if (dlgSumber.open) perbaruiDialogSumber();
  laporKeadaan();
}
navigator.mediaDevices?.addEventListener?.('devicechange', () => void segarkanDaftarAlat(true));

let audioKonteks: AudioContext | null = null;
let tujuanSuaraBerkas: MediaStreamAudioDestinationNode | null = null;

function siapkanSuaraBerkas() {
  if (audioKonteks) {
    audioKonteks.resume().catch(() => undefined);
    return;
  }
  try {
    audioKonteks = new AudioContext();
    const sumber = audioKonteks.createMediaElementSource(videoBerkas);
    tujuanSuaraBerkas = audioKonteks.createMediaStreamDestination();
    sumber.connect(tujuanSuaraBerkas);
    sumber.connect(audioKonteks.destination);
  } catch (e) {
    console.warn('Suara video tidak bisa direkam:', e);
  }
}

async function putarElemen() {
  videoBerkas.muted = false;
  try {
    await videoBerkas.play();
  } catch {
    videoBerkas.muted = true;
    await videoBerkas.play().catch(() => undefined);
  }
}

let urlBerkas = '';
async function pakaiBerkas(berkas: File) {
  hentikanAliran();
  lepasHLS();
  if (urlBerkas) URL.revokeObjectURL(urlBerkas);
  urlBerkas = URL.createObjectURL(berkas);
  siapkanSuaraBerkas();
  videoBerkas.removeAttribute('crossorigin');
  videoBerkas.src = urlBerkas;
  videoBerkas.loop = true;
  await putarElemen();
  videoAktif = videoBerkas;
  videoLalu = null;
  S.sumber = 'berkas';
  namaSumber = `🎞️ ${berkas.name}`;
  sumberBerganti();
  toast('Ketuk video untuk jeda/putar ▶');
}

/** Alamat video langsung: MP4/WebM, atau siaran HLS (.m3u8) — misalnya dari server siaran sendiri. */
async function pakaiAlamat(alamat: string) {
  const salah = periksaAlamat(alamat);
  if (salah) {
    toast(salah, 6000);
    return false;
  }
  siapkanSuaraBerkas();
  try {
    await putarAlamat(videoBerkas, alamat, (pesan) => toast(pesan, 6000));
  } catch (e) {
    toast((e as Error).message, 6000);
    return false;
  }
  hentikanAliran();
  // Siaran langsung (HLS live) tidak punya ujung; video biasa diulang seperti file dari galeri.
  videoBerkas.loop = Number.isFinite(videoBerkas.duration);
  await putarElemen();
  videoAktif = videoBerkas;
  videoLalu = null;
  S.sumber = 'url';
  namaSumber = `🔗 ${new URL(alamat).hostname}${videoBerkas.loop ? '' : ' · siaran langsung'}`;
  tulisSimpanan('alamat-video', alamat);
  sumberBerganti();
  setelahSumberSiap();
  return true;
}

/** Setelah sumber apa pun berganti: cermin/putar milik sumber itu, tombol, Remote. */
function sumberBerganti() {
  muatTampilanSumber();
  pelacak.kosongkan();
  badan = null;
  bingkaiSiap = false;
  perbaruiTombolSumber();
  if (dlgSumber.open) perbaruiDialogSumber();
  void segarkanDaftarAlat();
}

function setelahSumberSiap() {
  if (dlgSumber.open) dlgSumber.close();
  $('#sambutan').hidden = true;
  void tungguAI();
}

const kunciTampilan = () => `tampilan:${S.sumber === 'kamera' ? `kamera:${alatAktif.id || S.hadap}` : S.sumber}`;

/** Cermin & putar diingat per sumber (tiap kamera/capture card punya pengaturan sendiri). */
function muatTampilanSumber() {
  let simpan: { cermin?: unknown; putar?: unknown } = {};
  try {
    simpan = JSON.parse(bacaSimpanan(kunciTampilan(), '{}'));
  } catch {
    /* rusak: pakai bawaan */
  }
  S.cermin = typeof simpan.cermin === 'boolean' ? simpan.cermin : S.sumber === 'kamera' && INFO_JENIS[alatAktif.jenis].cermin;
  S.putar = ([0, 90, 180, 270] as const).find((p) => p === simpan.putar) ?? 0;
}

function aturTampilanSumber(ubah: { cermin?: boolean; putar?: Putar }) {
  if (ubah.cermin !== undefined) S.cermin = ubah.cermin;
  if (ubah.putar !== undefined) S.putar = ubah.putar;
  tulisSimpanan(kunciTampilan(), JSON.stringify({ cermin: S.cermin, putar: S.putar }));
  pelacak.kosongkan();
  bingkaiSiap = false;
  perbaruiDialogSumber();
}

function perbaruiTombolSumber() {
  $('#btn-ganti-kamera').hidden = !(S.sumber === 'kamera' && daftarAlat.length >= 2);
}

// ---------- Kotak Sumber Video ----------

const dlgSumber = $<HTMLDialogElement>('#dlg-sumber');

function bukaDialogSumber() {
  perbaruiDialogSumber();
  if (!dlgSumber.open) dlgSumber.showModal();
  void segarkanDaftarAlat();
}

function teksSumberAktif() {
  if (!S.sumber) return 'belum ada — pilih di bawah.';
  const v = videoAktif;
  const ukuran = v?.videoWidth ? ` · ${v.videoWidth}×${v.videoHeight}` : '';
  if (S.sumber === 'kamera') {
    const fps = aliran?.getVideoTracks()[0]?.getSettings().frameRate;
    const putus = alatPutus ? ' · 🔌 terputus' : '';
    return `${INFO_JENIS[alatAktif.jenis].ikon} ${alatAktif.nama}${ukuran}${fps ? ` · ${Math.round(fps)} fps` : ''}${putus}`;
  }
  return `${namaSumber}${ukuran}`;
}

function perbaruiDialogSumber() {
  $('#sumber-aktif').textContent = `Sedang dipakai: ${teksSumberAktif()}`;
  const wadah = $('#daftar-alat');
  if (!daftarAlat.length) {
    const p = document.createElement('p');
    p.className = 'kecil';
    p.textContent = alatBerlabel ? 'Belum ada kamera yang terdeteksi.' : 'Izinkan kamera dulu supaya daftar kamera & alat capture terlihat.';
    wadah.replaceChildren(p);
  } else {
    wadah.replaceChildren(
      ...daftarAlat.map((a) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'alat';
        b.setAttribute('aria-pressed', String(S.sumber === 'kamera' && a.id === alatAktif.id));
        const ikon = document.createElement('span');
        ikon.className = 'ikon';
        ikon.textContent = INFO_JENIS[a.jenis].ikon;
        const nama = document.createElement('span');
        nama.className = 'nama';
        nama.textContent = a.nama;
        const jenis = document.createElement('span');
        jenis.className = 'jenis';
        jenis.textContent = a.id === alatPutus ? '🔌 terputus' : INFO_JENIS[a.jenis].nama;
        b.append(ikon, nama, jenis);
        b.onclick = () => void pilihKamera(a.id);
        return b;
      }),
    );
  }
  $('#btn-izin-alat').hidden = alatBerlabel || !navigator.mediaDevices?.getUserMedia;
  $<HTMLButtonElement>('#sumber-layar').disabled = !bisaTangkapLayar();
  $('#catatan-layar').textContent = bisaTangkapLayar()
    ? 'Ambil gambar dari jendela aplikasi lain, tab browser, atau seluruh layar — misalnya video, game, atau aplikasi kamera lain.'
    : 'Tangkap layar hanya ada di Chrome / Edge / Firefox di komputer.';
  $('#atur-gambar').hidden = !S.sumber;
  const cermin = $('#atur-cermin');
  cermin.setAttribute('aria-pressed', String(S.cermin));
  cermin.textContent = S.cermin ? '↔️ Cermin: nyala' : '↔️ Cermin: mati';
  $('#atur-putar').textContent = `🔃 Putar: ${S.putar}°`;
}

$('#btn-izin-alat').addEventListener('click', async () => {
  if (await mulaiKamera()) setelahSumberSiap();
});
$('#sumber-layar').addEventListener('click', () => void mulaiLayar());
$('#sumber-berkas').addEventListener('click', () => {
  dlgSumber.close();
  inputBerkas.click();
});
$<HTMLInputElement>('#sumber-url').value = bacaSimpanan('alamat-video', '');
$('#form-url').addEventListener('submit', (e) => {
  e.preventDefault();
  const alamat = $<HTMLInputElement>('#sumber-url').value.trim();
  if (alamat) void pakaiAlamat(alamat);
});
$('#atur-cermin').addEventListener('click', () => aturTampilanSumber({ cermin: !S.cermin }));
$('#atur-putar').addEventListener('click', () => aturTampilanSumber({ putar: ((S.putar + 90) % 360) as Putar }));
// Ukuran & fps baru terbaca setelah video jalan: perbarui baris "Sedang dipakai" selama kotak terbuka.
setInterval(() => {
  if (dlgSumber.open) $('#sumber-aktif').textContent = `Sedang dipakai: ${teksSumberAktif()}`;
}, 1000);

// ---------- Pengolahan per frame ----------

let frameBaru = true;
let generasiRVFC = 0;
function pasangPenandaFrame() {
  const v = videoAktif;
  const gen = ++generasiRVFC;
  if (!v || !('requestVideoFrameCallback' in v)) return;
  const tanda = () => {
    if (gen !== generasiRVFC || v !== videoAktif) return;
    frameBaru = true;
    v.requestVideoFrameCallback(tanda);
  };
  v.requestVideoFrameCallback(tanda);
}

let nomorFrame = 0;
let waktuLalu = 0;
let videoLalu: HTMLVideoElement | null = null;
let hitungDeteksi = 0;
let detikFps = 0;
let detikLambat = 0;
let sudahTurunOtomatis = false;
let tanpaWajahSejak = 0;
/** `?debug` di alamat: angka diagnosa untuk uji otomatis (window.__kameraLebay). */
const modeDebug = new URLSearchParams(location.search).has('debug');
/**
 * Hanya `?debug`: hasil deteksi yang disuntikkan uji otomatis (titik wajah ternormalisasi, ekspresi, masker
 * pemisah) — dipakai di browser yang tidak bisa menjalankan MediaPipe, dengan kamera palsu berisi gambar diam.
 */
interface Tiruan {
  titik: number[][][];
  ekspresi?: Record<string, number>[];
  masker?: { w: number; h: number; data: string };
}
const dbg = {
  fps: 0, wajah: 0, badan: false, pemisah: false, rataLBaju: 0, kanvas: '', bingkai: 0, deteksi: 0, aiMs: 0, aiPerangkat: '', aiJalan: 0,
  tiruan: null as Tiruan | null,
  cahaya: null as unknown,
};
if (modeDebug) (window as unknown as Record<string, unknown>).__kameraLebay = dbg;
let maskerTiruan: Tiruan['masker'] | null = null;

function deteksiTiruan(t: Tiruan): Pick<FaceLandmarkerResult, 'faceLandmarks' | 'faceBlendshapes'> {
  if (t.masker && t.masker !== maskerTiruan) {
    maskerTiruan = t.masker;
    const data = Uint8Array.from(atob(t.masker.data), (c) => c.charCodeAt(0));
    pengolah?.aturMasker(data, t.masker.w, t.masker.h);
    aturMaskerSegmen(data, t.masker.w, t.masker.h);
  }
  if (t.masker) segarkanMasker();
  return {
    faceLandmarks: t.titik.map((w) => w.map(([x, y, z]) => ({ x, y, z, visibility: 1 }))),
    faceBlendshapes: (t.ekspresi ?? []).map((e) => ({
      headIndex: 0,
      headName: '',
      categories: Object.entries(e).map(([categoryName, score], index) => ({ index, score, categoryName, displayName: '' })),
    })),
  };
}

function ukurKerja(v: HTMLVideoElement) {
  // Batasi sisi terpanjang supaya HP tidak kepanasan.
  const maks = S.kualitas === 'tajam' ? 1920 : S.kualitas === 'normal' ? 1280 : 720;
  const skala = Math.min(1, maks / Math.max(v.videoWidth, v.videoHeight));
  return { W: Math.round(v.videoWidth * skala), H: Math.round(v.videoHeight * skala) };
}

function jalankanPemisah() {
  if (!pemisah) return;
  const lebar = kanvasKecil.width;
  const tinggi = kanvasKecil.height;
  pemisah.segmentForVideo(kanvasKecil, capPemisah.berikut(), (hasil) => {
    const masker = hasil.confidenceMasks;
    if (!masker?.length) return;
    const mb = masker[idxBaju];
    const mr = masker[idxRambut];
    const ml = masker[idxLatar];
    if (!mb || !mr) return;
    const w = mb.width;
    const h = mb.height;
    const baju = mb.getAsFloat32Array();
    const rambut = mr.getAsFloat32Array();
    const latar = ml?.getAsFloat32Array();
    const data = new Uint8Array(w * h * 3);
    const px = ctxKecil.getImageData(0, 0, lebar, tinggi).data;
    let jmlB = 0;
    let totB = 0;
    let jmlR = 0;
    let totR = 0;
    for (let y = 0; y < h; y++) {
      const sy = Math.min(tinggi - 1, Math.floor((y * tinggi) / h));
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        data[i * 3] = baju[i] * 255;
        data[i * 3 + 1] = rambut[i] * 255;
        data[i * 3 + 2] = latar ? latar[i] * 255 : 0;
        if (baju[i] > 0.6 || rambut[i] > 0.6) {
          const sx = Math.min(lebar - 1, Math.floor((x * lebar) / w));
          const k = (sy * lebar + sx) * 4;
          const L = (0.299 * px[k] + 0.587 * px[k + 1] + 0.114 * px[k + 2]) / 255;
          if (baju[i] > 0.6) {
            jmlB++;
            totB += L;
          } else {
            jmlR++;
            totR += L;
          }
        }
      }
    }
    pengolah?.aturMasker(data, w, h);
    aturMaskerSegmen(data, w, h);
    if (jmlB > 30) rataLBaju += (totB / jmlB - rataLBaju) * 0.3;
    if (jmlR > 30) rataLRambut += (totR / jmlR - rataLRambut) * 0.3;
  });
}

function jalankanPose(W: number, H: number, cermin: boolean, waktu: number) {
  if (!pose) return;
  const hasil = pose.detectForVideo(kanvasKecil, capPose.berikut());
  const lm = hasil.landmarks?.[0];
  if (lm) {
    const b = bingkaiDariPose(lm, W, H, cermin);
    if (b) {
      badan = haluskanBadan(badan, b);
      badanTerakhir = waktu;
    }
  }
  hasil.close();
  if (waktu - badanTerakhir > 0.8) badan = null;
}

function gambarTandaAir(W: number, H: number) {
  const u = Math.max(13, Math.round(Math.min(W, H) * 0.032));
  ctx.save();
  ctx.font = `700 ${u}px ${FONT_JUDUL}`;
  const teks = 'Kamera Lebay · AI';
  const lebar = ctx.measureText(teks).width;
  const x = W - lebar - u * 1.6;
  const y = H - u * 2.1;
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.beginPath();
  // roundRect belum ada di browser lama — jangan sampai membuat gambar macet.
  if (ctx.roundRect) ctx.roundRect(x - u * 0.6, y - u * 0.15, lebar + u * 1.2, u * 1.45, u * 0.7);
  else ctx.rect(x - u * 0.6, y - u * 0.15, lebar + u * 1.2, u * 1.45);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.textBaseline = 'top';
  ctx.fillText(teks, x, y + u * 0.05);
  ctx.restore();
}

function langkah(sekarang: number) {
  requestAnimationFrame(langkah);
  gambarBingkai(sekarang);
}

/**
 * Satu bingkai keluaran. Dipanggil requestAnimationFrame jendela ini, dan juga oleh jendela Output: saat jendela ini
 * tertutup jendela lain/diperkecil, browser menghentikan requestAnimationFrame-nya, padahal Output tetap ditangkap OBS.
 */
let waktuGambar = -1;
let waktuBaruTersembunyi = 0;
function gambarBingkai(sekarang: number) {
  if (sekarang - waktuGambar < 10) return;
  waktuGambar = sekarang;
  const v = videoAktif;
  if (!v || !pengolah || v.readyState < 2 || !v.videoWidth) return;
  if (v !== videoLalu) {
    videoLalu = v;
    bingkaiSiap = false;
    frameBaru = true;
    pasangPenandaFrame();
  }
  if (pengolah.hilang) return;

  const waktu = sekarang / 1000;
  const dt = Math.min(0.1, waktuLalu ? waktu - waktuLalu : 1 / 30);
  waktuLalu = waktu;
  const { W: lebarV, H: tinggiV } = ukurKerja(v);
  const tegak = S.putar === 90 || S.putar === 270;
  const W = tegak ? tinggiV : lebarV;
  const H = tegak ? lebarV : tinggiV;
  if (layar.width !== W || layar.height !== H) {
    layar.width = W;
    layar.height = H;
  }
  pengolah.aturUkuran(W, H);
  if (kanvasBingkai.width !== W || kanvasBingkai.height !== H) {
    kanvasBingkai.width = W;
    kanvasBingkai.height = H;
    bingkaiSiap = false;
  }
  const cermin = S.cermin;
  const lensa = lensaMeme(S.meme);
  const adaRVFC = 'requestVideoFrameCallback' in v;
  // Halaman tersembunyi: penanda frame video ikut dihentikan browser → anggap ada frame baru ±30 kali per detik.
  let baru = (adaRVFC && !document.hidden ? frameBaru : true) || !bingkaiSiap;
  if (document.hidden && bingkaiSiap) {
    baru = sekarang - waktuBaruTersembunyi > 30;
    if (baru) waktuBaruTersembunyi = sekarang;
  }
  frameBaru = false;
  if (baru) {
    if (S.putar) {
      // Kamera dipasang tegak/terbalik: putar di sini, jadi deteksi, efek, dan output ikut tegak.
      ctxBingkai.save();
      ctxBingkai.translate(S.putar === 270 ? 0 : W, S.putar === 90 ? 0 : H);
      ctxBingkai.rotate((S.putar * Math.PI) / 180);
      ctxBingkai.drawImage(v, 0, 0, lebarV, tinggiV);
      ctxBingkai.restore();
    } else ctxBingkai.drawImage(v, 0, 0, W, H);
    bingkaiSiap = true;
  }

  // 1) Deteksi wajah (hanya saat ada frame video baru).
  if (baru && (wajah || dbg.tiruan)) {
    nomorFrame++;
    try {
      const r = dbg.tiruan ? deteksiTiruan(dbg.tiruan) : wajah!.detectForVideo(kanvasBingkai, capWajah.berikut());
      wajahTerlihat = pelacak.perbarui(r.faceLandmarks, r.faceBlendshapes?.map((k) => k.categories), W, H, cermin, waktu);
      hitungDeteksi++;
      dbg.deteksi++;
    } catch (e) {
      console.warn('Deteksi wajah gagal:', e);
    }

    // 2) Pemisah baju/rambut & pose (bergiliran supaya ringan).
    const perluPemisah =
      pemisah && (S.baju.jenis !== 'asli' || S.rambut.id || S.latar !== 'asli' || !!lensa?.rambut || !!lensa?.pemisah || S.stiker.includes('botak'));
    const perluPose = pose && S.baju.jenis === 'kostum';
    if (perluPemisah || perluPose) {
      const skala = 256 / Math.max(W, H);
      const lk = Math.max(16, Math.round(W * skala));
      const tk = Math.max(16, Math.round(H * skala));
      if (kanvasKecil.width !== lk || kanvasKecil.height !== tk) {
        kanvasKecil.width = lk;
        kanvasKecil.height = tk;
      }
      ctxKecil.drawImage(kanvasBingkai, 0, 0, lk, tk);
      try {
        if (perluPemisah && nomorFrame % KUALITAS[S.kualitas].segTiap === 0) jalankanPemisah();
        if (perluPose && nomorFrame % 2 === 1) jalankanPose(W, H, cermin, waktu);
      } catch (e) {
        console.warn('Pemisah/pose gagal:', e);
      }
    }
  }

  // FPS deteksi: turunkan kualitas otomatis sekali bila perangkat kewalahan.
  if (waktu - detikFps >= 1) {
    const fps = hitungDeteksi / (waktu - detikFps || 1);
    detikFps = waktu;
    hitungDeteksi = 0;
    // Hanya dihitung setelah AI wajah siap (selama dimuat belum ada deteksi sama sekali).
    detikLambat = fps < 11 && S.sumber === 'kamera' && wajah ? detikLambat + 1 : 0;
    dbg.fps = Math.round(fps * 10) / 10;
    if (detikLambat >= 4 && !sudahTurunOtomatis && S.kualitas !== 'hemat' && !modeDebug) {
      sudahTurunOtomatis = true;
      aturKualitas(URUTAN_KUALITAS[URUTAN_KUALITAS.indexOf(S.kualitas) - 1]);
      toast('Perangkat agak berat — kualitas diturunkan supaya lancar.');
    }
  }

  // 3) Ekspresi: kumpulkan dorongan piksel, efek, rona, getaran.
  const presetAktif = campur.langkah(dt);
  // Filter Meme bisa membawa ekspresinya sendiri (Prank Nangis) — selalu tarik-dorong, bukan lewat AI Nyata.
  const presetLensa = lensa?.ekspresi ? PRESET.find((p) => p.id === lensa.ekspresi) : undefined;
  const daftarPreset = presetLensa ? [...presetAktif, [presetLensa, 1] as (typeof presetAktif)[number]] : presetAktif;
  const aiHidup = S.aiNyata && !!murid;
  const nilaiCantik = gabungCantik(S.cantik.nilai, lensa);
  const cantikHidup = adaCantik(nilaiCantik);
  const perluKulit = !!lensa?.kulit || S.stiker.includes('botak');
  const stikerAktif = lensa?.aksesoris ? [...S.stiker, ...lensa.aksesoris] : S.stiker;
  const perluCahaya = stikerAktif.length > 0 || !!lensa;
  if (perluCahaya && baru && nomorFrame % 15 === 0) catatLayar(kanvasBingkai);
  const dorongan: Dorongan[] = [];
  const rona: DataRona[] = [];
  const efekPerWajah: Map<EfekId, number>[] = [];
  let getar = 0;
  for (const j of wajahTerlihat) {
    if (perluKulit && (!j.data.has('warnaKulit') || (baru && nomorFrame % 6 === 0))) catatKulit(j, W, cermin);
    if (perluCahaya && (!j.data.has('cahaya') || (baru && nomorFrame % 4 === 2))) catatCahaya(j, kanvasBingkai, W, cermin);
    const efek = new Map<EfekId, number>();
    let ronaTerkuat: { r: Rona; k: number } | null = null;
    for (const [p, bobot] of daftarPreset) {
      if (p.id === 'normal') continue;
      if (!(aiHidup && PETA_AI[p.id] && p !== presetLensa)) dorongan.push(...doronganPreset(p, bobot, j, S.kekuatan, waktu));
      const info = p.otomatis ? efekOtomatis(j) : { efek: p.efek, rona: p.rona, getar: p.getar ?? 0 };
      if (p !== presetLensa) for (const e of info.efek) efek.set(e, Math.max(efek.get(e) ?? 0, bobot));
      if (info.rona && (!ronaTerkuat || info.rona.kuat * bobot > ronaTerkuat.k)) ronaTerkuat = { r: info.rona, k: info.rona.kuat * bobot };
      getar = Math.max(getar, info.getar * bobot);
    }
    if (cantikHidup) dorongan.push(...doronganCantik(j, nilaiCantik, waktu));
    if (S.lucu !== 'asli') dorongan.push(...doronganLucu(j, S.lucu, 1, waktu));
    if (lensa) dorongan.push(...doronganMeme(j, lensa, waktu));
    efekPerWajah.push(efek);
    if (ronaTerkuat) {
      const f = j.bingkai;
      const c = keDunia(f, 0, 0.05);
      rona.push({
        x: c.x,
        y: c.y,
        rx: 0.56 * f.s,
        ry: 0.74 * f.s,
        sudut: sudutBingkai(f),
        warna: ronaTerkuat.r.warna,
        kuat: ronaTerkuat.k * Math.min(1.3, S.kekuatan),
        atasSaja: !!ronaTerkuat.r.atasSaja,
      });
    }
  }

  // 4) Motif ikut bergerak bersama badan (dijangkarkan ke dagu & ukuran wajah).
  const utama = wajahTerlihat[0];
  const targetMotif: [number, number, number, number] = utama
    ? [utama.titik[T.dagu].x, utama.titik[T.dagu].y, utama.bingkai.s, sudutBingkai(utama.bingkai)]
    : [W / 2, H / 2, Math.min(W, H) * 0.3, 0];
  bingkaiMotif = bingkaiMotif ? (bingkaiMotif.map((n, i) => n + (targetMotif[i] - n) * 0.25) as typeof bingkaiMotif) : targetMotif;

  // 5) Kostum lapisan dalam → tekstur (dipotong sesuai area baju di shader).
  const kostum = S.baju.jenis === 'kostum' ? KOSTUM.find((k) => k.id === S.baju.kostum) : undefined;
  const adaKostumDalam = !!(kostum?.dalam && badan);
  if (adaKostumDalam) {
    const kw = Math.round(W / 2);
    const kh = Math.round(H / 2);
    if (kanvasKostum.width !== kw || kanvasKostum.height !== kh) {
      kanvasKostum.width = kw;
      kanvasKostum.height = kh;
    }
    ctxKostum.setTransform(1, 0, 0, 1, 0, 0);
    ctxKostum.clearRect(0, 0, kw, kh);
    ctxKostum.scale(kw / W, kh / H);
    terapkanBingkaiBadan(ctxKostum, badan!);
    kostum!.dalam!(ctxKostum, waktu);
    pengolah.aturKostum(kanvasKostum);
  }

  // 6) AI Nyata (wajah utama): AI jalan bergiliran di latar; hasil terakhir ditempel mengikuti posisi wajah sekarang.
  let selarasAI: Selaras | null = null;
  if (aiHidup && utama) {
    const titikVideo = cermin ? utama.titik.map((t) => ({ x: W - t.x, y: t.y })) : utama.titik;
    const sel = selaraskan(titikVideo);
    const bobot = murid!.bobotDari(presetAktif.map(([p, b]) => [p.id, b]), S.kekuatan);
    const adaBobot = bobot.some((b) => b > 0.01);
    if (adaBobot && !aiSibuk) {
      aiSibuk = true;
      murid!
        .jalankan(kanvasBingkai, sel, bobot)
        .then((h) => {
          if (!pengolah) return;
          pengolah.aturAI(h.gerak, h.warna, UKURAN_AI);
          aiAdaHasil = true;
          dbg.aiJalan++;
        })
        .catch((e) => console.warn('AI Nyata gagal:', e))
        .finally(() => (aiSibuk = false));
    }
    if (adaBobot && aiAdaHasil) selarasAI = sel;
    if (!adaBobot) aiAdaHasil = false;
  }

  // 7) Masker kulit & riasan (koordinat layar) — digambar ulang hanya bila frame/pengaturan berubah.
  const n = nilaiCantik;
  const kulitHidup = cantikHidup && (n.halus > 0 || n.cerah > 0) && wajahTerlihat.length > 0;
  const riasan = lensa?.riasan ?? RIASAN.find((r) => r.id === S.riasan);
  const riasHidup = !!riasan && riasan.id !== 'tanpa' && wajahTerlihat.length > 0;
  const kunci = `${kulitHidup}|${riasHidup && riasan!.id}|${W}x${H}`;
  if ((kulitHidup || riasHidup) && (baru || kunci !== kunciMasker)) {
    const mw = Math.round(W * SKALA_MASKER);
    const mh = Math.round(H * SKALA_MASKER);
    for (const k of [kanvasKulit, kanvasRiasan]) {
      if (k.width !== mw || k.height !== mh) {
        k.width = mw;
        k.height = mh;
      }
    }
    if (kulitHidup) {
      gambarMaskerKulit(ctxKulit, wajahTerlihat, SKALA_MASKER);
      pengolah.aturKulit(kanvasKulit);
    }
    if (riasHidup) {
      gambarRiasan(ctxRiasan, wajahTerlihat, riasan!, SKALA_MASKER);
      pengolah.aturRiasan(kanvasRiasan);
    }
  }
  kunciMasker = kunci;

  const mau = S.baju.jenis;
  const infoLatar = LATAR[S.latar];
  const filter = FILTER.find((f) => f.id === S.filter);
  const sTerbesar = Math.max(0, ...wajahTerlihat.map((j) => j.bingkai.s));
  let latarV: DataRender['latarV'] = null;
  if (infoLatar.buram) latarV = { mode: 1, no: 0, lod: infoLatar.buram + Math.log2(Math.max(W, H) / 1280) };
  else if (infoLatar.buatan !== undefined) latarV = { mode: 2, no: infoLatar.buatan, lod: 0 };
  else if (infoLatar.foto && adaFotoLatar) latarV = { mode: 3, no: 0, lod: 0 };
  pengolah.gambar(kanvasBingkai, {
    cermin,
    waktu,
    dorongan,
    baju: {
      mode: mau === 'warna' ? 1 : mau === 'motif' ? 2 : 0,
      warna: hex(S.baju.warna),
      motif: S.baju.motif,
      rataL: rataLBaju,
      bingkai: bingkaiMotif,
    },
    rambut: lensa?.rambut
      ? { mode: 1, warna: hex(lensa.rambut), rataL: rataLRambut }
      : { mode: S.rambut.id ? (S.rambut.pelangi ? 2 : 1) : 0, warna: hex(S.rambut.warna), rataL: rataLRambut },
    rona,
    adaKostum: adaKostumDalam,
    klipKostum: 1,
    latar: infoLatar.warna ?? null,
    ai: selarasAI,
    cantik: kulitHidup ? { halus: n.halus, cerah: n.cerah, lod: lodKulit(sTerbesar) } : null,
    rias: riasHidup,
    riasRambut: riasHidup && !!lensa?.pemisah && !!maskerSegmen(),
    latarV,
    filter: filter && filter.no >= 0 ? { no: filter.no, kuat: S.kuatFilter } : null,
  });

  // 8) Susun hasil akhir di kanvas 2D: gambar olahan + kostum luar + meme + stiker + efek + kejutan + tanda air.
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const amp =
    Math.max(getar * 0.012 * Math.min(1.5, S.kekuatan), panggung.getar() * 0.02, getarMeme(wajahTerlihat, S.meme, waktu) * 0.02) * Math.min(W, H);
  if (amp > 0.5) {
    const dx = (Math.random() * 2 - 1) * amp;
    const dy = (Math.random() * 2 - 1) * amp;
    ctx.translate(W / 2 + dx, H / 2 + dy);
    ctx.scale(1.03, 1.03);
    ctx.translate(-W / 2, -H / 2);
  }
  // Zoom Dramatis memperbesar gambar & tempelan wajah; kejutan layar penuh tetap utuh di atasnya.
  const zoom = layarMeme.zoom(S.meme, wajahTerlihat, waktu, W, H);
  ctx.save();
  if (zoom) {
    ctx.translate(zoom.tx, zoom.ty);
    ctx.scale(zoom.k, zoom.k);
    ctx.translate(-zoom.x, -zoom.y);
  }
  ctx.drawImage(pengolah.kanvas, 0, 0, W, H);
  aturSumber(pengolah.kanvas, W, H, cermin);
  if (kostum?.luar && badan) {
    ctx.save();
    terapkanBingkaiBadan(ctx, badan);
    kostum.luar(ctx, waktu);
    ctx.restore();
  }
  // Tempelan per wajah: dari piksel video sendiri → menempel di kulit (diberi cahaya) → benda (cahaya + bayangan) →
  // benda bercahaya sendiri.
  const bm = lensa ? bagianMeme(S.meme) : null;
  const adaBagian = (b: BagianAksesoris) => stikerAktif.some((id) => bagianAksesoris(id) === b);
  const adaTempel = adaBagian('tempel') || !!bm?.tempel;
  const adaBenda = adaBagian('benda') || !!bm?.benda;
  const adaPijar = adaBagian('pijar');
  const botak = stikerAktif.includes('botak') || stikerAktif.includes('botakpirang');
  wajahTerlihat.forEach((j, i) => {
    if (stikerAktif.length) perbaruiAksesoris(j, dt);
    if (botak) hapusRambutBotak(ctx, j);
    if (bm?.langsung) gambarMemeLangsung(ctx, j, S.meme, waktu, dt);
    if (adaTempel) {
      const g = mulaiLapisan(ctx);
      if (bm?.tempel) gambarMemeTempel(g, j, S.meme);
      gambarAksesoris(g, j, stikerAktif, waktu, 'tempel');
      tutupLapisan(ctx, j, i, false);
    }
    if (adaBenda) {
      const g = mulaiLapisan(ctx);
      if (bm?.benda) gambarMemeBenda(g, j, S.meme, waktu, dt);
      gambarAksesoris(g, j, stikerAktif, waktu, 'benda');
      tutupLapisan(ctx, j, i, true);
    }
    if (adaPijar) gambarAksesoris(ctx, j, stikerAktif, waktu, 'pijar');
  });
  wajahTerlihat.forEach((j, i) => gambarEfekWajah(ctx, j, efekPerWajah[i], waktu, dt));
  if (lensa) wajahTerlihat.forEach((j) => gambarMemeAtas(ctx, j, S.meme, waktu, dt, W, H));
  ctx.restore();
  if (zoom) layarMeme.drama(ctx, W, H, waktu);
  panggung.gambar(ctx, W, H, wajahTerlihat, waktu, dt);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  layarMeme.scan(ctx, S.meme, W, H, waktu);
  gambarTandaAir(W, H);
  perbaruiPetunjuk(waktu);
  perbaruiLencanaRekam();
  if (modeDebug) {
    Object.assign(dbg, {
      wajah: wajahTerlihat.length,
      badan: !!badan,
      pemisah: !!pemisah,
      rataLBaju: Math.round(rataLBaju * 100) / 100,
      kanvas: `${W}x${H}`,
      bingkai: dbg.bingkai + 1,
      aiMs: murid ? Math.round(murid.ms) : 0,
      aiPerangkat: murid?.perangkat ?? '',
      cahaya: wajahTerlihat[0] ? { ...cahayaWajah(wajahTerlihat[0]), arah: arahCahaya(wajahTerlihat[0]), kulit: wajahTerlihat[0].data.get('warnaKulit') } : null,
    });
  }
}

function perbaruiPetunjuk(waktu: number) {
  const el = $('#petunjuk');
  let pesan = '';
  if (alatPutus && S.sumber === 'kamera') pesan = '🔌 Kamera terputus — colokkan lagi kabel / nyalakan lagi aplikasinya';
  else if (!wajah) pesan = 'Menyiapkan AI wajah…';
  else if (wajahTerlihat.length === 0 && campur.aktif !== 'normal') {
    if (!tanpaWajahSejak) tanpaWajahSejak = waktu;
    if (waktu - tanpaWajahSejak > 1.2) pesan = 'Arahkan wajah ke kamera 👀';
  } else tanpaWajahSejak = 0;
  if (!pesan && S.baju.jenis === 'kostum' && pose && !badan) pesan = 'Mundur sedikit — tampakkan bahu untuk kostum 🧍';
  if (el.textContent !== pesan) el.textContent = pesan;
  el.hidden = !pesan;
}

// ---------- Rekam & foto ----------

const perekam = new Perekam();
let suaraMic: MediaStream | null = null;
let hasilSekarang: { blob: Blob; nama: string; url: string } | null = null;

let rekamDariAwal = false;
async function mulaiRekam() {
  if (!bisaMerekam()) {
    toast('Browser ini belum bisa merekam video. Coba Chrome/Safari terbaru.');
    return;
  }
  const trek: MediaStreamTrack[] = [];
  if (S.sumber === 'berkas' || S.sumber === 'url') {
    siapkanSuaraBerkas();
    if (tujuanSuaraBerkas) trek.push(...tujuanSuaraBerkas.stream.getAudioTracks());
    // Video (file / alamat) direkam dari awal sampai habis; siaran langsung direkam mulai saat ini.
    rekamDariAwal = Number.isFinite(videoBerkas.duration);
    if (rekamDariAwal) {
      videoBerkas.loop = false;
      videoBerkas.currentTime = 0;
    }
    await videoBerkas.play().catch(() => undefined);
  } else if (S.mic) {
    try {
      suaraMic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      trek.push(...suaraMic.getAudioTracks());
    } catch {
      toast('Mikrofon tidak diizinkan — merekam tanpa suara.');
    }
  }
  try {
    perekam.mulai(layar, trek);
  } catch (e) {
    console.error(e);
    toast('Gagal mulai merekam.');
    return;
  }
  $('#btn-rekam').classList.add('aktif');
  $('#btn-rekam').setAttribute('aria-label', 'Berhenti merekam');
}

async function berhentiRekam() {
  if (!perekam.aktif) return;
  $('#btn-rekam').classList.remove('aktif');
  $('#btn-rekam').setAttribute('aria-label', 'Mulai rekam video');
  const blob = await perekam.berhenti();
  suaraMic?.getTracks().forEach((t) => t.stop());
  suaraMic = null;
  if ((S.sumber === 'berkas' || S.sumber === 'url') && rekamDariAwal) {
    videoBerkas.loop = true;
    videoBerkas.play().catch(() => undefined);
  }
  rekamDariAwal = false;
  if (blob.size < 1000) {
    toast('Rekaman terlalu pendek.');
    return;
  }
  tampilkanHasil(blob, namaBerkas(ekstensiDari(blob.type)));
}

videoBerkas.addEventListener('ended', () => {
  if (perekam.aktif) berhentiRekam();
});

function perbaruiLencanaRekam() {
  const el = $('#lencana-rekam');
  el.hidden = !perekam.aktif;
  if (!perekam.aktif) return;
  const d = Math.floor(perekam.durasi);
  el.querySelector('span')!.textContent = `${String(Math.floor(d / 60)).padStart(2, '0')}:${String(d % 60).padStart(2, '0')}`;
  // Batas 3 menit supaya memori HP aman.
  if (d >= 180) berhentiRekam();
}

function ambilFoto() {
  if (!videoAktif) return;
  layar.toBlob((blob) => blob && tampilkanHasil(blob, namaBerkas('jpg')), 'image/jpeg', 0.92);
  const kilat = document.createElement('div');
  kilat.style.cssText = 'position:fixed;inset:0;background:#fff;opacity:.85;z-index:30;pointer-events:none;transition:opacity .35s';
  document.body.appendChild(kilat);
  requestAnimationFrame(() => (kilat.style.opacity = '0'));
  setTimeout(() => kilat.remove(), 400);
}

function tampilkanHasil(blob: Blob, nama: string) {
  tutupHasil();
  const url = URL.createObjectURL(blob);
  hasilSekarang = { blob, nama, url };
  const wadah = $('#hasil-media');
  wadah.innerHTML = '';
  if (blob.type.startsWith('video')) {
    const v = document.createElement('video');
    v.src = url;
    v.controls = true;
    v.playsInline = true;
    v.loop = true;
    v.autoplay = true;
    wadah.appendChild(v);
  } else {
    const img = document.createElement('img');
    img.src = url;
    img.alt = 'Hasil foto';
    wadah.appendChild(img);
  }
  $('#hasil-bagikan').hidden = !bisaBagikan(blob, nama);
  $<HTMLDialogElement>('#dlg-hasil').showModal();
}

function tutupHasil() {
  if (hasilSekarang) URL.revokeObjectURL(hasilSekarang.url);
  hasilSekarang = null;
  $('#hasil-media').innerHTML = '';
}

$('#hasil-simpan').addEventListener('click', () => {
  if (!hasilSekarang) return;
  unduhBlob(hasilSekarang.blob, hasilSekarang.nama);
  toast('Tersimpan ✓ Cek folder Unduhan.');
});
$('#hasil-bagikan').addEventListener('click', async () => {
  if (!hasilSekarang) return;
  try {
    await bagikanBlob(hasilSekarang.blob, hasilSekarang.nama);
  } catch (e) {
    if ((e as DOMException).name !== 'AbortError') toast('Gagal membagikan — coba Simpan dulu.');
  }
});
$('#hasil-buang').addEventListener('click', () => $<HTMLDialogElement>('#dlg-hasil').close());
$('#dlg-hasil').addEventListener('close', tutupHasil);

// ---------- Antarmuka ----------

let pengatur: ReturnType<typeof setTimeout> | undefined;
function toast(pesan: string, lama = 2600) {
  const el = $('#toast');
  el.textContent = pesan;
  el.classList.add('tampil');
  clearTimeout(pengatur);
  pengatur = setTimeout(() => el.classList.remove('tampil'), lama);
}

function tampilkanGalat(pesan: string) {
  const el = $('#sambutan-galat');
  el.textContent = pesan;
  el.hidden = false;
  $('#sambutan').hidden = false;
}

interface ItemChip {
  id: string;
  nama: string;
  emoji?: string;
  warna?: string;
  pelangi?: boolean;
  /** Lencana kecil di pojok tombol (mis. "VIRAL"). */
  lencana?: string;
}

/**
 * Daftar pilihan bergulir. mode 'satu' = satu pilihan aktif; 'banyak' = pemanggil mengatur sendiri tanda aktifnya
 * (lewat `tandai`); 'tekan' = tombol sekali tekan tanpa tanda aktif (kejutan).
 */
function isiCarousel(
  wadah: HTMLElement,
  item: ItemChip[],
  aktif: string | readonly string[],
  pilih: (id: string, el: HTMLButtonElement) => void,
  mode: 'satu' | 'banyak' | 'tekan' = 'satu',
) {
  wadah.innerHTML = '';
  for (const it of item) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip';
    b.dataset.id = it.id;
    b.setAttribute('aria-pressed', String(mode !== 'tekan' && (typeof aktif === 'string' ? it.id === aktif : aktif.includes(it.id))));
    const ikon = document.createElement('span');
    if (it.warna) {
      ikon.className = 'bulat';
      ikon.style.background = it.pelangi ? 'conic-gradient(red, orange, yellow, lime, cyan, blue, magenta, red)' : it.warna;
    } else {
      ikon.className = 'em';
      ikon.textContent = it.emoji ?? '';
    }
    const nm = document.createElement('span');
    nm.className = 'nm';
    nm.textContent = it.nama;
    b.append(ikon, nm);
    if (it.lencana) {
      const l = document.createElement('span');
      l.className = 'lencana';
      l.textContent = it.lencana;
      b.append(l);
    }
    b.addEventListener('click', () => {
      if (mode === 'satu') tandai(wadah, [it.id]);
      pilih(it.id, b);
      if (mode === 'tekan') {
        b.classList.remove('ditekan');
        void b.offsetWidth;
        b.classList.add('ditekan');
      }
      laporKeadaan();
    });
    wadah.appendChild(b);
  }
}

function tandai(wadah: HTMLElement, aktif: readonly string[]) {
  wadah.querySelectorAll<HTMLButtonElement>('.chip').forEach((c) => c.setAttribute('aria-pressed', String(aktif.includes(c.dataset.id!))));
}

function tandaiSub(grup: string) {
  document
    .querySelectorAll<HTMLButtonElement>(`[data-grup-sub="${grup}"] [data-sub-id]`)
    .forEach((b) => b.setAttribute('aria-selected', String(b.dataset.subId === S.sub[grup])));
}

/** Samakan tanda aktif semua daftar dengan keadaan (setelah perintah dari keyboard/Remote) tanpa membangun ulang. */
function tandaiSemua() {
  tandai($('#daftar-ekspresi'), [campur.aktif]);
  tandai($('#daftar-cantik'), [S.sub.cantik === 'cantik' ? S.cantik.preset : S.riasan]);
  tandai($('#daftar-filter'), [S.filter]);
  tandai($('#daftar-stiker'), S.sub.stiker === 'lucu' ? [S.lucu] : S.stiker.length ? S.stiker : ['lepas']);
  if (S.sub.kejutan !== 'kejutan') tandai($('#daftar-kejutan'), [...(S.sub.kejutan === 'suasana' ? panggung.suasana : panggung.gerak)]);
  tandai($('#daftar-latar'), [S.latar]);
  tandai($('#daftar-meme'), [S.meme]);
  perbaruiCatatanMeme();
}

const keChip = (x: { id: string; nama: string; emoji: string }): ItemChip => ({ id: x.id, nama: x.nama, emoji: x.emoji });
const rgbCss = (w: readonly number[]) => `rgb(${w.map((c) => Math.round(c * 255)).join(',')})`;
const balik = (kumpulan: Set<string>, id: string) => (kumpulan.has(id) ? kumpulan.delete(id) : kumpulan.add(id));

// ---------- Cantik & riasan ----------

function bangunCantik() {
  tandaiSub('cantik');
  const cantik = S.sub.cantik === 'cantik';
  $('#geser-cantik').hidden = !cantik;
  if (cantik) {
    isiCarousel($('#daftar-cantik'), PRESET_CANTIK.map(keChip), S.cantik.preset, (id) => pilihCantik(id));
    bangunGeserCantik();
  } else isiCarousel($('#daftar-cantik'), RIASAN.map(keChip), S.riasan, (id) => pilihRiasan(id));
}

/** Perangkat yang hanya sanggup shader dasar diberi tahu sekali saat memilih efek yang butuh shader lengkap. */
let sudahPesanDasar = false;
function cekShaderLengkap(dipakai: boolean) {
  if (!dipakai || !pengolah || pengolah.lengkap || sudahPesanDasar) return;
  sudahPesanDasar = true;
  toast('Kartu grafis perangkat ini belum sanggup efek Cantik, Riasan, Filter, dan Latar. Efek lain tetap bisa dipakai.', 5000);
}

function pilihCantik(id: string) {
  const p = PRESET_CANTIK.find((x) => x.id === id);
  if (!p) return;
  cekShaderLengkap(id !== 'mati');
  S.cantik.preset = id;
  S.cantik.nilai = { ...p.nilai };
  if (id !== 'mati') {
    S.cantikTerakhir = id;
    tulisSimpanan('cantik-terakhir', id);
  }
  simpanCantik();
  if (S.sub.cantik === 'cantik') bangunGeserCantik();
}

function simpanCantik() {
  tulisSimpanan('cantik', S.cantik.preset);
  tulisSimpanan('cantik-nilai', JSON.stringify(S.cantik.nilai));
}

function bangunGeserCantik() {
  $('#geser-cantik').replaceChildren(
    ...KUNCI_CANTIK.map((k) => {
      const label = document.createElement('label');
      label.className = 'geser-mini';
      const nama = document.createElement('span');
      nama.textContent = LABEL_CANTIK[k];
      const input = document.createElement('input');
      Object.assign(input, { type: 'range', min: '0', max: '1', step: '0.05', value: String(S.cantik.nilai[k]) });
      input.addEventListener('input', () => {
        S.cantik.nilai[k] = Number(input.value);
        S.cantik.preset = 'kustom';
        tandai($('#daftar-cantik'), []);
        simpanCantik();
        laporKeadaan();
      });
      label.append(nama, input);
      return label;
    }),
  );
}

function pilihRiasan(id: string) {
  if (!RIASAN.some((r) => r.id === id)) return;
  cekShaderLengkap(id !== 'tanpa');
  S.riasan = id;
  tulisSimpanan('riasan', id);
}

// ---------- Filter ----------

function bangunFilter() {
  isiCarousel($('#daftar-filter'), FILTER.map(keChip), S.filter, (id) => pilihFilter(id));
}

function pilihFilter(id: string) {
  if (!FILTER.some((f) => f.id === id)) return;
  cekShaderLengkap(id !== 'asli');
  S.filter = id;
  tulisSimpanan('filter', id);
}

const geserFilter = $<HTMLInputElement>('#kuat-filter');
geserFilter.value = String(S.kuatFilter);
$('#nilai-kuat-filter').textContent = `${Math.round(S.kuatFilter * 100)}%`;
geserFilter.addEventListener('input', () => {
  S.kuatFilter = Number(geserFilter.value);
  $('#nilai-kuat-filter').textContent = `${Math.round(S.kuatFilter * 100)}%`;
  tulisSimpanan('kuat-filter', String(S.kuatFilter));
});

// ---------- Stiker & Wajah Lucu ----------

function bangunStiker() {
  tandaiSub('stiker');
  const wadah = $('#daftar-stiker');
  if (S.sub.stiker === 'aksesoris') {
    const lepas: ItemChip = { id: 'lepas', nama: 'Lepas Semua', emoji: '🚫' };
    const aktif = () => (S.stiker.length ? S.stiker : ['lepas']);
    isiCarousel(wadah, [lepas, ...AKSESORIS.map(keChip)], aktif(), (id) => {
      aturStiker(id);
      tandai(wadah, aktif());
    }, 'banyak');
    $('#catatan-stiker').textContent = 'Bisa digabung: satu per bagian (kepala, mata, wajah, telinga, leher). Ketuk lagi untuk melepas.';
  } else {
    isiCarousel(wadah, LUCU.map(keChip), S.lucu, (id) => (S.lucu = id));
    $('#catatan-stiker').textContent = 'Wajah Lucu bisa digabung dengan ekspresi, Cantik, dan stiker.';
  }
}

/** Pasang/lepas stiker; satu stiker per bagian (kepala/mata/wajah). */
function aturStiker(id: string) {
  if (id === 'lepas') {
    S.stiker = [];
    return;
  }
  if (S.stiker.includes(id)) {
    S.stiker = S.stiker.filter((x) => x !== id);
    return;
  }
  const grup = AKSESORIS.find((a) => a.id === id)?.grup;
  if (!grup) return;
  S.stiker = [...S.stiker.filter((x) => AKSESORIS.find((a) => a.id === x)?.grup !== grup), id];
  // Kepala botak menghapus rambut di sekitar kepala — butuh pemisah rambut.
  if (id === 'botak') void pastikanPemisah();
}

// ---------- Filter Meme ----------

const layarMeme = new LayarMeme();

function bangunMeme() {
  isiCarousel($('#daftar-meme'), MEME.map((l) => ({ ...keChip(l), lencana: l.lencana })), S.meme, (id) => pilihMeme(id));
  perbaruiCatatanMeme();
}

function perbaruiCatatanMeme() {
  $('#catatan-meme').textContent = MEME.find((l) => l.id === S.meme)?.petunjuk ?? '';
}

/** Nyalakan filter meme; memilih yang sedang menyala = ulang animasinya (kacamata jatuh lagi, scan dari atas). */
function pilihMeme(id: string) {
  const l = MEME.find((x) => x.id === id);
  if (!l) return;
  S.meme = id;
  layarMeme.ulang();
  if (l.riasan || l.cantik) cekShaderLengkap(true);
  if (l.rambut || l.pemisah) void pastikanPemisah();
  perbaruiCatatanMeme();
}

// Warna kulit wajah (kepala botak, kelopak mata boneka, lelehan): rata-rata beberapa titik dahi & pipi dari video asli.
const kanvasSampel = document.createElement('canvas');
kanvasSampel.width = 24;
kanvasSampel.height = 4;
const ctxSampel = kanvasSampel.getContext('2d', { willReadFrequently: true })!;

function catatKulit(j: JejakWajah, W: number, cermin: boolean) {
  const r = Math.max(2, j.bingkai.s * 0.022);
  // Kulit dahi (warna kulit kepala botak menyambung dahi); titik yang tertutup poni/uban (jauh lebih gelap/terang)
  // diabaikan.
  const TITIK = [151, 9, 108, 337, 104, 333];
  TITIK.forEach((i, n) => {
    const t = j.titik[i];
    ctxSampel.drawImage(kanvasBingkai, (cermin ? W - t.x : t.x) - r, t.y - r, 2 * r, 2 * r, n * 4, 0, 4, 4);
  });
  const d = ctxSampel.getImageData(0, 0, TITIK.length * 4, 4).data;
  const warna = TITIK.map((_, n) => {
    const c = [0, 0, 0];
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) for (let k = 0; k < 3; k++) c[k] += d[(y * TITIK.length * 4 + n * 4 + x) * 4 + k] / 16;
    return c;
  });
  const terang = warna.map((c) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]);
  const tengah = [...terang].sort((a, b) => a - b)[Math.floor(terang.length / 2)];
  const pakai = warna.filter((_, n) => terang[n] >= tengah * 0.8 && terang[n] <= tengah * 1.2);
  const baru = [0, 1, 2].map((k) => pakai.reduce((a, c) => a + c[k], 0) / pakai.length);
  const lama = j.data.get('warnaKulit') as number[] | undefined;
  j.data.set('warnaKulit', lama ? lama.map((c, k) => c + (baru[k] - c) * 0.3) : baru);
}

// ---------- Kejutan ----------

const TOMBOL_KEJUTAN = ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'];

function bangunKejutan() {
  tandaiSub('kejutan');
  const sub = S.sub.kejutan;
  const wadah = $('#daftar-kejutan');
  $('#baris-ucapan').hidden = sub !== 'kejutan';
  if (sub === 'kejutan') {
    const item = KEJUTAN.map((k, i) => ({ ...keChip(k), nama: i < TOMBOL_KEJUTAN.length ? `${k.nama} (${TOMBOL_KEJUTAN[i].toUpperCase()})` : k.nama }));
    isiCarousel(wadah, [...item, { id: 'hapus', nama: 'Hentikan (X)', emoji: '🧹' }], [], (id) => picuKejutan(id), 'tekan');
    $('#catatan-kejutan').textContent = 'Ketuk untuk memutar. Saat siaran pakai tombol Q–P. Isi Ucapan untuk ucapan terima kasih.';
  } else {
    const kumpulan = sub === 'suasana' ? panggung.suasana : panggung.gerak;
    isiCarousel(wadah, (sub === 'suasana' ? SUASANA : GERAK).map(keChip), [...kumpulan], (id) => {
      balik(kumpulan, id);
      tandai(wadah, [...kumpulan]);
    }, 'banyak');
    $('#catatan-kejutan').textContent =
      sub === 'suasana' ? 'Menyala terus sampai diketuk lagi. Bisa lebih dari satu.' : 'Gerakkan wajahmu: buka mulut, monyong, kedip sebelah mata, atau senyum lebar.';
  }
}

function picuKejutan(id: string, teks?: string) {
  if (id === 'hapus') return panggung.hapusSemua();
  if (KEJUTAN.some((k) => k.id === id)) panggung.picu(id, (teks ?? S.ucapan).trim() || undefined);
}

const isianUcapan = $<HTMLInputElement>('#teks-ucapan');
isianUcapan.value = S.ucapan;
isianUcapan.addEventListener('input', () => {
  S.ucapan = isianUcapan.value;
  tulisSimpanan('ucapan', S.ucapan);
});

// ---------- Latar ----------

function bangunLatar() {
  isiCarousel(
    $('#daftar-latar'),
    DAFTAR_LATAR.map((l) => {
      const i = LATAR[l];
      return { id: l, nama: i.nama, emoji: i.emoji, warna: i.warna && rgbCss(i.warna) };
    }),
    S.latar,
    (id) => {
      if (LATAR[id as Latar].foto && (!adaFotoLatar || S.latar === 'foto')) $('#file-latar').click();
      aturLatar(id as Latar);
    },
  );
}

const inputLatar = $<HTMLInputElement>('#file-latar');
inputLatar.addEventListener('change', async () => {
  const berkas = inputLatar.files?.[0];
  inputLatar.value = '';
  if (!berkas || !pengolah) return;
  const url = URL.createObjectURL(berkas);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    // Foto besar diperkecil supaya hemat memori kartu grafis.
    const skala = Math.min(1, 1920 / Math.max(img.naturalWidth, img.naturalHeight));
    const k = document.createElement('canvas');
    k.width = Math.max(1, Math.round(img.naturalWidth * skala));
    k.height = Math.max(1, Math.round(img.naturalHeight * skala));
    k.getContext('2d')!.drawImage(img, 0, 0, k.width, k.height);
    pengolah.aturLatarGambar(k, k.width, k.height);
    adaFotoLatar = true;
    aturLatar('foto');
    toast('Foto latar terpasang ✓');
  } catch {
    toast('Foto tidak bisa dibuka. Coba foto lain (JPG/PNG).');
  } finally {
    URL.revokeObjectURL(url);
  }
});

const PEMBANGUN_SUB: Record<string, () => void> = { cantik: bangunCantik, stiker: bangunStiker, kejutan: bangunKejutan };
document.querySelectorAll<HTMLElement>('[data-grup-sub]').forEach((g) =>
  g.querySelectorAll<HTMLButtonElement>('[data-sub-id]').forEach((b) =>
    b.addEventListener('click', () => {
      S.sub[g.dataset.grupSub!] = b.dataset.subId!;
      PEMBANGUN_SUB[g.dataset.grupSub!]();
    }),
  ),
);

function bangunEkspresi() {
  isiCarousel(
    $('#daftar-ekspresi'),
    PRESET.map((p) => ({ id: p.id, nama: p.nama, emoji: p.emoji })),
    campur.aktif,
    (id) => {
      campur.aktif = id;
      if (id === 'otomatis') toast('Coba senyum, cemberut, melotot, atau mangap 😆');
    },
  );
}

const ASLI: ItemChip = { id: 'asli', nama: 'Asli', emoji: '🚫' };

function bangunBaju() {
  const wadah = $('#daftar-baju');
  const sub = S.subBaju;
  document.querySelectorAll<HTMLButtonElement>('[data-sub]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.sub === sub)));
  const aktifSaatIni = (jenis: JenisBaju, id: string) => (S.baju.jenis === jenis ? id : S.baju.jenis === 'asli' ? 'asli' : '');
  if (sub === 'warna') {
    const kustom: ItemChip = { id: 'kustom', nama: 'Pilih Sendiri', emoji: '🎨' };
    const item: ItemChip[] = [ASLI, ...WARNA_BAJU.map((w) => ({ id: w.hex, nama: w.nama, warna: w.hex })), kustom];
    isiCarousel(wadah, item, aktifSaatIni('warna', S.baju.warna), (id) => {
      if (id === 'asli') return pilihBaju('asli');
      if (id === 'kustom') {
        const input = document.createElement('input');
        input.type = 'color';
        input.value = S.baju.warna;
        input.style.cssText = 'position:fixed;left:50%;bottom:120px;width:1px;height:1px;opacity:0';
        input.addEventListener('input', () => {
          S.baju.warna = input.value;
          pilihBaju('warna');
        });
        input.addEventListener('change', () => input.remove());
        document.body.appendChild(input);
        input.click();
        return;
      }
      S.baju.warna = id;
      pilihBaju('warna');
    });
  } else if (sub === 'motif') {
    const item: ItemChip[] = [ASLI, ...MOTIF.map((m) => ({ id: String(m.no), nama: m.nama, emoji: m.emoji }))];
    isiCarousel(wadah, item, aktifSaatIni('motif', String(S.baju.motif)), (id) => {
      if (id === 'asli') return pilihBaju('asli');
      S.baju.motif = Number(id);
      pilihBaju('motif');
    });
  } else {
    const item: ItemChip[] = [ASLI, ...KOSTUM.map((k) => ({ id: k.id, nama: k.nama, emoji: k.emoji }))];
    isiCarousel(wadah, item, aktifSaatIni('kostum', S.baju.kostum), (id) => {
      if (id === 'asli') return pilihBaju('asli');
      S.baju.kostum = id;
      pilihBaju('kostum');
    });
  }
}

function pilihBaju(jenis: JenisBaju) {
  S.baju.jenis = jenis;
  if (jenis === 'asli') return;
  const kostum = KOSTUM.find((k) => k.id === S.baju.kostum);
  if (jenis !== 'kostum' || kostum?.dalam) pastikanPemisah();
  if (jenis === 'kostum') pastikanPose();
}

function bangunRambut() {
  const item: ItemChip[] = [ASLI, ...WARNA_RAMBUT.map((w) => ({ id: w.id, nama: w.nama, warna: w.hex, pelangi: w.pelangi }))];
  isiCarousel($('#daftar-rambut'), item, S.rambut.id || 'asli', (id) => {
    if (id === 'asli') {
      S.rambut.id = '';
      return;
    }
    const w = WARNA_RAMBUT.find((x) => x.id === id)!;
    S.rambut = { id, warna: w.hex, pelangi: !!w.pelangi };
    pastikanPemisah();
  });
}

document.querySelectorAll<HTMLButtonElement>('.tab [data-tab]').forEach((tombol) =>
  tombol.addEventListener('click', () => {
    const tab = tombol.dataset.tab!;
    document.querySelectorAll('.tab [data-tab]').forEach((t) => t.setAttribute('aria-selected', String(t === tombol)));
    document.querySelectorAll<HTMLElement>('[data-isi]').forEach((el) => (el.hidden = el.dataset.isi !== tab));
    tombol.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }),
);

document.querySelectorAll<HTMLButtonElement>('[data-sub]').forEach((tombol) =>
  tombol.addEventListener('click', () => {
    S.subBaju = tombol.dataset.sub as typeof S.subBaju;
    bangunBaju();
  }),
);

// ---------- AI Nyata ----------

function perbaruiTombolAI() {
  const b = $<HTMLButtonElement>('#btn-ai-nyata');
  b.setAttribute('aria-pressed', String(S.aiNyata));
  b.querySelector('b')!.textContent = S.aiNyata ? 'Hidup' : 'Mati';
}

async function aturAINyata(hidup: boolean) {
  if (!hidup) {
    S.aiNyata = false;
    tulisSimpanan('ai-nyata', '0');
    perbaruiTombolAI();
    laporKeadaan();
    return;
  }
  if (!murid) {
    if (tanpaWasm) return toast('AI Nyata butuh WebAssembly, tapi browser ini memblokirnya.');
    const memuat = $('#memuat');
    memuat.hidden = false;
    janjiMurid ??= MuridAI.muat((p, pesan) => {
      $('#memuat-teks').textContent = `${pesan} ${Math.round(p * 100)}%`;
      $('#memuat-bilah').style.width = `${Math.round(p * 100)}%`;
    });
    try {
      murid = await janjiMurid;
    } catch (e) {
      console.error(e);
      janjiMurid = null;
      memuat.hidden = true;
      return toast('AI Nyata gagal dimuat. Periksa koneksi lalu coba lagi.', 4000);
    }
    memuat.hidden = true;
    toast(murid.perangkat === 'GPU' ? 'AI Nyata siap ✨ (kartu grafis)' : 'AI Nyata siap ✨ (mode CPU — agak lambat)', 3200);
  }
  S.aiNyata = true;
  tulisSimpanan('ai-nyata', '1');
  perbaruiTombolAI();
  laporKeadaan();
}

$('#btn-ai-nyata').addEventListener('click', () => void aturAINyata(!S.aiNyata));
perbaruiTombolAI();

const penggeser = $<HTMLInputElement>('#kekuatan');
penggeser.addEventListener('input', () => {
  S.kekuatan = Number(penggeser.value);
  $('#nilai-kekuatan').textContent = `${S.kekuatan.toFixed(1)}×`;
});

function aturKualitas(k: Kualitas) {
  S.kualitas = k;
  tulisSimpanan('kualitas', k);
  $('#btn-kualitas').textContent = KUALITAS[k].label;
  if (S.sumber === 'kamera') void mulaiKamera(alatAktif.id || S.kameraId);
  else if (S.sumber === 'layar') {
    const u = KUALITAS[k];
    aliran
      ?.getVideoTracks()[0]
      ?.applyConstraints({ width: { ideal: u.w }, height: { ideal: u.h }, frameRate: { ideal: 30, max: 30 } })
      .catch(() => undefined);
  }
}
$('#btn-kualitas').textContent = KUALITAS[S.kualitas].label;
$('#btn-kualitas').addEventListener('click', () => {
  const berikut = URUTAN_KUALITAS[(URUTAN_KUALITAS.indexOf(S.kualitas) + 1) % URUTAN_KUALITAS.length];
  aturKualitas(berikut);
  toast(`Kualitas: ${KUALITAS[berikut].label}`);
});

$('#btn-ganti-kamera').addEventListener('click', kameraBerikutnya);

const inputBerkas = $<HTMLInputElement>('#file-video');
inputBerkas.addEventListener('change', () => {
  const berkas = inputBerkas.files?.[0];
  inputBerkas.value = '';
  if (!berkas) return;
  $('#sambutan').hidden = true;
  tungguAI().then(() => pakaiBerkas(berkas));
});

$('#btn-sumber').addEventListener('click', bukaDialogSumber);

$('#panggung').addEventListener('click', (e) => {
  if ((S.sumber !== 'berkas' && S.sumber !== 'url') || e.target !== layar) return;
  if (videoBerkas.paused) videoBerkas.play().catch(() => undefined);
  else if (!perekam.aktif) videoBerkas.pause();
});

$('#btn-mic').addEventListener('click', () => {
  S.mic = !S.mic;
  const b = $('#btn-mic');
  b.setAttribute('aria-pressed', String(S.mic));
  b.textContent = S.mic ? '🎤' : '🔇';
  toast(S.mic ? 'Rekaman akan memakai suara mikrofon 🎤' : 'Rekaman tanpa suara mikrofon');
});

$('#btn-rekam').addEventListener('click', () => (perekam.aktif ? berhentiRekam() : mulaiRekam()));
$('#btn-foto').addEventListener('click', ambilFoto);

$('#btn-info').addEventListener('click', () => $<HTMLDialogElement>('#dlg-info').showModal());
document.querySelectorAll('[data-tutup]').forEach((b) =>
  b.addEventListener('click', () => (b.closest('dialog') as HTMLDialogElement).close()),
);

async function tungguAI() {
  if (wajah) return;
  const memuat = $('#memuat');
  memuat.hidden = false;
  $('#memuat-teks').textContent = 'Menyiapkan AI wajah (sekali saja)…';
  try {
    await janjiWajah;
  } catch {
    $('#memuat-teks').textContent = 'AI gagal dimuat. Periksa koneksi lalu muat ulang halaman.';
    return;
  }
  memuat.hidden = true;
}

$('#btn-mulai').addEventListener('click', async () => {
  const tombol = $<HTMLButtonElement>('#btn-mulai');
  tombol.disabled = true;
  $('#sambutan-galat').hidden = true;
  const ok = await mulaiKamera();
  tombol.disabled = false;
  if (!ok) return;
  $('#sambutan').hidden = true;
  await tungguAI();
});
$('#btn-mulai-berkas').addEventListener('click', bukaDialogSumber);

// ---------- Mode Siaran (OBS / vMix / Resolume) ----------

const saluran = bukaSaluran();

function aturLatar(l: Latar) {
  cekShaderLengkap(l !== 'asli' && !LATAR[l].warna);
  S.latar = l;
  if (l !== 'asli') pastikanPemisah();
  tandai($('#daftar-latar'), [l]);
  laporKeadaan();
}

function pilihEkspresi(id: string) {
  if (!PRESET.some((p) => p.id === id)) return;
  campur.aktif = id;
  bangunEkspresi();
  laporKeadaan();
}

async function masukSiaran() {
  if (!S.sumber) {
    const ok = await mulaiKamera();
    if (!ok) return;
    $('#sambutan').hidden = true;
    void tungguAI();
  }
  S.siaran = true;
  document.body.classList.add('siaran');
  $('#bantuan-siaran').hidden = false;
  setTimeout(() => ($('#bantuan-siaran').hidden = true), 6000);
  laporKeadaan();
}

function keluarSiaran() {
  S.siaran = false;
  document.body.classList.remove('siaran', 'kursor-sembunyi');
  $('#bantuan-siaran').hidden = true;
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
  laporKeadaan();
}

function layarPenuh() {
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
  else void document.documentElement.requestFullscreen?.().catch(() => undefined);
}

function laporKeadaan() {
  if (!saluran) return;
  const keadaan: Keadaan = {
    aksi: 'keadaan',
    ekspresi: campur.aktif,
    kekuatan: S.kekuatan,
    baju: { jenis: S.baju.jenis, warna: S.baju.warna, motif: S.baju.motif, kostum: S.baju.kostum },
    rambut: S.rambut.id,
    latar: S.latar,
    siaran: S.siaran,
    ai: S.aiNyata,
    cantik: S.cantik.preset,
    riasan: S.riasan,
    filter: S.filter,
    stiker: [...S.stiker],
    lucu: S.lucu,
    meme: S.meme,
    suasana: [...panggung.suasana],
    gerak: [...panggung.gerak],
    ucapan: S.ucapan,
    sumber: S.sumber ?? '',
    kamera: daftarAlat.map((a) => ({ id: a.id, nama: a.nama, ikon: INFO_JENIS[a.jenis].ikon })),
    kameraAktif: S.sumber === 'kamera' ? alatAktif.id : '',
  };
  saluran.postMessage(keadaan);
}

function terapkanPerintah(p: Perintah) {
  switch (p.aksi) {
    case 'ekspresi':
      return pilihEkspresi(p.id);
    case 'kekuatan':
      S.kekuatan = Math.min(2, Math.max(0.5, p.nilai));
      $<HTMLInputElement>('#kekuatan').value = String(S.kekuatan);
      $('#nilai-kekuatan').textContent = `${S.kekuatan.toFixed(1)}×`;
      break;
    case 'baju':
      if (p.jenis === 'warna' && p.nilai) S.baju.warna = p.nilai;
      if (p.jenis === 'motif' && p.nilai) S.baju.motif = Number(p.nilai);
      if (p.jenis === 'kostum' && p.nilai) S.baju.kostum = p.nilai;
      pilihBaju(p.jenis);
      bangunBaju();
      break;
    case 'rambut': {
      const w = WARNA_RAMBUT.find((x) => x.id === p.id);
      S.rambut = w ? { id: w.id, warna: w.hex, pelangi: !!w.pelangi } : { ...S.rambut, id: '' };
      if (w) pastikanPemisah();
      bangunRambut();
      break;
    }
    case 'latar':
      if (LATAR[p.nilai]) aturLatar(p.nilai);
      return;
    case 'ai':
      void aturAINyata(p.hidup);
      return;
    case 'cantik':
      pilihCantik(p.id);
      break;
    case 'riasan':
      pilihRiasan(p.id);
      break;
    case 'filter':
      pilihFilter(p.id);
      break;
    case 'stiker':
      aturStiker(p.id);
      break;
    case 'lucu':
      if (LUCU.some((l) => l.id === p.id)) S.lucu = p.id;
      break;
    case 'meme':
      pilihMeme(p.id);
      break;
    case 'kejutan':
      picuKejutan(p.id, p.teks);
      break;
    case 'suasana':
      if (SUASANA.some((x) => x.id === p.id)) balik(panggung.suasana, p.id);
      break;
    case 'gerak':
      if (GERAK.some((x) => x.id === p.id)) balik(panggung.gerak, p.id);
      break;
    case 'kamera':
      if (daftarAlat.some((a) => a.id === p.id)) void pilihKamera(p.id);
      break;
    case 'tanya':
      break;
  }
  tandaiSemua();
  laporKeadaan();
}

saluran?.addEventListener('message', (e: MessageEvent<Perintah | Keadaan>) => {
  if (e.data && e.data.aksi !== 'keadaan') terapkanPerintah(e.data);
});

// Pintasan keyboard: 0–9 ekspresi, ←/→ ganti ekspresi, Q–P kejutan, X hentikan kejutan, [ ] filter, B cantik,
// M filter meme berikutnya, A AI Nyata, G layar hijau, S siaran, F layar penuh, H bantuan.
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const target = e.target as HTMLElement;
  if (target.closest('input, textarea, select, dialog[open]')) return;
  if (tanganiTombol(e.key)) e.preventDefault();
});

/** Jalankan pintasan keyboard (juga diteruskan dari jendela Output). true bila tombol dipakai. */
function tanganiTombol(kunci: string): boolean {
  const k = kunci.toLowerCase();
  if (/^[0-9]$/.test(k)) {
    const p = PRESET[Number(k)];
    if (p) pilihEkspresi(p.id);
  } else if (k === 'arrowright' || k === 'arrowleft') {
    const i = PRESET.findIndex((p) => p.id === campur.aktif);
    const n = PRESET.length;
    pilihEkspresi(PRESET[(i + (k === 'arrowright' ? 1 : n - 1)) % n].id);
  } else if (k === 'g') {
    const l = URUTAN_LATAR[(URUTAN_LATAR.indexOf(S.latar) + 1) % URUTAN_LATAR.length];
    aturLatar(l);
    if (!S.siaran) toast(LATAR[l].nama);
  } else if (k === 's') {
    if (S.siaran) keluarSiaran();
    else void masukSiaran();
  } else if (k === 'f') layarPenuh();
  else if (k === 'h' && S.siaran) $('#bantuan-siaran').hidden = !$('#bantuan-siaran').hidden;
  else if (k === 'a') void aturAINyata(!S.aiNyata);
  else if (TOMBOL_KEJUTAN.includes(k)) {
    const item = KEJUTAN[TOMBOL_KEJUTAN.indexOf(k)];
    if (item) picuKejutan(item.id);
  } else if (k === 'x') panggung.hapusSemua();
  else if (k === 'c') kameraBerikutnya();
  else if (k === 'm') {
    const l = MEME[(MEME.findIndex((x) => x.id === S.meme) + 1) % MEME.length];
    pilihMeme(l.id);
    if (!S.siaran) toast(`Meme: ${l.nama}`);
  }
  else if (k === '[' || k === ']') {
    const i = FILTER.findIndex((f) => f.id === S.filter);
    const f = FILTER[(i + (k === ']' ? 1 : FILTER.length - 1)) % FILTER.length];
    pilihFilter(f.id);
    if (!S.siaran) toast(`Filter: ${f.nama}`);
  } else if (k === 'b') {
    pilihCantik(S.cantik.preset === 'mati' ? S.cantikTerakhir : 'mati');
    if (!S.siaran) toast(S.cantik.preset === 'mati' ? 'Cantik: mati' : `Cantik: ${PRESET_CANTIK.find((p) => p.id === S.cantik.preset)?.nama}`);
  } else if (k === 'escape' && S.siaran && !document.fullscreenElement) keluarSiaran();
  else return false;
  tandaiSemua();
  laporKeadaan();
  return true;
}

// ---------- Output Video: jendela bersih untuk TikTok LIVE Studio / OBS (Window Capture) ----------

let jendelaOutput: Window | null = null;
(window as unknown as Record<string, unknown>).__kameraLebayOutput = {
  gambar: () => gambarBingkai(performance.now()),
  kanvas: layar,
  tombol: (k: string) => tanganiTombol(k),
  siap: () => !!videoAktif,
};

async function bukaOutput() {
  $<HTMLDialogElement>('#dlg-output').close();
  if (!S.sumber) {
    const ok = await mulaiKamera();
    if (!ok) return;
    $('#sambutan').hidden = true;
    void tungguAI();
  }
  if (jendelaOutput && !jendelaOutput.closed) {
    jendelaOutput.focus();
    return;
  }
  jendelaOutput = window.open('output.html', 'kamera-lebay-output', 'popup,width=960,height=540');
  if (!jendelaOutput) toast('Jendela Output diblokir browser. Izinkan pop-up untuk situs ini, lalu coba lagi.', 5000);
  else toast('Jendela Output terbuka — tangkap dengan Window Capture di TikTok LIVE Studio / OBS.', 4500);
}

// Tombol Output menyala hijau selama jendela Output terbuka.
setInterval(() => $('#btn-output').classList.toggle('aktif', !!jendelaOutput && !jendelaOutput.closed), 1000);

$('#btn-output').addEventListener('click', () => $<HTMLDialogElement>('#dlg-output').showModal());
$('#out-jendela').addEventListener('click', () => void bukaOutput());
$('#out-siaran').addEventListener('click', () => {
  $<HTMLDialogElement>('#dlg-output').close();
  void masukSiaran();
});
$('#out-rekam').addEventListener('click', () => {
  $<HTMLDialogElement>('#dlg-output').close();
  if (!perekam.aktif) void mulaiRekam();
});

// Kursor disembunyikan saat diam supaya tidak ikut tertangkap OBS.
let waktuKursor = 0;
document.addEventListener('pointermove', () => {
  document.body.classList.remove('kursor-sembunyi');
  clearTimeout(waktuKursor);
  if (S.siaran) waktuKursor = window.setTimeout(() => document.body.classList.add('kursor-sembunyi'), 2000);
});

$('#siaran-keluar').addEventListener('click', keluarSiaran);
$('#siaran-penuh').addEventListener('click', layarPenuh);
$('#siaran-remote').addEventListener('click', () =>
  window.open('remote.html', 'kamera-lebay-remote', 'popup,width=460,height=820'),
);
document.querySelectorAll<HTMLButtonElement>('[data-latar]').forEach((b) =>
  b.addEventListener('click', () => aturLatar(b.dataset.latar as Latar)),
);
if (new URLSearchParams(location.search).has('siaran')) {
  $('#btn-mulai').textContent = '▶ Mulai Mode Siaran';
  $('#btn-mulai').addEventListener('click', () => void masukSiaran(), { once: true });
}

// ---------- Mulai ----------

if (galatGrafis) {
  tampilkanGalat(galatGrafis);
  $<HTMLButtonElement>('#btn-mulai').disabled = true;
  $<HTMLButtonElement>('#btn-mulai-berkas').disabled = true;
}
if (/Instagram|FBAN|FBAV|TikTok|Line\//i.test(navigator.userAgent)) {
  tampilkanGalat('Kamu membuka dari dalam aplikasi. Kalau kamera tidak muncul, ketuk ⋯ lalu "Buka di browser" (Chrome/Safari).');
}

bangunEkspresi();
bangunCantik();
bangunFilter();
bangunStiker();
bangunMeme();
bangunKejutan();
bangunLatar();
bangunBaju();
bangunRambut();
requestAnimationFrame(langkah);

document.addEventListener('visibilitychange', () => {
  if (document.hidden && perekam.aktif) berhentiRekam();
});

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => undefined));
}
