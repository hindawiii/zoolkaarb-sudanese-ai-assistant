import { describe, it, expect } from "vitest";
import { inpaint, cloneOffset } from "@/lib/inpaint";

const solid = (w: number, h: number, rgb: [number, number, number]) => {
  const d = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < d.length; i += 4) { d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2]; d[i + 3] = 255; }
  return d;
};

describe("local eraser", () => {
  it("replaces a logo with the surrounding background, leaving no trace", () => {
    const w = 20, h = 20, data = solid(w, h, [40, 120, 200]);
    const mask = new Uint8Array(w * h);
    for (let y = 6; y < 14; y++) for (let x = 6; x < 14; x++) { const i = (y * w + x) * 4; data[i] = 255; data[i + 1] = 255; data[i + 2] = 0; mask[y * w + x] = 1; }
    const out = inpaint(data, w, h, mask);
    const c = (10 * w + 10) * 4;
    expect([out[c], out[c + 1], out[c + 2]]).toEqual([40, 120, 200]);
  });
  it("never changes pixels outside the selection", () => {
    const w = 10, h = 10, data = solid(w, h, [10, 20, 30]);
    data[0] = 99;
    const mask = new Uint8Array(w * h); mask[55] = 1;
    expect(inpaint(data, w, h, mask)[0]).toBe(99);
  });
  it("clone copies from the chosen source point", () => {
    expect(cloneOffset({ x: 10, y: 10 }, { x: 30, y: 15 }, 2)).toEqual({ x: 40, y: 10 });
  });
});
