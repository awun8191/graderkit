import { z } from "zod";

export const passphraseSchema = z.object({
  passphrase: z
    .string()
    .min(10, "Use at least 10 characters.")
    .max(200, "Use at most 200 characters."),
});

export const setupVaultSchema = z
  .object({
    passphrase: z
      .string()
      .min(10, "Use at least 10 characters.")
      .max(200, "Use at most 200 characters."),
    confirm: z.string().min(1, "Repeat the passphrase."),
  })
  .refine((values) => values.passphrase === values.confirm, {
    message: "The two passphrases do not match.",
    path: ["confirm"],
  });

export type SetupVaultValues = z.infer<typeof setupVaultSchema>;
export type PassphraseValues = z.infer<typeof passphraseSchema>;

export function passphraseStrength(value: string): { level: 0 | 1 | 2 | 3; label: string } {
  if (value.length < 10) {
    return { level: 0, label: "Too short" };
  }
  let level = 1;
  if (value.length >= 14) {
    level += 1;
  }
  const hasMix =
    /[a-z]/.test(value) && /[A-Z0-9]/.test(value) && /[^a-zA-Z0-9]/.test(value);
  if (value.length >= 18 || (value.length >= 14 && hasMix)) {
    level = 3;
  }
  if (level === 1) {
    return { level: 1, label: "Weak" };
  }
  if (level === 2) {
    return { level: 2, label: "Fair" };
  }
  return { level: 3, label: "Strong" };
}
