import { z } from "zod";

import { MAX_EMAIL, MAX_PASSWORD, MIN_PASSWORD } from "@/config/limits";

/** An email, trimmed and lowercased, at most 254 characters and well formed. */
export const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Email is required.")
  .max(MAX_EMAIL, `Use ${MAX_EMAIL} characters or fewer.`)
  .email("Enter a valid email address.");

/** A new password: 6 to 128 characters. Sign-in passwords get no maximum. */
export const newPasswordField = z
  .string()
  .min(MIN_PASSWORD, `Use at least ${MIN_PASSWORD} characters.`)
  .max(MAX_PASSWORD, `Use ${MAX_PASSWORD} characters or fewer.`);
