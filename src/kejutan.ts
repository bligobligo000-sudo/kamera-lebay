// Kejutan ala siaran LIVE: animasi layar penuh (dipicu tombol/remote), suasana latar, dan efek yang dipicu gerak wajah.
// Semua digambar sendiri dengan Canvas 2D (tanpa gambar/emoji) — desain asli, bukan tiruan hadiah aplikasi mana pun.
import { FONT_JUDUL } from './efek';
import { T, type JejakWajah, type Titik } from './wajah';

export interface ItemKejutan {
  id: string;
  nama: string;
  emoji: string;
}

/** Animasi sekali jalan. Urutan = tombol Q W E R T Y U I O P (10 pertama). */
export const KEJUTAN: ItemKejutan[] = [
  { id: 'hati', nama: 'Badai Hati', emoji: '💖' },
  { id: 'konfeti', nama: 'Konfeti', emoji: '🎉' },
  { id: 'kembangapi', nama: 'Kembang Api', emoji: '🎆' },
  { id: 'uang', nama: 'Hujan Uang', emoji: '💸' },
  { id: 'koin', nama: 'Hujan Koin', emoji: '🪙' },
  { id: 'sultan', nama: 'Sultan Datang!', emoji: '👑' },
  { id: 'mantap', nama: 'Mantap!', emoji: '💥' },
  { id: 'terimakasih', nama: 'Terima Kasih', emoji: '🙏' },
  { id: 'petir', nama: 'Petir', emoji: '⚡' },
  { id: 'balon', nama: 'Balon', emoji: '🎈' },
  { id: 'roket', nama: 'Roket', emoji: '🚀' },
];

/** Suasana latar terus-menerus (nyala/mati). */
export const SUASANA: ItemKejutan[] = [
  { id: 'salju', nama: 'Salju', emoji: '❄️' },
  { id: 'kelopak', nama: 'Kelopak Bunga', emoji: '🌸' },
  { id: 'gelembung', nama: 'Gelembung', emoji: '🫧' },
  { id: 'bintang', nama: 'Bintang Kelip', emoji: '✨' },
  { id: 'hujanhati', nama: 'Hujan Hati', emoji: '💕' },
];

/** Efek yang dipicu gerak wajah (nyala/mati). Nama = gerakan + hasilnya. */
export const GERAK: ItemKejutan[] = [
  { id: 'apimulut', nama: 'Mangap Api', emoji: '🔥' },
  { id: 'pelangimulut', nama: 'Mangap Pelangi', emoji: '🌈' },
  { id: 'ciumhati', nama: 'Monyong Hati', emoji: '😘' },
  { id: 'kedipbintang', nama: 'Kedip Bintang', emoji: '😉' },
  { id: 'senyumkonfeti', nama: 'Senyum Konfeti', emoji: '😁' },
];

type Ctx = CanvasRenderingContext2D;
type Kanvas = HTMLCanvasElement;
type RGB = readonly [number, number, number];

// ---------- bantuan ----------

const TAU = Math.PI * 2;
const MAKS_PARTIKEL = 500;
const acak = (a: number, b: number) => a + Math.random() * (b - a);
const pilih = <X>(d: readonly X[]) => d[Math.floor(Math.random() * d.length)];
const tanda = () => (Math.random() < 0.5 ? -1 : 1);
const jepit = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
/** 0→1 selama selang [a, b]. */
const fase = (t: number, a: number, b: number) => jepit((t - a) / (b - a));
const mulus = (v: number) => {
  v = jepit(v);
  return v * v * (3 - 2 * v);
};
const keluarKubik = (v: number) => 1 - (1 - jepit(v)) ** 3;
const masukKubik = (v: number) => jepit(v) ** 3;
const keluarBalik = (v: number, s = 1.7) => {
  v = jepit(v) - 1;
  return 1 + v * v * ((s + 1) * v + s);
};
function keluarPantul(v: number) {
  v = jepit(v);
  const n = 7.5625;
  const d = 2.75;
  if (v < 1 / d) return n * v * v;
  if (v < 2 / d) return n * (v -= 1.5 / d) * v + 0.75;
  if (v < 2.5 / d) return n * (v -= 2.25 / d) * v + 0.9375;
  return n * (v -= 2.625 / d) * v + 0.984375;
}
const dekati = (v: number, target: number, langkah: number) => (v < target ? Math.min(target, v + langkah) : Math.max(target, v - langkah));
const rgba = (c: RGB, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const gelap = (c: RGB, k: number): RGB => [Math.round(c[0] * k), Math.round(c[1] * k), Math.round(c[2] * k)];
const terang = (c: RGB, k: number): RGB => [Math.round(c[0] + (255 - c[0]) * k), Math.round(c[1] + (255 - c[1]) * k), Math.round(c[2] + (255 - c[2]) * k)];
const tengah = (p: Titik, q: Titik): Titik => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });

/** Hitung berapa yang lahir frame ini (laju per detik, pecahan disimpan). */
function lahirkan(akum: Record<string, number>, kunci: string, laju: number, dt: number): number {
  const v = (akum[kunci] ?? 0) + laju * dt;
  const n = Math.floor(v);
  akum[kunci] = v - n;
  return n;
}

// ---------- palet ----------

const WARNA_HATI: RGB[] = [
  [255, 64, 129],
  [255, 40, 80],
  [170, 85, 255],
  [255, 125, 60],
  [255, 95, 205],
];
const WARNA_PESTA: RGB[] = [
  [255, 59, 92],
  [255, 196, 0],
  [0, 190, 255],
  [60, 210, 100],
  [170, 85, 230],
  [255, 128, 0],
  [255, 105, 180],
  [255, 255, 255],
];
const WARNA_KEMBANG: RGB[] = [
  [255, 70, 110],
  [255, 205, 70],
  [80, 190, 255],
  [110, 255, 120],
  [200, 120, 255],
  [255, 145, 55],
  [255, 255, 255],
  [255, 185, 90],
];
const EMAS_KEMBANG = 7;
const API_GLOW = 5;
const PELANGI: RGB[] = [
  [255, 55, 70],
  [255, 145, 0],
  [255, 220, 0],
  [50, 200, 90],
  [0, 145, 255],
  [150, 80, 255],
];
const WARNA_BALON: RGB[] = [
  [255, 59, 92],
  [255, 196, 0],
  [0, 150, 255],
  [46, 204, 113],
  [255, 110, 190],
  [155, 89, 255],
  [255, 128, 0],
];
const WARNA_KELOPAK: RGB[] = [
  [255, 160, 195],
  [255, 120, 170],
  [255, 200, 220],
];

// ---------- sprite (digambar sekali di kanvas kecil) ----------

function kanvas(w: number, h: number, gambar: (g: Ctx) => void): Kanvas {
  const k = document.createElement('canvas');
  k.width = w;
  k.height = h;
  const g = k.getContext('2d');
  if (g) gambar(g);
  return k;
}

function jalurHati(g: Ctx, s: number) {
  g.beginPath();
  g.moveTo(0, 0.9 * s);
  g.bezierCurveTo(-1.25 * s, 0.05 * s, -0.7 * s, -0.95 * s, 0, -0.35 * s);
  g.bezierCurveTo(0.7 * s, -0.95 * s, 1.25 * s, 0.05 * s, 0, 0.9 * s);
  g.closePath();
}

/** Bintang 4 sudut dengan sisi melengkung ke dalam. */
function jalurKilau(g: Ctx, r: number, k = 0.13) {
  const c = r * k;
  g.beginPath();
  g.moveTo(0, -r);
  g.quadraticCurveTo(c, -c, r, 0);
  g.quadraticCurveTo(c, c, 0, r);
  g.quadraticCurveTo(-c, c, -r, 0);
  g.quadraticCurveTo(-c, -c, 0, -r);
  g.closePath();
}

function jalurBintang5(g: Ctx, x: number, y: number, r: number, dalam = 0.45) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * dalam : r;
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.closePath();
}

function persegiBulat(g: Ctx, x: number, y: number, w: number, h: number, r: number) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function spriteHati(c: RGB) {
  return kanvas(96, 96, (g) => {
    g.translate(48, 50);
    const s = 40;
    jalurHati(g, s);
    const gr = g.createLinearGradient(-s * 0.6, -s * 0.8, s * 0.5, s * 0.9);
    gr.addColorStop(0, rgba(terang(c, 0.45), 1));
    gr.addColorStop(0.5, rgba(c, 1));
    gr.addColorStop(1, rgba(gelap(c, 0.7), 1));
    g.fillStyle = gr;
    g.fill();
    g.lineWidth = s * 0.13;
    g.lineJoin = 'round';
    g.strokeStyle = rgba(gelap(c, 0.36), 0.95);
    g.stroke();
    g.beginPath();
    g.ellipse(-s * 0.42, -s * 0.3, s * 0.16, s * 0.26, -0.6, 0, TAU);
    g.fillStyle = 'rgba(255,255,255,0.8)';
    g.fill();
    g.beginPath();
    g.arc(-s * 0.13, -s * 0.5, s * 0.06, 0, TAU);
    g.fill();
  });
}

function spriteKilau() {
  return kanvas(64, 64, (g) => {
    g.translate(32, 32);
    const halo = g.createRadialGradient(0, 0, 0, 0, 0, 31);
    halo.addColorStop(0, 'rgba(255,245,200,0.7)');
    halo.addColorStop(0.35, 'rgba(255,220,120,0.25)');
    halo.addColorStop(1, 'rgba(255,210,100,0)');
    g.fillStyle = halo;
    g.fillRect(-32, -32, 64, 64);
    g.save();
    g.rotate(Math.PI / 4);
    jalurKilau(g, 13, 0.2);
    g.fillStyle = 'rgba(255,250,225,0.9)';
    g.fill();
    g.restore();
    jalurKilau(g, 29);
    g.fillStyle = '#fffdf2';
    g.fill();
    g.lineWidth = 1.6;
    g.strokeStyle = 'rgba(225,150,15,0.9)';
    g.stroke();
  });
}

function spriteGlow(c: RGB) {
  return kanvas(64, 64, (g) => {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.16, rgba(terang(c, 0.3), 1));
    gr.addColorStop(0.42, rgba(c, 0.4));
    gr.addColorStop(1, rgba(c, 0));
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
  });
}

function spriteGumpal(c: RGB, a: number) {
  return kanvas(64, 64, (g) => {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, rgba(c, a));
    gr.addColorStop(0.55, rgba(c, a * 0.55));
    gr.addColorStop(1, rgba(c, 0));
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
  });
}

/** Lidah api: kepala bulat di depan (+x), ekor meruncing ke belakang, tepi lembut. */
function spriteLidahApi(c: RGB, a: number) {
  return kanvas(64, 64, (g) => {
    g.beginPath();
    g.moveTo(1, 32);
    g.bezierCurveTo(12, 24, 24, 13, 42, 13);
    g.arc(42, 32, 19, -Math.PI / 2, Math.PI / 2);
    g.bezierCurveTo(24, 51, 12, 40, 1, 32);
    g.closePath();
    const gr = g.createRadialGradient(46, 32, 1, 42, 32, 32);
    gr.addColorStop(0, rgba(terang(c, 0.55), a));
    gr.addColorStop(0.3, rgba(c, a * 0.85));
    gr.addColorStop(0.62, rgba(c, a * 0.4));
    gr.addColorStop(1, rgba(c, 0));
    g.fillStyle = gr;
    g.fill();
  });
}

function spriteKoin() {
  return kanvas(96, 96, (g) => {
    g.translate(48, 48);
    let gr = g.createLinearGradient(-44, -44, 44, 44);
    gr.addColorStop(0, '#fff1a6');
    gr.addColorStop(0.5, '#f2b90c');
    gr.addColorStop(1, '#b37400');
    g.beginPath();
    g.arc(0, 0, 44, 0, TAU);
    g.fillStyle = gr;
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = '#6e4300';
    g.stroke();
    gr = g.createRadialGradient(-12, -14, 4, 0, 0, 38);
    gr.addColorStop(0, '#fff6c4');
    gr.addColorStop(0.55, '#ffd52e');
    gr.addColorStop(1, '#e0a100');
    g.beginPath();
    g.arc(0, 0, 34, 0, TAU);
    g.fillStyle = gr;
    g.fill();
    g.lineWidth = 2.5;
    g.strokeStyle = 'rgba(150,95,0,0.9)';
    g.stroke();
    jalurBintang5(g, 0, 2, 20);
    g.fillStyle = '#ffe36a';
    g.fill();
    g.lineWidth = 2.2;
    g.lineJoin = 'round';
    g.strokeStyle = '#a86a00';
    g.stroke();
    g.beginPath();
    g.arc(0, 0, 39, -2.7, -1.25);
    g.lineWidth = 4;
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(255,255,255,0.75)';
    g.stroke();
  });
}

function spriteTepiKoin() {
  return kanvas(96, 96, (g) => {
    const gr = g.createLinearGradient(4, 0, 92, 0);
    gr.addColorStop(0, '#7a4c00');
    gr.addColorStop(0.5, '#d89a00');
    gr.addColorStop(1, '#7a4c00');
    g.beginPath();
    g.arc(48, 48, 44, 0, TAU);
    g.fillStyle = gr;
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = '#5c3800';
    g.stroke();
  });
}

const FONT_ANGKA = '"Arial Black", "Arial", sans-serif';

/** Uang mainan (bukan tiruan uang asli): angka 100 besar, bintang, garis hias. */
function spriteUang(c: RGB, depan: boolean) {
  return kanvas(192, 96, (g) => {
    const tua = gelap(c, 0.42);
    persegiBulat(g, 3, 3, 186, 90, 10);
    const gr = g.createLinearGradient(0, 0, 192, 96);
    gr.addColorStop(0, rgba(terang(c, depan ? 0.4 : 0.2), 1));
    gr.addColorStop(0.5, rgba(depan ? c : gelap(c, 0.92), 1));
    gr.addColorStop(1, rgba(terang(c, 0.15), 1));
    g.fillStyle = gr;
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = rgba(tua, 1);
    g.stroke();
    persegiBulat(g, 11, 11, 170, 74, 6);
    g.lineWidth = 1.6;
    g.strokeStyle = rgba(tua, 0.65);
    g.stroke();
    g.lineWidth = 1;
    g.strokeStyle = 'rgba(255,255,255,0.35)';
    for (let k = 0; k < 4; k++) {
      g.beginPath();
      for (let x = 14; x <= 178; x += 4) g.lineTo(x, 24 + k * 16 + Math.sin(x * 0.09 + k) * 4);
      g.stroke();
    }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (depan) {
      g.beginPath();
      g.arc(96, 48, 29, 0, TAU);
      g.fillStyle = rgba(terang(c, 0.65), 1);
      g.fill();
      g.lineWidth = 2.5;
      g.strokeStyle = rgba(tua, 1);
      g.stroke();
      g.font = `900 25px ${FONT_ANGKA}`;
      g.fillStyle = rgba(tua, 1);
      g.fillText('100', 96, 50);
      g.font = `900 15px ${FONT_ANGKA}`;
      g.fillText('100', 36, 27);
      g.fillText('100', 156, 70);
      for (const [x, y] of [
        [40, 66],
        [152, 28],
      ]) {
        jalurBintang5(g, x, y, 9);
        g.fillStyle = 'rgba(255,255,255,0.8)';
        g.fill();
        g.lineWidth = 1.5;
        g.stroke();
      }
    } else {
      g.beginPath();
      g.ellipse(96, 48, 54, 29, 0, 0, TAU);
      g.lineWidth = 2;
      g.strokeStyle = rgba(tua, 0.8);
      g.stroke();
      g.font = `900 34px ${FONT_ANGKA}`;
      g.lineWidth = 3;
      g.lineJoin = 'round';
      g.strokeText('100', 96, 50);
      g.fillStyle = 'rgba(255,255,255,0.85)';
      g.fillText('100', 96, 50);
    }
  });
}

function spriteBalon(c: RGB) {
  return kanvas(96, 128, (g) => {
    g.translate(48, 50);
    g.beginPath();
    g.moveTo(0, -46);
    g.bezierCurveTo(28, -46, 40, -22, 38, 0);
    g.bezierCurveTo(36, 26, 14, 44, 0, 48);
    g.bezierCurveTo(-14, 44, -36, 26, -38, 0);
    g.bezierCurveTo(-40, -22, -28, -46, 0, -46);
    g.closePath();
    const gr = g.createRadialGradient(-12, -18, 3, 0, 0, 54);
    gr.addColorStop(0, rgba(terang(c, 0.6), 1));
    gr.addColorStop(0.45, rgba(c, 1));
    gr.addColorStop(1, rgba(gelap(c, 0.55), 1));
    g.fillStyle = gr;
    g.fill();
    g.lineWidth = 2.5;
    g.strokeStyle = rgba(gelap(c, 0.4), 0.9);
    g.stroke();
    g.beginPath();
    g.moveTo(0, 46);
    g.lineTo(-6, 56);
    g.lineTo(6, 56);
    g.closePath();
    g.fillStyle = rgba(gelap(c, 0.7), 1);
    g.fill();
    g.lineWidth = 2;
    g.stroke();
    g.beginPath();
    g.ellipse(-15, -21, 7, 13, 0.5, 0, TAU);
    g.fillStyle = 'rgba(255,255,255,0.75)';
    g.fill();
    g.beginPath();
    g.arc(-23, -5, 3, 0, TAU);
    g.fill();
  });
}

