// Preset ekspresi: titik wajah mana yang ditarik/didorong, efek tempelan, rona wajah, dan getaran layar.
import { T, keLokal, rataTitik, type BingkaiWajah, type JejakWajah } from './wajah';
import type { EfekId } from './efek';

/**
 * Satu titik kendali "tarik-dorong piksel". Semua angka dalam satuan ukuran wajah.
 * - luar: geser menjauhi garis tengah wajah (negatif = ke tengah)
 * - naik: geser ke arah dahi (negatif = ke dagu)
 * - skala: perbesar (+) / perkecil (−) area di sekitar titik (untuk mata membesar, bibir monyong)
 * - goyang: [amplitudo, frekuensi Hz] gemetar naik-turun (bibir gemetar saat menangis)
 */
export interface TitikKendali {
  idx: readonly number[];
  luar?: number;
  naik?: number;
  skala?: number;
  rad: number;
  goyang?: readonly [number, number];
}

export interface Rona {
  warna: readonly [number, number, number];
  kuat: number;
  atasSaja?: boolean;
}

export interface Preset {
  id: string;
  nama: string;
  emoji: string;
  titik: TitikKendali[];
  efek: EfekId[];
  rona?: Rona;
  getar?: number;
  otomatis?: boolean;
}

type Param = Omit<TitikKendali, 'idx'>;
const pasangan = (ka: readonly number[], ki: readonly number[], p: Param): TitikKendali[] => [
  { idx: ka, ...p },
  { idx: ki, ...p },
];
const kalikan = (daftar: TitikKendali[], k: number): TitikKendali[] =>
  daftar.map((t) => ({
    ...t,
    luar: t.luar && t.luar * k,
    naik: t.naik && t.naik * k,
    skala: t.skala && t.skala * k,
  }));

const GARIS_TENGAH = [168, T.ujungHidung, T.bibirAtasDalam] as const;
/** Geseran maksimal relatif terhadap jari-jari area: ≤0,3 → pembesaran lokal paling banyak ±1,6×. */
const BATAS_GESER = 0.3;
const MATA_KA = [T.kelopakAtasKa, T.kelopakBawahKa] as const;
const MATA_KI = [T.kelopakAtasKi, T.kelopakBawahKi] as const;

/*
 * Aturan agar wajah tidak "menggembung": geseran ≤ ±30% jari-jari area (lihat BATAS_GESER).
 * Supaya tetap lebay, area dibuat lebar. Untuk alis dipasang "penahan" di mata (geser berlawanan)
 * sehingga yang terlihat adalah alis mendekat/menjauh dari mata, bukan seluruh area ikut bergeser.
 */
const senyum: TitikKendali[] = [
  ...pasangan([T.sudutMulutKa], [T.sudutMulutKi], { luar: 0.035, naik: 0.065, rad: 0.27 }),
  ...pasangan([T.tulangPipiKa], [T.tulangPipiKi], { naik: 0.03, rad: 0.18 }),
  ...pasangan([T.kelopakBawahKa], [T.kelopakBawahKi], { naik: 0.016, rad: 0.07 }),
];

const ngakak: TitikKendali[] = [
  ...pasangan([T.sudutMulutKa], [T.sudutMulutKi], { luar: 0.045, naik: 0.078, rad: 0.3 }),
  ...pasangan([T.tulangPipiKa], [T.tulangPipiKi], { naik: 0.036, rad: 0.18 }),
  ...pasangan([T.kelopakBawahKa], [T.kelopakBawahKi], { naik: 0.024, rad: 0.08 }),
  ...pasangan([T.kelopakAtasKa], [T.kelopakAtasKi], { naik: -0.02, rad: 0.075 }),
  { idx: [T.dagu], naik: -0.03, rad: 0.32 },
];

