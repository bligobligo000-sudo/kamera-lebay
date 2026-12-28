// Aksesoris AR (telinga, topi, kacamata, kumis…) yang menempel mengikuti wajah.
// Semua digambar sendiri dengan Canvas (tanpa gambar/emoji pihak lain) dan hanya menghias — wajah tetap wajah aslinya.
import { OVAL } from './cantik';
import { JAUH, arahCahaya, cahayaWajah, hapusRambut } from './nyata';
import { keLokal, sudutBingkai, type BingkaiWajah, type JejakWajah, type Titik } from './wajah';

export type GrupAksesoris = 'kepala' | 'mata' | 'wajah' | 'kulitkepala' | 'telinga' | 'leher';
export interface Aksesoris {
  id: string;
  nama: string;
  emoji: string;
  grup: GrupAksesoris;
}

export const AKSESORIS: Aksesoris[] = [
  { id: 'kucing', nama: 'Kucing', emoji: '🐱', grup: 'kepala' },
  { id: 'kelinci', nama: 'Kelinci', emoji: '🐰', grup: 'kepala' },
  { id: 'anjing', nama: 'Anjing', emoji: '🐶', grup: 'kepala' },
  { id: 'beruang', nama: 'Beruang', emoji: '🐻', grup: 'kepala' },
  { id: 'mahkota', nama: 'Mahkota', emoji: '👑', grup: 'kepala' },
  { id: 'topipesta', nama: 'Topi Pesta', emoji: '🥳', grup: 'kepala' },
  { id: 'tanduk', nama: 'Tanduk', emoji: '😈', grup: 'kepala' },
  { id: 'halo', nama: 'Halo Malaikat', emoji: '😇', grup: 'kepala' },
  { id: 'bandobunga', nama: 'Bando Bunga', emoji: '🌸', grup: 'kepala' },
  { id: 'peci', nama: 'Peci', emoji: '🎩', grup: 'kepala' },
  { id: 'topiwisuda', nama: 'Topi Wisuda', emoji: '🎓', grup: 'kepala' },
  { id: 'rambutbadut', nama: 'Wig Badut', emoji: '🌈', grup: 'kepala' },
  { id: 'antena', nama: 'Antena Alien', emoji: '📡', grup: 'kepala' },
  { id: 'botak', nama: 'Kepala Botak', emoji: '👨‍🦲', grup: 'kulitkepala' },
  { id: 'headphone', nama: 'Headphone', emoji: '🎧', grup: 'telinga' },
  { id: 'syal', nama: 'Syal Bulu', emoji: '🧣', grup: 'leher' },
  { id: 'kacamatahitam', nama: 'Kacamata Hitam', emoji: '😎', grup: 'mata' },
  { id: 'kacamatahati', nama: 'Kacamata Hati', emoji: '😍', grup: 'mata' },
  { id: 'kacamatabulat', nama: 'Kacamata Bulat', emoji: '🤓', grup: 'mata' },
  { id: 'topeng', nama: 'Topeng Pahlawan', emoji: '🦸', grup: 'mata' },
  { id: 'kacamatabintang', nama: 'Kacamata Bintang', emoji: '🤩', grup: 'mata' },
  { id: 'kumis', nama: 'Kumis', emoji: '🥸', grup: 'wajah' },
  { id: 'hidungbadut', nama: 'Hidung Badut', emoji: '🤡', grup: 'wajah' },
  { id: 'pipibintang', nama: 'Pipi Bintang', emoji: '✨', grup: 'wajah' },
];

type Ctx = CanvasRenderingContext2D;
type V3 = readonly [number, number, number];

const TAU = Math.PI * 2;
const klem = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const lerp = (p: Titik, q: Titik, t: number): Titik => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
const jarak = (p: Titik, q: Titik) => Math.hypot(q.x - p.x, q.y - p.y);

/** Kamera dianggap sedikit di atas wajah supaya permukaan atas topi ikut terlihat (radian). */
const SUDUT_KAMERA = 0.2;
/** Letak titik dahi (10) dalam koordinat kepala: di bawah & di depan puncak tengkorak. */
const DAHI_Y = -0.3;
const DAHI_Z = 0.42;

interface Mata {
  /** Pusat mata kiri & kanan layar. */
  c: [Titik, Titik];
  /** Pemendekan horizontal tiap sisi (mengecil saat kepala menoleh). */
  f: [number, number];
  /** Satuan arah garis mata (ke kanan layar) & arah ke bawah wajah. */
  u: Titik;
  d: Titik;
  jembatan: Titik;
  telinga: [Titik, Titik];
}

interface Pose {
  p: Titik[];
  f: BingkaiWajah;
  s: number;
  sudut: number;
  /** Sinus/kosinus tolehan (positif = hidung ke kanan layar). */
  sy: number;
  cy: number;
  /** Sinus/kosinus tunduk + sudut kamera (positif = puncak kepala makin terlihat). */
  sp: number;
  cp: number;
  /** Puncak tengkorak di layar = asal koordinat kepala. */
  o: Titik;
  m: Mata;
  /** Goyangan pegas (radian, positif = ujung benda tertinggal ke kanan). */
  g: number;
}

interface StatusAksesoris {
  ada: boolean;
  x: number;
  y: number;
  r: number;
  g: number;
  v: number;
}

// ---------- pose kepala ----------

function statusUntuk(j: JejakWajah): StatusAksesoris {
  let st = j.data.get('aksesoris') as StatusAksesoris | undefined;
  if (!st) j.data.set('aksesoris', (st = { ada: false, x: 0, y: 0, r: 0, g: 0, v: 0 }));
  return st;
}

/** Pegas teredam: benda gantung/menjulang tertinggal sedikit saat kepala bergerak lalu memantul pelan. */
function perbaruiPegas(st: StatusAksesoris, f: BingkaiWajah, dt: number) {
  const r = sudutBingkai(f);
  if (!st.ada || dt <= 0 || dt > 0.25) {
    Object.assign(st, { ada: true, x: f.c.x, y: f.c.y, r, g: st.ada ? st.g : 0, v: st.ada ? st.v : 0 });
    return;
  }
  const vx = ((f.c.x - st.x) * f.kanan.x + (f.c.y - st.y) * f.kanan.y) / (f.s * dt);
  let dr = r - st.r;
  if (dr > Math.PI) dr -= TAU;
  if (dr < -Math.PI) dr += TAU;
  const sasaran = klem(-vx * 0.09 - (dr / dt) * 0.1, -0.6, 0.6);
  for (let sisa = dt; sisa > 1e-6; sisa -= 1 / 120) {
    const h = Math.min(sisa, 1 / 120);
    st.v += ((sasaran - st.g) * 80 - st.v * 7) * h;
    st.g += st.v * h;
  }
  st.x = f.c.x;
  st.y = f.c.y;
  st.r = r;
}

function hitungMata(p: Titik[], f: BingkaiWajah, cy: number): Mata {
  const pusat = (luar: number, dalam: number, iris: number) => {
    const t = lerp(p[luar], p[dalam], 0.5);
    return p.length > iris ? lerp(t, p[iris], 0.5) : t;
  };
  let a = pusat(33, 133, 468);
  let b = pusat(263, 362, 473);
  let wa = jarak(p[33], p[133]);
  let wb = jarak(p[263], p[362]);
  // Gagang kacamata bertumpu di pangkal atas telinga.
  let ta = lerp(p[127], p[162], 0.5);
  let tb = lerp(p[356], p[389], 0.5);
  // Tampilan selfie dicerminkan: tentukan kiri/kanan dari posisi layar, bukan dari nama indeks.
  if (keLokal(f, a).a > keLokal(f, b).a) {
    [a, b, wa, wb, ta, tb] = [b, a, wb, wa, tb, ta];
  }
  const l = jarak(a, b) || 1;
  const u = { x: (b.x - a.x) / l, y: (b.y - a.y) / l };
  const rata = (wa + wb) / 2 || 1;
  return {
    c: [a, b],
    f: [klem((cy * wa) / rata, 0.3, 1.2), klem((cy * wb) / rata, 0.3, 1.2)],
    u,
    d: { x: -u.y, y: u.x },
    jembatan: lerp(p[168], p[6], 0.3),
    telinga: [ta, tb],
  };
}

function hitungPose(j: JejakWajah, g: number): Pose {
  const p = j.titik;
  const f = j.bingkai;
  const s = f.s;
  const hidung = keLokal(f, p[1]);
  // Tolehan dari letak ujung hidung di antara kedua tepi wajah.
  const r = klem(hidung.a / Math.max(0.15, jarak(p[234], p[454]) / (2 * s)), -3, 3);
  const n = Math.hypot(1, r);
  // Tunduk dari jarak mata→hidung dibanding dahi→mata (tidak terpengaruh mulut terbuka).
  const bMata = (keLokal(f, p[33]).b + keLokal(f, p[133]).b + keLokal(f, p[263]).b + keLokal(f, p[362]).b) / 4;
  const rasio = (bMata - hidung.b) / Math.max(0.05, keLokal(f, p[10]).b - bMata);
  const tunduk = klem(SUDUT_KAMERA + Math.atan((rasio - 0.83) / 0.86), 0.06, 0.8);
  const q: Pose = {
    p,
    f,
    s,
    sudut: sudutBingkai(f),
    sy: r / n,
    cy: 1 / n,
    sp: Math.sin(tunduk),
    cp: Math.cos(tunduk),
    o: p[10],
    m: hitungMata(p, f, 1 / n),
    g,
  };
  const d = arah(q, 0, DAHI_Y, DAHI_Z);
  q.o = { x: p[10].x - d.x, y: p[10].y - d.y };
  return q;
}

// Koordinat kepala: x ke kanan, y ke atas, z ke arah kamera (satuan s), asal di puncak tengkorak.
function arah(q: Pose, x: number, y: number, z: number): Titik {
  const x1 = x * q.cy + z * q.sy;
  const z1 = z * q.cy - x * q.sy;
  const y2 = y * q.cp - z1 * q.sp;
  const k = q.f.kanan;
  const a = q.f.atas;
  return { x: (k.x * x1 + a.x * y2) * q.s, y: (k.y * x1 + a.y * y2) * q.s };
}

function titik3(q: Pose, x: number, y: number, z: number): Titik {
  const d = arah(q, x, y, z);
  return { x: q.o.x + d.x, y: q.o.y + d.y };
}

/** Makin besar = makin dekat ke kamera. */
const dalam3 = (q: Pose, x: number, y: number, z: number) => y * q.sp + (z * q.cy - x * q.sy) * q.cp;

/** Transformasi supaya gambar 2D (u, v dalam satuan s) menempel di bidang 3D kepala: u sepanjang U, v sepanjang V. */
function bidang(ctx: Ctx, q: Pose, P: V3, U: V3, V: V3) {
  const o = titik3(q, P[0], P[1], P[2]);
  const u = arah(q, U[0], U[1], U[2]);
  const v = arah(q, V[0], V[1], V[2]);
  ctx.transform(u.x, u.y, v.x, v.y, o.x, o.y);
}

/** Bidang telinga/tanduk: berdiri di titik (sisi·x, y, z), condong keluar dan sedikit menghadap ke samping. */
function bidangTelinga(ctx: Ctx, q: Pose, sisi: number, x: number, y: number, z: number, condong: number, hadap: number) {
  const sl = Math.sin(condong);
  const cl = Math.cos(condong);
  const sh = Math.sin(hadap);
  const ch = Math.cos(hadap);
  bidang(ctx, q, [sisi * x, y, z], [cl * ch, -sisi * sl * ch, -sisi * sh], [-sisi * sl, -cl, 0]);
}

/** Busur elips mendatar (tinggi y) dari tepi kiri ke kanan lewat belakang (`belakang`) atau sebaliknya lewat depan. */
function busurElips(ctx: Ctx, q: Pose, y: number, rx: number, rz: number, belakang: boolean) {
  const c = titik3(q, 0, y, 0);
  const A = arah(q, rx, 0, 0);
  const B = arah(q, 0, 0, rz);
  const k = q.f.kanan;
  const a = q.f.atas;
  const tKanan = Math.atan2(B.x * k.x + B.y * k.y, A.x * k.x + A.y * k.y);
  const mulai = belakang ? tKanan + Math.PI : tKanan;
  const tm = mulai + Math.PI / 2;
  const naik = (A.x * a.x + A.y * a.y) * Math.cos(tm) + (B.x * a.x + B.y * a.y) * Math.sin(tm) > 0;
  ctx.save();
  ctx.transform(A.x, A.y, B.x, B.y, c.x, c.y);
  ctx.ellipse(0, 0, 1, 1, 0, mulai, mulai + (naik === belakang ? Math.PI : -Math.PI), naik !== belakang);
  ctx.restore();
}

/** Titik di sekitar mata sisi i (0 = kiri layar): x ke kanan layar (ikut memendek), y ke bawah, satuan s. */
function keMata(q: Pose, i: number, x: number, y: number): Titik {
  const m = q.m;
  const c = m.c[i];
  const fx = m.f[i] * x * q.s;
  const fy = y * q.s;
  return { x: c.x + m.u.x * fx + m.d.x * fy, y: c.y + m.u.y * fx + m.d.y * fy };
}

function bidangMata(ctx: Ctx, q: Pose, i: number, pusat: Titik = q.m.c[i]) {
  const m = q.m;
  const fx = m.f[i] * q.s;
  ctx.transform(m.u.x * fx, m.u.y * fx, m.d.x * q.s, m.d.y * q.s, pusat.x, pusat.y);
}

// ---------- bentuk dasar ----------

function kilau(ctx: Ctx, x: number, y: number, rx: number, ry: number, rot: number, alfa = 0.8) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, TAU);
  ctx.fillStyle = `rgba(255,255,255,${alfa})`;
  ctx.fill();
}

