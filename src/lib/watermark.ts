export const SIGNATURE_CORNERS = ["top-left", "top-right", "bottom-left", "bottom-right"] as const;
export type SignatureCorner = typeof SIGNATURE_CORNERS[number];
export interface SignatureOptions { enabled: boolean; corner: SignatureCorner }
export const DEFAULT_SIGNATURE: SignatureOptions = { enabled: true, corner: "bottom-right" };

// Includes all shadow/outline extents. Small images retain proportional clearance.
export function getSignatureLayout(width: number, height: number, corner: SignatureCorner) {
  if (width <= 0 || height <= 0) throw new Error("Invalid image dimensions");
  const margin = Math.min(36, Math.max(28, Math.min(width, height) * 0.03), Math.min(width, height) * 0.1);
  const w = Math.min(width * 0.19, width - margin * 2, (height - margin * 2) / 0.52);
  const h = w * 0.52;
  return { width: w, height: h, margin,
    x: corner.endsWith("right") ? width - margin - w : margin,
    y: corner.startsWith("bottom") ? height - margin - h : margin };
}

const loadImage = (src: string): Promise<HTMLImageElement> => new Promise((resolve, reject) => {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => resolve(img);
  img.onerror = () => reject(new Error("Could not load signature image"));
  img.src = src;
});

// Signature is composited locally, never entrusted to the image model.
export async function addZoolWatermark(imageDataUrl: string, options: SignatureOptions = DEFAULT_SIGNATURE): Promise<string> {
  if (!options.enabled) return imageDataUrl;
  await document.fonts.load('400 32px Cairo', "رَسْمَة RASMA AI");
  const img = await loadImage(imageDataUrl);
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Signature canvas unavailable");
  ctx.drawImage(img, 0, 0);
  const box = getSignatureLayout(canvas.width, canvas.height, options.corner);
  const layer = document.createElement("canvas");
  layer.width = Math.ceil(box.width);
  layer.height = Math.ceil(box.height);
  const pen = layer.getContext("2d");
  if (!pen) throw new Error("Signature canvas unavailable");
  const tokens = getComputedStyle(document.documentElement);
  const light = `hsl(${tokens.getPropertyValue("--signature-light").trim()})`;
  const dark = `hsl(${tokens.getPropertyValue("--signature-dark").trim()})`;
  const pixels = ctx.getImageData(Math.floor(box.x), Math.floor(box.y), layer.width, layer.height).data;
  let brightness = 0;
  for (let i = 0; i < pixels.length; i += 4) brightness += pixels[i] * 0.2126 + pixels[i + 1] * 0.7152 + pixels[i + 2] * 0.0722;
  const lightBackground = brightness / (pixels.length / 4) > 150;
  pen.fillStyle = lightBackground ? dark : light;
  pen.strokeStyle = lightBackground ? light : dark;
  pen.textAlign = "center";
  pen.textBaseline = "alphabetic";
  pen.lineJoin = "round";
  pen.lineWidth = Math.max(0.5, box.width * 0.006);
  pen.globalAlpha = 0.9;
  const drawLine = (text: string, size: number, baseline: number, direction: CanvasDirection) => {
    pen.direction = direction;
    pen.font = `400 ${size}px Cairo`;
    const measured = pen.measureText(text).width;
    if (measured > box.width * 0.88) pen.font = `400 ${size * box.width * 0.88 / measured}px Cairo`;
    pen.strokeText(text, box.width / 2, baseline);
    pen.fillText(text, box.width / 2, baseline);
  };
  drawLine("رَسْمَة", box.width * 0.27, box.height * 0.49, "rtl");
  drawLine("RASMA AI", box.width * 0.13, box.height * 0.84, "ltr");
  ctx.drawImage(layer, box.x, box.y, box.width, box.height);
  return canvas.toDataURL("image/png");
}