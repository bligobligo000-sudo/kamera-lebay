// Remote Mode Siaran: mengirim perintah ke jendela Kamera Lebay lewat BroadcastChannel.
import './gaya.css';
import './studio/studio.css';
import { KOSTUM, MOTIF, WARNA_BAJU, WARNA_RAMBUT } from './baju';
import { PRESET } from './ekspresi';
import { DAFTAR_LATAR, LATAR, bukaSaluran, type Keadaan, type Perintah } from './siaran';
import { LUCU, PRESET_CANTIK, RIASAN } from './cantik';
import { FILTER } from './filter';
import { AKSESORIS } from './aksesoris';
import { GERAK, KEJUTAN, SUASANA } from './kejutan';
import { MEME } from './meme';

const $ = <E extends HTMLElement = HTMLElement>(sel: string) => document.querySelector(sel) as E;
const saluran = bukaSaluran();
let keadaan: Keadaan | null = null;
let terakhirDengar = 0;

const kirim = (p: Perintah) => saluran?.postMessage(p);

interface Tombol {
  kunci: string;
  ikon: string;
  nama: string;
  warna?: string;
  perintah: Perintah;
  aktif: (k: Keadaan) => boolean;
}

function isi(wadah: HTMLElement, daftar: Tombol[]) {
  wadah.replaceChildren(
    ...daftar.map((t) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip-pilihan';
      b.dataset.kunci = t.kunci;
      const ikon = document.createElement('span');
      ikon.className = 'ikon';
      if (t.warna) {
        ikon.classList.add('bulat-warna');
        ikon.style.background = t.warna;
      } else ikon.textContent = t.ikon;
      const nama = document.createElement('span');
      nama.className = 'nama';
      nama.textContent = t.nama;
      b.append(ikon, nama);
      // Kejutan membawa teks ucapan dari Remote (kosong = pakai ucapan di jendela siaran).
      b.onclick = () => {
        const p = t.perintah;
        const teks = $<HTMLInputElement>('#r-ucapan')?.value.trim();
        kirim(p.aksi === 'kejutan' && teks ? { ...p, teks } : p);
      };
      return b;
    }),
  );
  return daftar;
}

