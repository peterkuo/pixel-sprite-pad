'use strict';

// Minimal zero-dependency GIF89a encoder with LZW compression, looping, and transparency.
(function (root) {
  function hexToRgb(hex) {
    const clean = String(hex || '#000000').replace('#', '');
    const full = clean.length === 3
      ? clean.split('').map(c => c + c).join('')
      : clean.padEnd(6, '0').slice(0, 6);
    const n = parseInt(full, 16);
    return Number.isNaN(n) ? [0, 0, 0] : [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function colorDistSq(a, b) {
    const dr = a[0] - b[0];
    const dg = a[1] - b[1];
    const db = a[2] - b[2];
    return dr * dr + dg * dg + db * db;
  }

  function buildPalette(framesRgba, paletteHex, transparent, bgRgb) {
    const colorMap = new Map();
    const colors = [];

    const addColor = (r, g, b) => {
      const key = (r << 16) | (g << 8) | b;
      if (colorMap.has(key)) return colorMap.get(key);
      if (colors.length >= 255) return -1;
      const idx = colors.length;
      colors.push([r, g, b]);
      colorMap.set(key, idx);
      return idx;
    };

    // Reserve index 0 as transparent key when transparency is enabled.
    let transIndex = -1;
    if (transparent) {
      transIndex = 0;
      colors.push([0, 0, 0]);
    } else if (bgRgb) {
      addColor(bgRgb[0], bgRgb[1], bgRgb[2]);
    }

    if (Array.isArray(paletteHex)) {
      for (const hex of paletteHex) {
        const [r, g, b] = hexToRgb(hex);
        addColor(r, g, b);
      }
    }

    for (const rgba of framesRgba) {
      for (let i = 0; i < rgba.length; i += 4) {
        const a = rgba[i + 3];
        if (a < 128) continue;
        addColor(rgba[i], rgba[i + 1], rgba[i + 2]);
        if (colors.length >= 255) break;
      }
      if (colors.length >= 255) break;
    }

    if (colors.length === 0) colors.push([0, 0, 0]);

    // Determine smallest power-of-two palette size >= 4 (min LZW code size >= 2).
    let tableBits = 2;
    while ((1 << tableBits) < colors.length && tableBits < 8) tableBits++;
    const tableSize = 1 << tableBits;
    while (colors.length < tableSize) colors.push([0, 0, 0]);

    const nearest = (r, g, b) => {
      const key = (r << 16) | (g << 8) | b;
      if (colorMap.has(key)) return colorMap.get(key);
      const start = transIndex === 0 ? 1 : 0;
      let bestIdx = start;
      let bestDist = Infinity;
      const target = [r, g, b];
      for (let i = start; i < colors.length; i++) {
        const d = colorDistSq(target, colors[i]);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
      colorMap.set(key, bestIdx);
      return bestIdx;
    };

    return { colors, tableBits, transIndex, nearest };
  }

  function lzwEncode(indices, minCodeSize) {
    const clearCode = 1 << minCodeSize;
    const eoiCode = clearCode + 1;
    let codeSize = minCodeSize + 1;
    let nextCode = eoiCode + 1;
    const maxTable = 4096;

    const bytes = [];
    let curByte = 0;
    let curBits = 0;

    const writeBits = (code, size) => {
      curByte |= (code << curBits);
      curBits += size;
      while (curBits >= 8) {
        bytes.push(curByte & 255);
        curByte >>= 8;
        curBits -= 8;
      }
    };

    const flushBits = () => {
      if (curBits > 0) {
        bytes.push(curByte & 255);
        curByte = 0;
        curBits = 0;
      }
    };

    let dict = new Map();
    const resetDict = () => {
      dict = new Map();
      codeSize = minCodeSize + 1;
      nextCode = eoiCode + 1;
    };

    writeBits(clearCode, codeSize);
    if (indices.length > 0) {
      let prefix = indices[0];
      for (let i = 1; i < indices.length; i++) {
        const k = indices[i];
        const key = (prefix << 8) | k;
        if (dict.has(key)) {
          prefix = dict.get(key);
        } else {
          writeBits(prefix, codeSize);
          if (nextCode < maxTable) {
            dict.set(key, nextCode++);
            if (nextCode > (1 << codeSize) && codeSize < 12) codeSize++;
          } else {
            writeBits(clearCode, codeSize);
            resetDict();
          }
          prefix = k;
        }
      }
      writeBits(prefix, codeSize);
    }
    writeBits(eoiCode, codeSize);
    flushBits();
    return bytes;
  }

  function encode({ width, height, frames, delayCs = 16, transparent = true, bgHex = '#ffffff', paletteHex = [] }) {
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
      throw new Error('Invalid GIF dimensions');
    }
    if (!Array.isArray(frames) || frames.length === 0) {
      throw new Error('GIF requires at least one frame');
    }
    const safeDelay = Math.max(2, Math.min(6000, Math.round(delayCs)));
    const bgRgb = transparent ? null : hexToRgb(bgHex);
    const palette = buildPalette(frames, paletteHex, transparent, bgRgb);
    const minCodeSize = Math.max(2, palette.tableBits);

    const out = [];
    const writeByte = b => out.push(b & 255);
    const writeWord = w => { out.push(w & 255, (w >> 8) & 255); };
    const writeStr = s => { for (let i = 0; i < s.length; i++) out.push(s.charCodeAt(i)); };

    // Header
    writeStr('GIF89a');

    // Logical Screen Descriptor
    writeWord(width);
    writeWord(height);
    const gctFlag = 1;
    const colorRes = 7;
    const sortFlag = 0;
    const sizeField = palette.tableBits - 1;
    writeByte((gctFlag << 7) | (colorRes << 4) | (sortFlag << 3) | sizeField);
    writeByte(palette.transIndex >= 0 ? palette.transIndex : 0);
    writeByte(0); // Pixel aspect ratio

    // Global Color Table
    for (const [r, g, b] of palette.colors) {
      writeByte(r); writeByte(g); writeByte(b);
    }

    // Netscape 2.0 Application Extension for infinite looping
    if (frames.length > 1) {
      writeByte(0x21); writeByte(0xFF); writeByte(0x0B);
      writeStr('NETSCAPE2.0');
      writeByte(0x03); writeByte(0x01); writeWord(0); writeByte(0x00);
    }

    // Frames
    const totalPixels = width * height;
    const indexed = new Uint8Array(totalPixels);
    for (const rgba of frames) {
      for (let i = 0, p = 0; p < totalPixels; i += 4, p++) {
        const a = rgba[i + 3];
        if (a < 128) {
          indexed[p] = palette.transIndex >= 0 ? palette.transIndex : 0;
        } else {
          indexed[p] = palette.nearest(rgba[i], rgba[i + 1], rgba[i + 2]);
        }
      }

      // Graphic Control Extension (disposal 2 = restore to background to prevent ghosting)
      writeByte(0x21); writeByte(0xF9); writeByte(0x04);
      const disposal = transparent ? 2 : 1;
      const transFlag = transparent ? 1 : 0;
      writeByte((disposal << 2) | transFlag);
      writeWord(safeDelay);
      writeByte(transparent ? palette.transIndex : 0);
      writeByte(0x00);

      // Image Descriptor
      writeByte(0x2C);
      writeWord(0); writeWord(0);
      writeWord(width); writeWord(height);
      writeByte(0x00);

      // Image Data (LZW sub-blocks max 255 bytes each)
      writeByte(minCodeSize);
      const lzw = lzwEncode(indexed, minCodeSize);
      for (let i = 0; i < lzw.length; i += 255) {
        const chunkLen = Math.min(255, lzw.length - i);
        writeByte(chunkLen);
        for (let j = 0; j < chunkLen; j++) writeByte(lzw[i + j]);
      }
      writeByte(0x00);
    }

    // Trailer
    writeByte(0x3B);
    return new Uint8Array(out);
  }

  root.GifEncoder = { encode };
  if (typeof module !== 'undefined' && module.exports) module.exports = { encode };
})(typeof globalThis !== 'undefined' ? globalThis : this);
