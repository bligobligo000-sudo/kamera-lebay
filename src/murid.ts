// AI Nyata: AI kecil buatan sendiri ("murid" yang belajar dari AI LivePortrait) untuk mengubah ekspresi wajah
// secara realistis, langsung di perangkat (WebGPU; cadangan CPU WebAssembly). Tidak ada gambar yang dikirim keluar.
//
// Cara kerja: wajah dipotong lurus 256x256 dengan rumus yang SAMA dengan data latih (kamera-lebay-uji/kaggle/
// data_guru.py), AI menebak geseran piksel + warna baru per ekspresi, lalu shader menempelkannya ke video.
import type * as Ort from 'onnxruntime-web';
import { T, type Titik } from './wajah';

export const UKURAN_AI = 256;

/** Potongan wajah baku: pusat c dan sumbu setengah sisi x (ke kanan potongan) & y (ke bawah), piksel video. */
export interface Selaras {
  c: Titik;
  x: Titik;
  y: Titik;
}

/** Sama persis dengan selaraskan() di data_guru.py (titik dalam piksel video TANPA cermin). */
export function selaraskan(t: Titik[]): Selaras {
  const mataKi = tengah(t[T.mataLuarKa], t[T.mataDalamKa]); // 33 & 133: mata di sisi kiri gambar
  const mataKa = tengah(t[T.mataDalamKi], t[T.mataLuarKi]); // 362 & 263
  const mulut = tengah(t[T.sudutMulutKa], t[T.sudutMulutKi]);
  const rata = tengah(mataKi, mataKa);
  const e2e = { x: mataKa.x - mataKi.x, y: mataKa.y - mataKi.y };
  const e2m = { x: mulut.x - rata.x, y: mulut.y - rata.y };
  let x = { x: e2e.x + e2m.y, y: e2e.y - e2m.x };
  const skala = Math.max(Math.hypot(e2e.x, e2e.y) * 1.9, Math.hypot(e2m.x, e2m.y) * 1.75) / (Math.hypot(x.x, x.y) || 1);
  x = { x: x.x * skala, y: x.y * skala };
  return { c: { x: rata.x + e2m.x * 0.3, y: rata.y + e2m.y * 0.3 }, x, y: { x: -x.y, y: x.x } };
}

const tengah = (a: Titik, b: Titik): Titik => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

/** Preset aplikasi → bobot kepala AI (nama kepala sesuai ai/murid.json). */
export const PETA_AI: Record<string, Record<string, number>> = {
  senyum: { senyum: 1 },
  ngakak: { ngakak: 1 },
  marah: { marah: 1 },
  membara: { marah: 1.35 },
  sedih: { sedih: 1 },
  menangis: { menangis: 1 },
  kaget: { kaget: 1 },
  malu: { malu: 1 },
  cinta: { senyum: 0.7, melotot: 0.35 },
  bingung: { ngambek: 0.5, melotot: 0.3 },
  berbinar: { melotot: 0.8, senyum: 0.5 },
  kedip: { kedip: 1 },
  ngambek: { ngambek: 1 },
};

export interface HasilAI {
  /** RGBA: aliran x, aliran y (satuan potongan -1..1), alfa, 0 — baris atas dulu. */
  gerak: Float32Array;
  /** RGBA: warna baru r, g, b, 1. */
  warna: Float32Array;
}

export class MuridAI {
  private sesi!: Ort.InferenceSession;
  private ort!: typeof Ort;
  readonly kanvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private masukan = new Float32Array(3 * UKURAN_AI * UKURAN_AI);
  kepala: string[] = [];
  perangkat = '';
  /** Waktu satu kali jalan (ms, dihaluskan). */
  ms = 0;

  private constructor() {
    this.kanvas = document.createElement('canvas');
    this.kanvas.width = this.kanvas.height = UKURAN_AI;
    this.ctx = this.kanvas.getContext('2d', { willReadFrequently: true, alpha: false })!;
  }

  static async muat(kemajuan?: (persen: number, pesan: string) => void): Promise<MuridAI> {
    const m = new MuridAI();
    const alamat = (j: string) => new URL(j, document.baseURI).href;
    kemajuan?.(0.02, 'Menyiapkan mesin AI…');
    m.ort = await import('onnxruntime-web/webgpu');
    m.ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;
    // ai/murid.json selalu diambil baru; berkas model bernomor (models/murid-N.onnx) boleh disimpan selamanya.
    const info: { berkas: string; kepala: string[] } = await (await fetch(alamat('ai/murid.json'), { cache: 'no-cache' })).json();
    m.kepala = info.kepala;
    const model = await unduhDenganKemajuan(alamat(info.berkas), (p) => kemajuan?.(0.05 + p * 0.85, 'Mengunduh AI wajah…'));
    kemajuan?.(0.92, 'Memanaskan AI…');
    const adaGpu = 'gpu' in navigator && !!(await (navigator as any).gpu?.requestAdapter?.().catch(() => null));
    const coba: string[][] = adaGpu ? [['webgpu'], ['wasm']] : [['wasm']];
    let galat: unknown;
    for (const ep of coba) {
      try {
        m.sesi = await m.ort.InferenceSession.create(model, { executionProviders: ep, graphOptimizationLevel: 'all' });
        m.perangkat = ep[0] === 'webgpu' ? 'GPU' : 'CPU';
        break;
      } catch (e) {
        galat = e;
      }
    }
    if (!m.sesi) throw galat;
    // Satu kali jalan kosong supaya shader GPU sudah terkompilasi sebelum dipakai.
    await m.jalankanMentah(new Float32Array(m.kepala.length));
    kemajuan?.(1, 'AI siap');
    return m;
  }

