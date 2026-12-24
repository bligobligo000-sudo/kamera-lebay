// Pemuat model MediaPipe. Semua berkas di-host sendiri (folder public/), tidak ada data kamera yang dikirim keluar.
import {
  FaceLandmarker,
  FilesetResolver,
  ImageSegmenter,
  PoseLandmarker,
} from '@mediapipe/tasks-vision';

type WasmFileset = Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>;

type Delegasi = 'GPU' | 'CPU';
export type Kemajuan = (persen: number) => void;

const alamat = (jalur: string) => new URL(jalur, document.baseURI).href;
const ALAMAT_WASM = alamat(`mediapipe/${__VERSI_MEDIAPIPE__}`);

/** Unduh berkas sambil melaporkan persen (untuk bilah "memuat"). */
async function unduh(url: string, kemajuan?: Kemajuan): Promise<Uint8Array> {
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`Gagal mengunduh ${url} (${res.status})`);
  const total = Number(res.headers.get('content-length')) || 0;
  const pembaca = res.body.getReader();
  const potongan: Uint8Array[] = [];
  let diterima = 0;
  for (;;) {
    const { done, value } = await pembaca.read();
    if (done) break;
    potongan.push(value);
    diterima += value.length;
    if (total && kemajuan) kemajuan(Math.min(1, diterima / total));
  }
  const hasil = new Uint8Array(diterima);
  let posisi = 0;
  for (const p of potongan) {
    hasil.set(p, posisi);
    posisi += p.length;
  }
  kemajuan?.(1);
  return hasil;
}

let janjiFileset: Promise<WasmFileset> | null = null;

/** Mesin wasm (±15 MB) dipanaskan dulu lewat fetch agar ada persen, lalu MediaPipe memakainya dari cache. */
export function siapkanMesin(kemajuan?: Kemajuan): Promise<WasmFileset> {
  janjiFileset ??= (async () => {
    try {
      await unduh(`${ALAMAT_WASM}/vision_wasm_internal.wasm`, kemajuan);
    } catch {
      // Tidak fatal: MediaPipe akan mengunduh sendiri.
    }
    return FilesetResolver.forVisionTasks(ALAMAT_WASM);
  })();
  return janjiFileset;
}

async function denganDelegasi<T>(buat: (d: Delegasi) => Promise<T>): Promise<T> {
  try {
    return await buat('GPU');
  } catch (err) {
    console.warn('Delegasi GPU gagal, beralih ke CPU:', err);
    return buat('CPU');
  }
}

let janjiWajah: Promise<FaceLandmarker> | null = null;
let janjiSegmen: Promise<ImageSegmenter> | null = null;
let janjiPose: Promise<PoseLandmarker> | null = null;

export function muatPendeteksiWajah(kemajuan?: Kemajuan): Promise<FaceLandmarker> {
  janjiWajah ??= (async () => {
    const [fileset, model] = await Promise.all([
      siapkanMesin((p) => kemajuan?.(p * 0.75)),
      unduh(alamat('models/face_landmarker.task'), (p) => kemajuan?.(0.75 + p * 0.25)),
    ]);
    return denganDelegasi((delegate) =>
      FaceLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetBuffer: model, delegate },
        runningMode: 'VIDEO',
        numFaces: 2,
        outputFaceBlendshapes: true,
        minFaceDetectionConfidence: 0.5,
        minFacePresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      }),
    );
  })();
  janjiWajah.catch(() => (janjiWajah = null));
  return janjiWajah;
}

/** Pemisah area: latar, rambut, kulit badan, kulit wajah, baju, aksesori. */
export function muatPemisahBaju(kemajuan?: Kemajuan): Promise<ImageSegmenter> {
  janjiSegmen ??= (async () => {
    const [fileset, model] = await Promise.all([
      siapkanMesin(),
      unduh(alamat('models/selfie_multiclass_256x256.tflite'), kemajuan),
    ]);
    return denganDelegasi((delegate) =>
      ImageSegmenter.createFromOptions(fileset, {
        baseOptions: { modelAssetBuffer: model, delegate },
        runningMode: 'VIDEO',
        outputConfidenceMasks: true,
        outputCategoryMask: false,
      }),
    );
  })();
  janjiSegmen.catch(() => (janjiSegmen = null));
  return janjiSegmen;
}

export function muatPendeteksiPose(kemajuan?: Kemajuan): Promise<PoseLandmarker> {
  janjiPose ??= (async () => {
    const [fileset, model] = await Promise.all([
      siapkanMesin(),
      unduh(alamat('models/pose_landmarker_lite.task'), kemajuan),
    ]);
    return denganDelegasi((delegate) =>
      PoseLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetBuffer: model, delegate },
        runningMode: 'VIDEO',
        numPoses: 1,
        outputSegmentationMasks: false,
      }),
    );
  })();
  janjiPose.catch(() => (janjiPose = null));
  return janjiPose;
}

/** MediaPipe mode VIDEO mewajibkan cap waktu yang selalu naik per tugas. */
export class CapWaktu {
  private terakhir = 0;
  berikut(): number {
    const t = Math.max(Math.round(performance.now()), this.terakhir + 1);
    this.terakhir = t;
    return t;
  }
}
