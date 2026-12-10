import * as webpush from 'jsr:@negrel/webpush@0.5.0';
import { createClient } from 'jsr:@supabase/supabase-js@2';

interface PushSubscriptionRow {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

interface NotificationRecordPayload {
  id?: string;
  user_id?: string;
  notification_type?: string | null;
  related_id?: string | null;
  read_at?: string | null;
}

interface NotificationWebhookPayload {
  type?: string;
  table?: string;
  schema?: string;
  record?: NotificationRecordPayload;
  user_id?: string;
  notification_type?: string | null;
  related_id?: string | null;
  read_at?: string | null;
}

const jsonHeaders = { 'Content-Type': 'application/json' };
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i += 1) {
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return mismatch === 0;
}

function decodeBase64Url(value: string): Uint8Array {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const padding = '='.repeat((4 - (normalized.length % 4)) % 4);
  const raw = atob(normalized + padding);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) {
    bytes[i] = raw.charCodeAt(i);
  }
  return bytes;
}

function encodeBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary)
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function validateVapidJwkPair(
  raw: unknown
): { publicKey: JsonWebKey; privateKey: JsonWebKey } {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Secret VAPID_KEYS invalide (objet JSON attendu).');
  }

  const pair = raw as { publicKey?: unknown; privateKey?: unknown };
  if (
    !pair.publicKey ||
    typeof pair.publicKey !== 'object' ||
    !pair.privateKey ||
    typeof pair.privateKey !== 'object'
  ) {
    throw new Error(
      'Secret VAPID_KEYS invalide (publicKey et privateKey requis).'
    );
  }

  const pub = pair.publicKey as JsonWebKey;
  const priv = pair.privateKey as JsonWebKey;

  if (
    pub.kty !== 'EC' ||
    pub.crv !== 'P-256' ||
    !isNonEmptyString(pub.x) ||
    !isNonEmptyString(pub.y)
  ) {
    throw new Error('JWK publicKey VAPID invalide (EC P-256 x/y requis).');
  }

  if (
    priv.kty !== 'EC' ||
    priv.crv !== 'P-256' ||
    !isNonEmptyString(priv.x) ||
    !isNonEmptyString(priv.y) ||
    !isNonEmptyString(priv.d)
  ) {
    throw new Error('JWK privateKey VAPID invalide (EC P-256 x/y/d requis).');
  }

  if (priv.x !== pub.x || priv.y !== pub.y) {
    throw new Error(
      'Paire JWK VAPID incohérente entre publicKey et privateKey.'
    );
  }

  return {
    publicKey: {
      kty: 'EC',
      crv: 'P-256',
      x: pub.x,
      y: pub.y,
      key_ops: ['verify'],
      ext: true,
    },
    privateKey: {
      kty: 'EC',
      crv: 'P-256',
      x: priv.x,
      y: priv.y,
      d: priv.d,
      key_ops: ['sign'],
      ext: true,
    },
  };
}

function buildVapidJwkPair(
  publicKeyBase64Url: string,
  privateKeyBase64Url: string
): { publicKey: JsonWebKey; privateKey: JsonWebKey } {
  const pubBytes = decodeBase64Url(publicKeyBase64Url.trim());
  const privBytes = decodeBase64Url(privateKeyBase64Url.trim());

  // Format VAPID standard : point P-256 non compressé (65 octets : 0x04 || X(32) || Y(32))
  if (pubBytes.length !== 65 || pubBytes[0] !== 0x04) {
    throw new Error(
      'VAPID_PUBLIC_KEY invalide (clé P-256 non compressée attendue).'
    );
  }
  if (privBytes.length !== 32) {
    throw new Error(
      'VAPID_PRIVATE_KEY invalide (clé P-256 32 octets attendue).'
    );
  }

  const x = encodeBase64Url(pubBytes.slice(1, 33));
  const y = encodeBase64Url(pubBytes.slice(33, 65));
  const d = encodeBase64Url(privBytes);

  return {
    publicKey: {
      kty: 'EC',
      crv: 'P-256',
      x,
      y,
      key_ops: ['verify'],
      ext: true,
    },
    privateKey: {
      kty: 'EC',
      crv: 'P-256',
      x,
      y,
      d,
      key_ops: ['sign'],
      ext: true,
    },
  };
}

