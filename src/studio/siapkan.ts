// Menyiapkan berkas di perangkat sebelum dikirim: foto diperkecil jadi JPEG,
// video dipotong (maks beberapa detik), dipangkas ke 16:9 / 9:16 720p, dan dijadikan MP4 H.264
// — format yang diterima model video AI. Semua memakai WebCodecs lewat Mediabunny.

import {
  BlobSource,
  BufferTarget,
  Conversion,
  Input,
  Mp4OutputFormat,
  Output,
  QUALITY_HIGH,
  canEncodeVideo,
  MATROSKA,
  MP4,
  QTFF,
  WEBM,
} from 'mediabunny';
import { GalatStudio } from './api';

const FORMAT_MASUK = [MP4, QTFF, WEBM, MATROSKA];

const SISI_FOTO_MAKS = 1536;

export async function siapkanFoto(berkas: File): Promise<Blob> {
  let gambar: ImageBitmap;
  try {
    gambar = await createImageBitmap(berkas, { imageOrientation: 'from-image' });
  } catch {
    throw new GalatStudio('Foto ini tidak bisa dibuka. Coba foto lain (JPG/PNG).');
  }
  const skala = Math.min(1, SISI_FOTO_MAKS / Math.max(gambar.width, gambar.height));
  const kanvas = document.createElement('canvas');
  kanvas.width = Math.round(gambar.width * skala);
  kanvas.height = Math.round(gambar.height * skala);
  kanvas.getContext('2d')!.drawImage(gambar, 0, 0, kanvas.width, kanvas.height);
  gambar.close();
  const blob = await new Promise<Blob | null>((ok) => kanvas.toBlob(ok, 'image/jpeg', 0.9));
  if (!blob) throw new GalatStudio('Foto gagal disiapkan.');
  return blob;
}

export interface InfoVideo {
  durasi: number;
  lebar: number;
  tinggi: number;
  fps: number;
}

export async function bacaInfoVideo(berkas: File): Promise<InfoVideo> {
  const input = new Input({ source: new BlobSource(berkas), formats: FORMAT_MASUK });
  try {
    const trek = await input.getPrimaryVideoTrack();
    if (!trek) throw new GalatStudio('Berkas ini tidak berisi video.');
    const [durasi, statistik] = await Promise.all([input.computeDuration(), trek.computePacketStats(90)]);
    const fps = Number.isFinite(statistik.averagePacketRate) && statistik.averagePacketRate > 0 ? statistik.averagePacketRate : 30;
    return { durasi, lebar: trek.displayWidth, tinggi: trek.displayHeight, fps };
  } catch (e) {
    if (e instanceof GalatStudio) throw e;
    throw new GalatStudio('Video ini tidak bisa dibaca. Coba video MP4/MOV lain.');
  } finally {
    input.dispose();
  }
}

/** Ukuran keluaran: 1280×720 untuk video mendatar, 720×1280 untuk tegak. */
export const ukuranKeluaran = (info: InfoVideo) =>
  info.lebar >= info.tinggi ? { lebar: 1280, tinggi: 720 } : { lebar: 720, tinggi: 1280 };

export async function bisaSiapkanVideo() {
  try {
    return typeof VideoEncoder !== 'undefined' && (await canEncodeVideo('avc', { width: 1280, height: 720 }));
  } catch {
    return false;
  }
}

export async function siapkanVideo(
  berkas: File,
  info: InfoVideo,
  mulai: number,
  panjang: number,
  onKemajuan: (r: number) => void,
): Promise<Blob> {
  const input = new Input({ source: new BlobSource(berkas), formats: FORMAT_MASUK });
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
  const { lebar, tinggi } = ukuranKeluaran(info);
  try {
    const konversi = await Conversion.init({
      input,
      output,
      tracks: 'primary',
      trim: { start: mulai, end: Math.min(info.durasi, mulai + panjang) },
      video: {
        width: lebar,
        height: tinggi,
        fit: 'cover',
        frameRate: Math.min(30, Math.max(24, Math.round(info.fps))),
        codec: 'avc',
        quality: QUALITY_HIGH,
        forceTranscode: true,
      },
      // Suara tidak dibutuhkan AI; suara asli ditempel lagi saat hasil disimpan.
      audio: { discard: true },
      showWarnings: false,
    });
    if (!konversi.isValid) throw new GalatStudio('Browser ini belum bisa menyiapkan video. Pakai Chrome/Safari terbaru.');
    konversi.onProgress = (r) => onKemajuan(r);
    await konversi.execute();
    const data = output.target.buffer;
    if (!data) throw new Error('kosong');
    return new Blob([data], { type: 'video/mp4' });
  } catch (e) {
    if (e instanceof GalatStudio) throw e;
    console.error(e);
    throw new GalatStudio('Video gagal disiapkan. Coba video lain atau pakai Chrome terbaru.');
  } finally {
    input.dispose();
  }
}
