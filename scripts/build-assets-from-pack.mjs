import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { WORLD_MAPS } from '../src/data/maps.js';

const ROOT = process.cwd();
const PACK = path.join(ROOT, 'assets/The_Last_Ember_Assets/The_Last_Ember_Assets');
const OUT_DIR = path.join(ROOT, 'public/assets');

function decodePNG(filePath) {
  const buf = fs.readFileSync(filePath);
  let pos = 8, width = 0, height = 0, colorType = 0;
  const idatChunks = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString('ascii', pos + 4, pos + 8);
    const data = buf.subarray(pos + 8, pos + 8 + len);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      colorType = data[9];
    } else if (type === 'IDAT') {
      idatChunks.push(data);
    } else if (type === 'IEND') break;
    pos += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idatChunks));
  const bpp = colorType === 6 ? 4 : 3;
  const stride = width * bpp;
  const rgba = Buffer.alloc(width * height * 4);
  const paeth = (a, b, c) => {
    const p = a + b - c;
    const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
  };
  let prev = Buffer.alloc(stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const row = Buffer.from(raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)));
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? row[i - bpp] : 0;
      const b = prev[i];
      const c = i >= bpp ? prev[i - bpp] : 0;
      if (filter === 1) row[i] = (row[i] + a) & 0xff;
      else if (filter === 2) row[i] = (row[i] + b) & 0xff;
      else if (filter === 3) row[i] = (row[i] + ((a + b) >> 1)) & 0xff;
      else if (filter === 4) row[i] = (row[i] + paeth(a, b, c)) & 0xff;
    }
    for (let x = 0; x < width; x++) {
      const si = x * bpp, di = (y * width + x) * 4;
      rgba[di] = row[si];
      rgba[di + 1] = row[si + 1];
      rgba[di + 2] = row[si + 2];
      rgba[di + 3] = bpp === 4 ? row[si + 3] : 255;
    }
    prev = row;
  }
  return { w: width, h: height, buf: rgba, hasAlpha: colorType === 6 };
}

const crcTable = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

const crc32 = (b) => {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = crcTable[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

const pngChunk = (t, d) => {
  const l = Buffer.alloc(4);
  l.writeUInt32BE(d.length, 0);
  const tb = Buffer.from(t, 'ascii');
  const cb = Buffer.alloc(4);
  cb.writeUInt32BE(crc32(Buffer.concat([tb, d])), 0);
  return Buffer.concat([l, tb, d, cb]);
};

function savePNG(absPath, w, h, rgba) {
  fs.mkdirSync(path.dirname(absPath), { recursive: true });
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  fs.writeFileSync(
    absPath,
    Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      pngChunk('IHDR', ihdr),
      pngChunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
      pngChunk('IEND', Buffer.alloc(0))
    ])
  );
}

function loadPack(rel) {
  return decodePNG(path.join(PACK, rel));
}

function cropSub(img, sx, sy, sw, sh) {
  const out = Buffer.alloc(sw * sh * 4);
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      const gx = Math.max(0, Math.min(img.w - 1, sx + x));
      const gy = Math.max(0, Math.min(img.h - 1, sy + y));
      const si = (gy * img.w + gx) * 4;
      const di = (y * sw + x) * 4;
      out[di] = img.buf[si];
      out[di + 1] = img.buf[si + 1];
      out[di + 2] = img.buf[si + 2];
      out[di + 3] = img.buf[si + 3];
    }
  }
  return { w: sw, h: sh, buf: out };
}

function removeDarkBg(img, tol = 32) {
  const sw = img.w, sh = img.h;
  const buf = Buffer.from(img.buf);
  const isBg = (r, g, b, a) => a < 20 || (Math.abs(r - 26) + Math.abs(g - 29) + Math.abs(b - 41) <= tol);
  const vis = new Uint8Array(sw * sh);
  const q = [];
  const pushBg = (x, y) => {
    if (x < 0 || y < 0 || x >= sw || y >= sh) return;
    const idx = y * sw + x;
    if (vis[idx]) return;
    const i = idx * 4;
    if (isBg(buf[i], buf[i + 1], buf[i + 2], buf[i + 3])) {
      vis[idx] = 1;
      q.push([x, y]);
    }
  };
  for (let x = 0; x < sw; x++) { pushBg(x, 0); pushBg(x, sh - 1); }
  for (let y = 0; y < sh; y++) { pushBg(0, y); pushBg(sw - 1, y); }
  while (q.length) {
    const [cx, cy] = q.pop();
    buf[(cy * sw + cx) * 4 + 3] = 0;
    pushBg(cx - 1, cy); pushBg(cx + 1, cy); pushBg(cx, cy - 1); pushBg(cx, cy + 1);
  }
  return { w: sw, h: sh, buf };
}

