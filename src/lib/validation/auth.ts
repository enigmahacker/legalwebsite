import { z } from "zod";

const passwordSchema = z
  .string()
  .min(12, "Use at least 12 characters.")
  .max(128, "Password must be 128 characters or fewer.")
  .regex(/[a-z]/, "Use at least one lowercase letter.")
  .regex(/[A-Z]/, "Use at least one uppercase letter.")
  .regex(/[0-9]/, "Use at least one number.");

export const signInSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password.")
});

export const signUpSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name.").max(120, "Name is too long."),
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  password: passwordSchema,
  csrfToken: z.string().min(20, "Security token is missing.")
});

export type SignUpInput = z.infer<typeof signUpSchema>;
