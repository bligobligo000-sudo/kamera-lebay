// Filter Meme ala lensa kamera lucu: satu pilihan = satu paket (bentuk wajah, riasan, aksesoris, gambar tempelan, dan
// efek yang dipicu gerak wajah). Semua digambar sendiri dengan Canvas 2D — konsep umum lensa lucu, bukan tiruan lensa
// aplikasi tertentu, dan tanpa foto/wajah orang lain: wajah yang tampil tetap wajah pemakainya.
import { arahDepan, warnaKulitDasar } from './aksesoris';
import { BIBIR_DALAM, BIBIR_LUAR, OVAL, type NilaiCantik, type Riasan } from './cantik';
import { keDorongan, type Dorongan, type TitikKendali } from './ekspresi';
import { FONT_JUDUL } from './efek';
import { arahCahaya, gambarMasker, maskerSegmen, sumberVideo } from './nyata';
import { keDunia, keLokal, sudutBingkai, type BingkaiWajah, type JejakWajah, type Titik } from './wajah';

type Ctx = CanvasRenderingContext2D;

export interface Lensa {
  id: string;
  nama: string;
  emoji: string;
  /** Cara memakai (tampil di bawah daftar). */
  petunjuk: string;
  /** Lencana kecil di tombol, mis. "VIRAL". */
  lencana?: string;
  /** Tarik-dorong piksel (boleh berubah menurut waktu). */
  titik?: TitikKendali[] | ((waktu: number) => TitikKendali[]);
  riasan?: Riasan;
  /** Nilai Mode Cantik minimal selama filter menyala. */
  cantik?: Partial<NilaiCantik>;
  /** Aksesoris yang ikut dipakai (id dari aksesoris.ts, termasuk yang khusus filter). */
  aksesoris?: string[];
  /** Preset ekspresi yang ikut dinyalakan (id dari ekspresi.ts). */
  ekspresi?: string;
  /** Warna rambut (hex) — butuh pemisah rambut. */
  rambut?: string;
  /** Butuh warna kulit asli dari video (kepala botak, kelopak, lelehan). */
  kulit?: boolean;
  /** Butuh pemisah rambut: rambut dihapus (botak) / cat wajah tidak menutup poni. */
  pemisah?: boolean;
}

type Param = Omit<TitikKendali, 'idx'>;
const pasangan = (ka: readonly number[], ki: readonly number[], p: Param): TitikKendali[] => [
  { idx: ka, ...p },
  { idx: ki, ...p },
];
const MATA_KA = [159, 145] as const;
const MATA_KI = [386, 374] as const;

export const MEME: Lensa[] = [
  { id: 'tanpa', nama: 'Tanpa', emoji: '🚫', petunjuk: 'Pilih satu filter meme. Ketuk lagi filter yang sedang menyala untuk mengulang animasinya.' },
  {
    id: 'prikitiw',
    nama: 'Gaya Prikitiw',
    emoji: '🎧',
    lencana: 'VIRAL',
    petunjuk: 'Tren riasan "Prikitiw / Freekitiw": botak pirang, mata smoky, bibir gelap, perona pink, headphone & syal bulu. Buka mulut lebar → FREEKITIWW!',
    riasan: {
      id: 'meme-prikitiw',
      nama: 'Prikitiw',
      emoji: '🎧',
      bibir: 'rgba(66,16,60,0.9)',
      pipi: 'rgba(255,64,150,0.4)',
      bayang: 'rgba(28,10,32,0.85)',
      luas: 0.95,
      bawah: 'rgba(28,10,32,0.6)',
      liner: 'rgba(5,5,5,0.95)',
      alis: 'rgba(20,12,12,0.5)',
    },
    aksesoris: ['botakpirang', 'headphone', 'syal'],
    kulit: true,
    pemisah: true,
  },
  {
    id: 'nangis',
    nama: 'Prank Nangis',
    emoji: '😭',
    lencana: 'VIRAL',
    petunjuk: 'Filter nangis buat nge-prank: alis turun, dagu & bibir gemetar, mata basah, air mata bening mengalir & menetes.',
    ekspresi: 'menangis',
    titik: [
      { idx: [17, 18], naik: 0.012, goyang: [0.006, 6.5], rad: 0.16 },
      { idx: [152], goyang: [0.004, 5.5], rad: 0.22 },
    ],
    riasan: { id: 'meme-nangis', nama: 'Nangis', emoji: '😭', bawah: 'rgba(225,70,85,0.32)', pipi: 'rgba(255,110,120,0.16)' },
  },
  {
    id: 'botak',
    nama: 'Botak Licin',
    emoji: '👨‍🦲',
    lencana: 'VIRAL',
    petunjuk: 'Kepala langsung botak mengilap — rambut di sekitar kepala ikut dihapus setelah pemisah rambut siap (beberapa detik).',
    aksesoris: ['botak'],
    kulit: true,
    pemisah: true,
  },
  { id: 'kentang', nama: 'Kepala Kentang', emoji: '🥔', petunjuk: 'Jadi kentang! Mata & mulutmu tetap bergerak — coba ngobrol atau kedip.' },
  { id: 'emoji', nama: 'Muka Emoji', emoji: '😃', petunjuk: 'Wajahmu jadi emoji kuning yang ikut kedip, senyum, mangap, monyong, dan angkat alis.' },
  {
    id: 'melotot',
    nama: 'Mata Melotot',
    emoji: '👀',
    petunjuk: 'Mata boneka goyang: gelengkan kepala, bola matanya ikut terpental. Kedip juga ikut!',
    kulit: true,
  },
  {
    id: 'bayi',
    nama: 'Wajah Bayi',
    emoji: '👶',
    petunjuk: 'Mata bulat besar, hidung & mulut mungil, pipi tembem, kulit halus.',
    titik: [
      ...pasangan(MATA_KA, MATA_KI, { skala: 0.5, rad: 0.12 }),
      { idx: [1, 4], skala: -0.35, rad: 0.12 },
      { idx: [13, 14], skala: -0.28, rad: 0.13 },
      { idx: [152], naik: 0.06, rad: 0.3 },
      ...pasangan([205], [425], { skala: 0.3, rad: 0.2 }),
      ...pasangan([172], [397], { luar: -0.03, naik: 0.02, rad: 0.2 }),
      { idx: [10], naik: 0.04, rad: 0.45 },
    ],
    cantik: { halus: 0.85, cerah: 0.3 },
    riasan: { id: 'meme-bayi', nama: 'Bayi', emoji: '👶', pipi: 'rgba(255,120,140,0.32)', bibir: 'rgba(255,105,125,0.35)' },
  },
  {
    id: 'kakek',
    nama: 'Jadi Kakek',
    emoji: '👴',
    petunjuk: 'Keriput, kantung mata, alis & rambut memutih. Rambut ikut memutih setelah pemisah rambut siap.',
    titik: [
      ...pasangan(MATA_KA, MATA_KI, { skala: -0.12, rad: 0.09 }),
      ...pasangan([205], [425], { naik: -0.035, rad: 0.2 }),
      ...pasangan([172], [397], { naik: -0.03, luar: 0.02, rad: 0.2 }),
      ...pasangan([61], [291], { naik: -0.014, rad: 0.1 }),
      { idx: [1, 4], skala: 0.12, rad: 0.14 },
    ],
    riasan: {
      id: 'meme-kakek',
      nama: 'Kakek',
      emoji: '👴',
      kulit: 'rgba(196,182,172,0.22)',
      alis: 'rgba(225,225,225,0.55)',
      bawah: 'rgba(105,70,62,0.32)',
      bibir: 'rgba(150,110,110,0.35)',
    },
    rambut: '#d9dde3',
  },
  {
    id: 'badut',
    nama: 'Badut',
    emoji: '🤡',
    petunjuk: 'Cat wajah putih, mata berlian biru, senyum merah lebar, hidung bulat, dan wig pelangi.',
    aksesoris: ['hidungbadut', 'rambutbadut'],
    pemisah: true,
  },
  {
    id: 'alien',
    nama: 'Alien Hijau',
    emoji: '👽',
    petunjuk: 'Kulit hijau, mata raksasa, dagu lancip, antena menyala.',
    titik: [
      ...pasangan(MATA_KA, MATA_KI, { skala: 0.85, rad: 0.15 }),
      { idx: [152], naik: 0.04, rad: 0.3 },
      ...pasangan([172], [397], { luar: -0.05, rad: 0.22 }),
    ],
    riasan: { id: 'meme-alien', nama: 'Alien', emoji: '👽', kulit: 'rgba(60,205,80,0.9)', bibir: 'rgba(25,90,40,0.7)', bayang: 'rgba(20,70,30,0.6)', luas: 0.75 },
    aksesoris: ['antena'],
    pemisah: true,
  },
  {
    id: 'zombi',
    nama: 'Zombi',
    emoji: '🧟',
    petunjuk: 'Kulit pucat kehijauan, mata cekung gelap, pipi kempot, bekas jahitan.',
    titik: [
      ...pasangan([205], [425], { skala: -0.3, rad: 0.17 }),
      ...pasangan(MATA_KA, MATA_KI, { skala: 0.12, rad: 0.1 }),
      ...pasangan([61], [291], { naik: -0.012, rad: 0.1 }),
      { idx: [152], naik: -0.03, rad: 0.25 },
    ],
    riasan: {
      id: 'meme-zombi',
      nama: 'Zombi',
      emoji: '🧟',
      kulit: 'rgba(132,160,118,0.85)',
      bayang: 'rgba(32,14,28,0.82)',
      luas: 0.95,
      bawah: 'rgba(40,14,30,0.75)',
      bibir: 'rgba(60,34,52,0.8)',
    },
    pemisah: true,
  },
  {
    id: 'santuy',
    nama: 'Kacamata Santuy',
    emoji: '😎',
    petunjuk: 'Kacamata piksel turun pelan-pelan… SANTUY. Angkat alis untuk menjatuhkannya lagi.',
  },
  { id: 'laser', nama: 'Mata Laser', emoji: '🔴', petunjuk: 'Laser keluar dari mata dan ikut arah wajah. Melotot / angkat alis = makin dahsyat, pejam = padam.' },
  {
    id: 'meleleh',
    nama: 'Wajah Meleleh',
    emoji: '🫠',
    petunjuk: 'Wajah lumer pelan-pelan ke bawah, menetes dari dagu.',
    titik: (waktu) => {
      const m = 0.75 + 0.25 * Math.sin(waktu * 0.8);
      return [
        { idx: [152], naik: -0.16 * m, rad: 0.5 },
        ...pasangan([172], [397], { naik: -0.1 * m, luar: 0.02, rad: 0.35 }),
        ...pasangan([61], [291], { naik: -0.06 * m, rad: 0.2 }),
        ...pasangan([145], [374], { naik: -0.03 * m, rad: 0.12 }),
        ...pasangan([205], [425], { naik: -0.07 * m, rad: 0.25 }),
        { idx: [17], naik: -0.06 * m, rad: 0.2, goyang: [0.004, 1.3] },
      ];
    },
    kulit: true,
  },
  {
    id: 'mulutbesar',
    nama: 'Mulut Raksasa',
    emoji: '👄',
    petunjuk: 'Mulut super besar, mata kecil. Paling lucu sambil ngomong atau nyanyi.',
    titik: [{ idx: [13, 14], skala: 0.85, rad: 0.25 }, ...pasangan(MATA_KA, MATA_KI, { skala: -0.3, rad: 0.1 }), { idx: [1, 4], skala: -0.2, rad: 0.12 }],
  },
  { id: 'sensor', nama: 'Disensor', emoji: '🔲', petunjuk: 'Wajah ditutup kotak-kotak piksel ala "identitas dirahasiakan".' },
  { id: 'zoom', nama: 'Zoom Dramatis', emoji: '🎬', petunjuk: 'Angkat alis atau buka mulut lebar → kamera nge-zoom dramatis ke wajahmu!' },
  {
    id: 'scan',
    nama: 'Scan Waktu',
    emoji: '📏',
    petunjuk: 'Garis biru turun dan membekukan gambar di atasnya — bergaya selagi garis lewat! Ketuk lagi untuk mengulang.',
  },
];

const PER_ID = new Map(MEME.map((l) => [l.id, l]));
export const lensaMeme = (id: string): Lensa | undefined => (id === 'tanpa' ? undefined : PER_ID.get(id));

