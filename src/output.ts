// Jendela Output: video bersih untuk Window Capture (TikTok LIVE Studio, OBS, …). Gambar diambil dari kanvas jendela
// Kamera Lebay yang membukanya. Jendela ini juga yang "menggerakkan" pengolahan, karena browser menghentikan
// requestAnimationFrame jendela utama saat jendela itu tertutup jendela lain atau diperkecil.

interface Jembatan {
  gambar: () => void;
  kanvas: HTMLCanvasElement;
  tombol: (k: string) => boolean;
  siap: () => boolean;
}

const $ = <E extends HTMLElement = HTMLElement>(sel: string) => document.querySelector(sel) as E;
const kanvas = $<HTMLCanvasElement>('#keluaran');
const ctx = kanvas.getContext('2d', { alpha: false })!;
const pesan = $('#pesan');
const info = $('#info');

function jembatan(): Jembatan | null {
  try {
    const j = (window.opener as (Window & { __kameraLebayOutput?: Jembatan }) | null)?.__kameraLebayOutput;
    return j ?? null;
  } catch {
    return null;
  }
}

function tampilkanPesan(teks: string) {
  if (pesan.textContent !== teks) pesan.textContent = teks;
  pesan.hidden = !teks;
}

function putar() {
  requestAnimationFrame(putar);
  const j = jembatan();
  if (!j) {
    tampilkanPesan('Jendela Kamera Lebay sudah ditutup. Buka Kamera Lebay lalu tekan 📺 Output → Buka Jendela Output.');
    return;
  }
  if (!j.siap()) {
    tampilkanPesan('Menunggu kamera di jendela Kamera Lebay…');
    return;
  }
  j.gambar();
  const sumber = j.kanvas;
  if (!sumber.width || !sumber.height) return;
  if (kanvas.width !== sumber.width || kanvas.height !== sumber.height) {
    kanvas.width = sumber.width;
    kanvas.height = sumber.height;
    $('#ukuran').textContent = `· ${sumber.width}×${sumber.height}`;
  }
  ctx.drawImage(sumber, 0, 0);
  tampilkanPesan('');
}
requestAnimationFrame(putar);

function layarPenuh() {
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
  else void document.documentElement.requestFullscreen?.().catch(() => undefined);
}

// Petunjuk & kursor hilang saat diam supaya tidak ikut tertangkap.
let waktuDiam = 0;
function bangun() {
  info.classList.remove('pudar');
  document.body.classList.remove('kursor-sembunyi');
  clearTimeout(waktuDiam);
  waktuDiam = window.setTimeout(() => {
    info.classList.add('pudar');
    document.body.classList.add('kursor-sembunyi');
  }, 6000);
}
bangun();
document.addEventListener('pointermove', bangun);
document.addEventListener('dblclick', layarPenuh);
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key.toLowerCase() === 'f') {
    layarPenuh();
    e.preventDefault();
    return;
  }
  if (jembatan()?.tombol(e.key)) e.preventDefault();
});
