CREATE OR REPLACE FUNCTION public.protect_profile_sensitive_fields()
  RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
AS $function$
BEGIN
  -- Allow service-role calls (auth.uid() is NULL) and admin users
  IF auth.uid() IS NOT NULL AND NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    NEW.has_purchased := OLD.has_purchased;
    NEW.tier := OLD.tier;
    NEW.purchase_date := OLD.purchase_date;
    NEW.id := OLD.id;
    NEW.email := OLD.email;
  END IF;
  
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$function$;