/** Kilap bintang empat sudut dengan sisi melengkung. */
function kilap(ctx: Ctx, x: number, y: number, r: number, alfa: number, warna = '#fffbe6') {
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

function jalurBintang(ctx: Ctx, r: number, rDalam: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? rDalam : r;
    ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
}

function jalurHati(ctx: Ctx, s: number) {
  ctx.beginPath();
  ctx.moveTo(0, 0.95 * s);
  ctx.bezierCurveTo(-1.3 * s, 0.15 * s, -0.95 * s, -1.0 * s, 0, -0.4 * s);
  ctx.bezierCurveTo(0.95 * s, -1.0 * s, 1.3 * s, 0.15 * s, 0, 0.95 * s);
  ctx.closePath();
}

/** Garis tebal bergaris tepi gelap (gaya stiker kartun). */
function garisGanda(ctx: Ctx, tebal: number, warna: string | CanvasGradient, tepi: string, tambahTepi: number) {
  ctx.lineWidth = tebal + tambahTepi;
  ctx.strokeStyle = tepi;
  ctx.stroke();
  ctx.lineWidth = tebal;
  ctx.strokeStyle = warna;
  ctx.stroke();
}

// ---------- telinga & tanduk ----------

function telingaKucing(ctx: Ctx, sisi: number) {
  const jalur = (b: number, h: number, dy: number, tutup = true) => {
    ctx.beginPath();
    ctx.moveTo(-b, dy);
    ctx.quadraticCurveTo(-b * 0.8, dy - h * 0.55, -0.025, dy - h + 0.01);
    ctx.quadraticCurveTo(0, dy - h - 0.012, 0.025, dy - h + 0.01);
    ctx.quadraticCurveTo(b * 0.8, dy - h * 0.55, b, dy);
    if (tutup) {
      ctx.quadraticCurveTo(0, dy + 0.04, -b, dy);
      ctx.closePath();
    }
  };
  jalur(0.16, 0.33, 0);
  const g = ctx.createLinearGradient(0, 0, 0, -0.33);
  g.addColorStop(0, '#d9792a');
  g.addColorStop(0.6, '#f5a54a');
  g.addColorStop(1, '#ffc477');
  ctx.fillStyle = g;
  ctx.fill();
  // Pangkal tanpa garis tepi supaya tampak tumbuh dari rambut.
  jalur(0.16, 0.33, 0, false);
  ctx.lineWidth = 0.016;
  ctx.strokeStyle = '#4a2510';
  ctx.stroke();
  // Belang kecil di sisi luar telinga.
  ctx.strokeStyle = 'rgba(150,70,20,0.55)';
  ctx.lineWidth = 0.014;
  for (const t of [0.35, 0.55]) {
    ctx.beginPath();
    ctx.moveTo(sisi * 0.135 * (1 - t * 0.6), -0.33 * t);
    ctx.lineTo(sisi * 0.08 * (1 - t * 0.6), -0.33 * t - 0.02);
    ctx.stroke();
  }
  jalur(0.095, 0.22, -0.018);
  const gd = ctx.createLinearGradient(0, -0.02, 0, -0.24);
  gd.addColorStop(0, '#ff8fb1');
  gd.addColorStop(1, '#ffc9d9');
  ctx.fillStyle = gd;
  ctx.fill();
  // Bulu halus di dalam telinga.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 0.007;
  for (const dx of [-0.045, -0.015, 0.02, 0.05]) {
    ctx.beginPath();
    ctx.moveTo(dx * 0.6, 0.0);
    ctx.quadraticCurveTo(dx * 0.9, -0.05, dx * 1.25, -0.085 + Math.abs(dx) * 0.6);
    ctx.stroke();
  }
}

function telingaKelinci(ctx: Ctx, sisi: number, tekuk: number) {
  const H = 0.6;
  const patah = 0.34;
  const jalur = (w: number, h: number, dy: number, tutup = true) => {
    ctx.beginPath();
    ctx.moveTo(-w * 0.55, dy);
    ctx.bezierCurveTo(-w * 1.15, dy - h * 0.35, -w * 1.05, dy - h * 0.9, 0, dy - h);
    ctx.bezierCurveTo(w * 1.05, dy - h * 0.9, w * 1.15, dy - h * 0.35, w * 0.55, dy);
    if (tutup) ctx.closePath();
  };
  const gambar = () => {
    jalur(0.1, H, 0.02);
    const g = ctx.createLinearGradient(-0.1, 0, 0.1, 0);
    g.addColorStop(0, '#e3d9e0');
    g.addColorStop(0.45, '#ffffff');
    g.addColorStop(1, '#d5c9d1');
    ctx.fillStyle = g;
    ctx.fill();
    jalur(0.052, H * 0.82, -0.025);
    const gd = ctx.createLinearGradient(-0.05, 0, 0.05, 0);
    gd.addColorStop(0, '#ff94b5');
    gd.addColorStop(0.5, '#ffc7d8');
    gd.addColorStop(1, '#ff94b5');
    ctx.fillStyle = gd;
    ctx.fill();
    jalur(0.1, H, 0.02, false);
    ctx.lineWidth = 0.016;
    ctx.strokeStyle = '#6b5562';
    ctx.stroke();
  };
  if (!tekuk) {
    gambar();
    return;
  }
  // Satu telinga patah ke samping di 55% tingginya.
  ctx.save();
  ctx.beginPath();
  ctx.rect(-0.2, -patah, 0.4, 0.4 + patah);
  ctx.clip();
  gambar();
  ctx.restore();
  ctx.save();
  ctx.translate(0, -patah);
  ctx.rotate(sisi * tekuk);
  ctx.translate(0, patah);
  ctx.beginPath();
  ctx.rect(-0.2, -H - 0.1, 0.4, H + 0.1 - patah + 0.004);
  ctx.clip();
  gambar();
  ctx.restore();
}

function telingaBeruang(ctx: Ctx) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(-0.25, -0.35, 0.5, 0.35);
  ctx.clip();
  ctx.beginPath();
  ctx.arc(0, -0.085, 0.15, 0, TAU);
  const g = ctx.createRadialGradient(-0.05, -0.14, 0.01, 0, -0.085, 0.16);
  g.addColorStop(0, '#a26a3a');
  g.addColorStop(1, '#5e391b');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 0.016;
  ctx.strokeStyle = '#33200f';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -0.065, 0.085, 0, TAU);
  const gd = ctx.createRadialGradient(0, -0.04, 0.01, 0, -0.065, 0.09);
  gd.addColorStop(0, '#f3cfa6');
  gd.addColorStop(1, '#d9a273');
  ctx.fillStyle = gd;
  ctx.fill();
  ctx.lineWidth = 0.008;
  ctx.strokeStyle = 'rgba(80,45,20,0.5)';
  ctx.stroke();
  // Bulu halus di tepi atas.
  ctx.strokeStyle = 'rgba(255,220,180,0.35)';
  ctx.lineWidth = 0.008;
  for (const a of [-2.3, -1.9, -1.5, -1.1, -0.7]) {
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 0.115, -0.085 + Math.sin(a) * 0.115);
    ctx.lineTo(Math.cos(a) * 0.14, -0.085 + Math.sin(a) * 0.14);
    ctx.stroke();
  }
  ctx.restore();
}

function telingaAnjing(ctx: Ctx, sisi: number) {
  ctx.scale(sisi, 1);
  const jalur = () => {
    ctx.beginPath();
    ctx.moveTo(-0.1, 0.03);
    ctx.bezierCurveTo(-0.09, -0.07, 0.1, -0.11, 0.18, -0.01);
    ctx.bezierCurveTo(0.25, 0.09, 0.26, 0.32, 0.21, 0.44);
    ctx.bezierCurveTo(0.17, 0.54, 0.04, 0.55, 0.0, 0.46);
    ctx.bezierCurveTo(-0.035, 0.36, 0.0, 0.18, -0.1, 0.03);
    ctx.closePath();
  };
  jalur();
  const g = ctx.createLinearGradient(0, -0.08, 0.12, 0.52);
  g.addColorStop(0, '#b0743c');
  g.addColorStop(0.5, '#87522a');
  g.addColorStop(1, '#5a3314');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // Lipatan di pangkal & tepi dalam yang lebih terang.
  ctx.beginPath();
  ctx.moveTo(-0.11, 0.05);
  ctx.bezierCurveTo(-0.03, 0.2, -0.04, 0.36, 0.0, 0.47);
  ctx.bezierCurveTo(0.03, 0.34, 0.03, 0.17, -0.04, 0.05);
  ctx.closePath();
  ctx.fillStyle = '#e2a571';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-0.08, 0.05);
  ctx.bezierCurveTo(-0.02, -0.02, 0.1, -0.03, 0.19, 0.06);
  ctx.lineWidth = 0.03;
  ctx.strokeStyle = 'rgba(50,25,8,0.35)';
  ctx.stroke();
  ctx.restore();
  jalur();
  ctx.lineWidth = 0.016;
  ctx.strokeStyle = '#2b170a';
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,225,180,0.4)';
  ctx.lineWidth = 0.011;
  for (const [x0, y0, x1, y1] of [
    [0.17, 0.12, 0.19, 0.3],
    [0.12, 0.2, 0.13, 0.38],
  ]) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(x1 + 0.02, (y0 + y1) / 2, x1, y1);
    ctx.stroke();
  }
}

function tandukIblis(ctx: Ctx, sisi: number) {
  ctx.scale(sisi * 1.25, 1.25);
  ctx.beginPath();
  ctx.moveTo(-0.06, 0.02);
  ctx.bezierCurveTo(-0.06, -0.1, -0.01, -0.18, 0.07, -0.235);
  ctx.bezierCurveTo(0.045, -0.15, 0.07, -0.07, 0.06, 0.02);
  ctx.quadraticCurveTo(0, 0.045, -0.06, 0.02);
  ctx.closePath();
  const g = ctx.createLinearGradient(-0.05, 0, 0.06, -0.22);
  g.addColorStop(0, '#9e0b0b');
  g.addColorStop(0.5, '#e8231f');
  g.addColorStop(1, '#ff6a4d');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 0.016;
  ctx.strokeStyle = '#3d0000';
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-0.03, -0.02);
  ctx.bezierCurveTo(-0.03, -0.09, 0.0, -0.15, 0.045, -0.19);
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 0.013;
  ctx.stroke();
}

type GambarSisi = (ctx: Ctx, sisi: number) => void;

/** Sepasang benda di kepala, yang jauh dari kamera digambar lebih dulu. */
function pasangan(ctx: Ctx, q: Pose, x: number, y: number, z: number, condong: number, hadap: number, putar: (sisi: number) => number, gambar: GambarSisi) {
  const urut = dalam3(q, -x, y, z) < dalam3(q, x, y, z) ? [-1, 1] : [1, -1];
  for (const sisi of urut) {
    ctx.save();
    bidangTelinga(ctx, q, sisi, x, y, z, condong, hadap);
    ctx.rotate(putar(sisi));
    gambar(ctx, sisi);
    ctx.restore();
  }
}

// ---------- topi ----------

function mahkota(ctx: Ctx, q: Pose, waktu: number) {
  const N = 10;
  const y0 = -0.15;
  const hb = 0.1;
  const hs = 0.12;
  const s = q.s;
  const th = Math.atan2(q.sy, q.cy);
  const runcing = (al: number) => {
    const u = (al * N) / TAU;
    return Math.pow(1 - 2 * Math.abs(u - Math.round(u)), 1.6);
  };
  const tepi = (al: number) => y0 + hb + hs * runcing(al);
  const jari = (y: number) => 0.32 + (y - y0) * 0.25;
  const pt = (al: number, y: number, tambah = 0) => {
    const r = jari(y) + tambah;
    return titik3(q, r * Math.sin(al), y, r * 1.12 * Math.cos(al));
  };
  const langkah = TAU / N / 4;
  const sampel = (a0: number, a1: number) => {
    const d = [a0];
    for (let a = Math.floor(a0 / langkah + 1) * langkah; a < a1 - 1e-4; a += langkah) d.push(a);
    d.push(a1);
    return d;
  };
  const dinding = (al: number[], yBawah: number) => {
    ctx.beginPath();
    for (const a of al) {
      const t = pt(a, tepi(a));
      ctx.lineTo(t.x, t.y);
    }
    for (let i = al.length - 1; i >= 0; i--) {
      const t = pt(al[i], yBawah);
      ctx.lineTo(t.x, t.y);
    }
    ctx.closePath();
  };
  const mutiara = (a: number, gelap: boolean) => {
    const t = pt(a, y0 + hb + hs + 0.012);
    const r = 0.022 * s;
    const g = ctx.createRadialGradient(t.x - r * 0.35, t.y - r * 0.35, r * 0.1, t.x, t.y, r);
    g.addColorStop(0, gelap ? '#e8dcc8' : '#ffffff');
    g.addColorStop(1, gelap ? '#9d8a6c' : '#d9c9a8');
    ctx.beginPath();
    ctx.arc(t.x, t.y, r, 0, TAU);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 0.008 * s;
    ctx.strokeStyle = '#6b4a10';
    ctx.stroke();
  };
  const puncak = (a0: number, a1: number) => {
    const d: number[] = [];
    for (let k = Math.ceil((a0 * N) / TAU); k <= Math.floor((a1 * N) / TAU); k++) d.push((k * TAU) / N);
    return d;
  };

  ctx.save();
  ctx.lineJoin = 'round';
  // Dinding belakang (sisi dalam) hanya bagian atasnya — bagian bawah tertutup kepala.
  const belakang = sampel(Math.PI / 2 - th, (3 * Math.PI) / 2 - th);
  dinding(belakang, y0 + hb * 0.55);
  const gb = ctx.createLinearGradient(q.o.x, q.o.y - 0.15 * s, q.o.x, q.o.y + 0.05 * s);
  gb.addColorStop(0, '#d89a1c');
  gb.addColorStop(1, '#7a4a05');
  ctx.fillStyle = gb;
  ctx.fill();
  ctx.lineWidth = 0.014 * s;
  ctx.strokeStyle = '#5a3500';
  ctx.stroke();
  for (const a of puncak(Math.PI / 2 - th, (3 * Math.PI) / 2 - th)) mutiara(a, true);

  // Dinding depan.
  const a0 = -Math.PI / 2 - th;
  const a1 = Math.PI / 2 - th;
  const depan = sampel(a0, a1);
  dinding(depan, y0);
  const kiri = pt(a0, y0);
  const kanan = pt(a1, y0);
  const g = ctx.createLinearGradient(kiri.x, kiri.y, kanan.x, kanan.y);
  g.addColorStop(0, '#a8650a');
  g.addColorStop(0.3, '#ffd84d');
  g.addColorStop(0.42, '#fff4b0');
  g.addColorStop(0.6, '#f2b416');
  g.addColorStop(1, '#8f5306');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 0.016 * s;
  ctx.strokeStyle = '#5a3500';
  ctx.stroke();
  // Garis pita bawah.
  for (const [y, w, warna] of [
    [y0 + hb, 0.012, 'rgba(120,70,0,0.8)'],
    [y0 + 0.028, 0.01, 'rgba(255,250,210,0.7)'],
  ] as const) {
    ctx.beginPath();
    for (const a of depan) {
      const t = pt(a, y, 0.002);
      ctx.lineTo(t.x, t.y);
    }
    ctx.lineWidth = w * s;
    ctx.strokeStyle = warna;
    ctx.stroke();
  }
  // Permata di pita, menghadap keluar (memendek di samping).
  const warnaPermata = [
    ['#ff5a7a', '#b0002a'],
    ['#5ab4ff', '#0b4fb0'],
    ['#5fe08a', '#0b7a3a'],
  ];
  const puncakDepan = puncak(a0, a1);
  puncakDepan.forEach((a) => {
    if (Math.cos(a + th) < 0.2) return;
    const y = y0 + hb * 0.5;
    const r = jari(y) + 0.004;
    const k = Math.round((a * N) / TAU);
    const [terang, gelap] = warnaPermata[((k % 3) + 3) % 3];
    ctx.save();
    bidang(ctx, q, [r * Math.sin(a), y, r * 1.12 * Math.cos(a)], [Math.cos(a), 0, -Math.sin(a)], [0, -1, 0]);
    ctx.beginPath();
    if (k % 2 === 0) ctx.ellipse(0, 0, 0.03, 0.036, 0, 0, TAU);
    else {
      ctx.moveTo(0, -0.04);
      ctx.lineTo(0.032, 0);
      ctx.lineTo(0, 0.04);
      ctx.lineTo(-0.032, 0);
      ctx.closePath();
    }
    const gp = ctx.createRadialGradient(-0.01, -0.012, 0.002, 0, 0, 0.04);
    gp.addColorStop(0, terang);
    gp.addColorStop(1, gelap);
    ctx.fillStyle = gp;
    ctx.fill();
    ctx.lineWidth = 0.009;
    ctx.strokeStyle = '#4a2c00';
    ctx.stroke();
    kilau(ctx, -0.01, -0.014, 0.009, 0.006, -0.5, 0.85);
    ctx.restore();
  });
  for (const a of puncakDepan) mutiara(a, false);
  // Kilap berkedip bergantian.
  puncakDepan.forEach((a, i) => {
    const kedip = Math.pow(Math.max(0, Math.sin(waktu * 2.6 + i * 2.3)), 6);
    const t = pt(a, y0 + hb + hs + 0.012);
    kilap(ctx, t.x + 0.012 * s, t.y - 0.012 * s, 0.05 * s * kedip, kedip);
  });
  ctx.restore();
}