function trimTransparent(img) {
  let minX = img.w, minY = img.h, maxX = -1, maxY = -1;
  for (let y = 0; y < img.h; y++) {
    for (let x = 0; x < img.w; x++) {
      if (img.buf[(y * img.w + x) * 4 + 3] > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return { w: 1, h: 1, buf: Buffer.alloc(4) };
  return cropSub(img, minX, minY, maxX - minX + 1, maxY - minY + 1);
}

function cleanHairSpots(crop) {
  const out = Buffer.from(crop.buf);
  const maxY = Math.floor(crop.h * 0.48);
  for (let y = 0; y < maxY; y++) {
    for (let x = 0; x < crop.w; x++) {
      const i = (y * crop.w + x) * 4;
      if (out[i + 3] < 20) continue;
      const r = out[i], g = out[i + 1], b = out[i + 2];
      const isNeutralLight = r > 188 && g > 188 && b > 188 && Math.max(r, g, b) - Math.min(r, g, b) < 28;
      if (isNeutralLight && x < Math.floor(crop.w * 0.56)) {
        out[i] = 32; out[i + 1] = 28; out[i + 2] = 44;
      }
    }
  }
  return { w: crop.w, h: crop.h, buf: out };
}

function flipCropX(crop) {
  const out = Buffer.alloc(crop.w * crop.h * 4);
  for (let y = 0; y < crop.h; y++) {
    for (let x = 0; x < crop.w; x++) {
      const si = (y * crop.w + (crop.w - 1 - x)) * 4;
      const di = (y * crop.w + x) * 4;
      out[di] = crop.buf[si]; out[di + 1] = crop.buf[si + 1]; out[di + 2] = crop.buf[si + 2]; out[di + 3] = crop.buf[si + 3];
    }
  }
  return { w: crop.w, h: crop.h, buf: out };
}

function scaleNearestCrop(img, factor) {
  const w = img.w * factor;
  const h = img.h * factor;
  const out = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) {
    const sy = Math.floor(y / factor);
    for (let x = 0; x < w; x++) {
      const sx = Math.floor(x / factor);
      const si = (sy * img.w + sx) * 4;
      const di = (y * w + x) * 4;
      out[di] = img.buf[si]; out[di + 1] = img.buf[si + 1]; out[di + 2] = img.buf[si + 2]; out[di + 3] = img.buf[si + 3];
    }
  }
  return { w, h, buf: out };
}

class Sheet {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.buf = Buffer.alloc(w * h * 4, 0);
  }

  hex(c) {
    if (Array.isArray(c)) return c;
    const clean = c.replace('#', '');
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
      clean.length === 8 ? parseInt(clean.slice(6, 8), 16) : 255
    ];
  }

  px(x, y, color) {
    const ix = Math.round(x), iy = Math.round(y);
    if (ix < 0 || iy < 0 || ix >= this.w || iy >= this.h) return;
    const [r, g, b, a] = this.hex(color);
    if (a === 0) return;
    const idx = (iy * this.w + ix) * 4;
    if (a >= 250) {
      this.buf[idx] = r; this.buf[idx + 1] = g; this.buf[idx + 2] = b; this.buf[idx + 3] = 255;
    } else {
      const sa = a / 255, da = this.buf[idx + 3] / 255, oa = sa + da * (1 - sa);
      if (oa > 0) {
        this.buf[idx] = Math.round((r * sa + this.buf[idx] * da * (1 - sa)) / oa);
        this.buf[idx + 1] = Math.round((g * sa + this.buf[idx + 1] * da * (1 - sa)) / oa);
        this.buf[idx + 2] = Math.round((b * sa + this.buf[idx + 2] * da * (1 - sa)) / oa);
        this.buf[idx + 3] = Math.round(oa * 255);
      }
    }
  }

  rect(x, y, w, h, color) {
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) this.px(x + xx, y + yy, color);
  }

  circle(cx, cy, r, color) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy <= r * r + 0.35) this.px(cx + dx, cy + dy, color);
      }
    }
  }

  ellipse(cx, cy, rx, ry, color) {
    for (let dy = -ry; dy <= ry; dy++) {
      for (let dx = -rx; dx <= rx; dx++) {
        if ((dx * dx) / (rx * rx + 0.01) + (dy * dy) / (ry * ry + 0.01) <= 1.0) this.px(cx + dx, cy + dy, color);
      }
    }
  }

  line(x0, y0, x1, y1, color) {
    let dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx - dy, x = x0, y = y0;
    while (true) {
      this.px(x, y, color);
      if (x === x1 && y === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x += sx; }
      if (e2 < dx) { err += dx; y += sy; }
    }
  }

  outlineRegion(rx, ry, rw, rh, outlineColor = '#090a12') {
    const [or, og, ob, oa] = this.hex(outlineColor);
    const copy = Buffer.from(this.buf);
    const hasOpaque = (x, y) => x >= rx && y >= ry && x < rx + rw && y < ry + rh && copy[(y * this.w + x) * 4 + 3] > 200;
    for (let y = ry; y < ry + rh; y++) {
      for (let x = rx; x < rx + rw; x++) {
        if (copy[(y * this.w + x) * 4 + 3] <= 20 && (hasOpaque(x - 1, y) || hasOpaque(x + 1, y) || hasOpaque(x, y - 1) || hasOpaque(x, y + 1))) {
          const idx = (y * this.w + x) * 4;
          this.buf[idx] = or; this.buf[idx + 1] = og; this.buf[idx + 2] = ob; this.buf[idx + 3] = oa;
        }
      }
    }
  }

  blitNearest(crop, dx, dy, dw, dh, { flipX = false, tint = null, flashWhite = false, alphaMult = 1 } = {}) {
    for (let y = 0; y < dh; y++) {
      const ty = dy + y;
      if (ty < 0 || ty >= this.h) continue;
      const sy = Math.min(crop.h - 1, Math.floor((y / dh) * crop.h));
      for (let x = 0; x < dw; x++) {
        const tx = dx + x;
        if (tx < 0 || tx >= this.w) continue;
        const sxRaw = Math.min(crop.w - 1, Math.floor((x / dw) * crop.w));
        const sx = flipX ? crop.w - 1 - sxRaw : sxRaw;
        const si = (sy * crop.w + sx) * 4;
        const a = Math.round(crop.buf[si + 3] * alphaMult);
        if (a < 20) continue;
        let r = crop.buf[si], g = crop.buf[si + 1], b = crop.buf[si + 2];
        if (flashWhite) {
          r = Math.min(255, Math.round(r * 0.3 + 178));
          g = Math.min(255, Math.round(g * 0.3 + 178));
          b = Math.min(255, Math.round(b * 0.3 + 178));
        } else if (tint) {
          r = Math.min(255, Math.round(r * tint[0]));
          g = Math.min(255, Math.round(g * tint[1]));
          b = Math.min(255, Math.round(b * tint[2]));
        }
        const di = (ty * this.w + tx) * 4;
        if (a >= 240) {
          this.buf[di] = r; this.buf[di + 1] = g; this.buf[di + 2] = b; this.buf[di + 3] = 255;
        } else {
          const sa = a / 255, da = this.buf[di + 3] / 255, oa = sa + da * (1 - sa);
          if (oa > 0) {
            this.buf[di] = Math.round((r * sa + this.buf[di] * da * (1 - sa)) / oa);
            this.buf[di + 1] = Math.round((g * sa + this.buf[di + 1] * da * (1 - sa)) / oa);
            this.buf[di + 2] = Math.round((b * sa + this.buf[di + 2] * da * (1 - sa)) / oa);
            this.buf[di + 3] = Math.round(oa * 255);
          }
        }
      }
    }
  }

  blitContain(crop, cellX, cellY, cellW, cellH, opts = {}) {
    const pad = opts.pad ?? 2;
    const availW = cellW - pad * 2;
    const availH = cellH - pad * 2;
    const scale = opts.noUpscale
      ? Math.min(1, availW / crop.w, availH / crop.h)
      : Math.min(availW / crop.w, availH / crop.h);
    const dw = Math.max(1, Math.round(crop.w * scale));
    const dh = Math.max(1, Math.round(crop.h * scale));
    const dx = cellX + Math.floor((cellW - dw) / 2) + (opts.ox || 0);
    const dy = opts.alignBottom
      ? cellY + cellH - pad - dh + (opts.oy || 0)
      : cellY + Math.floor((cellH - dh) / 2) + (opts.oy || 0);
    this.blitNearest(crop, dx, dy, dw, dh, opts);
  }
}

function hash2(x, y, seed = 1) {
  const n = Math.sin(x * 12.9898 + y * 78.233 + seed * 37.719) * 43758.5453;
  return n - Math.floor(n);
}

// ============================================================================
// ATLAS COLLECTOR
// ============================================================================
const atlasFrames = [];
function addAtlasFrame(name, w, h, drawFn) {
  const s = new Sheet(w, h);
  drawFn(s);
  atlasFrames.push({ name, w, h, buf: s.buf });
}

// ============================================================================
// 1. KAEL SPRITE FRAMES (48x48, authentic 02_Character/sprites cleaned & unified!)
// ============================================================================
function stripIsolatedSpecks(crop, minGroupSize = 16) {
  const { w, h } = crop;
  const buf = Buffer.from(crop.buf);
  const vis = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const start = y * w + x;
      if (vis[start] || buf[start * 4 + 3] <= 20) continue;
      const q = [start];
      const comp = [];
      vis[start] = 1;
      while (q.length) {
        const idx = q.pop();
        comp.push(idx);
        const cx = idx % w;
        const cy = (idx / w) | 0;
        for (const [nx, ny] of [[cx - 1, cy], [cx + 1, cy], [cx, cy - 1], [cx, cy + 1]]) {
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const nIdx = ny * w + nx;
          if (!vis[nIdx] && buf[nIdx * 4 + 3] > 20) {
            vis[nIdx] = 1;
            q.push(nIdx);
          }
        }
      }
      if (comp.length < minGroupSize) {
        for (const idx of comp) buf[idx * 4 + 3] = 0;
      }
    }
  }
  return trimTransparent({ w, h, buf });
}

function cleanKaelCrop(crop, { darkenHair = true } = {}) {
  const buf = Buffer.from(crop.buf);
  const { w, h } = crop;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (buf[i + 3] < 20) continue;
      const r = buf[i], g = buf[i + 1], b = buf[i + 2];

      // Fill AI cutout white/light-gray holes inside hair crown/left edge (e.g. kael_01, kael_13)
      const isNeutralLight = r > 135 && g > 135 && b > 135 && Math.max(r, g, b) - Math.min(r, g, b) < 48;
      if (isNeutralLight && y < h * 0.54 && x < w * 0.58) {
        buf[i] = 26; buf[i + 1] = 24; buf[i + 2] = 38;
        continue;
      }

      // Unify hair highlights so frames never flicker brown vs black
      if (darkenHair && y < h * 0.36 && r > g + 12 && g > b + 8 && r < 175) {
        buf[i] = Math.round(r * 0.42);
        buf[i + 1] = Math.round(g * 0.42);
        buf[i + 2] = Math.round(b * 0.55 + 12);
      }
    }
  }
  return stripIsolatedSpecks({ w, h, buf }, 24);
}

function rotateCrop90CW(crop) {
  const nw = crop.h, nh = crop.w;
  const out = Buffer.alloc(nw * nh * 4);
  for (let y = 0; y < crop.h; y++) {
    for (let x = 0; x < crop.w; x++) {
      const si = (y * crop.w + x) * 4;
      const dx = crop.h - 1 - y;
      const dy = x;
      const di = (dy * nw + dx) * 4;
      out[di] = crop.buf[si];
      out[di + 1] = crop.buf[si + 1];
      out[di + 2] = crop.buf[si + 2];
      out[di + 3] = crop.buf[si + 3];
    }
  }
  return { w: nw, h: nh, buf: out };
}