  /** Potong wajah dari sumber (piksel video) sesuai selaras, jalankan AI, kembalikan tekstur siap unggah. */
  async jalankan(sumber: CanvasImageSource, s: Selaras, bobot: Float32Array): Promise<HasilAI> {
    // piksel potongan (u,v) ← video: p = c - x - y + (2/256)(x·u + y·v). Kanvas butuh kebalikannya.
    const k = 2 / UKURAN_AI;
    const a = s.x.x * k, b = s.x.y * k, c = s.y.x * k, d = s.y.y * k;
    const det = a * d - b * c;
    const ox = s.c.x - s.x.x - s.y.x;
    const oy = s.c.y - s.x.y - s.y.y;
    const ia = d / det, ib = -b / det, ic = -c / det, id = a / det;
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#777';
    ctx.fillRect(0, 0, UKURAN_AI, UKURAN_AI);
    ctx.setTransform(ia, ib, ic, id, -(ia * ox + ic * oy), -(ib * ox + id * oy));
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(sumber, 0, 0);
    const px = ctx.getImageData(0, 0, UKURAN_AI, UKURAN_AI).data;
    const n = UKURAN_AI * UKURAN_AI;
    const m = this.masukan;
    for (let i = 0, j = 0; i < n; i++, j += 4) {
      m[i] = px[j] / 255;
      m[n + i] = px[j + 1] / 255;
      m[2 * n + i] = px[j + 2] / 255;
    }
    const keluar = await this.jalankanMentah(bobot);
    const gerak = new Float32Array(n * 4);
    const warna = new Float32Array(n * 4);
    for (let i = 0, j = 0; i < n; i++, j += 4) {
      gerak[j] = keluar[i];
      gerak[j + 1] = keluar[n + i];
      gerak[j + 2] = keluar[5 * n + i];
      warna[j] = keluar[2 * n + i];
      warna[j + 1] = keluar[3 * n + i];
      warna[j + 2] = keluar[4 * n + i];
      warna[j + 3] = 1;
    }
    return { gerak, warna };
  }

  private async jalankanMentah(bobot: Float32Array): Promise<Float32Array> {
    const t0 = performance.now();
    const { Tensor } = this.ort;
    const hasil = await this.sesi.run({
      gambar: new Tensor('float32', this.masukan, [1, 3, UKURAN_AI, UKURAN_AI]),
      bobot: new Tensor('float32', bobot, [1, this.kepala.length]),
    });
    const data = (await hasil.hasil.getData()) as Float32Array;
    const lama = performance.now() - t0;
    this.ms = this.ms ? this.ms * 0.85 + lama * 0.15 : lama;
    return data;
  }

  /** Bobot kepala dari campuran preset aktif ([preset id, bobot]) dan penggeser kekuatan. */
  bobotDari(aktif: [string, number][], kekuatan: number): Float32Array {
    const w = new Float32Array(this.kepala.length);
    for (const [id, b] of aktif) {
      const peta = PETA_AI[id];
      if (!peta) continue;
      for (const [nama, nilai] of Object.entries(peta)) {
        const i = this.kepala.indexOf(nama);
        if (i >= 0) w[i] += nilai * b * kekuatan;
      }
    }
    return w;
  }
}

async function unduhDenganKemajuan(url: string, kemajuan: (p: number) => void): Promise<Uint8Array> {
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`Gagal mengunduh ${url} (${res.status})`);
  const total = Number(res.headers.get('content-length')) || 0;
  const pembaca = res.body.getReader();
  const potongan: Uint8Array[] = [];
  let diterima = 0;
  for (;;) {
    const { done, value } = await pembaca.read();
    if (done) break;
    potongan.push(value);
    diterima += value.length;
    if (total) kemajuan(Math.min(1, diterima / total));
  }
  const hasil = new Uint8Array(diterima);
  let pos = 0;
  for (const p of potongan) {
    hasil.set(p, pos);
    pos += p.length;
  }
  return hasil;
}
