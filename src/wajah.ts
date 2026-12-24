// Geometri wajah: bingkai lokal (pusat, arah kanan/atas, ukuran), penghalus getar, dan pelacak multi-wajah.
import type { NormalizedLandmark } from '@mediapipe/tasks-vision';

export interface Titik {
  x: number;
  y: number;
}

/**
 * Bingkai lokal wajah dalam piksel layar.
 * - `kanan`: vektor satuan ke arah kanan layar (saat wajah tegak).
 * - `atas`: vektor satuan dari dagu ke dahi.
 * - `s`: ukuran wajah (≈ lebar wajah) — semua jarak efek dinyatakan dalam satuan ini.
 */
export interface BingkaiWajah {
  c: Titik;
  kanan: Titik;
  atas: Titik;
  s: number;
}

/** Indeks titik MediaPipe (478 titik). "Ka" = sisi kanan pemilik wajah, "Ki" = sisi kirinya. */
export const T = {
  sudutMulutKa: 61,
  sudutMulutKi: 291,
  bibirAtasDalam: 13,
  bibirBawahDalam: 14,
  bibirBawahLuar: 17,
  alisDalamKa: 107,
  alisTengahKa: 105,
  alisLuarKa: 70,
  alisDalamKi: 336,
  alisTengahKi: 334,
  alisLuarKi: 300,
  kelopakAtasKa: 159,
  kelopakBawahKa: 145,
  mataLuarKa: 33,
  mataDalamKa: 133,
  kelopakAtasKi: 386,
  kelopakBawahKi: 374,
  mataLuarKi: 263,
  mataDalamKi: 362,
  irisKa: 468,
  irisKi: 473,
  pipiKa: 205,
  pipiKi: 425,
  tulangPipiKa: 50,
  tulangPipiKi: 280,
  cupingKa: 129,
  cupingKi: 358,
  dagu: 152,
  dahi: 10,
  tepiKa: 234,
  tepiKi: 454,
  ujungHidung: 1,
} as const;

export function hitungBingkai(p: Titik[]): BingkaiWajah {
  const a = p[T.tepiKa];
  const b = p[T.tepiKi];
  let kx = b.x - a.x;
  let ky = b.y - a.y;
  const lebar = Math.hypot(kx, ky) || 1;
  kx /= lebar;
  ky /= lebar;
  // Saat tampilan dicerminkan, urutan tepi wajah terbalik — paksa "kanan" tetap ke kanan layar.
  if (kx < 0) {
    kx = -kx;
    ky = -ky;
  }
  // Tegak lurus "kanan", diputar ke atas layar (sumbu y layar mengarah ke bawah).
  const ax = ky;
  const ay = -kx;
  const tinggi = Math.hypot(p[T.dahi].x - p[T.dagu].x, p[T.dahi].y - p[T.dagu].y);
  // Lebar mengecil saat kepala menoleh; tinggi wajah lebih stabil.
  const s = Math.max(lebar, tinggi * 0.8, 1);
  return { c: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, kanan: { x: kx, y: ky }, atas: { x: ax, y: ay }, s };
}

/** Lokal (a ke kanan, b ke atas, satuan ukuran wajah) → piksel layar. */
export function keDunia(f: BingkaiWajah, a: number, b: number): Titik {
  return {
    x: f.c.x + (f.kanan.x * a + f.atas.x * b) * f.s,
    y: f.c.y + (f.kanan.y * a + f.atas.y * b) * f.s,
  };
}

export function keLokal(f: BingkaiWajah, p: Titik): { a: number; b: number } {
  const dx = p.x - f.c.x;
  const dy = p.y - f.c.y;
  return { a: (dx * f.kanan.x + dy * f.kanan.y) / f.s, b: (dx * f.atas.x + dy * f.atas.y) / f.s };
}

export function rataTitik(p: Titik[], idx: readonly number[]): Titik {
  let x = 0;
  let y = 0;
  for (const i of idx) {
    x += p[i].x;
    y += p[i].y;
  }
  return { x: x / idx.length, y: y / idx.length };
}

export const sudutBingkai = (f: BingkaiWajah) => Math.atan2(f.kanan.y, f.kanan.x);

/**
 * Penghalus "One Euro": diam = sangat halus (tanpa getar), bergerak cepat = sedikit tertinggal.
 * Kecepatan dinormalkan dengan ukuran wajah supaya perilakunya sama untuk wajah dekat/jauh.
 */
class PenghalusTitik {
  private x: Float32Array | null = null;
  private dx: Float32Array | null = null;

  constructor(
    private readonly potongMin = 2.2,
    private readonly beta = 1.2,
    private readonly potongTurunan = 1.0,
  ) {}

  private static alfa(potong: number, dt: number) {
    const tau = 1 / (2 * Math.PI * potong);
    return 1 / (1 + tau / dt);
  }

