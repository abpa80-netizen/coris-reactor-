import { useState } from 'react';
import { fr } from './fr';
import type { LanguageCode } from '../types/coris';

export function useTranslation() {
  const [language, setLanguage] = useState<LanguageCode>('fr');

  return {
    language,
    setLanguage,
    t: fr,
    availableLanguages: [
      { code: 'fr' as const, label: 'Français (Actif)', ready: true },
      { code: 'en' as const, label: 'English (Prévu étape ultérieure)', ready: false },
    ],
  };
}
