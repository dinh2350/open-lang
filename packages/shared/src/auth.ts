import { z } from 'zod';
import { characterIdSchema } from './characters.ts';
import { learningPathIdSchema, selfLevelSchema } from './learning-paths.ts';

export const MINIMUM_PASSWORD_LENGTH = 12;

/** Emails are compared lowercase, so an email is unique whatever its case. */
const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: 'Hãy nhập đúng địa chỉ email.' }));

/** What a User may do. Every new User is a Member. */
export const roleSchema = z.enum(['member', 'admin']);

export type Role = z.infer<typeof roleSchema>;

/** A User, as the backend returns it. */
export const userSchema = z.object({
  id: z.string().min(1),
  email: z.string().min(1),
  role: roleSchema,
  /** Who teaches them. */
  character: characterIdSchema,
  /** The path they follow; null until they choose. */
  learningPath: learningPathIdSchema.nullable(),
  /** How well they say they speak; null until they say. */
  selfLevel: selfLevelSchema.nullable(),
});

export type User = z.infer<typeof userSchema>;

/** Body of a request by which a User changes what they chose; any of it. */
export const changeSettingsRequestSchema = z
  .object({
    character: characterIdSchema,
    learningPath: learningPathIdSchema,
    selfLevel: selfLevelSchema,
  })
  .partial()
  .refine((settings) => Object.keys(settings).length > 0, {
    error: 'Send at least one setting.',
  });

export type ChangeSettingsRequest = z.infer<typeof changeSettingsRequestSchema>;

/** Body of a register request: at least 12 characters, no composition rules. */
export const registerRequestSchema = z.object({
  email: emailSchema,
  password: z.string().min(MINIMUM_PASSWORD_LENGTH, {
    error: `Mật khẩu cần ít nhất ${String(MINIMUM_PASSWORD_LENGTH)} ký tự.`,
  }),
  /** The code a person was invited with, for a backend that asks for one. */
  inviteCode: z.string().trim().optional(),
});

export type RegisterRequest = z.input<typeof registerRequestSchema>;

/** Body of a sign-in request. */
export const signInRequestSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, { error: 'Hãy nhập mật khẩu.' }),
});

export type SignInRequest = z.input<typeof signInRequestSchema>;

/** Body of a successful register or sign-in response. */
export const authResponseSchema = z.object({
  /** Proves which User is calling the backend; send it as a Bearer token. */
  authToken: z.string().min(1),
  user: userSchema,
});

export type AuthResponse = z.infer<typeof authResponseSchema>;

/** Body of a 4xx response: NestJS's standard error shape. */
export const errorResponseSchema = z.object({
  message: z.union([z.string(), z.array(z.string())]),
});

/**
 * The `errorCode` of the `403` a Locked User gets, on sign-in and on every
 * request that needs a signed-in User. Other `403`s, such as a Member calling
 * the Admin API, don't have it.
 */
export const ACCOUNT_LOCKED = 'ACCOUNT_LOCKED';

/** Body of the `403` a Locked User gets. */
export const accountLockedResponseSchema = z.object({
  errorCode: z.literal(ACCOUNT_LOCKED),
  message: z.string(),
});
