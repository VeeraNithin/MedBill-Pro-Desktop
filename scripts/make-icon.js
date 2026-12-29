const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

// Generate a clean 256x256 PNG icon (medical teal rounded badge with white cross)
const W = 256, H = 256;
const raw = Buffer.alloc((W * 4 + 1) * H);

for (let y = 0; y < H; y++) {
  const rowStart = y * (W * 4 + 1);
  raw[rowStart] = 0;
  for (let x = 0; x < W; x++) {
    const idx = rowStart + 1 + x * 4;
    const dx = Math.max(0, Math.abs(x - 127.5) - 86);
    const dy = Math.max(0, Math.abs(y - 127.5) - 86);
    const insideRounded = (dx * dx + dy * dy) <= (42 * 42);

    if (!insideRounded) {
      raw[idx] = 0; raw[idx + 1] = 0; raw[idx + 2] = 0; raw[idx + 3] = 0;
    } else {
      const inVertCross = Math.abs(x - 128) <= 22 && Math.abs(y - 128) <= 68;
      const inHorizCross = Math.abs(y - 128) <= 22 && Math.abs(x - 128) <= 68;
      if (inVertCross || inHorizCross) {
        raw[idx] = 255; raw[idx + 1] = 255; raw[idx + 2] = 255; raw[idx + 3] = 255;
      } else {
        const t = (x + y) / (W + H);
        raw[idx] = Math.round(13 + t * 2);
        raw[idx + 1] = Math.round(148 - t * 30);
        raw[idx + 2] = Math.round(136 - t * 20);
        raw[idx + 3] = 255;
      }
    }
  }
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8;
ihdr[9] = 6;
ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;

const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk('IHDR', ihdr),
  chunk('IDAT', zlib.deflateSync(raw)),
  chunk('IEND', Buffer.alloc(0))
]);

fs.mkdirSync(path.join(__dirname, '..', 'assets'), { recursive: true });
fs.writeFileSync(path.join(__dirname, '..', 'assets', 'icon.png'), png);
console.log('Generated assets/icon.png (256x256)');
