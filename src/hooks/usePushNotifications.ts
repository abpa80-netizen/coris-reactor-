import { useCallback, useEffect, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { usePWAInstall } from './usePWAInstall';
import {
  getCurrentNotificationPermission,
  getVapidPublicKey,
  isPushApiSupported,
  removePushSubscriptionFromSupabase,
  upsertPushSubscriptionInSupabase,
  urlBase64ToUint8Array,
} from '../utils/pushNotifications';

export interface UsePushNotificationsResult {
  isSupported: boolean;
  isConfigured: boolean;
  requiresStandaloneOnIOS: boolean;
  permission: NotificationPermission | 'unsupported';
  isSubscribed: boolean;
  loading: boolean;
  statusMessage: string | null;
  errorMessage: string | null;
  enablePush: () => Promise<boolean>;
  disablePush: () => Promise<boolean>;
  refreshStatus: () => Promise<void>;
}

/**
 * Compare la clé applicationServerKey d'un abonnement navigateur existant avec
 * la clé publique VAPID actuelle. Retourne `null` si la comparaison est impossible
 * (ex. option absente ou navigateur atypique) afin d'éviter toute résiliation à tort.
 */
export function compareApplicationServerKeys(
  existingKey: ArrayBuffer | null | undefined,
  expectedVapidPublicKey: string
): boolean | null {
  try {
    if (
      !existingKey ||
      !(existingKey instanceof ArrayBuffer) ||
      existingKey.byteLength === 0 ||
      !expectedVapidPublicKey
    ) {
      return null;
    }

    const existingBytes = new Uint8Array(existingKey);
    const expectedBytes = urlBase64ToUint8Array(expectedVapidPublicKey);
    if (existingBytes.length !== expectedBytes.length) {
      return false;
    }

    for (let i = 0; i < existingBytes.length; i += 1) {
      if (existingBytes[i] !== expectedBytes[i]) {
        return false;
      }
    }
    return true;
  } catch {
    return null;
  }
}

export function usePushNotifications({
  actorUserId,
  supabase,
}: {
  actorUserId: string | null;
  supabase: SupabaseClient | null;
}): UsePushNotificationsResult {
  const { isIOS, isInstalled } = usePWAInstall();
  const isSupported = isPushApiSupported();
  const vapidPublicKey = getVapidPublicKey();
  const isConfigured = Boolean(vapidPublicKey);
  const requiresStandaloneOnIOS = Boolean(isIOS && !isInstalled);

  const [permission, setPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => getCurrentNotificationPermission());
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const refreshStatus = useCallback(async () => {
    setPermission(getCurrentNotificationPermission());

    if (!isSupported || !('serviceWorker' in navigator)) {
      setIsSubscribed(false);
      return;
    }

    try {
      const registration = await navigator.serviceWorker.getRegistration();
      let existing: PushSubscription | null | undefined =
        await registration?.pushManager?.getSubscription();

      if (
        actorUserId &&
        supabase &&
        existing &&
        isConfigured &&
        Notification.permission === 'granted' &&
        navigator.onLine &&
        registration
      ) {
        const keyMatches = compareApplicationServerKeys(
          existing.options?.applicationServerKey,
          vapidPublicKey
        );

        if (keyMatches === false) {
          try {
            const oldEndpoint = existing.endpoint;
            const unsubscribed = await existing.unsubscribe();
            if (unsubscribed) {
              existing = null;
              await removePushSubscriptionFromSupabase(
                supabase,
                oldEndpoint
              ).catch(() => undefined);
              existing = await registration.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
              });
              setErrorMessage(null);
            }
          } catch (rotationErr) {
            setStatusMessage(null);
            setErrorMessage(
              'La clé de notification a été mise à jour, mais la réactivation automatique a échoué sur cet appareil. Appuyez sur « Activer les notifications » pour réessayer.'
            );
            if (import.meta.env?.DEV) {
              console.warn(
                '[CORIS Push] Rotation VAPID différée:',
                rotationErr
              );
            }
          }
        }
      }

      const hasBrowserSub = Boolean(existing);
      setIsSubscribed(Boolean(actorUserId && hasBrowserSub));

      if (
        actorUserId &&
        supabase &&
        existing &&
        Notification.permission === 'granted'
      ) {
        const synced = await upsertPushSubscriptionInSupabase(
          supabase,
          existing
        );
        if (!synced.ok && import.meta.env?.DEV) {
          console.warn(
            '[CORIS Push] Synchronisation initiale push_subscriptions en attente:',
            synced.error
          );
        }
      }
    } catch {
      setIsSubscribed(false);
    }
  }, [actorUserId, isConfigured, isSupported, supabase, vapidPublicKey]);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }

    const handleServiceWorkerMessage = (event: MessageEvent) => {
      if (event.data?.type !== 'CORIS_PUSH_SUBSCRIPTION_CHANGED') return;
      if (!actorUserId || !supabase || !event.data?.subscription) return;

      void upsertPushSubscriptionInSupabase(
        supabase,
        event.data.subscription as PushSubscriptionJSON
      ).then((res) => {
        if (res.ok) {
          setIsSubscribed(true);
        }
      });
    };

    navigator.serviceWorker.addEventListener(
      'message',
      handleServiceWorkerMessage
    );
    return () => {
      navigator.serviceWorker.removeEventListener(
        'message',
        handleServiceWorkerMessage
      );
    };
  }, [actorUserId, supabase]);

  const enablePush = useCallback(async (): Promise<boolean> => {
    setErrorMessage(null);
    setStatusMessage(null);

    if (!actorUserId || !supabase) {
      setErrorMessage(
        'Connectez-vous à votre compte CORIS REACTOR pour activer les notifications push.'
      );
      return false;
    }

    if (requiresStandaloneOnIOS) {
      setErrorMessage(
        'Sur iPhone et iPad (iOS 16.4+), ajoutez d’abord CORIS REACTOR à l’écran d’accueil depuis Safari avant d’activer les notifications push.'
      );
      return false;
    }

    if (!isSupported) {
      setErrorMessage(
        'Ce navigateur ne prend pas en charge les notifications Web Push.'
      );
      return false;
    }

    if (!isConfigured) {
      setErrorMessage(
        'La clé publique VAPID (VITE_VAPID_PUBLIC_KEY) n’est pas encore configurée.'
      );
      return false;
    }

    setLoading(true);
    try {
      // Demande la permission uniquement suite à un clic volontaire de l'utilisateur.
      const nextPermission = await Notification.requestPermission();
      setPermission(nextPermission);

      if (nextPermission !== 'granted') {
        setIsSubscribed(false);
        setErrorMessage(
          nextPermission === 'denied'
            ? 'Les notifications sont bloquées dans les réglages de votre navigateur pour ce site.'
            : 'Autorisation non accordée pour les notifications push.'
        );
        return false;
      }

      const registration = await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();

      if (subscription) {
        const keyMatches = compareApplicationServerKeys(
          subscription.options?.applicationServerKey,
          vapidPublicKey
        );

        // Si la comparaison confirme explicitement une divergence de clé VAPID,
        // on résilie proprement l'ancien abonnement avant de recréer le nouveau.
        if (keyMatches === false) {
          const oldEndpoint = subscription.endpoint;
          const unsubscribed = await subscription.unsubscribe();
          if (unsubscribed) {
            await removePushSubscriptionFromSupabase(
              supabase,
              oldEndpoint
            ).catch(() => undefined);
            subscription = null;
          }
        }
      }

      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
        });
      }

      const saved = await upsertPushSubscriptionInSupabase(
        supabase,
        subscription
      );
      if (!saved.ok) {
        setErrorMessage(
          'Impossible d’enregistrer cet appareil dans Supabase. Vérifiez que la table push_subscriptions est déployée.'
        );
        return false;
      }

      setIsSubscribed(true);
      setStatusMessage(
        'Notifications push activées sur cet appareil (même lorsque l’application est fermée).'
      );
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setErrorMessage(
        msg
          ? `Activation push impossible : ${msg}`
          : 'Impossible d’activer les notifications push sur cet appareil.'
      );
      return false;
    } finally {
      setLoading(false);
    }
  }, [
    actorUserId,
    isConfigured,
    isSupported,
    requiresStandaloneOnIOS,
    supabase,
    vapidPublicKey,
  ]);

  const disablePush = useCallback(async (): Promise<boolean> => {
    setErrorMessage(null);
    setStatusMessage(null);
    setLoading(true);

    try {
      if ('serviceWorker' in navigator) {
        const registration = await navigator.serviceWorker.getRegistration();
        const existing = await registration?.pushManager?.getSubscription();
        if (existing) {
          if (supabase && actorUserId) {
            await removePushSubscriptionFromSupabase(
              supabase,
              existing.endpoint
            );
          }
          await existing.unsubscribe();
        }
      }

      setIsSubscribed(false);
      setStatusMessage(
        'Notifications push désactivées pour votre compte sur cet appareil.'
      );
      return true;
    } catch {
      setErrorMessage(
        'Impossible de désactiver complètement l’abonnement push sur cet appareil.'
      );
      return false;
    } finally {
      setLoading(false);
    }
  }, [actorUserId, supabase]);

  return {
    isSupported,
    isConfigured,
    requiresStandaloneOnIOS,
    permission,
    isSubscribed,
    loading,
    statusMessage,
    errorMessage,
    enablePush,
    disablePush,
    refreshStatus,
  };
}