const marah: TitikKendali[] = [
  ...pasangan([T.alisDalamKa], [T.alisDalamKi], { luar: -0.03, naik: -0.05, rad: 0.2 }),
  ...pasangan(MATA_KA, MATA_KI, { naik: 0.03, rad: 0.1 }),
  ...pasangan([T.alisLuarKa], [T.alisLuarKi], { naik: 0.026, rad: 0.12 }),
  // Sudut mulut turun tanpa ditarik ke tengah (ke tengah = bibir menggembung seperti monyong).
  ...pasangan([T.sudutMulutKa], [T.sudutMulutKi], { luar: 0.005, naik: -0.044, rad: 0.24 }),
  ...pasangan([T.cupingKa], [T.cupingKi], { luar: 0.018, rad: 0.07 }),
];

const sedih: TitikKendali[] = [
  ...pasangan([T.alisDalamKa], [T.alisDalamKi], { luar: -0.012, naik: 0.05, rad: 0.18 }),
  ...pasangan(MATA_KA, MATA_KI, { naik: -0.026, rad: 0.09 }),
  ...pasangan([T.alisLuarKa], [T.alisLuarKi], { naik: -0.03, rad: 0.12 }),
  ...pasangan([T.sudutMulutKa], [T.sudutMulutKi], { luar: -0.004, naik: -0.06, rad: 0.24 }),
  { idx: [T.bibirBawahLuar], naik: 0.016, rad: 0.09 },
];

const menangis: TitikKendali[] = [
  ...pasangan([T.alisDalamKa], [T.alisDalamKi], { luar: -0.015, naik: 0.056, rad: 0.19 }),
  ...pasangan(MATA_KA, MATA_KI, { naik: -0.028, rad: 0.09 }),
  ...pasangan([T.alisLuarKa], [T.alisLuarKi], { naik: -0.034, rad: 0.12 }),
  ...pasangan([T.sudutMulutKa], [T.sudutMulutKi], { luar: 0.008, naik: -0.068, rad: 0.25, goyang: [0.01, 7] }),
  { idx: [T.bibirBawahLuar], naik: 0.02, rad: 0.09, goyang: [0.008, 9] },
  ...pasangan([T.kelopakAtasKa], [T.kelopakAtasKi], { naik: -0.018, rad: 0.07 }),
  ...pasangan([T.kelopakBawahKa], [T.kelopakBawahKi], { naik: 0.016, rad: 0.07 }),
];

const kaget: TitikKendali[] = [
  ...pasangan([T.alisTengahKa], [T.alisTengahKi], { naik: 0.066, rad: 0.22 }),
  ...pasangan(MATA_KA, MATA_KI, { skala: 0.55, naik: -0.03, rad: 0.1 }),
  { idx: [T.dagu], naik: -0.08, rad: 0.33 },
  { idx: [T.bibirBawahDalam], naik: -0.035, rad: 0.13 },
  ...pasangan([T.sudutMulutKa], [T.sudutMulutKi], { luar: -0.015, rad: 0.1 }),
];

const malu: TitikKendali[] = [
  ...pasangan([T.sudutMulutKa], [T.sudutMulutKi], { luar: 0.018, naik: 0.03, rad: 0.16 }),
  ...pasangan([T.kelopakBawahKa], [T.kelopakBawahKi], { naik: 0.012, rad: 0.065 }),
  ...pasangan([T.alisDalamKa], [T.alisDalamKi], { naik: 0.018, rad: 0.1 }),
];

const cinta: TitikKendali[] = [
  ...pasangan([T.sudutMulutKa], [T.sudutMulutKi], { luar: 0.025, naik: 0.045, rad: 0.2 }),
  ...pasangan(MATA_KA, MATA_KI, { skala: 0.26, rad: 0.095 }),
  ...pasangan([T.alisDalamKa], [T.alisDalamKi], { naik: 0.02, rad: 0.1 }),
];

