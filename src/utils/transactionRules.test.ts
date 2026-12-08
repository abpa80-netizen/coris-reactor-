/// <reference types="node" />
import assert from 'node:assert/strict';
import {
  applyDeclarativeProof,
  canTransitionToCompleted,
  confirmPartyReceipt,
  evaluateEscrowActivation,
  getAuthorizedPartyForTransaction,
  grantPartyEscrowConsent,
} from './transactionRules';
import { getConfirmedCompletedExchangesCount } from './marketplaceQuery';
import {
  createLocalOffersRepository,
  processCorisBotMessage,
} from '../services/corisBotEngine';
import {
  DEMO_INTERMEDIARIES,
  DEMO_OFFERS,
  DEMO_TRANSACTIONS,
} from '../data/demoData';
import type { Intermediary, Transaction } from '../types/coris';

async function runSecurityAndRulesTests(): Promise<void> {
  const p2pTx = DEMO_TRANSACTIONS.find((t) => t.id === 'tx-02')!;
  const escrowTx = DEMO_TRANSACTIONS.find((t) => t.id === 'tx-01')!;

  // 1. Côté autorisé et refus d'action pour le compte de l'autre partie
  assert.equal(getAuthorizedPartyForTransaction(p2pTx), 'buyer');

  // Tentative de confirmation vendeur alors que currentUserSide === 'buy' -> refusée
  const spoofedSellerConfirm = confirmPartyReceipt(
    p2pTx,
    'seller',
    DEMO_INTERMEDIARIES,
    '12:00'
  );
  assert.equal(spoofedSellerConfirm.sellerConfirmedReceipt, false);
  assert.equal(spoofedSellerConfirm.buyerConfirmedReceipt, false);
  assert.equal(spoofedSellerConfirm.status, 'awaiting_payment');

  // Tentative de consentement séquestre vendeur alors que currentUserSide === 'buy' -> refusée
  const spoofedSellerEscrowConsent = grantPartyEscrowConsent(
    { ...escrowTx, buyerEscrowAccepted: false, sellerEscrowAccepted: false },
    'seller',
    DEMO_INTERMEDIARIES,
    '12:01'
  );
  assert.equal(spoofedSellerEscrowConsent.sellerEscrowAccepted, false);
  assert.equal(spoofedSellerEscrowConsent.buyerEscrowAccepted, false);

  // 2. Confirmation acheteur seule -> jamais 'completed'
  const afterBuyer = confirmPartyReceipt(
    p2pTx,
    'buyer',
    DEMO_INTERMEDIARIES,
    '12:02'
  );
  assert.equal(afterBuyer.buyerConfirmedReceipt, true);
  assert.equal(afterBuyer.sellerConfirmedReceipt, false);
  assert.equal(afterBuyer.status, 'awaiting_counterparty_confirmation');
  assert.notEqual(afterBuyer.status, 'completed');

  // Seconde confirmation depuis le côté vendeur -> passage à 'completed'
  const sellerViewTx: Transaction = { ...afterBuyer, currentUserSide: 'sell' };
  const afterBoth = confirmPartyReceipt(
    sellerViewTx,
    'seller',
    DEMO_INTERMEDIARIES,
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
      declaredBy: escrowTx.buyerName,
      networkOrChannel: 'Wave Sénégal',
      amountLabel: '738 000 XOF',
      recipientLabel: escrowTx.sellerName,
      txid: 'WV-BLOCKED-1',
      declaredAt: '12:06',
    },
    DEMO_INTERMEDIARIES,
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
      declaredBy: p2pTx.buyerName,
      networkOrChannel: 'USDT (TRC20)',
      amountLabel: '650 USDT',
      recipientLabel: p2pTx.sellerName,
      txid: '0xDECLARATIVEONLY',
      declaredAt: '12:08',
    },
    DEMO_INTERMEDIARIES,
    '12:08'
  );
  assert.equal(proofOnP2P.proofs.length, 1);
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
  const sellerSideEscrow: Transaction = { ...escrowTx, currentUserSide: 'sell' };
  const sellerConsentedNoLegal = grantPartyEscrowConsent(
    sellerSideEscrow,
    'seller',
    DEMO_INTERMEDIARIES,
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
      legalAuthReference: 'LIC-SN-OFFICIAL-2026',
    },
  ];
  const sellerConsentedWithLegal = grantPartyEscrowConsent(
    sellerSideEscrow,
    'seller',
    legalIntermediaries,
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
      declaredBy: sellerConsentedWithLegal.sellerName,
      networkOrChannel: 'Wave Sénégal',
      amountLabel: '738 000 XOF',
      recipientLabel: sellerConsentedWithLegal.buyerName,
      txid: 'WV-OK-1',
      declaredAt: '12:13',
    },
    legalIntermediaries,
    '12:13'
  );
  assert.equal(proofOnActivatedEscrow.proofs.length, 1);
  assert.equal(proofOnActivatedEscrow.proofs[0].verified, false);
  assert.equal(proofOnActivatedEscrow.status, 'proof_declared');

  // 5. Compteur et garde de clôture
  assert.equal(
    canTransitionToCompleted(
      DEMO_TRANSACTIONS.find((t) => t.id === 'tx-04')!,
      DEMO_INTERMEDIARIES
    ).allowed,
    false
  );
  assert.equal(
    getConfirmedCompletedExchangesCount('Amadou Kouyaté', DEMO_TRANSACTIONS),
    1
  );

  // 6. CORIS BOT : réponses explicites sur KYC, litiges et arbitrage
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

  console.log('ALL_CORIS_SECURITY_AND_RULES_TESTS_PASSED');
}

void runSecurityAndRulesTests();
