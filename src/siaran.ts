// Mode Siaran: keluaran bersih untuk OBS / vMix / Resolume, dikendalikan dari keyboard atau
// dari jendela Remote (remote.html) lewat BroadcastChannel — hanya antar-jendela di browser
// yang sama pada komputer yang sama, tanpa server.

export type Latar =
  | 'asli'
  | 'buram'
  | 'buramkuat'
  | 'studio'
  | 'senja'
  | 'pink'
  | 'kota'
  | 'galaksi'
  | 'panggung'
  | 'awan'
  | 'neon'
  | 'mewah'
  | 'foto'
  | 'hijau'
  | 'biru'
  | 'hitam';

export interface InfoLatar {
  nama: string;
  emoji: string;
  /** Warna polos untuk di-key di OBS (layar hijau/biru/hitam). */
  warna?: [number, number, number];
  /** Latar buram: tingkat mipmap (makin besar makin buram). */
  buram?: number;
  /** Nomor latar buatan di shader (latarBuatan). */
  buatan?: number;
  /** Foto pilihan pengguna. */
  foto?: true;
}

export const LATAR: Record<Latar, InfoLatar> = {
  asli: { nama: 'Asli', emoji: '🏠' },
  buram: { nama: 'Buram Lembut', emoji: '🌫️', buram: 3.2 },
  buramkuat: { nama: 'Buram Kuat', emoji: '🫧', buram: 4.6 },
  studio: { nama: 'Studio', emoji: '📸', buatan: 0 },
  senja: { nama: 'Senja Pantai', emoji: '🌅', buatan: 1 },
  pink: { nama: 'Kamar Pink', emoji: '🩷', buatan: 2 },
  kota: { nama: 'Kota Malam', emoji: '🌃', buatan: 3 },
  galaksi: { nama: 'Galaksi', emoji: '🌌', buatan: 4 },
  panggung: { nama: 'Panggung', emoji: '🎤', buatan: 5 },
  awan: { nama: 'Langit', emoji: '🌤️', buatan: 6 },
  neon: { nama: 'Neon Retro', emoji: '🕹️', buatan: 7 },
  mewah: { nama: 'Mewah', emoji: '🥂', buatan: 8 },
  foto: { nama: 'Foto Sendiri', emoji: '🖼️', foto: true },
  hijau: { nama: 'Layar Hijau', emoji: '🟩', warna: [0, 177 / 255, 64 / 255] },
  biru: { nama: 'Layar Biru', emoji: '🟦', warna: [0, 71 / 255, 187 / 255] },
  hitam: { nama: 'Hitam', emoji: '⬛', warna: [0, 0, 0] },
};
/** Semua latar, urutan tampil di panel & Remote. */
export const DAFTAR_LATAR = Object.keys(LATAR) as Latar[];
/** Tombol G: berganti di antara layar polos untuk di-key di OBS. */
export const URUTAN_LATAR: Latar[] = ['asli', 'hijau', 'biru', 'hitam'];

export type Perintah =
  | { aksi: 'ekspresi'; id: string }
  | { aksi: 'kekuatan'; nilai: number }
  | { aksi: 'baju'; jenis: 'asli' | 'warna' | 'motif' | 'kostum'; nilai?: string }
  | { aksi: 'rambut'; id: string }
  | { aksi: 'latar'; nilai: Latar }
  | { aksi: 'ai'; hidup: boolean }
  | { aksi: 'cantik'; id: string }
  | { aksi: 'riasan'; id: string }
  | { aksi: 'filter'; id: string }
  /** Pasang/lepas satu stiker; id 'lepas' = lepas semua. */
  | { aksi: 'stiker'; id: string }
  | { aksi: 'lucu'; id: string }
  | { aksi: 'meme'; id: string }
  /** Animasi sekali tampil; id 'hapus' = hentikan semua. */
  | { aksi: 'kejutan'; id: string; teks?: string }
  | { aksi: 'suasana'; id: string }
  | { aksi: 'gerak'; id: string }
  /** Pindah ke kamera / capture card / kamera virtual lain (deviceId dari daftar `kamera`). */
  | { aksi: 'kamera'; id: string }
  | { aksi: 'tanya' };

/** Laporan keadaan dari jendela siaran supaya tombol di Remote ikut menyala. */
export interface Keadaan {
  aksi: 'keadaan';
  ekspresi: string;
  kekuatan: number;
  baju: { jenis: string; warna: string; motif: number; kostum: string };
  rambut: string;
  latar: Latar;
  siaran: boolean;
  /** AI Nyata menyala (ekspresi realistis). */
  ai: boolean;
  cantik: string;
  riasan: string;
  filter: string;
  stiker: string[];
  lucu: string;
  meme: string;
  suasana: string[];
  gerak: string[];
  ucapan: string;
  /** Sumber video: 'kamera' | 'layar' | 'berkas' | 'url' | '' (belum ada). */
  sumber: string;
  kamera: { id: string; nama: string; ikon: string }[];
  kameraAktif: string;
}

export const NAMA_SALURAN = 'kamera-lebay-siaran';

export function bukaSaluran(): BroadcastChannel | null {
  try {
    return typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(NAMA_SALURAN);
  } catch {
    return null;
  }
}
