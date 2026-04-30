-- Add verification_token and user_id columns to pending_purchases
ALTER TABLE pending_purchases 
ADD COLUMN IF NOT EXISTS verification_token UUID DEFAULT gen_random_uuid();

ALTER TABLE pending_purchases 
ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id);

-- Add index for fast token lookups
CREATE INDEX IF NOT EXISTS idx_pending_purchases_verification_token 
ON pending_purchases(verification_token);

-- Add index for user_id lookups
CREATE INDEX IF NOT EXISTS idx_pending_purchases_user_id 
ON pending_purchases(user_id);