let cachedServer: webpush.ApplicationServer | null = null;

async function getApplicationServer(): Promise<webpush.ApplicationServer> {
  if (cachedServer) return cachedServer;

  const subject = Deno.env.get('VAPID_SUBJECT')?.trim() ?? '';
  const publicKey = Deno.env.get('VAPID_PUBLIC_KEY')?.trim();
  const privateKey = Deno.env.get('VAPID_PRIVATE_KEY')?.trim();
  const rawVapidKeysJson = Deno.env.get('VAPID_KEYS')?.trim();

  if (
    !subject ||
    (!subject.startsWith('mailto:') && !subject.startsWith('https://'))
  ) {
    throw new Error(
      'Secret VAPID_SUBJECT invalide : doit commencer par "mailto:" ou "https://".'
    );
  }

  let jwkPair: { publicKey: JsonWebKey; privateKey: JsonWebKey };
  if (rawVapidKeysJson) {
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawVapidKeysJson);
    } catch {
      throw new Error('Secret VAPID_KEYS invalide : JSON mal formé.');
    }
    jwkPair = validateVapidJwkPair(parsedJson);
  } else {
    if (!publicKey || !privateKey) {
      throw new Error(
        'Secrets VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY manquants.'
      );
    }
    jwkPair = buildVapidJwkPair(publicKey, privateKey);
  }

  const vapidKeys = await webpush.importVapidKeys(jwkPair, {
    extractable: true,
  });

  cachedServer = await webpush.ApplicationServer.new({
    contactInformation: subject,
    vapidKeys,
  });
  return cachedServer;
}

/**
 * Construit un payload strictement sobre pour l'écran verrouillé :
 * aucune donnée privée (ni message, ni montant, ni coordonnées) n'est transmise.
 */
function buildSafePushPayload(
  notificationType?: string | null,
  relatedId?: string | null
): string {
  const safeType = notificationType || 'general';
  let targetModule = 'menu';

  if (safeType === 'message') {
    targetModule = 'messaging';
  } else if (safeType === 'exchange_request') {
    targetModule = 'my-offers';
  } else if (safeType === 'transaction' || safeType === 'escrow') {
    targetModule = 'transactions';
  }

  return JSON.stringify({
    notificationType: safeType,
    targetModule,
    relatedId: relatedId || null,
    tag: `coris-${safeType}-${relatedId || 'general'}`,
  });
}

function getHttpStatusFromPushError(err: unknown): number | null {
  if (!err || typeof err !== 'object') return null;
  const candidate = err as {
    response?: { status?: number };
    statusCode?: number;
    status?: number;
  };
  if (typeof candidate.response?.status === 'number') {
    return candidate.response.status;
  }
  if (typeof candidate.statusCode === 'number') {
    return candidate.statusCode;
  }
  if (typeof candidate.status === 'number') {
    return candidate.status;
  }
  return null;
}

