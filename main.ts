// Pukul tiga pagi, kulkas berubah jadi ruang sidang darurat para sisa makanan.
// Kue cokelat bersumpah ia belum disentuh siapa pun, padahal bekas gigitan
// di sisinya masih segar dan remah-remahnya berserakan di piring.
// Karton susu berdiri berjaga seperti satpam shift malam yang tidak percaya,
// sementara pizza, keju, wortel, dan brokoli berkumpul mengelilingi lilin
// kecil untuk memutuskan: siapa sebenarnya yang lapar tengah malam ini?
// Satu frame, satu lelucon: yang paling bersalah justru yang paling gugup.

import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync, statSync } from "node:fs";
import { join } from "node:path";

const W = 1024;
const H = 1024;
const px = new Uint8Array(W * H * 4);

type RGBA = [number, number, number, number];
const C = (hex: string, a = 255): RGBA => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
  a,
];

const INK = C("#101826");
const WALL_TOP = C("#1b3a56");
const WALL_BOT = C("#0c1d30");

function blend(x: number, y: number, col: RGBA): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 4;
  const a = col[3] / 255;
  px[i] = Math.round(col[0] * a + px[i] * (1 - a));
  px[i + 1] = Math.round(col[1] * a + px[i + 1] * (1 - a));
  px[i + 2] = Math.round(col[2] * a + px[i + 2] * (1 - a));
  px[i + 3] = 255;
}

function rect(x0: number, y0: number, x1: number, y1: number, col: RGBA): void {
  for (let y = Math.max(0, Math.floor(y0)); y < Math.min(H, y1); y++)
    for (let x = Math.max(0, Math.floor(x0)); x < Math.min(W, x1); x++) blend(x, y, col);
}

function roundedRect(x0: number, y0: number, x1: number, y1: number, r: number, col: RGBA): void {
  for (let y = Math.floor(y0); y < y1; y++) {
    for (let x = Math.floor(x0); x < x1; x++) {
      const cx = Math.max(x0 + r, Math.min(x, x1 - r));
      const cy = Math.max(y0 + r, Math.min(y, y1 - r));
      if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) blend(x, y, col);
    }
  }
}

function ellipse(cx: number, cy: number, rx: number, ry: number, col: RGBA): void {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
      if (d <= 1) blend(x, y, col);
    }
}

function circle(cx: number, cy: number, r: number, col: RGBA): void {
  ellipse(cx, cy, r, r, col);
}

function polygon(pts: [number, number][], col: RGBA): void {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const x0 = Math.floor(Math.min(...xs));
  const x1 = Math.ceil(Math.max(...xs));
  const y0 = Math.floor(Math.min(...ys));
  const y1 = Math.ceil(Math.max(...ys));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i];
        const [xj, yj] = pts[j];
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
      }
      if (inside) blend(x, y, col);
    }
  }
}

function line(x0: number, y0: number, x1: number, y1: number, w: number, col: RGBA): void {
  const r = w / 2;
  const minX = Math.floor(Math.min(x0, x1) - r);
  const maxX = Math.ceil(Math.max(x0, x1) + r);
  const minY = Math.floor(Math.min(y0, y1) - r);
  const maxY = Math.ceil(Math.max(y0, y1) + r);
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len2 = dx * dx + dy * dy || 1;
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      let t = ((x - x0) * dx + (y - y0) * dy) / len2;
      t = Math.max(0, Math.min(1, t));
      const qx = x0 + t * dx;
      const qy = y0 + t * dy;
      if ((x - qx) ** 2 + (y - qy) ** 2 <= r * r) blend(x, y, col);
    }
  }
}

