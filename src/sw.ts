import { CacheableResponsePlugin } from 'workbox-cacheable-response';
import { clientsClaim } from 'workbox-core';
import { ExpirationPlugin } from 'workbox-expiration';
import {
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  precacheAndRoute,
  type PrecacheEntry,
} from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { CacheFirst, NetworkOnly } from 'workbox-strategies';

type AllowedPushTargetModule =
  | 'dashboard'
  | 'my-offers'
  | 'transactions'
  | 'messaging'
  | 'menu';

interface PushDataPayload {
  title?: string;
  body?: string;
  notificationType?: string;
  notification_type?: string;
  targetModule?: string;
  relatedId?: string;
  related_id?: string;
  tag?: string;
}

interface SwWindowClient {
  id: string;
  url: string;
  focused?: boolean;
  visibilityState?: string;
  focus: () => Promise<SwWindowClient>;
  postMessage: (message: unknown) => void;
}

interface SwExtendableEvent extends Event {
  waitUntil: (promise: Promise<unknown>) => void;
}

interface SwPushEvent extends SwExtendableEvent {
  data: {
    json: () => unknown;
    text: () => string;
  } | null;
}

interface SwNotificationEvent extends SwExtendableEvent {
  notification: {
    data?: {
      targetModule?: AllowedPushTargetModule;
      relatedId?: string | null;
      url?: string;
    };
    close: () => void;
  };
}

interface SwPushSubscriptionChangeEvent extends SwExtendableEvent {
  oldSubscription?: PushSubscription;
  newSubscription?: PushSubscription;
}

interface CorisServiceWorkerGlobalScope {
  __WB_MANIFEST: Array<PrecacheEntry | string>;
  location: Location;
  skipWaiting: () => Promise<void>;
  registration: ServiceWorkerRegistration & {
    showNotification: (
      title: string,
      options?: NotificationOptions & { renotify?: boolean }
    ) => Promise<void>;
  };
  clients: {
    matchAll: (options?: {
      type?: 'window' | 'worker' | 'sharedworker' | 'all';
      includeUncontrolled?: boolean;
    }) => Promise<SwWindowClient[]>;
    openWindow: (url: string) => Promise<SwWindowClient | null>;
  };
  addEventListener: (
    type: string,
    listener: (event: any) => void
  ) => void;
}

const swSelf = self as unknown as CorisServiceWorkerGlobalScope;

void swSelf.skipWaiting();
clientsClaim();
cleanupOutdatedCaches();

const manifestEntries =
  (self as unknown as CorisServiceWorkerGlobalScope).__WB_MANIFEST || [];
precacheAndRoute(manifestEntries);

const hasPrecachedIndex = manifestEntries.some((entry) =>
  typeof entry === 'string'
    ? entry === 'index.html' || entry === '/index.html'
    : entry.url === 'index.html' || entry.url === '/index.html'
);

if (hasPrecachedIndex) {
  registerRoute(
    new NavigationRoute(createHandlerBoundToURL('index.html'), {
      allowlist: [/^\/(\?.*)?$/],
      denylist: [
        /^\/api\//,
        /^\/auth\//,
        /^\/rest\//,
        /^\/realtime\//,
        /^\/functions\//,
        /^\/storage\//,
      ],
    })
  );
}

// Exclut strictement Supabase (Auth, REST, Realtime, Functions, Storage) et /api/* de tout cache.
const isExcludedNetworkOnlyUrl = ({ url }: { url: URL }) =>
  url.hostname.endsWith('.supabase.co') ||
  url.hostname.endsWith('.supabase.in') ||
  url.pathname.startsWith('/api/') ||
  url.pathname.startsWith('/auth/') ||
  url.pathname.startsWith('/rest/') ||
  url.pathname.startsWith('/realtime/') ||
  url.pathname.startsWith('/functions/') ||
  url.pathname.startsWith('/storage/');

const networkOnlyHandler = new NetworkOnly();
registerRoute(isExcludedNetworkOnlyUrl, networkOnlyHandler, 'GET');
registerRoute(isExcludedNetworkOnlyUrl, networkOnlyHandler, 'POST');
registerRoute(isExcludedNetworkOnlyUrl, networkOnlyHandler, 'PUT');
registerRoute(isExcludedNetworkOnlyUrl, networkOnlyHandler, 'PATCH');
registerRoute(isExcludedNetworkOnlyUrl, networkOnlyHandler, 'DELETE');

registerRoute(
  /^https:\/\/fonts\.googleapis\.com\/.*/i,
  new CacheFirst({
    cacheName: 'google-fonts-cache',
    plugins: [
      new ExpirationPlugin({
        maxEntries: 10,
        maxAgeSeconds: 60 * 60 * 24 * 365,
      }),
      new CacheableResponsePlugin({
        statuses: [0, 200],
      }),
    ],
  }),
  'GET'
);

registerRoute(
  /^https:\/\/fonts\.gstatic\.com\/.*/i,
  new CacheFirst({
    cacheName: 'gstatic-fonts-cache',
    plugins: [
      new ExpirationPlugin({
        maxEntries: 10,
        maxAgeSeconds: 60 * 60 * 24 * 365,
      }),
      new CacheableResponsePlugin({
        statuses: [0, 200],
      }),
    ],
  }),
  'GET'
);

