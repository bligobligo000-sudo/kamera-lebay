// Pengolah gambar WebGL2: tarik-dorong piksel wajah, ganti warna/motif baju & rambut, kostum, rona wajah.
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

const SHADER_WARNA = `#version 300 es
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
  vec2 uv = (p - geser) / uRes;
  if (uCermin) uv.x = 1.0 - uv.x;
  uv = clamp(uv, vec2(0.0), vec2(1.0));
  vec3 c = texture(uVideo, uv).rgb;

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
      vec3 ai = mix(texture(uVideo, uv2).rgb, texture(uAIWarna, q).rgb, clamp(g.z, 0.0, 1.0));
      c = mix(c, ai, smoothstep(0.0, 0.06, tepi));
    }
  }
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

  // 6) Layar hijau untuk OBS/vMix/Resolume: latar diganti warna polos yang mudah di-key.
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
}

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
  private adaMasker = false;
  private bufTitik = new Float32Array(MAKS_TITIK * 4);
  private bufRS = new Float32Array(MAKS_TITIK * 2);
  private bufRonaGeo = new Float32Array(MAKS_RONA * 4);
  private bufRonaWarna = new Float32Array(MAKS_RONA * 4);
  private bufRonaSudut = new Float32Array(MAKS_RONA * 2);

  constructor() {
    this.kanvas = document.createElement('canvas');
    const gl = this.kanvas.getContext('webgl2', { alpha: false, antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: false });
    if (!gl) throw new Error('WEBGL2_TIDAK_ADA');
    this.gl = gl;
    this.program = this.buatProgram(SHADER_TITIK, SHADER_WARNA);
    gl.bindVertexArray(gl.createVertexArray());
    this.texVideo = this.buatTekstur();
    this.texMasker = this.buatTekstur();
    this.texKostum = this.buatTekstur();
    this.texAIGerak = this.buatTekstur();
    this.texAIWarna = this.buatTekstur();
    gl.useProgram(this.program);
    const nama = [
      'uVideo', 'uMasker', 'uKostum', 'uRes', 'uCermin', 'uWaktu', 'uJumlahTitik', 'uTitik', 'uRS',
      'uAdaMasker', 'uModeBaju', 'uWarnaBaju', 'uMotif', 'uRataLBaju', 'uBingkaiMotif',
      'uModeRambut', 'uWarnaRambut', 'uRataLRambut', 'uAdaKostum', 'uKlipKostum', 'uLatar', 'uWarnaLatar',
      'uJumlahRona', 'uRonaGeo', 'uRonaWarna', 'uRonaSudut', 'uAIGerak', 'uAIWarna', 'uAI', 'uAIc', 'uAIx', 'uAIy',
    ];
    for (const n of nama) this.lok[n] = gl.getUniformLocation(this.program, n);
    gl.uniform1i(this.lok.uVideo, 0);
    gl.uniform1i(this.lok.uMasker, 1);
    gl.uniform1i(this.lok.uKostum, 2);
    gl.uniform1i(this.lok.uAIGerak, 3);
    gl.uniform1i(this.lok.uAIWarna, 4);
    for (const t of [this.texAIGerak, this.texAIWarna]) {
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, 1, 1, 0, gl.RGBA, gl.FLOAT, new Float32Array(4));
    }
    // Tekstur kosong 1x1 supaya sampler selalu valid.
    gl.bindTexture(gl.TEXTURE_2D, this.texKostum);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    gl.bindTexture(gl.TEXTURE_2D, this.texMasker);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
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
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.texMasker);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.texKostum);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, this.texAIGerak);
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, this.texAIWarna);

    const L = this.lok;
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
