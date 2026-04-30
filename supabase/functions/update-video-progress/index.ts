import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from 'https://deno.land/x/zod@v3.22.4/mod.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Input validation schemas
const UuidSchema = z.string().uuid('Invalid video ID format');
const ProgressSchema = z.number().int().min(0).max(86400); // Max 24 hours in seconds

const UpdateProgressSchema = z.object({
  lessonVideoId: UuidSchema,
  progressSeconds: ProgressSchema,
  completed: z.boolean().optional(),
});

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    // Create admin client for database operations
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);
    
    // Get the authorization header
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Missing authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create user client to verify JWT
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const supabaseUser = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } }
    });

    // Get authenticated user
    const { data: { user }, error: userError } = await supabaseUser.auth.getUser();
    if (userError || !user) {
      console.error('Auth error:', userError);
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const userId = user.id;

    // Parse and validate request body
    const rawBody = await req.json();
    const parseResult = UpdateProgressSchema.safeParse(rawBody);
    
    if (!parseResult.success) {
      const errorMessage = parseResult.error.errors[0]?.message || 'Invalid input';
      return new Response(
        JSON.stringify({ error: errorMessage }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    const { lessonVideoId, progressSeconds, completed } = parseResult.data;

    console.log(`Updating progress for user ${userId}, video: ${lessonVideoId}, seconds: ${progressSeconds}, completed: ${completed}`);

    // Verify the lesson video exists
    const { data: lessonVideo, error: videoError } = await supabaseAdmin
      .from('lesson_videos')
      .select('id')
      .eq('id', lessonVideoId)
      .single();

    if (videoError || !lessonVideo) {
      console.error('Lesson video not found:', videoError);
      return new Response(
        JSON.stringify({ error: 'Video not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Upsert progress record
    const { error: upsertError } = await supabaseAdmin
      .from('user_lesson_progress')
      .upsert({
        user_id: userId,
        lesson_video_id: lessonVideoId,
        progress_seconds: progressSeconds || 0,
        completed: completed || false,
        last_watched_at: new Date().toISOString()
      }, {
        onConflict: 'user_id,lesson_video_id'
      });

    if (upsertError) {
      console.error('Failed to update progress:', upsertError);
      return new Response(
        JSON.stringify({ error: 'Failed to save progress' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Progress updated successfully');

    return new Response(
      JSON.stringify({ success: true }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Unexpected error:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
