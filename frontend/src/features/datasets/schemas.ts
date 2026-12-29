import { z } from "zod";

export const caseFormSchema = z.object({
  question: z
    .string()
    .trim()
    .min(1, "Enter a question.")
    .max(20000, "Use at most 20000 characters."),
  ai_response: z
    .string()
    .trim()
    .min(1, "Enter a response.")
    .max(50000, "Use at most 50000 characters."),
  system_prompt: z.string().max(20000, "Use at most 20000 characters."),
  expected_output: z.string().max(20000, "Use at most 20000 characters."),
});

export type CaseFormValues = z.infer<typeof caseFormSchema>;

export const importMappingSchema = z.object({
  questionColumn: z.string().min(1, "Choose the question column."),
  responseColumn: z.string().min(1, "Choose the response column."),
  systemPromptColumn: z.string(),
  expectedOutputColumn: z.string(),
  externalIdColumn: z.string(),
});

export type ImportMappingValues = z.infer<typeof importMappingSchema>;