function makeBackViewKael(crop) {
  // Derive a clean back-facing view from authentic Kael sprites: full hair back + full crimson cloak
  const out = Buffer.from(crop.buf);
  const { w, h } = crop;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (out[i + 3] < 20) continue;
      const r = out[i], g = out[i + 1], b = out[i + 2];
      const lum = (r + g + b) / 3;
      const isDarkOutline = lum < 36;
      if (isDarkOutline) continue;

      if (y < h * 0.47 && x > w * 0.28 && x < w * 0.84) {
        // Uniform textured black hair covering back of head (no eyes/face showing)
        const wave = ((x + y * 2) % 5 === 0) ? 10 : 0;
        out[i] = 28 + wave;
        out[i + 1] = 25 + wave;
        out[i + 2] = 42 + wave;
      } else if (y >= h * 0.47 && y < h * 0.80 && x > w * 0.18 && x < w * 0.78) {
        // Full crimson cloak draping over back
        const fold = Math.sin(x * 0.45) > 0 ? 22 : 0;
        out[i] = Math.min(220, 128 + fold);
        out[i + 1] = 24 + Math.floor(fold * 0.35);
        out[i + 2] = 42 + Math.floor(fold * 0.4);
      }
    }
  }
  return { w, h, buf: out };
}

function unifyTunicToDark(crop) {
  const out = Buffer.from(crop.buf);
  const { w, h } = crop;
  for (let y = Math.floor(h * 0.42); y < Math.floor(h * 0.72); y++) {
    for (let x = Math.floor(w * 0.25); x < Math.floor(w * 0.80); x++) {
      const i = (y * w + x) * 4;
      if (out[i + 3] < 20) continue;
      const r = out[i], g = out[i + 1], b = out[i + 2];
      // White/pale-silver tunic pixels (keep skin & crimson cloak untouched)
      const isPaleArmor = r > 130 && g > 130 && b > 130 && Math.max(r, g, b) - Math.min(r, g, b) < 42;
      if (isPaleArmor) {
        const lum = (r + g + b) / 3 / 255;
        out[i] = Math.round(32 + lum * 36);
        out[i + 1] = Math.round(36 + lum * 40);
        out[i + 2] = Math.round(54 + lum * 54);
      }
    }
  }
  return { w, h, buf: out };
}

function animateWalkStride(crop, dir, stepIdx, totalSteps, isRun = false) {
  const { w, h } = crop;
  const padX = 5;
  const padY = 4;
  const nw = w + padX * 2;
  const nh = h + padY;
  const out = Buffer.alloc(nw * nh * 4, 0);

  const theta = (Math.PI * 2 * stepIdx) / totalSteps;
  const hipY = Math.floor(h * 0.72);
  const cloakEndX = Math.floor(w * 0.30);
  const midX = Math.floor(w * 0.54);

  const maxShift = isRun ? 3.5 : 2.5;
  const maxLift = isRun ? 2.5 : 1.5;

  const s = Math.sin(theta);
  const c = Math.cos(theta);
  const bobY = -Math.round(Math.abs(s) * (isRun ? 2 : 1));
  const armDx = dir === 'side' ? Math.round(-s * (isRun ? 2 : 1)) : 0;
  const cloakDx = (isRun ? -2 : -1) - (stepIdx % 2 === 1 ? 1 : 0);

  const putPx = (tx, ty, si) => {
    if (tx < 0 || ty < 0 || tx >= nw || ty >= nh) return;
    if (crop.buf[si + 3] < 20) return;
    const di = (ty * nw + tx) * 4;
    out[di] = crop.buf[si];
    out[di + 1] = crop.buf[si + 1];
    out[di + 2] = crop.buf[si + 2];
    out[di + 3] = crop.buf[si + 3];
  };

  // Pass 1: Hip-pivoted sheared legs (0px shift at hip -> smooth stride at boot, never detached!)
  const legH = Math.max(1, h - hipY);
  for (let y = hipY; y < h; y++) {
    const t = (y - hipY) / legH; // 0 at waist, 1 at sole
    for (let x = cloakEndX; x < w; x++) {
      const si = (y * w + x) * 4;
      const isLeft = x < midX;
      let dx = 0;
      let dy = 0;
      if (dir === 'side') {
        dx = Math.round((isLeft ? s : -s) * maxShift * t);
        dy = -Math.round((isLeft ? Math.max(0, c) : Math.max(0, -c)) * maxLift * t);
      } else {
        dx = Math.round((isLeft ? s : -s) * 0.8 * t);
        dy = -Math.round((isLeft ? Math.max(0, s) : Math.max(0, -s)) * maxLift * t);
      }
      putPx(x + padX + dx, y + padY + bobY + dy, si);
    }
  }

  // Pass 2: Flowing crimson cape hem smoothly connected to shoulder
  for (let y = Math.floor(h * 0.50); y < h; y++) {
    const ct = Math.max(0, (y - h * 0.50) / (h * 0.50));
    const cdx = Math.round(cloakDx * ct);
    for (let x = 0; x < cloakEndX + 3; x++) {
      const si = (y * w + x) * 4;
      putPx(x + padX + cdx, y + padY + bobY, si);
    }
  }

  // Pass 3: Upper body & swinging front hand/sword (write base first so armDx never leaves a 1px gap)
  for (let y = 0; y <= hipY; y++) {
    for (let x = 0; x < w; x++) {
      const si = (y * w + x) * 4;
      putPx(x + padX, y + padY + bobY, si);
    }
  }
  if (armDx !== 0) {
    for (let y = Math.floor(h * 0.48); y <= hipY; y++) {
      for (let x = Math.floor(w * 0.68); x < w; x++) {
        const si = (y * w + x) * 4;
        putPx(x + padX + armDx, y + padY + bobY, si);
      }
    }
  }

  return trimTransparent({ w: nw, h: nh, buf: out });
}

function buildKaelFrames() {
  const F = 48;
  const k = (n, opts = {}) => cleanKaelCrop(trimTransparent(loadPack(`02_Character/sprites/kael_${String(n).padStart(2, '0')}.png`)), opts);

  const k2 = k(2);
  const k5 = k(5);
  const k6 = k(6);
  const k7 = k(7);
  const k8 = k(8);
  const k9 = k(9);
  const k11 = k(11);
  const k13 = k(13);
  const k14 = unifyTunicToDark(k(14));
  const k17 = unifyTunicToDark(k(17));
  const k18 = k(18);

  const fallenSide = rotateCrop90CW(k6);

  const place = (name, crop, opts = {}) => {
    addAtlasFrame(name, F, F, (s) => {
      s.ellipse(24, 44, 10, 3, '#06070d88');
      s.blitContain(crop, 0, 0, F, F, { alignBottom: true, pad: 2, ...opts });
    });
  };

  // Side & Down use authentic cleaned Kael sprites; Up uses crimson-cloak back-view derived from them
  const idleSeq = [k6, k2, k5, k2];
  const atkSeq = [k13, k14, k13, k14, k13, k14];
  const roll0 = k18;
  const roll1 = rotateCrop90CW(k18);
  const roll2 = rotateCrop90CW(roll1);
  const roll3 = rotateCrop90CW(roll2);
  const rollSeq = [roll0, roll1, roll2, roll3];

  for (const dir of ['down', 'side', 'up']) {
    const mapCrop = (c) => (dir === 'up' ? makeBackViewKael(c) : c);

    idleSeq.forEach((c, i) => place(`kael_idle_${dir}_${i}`, mapCrop(c), { oy: i % 2 === 1 ? -1 : 0 }));

    // Cohesive, hip-pivoted Walk & Run using authentic stride poses (zero flicker, zero detached legs)
    for (let i = 0; i < 6; i++) {
      place(`kael_walk_${dir}_${i}`, animateWalkStride(mapCrop(k8), dir, i, 6, false));
    }

    const runPoses = [k17, k8, k17, k17, k8, k17];
    runPoses.forEach((c, i) => {
      place(`kael_run_${dir}_${i}`, animateWalkStride(mapCrop(c), dir, i, 6, true));
    });

    atkSeq.forEach((c, i) => place(`kael_attack_${dir}_${i}`, mapCrop(c), { ox: dir === 'side' && i % 2 === 1 ? 2 : 0 }));
    rollSeq.forEach((c, i) =>
      addAtlasFrame(`kael_roll_${dir}_${i}`, F, F, (s) => {
        s.ellipse(24, 44, 10, 3, '#06070d88');
        s.blitContain(mapCrop(c), 0, 0, F, F, {
          pad: 5,
          oy: i % 2 === 1 ? -2 : 1
        });
        // Motion smear & ember sparks during roll
        s.px(8 + i * 3, 28, '#ff7b29');
        s.px(10 + i * 3, 22, '#ffd166');
      })
    );
  }

  // Hurt (3 frames)
  place('kael_hurt_0', k7, { flashWhite: true, ox: -2 });
  place('kael_hurt_1', k7, { tint: [1.3, 0.65, 0.65] });
  place('kael_hurt_2', k7, { flashWhite: true });

  // Death (4 clean frames using authentic Kael sprites — kneeling -> collapsing -> fallen)
  place('kael_death_0', k18, { oy: 0 });
  place('kael_death_1', k18, { oy: 3, tint: [0.85, 0.8, 0.85] });
  addAtlasFrame('kael_death_2', F, F, (s) => {
    s.ellipse(24, 43, 14, 3, '#06070d99');
    s.blitContain(fallenSide, 0, 8, F, F - 8, { alignBottom: true, pad: 3, tint: [0.9, 0.85, 0.9] });
  });
  addAtlasFrame('kael_death_3', F, F, (s) => {
    s.ellipse(24, 43, 15, 3, '#06070d99');
    s.blitContain(fallenSide, 0, 10, F, F - 10, { alignBottom: true, pad: 3, tint: [0.75, 0.72, 0.8] });
    s.px(23, 33, '#ff7b29');
    s.px(26, 30, '#ffd166');
  });

  // Interact (3 frames)
  [0, 1, 2].forEach((i) => place(`kael_interact_${i}`, k11, { oy: i === 1 ? -1 : 0 }));
}

