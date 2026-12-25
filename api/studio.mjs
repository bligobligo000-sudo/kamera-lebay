// Server Studio AI (Vercel Function). Tugasnya: menyimpan kunci fal.ai, membatasi jatah
// harian, dan hanya meneruskan pilihan yang tersedia di _studio/preset.mjs.
//   GET  /api/studio/info            → pilihan, jatah, status siap
//   POST /api/studio/unggah          → alamat unggah langsung ke penyimpanan fal
//   POST /api/studio/kirim           → mulai pekerjaan AI
//   GET  /api/studio/status?id=...   → status & hasil

import { createHash, randomBytes } from 'node:crypto';
import { BAJU, EKSPRESI, cariBaju, cariEkspresi, perintahFoto, perintahVideo } from './_studio/preset.mjs';
import { masukanFoto, masukanVideo, modelDipakai, perkiraanBiaya, urlHasil } from './_studio/model.mjs';
import { durasiMp4 } from './_studio/mp4.mjs';
import { buatPenyimpanan } from './_studio/simpan.mjs';

const FAL_REST = 'https://rest.fal.ai';
const FAL_ANTRE = 'https://queue.fal.run';
const HARI = 86400;

const ASAL_TETAP = ['https://bligobligo000-sudo.github.io'];
const POLA_ASAL = [/^https:\/\/kamera-lebay[a-z0-9-]*\.vercel\.app$/, /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/];

const TIPE = {
  foto: { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' },
  video: { 'video/mp4': 'mp4' },
};
const UKURAN_MAKS = { foto: 10 * 1024 * 1024, video: 80 * 1024 * 1024 };

class Galat extends Error {
  constructor(status, pesan) {
    super(pesan);
    this.status = status;
  }
}

function angkaEnv(env, nama, bawaan) {
  const n = Number(env[nama]);
  return Number.isFinite(n) && n >= 0 && env[nama] !== '' && env[nama] != null ? n : bawaan;
}

function aturan(env) {
  return {
    foto: { perOrang: angkaEnv(env, 'STUDIO_FOTO_PER_ORANG', 5), perHari: angkaEnv(env, 'STUDIO_FOTO_PER_HARI', 100) },
    video: { perOrang: angkaEnv(env, 'STUDIO_VIDEO_PER_ORANG', 1), perHari: angkaEnv(env, 'STUDIO_VIDEO_PER_HARI', 10) },
    videoMaksDetik: angkaEnv(env, 'STUDIO_VIDEO_MAKS_DETIK', 5),
  };
}

function asalDiizinkan(asal, env) {
  if (!asal) return false;
  const tambahan = (env.STUDIO_ASAL || '').split(',').map((s) => s.trim()).filter(Boolean);
  return ASAL_TETAP.includes(asal) || tambahan.includes(asal) || POLA_ASAL.some((p) => p.test(asal));
}

function kepalaCors(asal, env) {
  if (!asalDiizinkan(asal, env)) return {};
  return {
    'Access-Control-Allow-Origin': asal,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function json(data, status, cors) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...cors },
  });
}

const hariWib = () => new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
const sidik = (teks) => createHash('sha256').update(teks).digest('hex').slice(0, 24);

function ipPengguna(request) {
  const h = request.headers;
  return (h.get('x-real-ip') || (h.get('x-forwarded-for') || '').split(',')[0] || 'tanpa-ip').trim();
}

function kunciJatah(jenis, request, env) {
  const hari = hariWib();
  const orang = sidik(`${env.STUDIO_GARAM || 'kamera-lebay'}|${ipPengguna(request)}`);
  return { orang: `kl:jatah:${hari}:${jenis}:${orang}`, semua: `kl:jatah:${hari}:${jenis}` };
}

async function bacaJson(request) {
  try {
    return await request.json();
  } catch {
    throw new Galat(400, 'Permintaan tidak bisa dibaca.');
  }
}

async function panggilFal(ambil, env, url, init = {}) {
  const res = await ambil(url, {
    ...init,
    headers: { Authorization: `Key ${env.FAL_KEY}`, 'Content-Type': 'application/json', ...init.headers },
  });
  const teks = await res.text();
  let data = null;
  try {
    data = teks ? JSON.parse(teks) : null;
  } catch {
    data = { mentah: teks.slice(0, 300) };
  }
  return { ok: res.ok, status: res.status, data };
}

