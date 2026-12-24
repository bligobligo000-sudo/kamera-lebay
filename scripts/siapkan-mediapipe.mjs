// Menyalin file mesin AI (wasm) MediaPipe ke public/mediapipe/<versi>/ agar ikut di-host sendiri.
// Folder diberi nomor versi supaya cache browser otomatis berganti saat MediaPipe diperbarui.
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const akar = join(dirname(fileURLToPath(import.meta.url)), '..');
const asal = join(akar, 'node_modules', '@mediapipe', 'tasks-vision');
const versi = JSON.parse(readFileSync(join(asal, 'package.json'), 'utf8')).version;
const tujuan = join(akar, 'public', 'mediapipe', versi);
const berkas = ['vision_wasm_internal.js', 'vision_wasm_internal.wasm'];

if (!berkas.every((b) => existsSync(join(tujuan, b)))) {
  rmSync(join(akar, 'public', 'mediapipe'), { recursive: true, force: true });
  mkdirSync(tujuan, { recursive: true });
  for (const b of berkas) copyFileSync(join(asal, 'wasm', b), join(tujuan, b));
}

const model = ['face_landmarker.task', 'selfie_multiclass_256x256.tflite', 'pose_landmarker_lite.task'];
const hilang = model.filter((m) => !existsSync(join(akar, 'public', 'models', m)));
if (hilang.length) {
  console.error('Model tidak ditemukan di public/models:', hilang.join(', '));
  process.exit(1);
}
console.log(`MediaPipe ${versi} siap (wasm + ${model.length} model).`);