// ============================================================================
// 2. ENEMIES (Integer 1x world size: 44x44 standard, 56x56 Alpha + Death Anims)
// ============================================================================
function buildEnemyFrames() {
  const slime = trimTransparent(loadPack('03_Enemies/slime.png'));
  const wolfRaw = loadPack('03_Enemies/wolf.png');
  const wolf = trimTransparent(cropSub(wolfRaw, 12, 0, wolfRaw.w - 12, wolfRaw.h));
  const knight = trimTransparent(loadPack('03_Enemies/fallen_knight.png'));
  const archer = trimTransparent(loadPack('03_Enemies/archer.png'));

  const entries = [
    { row: 0, sp: slime, size: 40, pad: 4, deathCol: '#7b4ce2' },
    { row: 1, sp: wolf, size: 44, pad: 2, deathCol: '#64748b' },
    { row: 2, sp: knight, size: 48, pad: 2, deathCol: '#94a3b8' },
    { row: 3, sp: archer, size: 44, pad: 2, deathCol: '#86efac' },
    { row: 4, sp: wolf, size: 58, pad: 2, tint: [1.15, 0.7, 1.35], deathCol: '#a855f7' }
  ];

  entries.forEach(({ row, sp, size, pad, tint, deathCol }) => {
    // 0: idle 1, 1: idle 2, 2: wind-up telegraph, 3: attack strike, 4: hurt flash
    addAtlasFrame(`enemy_${row}_0`, size, size, (s) => s.blitContain(sp, 0, 0, size, size, { alignBottom: true, pad, tint }));
    addAtlasFrame(`enemy_${row}_1`, size, size, (s) => s.blitContain(sp, 0, 0, size, size, { alignBottom: true, pad, oy: -2, tint }));
    addAtlasFrame(`enemy_${row}_2`, size, size, (s) => s.blitContain(sp, 0, 0, size, size, { alignBottom: true, pad, ox: -2, tint: tint ? [tint[0] * 1.2, tint[1] * 0.85, tint[2] * 0.85] : [1.3, 0.85, 0.75] }));
    addAtlasFrame(`enemy_${row}_3`, size, size, (s) => s.blitContain(sp, 0, 0, size, size, { alignBottom: true, pad, ox: 3, oy: -1, tint }));
    addAtlasFrame(`enemy_${row}_4`, size, size, (s) => s.blitContain(sp, 0, 0, size, size, { alignBottom: true, pad, flashWhite: true }));

    // 4-frame dedicated death animation
    addAtlasFrame(`enemy_${row}_death_0`, size, size, (s) => {
      s.blitContain(sp, 0, 0, size, size, { alignBottom: true, pad, tint: [1.2, 0.65, 1.35] });
    });
    addAtlasFrame(`enemy_${row}_death_1`, size, size, (s) => {
      const squashedH = Math.max(10, Math.round((size - pad * 2) * 0.72));
      const dw = size - pad * 2;
      s.blitNearest(sp, pad, size - pad - squashedH, dw, squashedH, { tint: [0.85, 0.55, 1.05], alphaMult: 0.9 });
    });
    addAtlasFrame(`enemy_${row}_death_2`, size, size, (s) => {
      const squashedH = Math.max(6, Math.round((size - pad * 2) * 0.4));
      const dw = size - pad * 2;
      s.blitNearest(sp, pad, size - pad - squashedH, dw, squashedH, { tint: [0.6, 0.45, 0.85], alphaMult: 0.65 });
      s.ellipse(size / 2, size - 4, Math.floor(size * 0.32), 4, deathCol);
    });
    addAtlasFrame(`enemy_${row}_death_3`, size, size, (s) => {
      s.ellipse(size / 2, size - 4, Math.floor(size * 0.36), 4, deathCol);
      s.ellipse(size / 2, size - 4, Math.floor(size * 0.22), 2, '#1e1b2e');
      s.px(Math.floor(size * 0.35), size - 9, deathCol);
      s.px(Math.floor(size * 0.65), size - 11, deathCol);
    });
  });
}

// ============================================================================
// 3. BOSSES (Integer 1x world size: 96x96)
// ============================================================================
function buildBossFrames() {
  const F = 96;
  const guardianRaw = loadPack('03_Enemies/ember_guardian.png');
  const guardian = trimTransparent(cropSub(guardianRaw, 0, 20, guardianRaw.w, guardianRaw.h - 20));
  const hollowKing = trimTransparent(loadPack('06_Boss/boss_the_hollow_king.png'));

  [guardian, hollowKing].forEach((sp, r) => {
    addAtlasFrame(`boss_${r}_0`, F, F, (s) => s.blitContain(sp, 0, 0, F, F, { alignBottom: true, pad: 2 }));
    addAtlasFrame(`boss_${r}_1`, F, F, (s) => s.blitContain(sp, 0, 0, F, F, { alignBottom: true, pad: 2, oy: -2 }));
    addAtlasFrame(`boss_${r}_2`, F, F, (s) => s.blitContain(sp, 0, 0, F, F, { alignBottom: true, pad: 2, oy: -4, tint: [1.15, 0.95, 1.3] }));
    addAtlasFrame(`boss_${r}_3`, F, F, (s) => s.blitContain(sp, 0, 0, F, F, { alignBottom: true, pad: 2, ox: 3, tint: [1.3, 0.9, 1.1] }));
    addAtlasFrame(`boss_${r}_4`, F, F, (s) => s.blitContain(sp, 0, 0, F, F, { alignBottom: true, pad: 2, flashWhite: true }));
    addAtlasFrame(`boss_${r}_5`, F, F, (s) => s.blitContain(sp, 0, 0, F, F, { alignBottom: true, pad: 6, oy: 6, tint: [0.65, 0.6, 0.75] }));
  });
}

