-- Fix profiles table: Prevent users from modifying sensitive fields
-- This trigger ensures only admins can change has_purchased, tier, and purchase_date

CREATE OR REPLACE FUNCTION public.protect_profile_sensitive_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- If the user is not an admin, prevent changes to sensitive fields
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    -- Reset sensitive fields to their original values
    NEW.has_purchased := OLD.has_purchased;
    NEW.tier := OLD.tier;
    NEW.purchase_date := OLD.purchase_date;
    -- Also prevent changing id and email
    NEW.id := OLD.id;
    NEW.email := OLD.email;
  END IF;
  
  -- Always update the updated_at timestamp
  NEW.updated_at := NOW();
  
  RETURN NEW;
END;
$$;

-- Create the trigger
DROP TRIGGER IF EXISTS protect_profile_sensitive_fields_trigger ON public.profiles;

CREATE TRIGGER protect_profile_sensitive_fields_trigger
BEFORE UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.protect_profile_sensitive_fields();