  saring(masuk: Float32Array, dt: number, skala: number): Float32Array {
    if (!this.x || this.x.length !== masuk.length || dt <= 0 || dt > 0.5) {
      this.x = masuk.slice();
      this.dx = new Float32Array(masuk.length);
      return this.x;
    }
    const x = this.x;
    const dx = this.dx!;
    const aD = PenghalusTitik.alfa(this.potongTurunan, dt);
    for (let i = 0; i < masuk.length; i += 2) {
      const vx = (masuk[i] - x[i]) / dt;
      const vy = (masuk[i + 1] - x[i + 1]) / dt;
      dx[i] += aD * (vx - dx[i]);
      dx[i + 1] += aD * (vy - dx[i + 1]);
      const laju = Math.hypot(dx[i], dx[i + 1]) / skala;
      const a = PenghalusTitik.alfa(this.potongMin + this.beta * laju, dt);
      x[i] += a * (masuk[i] - x[i]);
      x[i + 1] += a * (masuk[i + 1] - x[i + 1]);
    }
    return x;
  }
}

export interface JejakWajah {
  id: number;
  titik: Titik[];
  bingkai: BingkaiWajah;
  /** Nilai ekspresi (52 blendshape) yang sudah dihaluskan. */
  ekspresi: Record<string, number>;
  terakhirTerlihat: number;
  /** Tempat modul lain menyimpan status per wajah (partikel efek, dll.). */
  data: Map<string, unknown>;
  penghalus: PenghalusTitik;
}

/** Mencocokkan wajah antar-frame supaya penghalus & efek tidak tertukar saat ada 2 wajah. */
export class PelacakWajah {
  jejak: JejakWajah[] = [];
  private idBerikut = 1;
  private waktuLalu = 0;

  perbarui(
    semuaTitik: NormalizedLandmark[][],
    semuaEkspresi: { categoryName: string; score: number }[][] | undefined,
    lebar: number,
    tinggi: number,
    cermin: boolean,
    waktu: number,
  ): JejakWajah[] {
    const dt = this.waktuLalu ? waktu - this.waktuLalu : 0;
    this.waktuLalu = waktu;
    const terpakai = new Set<JejakWajah>();
    const hasil: JejakWajah[] = [];

    semuaTitik.forEach((lm, i) => {
      const mentah = new Float32Array(lm.length * 2);
      for (let k = 0; k < lm.length; k++) {
        mentah[k * 2] = (cermin ? 1 - lm[k].x : lm[k].x) * lebar;
        mentah[k * 2 + 1] = lm[k].y * tinggi;
      }
      const hidung = { x: mentah[T.ujungHidung * 2], y: mentah[T.ujungHidung * 2 + 1] };
      const lebarKasar = Math.hypot(
        mentah[T.tepiKi * 2] - mentah[T.tepiKa * 2],
        mentah[T.tepiKi * 2 + 1] - mentah[T.tepiKa * 2 + 1],
      );

      let cocok: JejakWajah | undefined;
      let jarakTerbaik = Infinity;
      for (const j of this.jejak) {
        if (terpakai.has(j)) continue;
        const h = j.titik[T.ujungHidung];
        const d = Math.hypot(h.x - hidung.x, h.y - hidung.y);
        if (d < jarakTerbaik && d < Math.max(lebarKasar, 40) * 0.8) {
          jarakTerbaik = d;
          cocok = j;
        }
      }
      if (!cocok) {
        cocok = {
          id: this.idBerikut++,
          titik: [],
          bingkai: { c: hidung, kanan: { x: 1, y: 0 }, atas: { x: 0, y: -1 }, s: lebarKasar || 100 },
          ekspresi: {},
          terakhirTerlihat: waktu,
          data: new Map(),
          penghalus: new PenghalusTitik(),
        };
        this.jejak.push(cocok);
      }
      terpakai.add(cocok);

      const halus = cocok.penghalus.saring(mentah, cocok.titik.length ? dt : 0, cocok.bingkai.s);
      const titik: Titik[] = new Array(lm.length);
      for (let k = 0; k < lm.length; k++) titik[k] = { x: halus[k * 2], y: halus[k * 2 + 1] };
      cocok.titik = titik;
      cocok.bingkai = hitungBingkai(titik);
      cocok.terakhirTerlihat = waktu;

      const kategori = semuaEkspresi?.[i];
      if (kategori) {
        for (const k of kategori) {
          const lama = cocok.ekspresi[k.categoryName] ?? k.score;
          cocok.ekspresi[k.categoryName] = lama + (k.score - lama) * 0.45;
        }
      }
      hasil.push(cocok);
    });

    // Lupakan wajah yang hilang lebih dari 0,6 detik.
    this.jejak = this.jejak.filter((j) => waktu - j.terakhirTerlihat < 0.6);
    return hasil;
  }

  kosongkan() {
    this.jejak = [];
    this.waktuLalu = 0;
  }
}
