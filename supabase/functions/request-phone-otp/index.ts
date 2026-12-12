import { createClient } from 'jsr:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const jsonHeaders = { ...corsHeaders, 'Content-Type': 'application/json' };
const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: jsonHeaders });

async function hashOtp(code: string, secret: string, userId: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'],
  );
  const signature = await crypto.subtle.sign(
    'HMAC', key, new TextEncoder().encode(userId + ':' + code),
  );
  return Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function generateOtp(): string {
  const limit = Math.floor(0x100000000 / 1000000) * 1000000;
  const values = new Uint32Array(1);
  do { crypto.getRandomValues(values); } while (values[0] >= limit);
  return String(values[0] % 1000000).padStart(6, '0');
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Méthode non autorisée.' }, 405);

  try {
    const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '').trim();
    if (!token) return json({ error: 'Session CORIS requise.' }, 401);

    const url = Deno.env.get('SUPABASE_URL') || '';
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') || '';
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
    const hashSecret = Deno.env.get('OTP_HASH_SECRET') || '';
    const supportWhatsApp = (Deno.env.get('CORIS_SUPPORT_WHATSAPP') || '').replace(/\D/g, '');
    if (!url || !anonKey || !serviceKey || hashSecret.length < 32 || !/^\d{8,15}$/.test(supportWhatsApp)) {
      return json({ error: 'Configuration serveur OTP incomplète.' }, 503);
    }

    const auth = createClient(url, anonKey, {
      global: { headers: { Authorization: 'Bearer ' + token } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: userData, error: userError } = await auth.auth.getUser();
    if (userError || !userData.user) return json({ error: 'Session CORIS invalide.' }, 401);

    const admin = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: contact, error: contactError } = await admin
      .from('private_contacts')
      .select('phone, verification_status')
      .eq('user_id', userData.user.id)
      .maybeSingle();
    if (contactError) throw contactError;

    const phone = String(contact?.phone || '').trim();
    if (!/^\+[1-9]\d{7,14}$/.test(phone)) {
      return json({ error: 'Ajoutez un numéro WhatsApp valide à votre inscription.' }, 400);
    }
    if (contact?.verification_status === 'verified' || contact?.verification_status === 'grandfathered') {
      return json({ alreadyVerified: true, exempt: contact.verification_status === 'grandfathered' });
    }

    // Un numéro ne peut être rattaché qu'à un seul compte membre.
    const { count: phoneCount, error: duplicateError } = await admin
      .from('private_contacts')
      .select('user_id', { count: 'exact', head: true })
      .eq('phone', phone)
      .neq('user_id', userData.user.id);
    if (duplicateError) throw duplicateError;
    if ((phoneCount || 0) > 0) {
      return json({ error: 'Ce numéro est déjà associé à un autre compte CORIS. Contactez le support pour régulariser l’accès.' }, 409);
    }

    const { count, error: countError } = await admin
      .from('phone_verification_otps')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userData.user.id)
      .gte('created_at', new Date(Date.now() - 60 * 60 * 1000).toISOString());
    if (countError) throw countError;
    if ((count || 0) >= 3) return json({ error: 'Trois codes maximum par heure. Réessayez plus tard.' }, 429);

    const code = generateOtp();
    const codeHash = await hashOtp(code, hashSecret, userData.user.id);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 10 * 60 * 1000).toISOString();

    const { error: expireError } = await admin.from('phone_verification_otps')
      .update({ consumed_at: now.toISOString() })
      .eq('user_id', userData.user.id).is('consumed_at', null);
    if (expireError) throw expireError;

    const { data: otp, error: insertError } = await admin.from('phone_verification_otps')
      .insert({ user_id: userData.user.id, phone, code_hash: codeHash, expires_at: expiresAt })
      .select('id').single();
    if (insertError) throw insertError;

    const { error: statusError } = await admin.from('private_contacts')
      .update({ verification_status: 'pending', phone_verified_at: null })
      .eq('user_id', userData.user.id);
    if (statusError) throw statusError;

    const message = 'Bonjour CORIS REACTOR, je souhaite vérifier mon numéro WhatsApp. Mon code OTP est : ' + code;
    return json({
      otpId: otp.id,
      code,
      expiresAt,
      whatsappUrl: 'https://wa.me/' + supportWhatsApp + '?text=' + encodeURIComponent(message),
      message: 'Envoyez ce code manuellement au support CORIS sur WhatsApp dans les 10 minutes.',
    });
  } catch (error) {
    console.error('request-phone-otp:', error instanceof Error ? error.message : 'Erreur inconnue');
    return json({ error: 'Impossible de générer le code OTP. Réessayez plus tard.' }, 500);
  }
});
