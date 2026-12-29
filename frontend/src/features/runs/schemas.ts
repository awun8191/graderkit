import { z } from "zod";

export const runFormSchema = z
  .object({
    evaluator_id: z.string().min(1, "Choose an evaluator."),
    judge_key_id: z.string().min(1, "Choose a judge key."),
    judge_model: z.string().trim().min(1, "Choose a judge model."),
    case_mode: z.enum(["all", "first"]),
    case_count: z.string(),
    temperature: z
      .string()
      .trim()
      .refine(
        (value) =>
          value !== "" &&
          !Number.isNaN(Number(value)) &&
          Number(value) >= 0 &&
          Number(value) <= 2,
        "Use a value from 0 to 2.",
      ),
  })
  .superRefine((values, context) => {
    if (values.case_mode === "first") {
      const count = Number(values.case_count);
      if (!Number.isInteger(count) || count < 1 || count > 100) {
        context.addIssue({
          code: "custom",
          path: ["case_count"],
          message: "Use a count from 1 to 100.",
        });
      }
    }
  });

export type RunFormValues = z.infer<typeof runFormSchema>;
