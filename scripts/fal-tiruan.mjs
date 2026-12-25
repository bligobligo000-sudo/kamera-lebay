// fal.ai tiruan untuk uji otomatis & pratinjau lokal Studio tanpa biaya.
// "AI"-nya hanya mengembalikan berkas masukan apa adanya.

export function buatFalTiruan({ alamatDasar = 'https://tiruan.lokal', langkahAntre = 1, gagal = null } = {}) {
  const berkas = new Map(); // nama → { tipe, data: Uint8Array }
  const kerja = new Map(); // id → { model, input, tanya }
  const log = [];
  let nomor = 0;

  const jawab = (data, status = 200) =>
    new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

  function sajikanBerkas(nama, kepalaRange) {
    const b = berkas.get(nama);
    if (!b) return new Response('tidak ada', { status: 404 });
    const cocok = /^bytes=(\d+)-(\d*)$/.exec(kepalaRange || '');
    if (!cocok) return new Response(b.data, { headers: { 'Content-Type': b.tipe, 'Accept-Ranges': 'bytes' } });
    const mulai = Number(cocok[1]);
    const akhir = Math.min(cocok[2] ? Number(cocok[2]) : b.data.length - 1, b.data.length - 1);
    return new Response(b.data.subarray(mulai, akhir + 1), {
      status: 206,
      headers: { 'Content-Type': b.tipe, 'Content-Range': `bytes ${mulai}-${akhir}/${b.data.length}` },
    });
  }

  async function ambil(masukan, init = {}) {
    const url = typeof masukan === 'string' ? masukan : masukan.url;
    const metode = (init.method || 'GET').toUpperCase();
    const kepala = new Headers(init.headers);
    log.push({ metode, url, kepala: Object.fromEntries(kepala), badan: init.body });

    if (url.startsWith('https://rest.fal.ai/storage/upload/initiate')) {
      if (kepala.get('authorization') !== 'Key tiruan') return jawab({ detail: 'Unauthorized' }, 401);
      const { content_type, file_name } = JSON.parse(init.body);
      return jawab({
        upload_url: `${alamatDasar}/__tiruan/unggah/${file_name}?tipe=${encodeURIComponent(content_type)}`,
        file_url: `${alamatDasar}/__tiruan/berkas/${file_name}`,
      });
    }
    const unggah = url.match(/\/__tiruan\/unggah\/([^?]+)\?tipe=(.*)$/);
    if (unggah && metode === 'PUT') {
      const data = new Uint8Array(await new Response(init.body).arrayBuffer());
      berkas.set(unggah[1], { tipe: decodeURIComponent(unggah[2]), data });
      return new Response(null, { status: 200 });
    }
    const ambilBerkas = url.match(/\/__tiruan\/berkas\/([^?]+)$/);
    if (ambilBerkas) return sajikanBerkas(ambilBerkas[1], kepala.get('range'));

    const status = url.match(/^https:\/\/queue\.fal\.run\/[^/]+\/[^/]+\/requests\/([^/]+)\/status$/);
    if (status) {
      const k = kerja.get(status[1]);
      if (!k) return jawab({ detail: 'Not found' }, 404);
      k.tanya++;
      if (k.tanya <= langkahAntre) return jawab({ status: 'IN_QUEUE', queue_position: 2 });
      if (k.tanya <= langkahAntre + 1) return jawab({ status: 'IN_PROGRESS' });
      return jawab({ status: 'COMPLETED' });
    }
    const hasil = url.match(/^https:\/\/queue\.fal\.run\/[^/]+\/[^/]+\/requests\/([^/]+)$/);
    if (hasil) {
      const k = kerja.get(hasil[1]);
      if (!k) return jawab({ detail: 'Not found' }, 404);
      if (gagal) return jawab(gagal, 422);
      if (k.input.video_url) return jawab({ video: { url: k.input.video_url, content_type: 'video/mp4' } });
      return jawab({ images: [{ url: k.input.image_urls[0], content_type: 'image/jpeg' }], description: '' });
    }
    if (url.startsWith('https://queue.fal.run/') && metode === 'POST') {
      if (kepala.get('authorization') !== 'Key tiruan') return jawab({ detail: 'Unauthorized' }, 401);
      const model = url.slice('https://queue.fal.run/'.length);
      const [pemilik, app] = model.split('/');
      const id = `tiruan-${String(++nomor).padStart(4, '0')}-0000`;
      kerja.set(id, { model, input: JSON.parse(init.body), tanya: 0 });
      const dasar = `https://queue.fal.run/${pemilik}/${app}/requests/${id}`;
      return jawab({ request_id: id, status_url: `${dasar}/status`, response_url: dasar, cancel_url: `${dasar}/cancel` });
    }
    return fetch(masukan, init);
  }

  return { ambil, berkas, kerja, log };
}