// ============================================================================
// 4. NPCS (Integer 1x world size: 46x46)
// ============================================================================
function buildNPCFrames() {
  const F = 46;
  const kaelA = cleanHairSpots(trimTransparent(loadPack('02_Character/sprites/kael_03.png')));
  const kaelB = cleanHairSpots(trimTransparent(loadPack('02_Character/sprites/kael_04.png')));
  const knight = trimTransparent(loadPack('03_Enemies/fallen_knight.png'));
  const archer = trimTransparent(loadPack('03_Enemies/archer.png'));

  const recolorCopy = (crop, mode) => {
    const out = Buffer.from(crop.buf);
    for (let y = 0; y < crop.h; y++) {
      for (let x = 0; x < crop.w; x++) {
        const i = (y * crop.w + x) * 4;
        if (out[i + 3] < 20) continue;
        const r = out[i], g = out[i + 1], b = out[i + 2];
        if (mode === 'elder') {
          const isSkin = r > 140 && g > 90 && b > 55 && r - b > 30 && y > crop.h * 0.25 && y < crop.h * 0.48;
          if (!isSkin && r > g + 35 && r > b + 35 && y >= crop.h * 0.42) {
            out[i] = Math.round(b * 0.8 + 42);
            out[i + 1] = Math.round(g * 1.1 + 78);
            out[i + 2] = Math.round(r * 0.92 + 34);
          } else if (!isSkin && y < crop.h * 0.34 && r + g + b < 240) {
            const lum = Math.min(235, Math.round((r + g + b) / 3 * 0.65 + 150));
            out[i] = lum - 6; out[i + 1] = lum - 2; out[i + 2] = Math.min(255, lum + 8);
          }
        } else if (mode === 'smith') {
          if (r > g + 30 && r > b + 30 && y >= crop.h * 0.42) {
            out[i] = Math.min(255, Math.round(r * 0.95));
            out[i + 1] = Math.min(255, Math.round(r * 0.58));
            out[i + 2] = Math.min(255, Math.round(b * 0.65));
          }
        } else if (mode === 'merchant') {
          out[i] = Math.min(255, Math.round(r * 1.08));
          out[i + 1] = Math.min(255, Math.round(g * 1.15));
          out[i + 2] = Math.min(255, Math.round(b * 0.85));
        } else if (mode === 'guard') {
          out[i] = Math.min(255, Math.round(r * 1.18));
          out[i + 1] = Math.min(255, Math.round(g * 0.92));
          out[i + 2] = Math.min(255, Math.round(b * 0.88));
        } else if (mode === 'wanderer') {
          out[i] = Math.min(255, Math.round(r * 0.88));
          out[i + 1] = Math.min(255, Math.round(g * 0.72));
          out[i + 2] = Math.min(255, Math.round(b * 1.38));
        }
      }
    }
    return { w: crop.w, h: crop.h, buf: out };
  };

  const rows = [
    [recolorCopy(kaelA, 'elder'), recolorCopy(kaelB, 'elder')],
    [recolorCopy(kaelB, 'smith'), recolorCopy(kaelA, 'smith')],
    [recolorCopy(archer, 'merchant'), recolorCopy(archer, 'merchant')],
    [recolorCopy(knight, 'guard'), recolorCopy(knight, 'guard')],
    [recolorCopy(archer, 'wanderer'), recolorCopy(archer, 'wanderer')]
  ];

  rows.forEach(([f0, f1], r) => {
    addAtlasFrame(`npc_${r}_0`, F, F, (s) => s.blitContain(f0, 0, 0, F, F, { alignBottom: true, pad: 2 }));
    addAtlasFrame(`npc_${r}_1`, F, F, (s) => s.blitContain(f1, 0, 0, F, F, { alignBottom: true, pad: 2, oy: -1 }));
  });
}

// ============================================================================
// 5. WORLD TILESET (256x256, 8x8 = 64 tiles of 32x32 WITH TRANSITIONS!)
// ============================================================================
function makeSeamlessTile(img, pad = 5, targetSize = 32, tint = null) {
  const inner = cropSub(img, pad, pad, Math.max(8, img.w - pad * 2), Math.max(8, img.h - pad * 2));
  const s = new Sheet(targetSize, targetSize);
  s.blitNearest(inner, 0, 0, targetSize, targetSize, { tint });
  const copy = Buffer.from(s.buf);
  const b = 3;
  for (let y = 0; y < targetSize; y++) {
    for (let x = 0; x < b; x++) {
      const t = (b - x) / (b * 2);
      const li = (y * targetSize + x) * 4;
      const ri = (y * targetSize + (targetSize - 1 - x)) * 4;
      for (let c = 0; c < 3; c++) {
        s.buf[li + c] = Math.round(copy[li + c] * (1 - t) + copy[ri + c] * t);
        s.buf[ri + c] = Math.round(copy[ri + c] * (1 - t) + copy[li + c] * t);
      }
    }
  }
  const copy2 = Buffer.from(s.buf);
  for (let y = 0; y < b; y++) {
    const t = (b - y) / (b * 2);
    for (let x = 0; x < targetSize; x++) {
      const ti = (y * targetSize + x) * 4;
      const bi = ((targetSize - 1 - y) * targetSize + x) * 4;
      for (let c = 0; c < 3; c++) {
        s.buf[ti + c] = Math.round(copy2[ti + c] * (1 - t) + copy2[bi + c] * t);
        s.buf[bi + c] = Math.round(copy2[bi + c] * (1 - t) + copy2[ti + c] * t);
      }
    }
  }
  return { w: targetSize, h: targetSize, buf: s.buf };
}

function makeEdgeTransitionTile(baseTile, overlayTile, edge, depth = 8, rimColor = null) {
  const S = 32;
  const out = Buffer.from(baseTile.buf);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      let distFromEdge = 99;
      if (edge === 'top') distFromEdge = y;
      else if (edge === 'bottom') distFromEdge = S - 1 - y;
      else if (edge === 'left') distFromEdge = x;
      else if (edge === 'right') distFromEdge = S - 1 - x;

      const jag = Math.round((hash2(x, y, 7) - 0.5) * 4);
      const threshold = depth + jag;
      const i = (y * S + x) * 4;
      if (distFromEdge < threshold) {
        out[i] = overlayTile.buf[i];
        out[i + 1] = overlayTile.buf[i + 1];
        out[i + 2] = overlayTile.buf[i + 2];
        out[i + 3] = 255;
      } else if (rimColor && distFromEdge === threshold) {
        out[i] = Math.round(out[i] * 0.45 + rimColor[0] * 0.55);
        out[i + 1] = Math.round(out[i + 1] * 0.45 + rimColor[1] * 0.55);
        out[i + 2] = Math.round(out[i + 2] * 0.45 + rimColor[2] * 0.55);
      }
    }
  }
  return { w: S, h: S, buf: out };
}

