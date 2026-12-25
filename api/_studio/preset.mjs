// Pilihan Studio AI. Perintah (prompt) hanya dibuat di server dari id pilihan ini —
// pengguna tidak bisa mengetik perintah sendiri, sehingga studio tidak bisa dipakai
// untuk hal di luar ekspresi wajah dan baju sopan yang tersedia di sini.

export const EKSPRESI = [
  {
    id: 'senyum',
    label: 'Senyum Lebar',
    ikon: '😁',
    perintah:
      "a big, warm, natural smile showing the teeth, with cheeks lifted and eyes slightly squinting with joy",
  },
  {
    id: 'ngakak',
    label: 'Ngakak',
    ikon: '🤣',
    perintah:
      'laughing out loud: mouth wide open in a hearty laugh, eyes squeezed almost shut, cheeks raised high, laugh lines visible',
  },
  {
    id: 'marah',
    label: 'Marah',
    ikon: '😠',
    perintah:
      'very angry: eyebrows pulled down hard and drawn together, deeply furrowed forehead, glaring eyes, flared nostrils, lips pressed tight and jaw clenched',
  },
  {
    id: 'sedih',
    label: 'Sedih',
    ikon: '😢',
    perintah:
      'sad: inner ends of the eyebrows raised, mouth corners turned down, glossy watery eyes looking slightly down',
  },
  {
    id: 'menangis',
    label: 'Nangis Kejer',
    ikon: '😭',
    perintah:
      'crying hard: eyebrows raised in the middle, red teary eyes, clear tears streaming down both cheeks, trembling downturned mouth',
  },
  {
    id: 'kaget',
    label: 'Kaget',
    ikon: '😱',
    perintah:
      'shocked and surprised: eyebrows raised very high, eyes wide open showing the whites, mouth dropped open in an O shape',
  },
  {
    id: 'takut',
    label: 'Ketakutan',
    ikon: '😨',
    perintah:
      'terrified: eyebrows raised and pulled together, eyes wide open, mouth stretched sideways in fear, tense face',
  },
  {
    id: 'jijik',
    label: 'Jijik',
    ikon: '🤢',
    perintah: 'disgusted: nose wrinkled, upper lip raised, eyebrows lowered, face pulling slightly back',
  },
  {
    id: 'malu',
    label: 'Malu-malu',
    ikon: '😊',
    perintah: 'shy and embarrassed: rosy blushing cheeks, a small shy closed-mouth smile, eyes glancing down to the side',
  },
  {
    id: 'ngambek',
    label: 'Ngambek',
    ikon: '😤',
    perintah: 'sulking: lips pushed forward in a pout, cheeks slightly puffed, eyebrows slightly furrowed',
  },
  {
    id: 'kedip',
    label: 'Kedip Genit',
    ikon: '😉',
    perintah: 'playfully winking one eye with a cheeky half smile',
  },
];

// Hanya pakaian lengkap dan sopan; tanpa logo/merek dagang dan tanpa seragam aparat.
export const BAJU = [
  {
    id: 'batik',
    label: 'Batik',
    ikon: '👔',
    perintah: 'a long-sleeved Indonesian batik shirt with an intricate brown, black and gold traditional batik pattern',
  },
  {
    id: 'jas',
    label: 'Jas Resmi',
    ikon: '🤵',
    perintah: 'a tailored black formal suit jacket over a crisp white shirt with a dark red silk tie',
  },
  {
    id: 'jersey',
    label: 'Jersey Bola',
    ikon: '⚽',
    perintah: 'a red and white football jersey with a large white number 10 on the chest, no logos',
  },
  {
    id: 'pahlawan',
    label: 'Superhero',
    ikon: '🦸',
    perintah: 'a blue superhero costume with a flowing red cape and a golden star emblem on the chest',
  },
  {
    id: 'astronot',
    label: 'Astronot',
    ikon: '🧑‍🚀',
    perintah: 'a white astronaut spacesuit with colorful mission patches, without a helmet so the face stays visible',
  },
  {
    id: 'koki',
    label: 'Koki',
    ikon: '🧑‍🍳',
    perintah: "a white double-breasted chef's jacket with a red neckerchief and a tall white chef's hat",
  },
  {
    id: 'raja',
    label: 'Raja/Ratu',
    ikon: '👑',
    perintah: 'a royal costume: a red velvet robe with white fur trim and golden embroidery, and a golden jeweled crown',
  },
  {
    id: 'adat',
    label: 'Baju Adat',
    ikon: '🎎',
    perintah:
      'an elegant traditional Indonesian outfit (a kebaya with songket for women, a beskap with a blangkon for men) in rich colors',
  },
  {
    id: 'hawaii',
    label: 'Kemeja Pantai',
    ikon: '🌺',
    perintah: 'a colorful Hawaiian shirt with big tropical flowers and palm leaves',
  },
  {
    id: 'jaket',
    label: 'Jaket Kulit',
    ikon: '🧥',
    perintah: 'a black leather biker jacket over a plain white t-shirt',
  },
  {
    id: 'hoodie',
    label: 'Hoodie Pink',
    ikon: '🩷',
    perintah: 'a cozy oversized pastel pink hoodie',
  },
  {
    id: 'dino',
    label: 'Kostum Dino',
    ikon: '🦖',
    perintah: 'a cute green dinosaur onesie costume with soft spikes, with the hood down so the face stays visible',
  },
];

const PENJAGA_FOTO =
  'Keep everything else exactly the same: the same real person with the same identity, face shape, skin tone, age, ' +
  'hairstyle and body, the same pose, background, lighting, camera angle and framing. ' +
  'If there are several people, apply the change to every person. Photorealistic, natural and believable result.';

export function cariEkspresi(id) {
  return EKSPRESI.find((e) => e.id === id) ?? null;
}

export function cariBaju(id) {
  return BAJU.find((b) => b.id === id) ?? null;
}

/** Perintah foto: boleh ekspresi dan baju sekaligus. */
export function perintahFoto(ekspresi, baju) {
  const bagian = [];
  if (ekspresi) bagian.push(`Change the facial expression of the person to ${ekspresi.perintah}.`);
  if (baju) bagian.push(`Change the person's clothing to ${baju.perintah}, fitted naturally to the body and pose.`);
  return `Edit this photo. ${bagian.join(' ')} ${PENJAGA_FOTO}`;
}

/**
 * Perintah video: satu perubahan per video (saran pembuat model video — gabungan
 * beberapa perubahan sekaligus hasilnya sering tidak terduga).
 */
export function perintahVideo(ekspresi, baju) {
  if (baju) {
    return (
      `Change the person's clothing to ${baju.perintah}. ` +
      'Keep the same person, face, hair, movements, background and lighting.'
    );
  }
  return (
    `Change the person's facial expression to ${ekspresi.perintah}, throughout the whole video. ` +
    'Keep the same person and identity, the same head movements, clothes, background and lighting.'
  );
}