const bingung: TitikKendali[] = [
  { idx: [T.alisTengahKa], naik: 0.05, rad: 0.18 },
  { idx: [T.alisTengahKi], naik: -0.03, rad: 0.14 },
  { idx: [T.sudutMulutKa], naik: 0.03, rad: 0.14 },
  { idx: [T.sudutMulutKi], naik: -0.035, rad: 0.14 },
];

const berbinar: TitikKendali[] = [
  ...pasangan(MATA_KA, MATA_KI, { skala: 0.62, rad: 0.105 }),
  ...pasangan([T.sudutMulutKa], [T.sudutMulutKi], { luar: 0.02, naik: 0.035, rad: 0.16 }),
];

export const PRESET: Preset[] = [
  { id: 'normal', nama: 'Normal', emoji: '🙂', titik: [], efek: [] },
  { id: 'otomatis', nama: 'Lebay Otomatis', emoji: '🤪', titik: [], efek: [], otomatis: true },
  { id: 'senyum', nama: 'Senyum', emoji: '😄', titik: senyum, efek: [] },
  { id: 'ngakak', nama: 'Ngakak', emoji: '🤣', titik: ngakak, efek: ['wkwk', 'tawaair'], getar: 0.5 },
  { id: 'marah', nama: 'Marah', emoji: '😠', titik: marah, efek: ['marah'], rona: { warna: [1, 0.35, 0.3], kuat: 0.3 } },
  {
    id: 'membara',
    nama: 'Marah Membara',
    emoji: '🤬',
    titik: kalikan(marah, 1.35),
    efek: ['marah', 'uap'],
    rona: { warna: [1, 0.28, 0.22], kuat: 0.42 },
    getar: 0.7,
  },
  {
    id: 'sedih',
    nama: 'Sedih',
    emoji: '😢',
    titik: sedih,
    efek: ['airmata', 'suram'],
    rona: { warna: [0.45, 0.55, 1], kuat: 0.35, atasSaja: true },
  },
  {
    id: 'menangis',
    nama: 'Nangis Kejer',
    emoji: '😭',
    titik: menangis,
    efek: ['banjir'],
    rona: { warna: [0.5, 0.6, 1], kuat: 0.2, atasSaja: true },
  },
  { id: 'kaget', nama: 'Kaget', emoji: '😱', titik: kaget, efek: ['kejut', 'keringat'], getar: 0.25 },
  { id: 'malu', nama: 'Malu-malu', emoji: '😳', titik: malu, efek: ['pipimerah', 'garismalu'] },
  { id: 'cinta', nama: 'Jatuh Cinta', emoji: '😍', titik: cinta, efek: ['matahati', 'hati', 'pipimerah'] },
  { id: 'bingung', nama: 'Bingung', emoji: '🤔', titik: bingung, efek: ['tanya', 'keringat'] },
  { id: 'berbinar', nama: 'Mata Berbinar', emoji: '🤩', titik: berbinar, efek: ['binar'] },
];

/** Bobot tiap preset dianimasikan supaya pergantian ekspresi mulus, bukan meloncat. */
export class PencampurPreset {
  private bobot = new Map<string, number>();

  constructor(public aktif = 'normal') {}

  langkah(dt: number): [Preset, number][] {
    const laju = Math.min(1, dt * 7);
    for (const p of PRESET) {
      const target = p.id === this.aktif ? 1 : 0;
      const lama = this.bobot.get(p.id) ?? 0;
      const baru = lama + (target - lama) * laju;
      this.bobot.set(p.id, Math.abs(baru - target) < 0.005 ? target : baru);
    }
    return PRESET.filter((p) => (this.bobot.get(p.id) ?? 0) > 0.01).map((p) => [p, this.bobot.get(p.id)!]);
  }
}

export interface Dorongan {
  x: number;
  y: number;
  dx: number;
  dy: number;
  rad: number;
  skala: number;
}

