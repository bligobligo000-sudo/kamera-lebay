// Sumber video masukan: kamera biasa, capture card HDMI, kamera virtual (OBS, NDI…), HP sebagai webcam,
// tangkap layar/jendela/tab, file video, dan alamat video (MP4/WebM/HLS) — semuanya diolah dengan efek yang sama.

export type JenisSumber = 'kamera' | 'layar' | 'berkas' | 'url';

export type JenisAlat = 'webcam' | 'capture' | 'virtual' | 'hp' | 'depan' | 'belakang';

export const INFO_JENIS: Record<JenisAlat, { ikon: string; nama: string; cermin: boolean }> = {
  webcam: { ikon: '📷', nama: 'Webcam', cermin: true },
  capture: { ikon: '🎬', nama: 'Capture card HDMI', cermin: false },
  virtual: { ikon: '🧩', nama: 'Kamera virtual', cermin: false },
  hp: { ikon: '📱', nama: 'HP sebagai kamera', cermin: true },
  depan: { ikon: '🤳', nama: 'Kamera depan', cermin: true },
  belakang: { ikon: '📸', nama: 'Kamera belakang', cermin: false },
};

export interface AlatVideo {
  id: string;
  nama: string;
  jenis: JenisAlat;
}

/** Tebak jenis alat dari namanya (nama alat baru terlihat setelah izin kamera diberikan). */
export function jenisAlat(nama: string): JenisAlat {
  const n = nama.toLowerCase();
  if (/obs|virtual|vcam|xsplit|manycam|snap camera|nvidia broadcast|\bndi\b|streamlabs|splitcam|tiktok|vmix|camtwist|mmhmm|e2esoft/.test(n))
    return 'virtual';
  if (/droidcam|iriun|camo\b|epoccam|ivcam|kinoni|continuity|iphone|ipad|android|galaxy|pixel|redmi|xiaomi|oppo|vivo|realme|desk view|phone link|tautan ponsel/.test(n))
    return 'hp';
  if (/cam ?link|elgato|capture|hdmi|avermedia|live gamer|magewell|blackmagic|decklink|ezcap|hd60|game ?cap|usb video|usb3|uvc camera|video grabber|ultrastudio|razer ripsaw|mirabox/.test(n))
    return 'capture';
  if (/front|depan|user facing|facing front/.test(n)) return 'depan';
  if (/back|rear|belakang|environment|facing back/.test(n)) return 'belakang';
  return 'webcam';
}

/** Daftar alat video yang terpasang. `berlabel` false = izin kamera belum diberikan (nama alat kosong). */
export async function bacaDaftarAlat(): Promise<{ alat: AlatVideo[]; berlabel: boolean }> {
  if (!navigator.mediaDevices?.enumerateDevices) return { alat: [], berlabel: false };
  const semua = await navigator.mediaDevices.enumerateDevices();
  const video = semua.filter((d) => d.kind === 'videoinput');
  const berlabel = video.some((d) => d.label);
  const alat = video
    .filter((d) => d.deviceId)
    .map((d, i) => ({ id: d.deviceId, nama: d.label || `Kamera ${i + 1}`, jenis: jenisAlat(d.label) }));
  return { alat, berlabel };
}

export const bisaTangkapLayar = () => typeof navigator.mediaDevices?.getDisplayMedia === 'function';

/** Pesan galat bila alamat pasti tidak bisa diputar; null bila boleh dicoba. */
export function periksaAlamat(teks: string): string | null {
  let url: URL;
  try {
    url = new URL(teks.trim());
  } catch {
    return 'Alamat tidak valid. Contoh: https://contoh.com/video.mp4';
  }
  if (/(^|\.)(youtube\.com|youtu\.be|tiktok\.com|instagram\.com|facebook\.com|fb\.watch|x\.com|twitter\.com|twitch\.tv|vidio\.com)$/i.test(url.hostname))
    return 'Tautan halaman YouTube/TikTok/Instagram tidak bisa diputar langsung. Buka videonya di tab lain, lalu pakai 🖥️ Tangkap Layar / Tab.';
  const lokal = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(url.hostname);
  if (url.protocol === 'http:' && !lokal && location.protocol === 'https:')
    return 'Alamat harus diawali https:// (browser memblokir video http:// di halaman aman).';
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return 'Alamat harus diawali https://';
  return null;
}

export const apakahHLS = (teks: string) => /\.m3u8($|[?#])/i.test(teks) || /\/hls\//i.test(teks);

type Hls = import('hls.js/light').default;
let hlsAktif: Hls | null = null;

/** Lepas pemutar HLS (bila ada) sebelum sumber lain dipakai. */
export function lepasHLS() {
  hlsAktif?.destroy();
  hlsAktif = null;
}

/**
 * Putar alamat video di elemen `video`. HLS (.m3u8) memakai pemutar bawaan Safari, atau hls.js (dimuat bila perlu).
 * Server video harus mengizinkan CORS — tanpa itu browser melarang efek digambar di atas videonya.
 */
export async function putarAlamat(video: HTMLVideoElement, alamat: string, galat: (pesan: string) => void) {
  lepasHLS();
  video.removeAttribute('src');
  video.crossOrigin = 'anonymous';
  if (apakahHLS(alamat) && !video.canPlayType('application/vnd.apple.mpegurl')) {
    const { default: Hls } = await import('hls.js/light');
    if (!Hls.isSupported()) throw new Error('Browser ini tidak bisa memutar siaran HLS.');
    const hls = new Hls({ lowLatencyMode: true, backBufferLength: 30 });
    hlsAktif = hls;
    hls.on(Hls.Events.ERROR, (_e, d) => {
      if (!d.fatal || hls !== hlsAktif) return;
      if (d.type === Hls.ErrorTypes.MEDIA_ERROR) {
        hls.recoverMediaError();
        return;
      }
      lepasHLS();
      galat(
        d.type === Hls.ErrorTypes.NETWORK_ERROR
          ? 'Siaran HLS tidak bisa diambil. Periksa alamatnya, dan pastikan servernya mengizinkan (CORS).'
          : 'Siaran HLS gagal diputar.',
      );
    });
    hls.loadSource(alamat);
    hls.attachMedia(video);
  } else {
    video.src = alamat;
  }
  await new Promise<void>((ok, gagal) => {
    const selesai = () => {
      video.removeEventListener('loadeddata', berhasil);
      video.removeEventListener('error', rusak);
      clearTimeout(jam);
    };
    const berhasil = () => {
      selesai();
      ok();
    };
    const rusak = () => {
      selesai();
      gagal(new Error('Video tidak bisa dibuka. Pastikan alamatnya video langsung (MP4/WebM/M3U8) dan servernya mengizinkan (CORS).'));
    };
    const jam = setTimeout(() => {
      selesai();
      gagal(new Error('Video tidak kunjung termuat. Periksa alamat dan koneksi internet.'));
    }, 20000);
    video.addEventListener('loadeddata', berhasil);
    video.addEventListener('error', rusak);
  });
}

/** Nama tampilan sumber layar dari jenis permukaannya. */
export function namaPermukaan(trek: MediaStreamTrack) {
  const p = (trek.getSettings() as MediaTrackSettings & { displaySurface?: string }).displaySurface;
  const awal = p === 'browser' ? '🗂️ Tab' : p === 'window' ? '🪟 Jendela' : p === 'monitor' ? '🖥️ Layar penuh' : '🖥️ Layar';
  return trek.label ? `${awal}: ${trek.label}` : awal;
}
