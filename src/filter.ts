// Filter warna seluruh gambar. `no` = nomor cabang di filterWarna (renderer.ts); -1 = tanpa filter.

export interface Filter {
  id: string;
  nama: string;
  emoji: string;
  no: number;
}

export const FILTER: Filter[] = [
  { id: 'asli', nama: 'Asli', emoji: '🚫', no: -1 },
  { id: 'cerah', nama: 'Cerah', emoji: '🌞', no: 0 },
  { id: 'hangat', nama: 'Hangat', emoji: '☕', no: 1 },
  { id: 'sejuk', nama: 'Sejuk', emoji: '❄️', no: 2 },
  { id: 'film', nama: 'Film Lama', emoji: '🎞️', no: 3 },
  { id: 'hitamputih', nama: 'Hitam Putih', emoji: '🐼', no: 4 },
  { id: 'sepia', nama: 'Sepia', emoji: '📜', no: 5 },
  { id: 'sinematik', nama: 'Sinematik', emoji: '🎬', no: 6 },
  { id: 'pastel', nama: 'Pastel', emoji: '🍬', no: 7 },
  { id: 'drama', nama: 'Drama', emoji: '🎭', no: 8 },
  { id: 'neon', nama: 'Neon', emoji: '💜', no: 9 },
  { id: 'tv', nama: 'TV Jadul', emoji: '📺', no: 10 },
  { id: 'popart', nama: 'Pop Art', emoji: '💥', no: 11 },
  { id: 'mimpi', nama: 'Mimpi', emoji: '💫', no: 12 },
];
