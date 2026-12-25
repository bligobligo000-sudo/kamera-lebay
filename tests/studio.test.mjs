import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { tangani } from '../api/studio.mjs';
import { durasiDariMoov } from '../api/_studio/mp4.mjs';
import { buatFalTiruan } from '../scripts/fal-tiruan.mjs';

const ASAL = 'https://bligobligo000-sudo.github.io';
const ENV = { FAL_KEY: 'tiruan', STUDIO_SIMPAN: 'memori' };

let fal;
beforeEach(() => {
  globalThis.__studioMemori = new Map();
  fal = buatFalTiruan();
});

function minta(metode, jalur, badan, { ip = '1.2.3.4', asal = ASAL } = {}) {
  const headers = { 'x-real-ip': ip };
  if (asal) headers.origin = asal;
  if (badan) headers['content-type'] = 'application/json';
  return new Request(`https://kamera-lebay.vercel.app/api/studio/${jalur}`, {
    method: metode,
    headers,
    body: badan ? JSON.stringify(badan) : undefined,
  });
}

async function panggil(metode, jalur, badan, opsi = {}, env = ENV) {
  const res = await tangani(minta(metode, jalur, badan, opsi), { env, ambil: fal.ambil });
  return { status: res.status, data: await res.json().catch(() => null), res };
}

/** MP4 kecil yang sah secara struktur: ftyp + moov/mvhd (+ mdat) dengan durasi tertentu. */
function mp4Contoh(detik, { moovDiAkhir = false } = {}) {
  const kotak = (jenis, isi) => {
    const b = new Uint8Array(8 + isi.length);
    new DataView(b.buffer).setUint32(0, b.length);
    b.set(new TextEncoder().encode(jenis), 4);
    b.set(isi, 8);
    return b;
  };
  const mvhd = new Uint8Array(100);
  const v = new DataView(mvhd.buffer);
  v.setUint32(12, 1000); // timescale
  v.setUint32(16, Math.round(detik * 1000)); // duration
  const ftyp = kotak('ftyp', new TextEncoder().encode('isom\0\0\0\0isomavc1'));
  const moov = kotak('moov', kotak('mvhd', mvhd));
  const mdat = kotak('mdat', new Uint8Array(5000));
  const bagian = moovDiAkhir ? [ftyp, mdat, moov] : [ftyp, moov, mdat];
  const semua = new Uint8Array(bagian.reduce((n, b) => n + b.length, 0));
  let pos = 0;
  for (const b of bagian) {
    semua.set(b, pos);
    pos += b.length;
  }
  return semua;
}

async function unggah(jenis, tipe, data, opsi) {
  const r = await panggil('POST', 'unggah', { jenis, tipe, ukuran: data.length }, opsi);
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const put = await fal.ambil(r.data.uploadUrl, { method: 'PUT', body: data, headers: { 'Content-Type': tipe } });
  assert.equal(put.status, 200);
  return { berkas: r.data.fileUrl, tiket: r.data.tiket };
}

async function tungguSelesai(id) {
  for (let i = 0; i < 10; i++) {
    const r = await panggil('GET', `status?id=${encodeURIComponent(id)}`);
    assert.equal(r.status, 200);
    if (r.data.status === 'selesai' || r.data.status === 'gagal') return r.data;
  }
  throw new Error('tidak selesai');
}

test('belum aktif tanpa kunci fal', async () => {
  const r = await panggil('GET', 'info', null, {}, { STUDIO_SIMPAN: 'memori' });
  assert.equal(r.status, 200);
  assert.equal(r.data.siap, false);
  assert.ok(r.data.ekspresi.length >= 8 && r.data.baju.length >= 8);
  assert.equal(r.data.ekspresi[0].perintah, undefined, 'perintah tidak boleh bocor ke peramban');
  const k = await panggil('POST', 'kirim', { jenis: 'foto' }, {}, { STUDIO_SIMPAN: 'memori' });
  assert.equal(k.status, 503);
});

