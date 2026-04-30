import { z } from 'https://deno.land/x/zod@v3.22.4/mod.ts';

// Common validation schemas
export const FingerprintSchema = z.string().min(10).max(256).regex(/^[a-zA-Z0-9_-]+$/, 'Invalid fingerprint format');
export const DeviceNameSchema = z.string().min(1).max(100);
export const UuidSchema = z.string().uuid('Invalid UUID format');
export const ProgressSchema = z.number().int().min(0).max(86400); // Max 24 hours in seconds
export const EmailSchema = z.string().email().max(255);
export const NameSchema = z.string().max(100);
export const TierSchema = z.enum(['regular', 'premium']);
export const TransactionIdSchema = z.string().min(1).max(100);
export const PasswordSchema = z.string().min(6).max(128);

// Validation helper function
export function validateInput<T>(schema: z.ZodSchema<T>, data: unknown, corsHeaders: Record<string, string>): 
  { success: true; data: T } | { success: false; response: Response } {
  try {
    const validated = schema.parse(data);
    return { success: true, data: validated };
  } catch (error) {
    const zodError = error as z.ZodError;
    const message = zodError.errors?.[0]?.message || 'Invalid input format';
    return {
      success: false,
      response: new Response(
        JSON.stringify({ error: message }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    };
  }
}
