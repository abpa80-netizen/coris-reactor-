import type { SupabaseClient } from '@supabase/supabase-js';

export interface SerializedPushSubscription {
  endpoint: string;
  p256dh: string;
  auth: string;
}

export function getVapidPublicKey(): string {
  const raw =
    typeof import.meta.env?.VITE_VAPID_PUBLIC_KEY === 'string'
      ? import.meta.env.VITE_VAPID_PUBLIC_KEY.trim()
      : '';
  // Ignore les valeurs factices d'exemple non remplacées
  if (!raw || raw.includes('a_remplacer')) {
    return '';
  }
  return raw;
}

export function isPushApiSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    'Notification' in window &&
    'serviceWorker' in navigator &&
    'PushManager' in window
  );
}

export function getCurrentNotificationPermission():
  | NotificationPermission
  | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export function urlBase64ToUint8Array(
  base64String: string
): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, '+')
    .replace(/_/g, '/');

  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);

  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function extractSubscriptionKeys(
  subscription: PushSubscription | PushSubscriptionJSON
): SerializedPushSubscription | null {
  const json =
    typeof (subscription as PushSubscription).toJSON === 'function'
      ? (subscription as PushSubscription).toJSON()
      : (subscription as PushSubscriptionJSON);

  const endpoint = typeof json.endpoint === 'string' ? json.endpoint.trim() : '';
  const p256dh =
    typeof json.keys?.p256dh === 'string' ? json.keys.p256dh.trim() : '';
  const auth = typeof json.keys?.auth === 'string' ? json.keys.auth.trim() : '';

  if (!endpoint || !p256dh || !auth) {
    return null;
  }

  return { endpoint, p256dh, auth };
}

export function getPushDeviceLabel(): string {
  if (typeof window === 'undefined') return 'Appareil web';
  const ua = window.navigator.userAgent.toLowerCase();
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true;

  let os = 'Ordinateur';
  if (/iphone|ipad|ipod/.test(ua)) {
    os = 'iOS';
  } else if (/android/.test(ua)) {
    os = 'Android';
  }

  let browser = 'Navigateur';
  if (/samsungbrowser/.test(ua)) {
    browser = 'Samsung Internet';
  } else if (/edg/.test(ua)) {
    browser = 'Edge';
  } else if (/firefox|fxios/.test(ua)) {
    browser = 'Firefox';
  } else if (/chrome|crios/.test(ua)) {
    browser = 'Chrome';
  } else if (/safari/.test(ua)) {
    browser = 'Safari';
  }

  return isStandalone ? `${os} · ${browser} (PWA)` : `${os} · ${browser}`;
}

export async function upsertPushSubscriptionInSupabase(
  client: SupabaseClient,
  subscription: PushSubscription | PushSubscriptionJSON
): Promise<{ ok: boolean; error?: string }> {
  const extracted = extractSubscriptionKeys(subscription);
  if (!extracted) {
    return {
      ok: false,
      error: 'Abonnement push navigateur incomplet (clés absentes).',
    };
  }

  const { error } = await client.rpc('upsert_push_subscription', {
    p_endpoint: extracted.endpoint,
    p_p256dh: extracted.p256dh,
    p_auth: extracted.auth,
    p_device_label: getPushDeviceLabel(),
  });

  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

export async function removePushSubscriptionFromSupabase(
  client: SupabaseClient,
  endpoint: string
): Promise<{ ok: boolean; error?: string }> {
  const cleanEndpoint = endpoint.trim();
  if (!cleanEndpoint) return { ok: true };

  const { error } = await client.rpc('delete_push_subscription', {
    p_endpoint: cleanEndpoint,
  });

  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

/**
 * Résilie immédiatement l'abonnement push local du navigateur puis supprime
 * l'endpoint correspondant dans Supabase lors de la déconnexion afin d'éviter
 * qu'un autre compte sur le même appareil ne reçoive les notifications de l'ancien compte.
 */
export async function cleanupPushOnLogout(
  client: SupabaseClient | null
): Promise<void> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return;
  }

  try {
    const registration = await navigator.serviceWorker.getRegistration();
    const existing = await registration?.pushManager?.getSubscription();
    if (!existing) return;

    const endpoint = existing.endpoint;

    // Résilier d'abord l'abonnement navigateur sans attendre la réponse réseau Supabase.
    await existing.unsubscribe().catch(() => undefined);

    if (client && endpoint) {
      await removePushSubscriptionFromSupabase(client, endpoint).catch(
        () => undefined
      );
    }
  } catch {
    // Le nettoyage push ne doit jamais bloquer la déconnexion de l'utilisateur.
  }
}
