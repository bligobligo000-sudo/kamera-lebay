// Pengolah gambar WebGL2: tarik-dorong piksel wajah, kulit halus & riasan, ganti warna/motif baju & rambut, kostum,
// rona wajah, latar virtual, dan filter warna.
import type { Dorongan } from './ekspresi';
import type { RGB } from './baju';
import type { Selaras } from './murid';

export const MAKS_TITIK = 64;
export const MAKS_RONA = 4;

const SHADER_TITIK = `#version 300 es
out vec2 vUv;
void main() {
  vec2 pos = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  vUv = vec2((pos.x + 1.0) * 0.5, 1.0 - (pos.y + 1.0) * 0.5);
  gl_Position = vec4(pos, 0.0, 1.0);
}`;

// Fitur tambahan (cantik, riasan, latar virtual, filter) dibungkus #ifdef LENGKAP: bila shader lengkap gagal
// dikompilasi di perangkat tertentu, versi dasar dipakai supaya kamera tetap jalan.
const SHADER_WARNA = `#version 300 es
__FITUR__
precision highp float;
#define MAKS_TITIK ${MAKS_TITIK}
#define MAKS_RONA ${MAKS_RONA}
in vec2 vUv;
out vec4 hasil;

uniform sampler2D uVideo;
uniform sampler2D uMasker;   // r = baju, g = rambut, b = latar belakang
uniform sampler2D uKostum;
uniform sampler2D uAIGerak;       // AI Nyata: rg = aliran (satuan potongan), b = alfa warna baru
uniform sampler2D uAIWarna;       // AI Nyata: rgb = warna baru (gigi, rongga mulut, kerutan)
uniform bool uAI;
uniform vec2 uAIc;                // potongan wajah baku (piksel video): pusat
uniform vec2 uAIx;                // sumbu setengah sisi ke kanan potongan
uniform vec2 uAIy;                // sumbu setengah sisi ke bawah potongan
uniform vec2 uRes;
uniform bool uCermin;
uniform float uWaktu;

uniform int uJumlahTitik;
uniform vec4 uTitik[MAKS_TITIK];  // xy = pusat (px), zw = geser (px)
uniform vec2 uRS[MAKS_TITIK];     // x = jari-jari (px), y = skala

uniform bool uAdaMasker;
uniform int uModeBaju;            // 0 asli, 1 warna, 2 motif
uniform vec3 uWarnaBaju;
uniform int uMotif;
uniform float uRataLBaju;
uniform vec4 uBingkaiMotif;       // xy = titik pusat (px), z = skala (px), w = sudut
uniform int uModeRambut;          // 0 asli, 1 warna, 2 pelangi
uniform vec3 uWarnaRambut;
uniform float uRataLRambut;

uniform bool uAdaKostum;
uniform float uKlipKostum;

uniform bool uLatar;              // Mode Siaran: latar belakang diganti warna polos (layar hijau)
uniform vec3 uWarnaLatar;

uniform int uJumlahRona;
uniform vec4 uRonaGeo[MAKS_RONA];   // xy = pusat (px), zw = jari-jari (px)
uniform vec4 uRonaWarna[MAKS_RONA]; // rgb, a = kekuatan
uniform vec2 uRonaSudut[MAKS_RONA]; // x = sudut, y = 1 bila hanya bagian atas wajah

uniform sampler2D uKulit;         // Mode Cantik (koordinat layar): a = area kulit wajah
uniform sampler2D uRiasan;        // Riasan (koordinat layar): rgb = warna, a = kekuatan
uniform sampler2D uLatarGambar;   // foto latar pilihan pengguna
uniform bool uCantik;
uniform float uHalus;             // 0..1 penghalus kulit
uniform float uCerah;             // 0..1 pencerah kulit
uniform float uLodKulit;          // tingkat mipmap ≈ ukuran pori/noda yang diratakan
uniform bool uRias;
uniform bool uRiasRambut;  // riasan tidak menutup rambut (poni di atas cat wajah)
uniform int uModeLatarV;          // latar virtual: 0 tidak, 1 buram, 2 buatan, 3 foto
uniform int uLatarNo;
uniform float uLodLatar;
uniform vec2 uSkalaGambar;        // foto latar memenuhi layar tanpa gepeng
uniform int uFilter;              // -1 = tanpa filter
uniform float uKuatFilter;

const vec3 LUM = vec3(0.3, 0.59, 0.11);

float acak(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2 acak2(vec2 p) { return vec2(acak(p), acak(p + 17.31)); }
float derau(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(acak(i), acak(i + vec2(1, 0)), u.x), mix(acak(i + vec2(0, 1)), acak(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * derau(p); p *= 2.03; a *= 0.5; }
  return v;
}
vec3 hsv(vec3 c) {
  vec3 p = abs(fract(c.xxx + vec3(0.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0);
  return c.z * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), c.y);
}

vec3 motifLoreng(vec2 q) {
  vec3 c = vec3(0.42, 0.45, 0.26);
  c = mix(c, vec3(0.22, 0.29, 0.15), step(0.5, fbm(q * 2.2)));
  c = mix(c, vec3(0.38, 0.27, 0.17), step(0.56, fbm(q * 2.2 + vec2(5.2, 1.3))));
  c = mix(c, vec3(0.09, 0.09, 0.07), step(0.6, fbm(q * 3.1 + vec2(9.1, 4.7))));
  return c;
}
vec3 motifKawung(vec2 q) {
  vec2 sel = fract(q * 3.0) - 0.5;
  vec3 dasar = vec3(0.36, 0.2, 0.09), krem = vec3(0.95, 0.86, 0.66), gelap = vec3(0.16, 0.08, 0.04);
  float d = 10.0;
  for (int i = 0; i < 4; i++) {
    vec2 s = vec2(i == 0 || i == 3 ? 1.0 : -1.0, i < 2 ? 1.0 : -1.0);
    vec2 c = s * 0.25;
    vec2 u = normalize(c);
    vec2 r = sel - c;
    d = min(d, length(vec2(dot(r, u) / 0.21, dot(r, vec2(-u.y, u.x)) / 0.12)));
  }
  vec3 w = dasar;
  w = mix(w, gelap, 1.0 - smoothstep(1.0, 1.1, d));
  w = mix(w, krem, 1.0 - smoothstep(0.88, 0.97, d));
  w = mix(w, gelap, 1.0 - smoothstep(0.035, 0.05, length(sel)));
  w = mix(w, gelap, (1.0 - smoothstep(0.03, 0.045, length(abs(sel) - 0.25))));
  return w;
}
vec3 motifParang(vec2 q) {
  vec2 g = q * 2.6;
  float t = (g.x + g.y) * 0.7071, s = (g.x - g.y) * 0.7071;
  float pita = fract(t);
  float garis = 0.5 + 0.28 * sin(s * 6.2832 + floor(t) * 1.3);
  float d = abs(pita - garis);
  vec3 w = vec3(0.93, 0.87, 0.72);
  w = mix(w, vec3(0.42, 0.22, 0.08), 1.0 - smoothstep(0.17, 0.21, d));
  w = mix(w, vec3(0.12, 0.07, 0.04), 1.0 - smoothstep(0.04, 0.07, d));
  vec2 titik = vec2(fract(s * 2.0) - 0.5, (pita - fract(garis + 0.5)) * 2.0);
  w = mix(w, vec3(0.42, 0.22, 0.08), 1.0 - smoothstep(0.09, 0.12, length(titik)));
  return w;
}
vec3 motifGaris(vec2 q, vec3 a, vec3 b) { return mix(a, b, step(0.5, fract(q.x * 3.0))); }
vec3 motifKotak(vec2 q) {
  vec2 g = q * 3.0;
  float gelap = 0.5 * step(0.5, fract(g.x)) + 0.5 * step(0.5, fract(g.y));
  vec3 w = mix(vec3(0.75, 0.08, 0.1), vec3(0.08, 0.07, 0.08), gelap * 0.8);
  float tipis = max(step(0.9, fract(g.x * 2.0)), step(0.9, fract(g.y * 2.0)));
  return mix(w, vec3(0.95, 0.8, 0.2), tipis * 0.55);
}
vec3 motifPolkadot(vec2 q) {
  vec2 g = q * 4.0;
  g.x += step(0.5, fract(g.y * 0.5)) * 0.5;
  float d = length(fract(g) - 0.5);
  return mix(vec3(1.0, 0.33, 0.62), vec3(1.0), 1.0 - smoothstep(0.2, 0.23, d));
}
vec3 motifTutul(vec2 q) {
  vec2 p = q * 4.0, i = floor(p), f = fract(p);
  float md = 8.0; vec2 mp = vec2(0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 o = vec2(float(x), float(y));
    vec2 r = o + acak2(i + o) * 0.8 + 0.1 - f;
    float d = length(r);
    if (d < md) { md = d; mp = i + o; }
  }
  vec3 w = vec3(0.86, 0.63, 0.3);
  float cincin = (1.0 - smoothstep(0.3, 0.36, md)) - (1.0 - smoothstep(0.14, 0.2, md));
  w = mix(w, vec3(0.18, 0.1, 0.04), cincin * step(0.2, acak(mp)));
  w = mix(w, vec3(0.72, 0.45, 0.18), 1.0 - smoothstep(0.1, 0.2, md));
  return w;
}
vec3 motifZebra(vec2 q) {
  float s = sin((q.x * 7.0 + fbm(q * 1.8) * 4.0) * 3.14159);
  return mix(vec3(0.97), vec3(0.06), smoothstep(-0.1, 0.1, s));
}
vec3 motifGalaksi(vec2 q) {
  float n = fbm(q * 1.8 + vec2(uWaktu * 0.05, 0.0));
  float m = fbm(q * 3.5 - vec2(0.0, uWaktu * 0.03));
  vec3 w = mix(vec3(0.05, 0.02, 0.15), vec3(0.4, 0.12, 0.6), n);
  w = mix(w, vec3(0.1, 0.5, 0.95), smoothstep(0.55, 0.8, m) * 0.7);
  vec2 sel = floor(q * 40.0);
  float bintang = step(0.985, acak(sel)) * (0.5 + 0.5 * sin(uWaktu * 3.0 + acak(sel + 3.1) * 20.0));
  return w + bintang;
}
vec3 motifPelangi(vec2 q) { return hsv(vec3(fract(q.y * 0.6 + q.x * 0.2 - uWaktu * 0.15), 0.75, 1.0)); }
vec3 motifBunga(vec2 q) {
  vec2 g = q * 3.0, i = floor(g), f = fract(g) - 0.5;
  f += (acak2(i) - 0.5) * 0.3;
  float a = atan(f.y, f.x) + acak(i) * 6.28, r = length(f);
  float kelopak = 0.28 * (0.55 + 0.45 * cos(5.0 * a));
  vec3 w = vec3(0.05, 0.55, 0.55);
  vec3 warna = acak(i + 7.0) < 0.33 ? vec3(1.0, 0.35, 0.55) : acak(i + 7.0) < 0.66 ? vec3(1.0, 0.95, 0.95) : vec3(1.0, 0.6, 0.15);
  w = mix(w, warna, 1.0 - smoothstep(kelopak - 0.02, kelopak, r));
  w = mix(w, vec3(1.0, 0.85, 0.2), 1.0 - smoothstep(0.05, 0.07, r));
  return w;
}
vec3 motif(int no, vec2 q) {
  if (no == 0) return motifLoreng(q);
  if (no == 1) return motifKawung(q);
  if (no == 2) return motifParang(q);
  if (no == 3) return motifGaris(q, vec3(0.86, 0.1, 0.14), vec3(0.97));
  if (no == 4) return motifGaris(q, vec3(0.1, 0.3, 0.85), vec3(0.97));
  if (no == 5) return motifKotak(q);
  if (no == 6) return motifPolkadot(q);
  if (no == 7) return motifTutul(q);
  if (no == 8) return motifZebra(q);
  if (no == 9) return motifGalaksi(q);
  if (no == 10) return motifPelangi(q);
  return motifBunga(q);
}
vec3 emas(vec2 q, float s) {
  vec3 g = vec3(1.0, 0.77, 0.28);
  float kilap = pow(clamp((s - 0.6) / 1.3, 0.0, 1.0), 2.0) * 1.2;
  float sapuan = 1.0 - smoothstep(0.0, 0.08, abs(fract(q.x * 0.35 + q.y * 0.25 - uWaktu * 0.35) - 0.5));
  return g * (0.25 + 0.75 * s) + vec3(1.0, 0.95, 0.8) * (kilap + sapuan * 0.35);
}
vec2 koordMotif(vec2 p) {
  vec2 d = (p - uBingkaiMotif.xy) / uBingkaiMotif.z;
  float c = cos(uBingkaiMotif.w), s = sin(uBingkaiMotif.w);
  return vec2(d.x * c + d.y * s, -d.x * s + d.y * c);
}

#ifdef LENGKAP
// ---------- Cantik & riasan ----------
vec3 klipWarna(vec3 c) {
  float l = dot(c, LUM), n = min(min(c.r, c.g), c.b), x = max(max(c.r, c.g), c.b);
  if (n < 0.0) c = l + (c - l) * l / max(l - n, 1e-4);
  if (x > 1.0) c = l + (c - l) * (1.0 - l) / max(x - l, 1e-4);
  return c;
}
/** Warna c dengan terang l (mode campur "color"): rona riasan, terang-gelap kulit asli. */
vec3 aturLum(vec3 c, float l) { return klipWarna(c + (l - dot(c, LUM))); }

/** Versi buram video dari mipmap (murah): 5 titik di tingkat lod. */
vec3 kabur(vec2 q, float lod) {
  vec2 t = exp2(lod) / uRes;
  vec3 s = textureLod(uVideo, q, lod).rgb * 0.4;
  s += (textureLod(uVideo, q + vec2(t.x, 0.0), lod).rgb + textureLod(uVideo, q - vec2(t.x, 0.0), lod).rgb
      + textureLod(uVideo, q + vec2(0.0, t.y), lod).rgb + textureLod(uVideo, q - vec2(0.0, t.y), lod).rgb) * 0.15;
  return s;
}

// ---------- Latar virtual ----------
/** Latar buram: hanya piksel latar yang dirata-rata supaya warna badan tidak "luber" ke latar. */
vec3 kaburLatar(vec2 q, float lod) {
  vec2 t = exp2(lod) / uRes;
  vec3 jumlah = vec3(0.0);
  float bobot = 0.0;
  for (int i = 0; i < 12; i++) {
    float r = i == 0 ? 0.0 : sqrt(float(i) / 11.0) * 2.2;
    vec2 o = vec2(cos(float(i) * 2.39996), sin(float(i) * 2.39996)) * r * t;
    float w = 0.04 + texture(uMasker, q + o).b;
    jumlah += textureLod(uVideo, q + o, lod).rgb * w;
    bobot += w;
  }
  return jumlah / bobot;
}

/** Lingkaran cahaya buram (bokeh) yang melayang pelan. palet 0 = putih-pink, 1 = lampu kota, 2 = emas. */
vec3 bokeh(vec2 q, float banyak, int palet) {
  vec3 s = vec3(0.0);
  for (int lapis = 0; lapis < 2; lapis++) {
    float fl = float(lapis);
    vec2 g = q * (3.0 + fl * 2.5) + vec2(uWaktu * (0.03 + fl * 0.02), -uWaktu * 0.015);
    vec2 i = floor(g), f = fract(g) - 0.5;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 o = vec2(float(x), float(y));
      vec2 sel = i + o + fl * 17.0;
      if (acak(sel) > banyak) continue;
      float rad = mix(0.16, 0.42, acak(sel + 9.2)) * (1.0 - fl * 0.3);
      float d = length(f - o - (acak2(sel + 3.3) - 0.5) * 0.7);
      float bulat = (1.0 - smoothstep(rad * 0.86, rad, d)) * (0.6 + 0.4 * smoothstep(rad * 0.4, rad, d));
      float h = acak(sel + 5.5);
      vec3 w = palet == 0 ? mix(vec3(1.0, 0.92, 0.96), vec3(1.0, 0.6, 0.8), h)
             : palet == 1 ? hsv(vec3(fract(0.05 + h * 0.75), 0.65, 1.0))
             : mix(vec3(1.0, 0.78, 0.35), vec3(1.0, 0.93, 0.7), h);
      s += w * bulat * (0.3 + 0.12 * sin(uWaktu * 0.8 + h * 30.0)) * (1.0 - fl * 0.35);
    }
  }
  return s;
}

/** Latar buatan (koordinat layar, tidak ikut dicerminkan). */
vec3 latarBuatan(int no, vec2 uvL) {
  float asp = uRes.x / uRes.y;
  vec2 q = vec2((uvL.x - 0.5) * asp, uvL.y - 0.5);
  float t = uWaktu;
  if (no == 0) { // Studio foto: kertas latar abu hangat + sorot lampu di belakang badan
    vec3 w = mix(vec3(0.8, 0.79, 0.8), vec3(0.46, 0.46, 0.5), uvL.y);
    w *= 1.0 + 0.28 * (1.0 - smoothstep(0.0, 0.75, length(q - vec2(0.0, -0.12))));
    return w * (1.0 - 0.38 * smoothstep(0.45, 1.15, length(q)));
  }
  if (no == 1) { // Senja di pantai
    float cakrawala = 0.63;
    if (uvL.y < cakrawala) {
      float h = uvL.y / cakrawala;
      vec3 w = mix(vec3(0.22, 0.13, 0.42), vec3(1.0, 0.52, 0.3), pow(h, 1.5));
      w = mix(w, vec3(1.0, 0.84, 0.55), pow(h, 7.0) * 0.65);
      float d = length(vec2(q.x, uvL.y - cakrawala + 0.1));
      w += vec3(1.0, 0.65, 0.3) * 0.45 * exp(-d * 7.0);
      return mix(w, vec3(1.0, 0.94, 0.78), 1.0 - smoothstep(0.072, 0.08, d));
    }
    float h = (uvL.y - cakrawala) / (1.0 - cakrawala);
    vec3 w = mix(vec3(0.55, 0.3, 0.38), vec3(0.1, 0.09, 0.24), pow(h, 0.7));
    float kolom = exp(-abs(q.x) * (5.0 + h * 5.0));
    float ombak = smoothstep(0.3, 1.0, sin(uvL.y * 260.0 / (0.25 + h) + t * 1.8 + sin(q.x * 25.0 + t) * 2.0));
    return w + vec3(1.0, 0.72, 0.42) * kolom * ombak * (0.6 - h * 0.4);
  }
  if (no == 2) { // Kamar pink berkilau
    vec3 w = mix(vec3(1.0, 0.8, 0.87), vec3(0.83, 0.72, 0.96), uvL.y + 0.15 * sin(q.x * 2.2));
    return min(w + bokeh(q, 0.45, 0), vec3(1.0));
  }
  if (no == 3) { // Kota malam
    vec3 w = mix(vec3(0.03, 0.04, 0.12), vec3(0.12, 0.06, 0.2), uvL.y);
    return w + bokeh(q + vec2(0.0, 0.3), 0.55, 1) * (0.4 + 0.6 * uvL.y);
  }
  if (no == 4) return motifGalaksi(q * 2.4);
  if (no == 5) { // Panggung: lampu sorot bergerak + kabut
    vec3 w = mix(vec3(0.07, 0.02, 0.12), vec3(0.01, 0.0, 0.03), uvL.y);
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      vec2 d = q - vec2((fi - 1.0) * 0.35 * asp, -0.62);
      float sudut = sin(t * 0.55 + fi * 2.1) * 0.45;
      vec2 arah = vec2(sin(sudut), cos(sudut));
      float maju = dot(d, arah);
      float samping = abs(d.x * arah.y - d.y * arah.x);
      float kerucut = (1.0 - smoothstep(0.0, 0.04 + maju * 0.3, samping)) * smoothstep(0.0, 0.15, maju);
      vec3 warna = i == 0 ? vec3(1.0, 0.3, 0.7) : i == 1 ? vec3(0.35, 0.6, 1.0) : vec3(1.0, 0.78, 0.3);
      w += warna * kerucut * 0.42;
    }
    w += vec3(0.45, 0.2, 0.6) * 0.18 * fbm(q * 3.0 + vec2(t * 0.08, 0.0));
    return w + vec3(0.6, 0.25, 0.8) * 0.25 * smoothstep(0.75, 1.0, uvL.y);
  }
  if (no == 6) { // Langit berawan
    vec3 w = mix(vec3(0.42, 0.68, 0.98), vec3(0.86, 0.93, 1.0), uvL.y);
    float awan = smoothstep(0.42, 0.72, fbm(q * vec2(1.6, 2.6) + vec2(t * 0.015, 0.0)));
    return mix(w, vec3(1.0), awan * 0.9);
  }
  if (no == 7) { // Neon retro: matahari bergaris + lantai kisi
    float cakrawala = 0.58;
    if (uvL.y < cakrawala) {
      vec3 w = mix(vec3(0.1, 0.02, 0.22), vec3(0.85, 0.2, 0.55), pow(uvL.y / cakrawala, 2.0));
      vec2 m = vec2(q.x, uvL.y - cakrawala + 0.17);
      float garis = step(0.0, sin((uvL.y - cakrawala) * 120.0)) + step(m.y, -0.03);
      float mentari = (1.0 - smoothstep(0.2, 0.205, length(m))) * min(1.0, garis);
      return mix(w, mix(vec3(1.0, 0.85, 0.3), vec3(1.0, 0.3, 0.55), smoothstep(-0.2, 0.15, m.y)), mentari);
    }
    float h = uvL.y - cakrawala;
    vec2 g = vec2(q.x / (h + 0.02) * 0.5, 0.25 / (h + 0.02) + t * 0.8);
    vec2 a = abs(fract(g) - 0.5) / max(fwidth(g), vec2(1e-4));  // tebal garis ±2 piksel di mana pun
    float kisi = (1.0 - smoothstep(0.6, 1.6, min(a.x, a.y))) * smoothstep(0.0, 0.1, h);
    vec3 lantai = mix(vec3(0.06, 0.0, 0.12), vec3(0.16, 0.02, 0.24), min(1.0, h * 2.5));
    return mix(lantai, vec3(0.15, 0.95, 1.0), kisi) + vec3(0.95, 0.2, 0.6) * 0.35 * exp(-h * 20.0);
  }
  // Mewah: gelap kecokelatan + kilau emas
  vec3 w = mix(vec3(0.16, 0.1, 0.06), vec3(0.04, 0.03, 0.02), length(q));
  return w + bokeh(q, 0.5, 2) * 0.9;
}

// ---------- Filter warna ----------
vec3 kontras(vec3 c, float k, float tengah) { return (c - tengah) * k + tengah; }
vec3 jenuh(vec3 c, float k) { return mix(vec3(dot(c, LUM)), c, k); }
float vinyet(float kuat) {
  vec2 d = vUv - 0.5;
  d.x *= uRes.x / uRes.y;
  return 1.0 - kuat * smoothstep(0.35, 1.05, length(d));
}
float bintikFilm() { return acak(floor(vUv * uRes) + fract(uWaktu * 7.13) * 91.7) - 0.5; }

vec3 filterWarna(vec3 c, int no, vec2 uvVideo) {
  float l = dot(c, LUM);
  if (no == 0) return jenuh(kontras(c, 1.08, 0.5), 1.35) + 0.02;                              // Cerah
  if (no == 1) return jenuh(c * vec3(1.08, 1.0, 0.84), 1.1) + vec3(0.03, 0.015, 0.0);           // Hangat
  if (no == 2) return c * vec3(0.9, 1.0, 1.12) + vec3(0.0, 0.01, 0.03);                         // Sejuk
  if (no == 3) return (jenuh(c, 0.7) * 0.86 + 0.07) * vec3(1.07, 1.0, 0.86) * vinyet(0.45) + bintikFilm() * 0.07; // Film lama
  if (no == 4) return vec3(smoothstep(-0.03, 1.02, l));                                         // Hitam putih
  if (no == 5) return (vec3(l * 1.07, l * 0.9, l * 0.68) * 0.92 + 0.05) * vinyet(0.3);          // Sepia
  if (no == 6) {                                                                                // Sinematik
    vec3 w = mix(c * vec3(0.86, 1.02, 1.1), c * vec3(1.12, 1.0, 0.84), smoothstep(0.15, 0.75, l));
    return jenuh(kontras(w, 1.12, 0.45), 1.12) * vinyet(0.3);
  }
  if (no == 7) return jenuh(c, 0.72) * 0.8 + vec3(0.15, 0.12, 0.15);                            // Pastel
  if (no == 8) return jenuh(kontras(c, 1.4, 0.42), 0.82) * vinyet(0.6);                         // Drama
  if (no == 9) {                                                                                // Neon
    vec3 w = mix(vec3(0.05, 0.75, 1.0) * (l * 1.4 + 0.05), vec3(1.0, 0.2, 0.8) * (l * 1.2 + 0.1), smoothstep(0.2, 0.75, l));
    return mix(c, w, 0.6) * 1.1;
  }
  if (no == 10) {                                                                               // TV jadul
    vec3 w = jenuh(c, 0.55) * vec3(0.95, 1.03, 0.92) * (0.84 + 0.16 * sin(vUv.y * uRes.y * 1.6));
    w *= 1.0 + 0.1 * smoothstep(0.42, 0.5, abs(fract(vUv.y * 0.6 - uWaktu * 0.12) - 0.5));
    return w * vinyet(0.55) + bintikFilm() * 0.1;
  }
  if (no == 11) {                                                                               // Pop art: warna dipadatkan + titik raster
    vec3 w = floor(clamp(jenuh(c, 1.6), 0.0, 1.0) * 4.0 + 0.5) / 4.0;
    vec2 g = vUv * uRes / max(5.0, uRes.y / 120.0);
    float d = length(fract(vec2(g.x + g.y, g.y - g.x) * 0.7071) - 0.5);
    return mix(w, w * 0.3, (1.0 - smoothstep(0.0, 0.07, d - (1.0 - l) * 0.55)) * 0.8);
  }
  vec3 cahaya = textureLod(uVideo, uvVideo, 4.0).rgb;                                           // Mimpi: cahaya berpendar
  return jenuh(1.0 - (1.0 - c) * (1.0 - cahaya * 0.5), 0.85) * vec3(1.03, 0.98, 1.04) + 0.03;
}
#endif

void main() {
  vec2 p = vUv * uRes;

  // 1) Tarik-dorong piksel di sekitar titik wajah (pemetaan balik, jatuhan halus).
  vec2 geser = vec2(0.0);
  for (int i = 0; i < MAKS_TITIK; i++) {
    if (i >= uJumlahTitik) break;
    vec4 t = uTitik[i];
    vec2 rs = uRS[i];
    vec2 dp = p - t.xy;
    float r = length(dp);
    if (r < rs.x) {
      float x = r / rs.x;
      float w = 1.0 - x * x;
      w *= w;
      geser += (t.zw + dp * rs.y) * w;
    }
  }
  // uvL = posisi layar sebelum dicerminkan: masker kulit & riasan digambar di koordinat layar dan ikut tergeser.
  vec2 uvL = clamp((p - geser) / uRes, vec2(0.0), vec2(1.0));
  vec2 uv = uCermin ? vec2(1.0 - uvL.x, uvL.y) : uvL;
  vec3 c = textureLod(uVideo, uv, 0.0).rgb;
  vec2 uvSumber = uv;

  // 1b) AI Nyata: ambil piksel sesuai aliran AI di potongan wajah, campur warna baru, tepi dihaluskan.
  if (uAI) {
    vec2 d = uv * uRes - uAIc;
    float det = uAIx.x * uAIy.y - uAIy.x * uAIx.y;
    vec2 ab = vec2(d.x * uAIy.y - d.y * uAIy.x, uAIx.x * d.y - uAIx.y * d.x) / det;
    vec2 q = ab * 0.5 + 0.5;
    float tepi = min(min(q.x, 1.0 - q.x), min(q.y, 1.0 - q.y));
    if (tepi > 0.0) {
      vec4 g = texture(uAIGerak, q);
      vec2 ab2 = ab + g.xy;
      vec2 uv2 = clamp((uAIc + uAIx * ab2.x + uAIy * ab2.y) / uRes, vec2(0.0), vec2(1.0));
      vec3 ai = mix(textureLod(uVideo, uv2, 0.0).rgb, texture(uAIWarna, q).rgb, clamp(g.z, 0.0, 1.0));
      float k = smoothstep(0.0, 0.06, tepi);
      c = mix(c, ai, k);
      if (k > 0.5) {
        uvSumber = uv2;
        uvL = uCermin ? vec2(1.0 - uv2.x, uv2.y) : uv2;
      }
    }
  }

#ifdef LENGKAP
  // 1c) Mode Cantik: pori & noda kecil diratakan (garis tegas seperti tepi hidung tetap), kulit dicerahkan.
  if (uCantik) {
    float kulit = texture(uKulit, uvL).a;
    if (kulit > 0.004) {
      if (uHalus > 0.0) {
        vec3 beda = c - kabur(uvSumber, uLodKulit);
        c -= beda * (0.85 * uHalus * kulit * (1.0 - smoothstep(0.05, 0.16, length(beda))));
      }
      if (uCerah > 0.0) {
        float k = uCerah * kulit;
        // Sedikit berkilau, bukan memutihkan: warna kulit asli tetap terjaga.
        c = mix(c, 1.0 - (1.0 - c) * (1.0 - c * 0.5), k * 0.3) * mix(vec3(1.0), vec3(1.02, 1.0, 1.0), k);
      }
    }
  }

  // 1d) Riasan: rona riasan dengan terang-gelap kulit asli (kilau bibir & bayangan tetap); riasan gelap = dikalikan.
  if (uRias) {
    vec4 r = texture(uRiasan, uvL);
    if (uRiasRambut && uAdaMasker) r.a *= 1.0 - smoothstep(0.35, 0.75, texture(uMasker, uv).g);
    if (r.a > 0.004) {
      float Lt = dot(r.rgb, LUM);
      vec3 rona = aturLum(r.rgb, dot(c, LUM) * 0.92 + Lt * 0.08);
      c = mix(c, mix(rona, c * r.rgb * 1.2, 1.0 - smoothstep(0.06, 0.5, Lt)), r.a);
    }
  }
#endif
  float L = dot(c, vec3(0.299, 0.587, 0.114));

  vec3 m = uAdaMasker ? texture(uMasker, uv).rgb : vec3(0.0);
  float mBaju = smoothstep(0.35, 0.75, m.r);
  float mRambut = smoothstep(0.5, 0.85, m.g);

  // 2) Rambut — kecerahan asli dipertahankan supaya helai rambut tetap terlihat.
  if (uModeRambut > 0 && uAdaMasker) {
    // Batas atas rendah: tepi masker yang mengenai latar terang tidak boleh jadi cahaya berpendar.
    float s = clamp(L / max(uRataLRambut, 0.04), 0.25, 1.35);
    vec3 target = uModeRambut == 2 ? hsv(vec3(fract(vUv.y * 1.5 + vUv.x * 0.5 - uWaktu * 0.25), 0.8, 1.0)) : uWarnaRambut;
    c = mix(c, target * pow(s, 0.9) * 0.85, mRambut * 0.9);
  }

  // 3) Baju — warna/motif baru dikalikan bayangan lipatan kain asli.
  float bayang = clamp(L / max(uRataLBaju, 0.04), 0.3, 1.9);
  // Bagian yang jauh lebih terang (kemeja putih di balik jas gelap) diredam supaya tidak silau.
  float bayangLembut = bayang < 1.0 ? bayang : 1.0 + (bayang - 1.0) * 0.45;
  if (uModeBaju > 0 && uAdaMasker) {
    vec3 baru;
    if (uModeBaju == 1) baru = uWarnaBaju * pow(bayangLembut, 0.85);
    else if (uMotif == 11) baru = emas(koordMotif(p), bayangLembut);
    else baru = motif(uMotif, koordMotif(p)) * pow(bayangLembut, 0.85);
    c = mix(c, clamp(baru, 0.0, 1.0), mBaju);
  }

  // 4) Kostum — dipotong sesuai area baju supaya tangan di depan badan tetap tampil.
  if (uAdaKostum) {
    vec4 k = texture(uKostum, vUv);
    float klip = uAdaMasker ? mix(1.0, mBaju, uKlipKostum) : 1.0;
    vec3 kw = k.rgb * mix(1.0, clamp(bayangLembut, 0.5, 1.3), 0.55);
    c = mix(c, kw, k.a * klip);
  }

  // 5) Rona wajah (merah saat marah, kebiruan saat sedih).
  for (int i = 0; i < MAKS_RONA; i++) {
    if (i >= uJumlahRona) break;
    vec4 g = uRonaGeo[i];
    vec2 sd = uRonaSudut[i];
    vec2 dp = p - g.xy;
    float cs = cos(sd.x), sn = sin(sd.x);
    vec2 l = vec2(dp.x * cs + dp.y * sn, -dp.x * sn + dp.y * cs);
    float e = length(l / g.zw);
    float kuat = 1.0 - smoothstep(0.35, 1.0, e);
    if (sd.y > 0.5) kuat *= 1.0 - smoothstep(-0.35, 0.15, l.y / g.w);
    vec4 w = uRonaWarna[i];
    vec3 diwarnai = c * mix(vec3(1.0), w.rgb, 0.7) + w.rgb * 0.05;
    c = mix(c, diwarnai, kuat * w.a);
  }

#ifdef LENGKAP
  // 6) Latar virtual: buram, buatan, atau foto sendiri.
  if (uModeLatarV > 0 && uAdaMasker) {
    float mL = smoothstep(0.4, 0.75, m.b);
    if (mL > 0.0) {
      vec3 bg = uModeLatarV == 1 ? kaburLatar(uv, uLodLatar)
              : uModeLatarV == 3 ? texture(uLatarGambar, (vUv - 0.5) * uSkalaGambar + 0.5).rgb
              : latarBuatan(uLatarNo, vUv);
      c = mix(c, bg, mL);
    }
  }

  // 7) Filter warna untuk seluruh gambar.
  if (uFilter >= 0) c = mix(c, clamp(filterWarna(c, uFilter, uvSumber), 0.0, 1.0), uKuatFilter);

#endif

  // 8) Layar hijau untuk OBS/vMix/Resolume: latar diganti warna polos yang mudah di-key (paling akhir, tanpa filter).
  if (uLatar && uAdaMasker) c = mix(c, uWarnaLatar, smoothstep(0.4, 0.75, m.b));

  hasil = vec4(c, 1.0);
}`;

