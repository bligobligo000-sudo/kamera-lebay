// Tiket bertanda tangan (HMAC): data pekerjaan dibawa peramban dan diperiksa server,
// sehingga tidak perlu disimpan di database dan tidak bisa dipalsukan.

import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

const kunciRahasia = (env) => env.STUDIO_RAHASIA || createHash('sha256').update(`kamera-lebay|${env.FAL_KEY}`).digest();

export function buatTiket(env, data, umurDetik) {
  const isi = Buffer.from(JSON.stringify({ ...data, kd: Date.now() + umurDetik * 1000 })).toString('base64url');
  const tanda = createHmac('sha256', kunciRahasia(env)).update(isi).digest('base64url');
  return `${isi}.${tanda}`;
}

/** Isi tiket bila tanda tangan cocok dan belum kedaluwarsa; selain itu null. */
export function bacaTiket(env, tiket) {
  if (typeof tiket !== 'string' || tiket.length > 4000) return null;
  const [isi, tanda] = tiket.split('.');
  if (!isi || !tanda) return null;
  const harus = createHmac('sha256', kunciRahasia(env)).update(isi).digest();
  const diberi = Buffer.from(tanda, 'base64url');
  if (diberi.length !== harus.length || !timingSafeEqual(diberi, harus)) return null;
  try {
    const data = JSON.parse(Buffer.from(isi, 'base64url').toString('utf8'));
    return data.kd > Date.now() ? data : null;
  } catch {
    return null;
  }
}
