import { describe, expect, it } from "vitest";
import { computeScaledDimensions, MULTI_IMAGE_MAX_DIM, SINGLE_IMAGE_MAX_DIM } from "@/lib/imageOptimize";
import { formatPhotoEditError } from "@/lib/invokePhotoEdit";

describe("Studio image optimization", () => {
  it("downscales large portrait phone photos to SINGLE_IMAGE_MAX_DIM preserving aspect ratio", () => {
    const res = computeScaledDimensions(3000, 4000, SINGLE_IMAGE_MAX_DIM);
    expect(res).toEqual({ width: 960, height: 1280, scaled: true });
  });

  it("downscales multi-image inputs to MULTI_IMAGE_MAX_DIM", () => {
    const res = computeScaledDimensions(4096, 2048, MULTI_IMAGE_MAX_DIM);
    expect(res).toEqual({ width: 1024, height: 512, scaled: true });
  });

  it("leaves already-bounded images unchanged", () => {
    const res = computeScaledDimensions(800, 600, SINGLE_IMAGE_MAX_DIM);
    expect(res).toEqual({ width: 800, height: 600, scaled: false });
  });
});

describe("Photo-edit error mapping", () => {
  it("maps 402 to AI_CREDITS_EXHAUSTED in Arabic", () => {
    const err = formatPhotoEditError(402, { code: "AI_CREDITS_EXHAUSTED" }, true);
    expect(err.code).toBe("AI_CREDITS_EXHAUSTED");
    expect(err.status).toBe(402);
    expect(err.message).toContain("رصيد الذكاء الاصطناعي");
  });

  it("maps 429 rate limit with retryAfter seconds", () => {
    const err = formatPhotoEditError(429, { code: "RATE_LIMITED", retryAfter: 18 }, false);
    expect(err.code).toBe("RATE_LIMITED");
    expect(err.retryAfter).toBe(18);
    expect(err.message).toContain("18s");
  });

  it("maps 422 provider refusal without charging credits", () => {
    const err = formatPhotoEditError(422, { code: "PROVIDER_REFUSAL" }, true);
    expect(err.code).toBe("PROVIDER_REFUSAL");
    expect(err.message).toContain("لم يُخصم رصيدك");
  });

  it("maps 502/504 gateway failure clearly without blaming user credits", () => {
    const err = formatPhotoEditError(504, { code: "GATEWAY_UNAVAILABLE", requestId: "req_123" }, false);
    expect(err.code).toBe("GATEWAY_UNAVAILABLE");
    expect(err.requestId).toBe("req_123");
    expect(err.message).toContain("no credit used");
  });
});