function arc(cx: number, cy: number, r: number, a0: number, a1: number, w: number, col: RGBA): void {
  const steps = 40;
  let prev: [number, number] = [cx + r * Math.cos(a0), cy + r * Math.sin(a0)];
  for (let i = 1; i <= steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps;
    const p: [number, number] = [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    line(prev[0], prev[1], p[0], p[1], w, col);
    prev = p;
  }
}

// A pair of cartoon eyes; pupils offset by (dx, dy) to sell the acting.
function eyes(cx: number, cy: number, gap: number, r: number, dx: number, dy: number): void {
  for (const s of [-1, 1]) {
    const ex = cx + s * gap;
    ellipse(ex, cy, r + 5, r * 1.25 + 5, INK);
    ellipse(ex, cy, r, r * 1.25, C("#ffffff"));
    circle(ex + dx, cy + dy, r * 0.48, INK);
    circle(ex + dx + r * 0.16, cy + dy - r * 0.18, r * 0.15, C("#ffffff"));
  }
}

// ---------- background: fridge interior ----------
for (let y = 0; y < H; y++) {
  const t = y / H;
  const col: RGBA = [
    Math.round(WALL_TOP[0] + (WALL_BOT[0] - WALL_TOP[0]) * t),
    Math.round(WALL_TOP[1] + (WALL_BOT[1] - WALL_TOP[1]) * t),
    Math.round(WALL_TOP[2] + (WALL_BOT[2] - WALL_TOP[2]) * t),
    255,
  ];
  rect(0, y, W, y + 1, col);
}
// side walls (door shelves hinted at the edges)
rect(0, 0, 46, H, C("#26506e"));
rect(W - 46, 0, W, H, C("#26506e"));
rect(46, 0, 58, H, C("#122c42"));
rect(W - 58, 0, W - 46, H, C("#122c42"));
// cold light cone from the ceiling lamp
polygon([[452, 96], [572, 96], [880, 800], [144, 800]], C("#bfe6ff", 34));
polygon([[478, 96], [546, 96], [760, 800], [264, 800]], C("#dff3ff", 30));
// ceiling lamp
roundedRect(438, 52, 586, 104, 24, INK);
roundedRect(450, 62, 574, 96, 16, C("#eaf7ff"));
ellipse(512, 108, 150, 26, C("#cfeeff", 90));

// ---------- clock showing 3 o'clock ----------
circle(872, 168, 74, INK);
circle(872, 168, 64, C("#f4f8fb"));
for (let i = 0; i < 12; i++) {
  const a = (i / 12) * Math.PI * 2;
  circle(872 + 50 * Math.cos(a), 168 + 50 * Math.sin(a), i % 3 === 0 ? 6 : 3.5, C("#33506b"));
}
line(872, 168, 872, 122, 11, INK); // minute hand up
line(872, 168, 912, 168, 13, INK); // hour hand at 3
circle(872, 168, 9, C("#e5484d"));

// ---------- upper shelf with sleepy jars ----------
rect(96, 292, 928, 310, C("#7fb6cf"));
rect(96, 310, 928, 322, C("#3d6d87"));
// jam jar, asleep
roundedRect(128, 196, 216, 294, 18, INK);
roundedRect(136, 204, 208, 286, 14, C("#c93b4e"));
roundedRect(128, 182, 216, 212, 12, C("#f2b33d"));
arc(158, 244, 13, 0.15 * Math.PI, 0.85 * Math.PI, 6, INK);
arc(188, 244, 13, 0.15 * Math.PI, 0.85 * Math.PI, 6, INK);
// bottle, asleep
roundedRect(248, 176, 316, 294, 20, INK);
roundedRect(256, 184, 308, 286, 16, C("#3f9e63"));
rect(272, 146, 292, 182, C("#3f9e63"));
roundedRect(266, 134, 298, 152, 6, C("#f2b33d"));
arc(282, 238, 15, 0.15 * Math.PI, 0.85 * Math.PI, 6, INK);
// egg carton silhouette right of lamp
roundedRect(700, 238, 856, 294, 16, INK);
roundedRect(708, 246, 848, 286, 12, C("#d9c9a8"));
for (const ex of [742, 782, 822]) ellipse(ex, 252, 17, 20, C("#fff6e3"));

// ---------- main shelf ----------
ellipse(512, 812, 440, 46, C("#06121e", 120)); // floor shadow pool
rect(70, 782, 954, 806, C("#9fd0e4"));
rect(70, 806, 954, 826, C("#477b96"));
// lower shelf, dim eggs
rect(70, 946, 954, 966, C("#5d8ba3"));
for (const ex of [180, 250, 770, 845]) {
  ellipse(ex, 918, 30, 36, C("#1d3549"));
  ellipse(ex, 914, 25, 31, C("#7e9db2"));
}

// ---------- milk carton on guard duty (left) ----------
ellipse(208, 792, 118, 20, C("#06121e", 130));
// spear / broom handle held upright
line(320, 330, 336, 786, 13, C("#8a5a33"));
polygon([[306, 336], [334, 336], [320, 262]], C("#cfd8e0"));
polygon([[306, 336], [334, 336], [320, 262]], C("#000000", 0));
// body
roundedRect(112, 400, 304, 786, 14, INK);
roundedRect(122, 410, 294, 776, 10, C("#f7fbff"));
// gable roof
polygon([[112, 408], [304, 408], [258, 318], [158, 318]], INK);
polygon([[124, 400], [292, 400], [252, 330], [164, 330]], C("#2e7fc2"));
line(208, 330, 208, 400, 8, C("#1c5c8f"));
// blue label band + cow spot
rect(122, 612, 294, 700, C("#2e7fc2"));
ellipse(168, 656, 34, 24, C("#ffffff"));
ellipse(252, 668, 26, 18, C("#ffffff"));
// vigilant face, pupils locked onto the cake
eyes(208, 500, 42, 27, 13, 2);
line(150, 452, 196, 466, 11, INK); // suspicious brows
line(266, 452, 220, 466, 11, INK);
line(178, 566, 238, 566, 10, INK); // flat unimpressed mouth
// arm gripping the spear
line(296, 656, 330, 620, 30, INK);
line(296, 656, 330, 620, 20, C("#f7fbff"));
circle(331, 618, 18, INK);
circle(331, 618, 13, C("#f7fbff"));
// feet
ellipse(160, 792, 34, 13, INK);
ellipse(258, 792, 34, 13, INK);

// ---------- broccoli witness (peeking in from the far right) ----------
line(912, 660, 912, 786, 40, INK);
line(912, 660, 912, 786, 29, C("#a8d97c"));
for (const [bx, by, br] of [[872, 612, 44], [914, 578, 52], [948, 620, 40], [910, 632, 46]] as const) {
  circle(bx, by, br + 6, INK);
  circle(bx, by, br, C("#2f9e4f"));
}
circle(892, 578, 11, C("#57c46e"));
circle(934, 600, 9, C("#57c46e"));
eyes(910, 624, 23, 15, -7, 0);
ellipse(910, 664, 10, 13, INK); // small shocked "o"

// ---------- pizza slice (right), pointing at the cake ----------
ellipse(796, 792, 130, 20, C("#06121e", 130));
polygon([[700, 420], [918, 420], [812, 782]], INK);
polygon([[714, 434], [904, 434], [812, 762]], C("#f6c945"));
// crust
roundedRect(692, 392, 926, 452, 30, INK);
roundedRect(702, 402, 916, 442, 22, C("#d98a3d"));
ellipse(760, 420, 40, 13, C("#eda653"));
ellipse(862, 420, 40, 13, C("#eda653"));
// pepperoni, kept clear of the face so it never reads as hair
for (const [pxx, pyy, pr] of [[748, 500, 27], [882, 506, 25], [812, 688, 24]] as const) {
  circle(pxx, pyy, pr + 5, C("#8f2b2b"));
  circle(pxx, pyy, pr, C("#d64545"));
  circle(pxx - 8, pyy - 8, 6, C("#f0836b"));
}
// melted cheese drips, tucked at the crust corners away from pepperoni
ellipse(724, 472, 13, 24, C("#f6c945"));
ellipse(902, 472, 13, 24, C("#f6c945"));
// shocked face looking left at the cake
eyes(812, 566, 34, 22, -11, -2);
ellipse(812, 628, 15, 19, INK);
// accusing arm pointing left, below the bite so the hand stays visible
line(744, 644, 688, 622, 24, INK);
line(744, 644, 688, 622, 15, C("#f6c945"));
circle(682, 620, 16, INK);
circle(682, 620, 11, C("#f6c945"));

// ---------- THE CAKE (center): pretending to be untouched ----------
ellipse(512, 798, 216, 26, C("#06121e", 140));
// plate
ellipse(512, 776, 212, 40, INK);
ellipse(512, 768, 202, 34, C("#e8f2f8"));
ellipse(512, 764, 168, 26, C("#c9dde8"));
// cake body
roundedRect(356, 520, 668, 758, 26, INK);
roundedRect(366, 530, 658, 748, 20, C("#6b3a24"));
// frosting drips down the sides
for (const [dx, dl] of [[396, 58], [452, 84], [516, 62], [580, 88], [634, 54]] as const) {
  roundedRect(dx - 17, 528, dx + 17, 528 + dl, 16, C("#4a2415"));
}
// top surface
ellipse(512, 528, 156, 44, INK);
ellipse(512, 522, 146, 38, C("#8a4f2c"));
ellipse(512, 518, 118, 28, C("#a3623a"));
// THE BITE: scallops carved INTO the silhouette on the top-right edge,
// filled with the fridge-wall colour behind the cake, with a pale crumb
// rim on the cake side so the missing chunk reads instantly.
for (const [bx, by, br] of [[662, 492, 40], [666, 546, 37], [662, 598, 33]] as const) {
  circle(bx, by, br, C("#2e5069"));
  arc(bx, by, br - 6, 0.52 * Math.PI, 1.48 * Math.PI, 10, C("#e8b478"));
}
// cherry on top, knocked sideways by the crime
line(478, 470, 512, 428, 8, C("#2f7a3d"));
circle(466, 486, 34, INK);
circle(466, 486, 27, C("#e5484d"));
circle(456, 476, 9, C("#ffb3b3"));
// guilty face: eyes darting away from the milk, toward the viewer-left
eyes(492, 648, 46, 30, -16, 6);
line(424, 596, 472, 584, 11, INK); // raised worried brows
line(560, 596, 512, 584, 11, INK);
arc(492, 726, 26, 1.12 * Math.PI, 1.88 * Math.PI, 9, INK); // wobbly frown
// frosting smear at the mouth corner + crumbs on the plate
ellipse(530, 716, 16, 10, C("#a3623a"));
for (const [cx2, cy2, cr] of [[612, 756, 9], [646, 766, 7], [584, 768, 6], [676, 752, 8], [420, 762, 6]] as const) {
  circle(cx2, cy2, cr, C("#8a4f2c"));
}
// sweat drop of pure guilt
polygon([[392, 566], [372, 606], [412, 606]], C("#9fdcff"));
circle(392, 606, 20, C("#9fdcff"));
circle(384, 600, 6, C("#ffffff"));

// ---------- carrot + cheese wedge in the front row ----------
polygon([[330, 700], [398, 700], [364, 824]], INK);
polygon([[340, 706], [388, 706], [364, 806]], C("#f07f2e"));
line(348, 740, 380, 740, 7, C("#c25e1c"));
line(354, 772, 376, 772, 7, C("#c25e1c"));
// green top
line(364, 700, 340, 652, 13, C("#2f9e4f"));
line(364, 700, 366, 646, 13, C("#2f9e4f"));
line(364, 700, 392, 656, 13, C("#2f9e4f"));
eyes(364, 726, 17, 12, 6, -2);

polygon([[636, 824], [770, 824], [770, 724]], INK);
polygon([[650, 814], [758, 814], [758, 742]], C("#ffd23e"));
circle(722, 792, 15, C("#e0a91e"));
circle(692, 806, 10, C("#e0a91e"));
circle(742, 764, 9, C("#e0a91e"));
eyes(716, 786, 18, 12, -6, -3);

// ---------- the secret-meeting candle, front and center ----------
// kept low so the flame never covers the cake's guilty frown
ellipse(512, 812, 118, 52, C("#ffb84d", 40)); // warm glow pool
roundedRect(488, 780, 536, 852, 10, INK);
roundedRect(496, 788, 528, 844, 8, C("#fff3d6"));
ellipse(512, 788, 16, 7, C("#ffe3a3"));
// flame
ellipse(512, 750, 26, 38, C("#ff9a2e", 110));
polygon([[512, 702], [532, 750], [512, 778], [492, 750]], C("#ff9a2e"));
polygon([[512, 726], [524, 752], [512, 770], [500, 752]], C("#ffd23e"));
ellipse(512, 758, 7, 11, C("#fff6d8"));

// vignette corners for the 3 a.m. mood
for (const [vx, vy] of [[0, 0], [W, 0], [0, H], [W, H]] as const) {
  ellipse(vx, vy, 240, 240, C("#040b14", 46));
}

// ---------- PNG encoder (hand-rolled) ----------
const CRC_TABLE = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c;
}
function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

const raw = new Uint8Array(H * (1 + W * 4));
for (let y = 0; y < H; y++) {
  raw[y * (1 + W * 4)] = 0; // filter: none
  raw.set(px.subarray(y * W * 4, (y + 1) * W * 4), y * (1 + W * 4) + 1);
}
const ihdr = new Uint8Array(13);
const ihdrView = new DataView(ihdr.buffer);
ihdrView.setUint32(0, W);
ihdrView.setUint32(4, H);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // color type RGBA
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", new Uint8Array(0)),
]);

const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
mkdirSync(outDir, { recursive: true });
const outPath = join(outDir, "entry.png");
writeFileSync(outPath, png);

const size = statSync(outPath).size;
if (W !== 1024 || H !== 1024) throw new Error(`Bad dimensions ${W}x${H}`);
if (size > 1048576) throw new Error(`PNG too large: ${size} bytes > 1048576`);
console.log(`Wrote ${outPath} (${W}x${H}, ${size} bytes)`);