function topiPesta(ctx: Ctx, q: Pose) {
  const s = q.s;
  const tau = 0.3;
  const R = 0.17;
  const H = 0.52;
  const bx = 0.1;
  const by = -0.05;
  const ax = Math.sin(tau);
  const ay = Math.cos(tau);
  const e1: V3 = [ay, -ax, 0];
  const C = titik3(q, bx, by, 0);
  const A1 = arah(q, e1[0] * R, e1[1] * R, 0);
  const A2 = arah(q, 0, 0, R);
  const P = titik3(q, bx + ax * H, by + ay * H, 0);
  const kr = (u: Titik, v: Titik) => u.x * v.y - u.y * v.x;
  const D = { x: C.x - P.x, y: C.y - P.y };

  const jalurSiluet = () => {
    const K = kr(A1, A2);
    const pc = kr(D, A2);
    const qs = -kr(D, A1);
    const m = Math.hypot(pc, qs);
    ctx.beginPath();
    if (m > Math.abs(K) + 1e-6) {
      // Titik singgung garis dari puncak ke elips alas: pc·cos t + qs·sin t = −K.
      const beta = Math.atan2(qs, pc);
      const dd = Math.acos(klem(-K / m, -1, 1));
      const jauh = (t: number) => Math.hypot(D.x + A1.x * Math.cos(t) + A2.x * Math.sin(t), D.y + A1.y * Math.cos(t) + A2.y * Math.sin(t));
      ctx.moveTo(P.x, P.y);
      ctx.save();
      ctx.transform(A1.x, A1.y, A2.x, A2.y, C.x, C.y);
      ctx.ellipse(0, 0, 1, 1, 0, beta - dd, beta + dd, jauh(beta) < jauh(beta + Math.PI));
    } else {
      ctx.save();
      ctx.transform(A1.x, A1.y, A2.x, A2.y, C.x, C.y);
      ctx.ellipse(0, 0, 1, 1, 0, 0, TAU);
    }
    ctx.restore();
    ctx.closePath();
  };
  const titikKerucut = (phi: number, t: number) => {
    const r = R * (1 - t);
    const c = Math.cos(phi) * r;
    return titik3(q, bx + ax * H * t + e1[0] * c, by + ay * H * t + e1[1] * c, Math.sin(phi) * r);
  };
  const tampak = (phi: number) => {
    const nx = e1[0] * Math.cos(phi) + ax * (R / H);
    const ny = e1[1] * Math.cos(phi) + ay * (R / H);
    return dalam3(q, nx, ny, Math.sin(phi)) - dalam3(q, 0, 0, 0) > 0;
  };

  ctx.save();
  ctx.lineJoin = 'round';
  jalurSiluet();
  const kiri = { x: C.x - q.f.kanan.x * R * s, y: C.y - q.f.kanan.y * R * s };
  const kanan = { x: C.x + q.f.kanan.x * R * s, y: C.y + q.f.kanan.y * R * s };
  const g = ctx.createLinearGradient(kiri.x, kiri.y, kanan.x, kanan.y);
  g.addColorStop(0, '#4fd2ff');
  g.addColorStop(1, '#2391e0');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // Garis spiral merah muda & kuning.
  const STRIP = 6;
  const PUTAR = 1.5;
  const LANGKAH = 6;
  for (let i = 0; i < STRIP; i++) {
    const awal = (i * TAU) / STRIP;
    const lebar = TAU / STRIP / 2;
    ctx.fillStyle = i % 2 ? '#ffd23f' : '#ff4f9a';
    for (let k = 0; k < LANGKAH; k++) {
      const t0 = k / LANGKAH;
      const t1 = (k + 1) / LANGKAH;
      if (!tampak(awal + lebar / 2 + PUTAR * (t0 + t1) * 0.5)) continue;
      const p1 = titikKerucut(awal + PUTAR * t0, t0);
      const p2 = titikKerucut(awal + lebar + PUTAR * t0, t0);
      const p3 = titikKerucut(awal + lebar + PUTAR * t1, t1);
      const p4 = titikKerucut(awal + PUTAR * t1, t1);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.lineTo(p3.x, p3.y);
      ctx.lineTo(p4.x, p4.y);
      ctx.closePath();
      ctx.fill();
    }
  }
  const bayang = ctx.createLinearGradient(kiri.x, kiri.y, kanan.x, kanan.y);
  bayang.addColorStop(0, 'rgba(255,255,255,0.3)');
  bayang.addColorStop(0.35, 'rgba(255,255,255,0)');
  bayang.addColorStop(0.7, 'rgba(0,0,0,0)');
  bayang.addColorStop(1, 'rgba(0,0,40,0.3)');
  ctx.fillStyle = bayang;
  ctx.fillRect(Math.min(P.x, kiri.x, kanan.x) - s, Math.min(P.y, kiri.y, kanan.y) - s, 3 * s, 3 * s);
  ctx.restore();
  jalurSiluet();
  ctx.lineWidth = 0.016 * s;
  ctx.strokeStyle = '#1a2a5a';
  ctx.stroke();
  // Pompom berbulu di puncak.
  const pom = titik3(q, bx + ax * (H + 0.025), by + ay * (H + 0.025), 0);
  const r = 0.06 * s;
  ctx.beginPath();
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * TAU;
    ctx.moveTo(pom.x + Math.cos(a) * r + r * 0.45, pom.y + Math.sin(a) * r);
    ctx.arc(pom.x + Math.cos(a) * r, pom.y + Math.sin(a) * r, r * 0.45, 0, TAU);
  }
  ctx.moveTo(pom.x + r, pom.y);
  ctx.arc(pom.x, pom.y, r, 0, TAU);
  const gp = ctx.createRadialGradient(pom.x - r * 0.4, pom.y - r * 0.5, r * 0.1, pom.x, pom.y, r * 1.5);
  gp.addColorStop(0, '#ffffff');
  gp.addColorStop(0.6, '#ffe3f0');
  gp.addColorStop(1, '#ff9cc8');
  // Garis dulu baru isi: garis di dalam tertutup, tinggal tepi luar yang berbulu.
  ctx.lineWidth = 0.014 * s;
  ctx.strokeStyle = '#7a1f4e';
  ctx.stroke();
  ctx.fillStyle = gp;
  ctx.fill();
  // Pita emas berbintik di busur depan pinggir bawah.
  ctx.beginPath();
  ctx.save();
  ctx.transform(A1.x, A1.y, A2.x, A2.y, C.x, C.y);
  const mulai = Math.atan2(A2.x * q.f.kanan.x + A2.y * q.f.kanan.y, A1.x * q.f.kanan.x + A1.y * q.f.kanan.y);
  const tm = mulai + Math.PI / 2;
  const turun = (A1.x * q.f.atas.x + A1.y * q.f.atas.y) * Math.cos(tm) + (A2.x * q.f.atas.x + A2.y * q.f.atas.y) * Math.sin(tm) < 0;
  ctx.ellipse(0, 0, 1.03, 1.03, 0, mulai, mulai + (turun ? Math.PI : -Math.PI), !turun);
  ctx.restore();
  ctx.lineCap = 'round';
  garisGanda(ctx, 0.032 * s, '#ffd23f', '#7a4a00', 0.016 * s);
  ctx.setLineDash([0.001 * s, 0.03 * s]);
  ctx.lineWidth = 0.014 * s;
  ctx.strokeStyle = '#fff6c0';
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

/** Tabung lonjong (peci/topi wisuda): siluet = alas & tutup elips digabung. */
function jalurTabung(ctx: Ctx, q: Pose, yb: number, rxb: number, rzb: number, yt: number, rxt: number, rzt: number) {
  ctx.beginPath();
  busurElips(ctx, q, yt, rxt, rzt, true);
  busurElips(ctx, q, yb, rxb, rzb, false);
  ctx.closePath();
}

function gradienMendatar(ctx: Ctx, q: Pose, y: number, r: number, warna: [number, string][]) {
  const c = titik3(q, 0, y, 0);
  const k = q.f.kanan;
  const g = ctx.createLinearGradient(c.x - k.x * r * q.s, c.y - k.y * r * q.s, c.x + k.x * r * q.s, c.y + k.y * r * q.s);
  for (const [t, w] of warna) g.addColorStop(t, w);
  return g;
}

function peci(ctx: Ctx, q: Pose) {
  const s = q.s;
  const yb = -0.34;
  const yt = -0.04;
  ctx.save();
  ctx.lineJoin = 'round';
  jalurTabung(ctx, q, yb, 0.5, 0.56, yt, 0.46, 0.52);
  ctx.fillStyle = gradienMendatar(ctx, q, yb, 0.52, [
    [0, '#050507'],
    [0.22, '#1d1d26'],
    [0.34, '#3c3c4c'],
    [0.42, '#26262f'],
    [0.75, '#121218'],
    [1, '#030304'],
  ]);
  ctx.fill();
  ctx.lineWidth = 0.014 * s;
  ctx.strokeStyle = '#000';
  ctx.stroke();
  // Permukaan atas.
  const c = titik3(q, 0, yt, 0);
  const A = arah(q, 0.46, 0, 0);
  const B = arah(q, 0, 0, 0.52);
  ctx.save();
  ctx.transform(A.x, A.y, B.x, B.y, c.x, c.y);
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, TAU);
  ctx.restore();
  const gt = ctx.createRadialGradient(c.x - 0.12 * s * q.f.kanan.x, c.y - 0.12 * s * q.f.kanan.y, 0.02 * s, c.x, c.y, 0.5 * s);
  gt.addColorStop(0, '#3a3a48');
  gt.addColorStop(1, '#101015');
  ctx.fillStyle = gt;
  ctx.fill();
  ctx.lineWidth = 0.008 * s;
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.stroke();
  // Kilau beludru tipis di dekat tepi bawah.
  ctx.beginPath();
  busurElips(ctx, q, yb + 0.035, 0.495, 0.555, false);
  ctx.lineWidth = 0.01 * s;
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.stroke();
  ctx.restore();
}

function topiWisuda(ctx: Ctx, q: Pose, waktu: number) {
  const s = q.s;
  const yb = -0.35;
  const yt = -0.1;
  ctx.save();
  ctx.lineJoin = 'round';
  jalurTabung(ctx, q, yb, 0.46, 0.52, yt, 0.43, 0.49);
  ctx.fillStyle = gradienMendatar(ctx, q, yb, 0.48, [
    [0, '#040406'],
    [0.32, '#2a2a36'],
    [0.6, '#15151c'],
    [1, '#030304'],
  ]);
  ctx.fill();
  ctx.lineWidth = 0.014 * s;
  ctx.strokeStyle = '#000';
  ctx.stroke();
  // Papan persegi di atas.
  const L = 0.47;
  const ya = yt + 0.035;
  const sudut: V3[] = [
    [-L, ya, L],
    [L, ya, L],
    [L, ya, -L],
    [-L, ya, -L],
  ];
  const sisiTampak: [number, number, V3][] = [
    [0, 1, [0, 0, 1]],
    [1, 2, [1, 0, 0]],
    [2, 3, [0, 0, -1]],
    [3, 0, [-1, 0, 0]],
  ];
  for (const [i, k, n] of sisiTampak) {
    if (dalam3(q, n[0], n[1], n[2]) - dalam3(q, 0, 0, 0) <= 0) continue;
    const a = sudut[i];
    const b = sudut[k];
    const t = [titik3(q, a[0], a[1], a[2]), titik3(q, b[0], b[1], b[2]), titik3(q, b[0], b[1] - 0.035, b[2]), titik3(q, a[0], a[1] - 0.035, a[2])];
    ctx.beginPath();
    t.forEach((p) => ctx.lineTo(p.x, p.y));
    ctx.closePath();
    ctx.fillStyle = '#0a0a0e';
    ctx.fill();
    ctx.lineWidth = 0.012 * s;
    ctx.strokeStyle = '#000';
    ctx.stroke();
  }
  ctx.beginPath();
  for (const a of sudut) {
    const t = titik3(q, a[0], a[1], a[2]);
    ctx.lineTo(t.x, t.y);
  }
  ctx.closePath();
  const kiri = titik3(q, -L, ya, 0);
  const kanan = titik3(q, L, ya, 0);
  const g = ctx.createLinearGradient(kiri.x, kiri.y, kanan.x, kanan.y);
  g.addColorStop(0, '#15151c');
  g.addColorStop(0.35, '#3a3a4a');
  g.addColorStop(0.5, '#22222c');
  g.addColorStop(1, '#0c0c10');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 0.014 * s;
  ctx.strokeStyle = '#000';
  ctx.stroke();
  ctx.lineWidth = 0.006 * s;
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.stroke();
  // Tali & rumbai emas: menggantung lurus ke bawah layar (gravitasi), berayun sedikit.
  const kancing = titik3(q, 0, ya + 0.008, 0);
  const tepi = titik3(q, L * 0.98, ya + 0.004, 0.08);
  ctx.beginPath();
  ctx.moveTo(kancing.x, kancing.y);
  ctx.lineTo(tepi.x, tepi.y);
  ctx.lineCap = 'round';
  garisGanda(ctx, 0.016 * s, '#ffcf3d', '#7a4a00', 0.01 * s);
  const ayun = klem(q.g * 1.1, -0.8, 0.8) + Math.sin(waktu * 1.7) * 0.06;
  const panjang = 0.26 * s;
  const ujung = { x: tepi.x + Math.sin(ayun) * panjang, y: tepi.y + Math.cos(ayun) * panjang };
  ctx.beginPath();
  ctx.moveTo(tepi.x, tepi.y);
  ctx.quadraticCurveTo(tepi.x + 0.01 * s, (tepi.y + ujung.y) / 2, ujung.x, ujung.y);
  garisGanda(ctx, 0.014 * s, '#ffcf3d', '#7a4a00', 0.01 * s);
  ctx.save();
  ctx.translate(ujung.x, ujung.y);
  ctx.rotate(-ayun);
  ctx.scale(s, s);
  ctx.beginPath();
  ctx.moveTo(-0.018, 0);
  ctx.lineTo(0.018, 0);
  ctx.lineTo(0.04, 0.15);
  ctx.quadraticCurveTo(0, 0.165, -0.04, 0.15);
  ctx.closePath();
  const gr = ctx.createLinearGradient(-0.04, 0, 0.04, 0);
  gr.addColorStop(0, '#c98a00');
  gr.addColorStop(0.45, '#ffe680');
  gr.addColorStop(1, '#b37400');
  ctx.fillStyle = gr;
  ctx.fill();
  ctx.lineWidth = 0.01;
  ctx.strokeStyle = '#6b4000';
  ctx.stroke();
  ctx.strokeStyle = 'rgba(120,70,0,0.6)';
  ctx.lineWidth = 0.005;
  for (const x of [-0.02, 0, 0.02]) {
    ctx.beginPath();
    ctx.moveTo(x * 0.6, 0.03);
    ctx.lineTo(x * 1.6, 0.145);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.ellipse(0, 0.005, 0.026, 0.016, 0, 0, TAU);
  ctx.fillStyle = '#ffcf3d';
  ctx.fill();
  ctx.lineWidth = 0.008;
  ctx.strokeStyle = '#6b4000';
  ctx.stroke();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(kancing.x, kancing.y, 0.024 * s, 0, TAU);
  ctx.fillStyle = '#ffcf3d';
  ctx.fill();
  ctx.lineWidth = 0.009 * s;
  ctx.strokeStyle = '#6b4000';
  ctx.stroke();
  ctx.restore();
}

function halo(ctx: Ctx, q: Pose, waktu: number) {
  const s = q.s;
  const c = titik3(q, 0, 0.22 + 0.025 * Math.sin(waktu * 2.1), 0);
  const rx = 0.3 * s;
  const ry = Math.max(0.085, 0.3 * q.sp + 0.03) * s;
  ctx.save();
  ctx.translate(c.x + q.f.kanan.x * q.g * 0.06 * s, c.y + q.f.kanan.y * q.g * 0.06 * s);
  ctx.rotate(q.sudut);
  ctx.globalCompositeOperation = 'lighter';
  for (const [w, warna] of [
    [0.17, 'rgba(255,200,80,0.10)'],
    [0.11, 'rgba(255,215,110,0.16)'],
    [0.07, 'rgba(255,235,160,0.3)'],
  ] as const) {
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
    ctx.lineWidth = w * s;
    ctx.strokeStyle = warna;
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
  const g = ctx.createLinearGradient(0, -ry, 0, ry);
  g.addColorStop(0, '#fff7cc');
  g.addColorStop(0.5, '#ffd84a');
  g.addColorStop(1, '#f0a812');
  ctx.lineWidth = 0.058 * s;
  ctx.strokeStyle = '#a86a00';
  ctx.stroke();
  ctx.lineWidth = 0.04 * s;
  ctx.strokeStyle = g;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, -0.006 * s, rx, ry, 0, Math.PI * 1.1, Math.PI * 1.45);
  ctx.lineWidth = 0.012 * s;
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const a = waktu * 0.7 + (i * TAU) / 3;
    const kedip = 0.5 + 0.5 * Math.sin(waktu * 4 + i * 2);
    kilap(ctx, Math.cos(a) * rx, Math.sin(a) * ry, 0.045 * s * (0.5 + kedip * 0.6), 0.4 + 0.6 * kedip);
  }
  ctx.restore();
}

