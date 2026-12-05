import { useId, useState } from "react";
import { ShieldCheck, ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { compileEditPrompt, editSummary, type EditOptions, type EditGoal } from "../../../supabase/functions/photo-edit/promptMatrix";

type Props = { options: EditOptions; onChange: (value: EditOptions) => void; action: string; isRtl: boolean; disabled?: boolean; imageCount?: number; detail?: string };
export default function EditPromptControls({ options, onChange, action, isRtl, disabled, imageCount = 1, detail }: Props) {
  const id = useId();
  const [showPrompt, setShowPrompt] = useState(false);
  const labels: { key: "preserveFace" | "preserveAge" | "preserveSkin"; ar: string; en: string }[] = [
    { key: "preserveFace", ar: "الحفاظ على الملامح", en: "Preserve facial features" },
    { key: "preserveAge", ar: "الحفاظ على العمر", en: "Preserve apparent age" },
    { key: "preserveSkin", ar: "الحفاظ على لون البشرة", en: "Preserve skin tone" },
  ];
  const goals: { value: EditGoal; ar: string; en: string }[] = [
    { value: "composite", ar: "دمج العناصر", en: "Compose elements" },
    { value: "background", ar: "الخلفية فقط", en: "Background only" },
    { value: "lighting", ar: "الإضاءة والجودة", en: "Lighting & clarity" },
  ];
  return <section className="mx-4 mt-5 space-y-3 border-y border-border py-4 font-cairo" aria-label={isRtl ? "خيارات التعديل" : "Edit options"}>
    <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground"><ShieldCheck className="h-4 w-4 text-primary" />{isRtl ? "توجيه التعديل وحفظ الهوية" : "Edit guidance & identity"}</h2>
    <div className="space-y-3">{labels.map(({ key, ar, en }) => <div key={key} className="flex items-center justify-between gap-3">
      <label htmlFor={`${id}-${key}`} className="text-xs text-foreground">{isRtl ? ar : en}</label>
      <Switch id={`${id}-${key}`} dir="ltr" checked={options[key]} disabled={disabled} onCheckedChange={(checked) => onChange({ ...options, [key]: checked })} />
    </div>)}</div>
    {action === "smart-blender" && <>
      <div className="grid grid-cols-3 gap-2" role="group" aria-label={isRtl ? "نوع التعديل" : "Edit type"}>{goals.map((goal) => <Button key={goal.value} variant={options.goal === goal.value ? "default" : "outline"} aria-pressed={options.goal === goal.value} disabled={disabled} onClick={() => onChange({ ...options, goal: goal.value })} className="h-auto min-h-11 whitespace-normal px-2 py-2 text-xs leading-relaxed">{isRtl ? goal.ar : goal.en}</Button>)}</div>
      {imageCount > 0 && <div className="flex flex-wrap items-center gap-2"><span className="text-xs text-muted-foreground">{isRtl ? "الصورة الأساسية" : "Anchor photo"}</span>{Array.from({ length: imageCount }, (_, index) => <Button key={index} size="icon" variant={options.anchorIndex === index ? "default" : "outline"} aria-label={isRtl ? `الصورة الأساسية ${index + 1}` : `Anchor photo ${index + 1}`} aria-pressed={options.anchorIndex === index} disabled={disabled} onClick={() => onChange({ ...options, anchorIndex: index })}>{index + 1}</Button>)}</div>}
    </>}
    <p className="border-s-2 border-primary bg-muted/40 px-3 py-2 text-xs leading-6 text-foreground" aria-live="polite">{editSummary(options, isRtl, detail)}</p>
    <p className="text-xs leading-5 text-muted-foreground">{isRtl ? "الحفاظ على الهوية توجيه للمحرك وليس ضماناً؛ راجع الملامح قبل حفظ النتيجة." : "Identity preservation is guidance, not a guarantee; review facial features before saving."}</p>
    <Button variant="ghost" size="sm" onClick={() => setShowPrompt(!showPrompt)} aria-expanded={showPrompt} className="gap-2 text-xs">{isRtl ? "قيود التعديل بالإنجليزية" : "English edit constraints"}{showPrompt ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}</Button>
    {showPrompt && <pre dir="ltr" className="max-h-60 overflow-y-auto whitespace-pre-wrap break-words rounded-md bg-muted p-3 text-start text-xs leading-5 text-muted-foreground">{compileEditPrompt(options, action, imageCount)}</pre>}
  </section>;
}