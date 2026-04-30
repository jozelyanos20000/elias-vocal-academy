-- Fix 1: Add explicit policy to deny anonymous access to profiles table
CREATE POLICY "Deny anonymous access to profiles"
ON public.profiles
FOR SELECT
TO anon
USING (false);

-- Fix 2: Replace the ALL policy with explicit policies for pending_purchases
-- First drop the existing policy
DROP POLICY IF EXISTS "No direct client access to pending_purchases" ON public.pending_purchases;

-- Create explicit deny policies for each operation
CREATE POLICY "Deny select on pending_purchases"
ON public.pending_purchases
FOR SELECT
USING (false);

CREATE POLICY "Deny insert on pending_purchases"
ON public.pending_purchases
FOR INSERT
WITH CHECK (false);

CREATE POLICY "Deny update on pending_purchases"
ON public.pending_purchases
FOR UPDATE
USING (false);

CREATE POLICY "Deny delete on pending_purchases"
ON public.pending_purchases
FOR DELETE
USING (false);