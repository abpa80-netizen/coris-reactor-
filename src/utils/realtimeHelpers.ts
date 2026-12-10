import type { NotificationItem, Conversation } from '../types/coris';

/**
 * Exécuteur asynchrone coalescé (single-flight + 1 relance en file) :
 * - Lance immédiatement la tâche si aucun appel n'est en cours.
 * - Si un ou plusieurs événements surviennent pendant l'exécution en cours,
 *   mémorise qu'une seule relance fraîche est nécessaire dès la fin de l'appel actif.
 * - Évite ainsi les rafales de requêtes redondantes et les courses entre réponses.
 */
export function createCoalescedAsyncRunner(
  task: () => Promise<void>
): () => Promise<void> {
  let inFlightPromise: Promise<void> | null = null;
  let pendingRerun = false;

  const runLoop = async (): Promise<void> => {
    try {
      do {
        pendingRerun = false;
        await task();
      } while (pendingRerun);
    } finally {
      inFlightPromise = null;
    }
  };

  return (): Promise<void> => {
    if (inFlightPromise) {
      pendingRerun = true;
      return inFlightPromise;
    }
    inFlightPromise = runLoop();
    return inFlightPromise;
  };
}

export interface DatabaseNotificationRow {
  id: string;
  title: string;
  body: string;
  notification_type?: string | null;
  related_id?: string | null;
  read_at?: string | null;
  created_at: string;
}

export function mapDatabaseNotificationRow(
  row: DatabaseNotificationRow
): NotificationItem {
  const targetModule: NotificationItem['targetModule'] =
    row.notification_type === 'message'
      ? 'messaging'
      : row.notification_type === 'exchange_request'
        ? 'my-offers'
        : row.notification_type === 'transaction' ||
            row.notification_type === 'escrow'
          ? 'transactions'
          : 'menu';

  return {
    id: row.id,
    title: row.title,
    description: row.body,
    timestamp: new Date(row.created_at).toLocaleString('fr-FR'),
    read: Boolean(row.read_at),
    targetModule,
  };
}

export function mergePersistedNotifications(
  persisted: NotificationItem[],
  previous: NotificationItem[]
): NotificationItem[] {
  const persistedIds = new Set(persisted.map((item) => item.id));
  const ephemeralLocal = previous.filter(
    (item) => item.id.startsWith('notif-') && !persistedIds.has(item.id)
  );
  return [...persisted, ...ephemeralLocal];
}

export function sortConversationsByNewest(
  entries: Array<{ conversation: Conversation; sortTimestampMs: number }>
): Conversation[] {
  return [...entries]
    .sort((a, b) => b.sortTimestampMs - a.sortTimestampMs)
    .map((entry) => entry.conversation);
}
