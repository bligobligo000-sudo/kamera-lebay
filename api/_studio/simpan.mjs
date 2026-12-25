// Penyimpanan kecil untuk jatah harian & daftar pekerjaan: Upstash Redis lewat REST
// (tanpa pustaka tambahan). Untuk uji lokal: STUDIO_SIMPAN=memori.

export function buatPenyimpanan(env = process.env, ambil = fetch) {
  if (env.STUDIO_SIMPAN === 'memori') return penyimpananMemori();
  const url = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL;
  const token = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return penyimpananUpstash(url.replace(/\/+$/, ''), token, ambil);
}

function penyimpananUpstash(url, token, ambil) {
  async function pipa(perintah) {
    const res = await ambil(`${url}/pipeline`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(perintah),
    });
    if (!res.ok) throw new Error(`Penyimpanan HTTP ${res.status}`);
    const hasil = await res.json();
    return hasil.map((h) => {
      if (h.error) throw new Error(`Penyimpanan: ${h.error}`);
      return h.result;
    });
  }
  return {
    async tambah(kunci, ttlDetik) {
      const hasil = await pipa(kunci.flatMap((k) => [['INCR', k], ['EXPIRE', k, String(ttlDetik)]]));
      return kunci.map((_, i) => Number(hasil[i * 2]));
    },
    async kurangi(kunci) {
      await pipa(kunci.map((k) => ['DECR', k]));
    },
    async angka(kunci) {
      const [nilai] = await pipa([['MGET', ...kunci]]);
      return nilai.map((n) => Number(n ?? 0));
    },
    async taruh(kunci, nilai, ttlDetik) {
      await pipa([['SET', kunci, JSON.stringify(nilai), 'EX', String(ttlDetik)]]);
    },
    async baca(kunci) {
      const [nilai] = await pipa([['GET', kunci]]);
      return nilai == null ? null : JSON.parse(nilai);
    },
  };
}

function penyimpananMemori() {
  const peta = (globalThis.__studioMemori ??= new Map());
  const hidup = (k) => {
    const isi = peta.get(k);
    if (isi && isi.sampai < Date.now()) peta.delete(k);
    return peta.get(k);
  };
  return {
    async tambah(kunci, ttlDetik) {
      return kunci.map((k) => {
        const n = Number(hidup(k)?.nilai ?? 0) + 1;
        peta.set(k, { nilai: n, sampai: Date.now() + ttlDetik * 1000 });
        return n;
      });
    },
    async kurangi(kunci) {
      for (const k of kunci) {
        const isi = hidup(k);
        if (isi) isi.nilai = Number(isi.nilai) - 1;
      }
    },
    async angka(kunci) {
      return kunci.map((k) => Number(hidup(k)?.nilai ?? 0));
    },
    async taruh(kunci, nilai, ttlDetik) {
      peta.set(kunci, { nilai: JSON.stringify(nilai), sampai: Date.now() + ttlDetik * 1000 });
    },
    async baca(kunci) {
      const isi = hidup(kunci);
      return isi ? JSON.parse(isi.nilai) : null;
    },
  };
}