const WARNA_BUNGA = [
  ['#ff6fa8', '#ffc2dc'],
  ['#ffffff', '#ffe9f2'],
  ['#b48cff', '#e2d4ff'],
  ['#ffb347', '#ffe0a8'],
  ['#ff8a8a', '#ffd0d0'],
];

function bunga(ctx: Ctx, r: number, warna: string[], putar: number) {
  ctx.save();
  ctx.rotate(putar);
  // Kelima kelopak satu jalur (diputar di tengah pembuatan jalur) supaya cukup satu gradien & satu garis.
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-r * 0.75, -r * 0.35, -r * 0.6, -r * 1.05, 0, -r);
    ctx.bezierCurveTo(r * 0.6, -r * 1.05, r * 0.75, -r * 0.35, 0, 0);
    ctx.rotate(TAU / 5);
  }
  const g = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
  g.addColorStop(0, warna[0]);
  g.addColorStop(1, warna[1]);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = r * 0.09;
  ctx.strokeStyle = 'rgba(110,30,70,0.7)';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.3, 0, TAU);
  ctx.fillStyle = '#ffc928';
  ctx.fill();
  ctx.lineWidth = r * 0.08;
  ctx.strokeStyle = 'rgba(140,70,0,0.8)';
  ctx.stroke();
  kilau(ctx, -r * 0.08, -r * 0.1, r * 0.1, r * 0.07, 0, 0.8);
  ctx.restore();
}

function daun(ctx: Ctx, r: number, putar: number) {
  ctx.save();
  ctx.rotate(putar);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(r * 0.55, -r * 0.5, 0, -r * 1.3);
  ctx.quadraticCurveTo(-r * 0.55, -r * 0.5, 0, 0);
  ctx.fillStyle = '#43b866';
  ctx.fill();
  ctx.lineWidth = r * 0.1;
  ctx.strokeStyle = '#1d5a35';
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.1);
  ctx.lineTo(0, -r * 1.0);
  ctx.lineWidth = r * 0.07;
  ctx.strokeStyle = 'rgba(220,255,220,0.75)';
  ctx.stroke();
  ctx.restore();
}

function bandoBunga(ctx: Ctx, q: Pose) {
  const y = -0.21;
  const rx = 0.43;
  const rz = 0.48;
  const N = 14;
  const isi: { d: number; a: number; jenis: number }[] = [];
  for (let i = 0; i < N * 2; i++) {
    const a = (i * TAU) / (N * 2);
    const d = dalam3(q, Math.sin(a), 0, Math.cos(a)) - dalam3(q, 0, 0, 0);
    if (d > -0.25) isi.push({ d, a, jenis: i });
  }
  isi.sort((u, v) => u.d - v.d);
  ctx.save();
  ctx.beginPath();
  busurElips(ctx, q, y, rx, rz, false);
  ctx.lineCap = 'round';
  garisGanda(ctx, 0.016 * q.s, '#4caf50', '#1d5a35', 0.01 * q.s);
  for (const { a, jenis } of isi) {
    ctx.save();
    // Bunga sedikit dihadapkan ke depan supaya mahkota tampak penuh walau di sisi kepala.
    const h = a * 0.6;
    bidang(ctx, q, [rx * Math.sin(a), y, rz * Math.cos(a)], [Math.cos(h), 0, -Math.sin(h)], [0, -1, 0]);
    if (jenis % 2) {
      daun(ctx, 0.07, 1.25 + (jenis % 4) * 0.35);
      daun(ctx, 0.06, -1.35 - (jenis % 3) * 0.3);
      ctx.fillStyle = '#ffffff';
      for (const [x, yy] of [
        [0.0, -0.06],
        [0.025, -0.075],
        [-0.02, -0.08],
      ]) {
        ctx.beginPath();
        ctx.arc(x, yy, 0.012, 0, TAU);
        ctx.fill();
      }
    } else {
      const k = jenis / 2;
      bunga(ctx, k % 3 === 0 ? 0.11 : 0.088, WARNA_BUNGA[k % WARNA_BUNGA.length], k * 0.7);
    }
    ctx.restore();
  }
  ctx.restore();
}

// ---------- wajah ----------

function hidungBadut(ctx: Ctx, q: Pose) {
  const c = lerp(q.p[1], q.p[4], 0.3);
  const r = 0.088 * q.s;
  ctx.save();
  ctx.beginPath();
  ctx.arc(c.x, c.y, r, 0, TAU);
  const g = ctx.createRadialGradient(c.x - r * 0.35, c.y - r * 0.4, r * 0.08, c.x, c.y, r);
  g.addColorStop(0, '#ff8a80');
  g.addColorStop(0.45, '#f01e2c');
  g.addColorStop(1, '#8a0010');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 0.012 * q.s;
  ctx.strokeStyle = '#4a0008';
  ctx.stroke();
  kilau(ctx, c.x - r * 0.35, c.y - r * 0.42, r * 0.28, r * 0.17, q.sudut - 0.6, 0.85);
  kilau(ctx, c.x + r * 0.15, c.y - r * 0.6, r * 0.07, r * 0.07, 0, 0.7);
  ctx.restore();
}

function hidungKucing(ctx: Ctx, q: Pose) {
  const c = lerp(q.p[1], q.p[4], 0.2);
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(q.sudut);
  ctx.scale(q.s * (0.55 + 0.45 * q.cy) * 1.25, q.s * 1.25);
  ctx.beginPath();
  ctx.moveTo(-0.048, -0.022);
  ctx.quadraticCurveTo(0, -0.042, 0.048, -0.022);
  ctx.quadraticCurveTo(0.052, -0.004, 0.012, 0.03);
  ctx.quadraticCurveTo(0, 0.038, -0.012, 0.03);
  ctx.quadraticCurveTo(-0.052, -0.004, -0.048, -0.022);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, -0.04, 0, 0.035);
  g.addColorStop(0, '#ffa3c0');
  g.addColorStop(1, '#ff5a8c');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 0.009;
  ctx.strokeStyle = '#6d1435';
  ctx.stroke();
  kilau(ctx, -0.016, -0.02, 0.013, 0.007, -0.2, 0.85);
  ctx.restore();
}

function kumisKucing(ctx: Ctx, q: Pose) {
  const s = q.s;
  const akar = [lerp(q.p[129], q.p[205], 0.45), lerp(q.p[358], q.p[425], 0.45)];
  if (keLokal(q.f, akar[0]).a > keLokal(q.f, akar[1]).a) akar.reverse();
  ctx.save();
  ctx.lineCap = 'round';
  akar.forEach((c, i) => {
    const sisi = i ? 1 : -1;
    for (const [dy, miring] of [
      [-0.02, -0.07],
      [0, 0],
      [0.02, 0.07],
    ]) {
      const a = keMata(q, i, sisi * 0.0, 0);
      const pangkal = { x: c.x + (a.x - q.m.c[i].x) + q.m.d.x * dy * s, y: c.y + (a.y - q.m.c[i].y) + q.m.d.y * dy * s };
      const ke = (o: number, y: number) => {
        const t = keMata(q, i, sisi * o, y);
        return { x: pangkal.x + t.x - q.m.c[i].x, y: pangkal.y + t.y - q.m.c[i].y };
      };
      const k1 = ke(0.12, miring * 0.4 - 0.012);
      const ujung = ke(0.25, miring);
      ctx.beginPath();
      ctx.moveTo(pangkal.x, pangkal.y);
      ctx.quadraticCurveTo(k1.x, k1.y, ujung.x, ujung.y);
      garisGanda(ctx, 0.008 * s, '#ffffff', 'rgba(30,20,25,0.85)', 0.008 * s);
    }
    for (const [o, y] of [
      [-0.035, -0.035],
      [-0.01, -0.045],
      [-0.02, -0.015],
    ]) {
      const t = keMata(q, i, sisi * o, y);
      ctx.beginPath();
      ctx.arc(c.x + t.x - q.m.c[i].x, c.y + t.y - q.m.c[i].y, 0.008 * s, 0, TAU);
      ctx.fillStyle = 'rgba(40,25,25,0.85)';
      ctx.fill();
    }
  });
  ctx.restore();
}

function wajahAnjing(ctx: Ctx, q: Pose, buka: number, waktu: number) {
  const s = q.s;
  const p = q.p;
  const k = klem((buka - 0.35) / 0.4, 0, 1);
  if (buka > 0.35) {
    // Lidah menjulur dari bibir bawah, makin panjang saat mulut makin terbuka.
    const pangkal = lerp(p[13], p[14], 0.65);
    const L = 0.1 + 0.3 * k;
    ctx.save();
    ctx.translate(pangkal.x, pangkal.y);
    ctx.rotate(q.sudut + Math.sin(waktu * 5) * 0.06);
    ctx.scale(s * (0.6 + 0.4 * q.cy), s);
    const w = 0.085;
    // Tanpa garis di tepi atas: pangkal lidah tampak keluar dari dalam mulut.
    ctx.beginPath();
    ctx.moveTo(-w * 0.8, 0);
    ctx.bezierCurveTo(-w * 0.85, L * 0.45, -w * 1.12, L * 0.7, -w, L);
    ctx.bezierCurveTo(-w * 0.85, L + w * 1.15, w * 0.85, L + w * 1.15, w, L);
    ctx.bezierCurveTo(w * 1.12, L * 0.7, w * 0.85, L * 0.45, w * 0.8, 0);
    const g = ctx.createLinearGradient(0, 0, 0, L + w);
    g.addColorStop(0, '#a8264a');
    g.addColorStop(Math.min(0.5, 0.05 / (L + w)), '#e84f78');
    g.addColorStop(1, '#ff93b0');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 0.012;
    ctx.strokeStyle = '#6d1030';
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 0.025);
    ctx.quadraticCurveTo(0.006, L * 0.5, 0, L * 0.78);
    ctx.lineWidth = 0.011;
    ctx.strokeStyle = 'rgba(160,20,60,0.55)';
    ctx.stroke();
    kilau(ctx, -w * 0.5, L * 0.62, 0.014, 0.034, 0.1, 0.55);
    ctx.restore();
  }
  // Hidung anjing hitam mengilap.
  const c = lerp(p[1], p[4], 0.2);
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(q.sudut);
  ctx.scale(s * (0.55 + 0.45 * q.cy), s);
  ctx.beginPath();
  ctx.moveTo(-0.072, -0.022);
  ctx.bezierCurveTo(-0.072, -0.065, 0.072, -0.065, 0.072, -0.022);
  ctx.bezierCurveTo(0.072, 0.018, 0.028, 0.048, 0, 0.048);
  ctx.bezierCurveTo(-0.028, 0.048, -0.072, 0.018, -0.072, -0.022);
  ctx.closePath();
  const g = ctx.createRadialGradient(-0.02, -0.03, 0.005, 0, 0, 0.08);
  g.addColorStop(0, '#5a4a46');
  g.addColorStop(1, '#0b0706');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 0.009;
  ctx.strokeStyle = '#000';
  ctx.stroke();
  for (const x of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(x * 0.028, 0.004, 0.016, 0.009, x * 0.5, 0, TAU);
    ctx.fillStyle = '#000';
    ctx.fill();
  }
  kilau(ctx, -0.022, -0.035, 0.022, 0.011, -0.15, 0.8);
  ctx.restore();
}

/** Garis tengah setengah kumis (x ke luar, y ke bawah): lengkung tebal lalu ujung melingkar ke atas. */
const GARIS_KUMIS: [number, number, number][] = (() => {
  const titik: [number, number, number][] = [];
  const bez = (t: number, a: number, b: number, c: number, d: number) => {
    const u = 1 - t;
    return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
  };
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    titik.push([bez(t, 0, 0.07, 0.15, 0.2), bez(t, 0, 0.035, 0.02, -0.035), 0]);
  }
  let [x, y] = titik[titik.length - 1];
  let arahGaris = Math.atan2(-0.055, 0.05);
  for (let i = 1; i <= 12; i++) {
    const r = 0.034 * (1 - (i / 12) * 0.55);
    arahGaris -= 0.36;
    x += Math.cos(arahGaris) * r * 0.36;
    y += Math.sin(arahGaris) * r * 0.36;
    titik.push([x, y, 0]);
  }
  titik.forEach((t, i) => (t[2] = 0.046 * Math.pow(1 - i / (titik.length - 1), 1.15) + 0.004));
  return titik;
})();

