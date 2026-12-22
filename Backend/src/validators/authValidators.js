import { z } from "zod";
import { BATTING_POSITIONS } from "../constants/battingPositions.js";
import { isValidPhone, normalizePhone } from "../utils/phone.js";
import { isValidEmailSyntax, normalizeEmail } from "../utils/emailPolicy.js";
import { locationLabels, locationRefs } from "./locationSchemas.js";
import { BATTING_STYLES, BOWLING_STYLES, PLAYING_ROLES } from "./playerValidators.js";

// Auth request validation.
//
// Beyond user-facing errors, these schemas are the NoSQL-injection guard for
// the auth surface: every field is typed, so `{"email": {"$ne": ""}}` is a
// 400 instead of a query operator, and unknown keys are stripped before the
// body reaches a Mongo filter.

// Strict local syntax only. Disposable-domain and MX policy are async (DNS)
// and are enforced in the controller via checkEmailPolicy(), so DNS outages
// cannot make a validator reject a signup. Typed string + refine also keeps
// NoSQL operator objects out of the query layer.
const email = z
  .string()
  .trim()
  .min(3)
  .max(254)
  .refine(isValidEmailSyntax, "Please use a valid email format")
  .transform(normalizeEmail);

// Phone as typed by a human; validity is judged after normalization, so
// "0300 1234567", "+92-300-1234567" and "00923001234567" are all acceptable.
const phone = z
  .string()
  .trim()
  .min(7)
  .max(30)
  .refine((v) => isValidPhone(v), "Please use a valid phone number");

// Login accepts an email address or a phone number in any of three keys, so
// older clients that still post `{email}` keep working.
const identifier = z.string().trim().min(3).max(254);

const password = z.string().min(8, "Password must be at least 8 characters").max(200);

const name = z.string().trim().min(1, "Name is required").max(120);

const accountType = z.enum(["player", "handler", "organization_admin", "viewer"]).default("viewer");

const organizationCategory = z
  .enum([
    "School", "College", "University", "Organization", "Business",
    "Industry", "Club", "Academy", "League", "Other", "",
  ])
  .default("");

const shortText = z.string().trim().max(300).default("");

export const registerSchema = z
  .object({
    name,
    // `""` means "I did not fill this in" from every existing client (the old
    // register form always posted an empty phone), so it is treated as absent
    // instead of failing min-length validation.
    email: z.preprocess((v) => (v === "" || v === null ? undefined : v), email.optional()),
    phone: z.preprocess((v) => (v === "" || v === null ? undefined : v), phone.optional()),
    password,
    accountType,
    organizationCategory,
    organizationName: shortText,
    joinIntent: shortText,
    // Player registration carries an optional profile blob; it is typed loosely
    // on purpose (the Player model validates it) but still stripped of
    // unexpected keys at the top level.
    playerProfile: z
      .object({
        // Bound to the same enums the self-service player form and Player.js
        // use, so a registration cannot store a role or style the rest of the
        // app does not recognise. Optional (old clients may omit them); an
        // unknown value is a 400 instead of a Mongoose validation error.
        playingRole: z.enum(PLAYING_ROLES).optional(),
        // Optional, but if a client sends it, it must be a known value. An
        // empty string means "not set" and is dropped by the controller.
        battingPosition: z.enum(["", ...BATTING_POSITIONS]).optional(),
        battingStyle: z.enum(BATTING_STYLES).optional(),
        bowlingStyle: z.enum(BOWLING_STYLES).optional(),
        category: z.string().max(60).optional(),
        subCategory: z.string().max(60).optional(),
        ageGroup: z.string().max(30).optional(),
        organizationName: z.string().max(200).optional(),
        location: z
          .object({
            town: z.string().max(120).optional(),
            district: z.string().max(120).optional(),
            city: z.string().max(120).optional(),
            province: z.string().max(120).optional(),
            // The registration form nests the tree selection here. Reuse the
            // same schemas as the other player write paths so validation does
            // not strip the ids/labels before the controller can store them.
            locationRefs,
            locationLabels,
          })
          .optional(),
      })
      .loose()
      .optional(),
  })
  .superRefine((data, ctx) => {
    // Phone is a full alternative to email: signup needs at least one of the
    // two, never neither.
    if (!data.email && !data.phone) {
      ctx.addIssue({
        code: "custom",
        message: "Enter an email address or a phone number",
        path: ["email"],
      });
    }
  });

export const loginSchema = z
  .object({
    identifier: identifier.optional(),
    email: identifier.optional(),
    phone: identifier.optional(),
    password: z.string().min(1, "Password is required").max(200),
  })
  .superRefine((data, ctx) => {
    if (!data.identifier && !data.email && !data.phone) {
      ctx.addIssue({
        code: "custom",
        message: "Email or phone number is required",
        path: ["identifier"],
      });
    }
  });

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z.object({ password });

// A Google-only account has no current password to prove, so the field is
// optional here and the controller decides whether it is required.
export const changePasswordSchema = z
  .object({
    currentPassword: z.string().max(200).optional().default(""),
    newPassword: password,
  })
  .strict();

export const googleAuthSchema = z.object({
  credential: z.string().min(10, "Google credential is required").max(4096),
});

// 6-digit code + the address it was sent to. No token links any more: the
// raw code is only ever delivered by mail and stored as a SHA-256 hash.
export const verifyEmailSchema = z.object({
  email,
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "The verification code is 6 digits"),
});

export const resendVerificationSchema = z.object({
  email,
});

// Self-service "wrong email?" action: replaces the address, clears every
// verification secret and restarts the code flow from scratch.
export const changeVerificationEmailSchema = z.object({
  email,
});

export const verifyPhoneSchema = z.object({
  phone: z.string().trim().min(7).max(30),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "The verification code is 6 digits"),
});

export const resendPhoneOtpSchema = z.object({
  phone: z.string().trim().min(7).max(30),
});

export default {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema,
  googleAuthSchema,
  verifyEmailSchema,
  resendVerificationSchema,
  changeVerificationEmailSchema,
  verifyPhoneSchema,
  resendPhoneOtpSchema,
};
