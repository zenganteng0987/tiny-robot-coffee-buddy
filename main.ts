// Tiny Robot Coffee Buddy — main.ts
// Program menggambar robot kecil memegang cangkir kopi sebagai PNG persegi
// 1024x1024 ke /output/entry.png. Node 22, stdlib saja (node:fs, node:zlib,
// node:path). PNG ditulis sendiri (deflate + CRC32). Deterministik, tanpa
// network, tanpa baca file dari luar repo. Render 2x lalu downsample.
const fs = require("node:fs");
const zlib = require("node:zlib");
const path = require("node:path");

const S = 2048; // render 2x
const W = 1024;
const buf = new Uint8Array(S * S * 4);

function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function setPx(x, y, c, a) {
  if (x < 0 || y < 0 || x >= S || y >= S) return;
  const i = (y * S + x) * 4;
  if (a >= 1) { buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2]; buf[i + 3] = 255; }
  else {
    buf[i] = Math.round(buf[i] * (1 - a) + c[0] * a);
    buf[i + 1] = Math.round(buf[i + 1] * (1 - a) + c[1] * a);
    buf[i + 2] = Math.round(buf[i + 2] * (1 - a) + c[2] * a);
    buf[i + 3] = 255;
  }
}
function circle(cx, cy, r, hex, a) {
  const c = rgb(hex);
  const x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(S - 1, Math.ceil(cx + r));
  const y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(S - 1, Math.ceil(cy + r));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const dx = x - cx, dy = y - cy, d = Math.sqrt(dx * dx + dy * dy);
    if (d <= r) {
      const aa = a === undefined ? 1 : a;
      const edge = Math.min(1, Math.max(0, (r - d + 1) / 2));
      setPx(x, y, c, aa * edge);
    }
  }
}
function ellipse(cx, cy, rx, ry, hex, a) {
  const c = rgb(hex);
  const x0 = Math.max(0, Math.floor(cx - rx)), x1 = Math.min(S - 1, Math.ceil(cx + rx));
  const y0 = Math.max(0, Math.floor(cy - ry)), y1 = Math.min(S - 1, Math.ceil(cy + ry));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const dx = (x - cx) / rx, dy = (y - cy) / ry, d = dx * dx + dy * dy;
    if (d <= 1) {
      const aa = a === undefined ? 1 : a;
      const edge = Math.min(1, Math.max(0, (1 - Math.sqrt(d)) * rx * 0.5 + 0.5));
      setPx(x, y, c, aa * Math.min(1, edge));
    }
  }
}
function rrect(x, y, w, h, r, hex, a) {
  const c = rgb(hex);
  const aa = a === undefined ? 1 : a;
  const x0 = Math.max(0, Math.floor(x)), x1 = Math.min(S - 1, Math.ceil(x + w));
  const y0 = Math.max(0, Math.floor(y)), y1 = Math.min(S - 1, Math.ceil(y + h));
  for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
    const nx = Math.max(x + r, Math.min(xx, x + w - r));
    const ny = Math.max(y + r, Math.min(yy, y + h - r));
    const dx = xx - nx, dy = yy - ny;
    if (dx * dx + dy * dy <= r * r) setPx(xx, yy, c, aa);
  }
}
function arc(cx, cy, r, a0, a1, thick, hex) {
  const steps = Math.max(8, Math.floor((a1 - a0) * r / 4));
  for (let i = 0; i <= steps; i++) {
    const t = a0 + (a1 - a0) * (i / steps);
    circle(cx + Math.cos(t) * r, cy + Math.sin(t) * r, thick, hex, 1);
  }
}
function steam(cx, cyTop, cyBot, amp, hex) {
  // uap melingkar: rantai lingkaran kecil mengecil ke atas
  const n = 26;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const y = cyBot - t * (cyBot - cyTop);
    const x = cx + Math.sin(t * Math.PI * 2.2) * amp * (0.4 + t);
    const r = 26 * (1 - t * 0.45) + 8;
    circle(x, y, r, hex, 0.16);
  }
}

// ---- latar: krem hangat + glow radial ----
const BG = rgb("#FFF1DC");
for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
  const i = (y * S + x) * 4;
  const dx = (x - S / 2) / (S / 2), dy = (y - S * 0.46) / (S / 2);
  const d = Math.sqrt(dx * dx + dy * dy);
  const g = Math.max(0, 1 - d);
  const warm = g * g * 46;
  buf[i] = Math.min(255, BG[0] + warm);
  buf[i + 1] = Math.min(255, BG[1] + warm * 0.55);
  buf[i + 2] = Math.min(255, BG[2] + warm * 0.15);
  buf[i + 3] = 255;
}
// titik bintang kecil
const dots = [[300, 300], [1740, 340], [1620, 1560], [420, 1620], [1850, 900], [180, 880], [1500, 180], [560, 200]];
for (const d of dots) circle(d[0], d[1], 9, "#E8A94F", 0.85);
for (const d of dots) circle(d[0], d[1], 4, "#FFF8EC", 0.9);