function spriteSalju(bunga: boolean) {
  if (!bunga) return spriteGumpal([255, 255, 255], 1);
  return kanvas(64, 64, (g) => {
    g.translate(32, 32);
    g.lineCap = 'round';
    for (const [lebar, warna] of [
      [5, 'rgba(110,150,210,0.45)'],
      [2.6, '#ffffff'],
    ] as const) {
      g.lineWidth = lebar;
      g.strokeStyle = warna;
      for (let i = 0; i < 6; i++) {
        g.save();
        g.rotate((i * Math.PI) / 3);
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(0, -26);
        g.moveTo(0, -12);
        g.lineTo(-7, -18);
        g.moveTo(0, -12);
        g.lineTo(7, -18);
        g.moveTo(0, -19);
        g.lineTo(-5, -24);
        g.moveTo(0, -19);
        g.lineTo(5, -24);
        g.stroke();
        g.restore();
      }
    }
  });
}

function spriteKelopak(c: RGB) {
  return kanvas(64, 64, (g) => {
    g.translate(32, 32);
    g.beginPath();
    g.moveTo(0, 26);
    g.bezierCurveTo(-24, 12, -22, -20, -7, -27);
    g.lineTo(0, -20);
    g.lineTo(7, -27);
    g.bezierCurveTo(22, -20, 24, 12, 0, 26);
    g.closePath();
    const gr = g.createLinearGradient(0, 26, 0, -27);
    gr.addColorStop(0, rgba(terang(c, 0.75), 1));
    gr.addColorStop(1, rgba(c, 1));
    g.fillStyle = gr;
    g.fill();
    g.lineWidth = 1.5;
    g.strokeStyle = rgba(gelap(c, 0.68), 0.8);
    g.stroke();
    g.beginPath();
    g.moveTo(0, 22);
    g.lineTo(0, -12);
    g.lineWidth = 1.2;
    g.strokeStyle = 'rgba(255,255,255,0.55)';
    g.stroke();
  });
}

function spriteGelembung() {
  return kanvas(128, 128, (g) => {
    g.translate(64, 64);
    const isi = g.createRadialGradient(0, 0, 0, 0, 0, 58);
    isi.addColorStop(0, 'rgba(255,255,255,0)');
    isi.addColorStop(0.72, 'rgba(210,235,255,0.06)');
    isi.addColorStop(1, 'rgba(255,255,255,0.28)');
    g.beginPath();
    g.arc(0, 0, 58, 0, TAU);
    g.fillStyle = isi;
    g.fill();
    g.lineWidth = 1.2;
    g.strokeStyle = 'rgba(50,80,140,0.28)';
    g.stroke();
    const tepi = g.createLinearGradient(-56, -56, 56, 56);
    [
      [255, 110, 200],
      [255, 230, 110],
      [110, 255, 215],
      [110, 160, 255],
      [215, 110, 255],
    ].forEach((w, i) => tepi.addColorStop(i / 4, `rgba(${w[0]},${w[1]},${w[2]},0.85)`));
    g.beginPath();
    g.arc(0, 0, 55.5, 0, TAU);
    g.lineWidth = 3.2;
    g.strokeStyle = tepi;
    g.stroke();
    g.beginPath();
    g.arc(0, 0, 51, 0, TAU);
    g.lineWidth = 1.5;
    g.strokeStyle = 'rgba(255,255,255,0.3)';
    g.stroke();
    g.beginPath();
    g.ellipse(-24, -27, 15, 7, -0.75, 0, TAU);
    g.fillStyle = 'rgba(255,255,255,0.9)';
    g.fill();
    g.beginPath();
    g.ellipse(25, 29, 6, 3, -0.75, 0, TAU);
    g.fillStyle = 'rgba(255,255,255,0.5)';
    g.fill();
  });
}

/** Mahkota emas. Titik dasar (tengah pita bawah) ada di piksel (125, 182), lebar ±230 px. */
function spriteMahkota() {
  return kanvas(256, 216, (g) => {
    g.translate(0, 4);
    g.scale(2.5, 2.5);
    g.lineJoin = 'round';
    const garis = '#5c3300';
    // badan bergerigi
    g.beginPath();
    g.moveTo(10, 53);
    g.lineTo(4, 20);
    g.lineTo(16, 38);
    g.lineTo(26, 12);
    g.lineTo(38, 34);
    g.lineTo(50, 4);
    g.lineTo(62, 34);
    g.lineTo(74, 12);
    g.lineTo(84, 38);
    g.lineTo(96, 20);
    g.lineTo(90, 53);
    g.quadraticCurveTo(50, 63, 10, 53);
    g.closePath();
    let gr = g.createLinearGradient(0, 4, 0, 62);
    gr.addColorStop(0, '#fff6b8');
    gr.addColorStop(0.35, '#ffd84a');
    gr.addColorStop(0.75, '#f0a800');
    gr.addColorStop(1, '#b87400');
    g.fillStyle = gr;
    g.fill();
    g.lineWidth = 2.4;
    g.strokeStyle = garis;
    g.stroke();
    // kilap sisi kiri tiap gerigi
    g.beginPath();
    g.moveTo(7, 24);
    g.lineTo(11, 44);
    g.moveTo(27, 18);
    g.lineTo(24, 38);
    g.moveTo(50, 11);
    g.lineTo(46, 36);
    g.moveTo(73, 18);
    g.lineTo(70, 38);
    g.lineWidth = 1.6;
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(255,255,255,0.6)';
    g.stroke();
    // pita
    g.beginPath();
    g.moveTo(9, 52);
    g.quadraticCurveTo(50, 63, 91, 52);
    g.lineTo(92, 66);
    g.quadraticCurveTo(50, 79, 8, 66);
    g.closePath();
    gr = g.createLinearGradient(0, 52, 0, 76);
    gr.addColorStop(0, '#ffe680');
    gr.addColorStop(0.5, '#f3b81c');
    gr.addColorStop(1, '#b06e00');
    g.fillStyle = gr;
    g.fill();
    g.lineWidth = 2.4;
    g.strokeStyle = garis;
    g.stroke();
    g.beginPath();
    g.moveTo(14, 56);
    g.quadraticCurveTo(50, 66, 86, 56);
    g.lineWidth = 1.4;
    g.strokeStyle = 'rgba(255,255,255,0.6)';
    g.stroke();
    // mutiara di ujung
    for (const [x, y] of [
      [4, 19],
      [26, 11],
      [50, 3.5],
      [74, 11],
      [96, 19],
    ]) {
      const m = g.createRadialGradient(x - 1.2, y - 1.2, 0.3, x, y, 3.8);
      m.addColorStop(0, '#ffffff');
      m.addColorStop(1, '#ffd98a');
      g.beginPath();
      g.arc(x, y, 3.6, 0, TAU);
      g.fillStyle = m;
      g.fill();
      g.lineWidth = 1.5;
      g.strokeStyle = garis;
      g.stroke();
    }
    const permata = (x: number, y: number, r: number, warna: string, bentuk: 'bulat' | 'wajik') => {
      g.beginPath();
      if (bentuk === 'bulat') g.ellipse(x, y, r * 1.15, r, 0, 0, TAU);
      else {
        g.moveTo(x, y - r * 1.2);
        g.lineTo(x + r, y);
        g.lineTo(x, y + r * 1.2);
        g.lineTo(x - r, y);
        g.closePath();
      }
      g.fillStyle = warna;
      g.fill();
      g.lineWidth = 1.4;
      g.strokeStyle = garis;
      g.stroke();
      g.beginPath();
      g.arc(x - r * 0.35, y - r * 0.35, r * 0.3, 0, TAU);
      g.fillStyle = 'rgba(255,255,255,0.85)';
      g.fill();
    };
    permata(50, 64.5, 5.2, '#e8213f', 'bulat');
    permata(29, 63, 4.2, '#1f8fff', 'wajik');
    permata(71, 63, 4.2, '#1f8fff', 'wajik');
    permata(14, 60.5, 2.8, '#22c065', 'bulat');
    permata(86, 60.5, 2.8, '#22c065', 'bulat');
    permata(50, 26, 4.6, '#26d4e6', 'wajik');
    permata(26, 29, 2.8, '#e8213f', 'bulat');
    permata(74, 29, 2.8, '#e8213f', 'bulat');
  });
}

/** Roket menghadap ke atas; pusat (48, 100), nosel di y=160. */
function spriteRoket() {
  return kanvas(96, 192, (g) => {
    const garis = '#2b2f45';
    g.lineJoin = 'round';
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(48 + s * 18, 112);
      g.quadraticCurveTo(48 + s * 40, 132, 48 + s * 38, 168);
      g.lineTo(48 + s * 14, 150);
      g.closePath();
      const gr = g.createLinearGradient(48, 112, 48 + s * 40, 168);
      gr.addColorStop(0, '#ff5a5a');
      gr.addColorStop(1, '#b3122a');
      g.fillStyle = gr;
      g.fill();
      g.lineWidth = 3;
      g.strokeStyle = garis;
      g.stroke();
    }
    const badan = () => {
      g.beginPath();
      g.moveTo(48, 10);
      g.bezierCurveTo(72, 34, 72, 96, 65, 152);
      g.lineTo(31, 152);
      g.bezierCurveTo(24, 96, 24, 34, 48, 10);
      g.closePath();
    };
    badan();
    let gr = g.createLinearGradient(26, 0, 70, 0);
    gr.addColorStop(0, '#c9ceda');
    gr.addColorStop(0.4, '#ffffff');
    gr.addColorStop(1, '#a9b0bf');
    g.fillStyle = gr;
    g.fill();
    g.save();
    badan();
    g.clip();
    gr = g.createLinearGradient(26, 0, 70, 0);
    gr.addColorStop(0, '#d11f3a');
    gr.addColorStop(0.4, '#ff6b6b');
    gr.addColorStop(1, '#a3132b');
    g.fillStyle = gr;
    g.fillRect(0, 0, 96, 42);
    g.fillRect(0, 124, 96, 9);
    g.restore();
    badan();
    g.lineWidth = 3;
    g.strokeStyle = garis;
    g.stroke();
    g.beginPath();
    g.arc(48, 76, 13, 0, TAU);
    const kaca = g.createRadialGradient(43, 71, 1, 48, 76, 14);
    kaca.addColorStop(0, '#d8f3ff');
    kaca.addColorStop(0.45, '#3aa0ff');
    kaca.addColorStop(1, '#123c8c');
    g.fillStyle = kaca;
    g.fill();
    g.lineWidth = 5;
    g.strokeStyle = '#c9d1de';
    g.stroke();
    g.lineWidth = 2;
    g.strokeStyle = garis;
    g.beginPath();
    g.arc(48, 76, 15.5, 0, TAU);
    g.stroke();
    g.beginPath();
    g.arc(48, 76, 8, 3.6, 4.6);
    g.lineWidth = 2.5;
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(255,255,255,0.9)';
    g.stroke();
    persegiBulat(g, 36, 151, 24, 11, 3);
    g.fillStyle = '#4b5063';
    g.fill();
    g.lineWidth = 2.5;
    g.strokeStyle = garis;
    g.stroke();
  });
}

/** Potongan atlas: semua sprite ada di SATU kanvas supaya drawImage bisa digabung (batch) oleh GPU. */
interface Gb {
  k: Kanvas;
  x: number;
  y: number;
  w: number;
  h: number;
}

function lukis(ctx: Ctx, g: Gb, x: number, y: number, w: number, h: number) {
  ctx.drawImage(g.k, g.x, g.y, g.w, g.h, x, y, w, h);
}

/** Kemas kanvas-kanvas kecil ke satu atlas (rak per baris, celah 2 px supaya tepi tidak bocor). */
function kemas(daftar: Kanvas[]): Gb[] {
  const LEBAR = 1024;
  const CELAH = 2;
  const urut = daftar.map((_, i) => i).sort((a, b) => daftar[b].height - daftar[a].height);
  const pos: { x: number; y: number }[] = [];
  let x = CELAH;
  let y = CELAH;
  let tinggiBaris = 0;
  for (const i of urut) {
    const c = daftar[i];
    if (x + c.width + CELAH > LEBAR) {
      x = CELAH;
      y += tinggiBaris + CELAH;
      tinggiBaris = 0;
    }
    pos[i] = { x, y };
    x += c.width + CELAH;
    tinggiBaris = Math.max(tinggiBaris, c.height);
  }
  const atlas = kanvas(LEBAR, y + tinggiBaris + CELAH, (g) => daftar.forEach((c, i) => g.drawImage(c, pos[i].x, pos[i].y)));
  return daftar.map((c, i) => ({ k: atlas, x: pos[i].x, y: pos[i].y, w: c.width, h: c.height }));
}

interface Sprite {
  hati: Gb[];
  kilau: Gb;
  glow: Gb[];
  api: Gb[];
  asap: Gb;
  koin: Gb;
  tepiKoin: Gb;
  uang: Gb[][];
  balon: Gb[];
  salju: Gb[];
  kelopak: Gb[];
  gelembung: Gb;
  mahkota: Gb;
  roket: Gb;
  /** Konfeti per warna: [muka, tepi berkilau, punggung]. */
  konfeti: string[][];
  pelangi: string[];
}

let SPRITE: Sprite | null = null;

function sprite(): Sprite {
  if (SPRITE) return SPRITE;
  const daftar: Kanvas[] = [];
  const masuk = (k: Kanvas) => daftar.push(k) - 1;
  const idx = {
    hati: WARNA_HATI.map((c) => masuk(spriteHati(c))),
    kilau: masuk(spriteKilau()),
    glow: WARNA_KEMBANG.map((c) => masuk(spriteGlow(c))),
    api: [
      masuk(spriteLidahApi([255, 236, 150], 1)),
      masuk(spriteLidahApi([255, 150, 30], 0.95)),
      masuk(spriteLidahApi([230, 60, 15], 0.85)),
      masuk(spriteGumpal([80, 64, 60], 0.4)),
    ],
    asap: masuk(spriteGumpal([226, 226, 234], 0.8)),
    koin: masuk(spriteKoin()),
    tepiKoin: masuk(spriteTepiKoin()),
    uang: [
      [masuk(spriteUang([70, 200, 110], true)), masuk(spriteUang([70, 200, 110], false))],
      [masuk(spriteUang([255, 110, 165], true)), masuk(spriteUang([255, 110, 165], false))],
    ],
    balon: WARNA_BALON.map((c) => masuk(spriteBalon(c))),
    salju: [masuk(spriteSalju(false)), masuk(spriteSalju(true))],
    kelopak: WARNA_KELOPAK.map((c) => masuk(spriteKelopak(c))),
    gelembung: masuk(spriteGelembung()),
    mahkota: masuk(spriteMahkota()),
    roket: masuk(spriteRoket()),
  };
  const g = kemas(daftar);
  return (SPRITE = {
    hati: idx.hati.map((i) => g[i]),
    kilau: g[idx.kilau],
    glow: idx.glow.map((i) => g[i]),
    api: idx.api.map((i) => g[i]),
    asap: g[idx.asap],
    koin: g[idx.koin],
    tepiKoin: g[idx.tepiKoin],
    uang: idx.uang.map((u) => u.map((i) => g[i])),
    balon: idx.balon.map((i) => g[i]),
    salju: idx.salju.map((i) => g[i]),
    kelopak: idx.kelopak.map((i) => g[i]),
    gelembung: g[idx.gelembung],
    mahkota: g[idx.mahkota],
    roket: g[idx.roket],
    konfeti: WARNA_PESTA.map((c) => [rgba(c, 1), rgba(terang(c, 0.45), 1), rgba(gelap(c, 0.62), 1)]),
    pelangi: PELANGI.map((c) => rgba(c, 1)),
  });
}

// ---------- partikel ----------

const HATI = 0;
const KONFETI = 1;
const PERCIK = 2;
const KILAU = 3;
const UANG = 4;
const KOIN = 5;
const BALON = 6;
const ASAP = 7;
const API = 8;
const GLOW = 9;
const SALJU = 10;
const KELOPAK = 11;
const GELEMBUNG = 12;
const TITIK = 13;
const JUMLAH_JENIS = 14;