/** Pesan ramah dari galat fal (validasi 422, filter keamanan, dll.). */
function pesanGagalFal(data) {
  const teks = JSON.stringify(data ?? '').toLowerCase();
  if (/(safety|nsfw|content.?policy|moderat|flagged|inappropriate)/.test(teks)) {
    return 'Ditolak filter keamanan AI. Coba foto/video lain yang wajahnya jelas.';
  }
  if (/(duration|too long|too short|frames)/.test(teks)) return 'Durasi video tidak diterima AI. Coba potongan lain.';
  if (/(balance|credit|insufficient|payment|billing|exhausted)/.test(teks)) {
    return 'Studio sedang istirahat (saldo AI habis). Coba lagi nanti.';
  }
  return 'AI gagal memproses. Coba lagi dengan foto/video lain.';
}

async function aksiInfo(request, ctx) {
  const { env, simpan } = ctx;
  const atur = aturan(env);
  const siap = Boolean(env.FAL_KEY && simpan);
  const jatah = { foto: null, video: null };
  if (siap) {
    const kf = kunciJatah('foto', request, env);
    const kv = kunciJatah('video', request, env);
    const [fo, fs, vo, vs] = await simpan.angka([kf.orang, kf.semua, kv.orang, kv.semua]);
    jatah.foto = Math.max(0, Math.min(atur.foto.perOrang - fo, atur.foto.perHari - fs));
    jatah.video = Math.max(0, Math.min(atur.video.perOrang - vo, atur.video.perHari - vs));
  }
  return {
    siap,
    foto: { aktif: siap && atur.foto.perOrang > 0, perOrang: atur.foto.perOrang, sisa: jatah.foto },
    video: {
      aktif: siap && atur.video.perOrang > 0,
      perOrang: atur.video.perOrang,
      sisa: jatah.video,
      maksDetik: atur.videoMaksDetik,
    },
    ekspresi: EKSPRESI.map(({ id, label, ikon }) => ({ id, label, ikon })),
    baju: BAJU.map(({ id, label, ikon }) => ({ id, label, ikon })),
  };
}

function wajibSiap(ctx) {
  if (!ctx.env.FAL_KEY || !ctx.simpan) throw new Galat(503, 'Studio AI belum aktif. Coba lagi nanti.');
}

async function aksiUnggah(request, ctx) {
  wajibSiap(ctx);
  const { env, simpan, ambil } = ctx;
  const { jenis, tipe, ukuran } = await bacaJson(request);
  const ekstensi = TIPE[jenis]?.[tipe];
  if (!ekstensi) throw new Galat(400, jenis === 'video' ? 'Video harus berformat MP4.' : 'Format foto tidak didukung.');
  if (!(ukuran > 0) || ukuran > UKURAN_MAKS[jenis]) throw new Galat(413, 'Berkas terlalu besar.');

  const atur = aturan(env)[jenis];
  const k = kunciJatah(jenis, request, env);
  const [orang, semua] = await simpan.angka([k.orang, k.semua]);
  if (orang >= atur.perOrang) throw new Galat(429, `Jatah ${jenis} kamu hari ini sudah habis. Besok bisa lagi ya!`);
  if (semua >= atur.perHari) throw new Galat(429, 'Jatah Studio hari ini sudah habis untuk semua orang. Besok bisa lagi ya!');

  const nama = `kl-${Date.now()}-${randomBytes(6).toString('hex')}.${ekstensi}`;
  const res = await panggilFal(ambil, env, `${FAL_REST}/storage/upload/initiate?storage_type=fal-cdn-v3`, {
    method: 'POST',
    // Berkas asli pengguna dihapus otomatis setelah 1 hari.
    headers: { 'X-Fal-Object-Lifecycle': JSON.stringify({ expiration_duration_seconds: HARI }) },
    body: JSON.stringify({ content_type: tipe, file_name: nama }),
  });
  if (!res.ok || !res.data?.upload_url || !res.data?.file_url) {
    console.error('unggah gagal', res.status, res.data);
    throw new Galat(502, 'Tempat unggah sedang bermasalah. Coba lagi sebentar.');
  }
  await simpan.taruh(`kl:berkas:${sidik(res.data.file_url)}`, { jenis }, HARI);
  return { uploadUrl: res.data.upload_url, fileUrl: res.data.file_url };
}