function kumis(ctx: Ctx, q: Pose) {
  const s = q.s;
  const pusat = lerp(q.p[2], q.p[0], 0.45);
  const ke = (i: number, o: number, y: number) => {
    const t = keMata(q, i, (i ? 1 : -1) * o * 1.15, y * 1.15);
    const c = q.m.c[i];
    return { x: pusat.x + t.x - c.x, y: pusat.y + t.y - c.y };
  };
  /** Titik di tepi kumis: sisi = +1 tepi atas, -1 tepi bawah (tegak lurus garis tengah). */
  const tepi = (i: number, k: number, sisi: number, skala = 1) => {
    const g = GARIS_KUMIS;
    const a = g[Math.max(0, k - 1)];
    const b = g[Math.min(g.length - 1, k + 1)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const w = g[k][2] * skala * sisi;
    return ke(i, g[k][0] + ((b[1] - a[1]) / l) * w, g[k][1] - ((b[0] - a[0]) / l) * w);
  };
  const n = GARIS_KUMIS.length;
  const kontur: Titik[] = [];
  for (let k = 0; k < n; k++) kontur.push(tepi(1, k, 1));
  for (let k = n - 1; k >= 0; k--) kontur.push(tepi(1, k, -1));
  for (let k = 0; k < n; k++) kontur.push(tepi(0, k, -1));
  for (let k = n - 1; k >= 0; k--) kontur.push(tepi(0, k, 1));
  ctx.save();
  ctx.beginPath();
  // Sudut dihaluskan: lengkung kuadrat lewat titik tengah tiap ruas.
  const m0 = lerp(kontur[kontur.length - 1], kontur[0], 0.5);
  ctx.moveTo(m0.x, m0.y);
  kontur.forEach((t, i) => {
    const m = lerp(t, kontur[(i + 1) % kontur.length], 0.5);
    ctx.quadraticCurveTo(t.x, t.y, m.x, m.y);
  });
  ctx.closePath();
  const d = q.m.d;
  const g = ctx.createLinearGradient(pusat.x - d.x * 0.07 * s, pusat.y - d.y * 0.07 * s, pusat.x + d.x * 0.06 * s, pusat.y + d.y * 0.06 * s);
  g.addColorStop(0, '#5e3d24');
  g.addColorStop(0.55, '#2e1c10');
  g.addColorStop(1, '#160c05');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineJoin = 'round';
  ctx.lineWidth = 0.012 * s;
  ctx.strokeStyle = '#0b0603';
  ctx.stroke();
  // Helai rambut mengikuti arah kumis.
  ctx.lineCap = 'round';
  ctx.lineWidth = 0.006 * s;
  for (const i of [0, 1]) {
    for (const [geser, akhir, warna] of [
      [0.45, 0.62, 'rgba(255,220,180,0.4)'],
      [0.0, 0.5, 'rgba(255,220,180,0.22)'],
      [-0.45, 0.42, 'rgba(255,220,180,0.16)'],
    ] as const) {
      ctx.beginPath();
      for (let k = 1; k < Math.round(n * akhir); k++) {
        const t = tepi(i, k, 1, geser);
        if (k === 1) ctx.moveTo(t.x, t.y);
        else ctx.lineTo(t.x, t.y);
      }
      ctx.strokeStyle = warna;
      ctx.stroke();
    }
  }
  ctx.restore();
}

function pipiBintang(ctx: Ctx, q: Pose, waktu: number) {
  const pusat = [lerp(q.p[205], q.p[50], 0.45), lerp(q.p[425], q.p[280], 0.45)];
  if (keLokal(q.f, pusat[0]).a > keLokal(q.f, pusat[1]).a) pusat.reverse();
  pusat.forEach((c, i) => {
    const sisi = i ? 1 : -1;
    ctx.save();
    bidangMata(ctx, q, i, c);
    const denyut = 1 + 0.1 * Math.sin(waktu * 4 + i * 1.7);
    ctx.save();
    ctx.translate(sisi * 0.01, -0.01);
    ctx.rotate(sisi * 0.22 + Math.sin(waktu * 1.5 + i) * 0.08);
    ctx.scale(denyut, denyut);
    jalurBintang(ctx, 0.08, 0.038);
    const g = ctx.createRadialGradient(-0.015, -0.02, 0.002, 0, 0, 0.085);
    g.addColorStop(0, '#fff6b0');
    g.addColorStop(1, '#ffb800');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineJoin = 'round';
    ctx.lineWidth = 0.011;
    ctx.strokeStyle = '#8a4b00';
    ctx.stroke();
    kilau(ctx, -0.02, -0.026, 0.014, 0.008, -0.6, 0.85);
    ctx.restore();
    // Bintang kecil merah muda.
    ctx.save();
    ctx.translate(sisi * -0.075, 0.06);
    ctx.rotate(-sisi * 0.3 + Math.sin(waktu * 2 + i) * 0.1);
    jalurBintang(ctx, 0.038, 0.018);
    ctx.fillStyle = '#ff7eb6';
    ctx.fill();
    ctx.lineWidth = 0.008;
    ctx.strokeStyle = '#8a1450';
    ctx.stroke();
    ctx.restore();
    const kedip = (t: number) => 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(waktu * 3.2 + t), 2);
    kilap(ctx, sisi * 0.1, -0.08, 0.05 * kedip(i), kedip(i), '#ffffff');
    kilap(ctx, sisi * 0.095, 0.065, 0.034 * kedip(i + 2), kedip(i + 2), '#fff3a0');
    ctx.restore();
  });
}

// ---------- kacamata & topeng ----------

function gagang(ctx: Ctx, q: Pose, o: number, y: number, tebal: number, warna: string, tepi: string) {
  for (const i of [0, 1]) {
    const sisi = i ? 1 : -1;
    const awal = keMata(q, i, sisi * o, y);
    const akhir = q.m.telinga[i];
    const keluar = ((akhir.x - awal.x) * q.m.u.x + (akhir.y - awal.y) * q.m.u.y) * sisi;
    if (keluar < 0.015 * q.s) continue;
    ctx.beginPath();
    ctx.moveTo(awal.x, awal.y);
    ctx.lineTo(akhir.x, akhir.y);
    ctx.lineCap = 'round';
    garisGanda(ctx, tebal * q.s, warna, tepi, 0.008 * q.s);
  }
}

/** Jembatan hidung dari tepi dalam lensa kiri ke kanan, melewati pangkal hidung. */
function jalurJembatan(ctx: Ctx, q: Pose, o: number, y: number, naik: number) {
  const a = keMata(q, 0, o, y);
  const b = keMata(q, 1, -o, y);
  const { u, d, jembatan: j } = q.m;
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  // Puncak lengkung mengikuti letak pangkal hidung (bergeser saat menoleh), tingginya mengikuti lensa.
  const geser = (j.x - mx) * u.x + (j.y - my) * u.y;
  const tx = mx + u.x * geser - d.x * naik * q.s;
  const ty = my + u.y * geser - d.y * naik * q.s;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.quadraticCurveTo(2 * tx - mx, 2 * ty - my, b.x, b.y);
}

function kacamataHitam(ctx: Ctx, q: Pose) {
  const s = q.s;
  ctx.save();
  ctx.lineJoin = 'round';
  gagang(ctx, q, 0.212, -0.085, 0.024, '#15151a', '#000');
  const jalur = (sisi: number) => {
    ctx.save();
    ctx.scale(sisi, 1);
    ctx.beginPath();
    ctx.moveTo(-0.168, -0.092);
    ctx.quadraticCurveTo(0.02, -0.106, 0.19, -0.114);
    ctx.quadraticCurveTo(0.226, -0.114, 0.219, -0.07);
    ctx.bezierCurveTo(0.21, 0.062, 0.122, 0.112, 0.02, 0.108);
    ctx.bezierCurveTo(-0.1, 0.104, -0.168, 0.052, -0.176, -0.03);
    ctx.quadraticCurveTo(-0.18, -0.088, -0.168, -0.092);
    ctx.closePath();
    ctx.restore();
  };
  for (const i of [0, 1]) {
    const sisi = i ? 1 : -1;
    ctx.save();
    bidangMata(ctx, q, i);
    ctx.translate(0, -0.005);
    jalur(sisi);
    const g = ctx.createLinearGradient(0, -0.09, 0, 0.09);
    g.addColorStop(0, 'rgba(48,58,86,0.96)');
    g.addColorStop(0.55, 'rgba(16,19,30,0.96)');
    g.addColorStop(1, 'rgba(60,40,96,0.95)');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.moveTo(-0.13, 0.12);
    ctx.lineTo(-0.03, -0.12);
    ctx.lineTo(0.035, -0.12);
    ctx.lineTo(-0.065, 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.moveTo(-0.01, 0.12);
    ctx.lineTo(0.08, -0.12);
    ctx.lineTo(0.105, -0.12);
    ctx.lineTo(0.015, 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    jalur(sisi);
    ctx.lineWidth = 0.032;
    ctx.strokeStyle = '#0d0d10';
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-sisi * 0.15, -0.104);
    ctx.quadraticCurveTo(sisi * 0.02, -0.116, sisi * 0.18, -0.124);
    ctx.lineWidth = 0.008;
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sisi * 0.198, -0.098, 0.009, 0, TAU);
    ctx.fillStyle = '#c9ced8';
    ctx.fill();
    ctx.restore();
  }
  jalurJembatan(ctx, q, 0.168, -0.08, 0.025);
  garisGanda(ctx, 0.028 * s, '#141418', '#000', 0.006 * s);
  ctx.restore();
}

function kacamataHati(ctx: Ctx, q: Pose, waktu: number) {
  const s = q.s;
  const denyut = 1 + 0.04 * Math.sin(waktu * 6);
  ctx.save();
  ctx.lineJoin = 'round';
  gagang(ctx, q, 0.19, -0.07, 0.02, '#ff4f9a', '#6d0b35');
  for (const i of [0, 1]) {
    const sisi = i ? 1 : -1;
    ctx.save();
    bidangMata(ctx, q, i);
    ctx.translate(0, -0.012);
    ctx.rotate(sisi * 0.1);
    ctx.scale(denyut, denyut);
    jalurHati(ctx, 0.16);
    const g = ctx.createLinearGradient(0, -0.13, 0, 0.13);
    g.addColorStop(0, 'rgba(255,150,200,0.5)');
    g.addColorStop(1, 'rgba(255,40,120,0.55)');
    ctx.fillStyle = g;
    ctx.fill();
    garisGanda(ctx, 0.026, '#ff3d8b', '#6d0b35', 0.016);
    kilau(ctx, -0.075, -0.06, 0.028, 0.015, -0.7, 0.8);
    kilau(ctx, -0.04, -0.085, 0.01, 0.008, 0, 0.7);
    ctx.restore();
  }
  jalurJembatan(ctx, q, 0.12, -0.08, 0.02);
  ctx.lineCap = 'round';
  garisGanda(ctx, 0.022 * s, '#ff3d8b', '#6d0b35', 0.014 * s);
  ctx.restore();
}

function kacamataBulat(ctx: Ctx, q: Pose) {
  const s = q.s;
  ctx.save();
  gagang(ctx, q, 0.125, -0.03, 0.011, '#3a2a1e', 'rgba(0,0,0,0.6)');
  for (const i of [0, 1]) {
    const sisi = i ? 1 : -1;
    ctx.save();
    bidangMata(ctx, q, i);
    ctx.translate(sisi * 0.008, -0.004);
    ctx.beginPath();
    ctx.arc(0, 0, 0.118, 0, TAU);
    ctx.fillStyle = 'rgba(215,235,255,0.1)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, 0.096, Math.PI * 1.08, Math.PI * 1.38);
    ctx.lineWidth = 0.012;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 0.096, Math.PI * 1.46, Math.PI * 1.52);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 0.118, 0, TAU);
    garisGanda(ctx, 0.014, '#3a2a1e', 'rgba(0,0,0,0.55)', 0.008);
    ctx.beginPath();
    ctx.arc(0, 0, 0.118, Math.PI * 1.05, Math.PI * 1.6);
    ctx.lineWidth = 0.005;
    ctx.strokeStyle = 'rgba(255,220,170,0.6)';
    ctx.stroke();
    ctx.restore();
  }
  jalurJembatan(ctx, q, 0.11, -0.035, 0.04);
  ctx.lineCap = 'round';
  garisGanda(ctx, 0.013 * s, '#3a2a1e', 'rgba(0,0,0,0.55)', 0.008 * s);
  ctx.restore();
}

function kacamataBintang(ctx: Ctx, q: Pose, waktu: number) {
  const s = q.s;
  ctx.save();
  ctx.lineJoin = 'round';
  gagang(ctx, q, 0.15, -0.05, 0.02, '#ffcf3d', '#6b3a00');
  for (const i of [0, 1]) {
    const sisi = i ? 1 : -1;
    ctx.save();
    bidangMata(ctx, q, i);
    ctx.translate(0, -0.01);
    ctx.rotate(-sisi * 0.12);
    jalurBintang(ctx, 0.19, 0.095);
    const g = ctx.createRadialGradient(0, 0, 0.01, 0, 0, 0.17);
    g.addColorStop(0, 'rgba(255,120,220,0.35)');
    g.addColorStop(1, 'rgba(140,60,255,0.55)');
    ctx.fillStyle = g;
    ctx.fill();
    const gb = ctx.createLinearGradient(0, -0.17, 0, 0.15);
    gb.addColorStop(0, '#fff1a0');
    gb.addColorStop(0.5, '#ffc928');
    gb.addColorStop(1, '#f08c00');
    garisGanda(ctx, 0.028, gb, '#6b3a00', 0.016);
    kilau(ctx, -0.05, -0.05, 0.022, 0.012, -0.6, 0.75);
    for (let k = 0; k < 5; k++) {
      const a = -Math.PI / 2 + (k * TAU) / 5;
      const kedip = Math.pow(Math.max(0, Math.sin(waktu * 3 + k * 1.9 + i * 0.8)), 4);
      kilap(ctx, Math.cos(a) * 0.19, Math.sin(a) * 0.19, 0.05 * kedip, kedip);
    }
    ctx.restore();
  }
  jalurJembatan(ctx, q, 0.095, -0.04, 0.02);
  ctx.lineCap = 'round';
  garisGanda(ctx, 0.022 * s, '#ffcf3d', '#6b3a00', 0.014 * s);
  ctx.restore();
}

