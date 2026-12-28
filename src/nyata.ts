// Supaya tempelan (stiker, filter meme) menyatu dengan video, bukan terlihat "ditempel":
// - Cahaya: terang, warna, dan arah cahaya diperkirakan dari kulit wajah (model Lambert orde-1 dari 17 titik kulit),
//   lalu tempelan diberi gradasi gelap-terang, diwarnai cahaya ruangan, dan menjatuhkan bayangan lembut.
// - Masker pemisah (rambut & orang) versi 2D: menghapus rambut (kepala botak), cat wajah tidak menutup rambut.
// - Tambal: lubang diisi warna sekitarnya (piramida rata-rata turun lalu naik) — latar di balik rambut yang dihapus.
import { keDunia, keLokal, type JejakWajah, type Titik } from './wajah';

type Ctx = CanvasRenderingContext2D;
const klem = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
/** Bentuk digambar jauh di luar kanvas: hanya bayangannya yang jatuh di tempat (bayangan lembut tanpa ctx.filter). */
export const JAUH = 30000;

// ---------- gambar video yang sedang tampil ----------

let sumber: { kv: CanvasImageSource; W: number; H: number; cermin: boolean } | null = null;

/** Gambar olahan (koordinat layar W×H, sudah dicerminkan bila perlu) — bahan pantulan air mata, lelehan, tambalan. */
export function aturSumber(kv: CanvasImageSource, W: number, H: number, cermin: boolean) {
  sumber = { kv, W, H, cermin };
}
export const sumberVideo = () => sumber;

// ---------- masker pemisah 2D ----------

const kvRambut = document.createElement('canvas');
const kvOrang = document.createElement('canvas');
let maskerSejak = -Infinity;

/** Masker pemisah (koordinat video, 3 kanal: baju, rambut, latar 0..255) → kanvas alfa rambut & orang. */
export function aturMaskerSegmen(data: Uint8Array, w: number, h: number) {
  for (const kv of [kvRambut, kvOrang]) {
    if (kv.width !== w || kv.height !== h) {
      kv.width = w;
      kv.height = h;
    }
  }
  const r = new ImageData(w, h);
  const o = new ImageData(w, h);
  for (let i = 0, n = w * h; i < n; i++) {
    r.data[i * 4 + 3] = data[i * 3 + 1];
    o.data[i * 4 + 3] = 255 - data[i * 3 + 2];
  }
  kvRambut.getContext('2d')!.putImageData(r, 0, 0);
  kvOrang.getContext('2d')!.putImageData(o, 0, 0);
  maskerSejak = performance.now();
}

/** Tandai masker masih berlaku (uji otomatis memakai satu masker tetap). */
export function segarkanMasker() {
  if (maskerSejak > -Infinity) maskerSejak = performance.now();
}

/** Masker terbaru, atau null bila pemisah tidak berjalan (masker lama sudah tidak cocok dengan gambar). */
export function maskerSegmen() {
  return performance.now() - maskerSejak < 2500 ? { rambut: kvRambut, orang: kvOrang } : null;
}

/** Gambar masker (koordinat video) ke g dalam koordinat layar W×H, dicerminkan bila tampilan dicerminkan. */
export function gambarMasker(g: Ctx, kv: HTMLCanvasElement, W: number, H: number, x = 0, y = 0) {
  g.save();
  if (sumber?.cermin) {
    g.translate(x + W, y);
    g.scale(-1, 1);
    g.drawImage(kv, 0, 0, W, H);
  } else g.drawImage(kv, x, y, W, H);
  g.restore();
}

// ---------- perkiraan cahaya ----------

export interface Cahaya {
  /** Model terang kulit L(n) = k0 + kx·nx + ky·ny + kz·nz (n dalam bingkai wajah: x ke kanan layar, y ke atas). */
  k0: number;
  kx: number;
  ky: number;
  kz: number;
  /** Terang kulit di sisi paling terang (pembagi supaya bayangan 0..1). */
  acuan: number;
  /** Pengali warna cahaya (rata-rata terang = 1): hangat saat lampu kuning, biru saat cahaya siang. */
  warna: [number, number, number];
  /** Kecerahan keseluruhan tempelan (0,35..1): redup di ruangan gelap. */
  terang: number;
}

