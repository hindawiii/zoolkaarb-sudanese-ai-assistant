import { ArrowDownLeft, ArrowDownRight, ArrowUpLeft, ArrowUpRight, PenLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { type SignatureOptions, type SignatureCorner } from "@/lib/watermark";

const corners: { corner: SignatureCorner; ar: string; en: string; icon: typeof ArrowUpLeft }[] = [
  { corner: "top-left", ar: "أعلى اليسار", en: "Top left", icon: ArrowUpLeft },
  { corner: "top-right", ar: "أعلى اليمين", en: "Top right", icon: ArrowUpRight },
  { corner: "bottom-left", ar: "أسفل اليسار", en: "Bottom left", icon: ArrowDownLeft },
  { corner: "bottom-right", ar: "أسفل اليمين", en: "Bottom right", icon: ArrowDownRight },
];
export default function SignatureControls({ options, onChange, isRtl, disabled, error }: {
  options: SignatureOptions; onChange: (options: SignatureOptions) => void;
  isRtl: boolean; disabled?: boolean; error?: boolean;
}) {
  return <section className="px-4 mt-4 font-cairo">
    <div className="flex items-center gap-2 min-w-0">
      <PenLine className="size-4 text-primary shrink-0" />
      <label htmlFor="rasma-signature" className="flex-1 text-xs font-medium text-foreground leading-relaxed">
        {isRtl ? "إضافة توقيع رَسْمَة الفاخر" : "Add Rasma signature"}
      </label>
      <span dir="ltr"><Switch id="rasma-signature" checked={options.enabled} disabled={disabled}
        onCheckedChange={enabled => onChange({ ...options, enabled })} /></span>
    </div>
    {options.enabled && <div className="flex items-center justify-between gap-3 mt-2">
      <span className="text-xs text-muted-foreground">{isRtl ? "موضع التوقيع" : "Signature position"}</span>
      <div className="grid grid-cols-2 gap-1" dir="ltr" role="group" aria-label={isRtl ? "موضع التوقيع" : "Signature position"}>
        {corners.map(({ corner, ar, en, icon: Icon }) => <Button key={corner} size="icon"
          variant={options.corner === corner ? "default" : "outline"} disabled={disabled}
          aria-label={isRtl ? ar : en} title={isRtl ? ar : en} aria-pressed={options.corner === corner}
          onClick={() => onChange({ ...options, corner })}><Icon /></Button>)}
      </div>
    </div>}
    {error && <p role="alert" className="text-xs text-destructive mt-2">{isRtl ? "تعذر إعداد التوقيع؛ اختر موضعاً آخر أو أوقف إضافته." : "Signature unavailable; choose another corner or turn it off."}</p>}
  </section>;
}