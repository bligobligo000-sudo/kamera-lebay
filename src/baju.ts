// Pilihan baju & rambut, plus kostum yang digambar mengikuti pose badan.
import type { NormalizedLandmark } from '@mediapipe/tasks-vision';
import { FONT_JUDUL } from './efek';
import type { Titik } from './wajah';

export type RGB = [number, number, number];

export const hex = (h: string): RGB => {
  const n = parseInt(h.replace('#', ''), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

export interface PilihanWarna {
  id: string;
  nama: string;
  hex: string;
}

export const WARNA_BAJU: PilihanWarna[] = [
  { id: 'merah', nama: 'Merah', hex: '#e2262f' },
  { id: 'oranye', nama: 'Oranye', hex: '#ff7a1a' },
  { id: 'kuning', nama: 'Kuning', hex: '#ffd21f' },
  { id: 'hijau', nama: 'Hijau', hex: '#1fae4b' },
  { id: 'tosca', nama: 'Tosca', hex: '#14b8a6' },
  { id: 'biru', nama: 'Biru', hex: '#1f5fe0' },
  { id: 'ungu', nama: 'Ungu', hex: '#7c3aed' },
  { id: 'pink', nama: 'Pink', hex: '#ff4fa3' },
  { id: 'putih', nama: 'Putih', hex: '#f4f4f4' },
  { id: 'hitam', nama: 'Hitam', hex: '#1b1b1f' },
];

/** Nomor motif harus sama dengan nomor di shader (renderer.ts). */
export const MOTIF = [
  { id: 'loreng', nama: 'Loreng', emoji: '🪖', no: 0 },
  { id: 'kawung', nama: 'Batik Kawung', emoji: '🟤', no: 1 },
  { id: 'parang', nama: 'Batik Parang', emoji: '〰️', no: 2 },
  { id: 'merahputih', nama: 'Jersey Merah Putih', emoji: '🇮🇩', no: 3 },
  { id: 'biruputih', nama: 'Jersey Biru Putih', emoji: '🔵', no: 4 },
  { id: 'kotak', nama: 'Kotak-kotak', emoji: '🟥', no: 5 },
  { id: 'polkadot', nama: 'Polkadot', emoji: '⚪', no: 6 },
  { id: 'tutul', nama: 'Macan Tutul', emoji: '🐆', no: 7 },
  { id: 'zebra', nama: 'Zebra', emoji: '🦓', no: 8 },
  { id: 'galaksi', nama: 'Galaksi', emoji: '🌌', no: 9 },
  { id: 'pelangi', nama: 'Pelangi', emoji: '🌈', no: 10 },
  { id: 'emas', nama: 'Emas', emoji: '🥇', no: 11 },
  { id: 'bunga', nama: 'Bunga Pantai', emoji: '🌺', no: 12 },
] as const;

export const WARNA_RAMBUT: (PilihanWarna & { pelangi?: boolean })[] = [
  { id: 'pink', nama: 'Pink', hex: '#ff5fb0' },
  { id: 'biru', nama: 'Biru', hex: '#2e7bff' },
  { id: 'hijau', nama: 'Hijau Neon', hex: '#39ff7a' },
  { id: 'ungu', nama: 'Ungu', hex: '#9b4dff' },
  { id: 'pirang', nama: 'Pirang', hex: '#f2cf72' },
  { id: 'merah', nama: 'Merah', hex: '#e8322b' },
  { id: 'perak', nama: 'Perak', hex: '#d9dde3' },
  { id: 'pelangi', nama: 'Pelangi', hex: '#ff00ff', pelangi: true },
];

// ---------- Kostum ----------

export interface Kostum {
  id: string;
  nama: string;
  emoji: string;
  /** Lapisan yang hanya tampil di area baju (tangan di depan badan tetap terlihat). */
  dalam?: (ctx: CanvasRenderingContext2D, waktu: number) => void;
  /** Lapisan yang selalu di atas (dasi kupu-kupu, kalung, medali). */
  luar?: (ctx: CanvasRenderingContext2D, waktu: number) => void;
}

/*
 * Semua kostum digambar dalam koordinat badan:
 *   u: −0.5 = bahu kiri layar, +0.5 = bahu kanan layar
 *   v:  0   = garis bahu,      1   = pinggul
 * Lapisan "dalam" sengaja digambar lebih lebar dari badan — nanti dipotong sesuai bentuk baju asli.
 */

function poligon(ctx: CanvasRenderingContext2D, titik: number[], isi: string | CanvasGradient) {
  ctx.beginPath();
  for (let i = 0; i < titik.length; i += 2) ctx.lineTo(titik[i], titik[i + 1]);
  ctx.closePath();
  ctx.fillStyle = isi;
  ctx.fill();
}

function bunga(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, warna: string, putar: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(putar);
  ctx.fillStyle = warna;
  for (let i = 0; i < 5; i++) {
    ctx.rotate((Math.PI * 2) / 5);
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.55, r * 0.38, r * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
  ctx.fillStyle = '#ffe14d';
  ctx.fill();
  ctx.restore();
}

export const KOSTUM: Kostum[] = [
  {
    id: 'jas',
    nama: 'Jas & Dasi Kupu',
    emoji: '🤵',
    dalam(ctx) {
      const g = ctx.createLinearGradient(-0.6, 0, 0.6, 0);
      g.addColorStop(0, '#15161b');
      g.addColorStop(0.5, '#2a2c34');
      g.addColorStop(1, '#15161b');
      poligon(ctx, [-1.2, -0.4, 1.2, -0.4, 1.2, 1.5, -1.2, 1.5], g);
      poligon(ctx, [-0.14, -0.4, 0.14, -0.4, 0.15, 0.05, 0, 0.62, -0.15, 0.05], '#f5f5f2');
      for (const s of [-1, 1]) {
        const kerah = ctx.createLinearGradient(s * 0.05, 0, s * 0.25, 0.3);
        kerah.addColorStop(0, '#0b0b0e');
        kerah.addColorStop(1, '#3b3d46');
        poligon(ctx, [s * 0.15, 0.02, s * 0.27, 0.0, s * 0.2, 0.18, s * 0.26, 0.24, s * 0.02, 0.64, s * 0.0, 0.62], kerah);
      }
      ctx.fillStyle = '#111';
      for (const v of [0.16, 0.28, 0.4]) {
        ctx.beginPath();
        ctx.arc(0, v, 0.014, 0, Math.PI * 2);
        ctx.fill();
      }
      poligon(ctx, [-0.36, 0.3, -0.24, 0.3, -0.26, 0.24, -0.31, 0.22], '#ffffff');
      ctx.fillStyle = '#d4af37';
      for (const v of [0.7, 0.82]) {
        ctx.beginPath();
        ctx.arc(-0.035, v, 0.018, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    luar(ctx) {
      poligon(ctx, [-0.13, -0.06, -0.02, -0.01, -0.13, 0.05], '#c0122a');
      poligon(ctx, [0.13, -0.06, 0.02, -0.01, 0.13, 0.05], '#c0122a');
      ctx.beginPath();
      ctx.ellipse(0, -0.005, 0.03, 0.035, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#8f0a1d';
      ctx.fill();
    },
  },
  {
    id: 'pahlawan',
    nama: 'Superhero',
    emoji: '🦸',
    dalam(ctx, waktu) {
      const g = ctx.createLinearGradient(0, -0.2, 0, 1.2);
      g.addColorStop(0, '#2f6bff');
      g.addColorStop(1, '#1236a8');
      poligon(ctx, [-1.2, -0.4, 1.2, -0.4, 1.2, 1.5, -1.2, 1.5], g);
      poligon(ctx, [-1.2, 0.88, 1.2, 0.88, 1.2, 0.98, -1.2, 0.98], '#ffcc1f');
      poligon(ctx, [-1.2, 0.98, 1.2, 0.98, 1.2, 1.5, -1.2, 1.5], '#d81e2c');
      // Lambang dada: perisai kuning dengan petir merah (desain sendiri).
      const kilau = 0.85 + 0.15 * Math.sin(waktu * 3);
      ctx.save();
      ctx.translate(0, 0.21);
      ctx.scale(0.85, 0.85);
      ctx.shadowColor = `rgba(255,230,90,${0.7 * kilau})`;
      ctx.shadowBlur = 25;
      poligon(ctx, [0, -0.17, 0.2, -0.1, 0.17, 0.08, 0, 0.2, -0.17, 0.08, -0.2, -0.1], '#ffd21f');
      ctx.restore();
      ctx.save();
      ctx.translate(0, 0.21);
      ctx.scale(0.85, 0.85);
      ctx.lineWidth = 0.02;
      ctx.strokeStyle = '#b8121f';
      ctx.beginPath();
      ctx.moveTo(0, -0.17);
      for (const [x, y] of [[0.2, -0.1], [0.17, 0.08], [0, 0.2], [-0.17, 0.08], [-0.2, -0.1]]) ctx.lineTo(x, y);
      ctx.closePath();
      ctx.stroke();
      poligon(ctx, [0.03, -0.13, -0.08, 0.02, -0.005, 0.02, -0.04, 0.15, 0.08, -0.02, 0.005, -0.02], '#d81e2c');
      ctx.restore();
    },
  },
  {
    id: 'jersey',
    nama: 'Jersey No. 10',
    emoji: '⚽',
    dalam(ctx) {
      poligon(ctx, [-1.2, -0.4, 1.2, -0.4, 1.2, 1.5, -1.2, 1.5], '#d7263d');
      for (const s of [-1, 1]) poligon(ctx, [s * 0.44, -0.4, s * 0.52, -0.4, s * 0.5, 1.5, s * 0.42, 1.5], '#ffffff');
      poligon(ctx, [-0.16, -0.4, 0.16, -0.4, 0.17, -0.02, 0, 0.12, -0.17, -0.02], '#ffffff');
      poligon(ctx, [-0.12, -0.4, 0.12, -0.4, 0.12, -0.03, 0, 0.07, -0.12, -0.03], '#d7263d');
      ctx.save();
      ctx.translate(0, 0.3);
      ctx.scale(1, 1.15);
      ctx.font = `800 0.3px ${FONT_JUDUL}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 0.045;
      ctx.strokeStyle = '#7a0d1c';
      ctx.strokeText('10', 0, 0);
      ctx.fillStyle = '#ffffff';
      ctx.fillText('10', 0, 0);
      ctx.restore();
      ctx.fillStyle = '#ffd21f';
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const r = i % 2 ? 0.018 : 0.042;
        ctx.lineTo(-0.27 + Math.cos(a) * r, 0.1 + Math.sin(a) * r);
      }
      ctx.fill();
    },
  },
  {
    id: 'robot',
    nama: 'Robot',
    emoji: '🤖',
    dalam(ctx, waktu) {
      const g = ctx.createLinearGradient(-0.7, 0, 0.7, 0);
      g.addColorStop(0, '#5d666f');
      g.addColorStop(0.5, '#b9c2cb');
      g.addColorStop(1, '#5d666f');
      poligon(ctx, [-1.2, -0.4, 1.2, -0.4, 1.2, 1.5, -1.2, 1.5], g);
      ctx.strokeStyle = 'rgba(30,35,40,0.7)';
      ctx.lineWidth = 0.012;
      ctx.strokeRect(-0.24, 0.05, 0.48, 0.32);
      ctx.strokeRect(-0.36, 0.45, 0.72, 0.3);
      ctx.fillStyle = '#2c3238';
      ctx.fillRect(-0.21, 0.08, 0.42, 0.26);
      const lampu = ['#ff3b3b', '#ffd21f', '#39ff7a', '#2e9bff'];
      lampu.forEach((w, i) => {
        const nyala = Math.sin(waktu * 5 + i * 1.6) > -0.2;
        ctx.beginPath();
        ctx.arc(-0.135 + i * 0.09, 0.14, 0.028, 0, Math.PI * 2);
        ctx.fillStyle = nyala ? w : '#3a3f45';
        ctx.fill();
      });
      ctx.fillStyle = '#39ff7a';
      const tinggi = [0.6, 0.3, 0.8, 0.45, 0.7, 0.35];
      tinggi.forEach((t, i) => {
        const h = 0.13 * (0.3 + 0.7 * Math.abs(Math.sin(waktu * 4 + i + t * 5)));
        ctx.fillRect(-0.17 + i * 0.06, 0.32 - h, 0.04, h);
      });
      ctx.fillStyle = '#7d868f';
      for (const [x, y] of [[-0.4, 0.05], [0.4, 0.05], [-0.4, 0.95], [0.4, 0.95], [-0.3, 0.6], [0.3, 0.6]]) {
        ctx.beginPath();
        ctx.arc(x, y, 0.016, 0, Math.PI * 2);
        ctx.fill();
      }
    },
  },
  {
    id: 'kalung',
    nama: 'Kalung Bunga',
    emoji: '🌺',
    luar(ctx) {
      const warna = ['#ff4f8b', '#ffd21f', '#ff7a1a', '#b05cff', '#ffffff'];
      const n = 15;
      for (let i = 0; i <= n; i++) {
        const t = Math.PI * (i / n);
        const x = Math.cos(t) * 0.3;
        const y = 0.02 + Math.sin(t) * 0.24;
        ctx.save();
        ctx.translate(x, y);
        ctx.fillStyle = '#2f9e44';
        ctx.beginPath();
        ctx.ellipse(0.03, 0.02, 0.03, 0.012, t, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        bunga(ctx, x, y, 0.052, warna[i % warna.length], i * 0.7);
      }
    },
  },
  {
    id: 'medali',
    nama: 'Medali Juara',
    emoji: '🥇',
    luar(ctx, waktu) {
      for (const s of [-1, 1]) {
        poligon(ctx, [s * 0.2, -0.04, s * 0.12, -0.04, s * -0.02, 0.27, s * 0.06, 0.27], '#1f5fe0');
        poligon(ctx, [s * 0.175, -0.04, s * 0.145, -0.04, s * 0.005, 0.27, s * 0.035, 0.27], '#ffffff');
      }
      const g = ctx.createRadialGradient(-0.03, 0.3, 0.01, 0, 0.35, 0.11);
      g.addColorStop(0, '#fff3b0');
      g.addColorStop(0.5, '#f5c542');
      g.addColorStop(1, '#a8740c');
      ctx.beginPath();
      ctx.arc(0, 0.35, 0.1, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = 0.014;
      ctx.strokeStyle = '#8a5d06';
      ctx.stroke();
      ctx.font = `800 0.11px ${FONT_JUDUL}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#8a5d06';
      ctx.fillText('1', 0, 0.36);
      const kilau = (waktu * 0.6) % 1;
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0.35, 0.1, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.translate(-0.2 + kilau * 0.4, 0.35);
      ctx.rotate(0.5);
      ctx.fillRect(-0.015, -0.2, 0.03, 0.4);
      ctx.restore();
    },
  },
];

// ---------- Bingkai badan dari pose ----------

export interface BingkaiBadan {
  bahu: Titik; // titik tengah bahu
  sumbuX: Titik; // dari bahu kiri layar ke bahu kanan layar
  sumbuY: Titik; // dari tengah bahu ke tengah pinggul
}

/** Pose MediaPipe: 11/12 = bahu, 23/24 = pinggul. */
export function bingkaiDariPose(lm: NormalizedLandmark[], lebar: number, tinggi: number, cermin: boolean): BingkaiBadan | null {
  const ke = (i: number): Titik => ({ x: (cermin ? 1 - lm[i].x : lm[i].x) * lebar, y: lm[i].y * tinggi });
  const terlihat = (i: number) => (lm[i].visibility ?? 1) > 0.5;
  if (!terlihat(11) || !terlihat(12)) return null;
  let a = ke(11);
  let b = ke(12);
  if (a.x > b.x) [a, b] = [b, a];
  const bahu = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const sumbuX = { x: b.x - a.x, y: b.y - a.y };
  const lebarBahu = Math.hypot(sumbuX.x, sumbuX.y);
  if (lebarBahu < 10) return null;
  // Arah bawah = tegak lurus garis bahu. Pinggul dipakai bila terlihat, kalau tidak diperkirakan.
  const bawah = { x: -sumbuX.y / lebarBahu, y: sumbuX.x / lebarBahu };
  let sumbuY = { x: bawah.x * lebarBahu * 1.3, y: bawah.y * lebarBahu * 1.3 };
  if (terlihat(23) && terlihat(24)) {
    const p1 = ke(23);
    const p2 = ke(24);
    const pinggul = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
    const ukur = { x: pinggul.x - bahu.x, y: pinggul.y - bahu.y };
    const panjang = Math.hypot(ukur.x, ukur.y);
    if (panjang > lebarBahu * 0.6 && panjang < lebarBahu * 2.2) sumbuY = ukur;
  }
  return { bahu, sumbuX, sumbuY };
}

export function haluskanBadan(lama: BingkaiBadan | null, baru: BingkaiBadan, a = 0.45): BingkaiBadan {
  if (!lama) return baru;
  const m = (p: Titik, q: Titik) => ({ x: p.x + (q.x - p.x) * a, y: p.y + (q.y - p.y) * a });
  return { bahu: m(lama.bahu, baru.bahu), sumbuX: m(lama.sumbuX, baru.sumbuX), sumbuY: m(lama.sumbuY, baru.sumbuY) };
}

/** Dikalikan ke transformasi yang sedang berlaku (supaya ikut getaran layar). */
export function terapkanBingkaiBadan(ctx: CanvasRenderingContext2D, b: BingkaiBadan) {
  ctx.transform(b.sumbuX.x, b.sumbuX.y, b.sumbuY.x, b.sumbuY.y, b.bahu.x, b.bahu.y);
}
