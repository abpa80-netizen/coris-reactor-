import { useEffect, useState } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type PWAPlatformGuideType =
  | 'android-chrome'
  | 'android-other'
  | 'ios-safari'
  | 'desktop-chromium'
  | 'desktop-safari'
  | 'desktop-firefox'
  | 'other';

interface PWAStoreState {
  deferredPrompt: BeforeInstallPromptEvent | null;
  isInstalled: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  guideType: PWAPlatformGuideType;
}

function detectPlatformInfo(): {
  isInstalled: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  guideType: PWAPlatformGuideType;
} {
  if (typeof window === 'undefined') {
    return {
      isInstalled: false,
      isIOS: false,
      isAndroid: false,
      guideType: 'other',
    };
  }

  const standaloneMatch = window.matchMedia('(display-mode: standalone)').matches;
  const iosStandalone =
    (window.navigator as unknown as { standalone?: boolean }).standalone === true;
  const androidTwa =
    typeof document !== 'undefined' &&
    document.referrer.startsWith('android-app://');
  const isInstalled = Boolean(standaloneMatch || iosStandalone || androidTwa);

  const ua = window.navigator.userAgent || '';
  const uaLower = ua.toLowerCase();
  const isIOSDevice =
    /iphone|ipad|ipod/.test(uaLower) ||
    (/macintosh/.test(uaLower) && (window.navigator.maxTouchPoints || 0) > 1);
  const isAndroidDevice = /android/.test(uaLower);

  let guideType: PWAPlatformGuideType = 'other';
  if (isIOSDevice) {
    guideType = 'ios-safari';
  } else if (isAndroidDevice) {
    const isChromeLike =
      /chrome|crios|edga/.test(uaLower) &&
      !/samsungbrowser|firefox|fxios|opr\//.test(uaLower);
    guideType = isChromeLike ? 'android-chrome' : 'android-other';
  } else if (/firefox/.test(uaLower)) {
    guideType = 'desktop-firefox';
  } else if (/edg|chrome|chromium|opr\//.test(uaLower)) {
    guideType = 'desktop-chromium';
  } else if (/safari/.test(uaLower)) {
    guideType = 'desktop-safari';
  }

  return {
    isInstalled,
    isIOS: isIOSDevice,
    isAndroid: isAndroidDevice,
    guideType,
  };
}

let storeState: PWAStoreState = {
  deferredPrompt: null,
  ...detectPlatformInfo(),
};

const listeners = new Set<() => void>();
let initialized = false;

function notifyListeners() {
  for (const listener of listeners) {
    listener();
  }
}

function ensureStoreInitialized() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  const syncStandalone = () => {
    const info = detectPlatformInfo();
    if (
      storeState.isInstalled !== info.isInstalled ||
      storeState.guideType !== info.guideType
    ) {
      storeState = { ...storeState, ...info };
      notifyListeners();
    }
  };

  const standaloneQuery = window.matchMedia('(display-mode: standalone)');
  standaloneQuery.addEventListener?.('change', syncStandalone);

  window.addEventListener('beforeinstallprompt', (event: Event) => {
    event.preventDefault();
    storeState = {
      ...storeState,
      ...detectPlatformInfo(),
      deferredPrompt: event as BeforeInstallPromptEvent,
    };
    notifyListeners();
  });

  window.addEventListener('appinstalled', () => {
    storeState = {
      ...storeState,
      isInstalled: true,
      deferredPrompt: null,
    };
    notifyListeners();
  });
}

if (typeof window !== 'undefined') {
  ensureStoreInitialized();
}

export function usePWAInstall() {
  const [state, setState] = useState<PWAStoreState>(() => {
    ensureStoreInitialized();
    return storeState;
  });

  useEffect(() => {
    ensureStoreInitialized();
    const update = () => setState(storeState);
    listeners.add(update);
    update();
    return () => {
      listeners.delete(update);
    };
  }, []);

  const install = async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    const promptEvent = storeState.deferredPrompt;
    if (!promptEvent) {
      return 'unavailable';
    }
    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      if (outcome === 'accepted') {
        storeState = {
          ...storeState,
          isInstalled: true,
          deferredPrompt: null,
        };
      } else {
        // Chrome ne permet pas de réutiliser un même événement beforeinstallprompt après refus.
        storeState = {
          ...storeState,
          deferredPrompt: null,
        };
      }
      notifyListeners();
      return outcome;
    } catch {
      storeState = {
        ...storeState,
        deferredPrompt: null,
      };
      notifyListeners();
      return 'unavailable';
    }
  };

  return {
    isInstallable: Boolean(state.deferredPrompt),
    isInstalled: state.isInstalled,
    isIOS: state.isIOS,
    isAndroid: state.isAndroid,
    guideType: state.guideType,
    install,
  };
}
