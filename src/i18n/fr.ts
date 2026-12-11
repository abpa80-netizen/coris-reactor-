export const fr = {
  brand: {
    name: 'CORIS REACTOR',
    shortName: 'CORIS',
    subName: 'REACTOR',
    tagline: 'Connecter les membres. Faciliter les échanges. Dynamiser les écosystèmes.',
    positioning:
      'La plateforme dédiée aux échanges de crédits internes des start-up.',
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
      menu: 'Menu principal',
      intermediaries: 'Intermédiaires',
    },
  },
  common: {
    demoBadge: 'Données de démonstration',
    demoNotice:
      'Certaines informations peuvent être présentées à titre illustratif. Les opérations et les données de compte disponibles sont celles enregistrées dans votre espace membre.',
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
      'CORIS REACTOR facilite la mise en relation entre membres d’écosystèmes de start-up afin de rechercher des contreparties et de coordonner leurs échanges de crédits internes. La plateforme ne détient pas les crédits et n’exécute pas les transferts entre les comptes des participants.',
    declarativeProofNotice:
      'Les justificatifs et références de transfert éventuellement communiqués par les participants sont déclaratifs. CORIS REACTOR ne vérifie pas automatiquement les opérations sur les réseaux blockchain.',
    escrowConsentNotice:
      'Le service de séquestre est facultatif. Il ne peut être envisagé qu’avec l’accord explicite des deux participants et l’intervention d’un prestataire disposant des autorisations légales requises dans le pays concerné. CORIS REACTOR ne reçoit, ne conserve et ne transfère aucun fonds.',
  },
} as const;

export type TranslationDictionary = typeof fr;
