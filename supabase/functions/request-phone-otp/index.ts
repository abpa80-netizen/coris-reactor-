import { createClient } from 'jsr:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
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
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(userId + ':' + code),
  );
  return Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Méthode non autorisée.' }, 405);

  try {
    const authorization = req.headers.get('Authorization') || '';
    const token = authorization.replace(/^Bearer\s+/i, '').trim();
    if (!token) return json({ error: 'Session CORIS requise.' }, 401);

    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') || '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
    const hashSecret = Deno.env.get('OTP_HASH_SECRET') || '';
    const supportWhatsApp = (Deno.env.get('CORIS_SUPPORT_WHATSAPP') || '').replace(/[^0-9]/g, '');
    if (!supabaseUrl || !anonKey || !serviceRoleKey || hashSecret.length < 32 || !supportWhatsApp) {
      return json({ error: 'Configuration serveur OTP incomplète. Contactez l’administration.' }, 503);
    }

    const authClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: 'Bearer ' + token } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: userResult, error: userError } = await authClient.auth.getUser();
    const user = userResult?.user;
    if (userError || !user) return json({ error: 'Session CORIS invalide.' }, 401);

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: contact, error: contactError } = await admin
      .from('private_contacts')
      .select('phone, verification_status')
      .eq('user_id', user.id)
      .maybeSingle();
    if (contactError) throw contactError;
    const phone = String(contact?.phone || '').trim();
    if (!/^\+[1-9]\d{7,14}$/.test(phone)) {
      return json({ error: 'Ajoutez d’abord un numéro WhatsApp valide dans votre profil.' }, 400);
    }
    if (contact?.verification_status === 'verified') {
      return json({ alreadyVerified: true, message: 'Votre numéro WhatsApp est déjà vérifié.' });
    }

    const { count, error: countError } = await admin
      .from('phone_verification_otps')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .gte('created_at', new Date(Date.now() - 60 * 60 * 1000).toISOString());
    if (countError) throw countError;
    if ((count || 0) >= 3) {
      return json({ error: 'Limite atteinte : trois codes maximum par heure. Réessayez plus tard.' }, 429);
    }

    const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, '0');
    const codeHash = await hashOtp(code, hashSecret, user.id);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

    const { error: expireError } = await admin
      .from('phone_verification_otps')
      .update({ consumed_at: new Date().toISOString() })
      .eq('user_id', user.id)
      .is('consumed_at', null);
    if (expireError) throw expireError;

    const { data: otp, error: insertError } = await admin
      .from('phone_verification_otps')
      .insert({ user_id: user.id, phone, code_hash: codeHash, expires_at: expiresAt })
      .select('id')
      .single();
    if (insertError) throw insertError;

    const { error: statusError } = await admin.from('private_contacts')
      .update({ verification_status: 'pending', phone_verified_at: null })
      .eq('user_id', user.id);
    if (statusError) throw statusError;

    const message = 'Bonjour CORIS REACTOR, je souhaite vérifier mon numéro WhatsApp. Mon code OTP est : ' + code;
    return json({
      otpId: otp.id,
      code,
      expiresAt,
      supportWhatsApp,
      whatsappUrl: 'https://wa.me/' + supportWhatsApp + '?text=' + encodeURIComponent(message),
      message: 'Code généré. Envoyez-le manuellement à CORIS sur WhatsApp dans les 10 minutes.',
    });
  } catch (error) {
    console.error('request-phone-otp:', error instanceof Error ? error.message : 'Erreur inconnue');
    return json({ error: 'Impossible de générer le code pour le moment. Réessayez plus tard.' }, 500);
  }
});
