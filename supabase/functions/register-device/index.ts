import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from 'https://deno.land/x/zod@v3.22.4/mod.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Input validation schemas
const FingerprintSchema = z.string().min(10).max(256).regex(/^[a-zA-Z0-9_-]+$/, 'Invalid fingerprint format');
const DeviceNameSchema = z.string().max(100);

const RegisterDeviceSchema = z.object({
  fingerprint: FingerprintSchema,
  deviceName: DeviceNameSchema,
});

interface Device {
  id: string;
  device_name: string;
  device_fingerprint: string;
  last_used_at: string;
  created_at: string;
  is_current: boolean;
}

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
    const parseResult = RegisterDeviceSchema.safeParse(rawBody);
    
    if (!parseResult.success) {
      const errorMessage = parseResult.error.errors[0]?.message || 'Invalid input';
      return new Response(
        JSON.stringify({ error: errorMessage }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    const { fingerprint, deviceName } = parseResult.data;

    console.log(`Registering device for user ${userId}, fingerprint: ${fingerprint.substring(0, 8)}...`);

    // Check if user has purchased the course
    const { data: profile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select('has_purchased')
      .eq('id', userId)
      .single();

    if (profileError) {
      console.error('Profile fetch error:', profileError);
      return new Response(
        JSON.stringify({ error: 'Failed to fetch profile' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!profile?.has_purchased) {
      return new Response(
        JSON.stringify({ error: 'Course not purchased', allowed: false }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get existing devices for this user
    const { data: existingDevices, error: devicesError } = await supabaseAdmin
      .from('user_devices')
      .select('*')
      .eq('user_id', userId)
      .order('last_used_at', { ascending: false });

    if (devicesError) {
      console.error('Devices fetch error:', devicesError);
      return new Response(
        JSON.stringify({ error: 'Failed to fetch devices' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const devices = existingDevices || [];
    const existingDevice = devices.find(d => d.device_fingerprint === fingerprint);

    // Case 1: Device already registered - update last_used_at
    if (existingDevice) {
      console.log('Device already registered, updating last_used_at');
      
      const { error: updateError } = await supabaseAdmin
        .from('user_devices')
        .update({ last_used_at: new Date().toISOString() })
        .eq('id', existingDevice.id);

      if (updateError) {
        console.error('Device update error:', updateError);
      }

      // Return updated device list
      const { data: updatedDevices } = await supabaseAdmin
        .from('user_devices')
        .select('*')
        .eq('user_id', userId)
        .order('last_used_at', { ascending: false });

      const formattedDevices: Device[] = (updatedDevices || []).map(d => ({
        id: d.id,
        device_name: d.device_name || 'Unknown Device',
        device_fingerprint: d.device_fingerprint,
        last_used_at: d.last_used_at,
        created_at: d.created_at,
        is_current: d.device_fingerprint === fingerprint,
      }));

      return new Response(
        JSON.stringify({ allowed: true, devices: formattedDevices }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Case 2: New device - always register it (no limit)
    console.log(`Registering new device (${devices.length + 1} total)`);
    
    const { error: insertError } = await supabaseAdmin
      .from('user_devices')
      .insert({
        user_id: userId,
        device_fingerprint: fingerprint,
        device_name: deviceName || 'Unknown Device',
        last_used_at: new Date().toISOString(),
      });

    if (insertError) {
      console.error('Device insert error:', insertError);
      return new Response(
        JSON.stringify({ error: 'Failed to register device' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Return updated device list
    const { data: updatedDevices } = await supabaseAdmin
      .from('user_devices')
      .select('*')
      .eq('user_id', userId)
      .order('last_used_at', { ascending: false });

    const formattedDevices: Device[] = (updatedDevices || []).map(d => ({
      id: d.id,
      device_name: d.device_name || 'Unknown Device',
      device_fingerprint: d.device_fingerprint,
      last_used_at: d.last_used_at,
      created_at: d.created_at,
      is_current: d.device_fingerprint === fingerprint,
    }));

    return new Response(
      JSON.stringify({ allowed: true, devices: formattedDevices }),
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
