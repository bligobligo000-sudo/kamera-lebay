// Pemanggil server Studio AI (api/studio.mjs di Vercel).

export type Jenis = 'foto' | 'video';
export interface Pilihan {
  id: string;
  label: string;
  ikon: string;
}
export interface InfoStudio {
  siap: boolean;
  foto: { aktif: boolean; perOrang: number; sisa: number | null };
  video: { aktif: boolean; perOrang: number; sisa: number | null; maksDetik: number };
  ekspresi: Pilihan[];
  baju: Pilihan[];
}
export interface Hasil {
  url: string;
  tipe: Jenis;
}
export type Status =
  | { status: 'antre'; posisi: number | null; detikBerjalan: number }
  | { status: 'proses'; detikBerjalan: number }
  | { status: 'selesai'; hasil: Hasil }
  | { status: 'gagal'; pesan: string };

const ALAMAT_VERCEL = 'https://kamera-lebay.vercel.app/api/studio';

/** Di GitHub Pages server ada di Vercel; di Vercel & pratinjau lokal satu alamat. */
export const DASAR_API: string =
  import.meta.env.VITE_API_STUDIO ?? (location.hostname.endsWith('github.io') ? ALAMAT_VERCEL : '/api/studio');

export class GalatStudio extends Error {
  constructor(
    message: string,
    readonly status = 0,
  ) {
    super(message);
  }
}

async function panggil<T>(jalur: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${DASAR_API}/${jalur}`, init);
  } catch {
    throw new GalatStudio('Tidak tersambung ke server. Periksa internetmu lalu coba lagi.');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new GalatStudio(data?.pesan ?? `Server bermasalah (${res.status}).`, res.status);
  return data as T;
}

const kirimJson = (badan: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(badan),
});

export const ambilInfo = () => panggil<InfoStudio>('info');

export const ambilStatus = (id: string) => panggil<Status>(`status?id=${encodeURIComponent(id)}`);

export const mulaiKerja = (badan: { jenis: Jenis; berkas: string; tiket: string; ekspresi?: string; baju?: string; setuju: boolean }) =>
  panggil<{ id: string; perkiraanDetik: number }>('kirim', kirimJson(badan));

export interface Unggahan {
  fileUrl: string;
  /** Bukti dari server bahwa berkas ini diunggah lewat Studio (berlaku 1 hari). */
  tiket: string;
}

/** Minta alamat unggah lalu kirim berkas langsung ke penyimpanan AI (dengan kemajuan). */
export async function unggahBerkas(jenis: Jenis, blob: Blob, onKemajuan: (r: number) => void): Promise<Unggahan> {
  const { uploadUrl, fileUrl, tiket } = await panggil<{ uploadUrl: string; fileUrl: string; tiket: string }>(
    'unggah',
    kirimJson({ jenis, tipe: blob.type, ukuran: blob.size }),
  );
  await new Promise<void>((selesai, gagal) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', uploadUrl);
    xhr.setRequestHeader('Content-Type', blob.type);
    xhr.upload.onprogress = (e) => e.lengthComputable && onKemajuan(e.loaded / e.total);
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300 ? selesai() : gagal(new GalatStudio(`Unggah gagal (${xhr.status}). Coba lagi.`));
    xhr.onerror = () => gagal(new GalatStudio('Unggah terputus. Periksa internetmu lalu coba lagi.'));
    xhr.send(blob);
  });
  return { fileUrl, tiket };
}
