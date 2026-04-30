-- Fix profiles table policies
-- Issue: All policies are RESTRICTIVE, but RLS requires at least one PERMISSIVE policy to grant access

-- Drop existing SELECT policies
DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Deny anonymous access to profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;

-- Create PERMISSIVE policies for proper access control
CREATE POLICY "Users can view own profile"
ON public.profiles
FOR SELECT
TO authenticated
USING (auth.uid() = id);

CREATE POLICY "Admins can view all profiles"
ON public.profiles
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Users can update own profile"
ON public.profiles
FOR UPDATE
TO authenticated
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

-- Fix pending_purchases table policies
-- Issue: Deny policies with `false` don't properly block access. Use proper PERMISSIVE policies that grant no access.

-- Drop existing policies
DROP POLICY IF EXISTS "Deny delete on pending_purchases" ON public.pending_purchases;
DROP POLICY IF EXISTS "Deny insert on pending_purchases" ON public.pending_purchases;
DROP POLICY IF EXISTS "Deny select on pending_purchases" ON public.pending_purchases;
DROP POLICY IF EXISTS "Deny update on pending_purchases" ON public.pending_purchases;

-- Ensure RLS is enabled (it already is, but be explicit)
ALTER TABLE public.pending_purchases ENABLE ROW LEVEL SECURITY;

-- With RLS enabled and NO permissive policies, the table is only accessible via service role
-- No policies needed - the absence of permissive policies blocks all client access by default