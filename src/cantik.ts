// Mode Cantik, Riasan, dan Wajah Lucu ala kamera siaran langsung: kulit halus & cerah, wajah tirus, mata besar,
// riasan (lipstik, perona, eyeshadow, eyeliner, alis), dan distorsi lucu. Semua mengikuti titik wajah MediaPipe.
import { keDorongan, type Dorongan, type TitikKendali } from './ekspresi';
import { keDunia, keLokal, sudutBingkai, type JejakWajah, type Titik } from './wajah';

type Ctx = CanvasRenderingContext2D;

// ---------- Cantik ----------

export interface NilaiCantik {
  halus: number;
  cerah: number;
  tirus: number;
  mata: number;
  hidung: number;
  dagu: number;
}

export const KUNCI_CANTIK = ['halus', 'cerah', 'tirus', 'mata', 'hidung', 'dagu'] as const;
export const LABEL_CANTIK: Record<keyof NilaiCantik, string> = {
  halus: 'Kulit halus',
  cerah: 'Cerah',
  tirus: 'Tirus',
  mata: 'Mata besar',
  hidung: 'Hidung ramping',
  dagu: 'Dagu V',
};

export interface PresetCantik {
  id: string;
  nama: string;
  emoji: string;
  nilai: NilaiCantik;
}

export const PRESET_CANTIK: PresetCantik[] = [
  { id: 'mati', nama: 'Mati', emoji: '🚫', nilai: { halus: 0, cerah: 0, tirus: 0, mata: 0, hidung: 0, dagu: 0 } },
  { id: 'natural', nama: 'Natural', emoji: '🌿', nilai: { halus: 0.45, cerah: 0.25, tirus: 0.2, mata: 0.15, hidung: 0.1, dagu: 0.1 } },
  { id: 'glowing', nama: 'Glowing', emoji: '✨', nilai: { halus: 0.6, cerah: 0.55, tirus: 0.3, mata: 0.25, hidung: 0.2, dagu: 0.2 } },
  { id: 'korea', nama: 'Ala Korea', emoji: '🌸', nilai: { halus: 0.75, cerah: 0.6, tirus: 0.5, mata: 0.45, hidung: 0.35, dagu: 0.4 } },
  { id: 'maksimal', nama: 'Maksimal', emoji: '💎', nilai: { halus: 1, cerah: 0.75, tirus: 0.85, mata: 0.7, hidung: 0.55, dagu: 0.6 } },
];

export const adaCantik = (n: NilaiCantik) => KUNCI_CANTIK.some((k) => n[k] > 0.001);

type Param = Omit<TitikKendali, 'idx'>;
const pasangan = (ka: readonly number[], ki: readonly number[], p: Param): TitikKendali[] => [
  { idx: ka, ...p },
  { idx: ki, ...p },
];
const MATA_KA = [159, 145] as const;
const MATA_KI = [386, 374] as const;

/** Dorongan piksel Mode Cantik: rahang & dagu ke dalam, mata membesar, cuping hidung menyempit. */
export function doronganCantik(j: JejakWajah, n: NilaiCantik, waktu: number): Dorongan[] {
  const daftar: TitikKendali[] = [];
  if (n.tirus > 0) {
    daftar.push(
      ...pasangan([132], [361], { luar: -0.026 * n.tirus, rad: 0.2 }),
      ...pasangan([172], [397], { luar: -0.034 * n.tirus, naik: 0.008 * n.tirus, rad: 0.2 }),
      ...pasangan([150], [379], { luar: -0.026 * n.tirus, naik: 0.012 * n.tirus, rad: 0.16 }),
    );
  }
  if (n.dagu > 0) daftar.push({ idx: [152], naik: -0.022 * n.dagu, rad: 0.2 }, ...pasangan([176], [400], { luar: -0.016 * n.dagu, rad: 0.12 }));
  if (n.mata > 0) daftar.push(...pasangan(MATA_KA, MATA_KI, { skala: 0.3 * n.mata, rad: 0.085 }));
  if (n.hidung > 0) daftar.push({ idx: [129, 358], skala: -0.28 * n.hidung, rad: 0.1 });
  return daftar.map((tk) => keDorongan(tk, j.bingkai, j.titik, 1, waktu));
}