const NETRAL: Cahaya = { k0: 0.5, kx: 0, ky: 0.06, kz: 0.2, acuan: 0.71, warna: [1, 1, 1], terang: 1 };

/** Titik kulit yang jarang tertutup alis, mata, bibir, kumis, atau lubang hidung. */
const TITIK_KULIT = [151, 9, 108, 337, 69, 299, 50, 280, 117, 346, 205, 425, 123, 352, 187, 411, 199];
const kvSampel = document.createElement('canvas');
kvSampel.width = TITIK_KULIT.length * 4;
kvSampel.height = 4;
const gSampel = kvSampel.getContext('2d', { willReadFrequently: true })!;
/** Rona kulit rata-rata manusia (rgb ÷ terang) — kulit terang sampai gelap rona dasarnya mirip. */
const RONA_KULIT = [1.25, 0.92, 0.72];

const kvLayar = document.createElement('canvas');
kvLayar.width = 32;
kvLayar.height = 18;
const gLayar = kvLayar.getContext('2d', { willReadFrequently: true })!;
let terangLayar = 0.8;

/** Bagian terang gambar (persentil 90) — ruangan terang tetap terang walau kulitnya gelap. */
export function catatLayar(bingkai: CanvasImageSource) {
  gLayar.drawImage(bingkai, 0, 0, 32, 18);
  const d = gLayar.getImageData(0, 0, 32, 18).data;
  const L: number[] = [];
  for (let i = 0; i < d.length; i += 4) L.push((0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255);
  L.sort((a, b) => a - b);
  terangLayar += (L[Math.floor(L.length * 0.9)] - terangLayar) * 0.3;
}

/** Kuadrat terkecil berbobot untuk [k0, kx, ky, kz] (sedikit diredam supaya tidak liar). */
function paskan(n: number[][], L: number[], w: number[]): number[] {
  const M = [0, 1, 2, 3].map(() => [0, 0, 0, 0, 0]);
  let jw = 0;
  n.forEach((v, i) => {
    const baris = [1, v[0], v[1], v[2]];
    for (let a = 0; a < 4; a++) {
      for (let b = 0; b < 4; b++) M[a][b] += w[i] * baris[a] * baris[b];
      M[a][4] += w[i] * baris[a] * L[i];
    }
    jw += w[i];
  });
  for (let a = 1; a < 4; a++) M[a][a] += 0.04 * jw;
  for (let k = 0; k < 4; k++) {
    let p = k;
    for (let r = k + 1; r < 4; r++) if (Math.abs(M[r][k]) > Math.abs(M[p][k])) p = r;
    [M[k], M[p]] = [M[p], M[k]];
    const d = M[k][k] || 1e-9;
    for (let r = 0; r < 4; r++) {
      if (r === k) continue;
      const f = M[r][k] / d;
      for (let c = k; c < 5; c++) M[r][c] -= f * M[k][c];
    }
  }
  return M.map((r, i) => r[4] / (r[i] || 1e-9));
}

/** Catat cahaya wajah dari gambar video asli (belum dicerminkan). Dipanggil beberapa frame sekali. */
export function catatCahaya(j: JejakWajah, bingkai: CanvasImageSource, W: number, cermin: boolean) {
  const p = j.titik;
  const f = j.bingkai;
  if (p.length < 468) return;
  const r = Math.max(1.5, f.s * 0.022);
  TITIK_KULIT.forEach((i, n) => {
    const t = p[i];
    gSampel.drawImage(bingkai, (cermin ? W - t.x : t.x) - r, t.y - r, 2 * r, 2 * r, n * 4, 0, 4, 4);
  });
  const d = gSampel.getImageData(0, 0, kvSampel.width, 4).data;
  // Normal tiap titik dari letaknya di elips wajah (tepi wajah = menghadap samping) — sudah ikut tolehan kepala.
  const a1 = keLokal(f, p[234]).a;
  const a2 = keLokal(f, p[454]).a;
  const b1 = keLokal(f, p[10]).b;
  const b2 = keLokal(f, p[152]).b;
  const ac = (a1 + a2) / 2;
  const ra = Math.max(0.1, Math.abs(a2 - a1) / 2);
  const bc = (b1 + b2) / 2;
  const rb = Math.max(0.1, (b1 - b2) / 2);
  const normal: number[][] = [];
  const L: number[] = [];
  const rgb: number[][] = [];
  TITIK_KULIT.forEach((idx, n) => {
    let R = 0;
    let G = 0;
    let B = 0;
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        const k = (y * kvSampel.width + n * 4 + x) * 4;
        R += d[k];
        G += d[k + 1];
        B += d[k + 2];
      }
    }
    R /= 16 * 255;
    G /= 16 * 255;
    B /= 16 * 255;
    const l = keLokal(f, p[idx]);
    let nx = ((l.a - ac) / ra) * 0.85;
    let ny = ((l.b - bc) / rb) * 0.7;
    const rr = Math.hypot(nx, ny);
    if (rr > 0.95) {
      nx *= 0.95 / rr;
      ny *= 0.95 / rr;
    }
    normal.push([nx, ny, Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny))]);
    L.push(0.299 * R + 0.587 * G + 0.114 * B);
    rgb.push([R, G, B]);
  });
  // Dua putaran: titik yang jauh lebih gelap dari perkiraan (poni, jenggot, bayangan kacamata) diabaikan.
  let w = L.map(() => 1);
  let k = paskan(normal, L, w);
  const sisa = L.map((x, i) => x - (k[0] + k[1] * normal[i][0] + k[2] * normal[i][1] + k[3] * normal[i][2]));
  const sd = Math.sqrt(sisa.reduce((a, x) => a + x * x, 0) / sisa.length) + 0.01;
  w = sisa.map((x) => (x < -1.8 * sd ? 0.1 : 1));
  k = paskan(normal, L, w);
  const kxy = Math.hypot(k[1], k[2]);
  const acuan = Math.max(0.05, k[3] >= 0 ? k[0] + Math.hypot(kxy, k[3]) : k[0] + kxy);

  // Warna cahaya dari rona kulit yang terkena cahaya (separuh titik paling terang).
  const urut = L.map((x, i) => [x, i]).sort((a, b) => b[0] - a[0]);
  const rata = [0, 0, 0];
  const separuh = Math.ceil(urut.length / 2);
  for (let i = 0; i < separuh; i++) for (let c = 0; c < 3; c++) rata[c] += rgb[urut[i][1]][c] / separuh;
  const lum = Math.max(0.02, 0.299 * rata[0] + 0.587 * rata[1] + 0.114 * rata[2]);
  let warna = rata.map((x, c) => x / lum / RONA_KULIT[c]);
  const lw = 0.299 * warna[0] + 0.587 * warna[1] + 0.114 * warna[2] || 1;
  warna = warna.map((x) => klem(1 + (x / lw - 1) * 0.55, 0.75, 1.25));
  const terangKulit = (urut[0][0] + urut[1][0] + urut[2][0]) / 3;
  const terang = klem(Math.max(terangKulit / 0.58, terangLayar / 0.8), 0.35, 1);

  const baru: Cahaya = { k0: k[0], kx: k[1], ky: k[2], kz: k[3], acuan, warna: warna as Cahaya['warna'], terang };
  const lama = j.data.get('cahaya') as Cahaya | undefined;
  if (!lama) {
    j.data.set('cahaya', baru);
    return;
  }
  const t = 0.3;
  for (const kunci of ['k0', 'kx', 'ky', 'kz', 'acuan', 'terang'] as const) lama[kunci] += (baru[kunci] - lama[kunci]) * t;
  for (let c = 0; c < 3; c++) lama.warna[c] += (baru.warna[c] - lama.warna[c]) * t;
}

