import { z } from "npm:zod@3.25.76";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import {
  AuthenticationError,
  CancelledError,
  ConfigurationError,
  GatewayError,
  InvalidResponseError,
  NetworkError,
  OperationFailedError,
  PaymentRequiredError,
  PermissionDeniedError,
  RateLimitError,
  RequestRejectedError,
  TimeoutError,
} from "npm:@lovable.dev/ai-gateway@0.1.19";

export { corsHeaders };
export async function readBody(req: Request, schema: z.ZodTypeAny) {
  if (req.method !== "POST") throw new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  let input: unknown;
  try { input = await req.json(); } catch { throw new Response(JSON.stringify({ error: "Invalid JSON" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }); }
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new Response(JSON.stringify({ error: "بيانات الطلب غير صالحة / Invalid request" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  return parsed.data;
}

export async function gatewayError(response: Response) {
  let payload: { message?: unknown; error?: { message?: unknown } } = {};
  try { payload = await response.json(); } catch { /* Invalid upstream body */ }
  const reason = payload.message ?? payload.error?.message;
  const message = typeof reason === "string" ? reason.slice(0, 500) : response.status === 402 ? "AI credits exhausted. Please add credits in Lovable workspace settings." : response.status === 429 ? "طلبات كثيرة، حاول لاحقاً / Please try again later" : "تعذرت خدمة الذكاء الاصطناعي / AI service unavailable";
  return new Response(JSON.stringify({ error: message, ...(response.status === 402 ? { code: "AI_CREDITS_EXHAUSTED" } : {}) }), {
    status: response.status,
    headers: { ...corsHeaders, "Content-Type": "application/json", ...(response.headers.get("Retry-After") ? { "Retry-After": response.headers.get("Retry-After") ?? "" } : {}) },
  });
}

export function gatewaySdkError(err: unknown): Response {
  if (err instanceof GatewayError) {
    const requestId = err.ids?.requestId ?? err.ids?.logId ?? err.ids?.runId;
    console.error("AI Gateway SDK error:", {
      name: err.name,
      code: err.code,
      httpStatus: err.httpStatus,
      outcome: err.outcome,
      retryAfter: err.retryAfter,
      ids: err.ids,
      remote: err.remote,
    });

    const json = (status: number, code: string, error: string, extra?: Record<string, unknown>, extraHeaders?: Record<string, string>) =>
      new Response(JSON.stringify({ error, code, ...(requestId ? { requestId } : {}), ...extra }), {
        status,
        headers: { ...corsHeaders, "Content-Type": "application/json", ...extraHeaders },
      });

    if (err instanceof PaymentRequiredError) {
      return json(402, "AI_CREDITS_EXHAUSTED", "AI credits exhausted. Please add credits in Lovable workspace settings.");
    }
    if (err instanceof RateLimitError) {
      const retryAfter = typeof err.retryAfter === "number" && err.retryAfter > 0 ? Math.ceil(err.retryAfter) : undefined;
      return json(
        429,
        "RATE_LIMITED",
        "طلبات كثيرة، حاول لاحقاً / Please try again later",
        retryAfter ? { retryAfter } : undefined,
        retryAfter ? { "Retry-After": String(retryAfter) } : undefined,
      );
    }
    if (err instanceof PermissionDeniedError) {
      return json(403, "PERMISSION_DENIED", err.message.slice(0, 400));
    }
    if (err instanceof RequestRejectedError) {
      return json(400, "INVALID_REQUEST", err.message.slice(0, 400));
    }
    if (err instanceof ConfigurationError || err instanceof AuthenticationError) {
      return json(503, "GATEWAY_UNAVAILABLE", "إعدادات خدمة الذكاء الاصطناعي غير مكتملة / AI gateway configuration error");
    }
    if (err instanceof TimeoutError) {
      return json(504, "GATEWAY_UNAVAILABLE", "انتهى وقت الاستجابة، حاول مرة أخرى / Request timed out");
    }
    if (err instanceof CancelledError) {
      return json(499, "GATEWAY_UNAVAILABLE", "تم إلغاء الطلب / Request cancelled");
    }
    if (err instanceof NetworkError || err instanceof OperationFailedError || err instanceof InvalidResponseError) {
      return json(err.httpStatus && err.httpStatus >= 400 ? err.httpStatus : 502, "GATEWAY_UNAVAILABLE", "تعذرت خدمة الذكاء الاصطناعي / AI service unavailable");
    }
    return json(err.httpStatus && err.httpStatus >= 400 ? err.httpStatus : 502, "GATEWAY_UNAVAILABLE", "تعذرت خدمة الذكاء الاصطناعي / AI service unavailable");
  }

  console.error("Unexpected photo-edit error:", err);
  return new Response(
    JSON.stringify({ error: "تعذرت المعالجة / Processing failed", code: "UNKNOWN" }),
    { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
  );
}