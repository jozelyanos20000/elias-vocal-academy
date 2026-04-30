-- Create pending_purchases table
CREATE TABLE public.pending_purchases (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  email TEXT NOT NULL,
  tier public.user_tier NOT NULL DEFAULT 'regular',
  amount INTEGER NOT NULL,
  transaction_id TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'failed')),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  completed_at TIMESTAMP WITH TIME ZONE
);

-- Enable RLS
ALTER TABLE public.pending_purchases ENABLE ROW LEVEL SECURITY;

-- Only backend (service role) can manage this table - no public access
-- Users don't need to read this directly

-- Create index for email lookups (used during signup)
CREATE INDEX idx_pending_purchases_email ON public.pending_purchases (email);
CREATE INDEX idx_pending_purchases_status ON public.pending_purchases (status);

-- Update handle_new_user trigger to check for pending purchases
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  pending_purchase RECORD;
BEGIN
  -- Check for pending purchase with matching email
  SELECT * INTO pending_purchase
  FROM public.pending_purchases
  WHERE email = NEW.email
    AND status = 'pending'
  ORDER BY created_at DESC
  LIMIT 1;

  -- Insert profile with purchase info if found
  IF pending_purchase.id IS NOT NULL THEN
    INSERT INTO public.profiles (id, email, full_name, has_purchased, purchase_date, tier)
    VALUES (
      NEW.id,
      NEW.email,
      NEW.raw_user_meta_data ->> 'full_name',
      true,
      now(),
      pending_purchase.tier
    );
    
    -- Mark pending purchase as completed
    UPDATE public.pending_purchases
    SET status = 'completed', completed_at = now()
    WHERE id = pending_purchase.id;
  ELSE
    -- No pending purchase, create profile without purchase
    INSERT INTO public.profiles (id, email, full_name)
    VALUES (
      NEW.id,
      NEW.email,
      NEW.raw_user_meta_data ->> 'full_name'
    );
  END IF;
  
  RETURN NEW;
END;
$function$;