export interface DataBaju {
  mode: 0 | 1 | 2;
  warna: RGB;
  motif: number;
  rataL: number;
  /** Titik pusat, skala, dan sudut motif agar motif ikut bergerak bersama badan. */
  bingkai: [number, number, number, number];
}

export interface DataRambut {
  mode: 0 | 1 | 2;
  warna: RGB;
  rataL: number;
}

export interface DataRona {
  x: number;
  y: number;
  rx: number;
  ry: number;
  sudut: number;
  warna: readonly [number, number, number];
  kuat: number;
  atasSaja: boolean;
}

export interface DataRender {
  cermin: boolean;
  waktu: number;
  dorongan: Dorongan[];
  baju: DataBaju;
  rambut: DataRambut;
  rona: DataRona[];
  adaKostum: boolean;
  klipKostum: number;
  /** Warna latar polos (Mode Siaran) atau null bila latar asli. */
  latar?: [number, number, number] | null;
  /** AI Nyata: potongan wajah baku saat ini (piksel video), atau null bila mati. */
  ai?: Selaras | null;
  /** Mode Cantik (masker kulit lewat aturKulit): penghalus & pencerah 0..1, lod = tingkat mipmap penghalus. */
  cantik?: { halus: number; cerah: number; lod: number } | null;
  /** Riasan aktif (warna lewat aturRiasan). */
  rias?: boolean;
  /** Riasan dipotong masker rambut (butuh masker pemisah yang masih segar). */
  riasRambut?: boolean;
  /** Latar virtual: 1 buram (lod = kekuatan), 2 buatan nomor `no`, 3 foto (aturLatarGambar). */
  latarV?: { mode: 1 | 2 | 3; no: number; lod: number } | null;
  filter?: { no: number; kuat: number } | null;
}