function buildTileset() {
  const S = 32;
  const sheet = new Sheet(S * 8, S * 8);
  const tiles = {};

  const putRawTile = (idx, tile) => {
    tiles[idx] = tile;
    const col = idx % 8;
    const row = Math.floor(idx / 8);
    sheet.blitNearest(tile, col * S, row * S, S, S);
  };

  const putTile = (idx, relPath, pad = 6, tint = null) => {
    const img = loadPack(relPath);
    const tile = makeSeamlessTile(img, pad, S, tint);
    putRawTile(idx, tile);
    return tile;
  };

  // Base 0..23
  const grass = putTile(0, '04_Tileset_Overworld/terrain_11.png', 6);
  putTile(1, '04_Tileset_Overworld/terrain_12.png', 6);
  const dirt = putTile(2, '04_Tileset_Overworld/terrain_14.png', 6);
  putTile(3, '04_Tileset_Overworld/terrain_08.png', 6);
  const water = putTile(4, '04_Tileset_Overworld/water_01.png', 5);
  {
    const br = loadPack('04_Tileset_Overworld/object_26.png');
    const planks = cropSub(br, 6, 6, br.w - 12, Math.floor(br.h * 0.56));
    putRawTile(5, makeSeamlessTile(planks, 2, S));
  }
  const cursedGrass = putTile(6, '04_Tileset_Overworld/terrain_11.png', 6, [0.56, 0.78, 0.84]);
  putTile(7, '04_Tileset_Overworld/terrain_11.png', 6);
  putTile(8, '04_Tileset_Overworld/terrain_11.png', 6, [0.56, 0.78, 0.84]);
  putTile(9, '04_Tileset_Overworld/terrain_11.png', 6);
  putTile(10, '05_Tileset_Dungeon/dungeon_02.png', 6);
  putTile(11, '05_Tileset_Dungeon/dungeon_02.png', 6, [1.35, 0.65, 0.72]);
  const dungeonFloor = putTile(12, '05_Tileset_Dungeon/dungeon_08.png', 6);
  const mossyFloor = putTile(13, '04_Tileset_Overworld/terrain_16.png', 6); // rich mossy stone cobble!
  putTile(14, '05_Tileset_Dungeon/dungeon_02.png', 6);
  putTile(15, '05_Tileset_Dungeon/dungeon_08.png', 6);
  const lava = putTile(16, '04_Tileset_Overworld/water_01.png', 5, [2.35, 0.52, 0.12]);
  const obsidian = putTile(17, '05_Tileset_Dungeon/dungeon_08.png', 6, [0.65, 0.52, 0.98]);
  putTile(18, '05_Tileset_Dungeon/dungeon_13.png', 6);
  putTile(19, '05_Tileset_Dungeon/dungeon_02.png', 6, [0.68, 0.5, 1.12]);
  putTile(20, '04_Tileset_Overworld/terrain_11.png', 6);
  putTile(21, '04_Tileset_Overworld/terrain_11.png', 6);
  putTile(22, '05_Tileset_Dungeon/dungeon_02.png', 6);
  putTile(23, '04_Tileset_Overworld/terrain_08.png', 6, [1.55, 0.42, 0.52]);

  // 24..27: Grass -> Dirt edge transitions (drawn on dirt tile edge)
  putRawTile(24, makeEdgeTransitionTile(dirt, grass, 'top', 7, [45, 75, 32]));
  putRawTile(25, makeEdgeTransitionTile(dirt, grass, 'bottom', 7, [45, 75, 32]));
  putRawTile(26, makeEdgeTransitionTile(dirt, grass, 'left', 7, [45, 75, 32]));
  putRawTile(27, makeEdgeTransitionTile(dirt, grass, 'right', 7, [45, 75, 32]));

  // 28..31: Cursed Grass -> Dirt edge transitions
  putRawTile(28, makeEdgeTransitionTile(dirt, cursedGrass, 'top', 7, [35, 62, 58]));
  putRawTile(29, makeEdgeTransitionTile(dirt, cursedGrass, 'bottom', 7, [35, 62, 58]));
  putRawTile(30, makeEdgeTransitionTile(dirt, cursedGrass, 'left', 7, [35, 62, 58]));
  putRawTile(31, makeEdgeTransitionTile(dirt, cursedGrass, 'right', 7, [35, 62, 58]));

  // 32..35: Village Water Shorelines (grass bank rim over water)
  putRawTile(32, makeEdgeTransitionTile(water, grass, 'top', 9, [205, 228, 248]));
  putRawTile(33, makeEdgeTransitionTile(water, grass, 'bottom', 9, [205, 228, 248]));
  putRawTile(34, makeEdgeTransitionTile(water, grass, 'left', 9, [205, 228, 248]));
  putRawTile(35, makeEdgeTransitionTile(water, grass, 'right', 9, [205, 228, 248]));

  // 36..39: Woods Water Shorelines (cursed grass bank rim over water)
  putRawTile(36, makeEdgeTransitionTile(water, cursedGrass, 'top', 9, [165, 215, 238]));
  putRawTile(37, makeEdgeTransitionTile(water, cursedGrass, 'bottom', 9, [165, 215, 238]));
  putRawTile(38, makeEdgeTransitionTile(water, cursedGrass, 'left', 9, [165, 215, 238]));
  putRawTile(39, makeEdgeTransitionTile(water, cursedGrass, 'right', 9, [165, 215, 238]));

  // 40..43: Ruins Stone <-> Mossy transitions + cracked floor variants
  putRawTile(40, makeEdgeTransitionTile(mossyFloor, dungeonFloor, 'top', 8));
  putRawTile(41, makeEdgeTransitionTile(mossyFloor, dungeonFloor, 'bottom', 8));
  putTile(42, '05_Tileset_Dungeon/dungeon_09.png', 6); // cracked dungeon slab
  putTile(43, '04_Tileset_Overworld/terrain_15.png', 6); // weathered sandstone moss

  // 44..47: Sanctuary Obsidian <-> Lava Shorelines (with molten ember rim)
  putRawTile(44, makeEdgeTransitionTile(lava, obsidian, 'top', 9, [255, 130, 35]));
  putRawTile(45, makeEdgeTransitionTile(lava, obsidian, 'bottom', 9, [255, 130, 35]));
  putRawTile(46, makeEdgeTransitionTile(lava, obsidian, 'left', 9, [255, 130, 35]));
  putRawTile(47, makeEdgeTransitionTile(lava, obsidian, 'right', 9, [255, 130, 35]));

  // 48..51: Rich terrain variety tiles
  putTile(48, '04_Tileset_Overworld/terrain_01.png', 6); // clover grass
  putTile(49, '04_Tileset_Overworld/terrain_17.png', 6, [0.75, 0.82, 0.95]); // cursed woods violet blossoms
  putTile(50, '05_Tileset_Dungeon/dungeon_08.png', 6, [0.55, 0.42, 0.82]); // dark sanctuary crack
  putTile(51, '04_Tileset_Overworld/terrain_13.png', 6); // worn dirt path

  savePNG(path.join(OUT_DIR, 'tilesets/world_tileset.png'), sheet.w, sheet.h, sheet.buf);
}

// ============================================================================
// 6. HOUSES (Integer 1x size: 136x136)
// ============================================================================
function buildHouseFrames() {
  const F = 136;
  const housePath = path.join(ROOT, 'assets/sprites/house_source.png');
  const hImg = decodePNG(housePath);

  const hw = hImg.w, hh = hImg.h;
  const hBuf = Buffer.from(hImg.buf);
  const isLightBg = (r, g, b, a) => a < 20 || (r > 195 && g > 195 && b > 195 && Math.max(r, g, b) - Math.min(r, g, b) < 28);
  const vis = new Uint8Array(hw * hh);
  const q = [];
  const pushBg = (x, y) => {
    if (x < 0 || y < 0 || x >= hw || y >= hh) return;
    const idx = y * hw + x;
    if (vis[idx]) return;
    const i = idx * 4;
    if (isLightBg(hBuf[i], hBuf[i + 1], hBuf[i + 2], hBuf[i + 3])) {
      vis[idx] = 1;
      q.push([x, y]);
    }
  };
  for (let x = 0; x < hw; x++) { pushBg(x, 0); pushBg(x, hh - 1); }
  for (let y = 0; y < hh; y++) { pushBg(0, y); pushBg(hw - 1, y); }
  while (q.length) {
    const [cx, cy] = q.pop();
    hBuf[(cy * hw + cx) * 4 + 3] = 0;
    pushBg(cx - 1, cy); pushBg(cx + 1, cy); pushBg(cx, cy - 1); pushBg(cx, cy + 1);
  }
  for (let y = 1; y < hh - 1; y++) {
    for (let x = 1; x < hw - 1; x++) {
      const i = (y * hw + x) * 4;
      if (hBuf[i + 3] === 0) continue;
      if (isLightBg(hBuf[i], hBuf[i + 1], hBuf[i + 2], hBuf[i + 3])) {
        const adjT = hBuf[((y - 1) * hw + x) * 4 + 3] === 0 || hBuf[((y + 1) * hw + x) * 4 + 3] === 0 ||
          hBuf[(y * hw + (x - 1)) * 4 + 3] === 0 || hBuf[(y * hw + (x + 1)) * 4 + 3] === 0;
        if (adjT) hBuf[i + 3] = 0;
      }
    }
  }

  const baseCrop = trimTransparent({ w: hw, h: hh, buf: hBuf });
  const makeRoofVariant = (crop, mode) => {
    const out = Buffer.from(crop.buf);
    for (let y = 0; y < crop.h; y++) {
      for (let x = 0; x < crop.w; x++) {
        const i = (y * crop.w + x) * 4;
        if (out[i + 3] < 20) continue;
        const r = out[i], g = out[i + 1], b = out[i + 2];
        const isCrimsonRoof = r > g + 22 && r > b + 22 && g < 115 && y < crop.h * 0.62;
        if (isCrimsonRoof) {
          if (mode === 'forge') {
            const lum = Math.round(r * 0.45 + g * 0.35 + b * 0.25);
            out[i] = Math.min(255, Math.round(lum * 0.85));
            out[i + 1] = Math.min(255, Math.round(lum * 0.95));
            out[i + 2] = Math.min(255, Math.round(lum * 1.25));
          } else if (mode === 'merchant') {
            out[i] = Math.round(g * 0.9 + 12);
            out[i + 1] = Math.min(255, Math.round(r * 0.85 + 10));
            out[i + 2] = Math.round(b * 0.95 + 24);
          }
        }
      }
    }
    return { w: crop.w, h: crop.h, buf: out };
  };

  addAtlasFrame('houses_0', F, F, (s) => s.blitContain(baseCrop, 0, 0, F, F, { alignBottom: true, pad: 2 }));
  addAtlasFrame('houses_1', F, F, (s) => s.blitContain(makeRoofVariant(baseCrop, 'forge'), 0, 0, F, F, { alignBottom: true, pad: 2 }));
  addAtlasFrame('houses_2', F, F, (s) => s.blitContain(makeRoofVariant(baseCrop, 'merchant'), 0, 0, F, F, { alignBottom: true, pad: 2 }));
}

