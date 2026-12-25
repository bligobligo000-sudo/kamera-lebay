// Model AI di fal.ai. Bisa diganti lewat variabel lingkungan tanpa mengubah kode,
// mis. STUDIO_MODEL_VIDEO_BAJU=decart/lucy-edit/pro.

const BAWAAN = {
  foto: 'fal-ai/nano-banana/edit',
  videoEkspresi: 'decart/lucy-edit/pro',
  videoBaju: 'decart/lucy-edit/pro',
};

/** Harga daftar fal.ai (USD) — untuk perkiraan biaya & batas harian saja. */
const HARGA = {
  'fal-ai/nano-banana/edit': { perGambar: 0.0398 },
  'fal-ai/nano-banana-2/edit': { perGambar: 0.08 },
  'fal-ai/qwen-image-edit-2511': { perGambar: 0.04 },
  'decart/lucy-edit/dev': { perDetik: 0.03 },
  'decart/lucy-edit/fast': { perDetik: 0.04 },
  'decart/lucy-edit/pro': { perDetik: 0.15 },
  'fal-ai/kling-video/o1/standard/video-to-video/edit': { perDetik: 0.126 },
  'fal-ai/kling-video/o1/video-to-video/edit': { perDetik: 0.168 },
};

export function modelDipakai(env = process.env) {
  return {
    foto: env.STUDIO_MODEL_FOTO || BAWAAN.foto,
    videoEkspresi: env.STUDIO_MODEL_VIDEO_EKSPRESI || BAWAAN.videoEkspresi,
    videoBaju: env.STUDIO_MODEL_VIDEO_BAJU || BAWAAN.videoBaju,
  };
}

export function perkiraanBiaya(model, detik = 0) {
  const h = HARGA[model];
  if (!h) return null;
  return h.perGambar ?? h.perDetik * detik;
}

/** Badan permintaan ke fal sesuai keluarga model. */
export function masukanFoto(model, perintah, urlGambar) {
  if (model.startsWith('fal-ai/nano-banana')) {
    return {
      prompt: perintah,
      image_urls: [urlGambar],
      num_images: 1,
      aspect_ratio: 'auto',
      output_format: 'jpeg',
      safety_tolerance: '2',
      ...(model.includes('nano-banana-2') ? { resolution: '1K' } : {}),
    };
  }
  return {
    prompt: perintah,
    image_urls: [urlGambar],
    num_images: 1,
    output_format: 'jpeg',
    enable_safety_checker: true,
  };
}

export function masukanVideo(model, perintah, urlVideo) {
  if (model.startsWith('fal-ai/kling-video')) {
    return { prompt: perintah, video_url: urlVideo, keep_audio: true, enable_safety_checker: true };
  }
  return {
    prompt: perintah,
    video_url: urlVideo,
    enhance_prompt: true,
    ...(model.endsWith('/pro') ? { resolution: '720p' } : {}),
  };
}

/** Ambil URL hasil dari jawaban fal (bentuknya beda per model). */
export function urlHasil(jawaban) {
  if (jawaban?.video?.url) return { url: jawaban.video.url, tipe: 'video' };
  const gambar = jawaban?.images?.[0];
  if (gambar?.url) return { url: gambar.url, tipe: 'foto' };
  return null;
}