export const sumberWarna = (lengkap: boolean) => SHADER_WARNA.replace('__FITUR__', lengkap ? '#define LENGKAP' : '');

/** Nomor filter yang memakai cahaya berpendar dari mipmap video (lihat filterWarna). */
const FILTER_PENDAR = 12;

export class Pengolah {
  readonly kanvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext;
  private program: WebGLProgram;
  private lok: Record<string, WebGLUniformLocation | null> = {};
  private texVideo: WebGLTexture;
  private texMasker: WebGLTexture;
  private texKostum: WebGLTexture;
  private texAIGerak: WebGLTexture;
  private texAIWarna: WebGLTexture;
  private texKulit: WebGLTexture;
  private texRiasan: WebGLTexture;
  private texLatar: WebGLTexture;
  private rasioLatar = 16 / 9;
  private mipVideo = false;
  private adaMasker = false;
  private bufTitik = new Float32Array(MAKS_TITIK * 4);
  private bufRS = new Float32Array(MAKS_TITIK * 2);
  private bufRonaGeo = new Float32Array(MAKS_RONA * 4);
  private bufRonaWarna = new Float32Array(MAKS_RONA * 4);
  private bufRonaSudut = new Float32Array(MAKS_RONA * 2);
  /** false = perangkat hanya sanggup shader dasar (tanpa cantik, riasan, latar virtual, filter). */
  readonly lengkap: boolean = true;