function isSubscriptionGoneError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const candidate = err as { isGone?: () => boolean };
  if (typeof candidate.isGone === 'function' && candidate.isGone()) {
    return true;
  }
  const status = getHttpStatusFromPushError(err);
  return status === 404 || status === 410;
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Méthode non autorisée.' }), {
      status: 405,
      headers: jsonHeaders,
    });
  }

  const expectedSecret = Deno.env.get('PUSH_WEBHOOK_SECRET')?.trim() || '';
  const providedSecret = req.headers.get('x-push-webhook-secret')?.trim() || '';

  if (
    !expectedSecret ||
    !providedSecret ||
    !constantTimeEqual(providedSecret, expectedSecret)
  ) {
    return new Response(JSON.stringify({ error: 'Accès non autorisé.' }), {
      status: 401,
      headers: jsonHeaders,
    });
  }

  try {
    let body: NotificationWebhookPayload;
    try {
      body = (await req.json()) as NotificationWebhookPayload;
    } catch {
      return new Response(
        JSON.stringify({ error: 'Corps JSON invalide.' }),
        { status: 400, headers: jsonHeaders }
      );
    }

    if (!body || typeof body !== 'object') {
      return new Response(
        JSON.stringify({ error: 'Payload JSON invalide.' }),
        { status: 400, headers: jsonHeaders }
      );
    }

    const isWebhookEnvelope =
      body.type !== undefined ||
      body.table !== undefined ||
      body.schema !== undefined ||
      body.record !== undefined;

    if (isWebhookEnvelope) {
      const schemaName = body.schema ?? 'public';
      if (
        body.type !== 'INSERT' ||
        body.table !== 'notifications' ||
        schemaName !== 'public' ||
        !body.record ||
        typeof body.record !== 'object'
      ) {
        return new Response(
          JSON.stringify({
            success: true,
            ignored: true,
            reason: 'Événement non-INSERT sur public.notifications ignoré.',
          }),
          { status: 200, headers: jsonHeaders }
        );
      }
    }

    const record: NotificationRecordPayload = body.record ?? body;

    // Ignorer toute notification déjà marquée comme lue.
    if (
      record.read_at !== null &&
      record.read_at !== undefined &&
      String(record.read_at).trim() !== ''
    ) {
      return new Response(
        JSON.stringify({
          success: true,
          ignored: true,
          reason: 'Notification déjà lue.',
        }),
        { status: 200, headers: jsonHeaders }
      );
    }

    const userId = typeof record.user_id === 'string' ? record.user_id.trim() : '';
    if (!userId || !UUID_REGEX.test(userId)) {
      return new Response(
        JSON.stringify({ error: 'Champ user_id absent ou UUID invalide.' }),
        { status: 400, headers: jsonHeaders }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')?.trim() ?? '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')?.trim() ?? '';
    if (!supabaseUrl || !serviceRoleKey) {
      throw new Error('Configuration Supabase Edge Function incomplète.');
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);

    const { data: subscriptions, error: fetchError } = await supabaseAdmin
      .from('push_subscriptions')
      .select('id, endpoint, p256dh, auth')
      .eq('user_id', userId);

    if (fetchError) {
      throw new Error(
        `Lecture push_subscriptions impossible: ${fetchError.message}`
      );
    }

    if (!subscriptions || subscriptions.length === 0) {
      return new Response(
        JSON.stringify({ success: true, sent: 0, removed: 0 }),
        { status: 200, headers: jsonHeaders }
      );
    }

    const appServer = await getApplicationServer();
    const payload = buildSafePushPayload(
      record.notification_type,
      record.related_id
    );

    const expiredIds: string[] = [];
    let sentCount = 0;

    await Promise.all(
      (subscriptions as PushSubscriptionRow[]).map(async (subRow) => {
        try {
          const subscriber = appServer.subscribe({
            endpoint: subRow.endpoint,
            keys: {
              p256dh: subRow.p256dh,
              auth: subRow.auth,
            },
          });
          await subscriber.pushTextMessage(payload, { ttl: 86400 });
          sentCount += 1;
        } catch (err) {
          if (isSubscriptionGoneError(err)) {
            expiredIds.push(subRow.id);
          } else {
            const status = getHttpStatusFromPushError(err);
            console.error(
              'Échec envoi push pour abonnement:',
              subRow.id,
              status ?? 'unknown'
            );
          }
        }
      })
    );

    if (expiredIds.length > 0) {
      const { error: deleteError } = await supabaseAdmin
        .from('push_subscriptions')
        .delete()
        .in('id', expiredIds);
      if (deleteError) {
        console.error(
          'Suppression des abonnements expirés impossible:',
          deleteError.message
        );
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        sent: sentCount,
        removed: expiredIds.length,
      }),
      { status: 200, headers: jsonHeaders }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erreur interne';
    console.error('Erreur send-push-notification:', message);
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: jsonHeaders,
    });
  }
});