export const cahayaWajah = (j: JejakWajah): Cahaya => (j.data.get('cahaya') as Cahaya | undefined) ?? NETRAL;

/** Terang relatif (0,15..1) permukaan bernormal n (bingkai wajah: x ke kanan layar, y ke atas, z ke kamera). */
export function bayangan(c: Cahaya, nx: number, ny: number, nz: number) {
  return klem((c.k0 + c.kx * nx + c.ky * ny + c.kz * nz) / c.acuan, 0.15, 1);
}

/** Arah datang cahaya di layar (vektor satuan menuju sumber cahaya) & kekuatannya 0..1 (0 = cahaya rata). */
export function arahCahaya(j: JejakWajah): { x: number; y: number; kuat: number } {
  const c = cahayaWajah(j);
  const f = j.bingkai;
  const x = f.kanan.x * c.kx + f.atas.x * c.ky;
  const y = f.kanan.y * c.kx + f.atas.y * c.ky;
  const l = Math.hypot(x, y);
  return l < 1e-6 ? { x: 0, y: -1, kuat: 0 } : { x: x / l, y: y / l, kuat: klem(l / c.acuan, 0, 1) };
}

// ---------- lapisan tempelan yang diberi cahaya ----------

const kvLapis = document.createElement('canvas');
let gLapis: Ctx | null = null;

