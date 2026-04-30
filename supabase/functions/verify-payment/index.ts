import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Input validation schema
const VerifyPaymentSchema = z.object({
  hypParams: z.record(z.string()),
});

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Parse and validate request body
    const rawBody = await req.json();
    const parseResult = VerifyPaymentSchema.safeParse(rawBody);

    if (!parseResult.success) {
      const errorMessage = parseResult.error.errors[0]?.message || "Invalid input";
      return new Response(JSON.stringify({ error: errorMessage }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { hypParams } = parseResult.data;
    const orderId = hypParams?.Order;
    console.log("Verify payment called with orderId:", orderId);

    // Create Supabase admin client
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      },
    );

    console.log("Looking up purchase by Order ID:", orderId);
    const { data: purchase, error: purchaseError } = await supabaseAdmin
      .from("pending_purchases")
      .select("*")
      .eq("transaction_id", orderId)
      .maybeSingle();

    if (purchaseError || !purchase) {
      console.error("Purchase lookup failed:", { orderId, error: purchaseError });
      return new Response(JSON.stringify({ error: "رمز التحقق غير صالح أو منتهي الصلاحية" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    console.log("Found purchase:", {
      email: purchase.email,
      tier: purchase.tier,
      status: purchase.status,
      user_id: purchase.user_id,
    });

    // If already completed, return success with session
    if (purchase.status === "completed") {
      console.log("Purchase already completed, returning success");

      // Get user email for session creation
      const { data: profile } = await supabaseAdmin
        .from("profiles")
        .select("email, tier, has_purchased")
        .eq("id", purchase.user_id)
        .single();

      return new Response(
        JSON.stringify({
          success: true,
          message: "Payment already verified",
          email: purchase.email,
          tier: purchase.tier,
          alreadyProcessed: true,
          hasPurchased: profile?.has_purchased || false,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Check CCode from HYP redirect - 0 means success
    const redirectCCode = hypParams?.CCode?.trim();
    const redirectId = hypParams?.Id?.trim();
    const redirectACode = hypParams?.ACode?.trim();
    const redirectOrder = hypParams?.Order?.trim();

    console.log("HYP redirect params:", {
      Id: redirectId,
      CCode: redirectCCode,
      ACode: redirectACode,
      Order: redirectOrder,
    });

    // Verify payment with HYP - ALWAYS call the VERIFY API, never trust client-supplied CCode alone
    let isVerified = false;

    if (redirectCCode === "0") {
      // CCode=0 from redirect — must verify server-side via HYP API
      const masof = Deno.env.get("HYP_MASOF");
      const apiKey = Deno.env.get("HYP_KEY");
      const passP = Deno.env.get("HYP_PASSP");

      if (!masof || !apiKey || !passP) {
        console.error("Missing HYP credentials — cannot verify payment server-side");
        isVerified = false;
      } else {
        console.log("CCode=0, calling HYP VERIFY API...");

        const verifyBaseParams = {
          action: "APISign",
          What: "VERIFY",
          KEY: apiKey,
          PassP: passP,
          Masof: masof,
        };

        const hypVerifyParams = {
          Id: hypParams?.Id || "",
          CCode: hypParams?.CCode || "",
          Amount: hypParams?.Amount || "",
          ACode: hypParams?.ACode || "",
          Order: hypParams?.Order || purchase.transaction_id,
          Fild1: hypParams?.Fild1 || "",
          Fild2: hypParams?.Fild2 || "",
          Fild3: hypParams?.Fild3 || "",
          Sign: hypParams?.Sign || "",
          Bank: hypParams?.Bank || "",
          Payments: hypParams?.Payments || "",
          UserId: hypParams?.UserId || "",
          Brand: hypParams?.Brand || "",
          Issuer: hypParams?.Issuer || "",
          L4digit: hypParams?.L4digit || "",
          cell: hypParams?.cell || "",
          Coin: hypParams?.Coin || "",
          Tmonth: hypParams?.Tmonth || "",
          Tyear: hypParams?.Tyear || "",
          Hesh: hypParams?.Hesh || "",
        };

        const allParams = { ...verifyBaseParams, ...hypVerifyParams };
        const queryString = Object.entries(allParams)
          .filter(([_, value]) => value !== "")
          .map(([key, value]) => `${key}=${encodeURIComponent(String(value))}`)
          .join("&");

        const verifyUrl = `https://icom.yaad.net/p/?${queryString}`;
        console.log("Calling HYP VERIFY...");

        const MAX_ATTEMPTS = 5;
        const RETRY_DELAY_MS = 2000;
        let verifyCCode: string | undefined;

        for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
          try {
            console.log(`HYP VERIFY attempt ${attempt} of ${MAX_ATTEMPTS}...`);
            const verifyResponse = await fetch(verifyUrl);
            const verifyResult = await verifyResponse.text();
            console.log("HYP VERIFY response:", verifyResult);

            const responseParams = new URLSearchParams(verifyResult);
            verifyCCode = responseParams.get("CCode")?.trim();
            console.log("HYP VERIFY parsed:", { verifyCCode, isVerified: verifyCCode === "0" });
            break; // Got a response from HYP, stop retrying
          } catch (fetchErr) {
            const errMsg = (fetchErr as Error)?.message ?? "unknown";
            console.error(`HYP VERIFY attempt ${attempt} failed (network error): ${errMsg}`);
            if (attempt < MAX_ATTEMPTS) {
              console.log(`Waiting ${RETRY_DELAY_MS}ms before retry...`);
              await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
            } else {
              console.error("All HYP VERIFY attempts failed — leaving purchase as initiated, will retry on next page load");
              throw new Error("HYP_UNREACHABLE");
            }
          }
        }

        isVerified = verifyCCode === "0";
      }
    } else if (redirectCCode && redirectCCode !== "0") {
      console.log("Payment failed with CCode:", redirectCCode);
      isVerified = false;
    } else {
      console.log("No CCode in redirect, cannot verify payment");
      isVerified = false;
    }

    if (!isVerified) {
      // Update purchase status to failed
      await supabaseAdmin.from("pending_purchases").update({ status: "failed" }).eq("id", purchase.id);

      return new Response(
        JSON.stringify({
          success: false,
          error: "فشل التحقق من الدفع",
          details: `CCode=${redirectCCode}`,
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Payment verified! Update user's profile to has_purchased = true
    console.log("Payment verified, updating profile for user:", purchase.user_id);

    const { error: profileError } = await supabaseAdmin.from("profiles").upsert(
      {
        id: purchase.user_id,
        email: purchase.email,
        has_purchased: true,
        purchase_date: new Date().toISOString(),
        tier: purchase.tier,
      },
      { onConflict: "id" },
    );

    if (profileError) {
      console.error("Error upserting profile:", profileError);
      // Don't fail - the payment succeeded
    } else {
      console.log("Profile upserted successfully for user:", purchase.user_id);
    }

    // Mark purchase as completed
    const { error: updateError } = await supabaseAdmin
      .from("pending_purchases")
      .update({
        status: "completed",
        completed_at: new Date().toISOString(),
      })
      .eq("id", purchase.id);

    if (updateError) {
      console.error("Error updating purchase status:", updateError);
    } else {
      console.log("Purchase marked as completed:", purchase.id);
    }

    console.log("Payment verified and profile updated successfully");

    return new Response(
      JSON.stringify({
        success: true,
        message: "تم التحقق من الدفع بنجاح",
        email: purchase.email,
        tier: purchase.tier,
        userId: purchase.user_id,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    console.error("Verify payment error:", errorMessage);

    // If HYP was unreachable after all retries, don't mark as failed — tell the frontend to retry
    if (errorMessage === "HYP_UNREACHABLE") {
      return new Response(
        JSON.stringify({
          success: false,
          retryable: true,
          error: "تعذر التحقق من الدفع، يرجى المحاولة مرة أخرى",
        }),
        { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
