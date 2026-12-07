import type { AssetType } from '../types/coris';

export const HERO_HANDSHAKE_IMAGE = '/src/assets/images/hero_coris_handshake_1796618461271.jpg';
export const CARD_P2P_DIRECT_IMAGE = '/src/assets/images/card_p2p_direct_1796618460587.jpg';
export const CARD_ESCROW_OPTIONAL_IMAGE = '/src/assets/images/card_escrow_optional_1796618460715.jpg';

export function getOfferImage(assetType: AssetType): string {
  switch (assetType) {
    case 'Reactor':
      return '/src/assets/images/offer_reactor_corridor_1796618460812.jpg';
    case 'MLC':
      return '/src/assets/images/offer_mlc_diaspora_1796618461205.jpg';
    case 'Devise externe':
      return '/src/assets/images/offer_crypto_corridor_1796618460671.jpg';
  }
}