function topeng(ctx: Ctx, q: Pose) {
  const s = q.s;
  const m = q.m;
  const j = m.jembatan;
  const geser = (t: Titik, dy: number) => ({ x: t.x + m.d.x * dy * s, y: t.y + m.d.y * dy * s });
  const atas = geser(j, -0.085);
  const bawah = geser(lerp(q.p[168], q.p[6], 0.85), 0.0);
  // Setengah topeng sisi kanan (x ke luar, y ke bawah), dari tengah atas ke tengah bawah.
  const ruas: [number, number, number, number, number, number][] = [
    [-0.1, -0.125, 0.07, -0.155, 0.19, -0.105],
    [0.235, -0.088, 0.275, -0.075, 0.305, -0.088],
    [0.27, 0.0, 0.2, 0.085, 0.085, 0.095],
    [-0.01, 0.1, -0.08, 0.075, 0, 0],
  ];
  const ke = (i: number, o: number, y: number) => keMata(q, i, (i ? 1 : -1) * o, y);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(atas.x, atas.y);
  ruas.forEach((r, k) => {
    const a = ke(1, r[0], r[1]);
    const b = ke(1, r[2], r[3]);
    const c = k === ruas.length - 1 ? bawah : ke(1, r[4], r[5]);
    ctx.bezierCurveTo(a.x, a.y, b.x, b.y, c.x, c.y);
  });
  for (let k = ruas.length - 1; k >= 0; k--) {
    const r = ruas[k];
    const a = ke(0, r[2], r[3]);
    const b = ke(0, r[0], r[1]);
    const c = k === 0 ? atas : ke(0, ruas[k - 1][4], ruas[k - 1][5]);
    ctx.bezierCurveTo(a.x, a.y, b.x, b.y, c.x, c.y);
  }
  ctx.closePath();
  // Lubang mata.
  for (const i of [0, 1]) {
    const t = (o: number, y: number) => ke(i, o, y);
    const p0 = t(-0.085, 0.008);
    ctx.moveTo(p0.x, p0.y);
    const a1 = t(-0.05, -0.062);
    const a2 = t(0.06, -0.068);
    const p1 = t(0.105, -0.008);
    ctx.bezierCurveTo(a1.x, a1.y, a2.x, a2.y, p1.x, p1.y);
    const b1 = t(0.065, 0.048);
    const b2 = t(-0.05, 0.05);
    ctx.bezierCurveTo(b1.x, b1.y, b2.x, b2.y, p0.x, p0.y);
    ctx.closePath();
  }
  const g = ctx.createLinearGradient(atas.x, atas.y, bawah.x + m.d.x * 0.05 * s, bawah.y + m.d.y * 0.05 * s);
  g.addColorStop(0, '#ff4a4a');
  g.addColorStop(0.6, '#d0121f');
  g.addColorStop(1, '#8a0612');
  ctx.fillStyle = g;
  ctx.fill('evenodd');
  ctx.lineJoin = 'round';
  ctx.lineWidth = 0.014 * s;
  ctx.strokeStyle = '#3d0006';
  ctx.stroke();
  // Kilau di bagian atas.
  for (const i of [0, 1]) {
    const a = ke(i, -0.05, -0.1);
    const b = ke(i, 0.08, -0.125);
    const c = ke(i, 0.18, -0.095);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(b.x, b.y, c.x, c.y);
    ctx.lineCap = 'round';
    ctx.lineWidth = 0.012 * s;
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.stroke();
  }
  ctx.restore();
}

// ---------- kepala botak, headphone, syal bulu, wig badut, antena ----------

/** Warna kulit wajah (rgb 0..255) yang dicatat main.ts dari video; cadangan = kulit sawo matang. */
export function warnaKulit(j: JejakWajah): readonly [number, number, number] {
  return (j.data.get('warnaKulit') as [number, number, number] | undefined) ?? [214, 163, 128];
}
/**
 * Warna dasar kulit tanpa cahaya ruangan: warna dari video sudah terkena cahaya, sedangkan lapisan tempelan nanti
 * diberi cahaya lagi (nyata.ts) — dibagi dulu supaya tidak dobel gelap/kekuningan.
 */
export function warnaKulitDasar(j: JejakWajah): [number, number, number] {
  const k = warnaKulit(j);
  const c = cahayaWajah(j);
  const tengah = klem((c.k0 + c.kz) / c.acuan, 0.3, 1);
  const warna = 'filter' in CanvasRenderingContext2D.prototype ? c.warna : [1, 1, 1];
  const d = k.map((x, i) => x / (warna[i] * c.terang * tengah));
  // Terlalu terang → kecilkan ketiganya bersama (rona kulit tetap), bukan dipotong per kanal.
  const lebih = Math.max(1, ...d.map((x) => x / 250));
  return d.map((x) => x / lebih) as [number, number, number];
}
const css = (w: readonly number[], k = 1, a = 1) => `rgba(${w.map((c) => Math.round(klem(c * k, 0, 255))).join(',')},${a})`;
const campurWarna = (a: readonly number[], b: readonly number[], t: number) => a.map((x, i) => x + (b[i] - x) * t);
/** Angka acak tetap untuk indeks i (bentuk bulu/gumpal tidak berkedip antar-frame). */
const acakTetap = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

let kanvasBotak: HTMLCanvasElement | null = null;
let kanvasTepiBotak: HTMLCanvasElement | null = null;
let teksturKulit: HTMLCanvasElement | null = null;

/** Petak tekstur kulit (abu-abu sekitar 50%): pori halus + belang samar — dicampur "soft-light" supaya tidak licin
 * seperti plastik. Dibuat sekali. */
function petakKulit(): HTMLCanvasElement {
  if (teksturKulit) return teksturKulit;
  const N = 128;
  const kv = document.createElement('canvas');
  kv.width = kv.height = N;
  const g = kv.getContext('2d')!;
  const kasar = document.createElement('canvas');
  kasar.width = kasar.height = 16;
  const gk = kasar.getContext('2d')!;
  const dk = gk.createImageData(16, 16);
  for (let i = 0; i < 256; i++) {
    const v = 128 + (acakTetap(i + 2000) - 0.5) * 70;
    dk.data.set([v, v, v, 255], i * 4);
  }
  gk.putImageData(dk, 0, 0);
  g.imageSmoothingEnabled = true;
  g.drawImage(kasar, 0, 0, N, N);
  const d = g.getImageData(0, 0, N, N);
  for (let i = 0; i < N * N; i++) {
    const halus = (acakTetap(i + 5000) - 0.5) * 46 + (acakTetap(i * 7 + 11) < 0.04 ? -26 : 0);
    for (let k = 0; k < 3; k++) d.data[i * 4 + k] = klem(d.data[i * 4 + k] + halus, 0, 255);
  }
  g.putImageData(d, 0, 0);
  return (teksturKulit = kv);
}

/** Elipsoid tengkorak (koordinat kepala). */
const C_BOTAK: V3 = [0, -0.5, -0.25];
const R_BOTAK: V3 = [0.63, 0.57, 0.74];

/** Siluet elipsoid tengkorak di layar: pusat o + faktor Cholesky (L11, L21, L22) matriks bentuk A = a·aᵀ + b·bᵀ + c·cᵀ. */
function elipsTengkorak(q: Pose) {
  const a = arah(q, R_BOTAK[0], 0, 0);
  const b = arah(q, 0, R_BOTAK[1], 0);
  const c = arah(q, 0, 0, R_BOTAK[2]);
  const A11 = a.x * a.x + b.x * b.x + c.x * c.x;
  const A12 = a.x * a.y + b.x * b.y + c.x * c.y;
  const A22 = a.y * a.y + b.y * b.y + c.y * c.y;
  const L11 = Math.sqrt(A11);
  const L21 = A12 / L11;
  const L22 = Math.sqrt(Math.max(1e-6, A22 - L21 * L21));
  return { o: titik3(q, C_BOTAK[0], C_BOTAK[1], C_BOTAK[2]), L11, L21, L22, tinggi: Math.sqrt(A22) };
}

/** Oval wajah searah jarum jam layar (sama dengan ctx.arc) supaya gabungan jalur tidak saling meniadakan. */
function ovalSearah(p: Titik[], skala = 1): Titik[] {
  let cx = 0;
  let cy = 0;
  for (const i of OVAL) {
    cx += p[i].x;
    cy += p[i].y;
  }
  cx /= OVAL.length;
  cy /= OVAL.length;
  const t = OVAL.map((i) => ({ x: cx + (p[i].x - cx) * skala, y: cy + (p[i].y - cy) * skala }));
  let luas = 0;
  for (let i = 0; i < t.length; i++) {
    const u = t[i];
    const v = t[(i + 1) % t.length];
    luas += u.x * v.y - v.x * u.y;
  }
  return luas < 0 ? t.reverse() : t;
}

const jalurTitik = (g: Ctx, t: Titik[]) => {
  t.forEach((x, i) => (i ? g.lineTo(x.x, x.y) : g.moveTo(x.x, x.y)));
  g.closePath();
};

/** Alis + kelopak bawah tiap mata (selubungnya = daerah mata & alis). */
const ALIS_MATA_KA = [70, 63, 105, 66, 107, 55, 65, 52, 53, 46, 33, 7, 163, 144, 145, 153, 154, 155, 133];
const ALIS_MATA_KI = [300, 293, 334, 296, 336, 285, 295, 282, 283, 276, 263, 249, 390, 373, 374, 380, 381, 382, 362];

/**
 * Hapus rambut di sekitar kepala sebelum kulit kepala botak ditempel (butuh masker pemisah): rambut di luar siluet
 * kepala diganti latar, poni di dahi diganti kulit. Kumis & jenggot (di bawah hidung) tidak disentuh.
 */
export function hapusRambutBotak(ctx: Ctx, j: JejakWajah): boolean {
  if (j.titik.length < 468) return false;
  const q = hitungPose(j, 0);
  const p = q.p;
  const f = q.f;
  const e = elipsTengkorak(q);
  const dagu = p[152];
  const tinggiKepala = jarak(q.o, dagu);
  // Garis bawah hidung (lokal): bagian oval di bawahnya (kumis, jenggot) dilindungi.
  const bMata = keLokal(f, p[2]).b;
  const oval = ovalSearah(p);
  const bawah: Titik[] = [];
  for (let i = 0; i < oval.length; i++) {
    const u = oval[i];
    const v = oval[(i + 1) % oval.length];
    const bu = keLokal(f, u).b - bMata;
    const bv = keLokal(f, v).b - bMata;
    if (bu <= 0) bawah.push(u);
    if (bu * bv < 0) bawah.push(lerp(u, v, bu / (bu - bv)));
  }
  // Daerah mata & alis (selubung, diperbesar sedikit) searah jarum jam seperti jalur lain.
  const mataAlis = [ALIS_MATA_KA, ALIS_MATA_KI].map((idx) => {
    const t = selubung(idx.map((i) => p[i]));
    const c = { x: t.reduce((a, x) => a + x.x, 0) / t.length, y: t.reduce((a, x) => a + x.y, 0) / t.length };
    return t.map((x) => lerp(c, x, 1.2));
  });
  return hapusRambut(ctx, {
    pusat: lerp(q.o, dagu, 0.55),
    rx: 1.3 * e.L11,
    ry: 0.75 * tinggiKepala + 0.3 * q.s,
    sudut: q.sudut,
    siluet: (g) => {
      g.save();
      g.transform(e.L11, e.L21, 0, e.L22, e.o.x, e.o.y);
      g.moveTo(1, 0);
      g.arc(0, 0, 1, 0, TAU);
      g.restore();
      jalurTitik(g, oval);
    },
    kulit: (g) => jalurTitik(g, ovalSearah(p, 0.9)),
    bukanKulit: (g) => mataAlis.forEach((t) => jalurTitik(g, t)),
    lindung: (g) => {
      if (bawah.length > 2) jalurTitik(g, bawah);
      mataAlis.forEach((t) => jalurTitik(g, t));
    },
  });
}

/**
 * Kepala botak: kulit kepala (setengah elipsoid) menutup rambut di atas garis dahi sampai atas telinga.
 * Warna diambil dari kulit dahi; `pirang` = bald cap lateks pirang ala kostum komedi. Kilap mengikuti arah cahaya.
 */
