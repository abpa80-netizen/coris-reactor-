export const fr = {
  brand: {
    name: 'CORIS REACTOR',
    shortName: 'CORIS',
    subName: 'REACTOR',
    tagline: 'Connecter. Échanger. Développer.',
    positioning:
      'Plateforme de mise en relation et de coordination P2P autour des unités Reactor, MLC et des devises externes.',
  },
  nav: {
    groups: {
      overview: 'Espace principal',
      operations: 'Opérations P2P',
      network: 'Confiance et réseau',
      governance: 'Gouvernance',
    },
    items: {
      dashboard: 'Tableau de bord',
      marketplace: 'Marché P2P',
      publish: 'Publier une offre',
      'my-offers': 'Mes offres',
      transactions: 'Mes échanges',
      messaging: 'Messagerie',
      account: 'Mon compte',
      profile: 'Mon compte',
      menu: 'Menu principal',
      intermediaries: 'Intermédiaires',
      disputes: 'Coordination',
      admin: 'Administration',
    },
  },
  common: {
    demoBadge: 'Jeu de données de démonstration (Étape 1)',
    demoNotice:
      'Les données affichées sont des données de démonstration locales. La connexion Supabase et la persistance serveur seront activées à l’étape 2.',
    searchPlaceholder: 'Rechercher par référence, pays, actif ou membre...',
    resetFilters: 'Réinitialiser',
    cancel: 'Annuler',
    save: 'Enregistrer',
    confirm: 'Confirmer',
    close: 'Fermer',
    viewDetails: 'Voir les détails',
    contactMember: 'Contacter le membre',
  },
  rules: {
    nonCustodialNotice:
      'CORIS REACTOR est une plateforme de mise en relation et de coordination. Les transferts sont effectués en dehors de la plateforme. Aucune vérification automatique on-chain ni détention directe par la plateforme n’est effectuée.',
    declarativeProofNotice:
      'Preuve purement déclarative : le réseau, le montant, le destinataire et le TXID éventuel ne sont jamais vérifiés automatiquement sur la blockchain par CORIS REACTOR.',
    escrowConsentNotice:
      'Le séquestre facultatif nécessite l’accord explicite du vendeur avant activation. Seuls les intermédiaires disposant d’une autorisation légale vérifiée dans le pays concerné peuvent conserver des fonds.',
  },
} as const;

export type TranslationDictionary = typeof fr;
