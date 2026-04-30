import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const DISCOUNT_ENDS_AT = "2026-04-29T23:59:59Z";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const isEarlyBird = new Date() < new Date(DISCOUNT_ENDS_AT);

    return new Response(
      JSON.stringify({
        regular: isEarlyBird ? 600 : 750,
        premium: isEarlyBird ? 990 : 1200,
        isEarlyBird,
        discountEndsAt: DISCOUNT_ENDS_AT,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
