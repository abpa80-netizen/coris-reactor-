/// <reference types="node" />
import assert from 'node:assert/strict';
import {
  acceptExchangeRequest,
  applyCompletedTransactionToOffers,
  applyDeclarativeProof,
  canCancelTransaction,
  canCreateExchangeRequest,
  canDeleteOffer,
  canReactivateOffer,
  canTransitionToCompleted,
  canUpdateOffer,
  cancelExchangeRequest,
  confirmPartyReceipt,
  createExchangeRequest,
  evaluateEscrowActivation,
  evaluateIntermediaryForEscrow,
  findEligibleEscrowIntermediary,
  getAuthorizedPartyForTransaction,
  getOfferOwnerId,
  getParticipantRoleInTransaction,
  grantPartyEscrowConsent,
  isOfferExpired,
  isOfferOwnedByUser,
  isPaymentMethodAllowedForOffer,
  isTransactionParticipant,
  rejectExchangeRequest,
  requestOrConfirmTransactionCancellation,
  resolveActorUserId,
  syncOffersPendingRequestsCount,
} from './transactionRules';
import {
  buildCompletedExchangesCountMap,
  getCompletedExchangesCountFromMap,
  getConfirmedCompletedExchangesCount,
  queryMarketplaceOffers,
  resolveAccessibleContactDisplay,
  toPublicMemberSummary,
} from './marketplaceQuery';
import {
  createLocalOffersRepository,
  parseP2PSearchQuery,
  processCorisBotMessage,
  searchP2POffers,
} from '../services/corisBotEngine';
import {
  createCoalescedAsyncRunner,
  mapDatabaseNotificationRow,
  mergePersistedNotifications,
  sortConversationsByNewest,
} from './realtimeHelpers';
import {
  DEMO_CURRENT_USER,
  DEMO_EXCHANGE_REQUESTS,
  DEMO_INTERMEDIARIES,
  DEMO_MEMBERS,
  DEMO_OFFERS,
  DEMO_TRANSACTIONS,
  PROTECTED_OFFER_CONTACT_DISPLAY,
  formatContactDisplay,
} from '../data/demoData';
import type {
  ContactPrivacy,
  Intermediary,
  Offer,
  PublicMemberSummary,
  Transaction,
  UserProfile,
} from '../types/coris';

