import { z } from "zod";

const supabasePublicEnvSchema = z.object({
  url: z
    .url("NEXT_PUBLIC_SUPABASE_URL must be a valid URL.")
    .refine(
      (value) => {
        const parsed = new URL(value);
        return (
          parsed.protocol === "https:" ||
          (parsed.protocol === "http:" &&
            (parsed.hostname === "localhost" ||
              parsed.hostname === "127.0.0.1"))
        );
      },
      {
        message:
          "NEXT_PUBLIC_SUPABASE_URL must use https (or http only for localhost).",
      }
    ),
  publishableKey: z
    .string()
    .trim()
    .min(1, "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is required."),
});

export type SupabasePublicEnv = z.infer<typeof supabasePublicEnvSchema>;

export function getSupabasePublicEnv(): SupabasePublicEnv {
  const parsed = supabasePublicEnvSchema.safeParse({
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    publishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => issue.message)
      .join(" ");
    throw new Error(`Invalid Supabase environment configuration. ${details}`);
  }

  return parsed.data;
}