interface Partikel {
  j: number;
  lapis: number;
  tambah: boolean;
  suasana: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  ax: number;
  ay: number;
  seret: number;
  rot: number;
  vr: number;
  flip: number;
  vflip: number;
  goyA: number;
  goyF: number;
  goyP: number;
  kelip: number;
  umur: number;
  maks: number;
  r: number;
  w: number;
  alfa: number;
  /** >0: muncul membesar (pop) selama sekian detik; <0: hanya memudar masuk. */
  muncul: number;
  /** Bagian akhir umur (0..1) untuk memudar keluar. */
  pudar: number;
  tumbuh: number;
  pantul: number;
  lantai: number;
}

/** Kolam partikel tunggal dengan batas keras; objek dipakai ulang supaya tidak membebani GC. */
class Kolam {
  daftar: Partikel[] = [];
  private cadangan: Partikel[] = [];
  /** Partikel bekas saat kolam penuh — ditulis lalu dibuang (pemanggil tak perlu cek null). */
  private buangan = {} as Partikel;
  readonly hitungSuasana = new Array<number>(JUMLAH_JENIS).fill(0);

  get sisa() {
    return MAKS_PARTIKEL - this.daftar.length;
  }

  baru(j: number, x: number, y: number, r: number): Partikel {
    let p: Partikel;
    if (this.daftar.length >= MAKS_PARTIKEL) p = this.buangan;
    else {
      p = this.cadangan.pop() ?? ({} as Partikel);
      this.daftar.push(p);
    }
    p.j = j;
    p.lapis = 0;
    p.tambah = false;
    p.suasana = false;
    p.x = x;
    p.y = y;
    p.vx = p.vy = p.ax = p.ay = p.seret = 0;
    p.rot = p.vr = p.flip = p.vflip = 0;
    p.goyA = p.goyF = p.goyP = p.kelip = 0;
    p.umur = 0;
    p.maks = 1;
    p.r = r;
    p.w = 0;
    p.alfa = 1;
    p.muncul = 0;
    p.pudar = 0;
    p.tumbuh = 0;
    p.pantul = 0;
    p.lantai = 0;
    return p;
  }

  perbarui(dt: number, W: number, H: number, m: number) {
    const d = this.daftar;
    const hs = this.hitungSuasana;
    hs.fill(0);
    let n = 0;
    for (let i = 0; i < d.length; i++) {
      const p = d[i];
      p.umur += dt;
      let hidup = p.umur < p.maks;
      if (hidup) {
        p.vx += p.ax * dt;
        p.vy += p.ay * dt;
        if (p.seret) {
          const f = Math.exp(-p.seret * dt);
          p.vx *= f;
          p.vy *= f;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        p.flip += p.vflip * dt;
        if (p.pantul > 0 && p.y > p.lantai && p.vy > 0) {
          p.y = p.lantai;
          p.vy *= -0.42;
          p.vx *= 0.7;
          p.vflip *= 0.6;
          p.pantul--;
        }
        const tepi = p.r * 4 + 0.08 * m + p.goyA;
        if ((p.y > H + tepi && p.vy >= 0) || (p.y < -tepi && p.vy <= 0) || (p.x < -tepi && p.vx <= 0) || (p.x > W + tepi && p.vx >= 0)) hidup = false;
      }
      if (hidup) {
        d[n++] = p;
        if (p.suasana) hs[p.j]++;
      } else this.cadangan.push(p);
    }
    d.length = n;
  }

  buang(syarat: (p: Partikel) => boolean) {
    const sisa: Partikel[] = [];
    for (const p of this.daftar) (syarat(p) ? this.cadangan : sisa).push(p);
    this.daftar = sisa;
  }

  gambar(ctx: Ctx, sp: Sprite, lapis: number, tambah: boolean) {
    let ada = false;
    for (const p of this.daftar) {
      if (p.lapis !== lapis || p.tambah !== tambah) continue;
      ada = true;
      gambarPartikel(ctx, sp, p);
    }
    if (ada) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
    }
  }
}

function gambarPartikel(ctx: Ctx, sp: Sprite, p: Partikel) {
  const u = p.umur / p.maks;
  let a = p.alfa;
  let s = p.r;
  if (p.muncul > 0) {
    const k = p.umur / p.muncul;
    if (k < 1) {
      s *= keluarBalik(k, 2.2);
      a *= jepit(k * 2.5);
    }
  } else if (p.muncul < 0) a *= jepit(p.umur / -p.muncul);
  if (p.pudar > 0 && u > 1 - p.pudar) a *= (1 - u) / p.pudar;
  if (p.kelip && p.j !== KOIN) a *= 0.45 + 0.55 * Math.abs(Math.sin(p.kelip * p.umur + p.goyP));
  if (p.tumbuh) s *= 1 + p.tumbuh * u;
  if (a <= 0.004 || s <= 0.1) return;
  const x = p.goyA ? p.x + p.goyA * Math.sin(p.goyF * p.umur + p.goyP) : p.x;
  const y = p.y;
  ctx.globalAlpha = a > 1 ? 1 : a;
  switch (p.j) {
    case HATI: {
      const r = p.rot + (p.goyA ? Math.sin(p.goyF * p.umur + p.goyP + 1) * 0.18 : 0);
      const c = Math.cos(r) * s;
      const n = Math.sin(r) * s;
      ctx.setTransform(c, n, -n, c, x, y);
      lukis(ctx, sp.hati[p.w], -1, -1, 2, 2);
      break;
    }
    case KONFETI: {
      const sy = Math.cos(p.flip);
      const c = Math.cos(p.rot);
      const n = Math.sin(p.rot);
      ctx.setTransform(c, n, -n * sy, c * sy, x, y);
      const warna = sp.konfeti[p.w % 10];
      ctx.fillStyle = sy > 0.45 ? warna[0] : sy < -0.45 ? warna[2] : warna[1];
      const bentuk = Math.floor(p.w / 10);
      if (bentuk === 2) {
        ctx.beginPath();
        ctx.arc(0, 0, s * 0.75, 0, TAU);
        ctx.fill();
      } else if (bentuk === 1) ctx.fillRect(-s * 1.6, -s * 0.32, s * 3.2, s * 0.64);
      else ctx.fillRect(-s, -s * 0.6, s * 2, s * 1.2);
      break;
    }
    case PERCIK: {
      const v = Math.hypot(p.vx, p.vy);
      const panjang = s + v * 0.07;
      const c = v > 0.001 ? p.vx / v : 1;
      const n = v > 0.001 ? p.vy / v : 0;
      ctx.setTransform(c, n, -n, c, x, y);
      lukis(ctx, sp.glow[p.w], -panjang * 1.5, -s, panjang * 2, s * 2);
      break;
    }
    case KILAU: {
      const k = p.pudar > 0 || p.muncul < 0 ? 0.35 + 0.65 * Math.min(1, a / p.alfa) : 1;
      const r = s * k;
      const c = Math.cos(p.rot) * r;
      const n = Math.sin(p.rot) * r;
      ctx.setTransform(c, n, -n, c, x, y);
      lukis(ctx, sp.kilau, -1, -1, 2, 2);
      break;
    }
    case UANG: {
      const sy = Math.cos(p.flip);
      const c = Math.cos(p.rot);
      const n = Math.sin(p.rot);
      ctx.setTransform(c, n, -n * sy, c * sy, x, y);
      lukis(ctx, sp.uang[p.w][sy >= 0 ? 0 : 1], -s, -s / 2, s * 2, s);
      break;
    }
    case KOIN: {
      const cf = Math.cos(p.flip);
      const sf = Math.sin(p.flip);
      const tebal = s * 0.18;
      const c = Math.cos(p.rot);
      const n = Math.sin(p.rot);
      // Tepi koin (gabungan muka depan & belakang) lalu muka koin.
      const lebarTepi = Math.abs(cf) * s + Math.abs(sf) * tebal * 0.5;
      ctx.setTransform(c, n, -n, c, x - c * sf * tebal * 0.5, y - n * sf * tebal * 0.5);
      lukis(ctx, sp.tepiKoin, -lebarTepi, -s, lebarTepi * 2, s * 2);
      const lebarMuka = Math.abs(cf) * s;
      if (lebarMuka > 0.5) {
        ctx.setTransform(c, n, -n, c, x + c * sf * tebal * 0.5, y + n * sf * tebal * 0.5);
        lukis(ctx, sp.koin, -lebarMuka, -s, lebarMuka * 2, s * 2);
      }
      const kilat = Math.sin(p.kelip * p.umur + p.goyP);
      if (kilat > 0.82 && lebarMuka > s * 0.4) {
        const r = s * 0.9 * ((kilat - 0.82) / 0.18);
        ctx.setTransform(r, 0, 0, r, x - s * 0.35, y - s * 0.4);
        lukis(ctx, sp.kilau, -1, -1, 2, 2);
      }
      break;
    }
    case BALON: {
      const miring = p.goyA ? Math.cos(p.goyF * p.umur + p.goyP) * 0.14 : 0;
      const c = Math.cos(miring);
      const n = Math.sin(miring);
      // Tali: dari simpul balon, melambai.
      const kx = x - n * s * 1.45;
      const ky = y + c * s * 1.45;
      const ayun = Math.sin(p.umur * 2.6 + p.goyP) * s * 0.5;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.beginPath();
      ctx.moveTo(kx, ky);
      ctx.bezierCurveTo(kx + ayun, ky + s * 1, kx - ayun, ky + s * 2, kx + ayun * 0.6, ky + s * 3.2);
      ctx.lineWidth = Math.max(1, s * 0.05);
      ctx.strokeStyle = 'rgba(245,245,245,0.85)';
      ctx.stroke();
      const k = s / 38;
      ctx.setTransform(c * k, n * k, -n * k, c * k, x, y);
      lukis(ctx, sp.balon[p.w], -48, -50, 96, 128);
      break;
    }
    case ASAP:
    case GLOW: {
      ctx.setTransform(s, 0, 0, s, x, y);
      lukis(ctx, p.j === ASAP ? sp.asap : sp.glow[p.w], -1, -1, 2, 2);
      break;
    }
    case API: {
      // Lidah api memanjang searah gerak; warna berganti putih-kuning → jingga → merah → asap.
      const img = sp.api[u < 0.2 ? 0 : u < 0.48 ? 1 : u < 0.78 ? 2 : 3];
      const v = Math.hypot(p.vx, p.vy);
      const regang = 1 + Math.min(1.3, v / (p.r * 30 + 1));
      const c = v > 0.01 ? p.vx / v : 1;
      const n = v > 0.01 ? p.vy / v : 0;
      ctx.setTransform(c * s * regang, n * s * regang, -n * s, c * s, x, y);
      lukis(ctx, img, -1, -1, 2, 2);
      break;
    }
    case SALJU: {
      const c = Math.cos(p.rot) * s;
      const n = Math.sin(p.rot) * s;
      ctx.setTransform(c, n, -n, c, x, y);
      lukis(ctx, sp.salju[p.w], -1, -1, 2, 2);
      break;
    }
    case KELOPAK: {
      const sy = Math.cos(p.flip);
      const c = Math.cos(p.rot) * s;
      const n = Math.sin(p.rot) * s;
      ctx.setTransform(c, n, -n * sy, c * sy, x, y);
      lukis(ctx, sp.kelopak[p.w], -1, -1, 2, 2);
      break;
    }
    case GELEMBUNG: {
      const sisa = p.maks - p.umur;
      if (sisa < 0.14) {
        // Pecah: cincin mengembang lalu hilang.
        const k = 1 - sisa / 0.14;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = a * (1 - k);
        ctx.beginPath();
        ctx.arc(x, y, s * (1 + k * 0.5), 0, TAU);
        ctx.setLineDash([s * 0.25, s * 0.35]);
        ctx.lineWidth = Math.max(1, s * 0.06);
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
        ctx.setLineDash([]);
        break;
      }
      const goyang = Math.sin(p.umur * 5 + p.goyP) * 0.05;
      ctx.setTransform(s * (1 + goyang), 0, 0, s * (1 - goyang), x, y);
      lukis(ctx, sp.gelembung, -1.1, -1.1, 2.2, 2.2);
      break;
    }
    case TITIK: {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = sp.pelangi[p.w];
      ctx.beginPath();
      ctx.arc(x, y, s, 0, TAU);
      ctx.fill();
      break;
    }
  }
}

// ---------- teks besar ----------

interface GayaTeks {
  isi: readonly string[];
  garis: string;
  luar?: string;
  bayang?: string;
}

