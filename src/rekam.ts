// Rekam video dari kanvas hasil (plus suara bila diizinkan), ambil foto, unduh & bagikan.

const KANDIDAT_FORMAT = [
  'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
  'video/mp4;codecs=avc1,opus',
  'video/mp4',
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm',
];

export function formatRekaman(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  return KANDIDAT_FORMAT.find((f) => MediaRecorder.isTypeSupported(f)) ?? '';
}

export const bisaMerekam = () => typeof MediaRecorder !== 'undefined' && 'captureStream' in HTMLCanvasElement.prototype;

export class Perekam {
  private perekam: MediaRecorder | null = null;
  private potongan: Blob[] = [];
  private selesai: ((b: Blob) => void) | null = null;
  private mulaiPada = 0;
  format = '';

  get aktif() {
    return this.perekam?.state === 'recording';
  }

  get durasi() {
    return this.aktif ? (performance.now() - this.mulaiPada) / 1000 : 0;
  }

  mulai(kanvas: HTMLCanvasElement, suara: MediaStreamTrack[]) {
    this.format = formatRekaman();
    const aliran = kanvas.captureStream(30);
    for (const t of suara) aliran.addTrack(t);
    const tinggi = Math.max(kanvas.width, kanvas.height);
    this.perekam = new MediaRecorder(aliran, {
      mimeType: this.format || undefined,
      videoBitsPerSecond: tinggi >= 1600 ? 10_000_000 : tinggi >= 1000 ? 6_000_000 : 3_500_000,
      audioBitsPerSecond: 128_000,
    });
    this.format = this.perekam.mimeType || this.format || 'video/webm';
    this.potongan = [];
    this.perekam.ondataavailable = (e) => e.data.size && this.potongan.push(e.data);
    this.perekam.onstop = () => {
      aliran.getVideoTracks().forEach((t) => t.stop());
      this.selesai?.(new Blob(this.potongan, { type: this.format.split(';')[0] }));
      this.selesai = null;
    };
    this.perekam.start(1000);
    this.mulaiPada = performance.now();
  }

  berhenti(): Promise<Blob> {
    return new Promise((ok) => {
      if (!this.perekam || this.perekam.state === 'inactive') return ok(new Blob());
      this.selesai = ok;
      this.perekam.stop();
    });
  }
}

export function namaBerkas(ekstensi: string) {
  const d = new Date();
  const dua = (n: number) => String(n).padStart(2, '0');
  return `kamera-lebay-${d.getFullYear()}${dua(d.getMonth() + 1)}${dua(d.getDate())}-${dua(d.getHours())}${dua(d.getMinutes())}${dua(d.getSeconds())}.${ekstensi}`;
}

export const ekstensiDari = (tipe: string) => (tipe.includes('mp4') ? 'mp4' : tipe.includes('webm') ? 'webm' : tipe.includes('png') ? 'png' : 'jpg');

export function unduhBlob(blob: Blob, nama: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nama;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function bisaBagikan(blob: Blob, nama: string) {
  try {
    return !!navigator.canShare?.({ files: [new File([blob], nama, { type: blob.type })] });
  } catch {
    return false;
  }
}

export async function bagikanBlob(blob: Blob, nama: string) {
  const berkas = new File([blob], nama, { type: blob.type });
  await navigator.share({ files: [berkas], title: 'Kamera Lebay', text: `Dibuat pakai Kamera Lebay 😜 ${location.origin}${location.pathname}` });
}
