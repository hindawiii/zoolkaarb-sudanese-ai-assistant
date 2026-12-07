import BackButton from "@/components/BackButton";
import { Download, Loader2, RotateCcw, Plus, X, Share2 } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "@/hooks/use-toast";
import { useUser } from "@/store/userStore";
import { STUDIO_TOOLS } from "@/lib/studioTools";
import { consumeUse, getRemaining, grantAdReward, type StudioToolId } from "@/lib/studioQuota";
import { useRasmaSignature } from "@/hooks/useRasmaSignature";
import SignatureControls from "@/components/studio/SignatureControls";
import { MULTI_IMAGE_MAX_DIM, optimizeStudioImage, SINGLE_IMAGE_MAX_DIM } from "@/lib/imageOptimize";
import { invokePhotoEdit } from "@/lib/invokePhotoEdit";
import RewardedAdModal from "@/components/studio/RewardedAdModal";
import QuotaBadge from "@/components/studio/QuotaBadge";
import { Button } from "@/components/ui/button";
import EditPromptControls from "@/components/studio/EditPromptControls";
import { defaultEditOptions, type EditOptions } from "../../supabase/functions/photo-edit/promptMatrix";

const StudioToolPage = () => {
  const navigate = useNavigate();
  const { slug } = useParams();
  const { language } = useUser();
  const isRtl = language === "ar";
  const tool = useMemo(() => STUDIO_TOOLS.find((t) => t.slug === slug && t.id !== "anime-hero" && t.id !== "clothes-changer"), [slug]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [images, setImages] = useState<string[]>([]);
  const [output, setOutput] = useState<string | null>(null);
  const { signatureOptions, setSignatureOptions, signedOutput, signatureError } = useRasmaSignature(output);
  const [loading, setLoading] = useState(false);
  const [adOpen, setAdOpen] = useState(false);
  const [pendingRun, setPendingRun] = useState<string | null>(null);
  const [editOptions, setEditOptions] = useState<EditOptions>(defaultEditOptions("composite"));
  const [remaining, setRemaining] = useState<number>(tool ? getRemaining(tool.id as StudioToolId) : 0);

  useEffect(() => {
    if (tool) setRemaining(getRemaining(tool.id as StudioToolId));
  }, [tool]);

  if (!tool) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center" dir={isRtl ? "rtl" : "ltr"}>
        <div className="text-center">
          <p className="font-cairo text-foreground">{isRtl ? "أداة غير موجودة" : "Tool not found"}</p>
          <Button onClick={() => navigate("/studio")} className="mt-3 px-4 py-2 rounded-xl gradient-gold text-primary-foreground font-cairo">
            {isRtl ? "رجوع للاستوديو" : "Back to Studio"}
          </Button>
        </div>
      </div>
    );
  }

  const requiredCount = tool.mode === "single-edit" ? 1 : 2;
  const maxImages = tool.mode === "multi-edit" ? 4 : 1;

  const handlePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const b64 = await optimizeStudioImage(file, {
        maxDimension: maxImages > 1 ? MULTI_IMAGE_MAX_DIM : SINGLE_IMAGE_MAX_DIM,
      });
      setImages((prev) => {
        if (prev.length >= maxImages) return [...prev.slice(1), b64];
        return [...prev, b64];
      });
      setOutput(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : (isRtl ? "تعذر تجهيز الصورة" : "Failed to prepare image");
      toast({ title: isRtl ? "صورة غير صالحة" : "Invalid image", description: msg, variant: "destructive" });
    }
  };

  const removeAt = (i: number) => {
    setImages((prev) => prev.filter((_, idx) => idx !== i));
    setEditOptions((o) => ({ ...o, anchorIndex: o.anchorIndex === i ? 0 : o.anchorIndex > i ? o.anchorIndex - 1 : o.anchorIndex }));
  };

  const reallyRun = async (action: string) => {
    setLoading(true);
    try {
      const body: Record<string, unknown> = { action };
      if (images.length === 1) body.imageBase64 = images[0];
      else body.images = images;
      if (action === "smart-blender") body.editOptions = { ...editOptions, anchorIndex: Math.min(editOptions.anchorIndex, images.length - 1) };

      const { data, error: apiErr } = await invokePhotoEdit<{ imageUrl?: string }>(body, isRtl);
      if (apiErr) {
        toast({
          title: apiErr.code === "AI_CREDITS_EXHAUSTED"
            ? (isRtl ? "رصيد الذكاء الاصطناعي خلص" : "AI balance exhausted")
            : apiErr.code === "RATE_LIMITED"
              ? (isRtl ? "ضغط مؤقت" : "Rate limited")
              : (isRtl ? "ما زبط" : "Failed"),
          description: apiErr.message,
          variant: "destructive",
        });
        return;
      }
      if (!data?.imageUrl) {
        toast({
          title: isRtl ? "ما زبط" : "Failed",
          description: isRtl ? "لم ترجع صورة من المحرك (لم يُخصم رصيدك)." : "No image returned (no credit used).",
          variant: "destructive",
        });
        return;
      }

      setOutput(data.imageUrl);

      // consume quota AFTER success
      const next = consumeUse(tool.id as StudioToolId);
      setRemaining(next);

      toast({
        title: isRtl ? "تمام يا هندسة!" : "Done!",
        description: isRtl ? "الفزعة جاهزة" : "Result is ready",
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      toast({ title: isRtl ? "ما زبط" : "Failed", description: msg, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const triggerRun = async (action: string) => {
    if (loading) return;
    if (images.length < requiredCount) {
      toast({
        title: isRtl ? "ناقصة صور" : "Need more images",
        description: isRtl ? `حمّل ${requiredCount} صور أولاً` : `Upload ${requiredCount} images first`,
        variant: "destructive",
      });
      return;
    }
    if (tool.metered && remaining <= 0) {
      setPendingRun(action);
      setAdOpen(true);
      return;
    }
    await reallyRun(action);
  };

  const onAdRewarded = () => {
    if (!tool) return;
    const r = grantAdReward(tool.id as StudioToolId);
    setRemaining(r);
    if (pendingRun) {
      const action = pendingRun;
      setPendingRun(null);
      setTimeout(() => reallyRun(action), 100);
    }
  };

  const shareOutput = async () => {
    if (!signedOutput) return;
    try {
      const blob = await (await fetch(signedOutput)).blob();
      const file = new File([blob], "zool-studio.png", { type: "image/png" });
      const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
      if (nav.canShare && nav.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: "Rasma Studio" });
      } else {
        const a = document.createElement("a");
        a.href = signedOutput;
        a.download = "zool-studio.png";
        a.click();
      }
    } catch (e) {
      console.warn(e);
    }
  };

  const reset = () => {
    setImages([]);
    setOutput(null);
  };

  const Icon = tool.icon;

  return (
    <div className="min-h-screen bg-background max-w-md mx-auto pb-28" dir={isRtl ? "rtl" : "ltr"}>
      <header className="flex items-center gap-3 px-4 py-3 border-b border-border bg-card/80 backdrop-blur-xl sticky top-0 z-10">
        <BackButton onClick={() => navigate("/studio")} />
        <div className="w-9 h-9 rounded-xl gradient-gold flex items-center justify-center">
          <Icon className="w-4.5 h-4.5 text-primary-foreground" />
        </div>
        <div className="flex-1 min-w-0">
          <h1 className="text-sm font-bold font-cairo text-foreground truncate">{isRtl ? tool.labelAr : tool.labelEn}</h1>
          <p className="text-[10px] text-muted-foreground font-cairo truncate">{isRtl ? tool.taglineAr : tool.taglineEn}</p>
        </div>
        <QuotaBadge remaining={remaining} isRtl={isRtl} />
      </header>

      <input ref={fileInputRef} type="file" accept="image/*" onChange={handlePick} className="hidden" />

      <SignatureControls options={signatureOptions} onChange={setSignatureOptions} isRtl={isRtl} disabled={loading} error={signatureError} />

      {/* Image slots */}
      <div className="px-4 mt-4">
        <div className={`grid gap-2 ${maxImages > 1 ? "grid-cols-2" : "grid-cols-1"}`}>
          {Array.from({ length: maxImages }).map((_, i) => {
            const img = images[i];
            return (
              <div key={i} className="relative">
                {img ? (
                  <div className="relative aspect-square rounded-2xl overflow-hidden border border-border bg-card">
                    <img src={img} alt={`slot ${i}`} className="w-full h-full object-cover" />
                    <button
                      onClick={() => removeAt(i)}
                      className="absolute top-1.5 end-1.5 w-7 h-7 rounded-full bg-black/60 text-white flex items-center justify-center"
                      aria-label="remove"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full aspect-square rounded-2xl border-2 border-dashed border-border bg-card flex flex-col items-center justify-center gap-1.5 active:scale-95 transition-transform"
                  >
                    <Plus className="w-6 h-6 text-muted-foreground" />
                    <p className="text-[10.5px] text-muted-foreground font-cairo text-center px-2">
                      {isRtl ? "ارفع صورة" : "Upload"}
                    </p>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {tool.action === "smart-blender" && (
        <EditPromptControls options={editOptions} onChange={setEditOptions} action="smart-blender" isRtl={isRtl} disabled={loading} imageCount={images.length} />
      )}

      {/* Output preview */}
      {(output || loading) && (
        <div className="px-4 mt-4">
          <div className="rounded-3xl border border-border bg-card overflow-hidden relative">
            {output ? (
              <img
                src={signedOutput ?? undefined}
                alt="result"
                className="w-full h-auto block"
              />
            ) : (
              <div className="aspect-square flex flex-col items-center justify-center gap-3 bg-muted/30">
                <Loader2 className="w-8 h-8 text-gold animate-spin" />
                <p className="text-xs text-foreground font-cairo text-center px-6 leading-relaxed">
                  {isRtl ? tool.workingMessageAr : tool.workingMessageEn}
                </p>
              </div>
            )}
          </div>


          {output && (
            <div className="flex gap-2 mt-3">
              <button onClick={reset} className="flex-1 py-2.5 rounded-xl bg-card border border-border text-xs font-semibold text-foreground active:scale-95 flex items-center justify-center gap-1.5">
                <RotateCcw className="w-3.5 h-3.5" />
                {isRtl ? "من جديد" : "Reset"}
              </button>
              <button onClick={shareOutput} disabled={!signedOutput} className="flex-1 py-2.5 rounded-xl bg-secondary text-secondary-foreground text-xs font-semibold active:scale-95 flex items-center justify-center gap-1.5">
                <Share2 className="w-3.5 h-3.5" />
                {isRtl ? "مشاركة" : "Share"}
              </button>
              <a
                href={signedOutput ?? undefined}
                download="zool-studio.png"
                className="flex-1 py-2.5 rounded-xl gradient-gold text-primary-foreground text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-95"
              >
                <Download className="w-3.5 h-3.5" />
                {isRtl ? "حفظ" : "Save"}
              </a>
            </div>
          )}
        </div>
      )}

      {!output && images.length === 0 && (
        <div className="px-4 mt-6">
          <div className="rounded-2xl bg-muted/40 p-4">
            <p className="text-[12px] text-muted-foreground font-cairo leading-relaxed">
              {isRtl
                ? "ارفع صورتك من فوق عشان نبدأ. كل أداة فيها 3 محاولات مجانية، وبعدها إعلان قصير وتواصل."
                : "Upload your photo above to start. 3 free uses per tool, then a short ad to continue."}
            </p>
          </div>
        </div>
      )}

      {/* Action bar */}
      <div className="fixed bottom-0 inset-x-0 z-20 bg-card/95 backdrop-blur-xl border-t border-border" dir={isRtl ? "rtl" : "ltr"}>
        <div className="max-w-md mx-auto px-3 py-3">
          {tool.variants ? (
            <div className="flex gap-2 overflow-x-auto">
              {tool.variants.map((v) => (
                <button
                  key={v.id}
                  onClick={() => triggerRun(v.action)}
                  disabled={loading || images.length < requiredCount}
                  className="flex-1 min-w-[100px] py-3 rounded-xl gradient-gold text-primary-foreground text-xs font-bold font-cairo disabled:opacity-50 active:scale-95"
                >
                  {isRtl ? v.labelAr : v.labelEn}
                </button>
              ))}
            </div>
          ) : (
            <button
              onClick={() => triggerRun(tool.action || "")}
              disabled={loading || images.length < requiredCount}
              className="w-full py-3.5 rounded-xl gradient-gold text-primary-foreground font-bold font-cairo disabled:opacity-50 active:scale-95 flex items-center justify-center gap-2"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              {isRtl ? "يلا الفزعة" : "Generate"}
            </button>
          )}
          <p className="text-[10px] text-center text-muted-foreground font-cairo mt-1.5">
            {isRtl
              ? remaining > 0
                ? `${remaining} محاولات مجانية متبقية`
                : "خلصت المحاولات — إعلان قصير +3"
              : remaining > 0
                ? `${remaining} free uses left`
                : "Out of uses — short ad for +3"}
          </p>
        </div>
      </div>

      <RewardedAdModal
        open={adOpen}
        isRtl={isRtl}
        onClose={() => {
          setAdOpen(false);
          setPendingRun(null);
        }}
        onRewarded={onAdRewarded}
      />

    </div>
  );
};

export default StudioToolPage;