/** Teks tebal ala stiker: bayangan, garis luar putih, garis gelap, isi bergradasi. (x,y) = tengah teks. */
function teksStiker(ctx: Ctx, teks: string, x: number, y: number, ukuran: number, rot: number, sx: number, sy: number, alfa: number, g: GayaTeks) {
  if (alfa <= 0.01 || ukuran < 1) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(sx, sy);
  ctx.globalAlpha = jepit(alfa);
  ctx.font = `800 ${ukuran}px ${FONT_JUDUL}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  const dy = ukuran * 0.06; // Baloo 2 duduk agak tinggi; geser supaya tampak di tengah.
  if (g.bayang) {
    ctx.fillStyle = g.bayang;
    ctx.strokeStyle = g.bayang;
    ctx.lineWidth = ukuran * 0.3;
    ctx.strokeText(teks, ukuran * 0.04, dy + ukuran * 0.07);
    ctx.fillText(teks, ukuran * 0.04, dy + ukuran * 0.07);
  }
  if (g.luar) {
    ctx.lineWidth = ukuran * 0.3;
    ctx.strokeStyle = g.luar;
    ctx.strokeText(teks, 0, dy);
  }
  ctx.lineWidth = ukuran * 0.17;
  ctx.strokeStyle = g.garis;
  ctx.strokeText(teks, 0, dy);
  if (g.isi.length > 1) {
    const gr = ctx.createLinearGradient(0, -ukuran * 0.42, 0, ukuran * 0.42);
    g.isi.forEach((w, i) => gr.addColorStop(i / (g.isi.length - 1), w));
    ctx.fillStyle = gr;
  } else ctx.fillStyle = g.isi[0];
  ctx.fillText(teks, 0, dy);
  ctx.restore();
}

function lebarTeks(ctx: Ctx, teks: string, ukuran: number) {
  ctx.font = `800 ${ukuran}px ${FONT_JUDUL}`;
  return ctx.measureText(teks).width;
}

// ---------- tembolok teks & latar (digambar sekali, lalu cukup drawImage) ----------

interface GambarTeks {
  k: Kanvas;
  w: number;
  h: number;
  u: number;
}

let ctxUkur: Ctx | null = null;
const TEMBOLOK_TEKS = new Map<string, GambarTeks>();
let pikselTeks = 0;
const TEMBOLOK_LATAR = new Map<string, Kanvas>();

function fontSiap(u: number) {
  try {
    return !document.fonts || document.fonts.check(`800 ${u}px ${FONT_JUDUL}`);
  } catch {
    return true;
  }
}

/** Teks stiker sebagai gambar siap pakai. null bila font belum termuat (jangan simpan huruf cadangan). */
function gambarTeks(teks: string, ukuran: number, g: GayaTeks): GambarTeks | null {
  const u = Math.max(4, Math.round(ukuran));
  const kunci = `${teks}|${u}|${g.isi.join()}|${g.garis}|${g.luar ?? ''}|${g.bayang ?? ''}`;
  const ada = TEMBOLOK_TEKS.get(kunci);
  if (ada) {
    // Tandai baru dipakai (Map menjaga urutan sisip → yang paling depan = paling lama tak dipakai).
    TEMBOLOK_TEKS.delete(kunci);
    TEMBOLOK_TEKS.set(kunci, ada);
    return ada;
  }
  if (!fontSiap(u)) return null;
  ctxUkur ??= document.createElement('canvas').getContext('2d');
  if (!ctxUkur) return null;
  const w = Math.ceil(lebarTeks(ctxUkur, teks, u) + u * 0.55);
  const h = Math.ceil(u * 1.8);
  const hasil = { k: kanvas(w, h, (c) => teksStiker(c, teks, w / 2, h / 2, u, 0, 1, 1, 1, g)), w, h, u };
  TEMBOLOK_TEKS.set(kunci, hasil);
  pikselTeks += w * h;
  // Batas memori ±24 MB: buang yang paling lama tak dipakai.
  for (const [kk, v] of TEMBOLOK_TEKS) {
    if (pikselTeks <= 6e6 || v === hasil) break;
    TEMBOLOK_TEKS.delete(kk);
    pikselTeks -= v.w * v.h;
  }
  return hasil;
}

/** Seperti teksStiker, tetapi memakai tembolok (jauh lebih ringan untuk teks besar bergaris tebal). */
function teksCepat(ctx: Ctx, teks: string, x: number, y: number, ukuran: number, rot: number, sx: number, sy: number, alfa: number, g: GayaTeks) {
  if (alfa <= 0.01) return;
  const gt = gambarTeks(teks, ukuran, g);
  if (!gt) {
    teksStiker(ctx, teks, x, y, ukuran, rot, sx, sy, alfa, g);
    return;
  }
  const f = ukuran / gt.u;
  const c = Math.cos(rot);
  const n = Math.sin(rot);
  ctx.globalAlpha = jepit(alfa);
  ctx.setTransform(c * sx * f, n * sx * f, -n * sy * f, c * sy * f, x, y);
  ctx.drawImage(gt.k, -gt.w / 2, -gt.h / 2);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
}

/** Cahaya emas di tepi layar (kecil, lalu direntangkan — gradien halus tetap mulus). */
function gambarVinyet(W: number, H: number): Kanvas {
  const w = 128;
  const h = Math.max(16, Math.round((128 * H) / W));
  const kunci = `vinyet${h}`;
  let k = TEMBOLOK_LATAR.get(kunci);
  if (!k) {
    k = kanvas(w, h, (g) => {
      const R = Math.max(w, h);
      const gr = g.createRadialGradient(w / 2, h / 2, R * 0.32, w / 2, h / 2, R * 0.78);
      gr.addColorStop(0, 'rgba(255,200,50,0)');
      gr.addColorStop(1, 'rgba(255,190,40,1)');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    });
    TEMBOLOK_LATAR.set(kunci, k);
  }
  return k;
}

/** Sinar cahaya 16 jari-jari, memudar ke tepi (jari-jari 256 px). */
function gambarSinar(warna: string): Kanvas {
  const kunci = `sinar${warna}`;
  let k = TEMBOLOK_LATAR.get(kunci);
  if (!k) {
    k = kanvas(512, 512, (g) => {
      g.translate(256, 256);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, 256);
      gr.addColorStop(0, warna);
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.beginPath();
      for (let i = 0; i < 16; i++) {
        const s0 = (i / 16) * TAU;
        g.moveTo(0, 0);
        g.arc(0, 0, 256, s0, s0 + TAU / 34);
        g.closePath();
      }
      g.fill();
    });
    TEMBOLOK_LATAR.set(kunci, k);
  }
  return k;
}

const POLA_EMOJI = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}‍︎️⃣]/gu;

// ---------- wajah di ruang layar ----------

interface WajahLayar {
  j: JejakWajah;
  p: (i: number) => Titik;
  c: Titik;
  kanan: Titik;
  atas: Titik;
  s: number;
}

/** Titik wajah dibawa ke piksel kanvas (ikut transformasi yang sedang berlaku, mis. getaran layar). */
function wajahLayar(j: JejakWajah, M: DOMMatrix): WajahLayar {
  const b = j.bingkai;
  const ambil = (i: number) => j.titik[i] ?? b.c;
  if (M.isIdentity) return { j, p: ambil, c: b.c, kanan: b.kanan, atas: b.atas, s: b.s };
  const tr = (q: Titik): Titik => ({ x: M.a * q.x + M.c * q.y + M.e, y: M.b * q.x + M.d * q.y + M.f });
  const vek = (v: Titik): Titik => {
    const x = M.a * v.x + M.c * v.y;
    const y = M.b * v.x + M.d * v.y;
    const l = Math.hypot(x, y) || 1;
    return { x: x / l, y: y / l };
  };
  return { j, p: (i) => tr(ambil(i)), c: tr(b.c), kanan: vek(b.kanan), atas: vek(b.atas), s: b.s * (Math.hypot(M.a, M.b) || 1) };
}

// ---------- animasi sekali jalan ----------

interface Konteks {
  ctx: Ctx;
  W: number;
  H: number;
  m: number;
  dt: number;
  waktu: number;
  kolam: Kolam;
  sp: Sprite;
  utama: WajahLayar | null;
}

interface RoketKembang {
  t0: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  ty: number;
  warna: number;
  warna2: number;
  jenis: number;
  terbang: boolean;
  meledak: boolean;
}

interface Sambaran {
  t: number;
  utama: Titik[];
  cabang: Titik[][];
  tumbuk: Titik;
  teks: string;
  kuat: number;
}

interface Animasi {
  id: string;
  t: number;
  durasi: number;
  akum: Record<string, number>;
  siap: boolean;
  n: number;
  teks: string;
  rot: number;
  skema: number;
  roket?: RoketKembang[];
  sambar?: Sambaran[];
  jangkar?: { x: number; y: number; sudut: number; lebar: number };
  jalur?: JalurRoket;
  tata?: TataSpanduk;
  kunciTata?: string;
  acakan?: number[];
}

interface DefKejutan {
  durasi: number;
  /** Lahirkan partikel / perbarui status (sebelum partikel digerakkan). */
  langkah?: (a: Animasi, k: Konteks) => void;
  /** Di bawah semua partikel (mis. layar meredup). */
  belakang?: (a: Animasi, k: Konteks) => void;
  /** Di atas partikel lapis bawah (teks, mahkota, roket). */
  depan?: (a: Animasi, k: Konteks) => void;
  /** Paling atas (kilat putih). */
  atas?: (a: Animasi, k: Konteks) => void;
  getar?: (a: Animasi) => number;
}

/** Konfeti kertas: bentuk 0 persegi, 1 pita, 2 bulat. */
function konfetiAcak(q: Partikel) {
  const r = Math.random();
  q.w = (r < 0.6 ? 0 : r < 0.85 ? 10 : 20) + Math.floor(Math.random() * WARNA_PESTA.length);
  q.rot = acak(0, TAU);
  q.vr = acak(-7, 7);
  q.flip = acak(0, TAU);
  q.vflip = acak(6, 13) * tanda();
}

function hentakan(t: number, mulai: number, lama: number, kuat: number) {
  if (t < mulai || t > mulai + lama) return 0;
  return kuat * (1 - (t - mulai) / lama) ** 2;
}

function pancarkanKilau(kolam: Kolam, x: number, y: number, jumlah: number, r: number, laju: number, lapis = 1) {
  for (let i = 0; i < jumlah; i++) {
    const sd = acak(0, TAU);
    const v = laju * acak(0.4, 1);
    const q = kolam.baru(KILAU, x, y, r * acak(0.6, 1.1));
    q.vx = Math.cos(sd) * v;
    q.vy = Math.sin(sd) * v;
    q.seret = 3;
    q.rot = acak(0, 1);
    q.vr = acak(-3, 3);
    q.maks = acak(0.5, 0.9);
    q.muncul = 0.15;
    q.pudar = 0.6;
    q.lapis = lapis;
  }
}

function hujanHati(a: Animasi, k: Konteks, ox: number, oy: number) {
  const { m, H, kolam } = k;
  const n = lahirkan(a.akum, 'h', a.t < 0.5 ? 44 : 30, k.dt);
  for (let i = 0; i < n; i++) {
    const q = kolam.baru(HATI, ox + acak(-0.03, 0.03) * m, oy, acak(0.026, 0.05) * m);
    q.vx = acak(-0.26, 0.03) * m;
    q.vy = -(acak(0.28, 0.46) * H + 0.1 * m);
    q.goyA = acak(0.02, 0.07) * m;
    q.goyF = acak(2, 4);
    q.goyP = acak(0, TAU);
    q.rot = acak(-0.3, 0.3);
    q.w = Math.floor(Math.random() * WARNA_HATI.length);
    q.maks = acak(1.8, 2.8);
    q.muncul = 0.3;
    q.pudar = 0.35;
    q.lapis = q.r > 0.04 * m ? 1 : 0;
  }
}

function salvoKonfeti(k: Konteks, jumlah: number, kuat: number) {
  const { W, H, m, kolam } = k;
  for (const sisi of [-1, 1]) {
    const ox = sisi < 0 ? -0.01 * W : 1.01 * W;
    const oy = H + 0.01 * m;
    const kilat = kolam.baru(GLOW, ox, oy - 0.02 * m, 0.16 * m);
    kilat.tambah = true;
    kilat.w = 1;
    kilat.maks = 0.35;
    kilat.pudar = 1;
    for (let i = 0; i < 5; i++) {
      const q = kolam.baru(ASAP, ox + sisi * -acak(0.02, 0.08) * m, oy - acak(0.02, 0.1) * m, acak(0.03, 0.05) * m);
      q.vx = -sisi * acak(0.05, 0.2) * m;
      q.vy = -acak(0.1, 0.3) * m;
      q.seret = 2;
      q.tumbuh = 2;
      q.maks = acak(0.6, 1);
      q.alfa = 0.6;
      q.pudar = 1;
    }
    const seret = 2.3;
    for (let i = 0; i < jumlah; i++) {
      const tx = sisi < 0 ? acak(0.06, 0.72) * W : acak(0.28, 0.94) * W;
      const ty = acak(0.03, 0.55) * H;
      const q = kolam.baru(KONFETI, ox, oy, acak(0.011, 0.018) * m);
      q.seret = seret;
      q.vx = (tx - ox) * seret * kuat * acak(0.85, 1.1);
      q.vy = (ty - oy) * seret * kuat * acak(0.95, 1.12) - 0.25 * m;
      q.ay = 0.55 * m;
      q.goyA = acak(0.008, 0.025) * m;
      q.goyF = acak(3, 6);
      q.goyP = acak(0, TAU);
      q.maks = acak(4.5, 6);
      q.pudar = 0.18;
      q.lapis = Math.random() < 0.5 ? 0 : 1;
      konfetiAcak(q);
    }
  }
}

const PEONI = 0;
const CINCIN = 1;
const DEDALU = 2;

function ledakkan(r: RoketKembang, k: Konteks) {
  const { kolam, m } = k;
  const kilat = kolam.baru(GLOW, r.x, r.y, 0.17 * m);
  kilat.tambah = true;
  kilat.w = r.warna;
  kilat.maks = 0.45;
  kilat.pudar = 1;
  kilat.tumbuh = 0.5;
  const N = Math.min(r.jenis === CINCIN ? 60 : 90, Math.max(0, kolam.sisa - 20));
  const V = 1.0 * m;
  const miring = acak(-0.5, 0.5);
  for (let i = 0; i < N; i++) {
    const sd = (i / N) * TAU + acak(-0.04, 0.04);
    const q = kolam.baru(PERCIK, r.x, r.y, acak(0.009, 0.014) * m);
    q.tambah = true;
    q.seret = 3.4;
    q.ay = 0.16 * m;
    q.maks = acak(1.1, 1.6);
    q.pudar = 0.55;
    q.w = r.warna;
    let v = V * acak(0.9, 1);
    if (r.jenis === PEONI) {
      // Bola: proyeksi titik-titik pada permukaan bola (padat di tepi), inti berwarna kedua.
      if (i % 4 === 0) {
        v = V * acak(0.3, 0.5);
        q.w = r.warna2;
      } else v = V * Math.sqrt(1 - acak(-1, 1) ** 2) * acak(0.95, 1);
    }
    let vx = Math.cos(sd) * v;
    let vy = Math.sin(sd) * v;
    if (r.jenis === CINCIN) {
      // Cincin miring: lingkaran dipipihkan lalu diputar.
      vy *= 0.5;
      const c = Math.cos(miring);
      const s = Math.sin(miring);
      [vx, vy] = [vx * c - vy * s, vx * s + vy * c];
    } else if (r.jenis === DEDALU) {
      v *= acak(0.4, 1);
      vx = Math.cos(sd) * v * 0.9;
      vy = Math.sin(sd) * v * 0.9;
      q.seret = 2.4;
      q.ay = 0.32 * m;
      q.maks = acak(1.7, 2.3);
      q.w = EMAS_KEMBANG;
      q.kelip = acak(14, 24);
    }
    if (r.jenis !== DEDALU && Math.random() < 0.3) q.kelip = acak(16, 28);
    q.vx = vx;
    q.vy = vy;
  }
}

/** Kilat bergerigi: titik tengah digeser acak berulang (makin halus makin kecil geserannya). */
function jalurPetir(a: Titik, b: Titik, kedalaman: number, kasar: number): Titik[] {
  let pts = [a, b];
  let simpang = Math.hypot(b.x - a.x, b.y - a.y) * kasar;
  for (let d = 0; d < kedalaman; d++) {
    const baru: Titik[] = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i - 1];
      const q = pts[i];
      const dx = q.x - p.x;
      const dy = q.y - p.y;
      const l = Math.hypot(dx, dy) || 1;
      const o = acak(-1, 1) * simpang;
      baru.push({ x: (p.x + q.x) / 2 - (dy / l) * o, y: (p.y + q.y) / 2 + (dx / l) * o }, q);
    }
    pts = baru;
    simpang *= 0.5;
  }
  return pts;
}

function buatSambaran(k: Konteks, t: number, kanan: boolean, teks: string, kuat: number): Sambaran {
  const { W, H } = k;
  const tumbuk = { x: (kanan ? acak(0.7, 0.86) : acak(0.14, 0.3)) * W, y: acak(0.86, 0.94) * H };
  const s: Sambaran = { t, utama: [], cabang: [], tumbuk, teks, kuat };
  bentukSambaran(s, k);
  return s;
}

function bentukSambaran(s: Sambaran, k: Konteks) {
  const { W, H } = k;
  const awal = { x: s.tumbuk.x + acak(-0.12, 0.12) * W, y: -0.03 * H };
  s.utama = jalurPetir(awal, s.tumbuk, 6, 0.22);
  s.cabang = [];
  for (let c = 0; c < 3; c++) {
    const i = Math.floor(acak(0.15, 0.6) * s.utama.length);
    const p = s.utama[i];
    const q = s.utama[i + 1];
    const sd = Math.atan2(q.y - p.y, q.x - p.x) + acak(0.4, 0.9) * tanda();
    const pj = acak(0.12, 0.26) * H;
    s.cabang.push(jalurPetir(p, { x: p.x + Math.cos(sd) * pj, y: p.y + Math.sin(sd) * pj }, 4, 0.25));
  }
}

function garisJalur(ctx: Ctx, pts: Titik[]) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.stroke();
}

/** Mahkota bertumpu di atas kepala wajah utama (atau tengah atas bila tak ada wajah). */
function jangkarMahkota(k: Konteks) {
  const f = k.utama;
  if (!f) {
    const lebar = 0.34 * k.m;
    return { x: k.W / 2, y: 0.1 * k.m + lebar * 0.78, sudut: 0, lebar };
  }
  const dahi = f.p(T.dahi);
  return { x: dahi.x + f.atas.x * 0.2 * f.s, y: dahi.y + f.atas.y * 0.2 * f.s, sudut: Math.atan2(f.kanan.y, f.kanan.x), lebar: 0.8 * f.s };
}

/** Posisi & ukuran teks "SULTAN!": di bawah bila wajah di atas/tengah, di atas bila wajah di bawah. */
function tataSultan(k: Konteks) {
  const { ctx, W, H, m } = k;
  const f = k.utama;
  const y = !f || f.c.y < H * 0.58 ? H - Math.max(0.2 * m, H * 0.17) : Math.max(0.17 * m, H * 0.15);
  let u = 0.2 * m;
  const lebar = lebarTeks(ctx, 'SULTAN!', u);
  if (lebar > W * 0.84) u *= (W * 0.84) / lebar;
  return { y, u, lebar: Math.min(lebar, W * 0.84) };
}

function gambarMahkota(ctx: Ctx, sp: Sprite, x: number, y: number, sudut: number, lebar: number, alfa: number) {
  const k = lebar / 230;
  const c = Math.cos(sudut) * k;
  const n = Math.sin(sudut) * k;
  ctx.globalAlpha = jepit(alfa);
  ctx.setTransform(c, n, -n, c, x, y);
  lukis(ctx, sp.mahkota, -125, -182, 256, 216);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
}

const KATA_MANTAP = ['MANTAP!', 'GASKEUN!', 'KEREN!', 'WOW!', 'JOSS!'];
const SKEMA_MANTAP: { isi: string[]; garis: string; sinar: [string, string] }[] = [
  { isi: ['#fffbd0', '#ffd21f', '#ff8a00'], garis: '#3b0a45', sinar: ['#fff6b0', '#ffb300'] },
  { isi: ['#effeff', '#5ce1ff', '#1e7bff'], garis: '#0b1d4f', sinar: ['#e2fcff', '#4fc3ff'] },
  { isi: ['#fff0f8', '#ff6fb5', '#e0207a'], garis: '#4a0730', sinar: ['#ffe0f0', '#ff5fa8'] },
  { isi: ['#f6ffe8', '#a5ff5c', '#2fbf2f'], garis: '#0f3d10', sinar: ['#f2ffd8', '#8ff05a'] },
];
const EMAS: GayaTeks = { isi: ['#fffbe0', '#ffe066', '#ffb300', '#c77800'], garis: '#4a2600', luar: '#ffffff', bayang: 'rgba(60,25,0,0.45)' };

interface JalurRoket {
  titik: Titik[];
  jarak: number[];
  lama: number;
}

function bezier(p0: Titik, p1: Titik, p2: Titik, p3: Titik, t: number): Titik {
  const s = 1 - t;
  const a = s * s * s;
  const b = 3 * s * s * t;
  const c = 3 * s * t * t;
  const d = t * t * t;
  return { x: a * p0.x + b * p1.x + c * p2.x + d * p3.x, y: a * p0.y + b * p1.y + c * p2.y + d * p3.y };
}

/**
 * Jalur roket: masuk dari kiri bawah, berputar satu lingkaran mengelilingi kepala (bukan menabrak wajah),
 * lalu melesat keluar ke kanan atas. Disimpan sebagai garis patah + jarak kumulatif supaya lajunya rata.
 */
function buatJalurRoket(k: Konteks): JalurRoket {
  const { W, H, m } = k;
  const f = k.utama;
  const c = f ? { x: f.c.x + f.atas.x * 0.1 * f.s, y: f.c.y + f.atas.y * 0.1 * f.s } : { x: W / 2, y: H * 0.45 };
  const R = f ? jepit(0.85 * f.s, 0.12 * m, 0.32 * m) : 0.22 * m;
  const B = { x: c.x, y: c.y + R };
  const titik: Titik[] = [];
  const awal = { x: -0.15 * m, y: Math.min(H + 0.05 * m, B.y + 0.25 * m) };
  for (let i = 0; i <= 30; i++) titik.push(bezier(awal, { x: (awal.x + B.x) / 2, y: B.y + 0.12 * m }, { x: B.x - R * 1.1, y: B.y }, B, i / 30));
  for (let i = 1; i <= 64; i++) {
    const s = (i / 64) * TAU;
    titik.push({ x: c.x + R * Math.sin(s), y: c.y + R * Math.cos(s) });
  }
  const akhir = { x: W + 0.2 * m, y: -0.2 * m };
  for (let i = 1; i <= 30; i++) titik.push(bezier(B, { x: B.x + R * 1.2, y: B.y }, { x: Math.max(B.x + R, W * 0.85), y: Math.min(c.y - R * 0.5, H * 0.4) }, akhir, i / 30));
  const jarak = [0];
  for (let i = 1; i < titik.length; i++) jarak.push(jarak[i - 1] + Math.hypot(titik[i].x - titik[i - 1].x, titik[i].y - titik[i - 1].y));
  return { titik, jarak, lama: jepit(jarak[jarak.length - 1] / (1.5 * m), 2.2, 3.3) };
}

/** Posisi & arah (satuan) roket pada waktu t. */
function posisiRoket(j: JalurRoket, t: number): { p: Titik; dx: number; dy: number } {
  const total = j.jarak[j.jarak.length - 1];
  const d = total * jepit(t / j.lama);
  let lo = 0;
  let hi = j.jarak.length - 1;
  while (hi - lo > 1) {
    const tengahIdx = (lo + hi) >> 1;
    if (j.jarak[tengahIdx] < d) lo = tengahIdx;
    else hi = tengahIdx;
  }
  const a = j.titik[lo];
  const b = j.titik[hi];
  const seg = j.jarak[hi] - j.jarak[lo] || 1;
  const u = (d - j.jarak[lo]) / seg;
  const dx = (b.x - a.x) / seg;
  const dy = (b.y - a.y) / seg;
  return { p: { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }, dx, dy };
}

interface TataSpanduk {
  baris: string[];
  ukuran: number;
  lebar: number;
  tinggi: number;
}

/** Tata letak spanduk disimpan per animasi; dihitung ulang hanya bila ukuran kanvas / kesiapan font berubah. */
function tataSpandukUntuk(a: Animasi, k: Konteks): TataSpanduk {
  const kunci = `${k.W}x${k.H}${fontSiap(Math.round(0.074 * k.m))}`;
  if (!a.tata || a.kunciTata !== kunci) {
    a.tata = tataSpanduk(k.ctx, a.teks, k.m, Math.min(k.W * 0.92, 1.6 * k.m));
    a.kunciTata = kunci;
  }
  return a.tata;
}

/** Atur teks spanduk: satu baris (font mengecil), lalu dua baris, terakhir dipotong dengan "…". */
function tataSpanduk(ctx: Ctx, teks: string, m: number, lebarMaks: number): TataSpanduk {
  const tinggi1 = 0.14 * m;
  const ruangIkon = tinggi1 * 1.05;
  const tersedia = lebarMaks - ruangIkon - tinggi1 * 0.55;
  let u = 0.074 * m;
  const l1 = lebarTeks(ctx, teks, u);
  if (l1 <= tersedia || l1 * (0.05 / 0.074) <= tersedia) {
    if (l1 > tersedia) u *= tersedia / l1;
    return { baris: [teks], ukuran: u, lebar: Math.min(lebarMaks, lebarTeks(ctx, teks, u) + ruangIkon + tinggi1 * 0.55), tinggi: tinggi1 };
  }
  // Dua baris: cari titik potong kata yang paling seimbang.
  const kata = teks.split(' ');
  let terbaik: [string, string] = [teks, ''];
  let selisih = Infinity;
  u = 0.052 * m;
  for (let i = 1; i < kata.length; i++) {
    const a = kata.slice(0, i).join(' ');
    const b = kata.slice(i).join(' ');
    const d = Math.max(lebarTeks(ctx, a, u), lebarTeks(ctx, b, u));
    if (d < selisih) {
      selisih = d;
      terbaik = [a, b];
    }
  }
  const tinggi2 = 0.18 * m;
  const tersedia2 = lebarMaks - tinggi2 * 1.05 - tinggi1 * 0.55;
  if (selisih > tersedia2) u = Math.max(0.038 * m, u * (tersedia2 / selisih));
  const baris = terbaik.map((b) => {
    if (!b || lebarTeks(ctx, b, u) <= tersedia2) return b;
    let s = b;
    while (s.length > 1 && lebarTeks(ctx, s + '…', u) > tersedia2) s = s.slice(0, -1);
    return s.trimEnd() + '…';
  });
  if (!baris[1]) baris.pop();
  const lebar = Math.max(...baris.map((b) => lebarTeks(ctx, b, u)));
  return { baris, ukuran: u, lebar: Math.min(lebarMaks, lebar + tinggi2 * 1.05 + tinggi1 * 0.55), tinggi: baris.length > 1 ? tinggi2 : tinggi1 };
}

const DEF: Record<string, DefKejutan> = {
  hati: {
    durasi: 5.3,
    langkah(a, k) {
      const { W, H, m, kolam } = k;
      const ox = W - 0.13 * m;
      const oy = H - 0.22 * m;
      if (!a.siap) {
        a.siap = true;
        for (let i = 0; i < 16; i++) {
          const q = kolam.baru(HATI, ox, oy, acak(0.03, 0.055) * m);
          const sd = acak(-2.7, -1.6);
          const v = acak(0.6, 1.1) * m;
          q.vx = Math.cos(sd) * v;
          q.vy = Math.sin(sd) * v;
          q.seret = 1.4;
          q.ay = -0.1 * H;
          q.rot = acak(-0.5, 0.5);
          q.vr = acak(-1, 1);
          q.w = i % WARNA_HATI.length;
          q.maks = acak(1.6, 2.2);
          q.muncul = 0.25;
          q.pudar = 0.4;
          q.lapis = 1;
        }
      }
      if (a.t < 3) hujanHati(a, k, ox, oy);
    },
    depan(a, k) {
      const { ctx, W, H, m, sp } = k;
      const muncul = keluarBalik(fase(a.t, 0, 0.35), 2.5) * (1 - masukKubik(fase(a.t, 3, 3.4)));
      if (muncul <= 0.01) return;
      const detak = 1 + 0.16 * Math.max(0, Math.sin(a.t * TAU * 2.6)) ** 3;
      const r = 0.075 * m * muncul * detak;
      ctx.setTransform(r, 0, 0, r, W - 0.13 * m, H - 0.22 * m);
      lukis(ctx, sp.hati[1], -1, -1, 2, 2);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    },
  },

  konfeti: {
    durasi: 6.4,
    langkah(a, k) {
      if (!a.siap) {
        a.siap = true;
        salvoKonfeti(k, 100, 1);
      }
      if (a.n === 0 && a.t > 0.4) {
        a.n = 1;
        salvoKonfeti(k, 60, 0.85);
      }
    },
  },

  kembangapi: {
    durasi: 5.6,
    langkah(a, k) {
      const { W, H, m, dt, kolam } = k;
      const G = 1.5 * H;
      if (!a.roket) {
        const slot = [0.14, 0.3, 0.5, 0.7, 0.86, 0.38, 0.62].sort(() => Math.random() - 0.5);
        const mulai = [0, 0.35, 0.75, 1.15, 1.55, 1.95, 2.4];
        const jenis = [PEONI, CINCIN, DEDALU, PEONI, CINCIN, PEONI, DEDALU].sort(() => Math.random() - 0.5);
        const f = k.utama;
        a.roket = slot.map((sx, i) => {
          const warna = Math.floor(Math.random() * 7);
          let x = sx * W + acak(-0.03, 0.03) * W;
          let ty = acak(0.1, 0.4) * H;
          if (f) {
            // Jangan meledak tepat di depan wajah: naikkan ke atas kepala, atau geser ke samping.
            const jarakX = Math.abs(x - f.c.x);
            const tepi = 0.7 * f.s + 0.18 * m;
            if (jarakX < tepi && ty > f.c.y - f.s - 0.15 * m) {
              const atasKepala = f.c.y - f.s - 0.15 * m;
              if (atasKepala > 0.1 * H) ty = acak(0.08 * H, atasKepala);
              else x = f.c.x + Math.sign(x - f.c.x || tanda()) * tepi;
            }
          }
          return {
            t0: mulai[i] + acak(0, 0.1),
            x: jepit(x, 0.08 * W, 0.92 * W),
            y: H + 0.02 * m,
            vx: acak(-0.04, 0.04) * m,
            vy: 0,
            ty,
            warna,
            warna2: (warna + 1 + Math.floor(Math.random() * 5)) % 7,
            jenis: jenis[i],
            terbang: false,
            meledak: false,
          };
        });
      }
      a.roket.forEach((r, i) => {
        if (r.meledak || a.t < r.t0) return;
        if (!r.terbang) {
          r.terbang = true;
          r.vy = -Math.sqrt(2 * G * (r.y - r.ty));
        }
        r.vy += G * dt;
        r.x += r.vx * dt;
        r.y += r.vy * dt;
        const n = lahirkan(a.akum, 'jejak' + i, 70, dt);
        for (let j = 0; j < n; j++) {
          const q = kolam.baru(PERCIK, r.x + acak(-0.004, 0.004) * m, r.y, acak(0.005, 0.008) * m);
          q.tambah = true;
          q.vx = acak(-0.04, 0.04) * m;
          q.vy = acak(0.03, 0.15) * m;
          q.ay = 0.3 * m;
          q.maks = acak(0.3, 0.6);
          q.pudar = 1;
          q.w = EMAS_KEMBANG;
        }
        if (r.vy > -0.1 * H) {
          r.meledak = true;
          ledakkan(r, k);
        }
      });
    },
    belakang(a, k) {
      const redup = 0.32 * Math.min(fase(a.t, 0, 0.4), 1 - fase(a.t, 4.6, 5.6));
      if (redup <= 0) return;
      k.ctx.fillStyle = `rgba(6,5,28,${redup})`;
      k.ctx.fillRect(0, 0, k.W, k.H);
    },
    depan(a, k) {
      const { ctx, m, sp } = k;
      if (!a.roket) return;
      ctx.globalCompositeOperation = 'lighter';
      for (const r of a.roket) {
        if (!r.terbang || r.meledak) continue;
        const s = 0.022 * m;
        ctx.setTransform(s, 0, 0, s, r.x, r.y);
        lukis(ctx, sp.glow[6], -1, -1, 2, 2);
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
    },
  },

  uang: {
    durasi: 6,
    langkah(a, k) {
      const { W, H, m, kolam } = k;
      if (a.t > 3.2) return;
      const n = lahirkan(a.akum, 'u', a.t < 0.4 ? 30 : 14, k.dt);
      for (let i = 0; i < n; i++) {
        const besar = Math.random() < 0.15;
        const r = (besar ? acak(0.105, 0.125) : acak(0.06, 0.088)) * m;
        const q = kolam.baru(UANG, acak(0.02, 0.98) * W, -r * 1.2, r);
        q.vy = (acak(0.22, 0.36) * H + 0.08 * m) * (besar ? 1.5 : 1);
        q.vx = acak(-0.04, 0.04) * m;
        q.rot = acak(-0.5, 0.5);
        q.vr = acak(-1, 1);
        q.flip = acak(0, TAU);
        q.vflip = acak(2.5, 6) * tanda();
        q.goyA = acak(0.02, 0.06) * m;
        q.goyF = acak(1.4, 2.6);
        q.goyP = acak(0, TAU);
        q.w = Math.random() < 0.5 ? 0 : 1;
        q.maks = 9;
        q.lapis = besar ? 1 : 0;
      }
    },
  },

  koin: {
    durasi: 5,
    langkah(a, k) {
      const { W, H, m, kolam } = k;
      if (a.t > 2.6) return;
      const n = lahirkan(a.akum, 'k', a.t < 0.4 ? 40 : 28, k.dt);
      for (let i = 0; i < n; i++) {
        const r = acak(0.03, 0.048) * m;
        const q = kolam.baru(KOIN, acak(0.04, 0.96) * W, -r * 1.5, r);
        q.vy = acak(0.1, 0.4) * H;
        q.vx = acak(-0.05, 0.05) * m;
        q.ay = 1.2 * H;
        q.pantul = 1;
        q.lantai = H - r * 1.05 - acak(0, 0.05) * m;
        q.flip = acak(0, TAU);
        q.vflip = acak(5, 11) * tanda();
        q.rot = acak(-0.25, 0.25);
        q.kelip = acak(2, 4);
        q.goyP = acak(0, TAU);
        q.maks = 4.5;
        q.pudar = 0.1;
        q.lapis = Math.random() < 0.4 ? 1 : 0;
      }
    },
  },

  sultan: {
    durasi: 5.6,
    langkah(a, k) {
      const { m, kolam } = k;
      const baru = jangkarMahkota(k);
      if (!a.jangkar || k.utama) a.jangkar = baru;
      const j = a.jangkar;
      if (a.n === 0 && a.t > 0.29) {
        a.n = 1;
        const kilat = kolam.baru(GLOW, j.x, j.y - j.lebar * 0.3, j.lebar * 0.7);
        kilat.tambah = true;
        kilat.w = 1;
        kilat.maks = 0.5;
        kilat.pudar = 1;
        kilat.tumbuh = 0.6;
        pancarkanKilau(kolam, j.x, j.y - j.lebar * 0.35, 14, 0.035 * m, 0.7 * m);
        for (let i = 0; i < 18; i++) {
          const r = acak(0.022, 0.032) * m;
          const q = kolam.baru(KOIN, j.x + acak(-0.3, 0.3) * j.lebar, j.y - j.lebar * 0.3, r);
          q.vx = acak(-0.55, 0.55) * m;
          q.vy = -acak(0.55, 1.05) * m;
          q.ay = 1.6 * m;
          q.flip = acak(0, TAU);
          q.vflip = acak(6, 12) * tanda();
          q.kelip = acak(2, 4);
          q.goyP = acak(0, TAU);
          q.maks = 2.4;
          q.pudar = 0.3;
        }
      }
      if (a.t > 0.8 && a.t < 5) {
        const n = lahirkan(a.akum, 'kilau', 7, k.dt);
        for (let i = 0; i < n; i++) {
          const c = Math.cos(j.sudut);
          const s = Math.sin(j.sudut);
          const lx = acak(-0.5, 0.5) * j.lebar;
          const ly = -acak(0.1, 0.85) * j.lebar;
          const q = kolam.baru(KILAU, j.x + lx * c - ly * s, j.y + lx * s + ly * c, acak(0.018, 0.03) * m);
          q.vy = -0.03 * m;
          q.rot = acak(0, 1);
          q.vr = acak(-2, 2);
          q.maks = acak(0.5, 0.9);
          q.muncul = 0.2;
          q.pudar = 0.5;
          q.lapis = 1;
        }
      }
      if (a.t > 1 && a.t < 4.7) {
        // Kilau berkelip di atas huruf emas.
        const tt = tataSultan(k);
        for (let i = lahirkan(a.akum, 'kilauTeks', 5, k.dt); i > 0; i--) {
          const q = kolam.baru(KILAU, k.W / 2 + acak(-0.48, 0.48) * tt.lebar, tt.y + acak(-0.35, 0.3) * tt.u, acak(0.025, 0.04) * m);
          q.rot = acak(0, 1);
          q.vr = acak(-2, 2);
          q.maks = acak(0.45, 0.7);
          q.muncul = 0.15;
          q.pudar = 0.5;
          q.lapis = 1;
        }
      }
    },
    belakang(a, k) {
      const { ctx, W, H } = k;
      const kuat = 0.4 * Math.min(fase(a.t, 0.15, 0.8), 1 - fase(a.t, 4.8, 5.6));
      if (kuat <= 0) return;
      ctx.globalAlpha = kuat;
      ctx.drawImage(gambarVinyet(W, H), 0, 0, W, H);
      ctx.globalAlpha = 1;
    },
    depan(a, k) {
      const { ctx, W, m, sp } = k;
      const j = a.jangkar;
      if (!j) return;
      // Mahkota jatuh dari atas layar lalu memantul di kepala.
      const jatuh = 1 - keluarPantul(fase(a.t, 0, 0.8));
      const pergi = fase(a.t, 5, 5.6);
      const y = j.y - jatuh * (j.y + j.lebar * 1.2) - pergi * j.lebar * 0.2;
      gambarMahkota(ctx, sp, j.x, y, j.sudut + jatuh * 0.5 * Math.sin(a.t * 9), j.lebar * (1 + pergi * 0.2), 1 - pergi);

      // Teks "SULTAN!" — huruf muncul bergantian.
      const teks = 'SULTAN!';
      const { y: yTeks, u } = tataSultan(k);
      const total = lebarTeks(ctx, teks, u);
      const hilang = fase(a.t, 4.8, 5.35);
      let x = W / 2 - total / 2;
      for (let i = 0; i < teks.length; i++) {
        const huruf = teks[i];
        const lh = lebarTeks(ctx, huruf, u);
        const ti = a.t - 0.45 - i * 0.06;
        const sk = keluarBalik(fase(ti, 0, 0.35), 2.4) * (1 - masukKubik(hilang) * 0.6);
        const dy = -(1 - keluarKubik(fase(ti, 0, 0.3))) * 0.12 * m + Math.sin(a.t * 4 + i * 0.7) * 0.006 * m;
        teksCepat(ctx, huruf, x + lh / 2, yTeks + dy, u, (i - 3) * 0.035, sk, sk, fase(ti, 0, 0.08) * (1 - hilang), EMAS);
        x += lh;
      }
    },
    getar: (a) => hentakan(a.t, 0.29, 0.4, 0.45),
  },

  mantap: {
    durasi: 3.4,
    langkah(a, k) {
      const { W, H, m, kolam } = k;
      if (!a.siap) {
        a.siap = true;
        a.teks = pilih(KATA_MANTAP);
        a.skema = Math.floor(Math.random() * SKEMA_MANTAP.length);
        a.rot = acak(0.05, 0.1) * tanda();
        a.acakan = Array.from({ length: 22 }, () => acak(0.85, 1.12));
      }
      if (a.n === 0 && a.t >= 0.22) {
        a.n = 1;
        const cx = W / 2;
        const cy = H * 0.44;
        for (let i = 0; i < 64; i++) {
          const sd = acak(0, TAU);
          const v = acak(0.9, 1.9) * m;
          const q = kolam.baru(KONFETI, cx + Math.cos(sd) * 0.15 * m, cy + Math.sin(sd) * 0.08 * m, acak(0.012, 0.018) * m);
          q.vx = Math.cos(sd) * v;
          q.vy = Math.sin(sd) * v * 0.75;
          q.seret = 2.6;
          q.ay = 0.5 * m;
          q.goyA = acak(0.005, 0.015) * m;
          q.goyF = acak(3, 6);
          q.maks = acak(1.6, 2.6);
          q.pudar = 0.3;
          q.lapis = 1;
          konfetiAcak(q);
        }
        pancarkanKilau(kolam, cx, cy, 12, 0.035 * m, 1.1 * m);
      }
    },
    depan(a, k) {
      const { ctx, W, H, m } = k;
      const t = a.t;
      const masuk = 0.22;
      const sk = SKEMA_MANTAP[a.skema];
      let skala: number;
      let alfa = 1;
      let pipih = 0;
      if (t < masuk) {
        const v = t / masuk;
        skala = 3.2 - 2.2 * v * v;
        alfa = jepit(v * 3);
      } else {
        skala = 1 + 0.025 * Math.sin((t - masuk) * 6);
        const v = fase(t, masuk, masuk + 0.35);
        pipih = 0.16 * Math.sin(v * Math.PI * 2) * (1 - v);
      }
      const keluar = fase(t, 2.75, 3.35);
      skala *= 1 + 0.3 * keluarKubik(keluar);
      alfa *= 1 - keluar;
      const cx = W / 2;
      const cy = H * 0.44;
      let u = 0.25 * m;
      const lebar = lebarTeks(ctx, a.teks, u);
      if (lebar > W * 0.82) u *= (W * 0.82) / lebar;
      const lebarAkhir = lebarTeks(ctx, a.teks, u);
      if (t >= masuk) {
        const muncul = keluarBalik(fase(t, masuk, masuk + 0.3), 2.5) * (1 + 0.04 * Math.sin(t * 5));
        ctx.save();
        ctx.translate(cx, cy);
        // Sinar cahaya berputar.
        const R = Math.max(W, H) * 0.75;
        const sr = R / 256;
        const c = Math.cos(t * 0.35) * sr;
        const n = Math.sin(t * 0.35) * sr;
        ctx.globalAlpha = 0.2 * alfa * fase(t, masuk, masuk + 0.2);
        ctx.setTransform(c, n, -n, c, cx, cy);
        ctx.drawImage(gambarSinar(sk.sinar[0]), -256, -256);
        ctx.setTransform(1, 0, 0, 1, cx, cy);
        // Ledakan bergerigi di belakang teks.
        ctx.rotate(-a.rot * 0.6);
        ctx.scale(muncul * skala, muncul * skala);
        ctx.globalAlpha = alfa;
        const rx = lebarAkhir * 0.62;
        const ry = u * 1.2;
        const N = a.acakan?.length ?? 22;
        ctx.beginPath();
        for (let i = 0; i < N * 2; i++) {
          const sd = (i / (N * 2)) * TAU;
          const r = i % 2 ? 0.74 : a.acakan?.[i / 2] ?? 1;
          ctx.lineTo(Math.cos(sd) * rx * r, Math.sin(sd) * ry * r);
        }
        ctx.closePath();
        const isi = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
        isi.addColorStop(0, sk.sinar[0]);
        isi.addColorStop(1, sk.sinar[1]);
        ctx.fillStyle = isi;
        ctx.fill();
        ctx.lineJoin = 'round';
        ctx.lineWidth = 0.012 * m;
        ctx.strokeStyle = sk.garis;
        ctx.stroke();
        ctx.restore();
      }
      // Saat menghentak masuk (diperbesar s/d 3x) teks digambar langsung supaya tetap tajam; sesudahnya pakai tembolok.
      (t < masuk ? teksStiker : teksCepat)(ctx, a.teks, cx, cy, u, a.rot, skala * (1 + pipih), skala * (1 - pipih), alfa, {
        isi: sk.isi,
        garis: sk.garis,
        luar: '#ffffff',
        bayang: 'rgba(20,0,40,0.4)',
      });
    },
    getar: (a) => hentakan(a.t, 0.22, 0.4, 0.6),
  },

  terimakasih: {
    durasi: 5.2,
    langkah(a, k) {
      const { W, H, m, kolam } = k;
      if (a.t < 0.5 || a.t > 4.5) return;
      const tata = tataSpandukUntuk(a, k);
      const atas = H - 0.12 * m - tata.tinggi;
      const n = lahirkan(a.akum, 'h', 7, k.dt);
      for (let i = 0; i < n; i++) {
        const q = kolam.baru(HATI, W / 2 + acak(-0.45, 0.45) * tata.lebar, atas + 0.01 * m, acak(0.016, 0.028) * m);
        q.vy = -acak(0.06, 0.14) * m;
        q.goyA = acak(0.01, 0.025) * m;
        q.goyF = acak(2, 4);
        q.goyP = acak(0, TAU);
        q.w = Math.floor(Math.random() * WARNA_HATI.length);
        q.maks = acak(0.9, 1.4);
        q.muncul = 0.25;
        q.pudar = 0.4;
        q.lapis = 1;
      }
      const n2 = lahirkan(a.akum, 'k', 4, k.dt);
      for (let i = 0; i < n2; i++) {
        const q = kolam.baru(KILAU, W / 2 + acak(-0.5, 0.5) * tata.lebar, atas + (Math.random() < 0.5 ? 0 : tata.tinggi), acak(0.016, 0.026) * m);
        q.rot = acak(0, 1);
        q.vr = acak(-2, 2);
        q.maks = acak(0.5, 0.8);
        q.muncul = 0.15;
        q.pudar = 0.5;
        q.lapis = 1;
      }
    },
    depan(a, k) {
      const { ctx, W, H, m, sp } = k;
      if (a.t < 0) return;
      const tata = tataSpandukUntuk(a, k);
      const bw = tata.lebar;
      const bh = tata.tinggi;
      const masuk = keluarBalik(fase(a.t, 0, 0.55), 1.4);
      const keluar = masukKubik(fase(a.t, 4.6, 5.2));
      const geser = (1 - masuk) * -(W / 2 + bw / 2 + 0.05 * m) + keluar * (W / 2 + bw / 2 + 0.05 * m);
      const x = W / 2 - bw / 2 + geser;
      const y = H - 0.12 * m - bh;
      const r = bh / 2;
      ctx.save();
      ctx.lineJoin = 'round';
      // bayangan
      persegiBulat(ctx, x, y + 0.012 * m, bw, bh, r);
      ctx.fillStyle = 'rgba(30,0,40,0.3)';
      ctx.fill();
      persegiBulat(ctx, x, y, bw, bh, r);
      const gr = ctx.createLinearGradient(x, y, x + bw, y + bh);
      gr.addColorStop(0, '#ff4f9a');
      gr.addColorStop(0.55, '#d64bff');
      gr.addColorStop(1, '#7b5cff');
      ctx.fillStyle = gr;
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(x, y, bw, bh * 0.45);
      // Kilau menyapu dua kali.
      for (const mulai of [0.55, 2.6]) {
        const v = fase(a.t, mulai, mulai + 0.8);
        if (v <= 0 || v >= 1) continue;
        const sx = x - bh + (bw + bh * 2) * v;
        ctx.beginPath();
        ctx.moveTo(sx, y);
        ctx.lineTo(sx + bh * 0.5, y);
        ctx.lineTo(sx - bh * 0.1, y + bh);
        ctx.lineTo(sx - bh * 0.6, y + bh);
        ctx.closePath();
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.fill();
      }
      ctx.restore();
      persegiBulat(ctx, x, y, bw, bh, r);
      ctx.lineWidth = 0.008 * m;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      // ikon hati dalam lingkaran
      const ix = x + r;
      const iy = y + bh / 2;
      const ir = Math.min(bh, 0.14 * m) * 0.4;
      ctx.beginPath();
      ctx.arc(ix, iy, ir, 0, TAU);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 0.006 * m;
      ctx.strokeStyle = 'rgba(120,20,90,0.35)';
      ctx.stroke();
      const detak = 1 + 0.14 * Math.max(0, Math.sin(a.t * TAU * 1.6)) ** 4;
      const hs = ir * 0.82 * detak;
      ctx.setTransform(hs, 0, 0, hs, ix, iy + ir * 0.04);
      lukis(ctx, sp.hati[1], -1, -1, 2, 2);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      // teks
      const awalTeks = x + r * 2.1;
      const lebarRuang = x + bw - r * 0.55 - awalTeks;
      const u = tata.ukuran;
      ctx.font = `800 ${u}px ${FONT_JUDUL}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      tata.baris.forEach((b, i) => {
        const by = iy + (i - (tata.baris.length - 1) / 2) * u * 1.08 + u * 0.06;
        const bx = awalTeks + lebarRuang / 2;
        ctx.lineWidth = u * 0.2;
        ctx.strokeStyle = '#4a0f5c';
        ctx.strokeText(b, bx, by);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(b, bx, by);
      });
      ctx.restore();
    },
  },

  petir: {
    durasi: 2.6,
    langkah(a, k) {
      const { kolam, m, W } = k;
      if (!a.sambar) {
        const f = k.utama;
        const kanan = f ? f.c.x < W / 2 : Math.random() < 0.5;
        a.sambar = [buatSambaran(k, 0.12, kanan, 'JEDERR!', 1), buatSambaran(k, 1.15, !kanan, 'DUARR!', 0.7)];
      }
      for (const s of a.sambar) {
        const dt = a.t - s.t;
        // Bentuk kilat berganti saat berkedip.
        if ((dt > 0.13 && a.n < 1) || (dt > 0.27 && a.n < 2)) {
          a.n++;
          bentukSambaran(s, k);
        }
        if (dt >= 0 && !a.akum['s' + s.t]) {
          a.akum['s' + s.t] = 1;
          a.n = 0;
          const kilat = kolam.baru(GLOW, s.tumbuk.x, s.tumbuk.y, 0.3 * m);
          kilat.tambah = true;
          kilat.w = 2;
          kilat.maks = 0.6;
          kilat.pudar = 1;
          for (let i = 0; i < 30 * s.kuat; i++) {
            const sd = acak(-Math.PI, 0);
            const v = acak(0.4, 1.1) * m;
            const q = kolam.baru(PERCIK, s.tumbuk.x, s.tumbuk.y, acak(0.006, 0.01) * m);
            q.tambah = true;
            q.vx = Math.cos(sd) * v;
            q.vy = Math.sin(sd) * v;
            q.ay = 1.4 * m;
            q.seret = 1.5;
            q.maks = acak(0.4, 0.8);
            q.pudar = 0.6;
            q.w = Math.random() < 0.5 ? 6 : 2;
          }
          for (let i = 0; i < 6; i++) {
            const q = kolam.baru(ASAP, s.tumbuk.x + acak(-0.05, 0.05) * m, s.tumbuk.y, acak(0.04, 0.07) * m);
            q.vx = acak(-0.15, 0.15) * m;
            q.vy = -acak(0.05, 0.2) * m;
            q.tumbuh = 2.2;
            q.maks = acak(0.9, 1.4);
            q.alfa = 0.55;
            q.pudar = 1;
          }
        }
      }
    },
    belakang(a, k) {
      const gelapnya = 0.4 * Math.min(fase(a.t, 0, 0.12), 1 - fase(a.t, 2, 2.6));
      if (gelapnya <= 0) return;
      k.ctx.fillStyle = `rgba(8,12,40,${gelapnya})`;
      k.ctx.fillRect(0, 0, k.W, k.H);
    },
    depan(a, k) {
      const { ctx, m } = k;
      if (!a.sambar) return;
      for (const s of a.sambar) {
        const dt = a.t - s.t;
        if (dt < 0) continue;
        const tampak = dt < 0.09 ? 1 : dt > 0.13 && dt < 0.21 ? 0.85 : dt > 0.27 && dt < 0.5 ? 1 - (dt - 0.27) / 0.23 : 0;
        if (tampak > 0) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.lineJoin = 'round';
          ctx.lineCap = 'round';
          ctx.globalAlpha = tampak;
          for (const [lebar, warna] of [
            [0.05, 'rgba(110,140,255,0.25)'],
            [0.02, 'rgba(170,200,255,0.8)'],
            [0.007, '#ffffff'],
          ] as const) {
            ctx.strokeStyle = warna;
            ctx.lineWidth = lebar * m * s.kuat;
            garisJalur(ctx, s.utama);
            ctx.lineWidth = lebar * m * s.kuat * 0.5;
            for (const c of s.cabang) garisJalur(ctx, c);
          }
          ctx.restore();
        }
        // Tulisan bunyi petir.
        const v = fase(dt, 0, 0.25);
        const hilang = fase(dt, 0.75, 1.05);
        if (v > 0 && hilang < 1) {
          const u = 0.13 * m * s.kuat + 0.03 * m;
          const goyang = (1 - fase(dt, 0, 0.6)) * 0.008 * m;
          const tx = jepit(s.tumbuk.x, k.W * 0.2, k.W * 0.8) + acak(-1, 1) * goyang;
          const ty = k.H * 0.2 + (s.kuat < 1 ? k.H * 0.12 : 0) + acak(-1, 1) * goyang;
          const sk = keluarBalik(v, 3) * (1 + hilang * 0.3);
          teksCepat(ctx, s.teks, tx, ty, u, s.tumbuk.x < k.W / 2 ? -0.12 : 0.12, sk, sk, 1 - hilang, {
            isi: ['#ffffff', '#fff27a', '#ffc400'],
            garis: '#1a1440',
            bayang: 'rgba(0,0,30,0.5)',
          });
        }
      }
    },
    atas(a, k) {
      if (!a.sambar) return;
      let kilat = 0;
      for (const s of a.sambar) {
        const dt = a.t - s.t;
        if (dt < 0) continue;
        kilat = Math.max(kilat, 0.8 * s.kuat * Math.exp(-dt * 9), dt > 0.14 ? 0.4 * s.kuat * Math.exp(-(dt - 0.14) * 12) : 0);
      }
      if (kilat < 0.01) return;
      k.ctx.fillStyle = `rgba(235,240,255,${kilat})`;
      k.ctx.fillRect(0, 0, k.W, k.H);
    },
    getar: (a) => Math.max(hentakan(a.t, 0.12, 0.8, 1), hentakan(a.t, 1.15, 0.7, 0.7)),
  },

  balon: {
    durasi: 6,
    langkah(a, k) {
      const { W, H, m, kolam } = k;
      if (a.t > 1.6) return;
      const n = lahirkan(a.akum, 'b', a.t < 0.2 ? 30 : 13, k.dt);
      for (let i = 0; i < n; i++) {
        const r = acak(0.045, 0.075) * m;
        const q = kolam.baru(BALON, acak(0.05, 0.95) * W, H + r * 1.3, r);
        q.vy = -(acak(0.22, 0.34) * H + 0.05 * m) * (0.8 + r / (0.075 * m) * 0.3);
        q.goyA = acak(0.015, 0.04) * m;
        q.goyF = acak(1, 2);
        q.goyP = acak(0, TAU);
        q.w = Math.floor(Math.random() * WARNA_BALON.length);
        q.maks = 9;
        q.lapis = r > 0.062 * m ? 1 : 0;
      }
    },
  },

  roket: {
    durasi: 4.4,
    langkah(a, k) {
      const { m, kolam, dt } = k;
      a.jalur ??= buatJalurRoket(k);
      if (a.t > a.jalur.lama) return;
      const { p, dx, dy } = posisiRoket(a.jalur, a.t);
      const ekor = { x: p.x - dx * 0.13 * m, y: p.y - dy * 0.13 * m };
      for (let i = lahirkan(a.akum, 'asap', 60, dt); i > 0; i--) {
        const q = kolam.baru(ASAP, ekor.x + acak(-0.012, 0.012) * m, ekor.y + acak(-0.012, 0.012) * m, acak(0.026, 0.042) * m);
        q.vx = -dx * 0.12 * m + acak(-0.04, 0.04) * m;
        q.vy = -dy * 0.12 * m + acak(-0.04, 0.04) * m;
        q.seret = 1.5;
        q.tumbuh = 2.4;
        q.maks = acak(0.9, 1.4);
        q.alfa = 0.8;
        q.pudar = 1;
      }
      for (let i = lahirkan(a.akum, 'percik', 30, dt); i > 0; i--) {
        const q = kolam.baru(PERCIK, ekor.x, ekor.y, acak(0.007, 0.011) * m);
        q.tambah = true;
        const sd = Math.atan2(-dy, -dx) + acak(-0.6, 0.6);
        const v = acak(0.2, 0.5) * m;
        q.vx = Math.cos(sd) * v;
        q.vy = Math.sin(sd) * v;
        q.seret = 2;
        q.maks = acak(0.35, 0.6);
        q.pudar = 1;
        q.w = Math.floor(Math.random() * 7);
      }
      for (let i = lahirkan(a.akum, 'bintang', 14, dt); i > 0; i--) {
        const q = kolam.baru(KILAU, ekor.x + acak(-0.035, 0.035) * m, ekor.y + acak(-0.035, 0.035) * m, acak(0.02, 0.034) * m);
        q.vx = -dx * 0.05 * m;
        q.vy = -dy * 0.05 * m;
        q.rot = acak(0, 1);
        q.vr = acak(-2, 2);
        q.maks = acak(0.8, 1.2);
        q.muncul = 0.15;
        q.pudar = 0.6;
      }
    },
    depan(a, k) {
      const { ctx, m, sp } = k;
      if (!a.jalur || a.t > a.jalur.lama) return;
      const { p, dx, dy } = posisiRoket(a.jalur, a.t);
      const sd = Math.atan2(dy, dx) + Math.PI / 2;
      const s = (0.26 * m) / 160;
      const c = Math.cos(sd) * s;
      const n = Math.sin(sd) * s;
      ctx.setTransform(c, n, -n, c, p.x, p.y);
      // Api pendorong berkedip.
      ctx.globalCompositeOperation = 'lighter';
      const panjang = 46 + Math.sin(a.t * 47) * 8 + Math.sin(a.t * 31) * 6;
      for (const [lebar, pj, warna] of [
        [17, 1, 'rgba(255,120,30,0.85)'],
        [10, 0.7, 'rgba(255,230,140,0.95)'],
      ] as const) {
        ctx.beginPath();
        ctx.moveTo(-lebar, 60);
        ctx.quadraticCurveTo(-lebar * 0.8, 60 + panjang * pj * 0.6, 0, 60 + panjang * pj);
        ctx.quadraticCurveTo(lebar * 0.8, 60 + panjang * pj * 0.6, lebar, 60);
        ctx.closePath();
        ctx.fillStyle = warna;
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
      lukis(ctx, sp.roket, -48, -100, 96, 192);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    },
  },
};

