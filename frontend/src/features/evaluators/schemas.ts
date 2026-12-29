import { z } from "zod";

const scorePattern = /^\d+(\.\d{1,2})?$/;

export const rubricLevelSchema = z.object({
  label: z
    .string()
    .trim()
    .min(1, "Enter a label.")
    .max(40, "Use at most 40 characters."),
  score: z
    .string()
    .trim()
    .min(1, "Enter a score.")
    .refine((value) => scorePattern.test(value), "Use a number with two decimals.")
    .refine((value) => {
      const numeric = Number(value);
      return numeric >= 0 && numeric <= 1;
    }, "Use a score from 0 to 1."),
  description: z
    .string()
    .trim()
    .min(1, "Enter a description.")
    .max(1000, "Use at most 1000 characters."),
});

export const evaluatorFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Enter an evaluator name.")
      .max(80, "Use at most 80 characters."),
    rubric: z.object({
      levels: z
        .array(rubricLevelSchema)
        .min(2, "Add at least two levels.")
        .max(7, "Use at most seven levels."),
    }),
    prompt_template: z.string().max(20000, "Use at most 20000 characters."),
    is_default: z.boolean(),
  })
  .superRefine((values, context) => {
    const labels = new Map<string, number>();
    const scores = new Map<string, number>();
    values.rubric.levels.forEach((level, index) => {
      const label = level.label.trim().toLowerCase();
      if (label) {
        if (labels.has(label)) {
          context.addIssue({
            code: "custom",
            message: "Each label must be unique.",
            path: ["rubric", "levels", index, "label"],
          });
        }
        labels.set(label, index);
      }
      if (level.score.trim()) {
        const score = Number(level.score);
        if (!Number.isNaN(score)) {
          const key = score.toFixed(2);
          if (scores.has(key)) {
            context.addIssue({
              code: "custom",
              message: "Each score must be unique.",
              path: ["rubric", "levels", index, "score"],
            });
          }
          scores.set(key, index);
        }
      }
    });
  });

export type EvaluatorFormValues = z.infer<typeof evaluatorFormSchema>;

export function emptyLevel(): { label: string; score: string; description: string } {
  return { label: "", score: "", description: "" };
}