  constructor() {
    this.kanvas = document.createElement('canvas');
    const gl = this.kanvas.getContext('webgl2', { alpha: false, antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: false });
    if (!gl) throw new Error('WEBGL2_TIDAK_ADA');
    this.gl = gl;
    try {
      this.program = this.buatProgram(SHADER_TITIK, sumberWarna(true));
    } catch (e) {
      console.warn('Shader lengkap gagal, memakai versi dasar:', e);
      this.program = this.buatProgram(SHADER_TITIK, sumberWarna(false));
      this.lengkap = false;
    }
    gl.bindVertexArray(gl.createVertexArray());
    this.texVideo = this.buatTekstur();
    this.texMasker = this.buatTekstur();
    this.texKostum = this.buatTekstur();
    this.texAIGerak = this.buatTekstur();
    this.texAIWarna = this.buatTekstur();
    this.texKulit = this.buatTekstur();
    this.texRiasan = this.buatTekstur();
    this.texLatar = this.buatTekstur();
    gl.useProgram(this.program);
    const nama = [
      'uVideo', 'uMasker', 'uKostum', 'uRes', 'uCermin', 'uWaktu', 'uJumlahTitik', 'uTitik', 'uRS',
      'uAdaMasker', 'uModeBaju', 'uWarnaBaju', 'uMotif', 'uRataLBaju', 'uBingkaiMotif',
      'uModeRambut', 'uWarnaRambut', 'uRataLRambut', 'uAdaKostum', 'uKlipKostum', 'uLatar', 'uWarnaLatar',
      'uJumlahRona', 'uRonaGeo', 'uRonaWarna', 'uRonaSudut', 'uAIGerak', 'uAIWarna', 'uAI', 'uAIc', 'uAIx', 'uAIy',
      'uKulit', 'uRiasan', 'uLatarGambar', 'uCantik', 'uHalus', 'uCerah', 'uLodKulit', 'uRias', 'uRiasRambut',
      'uModeLatarV', 'uLatarNo', 'uLodLatar', 'uSkalaGambar', 'uFilter', 'uKuatFilter',
    ];
    for (const n of nama) this.lok[n] = gl.getUniformLocation(this.program, n);
    gl.uniform1i(this.lok.uVideo, 0);
    gl.uniform1i(this.lok.uMasker, 1);
    gl.uniform1i(this.lok.uKostum, 2);
    gl.uniform1i(this.lok.uAIGerak, 3);
    gl.uniform1i(this.lok.uAIWarna, 4);
    gl.uniform1i(this.lok.uKulit, 5);
    gl.uniform1i(this.lok.uRiasan, 6);
    gl.uniform1i(this.lok.uLatarGambar, 7);
    for (const t of [this.texAIGerak, this.texAIWarna]) {
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, 1, 1, 0, gl.RGBA, gl.FLOAT, new Float32Array(4));
    }
    // Tekstur kosong 1x1 supaya sampler selalu valid.
    for (const t of [this.texKostum, this.texMasker, this.texKulit, this.texRiasan, this.texLatar]) {
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    }
  }

  private buatShader(jenis: number, sumber: string) {
    const gl = this.gl;
    const s = gl.createShader(jenis)!;
    gl.shaderSource(s, sumber);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('Shader gagal: ' + gl.getShaderInfoLog(s));
    return s;
  }

  private buatProgram(vs: string, fs: string) {
    const gl = this.gl;
    const p = gl.createProgram()!;
    gl.attachShader(p, this.buatShader(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, this.buatShader(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('Program gagal: ' + gl.getProgramInfoLog(p));
    return p;
  }

  private buatTekstur() {
    const gl = this.gl;
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  aturUkuran(lebar: number, tinggi: number) {
    if (this.kanvas.width !== lebar || this.kanvas.height !== tinggi) {
      this.kanvas.width = lebar;
      this.kanvas.height = tinggi;
    }
  }

  get hilang() {
    return this.gl.isContextLost();
  }

  /** Masker 3 kanal (r = baju, g = rambut, b = latar belakang), nilai 0..255. */
  aturMasker(data: Uint8Array, lebar: number, tinggi: number) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.texMasker);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, lebar, tinggi, 0, gl.RGB, gl.UNSIGNED_BYTE, data);
    this.adaMasker = true;
  }

  hapusMasker() {
    this.adaMasker = false;
  }

  aturKostum(sumber: HTMLCanvasElement) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.texKostum);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sumber);
  }

  /** Masker kulit wajah (alfa) untuk Mode Cantik, digambar di koordinat layar. */
  aturKulit(sumber: HTMLCanvasElement) {
    this.unggahKanvas(5, this.texKulit, sumber);
  }

  /** Warna riasan (rgb) + kekuatannya (alfa), digambar di koordinat layar. */
  aturRiasan(sumber: HTMLCanvasElement) {
    this.unggahKanvas(6, this.texRiasan, sumber);
  }

  private unggahKanvas(unit: number, tekstur: WebGLTexture, sumber: HTMLCanvasElement) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tekstur);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sumber);
  }

  /** Foto latar pilihan pengguna (dipasang sekali; mipmap supaya tidak kasar saat diperkecil). */
  aturLatarGambar(sumber: TexImageSource, lebar: number, tinggi: number) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE7);
    gl.bindTexture(gl.TEXTURE_2D, this.texLatar);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sumber);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    this.rasioLatar = lebar / Math.max(1, tinggi);
  }

  /** Keluaran AI Nyata terbaru (RGBA float, ukuran x ukuran, baris atas dulu). */
  aturAI(gerak: Float32Array, warna: Float32Array, ukuran: number) {
    const gl = this.gl;
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, this.texAIGerak);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, ukuran, ukuran, 0, gl.RGBA, gl.FLOAT, gerak);
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, this.texAIWarna);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, ukuran, ukuran, 0, gl.RGBA, gl.FLOAT, warna);
  }

  gambar(video: TexImageSource, d: DataRender) {
    const gl = this.gl;
    const { width: W, height: H } = this.kanvas;
    gl.viewport(0, 0, W, H);
    gl.useProgram(this.program);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texVideo);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
    // Mipmap video hanya dibuat bila ada yang butuh versi buram (penghalus kulit, latar buram, filter pendar).
    const perluMip = !!(d.cantik?.halus || d.latarV?.mode === 1 || d.filter?.no === FILTER_PENDAR);
    if (perluMip) gl.generateMipmap(gl.TEXTURE_2D);
    if (perluMip !== this.mipVideo) {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, perluMip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      this.mipVideo = perluMip;
    }
    const tekstur = [this.texVideo, this.texMasker, this.texKostum, this.texAIGerak, this.texAIWarna, this.texKulit, this.texRiasan, this.texLatar];
    tekstur.forEach((t, i) => {
      if (i === 0) return;
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t);
    });

    const L = this.lok;
    gl.uniform1i(L.uCantik, d.cantik ? 1 : 0);
    if (d.cantik) {
      gl.uniform1f(L.uHalus, d.cantik.halus);
      gl.uniform1f(L.uCerah, d.cantik.cerah);
      gl.uniform1f(L.uLodKulit, d.cantik.lod);
    }
    gl.uniform1i(L.uRias, d.rias ? 1 : 0);
    gl.uniform1i(L.uRiasRambut, d.riasRambut ? 1 : 0);
    gl.uniform1i(L.uModeLatarV, d.latarV?.mode ?? 0);
    if (d.latarV) {
      gl.uniform1i(L.uLatarNo, d.latarV.no);
      gl.uniform1f(L.uLodLatar, d.latarV.lod);
      const a = W / H;
      const r = this.rasioLatar;
      gl.uniform2f(L.uSkalaGambar, r > a ? a / r : 1, r > a ? 1 : r / a);
    }
    gl.uniform1i(L.uFilter, d.filter ? d.filter.no : -1);
    gl.uniform1f(L.uKuatFilter, d.filter?.kuat ?? 0);
    gl.uniform1i(L.uAI, d.ai ? 1 : 0);
    if (d.ai) {
      gl.uniform2f(L.uAIc, d.ai.c.x, d.ai.c.y);
      gl.uniform2f(L.uAIx, d.ai.x.x, d.ai.x.y);
      gl.uniform2f(L.uAIy, d.ai.y.x, d.ai.y.y);
    }
    gl.uniform2f(L.uRes, W, H);
    gl.uniform1i(L.uCermin, d.cermin ? 1 : 0);
    gl.uniform1f(L.uWaktu, d.waktu % 1000);

    // Bila titik melebihi batas, buang yang paling lemah.
    let dorongan = d.dorongan;
    if (dorongan.length > MAKS_TITIK) {
      dorongan = [...dorongan]
        .sort((a, b) => Math.hypot(b.dx, b.dy) + Math.abs(b.skala) * b.rad - (Math.hypot(a.dx, a.dy) + Math.abs(a.skala) * a.rad))
        .slice(0, MAKS_TITIK);
    }
    dorongan.forEach((t, i) => {
      this.bufTitik.set([t.x, t.y, t.dx, t.dy], i * 4);
      this.bufRS.set([t.rad, t.skala], i * 2);
    });
    gl.uniform1i(L.uJumlahTitik, dorongan.length);
    gl.uniform4fv(L.uTitik, this.bufTitik);
    gl.uniform2fv(L.uRS, this.bufRS);

    gl.uniform1i(L.uAdaMasker, this.adaMasker ? 1 : 0);
    gl.uniform1i(L.uModeBaju, d.baju.mode);
    gl.uniform3fv(L.uWarnaBaju, d.baju.warna);
    gl.uniform1i(L.uMotif, d.baju.motif);
    gl.uniform1f(L.uRataLBaju, d.baju.rataL);
    gl.uniform4fv(L.uBingkaiMotif, d.baju.bingkai);
    gl.uniform1i(L.uModeRambut, d.rambut.mode);
    gl.uniform3fv(L.uWarnaRambut, d.rambut.warna);
    gl.uniform1f(L.uRataLRambut, d.rambut.rataL);
    gl.uniform1i(L.uAdaKostum, d.adaKostum ? 1 : 0);
    gl.uniform1f(L.uKlipKostum, d.klipKostum);
    gl.uniform1i(L.uLatar, d.latar ? 1 : 0);
    gl.uniform3fv(L.uWarnaLatar, d.latar ?? [0, 0, 0]);

    const rona = d.rona.slice(0, MAKS_RONA);
    rona.forEach((r, i) => {
      this.bufRonaGeo.set([r.x, r.y, r.rx, r.ry], i * 4);
      this.bufRonaWarna.set([r.warna[0], r.warna[1], r.warna[2], r.kuat], i * 4);
      this.bufRonaSudut.set([r.sudut, r.atasSaja ? 1 : 0], i * 2);
    });
    gl.uniform1i(L.uJumlahRona, rona.length);
    gl.uniform4fv(L.uRonaGeo, this.bufRonaGeo);
    gl.uniform4fv(L.uRonaWarna, this.bufRonaWarna);
    gl.uniform2fv(L.uRonaSudut, this.bufRonaSudut);

    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
