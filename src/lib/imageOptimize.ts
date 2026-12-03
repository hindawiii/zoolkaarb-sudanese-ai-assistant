export const MAX_UPLOAD_BYTES = 12 * 1024 * 1024;
export const SINGLE_IMAGE_MAX_DIM = 1280;
export const MULTI_IMAGE_MAX_DIM = 1024;
export const DEFAULT_JPEG_QUALITY = 0.85;

export function computeScaledDimensions(
  width: number,
  height: number,
  maxDimension: number,
): { width: number; height: number; scaled: boolean } {
  if (width <= 0 || height <= 0 || maxDimension <= 0) {
    return { width: Math.max(1, Math.round(width)), height: Math.max(1, Math.round(height)), scaled: false };
  }
  const longest = Math.max(width, height);
  if (longest <= maxDimension) {
    return { width: Math.round(width), height: Math.round(height), scaled: false };
  }
  const ratio = maxDimension / longest;
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
    scaled: true,
  };
}

const readRawDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("تعذرت قراءة الصورة / Failed to read image"));
    reader.readAsDataURL(file);
  });

/**
 * Downscales and re-encodes studio photos to keep AI Gateway payloads fast and
 * well within edge function and model context limits.
 */
export async function optimizeStudioImage(
  file: File,
  options?: { maxDimension?: number; quality?: number },
): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("ملف غير صالح، اختر صورة / Please select a valid image");
  }
  if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) {
    throw new Error("حجم الصورة كبير جداً (الحد 12MB) / Image is too large (max 12MB)");
  }

  const maxDimension = options?.maxDimension ?? SINGLE_IMAGE_MAX_DIM;
  const quality = options?.quality ?? DEFAULT_JPEG_QUALITY;

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("تعذر فتح الصورة / Could not decode image"));
      el.src = objectUrl;
    });

    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    const { width, height } = computeScaledDimensions(srcW, srcH, maxDimension);

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return await readRawDataUrl(file);

    // Fill with white before JPEG export so transparent PNGs do not turn black.
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, width, height);

    const encoded = canvas.toDataURL("image/jpeg", quality);
    if (!encoded || !encoded.startsWith("data:image/")) {
      return await readRawDataUrl(file);
    }
    return encoded;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}