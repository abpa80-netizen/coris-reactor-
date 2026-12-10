import React from 'react';
import { Bell, BellOff, CheckCircle2, Lock, Smartphone } from 'lucide-react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import type { UsePushNotificationsResult } from '../../hooks/usePushNotifications';

interface PushNotificationSettingsProps {
  pushState: UsePushNotificationsResult;
  isAuthenticated: boolean;
  variant?: 'card' | 'compact';
}

export const PushNotificationSettings: React.FC<
  PushNotificationSettingsProps
> = ({ pushState, isAuthenticated, variant = 'card' }) => {
  const {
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
  } = pushState;

  const renderStatusText = () => {
    if (!isAuthenticated) {
      return 'Connectez-vous à votre compte membre pour recevoir des notifications push sur cet appareil.';
    }
    if (requiresStandaloneOnIOS) {
      return 'Sur iPhone et iPad (iOS 16.4+), installez d’abord CORIS REACTOR sur votre écran d’accueil via Safari (Partager → Sur l’écran d’accueil), puis ouvrez l’application installée pour activer les notifications push.';
    }
    if (!isSupported) {
      return 'Ce navigateur ne prend pas en charge les notifications Web Push (ex. navigateur intégré). Ouvrez CORIS REACTOR dans Chrome sur Android ou dans Safari installé sur iOS.';
    }
    if (!isConfigured) {
      return 'Le module Web Push est prêt côté application, mais la clé publique VAPID (VITE_VAPID_PUBLIC_KEY) reste à configurer.';
    }
    if (permission === 'denied') {
      return 'Les notifications sont actuellement bloquées par votre navigateur. Autorisez-les dans les paramètres du site puis réessayez.';
    }
    if (isSubscribed) {
      return 'Cet appareil recevra les alertes importantes (nouvelle demande P2P, message privé, mise à jour d’échange), même lorsque CORIS REACTOR est fermé.';
    }
    return 'Recevez une alerte sur cet appareil dès qu’une demande P2P, un nouveau message ou une mise à jour importante arrive, même lorsque l’application est fermée.';
  };

  const canEnable =
    isAuthenticated &&
    isSupported &&
    !requiresStandaloneOnIOS &&
    isConfigured &&
    permission !== 'denied';

  const content = (
    <div className="space-y-3" data-testid="push-notification-settings">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            {isSubscribed ? (
              <Bell className="w-4 h-4 text-[#2DD4BF] shrink-0" aria-hidden="true" />
            ) : (
              <Smartphone
                className="w-4 h-4 text-[#E6C776] shrink-0"
                aria-hidden="true"
              />
            )}
            <span>
              {isSubscribed
                ? 'Notifications push actives sur cet appareil'
                : 'Notifications push sur mobile et ordinateur'}
            </span>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            {renderStatusText()}
          </p>
        </div>

        <div className="shrink-0 flex items-center gap-2">
          {isSubscribed ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={loading}
              icon={<BellOff className="w-3.5 h-3.5" />}
              onClick={() => void disablePush()}
            >
              {loading ? 'Désactivation…' : 'Désactiver'}
            </Button>
          ) : (
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={loading || !canEnable}
              icon={<Bell className="w-3.5 h-3.5" />}
              onClick={() => void enablePush()}
            >
              {loading ? 'Activation…' : 'Activer les notifications'}
            </Button>
          )}
        </div>
      </div>

      <div className="p-2.5 rounded-xl bg-[#060E1F] border border-white/10 text-[11px] text-slate-300 flex items-start gap-2">
        <Lock className="w-3.5 h-3.5 text-[#5EEAD4] shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          Par confidentialité, les notifications affichées sur l’écran verrouillé restent sobres et n’exposent jamais de montant, de coordonnée ni de contenu de message privé.
        </span>
      </div>

      {statusMessage && (
        <p
          role="status"
          className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-xs text-emerald-200 flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-300" />
          <span>{statusMessage}</span>
        </p>
      )}

      {errorMessage && (
        <p
          role="alert"
          className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-400/35 text-xs text-amber-200"
        >
          {errorMessage}
        </p>
      )}
    </div>
  );

  if (variant === 'compact') {
    return (
      <div className="p-4 rounded-2xl bg-[#0B1830] border border-[#D4AF37]/25">
        {content}
      </div>
    );
  }

  return (
    <Card
      title="Notifications push sur cet appareil"
      subtitle="Alertes en arrière-plan et application fermée (sans impact sur les e-mails Resend ni le temps réel)"
    >
      {content}
    </Card>
  );
};