async function aksiKirim(request, ctx) {
  wajibSiap(ctx);
  const { env, simpan, ambil } = ctx;
  const masukan = await bacaJson(request);
  const { jenis, berkas, setuju } = masukan;
  if (jenis !== 'foto' && jenis !== 'video') throw new Galat(400, 'Jenis tidak dikenal.');
  if (setuju !== true) throw new Galat(400, 'Centang dulu persetujuan penggunaan.');
  const ekspresi = masukan.ekspresi ? cariEkspresi(masukan.ekspresi) : null;
  const baju = masukan.baju ? cariBaju(masukan.baju) : null;
  if ((masukan.ekspresi && !ekspresi) || (masukan.baju && !baju)) throw new Galat(400, 'Pilihan tidak dikenal.');
  if (!ekspresi && !baju) throw new Galat(400, 'Pilih ekspresi atau baju dulu.');
  if (jenis === 'video' && ekspresi && baju) throw new Galat(400, 'Untuk video, pilih satu saja: ekspresi atau baju.');

  const catatan = typeof berkas === 'string' ? await simpan.baca(`kl:berkas:${sidik(berkas)}`) : null;
  if (!catatan || catatan.jenis !== jenis) throw new Galat(400, 'Berkas tidak dikenal. Unggah ulang ya.');

  const atur = aturan(env);
  const model = modelDipakai(env);
  let namaModel;
  let badan;
  let detik = 0;
  if (jenis === 'foto') {
    namaModel = model.foto;
    badan = masukanFoto(namaModel, perintahFoto(ekspresi, baju), berkas);
  } else {
    detik = await durasiMp4(berkas, ambil).catch(() => null);
    if (detik == null) throw new Galat(400, 'Video harus berformat MP4. Unggah ulang ya.');
    if (detik > atur.videoMaksDetik + 0.6) throw new Galat(400, `Video maksimal ${atur.videoMaksDetik} detik.`);
    namaModel = baju ? model.videoBaju : model.videoEkspresi;
    badan = masukanVideo(namaModel, perintahVideo(ekspresi, baju), berkas);
  }

  const k = kunciJatah(jenis, request, env);
  const [orang, semua] = await simpan.tambah([k.orang, k.semua], 2 * HARI);
  if (orang > atur[jenis].perOrang || semua > atur[jenis].perHari) {
    await simpan.kurangi([k.orang, k.semua]);
    throw new Galat(
      429,
      orang > atur[jenis].perOrang
        ? `Jatah ${jenis} kamu hari ini sudah habis. Besok bisa lagi ya!`
        : 'Jatah Studio hari ini sudah habis untuk semua orang. Besok bisa lagi ya!',
    );
  }

  let res;
  try {
    res = await panggilFal(ambil, env, `${FAL_ANTRE}/${namaModel}`, {
      method: 'POST',
      // Hasil AI disimpan 7 hari lalu dihapus otomatis.
      headers: { 'X-Fal-Object-Lifecycle-Preference': JSON.stringify({ expiration_duration_seconds: 7 * HARI }) },
      body: JSON.stringify(badan),
    });
  } catch (e) {
    res = { ok: false, status: 0, data: { galat: String(e) } };
  }
  if (!res.ok || !res.data?.request_id) {
    await simpan.kurangi([k.orang, k.semua]);
    console.error('kirim gagal', namaModel, res.status, res.data);
    throw new Galat(502, pesanGagalFal(res.data));
  }

  const id = res.data.request_id;
  await simpan.taruh(
    `kl:kerja:${id}`,
    {
      jenis,
      model: namaModel,
      statusUrl: res.data.status_url,
      responseUrl: res.data.response_url,
      jatah: [k.orang, k.semua],
      mulai: Date.now(),
      detik,
      biaya: perkiraanBiaya(namaModel, detik),
    },
    8 * HARI,
  );
  return { id, perkiraanDetik: jenis === 'foto' ? 20 : 150 };
}