/** Tingkat mipmap penghalus: noda seukuran ±2% lebar wajah ikut diratakan. */
export const lodKulit = (s: number) => Math.min(5, Math.max(1, Math.log2(Math.max(1, s * 0.022))));

// ---------- Wajah Lucu ----------

export interface Lucu {
  id: string;
  nama: string;
  emoji: string;
  titik: TitikKendali[];
}

export const LUCU: Lucu[] = [
  { id: 'asli', nama: 'Asli', emoji: '🚫', titik: [] },
  { id: 'kepalabesar', nama: 'Kepala Besar', emoji: '🎈', titik: [{ idx: [168, 1], skala: 0.42, rad: 0.95 }] },
  { id: 'mungil', nama: 'Wajah Mungil', emoji: '🐣', titik: [{ idx: [168, 1], skala: -0.5, rad: 0.85 }] },
  {
    id: 'alien',
    nama: 'Mata Alien',
    emoji: '👽',
    titik: [
      ...pasangan(MATA_KA, MATA_KI, { skala: 0.85, rad: 0.15 }),
      { idx: [152], naik: 0.04, rad: 0.3 },
      ...pasangan([172], [397], { luar: -0.05, rad: 0.22 }),
    ],
  },
  { id: 'hidungbesar', nama: 'Hidung Jambu', emoji: '👃', titik: [{ idx: [1, 4], skala: 0.8, rad: 0.18 }] },
  { id: 'dower', nama: 'Bibir Dower', emoji: '👄', titik: [{ idx: [13, 14], skala: 0.6, rad: 0.17 }] },
  { id: 'tembem', nama: 'Pipi Tembem', emoji: '🐹', titik: pasangan([205], [425], { skala: 0.7, rad: 0.21 }) },
  { id: 'lonjong', nama: 'Wajah Lonjong', emoji: '🥒', titik: [{ idx: [10], naik: 0.12, rad: 0.5 }, { idx: [152], naik: -0.12, rad: 0.5 }] },
  {
    id: 'gepeng',
    nama: 'Wajah Gepeng',
    emoji: '🥞',
    titik: [{ idx: [10], naik: -0.1, rad: 0.5 }, { idx: [152], naik: 0.1, rad: 0.5 }, ...pasangan([234], [454], { luar: 0.09, rad: 0.45 })],
  },
];

export function doronganLucu(j: JejakWajah, id: string, kuat: number, waktu: number): Dorongan[] {
  const l = LUCU.find((x) => x.id === id);
  return l ? l.titik.map((tk) => keDorongan(tk, j.bingkai, j.titik, kuat, waktu)) : [];
}

// ---------- Masker kulit & riasan (digambar ke kanvas kecil, lalu dipakai shader) ----------

export const OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];
export const BIBIR_LUAR = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185];
export const BIBIR_DALAM = [78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308, 415, 310, 311, 312, 13, 82, 81, 80, 191];
export const MATA_PENUH_KA = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246];
export const MATA_PENUH_KI = [263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466];
export const ALIS_KA = [70, 63, 105, 66, 107, 55, 65, 52, 53, 46];
export const ALIS_KI = [300, 293, 334, 296, 336, 285, 295, 282, 283, 276];
/** Kelopak bawah dari sudut luar ke sudut dalam. */
const BAWAH_KA = [33, 7, 163, 144, 145, 153, 154, 155, 133];
const BAWAH_KI = [263, 249, 390, 373, 374, 380, 381, 382, 362];
/** Kelopak atas dari sudut luar ke sudut dalam, dan titik alis bawah yang sejajar dengannya. */
const KELOPAK_KA = [33, 246, 161, 160, 159, 158, 157, 173, 133];
const KELOPAK_KI = [263, 466, 388, 387, 386, 385, 384, 398, 362];
const LIPAT_KA: [number, number][] = [[33, 46], [160, 53], [159, 52], [158, 65], [133, 55]];
const LIPAT_KI: [number, number][] = [[263, 276], [387, 283], [386, 282], [385, 295], [362, 285]];