/** Mulai menggambar tempelan satu wajah di lapisan terpisah (transformasi sama dengan ctx: zoom, getar). */
export function mulaiLapisan(ctx: Ctx): Ctx {
  const { width: w, height: h } = ctx.canvas;
  if (kvLapis.width !== w || kvLapis.height !== h) {
    kvLapis.width = w;
    kvLapis.height = h;
  }
  gLapis ??= kvLapis.getContext('2d')!;
  const g = gLapis;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  g.shadowColor = 'transparent';
  if ('filter' in g) g.filter = 'none';
  g.clearRect(0, 0, w, h);
  g.setTransform(ctx.getTransform());
  return g;
}

const NS = 'http://www.w3.org/2000/svg';
let svgCahaya: SVGSVGElement | null = null;
const matriks: SVGFEColorMatrixElement[] = [];
const nilaiMatriks: string[] = [];

/** Filter SVG pengali warna (per wajah) — dipakai ctx.filter = url(#…) saat menempel lapisan. */
function filterWarna(n: number, c: Cahaya): string {
  if (!svgCahaya) {
    svgCahaya = document.createElementNS(NS, 'svg');
    svgCahaya.setAttribute('width', '0');
    svgCahaya.setAttribute('height', '0');
    svgCahaya.setAttribute('aria-hidden', 'true');
    svgCahaya.style.position = 'absolute';
    document.body.appendChild(svgCahaya);
  }
  while (matriks.length <= n) {
    const fl = document.createElementNS(NS, 'filter');
    fl.id = `kl-cahaya-${matriks.length}`;
    fl.setAttribute('color-interpolation-filters', 'sRGB');
    const cm = document.createElementNS(NS, 'feColorMatrix');
    cm.setAttribute('type', 'matrix');
    fl.appendChild(cm);
    svgCahaya.appendChild(fl);
    matriks.push(cm);
    nilaiMatriks.push('');
  }
  const [r, g, b] = c.warna.map((x) => (x * c.terang).toFixed(2));
  const nilai = `${r} 0 0 0 0 0 ${g} 0 0 0 0 0 ${b} 0 0 0 0 0 1 0`;
  if (nilai !== nilaiMatriks[n]) {
    matriks[n].setAttribute('values', nilai);
    nilaiMatriks[n] = nilai;
  }
  return `url(#kl-cahaya-${n})`;
}

/**
 * Tempel lapisan ke layar: gradasi gelap-terang searah cahaya (tepat: "source-atop" hitam = mengalikan warna tanpa
 * mengubah alfa), bayangan jatuh lembut (`bayang`), lalu warna & kecerahan cahaya ruangan.
 */
