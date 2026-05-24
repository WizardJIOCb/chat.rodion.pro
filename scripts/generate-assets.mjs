import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const outDir = join(process.cwd(), "public", "assets");
mkdirSync(outDir, { recursive: true });

const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n += 1) {
  let c = n;
  for (let k = 0; k < 8; k += 1) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[n] = c >>> 0;
}

function crc32(buffer) {
  let c = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    c = crcTable[(c ^ buffer[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuffer = Buffer.from(type);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])));
  return Buffer.concat([length, typeBuffer, data, crc]);
}

function png(width, height, paint) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const row = y * (width * 4 + 1);
    raw[row] = 0;
    for (let x = 0; x < width; x += 1) {
      const [r, g, b, a = 255] = paint(x, y, width, height).map((v) =>
        Math.max(0, Math.min(255, Math.round(v))),
      );
      const i = row + 1 + x * 4;
      raw[i] = r;
      raw[i + 1] = g;
      raw[i + 2] = b;
      raw[i + 3] = a;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function mix(a, b, t) {
  return a.map((v, i) => v + (b[i] - v) * t);
}

function distance(x1, y1, x2, y2) {
  return Math.hypot(x1 - x2, y1 - y2);
}

function save(name, width, height, paint) {
  writeFileSync(join(outDir, name), png(width, height, paint));
}

function avatar(name, base, accent, warm) {
  save(name, 160, 160, (x, y, w, h) => {
    const nx = x / w;
    const ny = y / h;
    let color = mix(base, accent, Math.min(1, nx * 0.65 + ny * 0.45));
    const glowA = Math.max(0, 1 - distance(x, y, w * 0.34, h * 0.28) / 84);
    const glowB = Math.max(0, 1 - distance(x, y, w * 0.72, h * 0.72) / 76);
    color = mix(color, warm, glowA * 0.72);
    color = mix(color, [255, 255, 255], glowB * 0.2);
    const ring = Math.abs(distance(x, y, w * 0.52, h * 0.5) - 54) < 2.8;
    if (ring) color = mix(color, [255, 255, 255], 0.42);
    return color;
  });
}

avatar("avatar-alina.png", [42, 157, 218], [126, 87, 194], [255, 175, 110]);
avatar("avatar-nikita.png", [37, 191, 160], [32, 107, 198], [255, 210, 99]);
avatar("avatar-family.png", [238, 117, 91], [144, 74, 201], [255, 226, 153]);
avatar("avatar-design.png", [63, 81, 181], [0, 188, 212], [255, 112, 135]);

save("wallpaper.png", 1200, 900, (x, y, w, h) => {
  const nx = x / w;
  const ny = y / h;
  let color = mix([215, 233, 243], [239, 245, 242], nx * 0.52 + ny * 0.28);
  const dots = (Math.sin(x / 28) + Math.cos(y / 34)) * 0.5;
  color = mix(color, [255, 255, 255], Math.max(0, dots) * 0.05);
  const ribbon = Math.sin((x + y * 0.65) / 72);
  if (ribbon > 0.93) color = mix(color, [80, 170, 215], 0.08);
  if ((x + y) % 113 < 1) color = mix(color, [255, 190, 120], 0.12);
  return color;
});

save("sample-photo.png", 900, 620, (x, y, w, h) => {
  const nx = x / w;
  const ny = y / h;
  let color = mix([33, 144, 190], [247, 184, 98], nx * 0.65 + ny * 0.25);
  const tableTop = y > h * 0.58;
  if (tableTop) {
    color = mix([44, 53, 63], [84, 102, 118], nx);
  }
  const screen = x > w * 0.16 && x < w * 0.62 && y > h * 0.18 && y < h * 0.54;
  if (screen) {
    const strip = Math.floor((x - w * 0.16) / 46) % 3;
    color =
      strip === 0
        ? [232, 246, 252]
        : strip === 1
          ? [160, 224, 202]
          : [255, 218, 142];
    const shadow = Math.max(0, (y - h * 0.18) / (h * 0.36));
    color = mix(color, [30, 44, 56], shadow * 0.15);
  }
  const keyboard = x > w * 0.2 && x < w * 0.68 && y > h * 0.68 && y < h * 0.78;
  if (keyboard) color = mix([230, 235, 239], [172, 183, 190], nx * 0.3);
  const cup = distance(x, y, w * 0.78, h * 0.7) < 62;
  if (cup) color = mix([255, 248, 235], [255, 196, 120], ny);
  const plant = distance(x, y, w * 0.82, h * 0.32) < 90 && y < h * 0.42;
  if (plant) color = mix([50, 174, 124], [16, 98, 88], nx);
  return color;
});
