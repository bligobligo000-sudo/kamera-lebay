// Tanda "AI" pada hasil yang disimpan, dan suara asli ditempel lagi ke video hasil.

import {
  BlobSource,
  BufferTarget,
  Conversion,
  Input,
  Mp4OutputFormat,
  Output,
  QUALITY_HIGH,
  MATROSKA,
  MP4,
  QTFF,
  WEBM,
} from 'mediabunny';

const FORMAT_MASUK = [MP4, QTFF, WEBM, MATROSKA];

type Konteks2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export function gambarTanda(ctx: Konteks2D, w: number, h: number) {
  const ukuran = Math.max(12, Math.round(Math.min(w, h) * 0.035));
  const teks = '✨ AI · Kamera Lebay';
  ctx.save();
  ctx.font = `700 ${ukuran}px 'Baloo 2', system-ui, sans-serif`;
  const lebar = ctx.measureText(teks).width;
  const pad = ukuran * 0.55;
  const kotakW = lebar + pad * 2;
  const kotakH = ukuran * 1.6;
  const x = w - kotakW - ukuran * 0.8;
  const y = h - kotakH - ukuran * 0.8;
  ctx.fillStyle = 'rgba(18, 13, 29, 0.55)';
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, kotakW, kotakH, kotakH / 2);
  else ctx.rect(x, y, kotakW, kotakH);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 247, 234, 0.92)';
  ctx.textBaseline = 'middle';
  ctx.fillText(teks, x + pad, y + kotakH / 2 + ukuran * 0.04);
  ctx.restore();
}

async function ambilBlob(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.blob();
}

export async function fotoBertanda(url: string): Promise<Blob> {
  const gambar = await createImageBitmap(await ambilBlob(url));
  const kanvas = document.createElement('canvas');
  kanvas.width = gambar.width;
  kanvas.height = gambar.height;
  const ctx = kanvas.getContext('2d')!;
  ctx.drawImage(gambar, 0, 0);
  gambar.close();
  gambarTanda(ctx, kanvas.width, kanvas.height);
  const blob = await new Promise<Blob | null>((ok) => kanvas.toBlob(ok, 'image/jpeg', 0.92));
  if (!blob) throw new Error('kanvas kosong');
  return blob;
}

export interface SuaraAsli {
  berkas: File;
  mulai: number;
}

/**
 * Video hasil AI + tanda AI di setiap frame. Bila hasil tanpa suara dan berkas asli
 * masih ada di perangkat, suara asli (bagian yang sama) ditempel kembali.
 */
export async function videoBertanda(url: string, suara: SuaraAsli | null, onKemajuan: (r: number) => void): Promise<Blob> {
  const hasil = new Input({ source: new BlobSource(await ambilBlob(url)), formats: FORMAT_MASUK });
  const asli = suara ? new Input({ source: new BlobSource(suara.berkas), formats: FORMAT_MASUK }) : null;
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
  try {
    const trek = await hasil.getPrimaryVideoTrack();
    if (!trek) throw new Error('hasil tanpa video');
    const w = trek.displayWidth;
    const h = trek.displayHeight;
    const durasi = await hasil.computeDuration();
    const suaraHasil = await hasil.getPrimaryAudioTrack();
    const suaraAsli = !suaraHasil && asli ? await asli.getPrimaryAudioTrack() : null;

    const kanvas = new OffscreenCanvas(w, h);
    const ctx = kanvas.getContext('2d')!;
    const kVideo = await Conversion.init({
      input: hasil,
      output,
      composable: true,
      tracks: 'primary',
      video: {
        codec: 'avc',
        quality: QUALITY_HIGH,
        forceTranscode: true,
        process: (sampel) => {
          sampel.draw(ctx, 0, 0, w, h);
          gambarTanda(ctx, w, h);
          return kanvas;
        },
        processedWidth: w,
        processedHeight: h,
      },
      audio: suaraHasil ? {} : { discard: true },
      showWarnings: false,
    });
    const kSuara =
      asli && suaraAsli && suara
        ? await Conversion.init({
            input: asli,
            output,
            composable: true,
            tracks: 'primary',
            trim: { start: suara.mulai, end: suara.mulai + durasi },
            video: { discard: true },
            audio: {},
            showWarnings: false,
          })
        : null;
    if (!kVideo.isValid) throw new Error('konversi tidak sah');
    kVideo.onProgress = (r) => onKemajuan(r);
    await output.start();
    await Promise.all([kVideo.execute(), kSuara?.isValid ? kSuara.execute() : null]);
    await output.finalize();
    const data = output.target.buffer;
    if (!data) throw new Error('kosong');
    return new Blob([data], { type: 'video/mp4' });
  } finally {
    hasil.dispose();
    asli?.dispose();
  }
}
