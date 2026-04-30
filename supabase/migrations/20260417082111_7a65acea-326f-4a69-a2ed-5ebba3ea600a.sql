UPDATE public.pending_purchases
SET status = 'completed',
    completed_at = now()
WHERE transaction_id = '8053892af44a4341ab58'
  AND email = 'jozephg14@gmail.com'
  AND amount = 600;

UPDATE public.profiles
SET has_purchased = true,
    purchase_date = now(),
    tier = 'regular'
WHERE id = '45cec591-0548-4f87-946e-b9fdaf0f24f6'
  AND email = 'jozephg14@gmail.com';