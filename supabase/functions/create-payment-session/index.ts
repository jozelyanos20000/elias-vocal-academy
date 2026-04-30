import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const HYP_TIMEOUT_MS = 10000;

// Input validation schemas
const EmailSchema = z.string().email().max(255);
const PasswordSchema = z.string().min(6).max(128);
const NameSchema = z.string().max(100).optional();
const PhoneSchema = z.string().max(20).optional();
const TierSchema = z.enum(["regular", "premium"]);

const CreatePaymentSchema = z.object({
  email: EmailSchema,
  password: PasswordSchema,
  tier: TierSchema,
  firstName: NameSchema,
  lastName: NameSchema,
  phone: PhoneSchema,
});

// Helper to build structured error responses with stage info
function errorResponse(
  stage: string,
  error: string,
  status: number,
  startTime: number,
  extra: Record<string, unknown> = {},
) {
  const processingMs = Date.now() - startTime;
  console.error(`[stage=${stage}] [${processingMs}ms] ERROR: ${error}`);
  return new Response(
    JSON.stringify({
      ok: false,
      error,
      stage,
      diagnostics: { processing_time_ms: processingMs },
      ...extra,
    }),
    { status, headers: { ...corsHeaders, "Content-Type": "application/json" } },
  );
}

// Look up an existing auth user by email by paginating (used only on email_exists fallback)
async function findAuthUserIdByEmail(
  supabaseAdmin: ReturnType<typeof createClient>,
  normalizedEmail: string,
): Promise<string | null> {
  // Try first 3 pages of 1000 each (sufficient for current scale, only runs on retry)
  let totalUsersScanned = 0;
  const lookupStart = Date.now();
  console.log("[stage=user_lookup] >>> listing all auth users");
  for (let page = 1; page <= 3; page++) {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) {
      console.error(`[stage=user_lookup] page ${page} error: ${error.message}`);
      return null;
    }
    totalUsersScanned += data?.users?.length ?? 0;
    const found = data?.users?.find((u) => u.email?.toLowerCase() === normalizedEmail);
    if (found) {
      console.log(
        `[stage=user_lookup] <<< listUsers completed in ${Date.now() - lookupStart}ms, scanned ${totalUsersScanned} users, FOUND match`,
      );
      return found.id;
    }
    if (!data?.users || data.users.length < 1000) break;
  }
  console.log(
    `[stage=user_lookup] <<< listUsers completed in ${Date.now() - lookupStart}ms, scanned ${totalUsersScanned} users, no match`,
  );
  return null;
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const startTime = Date.now();
  let stage = "init";
  let createdUserIdForCleanup: string | null = null;
  let createdPendingPurchaseIdForCleanup: string | null = null;
  const supabaseAdmin = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { autoRefreshToken: false, persistSession: false } },
  );

  try {
    // ----- Stage: parse_request -----
    stage = "parse_request";
    const rawBody = await req.json();
    const parseResult = CreatePaymentSchema.safeParse(rawBody);

    if (!parseResult.success) {
      console.error(
        "[stage=parse_request] Validation failed:",
        parseResult.error.errors,
        "raw body keys:",
        Object.keys(rawBody || {}),
      );
      const errorMessage = parseResult.error.errors[0]?.message || "Invalid input";
      return errorResponse(stage, errorMessage, 400, startTime);
    }

    const { email, password, tier, firstName, lastName, phone } = parseResult.data;
    const normalizedEmail = email.toLowerCase().trim();
    console.log("Data successfully parsed, email was normalized");

    // English-only name validation
    stage = "name_validation";
    const englishNameRegex = /^[A-Za-z\s\-']*$/;
    if (firstName && !englishNameRegex.test(firstName)) {
      console.error("[stage=name_validation] Non-English name rejected:", {
        firstName,
        lastName,
        email: normalizedEmail,
      });
      return errorResponse(stage, "First name must be in English only", 400, startTime);
    }
    if (lastName && !englishNameRegex.test(lastName)) {
      console.error("[stage=name_validation] Non-English name rejected:", {
        firstName,
        lastName,
        email: normalizedEmail,
      });
      return errorResponse(stage, "Last name must be in English only", 400, startTime);
    }

    const fullName = `${firstName || ""} ${lastName || ""}`.trim();
    stage = "parse_request";
    console.log(`[stage=${stage}] parsed for ${normalizedEmail} tier=${tier}`);

    // ----- Stage: env_check -----
    stage = "env_check";
    const masof = Deno.env.get("HYP_MASOF");
    const apiKey = Deno.env.get("HYP_KEY");
    const passP = Deno.env.get("HYP_PASSP");

    if (!masof || !apiKey || !passP) {
      console.error("[stage=env_check] Missing HYP secret(s):", {
        hasMasof: !!masof,
        hasApiKey: !!apiKey,
        hasPassP: !!passP,
        email: normalizedEmail,
      });
      return errorResponse(stage, "Payment configuration error", 500, startTime);
    }

    // ----- Stage: pricing -----
    stage = "pricing";
    const DISCOUNT_ENDS_AT = "2026-04-29T23:59:59Z";
    const isEarlyBird = new Date() < new Date(DISCOUNT_ENDS_AT);
    const amount = tier === "premium" ? (isEarlyBird ? 990 : 1200) : isEarlyBird ? 600 : 750;
    console.log(`[stage=${stage}] ${isEarlyBird ? "early-bird" : "regular"} amount=${amount} ILS`);

    // ----- Stage: profile_lookup -----
    stage = "profile_lookup";
    const profileLookupStart = Date.now();
    console.log(`[stage=${stage}] >>> querying profiles by email`);
    const { data: existingProfile, error: profileLookupError } = await supabaseAdmin
      .from("profiles")
      .select("id, has_purchased")
      .eq("email", normalizedEmail)
      .maybeSingle();
    console.log(`[stage=${stage}] <<< completed in ${Date.now() - profileLookupStart}ms, found=${!!existingProfile}`);

    if (profileLookupError) {
      return errorResponse(stage, `Profile lookup failed: ${profileLookupError.message}`, 500, startTime);
    }

    let userId: string;
    let userWasJustCreated = false;

    if (existingProfile?.has_purchased) {
      // Already purchased — block duplicate
      console.error("[stage=profile_lookup] Duplicate purchase blocked - email already has has_purchased=true", {
        email: normalizedEmail,
        profileId: existingProfile.id,
      });
      return new Response(
        JSON.stringify({
          ok: false,
          error: "هذا البريد الإلكتروني مسجل بالفعل. يرجى تسجيل الدخول للوصول إلى الدورة.",
          stage: "duplicate_purchase",
          existingUser: true,
          diagnostics: { processing_time_ms: Date.now() - startTime },
        }),
        { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    } else if (existingProfile) {
      // Profile exists, unpaid — allow retry
      userId = existingProfile.id;
      console.log(`[stage=${stage}] reusing existing unpaid profile ${userId}, updating with latest data`);

      // Update profile with latest submitted data (user may have changed name/phone on retry)
      const { error: profileUpdateError } = await supabaseAdmin
        .from("profiles")
        .update({
          full_name: fullName || null,
          phone: phone || null,
        })
        .eq("id", userId);
      if (profileUpdateError) {
        console.error(`[stage=${stage}] profile update failed for ${userId}: ${profileUpdateError.message}`);
      } else {
        console.log(`[stage=${stage}] profile updated with latest data for ${userId}`);
      }

      // Update auth user password and metadata (user may have changed password on retry)
      const { error: authUpdateError } = await supabaseAdmin.auth.admin.updateUserById(userId, {
        password,
        user_metadata: { full_name: fullName || undefined },
      });
      if (authUpdateError) {
        console.error(`[stage=${stage}] auth user update failed for ${userId}: ${authUpdateError.message}`);
      } else {
        console.log(`[stage=${stage}] auth user updated with latest password and metadata for ${userId}`);
      }
    } else {
      // ----- Stage: user_create -----
      stage = "user_create";
      const userCreateStart = Date.now();
      console.log(`[stage=${stage}] >>> creating new user for ${normalizedEmail}`);

      const { data: newUserData, error: createError } = await supabaseAdmin.auth.admin.createUser({
        email: normalizedEmail,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName || undefined },
      });
      console.log(`[stage=${stage}] <<< createUser completed in ${Date.now() - userCreateStart}ms`);

      if (createError || !newUserData?.user) {
        const msg = createError?.message || "Failed to create account";
        const isAlreadyExists =
          msg.toLowerCase().includes("already") || (createError as { code?: string })?.code === "email_exists";

        if (isAlreadyExists) {
          // Auth user exists but no profile row — orphan from a previous failed attempt.
          // Look it up and reuse instead of failing.
          console.log(`[stage=${stage}] auth user exists for ${normalizedEmail}, attempting to reuse`);
          const existingId = await findAuthUserIdByEmail(supabaseAdmin, normalizedEmail);
          if (!existingId) {
            return errorResponse(stage, `Account exists but could not be located for retry`, 500, startTime);
          }
          userId = existingId;
          console.log(`[stage=${stage}] reused existing auth user ${userId}`);

          const { error: profileUpsertError } = await supabaseAdmin.from("profiles").upsert(
            {
              id: userId,
              email: normalizedEmail,
              full_name: fullName || null,
              phone: phone || null,
              has_purchased: false,
              tier: "regular",
            },
            { onConflict: "id" },
          );
          if (profileUpsertError) {
            console.error(`[stage=${stage}] profile upsert for reused user failed: ${profileUpsertError.message}`);
          }
        } else {
          return errorResponse(stage, `Failed to create account: ${msg}`, 500, startTime);
        }
      } else {
        userId = newUserData.user.id;
        userWasJustCreated = true;
        createdUserIdForCleanup = userId; // track for cleanup if downstream fails
        console.log(`[stage=${stage}] new user created: ${userId}`);

        // ----- Stage: profile_insert -----
        // The auth trigger does NOT always create a profile row (e.g. when no
        // matching pending_purchase with status='pending' exists yet). Without
        // a profile row, verify-payment's .update() silently no-ops and the
        // buyer is locked out. Insert it explicitly here.
        stage = "profile_insert";
        const profileInsertStart = Date.now();
        console.log(`[stage=${stage}] >>> inserting profiles row for ${userId}`);
        const { error: profileInsertError } = await supabaseAdmin.from("profiles").insert({
          id: userId,
          email: normalizedEmail,
          full_name: fullName || null,
          phone: phone || null,
          has_purchased: false,
          tier: "regular",
        });
        console.log(`[stage=${stage}] <<< insert completed in ${Date.now() - profileInsertStart}ms`);

        if (profileInsertError) {
          // If the trigger already created the row, a duplicate-key error is
          // benign — the row exists, which is exactly what we need.
          const code = (profileInsertError as { code?: string })?.code;
          const isDuplicate = code === "23505" || profileInsertError.message?.toLowerCase().includes("duplicate");
          if (!isDuplicate) {
            console.error(`[stage=${stage}] profile insert failed: ${profileInsertError.message}`);
            if (createdUserIdForCleanup) {
              console.log(
                `[cleanup] deleting orphan auth user ${createdUserIdForCleanup} after profile insert failure`,
              );
              await supabaseAdmin.auth.admin
                .deleteUser(createdUserIdForCleanup)
                .catch((e) => console.error(`[cleanup] delete failed: ${e?.message}`));
            }
            return errorResponse(stage, `Failed to create profile: ${profileInsertError.message}`, 500, startTime);
          }
          console.log(`[stage=${stage}] profile already existed (likely created by trigger), continuing`);
          if (phone) {
            await supabaseAdmin.from("profiles").update({ phone }).eq("id", userId);
          }
        }
      }
    }

    // ----- Stage: pending_purchase_insert -----
    stage = "pending_purchase_insert";
    const uniqueId = crypto.randomUUID().replace(/-/g, "").substring(0, 20);
    const verificationToken = crypto.randomUUID();
    const insertStart = Date.now();
    console.log(`[stage=${stage}] >>> inserting pending_purchases row tx=${uniqueId}`);

    const { data: insertedPurchase, error: insertError } = await supabaseAdmin
      .from("pending_purchases")
      .insert({
        email: normalizedEmail,
        tier,
        amount,
        transaction_id: uniqueId,
        verification_token: verificationToken,
        user_id: userId,
        status: "initiated",
      })
      .select("id")
      .single();
    console.log(`[stage=${stage}] <<< insert completed in ${Date.now() - insertStart}ms`);

    if (insertError) {
      // Cleanup orphan if we just created the user
      if (createdUserIdForCleanup) {
        console.log(`[cleanup] deleting orphan auth user ${createdUserIdForCleanup} after insert failure`);
        await supabaseAdmin.auth.admin
          .deleteUser(createdUserIdForCleanup)
          .catch((e) => console.error(`[cleanup] delete failed: ${e?.message}`));
      }
      return errorResponse(stage, `Failed to record pending purchase: ${insertError.message}`, 500, startTime);
    }

    if (insertedPurchase?.id) {
      createdPendingPurchaseIdForCleanup = insertedPurchase.id as string;
      console.log(`[stage=${stage}] pending purchase recorded with id=${insertedPurchase.id} tx=${uniqueId}`);
    } else {
      console.error(`[stage=${stage}] pending purchase inserted but no ID returned — cleanup won't be possible`);
    }

    // ----- Stage: hyp_sign -----
    stage = "hyp_sign";
    const origin = req.headers.get("origin") || "https://eliasvocalacademy.lovable.app";

    const params: Record<string, string> = {
      action: "APISign",
      What: "SIGN",
      KEY: apiKey,
      PassP: passP,
      Masof: masof,
      Order: uniqueId,
      Info: `course_${tier}_${uniqueId}`,
      Amount: amount.toString(),
      UTF8: "True",
      UTF8out: "True",
      UserId: "",
      ClientName: firstName || "",
      ClientLName: lastName || "",
      cell: phone || "",
      email: normalizedEmail,
      Tash: "4",
      Coin: "1",
      Postpone: "False",
      J5: "False",
      Sign: "True",
      sendemail: "True",
      tmp: "3",
      hesh: "1",
    };

    const queryString = Object.entries(params)
      .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
      .join("&");

    const signUrl = `https://icom.yaad.net/p/?${queryString}`;
    const signStart = Date.now();
    console.log(`[stage=${stage}] >>> calling HYP APISign (timeout=${HYP_TIMEOUT_MS}ms)`);

    // Hard timeout so the function never silently dies waiting on HYP
    const controller = new AbortController();
    const timeoutHandle = setTimeout(() => controller.abort(), HYP_TIMEOUT_MS);

    let signResult: string;
    try {
      const signResponse = await fetch(signUrl, { signal: controller.signal });
      signResult = await signResponse.text();
      clearTimeout(timeoutHandle);
      console.log(`[stage=${stage}] <<< HYP responded in ${Date.now() - signStart}ms`);
    } catch (fetchErr: unknown) {
      clearTimeout(timeoutHandle);
      const isAbort = (fetchErr as { name?: string })?.name === "AbortError";
      const errMsg = (fetchErr as Error)?.message ?? "unknown";
      const msg = isAbort ? `HYP fetch timed out after ${HYP_TIMEOUT_MS}ms` : `HYP fetch failed: ${errMsg}`;
      console.error("[stage=hyp_sign] HYP fetch failed:", {
        error: errMsg,
        isTimeout: isAbort,
        url: signUrl,
        email: normalizedEmail,
        transactionId: uniqueId,
      });
      // Cleanup orphan auth user + pending_purchase row so the buyer can retry cleanly
      if (createdPendingPurchaseIdForCleanup) {
        console.log(
          `[cleanup] deleting orphan pending_purchase ${createdPendingPurchaseIdForCleanup} after HYP failure`,
        );
        await supabaseAdmin
          .from("pending_purchases")
          .delete()
          .eq("id", createdPendingPurchaseIdForCleanup)
          .then(({ error }) => {
            if (error) console.error(`[cleanup] pending_purchase delete failed: ${error.message}`);
          });
      }
      if (createdUserIdForCleanup) {
        console.log(`[cleanup] deleting orphan auth user ${createdUserIdForCleanup} after HYP failure`);
        await supabaseAdmin.auth.admin
          .deleteUser(createdUserIdForCleanup)
          .catch((e) => console.error(`[cleanup] delete failed: ${e?.message}`));
      }
      return errorResponse(stage, msg, 504, startTime);
    }

    const responseParams = new URLSearchParams(signResult);
    const hypError = responseParams.get("Error") || responseParams.get("CCode");
    const signature = responseParams.get("signature");

    if (hypError || !signature) {
      console.error("[stage=hyp_sign] HYP signing rejected:", {
        hypError,
        hasSignature: !!signature,
        rawResponse: signResult,
        email: normalizedEmail,
        transactionId: uniqueId,
      });
      if (createdPendingPurchaseIdForCleanup) {
        console.log(
          `[cleanup] deleting orphan pending_purchase ${createdPendingPurchaseIdForCleanup} after HYP signing error`,
        );
        await supabaseAdmin
          .from("pending_purchases")
          .delete()
          .eq("id", createdPendingPurchaseIdForCleanup)
          .then(({ error }) => {
            if (error) console.error(`[cleanup] pending_purchase delete failed: ${error.message}`);
          });
      }
      if (createdUserIdForCleanup) {
        console.log(`[cleanup] deleting orphan auth user ${createdUserIdForCleanup} after HYP signing error`);
        await supabaseAdmin.auth.admin
          .deleteUser(createdUserIdForCleanup)
          .catch((e) => console.error(`[cleanup] delete failed: ${e?.message}`));
      }
      return errorResponse(stage, "Failed to create payment session", 500, startTime, { hypResponse: signResult });
    }

    const paymentUrl = `https://pay.hyp.co.il/p/?${signResult}`;

    console.log(`[stage=complete] total ${Date.now() - startTime}ms (userJustCreated=${userWasJustCreated})`);

    return new Response(
      JSON.stringify({
        ok: true,
        paymentUrl,
        transactionId: uniqueId,
        amount,
        tier,
        diagnostics: { processing_time_ms: Date.now() - startTime },
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    // Best-effort cleanup if we created an auth user / pending_purchase before the crash
    if (createdPendingPurchaseIdForCleanup) {
      console.log(
        `[cleanup] deleting orphan pending_purchase ${createdPendingPurchaseIdForCleanup} after uncaught error`,
      );
      await supabaseAdmin
        .from("pending_purchases")
        .delete()
        .eq("id", createdPendingPurchaseIdForCleanup)
        .then(({ error }) => {
          if (error) console.error(`[cleanup] pending_purchase delete failed: ${error.message}`);
        });
    }
    if (createdUserIdForCleanup) {
      console.log(`[cleanup] deleting orphan auth user ${createdUserIdForCleanup} after uncaught error`);
      await supabaseAdmin.auth.admin
        .deleteUser(createdUserIdForCleanup)
        .catch((e) => console.error(`[cleanup] delete failed: ${e?.message}`));
    }
    return errorResponse(stage, errorMessage, 500, startTime);
  }
});
