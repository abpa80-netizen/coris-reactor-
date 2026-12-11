import { createClient } from 'jsr:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};
const jsonHeaders = { ...corsHeaders, 'Content-Type': 'application/json' };

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: jsonHeaders });
}
function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i += 1) mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return mismatch === 0;
}
async function hashOtp(code: string, secret: string, userId: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(userId + ':' + code));
  return Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'GET' && req.method !== 'POST') return json({ error: 'Méthode non autorisée.' }, 405);

  try {
    const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '').trim();
    if (!token) return json({ error: 'Session administrateur requise.' }, 401);
    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') || '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
    const hashSecret = Deno.env.get('OTP_HASH_SECRET') || '';
    if (!supabaseUrl || !anonKey || !serviceRoleKey || hashSecret.length < 32) {
      return json({ error: 'Configuration serveur OTP incomplète.' }, 503);
    }

    const authClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: 'Bearer ' + token } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: userResult, error: userError } = await authClient.auth.getUser();
    if (userError || !userResult?.user) return json({ error: 'Session invalide.' }, 401);
    const { data: isAdmin, error: adminError } = await authClient.rpc('check_admin_access');
    if (adminError || isAdmin !== true) return json({ error: 'Accès administrateur refusé.' }, 403);

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    if (req.method === 'GET') {
      const { data, error } = await admin
        .from('phone_verification_otps')
        .select('id, user_id, phone, created_at, expires_at, attempts')
        .is('consumed_at', null)
        .gt('expires_at', new Date().toISOString())
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) throw error;
      const userIds = Array.from(new Set((data || []).map((row) => row.user_id)));
      const { data: profiles, error: profilesError } = userIds.length
        ? await admin.from('profiles').select('id, display_name, country').in('id', userIds)
        : { data: [], error: null };
      if (profilesError) throw profilesError;
      const profileMap = new Map((profiles || []).map((profile) => [profile.id, profile]));
      return json({
        requests: (data || []).map((row) => ({
          ...row,
          display_name: profileMap.get(row.user_id)?.display_name || 'Membre CORIS',
          country: profileMap.get(row.user_id)?.country || '',
        })),
      });
    }

    let body: { otpId?: unknown; code?: unknown };
    try { body = await req.json(); } catch { return json({ error: 'Corps JSON invalide.' }, 400); }
    const otpId = typeof body.otpId === 'string' ? body.otpId : '';
    const code = typeof body.code === 'string' ? body.code.trim() : '';
    if (!/^[0-9a-f-]{36}$/i.test(otpId) || !/^\d{6}$/.test(code)) {
      return json({ error: 'Identifiant ou code OTP invalide.' }, 400);
    }

    const { data: otp, error: otpError } = await admin
      .from('phone_verification_otps')
      .select('id, user_id, phone, code_hash, expires_at, attempts, consumed_at')
      .eq('id', otpId)
      .maybeSingle();
    if (otpError) throw otpError;
    if (!otp || otp.consumed_at || new Date(otp.expires_at).getTime() <= Date.now() || otp.attempts >= 5) {
      return json({ error: 'Code expiré, déjà utilisé ou verrouillé. Le membre doit générer un nouveau code.' }, 400);
    }

    const submittedHash = await hashOtp(code, hashSecret, otp.user_id);
    if (!constantTimeEqual(submittedHash, otp.code_hash)) {
      const nextAttempts = otp.attempts + 1;
      await admin.from('phone_verification_otps').update({
        attempts: nextAttempts,
        ...(nextAttempts >= 5 ? { consumed_at: new Date().toISOString() } : {}),
      }).eq('id', otpId);
      return json({ error: 'Code incorrect.' }, 400);
    }

    const now = new Date().toISOString();
    const { error: updateError } = await admin.from('private_contacts')
      .update({ verification_status: 'verified', phone_verified_at: now })
      .eq('user_id', otp.user_id)
      .eq('phone', otp.phone);
    if (updateError) throw updateError;
    const { error: consumeError } = await admin.from('phone_verification_otps')
      .update({ consumed_at: now })
      .eq('id', otpId)
      .is('consumed_at', null);
    if (consumeError) throw consumeError;

    return json({ success: true, message: 'Numéro WhatsApp vérifié.' });
  } catch (error) {
    console.error('admin-phone-otp:', error instanceof Error ? error.message : 'Erreur inconnue');
    return json({ error: 'Une erreur est survenue pendant le traitement OTP.' }, 500);
  }
});
