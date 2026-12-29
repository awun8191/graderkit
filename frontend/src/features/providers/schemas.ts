import { z } from "zod";

export const apiKeyFormSchema = z.object({
  provider: z.enum(["openrouter", "xiaomi", "google", "anthropic", "openai"]),
  label: z
    .string()
    .trim()
    .min(1, "Enter a label.")
    .max(60, "Use at most 60 characters."),
  api_key: z
    .string()
    .min(8, "Enter the full key. It has at least 8 characters.")
    .max(500, "Use at most 500 characters."),
});

export type ApiKeyFormValues = z.infer<typeof apiKeyFormSchema>;
