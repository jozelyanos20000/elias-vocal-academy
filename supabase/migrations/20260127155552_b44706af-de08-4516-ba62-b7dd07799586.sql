-- Fix: Add 'initiated' to allowed status values for pending_purchases
-- This allows create-payment-session to pre-persist the tier before HYP redirect

ALTER TABLE pending_purchases DROP CONSTRAINT IF EXISTS pending_purchases_status_check;
ALTER TABLE pending_purchases ADD CONSTRAINT pending_purchases_status_check 
  CHECK (status = ANY (ARRAY['initiated', 'pending', 'completed', 'failed']));