// ============================================================================
// 7. ENVIRONMENT PROPS (Integer 1x world sizes!)
// ============================================================================
function buildEnvPropFrames() {
  const specs = [
    [0, '04_Tileset_Overworld/tree_01.png', 68, 68, 2],
    [1, '07_Environment_Props/prop_green_tree.png', 68, 68, 2],
    [2, '07_Environment_Props/prop_01.png', 68, 68, 2], // Purple Cursed Tree
    [3, '04_Tileset_Overworld/tree_04.png', 68, 68, 2], // Autumn Tree
    [4, '07_Environment_Props/prop_02.png', 74, 74, 2], // Stone Archway
    [5, '07_Environment_Props/prop_09.png', 48, 66, 2], // Ruin Pillar
    [6, '07_Environment_Props/prop_18.png', 48, 48, 2], // Stone Well
    [7, '07_Environment_Props/prop_05.png', 44, 44, 2], // Boulders
    [8, '07_Environment_Props/prop_shrine.png', 64, 64, 2], // Ancient Shrine
    [9, '07_Environment_Props/prop_08.png', 40, 60, 2], // Crimson Banner
    [10, '04_Tileset_Overworld/bush_03.png', 40, 36, 2], // Green Bush
    [11, '07_Environment_Props/prop_03.png', 44, 44, 2] // Mossy Ruin Rocks
  ];

  specs.forEach(([idx, relPath, w, h, pad]) => {
    let crop = loadPack(relPath);
    if (!crop.hasAlpha) crop = removeDarkBg(crop, 28);
    crop = trimTransparent(crop);
    addAtlasFrame(`env_props_${idx}`, w, h, (s) => s.blitContain(crop, 0, 0, w, h, { alignBottom: true, pad }));
  });
}

// ============================================================================
// 8. INTERACTIVE PROPS (Integer 1x world size: 34x34)
// ============================================================================
function buildPropFrames() {
  const F = 34;
  const flame = trimTransparent(loadPack('08_Items_Collectibles/item_17.png'));
  [0, 1, 2].forEach((idx) => {
    addAtlasFrame(`props_${idx}`, F, F, (s) => {
      s.ellipse(17, 28, 10, 4, '#334155');
      s.line(10, 28, 24, 24, '#5e3c23');
      s.line(10, 24, 24, 28, '#5e3c23');
      if (idx > 0) {
        s.blitContain(flame, 4, 2, 26, 26, { oy: idx === 2 ? -2 : 0 });
      } else {
        s.line(17, 13, 17, 26, '#94a3b8');
      }
    });
  });

  const putProp = (idx, relPath, opts = {}) => {
    let crop = loadPack(relPath);
    if (!crop.hasAlpha && !opts.keepBg) crop = removeDarkBg(crop, 28);
    if (!opts.noTrim) crop = trimTransparent(crop);
    addAtlasFrame(`props_${idx}`, F, F, (s) => s.blitContain(crop, 0, 0, F, F, { alignBottom: true, pad: 2, ...opts }));
  };

  putProp(3, '08_Items_Collectibles/item_11.png');
  putProp(4, '08_Items_Collectibles/item_12.png');
  putProp(5, '07_Environment_Props/prop_13.png');
  putProp(6, '08_Items_Collectibles/item_08.png');
  putProp(7, '05_Tileset_Dungeon/dungeon_07.png', { keepBg: true, noTrim: true });
  putProp(8, '05_Tileset_Dungeon/dungeon_13.png', { keepBg: true, noTrim: true });
  putProp(9, '05_Tileset_Dungeon/dungeon_04.png', { keepBg: true, noTrim: true });
  putProp(10, '05_Tileset_Dungeon/dungeon_05.png', { keepBg: true, noTrim: true });
  putProp(11, '11_Effects_FX/fx_07.png');
  putProp(12, '07_Environment_Props/prop_14.png');
  putProp(13, '08_Items_Collectibles/item_13.png');
  putProp(14, '05_Tileset_Dungeon/dungeon_12.png', { keepBg: true, noTrim: true });
  putProp(15, '05_Tileset_Dungeon/dungeon_15.png', { keepBg: true, noTrim: true });
}

// ============================================================================
// 9. ITEMS (32x32 crisp UI & 20x20 world pickup size at integer scale!)
// ============================================================================
function buildItemFrames() {
  const F = 32;
  const eq = loadPack('09_UI_Elements/equipment_panel.png');
  const sword = trimTransparent(removeDarkBg(cropSub(eq, 21, 21, 28, 28), 38));
  const armor = trimTransparent(removeDarkBg(cropSub(eq, 75, 21, 28, 28), 38));
  const ring = trimTransparent(removeDarkBg(cropSub(eq, 132, 22, 24, 26), 38));
  const armorBlue = trimTransparent(removeDarkBg(cropSub(eq, 21, 65, 28, 28), 38));

  const coin = trimTransparent(loadPack('08_Items_Collectibles/item_01.png'));
  const redPot = trimTransparent(loadPack('08_Items_Collectibles/item_02.png'));
  const bluePot = trimTransparent(loadPack('08_Items_Collectibles/item_03.png'));
  const greenGem = trimTransparent(loadPack('08_Items_Collectibles/item_04.png'));
  const purpleGem = trimTransparent(loadPack('08_Items_Collectibles/item_05.png'));
  const key = trimTransparent(loadPack('08_Items_Collectibles/item_06.png'));
  const scroll = trimTransparent(loadPack('08_Items_Collectibles/item_08.png'));
  const flame = trimTransparent(loadPack('08_Items_Collectibles/item_17.png'));

  const list = [
    [sword, {}],
    [sword, { tint: [1.35, 0.85, 0.45] }],
    [sword, { tint: [0.55, 1.3, 1.45] }],
    [sword, { tint: [1.15, 0.65, 1.45] }],
    [armor, {}],
    [armor, { tint: [1.3, 0.65, 0.7] }],
    [armorBlue, { tint: [1.35, 0.85, 0.55] }],
    [armorBlue, { tint: [0.9, 0.8, 1.4] }],
    [ring, {}],
    [ring, { tint: [1.15, 0.7, 1.4] }],
    [greenGem, { tint: [0.5, 1.3, 1.45] }],
    [purpleGem, { tint: [1.45, 0.55, 0.65] }],
    [redPot, {}],
    [redPot, { tint: [1.25, 1.05, 0.45] }],
    [bluePot, {}],
    [flame, {}],
    [greenGem, {}],
    [key, {}],
    [coin, {}],
    [purpleGem, {}],
    // Extra balanced items (20..23)
    [sword, { tint: [0.85, 1.05, 1.25] }],   // 20: Steel Scimitar / Hunter Blade
    [ring, { tint: [0.65, 1.35, 0.85] }],    // 21: Moss Ring
    [scroll, { tint: [1.1, 0.95, 0.8] }],    // 22: Ancient Relic Shard / Ash Dust
    [greenGem, { tint: [1.4, 1.15, 0.45] }]  // 23: Amber Charm
  ];

  list.forEach(([crop, opts], idx) => {
    addAtlasFrame(`items_${idx}`, F, F, (s) => s.blitContain(crop, 0, 0, F, F, { pad: 2, ...opts }));
  });
}