const JAUH = 30000;

/**
 * Isi jalur dengan tepi lembut. Tepi buram dibuat dengan bayangan (shadowBlur) karena ctx.filter belum ada di
 * semua browser: bentuknya digeser jauh ke luar kanvas, hanya bayangannya yang jatuh di tempat semula.
 * Bila `isi` gradasi, alfa gradasi ikut mengatur kekuatan bayangan.
 */
function isiLembut(
  ctx: Ctx,
  sk: number,
  jalur: () => void,
  warna: string,
  kabur: number,
  mode: GlobalCompositeOperation = 'source-over',
  aturan: CanvasFillRule = 'nonzero',
  isi?: CanvasGradient,
) {
  ctx.save();
  ctx.globalCompositeOperation = mode;
  const buram = kabur >= 0.5;
  ctx.setTransform(sk, 0, 0, sk, buram ? -JAUH : 0, 0);
  if (buram) {
    ctx.shadowColor = warna;
    ctx.shadowBlur = kabur;
    ctx.shadowOffsetX = JAUH;
  }
  ctx.beginPath();
  jalur();
  ctx.fillStyle = isi ?? (buram ? '#000' : warna);
  ctx.fill(aturan);
  ctx.restore();
}

function poligon(ctx: Ctx, p: Titik[], idx: readonly number[], skala = 1) {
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
    if (n) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  });
  ctx.closePath();
}

/** Masker kulit wajah (alfa): oval wajah tanpa mata, alis, dan bibir. `sk` = skala kanvas terhadap layar. */
export function gambarMaskerKulit(ctx: Ctx, wajah: JejakWajah[], sk: number) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  for (const j of wajah) {
    const p = j.titik;
    const s = j.bingkai.s * sk;
    isiLembut(ctx, sk, () => poligon(ctx, p, OVAL, 0.96), '#fff', 0.05 * s);
    const lubang: [readonly number[], number, number][] = [
      [MATA_PENUH_KA, 1.35, 0.02],
      [MATA_PENUH_KI, 1.35, 0.02],
      [ALIS_KA, 1.12, 0.015],
      [ALIS_KI, 1.12, 0.015],
      [BIBIR_LUAR, 1.06, 0.012],
    ];
    for (const [idx, skala, kabur] of lubang) isiLembut(ctx, sk, () => poligon(ctx, p, idx, skala), '#fff', kabur * s, 'destination-out');
  }
}

export interface Riasan {
  id: string;
  nama: string;
  emoji: string;
  /** Warna CSS rgba; alfa = kekuatan. */
  bibir?: string;
  /** Bibir gradasi (bagian tengah lebih pekat) ala Korea. */
  gradasi?: boolean;
  pipi?: string;
  bayang?: string;
  liner?: string;
  alis?: string;
  /** Cat seluruh kulit wajah (alien, zombi, kakek): mata & bibir tidak ikut. */
  kulit?: string;
  /** Jangkauan eyeshadow dari kelopak ke alis, 0..1 (bawaan 0,55). Besar = smoky tebal. */
  luas?: number;
  /** Bayangan di bawah mata (smoky, mata sembap, kantung mata). */
  bawah?: string;
}

