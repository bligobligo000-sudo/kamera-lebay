// Membaca durasi MP4 dari kotak moov/mvhd tanpa mengunduh seluruh berkas, supaya
// server bisa menolak video yang lebih panjang dari batas (biaya video dihitung per detik).

async function ambilPotongan(ambil, url, mulai, panjang) {
  const res = await ambil(url, { headers: { Range: `bytes=${mulai}-${mulai + panjang - 1}` } });
  if (!res.ok) throw new Error(`Video tidak bisa dibaca (HTTP ${res.status})`);
  if (res.status === 206) return new Uint8Array(await res.arrayBuffer());
  // Server mengabaikan Range: baca aliran sampai cukup lalu hentikan.
  const pembaca = res.body.getReader();
  const potongan = [];
  let terbaca = 0;
  while (terbaca < mulai + panjang) {
    const { done, value } = await pembaca.read();
    if (done) break;
    potongan.push(value);
    terbaca += value.length;
  }
  await pembaca.cancel().catch(() => {});
  const semua = new Uint8Array(terbaca);
  let posisi = 0;
  for (const p of potongan) {
    semua.set(p, posisi);
    posisi += p.length;
  }
  return semua.subarray(mulai, mulai + panjang);
}

function bacaKotak(data, posisi) {
  if (posisi + 8 > data.length) return null;
  const v = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let ukuran = v.getUint32(posisi);
  const jenis = String.fromCharCode(...data.subarray(posisi + 4, posisi + 8));
  let kepala = 8;
  if (ukuran === 1) {
    if (posisi + 16 > data.length) return null;
    ukuran = Number(v.getBigUint64(posisi + 8));
    kepala = 16;
  }
  return { ukuran, jenis, kepala };
}

/** Durasi (detik) dari mvhd di awal data kotak moov. */
export function durasiDariMoov(data) {
  for (let posisi = 0; posisi + 8 <= data.length; ) {
    const kotak = bacaKotak(data, posisi);
    if (!kotak || kotak.ukuran < 8) return null;
    if (kotak.jenis === 'mvhd') {
      const v = new DataView(data.buffer, data.byteOffset, data.byteLength);
      const isi = posisi + kotak.kepala;
      if (isi + 32 > data.length) return null;
      const versi = data[isi];
      const skala = versi === 1 ? v.getUint32(isi + 20) : v.getUint32(isi + 12);
      const durasi = versi === 1 ? Number(v.getBigUint64(isi + 24)) : v.getUint32(isi + 16);
      return skala > 0 ? durasi / skala : null;
    }
    posisi += kotak.ukuran;
  }
  return null;
}

/** Cari kotak moov di tingkat atas lalu baca durasinya. null bila bukan MP4 yang sah. */
export async function durasiMp4(url, ambil = fetch) {
  let posisi = 0;
  for (let langkah = 0; langkah < 12; langkah++) {
    const kepala = await ambilPotongan(ambil, url, posisi, 16);
    const kotak = bacaKotak(kepala, 0);
    if (!kotak || kotak.ukuran < 8) return null;
    if (langkah === 0 && kotak.jenis !== 'ftyp') return null;
    if (kotak.jenis === 'moov') {
      const isi = await ambilPotongan(ambil, url, posisi + kotak.kepala, Math.min(kotak.ukuran - kotak.kepala, 4096));
      return durasiDariMoov(isi);
    }
    posisi += kotak.ukuran;
  }
  return null;
}