async function aksiStatus(request, ctx) {
  const { env, simpan, ambil } = ctx;
  if (!simpan || !env.FAL_KEY) throw new Galat(503, 'Studio AI belum aktif.');
  const id = new URL(request.url).searchParams.get('id') || '';
  if (!/^[A-Za-z0-9-]{8,80}$/.test(id)) throw new Galat(400, 'Kode pekerjaan tidak sah.');
  const kunci = `kl:kerja:${id}`;
  const kerja = await simpan.baca(kunci);
  if (!kerja) throw new Galat(404, 'Pekerjaan tidak ditemukan atau sudah kedaluwarsa.');
  if (kerja.hasil) return { status: 'selesai', hasil: kerja.hasil, jenis: kerja.jenis };
  if (kerja.gagal) return { status: 'gagal', pesan: kerja.gagal, jenis: kerja.jenis };

  const st = await panggilFal(ambil, env, kerja.statusUrl, { method: 'GET' });
  if (!st.ok) {
    console.error('status gagal', st.status, st.data);
    return { status: 'proses', jenis: kerja.jenis, detikBerjalan: Math.round((Date.now() - kerja.mulai) / 1000) };
  }
  const berjalan = Math.round((Date.now() - kerja.mulai) / 1000);
  if (st.data.status === 'IN_QUEUE') {
    return { status: 'antre', posisi: st.data.queue_position ?? null, jenis: kerja.jenis, detikBerjalan: berjalan };
  }
  if (st.data.status !== 'COMPLETED') return { status: 'proses', jenis: kerja.jenis, detikBerjalan: berjalan };

  const r = st.data.error ? { ok: false, data: st.data } : await panggilFal(ambil, env, kerja.responseUrl, { method: 'GET' });
  const hasil = r.ok ? urlHasil(r.data) : null;
  if (hasil) {
    await simpan.taruh(kunci, { ...kerja, hasil, selesai: Date.now() }, 8 * HARI);
    return { status: 'selesai', hasil, jenis: kerja.jenis };
  }
  console.error('hasil gagal', kerja.model, r.status, r.data);
  const pesan = pesanGagalFal(r.data);
  // fal tidak menagih pekerjaan gagal, jadi jatahnya dikembalikan.
  await simpan.kurangi(kerja.jatah);
  await simpan.taruh(kunci, { ...kerja, gagal: pesan, selesai: Date.now() }, 8 * HARI);
  return { status: 'gagal', pesan, jenis: kerja.jenis };
}

const AKSI = {
  GET: { info: aksiInfo, status: aksiStatus },
  POST: { unggah: aksiUnggah, kirim: aksiKirim },
};

/** Inti yang bisa diuji: env & fetch disuntikkan. */
export async function tangani(request, { env = process.env, ambil = fetch } = {}) {
  const asal = request.headers.get('origin');
  const cors = kepalaCors(asal, env);
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

  const url = new URL(request.url);
  const aksi = url.searchParams.get('aksi') || url.pathname.split('/').filter(Boolean).pop();
  const fungsi = AKSI[request.method]?.[aksi];
  if (!fungsi) return json({ pesan: 'Tidak ditemukan.' }, 404, cors);
  if (request.method === 'POST' && asal && !asalDiizinkan(asal, env)) {
    return json({ pesan: 'Asal permintaan tidak diizinkan.' }, 403, cors);
  }
  try {
    const simpan = buatPenyimpanan(env, ambil);
    return json(await fungsi(request, { env, simpan, ambil }), 200, cors);
  } catch (e) {
    if (e instanceof Galat) return json({ pesan: e.message }, e.status, cors);
    console.error('studio', aksi, e);
    return json({ pesan: 'Server Studio sedang bermasalah. Coba lagi sebentar.' }, 500, cors);
  }
}

export const GET = (request) => tangani(request);
export const POST = (request) => tangani(request);
export const OPTIONS = (request) => tangani(request);