// ---- bayangan lembut di bawah robot ----
ellipse(1024, 1740, 560, 90, "#D9A05B", 0.28);
ellipse(1024, 1740, 430, 66, "#C98F45", 0.22);

// ---- badan robot (membulat) ----
rrect(700, 1150, 648, 520, 240, "#F2E3C8", 1);          // badan krem
ellipse(1024, 1300, 300, 90, "#FFE9C4", 0.55);          // kilau badan
// panel dada
rrect(924, 1330, 200, 130, 40, "#8FC7B8", 1);
circle(1024, 1395, 26, "#FFF3D6", 1);
circle(1024, 1395, 12, "#E2603F", 1);
// kaki kecil
ellipse(880, 1690, 110, 55, "#B4703A", 1);
ellipse(1168, 1690, 110, 55, "#B4703A", 1);

// ---- kepala kubah membulat ----
circle(1024, 760, 420, "#F6E7C9", 1);                  // kepala
ellipse(1024, 640, 330, 150, "#FFF6E2", 0.6);           // kilau kepala
// telinga samping
circle(610, 800, 70, "#D98E4A", 1);
circle(1438, 800, 70, "#D98E4A", 1);
circle(610, 800, 38, "#FFF3D6", 1);
circle(1438, 800, 38, "#FFF3D6", 1);

// ---- antena + bola bercahaya ----
rrect(1006, 300, 36, 110, 18, "#B4703A", 1);
circle(1024, 285, 62, "#FFB84D", 0.45);
circle(1024, 285, 46, "#FFB84D", 1);
circle(1010, 272, 14, "#FFF6DB", 1);

// ---- mata besar berkilau ----
ellipse(880, 760, 92, 118, "#FFFFFF", 1);
ellipse(1168, 760, 92, 118, "#FFFFFF", 1);
circle(880, 780, 52, "#3A2A1E", 1);
circle(1168, 780, 52, "#3A2A1E", 1);
circle(862, 758, 18, "#FFFFFF", 1);
circle(1150, 758, 18, "#FFFFFF", 1);
circle(898, 800, 8, "#FFFFFF", 0.9);
circle(1186, 800, 8, "#FFFFFF", 0.9);
// pipi merona
ellipse(760, 920, 62, 40, "#F28B82", 0.75);
ellipse(1288, 920, 62, 40, "#F28B82", 0.75);
// senyum kecil hangat
arc(1024, 900, 110, Math.PI * 0.15, Math.PI * 0.85, 16, "#7A4A2B");

// ---- cangkir besar di depan, dipeluk kedua tangan ----
// uap
steam(1024, 1050, 1290, 46, "#FFFFFF");
// badan cangkir
rrect(800, 1290, 448, 330, 90, "#E2603F", 1);
rrect(800, 1290, 448, 90, 90, "#F0784F", 1);
// kopi hangat di atas
ellipse(1024, 1300, 210, 42, "#6B3A1F", 1);
ellipse(1024, 1300, 170, 30, "#8A5A30", 1);
// gagang
arc(1268, 1455, 78, -Math.PI * 0.55, Math.PI * 0.55, 26, "#E2603F");
// lencana biji kopi di cangkir (ganti hati yang bentuknya rusak di varian A)
circle(1024, 1490, 54, "#FFF3D6", 1);
ellipse(1024, 1490, 26, 38, "#6B3A1F", 1);
arc(1024, 1490, 30, Math.PI * 0.7, Math.PI * 1.35, 7, "#FFF3D6");
// lengan memeluk dari samping
ellipse(742, 1470, 120, 70, "#F6E7C9", 1);
ellipse(1306, 1470, 120, 70, "#F6E7C9", 1);
circle(770, 1470, 62, "#F6E7C9", 1);
circle(1278, 1470, 62, "#F6E7C9", 1);

// ---- downsample 2x -> 1024 ----
const out = new Uint8Array(W * W * 4);
for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
  let r = 0, g = 0, b = 0, a = 0;
  for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
    const i = ((y * 2 + dy) * S + (x * 2 + dx)) * 4;
    r += buf[i]; g += buf[i + 1]; b += buf[i + 2]; a += buf[i + 3];
  }
  const o = (y * W + x) * 4;
  out[o] = r / 4; out[o + 1] = g / 4; out[o + 2] = b / 4; out[o + 3] = a / 4;
}

// ---- PNG encode ----
const CRC_TABLE = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c >>> 0;
}
function crc32(b) {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(W, 4);
ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
const raw = Buffer.alloc(W * (W * 4 + 1));
for (let y = 0; y < W; y++) {
  raw[y * (W * 4 + 1)] = 0;
  raw.set(out.subarray(y * W * 4, (y + 1) * W * 4), y * (W * 4 + 1) + 1);
}
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk("IHDR", ihdr),
  chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);
const dest = process.argv[2] || "/output/entry.png";
fs.mkdirSync(path.dirname(dest), { recursive: true });
fs.writeFileSync(dest, png);
console.log("wrote " + dest + " " + png.length + " bytes");
