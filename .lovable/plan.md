
Straightforward simplification of `src/pages/PaymentSuccess.tsx` per exact diffs. The current file already has `}, []);` on the dependency array (from earlier edit), so step 5 is a no-op. All other changes apply cleanly.

## Changes to `src/pages/PaymentSuccess.tsx`

1. Delete `token` and `orderId` variable declarations (and their comments) above the `useEffect`.
2. Inside `verifyPayment`, remove the `if (!token && !orderId)` missing-identifier guard block.
3. Simplify start log to `{ allParams }` only.
4. Simplify `verify-payment` invoke body to `{ hypParams: allParams }`.
5. Dependency array already `[]` — no change needed.

## Out of scope

No other files. No backend changes. No deploy needed (frontend only).
