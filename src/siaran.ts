// Mode Siaran: keluaran bersih untuk OBS / vMix / Resolume, dikendalikan dari keyboard atau
// dari jendela Remote (remote.html) lewat BroadcastChannel — hanya antar-jendela di browser
// yang sama pada komputer yang sama, tanpa server.

export type Latar = 'asli' | 'hijau' | 'biru' | 'hitam';

export const LATAR: Record<Latar, { nama: string; warna: [number, number, number] | null }> = {
  asli: { nama: 'Latar asli', warna: null },
  hijau: { nama: 'Layar hijau', warna: [0, 177 / 255, 64 / 255] },
  biru: { nama: 'Layar biru', warna: [0, 71 / 255, 187 / 255] },
  hitam: { nama: 'Hitam', warna: [0, 0, 0] },
};
export const URUTAN_LATAR: Latar[] = ['asli', 'hijau', 'biru', 'hitam'];

export type Perintah =
  | { aksi: 'ekspresi'; id: string }
  | { aksi: 'kekuatan'; nilai: number }
  | { aksi: 'baju'; jenis: 'asli' | 'warna' | 'motif' | 'kostum'; nilai?: string }
  | { aksi: 'rambut'; id: string }
  | { aksi: 'latar'; nilai: Latar }
  | { aksi: 'ai'; hidup: boolean }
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
}

export const NAMA_SALURAN = 'kamera-lebay-siaran';

export function bukaSaluran(): BroadcastChannel | null {
  try {
    return typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(NAMA_SALURAN);
  } catch {
    return null;
  }
}