// ============================================================================
// 10. PORTRAITS (80x80)
// ============================================================================
function buildPortraitFrames() {
  const F = 80;
  const kaelRaw = loadPack('02_Character/kael_portrait.png');
  const kaelBuf = Buffer.from(kaelRaw.buf);
  for (let y = 0; y < kaelRaw.h; y++) {
    for (let x = 0; x < kaelRaw.w; x++) {
      const i = (y * kaelRaw.w + x) * 4;
      if ((x < 78 && y > 165) || x >= 198) {
        kaelBuf[i + 3] = 0;
      } else if (y < 60 && kaelBuf[i + 3] > 20 && kaelBuf[i] > 220 && kaelBuf[i + 1] > 220 && kaelBuf[i + 2] > 220) {
        kaelBuf[i] = 30; kaelBuf[i + 1] = 28; kaelBuf[i + 2] = 40;
      }
    }
  }
  const kaelP = trimTransparent({ w: kaelRaw.w, h: kaelRaw.h, buf: kaelBuf });
  const rowanBox = loadPack('09_UI_Elements/dialogue_box_elder_rowan.png');
  const rowanP = cropSub(rowanBox, 16, 16, 52, 50);
  const archerP = trimTransparent(cropSub(loadPack('03_Enemies/archer.png'), 0, 0, 69, 64));
  const knightP = trimTransparent(cropSub(loadPack('03_Enemies/fallen_knight.png'), 0, 0, 90, 68));
  const hollowP = trimTransparent(cropSub(loadPack('06_Boss/boss_the_hollow_king.png'), 120, 10, 140, 100));

  const portraits = [
    [kaelP, { pad: 2 }],
    [rowanP, { pad: 2 }],
    [rowanP, { pad: 2, tint: [1.1, 0.78, 0.6] }],
    [archerP, { pad: 6, tint: [1.05, 1.15, 0.9] }],
    [knightP, { pad: 6 }],
    [archerP, { pad: 6, tint: [0.75, 0.7, 1.35] }],
    [hollowP, { pad: 2 }]
  ];

  portraits.forEach(([crop, opts], idx) => {
    addAtlasFrame(`portraits_${idx}`, F, F, (s) => {
      s.rect(0, 0, F, F, '#141724');
      s.blitContain(crop, 0, 0, F, F, opts);
    });
  });
}

// ============================================================================
// 11. FX (Integer 1x world size: 36x36)
// ============================================================================
function buildFXFrames() {
  const F = 36;
  const slashRight = flipCropX(trimTransparent(loadPack('11_Effects_FX/fx_02.png')));
  const fx5 = loadPack('11_Effects_FX/fx_05.png');
  const hitSpark = trimTransparent(cropSub(fx5, 0, 0, fx5.w, Math.floor(fx5.h * 0.62)));
  const fireball = trimTransparent(loadPack('11_Effects_FX/fx_06.png'));
  const voidBlast = trimTransparent(loadPack('11_Effects_FX/fx_07.png'));
  const healOrb = trimTransparent(loadPack('11_Effects_FX/fx_08.png'));
  const smoke = trimTransparent(loadPack('11_Effects_FX/fx_10.png'));

  const fxList = [
    [slashRight, {}],
    [slashRight, { tint: [1.5, 0.85, 0.4] }],
    [hitSpark, {}],
    [fireball, {}],
    [voidBlast, {}],
    [healOrb, { tint: [0.55, 1.45, 0.8] }],
    [smoke, {}]
  ];
  fxList.forEach(([crop, opts], idx) => {
    addAtlasFrame(`fx_${idx}`, F, F, (s) => s.blitContain(crop, 0, 0, F, F, { pad: 2, ...opts }));
  });

  // 7: Crisp Glowing Arrow pointing RIGHT (+X) at 1x scale (28x28)
  addAtlasFrame('fx_7', F, F, (s) => {
    s.rect(6, 17, 20, 2, '#cbd5e1');
    s.rect(6, 17, 19, 1, '#f8fafc');
    for (let i = 0; i < 6; i++) {
      const h = Math.max(1, 6 - i);
      s.rect(24 + i, 18 - Math.floor(h / 2), 1, h, i > 2 ? '#dcfce7' : '#4ade80');
    }
    s.line(4, 14, 9, 17, '#ef4444');
    s.line(4, 22, 9, 19, '#ef4444');
    s.outlineRegion(0, 0, F, F, '#090a12');
  });

  // 8: Flame Dash / Thrust FX
  addAtlasFrame('fx_8', F, F, (s) => s.blitContain(fireball, 0, 0, F, F, { pad: 2, tint: [1.35, 1.1, 0.55] }));
  // 9: Cinder Ward / Shield Aura FX
  addAtlasFrame('fx_9', F, F, (s) => s.blitContain(healOrb, 0, 0, F, F, { pad: 2, tint: [1.45, 0.85, 0.35] }));
}

// ============================================================================
// 12. EXTRAS (Logo, High-Res Loading BG, Intro Cutscene BGs, Audio Icons)
// ============================================================================
function buildExtraFrames() {
  const logo = trimTransparent(loadPack('01_Logo_Title/logo_the_last_ember.png'));
  addAtlasFrame('logo', logo.w, logo.h, (s) => s.blitNearest(logo, 0, 0, logo.w, logo.h));

  // Audio icons
  const AF = 36;
  const speaker = trimTransparent(loadPack('12_Audio_Icons/icon_02.png'));
  const note = trimTransparent(loadPack('12_Audio_Icons/icon_01.png'));
  addAtlasFrame('audio_icons_0', AF, AF, (s) => s.blitContain(speaker, 0, 0, AF, AF, { pad: 2 }));
  addAtlasFrame('audio_icons_1', AF, AF, (s) => s.blitContain(note, 0, 0, AF, AF, { pad: 2 }));

  // High-res integer-scaled loading_bg (standalone PNG for BootScene before atlas loads!)
  // 139x70 * 5 = 695x350 crisp pixel-art panel (no blurry fractional upscaling!)
  const loadingRaw = loadPack('14_Loading_Screen/loading_screen.png');
  const loadingArt = cropSub(loadingRaw, 2, 2, loadingRaw.w - 4, Math.min(70, loadingRaw.h - 4));
  const loadingUp = scaleNearestCrop(loadingArt, 5);
  savePNG(path.join(OUT_DIR, 'ui/loading_bg.png'), loadingUp.w, loadingUp.h, loadingUp.buf);

  // Intro cutscene backgrounds (integer 3x nearest upscale into atlas)
  for (let i = 1; i <= 4; i++) {
    const bg = cropSub(loadPack(`13_Backgrounds/background_0${i}.png`), 2, 2, 87, 98);
    const up = scaleNearestCrop(bg, 3); // 261x294 crisp pixel art
    addAtlasFrame(`intro_bg_${i - 1}`, up.w, up.h, (s) => s.blitNearest(up, 0, 0, up.w, up.h));
  }
}

// ============================================================================
// PACK ATLAS (Shelf Packer with 2px padding)
// ============================================================================
function packAtlas() {
  const PAD = 2;
  const MAX_W = 1024;
  // Sort tallest first for tight packing
  const sorted = [...atlasFrames].sort((a, b) => b.h - a.h || b.w - a.w);

  let cx = PAD;
  let cy = PAD;
  let rowH = 0;

  const placements = [];
  for (const item of sorted) {
    if (cx + item.w + PAD > MAX_W) {
      cx = PAD;
      cy += rowH + PAD;
      rowH = 0;
    }
    placements.push({ item, x: cx, y: cy });
    cx += item.w + PAD;
    if (item.h > rowH) rowH = item.h;
  }

  const totalH = cy + rowH + PAD;
  const atlas = new Sheet(MAX_W, totalH);
  const jsonFrames = {};

  for (const { item, x, y } of placements) {
    atlas.blitNearest(item, x, y, item.w, item.h);
    jsonFrames[item.name] = {
      frame: { x, y, w: item.w, h: item.h },
      rotated: false,
      trimmed: false,
      spriteSourceSize: { x: 0, y: 0, w: item.w, h: item.h },
      sourceSize: { w: item.w, h: item.h }
    };
  }

  savePNG(path.join(OUT_DIR, 'atlas.png'), MAX_W, totalH, atlas.buf);
  fs.writeFileSync(
    path.join(OUT_DIR, 'atlas.json'),
    JSON.stringify(
      {
        frames: jsonFrames,
        meta: {
          app: 'the-last-ember-packer',
          version: '2.0',
          image: 'atlas.png',
          format: 'RGBA8888',
          size: { w: MAX_W, h: totalH },
          scale: '1'
        }
      },
      null,
      2
    )
  );
  console.log(`Packed ${placements.length} frames into public/assets/atlas.png (${MAX_W}x${totalH})`);
}

function exportMaps() {
  const mapsDir = path.join(OUT_DIR, 'maps');
  fs.mkdirSync(mapsDir, { recursive: true });
  for (const [id, data] of Object.entries(WORLD_MAPS)) {
    fs.writeFileSync(path.join(mapsDir, `${id}.json`), JSON.stringify(data, null, 2));
  }
}

buildKaelFrames();
buildEnemyFrames();
buildBossFrames();
buildNPCFrames();
buildHouseFrames();
buildEnvPropFrames();
buildPropFrames();
buildItemFrames();
buildPortraitFrames();
buildFXFrames();
buildExtraFrames();
buildTileset();
packAtlas();
exportMaps();

console.log('Successfully built all integer-scale assets & atlas into public/assets!');