export function tutupLapisan(ctx: Ctx, j: JejakWajah, nomor: number, bayang: boolean) {
  const g = gLapis;
  if (!g) return;
  const m = ctx.getTransform();
  const k = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) || 1;
  const f = j.bingkai;
  const s = f.s;
  // Kotak kerja: kepala + topi tinggi + syal di dada.
  const sudut = [
    m.transformPoint(new DOMPoint(f.c.x - 2.1 * s, f.c.y - 2.7 * s)),
    m.transformPoint(new DOMPoint(f.c.x + 2.1 * s, f.c.y + 2.5 * s)),
  ];
  const bx = Math.max(0, Math.floor(Math.min(sudut[0].x, sudut[1].x)));
  const by = Math.max(0, Math.floor(Math.min(sudut[0].y, sudut[1].y)));
  const bw = Math.min(kvLapis.width, Math.ceil(Math.max(sudut[0].x, sudut[1].x))) - bx;
  const bh = Math.min(kvLapis.height, Math.ceil(Math.max(sudut[0].y, sudut[1].y))) - by;
  if (bw <= 0 || bh <= 0) return;
  const c = cahayaWajah(j);
  const arah = arahCahaya(j);
  const pakaiFilter = 'filter' in ctx;
  g.setTransform(1, 0, 0, 1, 0, 0);

  // 1) Gelap-terang: sepanjang arah cahaya, bola berjari-jari ±1 s (permukaan benda di kepala kira-kira membulat).
  const tengah = keDunia(f, 0, 0.2);
  const pusat = m.transformPoint(new DOMPoint(tengah.x, tengah.y));
  const R = 1.05 * s * k;
  const kxy = Math.hypot(c.kx, c.ky);
  const gr = g.createLinearGradient(pusat.x - arah.x * R * 1.6, pusat.y - arah.y * R * 1.6, pusat.x + arah.x * R * 1.6, pusat.y + arah.y * R * 1.6);
  for (const t of [-1.6, -1, -0.5, 0, 0.5, 1, 1.6]) {
    const u = klem(t, -1, 1) * 0.9;
    const v = klem((c.k0 + kxy * u + c.kz * Math.sqrt(1 - u * u)) / c.acuan, 0.15, 1) * (pakaiFilter ? 1 : c.terang);
    gr.addColorStop((t + 1.6) / 3.2, `rgba(0,0,0,${(1 - v).toFixed(3)})`);
  }
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = gr;
  g.fillRect(bx, by, bw, bh);
  g.globalCompositeOperation = 'source-over';

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // 2) Bayangan jatuh ke arah berlawanan dengan cahaya (selalu sedikit ke bawah: cahaya ruangan umumnya dari atas).
  if (bayang) {
    const jarak = (0.012 + 0.035 * arah.kuat) * s * k;
    ctx.shadowColor = `rgba(0,0,0,${(0.22 + 0.25 * arah.kuat).toFixed(3)})`;
    ctx.shadowBlur = 0.045 * s * k;
    ctx.shadowOffsetX = JAUH - arah.x * jarak;
    ctx.shadowOffsetY = -arah.y * jarak + 0.012 * s * k;
    ctx.drawImage(kvLapis, bx, by, bw, bh, bx - JAUH, by, bw, bh);
    ctx.shadowColor = 'transparent';
  }
  // 3) Warna & kecerahan cahaya ruangan.
  if (pakaiFilter) ctx.filter = filterWarna(nomor, c);
  ctx.drawImage(kvLapis, bx, by, bw, bh, bx, by, bw, bh);
  ctx.restore();
}

// ---------- tambal lubang & hapus rambut ----------

const PIRAMIDA: HTMLCanvasElement[] = [];

function kanvasKerja(kv: HTMLCanvasElement, w: number, h: number): Ctx {
  if (kv.width < w || kv.height < h) {
    kv.width = Math.max(kv.width, w);
    kv.height = Math.max(kv.height, h);
  }
  const g = kv.getContext('2d')!;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  g.imageSmoothingEnabled = true;
  g.clearRect(0, 0, kv.width, kv.height);
  return g;
}

/** Alfa dipangkatkan 4 (digambar ke dirinya sendiri dengan "destination-in"): sisa tepi yang tipis hilang, sebab
 * piksel hampir transparan menyimpan warna yang rusak (premultiplied 8-bit) dan akan ikut ditebalkan oleh tambal. */
