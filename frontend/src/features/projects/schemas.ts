import { z } from "zod";

export const projectCreateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter a project name.")
    .max(80, "Use at most 80 characters."),
  description: z.string().trim().max(500, "Use at most 500 characters."),
});

export const projectEditSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter a project name.")
    .max(80, "Use at most 80 characters."),
  description: z.string().trim().max(500, "Use at most 500 characters."),
  system_prompt: z.string().max(20000, "Use at most 20000 characters."),
  judge_key_id: z.string(),
  judge_model: z.string().trim().max(200, "Use at most 200 characters."),
  default_evaluator_id: z.string(),
});

export type ProjectCreateValues = z.infer<typeof projectCreateSchema>;
export type ProjectEditValues = z.infer<typeof projectEditSchema>;
