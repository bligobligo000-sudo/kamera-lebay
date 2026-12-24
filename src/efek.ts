// Efek tempelan 2D yang menempel di wajah. Semua digambar sendiri dengan Canvas (tanpa gambar/emoji pihak lain).
import { T, keDunia, keLokal, sudutBingkai, type BingkaiWajah, type JejakWajah, type Titik } from './wajah';

export type EfekId =
  | 'airmata'
  | 'banjir'
  | 'uap'
  | 'pipimerah'
  | 'garismalu'
  | 'binar'
  | 'marah'
  | 'suram'
  | 'keringat'
  | 'hati'
  | 'matahati'
  | 'tanya'
  | 'kejut'
  | 'wkwk'
  | 'tawaair';

type Ctx = CanvasRenderingContext2D;

interface Partikel {
  jenis: 'airmata' | 'uap' | 'hati' | 'teks' | 'tetes';
  /** Untuk air mata: koordinat lokal wajah (a, b). Lainnya: piksel layar. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  umur: number;
  maks: number;
  ukuran: number;
  sisi: number;
  rot: number;
  jarak: number;
  teks?: string;
  warna?: string;
}

interface StatusEfek {
  partikel: Partikel[];
  akum: Record<string, number>;
}

const MAKS_PARTIKEL = 180;
const acak = (a: number, b: number) => a + Math.random() * (b - a);
const pilih = <X>(d: readonly X[]) => d[Math.floor(Math.random() * d.length)];
const lerp = (p: Titik, q: Titik, t: number): Titik => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
export const FONT_JUDUL = '"Baloo 2", "Arial Rounded MT Bold", system-ui, sans-serif';

function statusUntuk(j: JejakWajah): StatusEfek {
  let st = j.data.get('efek') as StatusEfek | undefined;
  if (!st) j.data.set('efek', (st = { partikel: [], akum: {} }));
  return st;
}

/** Hitung berapa partikel yang harus lahir frame ini (laju per detik, pecahan disimpan). */
function lahir(st: StatusEfek, kunci: string, laju: number, dt: number): number {
  const v = (st.akum[kunci] ?? 0) + laju * dt;
  const n = Math.floor(v);
  st.akum[kunci] = v - n;
  return st.partikel.length > MAKS_PARTIKEL ? 0 : n;
}

// ---------- bentuk dasar ----------

function jalurTetes(ctx: Ctx, r: number) {
  ctx.beginPath();
  ctx.moveTo(0, -r * 2.1);
  ctx.quadraticCurveTo(r * 1.05, -r * 0.8, r, 0);
  ctx.arc(0, 0, r, 0, Math.PI, false);
  ctx.quadraticCurveTo(-r * 1.05, -r * 0.8, 0, -r * 2.1);
  ctx.closePath();
}

function gambarTetes(ctx: Ctx, x: number, y: number, r: number, sudut: number, alfa: number, garis = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(sudut);
  ctx.globalAlpha *= alfa;
  jalurTetes(ctx, r);
  const g = ctx.createLinearGradient(0, -r * 2, 0, r);
  g.addColorStop(0, 'rgba(225,245,255,0.95)');
  g.addColorStop(1, 'rgba(95,175,255,0.9)');
  ctx.fillStyle = g;
  ctx.fill();
  if (garis) {
    ctx.lineWidth = r * 0.22;
    ctx.strokeStyle = 'rgba(25,95,185,0.9)';
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.ellipse(-r * 0.35, -r * 0.2, r * 0.22, r * 0.38, -0.4, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fill();
  ctx.restore();
}

function jalurHati(ctx: Ctx, s: number) {
  ctx.beginPath();
  ctx.moveTo(0, 0.9 * s);
  ctx.bezierCurveTo(-1.25 * s, 0.05 * s, -0.7 * s, -0.95 * s, 0, -0.35 * s);
  ctx.bezierCurveTo(0.7 * s, -0.95 * s, 1.25 * s, 0.05 * s, 0, 0.9 * s);
  ctx.closePath();
}

function gambarHati(ctx: Ctx, x: number, y: number, s: number, rot: number, warna: string, alfa: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha *= alfa;
  jalurHati(ctx, s);
  ctx.fillStyle = warna;
  ctx.fill();
  ctx.lineWidth = s * 0.16;
  ctx.strokeStyle = 'rgba(120,0,40,0.85)';
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(-s * 0.42, -s * 0.3, s * 0.16, s * 0.26, -0.6, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fill();
  ctx.restore();
}

function gambarBintang(ctx: Ctx, x: number, y: number, r: number, rot: number, alfa: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha *= alfa;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const rr = i % 2 === 0 ? r : r * 0.26;
    ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.shadowColor = 'rgba(255,235,140,0.95)';
  ctx.shadowBlur = r * 0.9;
  ctx.fillStyle = '#fffbe8';
  ctx.fill();
  ctx.restore();
}

function teksBergaris(ctx: Ctx, teks: string, x: number, y: number, ukuran: number, rot: number, isi: string, garis: string, alfa: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha *= alfa;
  ctx.font = `800 ${ukuran}px ${FONT_JUDUL}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = ukuran * 0.2;
  ctx.strokeStyle = garis;
  ctx.strokeText(teks, 0, 0);
  ctx.fillStyle = isi;
  ctx.fillText(teks, 0, 0);
  ctx.restore();
}

// ---------- efek per jenis ----------

function pipiMerah(ctx: Ctx, f: BingkaiWajah, p: Titik[], k: number, garis: boolean) {
  const sudut = sudutBingkai(f);
  for (const [pipi, tulang] of [
    [T.pipiKa, T.tulangPipiKa],
    [T.pipiKi, T.tulangPipiKi],
  ] as const) {
    const c = lerp(p[pipi], p[tulang], 0.35);
    const r = 0.13 * f.s;
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(sudut);
    ctx.scale(1, 0.62);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, `rgba(255,60,105,${0.55 * k})`);
    g.addColorStop(0.6, `rgba(255,90,130,${0.3 * k})`);
    g.addColorStop(1, 'rgba(255,110,150,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (garis) {
      const l = keLokal(f, c);
      ctx.strokeStyle = `rgba(255,255,255,${0.85 * k})`;
      ctx.lineWidth = 0.011 * f.s;
      ctx.lineCap = 'round';
      for (let i = -1; i <= 1; i++) {
        const a = keDunia(f, l.a + i * 0.035 + 0.012, l.b + 0.022);
        const b = keDunia(f, l.a + i * 0.035 - 0.012, l.b - 0.022);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }
  }
}

function garisSuram(ctx: Ctx, f: BingkaiWajah, k: number) {
  ctx.save();
  ctx.strokeStyle = `rgba(70,45,150,${0.55 * k})`;
  ctx.lineWidth = 0.011 * f.s;
  ctx.lineCap = 'round';
  for (let i = -4; i <= 4; i++) {
    const panjang = 0.22 + ((i * 7 + 20) % 3) * 0.05;
    const a = keDunia(f, i * 0.075, 0.68);
    const b = keDunia(f, i * 0.075, 0.68 - panjang);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.restore();
}

function airMata(f: BingkaiWajah, p: Titik[], st: StatusEfek, k: number, dt: number) {
  const jangkar = [lerp(p[T.kelopakBawahKa], p[T.mataLuarKa], 0.35), lerp(p[T.kelopakBawahKi], p[T.mataLuarKi], 0.35)];
  jangkar.forEach((titik, i) => {
    const n = lahir(st, `airmata${i}`, 1.1 * k, dt);
    for (let m = 0; m < n; m++) {
      const l = keLokal(f, titik);
      st.partikel.push({ jenis: 'airmata', x: l.a, y: l.b - 0.01, vx: 0, vy: 0, umur: 0, maks: 3, ukuran: acak(0.018, 0.024), sisi: Math.sign(l.a) || 1, rot: 0, jarak: 0 });
    }
  });
}

function gambarAirMata(ctx: Ctx, f: BingkaiWajah, q: Partikel, dt: number): boolean {
  q.umur += dt;
  q.jarak += (0.1 + q.umur * 0.2) * dt;
  if (q.jarak > 0.85 || q.umur > q.maks) return false;
  const pudar = Math.min(1, (0.85 - q.jarak) / 0.15);
  const ke = (u: number) => keDunia(f, q.x + q.sisi * 0.04 * Math.pow(q.jarak * u, 1.3), q.y - q.jarak * u);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineWidth = q.ukuran * 0.8 * f.s;
  ctx.strokeStyle = `rgba(175,225,255,${0.55 * pudar})`;
  ctx.beginPath();
  for (let u = 0; u <= 1.0001; u += 0.125) {
    const t = ke(u);
    if (u === 0) ctx.moveTo(t.x, t.y);
    else ctx.lineTo(t.x, t.y);
  }
  ctx.stroke();
  ctx.restore();
  const ujung = ke(1);
  gambarTetes(ctx, ujung.x, ujung.y, q.ukuran * f.s, sudutBingkai(f), pudar);
  return true;
}

function banjirAirMata(ctx: Ctx, f: BingkaiWajah, p: Titik[], st: StatusEfek, k: number, waktu: number, dt: number) {
  const sudut = sudutBingkai(f);
  for (const [bawah, luar] of [
    [T.kelopakBawahKa, T.mataLuarKa],
    [T.kelopakBawahKi, T.mataLuarKi],
  ] as const) {
    const awal = keLokal(f, lerp(p[bawah], p[luar], 0.2));
    const sisi = Math.sign(awal.a) || 1;
    const N = 18;
    const kiri: Titik[] = [];
    const kanan: Titik[] = [];
    const tengah: Titik[] = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const b = awal.b - 0.02 - u * 1.25;
      const a = awal.a + sisi * (0.03 * u + 0.05 * u * u);
      const lebar = 0.025 + 0.035 * u + 0.008 * Math.sin(u * 11 - waktu * 9);
      tengah.push(keDunia(f, a, b));
      kiri.push(keDunia(f, a - lebar, b));
      kanan.push(keDunia(f, a + lebar, b));
    }
    ctx.save();
    ctx.globalAlpha *= k;
    ctx.beginPath();
    kiri.forEach((t, i) => (i ? ctx.lineTo(t.x, t.y) : ctx.moveTo(t.x, t.y)));
    for (let i = kanan.length - 1; i >= 0; i--) ctx.lineTo(kanan[i].x, kanan[i].y);
    ctx.closePath();
    const g = ctx.createLinearGradient(tengah[0].x, tengah[0].y, tengah[N].x, tengah[N].y);
    g.addColorStop(0, 'rgba(185,232,255,0.85)');
    g.addColorStop(1, 'rgba(110,185,255,0.6)');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 0.008 * f.s;
    ctx.strokeStyle = 'rgba(40,130,220,0.55)';
    ctx.stroke();
    // Kilau air mengalir ke bawah.
    ctx.setLineDash([0.05 * f.s, 0.09 * f.s]);
    ctx.lineDashOffset = -waktu * 0.7 * f.s;
    ctx.lineWidth = 0.012 * f.s;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    tengah.forEach((t, i) => (i ? ctx.lineTo(t.x, t.y) : ctx.moveTo(t.x, t.y)));
    ctx.stroke();
    ctx.restore();
    // Tetesan yang jatuh dari ujung aliran.
    const ujung = tengah[N];
    const n = lahir(st, `banjir${bawah}`, 9 * k, dt);
    for (let m = 0; m < n; m++) {
      st.partikel.push({
        jenis: 'tetes',
        x: ujung.x + acak(-0.03, 0.03) * f.s,
        y: ujung.y,
        vx: (f.kanan.x * sisi * acak(0.1, 0.5) - f.atas.x * 0.3) * f.s,
        vy: (f.kanan.y * sisi * acak(0.1, 0.5) - f.atas.y * 0.3) * f.s,
        umur: 0,
        maks: 0.8,
        ukuran: acak(0.012, 0.022) * f.s,
        sisi,
        rot: sudut,
        jarak: 0,
      });
    }
  }
}

function tawaAir(f: BingkaiWajah, p: Titik[], st: StatusEfek, k: number, dt: number) {
  for (const sudutMata of [T.mataLuarKa, T.mataLuarKi]) {
    const c = p[sudutMata];
    const sisi = Math.sign(keLokal(f, c).a) || 1;
    const n = lahir(st, `tawa${sudutMata}`, 6 * k, dt);
    for (let m = 0; m < n; m++) {
      st.partikel.push({
        jenis: 'tetes',
        x: c.x,
        y: c.y,
        vx: (f.kanan.x * sisi * acak(0.6, 1.1) + f.atas.x * acak(0.3, 0.7)) * f.s,
        vy: (f.kanan.y * sisi * acak(0.6, 1.1) + f.atas.y * acak(0.3, 0.7)) * f.s,
        umur: 0,
        maks: 0.8,
        ukuran: acak(0.01, 0.016) * f.s,
        sisi,
        rot: 0,
        jarak: 0,
      });
    }
  }
}

function uap(f: BingkaiWajah, p: Titik[], st: StatusEfek, k: number, waktu: number, dt: number) {
  for (const tepi of [T.tepiKa, T.tepiKi]) {
    const c = p[tepi];
    const sisi = Math.sign(keLokal(f, c).a) || 1;
    const asal = { x: c.x + f.kanan.x * sisi * 0.04 * f.s, y: c.y + f.kanan.y * sisi * 0.04 * f.s };
    const n = lahir(st, `uap${tepi}`, 16 * k * (0.6 + 0.4 * Math.sin(waktu * 9)), dt);
    for (let m = 0; m < n; m++) {
      const keluar = acak(0.35, 0.6);
      const naik = acak(0.25, 0.55);
      st.partikel.push({
        jenis: 'uap',
        x: asal.x,
        y: asal.y,
        vx: (f.kanan.x * sisi * keluar + f.atas.x * naik) * f.s,
        vy: (f.kanan.y * sisi * keluar + f.atas.y * naik) * f.s,
        umur: 0,
        maks: acak(0.8, 1.2),
        ukuran: acak(0.035, 0.05) * f.s,
        sisi,
        rot: 0,
        jarak: f.s,
      });
    }
  }
}

function hatiMelayang(f: BingkaiWajah, st: StatusEfek, k: number, dt: number) {
  const n = lahir(st, 'hati', 2.6 * k, dt);
  for (let m = 0; m < n; m++) {
    const sisi = Math.random() < 0.5 ? -1 : 1;
    const c = keDunia(f, sisi * acak(0.45, 0.72), acak(0.05, 0.55));
    st.partikel.push({
      jenis: 'hati',
      x: c.x,
      y: c.y,
      vx: 0,
      vy: -acak(0.25, 0.45) * f.s,
      umur: 0,
      maks: acak(1.4, 2),
      ukuran: acak(0.04, 0.075) * f.s,
      sisi,
      rot: acak(-0.4, 0.4),
      jarak: acak(0, 6),
      warna: pilih(['#ff4f8b', '#ff6fa8', '#ff2d55', '#ff8fb8']),
    });
  }
}

function teksTawa(f: BingkaiWajah, st: StatusEfek, k: number, dt: number) {
  const n = lahir(st, 'wkwk', 1.8 * k, dt);
  for (let m = 0; m < n; m++) {
    const sisi = Math.random() < 0.5 ? -1 : 1;
    const c = keDunia(f, sisi * acak(0.55, 0.85), acak(-0.1, 0.6));
    st.partikel.push({
      jenis: 'teks',
      x: c.x,
      y: c.y,
      vx: 0,
      vy: -0.3 * f.s,
      umur: 0,
      maks: 1.4,
      ukuran: acak(0.13, 0.19) * f.s,
      sisi,
      rot: acak(-0.3, 0.3),
      jarak: 0,
      teks: pilih(['WKWK', 'WKWKWK', 'HAHAHA', 'WKWKWK!', 'WKWKWKWK']),
      warna: pilih(['#ffd23f', '#ffffff', '#7cf5ff']),
    });
  }
}

function gambarPartikel(ctx: Ctx, f: BingkaiWajah, st: StatusEfek, dt: number) {
  st.partikel = st.partikel.filter((q) => {
    if (q.jenis === 'airmata') return gambarAirMata(ctx, f, q, dt);
    q.umur += dt;
    if (q.umur > q.maks) return false;
    const u = q.umur / q.maks;
    if (q.jenis === 'tetes') {
      q.vy += 2.6 * f.s * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      gambarTetes(ctx, q.x, q.y, q.ukuran, Math.atan2(q.vy, q.vx) + Math.PI / 2, 1 - u);
    } else if (q.jenis === 'uap') {
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.vx *= 0.985;
      q.vy *= 0.985;
      const r = q.ukuran * (1 + u * 3.2);
      const g = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, r);
      g.addColorStop(0, `rgba(255,255,255,${0.8 * (1 - u)})`);
      g.addColorStop(0.6, `rgba(240,240,245,${0.4 * (1 - u)})`);
      g.addColorStop(1, 'rgba(235,235,240,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(q.x, q.y, r, 0, Math.PI * 2);
      ctx.fill();
    } else if (q.jenis === 'hati') {
      q.y += q.vy * dt;
      const goyang = Math.sin(q.umur * 3 + q.jarak) * 0.04 * f.s;
      const muncul = Math.min(1, q.umur / 0.2);
      gambarHati(ctx, q.x + goyang, q.y, q.ukuran * muncul, q.rot + Math.sin(q.umur * 2 + q.jarak) * 0.2, q.warna!, 1 - Math.max(0, u - 0.6) / 0.4);
    } else if (q.jenis === 'teks') {
      q.y += q.vy * dt;
      const pop = q.umur < 0.12 ? 0.5 + (q.umur / 0.12) * 0.65 : q.umur < 0.22 ? 1.15 - ((q.umur - 0.12) / 0.1) * 0.15 : 1;
      teksBergaris(ctx, q.teks!, q.x, q.y, q.ukuran * pop, q.rot, q.warna!, '#3a1458', 1 - Math.max(0, u - 0.65) / 0.35);
    }
    return true;
  });
}

function mataBerbinar(ctx: Ctx, f: BingkaiWajah, p: Titik[], k: number, waktu: number) {
  const pusat = p.length > T.irisKi ? [p[T.irisKa], p[T.irisKi]] : [lerp(p[T.mataLuarKa], p[T.mataDalamKa], 0.5), lerp(p[T.mataLuarKi], p[T.mataDalamKi], 0.5)];
  pusat.forEach((c, i) => {
    const denyut = 1 + 0.18 * Math.sin(waktu * 7 + i);
    gambarBintang(ctx, c.x, c.y, 0.062 * f.s * denyut, waktu * 1.4 + i, k);
    for (let m = 0; m < 3; m++) {
      const l = keLokal(f, c);
      const t = keDunia(f, l.a + [0.07, -0.05, 0.02][m] * (i ? 1 : -1), l.b + [0.06, 0.07, -0.06][m]);
      const kedip = 0.5 + 0.5 * Math.sin(waktu * 6 + m * 2.1 + i);
      gambarBintang(ctx, t.x, t.y, 0.022 * f.s * (0.6 + kedip * 0.6), waktu * -2 + m, k * kedip);
    }
  });
}

function mataHati(ctx: Ctx, f: BingkaiWajah, p: Titik[], k: number, waktu: number) {
  for (const [atas, bawah, luar, dalam] of [
    [T.kelopakAtasKa, T.kelopakBawahKa, T.mataLuarKa, T.mataDalamKa],
    [T.kelopakAtasKi, T.kelopakBawahKi, T.mataLuarKi, T.mataDalamKi],
  ] as const) {
    const c = lerp(lerp(p[atas], p[bawah], 0.5), lerp(p[luar], p[dalam], 0.5), 0.5);
    const denyut = 1 + 0.12 * Math.sin(waktu * 8);
    gambarHati(ctx, c.x, c.y, 0.085 * f.s * denyut, sudutBingkai(f), '#ff2d55', 0.95 * k);
  }
}

function tandaMarah(ctx: Ctx, f: BingkaiWajah, k: number, waktu: number) {
  const c = keDunia(f, 0.3, 0.56);
  const ukuran = 0.17 * f.s * (1 + 0.13 * Math.sin(waktu * 12));
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(sudutBingkai(f) + 0.15);
  ctx.scale(ukuran, ukuran);
  ctx.globalAlpha *= k;
  ctx.lineCap = 'round';
  for (const [lebar, warna] of [
    [0.2, '#6a0000'],
    [0.12, '#ff2a2a'],
  ] as const) {
    ctx.lineWidth = lebar;
    ctx.strokeStyle = warna;
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 2);
      ctx.beginPath();
      ctx.moveTo(0.1, 0.5);
      ctx.quadraticCurveTo(0.12, 0.12, 0.5, 0.1);
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();
}

function keringat(ctx: Ctx, f: BingkaiWajah, k: number, waktu: number) {
  const fase = (waktu * 0.45) % 1;
  const c = keDunia(f, -0.43, 0.46 - fase * 0.14);
  gambarTetes(ctx, c.x, c.y, 0.034 * f.s, sudutBingkai(f), k * (fase < 0.85 ? 1 : (1 - fase) / 0.15), true);
}

function tandaTanya(ctx: Ctx, f: BingkaiWajah, k: number, waktu: number) {
  // Satu di atas kepala, dua di samping (supaya tetap terlihat walau kepala dekat tepi atas layar).
  const posisi: [number, number, number][] = [
    [-0.62, 0.5, 0.9],
    [0.05, 0.92, 1.15],
    [0.64, 0.58, 1.0],
  ];
  posisi.forEach(([a, b, ukuran], i) => {
    const c = keDunia(f, a, b + Math.sin(waktu * 3 + i * 1.7) * 0.03);
    teksBergaris(ctx, '?', c.x, c.y, 0.2 * f.s * ukuran, sudutBingkai(f) + Math.sin(waktu * 2 + i) * 0.25, '#ffd23f', '#2b1a00', k);
  });
}

function garisKejut(ctx: Ctx, f: BingkaiWajah, k: number, waktu: number) {
  const pusat = keDunia(f, 0, 0.08);
  const bingkai = Math.floor(waktu * 14);
  const sudut = sudutBingkai(f);
  ctx.save();
  ctx.globalAlpha *= k;
  ctx.lineCap = 'round';
  for (const [lebar, warna] of [
    [0.032, 'rgba(20,10,30,0.9)'],
    [0.016, '#ffffff'],
  ] as const) {
    ctx.lineWidth = lebar * f.s;
    ctx.strokeStyle = warna;
    for (let i = 0; i < 22; i++) {
      const acakTetap = Math.sin(i * 12.9898 + bingkai * 78.233) * 43758.5453;
      const r = acakTetap - Math.floor(acakTetap);
      const a = (i / 22) * Math.PI * 2 + r * 0.12;
      const r0 = 0.78 + r * 0.08;
      const r1 = r0 + 0.14 + r * 0.16;
      const ex = Math.cos(a);
      const ey = Math.sin(a) * 1.25;
      ctx.beginPath();
      ctx.moveTo(pusat.x + (ex * Math.cos(sudut) - ey * Math.sin(sudut)) * r0 * f.s, pusat.y + (ex * Math.sin(sudut) + ey * Math.cos(sudut)) * r0 * f.s);
      ctx.lineTo(pusat.x + (ex * Math.cos(sudut) - ey * Math.sin(sudut)) * r1 * f.s, pusat.y + (ex * Math.sin(sudut) + ey * Math.cos(sudut)) * r1 * f.s);
      ctx.stroke();
    }
  }
  ctx.restore();
  const seru = keDunia(f, 0.05, 1.05);
  teksBergaris(ctx, '!', seru.x, seru.y, 0.3 * f.s * (1 + 0.1 * Math.sin(waktu * 16)), sudut, '#ff3b3b', '#2b0000', k);
}

/** Gambar semua efek aktif untuk satu wajah. `aktif` = efek → kekuatan (0..1). */
export function gambarEfekWajah(ctx: Ctx, j: JejakWajah, aktif: Map<EfekId, number>, waktu: number, dt: number) {
  const st = statusUntuk(j);
  const f = j.bingkai;
  const p = j.titik;
  const k = (id: EfekId) => aktif.get(id) ?? 0;

  // Lapisan bawah (menempel di kulit).
  if (k('pipimerah') || k('garismalu')) pipiMerah(ctx, f, p, Math.max(k('pipimerah'), k('garismalu')), k('garismalu') > 0);
  if (k('suram')) garisSuram(ctx, f, k('suram'));
  if (k('banjir')) banjirAirMata(ctx, f, p, st, k('banjir'), waktu, dt);
  if (k('airmata')) airMata(f, p, st, k('airmata'), dt);
  if (k('tawaair')) tawaAir(f, p, st, k('tawaair'), dt);
  if (k('uap')) uap(f, p, st, k('uap'), waktu, dt);
  if (k('hati')) hatiMelayang(f, st, k('hati'), dt);
  if (k('wkwk')) teksTawa(f, st, k('wkwk'), dt);

  // Lapisan tengah.
  if (k('matahati')) mataHati(ctx, f, p, k('matahati'), waktu);
  if (k('binar')) mataBerbinar(ctx, f, p, k('binar'), waktu);
  if (k('keringat')) keringat(ctx, f, k('keringat'), waktu);
  if (k('marah')) tandaMarah(ctx, f, k('marah'), waktu);

  // Partikel tetap digambar sampai habis walau efeknya baru dimatikan.
  gambarPartikel(ctx, f, st, dt);

  // Lapisan atas.
  if (k('kejut')) garisKejut(ctx, f, k('kejut'), waktu);
  if (k('tanya')) tandaTanya(ctx, f, k('tanya'), waktu);
}
