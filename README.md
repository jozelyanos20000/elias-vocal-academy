# Elias Vocal Academy

A full-stack online singing course platform serving Arabic-speaking students worldwide. Students purchase a course, sign in, and stream a structured curriculum of theory and practice videos with personal progress tracking.

**Live:** [eliasvocalacademy.com](https://eliasvocalacademy.com)

---

## Overview

The platform handles the full commerce + delivery loop in-house: account creation, payment authorization through an Israeli PSP, DRM-protected video streaming with per-user watermarking, multi-device session management, and progress tracking — all built on a Supabase + React stack and deployed as a single-page app with serverless edge functions.

The UI is right-to-left (Arabic) and optimized for mobile-first consumption.

## Tech stack

**Frontend**
- React 18 + TypeScript, built with Vite
- Tailwind CSS + shadcn/ui (Radix primitives)
- TanStack Query for server state, React Hook Form + Zod for forms
- React Router v6

**Backend**
- Supabase (Postgres, Auth, Row-Level Security, Storage)
- Deno-based Supabase Edge Functions for all server-side business logic
- Zod schemas shared across functions for input validation

**Third-party integrations**
- **VdoCipher** — DRM video delivery (Widevine / FairPlay) with dynamic watermarking
- **HYP / Yaad Pay** — Israeli payment processor (credit cards, installments, ILS)
- **FingerprintJS** — device identification for session management

## Architecture highlights

### DRM-protected video delivery
Videos are never served directly. Each playback request is authenticated through a `get-video-otp` edge function that:
1. Verifies the user's JWT and looks up their `has_purchased` flag
2. Resolves the internal `lesson_video_id` to a VdoCipher asset id (the mapping never reaches the client)
3. Mints a short-lived (10-minute) OTP from the VdoCipher API
4. Embeds a dynamic watermark — the user's name, email, and IP — burnt into the video stream every few seconds

The result: the client only ever sees an opaque OTP, watermarks make screen-recording personally attributable, and revoking course access immediately revokes future playback.

### Payment integration with idempotent state machine
HYP requires a server-signed handoff to its hosted payment page. The `create-payment-session` function is designed around the reality that buyers retry, abandon, and double-submit. It:
- Reuses orphan auth users from previous failed attempts (rather than 409-ing the buyer out)
- Inserts a `pending_purchases` row with a `transaction_id` + `verification_token` before redirecting
- Has explicit rollback paths for every failure branch (orphan auth user, orphan pending purchase, HYP timeout, HYP signing rejection)
- Uses staged structured logging (`[stage=parse_request]`, `[stage=user_create]`, …) so production incidents can be diagnosed from logs alone
- Hard-times-out the HYP `APISign` call at 10 seconds to avoid silent function deaths

The companion `verify-payment` function closes the loop on the redirect back from HYP, flipping `has_purchased` and `tier` only after re-validating the signed response.

### Authentication & access control
- Email/password auth via Supabase
- Postgres-backed role system (`admin` / `moderator` / `user`) checked via a SECURITY DEFINER `has_role()` RPC — roles live in a separate `user_roles` table, not on the user object, to prevent privilege escalation through profile updates
- Row-Level Security policies enforce per-user data isolation at the database layer
- A protected admin route surfaces user submissions with role-gated rendering

### Multi-device tracking
Devices are fingerprinted client-side and registered server-side on each playback. The schema and APIs (`register-device`, `remove-device`, `get-devices`) support hard device limits; current production policy is to track for analytics + watermarking without blocking, configurable from one place.

### Edge function design
Every function follows the same shape: CORS preflight → Zod-validated body → manual JWT verification → service-role DB client. The dual-client pattern (anon-key client purely to verify the caller's JWT, service-role client for all DB work) is deliberate — it keeps RLS as a defense-in-depth layer without forcing every backend operation through it.

### Observability
Edge functions emit `[stage=...] [Nms]` log lines at every meaningful boundary, with separate cleanup logs prefixed `[cleanup]`. Production failures can be triaged end-to-end from Supabase logs without reproducing locally.

## Project structure

```
src/
  pages/              Route components (Index, Lessons, Login, admin/, …)
  components/         App-level components (VideoPlayer, Header, ProtectedRoute)
  components/ui/      shadcn/ui primitives
  contexts/           AuthContext — session, profile, roles, devices
  hooks/              useLessons, useVideoSubmissions, useDeviceFingerprint
  integrations/       Generated Supabase client + types

supabase/
  functions/          Edge functions (create-payment-session, verify-payment,
                      get-video-otp, register-device, …)
  functions/_shared/  Shared Zod schemas
  migrations/         Versioned SQL migrations
```

## Local development

Prerequisites: Node.js 18+ (or Bun), a Supabase project, VdoCipher and HYP credentials.

```bash
npm install
npm run dev          # http://localhost:8080
npm run build
npm run lint
```

Required client env vars (in `.env`):

```
VITE_SUPABASE_URL=...
VITE_SUPABASE_PUBLISHABLE_KEY=...
```

Edge function secrets (set in the Supabase dashboard):

```
VDOCIPHER_API_SECRET=...
HYP_MASOF=...
HYP_KEY=...
HYP_PASSP=...
```

## License

Proprietary. Source is published for portfolio review only.