const kelompok: [HTMLElement, Tombol[]][] = [
  [
    $('#r-ai'),
    isi($('#r-ai'), [
      { kunci: 'ai-hidup', ikon: '✨', nama: 'AI Nyata (A)', perintah: { aksi: 'ai', hidup: true }, aktif: (k) => k.ai },
      { kunci: 'ai-mati', ikon: '🎭', nama: 'Efek kartun', perintah: { aksi: 'ai', hidup: false }, aktif: (k) => !k.ai },
    ]),
  ],
  [
    $('#r-ekspresi'),
    isi(
      $('#r-ekspresi'),
      PRESET.map((p, i) => ({
        kunci: p.id,
        ikon: p.emoji,
        nama: i <= 9 ? `${p.nama} (${i})` : p.nama,
        perintah: { aksi: 'ekspresi', id: p.id },
        aktif: (k) => k.ekspresi === p.id,
      })),
    ),
  ],
  [
    $('#r-kejutan'),
    isi($('#r-kejutan'), [
      ...KEJUTAN.map<Tombol>((x, i) => ({
        kunci: x.id,
        ikon: x.emoji,
        nama: i < 10 ? `${x.nama} (${'QWERTYUIOP'[i]})` : x.nama,
        perintah: { aksi: 'kejutan', id: x.id },
        aktif: () => false,
      })),
      { kunci: 'hapus', ikon: '🧹', nama: 'Hentikan (X)', perintah: { aksi: 'kejutan', id: 'hapus' }, aktif: () => false },
    ]),
  ],
  [
    $('#r-suasana'),
    isi($('#r-suasana'), [
      ...SUASANA.map<Tombol>((x) => ({ kunci: x.id, ikon: x.emoji, nama: x.nama, perintah: { aksi: 'suasana', id: x.id }, aktif: (k) => k.suasana.includes(x.id) })),
      ...GERAK.map<Tombol>((x) => ({ kunci: x.id, ikon: x.emoji, nama: x.nama, perintah: { aksi: 'gerak', id: x.id }, aktif: (k) => k.gerak.includes(x.id) })),
    ]),
  ],
  [
    $('#r-cantik'),
    isi($('#r-cantik'), [
      ...PRESET_CANTIK.map<Tombol>((p) => ({ kunci: p.id, ikon: p.emoji, nama: p.nama, perintah: { aksi: 'cantik', id: p.id }, aktif: (k) => k.cantik === p.id })),
      ...RIASAN.map<Tombol>((r) => ({
        kunci: `r-${r.id}`,
        ikon: r.emoji,
        nama: r.id === 'tanpa' ? 'Tanpa riasan' : `Riasan ${r.nama}`,
        perintah: { aksi: 'riasan', id: r.id },
        aktif: (k) => k.riasan === r.id,
      })),
    ]),
  ],
  [
    $('#r-filter'),
    isi(
      $('#r-filter'),
      FILTER.map((f) => ({ kunci: f.id, ikon: f.emoji, nama: f.nama, perintah: { aksi: 'filter', id: f.id }, aktif: (k) => k.filter === f.id })),
    ),
  ],
  [
    $('#r-stiker'),
    isi($('#r-stiker'), [
      { kunci: 'lepas', ikon: '🚫', nama: 'Lepas Semua', perintah: { aksi: 'stiker', id: 'lepas' }, aktif: (k) => !k.stiker.length },
      ...AKSESORIS.map<Tombol>((a) => ({ kunci: a.id, ikon: a.emoji, nama: a.nama, perintah: { aksi: 'stiker', id: a.id }, aktif: (k) => k.stiker.includes(a.id) })),
      ...LUCU.filter((l) => l.id !== 'asli').map<Tombol>((l) => ({
        kunci: `l-${l.id}`,
        ikon: l.emoji,
        nama: l.nama,
        perintah: { aksi: 'lucu', id: l.id },
        aktif: (k) => k.lucu === l.id,
      })),
      { kunci: 'l-asli', ikon: '🙂', nama: 'Wajah Asli', perintah: { aksi: 'lucu', id: 'asli' }, aktif: (k) => k.lucu === 'asli' },
    ]),
  ],
  [
    $('#r-meme'),
    isi(
      $('#r-meme'),
      MEME.map((l) => ({ kunci: l.id, ikon: l.emoji, nama: l.nama, perintah: { aksi: 'meme', id: l.id }, aktif: (k) => k.meme === l.id })),
    ),
  ],
  [
    $('#r-latar'),
    isi(
      $('#r-latar'),
      DAFTAR_LATAR.map((l) => ({
        kunci: l,
        ikon: LATAR[l].emoji,
        warna: LATAR[l].warna ? `rgb(${LATAR[l].warna!.map((c) => Math.round(c * 255)).join(',')})` : undefined,
        nama: LATAR[l].nama,
        perintah: { aksi: 'latar', nilai: l },
        aktif: (k) => k.latar === l,
      })),
    ),
  ],
  [
    $('#r-baju'),
    isi($('#r-baju'), [
      { kunci: 'asli', ikon: '🚫', nama: 'Asli', perintah: { aksi: 'baju', jenis: 'asli' }, aktif: (k) => k.baju.jenis === 'asli' },
      ...WARNA_BAJU.map<Tombol>((w) => ({
        kunci: `w-${w.hex}`,
        ikon: '',
        warna: w.hex,
        nama: w.nama,
        perintah: { aksi: 'baju', jenis: 'warna', nilai: w.hex },
        aktif: (k) => k.baju.jenis === 'warna' && k.baju.warna === w.hex,
      })),
      ...MOTIF.map<Tombol>((m) => ({
        kunci: `m-${m.no}`,
        ikon: m.emoji,
        nama: m.nama,
        perintah: { aksi: 'baju', jenis: 'motif', nilai: String(m.no) },
        aktif: (k) => k.baju.jenis === 'motif' && k.baju.motif === m.no,
      })),
      ...KOSTUM.map<Tombol>((c) => ({
        kunci: `k-${c.id}`,
        ikon: c.emoji,
        nama: c.nama,
        perintah: { aksi: 'baju', jenis: 'kostum', nilai: c.id },
        aktif: (k) => k.baju.jenis === 'kostum' && k.baju.kostum === c.id,
      })),
    ]),
  ],
  [
    $('#r-rambut'),
    isi($('#r-rambut'), [
      { kunci: 'asli', ikon: '🚫', nama: 'Asli', perintah: { aksi: 'rambut', id: '' }, aktif: (k) => !k.rambut },
      ...WARNA_RAMBUT.map<Tombol>((w) => ({
        kunci: w.id,
        ikon: w.pelangi ? '🌈' : '',
        warna: w.pelangi ? undefined : w.hex,
        nama: w.nama,
        perintah: { aksi: 'rambut', id: w.id },
        aktif: (k) => k.rambut === w.id,
      })),
    ]),
  ],
];