/** Gabungkan nilai Mode Cantik pengguna dengan nilai minimal filter (ambil yang terbesar). */
export function gabungCantik(n: NilaiCantik, l?: Lensa): NilaiCantik {
  if (!l?.cantik) return n;
  const hasil = { ...n };
  for (const [k, v] of Object.entries(l.cantik) as [keyof NilaiCantik, number][]) hasil[k] = Math.max(hasil[k], v);
  return hasil;
}

export function doronganMeme(j: JejakWajah, l: Lensa, waktu: number): Dorongan[] {
  if (!l.titik) return [];
  const daftar = typeof l.titik === 'function' ? l.titik(waktu) : l.titik;
  return daftar.map((tk) => keDorongan(tk, j.bingkai, j.titik, 1, waktu));
}

// ---------- bantuan ----------

const TAU = Math.PI * 2;
const klem = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const lerp = (p: Titik, q: Titik, t: number): Titik => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
const jarak = (p: Titik, q: Titik) => Math.hypot(q.x - p.x, q.y - p.y);
const css = (w: readonly number[], k = 1, a = 1) => `rgba(${w.map((c) => Math.round(klem(c * k, 0, 255))).join(',')},${a})`;
const acakTetap = (i: number) => {
  const x = Math.sin(i * 91.7 + 47.3) * 43758.5453;
  return x - Math.floor(x);
};
/** Gerak "pop": melewati sasaran sedikit lalu kembali (0..1 → 0..1). */
const pantul = (t: number) => {
  const u = klem(t, 0, 1) - 1;
  return 1 + 2.7 * u * u * u + 1.7 * u * u;
};
/** Titik layar dari koordinat lokal wajah dalam piksel (a ke kanan, b ke atas). */
const lokal = (f: BingkaiWajah, c: Titik, a: number, b: number): Titik => ({
  x: c.x + f.kanan.x * a + f.atas.x * b,
  y: c.y + f.kanan.y * a + f.atas.y * b,
});

const LAPISAN: HTMLCanvasElement[] = [];
/** Kanvas bantu ke-n (dipakai ulang tiap frame), ukurannya minimal w×h dan sudah dibersihkan. */
function lapisan(n: number, w: number, h: number) {
  let kv = LAPISAN[n];
  if (!kv) LAPISAN[n] = kv = document.createElement('canvas');
  if (kv.width < w || kv.height < h) {
    kv.width = Math.max(kv.width, Math.ceil(w));
    kv.height = Math.max(kv.height, Math.ceil(h));
  }
  const g = kv.getContext('2d')!;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  g.clearRect(0, 0, w, h);
  return { kv, g };
}

const JAUH = 30000;
/** Isi jalur bertepi lembut (bayangan dari bentuk yang digeser jauh ke luar kanvas — ctx.filter belum ada di semua browser). */
function isiLembut(g: Ctx, jalur: () => void, warna: string, kabur: number, mode: GlobalCompositeOperation = 'source-over') {
  g.save();
  g.globalCompositeOperation = mode;
  if (kabur >= 0.5) {
    const m = g.getTransform();
    g.setTransform(m.a, m.b, m.c, m.d, m.e - JAUH, m.f);
    g.shadowColor = warna;
    g.shadowBlur = kabur;
    g.shadowOffsetX = JAUH;
    g.fillStyle = '#000';
  } else g.fillStyle = warna;
  g.beginPath();
  jalur();
  g.fill();
  g.restore();
}

function poligon(g: Ctx, p: Titik[], idx: readonly number[], skala = 1) {
  let cx = 0;
  let cy = 0;
  for (const i of idx) {
    cx += p[i].x;
    cy += p[i].y;
  }
  cx /= idx.length;
  cy /= idx.length;
  idx.forEach((i, n) => {
    const x = cx + (p[i].x - cx) * skala;
    const y = cy + (p[i].y - cy) * skala;
    if (n) g.lineTo(x, y);
    else g.moveTo(x, y);
  });
  g.closePath();
}

/** Kotak (bilangan bulat) yang memuat titik-titik idx ditambah tepi. */
function batas(p: Titik[], idx: readonly number[], tepi: number) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const i of idx) {
    x0 = Math.min(x0, p[i].x);
    y0 = Math.min(y0, p[i].y);
    x1 = Math.max(x1, p[i].x);
    y1 = Math.max(y1, p[i].y);
  }
  x0 = Math.floor(x0 - tepi);
  y0 = Math.floor(y0 - tepi);
  return { x0, y0, w: Math.ceil(x1 + tepi) - x0, h: Math.ceil(y1 + tepi) - y0 };
}

/** Garis halus lewat titik-titik (kurva kuadrat lewat titik tengah). */
function kurva(g: Ctx, t: Titik[]) {
  g.moveTo(t[0].x, t[0].y);
  for (let i = 1; i < t.length - 1; i++) {
    const m = lerp(t[i], t[i + 1], 0.5);
    g.quadraticCurveTo(t[i].x, t[i].y, m.x, m.y);
  }
  const z = t[t.length - 1];
  g.lineTo(z.x, z.y);
}

interface MataLayar {
  c: Titik;
  lebar: number;
  /** Tinggi bukaan ÷ lebar mata: ±0,3 terbuka biasa, < 0,1 terpejam. */
  buka: number;
  iris: Titik;
}

/** Kedua mata, urut dari kiri layar (tidak tertukar saat tampilan dicerminkan). */
function mataLayar(j: JejakWajah): [MataLayar, MataLayar] {
  const p = j.titik;
  const satu = (luar: number, dalam: number, atas: number, bawah: number, iris: number): MataLayar => {
    const c = { x: (p[luar].x + p[dalam].x + p[atas].x + p[bawah].x) / 4, y: (p[luar].y + p[dalam].y + p[atas].y + p[bawah].y) / 4 };
    const lebar = jarak(p[luar], p[dalam]) || 1;
    return { c, lebar, buka: jarak(p[atas], p[bawah]) / lebar, iris: p[iris] ?? c };
  };
  const a = satu(33, 133, 159, 145, 468);
  const b = satu(263, 362, 386, 374, 473);
  return keLokal(j.bingkai, a.c).a < keLokal(j.bingkai, b.c).a ? [a, b] : [b, a];
}

/** Bukaan mulut (tinggi ÷ lebar): 0 tertutup, ±0,5 mangap lebar. */
function bukaMulut(j: JejakWajah) {
  const p = j.titik;
  return Math.max(jarak(p[13], p[14]) / (jarak(p[61], p[291]) || 1), (j.ekspresi.jawOpen ?? 0) * 0.7);
}

