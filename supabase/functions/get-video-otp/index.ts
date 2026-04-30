import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from 'https://deno.land/x/zod@v3.22.4/mod.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Input validation schemas
const FingerprintSchema = z.string().min(10).max(256).regex(/^[a-zA-Z0-9_-]+$/, 'Invalid fingerprint format');
const DeviceNameSchema = z.string().max(100).optional();
const UuidSchema = z.string().uuid('Invalid video ID format');

const GetVideoOtpSchema = z.object({
  lessonVideoId: UuidSchema,
  fingerprint: FingerprintSchema,
  deviceName: DeviceNameSchema,
});


serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const vdoCipherApiSecret = Deno.env.get('VDOCIPHER_API_SECRET');
    
    if (!vdoCipherApiSecret) {
      console.error('VDOCIPHER_API_SECRET not configured');
      return new Response(
        JSON.stringify({ error: 'Video service not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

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
    const parseResult = GetVideoOtpSchema.safeParse(rawBody);
    
    if (!parseResult.success) {
      const errorMessage = parseResult.error.errors[0]?.message || 'Invalid input';
      return new Response(
        JSON.stringify({ error: errorMessage }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    const { lessonVideoId, fingerprint, deviceName } = parseResult.data;

    console.log(`Getting video OTP for user ${userId}, lessonVideoId: ${lessonVideoId}`);

    // Get client IP address for watermarking
    const clientIP = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 
                     req.headers.get('x-real-ip') || 
                     'Unknown';

    // Verify user has purchased the course and get user details for watermark
    const { data: profile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select('has_purchased, full_name, email')
      .eq('id', userId)
      .single();

    if (profileError || !profile?.has_purchased) {
      console.error('User has not purchased course:', profileError);
      return new Response(
        JSON.stringify({ error: 'Course not purchased' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const userName = profile.full_name || 'User';
    const userEmail = profile.email || 'unknown';

    // Look up the VdoCipher video ID from lesson_videos table
    const { data: lessonVideo, error: lessonVideoError } = await supabaseAdmin
      .from('lesson_videos')
      .select('vdocipher_video_id, title')
      .eq('id', lessonVideoId)
      .single();

    if (lessonVideoError || !lessonVideo) {
      console.error('Lesson video not found:', lessonVideoError);
      return new Response(
        JSON.stringify({ error: 'Video not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const vdoCipherVideoId = lessonVideo.vdocipher_video_id;
    console.log(`Found VdoCipher video ID: ${vdoCipherVideoId} for lesson: ${lessonVideo.title}`);

    // ===== DEVICE TRACKING (NO LIMIT) =====
    // Track devices for analytics and watermarking, but never block

    // Check if current device exists
    const { data: existingDevice, error: deviceError } = await supabaseAdmin
      .from('user_devices')
      .select('id')
      .eq('user_id', userId)
      .eq('device_fingerprint', fingerprint)
      .maybeSingle();

    if (deviceError) {
      console.error('Error checking device:', deviceError);
      // Non-blocking - continue to generate OTP even if device check fails
    }

    if (existingDevice) {
      // Device exists - update last_used_at
      console.log('Updating existing device last_used_at');
      await supabaseAdmin
        .from('user_devices')
        .update({ last_used_at: new Date().toISOString() })
        .eq('id', existingDevice.id);
    } else {
      // New device - register it (no limit check)
      console.log('Registering new device');
      const { error: insertError } = await supabaseAdmin
        .from('user_devices')
        .insert({
          user_id: userId,
          device_fingerprint: fingerprint,
          device_name: deviceName || 'جهاز جديد',
          last_used_at: new Date().toISOString()
        });

      if (insertError) {
        console.error('Failed to register device:', insertError);
        // Non-blocking - continue to generate OTP
      }
    }

    // ===== GENERATE VDOCIPHER OTP WITH WATERMARK =====
    const annotate = JSON.stringify([{
      type: 'rtext',
      text: `Name: ${userName}, Email: ${userEmail}, IP: ${clientIP}`,
      alpha: '0.6',
      color: '0xFFFFFF',
      size: '15',
      interval: '5000',
      skip: '2000'
    }]);

    console.log('Generating OTP with watermark annotation');
    
    const vdoCipherResponse = await fetch(`https://dev.vdocipher.com/api/videos/${vdoCipherVideoId}/otp`, {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
        'Authorization': `Apisecret ${vdoCipherApiSecret}`,
      },
      body: JSON.stringify({ ttl: 600, annotate }),
    });

    if (!vdoCipherResponse.ok) {
      const errorText = await vdoCipherResponse.text();
      console.error('VdoCipher API error:', vdoCipherResponse.status, errorText);
      return new Response(
        JSON.stringify({ error: 'Failed to generate video access token' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const otpData = await vdoCipherResponse.json();
    console.log('Video OTP generated successfully');

    return new Response(
      JSON.stringify({
        otp: otpData.otp,
        playbackInfo: otpData.playbackInfo,
      }),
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
