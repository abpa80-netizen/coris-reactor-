import { createClient } from 'jsr:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Méthode non autorisée.' }, 405);

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
    if (!supabaseUrl || !serviceRoleKey) {
      return json({ error: 'Service de contact temporairement indisponible.' }, 503);
    }

    let body: { offerId?: unknown };
    try {
      body = await req.json();
    } catch {
      return json({ error: 'Requête invalide.' }, 400);
    }

    const offerId = typeof body.offerId === 'string' ? body.offerId.trim() : '';
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(offerId)) {
      return json({ error: 'Référence d’annonce invalide.' }, 400);
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: offer, error: offerError } = await admin
      .from('offers')
      .select('id, owner_id, status, expires_at, whatsapp_contact_enabled')
      .eq('id', offerId)
      .maybeSingle();
    if (offerError) throw offerError;
    if (!offer || offer.status !== 'active' || offer.whatsapp_contact_enabled !== true) {
      return json({ error: 'Le propriétaire n’a pas autorisé le contact WhatsApp pour cette annonce.' }, 404);
    }
    if (offer.expires_at && new Date(offer.expires_at).getTime() <= Date.now()) {
      return json({ error: 'Cette annonce a expiré.' }, 410);
    }

    const { data: contact, error: contactError } = await admin
      .from('private_contacts')
      .select('phone, whatsapp_contact_consent')
      .eq('user_id', offer.owner_id)
      .maybeSingle();
    if (contactError) throw contactError;

    const phone = String(contact?.phone || '').trim();
    if (contact?.whatsapp_contact_consent !== true || !/^\+[1-9]\d{7,14}$/.test(phone)) {
      return json({ error: 'Le contact WhatsApp de cet annonceur n’est pas disponible.' }, 404);
    }

    const phoneDigits = phone.replace(/\D/g, '');
    const reference = String(offer.id).slice(0, 8).toUpperCase();
    const message = 'Bonjour, je vous contacte au sujet de votre annonce CORIS REACTOR (réf. ' + reference + '). Je souhaite échanger avec vous.';
    const whatsappUrl = 'https://wa.me/' + phoneDigits + '?text=' + encodeURIComponent(message);

    return json({ whatsappUrl });
  } catch (error) {
    console.error('offer-whatsapp-contact:', error instanceof Error ? error.message : 'Erreur inconnue');
    return json({ error: 'Impossible de préparer le contact WhatsApp pour le moment.' }, 500);
  }
});
