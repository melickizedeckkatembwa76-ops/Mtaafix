import { z } from 'zod';

export const registerSchema = z.object({
  fullName: z.string().min(2, 'Full name must have at least 2 characters').trim(),
  username: z.string().min(3, 'Username must have at least 3 characters').regex(/^[a-zA-Z0-9_]+$/, 'Username can only contain alphanumeric characters and underscores').trim().toLowerCase(),
  email: z.string().email('Invalid email address format').trim().toLowerCase(),
  phoneNumber: z.string().optional().nullable(),
  password: z.string().min(6, 'Password must be at least 6 characters long')
});

export const loginSchema = z.object({
  identifier: z.string().min(1, 'Email or username is required').trim(),
  password: z.string().min(1, 'Password is required')
});

export const adminLoginSchema = z.object({
  email: z.string().email('Invalid email address format').trim().toLowerCase(),
  password: z.string().min(1, 'Password is required')
});