// ---------- gerak wajah ----------

interface StatusGerak {
  b: Record<string, boolean>;
  kApi: number;
  panjang: number;
  lepas: number;
  jedaKedip: [number, number];
  jedaSenyum: number;
  akum: Record<string, number>;
  jalur: Titik[];
  lebar: number[];
}

function statusGerak(j: JejakWajah): StatusGerak {
  let st = j.data.get('kejutan') as StatusGerak | undefined;
  if (!st) j.data.set('kejutan', (st = { b: {}, kApi: 0, panjang: 0, lepas: 0, jedaKedip: [-9, -9], jedaSenyum: -9, akum: {}, jalur: [], lebar: [] }));
  return st;
}

const MATA = [
  { kunci: 'eyeBlinkRight', atas: T.kelopakAtasKa, bawah: T.kelopakBawahKa },
  { kunci: 'eyeBlinkLeft', atas: T.kelopakAtasKi, bawah: T.kelopakBawahKi },
] as const;

const PANJANG_API = 1.6;
const BENGKOK_API = 0.3;
const LAPIS_API = [
  { l: 1, w: 1, isi: '#ff4a17' },
  { l: 0.84, w: 0.68, isi: '#ff9d1c' },
  { l: 0.62, w: 0.38, isi: '#fff1a3' },
] as const;