export const RIASAN: Riasan[] = [
  { id: 'tanpa', nama: 'Tanpa', emoji: '🚫' },
  { id: 'natural', nama: 'Natural', emoji: '🌷', bibir: 'rgba(196,92,96,0.45)', pipi: 'rgba(255,120,120,0.22)', alis: 'rgba(70,45,30,0.25)' },
  { id: 'nude', nama: 'Nude', emoji: '🤎', bibir: 'rgba(186,124,104,0.55)', pipi: 'rgba(230,140,120,0.18)', bayang: 'rgba(170,118,88,0.3)', alis: 'rgba(70,45,30,0.25)' },
  { id: 'korea', nama: 'Ala Korea', emoji: '🍑', bibir: 'rgba(255,70,80,0.75)', gradasi: true, pipi: 'rgba(255,140,140,0.3)', bayang: 'rgba(240,150,130,0.25)' },
  { id: 'pink', nama: 'Pink Manis', emoji: '🎀', bibir: 'rgba(255,70,150,0.65)', pipi: 'rgba(255,110,170,0.3)', bayang: 'rgba(230,120,200,0.3)', liner: 'rgba(40,20,30,0.6)' },
  { id: 'pesta', nama: 'Pesta', emoji: '💋', bibir: 'rgba(205,14,44,0.82)', pipi: 'rgba(255,90,110,0.26)', bayang: 'rgba(150,82,58,0.42)', liner: 'rgba(15,10,10,0.9)', alis: 'rgba(50,30,20,0.35)' },
  { id: 'bold', nama: 'Bold Plum', emoji: '🍇', bibir: 'rgba(110,18,62,0.85)', pipi: 'rgba(200,90,110,0.2)', bayang: 'rgba(62,30,62,0.55)', liner: 'rgba(10,5,10,0.95)', alis: 'rgba(40,25,20,0.4)' },
  { id: 'gotik', nama: 'Gotik', emoji: '🖤', bibir: 'rgba(22,10,22,0.85)', bayang: 'rgba(22,10,28,0.62)', liner: 'rgba(5,5,5,0.95)', alis: 'rgba(20,12,12,0.45)' },
];

