import React from 'react';
import { Info } from 'lucide-react';

interface DemoBannerProps {
  compact?: boolean;
}

export const DemoBanner: React.FC<DemoBannerProps> = ({ compact = false }) => {
  return (
    <div
      role="note"
      className={`flex items-start sm:items-center justify-between gap-3 rounded-xl border border-[#D4AF37]/35 bg-[#D4AF37]/10 px-4 ${
        compact ? 'py-2.5' : 'py-3'
      } text-xs text-slate-200`}
    >
      <div className="flex items-start sm:items-center gap-2.5">
        <Info className="w-4 h-4 text-[#E6C776] shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
        <p className="leading-relaxed">
          <strong className="font-semibold text-[#F2D785]">Environnement de démonstration locale :</strong>{' '}
          les profils, offres et transactions affichés sont fictifs pour valider l’interface. La connexion Supabase interviendra à l’étape suivante.
        </p>
      </div>
    </div>
  );
};
