declare const __VERSI_MEDIAPIPE__: string;

// hls.js versi ringan (tanpa subtitle/DRM): jenisnya sama dengan paket utama.
declare module 'hls.js/light' {
  export { default } from 'hls.js';
  export * from 'hls.js';
}