/** Daftar kamera berubah-ubah (alat dicolok/dilepas): dibangun ulang dari laporan jendela siaran. */
let kunciKamera = '';
function tampilkanKamera(k: Keadaan) {
  const wadah = $('#r-kamera');
  const daftar = k.kamera ?? [];
  const kunci = JSON.stringify(daftar);
  if (kunci !== kunciKamera) {
    kunciKamera = kunci;
    if (!daftar.length) {
      const p = document.createElement('p');
      p.className = 'kecil';
      p.textContent = 'Belum ada kamera yang terbaca. Mulai kamera di jendela Kamera Lebay dulu.';
      wadah.replaceChildren(p);
    } else
      isi(
        wadah,
        daftar.map((a) => ({ kunci: a.id, ikon: a.ikon, nama: a.nama, perintah: { aksi: 'kamera', id: a.id }, aktif: () => false })),
      );
  }
  wadah.querySelectorAll<HTMLButtonElement>('.chip-pilihan').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.kunci === k.kameraAktif));
  });
}

function tampilkanKeadaan() {
  const tersambung = keadaan && Date.now() - terakhirDengar < 4000;
  const status = $('#status');
  status.textContent = tersambung ? (keadaan!.siaran ? '● Siaran' : '● Tersambung') : '● Belum tersambung';
  status.classList.toggle('nyala', Boolean(tersambung));
  $('#petunjuk-remote').hidden = Boolean(tersambung);
  if (!keadaan) return;
  for (const [wadah, daftar] of kelompok) {
    wadah.querySelectorAll<HTMLButtonElement>('.chip-pilihan').forEach((b, i) => {
      b.setAttribute('aria-pressed', String(daftar[i].aktif(keadaan!)));
    });
  }
  tampilkanKamera(keadaan);
  $<HTMLInputElement>('#r-ucapan').placeholder = keadaan.ucapan || 'Terima kasih!';
  const r = $<HTMLInputElement>('#r-kekuatan');
  if (document.activeElement !== r) r.value = String(keadaan.kekuatan);
  $('#r-kekuatan-nilai').textContent = `${keadaan.kekuatan.toFixed(1).replace('.', ',')}×`;
}

$<HTMLInputElement>('#r-kekuatan').addEventListener('input', (e) => {
  const nilai = Number((e.target as HTMLInputElement).value);
  $('#r-kekuatan-nilai').textContent = `${nilai.toFixed(1).replace('.', ',')}×`;
  kirim({ aksi: 'kekuatan', nilai });
});

saluran?.addEventListener('message', (e: MessageEvent<Keadaan | Perintah>) => {
  if (e.data?.aksi !== 'keadaan') return;
  keadaan = e.data;
  terakhirDengar = Date.now();
  tampilkanKeadaan();
});

if (!saluran) {
  $('#petunjuk-remote').hidden = false;
  $('#petunjuk-remote').textContent = 'Browser ini tidak mendukung Remote. Pakai Chrome, Edge, atau Firefox terbaru.';
} else {
  // Tanya keadaan berkala: menandai sambungan hidup & menyalakan tombol yang aktif.
  const tanya = () => kirim({ aksi: 'tanya' });
  tanya();
  setInterval(() => {
    tanya();
    tampilkanKeadaan();
  }, 2000);
}
tampilkanKeadaan();
