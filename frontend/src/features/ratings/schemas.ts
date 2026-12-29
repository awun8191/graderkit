import { z } from "zod";

export const ratingFormSchema = z
  .object({
    score: z
      .string()
      .trim()
      .refine(
        (value) =>
          value === "" ||
          (!Number.isNaN(Number(value)) && Number(value) >= 0 && Number(value) <= 1),
        "Use a score from 0 to 1.",
      ),
    label: z.string(),
    note: z.string().max(2000, "Use at most 2000 characters."),
  })
  .refine(
    (values) =>
      values.score.trim() !== "" ||
      values.label.trim() !== "" ||
      values.note.trim() !== "",
    { message: "Add a score, a label or a note.", path: ["score"] },
  );

export type RatingFormValues = z.infer<typeof ratingFormSchema>;