function tegaskanAlfa(g: Ctx, w: number, h: number) {
  g.globalCompositeOperation = 'destination-in';
  for (let k = 0; k < 2; k++) g.drawImage(g.canvas, 0, 0, w, h, 0, 0, w, h);
  g.globalCompositeOperation = 'source-over';
}

/**
 * Isi bagian transparan dengan warna sekitarnya: diperkecil bertingkat (rata-rata berbobot alfa) lalu tiap tingkat
 * kasar diletakkan DI BELAKANG tingkat yang lebih halus. Hasil: lubang terisi gradasi halus warna tepinya.
 */
function tambal(g0: Ctx, w: number, h: number) {
  const tingkat: { g: Ctx; w: number; h: number }[] = [{ g: g0, w, h }];
  while (Math.max(tingkat[tingkat.length - 1].w, tingkat[tingkat.length - 1].h) > 3) {
    const n = tingkat.length - 1;
    const a = tingkat[n];
    const w2 = Math.max(1, Math.ceil(a.w / 2));
    const h2 = Math.max(1, Math.ceil(a.h / 2));
    PIRAMIDA[n] ??= document.createElement('canvas');
    const g = kanvasKerja(PIRAMIDA[n], w2, h2);
    g.imageSmoothingQuality = 'medium';
    g.drawImage(a.g.canvas, 0, 0, a.w, a.h, 0, 0, w2, h2);
    // Piksel yang hanya sebagian tertutup dipertebal tanpa mengubah warnanya (ditumpuk ke dirinya sendiri:
    // alfa → 1 − (1 − alfa)^64) — supaya warna tepi lubang, bukan abu-abu cadangan, yang mengisi tingkat berikutnya.
    for (let k = 0; k < 6; k++) g.drawImage(g.canvas, 0, 0, w2, h2, 0, 0, w2, h2);
    tingkat.push({ g, w: w2, h: h2 });
  }
  const puncak = tingkat[tingkat.length - 1];
  puncak.g.globalCompositeOperation = 'destination-over';
  puncak.g.fillStyle = '#7f7f7f';
  puncak.g.fillRect(0, 0, puncak.w, puncak.h);
  for (let i = tingkat.length - 2; i >= 0; i--) {
    const { g, w: wi, h: hi } = tingkat[i];
    const kasar = tingkat[i + 1];
    g.globalCompositeOperation = 'destination-over';
    g.drawImage(kasar.g.canvas, 0, 0, kasar.w, kasar.h, 0, 0, wi, hi);
    g.globalCompositeOperation = 'source-over';
  }
}

const kvLatar = document.createElement('canvas');
const kvKulit = document.createElement('canvas');
const kvIsi = document.createElement('canvas');
const kvSaring = document.createElement('canvas');

export interface DaerahRambut {
  /** Elips kepala (koordinat layar): rambut di luarnya tidak diubah. */
  pusat: Titik;
  rx: number;
  ry: number;
  sudut: number;
  /** Jalur siluet kepala botak (kulit kepala + wajah): rambut di dalamnya diganti kulit, di luarnya diganti latar. */
  siluet: (g: Ctx) => void;
  /** Jalur kulit wajah sumber warna kulit (oval wajah, sedikit menyempit). */
  kulit: (g: Ctx) => void;
  /** Bagian wajah yang bukan kulit polos (mata & alis) — tidak dipakai sebagai sumber warna kulit. */
  bukanKulit: (g: Ctx) => void;
  /** Bagian wajah yang tidak boleh diubah (mata, alis, bawah hidung: kumis & jenggot tetap). */
  lindung: (g: Ctx) => void;
}

/**
 * Hapus rambut di sekitar kepala: rambut di luar siluet kepala diganti latar (ditambal dari piksel latar sekitar),
 * poni di dalam wajah diganti kulit (ditambal dari kulit dahi). Kembali false bila masker pemisah belum siap.
 */
