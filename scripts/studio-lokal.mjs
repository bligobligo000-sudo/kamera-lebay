// Pratinjau lokal Studio AI tanpa biaya: menyajikan dist/ + server Studio dengan fal.ai tiruan.
//   npm run build && npm run studio-lokal   →   http://localhost:4320/studio.html
// Port bisa diganti: PORT=4400 npm run studio-lokal

import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { Readable } from 'node:stream';
import { tangani } from '../api/studio.mjs';
import { buatFalTiruan } from './fal-tiruan.mjs';

const PORT = Number(process.env.PORT || 4320);
const DASAR = `http://localhost:${PORT}`;
const DIST = join(import.meta.dirname, '..', 'dist');
const fal = buatFalTiruan({ alamatDasar: DASAR, langkahAntre: 2 });
const env = { FAL_KEY: 'tiruan', STUDIO_SIMPAN: 'memori', STUDIO_FOTO_PER_ORANG: '50', STUDIO_VIDEO_PER_ORANG: '20' };

const TIPE = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.wasm': 'application/wasm',
  '.task': 'application/octet-stream',
  '.tflite': 'application/octet-stream',
};

async function keRequest(req) {
  const ada = req.method !== 'GET' && req.method !== 'HEAD';
  return new Request(`${DASAR}${req.url}`, {
    method: req.method,
    headers: req.headers,
    body: ada ? Readable.toWeb(req) : undefined,
    duplex: 'half',
  });
}

async function kirim(res, jawaban) {
  res.writeHead(jawaban.status, Object.fromEntries(jawaban.headers));
  if (jawaban.body) Readable.fromWeb(jawaban.body).pipe(res);
  else res.end();
}

createServer(async (req, res) => {
  try {
    const jalur = decodeURIComponent(new URL(req.url, DASAR).pathname);
    if (jalur.startsWith('/api/studio')) {
      // Penundaan kecil supaya tampilan proses terlihat seperti aslinya.
      await new Promise((r) => setTimeout(r, 300));
      return kirim(res, await tangani(await keRequest(req), { env, ambil: fal.ambil }));
    }
    if (jalur.startsWith('/__tiruan/')) {
      const r = await keRequest(req);
      const body = r.body ? new Uint8Array(await r.arrayBuffer()) : undefined;
      const jawaban = await fal.ambil(r.url, { method: r.method, headers: r.headers, body });
      jawaban.headers.set('Access-Control-Allow-Origin', '*');
      return kirim(res, jawaban);
    }
    let berkas = normalize(join(DIST, jalur.endsWith('/') ? `${jalur}index.html` : jalur));
    if (!berkas.startsWith(DIST) || !existsSync(berkas) || !statSync(berkas).isFile()) {
      res.writeHead(404).end('Tidak ada');
      return;
    }
    res.writeHead(200, { 'Content-Type': TIPE[extname(berkas)] || 'application/octet-stream' });
    createReadStream(berkas).pipe(res);
  } catch (e) {
    console.error(e);
    res.writeHead(500).end(String(e));
  }
}).listen(PORT, () => console.log(`Studio lokal: ${DASAR}/studio.html (fal.ai tiruan, tanpa biaya)`));
