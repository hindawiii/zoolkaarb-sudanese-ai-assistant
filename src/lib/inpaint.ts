/**
 * Local onion-peel inpainting: fills masked pixels from the boundary inward
 * using distance-weighted averages of already-known neighbours, then smooths
 * only the filled region. Pure, runs on-device, no network or credits.
 */
export function inpaint(data: Uint8ClampedArray, width: number, height: number, mask: Uint8Array, radius = 3): Uint8ClampedArray {
  const out = new Uint8ClampedArray(data);
  const known = new Uint8Array(width * height);
  let remaining = 0;
  for (let i = 0; i < known.length; i++) { known[i] = mask[i] ? 0 : 1; if (mask[i]) remaining++; }
  if (!remaining || remaining === known.length) return out;
  let front: number[] = [];
  const isFront = (p: number) => {
    const x = p % width, y = (p / width) | 0;
    return (x > 0 && known[p - 1]) || (x < width - 1 && known[p + 1]) || (y > 0 && known[p - width]) || (y < height - 1 && known[p + width]);
  };
  for (let p = 0; p < known.length; p++) if (!known[p] && isFront(p)) front.push(p);
  while (front.length) {
    const filled: number[] = [];
    for (const p of front) {
      const px = p % width, py = (p / width) | 0;
      let r = 0, g = 0, b = 0, a = 0, wsum = 0;
      for (let dy = -radius; dy <= radius; dy++) {
        const y = py + dy; if (y < 0 || y >= height) continue;
        for (let dx = -radius; dx <= radius; dx++) {
          const x = px + dx; if (x < 0 || x >= width) continue;
          const q = y * width + x; if (!known[q]) continue;
          const w = 1 / (dx * dx + dy * dy);
          const i = q * 4;
          r += out[i] * w; g += out[i + 1] * w; b += out[i + 2] * w; a += out[i + 3] * w; wsum += w;
        }
      }
      if (wsum) { const i = p * 4; out[i] = r / wsum; out[i + 1] = g / wsum; out[i + 2] = b / wsum; out[i + 3] = a / wsum; filled.push(p); }
    }
    for (const p of filled) known[p] = 1;
    const next = new Set<number>();
    for (const p of filled) {
      const x = p % width, y = (p / width) | 0;
      for (const q of [x > 0 ? p - 1 : -1, x < width - 1 ? p + 1 : -1, y > 0 ? p - width : -1, y < height - 1 ? p + width : -1])
        if (q >= 0 && !known[q]) next.add(q);
    }
    front = [...next];
  }
  // Light smoothing restricted to the filled area removes onion rings.
  for (let pass = 0; pass < 2; pass++) {
    const src = new Uint8ClampedArray(out);
    for (let p = 0; p < mask.length; p++) {
      if (!mask[p]) continue;
      const x = p % width, y = (p / width) | 0;
      for (let c = 0; c < 4; c++) {
        let s = 0, n = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= width || yy >= height) continue;
          s += src[(yy * width + xx) * 4 + c]; n++;
        }
        out[p * 4 + c] = s / n;
      }
    }
  }
  return out;
}

/** Shift that makes painted pixels copy from the chosen source point. */
export function cloneOffset(source: { x: number; y: number }, start: { x: number; y: number }, scale: number) {
  return { x: (start.x - source.x) * scale, y: (start.y - source.y) * scale };
}