export function hapusRambut(ctx: Ctx, d: DaerahRambut): boolean {
  const seg = maskerSegmen();
  const sb = sumber;
  if (!seg || !sb) return false;
  const K = 0.25;
  const w = Math.max(8, Math.round(sb.W * K));
  const h = Math.max(8, Math.round(sb.H * K));
  const kx = w / sb.W;
  const ky = h / sb.H;

  // Latar saja (orang dibuang dua kali supaya tepi rambut/badan tidak ikut menjadi warna tambalan).
  const A = kanvasKerja(kvLatar, w, h);
  A.drawImage(sb.kv, 0, 0, w, h);
  A.globalCompositeOperation = 'destination-out';
  gambarMasker(A, seg.orang, w, h);
  gambarMasker(A, seg.orang, w, h);
  A.globalCompositeOperation = 'source-over';
  tegaskanAlfa(A, w, h);
  tambal(A, w, h);

  // Kulit wajah tanpa poni.
  const B = kanvasKerja(kvKulit, w, h);
  B.drawImage(sb.kv, 0, 0, w, h);
  B.globalCompositeOperation = 'destination-in';
  B.save();
  B.scale(kx, ky);
  B.beginPath();
  d.kulit(B);
  B.fill();
  B.restore();
  B.globalCompositeOperation = 'destination-out';
  B.save();
  B.scale(kx, ky);
  B.beginPath();
  d.bukanKulit(B);
  B.fill();
  B.restore();
  gambarMasker(B, seg.rambut, w, h);
  gambarMasker(B, seg.rambut, w, h);
  B.globalCompositeOperation = 'source-over';
  tegaskanAlfa(B, w, h);
  tambal(B, w, h);

  // Gabungan: latar di luar siluet kepala, kulit di dalamnya.
  const C = kanvasKerja(kvIsi, w, h);
  C.drawImage(kvLatar, 0, 0, w, h, 0, 0, w, h);
  C.save();
  C.scale(kx, ky);
  C.beginPath();
  d.siluet(C);
  C.restore();
  C.save();
  C.clip();
  C.drawImage(kvKulit, 0, 0, w, h, 0, 0, w, h);
  C.restore();

  // Saringan: rambut yang yakin saja (keyakinan rendah di wajah/latar gelap dibuang), dipertebal ke segala arah,
  // × elips kepala − bagian wajah yang dilindungi.
  const M = kanvasKerja(kvSaring, w, h);
  gambarMasker(M, seg.rambut, w, h);
  tegaskanAlfa(M, w, h);
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [-1, -1],
  ])
    M.drawImage(M.canvas, 0, 0, w, h, dx, dy, w, h);
  // Tepi saringan dipertebal (alfa → 1 − (1 − alfa)^4): sisa helai di tepi rambut ikut tertutup.
  for (let k = 0; k < 2; k++) M.drawImage(M.canvas, 0, 0, w, h, 0, 0, w, h);
  M.globalCompositeOperation = 'destination-in';
  M.save();
  M.scale(kx, ky);
  M.translate(d.pusat.x, d.pusat.y);
  M.rotate(d.sudut);
  M.scale(d.rx, d.ry);
  const gr = M.createRadialGradient(0, 0, 0, 0, 0, 1);
  gr.addColorStop(0, '#000');
  gr.addColorStop(0.78, '#000');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  M.fillStyle = gr;
  M.fillRect(-8, -8, 16, 16);
  M.restore();
  M.globalCompositeOperation = 'destination-out';
  M.save();
  M.scale(kx, ky);
  M.beginPath();
  d.lindung(M);
  M.fill();
  M.restore();
  M.globalCompositeOperation = 'source-over';

  C.globalCompositeOperation = 'destination-in';
  C.drawImage(kvSaring, 0, 0, w, h, 0, 0, w, h);
  C.globalCompositeOperation = 'source-over';

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(kvIsi, 0, 0, w, h, 0, 0, sb.W, sb.H);
  ctx.restore();
  return true;
}

// Uji otomatis (?debug): kanvas antara bisa diperiksa dari luar.
if (new URLSearchParams(location.search).has('debug')) {
  (window as unknown as Record<string, unknown>).__nyata = { kvLatar, kvKulit, kvIsi, kvSaring, kvRambut, kvOrang, kvLapis };
}