/** Tulisan stiker tebal bergaris putih & hitam, isi gradasi. */
function teksStiker(ctx: Ctx, teks: string, x: number, y: number, ukuran: number, rot: number, alfa: number, atas: string, bawah: string) {
  if (alfa <= 0.01 || ukuran < 2) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha *= alfa;
  ctx.font = `900 ${ukuran}px ${FONT_JUDUL}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = ukuran * 0.34;
  ctx.strokeStyle = '#fff';
  ctx.strokeText(teks, 0, 0);
  ctx.lineWidth = ukuran * 0.16;
  ctx.strokeStyle = '#1a0612';
  ctx.strokeText(teks, 0, 0);
  const g = ctx.createLinearGradient(0, -ukuran * 0.5, 0, ukuran * 0.5);
  g.addColorStop(0, atas);
  g.addColorStop(1, bawah);
  ctx.fillStyle = g;
  ctx.fillText(teks, 0, 0);
  ctx.restore();
}

/** Kilap bintang empat sudut. */
function kilap(ctx: Ctx, x: number, y: number, r: number, alfa: number, warna = '#fff6fb') {
  if (alfa <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha *= alfa;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(0, 0, r, 0);
  ctx.quadraticCurveTo(0, 0, 0, r);
  ctx.quadraticCurveTo(0, 0, -r, 0);
  ctx.quadraticCurveTo(0, 0, 0, -r);
  ctx.fillStyle = warna;
  ctx.fill();
  ctx.restore();
}

// ---------- status per wajah ----------

interface Bola {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

interface StatusMeme {
  id: string;
  versi: number;
  /** Bola mata boneka (satuan jari-jari mata). */
  bola: [Bola, Bola];
  pusatLalu: [Titik | null, Titik | null];
  kecLalu: [Titik | null, Titik | null];
  /** Waktu kacamata santuy mulai jatuh. */
  jatuh: number;
  alisNaik: boolean;
  mangap: boolean;
  /** Waktu tulisan FREEKITIWW!! terakhir. */
  semburan: number;
  pop: { teks: string; t0: number; a: number; b: number; rot: number }[];
  popBerikut: number;
  /** Kekuatan laser yang dihaluskan. */
  laser: number;
  /** Air mata yang sedang mengalir & butir yang jatuh. */
  air: AirMata[];
  airBerikut: [number, number];
  butir: Butir[];
  /** Butir lelehan yang jatuh & putaran terakhir tiap tetesan. */
  leleh: ButirLeleh[];
  lelehSiklus: number[];
}

interface AirMata {
  /** 0 = mata kiri layar. */
  mata: number;
  /** Letak awal di kelopak bawah (0 = sudut luar, 1 = sudut dalam). */
  u: number;
  t0: number;
  /** Kecepatan mengalir (satuan ukuran wajah per detik). */
  laju: number;
  goyang: number;
  /** Panjang lintasan relatif (sebagian berhenti di pipi). */
  akhir: number;
  /** Waktu sampai ujung lintasan (−1 = masih mengalir). */
  tiba: number;
}

interface Butir {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  umur: number;
}

interface ButirLeleh {
  x: number;
  y: number;
  vy: number;
  r: number;
  /** Asal piksel kulit (titik di atas rahang). */
  sx: number;
  sy: number;
  umur: number;
}

/** Dinaikkan saat filter dipilih ulang: animasi semua wajah mulai dari awal. */
let versi = 0;

function status(j: JejakWajah, id: string, waktu: number): StatusMeme {
  let st = j.data.get('meme') as StatusMeme | undefined;
  if (!st || st.id !== id || st.versi !== versi) {
    st = {
      id,
      versi,
      bola: [
        { x: 0, y: 0.3, vx: 0, vy: 0 },
        { x: 0, y: 0.3, vx: 0, vy: 0 },
      ],
      pusatLalu: [null, null],
      kecLalu: [null, null],
      jatuh: waktu,
      alisNaik: false,
      mangap: false,
      semburan: -99,
      pop: [],
      popBerikut: waktu + 0.5,
      laser: 0,
      air: [],
      airBerikut: [waktu, waktu + 0.45],
      butir: [],
      leleh: [],
      lelehSiklus: [],
    };
    j.data.set('meme', st);
  }
  return st;
}

// ---------- 🥔 Kepala Kentang ----------

/** Lubang mata & mulut (elips) untuk wajah tempelan: tetap terbuka walau mata terpejam. */
function lubangWajah(j: JejakWajah) {
  const p = j.titik;
  const s = j.bingkai.s;
  const rot = sudutBingkai(j.bingkai);
  const daftar = mataLayar(j).map((m) => ({ c: m.c, rx: 0.78 * m.lebar, ry: Math.max(0.36 * m.lebar, 0.95 * m.buka * m.lebar + 0.025 * s), rot }));
  daftar.push({
    c: lerp(p[0], p[17], 0.5),
    rx: 0.62 * jarak(p[61], p[291]),
    ry: Math.max(0.5 * jarak(p[0], p[17]), 0.5 * jarak(p[0], p[17]) + (j.ekspresi.jawOpen ?? 0) * 0.1 * s) + 0.035 * s,
    rot,
  });
  return daftar;
}

const BINTIK_KENTANG: [number, number, number][] = [
  [-0.58, 0.42, 1],
  [0.52, 0.55, 0.8],
  [-0.66, -0.12, 0.9],
  [0.64, -0.2, 1.1],
  [0.12, 0.78, 0.7],
  [-0.32, -0.78, 0.9],
  [0.38, -0.74, 0.8],
  [-0.2, 0.66, 0.6],
];

function kentang(ctx: Ctx, j: JejakWajah) {
  const f = j.bingkai;
  const s = f.s;
  const c = keDunia(f, 0, 0.1);
  const rx = 0.68 * s;
  const ry = 0.86 * s;
  const ukuran = Math.ceil(2 * ry * 1.1 + 0.2 * s);
  const x0 = Math.floor(c.x - ukuran / 2);
  const y0 = Math.floor(c.y - ukuran / 2);
  const { kv, g } = lapisan(0, ukuran, ukuran);
  g.translate(-x0, -y0);
  const bentuk = (t: number) => 1 + 0.045 * Math.sin(3 * t + 0.7) + 0.03 * Math.sin(5 * t + 2.1) + 0.018 * Math.sin(8 * t + 4);
  const jalur = () => {
    for (let i = 0; i < 64; i++) {
      const t = (i / 64) * TAU;
      const r = bentuk(t);
      const q = lokal(f, c, rx * r * Math.cos(t), ry * r * Math.sin(t));
      if (i) g.lineTo(q.x, q.y);
      else g.moveTo(q.x, q.y);
    }
    g.closePath();
  };
  g.beginPath();
  jalur();
  const sorot = lokal(f, c, -0.25 * s, 0.35 * s);
  const gr = g.createRadialGradient(sorot.x, sorot.y, 0.05 * s, c.x, c.y, ry * 1.05);
  gr.addColorStop(0, '#f2d6a0');
  gr.addColorStop(0.45, '#d4a664');
  gr.addColorStop(0.85, '#a9763d');
  gr.addColorStop(1, '#7c5126');
  g.fillStyle = gr;
  g.fill();
  g.save();
  g.clip();
  // Bintik kulit kentang & "mata" tunas.
  for (let i = 0; i < 46; i++) {
    const q = lokal(f, c, (acakTetap(i) * 2 - 1) * 0.92 * rx, (acakTetap(i + 50) * 2 - 1) * 0.92 * ry);
    g.beginPath();
    g.arc(q.x, q.y, (0.004 + 0.007 * acakTetap(i + 100)) * s, 0, TAU);
    g.fillStyle = 'rgba(96,58,24,0.32)';
    g.fill();
  }
  const rot = sudutBingkai(f);
  for (const [a, b, k] of BINTIK_KENTANG) {
    const q = lokal(f, c, a * rx, b * ry);
    g.beginPath();
    g.ellipse(q.x, q.y, 0.032 * s * k, 0.02 * s * k, rot + a, 0, TAU);
    g.fillStyle = 'rgba(245,220,170,0.55)';
    g.fill();
    g.beginPath();
    g.ellipse(q.x, q.y + 0.004 * s, 0.018 * s * k, 0.01 * s * k, rot + a, 0, TAU);
    g.fillStyle = 'rgba(82,46,16,0.75)';
    g.fill();
  }
  g.restore();
  // Bibir lubang lebih gelap (kesan potongan), lalu lubangnya.
  const lubang = lubangWajah(j);
  for (const l of lubang) {
    g.beginPath();
    g.ellipse(l.c.x, l.c.y, l.rx * 1.06, l.ry * 1.1, l.rot, 0, TAU);
    g.lineWidth = 0.022 * s;
    g.strokeStyle = 'rgba(86,48,16,0.6)';
    g.stroke();
  }
  for (const l of lubang) isiLembut(g, () => g.ellipse(l.c.x, l.c.y, l.rx, l.ry, l.rot, 0, TAU), '#fff', 0.012 * s, 'destination-out');
  ctx.drawImage(kv, 0, 0, ukuran, ukuran, x0, y0, ukuran, ukuran);
}

// ---------- 😃 Muka Emoji ----------

function mukaEmoji(ctx: Ctx, j: JejakWajah) {
  const f = j.bingkai;
  const p = j.titik;
  const s = f.s;
  const e = j.ekspresi;
  const rot = sudutBingkai(f);
  const c = keDunia(f, 0, 0.05);
  const R = 0.66 * s;
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(c.x, c.y, R * 0.97, R * 1.04, rot, 0, TAU);
  const sorot = keDunia(f, -0.22, 0.34);
  const gr = ctx.createRadialGradient(sorot.x, sorot.y, 0.04 * s, c.x, c.y, R * 1.05);
  gr.addColorStop(0, '#fff4ad');
  gr.addColorStop(0.35, '#ffdc40');
  gr.addColorStop(0.85, '#f8b91d');
  gr.addColorStop(1, '#e8990c');
  ctx.fillStyle = gr;
  ctx.fill();
  ctx.lineWidth = 0.014 * s;
  ctx.strokeStyle = '#d4840a';
  ctx.stroke();

  const senyum = ((e.mouthSmileLeft ?? 0) + (e.mouthSmileRight ?? 0)) / 2;
  const cemberut = ((e.mouthFrownLeft ?? 0) + (e.mouthFrownRight ?? 0)) / 2;
  const alisNaik = e.browInnerUp ?? 0;
  const alisTurun = ((e.browDownLeft ?? 0) + (e.browDownRight ?? 0)) / 2;
  const monyong = e.mouthPucker ?? 0;
  const atas = f.atas;
  const naikkan = (t: Titik, k: number): Titik => ({ x: t.x + atas.x * k * s, y: t.y + atas.y * k * s });

  // Pipi merona saat tersenyum.
  if (senyum > 0.3) {
    for (const i of [205, 425]) {
      const t = lerp(p[i], c, 0.1);
      const pr = ctx.createRadialGradient(t.x, t.y, 0, t.x, t.y, 0.1 * s);
      pr.addColorStop(0, `rgba(255,96,120,${klem((senyum - 0.3) * 1.1, 0, 0.6)})`);
      pr.addColorStop(1, 'rgba(255,96,120,0)');
      ctx.fillStyle = pr;
      ctx.fillRect(t.x - 0.1 * s, t.y - 0.1 * s, 0.2 * s, 0.2 * s);
    }
  }

  // Mata: oval cokelat tua; pejam = garis lengkung; tersenyum lebar = "^ ^".
  const ketawa = senyum > 0.7;
  for (const m of mataLayar(j)) {
    const bukaan = klem((m.buka - 0.08) / 0.18, 0, 1.6);
    const lebar = 0.062 * s;
    const tinggi = 0.095 * s * (0.55 + 0.45 * Math.min(1, bukaan)) * (1 + 0.3 * Math.max(0, bukaan - 1));
    ctx.save();
    ctx.translate(m.c.x, m.c.y);
    ctx.rotate(rot);
    ctx.lineCap = 'round';
    if (bukaan < 0.25 || ketawa) {
      ctx.beginPath();
      if (ketawa) {
        ctx.moveTo(-lebar * 1.1, 0.025 * s);
        ctx.quadraticCurveTo(0, -0.075 * s, lebar * 1.1, 0.025 * s);
      } else {
        ctx.moveTo(-lebar * 1.1, 0);
        ctx.quadraticCurveTo(0, 0.045 * s, lebar * 1.1, 0);
      }
      ctx.lineWidth = 0.026 * s;
      ctx.strokeStyle = '#5b3200';
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.ellipse(0, 0, lebar, tinggi, 0, 0, TAU);
      ctx.fillStyle = '#4a2a00';
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(-lebar * 0.3, -tinggi * 0.42, lebar * 0.32, tinggi * 0.22, -0.4, 0, TAU);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fill();
    }
    ctx.restore();
  }

  // Alis: ikut terangkat / mengerut.
  ctx.lineCap = 'round';
  for (const [dalam, tengah, luar] of [
    [107, 105, 70],
    [336, 334, 300],
  ]) {
    const naik = 0.035 + alisNaik * 0.06;
    const a = naikkan(p[luar], naik - alisNaik * 0.01);
    const b = naikkan(p[tengah], naik + 0.02);
    const d = naikkan(p[dalam], naik - alisTurun * 0.05 + alisNaik * 0.015);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(b.x, b.y, d.x, d.y);
    ctx.lineWidth = 0.024 * s;
    ctx.strokeStyle = '#6b3a00';
    ctx.stroke();
  }

  // Mulut.
  const pm = lerp(p[13], p[14], 0.5);
  const lebarM = jarak(p[61], p[291]) * 0.62;
  const buka = bukaMulut(j);
  const lengkung = (senyum - cemberut) * 0.07 * s;
  ctx.save();
  ctx.translate(pm.x, pm.y);
  ctx.rotate(rot);
  ctx.lineJoin = 'round';
  if (monyong > 0.55 && buka < 0.2) {
    ctx.beginPath();
    ctx.ellipse(0, 0, 0.045 * s, 0.055 * s, 0, 0, TAU);
    ctx.lineWidth = 0.022 * s;
    ctx.strokeStyle = '#5b3200';
    ctx.stroke();
  } else if (buka > 0.12) {
    const h = Math.max(jarak(p[13], p[14]), buka * lebarM) * 1.25;
    const jalur = () => {
      ctx.beginPath();
      ctx.moveTo(-lebarM, -lengkung);
      ctx.quadraticCurveTo(0, -h * 0.3 + lengkung * 0.3, lebarM, -lengkung);
      ctx.quadraticCurveTo(0, h * 1.6, -lebarM, -lengkung);
      ctx.closePath();
    };
    jalur();
    ctx.fillStyle = '#5a2605';
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#fff';
    ctx.fillRect(-lebarM, -h, lebarM * 2, h * 0.95);
    ctx.beginPath();
    ctx.ellipse(0, h * 0.75, lebarM * 0.55, h * 0.42, 0, 0, TAU);
    ctx.fillStyle = '#ff6f7d';
    ctx.fill();
    ctx.restore();
    jalur();
    ctx.lineWidth = 0.014 * s;
    ctx.strokeStyle = '#5b3200';
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(-lebarM, -lengkung);
    ctx.quadraticCurveTo(0, lengkung * 1.6, lebarM, -lengkung);
    ctx.lineCap = 'round';
    ctx.lineWidth = 0.026 * s;
    ctx.strokeStyle = '#5b3200';
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
}

// ---------- 👀 Mata Melotot (mata boneka goyang) ----------

const GRAVITASI = 90;

function mataMelotot(ctx: Ctx, j: JejakWajah, st: StatusMeme, dt: number) {
  const s = j.bingkai.s;
  const rot = sudutBingkai(j.bingkai);
  const R = 0.17 * s;
  const kulit = warnaKulitDasar(j);
  mataLayar(j).forEach((m, i) => {
    const pusat = { x: m.c.x, y: m.c.y - 0.01 * s };
    // Fisika bola mata (satuan R): gravitasi ke bawah layar + inersia saat kepala bergerak.
    const b = st.bola[i];
    const lalu = st.pusatLalu[i];
    let ax = 0;
    let ay = 0;
    if (lalu && dt > 0 && dt < 0.2) {
      const v = { x: (pusat.x - lalu.x) / dt / R, y: (pusat.y - lalu.y) / dt / R };
      const kl = st.kecLalu[i];
      if (kl) {
        ax = klem((v.x - kl.x) / dt, -500, 500);
        ay = klem((v.y - kl.y) / dt, -500, 500);
      }
      st.kecLalu[i] = v;
    } else st.kecLalu[i] = null;
    st.pusatLalu[i] = pusat;
    const BATAS = 0.42;
    const langkah = Math.min(dt, 0.1);
    const n = Math.max(1, Math.ceil(langkah * 240));
    for (let k = 0; k < n; k++) {
      const h = langkah / n;
      b.vx += (-ax - b.vx * 1.8) * h;
      b.vy += (GRAVITASI - ay - b.vy * 1.8) * h;
      b.x += b.vx * h;
      b.y += b.vy * h;
      const d = Math.hypot(b.x, b.y);
      if (d > BATAS) {
        const nx = b.x / d;
        const ny = b.y / d;
        b.x = nx * BATAS;
        b.y = ny * BATAS;
        const vn = b.vx * nx + b.vy * ny;
        if (vn > 0) {
          b.vx = (b.vx - 1.55 * vn * nx) * 0.94;
          b.vy = (b.vy - 1.55 * vn * ny) * 0.94;
        }
      }
    }

    ctx.save();
    ctx.beginPath();
    ctx.arc(pusat.x, pusat.y, R, 0, TAU);
    const gr = ctx.createRadialGradient(pusat.x - R * 0.3, pusat.y - R * 0.35, R * 0.1, pusat.x, pusat.y, R);
    gr.addColorStop(0, '#ffffff');
    gr.addColorStop(0.7, '#f1f1f3');
    gr.addColorStop(1, '#c9c9cf');
    ctx.fillStyle = gr;
    ctx.fill();
    ctx.restore();
    ctx.beginPath();
    ctx.arc(pusat.x, pusat.y, R, 0, TAU);
    ctx.lineWidth = 0.008 * s;
    ctx.strokeStyle = 'rgba(60,60,70,0.6)';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(pusat.x + b.x * R, pusat.y + b.y * R, R * 0.5, 0, TAU);
    ctx.fillStyle = '#0d0d10';
    ctx.fill();
    // Kelopak ikut menutup saat mata asli berkedip.
    const tutup = klem((0.16 - m.buka) / 0.09, 0, 1);
    if (tutup > 0.02) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(pusat.x, pusat.y, R * 1.01, 0, TAU);
      ctx.clip();
      ctx.translate(pusat.x, pusat.y);
      ctx.rotate(rot);
      const kg = ctx.createLinearGradient(0, -R, 0, -R + 2 * R * tutup);
      kg.addColorStop(0, css(kulit, 1.05));
      kg.addColorStop(1, css(kulit, 0.82));
      ctx.fillStyle = kg;
      ctx.fillRect(-R * 1.1, -R * 1.1, R * 2.2, R * 0.1 + 2 * R * tutup);
      ctx.fillStyle = '#2a1a14';
      ctx.fillRect(-R * 1.1, -R + 2 * R * tutup - 0.006 * s, R * 2.2, 0.012 * s);
      ctx.restore();
    }
    // Kubah plastik mengilap.
    ctx.beginPath();
    ctx.ellipse(pusat.x - R * 0.38, pusat.y - R * 0.42, R * 0.28, R * 0.15, -0.6, 0, TAU);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fill();
  });
}

// ---------- 👴 Kakek: keriput, kantung mata, alis putih ----------

function kerutan(ctx: Ctx, j: JejakWajah) {
  const f = j.bingkai;
  const p = j.titik;
  const s = f.s;
  const at = f.atas;
  const kn = f.kanan;
  const geser = (t: Titik, a: number, b: number): Titik => ({ x: t.x + (kn.x * a + at.x * b) * s, y: t.y + (kn.y * a + at.y * b) * s });
  // Lipatan kulit = lekukan gelap (dikalikan) + tepi atas yang sedikit terang ("soft-light": relatif terhadap kulit
  // asli, jadi tetap pas di kulit terang/gelap & cahaya redup). Diburamkan tipis supaya tidak seperti coretan.
  const garis = (t: Titik[], tebal: number, kuat: number) => {
    ctx.beginPath();
    kurva(ctx, t);
    ctx.globalCompositeOperation = 'multiply';
    ctx.lineWidth = tebal * 2.4 * s;
    ctx.strokeStyle = `rgba(150,108,92,${kuat * 0.28})`;
    ctx.stroke();
    ctx.lineWidth = tebal * 0.9 * s;
    ctx.strokeStyle = `rgba(128,82,68,${kuat * 0.75})`;
    ctx.stroke();
    ctx.globalCompositeOperation = 'soft-light';
    ctx.beginPath();
    kurva(
      ctx,
      t.map((x) => geser(x, 0, -tebal * 1.3)),
    );
    ctx.lineWidth = tebal * 1.2 * s;
    ctx.strokeStyle = `rgba(255,255,255,${kuat * 0.6})`;
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
  };
  ctx.save();
  if ('filter' in ctx) ctx.filter = `blur(${Math.max(0.5, 0.0035 * s).toFixed(1)}px)`;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Dahi: tiga garis bergelombang di antara alis dan garis rambut.
  const alis = keLokal(f, lerp(p[105], p[334], 0.5)).b;
  const dahi = keLokal(f, p[10]).b;
  [0.3, 0.52, 0.74].forEach((k, n) => {
    const t: Titik[] = [];
    const lebar = n === 1 ? 0.3 : 0.25;
    for (let i = 0; i <= 8; i++) {
      const a = -lebar + (2 * lebar * i) / 8;
      t.push(keDunia(f, a, alis + (dahi - alis) * k + 0.01 * Math.sin(a * 14 + n * 9) - 0.25 * a * a));
    }
    garis(t, 0.0065, 0.75);
  });
  // Kerut di antara alis.
  for (const sisi of [-1, 1]) {
    const pangkal = keDunia(f, sisi * 0.03, alis - 0.02);
    garis([pangkal, keDunia(f, sisi * 0.035, alis + 0.03), keDunia(f, sisi * 0.028, alis + 0.07)], 0.005, 0.6);
  }
  // Kaki gagak di sudut luar mata, kantung mata, garis senyum, garis marionet.
  const tengahA = keLokal(f, p[1]).a;
  for (const [luar, bawah] of [
    [33, [7, 163, 144, 145, 153, 154]],
    [263, [249, 390, 373, 374, 380, 381]],
  ] as const) {
    const sisi = keLokal(f, p[luar]).a > tengahA ? 1 : -1;
    for (const k of [-1, 0, 1]) {
      const awal = geser(p[luar], sisi * 0.025, k * 0.022);
      const sd = k * 0.38;
      const ujung = geser(awal, sisi * 0.075 * Math.cos(sd), 0.075 * Math.sin(sd));
      garis([awal, lerp(awal, ujung, 0.5), ujung], 0.005, 0.65);
    }
    garis(
      bawah.map((i, n) => geser(p[i], 0, -(0.035 + 0.018 * Math.sin((Math.PI * n) / (bawah.length - 1))))),
      0.006,
      0.6,
    );
  }
  for (const [cuping, sudut] of [
    [129, 61],
    [358, 291],
  ] as const) {
    const sisi = keLokal(f, p[sudut]).a > tengahA ? 1 : -1;
    const awal = geser(p[cuping], sisi * 0.025, 0.005);
    const ujung = geser(p[sudut], sisi * 0.035, -0.035);
    const tengah = geser(lerp(awal, ujung, 0.5), sisi * 0.035, 0);
    garis([awal, tengah, ujung], 0.009, 0.85);
    const m0 = geser(p[sudut], sisi * 0.018, -0.02);
    garis([m0, geser(m0, sisi * 0.012, -0.06), geser(m0, sisi * 0.02, -0.12)], 0.007, 0.6);
  }
  // Bintik usia samar di pelipis & pipi atas.
  ctx.globalCompositeOperation = 'multiply';
  for (let i = 0; i < 9; i++) {
    const sisi = i % 2 ? 1 : -1;
    const t = keDunia(f, sisi * (0.22 + 0.12 * acakTetap(i + 300)), -0.05 + 0.3 * acakTetap(i + 310));
    const r = (0.012 + 0.012 * acakTetap(i + 320)) * s;
    const gr = ctx.createRadialGradient(t.x, t.y, 0, t.x, t.y, r);
    gr.addColorStop(0, 'rgba(150,100,70,0.22)');
    gr.addColorStop(1, 'rgba(150,100,70,0)');
    ctx.fillStyle = gr;
    ctx.fillRect(t.x - r, t.y - r, 2 * r, 2 * r);
  }
  ctx.globalCompositeOperation = 'source-over';
  // Alis memutih: helai-helai tipis.
  for (const [atasI, bawahI] of [
    [[107, 66, 105, 63, 70], [55, 65, 52, 53, 46]],
    [[336, 296, 334, 293, 300], [285, 295, 282, 283, 276]],
  ] as const) {
    const sisi = keLokal(f, p[atasI[4]]).a > keLokal(f, p[atasI[0]]).a ? 1 : -1;
    for (let i = 0; i < 16; i++) {
      const u = (i / 15) * 4;
      const n = Math.min(3, Math.floor(u));
      const tt = u - n;
      const tengah = lerp(lerp(p[atasI[n]], p[bawahI[n]], 0.5), lerp(p[atasI[n + 1]], p[bawahI[n + 1]], 0.5), tt);
      const goyang = (acakTetap(i) - 0.5) * 0.012;
      const a = geser(tengah, -sisi * 0.008, goyang - 0.006);
      const b = geser(tengah, sisi * 0.02, goyang + 0.012);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineWidth = 0.0045 * s;
      ctx.strokeStyle = 'rgba(244,244,244,0.55)';
      ctx.stroke();
    }
  }
  ctx.restore();
}

// ---------- 🤡 Badut ----------

function catBadut(ctx: Ctx, j: JejakWajah) {
  const f = j.bingkai;
  const p = j.titik;
  const s = f.s;
  const rot = sudutBingkai(f);
  const { x0, y0, w, h } = batas(p, OVAL, 0.15 * s);
  if (w < 4 || h < 4) return;
  const { kv, g } = lapisan(1, w, h);
  g.translate(-x0, -y0);
  const at = f.atas;
  const kn = f.kanan;
  const geser = (t: Titik, a: number, b: number): Titik => ({ x: t.x + (kn.x * a + at.x * b) * s, y: t.y + (kn.y * a + at.y * b) * s });
  isiLembut(g, () => poligon(g, p, OVAL, 0.985), '#fbfbf7', 0.03 * s);
  const mata = mataLayar(j);
  // Berlian biru tegak di tiap mata.
  for (const m of mata) {
    const t = [geser(m.c, 0, 0.17), geser(m.c, 0.075, 0), geser(m.c, 0, -0.17), geser(m.c, -0.075, 0)];
    g.beginPath();
    t.forEach((x, i) => (i ? g.lineTo(x.x, x.y) : g.moveTo(x.x, x.y)));
    g.closePath();
    g.fillStyle = '#2f6bff';
    g.fill();
  }
  // Alis lengkung tinggi.
  g.lineCap = 'round';
  for (const [luar, tengah, dalam] of [
    [70, 105, 107],
    [300, 334, 336],
  ]) {
    const a = geser(p[luar], 0, 0.06);
    const b = geser(p[tengah], 0, 0.12);
    const d = geser(p[dalam], 0, 0.07);
    g.beginPath();
    g.moveTo(a.x, a.y);
    g.quadraticCurveTo(b.x, b.y, d.x, d.y);
    g.lineWidth = 0.02 * s;
    g.strokeStyle = '#1a1a1a';
    g.stroke();
  }
  // Senyum merah lebar sampai ke pipi.
  isiLembut(g, () => poligon(g, p, BIBIR_LUAR, 1.45), '#e3192f', 0.006 * s);
  const tengahA = keLokal(f, p[1]).a;
  for (const i of [61, 291]) {
    const sisi = keLokal(f, p[i]).a > tengahA ? 1 : -1;
    const ujung = geser(p[i], sisi * 0.1, 0.075);
    const kendali = geser(p[i], sisi * 0.075, 0);
    g.beginPath();
    g.moveTo(p[i].x, p[i].y);
    g.quadraticCurveTo(kendali.x, kendali.y, ujung.x, ujung.y);
    g.lineWidth = 0.05 * s;
    g.strokeStyle = '#e3192f';
    g.stroke();
  }
  // Mata & rongga mulut tetap asli.
  for (const m of mata) {
    isiLembut(
      g,
      () => g.ellipse(m.c.x, m.c.y, 0.62 * m.lebar, Math.max(0.3 * m.lebar, 0.8 * m.buka * m.lebar + 0.012 * s), rot, 0, TAU),
      '#fff',
      0.008 * s,
      'destination-out',
    );
  }
  isiLembut(g, () => poligon(g, p, BIBIR_DALAM), '#fff', 0.004 * s, 'destination-out');
  // Poni & rambut yang jatuh ke wajah tetap terlihat di atas cat.
  const seg = maskerSegmen();
  const sb = sumberVideo();
  if (seg && sb) {
    g.globalCompositeOperation = 'destination-out';
    gambarMasker(g, seg.rambut, sb.W, sb.H);
    gambarMasker(g, seg.rambut, sb.W, sb.H);
    g.globalCompositeOperation = 'source-over';
  }
  ctx.save();
  ctx.globalAlpha = 0.9;
  ctx.drawImage(kv, 0, 0, w, h, x0, y0, w, h);
  ctx.restore();
}

// ---------- 🧟 Zombi: bekas jahitan & retakan ----------

function jahitanZombi(ctx: Ctx, j: JejakWajah) {
  const f = j.bingkai;
  const p = j.titik;
  const s = f.s;
  const at = f.atas;
  const kn = f.kanan;
  const geser = (t: Titik, a: number, b: number): Titik => ({ x: t.x + (kn.x * a + at.x * b) * s, y: t.y + (kn.y * a + at.y * b) * s });
  const pipi = keLokal(f, p[425]).a > keLokal(f, p[205]).a ? p[425] : p[205];
  const A = geser(pipi, -0.07, 0.12);
  const K = geser(pipi, 0.02, 0);
  const B = geser(pipi, 0.08, -0.13);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(A.x, A.y);
  ctx.quadraticCurveTo(K.x, K.y, B.x, B.y);
  ctx.lineWidth = 0.024 * s;
  ctx.strokeStyle = 'rgba(122,32,46,0.5)';
  ctx.stroke();
  ctx.lineWidth = 0.008 * s;
  ctx.strokeStyle = 'rgba(62,10,20,0.85)';
  ctx.stroke();
  for (let i = 1; i <= 6; i++) {
    const t = i / 7;
    const q = { x: (1 - t) * (1 - t) * A.x + 2 * t * (1 - t) * K.x + t * t * B.x, y: (1 - t) * (1 - t) * A.y + 2 * t * (1 - t) * K.y + t * t * B.y };
    const tg = { x: 2 * (1 - t) * (K.x - A.x) + 2 * t * (B.x - K.x), y: 2 * (1 - t) * (K.y - A.y) + 2 * t * (B.y - K.y) };
    const l = Math.hypot(tg.x, tg.y) || 1;
    const u = { x: tg.x / l, y: tg.y / l };
    const n = { x: -u.y, y: u.x };
    for (const k of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(q.x - n.x * 0.03 * s - u.x * k * 0.012 * s, q.y - n.y * 0.03 * s - u.y * k * 0.012 * s);
      ctx.lineTo(q.x + n.x * 0.03 * s + u.x * k * 0.012 * s, q.y + n.y * 0.03 * s + u.y * k * 0.012 * s);
      ctx.lineWidth = 0.007 * s;
      ctx.strokeStyle = '#1b1012';
      ctx.stroke();
    }
  }
  // Retakan di dahi.
  const dahi = keLokal(f, p[10]).b;
  ctx.beginPath();
  kurva(ctx, [
    keDunia(f, -0.2, dahi - 0.04),
    keDunia(f, -0.15, dahi - 0.09),
    keDunia(f, -0.18, dahi - 0.13),
    keDunia(f, -0.11, dahi - 0.18),
    keDunia(f, -0.13, dahi - 0.23),
  ]);
  ctx.lineWidth = 0.006 * s;
  ctx.strokeStyle = 'rgba(38,18,24,0.6)';
  ctx.stroke();
  ctx.restore();
}

// ---------- 😭 Prank Nangis: air mata bening sungguhan (pantulan & kilau), mata basah, hidung memerah ----------

const BAWAH_KA = [33, 7, 163, 144, 145, 153, 154, 155, 133];
const BAWAH_KI = [263, 249, 390, 373, 374, 380, 381, 382, 362];

/** Kelopak bawah kedua mata urut dari kiri layar, masing-masing dari sudut luar ke sudut dalam. */
function kelopakBawah(j: JejakWajah): [Titik[], Titik[]] {
  const p = j.titik;
  const ka = BAWAH_KA.map((i) => p[i]);
  const ki = BAWAH_KI.map((i) => p[i]);
  return keLokal(j.bingkai, p[33]).a < keLokal(j.bingkai, p[263]).a ? [ka, ki] : [ki, ka];
}

/** Titik pada garis patah t (0..1 sepanjang panjangnya). */
function sepanjang(t: Titik[], u: number): Titik {
  const k = klem(u, 0, 1) * (t.length - 1);
  const i = Math.min(t.length - 2, Math.floor(k));
  return lerp(t[i], t[i + 1], k - i);
}

/** Lensa air: potongan video di bawahnya diperbesar sedikit (seperti dilihat lewat butir air) + kilau & tepi gelap. */
function butirAir(ctx: Ctx, c: Titik, rx: number, ry: number, rot: number, cahaya: Titik, alfa: number) {
  const sb = sumberVideo();
  if (alfa <= 0.02) return;
  ctx.save();
  ctx.globalAlpha *= alfa;
  ctx.beginPath();
  ctx.ellipse(c.x, c.y, rx, ry, rot, 0, TAU);
  ctx.save();
  ctx.clip();
  const r = Math.max(rx, ry);
  if (sb) ctx.drawImage(sb.kv, c.x - r * 0.72, c.y - r * 0.72, r * 1.44, r * 1.44, c.x - r, c.y - r, r * 2, r * 2);
  // Tepi butir gelap di sisi yang membelakangi cahaya, bagian tengah sedikit lebih terang (cahaya terfokus).
  const gr = ctx.createRadialGradient(c.x + cahaya.x * r * 0.3, c.y + cahaya.y * r * 0.3, 0, c.x, c.y, r * 1.05);
  gr.addColorStop(0, 'rgba(255,255,255,0.12)');
  gr.addColorStop(0.6, 'rgba(255,255,255,0)');
  gr.addColorStop(1, 'rgba(0,0,0,0.38)');
  ctx.fillStyle = gr;
  ctx.fillRect(c.x - r * 1.1, c.y - r * 1.1, r * 2.2, r * 2.2);
  ctx.restore();
  // Kilau utama menghadap cahaya + pantulan lemah di seberangnya.
  ctx.beginPath();
  ctx.ellipse(c.x + cahaya.x * r * 0.42, c.y + cahaya.y * r * 0.42, r * 0.3, r * 0.18, rot + 0.6, 0, TAU);
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(c.x - cahaya.x * r * 0.5, c.y - cahaya.y * r * 0.5, r * 0.22, r * 0.1, rot + 0.6, 0, TAU);
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.fill();
  ctx.restore();
}

function airMataNyata(ctx: Ctx, j: JejakWajah, st: StatusMeme, waktu: number, dt: number) {
  const p = j.titik;
  const f = j.bingkai;
  const s = f.s;
  const sb = sumberVideo();
  const ac = arahCahaya(j);
  const cahaya = { x: ac.x, y: ac.y };
  const kelopak = kelopakBawah(j);
  const bDagu = keLokal(f, p[152]).b;
  const tengahA = keLokal(f, p[1]).a;

  // Lahirkan air mata baru bergantian kiri-kanan.
  for (const mata of [0, 1]) {
    if (waktu < st.airBerikut[mata]) continue;
    if (st.air.filter((a) => a.mata === mata).length < 4) {
      st.air.push({ mata, u: 0.35 + 0.4 * Math.random(), t0: waktu, laju: 0.21 + 0.12 * Math.random(), goyang: Math.random() * 10, akhir: 0.55 + 0.45 * Math.random(), tiba: -1 });
    }
    st.airBerikut[mata] = waktu + 1.5 + Math.random() * 1.6;
  }

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  st.air = st.air.filter((a) => a.tiba < 0 || waktu - a.tiba < 3);
  for (const a of st.air) {
    const lid = kelopak[a.mata];
    const awal = keLokal(f, sepanjang(lid, a.u));
    const sisiLuar = Math.sign(awal.a - tengahA) || 1;
    const panjangMaks = Math.max(0.1, (awal.b - bDagu - 0.12) * a.akhir);
    const umur = waktu - a.t0;
    let d = a.laju * (umur + (0.15 * Math.sin(umur * 2.3 + a.goyang)) / 2.3);
    if (d >= panjangMaks) {
      d = panjangMaks;
      if (a.tiba < 0) {
        a.tiba = waktu;
        // Butir lepas dari ujung lintasan bila sampai rahang.
        if (a.akhir > 0.8) {
          const u = keDunia(f, awal.a + sisiLuar * (0.03 * d + 0.03 * d * d), awal.b - 0.012 - d);
          st.butir.push({ x: u.x, y: u.y, vx: 0, vy: 0.2 * s, r: 0.013 * s, umur: 0 });
        }
      }
    }
    if (d < 0.004) continue;
    const kering = a.tiba < 0 ? 1 : klem(1 - (waktu - a.tiba) / 3, 0, 1);
    const N = Math.max(3, Math.ceil(d / 0.015));
    const titik: Titik[] = [];
    for (let i = 0; i <= N; i++) {
      const di = (d * i) / N;
      titik.push(keDunia(f, awal.a + sisiLuar * (0.03 * di + 0.03 * di * di) + 0.006 * Math.sin(di * 9 + a.goyang), awal.b - 0.012 - di));
    }
    // Normal kiri-kanan tiap titik & lebar lintasan (sedikit melebar ke arah kepala butir).
    const kiri: Titik[] = [];
    const kanan: Titik[] = [];
    const normal: Titik[] = [];
    for (let i = 0; i <= N; i++) {
      const u = titik[Math.max(0, i - 1)];
      const v = titik[Math.min(N, i + 1)];
      const l = jarak(u, v) || 1;
      const n = { x: -(v.y - u.y) / l, y: (v.x - u.x) / l };
      const w = (0.0085 + 0.0045 * (i / N)) * s * (0.7 + 0.3 * kering);
      normal.push(n);
      kiri.push({ x: titik[i].x + n.x * w, y: titik[i].y + n.y * w });
      kanan.push({ x: titik[i].x - n.x * w, y: titik[i].y - n.y * w });
    }
    const jalur = () => {
      ctx.beginPath();
      kiri.forEach((t, i) => (i ? ctx.lineTo(t.x, t.y) : ctx.moveTo(t.x, t.y)));
      for (let i = kanan.length - 1; i >= 0; i--) ctx.lineTo(kanan[i].x, kanan[i].y);
      ctx.closePath();
    };
    // Lapisan air: kulit di bawahnya sedikit bergeser (pembiasan) & lebih gelap-basah.
    ctx.save();
    ctx.globalAlpha = kering;
    jalur();
    ctx.clip();
    if (sb) {
      const x0 = Math.min(...titik.map((t) => t.x)) - 0.03 * s;
      const y0 = Math.min(...titik.map((t) => t.y)) - 0.03 * s;
      const x1 = Math.max(...titik.map((t) => t.x)) + 0.03 * s;
      const y1 = Math.max(...titik.map((t) => t.y)) + 0.03 * s;
      const g = 0.004 * s;
      ctx.drawImage(sb.kv, x0 + cahaya.x * g, y0 + cahaya.y * g, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
    }
    ctx.fillStyle = 'rgba(70,30,30,0.1)';
    ctx.fillRect(-1e5, -1e5, 2e5, 2e5);
    ctx.restore();
    // Tepi gelap di sisi yang membelakangi cahaya, garis kilau putus-putus di sisi yang menghadap cahaya.
    const sisiCahaya = normal[0].x * cahaya.x + normal[0].y * cahaya.y > 0 ? 1 : -1;
    const tepi = (k: number) => titik.map((t, i) => ({ x: t.x + normal[i].x * k * sisiCahaya, y: t.y + normal[i].y * k * sisiCahaya }));
    ctx.beginPath();
    kurva(ctx, tepi(-0.01 * s));
    ctx.lineWidth = 0.003 * s;
    ctx.strokeStyle = `rgba(0,0,0,${0.16 * kering})`;
    ctx.stroke();
    const kilauT = tepi(0.004 * s);
    ctx.lineWidth = 0.0038 * s;
    for (let i = 0; i < N; i++) {
      const kuat = 0.5 + 0.5 * Math.sin(i * 1.7 + a.goyang * 3 + umur * 1.5);
      ctx.beginPath();
      ctx.moveTo(kilauT[i].x, kilauT[i].y);
      ctx.lineTo(kilauT[i + 1].x, kilauT[i + 1].y);
      ctx.strokeStyle = `rgba(255,255,255,${((0.18 + 0.55 * kuat * kuat) * kering).toFixed(3)})`;
      ctx.stroke();
    }
    // Kepala butir yang masih mengalir.
    if (a.tiba < 0) {
      const h = titik[N];
      const arahT = { x: h.x - titik[N - 1].x, y: h.y - titik[N - 1].y };
      butirAir(ctx, { x: h.x + arahT.x * 0.3, y: h.y + arahT.y * 0.3 }, 0.016 * s, 0.022 * s, Math.atan2(arahT.y, arahT.x) - Math.PI / 2, cahaya, 1);
    }
  }
  // Butir yang jatuh dari rahang.
  st.butir = st.butir.filter((b) => b.umur < 1.4 && b.y < ctx.canvas.height + 50);
  for (const b of st.butir) {
    b.umur += dt;
    b.vy += 3.2 * s * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    const regang = 1 + klem(b.vy / (6 * s), 0, 0.5);
    butirAir(ctx, b, b.r, b.r * regang, 0, cahaya, 1);
  }

  // Mata basah: genangan bening di kelopak bawah + titik kilau di iris.
  kelopak.forEach((lid, n) => {
    const t = lid.slice(1, -1).map((x) => ({ x: x.x + f.atas.x * 0.004 * s, y: x.y + f.atas.y * 0.004 * s }));
    ctx.beginPath();
    kurva(ctx, t);
    ctx.globalCompositeOperation = 'soft-light';
    ctx.lineWidth = 0.009 * s;
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    ctx.beginPath();
    kurva(ctx, t.slice(2, -2));
    ctx.lineWidth = 0.002 * s;
    ctx.strokeStyle = `rgba(255,255,255,${0.28 + 0.14 * Math.sin(waktu * 2.4 + n * 1.7)})`;
    ctx.stroke();
  });
  for (const m of mataLayar(j)) {
    if (m.buka < 0.14) continue;
    butirAir(ctx, { x: m.iris.x - 0.012 * s, y: m.iris.y - 0.012 * s }, 0.008 * s, 0.008 * s, 0, cahaya, 0.9);
    ctx.beginPath();
    ctx.arc(m.iris.x + 0.009 * s, m.iris.y + 0.007 * s, 0.005 * s, 0, TAU);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fill();
  }
  // Hidung memerah (dikalikan: tetap terlihat tekstur kulitnya).
  const h = lerp(p[4], p[2], 0.35);
  ctx.globalCompositeOperation = 'multiply';
  const gr = ctx.createRadialGradient(h.x, h.y, 0, h.x, h.y, 0.12 * s);
  gr.addColorStop(0, 'rgba(255,165,160,0.5)');
  gr.addColorStop(0.5, 'rgba(255,175,170,0.3)');
  gr.addColorStop(1, 'rgba(255,175,170,0)');
  ctx.fillStyle = gr;
  ctx.fillRect(h.x - 0.12 * s, h.y - 0.12 * s, 0.24 * s, 0.24 * s);
  ctx.restore();
}

// ---------- 🫠 Wajah Meleleh: kulit dagu benar-benar melar & menetes (dari piksel video sendiri) ----------

const RAHANG = [172, 136, 150, 149, 176, 148, 152, 377, 400, 378, 379, 365, 397];

function lelehan(tujuan: Ctx, j: JejakWajah, st: StatusMeme, waktu: number, dt: number) {
  const sb = sumberVideo();
  if (!sb) return;
  const f = j.bingkai;
  const p = j.titik;
  const s = f.s;
  // Tetesan jatuh ke bawah layar (gravitasi), sedikit mengikuti miringnya wajah.
  let tx = -f.atas.x * 0.45;
  let ty = -f.atas.y * 0.45 + 0.55;
  const tl = Math.hypot(tx, ty) || 1;
  tx /= tl;
  ty /= tl;
  const datar = { x: ty, y: -tx };
  const ac = arahCahaya(j);
  const kananCahaya = ac.x * datar.x + ac.y * datar.y > 0 ? 1 : -1;
  // Rahang di layar setelah ditarik efek lumer: hitung pergeseran yang sama dengan shader (dua kali iterasi balik).
  const dorong = doronganMeme(j, PER_ID.get('meleleh')!, waktu);
  const geser = (q: Titik): Titik => {
    let x = 0;
    let y = 0;
    for (const d of dorong) {
      const r = Math.hypot(q.x - d.x, q.y - d.y);
      if (r >= d.rad) continue;
      const u = r / d.rad;
      const w = (1 - u * u) ** 2;
      x += d.dx * w;
      y += d.dy * w;
    }
    return { x, y };
  };
  const rahang = RAHANG.map((i) => {
    let t = p[i];
    for (let k = 0; k < 2; k++) {
      const g = geser(t);
      t = { x: p[i].x + g.x, y: p[i].y + g.y };
    }
    return t;
  });
  const { x0, y0, w, h } = batas(p, [172, 152, 397, 1], 0.9 * s);
  const { kv, g } = lapisan(2, w, h);
  g.translate(-x0, -y0);
  const base = g.getTransform();
  interface Tetes {
    P: Titik;
    lebar: number;
    panjang: number;
    fase: number;
    k: number;
    siklus: number;
    besar: boolean;
  }
  const daftar: Tetes[] = [];
  // Tirai kulit yang melorot di sepanjang rahang (bergelombang pelan) — menyambung tetesan besar.
  const TIRAI = 16;
  for (let k = 0; k < TIRAI; k++) {
    const u = (k + 0.5) / TIRAI;
    const P = sepanjang(rahang, 0.06 + 0.88 * u);
    const lebar = jarak(sepanjang(rahang, 0.06 + 0.88 * (u - 0.5 / TIRAI)), sepanjang(rahang, 0.06 + 0.88 * (u + 0.5 / TIRAI))) * 2.4;
    const panjang = (0.045 + 0.02 * Math.sin(k * 1.9 + waktu * 0.9) + 0.015 * acakTetap(k + 140)) * s;
    daftar.push({ P, lebar, panjang, fase: 0, k: 100 + k, siklus: 0, besar: false });
  }
  // Tetesan besar yang tumbuh pelan, lalu ujungnya lepas (jadi butir jatuh) dan memendek lagi.
  const TETES = 6;
  for (let k = 0; k < TETES; k++) {
    const u = (k + 0.5 + (acakTetap(k + 60) - 0.5) * 0.6) / TETES;
    const P = sepanjang(rahang, 0.1 + 0.8 * u);
    const lebar = (0.11 + 0.06 * acakTetap(k + 70)) * s * (1 - 0.3 * Math.abs(2 * u - 1));
    const putaran = waktu * (0.08 + 0.05 * acakTetap(k + 80)) + acakTetap(k + 90);
    const fase = putaran % 1;
    const tumbuh = fase < 0.85 ? fase / 0.85 : 1 - ((fase - 0.85) / 0.15) * 0.6;
    const panjang = (0.06 + 0.26 * tumbuh * tumbuh * (3 - 2 * tumbuh)) * s * (0.5 + 0.7 * acakTetap(k + 100));
    daftar.push({ P, lebar, panjang, fase, k, siklus: Math.floor(putaran), besar: true });
  }
  const bentuk = (t: Tetes) => {
    const L = t.panjang;
    const w2 = t.lebar / 2;
    const rb = t.lebar * (t.besar ? 0.42 : 0.5);
    g.beginPath();
    g.moveTo(-w2 * (t.besar ? 1.5 : 1.1), -0.06 * s);
    g.quadraticCurveTo(-w2 * 0.8, L * 0.4, -rb, L - rb * 1.05);
    g.arc(0, L - rb, rb, Math.PI, 0, true);
    g.quadraticCurveTo(w2 * 0.8, L * 0.4, w2 * (t.besar ? 1.5 : 1.1), -0.06 * s);
    g.closePath();
  };
  // 1) Piksel kulit tepat di atas garis rahang ditarik memanjang ke bawah, dipotong berbentuk tetesan.
  for (const t of daftar) {
    const Q = { x: t.P.x - tx * 0.03 * s, y: t.P.y - ty * 0.03 * s };
    g.save();
    g.setTransform(base.multiply(new DOMMatrix([datar.x, datar.y, tx, ty, t.P.x, t.P.y])));
    bentuk(t);
    g.clip();
    g.drawImage(sb.kv, Q.x - t.lebar * 0.75, Q.y - 0.012 * s, t.lebar * 1.5, 0.024 * s, -t.lebar * 0.75, -0.06 * s, t.lebar * 1.5, t.panjang + 0.06 * s);
    g.restore();
  }
  // 2) Bentuk bulat cairan: tepi sedikit gelap, kilau lembut memanjang di sisi yang menghadap cahaya.
  g.globalCompositeOperation = 'source-atop';
  for (const t of daftar) {
    g.save();
    g.setTransform(base.multiply(new DOMMatrix([datar.x, datar.y, tx, ty, t.P.x, t.P.y])));
    bentuk(t);
    g.clip();
    const w2 = t.lebar / 2;
    if (t.besar) {
      const gr = g.createLinearGradient(-w2, 0, w2, 0);
      gr.addColorStop(0, 'rgba(40,10,0,0.22)');
      gr.addColorStop(0.3, 'rgba(0,0,0,0)');
      gr.addColorStop(0.7, 'rgba(0,0,0,0)');
      gr.addColorStop(1, 'rgba(40,10,0,0.22)');
      g.fillStyle = gr;
      g.fillRect(-w2 * 1.6, 0, w2 * 3.2, t.panjang + 0.01 * s);
      // Bawah lebih gelap (cairan menumpuk), lalu kilau.
      const bawah = g.createLinearGradient(0, t.panjang * 0.5, 0, t.panjang);
      bawah.addColorStop(0, 'rgba(0,0,0,0)');
      bawah.addColorStop(1, 'rgba(30,8,0,0.16)');
      g.fillStyle = bawah;
      g.fillRect(-w2 * 1.6, t.panjang * 0.5, w2 * 3.2, t.panjang * 0.5 + 0.01 * s);
      const kx = kananCahaya * w2 * 0.35;
      const kilau = g.createLinearGradient(kx - w2 * 0.15, 0, kx + w2 * 0.15, 0);
      kilau.addColorStop(0, 'rgba(255,255,255,0)');
      kilau.addColorStop(0.5, 'rgba(255,255,255,0.2)');
      kilau.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = kilau;
      g.fillRect(kx - w2 * 0.2, t.panjang * 0.15, w2 * 0.4, t.panjang * 0.7);
      const rb = t.lebar * 0.38;
      const kb = g.createRadialGradient(kananCahaya * rb * 0.35, t.panjang - rb * 1.3, 0, kananCahaya * rb * 0.35, t.panjang - rb * 1.3, rb * 0.45);
      kb.addColorStop(0, 'rgba(255,255,255,0.45)');
      kb.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = kb;
      g.fillRect(-rb * 1.5, t.panjang - rb * 2.5, rb * 3, rb * 2.5);
    }
    g.restore();
  }
  // 3) Pangkal memudar ke kulit dagu.
  g.globalCompositeOperation = 'destination-out';
  for (const t of daftar) {
    g.setTransform(base.multiply(new DOMMatrix([datar.x, datar.y, tx, ty, t.P.x, t.P.y])));
    const pudar = g.createLinearGradient(0, -0.06 * s, 0, 0.012 * s);
    pudar.addColorStop(0, 'rgba(0,0,0,1)');
    pudar.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = pudar;
    g.fillRect(-t.lebar, -0.07 * s, t.lebar * 2, 0.082 * s);
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over';
  tujuan.save();
  tujuan.shadowColor = 'rgba(30,10,0,0.35)';
  tujuan.shadowBlur = 0.03 * s;
  tujuan.shadowOffsetY = 0.012 * s;
  tujuan.drawImage(kv, 0, 0, w, h, x0, y0, w, h);
  tujuan.restore();
  // 4) Ujung yang matang lepas menjadi butir dan jatuh.
  for (const t of daftar) {
    if (t.besar && t.fase > 0.85 && st.lelehSiklus[t.k] !== t.siklus) {
      st.lelehSiklus[t.k] = t.siklus;
      const rb = t.lebar * 0.38;
      st.leleh.push({ x: t.P.x + tx * (t.panjang - rb), y: t.P.y + ty * (t.panjang - rb), vy: 0, r: rb * 0.85, sx: t.P.x - tx * 0.03 * s, sy: t.P.y - ty * 0.03 * s, umur: 0 });
    }
  }
  st.leleh = st.leleh.filter((b) => b.umur < 1.5 && b.y < tujuan.canvas.height + 50);
  for (const b of st.leleh) {
    b.umur += dt;
    b.vy += 2.8 * s * dt;
    b.x += tx * b.vy * dt;
    b.y += ty * b.vy * dt;
    tujuan.save();
    tujuan.beginPath();
    tujuan.ellipse(b.x, b.y, b.r, b.r * (1 + klem(b.vy / (5 * s), 0, 0.4)), Math.atan2(ty, tx) - Math.PI / 2, 0, TAU);
    tujuan.clip();
    tujuan.drawImage(sb.kv, b.sx - b.r, b.sy - 0.01 * s, b.r * 2, 0.02 * s, b.x - b.r, b.y - b.r * 1.5, b.r * 2, b.r * 3);
    const gr = tujuan.createRadialGradient(b.x - b.r * 0.3, b.y - b.r * 0.3, 0, b.x, b.y, b.r * 1.2);
    gr.addColorStop(0, 'rgba(255,255,255,0.35)');
    gr.addColorStop(0.5, 'rgba(255,255,255,0)');
    gr.addColorStop(1, 'rgba(0,0,0,0.4)');
    tujuan.fillStyle = gr;
    tujuan.fillRect(b.x - b.r * 1.5, b.y - b.r * 2, b.r * 3, b.r * 4);
    tujuan.restore();
  }
}

// ---------- 🎧 Prikitiw: tulisan stiker yang muncul bergantian + semburan saat mangap ----------

const KATA_PRIKITIW = ['PRIKITIWW!', 'FREEKITIW~', 'PRIKITIEW!', 'ABSOLUTE FREEKITIEW'];

function tulisanPrikitiw(ctx: Ctx, j: JejakWajah, st: StatusMeme, waktu: number) {
  const f = j.bingkai;
  const s = f.s;
  const rot = sudutBingkai(f);
  if (waktu >= st.popBerikut) {
    const sisi = st.pop.length % 2 ? 1 : -1;
    st.pop.push({
      teks: KATA_PRIKITIW[Math.floor(Math.random() * KATA_PRIKITIW.length)],
      t0: waktu,
      a: sisi * (0.62 + 0.18 * Math.random()),
      b: 0.3 + 0.4 * Math.random(),
      rot: -sisi * (0.12 + 0.1 * Math.random()),
    });
    st.popBerikut = waktu + 2.4 + Math.random() * 1.6;
  }
  const buka = bukaMulut(j);
  if (buka > 0.42 && !st.mangap) {
    st.mangap = true;
    if (waktu - st.semburan > 1.2) st.semburan = waktu;
  } else if (buka < 0.25) st.mangap = false;

  st.pop = st.pop.filter((x) => waktu - x.t0 < 2.4);
  for (const x of st.pop) {
    const u = waktu - x.t0;
    const sk = u < 0.28 ? pantul(u / 0.28) : 1;
    const alfa = u > 2 ? (2.4 - u) / 0.4 : 1;
    const t = keDunia(f, x.a, x.b + u * 0.05);
    const ukuran = Math.max((x.teks.length > 12 ? 0.11 : 0.15) * s, ctx.canvas.height * (x.teks.length > 12 ? 0.03 : 0.04));
    teksStiker(ctx, x.teks, t.x, t.y, ukuran * sk, x.rot + rot, alfa, '#ff9bd6', '#ff2f93');
  }
  const u = waktu - st.semburan;
  if (u >= 0 && u < 1.6) {
    const sk = u < 0.3 ? pantul(u / 0.3) : 1 + 0.03 * Math.sin(u * 18);
    const alfa = u > 1.25 ? (1.6 - u) / 0.35 : 1;
    const ukuran = Math.max(0.24 * s, ctx.canvas.height * 0.075);
    const t = keDunia(f, 0, 1.0 + u * 0.06);
    t.y = Math.max(t.y, ukuran * 0.9);
    t.x = klem(t.x, ukuran * 3.6, Math.max(ukuran * 3.6, ctx.canvas.width - ukuran * 3.6));
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU + u * 1.5;
      const r = (0.35 + u * 0.4) * s;
      kilap(ctx, t.x + Math.cos(a) * r, t.y + Math.sin(a) * r * 0.55, (0.035 + 0.02 * acakTetap(i)) * s, alfa * (1 - u / 1.6) * 1.2);
    }
    teksStiker(ctx, 'FREEKITIWW!!', t.x, t.y, ukuran * sk, rot - 0.06, alfa, '#fff17a', '#ff3fa4');
  }
}

// ---------- 😎 Kacamata Santuy (piksel) ----------

const LAMA_SANTUY = 1.4;
const LENSA_PIKSEL = ['#WW######', '##WW#####', '.#######.', '..#####..'];
const JEMBATAN_PIKSEL = ['###', '...', '...', '...'];
const POLA_KACAMATA = ['#'.repeat(23), ...LENSA_PIKSEL.map((l, i) => `.${l}${JEMBATAN_PIKSEL[i]}${l}.`)];

let teksSantuy: HTMLCanvasElement | null = null;
/** Tulisan piksel tajam: digambar kecil, alfa dibulatkan, lalu diperbesar tanpa penghalusan. */
function spriteTeksPiksel() {
  if (teksSantuy) return teksSantuy;
  const kv = document.createElement('canvas');
  const g = kv.getContext('2d', { willReadFrequently: true })!;
  const teks = 'SANTUY';
  g.font = '700 10px monospace';
  kv.width = Math.ceil(g.measureText(teks).width) + 6;
  kv.height = 15;
  g.font = '700 10px monospace';
  g.textBaseline = 'middle';
  g.fillStyle = '#000';
  for (const [dx, dy] of [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
    [-1, -1],
    [1, 1],
    [-1, 1],
    [1, -1],
  ])
    g.fillText(teks, 3 + dx, 7.5 + dy);
  g.fillStyle = '#fff';
  g.fillText(teks, 3, 7.5);
  const d = g.getImageData(0, 0, kv.width, kv.height);
  for (let i = 0; i < d.data.length; i += 4) {
    const terang = d.data[i] > 127 ? 255 : 0;
    d.data[i] = d.data[i + 1] = d.data[i + 2] = terang;
    d.data[i + 3] = d.data[i + 3] > 110 ? 255 : 0;
  }
  g.putImageData(d, 0, 0);
  return (teksSantuy = kv);
}

/** Kacamata piksel turun pelan dari atas layar (benda di wajah: diberi cahaya & bayangan). */
function kacamataSantuy(ctx: Ctx, j: JejakWajah, st: StatusMeme, waktu: number) {
  const f = j.bingkai;
  const [a, b] = mataLayar(j);
  const alis = j.ekspresi.browInnerUp ?? 0;
  if (alis > 0.6 && !st.alisNaik) {
    st.alisNaik = true;
    if (waktu - st.jatuh > LAMA_SANTUY + 0.6) st.jatuh = waktu;
  } else if (alis < 0.35) st.alisNaik = false;
  const k = klem((waktu - st.jatuh) / LAMA_SANTUY, 0, 1);
  const px = jarak(a.c, b.c) / 13;
  const pusat = lerp(a.c, b.c, 0.5);
  const turun = (1 - k) * (pusat.y + 6 * px);
  ctx.save();
  ctx.translate(pusat.x, pusat.y - turun);
  ctx.rotate(sudutBingkai(f));
  ctx.translate(-11.5 * px, -2.3 * px);
  for (let r = 0; r < POLA_KACAMATA.length; r++) {
    const baris = POLA_KACAMATA[r];
    for (let c = 0; c < baris.length; c++) {
      const ch = baris[c];
      if (ch === '.') continue;
      ctx.fillStyle = ch === 'W' ? '#fff' : '#000';
      // Tumpang 0,6 px supaya tidak ada garis rambut antar-piksel.
      ctx.fillRect(c * px - 0.3, r * px - 0.3, px + 0.6, px + 0.6);
    }
  }
  ctx.restore();
}

/** Tulisan "SANTUY" setelah kacamata mendarat. */
function tulisanSantuy(ctx: Ctx, j: JejakWajah, st: StatusMeme, waktu: number) {
  const u = waktu - st.jatuh - LAMA_SANTUY;
  if (u < 0 || u >= 3) return;
  const f = j.bingkai;
  const kv = spriteTeksPiksel();
  const tinggi = Math.max(0.2 * f.s, ctx.canvas.height * 0.05);
  const lebar = (kv.width / kv.height) * tinggi;
  const t = keDunia(f, 0, -0.92);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = u > 2.6 ? (3 - u) / 0.4 : 1;
  ctx.translate(t.x, t.y);
  ctx.rotate(sudutBingkai(f));
  ctx.drawImage(kv, -lebar / 2, -tinggi / 2, lebar, tinggi);
  ctx.restore();
}

// ---------- 🔴 Mata Laser ----------

function mataLaser(ctx: Ctx, j: JejakWajah, st: StatusMeme, waktu: number, dt: number, W: number, H: number) {
  const f = j.bingkai;
  const s = f.s;
  const mata = mataLayar(j);
  const e = j.ekspresi;
  const semangat = Math.max(e.browInnerUp ?? 0, e.eyeWideLeft ?? 0, e.eyeWideRight ?? 0);
  const terbuka = (mata[0].buka + mata[1].buka) / 2 > 0.1;
  const sasaran = terbuka ? 0.75 + 0.5 * semangat : 0;
  st.laser += (sasaran - st.laser) * Math.min(1, dt * 10);
  if (st.laser < 0.03) return;
  // Arah hadap wajah, dikurangi sudut kamera bawaan supaya wajah lurus = laser ke samping.
  const d0 = arahDepan(j);
  const depan = { x: d0.x + f.atas.x * 0.2, y: d0.y + f.atas.y * 0.2 };
  const panjang = Math.hypot(W, H) * 1.2;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // Cahaya merah laser jatuh ke kulit di sekitar mata (pipi, alis, pangkal hidung).
  for (const m of mata) {
    const r = 0.42 * s;
    const gr = ctx.createRadialGradient(m.iris.x, m.iris.y, 0, m.iris.x, m.iris.y, r);
    gr.addColorStop(0, `rgba(255,40,30,${0.3 * st.laser})`);
    gr.addColorStop(0.4, `rgba(255,30,20,${0.12 * st.laser})`);
    gr.addColorStop(1, 'rgba(255,20,10,0)');
    ctx.fillStyle = gr;
    ctx.fillRect(m.iris.x - r, m.iris.y - r, r * 2, r * 2);
  }
  mata.forEach((m, i) => {
    const sisi = i ? 1 : -1;
    let dx = f.kanan.x * sisi * 0.6 + depan.x * 2.5 - f.atas.x * 0.15;
    let dy = f.kanan.y * sisi * 0.6 + depan.y * 2.5 - f.atas.y * 0.15;
    const l = Math.hypot(dx, dy) || 1;
    dx /= l;
    dy /= l;
    const nx = -dy;
    const ny = dx;
    const o = m.iris;
    const kuat = st.laser * (0.9 + 0.1 * Math.sin(waktu * 50 + i * 2));
    const z = { x: o.x + dx * panjang, y: o.y + dy * panjang };
    for (const [w0, w1, warna, a] of [
      [0.05, 0.55, '255,0,30', 0.22],
      [0.025, 0.24, '255,40,40', 0.55],
      [0.008, 0.07, '255,235,235', 0.9],
    ] as const) {
      const gr = ctx.createLinearGradient(o.x, o.y, z.x, z.y);
      gr.addColorStop(0, `rgba(${warna},${a * kuat})`);
      gr.addColorStop(0.5, `rgba(${warna},${a * kuat * 0.55})`);
      gr.addColorStop(1, `rgba(${warna},0)`);
      ctx.beginPath();
      ctx.moveTo(o.x + nx * w0 * s * kuat, o.y + ny * w0 * s * kuat);
      ctx.lineTo(z.x + nx * w1 * s * kuat, z.y + ny * w1 * s * kuat);
      ctx.lineTo(z.x - nx * w1 * s * kuat, z.y - ny * w1 * s * kuat);
      ctx.lineTo(o.x - nx * w0 * s * kuat, o.y - ny * w0 * s * kuat);
      ctx.closePath();
      ctx.fillStyle = gr;
      ctx.fill();
    }
    // Suar di mata: cahaya bulat + garis kilau melintang.
    const r = 0.16 * s * kuat;
    const sr = ctx.createRadialGradient(o.x, o.y, 0, o.x, o.y, r);
    sr.addColorStop(0, 'rgba(255,255,255,0.95)');
    sr.addColorStop(0.25, 'rgba(255,70,70,0.8)');
    sr.addColorStop(1, 'rgba(255,0,0,0)');
    ctx.fillStyle = sr;
    ctx.fillRect(o.x - r, o.y - r, r * 2, r * 2);
    ctx.save();
    ctx.translate(o.x, o.y);
    ctx.rotate(Math.atan2(ny, nx));
    const kg = ctx.createLinearGradient(-0.45 * s, 0, 0.45 * s, 0);
    kg.addColorStop(0, 'rgba(255,60,60,0)');
    kg.addColorStop(0.5, `rgba(255,220,220,${0.8 * kuat})`);
    kg.addColorStop(1, 'rgba(255,60,60,0)');
    ctx.fillStyle = kg;
    ctx.beginPath();
    ctx.ellipse(0, 0, 0.45 * s * kuat, 0.012 * s, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  });
  ctx.restore();
}

// ---------- 🔲 Disensor ----------

let kanvasMosaik: HTMLCanvasElement | null = null;

function sensor(ctx: Ctx, j: JejakWajah) {
  const f = j.bingkai;
  const s = f.s;
  const rot = sudutBingkai(f);
  const c = keDunia(f, 0, 0.05);
  const rx = 0.62 * s;
  const ry = 0.82 * s;
  const ex = Math.hypot(rx * Math.cos(rot), ry * Math.sin(rot));
  const ey = Math.hypot(rx * Math.sin(rot), ry * Math.cos(rot));
  const blok = Math.max(6, s / 9);
  const x0 = c.x - ex;
  const y0 = c.y - ey;
  const tw = Math.max(1, Math.round((2 * ex) / blok));
  const th = Math.max(1, Math.round((2 * ey) / blok));
  kanvasMosaik ??= document.createElement('canvas');
  const kv = kanvasMosaik;
  if (kv.width !== tw || kv.height !== th) {
    kv.width = tw;
    kv.height = th;
  }
  const g = kv.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  // Ambil piksel dari kanvas utama (sudah termasuk stiker) — koordinatnya ikut transformasi saat ini (getar/zoom).
  const m = ctx.getTransform();
  const p0 = m.transformPoint(new DOMPoint(x0, y0));
  const p1 = m.transformPoint(new DOMPoint(x0 + 2 * ex, y0 + 2 * ey));
  g.clearRect(0, 0, tw, th);
  g.drawImage(ctx.canvas, p0.x, p0.y, p1.x - p0.x, p1.y - p0.y, 0, 0, tw, th);
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(c.x, c.y, rx, ry, rot, 0, TAU);
  ctx.clip();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(kv, 0, 0, tw, th, x0, y0, 2 * ex, 2 * ey);
  ctx.restore();
  // Label hitam di bawah dagu.
  const t = keDunia(f, 0, -0.98);
  const ukuran = 0.13 * s;
  ctx.save();
  ctx.translate(t.x, t.y);
  ctx.rotate(rot - 0.05);
  ctx.font = `900 ${ukuran}px ${FONT_JUDUL}`;
  const lebar = ctx.measureText('DISENSOR').width + ukuran;
  ctx.fillStyle = 'rgba(0,0,0,0.85)';
  ctx.fillRect(-lebar / 2, -ukuran * 0.7, lebar, ukuran * 1.4);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff';
  ctx.fillText('DISENSOR', 0, ukuran * 0.05);
  ctx.restore();
}

// ---------- gambar per wajah ----------
// Urutan di main.ts: langsung (dari piksel video sendiri) → tempel (cat, diberi cahaya) → benda (diberi cahaya +
// bayangan jatuh, bersama stiker) → atas (tulisan, laser, sensor — apa adanya).

/** Lapisan yang dipakai filter: supaya main.ts tidak menyiapkan lapisan kosong. */
export function bagianMeme(id: string) {
  return {
    langsung: id === 'kakek' || id === 'nangis' || id === 'meleleh',
    tempel: id === 'badut' || id === 'zombi',
    benda: id === 'kentang' || id === 'emoji' || id === 'melotot' || id === 'santuy',
  };
}

/** Langsung di atas video: keriput (dikalikan ke kulit), air mata bening, lelehan kulit. */
export function gambarMemeLangsung(ctx: Ctx, j: JejakWajah, id: string, waktu: number, dt: number) {
  if (j.titik.length < 468) return;
  const st = status(j, id, waktu);
  switch (id) {
    case 'kakek':
      return kerutan(ctx, j);
    case 'nangis':
      return airMataNyata(ctx, j, st, waktu, dt);
    case 'meleleh':
      return lelehan(ctx, j, st, waktu, dt);
  }
}

/** Cat wajah & bekas luka (lapisan tempel: diberi cahaya ruangan, tanpa bayangan jatuh). */
export function gambarMemeTempel(ctx: Ctx, j: JejakWajah, id: string) {
  if (j.titik.length < 468) return;
  switch (id) {
    case 'badut':
      return catBadut(ctx, j);
    case 'zombi':
      return jahitanZombi(ctx, j);
  }
}

/** Benda di wajah (lapisan benda: diberi cahaya + bayangan jatuh): kentang, emoji, mata boneka, kacamata piksel. */
export function gambarMemeBenda(ctx: Ctx, j: JejakWajah, id: string, waktu: number, dt: number) {
  if (j.titik.length < 468) return;
  const st = status(j, id, waktu);
  switch (id) {
    case 'kentang':
      return kentang(ctx, j);
    case 'emoji':
      return mukaEmoji(ctx, j);
    case 'melotot':
      return mataMelotot(ctx, j, st, dt);
    case 'santuy':
      return kacamataSantuy(ctx, j, st, waktu);
  }
}

/** Lapisan paling atas: tulisan, laser, sensor (menutup stiker juga). */
export function gambarMemeAtas(ctx: Ctx, j: JejakWajah, id: string, waktu: number, dt: number, W: number, H: number) {
  if (j.titik.length < 468) return;
  const st = status(j, id, waktu);
  switch (id) {
    case 'prikitiw':
      return tulisanPrikitiw(ctx, j, st, waktu);
    case 'santuy':
      return tulisanSantuy(ctx, j, st, waktu);
    case 'laser':
      return mataLaser(ctx, j, st, waktu, dt, W, H);
    case 'sensor':
      return sensor(ctx, j);
  }
}

export function getarMeme(wajah: JejakWajah[], id: string, waktu: number) {
  if (id !== 'prikitiw') return 0;
  let g = 0;
  for (const j of wajah) {
    const st = j.data.get('meme') as StatusMeme | undefined;
    if (st?.id === id && waktu - st.semburan < 0.45) g = 0.6;
  }
  return g;
}

// ---------- efek layar penuh: Zoom Dramatis & Scan Waktu ----------

const KATA_DRAMA = ['HAH?!', 'WADUH!', 'APAAA?!', 'LAH, KOK?!', 'SERIUS?!', 'NGGAK MUNGKIN!'];

export interface Zoom {
  k: number;
  /** Titik wajah yang di-zoom & letaknya di layar. */
  x: number;
  y: number;
  tx: number;
  ty: number;
}

export class LayarMeme {
  private zMulai = -99;
  private siap = true;
  private kata = '';
  private zx = 0;
  private zy = 0;
  private beku: HTMLCanvasElement | null = null;
  private scanMulai = -1;
  private scanY = 0;

  /** Filter dipilih (ulang): animasi layar mulai dari awal. */
  ulang() {
    versi++;
    this.zMulai = -99;
    this.siap = true;
    this.scanMulai = -1;
  }

  /** Zoom dramatis saat alis terangkat / mulut mangap lebar. null = tidak ada zoom. */
  zoom(id: string, wajah: JejakWajah[], waktu: number, W: number, H: number): Zoom | null {
    if (id !== 'zoom') return null;
    const j = wajah[0];
    if (j) {
      const alis = j.ekspresi.browInnerUp ?? 0;
      const buka = bukaMulut(j);
      const c = keDunia(j.bingkai, 0, 0.05);
      if ((buka > 0.42 || alis > 0.6) && this.siap && waktu - this.zMulai > 2.6) {
        this.zMulai = waktu;
        this.siap = false;
        this.kata = KATA_DRAMA[Math.floor(Math.random() * KATA_DRAMA.length)];
        this.zx = c.x;
        this.zy = c.y;
      }
      if (buka < 0.22 && alis < 0.35) this.siap = true;
      this.zx += (c.x - this.zx) * 0.25;
      this.zy += (c.y - this.zy) * 0.25;
    }
    const u = waktu - this.zMulai;
    if (u < 0 || u > 2.4) return null;
    const PUNCAK = 1.8;
    let t: number;
    if (u < 0.22) t = pantul(u / 0.22);
    else if (u < 1.8) t = 1;
    else t = (1 - (u - 1.8) / 0.6) ** 2;
    const k = 1 + (PUNCAK - 1) * t;
    // Wajah ditarik ke tengah layar, tapi gambar tetap menutupi seluruh layar.
    const tx = klem(this.zx + (W / 2 - this.zx) * t, W - k * (W - this.zx), k * this.zx);
    const ty = klem(this.zy + (H / 2 - this.zy) * t, H - k * (H - this.zy), k * this.zy);
    return { k, x: this.zx, y: this.zy, tx, ty };
  }

  /** Vinyet gelap-merah & tulisan drama selama zoom. */
  drama(ctx: Ctx, W: number, H: number, waktu: number) {
    const u = waktu - this.zMulai;
    if (u < 0 || u > 2.4) return;
    const a = u < 0.2 ? u / 0.2 : u > 1.8 ? 1 - (u - 1.8) / 0.6 : 1;
    const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.hypot(W, H) * 0.6);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, `rgba(30,0,0,${0.75 * a})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = `rgba(150,0,0,${0.12 * a})`;
    ctx.fillRect(0, 0, W, H);
    if (u > 0.15) {
      const ukuran = Math.min(W, H) * 0.12;
      const sk = u < 0.4 ? pantul((u - 0.15) / 0.25) : 1;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(W / 2, H * 0.84);
      ctx.scale(sk, sk);
      ctx.font = `italic 900 ${ukuran}px Georgia, "Times New Roman", serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.lineWidth = ukuran * 0.14;
      ctx.strokeStyle = '#4a0000';
      ctx.strokeText(this.kata, 0, 0);
      ctx.fillStyle = '#fff';
      ctx.fillText(this.kata, 0, 0);
      ctx.restore();
    }
  }

  /** Scan Waktu: garis biru turun, gambar di atasnya dibekukan. Dipanggil setelah semua lapisan tergambar. */
  scan(ctx: Ctx, id: string, W: number, H: number, waktu: number) {
    if (id !== 'scan') return;
    const LAMA = 8;
    const TAHAN = 3;
    if (!this.beku || this.beku.width !== W || this.beku.height !== H || this.scanMulai < 0 || waktu - this.scanMulai > LAMA + TAHAN) {
      this.beku ??= document.createElement('canvas');
      this.beku.width = W;
      this.beku.height = H;
      this.scanMulai = waktu;
      this.scanY = 0;
    }
    const u = waktu - this.scanMulai;
    const y = Math.min(H, Math.round((u / LAMA) * H));
    if (y > this.scanY) {
      this.beku.getContext('2d')!.drawImage(ctx.canvas, 0, this.scanY, W, y - this.scanY, 0, this.scanY, W, y - this.scanY);
      this.scanY = y;
    }
    if (y > 0) ctx.drawImage(this.beku, 0, 0, W, y, 0, 0, W, y);
    if (u < LAMA) {
      const t = Math.max(3, H * 0.012);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createLinearGradient(0, y - t * 3, 0, y + t * 3);
      g.addColorStop(0, 'rgba(0,160,255,0)');
      g.addColorStop(0.4, 'rgba(0,170,255,0.55)');
      g.addColorStop(0.5, 'rgba(210,250,255,1)');
      g.addColorStop(0.6, 'rgba(0,170,255,0.55)');
      g.addColorStop(1, 'rgba(0,160,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, y - t * 3, W, t * 6);
      ctx.restore();
    }
  }
}

// Uji otomatis (?debug): kanvas bantu bisa diperiksa dari luar.
if (new URLSearchParams(location.search).has('debug')) (window as unknown as Record<string, unknown>).__meme = { LAPISAN };
