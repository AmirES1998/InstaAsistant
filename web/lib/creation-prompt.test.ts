import test from "node:test";
import assert from "node:assert/strict";
import { creationPrompt } from "./creation-prompt.ts";

test("puts the topic and the five analysis fields in the prompt", () => {
  const text = creationPrompt(
    {
      hook: "قلاب نمونه",
      videoFormat: "قالب نمونه",
      whyItSpread: "دلیل نمونه",
      replicablePattern: "الگوی نمونه",
      cta: "دعوت نمونه",
    },
    "کفش چرم",
  );
  for (const part of ["کفش چرم", "قلاب نمونه", "قالب نمونه", "دلیل نمونه", "الگوی نمونه", "دعوت نمونه"]) {
    assert.ok(text.includes(part), part);
  }
});
