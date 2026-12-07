import { describe, expect, it } from "vitest";
import { allowedGoals, compileEditPrompt, defaultEditOptions, editSummary } from "../../supabase/functions/photo-edit/promptMatrix";

describe("guided edit prompt", () => {
  it("adds identity, age and skin constraints when enabled", () => {
    const prompt = compileEditPrompt(defaultEditOptions("outfit"), "outfitter-studio", 1);
    expect(prompt).toContain("facial geometry");
    expect(prompt).toContain("Never age a child into an adult");
    expect(prompt).toContain("No skin whitening, darkening");
  });
  it("uses the selected blender anchor and limits background edits", () => {
    const prompt = compileEditPrompt({ ...defaultEditOptions("background"), anchorIndex: 1 }, "smart-blender", 3);
    expect(prompt).toContain("Identity source: image 2");
    expect(prompt).toContain("Change ONLY the anchor background");
  });
  it("only allows edit types belonging to each tool", () => {
    expect(allowedGoals("smart-blender")).toEqual(["composite", "background", "lighting"]);
    expect(allowedGoals("outfitter-studio")).toEqual(["outfit"]);
  });
  it("summarizes the action in Arabic", () => {
    expect(editSummary(defaultEditOptions("lighting"), true)).toContain("تحسين الإضاءة والجودة فقط");
  });
});