function kepalaBotak(ctx: Ctx, q: Pose, j: JejakWajah, pirang: boolean) {
  const s = q.s;
  const C = C_BOTAK;
  const R = R_BOTAK;
  const { o, L11, L21, L22, tinggi } = elipsTengkorak(q);
  const pad = 0.05 * s;
  const x0 = Math.floor(o.x - L11 - pad);
  const y0 = Math.floor(o.y - tinggi - pad);
  const w = Math.ceil(2 * (L11 + pad));
  const h = Math.ceil(2 * (tinggi + pad));
  if (w < 4 || h < 4) return;
  kanvasBotak ??= document.createElement('canvas');
  const kv = kanvasBotak;
  if (kv.width < w || kv.height < h) {
    kv.width = Math.max(kv.width, w);
    kv.height = Math.max(kv.height, h);
  }
  const g = kv.getContext('2d')!;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, w, h);
  g.translate(-x0, -y0);

  // Batas kulit kepala (koordinat kepala): garis rambut di dahi → pelipis → atas telinga → belakang.
  const N = 32;
  const tepi: Titik[] = [];
  for (let i = 0; i <= N; i++) {
    const th = ((2 * i) / N - 1) * 1.8;
    const y = -0.31 - 0.3 * Math.pow(Math.abs(th) / (Math.PI / 2), 1.8);
    const k = Math.sqrt(Math.max(0, 1 - ((y - C[1]) / R[1]) ** 2));
    tepi.push(titik3(q, C[0] + R[0] * k * Math.sin(th), y, C[2] + R[2] * k * Math.cos(th)));
  }
  const kn = q.f.kanan;
  const at = q.f.atas;
  const ujungA = tepi[0];
  const ujungB = tepi[N];
  const batasKulit: Titik[] = [
    { x: ujungA.x - kn.x * s + at.x * 3 * s, y: ujungA.y - kn.y * s + at.y * 3 * s },
    { x: ujungA.x - kn.x * s, y: ujungA.y - kn.y * s },
    ...tepi,
    { x: ujungB.x + kn.x * s, y: ujungB.y + kn.y * s },
    { x: ujungB.x + kn.x * s + at.x * 3 * s, y: ujungB.y + kn.y * s + at.y * 3 * s },
  ];
  g.save();

  const kulit = warnaKulitDasar(j);
  const dasar = pirang ? campurWarna(kulit, [240, 210, 156], 0.62) : kulit;
  g.save();
  g.transform(L11, L21, 0, L22, o.x, o.y);
  g.beginPath();
  g.arc(0, 0, 1, 0, TAU);
  g.fillStyle = css(dasar);
  g.fill();
  // Tepi bulat kepala sedikit lebih gelap (lengkung tengkorak menjauhi cahaya & kamera).
  // Pusat gradasi digeser ke bawah: bagian bawah elips menyambung ke wajah (bukan tepi kepala) jadi tidak digelapkan.
  const gr = g.createRadialGradient(0, 0.3, 0, 0, 0.3, 1.3);
  gr.addColorStop(0, 'rgba(0,0,0,0)');
  gr.addColorStop(0.62, 'rgba(0,0,0,0)');
  gr.addColorStop(1, css(campurWarna(dasar, [40, 18, 8], 0.6), 1, 0.38));
  g.fillStyle = gr;
  g.fill();
  // Tekstur kulit (bald cap lateks lebih halus).
  g.globalCompositeOperation = 'soft-light';
  g.globalAlpha = pirang ? 0.25 : 0.55;
  g.fillStyle = g.createPattern(petakKulit(), 'repeat')!;
  // Pola dalam piksel kanvas (pori tetap halus); jalur elips yang sama dipakai supaya di luar kepala tidak ikut terisi.
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fill();
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  g.restore();
  // Kilap kepala licin: di titik yang menghadap separuh antara cahaya dan kamera.
  const cahaya = arahCahaya(j);
  const lx = cahaya.x * kn.x + cahaya.y * kn.y;
  const ly = cahaya.x * at.x + cahaya.y * at.y;
  const kk = 0.35 + 0.65 * cahaya.kuat;
  const alfa = pirang ? 0.24 : 0.17 + 0.18 * cahaya.kuat;
  const kc = titik3(q, 0.3 * lx * kk, -0.1 + 0.12 * ly * kk, 0.33);
  const kilapBesar = g.createRadialGradient(kc.x, kc.y, 0, kc.x, kc.y, 0.26 * s);
  kilapBesar.addColorStop(0, `rgba(255,255,255,${alfa})`);
  kilapBesar.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = kilapBesar;
  g.fillRect(kc.x - 0.3 * s, kc.y - 0.3 * s, 0.6 * s, 0.6 * s);
  const kt = titik3(q, 0.36 * lx * kk, -0.07 + 0.14 * ly * kk, 0.35);
  const kilapKecil = g.createRadialGradient(kt.x, kt.y, 0, kt.x, kt.y, 0.06 * s);
  kilapKecil.addColorStop(0, `rgba(255,255,255,${Math.min(0.75, alfa * 1.8)})`);
  kilapKecil.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = kilapKecil;
  g.fillRect(kt.x - 0.07 * s, kt.y - 0.07 * s, 0.14 * s, 0.14 * s);
  if (pirang) {
    // Garis tepi bald cap di dahi.
    g.beginPath();
    for (let i = 8; i <= N - 8; i++) {
      if (i === 8) g.moveTo(tepi[i].x, tepi[i].y);
      else g.lineTo(tepi[i].x, tepi[i].y);
    }
    g.lineWidth = 0.012 * s;
    g.strokeStyle = 'rgba(255,248,230,0.35)';
    g.stroke();
  }
  g.restore();
  // Batas dengan dahi dilembutkan (kulit kepala menyatu dengan kulit dahi asli; bald cap lateks lebih tegas).
  kanvasTepiBotak ??= document.createElement('canvas');
  const kt2 = kanvasTepiBotak;
  if (kt2.width < kv.width || kt2.height < kv.height) {
    kt2.width = kv.width;
    kt2.height = kv.height;
  }
  const m = kt2.getContext('2d')!;
  m.setTransform(1, 0, 0, 1, 0, 0);
  m.clearRect(0, 0, w, h);
  m.translate(-x0 - JAUH, -y0);
  m.shadowColor = '#000';
  m.shadowBlur = (pirang ? 0.012 : 0.045) * s;
  m.shadowOffsetX = JAUH;
  m.beginPath();
  jalurTitik(m, batasKulit);
  m.fill();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(kt2, 0, 0, w, h, 0, 0, w, h);
  g.globalCompositeOperation = 'source-over';

  ctx.save();
  if ('filter' in ctx) ctx.filter = `blur(${Math.max(0.5, 0.003 * s).toFixed(1)}px)`;
  ctx.drawImage(kv, 0, 0, w, h, x0, y0, w, h);
  ctx.restore();
}

/** Selubung cembung (monotone chain) — sisi tabung cangkir headphone. */
function selubung(t: Titik[]): Titik[] {
  const p = [...t].sort((a, b) => a.x - b.x || a.y - b.y);
  const silang = (o: Titik, a: Titik, b: Titik) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const bawah: Titik[] = [];
  for (const x of p) {
    while (bawah.length >= 2 && silang(bawah[bawah.length - 2], bawah[bawah.length - 1], x) <= 0) bawah.pop();
    bawah.push(x);
  }
  const atas: Titik[] = [];
  for (let i = p.length - 1; i >= 0; i--) {
    while (atas.length >= 2 && silang(atas[atas.length - 2], atas[atas.length - 1], p[i]) <= 0) atas.pop();
    atas.push(p[i]);
  }
  return bawah.slice(0, -1).concat(atas.slice(0, -1));
}

/** Headphone besar hitam: dua cangkir (tabung) menutup telinga, bando berbantalan, penyangga logam di ujungnya. */
function headphone(ctx: Ctx, q: Pose) {
  const s = q.s;
  const f = q.f;
  let tepiKiri = q.p[234];
  let tepiKanan = q.p[454];
  if (keLokal(f, tepiKiri).a > keLokal(f, tepiKanan).a) [tepiKiri, tepiKanan] = [tepiKanan, tepiKiri];
  const Y = arah(q, 0, 1, 0);
  const Z = arah(q, 0, 0, 1);
  const R = 0.2;
  const TEBAL = 0.13;
  const geser = (t: Titik, v: Titik, k: number): Titik => ({ x: t.x + v.x * k, y: t.y + v.y * k });
  const cangkir = (sisi: number) => {
    const X = arah(q, sisi, 0, 0);
    // Lubang telinga sedikit di belakang & di bawah tepi wajah.
    const c = geser(geser(geser(sisi < 0 ? tepiKiri : tepiKanan, X, 0.025), Z, -0.09), Y, -0.04);
    return { sisi, X, c, atas: geser(geser(c, X, TEBAL * 0.5), Y, R * 0.92) };
  };
  const dua = [cangkir(-1), cangkir(1)];

  // Bando: setengah elips di bidang telinga, ujungnya ditarik tepat ke puncak cangkir.
  const ujung = (sisi: number) => titik3(q, sisi * 0.62, -0.62, -0.08);
  const dKiri = { x: dua[0].atas.x - ujung(-1).x, y: dua[0].atas.y - ujung(-1).y };
  const dKanan = { x: dua[1].atas.x - ujung(1).x, y: dua[1].atas.y - ujung(1).y };
  const bando: Titik[] = [];
  const luarBando: Titik[] = [];
  for (let i = 0; i <= 28; i++) {
    const ph = Math.PI - (i / 28) * Math.PI;
    const wa = (1 - Math.cos(ph)) / 2;
    const wb = (1 + Math.cos(ph)) / 2;
    for (const [daftar, besar] of [
      [bando, 0],
      [luarBando, 0.035],
    ] as const) {
      const t = titik3(q, (0.62 + besar) * Math.cos(ph), -0.62 + (0.71 + besar) * Math.sin(ph), -0.08);
      daftar.push({ x: t.x + dKiri.x * wa + dKanan.x * wb, y: t.y + dKiri.y * wa + dKanan.y * wb });
    }
  }
  const garis = (t: Titik[], dari: number, ke: number) => {
    ctx.beginPath();
    for (let i = dari; i <= ke; i++) (i === dari ? ctx.moveTo : ctx.lineTo).call(ctx, t[i].x, t[i].y);
  };
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const N = bando.length - 1;
  // Penyangga logam (slider) di kedua ujung, sedikit keluar dari bawah bando.
  for (const [dari, ke] of [
    [0, 5],
    [N - 5, N],
  ]) {
    garis(bando, dari, ke);
    ctx.lineWidth = 0.034 * s;
    ctx.strokeStyle = '#4a4c52';
    ctx.stroke();
    ctx.lineWidth = 0.02 * s;
    ctx.strokeStyle = '#a9acb3';
    ctx.stroke();
    ctx.lineWidth = 0.006 * s;
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.stroke();
  }
  // Bando hitam: badan, bantalan kulit di bawah, kilap di punggung atas.
  garis(bando, 4, N - 4);
  ctx.lineWidth = 0.085 * s;
  ctx.strokeStyle = '#08080a';
  ctx.stroke();
  ctx.lineWidth = 0.06 * s;
  ctx.strokeStyle = '#1d1d22';
  ctx.stroke();
  garis(luarBando, 5, N - 5);
  ctx.lineWidth = 0.022 * s;
  ctx.strokeStyle = '#2e2e35';
  ctx.stroke();
  ctx.lineWidth = 0.007 * s;
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.stroke();
  ctx.restore();

  // Cangkir: yang jauh dari kamera lebih dulu. Cangkir di sisi yang menjauh tertutup kepala — hanya bagian yang
  // mencuat di luar wajah yang digambar.
  const jauh = (sisi: number) => dalam3(q, sisi * 0.6, -0.8, -0.08);
  dua.sort((u, v) => jauh(u.sisi) - jauh(v.sisi));
  for (const { sisi, X, c } of dua) {
    ctx.save();
    if (-sisi * q.sy < -0.05) {
      ctx.beginPath();
      ctx.rect(c.x - 2 * s, c.y - 2 * s, 4 * s, 4 * s);
      OVAL.forEach((i, n) => (n ? ctx.lineTo(q.p[i].x, q.p[i].y) : ctx.moveTo(q.p[i].x, q.p[i].y)));
      ctx.closePath();
      ctx.clip('evenodd');
    }
    const elips = (pusat: Titik, r: number) => {
      const t: Titik[] = [];
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * TAU;
        t.push({ x: pusat.x + (Y.x * Math.cos(a) + Z.x * Math.sin(a)) * r, y: pusat.y + (Y.y * Math.cos(a) + Z.y * Math.sin(a)) * r });
      }
      return t;
    };
    // Bantalan kulit (lebih tebal & lembut) menempel di kepala.
    const bantal = geser(c, X, -0.035);
    const sisiBantal = selubung([...elips(bantal, R * 1.02), ...elips(c, R * 1.04)]);
    ctx.beginPath();
    jalurTitik(ctx, sisiBantal);
    ctx.fillStyle = '#141417';
    ctx.fill();
    ctx.beginPath();
    jalurTitik(ctx, elips(bantal, R * 0.98));
    ctx.lineWidth = 0.006 * s;
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.stroke();
    // Tempurung plastik.
    const luar = geser(c, X, TEBAL);
    const sisiTabung = selubung([...elips(c, R), ...elips(luar, R * 0.94)]);
    ctx.beginPath();
    jalurTitik(ctx, sisiTabung);
    const gr = ctx.createLinearGradient(c.x, c.y, luar.x + 0.001, luar.y);
    gr.addColorStop(0, '#303038');
    gr.addColorStop(0.45, '#18181d');
    gr.addColorStop(1, '#070709');
    ctx.fillStyle = gr;
    ctx.fill();
    // Tutup luar terlihat saat sisi itu menghadap kamera.
    const hadap = -sisi * q.sy;
    if (hadap > 0.03) {
      ctx.beginPath();
      jalurTitik(ctx, elips(luar, R * 0.94));
      const kc = geser(geser(luar, Y, R * 0.35), Z, R * 0.15);
      const gl = ctx.createRadialGradient(kc.x, kc.y, 0, luar.x, luar.y, R * s);
      gl.addColorStop(0, '#3a3a44');
      gl.addColorStop(0.55, '#18181d');
      gl.addColorStop(1, '#050506');
      ctx.fillStyle = gl;
      ctx.fill();
      ctx.lineWidth = 0.012 * s;
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.stroke();
      // Cincin logam kecil di tengah tutup.
      ctx.beginPath();
      jalurTitik(ctx, elips(luar, R * 0.42));
      ctx.lineWidth = 0.012 * s;
      ctx.strokeStyle = 'rgba(160,163,170,0.55)';
      ctx.stroke();
      ctx.lineWidth = 0.004 * s;
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.stroke();
    }
    // Kilau memanjang di punggung tempurung.
    const k1 = geser(geser(c, Y, R * 0.8), X, TEBAL * 0.15);
    const k2 = geser(geser(c, Y, R * 0.8), X, TEBAL * 0.85);
    ctx.beginPath();
    ctx.moveTo(k1.x, k1.y);
    ctx.lineTo(k2.x, k2.y);
    ctx.lineCap = 'round';
    ctx.lineWidth = 0.016 * s;
    ctx.strokeStyle = 'rgba(255,255,255,0.26)';
    ctx.stroke();
    ctx.restore();
  }
}

const TEMBOLOK_SPRITE = new Map<string, HTMLCanvasElement>();

/** Gumpal bulu marabu (boa): ratusan serat halus melengkung dari inti yang padat. Dibuat sekali per warna & varian. */
function spriteBulu(warna: readonly number[], varian: number) {
  const kunci = `bulu|${warna.join()}|${varian}`;
  let kv = TEMBOLOK_SPRITE.get(kunci);
  if (kv) return kv;
  kv = document.createElement('canvas');
  kv.width = kv.height = 128;
  const g = kv.getContext('2d')!;
  const inti = g.createRadialGradient(60, 58, 0, 64, 64, 44);
  inti.addColorStop(0, css(warna, 1.02, 0.95));
  inti.addColorStop(0.55, css(warna, 0.9, 0.6));
  inti.addColorStop(1, css(warna, 0.8, 0));
  g.fillStyle = inti;
  g.fillRect(0, 0, 128, 128);
  g.lineCap = 'round';
  for (let i = 0; i < 190; i++) {
    const id = varian * 1000 + i;
    const a = acakTetap(id) * TAU;
    const r0 = acakTetap(id + 1) * 16;
    const pj = 24 + acakTetap(id + 2) * 36;
    const lengkung = (acakTetap(id + 3) - 0.5) * 0.9;
    const x0 = 64 + Math.cos(a) * r0;
    const y0 = 64 + Math.sin(a) * r0;
    const x1 = 64 + Math.cos(a) * (r0 + pj);
    const y1 = 64 + Math.sin(a) * (r0 + pj);
    const cx = (x0 + x1) / 2 - Math.sin(a) * pj * lengkung * 0.5;
    const cy = (y0 + y1) / 2 + Math.cos(a) * pj * lengkung * 0.5;
    // Serat yang menghadap atas-kiri sedikit lebih terang (cahaya bawaan lembut).
    const terang = 0.78 + acakTetap(id + 4) * 0.36 + 0.1 * Math.cos(a + 2.3);
    g.strokeStyle = css(campurWarna(warna, [255, 255, 255], acakTetap(id + 7) * 0.25), terang, 0.3 + 0.45 * acakTetap(id + 5));
    g.lineWidth = 0.6 + acakTetap(id + 6) * 0.9;
    g.beginPath();
    g.moveTo(x0, y0);
    g.quadraticCurveTo(cx, cy, x1, y1);
    g.stroke();
  }
  TEMBOLOK_SPRITE.set(kunci, kv);
  return kv;
}