/** Ubah satu titik kendali menjadi dorongan piksel (dengan batas aman supaya gambar tidak terlipat). */
export function keDorongan(tk: TitikKendali, f: BingkaiWajah, p: JejakWajah['titik'], kuat: number, waktu: number): Dorongan {
  const jangkar = rataTitik(p, tk.idx);
  // Sisi kiri/kanan dibandingkan dengan garis tengah hidung (bukan pusat siluet) supaya tidak tertukar saat menoleh.
  const tengah = keLokal(f, rataTitik(p, GARIS_TENGAH)).a;
  const tanda = keLokal(f, jangkar).a >= tengah ? 1 : -1;
  let naik = (tk.naik ?? 0) * kuat;
  if (tk.goyang) naik += tk.goyang[0] * Math.sin(waktu * tk.goyang[1] * Math.PI * 2);
  const luar = (tk.luar ?? 0) * kuat * tanda;
  const rad = tk.rad * f.s;
  let dx = (f.kanan.x * luar + f.atas.x * naik) * f.s;
  let dy = (f.kanan.y * luar + f.atas.y * naik) * f.s;
  const panjang = Math.hypot(dx, dy);
  const batas = rad * BATAS_GESER;
  if (panjang > batas) {
    dx *= batas / panjang;
    dy *= batas / panjang;
  }
  const skala = Math.max(-0.8, Math.min(0.85, (tk.skala ?? 0) * kuat));
  return { x: jangkar.x, y: jangkar.y, dx, dy, rad, skala };
}

export function doronganPreset(
  preset: Preset,
  bobot: number,
  j: JejakWajah,
  kekuatan: number,
  waktu: number,
): Dorongan[] {
  const daftar = preset.otomatis ? titikOtomatis(j) : preset.titik;
  return daftar.map((tk) => keDorongan(tk, j.bingkai, j.titik, bobot * kekuatan, waktu));
}

// ---------- Lebay Otomatis: melebih-lebihkan ekspresi asli pengguna ----------

const zona = (v: number | undefined, mati: number) => Math.max(0, Math.min(1, ((v ?? 0) - mati) / (1 - mati)));

function titikOtomatis(j: JejakWajah): TitikKendali[] {
  const e = j.ekspresi;
  const hasil: TitikKendali[] = [];
  // Konvensi MediaPipe/ARKit: "Left" = sisi kiri pemilik wajah.
  const sisi = [
    { akhir: 'Right', mulut: T.sudutMulutKa, alisD: T.alisDalamKa, alisL: T.alisLuarKa, bawah: T.kelopakBawahKa, mata: MATA_KA, cuping: T.cupingKa, pipi: T.pipiKa },
    { akhir: 'Left', mulut: T.sudutMulutKi, alisD: T.alisDalamKi, alisL: T.alisLuarKi, bawah: T.kelopakBawahKi, mata: MATA_KI, cuping: T.cupingKi, pipi: T.pipiKi },
  ];
  const alisNaik = zona(e.browInnerUp, 0.15);
  for (const s of sisi) {
    const senyum = zona(e['mouthSmile' + s.akhir], 0.1);
    const cemberut = zona(e['mouthFrown' + s.akhir], 0.05);
    const alisTurun = zona(e['browDown' + s.akhir], 0.15);
    const alisLuarNaik = zona(e['browOuterUp' + s.akhir], 0.1);
    const melotot = zona(e['eyeWide' + s.akhir], 0.1);
    const sipit = zona(e['eyeSquint' + s.akhir], 0.2);
    const sinis = zona(e['noseSneer' + s.akhir], 0.1);
    hasil.push(
      { idx: [s.mulut], luar: 0.04 * senyum, naik: 0.072 * senyum - 0.06 * cemberut, rad: 0.27 },
      { idx: [s.alisD], luar: -0.03 * alisTurun - 0.01 * alisNaik, naik: -0.05 * alisTurun + 0.048 * alisNaik, rad: 0.19 },
      { idx: s.mata, naik: 0.028 * alisTurun - 0.024 * alisNaik, rad: 0.095 },
      { idx: [s.alisL], naik: 0.036 * alisLuarNaik + 0.015 * alisTurun, rad: 0.12 },
      { idx: s.mata, skala: 0.4 * melotot, rad: 0.09 },
      { idx: [s.bawah], naik: 0.02 * sipit + 0.015 * senyum, rad: 0.075 },
      { idx: [s.cuping], luar: 0.02 * sinis, rad: 0.07 },
    );
  }
  const mangap = zona(e.jawOpen, 0.08);
  const monyong = zona(e.mouthPucker, 0.25);
  const kembung = zona(e.cheekPuff, 0.1);
  hasil.push(
    { idx: [T.dagu], naik: -0.07 * mangap, rad: 0.32 },
    { idx: [T.bibirBawahDalam], naik: -0.03 * mangap, rad: 0.13 },
    { idx: [T.bibirAtasDalam, T.bibirBawahDalam], skala: -0.35 * monyong, rad: 0.12 },
    ...pasangan([T.pipiKa], [T.pipiKi], { skala: 0.3 * kembung, rad: 0.14 }),
  );
  return hasil.filter((t) => (t.luar ?? 0) !== 0 || (t.naik ?? 0) !== 0 || (t.skala ?? 0) !== 0);
}