test('alur foto lengkap: unggah → kirim → antre → selesai', async () => {
  const u = await unggah('foto', 'image/jpeg', new Uint8Array(2000));
  const k = await panggil('POST', 'kirim', { jenis: 'foto', ...u, ekspresi: 'menangis', baju: 'batik', setuju: true });
  assert.equal(k.status, 200, JSON.stringify(k.data));

  const kirimKeFal = fal.log.find((l) => l.metode === 'POST' && l.url.startsWith('https://queue.fal.run/'));
  assert.equal(kirimKeFal.url, 'https://queue.fal.run/fal-ai/nano-banana/edit');
  const badan = JSON.parse(kirimKeFal.badan);
  assert.deepEqual(badan.image_urls, [u.berkas]);
  assert.match(badan.prompt, /tears streaming/);
  assert.match(badan.prompt, /batik/);
  assert.match(badan.prompt, /same real person/);
  assert.match(kirimKeFal.kepala['x-fal-object-lifecycle-preference'], /604800/);

  const pertama = await panggil('GET', `status?id=${encodeURIComponent(k.data.id)}`);
  assert.equal(pertama.data.status, 'antre');
  const hasil = await tungguSelesai(k.data.id);
  assert.equal(hasil.status, 'selesai');
  assert.equal(hasil.hasil.url, u.berkas);
  assert.equal(hasil.hasil.tipe, 'foto');

  const info = await panggil('GET', 'info');
  assert.equal(info.data.foto.sisa, 4);
});

test('jatah foto per orang habis setelah 5, orang lain masih bisa', async () => {
  for (let i = 0; i < 5; i++) {
    const u = await unggah('foto', 'image/jpeg', new Uint8Array(100));
    const k = await panggil('POST', 'kirim', { jenis: 'foto', ...u, ekspresi: 'senyum', setuju: true });
    assert.equal(k.status, 200);
  }
  const ditolak = await panggil('POST', 'unggah', { jenis: 'foto', tipe: 'image/jpeg', ukuran: 100 });
  assert.equal(ditolak.status, 429);
  assert.match(ditolak.data.pesan, /habis/);
  const lain = await panggil('POST', 'unggah', { jenis: 'foto', tipe: 'image/jpeg', ukuran: 100 }, { ip: '9.9.9.9' });
  assert.equal(lain.status, 200);
});

test('pekerjaan gagal mengembalikan jatah dan memberi pesan ramah', async () => {
  fal = buatFalTiruan({ gagal: { detail: [{ msg: 'Content flagged by safety checker' }] } });
  const u = await unggah('foto', 'image/png', new Uint8Array(100));
  const k = await panggil('POST', 'kirim', { jenis: 'foto', ...u, baju: 'jas', setuju: true });
  const hasil = await tungguSelesai(k.data.id);
  assert.equal(hasil.status, 'gagal');
  assert.match(hasil.pesan, /filter keamanan/);
  const info = await panggil('GET', 'info');
  assert.equal(info.data.foto.sisa, 5);
});