/** Gumpal rambut keriting (wig): banyak ikal kecil dengan sisi bawah lebih gelap. */
function spriteKeriting(warna: readonly number[], varian: number) {
  const kunci = `ikal|${warna.join()}|${varian}`;
  let kv = TEMBOLOK_SPRITE.get(kunci);
  if (kv) return kv;
  kv = document.createElement('canvas');
  kv.width = kv.height = 96;
  const g = kv.getContext('2d')!;
  const dasar = g.createRadialGradient(40, 38, 4, 48, 48, 40);
  dasar.addColorStop(0, css(warna, 1));
  dasar.addColorStop(0.7, css(warna, 0.72));
  dasar.addColorStop(1, css(warna, 0.55, 0));
  g.fillStyle = dasar;
  g.beginPath();
  g.arc(48, 48, 40, 0, TAU);
  g.fill();
  g.lineCap = 'round';
  for (let i = 0; i < 90; i++) {
    const id = varian * 500 + i;
    const a = acakTetap(id) * TAU;
    const r = Math.sqrt(acakTetap(id + 1)) * 36;
    const x = 48 + Math.cos(a) * r;
    const y = 48 + Math.sin(a) * r;
    const ri = 2.5 + acakTetap(id + 2) * 3.5;
    const mulai = acakTetap(id + 3) * TAU;
    // Ikal di sisi atas-kiri terkena cahaya, sisi bawah-kanan gelap.
    const terang = 0.75 + 0.45 * ((48 - y) / 48 * 0.6 + (48 - x) / 48 * 0.4) + acakTetap(id + 4) * 0.2;
    g.beginPath();
    g.arc(x, y, ri, mulai, mulai + 4.2);
    g.lineWidth = 1.6;
    g.strokeStyle = css(warna, terang * 0.6, 0.8);
    g.stroke();
    g.beginPath();
    g.arc(x - 0.6, y - 0.6, ri, mulai + 0.4, mulai + 2.6);
    g.lineWidth = 1.1;
    g.strokeStyle = css(campurWarna(warna, [255, 255, 255], 0.35), terang, 0.75);
    g.stroke();
  }
  TEMBOLOK_SPRITE.set(kunci, kv);
  return kv;
}

const BULU_SYAL: (readonly number[])[] = [
  [255, 86, 168],
  [255, 128, 192],
  [244, 62, 150],
  [255, 160, 210],
];

/** Syal bulu (boa) pink tebal melingkar di leher, dua ujung menjuntai dan bergoyang. */
function syal(ctx: Ctx, q: Pose, waktu: number) {
  const s = q.s;
  const f = q.f;
  const dagu = q.p[152];
  // Leher tidak ikut miring sebanyak kepala: arah mendatar = campuran arah wajah & mendatar layar.
  let kx = f.kanan.x * 0.4 + 0.6;
  let ky = f.kanan.y * 0.4;
  const kl = Math.hypot(kx, ky) || 1;
  kx /= kl;
  ky /= kl;
  const bx = -ky;
  const by = kx;
  const leher = { x: dagu.x + bx * 0.19 * s, y: dagu.y + by * 0.19 * s };
  const di = (a: number, b: number): Titik => ({ x: leher.x + kx * a * s + bx * b * s, y: leher.y + ky * a * s + by * b * s });
  interface Gumpal {
    t: Titik;
    r: number;
    id: number;
    gelap: number;
  }
  const belakang: Gumpal[] = [];
  const depan: Gumpal[] = [];
  const ujung: Gumpal[] = [];
  // Lingkar belakang: hanya mengintip di kiri-kanan leher (bagian tengah tertutup leher).
  for (let i = 0; i <= 8; i++) {
    const u = (i / 8) * 2 - 1;
    if (Math.abs(u) < 0.45) continue;
    belakang.push({ t: di(0.5 * u, -0.07 + 0.03 * u * u), r: 0.12 * s, id: 300 + i, gelap: 0.62 });
  }
  // Lingkar depan: melengkung turun di bawah dagu.
  const lengkung = (u: number) => 0.13 * (1 - u * u) + 0.02;
  for (let i = 0; i <= 26; i++) {
    const u = (i / 26) * 2 - 1;
    depan.push({ t: di(0.58 * u, lengkung(u)), r: (0.135 + 0.02 * acakTetap(i + 40)) * s, id: i, gelap: 1 });
  }
  // Dua ujung tersampir dari bahu, jatuh di dada sambil meruncing; berayun pelan & tertinggal saat kepala bergerak.
  for (const [pangkalU, panjang, n0] of [
    [0.7, 0.6, 100],
    [-0.74, 0.38, 200],
  ] as const) {
    const sisi = Math.sign(pangkalU);
    const ayun = Math.sin(waktu * 1.7 + n0) * 0.035 + q.g * 0.25;
    const N = Math.round(panjang / 0.045);
    for (let i = 1; i <= N; i++) {
      const v = i / N;
      const a = 0.58 * pangkalU + sisi * (0.05 * Math.sin(v * 2.8) - 0.04 * v) + ayun * v * v;
      ujung.push({ t: di(a, lengkung(pangkalU) + panjang * v), r: (0.125 - 0.06 * v) * s, id: n0 + i, gelap: 1 });
    }
  }
  const gambar = (daftar: Gumpal[]) => {
    // Lintasan bayangan dulu (sisi bawah gelap = tebal), lalu bulu terang di atasnya.
    for (const lapis of [0, 1]) {
      for (const g of daftar) {
        for (let k = 0; k < 2; k++) {
          const id = g.id * 2 + k;
          const kibar = Math.sin(waktu * 2.6 + id) * 0.004 * s;
          const ox = (acakTetap(id) - 0.5) * (g.id >= 100 && g.id < 300 ? 0.07 : 0.05) * s;
          const oy = (acakTetap(id + 500) - 0.5) * 0.06 * s + kibar + (lapis ? 0 : 0.03 * s);
          const r = g.r * (0.9 + 0.25 * acakTetap(id + 900)) * (lapis ? 1 : 1.05);
          const w = BULU_SYAL[id % BULU_SYAL.length];
          const nada = lapis ? [1, 1, 1] : [0.72, 0.5, 0.62];
          const kv = spriteBulu(w.map((c, n) => Math.round(c * nada[n] * g.gelap)), id % 3);
          ctx.save();
          ctx.globalAlpha = lapis ? 1 : 0.9;
          ctx.translate(g.t.x + kx * ox + bx * oy, g.t.y + ky * ox + by * oy);
          ctx.rotate(acakTetap(id + 77) * TAU);
          ctx.drawImage(kv, -r, -r, r * 2, r * 2);
          ctx.restore();
        }
      }
    }
  };
  ctx.save();
  gambar(belakang);
  gambar(ujung.filter((g) => g.id >= 200));
  gambar(depan);
  gambar(ujung.filter((g) => g.id < 200));
  ctx.restore();
}

const WARNA_WIG: (readonly number[])[] = [
  [255, 59, 48],
  [255, 149, 0],
  [255, 214, 10],
  [52, 199, 89],
  [10, 132, 255],
  [191, 90, 242],
];
interface Gumpal3 {
  x: number;
  y: number;
  z: number;
  r: number;
  w: number;
  v: number;
}
let GUMPAL_WIG: Gumpal3[] | null = null;

function gumpalWig(): Gumpal3[] {
  if (GUMPAL_WIG) return GUMPAL_WIG;
  const g: Gumpal3[] = [];
  // Dua gumpalan besar di samping kepala: urutan warna pelangi dari atas ke bawah.
  for (const sisi of [-1, 1]) {
    for (let i = 0; i < 26; i++) {
      const id = i + (sisi > 0 ? 40 : 0);
      const tinggi = acakTetap(id + 7);
      g.push({
        x: sisi * (0.58 + 0.2 * acakTetap(id)),
        y: -0.12 - 0.6 * tinggi,
        z: -0.34 + 0.5 * acakTetap(id + 13),
        r: 0.12 + 0.06 * acakTetap(id + 19),
        w: Math.min(WARNA_WIG.length - 1, Math.floor(tinggi * WARNA_WIG.length)),
        v: id % 5,
      });
    }
  }
  // Jambul kecil di puncak.
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    g.push({ x: Math.cos(a) * 0.15, y: 0.03 + 0.05 * acakTetap(i + 90), z: 0.04 + Math.sin(a) * 0.15, r: 0.085, w: (i + 2) % WARNA_WIG.length, v: i % 5 });
  }
  return (GUMPAL_WIG = g);
}

/** Wig badut keriting warna-warni: dua gumpalan besar di samping kepala + jambul kecil di atas. */
function wigBadut(ctx: Ctx, q: Pose) {
  const urut = gumpalWig()
    .map((g) => ({ g, d: dalam3(q, g.x, g.y, g.z) }))
    .sort((a, b) => a.d - b.d);
  for (const { g, d } of urut) {
    const t = titik3(q, g.x, g.y, g.z);
    const r = g.r * q.s;
    // Gumpal di belakang (jauh dari kamera) lebih gelap: terhalang gumpal lain.
    const gelap = Math.round(klem(1 + d * 0.9, 0.55, 1) * 4) / 4;
    ctx.drawImage(spriteKeriting(WARNA_WIG[g.w].map((c) => Math.round(c * gelap)), g.v), t.x - r, t.y - r, r * 2, r * 2);
  }
}

/** Antena alien: batang lentur dengan bola menyala di ujung. */
function antena(ctx: Ctx, sisi: number, waktu: number) {
  ctx.beginPath();
  ctx.moveTo(0, 0.02);
  ctx.quadraticCurveTo(-sisi * 0.07, -0.22, sisi * 0.02, -0.42);
  ctx.lineCap = 'round';
  garisGanda(ctx, 0.022, '#5fdc5f', '#1d6b1d', 0.014);
  const denyut = 1 + 0.12 * Math.sin(waktu * 5 + sisi);
  const r = 0.06 * denyut;
  const halo = ctx.createRadialGradient(sisi * 0.02, -0.44, 0, sisi * 0.02, -0.44, r * 2.6);
  halo.addColorStop(0, 'rgba(170,255,120,0.55)');
  halo.addColorStop(1, 'rgba(170,255,120,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(sisi * 0.02, -0.44, r * 2.6, 0, TAU);
  ctx.fill();
  const bola = ctx.createRadialGradient(sisi * 0.02 - r * 0.35, -0.44 - r * 0.35, r * 0.1, sisi * 0.02, -0.44, r);
  bola.addColorStop(0, '#f4ffd6');
  bola.addColorStop(0.4, '#9dff5c');
  bola.addColorStop(1, '#2f9e1f');
  ctx.fillStyle = bola;
  ctx.beginPath();
  ctx.arc(sisi * 0.02, -0.44, r, 0, TAU);
  ctx.fill();
}

/** Arah hadap wajah di layar (proyeksi sumbu depan kepala), satuan ukuran wajah: panjang ≈ sinus sudut toleh/tunduk. */
export function arahDepan(j: JejakWajah): Titik {
  const q = hitungPose(j, 0);
  const d = arah(q, 0, 0, 1);
  return { x: d.x / q.s, y: d.y / q.s };
}

// ---------- utama ----------

/**
 * Bagian lapisan: "tempel" = menempel di kulit (diberi cahaya, tanpa bayangan jatuh), "benda" = benda yang dipakai
 * (diberi cahaya + bayangan jatuh), "pijar" = memancarkan cahaya sendiri (digambar apa adanya).
 */
export type BagianAksesoris = 'tempel' | 'benda' | 'pijar';
const TEMPEL = new Set(['botak', 'botakpirang', 'pipibintang', 'kumis']);
export const bagianAksesoris = (id: string): BagianAksesoris => (TEMPEL.has(id) ? 'tempel' : id === 'halo' ? 'pijar' : 'benda');

/** Perbarui pegas goyang benda gantung — sekali per wajah per frame, sebelum gambarAksesoris. */
export function perbaruiAksesoris(j: JejakWajah, dt: number) {
  perbaruiPegas(statusUntuk(j), j.bingkai, dt);
}

/** Gambar aksesoris terpilih (hanya `bagian` itu) untuk SATU wajah. */
export function gambarAksesoris(ctx: CanvasRenderingContext2D, j: JejakWajah, aktif: readonly string[], waktu: number, bagian: BagianAksesoris): void {
  if (!aktif.length || j.titik.length < 468) return;
  const st = statusUntuk(j);
  const q = hitungPose(j, st.g);
  const ada = (id: string) => aktif.includes(id) && bagianAksesoris(id) === bagian;
  ctx.save();

  // Kulit kepala botak paling bawah: gagang kacamata, telinga hewan, dan topi menempel di atasnya.
  if (ada('botak') || ada('botakpirang')) kepalaBotak(ctx, q, j, ada('botakpirang'));

  // Lapisan kulit.
  if (ada('pipibintang')) pipiBintang(ctx, q, waktu);
  if (ada('kumis')) kumis(ctx, q);
  if (ada('kucing')) {
    kumisKucing(ctx, q);
    hidungKucing(ctx, q);
  }
  if (ada('anjing')) wajahAnjing(ctx, q, j.ekspresi.jawOpen ?? 0, waktu);
  if (ada('hidungbadut')) hidungBadut(ctx, q);

  // Mata.
  if (ada('topeng')) topeng(ctx, q);
  if (ada('kacamatahitam')) kacamataHitam(ctx, q);
  if (ada('kacamatahati')) kacamataHati(ctx, q, waktu);
  if (ada('kacamatabulat')) kacamataBulat(ctx, q);
  if (ada('kacamatabintang')) kacamataBintang(ctx, q, waktu);

  // Kepala.
  const g = q.g;
  if (ada('kucing')) pasangan(ctx, q, 0.26, -0.13, -0.02, 0.36, 0.3, () => g * 0.15, telingaKucing);
  if (ada('kelinci'))
    pasangan(ctx, q, 0.13, -0.03, -0.05, 0.14, 0.15, (sisi) => g * 0.45 + Math.sin(waktu * 1.8 + sisi) * 0.035, (c, sisi) =>
      telingaKelinci(c, sisi, sisi > 0 ? 0.75 + g * 0.5 + Math.sin(waktu * 2.4) * 0.06 : 0),
    );
  if (ada('beruang')) pasangan(ctx, q, 0.31, -0.15, -0.03, 0.42, 0.25, () => 0, telingaBeruang);
  if (ada('anjing'))
    pasangan(ctx, q, 0.31, -0.06, -0.06, 0, 0.45, (sisi) => -sisi * 0.42 - q.sudut * 0.6 - g * 0.7 + Math.sin(waktu * 2 + sisi) * 0.03, telingaAnjing);
  if (ada('tanduk')) pasangan(ctx, q, 0.2, -0.13, 0.14, 0.2, 0.2, () => 0, tandukIblis);
  if (ada('rambutbadut')) wigBadut(ctx, q);
  if (ada('antena'))
    pasangan(ctx, q, 0.15, -0.03, 0.12, 0.3, 0.15, (sisi) => g * 0.5 + Math.sin(waktu * 2.2 + sisi) * 0.07, (c, sisi) => antena(c, sisi, waktu));
  if (ada('bandobunga')) bandoBunga(ctx, q);
  if (ada('peci')) peci(ctx, q);
  if (ada('topiwisuda')) topiWisuda(ctx, q, waktu);
  if (ada('mahkota')) mahkota(ctx, q, waktu);
  if (ada('topipesta')) topiPesta(ctx, q);
  if (ada('halo')) halo(ctx, q, waktu);
  if (ada('headphone')) headphone(ctx, q);

  // Leher.
  if (ada('syal')) syal(ctx, q, waktu);
  ctx.restore();
}
