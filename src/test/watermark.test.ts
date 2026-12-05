import { describe, expect, it } from "vitest";
import { addZoolWatermark, getSignatureLayout, SIGNATURE_CORNERS } from "@/lib/watermark";

describe("Rasma signature constraints", () => {
  it("keeps fixed 19% width without a user resizing override", () => {
    expect(getSignatureLayout(1000, 1200, "bottom-right").width).toBe(190);
  });
  it("uses safe clearance between 28 and 36 pixels on standard exports", () => {
    expect(getSignatureLayout(600, 800, "top-left").margin).toBe(28);
    expect(getSignatureLayout(1000, 1200, "top-left").margin).toBe(30);
    expect(getSignatureLayout(4000, 3000, "top-left").margin).toBe(36);
  });
  it.each(SIGNATURE_CORNERS)("keeps the complete signature inside %s for portrait, landscape and small images", corner => {
    for (const [w, h] of [[1000, 1200], [1200, 600], [2000, 100], [64, 48]]) {
      const box = getSignatureLayout(w, h, corner);
      expect(box.x).toBeGreaterThanOrEqual(box.margin - 0.001);
      expect(box.y).toBeGreaterThanOrEqual(box.margin - 0.001);
      expect(box.x + box.width).toBeLessThanOrEqual(w - box.margin + 0.001);
      expect(box.y + box.height).toBeLessThanOrEqual(h - box.margin + 0.001);
    }
  });
  it("returns the exact original when the user disables the signature", async () => {
    expect(await addZoolWatermark("original-image", { enabled: false, corner: "top-left" })).toBe("original-image");
  });
});