
-- 1. Add SELECT policies to pending_purchases
CREATE POLICY "Admins can view all pending purchases"
ON public.pending_purchases
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Users can view own pending purchases"
ON public.pending_purchases
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- 2. Fix profiles privilege escalation: replace open UPDATE policy with restricted one
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;

CREATE POLICY "Users can update own profile safe"
ON public.profiles
FOR UPDATE
TO authenticated
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);