function normalizeTargetModule(
  rawType?: string,
  rawTarget?: string
): AllowedPushTargetModule {
  if (
    rawTarget === 'messaging' ||
    rawTarget === 'my-offers' ||
    rawTarget === 'transactions' ||
    rawTarget === 'menu' ||
    rawTarget === 'dashboard'
  ) {
    return rawTarget;
  }

  switch (rawType) {
    case 'message':
      return 'messaging';
    case 'exchange_request':
      return 'my-offers';
    case 'transaction':
    case 'escrow':
      return 'transactions';
    default:
      return 'menu';
  }
}

/**
 * Garantit qu'aucune donnée sensible (montant, numéro, contenu de message, coordonnées)
 * n'apparaît sur l'écran verrouillé, quel que soit le payload reçu.
 */
function buildDiscreetNotificationContent(rawPayload: PushDataPayload | null): {
  title: string;
  body: string;
  targetModule: AllowedPushTargetModule;
  relatedId: string | null;
  tag: string;
} {
  const notifType =
    rawPayload?.notificationType || rawPayload?.notification_type || 'general';
  const targetModule = normalizeTargetModule(
    notifType,
    rawPayload?.targetModule
  );
  const relatedId =
    typeof rawPayload?.relatedId === 'string'
      ? rawPayload.relatedId
      : typeof rawPayload?.related_id === 'string'
        ? rawPayload.related_id
        : null;

  let defaultTitle = 'CORIS REACTOR';
  let defaultBody =
    'Vous avez une nouvelle notification. Ouvrez CORIS REACTOR pour la consulter.';

  if (notifType === 'message') {
    defaultTitle = 'CORIS REACTOR · Nouveau message';
    defaultBody =
      'Vous avez reçu un nouveau message privé. Ouvrez l’application pour le lire.';
  } else if (notifType === 'exchange_request') {
    defaultTitle = 'CORIS REACTOR · Demande P2P';
    defaultBody =
      'Nouvelle activité concernant une demande d’échange P2P.';
  } else if (notifType === 'transaction' || notifType === 'escrow') {
    defaultTitle = 'CORIS REACTOR · Suivi d’échange';
    defaultBody =
      'Mise à jour importante sur l’un de vos échanges P2P.';
  }

  const tag =
    typeof rawPayload?.tag === 'string' && rawPayload.tag.trim()
      ? rawPayload.tag.trim().slice(0, 64)
      : `coris-${notifType}-${relatedId || 'general'}`;

  return {
    title: defaultTitle,
    body: defaultBody,
    targetModule,
    relatedId,
    tag,
  };
}

swSelf.addEventListener('push', (event: SwPushEvent) => {
  let parsed: PushDataPayload | null = null;
  if (event.data) {
    try {
      const candidate = event.data.json();
      if (candidate && typeof candidate === 'object') {
        parsed = candidate as PushDataPayload;
      }
    } catch {
      parsed = null;
    }
  }

  const content = buildDiscreetNotificationContent(parsed);
  const safeUrl =
    content.targetModule === 'dashboard'
      ? '/'
      : `/?module=${encodeURIComponent(content.targetModule)}`;

  event.waitUntil(
    swSelf.registration.showNotification(content.title, {
      body: content.body,
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      tag: content.tag,
      renotify: true,
      data: {
        targetModule: content.targetModule,
        relatedId: content.relatedId,
        url: safeUrl,
      },
    })
  );
});

swSelf.addEventListener('notificationclick', (event: SwNotificationEvent) => {
  event.notification.close();

  const data = event.notification.data;
  const targetModule = normalizeTargetModule(undefined, data?.targetModule);
  const relatedId = typeof data?.relatedId === 'string' ? data.relatedId : null;
  const targetUrl =
    targetModule === 'dashboard'
      ? '/'
      : `/?module=${encodeURIComponent(targetModule)}`;

  event.waitUntil(
    (async () => {
      const windowClients = await swSelf.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });

      const sameOriginClient = windowClients.find((client) => {
        try {
          return new URL(client.url).origin === swSelf.location.origin;
        } catch {
          return false;
        }
      });

      if (sameOriginClient) {
        await sameOriginClient.focus();
        sameOriginClient.postMessage({
          type: 'CORIS_PUSH_NAVIGATE',
          module: targetModule,
          relatedId,
        });
        return;
      }

      await swSelf.clients.openWindow(targetUrl);
    })()
  );
});

swSelf.addEventListener(
  'pushsubscriptionchange',
  (event: SwPushSubscriptionChangeEvent) => {
    event.waitUntil(
      (async () => {
        const applicationServerKey =
          event.oldSubscription?.options?.applicationServerKey;
        if (!applicationServerKey) return;

        try {
          const newSubscription =
            event.newSubscription ||
            (await swSelf.registration.pushManager.subscribe({
              userVisibleOnly: true,
              applicationServerKey,
            }));

          const windowClients = await swSelf.clients.matchAll({
            type: 'window',
            includeUncontrolled: true,
          });
          for (const client of windowClients) {
            client.postMessage({
              type: 'CORIS_PUSH_SUBSCRIPTION_CHANGED',
              subscription: newSubscription.toJSON(),
            });
          }
        } catch {
          // La resynchronisation sera reprise automatiquement lors de la prochaine ouverture authentifiée.
        }
      })()
    );
  }
);