test('video: durasi diperiksa dari MP4, satu pilihan saja', async () => {
  const pendek = await unggah('video', 'video/mp4', mp4Contoh(4.9));
  const dua = await panggil('POST', 'kirim', { jenis: 'video', ...pendek, ekspresi: 'senyum', baju: 'jas', setuju: true });
  assert.equal(dua.status, 400);

  const k = await panggil('POST', 'kirim', { jenis: 'video', ...pendek, baju: 'pahlawan', setuju: true });
  assert.equal(k.status, 200, JSON.stringify(k.data));
  const kirimKeFal = fal.log.find((l) => l.metode === 'POST' && l.url.startsWith('https://queue.fal.run/'));
  assert.equal(kirimKeFal.url, 'https://queue.fal.run/decart/lucy-edit/pro');
  const badan = JSON.parse(kirimKeFal.badan);
  assert.equal(badan.video_url, pendek.berkas);
  assert.equal(badan.resolution, '720p');
  assert.match(badan.prompt, /^Change the person's clothing to a blue superhero costume/);
  const hasil = await tungguSelesai(k.data.id);
  assert.equal(hasil.hasil.tipe, 'video');
});

test('video terlalu panjang atau bukan MP4 ditolak sebelum jatah terpakai', async () => {
  const panjang = await unggah('video', 'video/mp4', mp4Contoh(9, { moovDiAkhir: true }), { ip: '5.5.5.5' });
  const r = await panggil('POST', 'kirim', { jenis: 'video', ...panjang, ekspresi: 'kaget', setuju: true }, { ip: '5.5.5.5' });
  assert.equal(r.status, 400);
  assert.match(r.data.pesan, /maksimal 5 detik/);

  const palsu = await unggah('video', 'video/mp4', new Uint8Array(400).fill(7), { ip: '5.5.5.5' });
  const r2 = await panggil('POST', 'kirim', { jenis: 'video', ...palsu, ekspresi: 'kaget', setuju: true }, { ip: '5.5.5.5' });
  assert.equal(r2.status, 400);
  assert.match(r2.data.pesan, /MP4/);

  const info = await panggil('GET', 'info', null, { ip: '5.5.5.5' });
  assert.equal(info.data.video.sisa, 1);
});

test('jatah dikembalikan sekali saja walau status gagal ditanya berulang', async () => {
  fal = buatFalTiruan({ gagal: { detail: 'something failed' } });
  const u = await unggah('foto', 'image/jpeg', new Uint8Array(100));
  const k = await panggil('POST', 'kirim', { jenis: 'foto', ...u, ekspresi: 'kaget', setuju: true });
  await tungguSelesai(k.data.id);
  for (let i = 0; i < 3; i++) await panggil('GET', `status?id=${encodeURIComponent(k.data.id)}`);
  const info = await panggil('GET', 'info');
  assert.equal(info.data.foto.sisa, 5);
  const salah = await panggil('GET', 'status?id=bukan.tiket');
  assert.equal(salah.status, 404);
});

test('durasi dibaca juga dari mvhd versi 1', () => {
  const isi = new Uint8Array(8 + 120);
  const v = new DataView(isi.buffer);
  v.setUint32(0, isi.length);
  isi.set(new TextEncoder().encode('mvhd'), 4);
  isi[8] = 1;
  v.setUint32(8 + 20, 600);
  v.setBigUint64(8 + 24, 1800n);
  assert.equal(durasiDariMoov(isi), 3);
});

test('menolak berkas yang tidak diunggah lewat Studio, pilihan asing, dan tanpa persetujuan', async () => {
  const asing = await panggil('POST', 'kirim', {
    jenis: 'foto',
    berkas: 'https://contoh.com/foto.jpg',
    ekspresi: 'senyum',
    setuju: true,
  });
  assert.equal(asing.status, 400);
  const asli = await unggah('foto', 'image/jpeg', new Uint8Array(100));
  const tukar = await panggil('POST', 'kirim', { jenis: 'foto', berkas: 'https://contoh.com/lain.jpg', tiket: asli.tiket, ekspresi: 'senyum', setuju: true });
  assert.equal(tukar.status, 400, 'tiket hanya berlaku untuk berkasnya sendiri');
  const [isi] = asli.tiket.split('.');
  const palsu = await panggil('POST', 'kirim', { jenis: 'foto', ...asli, tiket: `${isi}.AAAA`, ekspresi: 'senyum', setuju: true });
  assert.equal(palsu.status, 400, 'tanda tangan palsu ditolak');
  const u = await unggah('foto', 'image/jpeg', new Uint8Array(100));
  const pilihan = await panggil('POST', 'kirim', { jenis: 'foto', ...u, baju: 'tanpa-baju', setuju: true });
  assert.equal(pilihan.status, 400);
  const tanpaSetuju = await panggil('POST', 'kirim', { jenis: 'foto', ...u, ekspresi: 'senyum' });
  assert.equal(tanpaSetuju.status, 400);
  const kosong = await panggil('POST', 'kirim', { jenis: 'foto', ...u, setuju: true });
  assert.equal(kosong.status, 400);
  assert.equal(fal.log.filter((l) => l.url.startsWith('https://queue.fal.run/')).length, 0);
});

test('CORS: asal resmi diizinkan, situs lain ditolak', async () => {
  const ok = await panggil('GET', 'info');
  assert.equal(ok.res.headers.get('access-control-allow-origin'), ASAL);
  const pre = await tangani(minta('OPTIONS', 'kirim', null), { env: ENV, ambil: fal.ambil });
  assert.equal(pre.status, 204);
  const lain = await panggil('POST', 'unggah', { jenis: 'foto', tipe: 'image/jpeg', ukuran: 10 }, { asal: 'https://jahat.example' });
  assert.equal(lain.status, 403);
  assert.equal(lain.res.headers.get('access-control-allow-origin'), null);
});

test('format dan ukuran unggahan dibatasi', async () => {
  const gif = await panggil('POST', 'unggah', { jenis: 'foto', tipe: 'image/gif', ukuran: 10 });
  assert.equal(gif.status, 400);
  const webm = await panggil('POST', 'unggah', { jenis: 'video', tipe: 'video/webm', ukuran: 10 });
  assert.equal(webm.status, 400);
  const besar = await panggil('POST', 'unggah', { jenis: 'foto', tipe: 'image/jpeg', ukuran: 50 * 1024 * 1024 });
  assert.equal(besar.status, 413);
});