const lerp = (a: Titik, b: Titik, t: number): Titik => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/** Warna riasan (rgb) + kekuatan (alfa) di koordinat layar untuk semua wajah. */
export function gambarRiasan(ctx: Ctx, wajah: JejakWajah[], r: Riasan, sk: number) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  for (const j of wajah) {
    const p = j.titik;
    const f = j.bingkai;
    const s = f.s * sk;
    if (r.kulit) {
      isiLembut(ctx, sk, () => poligon(ctx, p, OVAL, 0.97), r.kulit, 0.05 * s);
      for (const [idx, skala] of [[MATA_PENUH_KA, 1.2], [MATA_PENUH_KI, 1.2], [BIBIR_LUAR, 1.02]] as const)
        isiLembut(ctx, sk, () => poligon(ctx, p, idx, skala), '#fff', 0.012 * s, 'destination-out');
    }
    if (r.alis) for (const idx of [ALIS_KA, ALIS_KI]) isiLembut(ctx, sk, () => poligon(ctx, p, idx), r.alis!, 0.012 * s);
    if (r.bayang) {
      for (const [kelopak, lipat] of [[KELOPAK_KA, LIPAT_KA], [KELOPAK_KI, LIPAT_KI]] as const) {
        isiLembut(
          ctx,
          sk,
          () => {
            kelopak.forEach((i, n) => (n ? ctx.lineTo(p[i].x, p[i].y) : ctx.moveTo(p[i].x, p[i].y)));
            for (let n = lipat.length - 1; n >= 0; n--) {
              const t = lerp(p[lipat[n][0]], p[lipat[n][1]], r.luas ?? 0.55);
              ctx.lineTo(t.x, t.y);
            }
            ctx.closePath();
          },
          r.bayang!,
          0.022 * s,
        );
      }
    }
    if (r.bawah) {
      // Bayangan bawah mata: tebal di tengah kelopak, menipis ke kedua sudut.
      for (const kelopak of [BAWAH_KA, BAWAH_KI]) {
        isiLembut(
          ctx,
          sk,
          () => {
            kelopak.forEach((i, n) => (n ? ctx.lineTo(p[i].x, p[i].y) : ctx.moveTo(p[i].x, p[i].y)));
            for (let n = kelopak.length - 1; n >= 0; n--) {
              const t = p[kelopak[n]];
              const tebal = (0.018 + 0.04 * Math.sin((Math.PI * n) / (kelopak.length - 1))) * f.s;
              ctx.lineTo(t.x - f.atas.x * tebal, t.y - f.atas.y * tebal);
            }
            ctx.closePath();
          },
          r.bawah!,
          0.018 * s,
        );
      }
    }
    if (r.liner) for (const kelopak of [KELOPAK_KA, KELOPAK_KI]) isiLembut(ctx, sk, () => jalurLiner(ctx, p, kelopak, j), r.liner!, 0.004 * s);
    if (r.pipi) {
      // Saat kepala menoleh, pipi sisi jauh menyempit: perona dikecilkan & dipotong oval wajah supaya tidak meluber.
      const sudut = sudutBingkai(f);
      ctx.save();
      ctx.setTransform(sk, 0, 0, sk, 0, 0);
      ctx.beginPath();
      poligon(ctx, p, OVAL, 0.98);
      ctx.clip();
      const tepi = [keLokal(f, p[234]).a, keLokal(f, p[454]).a];
      for (const [pipi, tulang] of [[205, 50], [425, 280]] as const) {
        const c = lerp(p[pipi], p[tulang], 0.4);
        const a = keLokal(f, c).a;
        const sisi = Math.sign(a - keLokal(f, p[1]).a) || 1;
        const jarak = Math.abs(a - (sisi > 0 ? Math.max(...tepi) : Math.min(...tepi)));
        const rx = Math.min(0.12, 0.8 * jarak) * f.s;
        isiLembut(ctx, sk, () => ctx.ellipse(c.x, c.y, rx, Math.min(0.075 * f.s, rx * 0.8), sudut - sisi * 0.3, 0, Math.PI * 2), r.pipi!, 0.05 * s);
      }
      ctx.restore();
    }
    if (r.bibir) {
      const jalurBibir = () => {
        poligon(ctx, p, BIBIR_LUAR);
        poligon(ctx, p, BIBIR_DALAM);
      };
      if (r.gradasi) {
        // Bayangan mengikuti alfa bentuknya: gradasi alfa = bibir pekat di tengah, pudar di tepi.
        const c = lerp(p[13], p[14], 0.5);
        const lebar = Math.hypot(p[291].x - p[61].x, p[291].y - p[61].y) * 0.55;
        const g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, lebar);
        g.addColorStop(0, 'rgba(0,0,0,1)');
        g.addColorStop(0.45, 'rgba(0,0,0,0.75)');
        g.addColorStop(1, 'rgba(0,0,0,0.2)');
        isiLembut(ctx, sk, jalurBibir, r.bibir, 0.006 * s, 'source-over', 'evenodd', g);
      } else isiLembut(ctx, sk, jalurBibir, r.bibir, 0.005 * s, 'source-over', 'evenodd');
    }
  }
}

/** Eyeliner: garis kelopak atas, menebal ke luar, dengan ujung "sayap" naik ke arah pelipis. */
function jalurLiner(ctx: Ctx, p: Titik[], kelopak: readonly number[], j: JejakWajah) {
  const f = j.bingkai;
  const luar = p[kelopak[0]];
  const dalam = p[kelopak[kelopak.length - 1]];
  const lokalLuar = keLokal(f, luar);
  const arah = Math.sign(lokalLuar.a - keLokal(f, dalam).a) || 1;
  const sayap = keDunia(f, lokalLuar.a + arah * 0.06, lokalLuar.b + 0.035);
  const n = kelopak.length;
  for (let i = n - 1; i >= 0; i--) {
    const t = p[kelopak[i]];
    if (i === n - 1) ctx.moveTo(t.x, t.y);
    else ctx.lineTo(t.x, t.y);
  }
  ctx.lineTo(sayap.x, sayap.y);
  for (let i = 0; i < n; i++) {
    const t = p[kelopak[i]];
    const tebal = (0.016 - (0.012 * i) / (n - 1)) * f.s;
    ctx.lineTo(t.x + f.atas.x * tebal, t.y + f.atas.y * tebal);
  }
  ctx.closePath();
}