async function runSecurityAndRulesTests(): Promise<void> {
  const p2pTx = DEMO_TRANSACTIONS.find((t) => t.id === 'tx-02')!;
  const escrowTx = DEMO_TRANSACTIONS.find((t) => t.id === 'tx-01')!;

  const p2pBuyerId = p2pTx.requesterId!; // demo-user-01
  const p2pSellerId = p2pTx.offerOwnerId!; // demo-user-02
  const escrowBuyerId = escrowTx.requesterId!; // demo-user-01
  const escrowSellerId = escrowTx.offerOwnerId!; // demo-user-02

  // 1. Côté autorisé, refus d'action pour le compte de l'autre partie, et rejet strict d'actingUserId vide/absent
  assert.equal(getAuthorizedPartyForTransaction(p2pTx, p2pBuyerId), 'buyer');
  assert.equal(getAuthorizedPartyForTransaction(p2pTx, p2pSellerId), 'seller');

  for (const invalidId of [undefined, null, '', '   '] as unknown as string[]) {
    assert.equal(getAuthorizedPartyForTransaction(p2pTx, invalidId), null);
    assert.equal(getParticipantRoleInTransaction(p2pTx, invalidId), null);
    assert.equal(isTransactionParticipant(p2pTx, invalidId), false);
    assert.equal(isOfferOwnedByUser(DEMO_OFFERS[0], invalidId), false);
    assert.equal(canCancelTransaction(p2pTx, invalidId).allowed, false);
    assert.equal(
      canReactivateOffer(DEMO_OFFERS[0], DEMO_TRANSACTIONS, invalidId).allowed,
      false
    );
    assert.equal(
      canDeleteOffer(DEMO_OFFERS[0], DEMO_TRANSACTIONS, invalidId).allowed,
      false
    );
    assert.equal(
      canCreateExchangeRequest(
        DEMO_OFFERS.find((o) => o.id === 'off-06')!,
        invalidId,
        [],
        DEMO_TRANSACTIONS
      ).allowed,
      false
    );
    const unauthConfirm = confirmPartyReceipt(
      p2pTx,
      'buyer',
      DEMO_INTERMEDIARIES,
      invalidId,
      '12:00'
    );
    assert.equal(unauthConfirm.buyerConfirmedReceipt, false);

    const unauthEscrow = grantPartyEscrowConsent(
      { ...escrowTx, buyerEscrowAccepted: false, sellerEscrowAccepted: false },
      'buyer',
      DEMO_INTERMEDIARIES,
      invalidId,
      '12:00'
    );
    assert.equal(unauthEscrow.buyerEscrowAccepted, false);

    const unauthProof = applyDeclarativeProof(
      p2pTx,
      {
        id: 'prf-unauth',
        declaredBy: p2pTx.buyerName,
        networkOrChannel: 'USDT (TRC20)',
        amountLabel: '650 USDT',
        recipientLabel: p2pTx.sellerName,
        declaredAt: '12:00',
      },
      DEMO_INTERMEDIARIES,
      invalidId,
      '12:00'
    );
    assert.equal(unauthProof.proofs.length, 0);
  }

  // Suppression de tout repli sur currentUserSide : même avec currentUserSide === 'sell',
  // seul offerOwnerId est autorisé côté vendeur, et un tiers reste bloqué.
  const spoofedSideTx: Transaction = { ...p2pTx, currentUserSide: 'sell' };
  assert.equal(getAuthorizedPartyForTransaction(spoofedSideTx, 'outsider-99'), null);
  assert.equal(getAuthorizedPartyForTransaction(spoofedSideTx, p2pBuyerId), 'buyer');

  // Tentative de confirmation vendeur en se faisant passer pour le vendeur alors qu'on agit en tant que buyerId -> refusée
  const spoofedSellerConfirm = confirmPartyReceipt(
    p2pTx,
    'seller',
    DEMO_INTERMEDIARIES,
    p2pBuyerId,
    '12:00'
  );
  assert.equal(spoofedSellerConfirm.sellerConfirmedReceipt, false);
  assert.equal(spoofedSellerConfirm.buyerConfirmedReceipt, false);
  assert.equal(spoofedSellerConfirm.status, 'awaiting_payment');

  // Tentative de consentement séquestre vendeur avec actingUserId = buyerId -> refusée
  const spoofedSellerEscrowConsent = grantPartyEscrowConsent(
    { ...escrowTx, buyerEscrowAccepted: false, sellerEscrowAccepted: false },
    'seller',
    DEMO_INTERMEDIARIES,
    escrowBuyerId,
    '12:01'
  );
  assert.equal(spoofedSellerEscrowConsent.sellerEscrowAccepted, false);
  assert.equal(spoofedSellerEscrowConsent.buyerEscrowAccepted, false);

  // Protection explicite lorsque offerOwnerId === requesterId (transaction corrompue)
  const corruptedSamePartyTx: Transaction = {
    ...p2pTx,
    offerOwnerId: 'demo-user-01',
    requesterId: 'demo-user-01',
  };
  assert.equal(
    getParticipantRoleInTransaction(corruptedSamePartyTx, 'demo-user-01'),
    null
  );
  assert.equal(
    getAuthorizedPartyForTransaction(corruptedSamePartyTx, 'demo-user-01'),
    null
  );
  assert.equal(
    canTransitionToCompleted(corruptedSamePartyTx, DEMO_INTERMEDIARIES).allowed,
    false
  );
  assert.equal(
    canCancelTransaction(corruptedSamePartyTx, 'demo-user-01').allowed,
    false
  );

  // Refus d'autorisation par homonyme (nom identique mais identifiant différent) ou usurpation de declaredByUserId
  const homonymId = 'homonym-user-999';
  assert.equal(getParticipantRoleInTransaction(p2pTx, homonymId), null);
  assert.equal(getAuthorizedPartyForTransaction(p2pTx, homonymId), null);
  const homonymProof = applyDeclarativeProof(
    p2pTx,
    {
      id: 'prf-homonym',
      declaredByUserId: homonymId,
      declaredBy: p2pTx.buyerName, // même nom que l'acheteur
      networkOrChannel: 'USDT (TRC20)',
      amountLabel: '650 USDT',
      recipientLabel: p2pTx.sellerName,
      declaredAt: '12:01',
    },
    DEMO_INTERMEDIARIES,
    homonymId,
    '12:01'
  );
  assert.equal(homonymProof.proofs.length, 0);

  const mismatchedProofActor = applyDeclarativeProof(
    p2pTx,
    {
      id: 'prf-mismatch',
      declaredByUserId: p2pSellerId, // incohérent avec actingUserId = p2pBuyerId
      declaredBy: p2pTx.sellerName,
      networkOrChannel: 'USDT (TRC20)',
      amountLabel: '650 USDT',
      recipientLabel: p2pTx.sellerName,
      declaredAt: '12:01',
    },
    DEMO_INTERMEDIARIES,
    p2pBuyerId,
    '12:01'
  );
  assert.equal(mismatchedProofActor.proofs.length, 0);

  // 2. Confirmation acheteur seule -> jamais 'completed'
  const afterBuyer = confirmPartyReceipt(
    p2pTx,
    'buyer',
    DEMO_INTERMEDIARIES,
    p2pBuyerId,
    '12:02'
  );
  assert.equal(afterBuyer.buyerConfirmedReceipt, true);
  assert.equal(afterBuyer.sellerConfirmedReceipt, false);
  assert.equal(afterBuyer.status, 'awaiting_counterparty_confirmation');
  assert.notEqual(afterBuyer.status, 'completed');

  // Seconde confirmation depuis le compte du propriétaire de l'annonce -> passage à 'completed'
  const afterBoth = confirmPartyReceipt(
    afterBuyer,
    'seller',
    DEMO_INTERMEDIARIES,
    p2pSellerId,
    '12:05'
  );
  assert.equal(afterBoth.buyerConfirmedReceipt, true);
  assert.equal(afterBoth.sellerConfirmedReceipt, true);
  assert.equal(afterBoth.status, 'completed');

  // 3. Ajout de preuve déclaratif : bloqué si séquestre non activé, jamais vérifié sinon
  const proofOnBlockedEscrow = applyDeclarativeProof(
    escrowTx,
    {
      id: 'prf-blocked',
      declaredByUserId: escrowBuyerId,
      declaredBy: escrowTx.buyerName,
      networkOrChannel: 'Wave Sénégal',
      amountLabel: '738 000 XOF',
      recipientLabel: escrowTx.sellerName,
      txid: 'WV-BLOCKED-1',
      declaredAt: '12:06',
    },
    DEMO_INTERMEDIARIES,
    escrowBuyerId,
    '12:06'
  );
  assert.equal(
    proofOnBlockedEscrow.proofs.length,
    0,
    'Aucune preuve ne doit être ajoutée si le séquestre est bloqué'
  );
  assert.equal(proofOnBlockedEscrow.status, 'awaiting_escrow_requirements');

  const proofOnP2P = applyDeclarativeProof(
    p2pTx,
    {
      id: 'prf-p2p',
      declaredByUserId: p2pBuyerId,
      declaredBy: p2pTx.buyerName,
      networkOrChannel: 'USDT (TRC20)',
      amountLabel: '650 USDT',
      recipientLabel: p2pTx.sellerName,
      txid: '0xDECLARATIVEONLY',
      declaredAt: '12:08',
    },
    DEMO_INTERMEDIARIES,
    p2pBuyerId,
    '12:08'
  );
  assert.equal(proofOnP2P.proofs.length, 1);
  assert.equal(proofOnP2P.proofs[0].declaredByUserId, p2pBuyerId);
  assert.equal(proofOnP2P.proofs[0].isDeclarativeOnly, true);
  assert.equal(proofOnP2P.proofs[0].verified, false);
  assert.equal(proofOnP2P.buyerConfirmedReceipt, false);
  assert.equal(proofOnP2P.sellerConfirmedReceipt, false);
  assert.equal(proofOnP2P.status, 'proof_declared');
  assert.notEqual(proofOnP2P.status, 'completed');

  // 4. Séquestre facultatif : requiert les deux consentements + intermédiaire légalement habilité
  assert.equal(
    evaluateEscrowActivation(escrowTx, DEMO_INTERMEDIARIES).isActivated,
    false
  );
  const sellerConsentedNoLegal = grantPartyEscrowConsent(
    escrowTx,
    'seller',
    DEMO_INTERMEDIARIES,
    escrowSellerId,
    '12:10'
  );
  assert.equal(sellerConsentedNoLegal.sellerEscrowAccepted, true);
  assert.equal(sellerConsentedNoLegal.status, 'awaiting_escrow_requirements');
  assert.equal(
    evaluateEscrowActivation(sellerConsentedNoLegal, DEMO_INTERMEDIARIES).isActivated,
    false
  );

  const legalIntermediaries: Intermediary[] = [
    {
      ...DEMO_INTERMEDIARIES[0],
      legalCustodyAuthorized: true,
      legalAuthorizationVerified: true,
      legalAuthorizationSource: 'official_registry_verified',
      legalAuthReference: 'LIC-SN-OFFICIAL-2026',
      isDemo: false,
    },
  ];
  const sellerConsentedWithLegal = grantPartyEscrowConsent(
    escrowTx,
    'seller',
    legalIntermediaries,
    escrowSellerId,
    '12:12'
  );
  assert.equal(sellerConsentedWithLegal.status, 'awaiting_payment');
  assert.equal(
    evaluateEscrowActivation(sellerConsentedWithLegal, legalIntermediaries).isActivated,
    true
  );

  // Vérifier aussi que l'ajout de preuve redevient autorisé une fois le séquestre activé, tout en restant déclaratif
  const proofOnActivatedEscrow = applyDeclarativeProof(
    sellerConsentedWithLegal,
    {
      id: 'prf-escrow-ok',
      declaredByUserId: escrowSellerId,
      declaredBy: sellerConsentedWithLegal.sellerName,
      networkOrChannel: 'Wave Sénégal',
      amountLabel: '738 000 XOF',
      recipientLabel: sellerConsentedWithLegal.buyerName,
      txid: 'WV-OK-1',
      declaredAt: '12:13',
    },
    legalIntermediaries,
    escrowSellerId,
    '12:13'
  );
  assert.equal(proofOnActivatedEscrow.proofs.length, 1);
  assert.equal(proofOnActivatedEscrow.proofs[0].verified, false);
  assert.equal(proofOnActivatedEscrow.status, 'proof_declared');

  // 5. Résolution de session / authentification démo vs visiteur vs futur Supabase Auth
  assert.equal(resolveActorUserId(null), null);
  assert.equal(resolveActorUserId(undefined), null);
  assert.equal(resolveActorUserId(DEMO_CURRENT_USER), 'demo-user-01');
  const futureSupabaseProfile: UserProfile = {
    ...DEMO_CURRENT_USER,
    authUserId: '550e8400-e29b-41d4-a716-446655440000',
    isDemo: false,
  };
  assert.equal(
    resolveActorUserId(futureSupabaseProfile),
    '550e8400-e29b-41d4-a716-446655440000'
  );
  const nonDemoWithoutAuth: UserProfile = {
    ...DEMO_CURRENT_USER,
    authUserId: undefined,
    isDemo: false,
  };
  assert.equal(resolveActorUserId(nonDemoWithoutAuth), null);

  // 6. Compteur, homonymes et garde de clôture
  assert.equal(
    canTransitionToCompleted(
      DEMO_TRANSACTIONS.find((t) => t.id === 'tx-04')!,
      DEMO_INTERMEDIARIES
    ).allowed,
    false
  );
  assert.equal(
    getConfirmedCompletedExchangesCount('demo-user-01', DEMO_TRANSACTIONS),
    1
  );

  // Un homonyme à 0 échange avec identifiant stable différent ne récupère JAMAIS le compteur d'Amadou Kouyaté
  assert.equal(
    getConfirmedCompletedExchangesCount(
      'homonym-amadou-02',
      DEMO_TRANSACTIONS,
      'Amadou Kouyaté'
    ),
    0
  );
  const countsMapForHomonym = buildCompletedExchangesCountMap(DEMO_TRANSACTIONS);
  assert.equal(
    getCompletedExchangesCountFromMap(
      'homonym-amadou-02',
      countsMapForHomonym,
      'Amadou Kouyaté'
    ),
    0
  );
  // Une transaction contenant des identifiants stables n'est jamais comptée dans legacyByName
  assert.equal(
    getCompletedExchangesCountFromMap(undefined, countsMapForHomonym, 'Amadou Kouyaté'),
    0
  );

  // Le repli par nom reste uniquement actif si NI la transaction héritée NI le membre n'ont d'identifiant stable
  const legacyNoIdsTx: Transaction = {
    ...DEMO_TRANSACTIONS.find((t) => t.id === 'tx-02')!,
    id: 'tx-legacy-no-ids',
    status: 'completed',
    buyerConfirmedReceipt: true,
    sellerConfirmedReceipt: true,
    offerOwnerId: undefined,
    requesterId: undefined,
    ownerId: undefined,
    buyerId: '',
    sellerId: '',
    buyerName: 'Membre Hérité',
    sellerName: 'Contrepartie Héritée',
  };
  const legacyCountsMap = buildCompletedExchangesCountMap([legacyNoIdsTx]);
  assert.equal(
    getConfirmedCompletedExchangesCount(undefined, [legacyNoIdsTx], 'Membre Hérité'),
    1
  );
  assert.equal(
    getCompletedExchangesCountFromMap(undefined, legacyCountsMap, 'Membre Hérité'),
    1
  );
  assert.equal(
    getConfirmedCompletedExchangesCount('new-member-id', [legacyNoIdsTx], 'Membre Hérité'),
    0
  );

  // 7. Protection des contacts : aucun téléphone, email, IBAN ou donnée privée dans le Marché ni Offer.contactDisplay
  const publicMembers: PublicMemberSummary[] = DEMO_MEMBERS.map(toPublicMemberSummary);

  for (const summary of publicMembers) {
    assert.equal('phone' in summary, false);
    assert.equal('email' in summary, false);
    assert.equal(Object.prototype.hasOwnProperty.call(summary, 'phone'), false);
    assert.equal(Object.prototype.hasOwnProperty.call(summary, 'email'), false);
  }

  assert.equal(
    formatContactDisplay(DEMO_MEMBERS[0]),
    PROTECTED_OFFER_CONTACT_DISPLAY
  );
  assert.equal(
    formatContactDisplay({ contactPrivacy: 'internal_only' }),
    PROTECTED_OFFER_CONTACT_DISPLAY
  );
  assert.equal(
    formatContactDisplay({
      contactPrivacy: 'phone_visible' as unknown as ContactPrivacy,
    }),
    PROTECTED_OFFER_CONTACT_DISPLAY
  );
  assert.equal(
    formatContactDisplay({
      contactPrivacy: 'verified_members' as unknown as ContactPrivacy,
    }),
    PROTECTED_OFFER_CONTACT_DISPLAY
  );

  for (const offer of DEMO_OFFERS) {
    assert.equal(offer.contactDisplay, PROTECTED_OFFER_CONTACT_DISPLAY);
    const resolvedAnon = resolveAccessibleContactDisplay(offer, publicMembers);
    const resolvedMember = resolveAccessibleContactDisplay(offer, publicMembers, {
      id: DEMO_MEMBERS[0].id,
      handle: DEMO_MEMBERS[0].handle,
    });
    for (const member of DEMO_MEMBERS) {
      assert.equal(resolvedAnon.includes(member.phone), false);
      assert.equal(resolvedAnon.includes(member.email), false);
      assert.equal(resolvedMember.includes(member.phone), false);
      assert.equal(resolvedMember.includes(member.email), false);
    }
  }

  // Ancienne annonce contenant téléphone, email et IBAN dans contactDisplay
  const legacyPoisonedPhone = '+225 07 99 88 77 66';
  const legacyPoisonedEmail = 'ancien.contact@exemple-coris.org';
  const legacyPoisonedIban = 'FR7630006000011234567890189';
  const legacyPoisonedOffer: Offer = {
    ...DEMO_OFFERS[0],
    id: 'off-legacy-poisoned',
    contactDisplay: `Tel ${legacyPoisonedPhone} · ${legacyPoisonedEmail} · IBAN ${legacyPoisonedIban}`,
  };
  const resolvedPoisonedAnon = resolveAccessibleContactDisplay(
    legacyPoisonedOffer,
    publicMembers
  );
  const resolvedPoisonedViewer = resolveAccessibleContactDisplay(
    legacyPoisonedOffer,
    publicMembers,
    { id: DEMO_MEMBERS[0].id, handle: DEMO_MEMBERS[0].handle }
  );
  for (const text of [resolvedPoisonedAnon, resolvedPoisonedViewer]) {
    assert.equal(text.includes(legacyPoisonedPhone), false);
    assert.equal(text.includes(legacyPoisonedEmail), false);
    assert.equal(text.includes(legacyPoisonedIban), false);
    assert.equal(text.includes('IBAN'), false);
    assert.equal(text, PROTECTED_OFFER_CONTACT_DISPLAY);
  }

  // Anciennes valeurs 'phone_visible' et 'verified_members' forcées à l'exécution dans resolveAccessibleContactDisplay
  for (const legacyPrivacy of ['phone_visible', 'verified_members']) {
    const legacyMembers = [
      {
        ...publicMembers[1],
        contactPrivacy: legacyPrivacy as unknown as ContactPrivacy,
        phone: DEMO_MEMBERS[1].phone,
        email: DEMO_MEMBERS[1].email,
      } as unknown as PublicMemberSummary,
    ];
    const resolvedLegacyAnon = resolveAccessibleContactDisplay(
      DEMO_OFFERS[0],
      legacyMembers
    );
    const resolvedLegacyMember = resolveAccessibleContactDisplay(
      DEMO_OFFERS[0],
      legacyMembers,
      { id: DEMO_MEMBERS[0].id, handle: DEMO_MEMBERS[0].handle }
    );
    for (const output of [resolvedLegacyAnon, resolvedLegacyMember]) {
      assert.equal(output, PROTECTED_OFFER_CONTACT_DISPLAY);
      assert.equal(output.includes(DEMO_MEMBERS[1].phone), false);
      assert.equal(output.includes(DEMO_MEMBERS[1].email), false);
    }
  }

  // Résolution explicite de 'internal_only' via ownerId
  const internalOnlyMember = DEMO_MEMBERS.find(
    (m) => m.contactPrivacy === 'internal_only'
  )!;
  const ownerIdOffer: Offer = {
    ...DEMO_OFFERS[0],
    id: 'off-owner-id-only',
    authorId: 'legacy-non-matching-author-id',
    ownerId: internalOnlyMember.id,
    authorName: 'Nom différent',
    contactDisplay: '+237 699 24 10 85',
  };
  const resolvedInternalOwner = resolveAccessibleContactDisplay(
    ownerIdOffer,
    publicMembers,
    { id: DEMO_MEMBERS[0].id, handle: DEMO_MEMBERS[0].handle }
  );
  assert.equal(
    resolvedInternalOwner,
    `Messagerie interne CORIS (${internalOnlyMember.handle}) · Coordonnées privées non partagées`
  );
  assert.equal(resolvedInternalOwner.includes(internalOnlyMember.phone), false);
  assert.equal(resolvedInternalOwner.includes(internalOnlyMember.email), false);

  // Agrégation des compteurs pour MarketplacePage / CorisBotWidget (sans transmettre transactions ni proofs)
  const countsMap = buildCompletedExchangesCountMap([
    ...DEMO_TRANSACTIONS,
    {
      ...p2pTx,
      id: 'tx-cancelled-completed-guard',
      status: 'cancelled',
      buyerConfirmedReceipt: true,
      sellerConfirmedReceipt: true,
    },
    {
      ...p2pTx,
      id: 'tx-single-confirm-guard',
      status: 'completed',
      buyerConfirmedReceipt: true,
      sellerConfirmedReceipt: false,
    },
  ]);
  for (const member of DEMO_MEMBERS) {
    assert.equal(
      getCompletedExchangesCountFromMap(member.id, countsMap),
      getConfirmedCompletedExchangesCount(member.id, DEMO_TRANSACTIONS)
    );
  }
  assert.equal(getCompletedExchangesCountFromMap('demo-user-01', countsMap), 1);
  assert.equal(getCompletedExchangesCountFromMap('demo-user-04', countsMap), 1);
  assert.equal(getCompletedExchangesCountFromMap('demo-user-02', countsMap), 0);

  // 8. CORIS BOT : réponses explicites sur KYC, litiges et arbitrage
  const repo = createLocalOffersRepository(DEMO_OFFERS);
  for (const question of [
    'Où faire mon KYC sur CORIS REACTOR ?',
    'Comment ouvrir un litige sur un échange USDT ?',
    'Qui fait l’arbitrage en cas de problème ?',
  ]) {
    const reply = await processCorisBotMessage(question, repo);
    assert.equal(reply.mode, 'conversational');
    assert.match(reply.text, /mise en relation/i);
    assert.match(reply.text, /KYC/i);
    assert.match(reply.text, /litiges?/i);
    assert.match(reply.text, /ne garantit pas/i);
  }

  // 9. Cohérence des données de démonstration
  assert.equal(DEMO_OFFERS.find((o) => o.id === 'off-01')?.status, 'paused');
  assert.equal(DEMO_OFFERS.find((o) => o.id === 'off-02')?.status, 'closed');
  assert.equal(DEMO_OFFERS.find((o) => o.id === 'off-03')?.status, 'paused');
  assert.equal(DEMO_OFFERS.find((o) => o.id === 'off-04')?.status, 'paused');

  for (const tx of DEMO_TRANSACTIONS) {
    assert.ok(tx.requestId, `Transaction ${tx.id} doit référencer une ExchangeRequest`);
    const linkedReq = DEMO_EXCHANGE_REQUESTS.find((r) => r.id === tx.requestId);
    assert.ok(linkedReq, `Demande ${tx.requestId} introuvable dans DEMO_EXCHANGE_REQUESTS`);
    assert.equal(linkedReq!.status, 'accepted');
    assert.equal(linkedReq!.transactionId, tx.id);
    assert.equal(linkedReq!.offerId, tx.offerId);
  }

  for (const offer of DEMO_OFFERS) {
    const expectedPending = DEMO_EXCHANGE_REQUESTS.filter(
      (r) => r.offerId === offer.id && r.status === 'pending'
    ).length;
    assert.equal(
      offer.requestsCount,
      expectedPending,
      `requestsCount incohérent sur ${offer.id}`
    );
    const expectedCompleted = getConfirmedCompletedExchangesCount(
      getOfferOwnerId(offer),
      DEMO_TRANSACTIONS
    );
    assert.equal(
      offer.authorCompletedCount,
      expectedCompleted,
      `authorCompletedCount incohérent sur ${offer.id}`
    );
  }

  // 10. ÉTAPE 2 : Cycle réel des demandes d'échange, validations renforcées, expiration et annulation mutuelle
  const activeOwnerOffer = DEMO_OFFERS.find((o) => o.id === 'off-06')!; // owner: demo-user-01
  const pausedOffer = DEMO_OFFERS.find((o) => o.id === 'off-05')!; // paused
  const closedOffer = DEMO_OFFERS.find((o) => o.id === 'off-02')!; // closed
  const otherOffer = DEMO_OFFERS.find((o) => o.id === 'off-09')!; // owner: demo-user-03

  // 10a. Interdiction de s'envoyer une demande à soi-même, sur une annonce suspendue, clôturée, expirée, ou liée à une transaction active/terminée
  const selfReqAttempt = createExchangeRequest({
    offer: activeOwnerOffer,
    requesterId: 'demo-user-01',
    requesterName: 'Amadou Kouyaté',
    requesterCountry: 'Côte d’Ivoire',
    selectedOption: activeOwnerOffer.wantedOptions[0],
    proposedPaymentMethod: activeOwnerOffer.paymentMethods[0],
    existingRequests: [],
    transactions: [],
  });
  assert.equal(selfReqAttempt.ok, false);

  const pausedReqAttempt = createExchangeRequest({
    offer: pausedOffer,
    requesterId: 'demo-user-02',
    requesterName: 'Aïssatou Diop',
    requesterCountry: 'Sénégal',
    selectedOption: pausedOffer.wantedOptions[0],
    proposedPaymentMethod: pausedOffer.paymentMethods[0],
    existingRequests: [],
    transactions: [],
  });
  assert.equal(pausedReqAttempt.ok, false);

  const closedReqAttempt = createExchangeRequest({
    offer: closedOffer,
    requesterId: 'demo-user-03',
    requesterName: 'Chinedu Okafor',
    requesterCountry: 'Nigeria',
    selectedOption: closedOffer.wantedOptions[0],
    proposedPaymentMethod: closedOffer.paymentMethods[0],
    existingRequests: [],
    transactions: DEMO_TRANSACTIONS,
  });
  assert.equal(closedReqAttempt.ok, false);

  // Annonce sans expiration reste valide, annonce expirée est bloquée
  assert.equal(isOfferExpired(otherOffer, Date.parse('2026-12-10T12:00:00Z')), false);
  const expiredOffer: Offer = {
    ...otherOffer,
    id: 'off-expired-test',
    expiresAt: '2026-12-01T10:00:00Z',
  };
  assert.equal(
    isOfferExpired(expiredOffer, Date.parse('2026-12-10T12:00:00Z')),
    true
  );
  const expiredReqAttempt = createExchangeRequest({
    offer: expiredOffer,
    requesterId: 'demo-user-01',
    requesterName: 'Amadou Kouyaté',
    requesterCountry: 'Côte d’Ivoire',
    selectedOption: expiredOffer.wantedOptions[0],
    proposedPaymentMethod: expiredOffer.paymentMethods[0],
    existingRequests: [],
    transactions: [],
    nowMs: Date.parse('2026-12-10T12:00:00Z'),
  });
  assert.equal(expiredReqAttempt.ok, false);

  // Annonce marquée 'active' par erreur mais liée à une transaction active ou completed -> demande refusée
  const activeOfferWithActiveTx: Transaction = {
    ...p2pTx,
    id: 'tx-active-link',
    offerId: otherOffer.id,
    status: 'initiated',
  };
  assert.equal(
    createExchangeRequest({
      offer: otherOffer,
      requesterId: 'demo-user-01',
      requesterName: 'Amadou Kouyaté',
      requesterCountry: 'Côte d’Ivoire',
      selectedOption: otherOffer.wantedOptions[0],
      proposedPaymentMethod: otherOffer.paymentMethods[0],
      existingRequests: [],
      transactions: [activeOfferWithActiveTx],
    }).ok,
    false
  );
  const activeOfferWithCompletedTx: Transaction = {
    ...afterBoth,
    id: 'tx-completed-link',
    offerId: otherOffer.id,
    status: 'completed',
  };
  assert.equal(
    createExchangeRequest({
      offer: otherOffer,
      requesterId: 'demo-user-01',
      requesterName: 'Amadou Kouyaté',
      requesterCountry: 'Côte d’Ivoire',
      selectedOption: otherOffer.wantedOptions[0],
      proposedPaymentMethod: otherOffer.paymentMethods[0],
      existingRequests: [],
      transactions: [activeOfferWithCompletedTx],
    }).ok,
    false
  );

  // Option falsifiée ou ne correspondant pas à l'annonce -> refusée
  const forgedOptionAttempt = createExchangeRequest({
    offer: otherOffer,
    requesterId: 'demo-user-01',
    requesterName: 'Amadou Kouyaté',
    requesterCountry: 'Côte d’Ivoire',
    selectedOption: {
      ...otherOffer.wantedOptions[0],
      amount: otherOffer.wantedOptions[0].amount + 999,
    },
    proposedPaymentMethod: otherOffer.paymentMethods[0],
    existingRequests: [],
    transactions: [],
  });
  assert.equal(forgedOptionAttempt.ok, false);

  const foreignOptionAttempt = createExchangeRequest({
    offer: otherOffer,
    requesterId: 'demo-user-01',
    requesterName: 'Amadou Kouyaté',
    requesterCountry: 'Côte d’Ivoire',
    selectedOption: activeOwnerOffer.wantedOptions[0],
    proposedPaymentMethod: otherOffer.paymentMethods[0],
    existingRequests: [],
    transactions: [],
  });
  assert.equal(foreignOptionAttempt.ok, false);

  // 10b. Création d'une demande valide -> statut 'pending', aucun doublon pending autorisé
  const createdReq1 = createExchangeRequest({
    offer: otherOffer,
    requesterId: 'demo-user-01',
    requesterName: 'Amadou Kouyaté',
    requesterCountry: 'Côte d’Ivoire',
    selectedOption: otherOffer.wantedOptions[0],
    proposedPaymentMethod: otherOffer.paymentMethods[0],
    message: 'Demande de test P2P',
    existingRequests: [],
    transactions: [],
    nowLabel: '14:00',
    requestId: 'req-test-1',
  });
  assert.equal(createdReq1.ok, true);
  if (!createdReq1.ok) throw new Error('Should create pending request');
  assert.equal(createdReq1.request.status, 'pending');
  assert.equal(createdReq1.request.offerOwnerId, 'demo-user-03');
  assert.equal(createdReq1.request.requesterId, 'demo-user-01');
  assert.equal(createdReq1.request.transactionId, undefined);

  // Synchronisation du compteur requestsCount après création, puis refus/retrait
  const syncedAfterCreate = syncOffersPendingRequestsCount(
    [otherOffer],
    [createdReq1.request]
  );
  assert.equal(syncedAfterCreate[0].requestsCount, 1);

  const dupReqAttempt = createExchangeRequest({
    offer: otherOffer,
    requesterId: 'demo-user-01',
    requesterName: 'Amadou Kouyaté',
    requesterCountry: 'Côte d’Ivoire',
    selectedOption: otherOffer.wantedOptions[1],
    proposedPaymentMethod: otherOffer.paymentMethods[0],
    existingRequests: [createdReq1.request],
    transactions: [],
  });
  assert.equal(dupReqAttempt.ok, false);

  // 10c. Seul le propriétaire peut accepter ou refuser une demande pending
  const requesterCannotAccept = acceptExchangeRequest({
    request: createdReq1.request,
    offer: otherOffer,
    allRequests: [createdReq1.request],
    transactions: [],
    actingUserId: 'demo-user-01',
  });
  assert.equal(requesterCannotAccept.ok, false);

  const outsiderCannotAccept = acceptExchangeRequest({
    request: createdReq1.request,
    offer: otherOffer,
    allRequests: [createdReq1.request],
    transactions: [],
    actingUserId: 'demo-user-04',
  });
  assert.equal(outsiderCannotAccept.ok, false);

  const requesterCannotReject = rejectExchangeRequest(
    createdReq1.request,
    'demo-user-01',
    'Tentative non autorisée'
  );
  assert.equal(requesterCannotReject.status, 'pending');

  // Le demandeur peut retirer sa propre demande pending, mais pas le propriétaire
  const ownerCannotCancelAsRequester = cancelExchangeRequest(
    createdReq1.request,
    'demo-user-03'
  );
  assert.equal(ownerCannotCancelAsRequester.status, 'pending');
  const requesterCancelled = cancelExchangeRequest(
    createdReq1.request,
    'demo-user-01',
    '14:05'
  );
  assert.equal(requesterCancelled.status, 'cancelled');
  const syncedAfterWithdraw = syncOffersPendingRequestsCount(
    syncedAfterCreate,
    [requesterCancelled]
  );
  assert.equal(syncedAfterWithdraw[0].requestsCount, 0);

  // Refus par le propriétaire remet également requestsCount à 0
  const rejectedReq = rejectExchangeRequest(
    createdReq1.request,
    'demo-user-03',
    'Indisponible'
  );
  assert.equal(rejectedReq.status, 'rejected');
  assert.equal(
    syncOffersPendingRequestsCount(syncedAfterCreate, [rejectedReq])[0]
      .requestsCount,
    0
  );

  // 10d. Acceptation par le propriétaire -> suspend immédiatement l'annonce & crée transaction avec IDs neutres
  const competingReq = createExchangeRequest({
    offer: otherOffer,
    requesterId: 'demo-user-02',
    requesterName: 'Aïssatou Diop',
    requesterCountry: 'Sénégal',
    selectedOption: otherOffer.wantedOptions[0],
    proposedPaymentMethod: otherOffer.paymentMethods[0],
    existingRequests: [],
    transactions: [],
    requestId: 'req-test-2',
  });
  const competingReqB = createExchangeRequest({
    offer: otherOffer,
    requesterId: 'demo-user-04',
    requesterName: 'Fatoumata Ouédraogo',
    requesterCountry: 'France (Diaspora)',
    selectedOption: otherOffer.wantedOptions[1],
    proposedPaymentMethod: otherOffer.paymentMethods[0],
    existingRequests: [],
    transactions: [],
    requestId: 'req-test-3',
  });
  assert.equal(competingReq.ok && competingReqB.ok, true);
  if (!competingReq.ok || !competingReqB.ok) throw new Error('Setup failed');

  // Acceptation bloquée si l'annonce est expirée
  assert.equal(
    acceptExchangeRequest({
      request: competingReq.request,
      offer: { ...otherOffer, expiresAt: '2026-12-01T00:00:00Z' },
      allRequests: [competingReq.request],
      transactions: [],
      actingUserId: 'demo-user-03',
      nowMs: Date.parse('2026-12-10T12:00:00Z'),
    }).ok,
    false
  );

  const acceptRes = acceptExchangeRequest({
    request: competingReq.request,
    offer: otherOffer,
    allRequests: [competingReq.request, competingReqB.request],
    transactions: [],
    actingUserId: 'demo-user-03', // owner of off-09
    nowLabel: '14:10',
    transactionId: 'tx-test-accept',
    reference: 'CR-2026-9901',
  });
  assert.equal(acceptRes.ok, true);
  if (!acceptRes.ok) throw new Error('Owner acceptance should succeed');

  assert.equal(acceptRes.updatedOffer.status, 'paused');
  assert.equal(acceptRes.updatedOffer.requestsCount, 0);
  assert.equal(acceptRes.acceptedRequest.status, 'accepted');
  assert.equal(acceptRes.acceptedRequest.transactionId, 'tx-test-accept');
  assert.equal(
    acceptRes.updatedRequests.find((r) => r.id === 'req-test-3')?.status,
    'rejected'
  );

  const createdTx = acceptRes.createdTransaction;
  assert.equal(createdTx.offerOwnerId, 'demo-user-03');
  assert.equal(createdTx.requesterId, 'demo-user-02');
  assert.equal(createdTx.status, 'initiated');
  assert.equal(getOfferOwnerId(acceptRes.updatedOffer), 'demo-user-03');

  // L'annonce liée à une transaction active ne peut pas être réactivée ni retirée
  assert.equal(
    canReactivateOffer(acceptRes.updatedOffer, [createdTx], 'demo-user-03').allowed,
    false
  );
  assert.equal(
    canDeleteOffer(acceptRes.updatedOffer, [createdTx], 'demo-user-03').allowed,
    false
  );

  // Vérification d'identité par actingUserId sur la transaction (bloquer un tiers non participant)
  assert.equal(getParticipantRoleInTransaction(createdTx, 'demo-user-03'), 'offer_owner');
  assert.equal(getParticipantRoleInTransaction(createdTx, 'demo-user-02'), 'requester');
  assert.equal(getParticipantRoleInTransaction(createdTx, 'demo-user-01'), null);
  assert.equal(getAuthorizedPartyForTransaction(createdTx, 'demo-user-01'), null);

  const blockedNonParticipantConfirm = confirmPartyReceipt(
    createdTx,
    'buyer',
    DEMO_INTERMEDIARIES,
    'demo-user-01',
    '14:12'
  );
  assert.equal(blockedNonParticipantConfirm.buyerConfirmedReceipt, false);

  // 10e. Annulation mutuelle : demande par un participant, impossibilité de doubler sa propre demande, confirmation par l'autre, puis réactivation autorisée
  const nonParticipantCancel = requestOrConfirmTransactionCancellation(
    createdTx,
    'demo-user-01',
    'Tiers non autorisé',
    '14:14'
  );
  assert.equal(nonParticipantCancel.status, 'initiated');
  assert.equal(nonParticipantCancel.offerOwnerCancelRequested, false);

  const firstCancelRequest = requestOrConfirmTransactionCancellation(
    createdTx,
    'demo-user-02', // requester demande l'annulation
    'Contrepartie indisponible',
    '14:15'
  );
  assert.equal(firstCancelRequest.requesterCancelRequested, true);
  assert.equal(firstCancelRequest.offerOwnerCancelRequested, false);
  assert.notEqual(
    firstCancelRequest.status,
    'cancelled',
    'Une seule partie ne peut pas annuler définitivement la transaction'
  );

  // Même participant ne peut pas auto-confirmer sa propre demande d'annulation
  const duplicateCancelSameActor = requestOrConfirmTransactionCancellation(
    firstCancelRequest,
    'demo-user-02',
    'Seconde tentative',
    '14:15:30'
  );
  assert.equal(duplicateCancelSameActor.status, 'initiated');
  assert.equal(duplicateCancelSameActor.offerOwnerCancelRequested, false);

  const confirmedCancellation = requestOrConfirmTransactionCancellation(
    firstCancelRequest,
    'demo-user-03', // offerOwner confirme l'annulation
    undefined,
    '14:16'
  );
  assert.equal(confirmedCancellation.status, 'cancelled');
  assert.equal(confirmedCancellation.offerOwnerCancelRequested, true);
  assert.equal(confirmedCancellation.requesterCancelRequested, true);

  // Après annulation confirmée, le propriétaire peut réactiver l'annonce (sauf si expirée ou autre tx active/completed)
  assert.equal(
    canReactivateOffer(acceptRes.updatedOffer, [confirmedCancellation], 'demo-user-02')
      .allowed,
    false
  );
  assert.equal(
    canReactivateOffer(acceptRes.updatedOffer, [confirmedCancellation], 'demo-user-03')
      .allowed,
    true
  );
  assert.equal(
    canReactivateOffer(
      { ...acceptRes.updatedOffer, expiresAt: '2026-12-01T00:00:00Z' },
      [confirmedCancellation],
      'demo-user-03',
      Date.parse('2026-12-10T12:00:00Z')
    ).allowed,
    false
  );

  // 10f. Historique multi-demandes et multi-transactions sur une même annonce :
  // Annonce réactivée après tx annulée -> nouvelle demande acceptée -> nouvelle tx active puis completed -> clôture définitive
  const reactivatedOffer: Offer = { ...acceptRes.updatedOffer, status: 'active' };
  const secondReq = createExchangeRequest({
    offer: reactivatedOffer,
    requesterId: 'demo-user-04',
    requesterName: 'Fatoumata Ouédraogo',
    requesterCountry: 'France (Diaspora)',
    selectedOption: reactivatedOffer.wantedOptions[1],
    proposedPaymentMethod: reactivatedOffer.paymentMethods[0],
    existingRequests: acceptRes.updatedRequests,
    transactions: [confirmedCancellation],
    requestId: 'req-test-4',
    nowLabel: '14:18',
  });
  assert.equal(secondReq.ok, true);
  if (!secondReq.ok) throw new Error('Second request after cancellation should succeed');

  const secondAccept = acceptExchangeRequest({
    request: secondReq.request,
    offer: reactivatedOffer,
    allRequests: [acceptRes.acceptedRequest, secondReq.request],
    transactions: [confirmedCancellation],
    actingUserId: 'demo-user-03',
    transactionId: 'tx-test-second',
    reference: 'CR-2026-9902',
    nowLabel: '14:19',
  });
  assert.equal(secondAccept.ok, true);
  if (!secondAccept.ok) throw new Error('Second accept should succeed');

  const historyTxs = [confirmedCancellation, secondAccept.createdTransaction];
  assert.equal(
    canReactivateOffer(secondAccept.updatedOffer, historyTxs, 'demo-user-03').allowed,
    false
  );

  // Finalisation (2/2) de la seconde transaction sur l'historique multi-transactions
  const secondAfterReqConfirm = confirmPartyReceipt(
    secondAccept.createdTransaction,
    'buyer',
    DEMO_INTERMEDIARIES,
    'demo-user-04',
    '14:20'
  );
  assert.equal(secondAfterReqConfirm.status, 'awaiting_counterparty_confirmation');

  const completedSecondTx = confirmPartyReceipt(
    secondAfterReqConfirm,
    'seller',
    DEMO_INTERMEDIARIES,
    'demo-user-03',
    '14:25'
  );
  assert.equal(completedSecondTx.status, 'completed');
  assert.equal(canCancelTransaction(completedSecondTx, 'demo-user-04').allowed, false);
  const attemptCancelCompleted = requestOrConfirmTransactionCancellation(
    completedSecondTx,
    'demo-user-04',
    'Impossible',
    '14:26'
  );
  assert.equal(attemptCancelCompleted.status, 'completed');

  const closedOffers = applyCompletedTransactionToOffers(
    [secondAccept.updatedOffer],
    completedSecondTx
  );
  assert.equal(closedOffers[0].status, 'closed');
  assert.equal(
    canReactivateOffer(
      closedOffers[0],
      [confirmedCancellation, completedSecondTx],
      'demo-user-03'
    ).allowed,
    false
  );

  // 10g. Le compteur agrégé par ID survit au changement de nom du membre
  const renamedTx: Transaction = {
    ...completedSecondTx,
    buyerName: 'Nom Modifié Demandeur',
    sellerName: 'Nom Modifié Propriétaire',
  };
  const idCountsMap = buildCompletedExchangesCountMap([renamedTx]);
  assert.equal(getCompletedExchangesCountFromMap('demo-user-03', idCountsMap), 1);
  assert.equal(getCompletedExchangesCountFromMap('demo-user-04', idCountsMap), 1);
  assert.equal(
    getCompletedExchangesCountFromMap('demo-user-03', idCountsMap, 'Ancien Nom'),
    1
  );

  // Vérifier la cohérence des demandes de démo initiales
  assert.ok(DEMO_EXCHANGE_REQUESTS.some((r) => r.status === 'pending'));
  assert.ok(DEMO_EXCHANGE_REQUESTS.some((r) => r.status === 'accepted'));
  assert.ok(DEMO_EXCHANGE_REQUESTS.some((r) => r.status === 'rejected'));

  // 11. Annonces expirées exclues du Marché P2P et de CORIS BOT (même si status === 'active')
  const pastExpiredOffer: Offer = {
    ...otherOffer,
    id: 'off-expired-public-check',
    status: 'active',
    expiresAt: '2020-01-01T00:00:00Z',
  };
  const marketWithExpired = queryMarketplaceOffers(
    [...DEMO_OFFERS, pastExpiredOffer],
    {
      search: '',
      availableAssetKey: 'all',
      wantedAssetKey: 'all',
      country: 'Tous les pays',
      mode: 'all',
      network: 'all',
      dateRange: 'all',
      sortOrder: 'newest',
      favoritesOnly: false,
      favoriteOfferIds: [],
    },
    50
  );
  assert.equal(
    marketWithExpired.items.some((o) => o.id === 'off-expired-public-check'),
    false,
    'Une annonce expirée ne doit jamais apparaître dans queryMarketplaceOffers'
  );
  assert.equal(
    marketWithExpired.items.some((o) => o.id === otherOffer.id),
    true
  );

  const botRepoWithExpired = createLocalOffersRepository([
    ...DEMO_OFFERS,
    pastExpiredOffer,
  ]);
  const botActiveOffers = await botRepoWithExpired.getActiveOffers();
  assert.equal(
    botActiveOffers.some((o) => o.id === 'off-expired-public-check'),
    false,
    'createLocalOffersRepository doit exclure les annonces expirées'
  );

  const botDirectSearch = searchP2POffers(
    [pastExpiredOffer, otherOffer],
    parseP2PSearchQuery('Je cherche des annonces')
  );
  assert.equal(
    [...botDirectSearch.exactMatches, ...botDirectSearch.partialMatches].some(
      (m) => m.offer.id === 'off-expired-public-check'
    ),
    false,
    'searchP2POffers doit exclure les annonces expirées'
  );
  const botSearchReply = await processCorisBotMessage(
    'Je possède 10 MLC, trouve des annonces',
    botRepoWithExpired
  );
  assert.equal(
    botSearchReply.searchResult?.exactMatches.some(
      (m) => m.offer.id === 'off-expired-public-check'
    ) ||
      botSearchReply.searchResult?.partialMatches.some(
        (m) => m.offer.id === 'off-expired-public-check'
      ),
    false
  );

  // 12. Validation stricte du moyen de paiement dans createExchangeRequest et canCreateExchangeRequest
  assert.equal(isPaymentMethodAllowedForOffer(otherOffer, ''), false);
  assert.equal(isPaymentMethodAllowedForOffer(otherOffer, '   '), false);
  assert.equal(isPaymentMethodAllowedForOffer(otherOffer, 'PayPal non autorisé'), false);
  assert.equal(
    isPaymentMethodAllowedForOffer(otherOffer, otherOffer.paymentMethods[0]),
    true
  );

  for (const invalidMethod of [
    undefined as unknown as string,
    null as unknown as string,
    '',
    '   ',
    'Cash en main propre non listé',
  ]) {
    const invalidMethodAttempt = createExchangeRequest({
      offer: otherOffer,
      requesterId: 'demo-user-01',
      requesterName: 'Amadou Kouyaté',
      requesterCountry: 'Côte d’Ivoire',
      selectedOption: otherOffer.wantedOptions[0],
      proposedPaymentMethod: invalidMethod,
      existingRequests: [],
      transactions: [],
    });
    assert.equal(
      invalidMethodAttempt.ok,
      false,
      'createExchangeRequest doit refuser tout moyen absent, vide ou non autorisé'
    );
  }
  assert.equal(
    canCreateExchangeRequest(
      otherOffer,
      'demo-user-01',
      [],
      [],
      otherOffer.wantedOptions[0],
      Date.now(),
      'Virement inconnu'
    ).allowed,
    false
  );

  // 13. Tests obligatoires du séquestre facultatif et des intermédiaires
  const freshEscrowTx: Transaction = {
    ...escrowTx,
    buyerEscrowAccepted: false,
    sellerEscrowAccepted: false,
    buyerConfirmedReceipt: false,
    sellerConfirmedReceipt: false,
    status: 'awaiting_escrow_requirements',
    proofs: [],
  };

  // 13a. Le même participant ne peut pas accorder les deux consentements (côté demandeur puis propriétaire, ou inverse)
  const buyerSelfConsent = grantPartyEscrowConsent(
    freshEscrowTx,
    'buyer',
    legalIntermediaries,
    escrowBuyerId,
    '15:00'
  );
  assert.equal(buyerSelfConsent.buyerEscrowAccepted, true);
  assert.equal(buyerSelfConsent.sellerEscrowAccepted, false);
  const buyerAttemptsSecondConsent = grantPartyEscrowConsent(
    buyerSelfConsent,
    'seller',
    legalIntermediaries,
    escrowBuyerId,
    '15:01'
  );
  assert.equal(buyerAttemptsSecondConsent.sellerEscrowAccepted, false);
  assert.equal(buyerAttemptsSecondConsent.status, 'awaiting_escrow_requirements');

  const sellerSelfConsent = grantPartyEscrowConsent(
    freshEscrowTx,
    'seller',
    legalIntermediaries,
    escrowSellerId,
    '15:00'
  );
  assert.equal(sellerSelfConsent.sellerEscrowAccepted, true);
  assert.equal(sellerSelfConsent.buyerEscrowAccepted, false);
  const sellerAttemptsSecondConsent = grantPartyEscrowConsent(
    sellerSelfConsent,
    'buyer',
    legalIntermediaries,
    escrowSellerId,
    '15:01'
  );
  assert.equal(sellerAttemptsSecondConsent.buyerEscrowAccepted, false);
  assert.equal(sellerAttemptsSecondConsent.status, 'awaiting_escrow_requirements');

  // 13b. Le consentement du propriétaire seul ou du demandeur seul ne suffit pas (même avec intermédiaire habilité)
  assert.equal(
    evaluateEscrowActivation(sellerSelfConsent, legalIntermediaries).isActivated,
    false
  );
  assert.equal(
    evaluateEscrowActivation(buyerSelfConsent, legalIntermediaries).isActivated,
    false
  );

  // Transaction avec les deux consentements enregistrés
  const bothConsentedEscrowTx = grantPartyEscrowConsent(
    buyerSelfConsent,
    'seller',
    legalIntermediaries,
    escrowSellerId,
    '15:02'
  );
  assert.equal(bothConsentedEscrowTx.buyerEscrowAccepted, true);
  assert.equal(bothConsentedEscrowTx.sellerEscrowAccepted, true);
  assert.equal(
    evaluateEscrowActivation(bothConsentedEscrowTx, legalIntermediaries).isActivated,
    true
  );

  // 13c. Les deux consentements ne suffisent pas si l'intermédiaire est absent
  const noIntermediaryTx: Transaction = {
    ...bothConsentedEscrowTx,
    intermediaryId: undefined,
    intermediaryName: undefined,
  };
  assert.equal(
    evaluateEscrowActivation(noIntermediaryTx, legalIntermediaries).isActivated,
    false
  );

  // 13d. Un intermédiaire inactif est refusé
  const inactiveIntermediaries: Intermediary[] = [
    { ...legalIntermediaries[0], active: false },
  ];
  const inactiveEval = evaluateEscrowActivation(
    bothConsentedEscrowTx,
    inactiveIntermediaries
  );
  assert.equal(inactiveEval.intermediaryIsActive, false);
  assert.equal(inactiveEval.isActivated, false);

  // 13e. Un intermédiaire qui ne couvre pas le pays est refusé
  const wrongCountryIntermediaries: Intermediary[] = [
    {
      ...legalIntermediaries[0],
      country: 'Cameroun',
      coveredCountries: ['Cameroun'],
    },
  ];
  const wrongCountryEval = evaluateEscrowActivation(
    bothConsentedEscrowTx,
    wrongCountryIntermediaries
  );
  assert.equal(wrongCountryEval.intermediaryCoversCountry, false);
  assert.equal(wrongCountryEval.isActivated, false);

  // 13f. Un intermédiaire sans référence d'habilitation est refusé
  for (const emptyRef of [undefined, '', '   ']) {
    const missingRefIntermediaries: Intermediary[] = [
      { ...legalIntermediaries[0], legalAuthReference: emptyRef },
    ];
    const missingRefEval = evaluateEscrowActivation(
      bothConsentedEscrowTx,
      missingRefIntermediaries
    );
    assert.equal(missingRefEval.intermediaryLegallyAuthorized, false);
    assert.equal(missingRefEval.isActivated, false);
  }

  // 13g. Un intermédiaire dont l'habilitation n'est pas réellement vérifiée (ou seulement déclarée en démo) est refusé
  const unverifiedAuthIntermediaries: Intermediary[] = [
    {
      ...legalIntermediaries[0],
      legalCustodyAuthorized: true,
      legalAuthorizationVerified: false,
    },
  ];
  assert.equal(
    evaluateEscrowActivation(bothConsentedEscrowTx, unverifiedAuthIntermediaries)
      .isActivated,
    false
  );

  const demoDeclaredOnlyIntermediaries: Intermediary[] = [
    {
      ...DEMO_INTERMEDIARIES[0],
      legalCustodyAuthorized: true,
      legalAuthorizationVerified: true,
      legalAuthorizationSource: 'demo_declared_only',
      legalAuthReference: 'DEMO-FAKE-REF',
      isDemo: true,
    },
  ];
  const demoDeclaredEval = evaluateEscrowActivation(
    bothConsentedEscrowTx,
    demoDeclaredOnlyIntermediaries
  );
  assert.equal(demoDeclaredEval.intermediaryDeclaredAuthorized, true);
  assert.equal(demoDeclaredEval.intermediarySourceVerified, false);
  assert.equal(demoDeclaredEval.intermediaryLegallyAuthorized, false);
  assert.equal(demoDeclaredEval.isActivated, false);

  // 13h. Jamais de sélection automatique d'un intermédiaire simplement actif dans le pays
  assert.equal(
    findEligibleEscrowIntermediary(DEMO_INTERMEDIARIES, 'Sénégal'),
    undefined
  );
  assert.equal(
    evaluateIntermediaryForEscrow(DEMO_INTERMEDIARIES[0], 'Sénégal').eligible,
    false
  );

  const escrowOffer: Offer = {
    ...otherOffer,
    id: 'off-escrow-accept-test',
    transactionMode: 'escrow_optional',
    country: 'Sénégal',
  };
  const escrowReqAttempt = createExchangeRequest({
    offer: escrowOffer,
    requesterId: 'demo-user-01',
    requesterName: 'Amadou Kouyaté',
    requesterCountry: 'Côte d’Ivoire',
    selectedOption: escrowOffer.wantedOptions[0],
    proposedPaymentMethod: escrowOffer.paymentMethods[0],
    existingRequests: [],
    transactions: [],
    requestId: 'req-escrow-test',
  });
  assert.equal(escrowReqAttempt.ok, true);
  if (!escrowReqAttempt.ok) throw new Error('Escrow request setup failed');

  const escrowAcceptWithUnverified = acceptExchangeRequest({
    request: escrowReqAttempt.request,
    offer: escrowOffer,
    allRequests: [escrowReqAttempt.request],
    transactions: [],
    actingUserId: 'demo-user-03',
    intermediary: DEMO_INTERMEDIARIES[0], // actif au Sénégal mais non habilité
    transactionId: 'tx-escrow-unverified',
    reference: 'CR-2026-9910',
  });
  assert.equal(escrowAcceptWithUnverified.ok, true);
  if (!escrowAcceptWithUnverified.ok) throw new Error('Escrow accept setup failed');
  assert.equal(escrowAcceptWithUnverified.createdTransaction.intermediaryId, undefined);
  assert.equal(
    escrowAcceptWithUnverified.createdTransaction.status,
    'awaiting_escrow_requirements'
  );

  // 13i. confirmPartyReceipt, preuve et clôture restent bloqués tant que le séquestre n'est pas activé
  for (const blockedScenario of [
    { tx: buyerSelfConsent, ints: legalIntermediaries },
    { tx: sellerSelfConsent, ints: legalIntermediaries },
    { tx: noIntermediaryTx, ints: legalIntermediaries },
    { tx: bothConsentedEscrowTx, ints: inactiveIntermediaries },
    { tx: bothConsentedEscrowTx, ints: wrongCountryIntermediaries },
    { tx: bothConsentedEscrowTx, ints: unverifiedAuthIntermediaries },
    { tx: bothConsentedEscrowTx, ints: demoDeclaredOnlyIntermediaries },
  ]) {
    const blockedConfirmBuyer = confirmPartyReceipt(
      blockedScenario.tx,
      'buyer',
      blockedScenario.ints,
      escrowBuyerId,
      '15:10'
    );
    const blockedConfirmSeller = confirmPartyReceipt(
      blockedScenario.tx,
      'seller',
      blockedScenario.ints,
      escrowSellerId,
      '15:10'
    );
    assert.equal(blockedConfirmBuyer.buyerConfirmedReceipt, false);
    assert.equal(blockedConfirmSeller.sellerConfirmedReceipt, false);
    assert.notEqual(blockedConfirmBuyer.status, 'completed');
    assert.notEqual(blockedConfirmSeller.status, 'completed');

    const blockedProof = applyDeclarativeProof(
      blockedScenario.tx,
      {
        id: 'prf-escrow-blocked',
        declaredByUserId: escrowBuyerId,
        declaredBy: blockedScenario.tx.buyerName,
        networkOrChannel: 'Wave Sénégal',
        amountLabel: '738 000 XOF',
        recipientLabel: blockedScenario.tx.sellerName,
        declaredAt: '15:11',
      },
      blockedScenario.ints,
      escrowBuyerId,
      '15:11'
    );
    assert.equal(blockedProof.proofs.length, 0);

    const corruptedConfirmedEscrow: Transaction = {
      ...blockedScenario.tx,
      buyerConfirmedReceipt: true,
      sellerConfirmedReceipt: true,
      status: 'awaiting_escrow_requirements',
    };
    assert.equal(
      canTransitionToCompleted(corruptedConfirmedEscrow, blockedScenario.ints)
        .allowed,
      false
    );
  }

  // 14. Protection de modification des annonces (canUpdateOffer)
  assert.equal(
    canUpdateOffer(otherOffer, [], 'demo-user-03').allowed,
    true
  );
  assert.equal(
    canUpdateOffer(otherOffer, [], 'demo-user-01').allowed,
    false
  );
  assert.equal(canUpdateOffer(otherOffer, [], '').allowed, false);
  assert.equal(
    canUpdateOffer(closedOffer, DEMO_TRANSACTIONS, 'demo-user-04').allowed,
    false
  );
  // Annonce liée à une transaction active -> modification strictement refusée
  const pausedOfferWithActiveTx = DEMO_OFFERS.find((o) => o.id === 'off-01')!; // tx-01 active
  assert.equal(
    canUpdateOffer(pausedOfferWithActiveTx, DEMO_TRANSACTIONS, 'demo-user-02')
      .allowed,
    false
  );
  // Annonce libre après annulation confirmée -> modification autorisée au propriétaire
  assert.equal(
    canUpdateOffer(
      acceptRes.updatedOffer,
      [confirmedCancellation],
      'demo-user-03'
    ).allowed,
    true
  );

  // 15. Utilitaires Realtime : exécuteur coalescé, notifications et tri des conversations
  let executionCount = 0;
  let releaseFirstRun!: () => void;
  const firstRunGate = new Promise<void>((resolve) => {
    releaseFirstRun = resolve;
  });
  const coalescedRunner = createCoalescedAsyncRunner(async () => {
    executionCount += 1;
    if (executionCount === 1) {
      await firstRunGate;
    }
  });

  // Rafale de 4 déclenchements simultanés -> 1 exécution active + exactement 1 relance coalescée
  const run1 = coalescedRunner();
  const run2 = coalescedRunner();
  const run3 = coalescedRunner();
  const run4 = coalescedRunner();
  assert.equal(executionCount, 1);
  assert.equal(run1, run2);
  assert.equal(run2, run3);
  assert.equal(run3, run4);

  releaseFirstRun();
  await run1;
  assert.equal(
    executionCount,
    2,
    'Une rafale pendant un chargement actif doit déclencher exactement 1 relance fraîche'
  );

  // Un échec transitoire ne doit jamais bloquer les futurs déclenchements
  let failOnce = true;
  const recoverableRunner = createCoalescedAsyncRunner(async () => {
    if (failOnce) {
      failOnce = false;
      throw new Error('Erreur réseau simulée');
    }
  });
  await assert.rejects(recoverableRunner(), /Erreur réseau simulée/);
  await recoverableRunner();

  // Mapping des types de notifications Realtime
  assert.equal(
    mapDatabaseNotificationRow({
      id: 'db-n1',
      title: 'Nouvelle demande',
      body: 'Un membre souhaite échanger',
      notification_type: 'exchange_request',
      read_at: null,
      created_at: '2026-12-10T10:00:00.000Z',
    }).targetModule,
    'my-offers'
  );
  const mappedMsgNotif = mapDatabaseNotificationRow({
    id: 'db-n2',
    title: 'Nouveau message',
    body: 'Bonjour',
    notification_type: 'message',
    read_at: '2026-12-10T10:05:00.000Z',
    created_at: '2026-12-10T10:01:00.000Z',
  });
  assert.equal(mappedMsgNotif.targetModule, 'messaging');
  assert.equal(mappedMsgNotif.read, true);
  assert.equal(
    mapDatabaseNotificationRow({
      id: 'db-n3',
      title: 'Séquestre',
      body: 'Consentement enregistré',
      notification_type: 'escrow',
      read_at: null,
      created_at: '2026-12-10T10:02:00.000Z',
    }).targetModule,
    'transactions'
  );

  // Fusion des notifications DB et locales éphémères sans doublons
  const mergedNotifs = mergePersistedNotifications(
    [mappedMsgNotif],
    [
      {
        id: 'notif-local-1',
        title: 'Locale',
        description: 'Action locale',
        timestamp: '10:00',
        read: false,
        targetModule: 'menu',
      },
      {
        id: 'db-n2',
        title: 'Ancienne copie',
        description: 'Ancien état',
        timestamp: '10:01',
        read: false,
        targetModule: 'messaging',
      },
    ]
  );
  assert.equal(mergedNotifs.length, 2);
  assert.equal(mergedNotifs[0].id, 'db-n2');
  assert.equal(mergedNotifs[0].read, true);
  assert.equal(mergedNotifs[1].id, 'notif-local-1');

  // Tri des conversations par horodatage numérique réel (évite les erreurs de tri sur chaînes fr-FR)
  const sortedConvs = sortConversationsByNewest([
    {
      conversation: {
        id: 'conv-older-day-30',
        offerId: 'off-1',
        peerId: 'u1',
        peerName: 'Membre A',
        peerCountry: 'Sénégal',
        peerVerified: false,
        unreadCount: 0,
        lastMessageAt: '30/11/2026 23:00:00',
        messages: [],
        isDemo: false,
      },
      sortTimestampMs: Date.parse('2026-11-30T23:00:00.000Z'),
    },
    {
      conversation: {
        id: 'conv-newer-day-02',
        offerId: 'off-2',
        peerId: 'u2',
        peerName: 'Membre B',
        peerCountry: 'Côte d’Ivoire',
        peerVerified: false,
        unreadCount: 0,
        lastMessageAt: '02/12/2026 08:00:00',
        messages: [],
        isDemo: false,
      },
      sortTimestampMs: Date.parse('2026-12-02T08:00:00.000Z'),
    },
  ]);
  assert.equal(sortedConvs[0].id, 'conv-newer-day-02');
  assert.equal(sortedConvs[1].id, 'conv-older-day-30');

  console.log('ALL_CORIS_SECURITY_AND_RULES_TESTS_PASSED');
}

void runSecurityAndRulesTests();