/** Efek otomatis mengikuti ekspresi asli, dengan ambang naik/turun berbeda supaya tidak berkedip. */
export function efekOtomatis(j: JejakWajah): { efek: EfekId[]; rona?: Rona; getar: number } {
  const e = j.ekspresi;
  const rata = (a: string, b: string) => ((e[a] ?? 0) + (e[b] ?? 0)) / 2;
  const senyum = rata('mouthSmileLeft', 'mouthSmileRight');
  const cemberut = rata('mouthFrownLeft', 'mouthFrownRight');
  const alisTurun = rata('browDownLeft', 'browDownRight');
  const alisNaik = e.browInnerUp ?? 0;
  const mangap = e.jawOpen ?? 0;
  const melotot = rata('eyeWideLeft', 'eyeWideRight');
  const monyong = e.mouthPucker ?? 0;

  let status = j.data.get('otomatis') as Record<string, boolean> | undefined;
  if (!status) j.data.set('otomatis', (status = {}));
  const histeresis = (kunci: string, skor: number, ambang: number) =>
    (status![kunci] = status![kunci] ? skor > ambang * 0.75 : skor > ambang);

  const tertawa = histeresis('tertawa', Math.min(senyum, mangap * 1.8), 0.55);
  const tersenyum = histeresis('senyum', senyum, 0.5);
  const marah = histeresis('marah', alisTurun, 0.45);
  const sedih = histeresis('sedih', Math.max(cemberut * 1.4, alisNaik * (senyum < 0.2 ? 1 : 0)), 0.5);
  const kaget = histeresis('kaget', senyum < 0.3 ? Math.min(mangap * 1.4, Math.max(melotot, alisNaik) * 1.6) : 0, 0.55);
  const cium = histeresis('cium', monyong, 0.6);

  const efek: EfekId[] = [];
  let rona: Rona | undefined;
  let getar = 0;
  if (tertawa) {
    efek.push('wkwk', 'tawaair');
    getar = 0.35;
  } else if (tersenyum) efek.push('binar', 'pipimerah');
  if (marah) {
    efek.push('uap', 'marah');
    rona = { warna: [1, 0.3, 0.25], kuat: 0.45 };
  }
  if (sedih && !tertawa) {
    efek.push('airmata', 'suram');
    rona ??= { warna: [0.45, 0.55, 1], kuat: 0.3, atasSaja: true };
  }
  if (kaget) efek.push('kejut');
  if (cium) efek.push('hati');
  return { efek, rona, getar };
}
