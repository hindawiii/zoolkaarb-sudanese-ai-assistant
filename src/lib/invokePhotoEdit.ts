import { supabase } from "@/integrations/supabase/client";

export type PhotoEditErrorCode =
  | "AI_CREDITS_EXHAUSTED"
  | "RATE_LIMITED"
  | "PROVIDER_REFUSAL"
  | "NO_IMAGE_RETURNED"
  | "PERMISSION_DENIED"
  | "INVALID_REQUEST"
  | "GATEWAY_UNAVAILABLE"
  | "UNKNOWN";

export interface PhotoEditFailure {
  status: number;
  code: PhotoEditErrorCode;
  message: string;
  retryAfter?: number;
  requestId?: string;
}

export interface PhotoEditResult<T> {
  data: T | null;
  error: PhotoEditFailure | null;
}

interface RawErrorPayload {
  error?: unknown;
  code?: unknown;
  retryAfter?: unknown;
  requestId?: unknown;
}

export function formatPhotoEditError(
  status: number,
  payload: RawErrorPayload | null | undefined,
  isRtl: boolean,
  fallbackMessage?: string,
): PhotoEditFailure {
  const rawCode = typeof payload?.code === "string" ? payload.code : undefined;
  const rawError = typeof payload?.error === "string" ? payload.error : undefined;
  const retryAfter =
    typeof payload?.retryAfter === "number" && Number.isFinite(payload.retryAfter) && payload.retryAfter > 0
      ? Math.ceil(payload.retryAfter)
      : undefined;
  const requestId = typeof payload?.requestId === "string" ? payload.requestId : undefined;

  if (status === 402 || rawCode === "AI_CREDITS_EXHAUSTED") {
    return {
      status: 402,
      code: "AI_CREDITS_EXHAUSTED",
      message: isRtl
        ? "رصيد الذكاء الاصطناعي خلص — أضف رصيد Cloud & AI من إعدادات مساحة العمل."
        : "AI balance exhausted — add Cloud & AI credits in workspace settings.",
      requestId,
    };
  }

  if (status === 429 || rawCode === "RATE_LIMITED") {
    const waitText = retryAfter
      ? isRtl
        ? ` انتظر ${retryAfter} ثانية ثم جرّب مرة ثانية.`
        : ` Wait ${retryAfter}s before trying again.`
      : isRtl
        ? " انتظر لحظات ثم جرّب مرة ثانية."
        : " Please wait a moment and try again.";
    return {
      status: 429,
      code: "RATE_LIMITED",
      message: (isRtl ? "في ضغط مؤقت على التوليد." : "Too many generation requests right now.") + waitText,
      retryAfter,
      requestId,
    };
  }

  if (status === 422 || rawCode === "PROVIDER_REFUSAL" || rawCode === "NO_IMAGE_RETURNED") {
    const isRefusal = rawCode === "PROVIDER_REFUSAL";
    return {
      status: 422,
      code: isRefusal ? "PROVIDER_REFUSAL" : "NO_IMAGE_RETURNED",
      message: isRefusal
        ? isRtl
          ? "النموذج ما قدر ينفذ هذا التعديل على الصورة الحالية. جرّب صورة أوضح أو خيارات أبسط (لم يُخصم رصيدك)."
          : "The model could not apply this edit to the current photo. Try a clearer photo or simpler options (no credit used)."
        : isRtl
          ? "لم ترجع صورة من المحرك هذه المرة. جرّب صورة أوضح أو أعد المحاولة يدوياً (لم يُخصم رصيدك)."
          : "No image was returned this time. Try a clearer photo or retry manually (no credit used).",
      requestId,
    };
  }

  if (status === 403 || rawCode === "PERMISSION_DENIED") {
    return {
      status: 403,
      code: "PERMISSION_DENIED",
      message:
        rawError ??
        (isRtl
          ? "الصلاحية أو إعدادات النموذج تمنع هذا الطلب حالياً."
          : "Workspace permissions or model policy currently block this request."),
      requestId,
    };
  }

  if (status === 400 || rawCode === "INVALID_REQUEST") {
    return {
      status: 400,
      code: "INVALID_REQUEST",
      message:
        rawError ??
        (isRtl ? "بيانات الصورة أو العملية غير صالحة." : "Invalid image or operation request."),
      requestId,
    };
  }

  if (status >= 500 || rawCode === "GATEWAY_UNAVAILABLE") {
    return {
      status: status || 502,
      code: "GATEWAY_UNAVAILABLE",
      message: isRtl
        ? "خدمة توليد الصور لم تستجب بشكل كامل الآن (لم يُخصم رصيدك). حاول مرة أخرى بعد لحظة."
        : "The image service did not complete the request (no credit used). Please try again shortly.",
      requestId,
    };
  }

  return {
    status: status || 500,
    code: "UNKNOWN",
    message:
      rawError ??
      fallbackMessage ??
      (isRtl ? "تعذرت معالجة الصورة حالياً (لم يُخصم رصيدك)." : "Could not process the image right now (no credit used)."),
    requestId,
  };
}

export async function invokePhotoEdit<T = { imageUrl?: string }>(
  body: Record<string, unknown>,
  isRtl: boolean,
): Promise<PhotoEditResult<T>> {
  const { data, error } = await supabase.functions.invoke("photo-edit", { body });

  if (error) {
    let status = 500;
    let payload: RawErrorPayload | null = null;
    const ctx = (error as { context?: unknown }).context;
    if (ctx instanceof Response) {
      status = ctx.status || 500;
      const retryHeader = ctx.headers.get("Retry-After");
      try {
        payload = (await ctx.clone().json()) as RawErrorPayload;
      } catch {
        try {
          const txt = await ctx.clone().text();
          if (txt) payload = { error: txt.slice(0, 300) };
        } catch {
          payload = null;
        }
      }
      if (retryHeader && payload && payload.retryAfter === undefined) {
        const parsed = Number(retryHeader);
        if (Number.isFinite(parsed) && parsed > 0) payload.retryAfter = parsed;
      }
    }
    return { data: null, error: formatPhotoEditError(status, payload, isRtl, error.message) };
  }

  if (data && typeof data === "object" && ("error" in data || "code" in data)) {
    const raw = data as RawErrorPayload;
    if (raw.error || raw.code) {
      return { data: null, error: formatPhotoEditError(raw.code === "AI_CREDITS_EXHAUSTED" ? 402 : 500, raw, isRtl) };
    }
  }

  return { data: data as T, error: null };
}