/**
 * Semburan api kartun dari mulut: 3 lapis bentuk (merah, jingga, kuning-putih) dengan lidah api bergerigi
 * yang berjalan menjauhi mulut, ujung sedikit melengkung naik (api cenderung naik).
 */
function gambarSemburan(k: Konteks, f: WajahLayar, kuat: number) {
  const { ctx, sp, waktu } = k;
  const s = f.s;
  const mulut = tengah(f.p(T.bibirAtasDalam), f.p(T.bibirBawahDalam));
  const ka = f.p(T.sudutMulutKa);
  const ki = f.p(T.sudutMulutKi);
  const lebarMulut = Math.hypot(ki.x - ka.x, ki.y - ka.y);
  const dx = -f.atas.x;
  const dy = -f.atas.y;
  const nx = -dy;
  const ny = dx;
  const L = PANJANG_API * s * mulus(kuat);
  const titik = (u: number, off: number, lp: (typeof LAPIS_API)[number]) => {
    const sepanjang = L * lp.l * u;
    const goyang = Math.sin(u * 5 - waktu * 13) * 0.05 * s * u;
    return [mulut.x + dx * sepanjang + nx * (off + goyang), mulut.y + dy * sepanjang + ny * (off + goyang) - BENGKOK_API * s * u * u] as const;
  };
  ctx.lineJoin = 'round';
  const N = 34;
  const px: number[] = [];
  const py: number[] = [];
  for (let li = 0; li < LAPIS_API.length; li++) {
    const lp = LAPIS_API[li];
    px.length = py.length = 0;
    const lebar = (u: number) => (lebarMulut * 0.3 + 0.34 * s * Math.pow(u, 0.75)) * lp.w * (0.5 + 0.5 * kuat);
    for (const sisi of [-1, 1]) {
      for (let i = 0; i <= N; i++) {
        const u = (sisi < 0 ? i : N - i) / N;
        // Gelombang lancip yang bergerak keluar = lidah api.
        const fasa = u * 5 - waktu * 7 + (sisi > 0 ? 0.5 : 0) + li * 0.3;
        const gigi = Math.pow(Math.abs((((fasa % 1) + 1) % 1) - 0.5) * 2, 2.2);
        const [x, y] = titik(u, sisi * (lebar(u) + gigi * 0.14 * s * u * lp.w), lp);
        px.push(x);
        py.push(y);
      }
      if (sisi < 0) {
        // Ujung: beberapa lidah api berkedip.
        const w = lebar(1);
        const [ex, ey] = titik(1, 0, lp);
        for (let j = 1; j < 7; j++) {
          const th = -Math.PI / 2 + (Math.PI * j) / 7;
          const r = w * (j % 2 ? 1.3 + 0.3 * Math.sin(waktu * 19 + j * 2.1 + li) : 0.85);
          px.push(ex + dx * Math.cos(th) * r + nx * Math.sin(th) * r);
          py.push(ey + dy * Math.cos(th) * r + ny * Math.sin(th) * r - BENGKOK_API * s * 0.3 * Math.cos(th));
        }
      }
    }
    // Garis halus: kurva kuadrat melalui titik tengah antar-titik.
    const n = px.length;
    ctx.beginPath();
    ctx.moveTo((px[n - 1] + px[0]) / 2, (py[n - 1] + py[0]) / 2);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      ctx.quadraticCurveTo(px[i], py[i], (px[i] + px[j]) / 2, (py[i] + py[j]) / 2);
    }
    ctx.closePath();
    ctx.globalAlpha = li === 0 ? 0.93 : 0.96;
    ctx.fillStyle = lp.isi;
    ctx.fill();
    if (li === 0) {
      ctx.lineWidth = Math.max(1, s * 0.012);
      ctx.strokeStyle = 'rgba(110,15,0,0.55)';
      ctx.stroke();
    }
  }
  // Cahaya panas di mulut & sepanjang inti.
  ctx.globalCompositeOperation = 'lighter';
  for (const [u, r, a] of [
    [0, 0.32, 0.55],
    [0.35, 0.36, 0.35],
  ] as const) {
    const [x, y] = titik(u, 0, LAPIS_API[0]);
    const rr = r * s * kuat * (1 + 0.08 * Math.sin(waktu * 30 + u * 9));
    ctx.globalAlpha = a * kuat;
    ctx.setTransform(rr, 0, 0, rr, x, y);
    lukis(ctx, sp.glow[API_GLOW], -1, -1, 2, 2);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

// ---------- panggung ----------

export class PanggungKejutan {
  readonly suasana = new Set<string>();
  readonly gerak = new Set<string>();
  private kolam = new Kolam();
  private animasi: Animasi[] = [];
  private suasanaNyala = new Set<string>();
  private akumSuasana: Record<string, number> = {};
  private jam = 0;

  /** Mulai animasi sekali jalan; boleh bertumpuk dengan yang lain. `teks` dipakai spanduk terima kasih. */
  picu(id: string, teks?: string) {
    const def = DEF[id];
    if (!def) return;
    let t = 0;
    if (id === 'terimakasih' || id === 'mantap') {
      // Yang lama segera keluar supaya tidak menumpuk di tempat yang sama.
      const keluar = id === 'mantap' ? 2.75 : 4.6;
      for (const a of this.animasi) {
        if (a.id !== id) continue;
        if (a.t < keluar) {
          a.t = Math.max(a.t, keluar);
          if (id === 'terimakasih') t = -0.35;
        }
      }
    }
    if (id === 'sultan') this.animasi = this.animasi.filter((a) => a.id !== 'sultan');
    const bersih = (teks ?? '').replace(POLA_EMOJI, '').replace(/\s+/g, ' ').trim();
    this.animasi.push({ id, t, durasi: def.durasi, akum: {}, siap: false, n: 0, teks: bersih || 'Terima kasih!', rot: 0, skema: 0 });
    if (this.animasi.length > 12) this.animasi.shift();
  }

  /** Besar getaran layar saat ini 0..1. */
  getar(): number {
    let g = 0;
    for (const a of this.animasi) {
      const f = DEF[a.id].getar;
      if (f) g = Math.max(g, f(a));
    }
    return jepit(g);
  }

  /** Hentikan semua animasi sekali jalan & partikelnya (suasana dan gerak yang dinyalakan tetap). */
  hapusSemua() {
    this.animasi = [];
    this.kolam.buang((p) => !p.suasana);
  }

  gambar(ctx: Ctx, W: number, H: number, wajah: JejakWajah[], waktu: number, dt: number) {
    if (!(W > 1 && H > 1)) return;
    dt = jepit(dt || 0, 0, 0.1);
    this.jam += dt;
    const M = ctx.getTransform();
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    const sp = sprite();
    const layar = wajah.map((j) => wajahLayar(j, M));
    const k: Konteks = { ctx, W, H, m: Math.min(W, H), dt, waktu, kolam: this.kolam, sp, utama: layar[0] ?? null };

    this.langkahSuasana(k);
    for (const f of layar) this.langkahGerak(k, f);
    for (const a of this.animasi) {
      a.t += dt;
      if (a.t >= 0) DEF[a.id].langkah?.(a, k);
    }
    this.kolam.perbarui(dt, W, H, k.m);

    const aktif = this.animasi.filter((a) => a.t >= 0);
    for (const a of aktif) DEF[a.id].belakang?.(a, k);
    this.kolam.gambar(ctx, sp, 0, false);
    ctx.globalCompositeOperation = 'lighter';
    this.kolam.gambar(ctx, sp, 0, true);
    ctx.globalCompositeOperation = 'source-over';
    for (const f of layar) this.gambarGerak(k, f);
    for (const a of aktif) DEF[a.id].depan?.(a, k);
    this.kolam.gambar(ctx, sp, 1, false);
    ctx.globalCompositeOperation = 'lighter';
    this.kolam.gambar(ctx, sp, 1, true);
    ctx.globalCompositeOperation = 'source-over';
    for (const a of aktif) DEF[a.id].atas?.(a, k);
    ctx.restore();

    this.animasi = this.animasi.filter((a) => a.t < a.durasi);
  }

  // ----- suasana -----

  private langkahSuasana(k: Konteks) {
    for (const id of this.suasanaNyala) if (!this.suasana.has(id)) this.suasanaNyala.delete(id);
    const longgar = this.kolam.sisa > 140;
    for (const id of this.suasana) {
      const baru = !this.suasanaNyala.has(id);
      if (baru) this.suasanaNyala.add(id);
      const info = SUASANA_DEF[id];
      if (!info) continue;
      if (baru) for (let i = 0; i < info.target / 2; i++) info.lahir(k, true);
      if (!longgar || this.kolam.hitungSuasana[info.jenis] >= info.target) continue;
      const n = lahirkan(this.akumSuasana, id, info.target / info.umur(k), k.dt);
      for (let i = 0; i < n; i++) info.lahir(k, false);
    }
  }

  // ----- gerak wajah -----

  private langkahGerak(k: Konteks, f: WajahLayar) {
    const st = statusGerak(f.j);
    const e = f.j.ekspresi;
    const g = this.gerak;
    const { dt, kolam, m } = k;
    const s = f.s;
    const histeresis = (kunci: string, nyala: boolean, skor: number, naik: number, turun: number) =>
      (st.b[kunci] = nyala && (st.b[kunci] ? skor > turun : skor > naik));
    const mulut = tengah(f.p(T.bibirAtasDalam), f.p(T.bibirBawahDalam));
    const ka = f.p(T.sudutMulutKa);
    const ki = f.p(T.sudutMulutKi);
    const lebarMulut = Math.hypot(ki.x - ka.x, ki.y - ka.y);
    const mangap = e.jawOpen ?? 0;
    const bawah = { x: -f.atas.x, y: -f.atas.y };

    // Mangap → semburan api.
    const api = histeresis('api', g.has('apimulut'), mangap, 0.45, 0.32);
    st.kApi = dekati(st.kApi, api ? 1 : 0, dt * (api ? 6 : 4));
    if (st.kApi > 0.02) {
      // Badan semburan digambar sebagai bentuk (gambarSemburan); di sini hanya api lepas, bara, dan asap di ujungnya.
      const kk = st.kApi;
      const L = PANJANG_API * s * mulus(kk);
      const ujung = { x: mulut.x + bawah.x * L * 0.8, y: mulut.y + bawah.y * L * 0.8 - BENGKOK_API * s * 0.64 };
      for (let i = lahirkan(st.akum, 'api', 40 * kk, dt); i > 0; i--) {
        const sd = acak(-0.8, 0.8);
        const c = Math.cos(sd);
        const n = Math.sin(sd);
        const dx = bawah.x * c - bawah.y * n;
        const dy = bawah.x * n + bawah.y * c;
        const v = acak(0.6, 1.4) * s;
        const q = kolam.baru(API, ujung.x + acak(-0.12, 0.12) * s, ujung.y + acak(-0.12, 0.12) * s, acak(0.06, 0.1) * s);
        q.vx = dx * v;
        q.vy = dy * v;
        q.seret = 1.5;
        q.ay = -1.6 * s;
        q.maks = acak(0.35, 0.6);
        q.tumbuh = 1.2;
        q.alfa = acak(0.7, 0.95);
        q.umur = q.maks * 0.15;
      }
      for (let i = lahirkan(st.akum, 'bara', 18 * kk, dt); i > 0; i--) {
        const q = kolam.baru(PERCIK, mulut.x + bawah.x * L * acak(0.2, 0.9), mulut.y + bawah.y * L * acak(0.2, 0.9), acak(0.012, 0.02) * s);
        const sd = acak(-1, 1);
        const v = acak(0.8, 1.8) * s;
        q.vx = (bawah.x * Math.cos(sd) - bawah.y * Math.sin(sd)) * v;
        q.vy = (bawah.x * Math.sin(sd) + bawah.y * Math.cos(sd)) * v;
        q.seret = 1.4;
        q.ay = -1.8 * s;
        q.maks = acak(0.6, 1.1);
        q.pudar = 0.6;
        q.tambah = true;
        q.w = EMAS_KEMBANG;
        q.lapis = 1;
      }
      for (let i = lahirkan(st.akum, 'asapApi', 7 * kk, dt); i > 0; i--) {
        const q = kolam.baru(ASAP, ujung.x + acak(-0.15, 0.15) * s, ujung.y, acak(0.08, 0.12) * s);
        q.vx = acak(-0.2, 0.2) * s;
        q.vy = -acak(0.4, 0.8) * s;
        q.tumbuh = 1.8;
        q.maks = acak(0.8, 1.2);
        q.alfa = 0.35;
        q.pudar = 1;
      }
    }

    // Mangap → pelangi mengalir; saat mulut menutup, alirannya putus lalu jatuh.
    const pelangi = histeresis('pelangi', g.has('pelangimulut'), mangap, 0.45, 0.32);
    if (pelangi) {
      if (st.lepas > 0) st.panjang = st.lepas = 0;
      st.panjang = Math.min(1, st.panjang + dt * 2.6);
    } else if (st.panjang > 0) {
      st.lepas += dt * 2.2;
      if (st.lepas >= 1) st.panjang = st.lepas = 0;
    }
    st.jalur.length = 0;
    st.lebar.length = 0;
    if (st.panjang > 0) {
      const v0 = 1.1 * s;
      const gr = 4 * s;
      const vy0 = bawah.y * v0;
      const batas = k.H + 0.05 * m - mulut.y;
      const tMaks = jepit((-vy0 + Math.sqrt(Math.max(0, vy0 * vy0 + 2 * gr * Math.max(batas, 0)))) / gr, 0.2, 1.4);
      const tAwal = tMaks * masukKubik(st.lepas) ** 0.5;
      const tAkhir = Math.min(tMaks, tMaks * mulus(st.panjang) + tMaks * st.lepas);
      const N = 24;
      const tebal = 0.35 + 0.65 * mulus(st.panjang * 1.5);
      for (let i = 0; i <= N; i++) {
        const u = i / N;
        const t = tAwal + (tAkhir - tAwal) * u;
        const uu = t / tMaks;
        const ombak = Math.sin(uu * 9 - k.waktu * 9) * 0.035 * s * uu;
        st.jalur.push({
          x: mulut.x + bawah.x * v0 * t + f.kanan.x * ombak,
          y: mulut.y + bawah.y * v0 * t + 0.5 * gr * t * t + f.kanan.y * ombak,
        });
        st.lebar.push(lebarMulut * 0.85 * (1 + 0.7 * uu) * tebal);
      }
      if (st.lepas === 0) {
        for (let i = lahirkan(st.akum, 'kilauPelangi', 9 * st.panjang, dt); i > 0; i--) {
          const p = st.jalur[Math.floor(acak(0.15, 1) * N)];
          const q = kolam.baru(KILAU, p.x + acak(-0.6, 0.6) * lebarMulut, p.y, acak(0.05, 0.08) * s);
          q.rot = acak(0, 1);
          q.vr = acak(-2, 2);
          q.maks = acak(0.4, 0.7);
          q.muncul = 0.12;
          q.pudar = 0.5;
          q.lapis = 1;
        }
      }
      const ujung = st.jalur[N];
      if (st.panjang > 0.9 && ujung.y < k.H) {
        for (let i = lahirkan(st.akum, 'cipratan', 26, dt); i > 0; i--) {
          const q = kolam.baru(TITIK, ujung.x, ujung.y, acak(0.015, 0.03) * s);
          const sd = -Math.PI / 2 + acak(-1.1, 1.1);
          const v = acak(0.5, 1.2) * s;
          q.vx = Math.cos(sd) * v;
          q.vy = Math.sin(sd) * v;
          q.ay = 4 * s;
          q.maks = acak(0.4, 0.7);
          q.pudar = 0.4;
          q.w = Math.floor(Math.random() * PELANGI.length);
        }
      }
    }

    // Monyong (cium) → hati beterbangan dari bibir.
    const sebelumCium = !!st.b.cium;
    const cium = histeresis('cium', g.has('ciumhati'), e.mouthPucker ?? 0, 0.55, 0.4);
    if (cium) {
      const n = (sebelumCium ? 0 : 6) + lahirkan(st.akum, 'cium', 5, dt);
      for (let i = 0; i < n; i++) {
        const sisi = tanda();
        let dx = f.kanan.x * sisi * acak(0.3, 1) + f.atas.x * acak(0.3, 1);
        let dy = f.kanan.y * sisi * acak(0.3, 1) + f.atas.y * acak(0.3, 1);
        const l = Math.hypot(dx, dy) || 1;
        dx /= l;
        dy /= l;
        const v = acak(1, 1.7) * s;
        const q = kolam.baru(HATI, mulut.x, mulut.y, acak(0.1, 0.16) * s);
        q.vx = dx * v;
        q.vy = dy * v;
        q.seret = 1.4;
        q.ay = -0.25 * s;
        q.goyA = 0.03 * s;
        q.goyF = acak(2, 4);
        q.goyP = acak(0, TAU);
        q.rot = acak(-0.3, 0.3);
        q.w = pilih([0, 1, 4]);
        q.maks = acak(1.2, 1.8);
        q.muncul = 0.25;
        q.pudar = 0.4;
        q.lapis = 1;
      }
    }

    // Kedip sebelah mata → bintang berkilau di mata itu. Kedipan biasa (dua mata) tidak dihitung supaya tidak
    // muncul tiap beberapa detik.
    MATA.forEach((mt, i) => {
      const kunci = 'kedip' + i;
      const sebelum = !!st.b[kunci];
      const lain = e[MATA[1 - i].kunci] ?? 0;
      const kedip = histeresis(kunci, g.has('kedipbintang'), lain < 0.35 ? e[mt.kunci] ?? 0 : 0, 0.6, 0.4);
      if (!kedip || sebelum || this.jam - st.jedaKedip[i] < 0.3) return;
      st.jedaKedip[i] = this.jam;
      const c = tengah(f.p(mt.atas), f.p(mt.bawah));
      const q = kolam.baru(KILAU, c.x, c.y, 0.22 * s);
      q.rot = acak(-0.3, 0.3);
      q.vr = 2.2;
      q.maks = 0.7;
      q.muncul = 0.18;
      q.pudar = 0.5;
      q.lapis = 1;
      pancarkanKilau(kolam, c.x, c.y, 8, 0.065 * s, 1.1 * s);
    });

    // Senyum lebar → konfeti meletus di sekeliling wajah.
    const sebelumSenyum = !!st.b.senyum;
    const senyum = histeresis('senyum', g.has('senyumkonfeti'), ((e.mouthSmileLeft ?? 0) + (e.mouthSmileRight ?? 0)) / 2, 0.6, 0.45);
    if (senyum && !sebelumSenyum && this.jam - st.jedaSenyum > 2.5) {
      st.jedaSenyum = this.jam;
      for (let i = 0; i < 80; i++) {
        const sd = Math.random() < 0.75 ? acak(0.1, Math.PI - 0.1) : acak(Math.PI, TAU);
        const ca = Math.cos(sd);
        const sa = Math.sin(sd);
        const dx = f.kanan.x * ca + f.atas.x * sa;
        const dy = f.kanan.y * ca + f.atas.y * sa;
        const v = acak(1.2, 2.4) * s;
        const q = kolam.baru(KONFETI, f.c.x + (f.kanan.x * ca * 0.5 + f.atas.x * sa * 0.62) * s, f.c.y + (f.kanan.y * ca * 0.5 + f.atas.y * sa * 0.62) * s, acak(0.035, 0.055) * s);
        q.vx = dx * v;
        q.vy = dy * v;
        q.seret = 2.4;
        q.ay = 0.9 * s;
        q.goyA = acak(0.02, 0.05) * s;
        q.goyF = acak(3, 6);
        q.goyP = acak(0, TAU);
        q.maks = acak(1.6, 2.4);
        q.pudar = 0.3;
        q.lapis = 1;
        konfetiAcak(q);
      }
      pancarkanKilau(kolam, f.c.x, f.c.y + f.atas.y * 0.75 * s, 4, 0.06 * s, 1.2 * s);
    }
  }

  private gambarGerak(k: Konteks, f: WajahLayar) {
    const st = statusGerak(f.j);
    const { ctx, sp } = k;
    if (st.kApi > 0.02) gambarSemburan(k, f, st.kApi);
    const jalur = st.jalur;
    if (jalur.length > 2) {
      // Pita pelangi: 6 jalur warna, masing-masing poligon di antara dua garis sejajar.
      const N = jalur.length - 1;
      const nx: number[] = [];
      const ny: number[] = [];
      for (let i = 0; i <= N; i++) {
        const a = jalur[Math.max(0, i - 1)];
        const b = jalur[Math.min(N, i + 1)];
        const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        nx.push(-(b.y - a.y) / l);
        ny.push((b.x - a.x) / l);
      }
      const titik = (i: number, o: number) => {
        const w = st.lebar[i];
        return [jalur[i].x + nx[i] * w * o, jalur[i].y + ny[i] * w * o] as const;
      };
      ctx.globalAlpha = 0.95;
      for (let b = 0; b < 6; b++) {
        const o0 = b / 6 - 0.5;
        const o1 = (b + 1) / 6 - 0.5 + 0.004;
        ctx.beginPath();
        for (let i = 0; i <= N; i++) {
          const [x, y] = titik(i, o0);
          if (i) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
        }
        for (let i = N; i >= 0; i--) {
          const [x, y] = titik(i, o1);
          ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fillStyle = sp.pelangi[b];
        ctx.fill();
      }
      // Garis tepi gelap tipis (gaya kartun).
      ctx.lineWidth = Math.max(1, f.s * 0.01);
      ctx.strokeStyle = 'rgba(45,15,70,0.5)';
      for (const o of [-0.5, 0.5]) {
        ctx.beginPath();
        for (let i = 0; i <= N; i++) {
          const [x, y] = titik(i, o);
          if (i) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
        }
        ctx.stroke();
      }
      // Kilap air mengalir.
      ctx.globalAlpha = 0.7;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(1.5, st.lebar[0] * 0.08);
      ctx.strokeStyle = '#ffffff';
      ctx.setLineDash([st.lebar[0] * 0.5, st.lebar[0] * 0.8]);
      ctx.lineDashOffset = -k.waktu * f.s * 1.6;
      ctx.beginPath();
      for (let i = 0; i <= N; i++) {
        const [x, y] = titik(i, -0.3);
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }
  }
}

// ---------- suasana: cara lahir tiap jenis ----------

interface DefSuasana {
  jenis: number;
  target: number;
  /** Perkiraan umur partikel (detik) untuk menghitung laju lahir. */
  umur: (k: Konteks) => number;
  lahir: (k: Konteks, isiAwal: boolean) => void;
}

const SUASANA_DEF: Record<string, DefSuasana> = {
  salju: {
    jenis: SALJU,
    target: 90,
    umur: (k) => k.H / (0.12 * k.m),
    lahir(k, isiAwal) {
      const { W, H, m } = k;
      const d = Math.random() ** 1.5;
      const r = (0.006 + 0.018 * d) * m;
      const q = k.kolam.baru(SALJU, acak(-0.05, 1.05) * W, isiAwal ? acak(0, H) : -r * 2, r);
      q.suasana = true;
      q.w = r > 0.011 * m ? 1 : 0;
      q.vy = (0.06 + 0.13 * d) * m;
      q.vx = 0.015 * m;
      q.goyA = (0.01 + 0.02 * d) * m;
      q.goyF = acak(0.5, 1.2);
      q.goyP = acak(0, TAU);
      q.vr = acak(-1, 1);
      q.alfa = 0.55 + 0.45 * d;
      q.maks = 60;
      q.muncul = isiAwal ? -0.35 : 0;
    },
  },
  kelopak: {
    jenis: KELOPAK,
    target: 30,
    umur: (k) => k.H / (0.1 * k.m),
    lahir(k, isiAwal) {
      const { W, H, m } = k;
      const r = acak(0.018, 0.032) * m;
      const q = k.kolam.baru(KELOPAK, isiAwal ? acak(0, W) : acak(-0.3, 0.9) * W, isiAwal ? acak(0, H) : -r * 2, r);
      q.suasana = true;
      q.w = Math.floor(Math.random() * WARNA_KELOPAK.length);
      q.vx = acak(0.05, 0.12) * m;
      q.vy = acak(0.07, 0.13) * m;
      q.rot = acak(0, TAU);
      q.vr = acak(-1.5, 1.5);
      q.flip = acak(0, TAU);
      q.vflip = acak(1.5, 3.5);
      q.goyA = acak(0.02, 0.04) * m;
      q.goyF = acak(0.8, 1.6);
      q.goyP = acak(0, TAU);
      q.alfa = 0.95;
      q.maks = 60;
      q.muncul = isiAwal ? -0.35 : 0;
    },
  },
  gelembung: {
    jenis: GELEMBUNG,
    target: 15,
    umur: () => 7,
    lahir(k, isiAwal) {
      const { W, H, m } = k;
      const r = acak(0.03, 0.08) * m;
      const q = k.kolam.baru(GELEMBUNG, acak(0.03, 0.97) * W, isiAwal ? acak(0.2, 1) * H : H + r * 1.2, r);
      q.suasana = true;
      q.vy = -acak(0.05, 0.11) * m;
      q.vx = acak(-0.02, 0.02) * m;
      q.goyA = acak(0.02, 0.04) * m;
      q.goyF = acak(0.6, 1.3);
      q.goyP = acak(0, TAU);
      q.alfa = 0.9;
      q.maks = acak(5, 9) * (isiAwal ? acak(0.3, 0.8) : 1);
      q.muncul = -0.3;
    },
  },
  bintang: {
    jenis: KILAU,
    target: 24,
    umur: () => 1.5,
    lahir(k, isiAwal) {
      const q = k.kolam.baru(KILAU, acak(0.02, 0.98) * k.W, acak(0.02, 0.98) * k.H, acak(0.018, 0.04) * k.m);
      q.suasana = true;
      q.rot = acak(0, 1);
      q.vr = acak(-1, 1);
      q.maks = acak(1, 2);
      q.umur = isiAwal ? acak(0, 0.8) : 0;
      q.muncul = -0.45;
      q.pudar = 0.5;
    },
  },
  hujanhati: {
    jenis: HATI,
    target: 22,
    umur: (k) => (0.8 * k.H) / (0.1 * k.m),
    lahir(k, isiAwal) {
      const { W, H, m } = k;
      const r = acak(0.018, 0.032) * m;
      const vy = acak(0.07, 0.13) * m;
      const y0 = isiAwal ? acak(0.3, 1) * H : H + r * 2;
      const q = k.kolam.baru(HATI, acak(0.03, 0.97) * W, y0, r);
      q.suasana = true;
      q.vy = -vy;
      q.goyA = acak(0.02, 0.04) * m;
      q.goyF = acak(1, 2);
      q.goyP = acak(0, TAU);
      q.rot = acak(-0.3, 0.3);
      q.w = Math.floor(Math.random() * WARNA_HATI.length);
      q.alfa = 0.85;
      q.maks = (y0 - H * acak(0, 0.35)) / vy;
      q.muncul = -0.35;
      q.pudar = 0.3;
    },
  },
};
