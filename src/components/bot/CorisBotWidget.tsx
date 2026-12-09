import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  PlusCircle,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  Store,
  X,
} from 'lucide-react';
import {
  createLocalOffersRepository,
  processCorisBotMessage,
  type CorisBotReply,
} from '../../services/corisBotEngine';
import { CorisBotOfferCard } from './CorisBotOfferCard';
import type {
  CompletedExchangesCountIndex,
  ModuleId,
  Offer,
} from '../../types/coris';

interface CorisBotWidgetProps {
  offers: Offer[];
  completedExchangesByMember?: CompletedExchangesCountIndex;
  onViewOffer: (offerId: string) => void;
  onNavigate: (module: ModuleId) => void;
}

interface BotChatMessage {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  reply?: CorisBotReply;
  suggestions?: string[];
  timestamp: string;
}

const INITIAL_SUGGESTIONS = [
  'Je possède 100 MLC, trouve les membres qui recherchent du MLC.',
  'Je cherche 1 800 USDT TRC20 contre XAF.',
  'Différence entre TRC20 et BEP20 ?',
  'P2P direct vs séquestre facultatif ?',
  'Comment publier une annonce ?',
];

function createWelcomeMessage(): BotChatMessage {
  return {
    id: 'bot-welcome',
    sender: 'bot',
    text:
      'Bonjour ! Je suis **CORIS BOT**, votre assistant sur **CORIS REACTOR**.\n\nJe peux répondre à vos questions sur le fonctionnement de la plateforme (actifs, réseaux TRC20/BEP20, P2P direct, séquestre facultatif, sécurité) et rechercher pour vous des correspondances parmi les annonces actives.\n\nCORIS REACTOR est une plateforme de mise en relation : les échanges se réalisent directement entre membres, hors plateforme.',
    suggestions: INITIAL_SUGGESTIONS,
    timestamp: 'À l’instant',
  };
}

function renderFormattedText(text: string): React.ReactNode {
  return text.split('\n').map((line, lineIdx) => {
    const parts = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
    return (
      <p key={lineIdx} className={lineIdx > 0 ? 'mt-1.5' : undefined}>
        {parts.map((part, partIdx) => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return (
              <strong key={partIdx} className="font-semibold text-white">
                {part.slice(2, -2)}
              </strong>
            );
          }
          if (part.startsWith('*') && part.endsWith('*')) {
            return (
              <em key={partIdx} className="italic text-[#5EEAD4]">
                {part.slice(1, -1)}
              </em>
            );
          }
          return <React.Fragment key={partIdx}>{part}</React.Fragment>;
        })}
      </p>
    );
  });
}

export const CorisBotWidget: React.FC<CorisBotWidgetProps> = ({
  offers,
  completedExchangesByMember,
  onViewOffer,
  onNavigate,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [messages, setMessages] = useState<BotChatMessage[]>(() => [
    createWelcomeMessage(),
  ]);

  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const repository = useMemo(
    () => createLocalOffersRepository(offers),
    [offers]
  );

  useEffect(() => {
    if (isOpen) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      setTimeout(() => inputRef.current?.focus(), 80);
    }
  }, [isOpen, messages.length]);

  const handleSendQuery = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || isThinking) return;

    if (trimmed === 'Publier une annonce') {
      setIsOpen(false);
      onNavigate('publish');
      return;
    }
    if (trimmed === 'Voir toutes les annonces du Marché') {
      setIsOpen(false);
      onNavigate('marketplace');
      return;
    }

    const userMsg: BotChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: trimmed,
      timestamp: 'À l’instant',
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsThinking(true);

    try {
      const reply = await processCorisBotMessage(trimmed, repository);
      const botMsg: BotChatMessage = {
        id: `bot-${Date.now() + 1}`,
        sender: 'bot',
        text: reply.text,
        reply,
        suggestions: reply.followUpSuggestions,
        timestamp: 'À l’instant',
      };
      setMessages((prev) => [...prev, botMsg]);
    } finally {
      setIsThinking(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void handleSendQuery(input);
  };

  const handleReset = () => {
    setMessages([createWelcomeMessage()]);
    setInput('');
  };

  const handleOpenOfferFromBot = (offerId: string) => {
    setIsOpen(false);
    onViewOffer(offerId);
  };

  return (
    <>
      {/* Floating CORIS BOT trigger button */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Ouvrir CORIS BOT"
          data-testid="coris-bot-fab"
          className="fixed bottom-[74px] right-3 lg:bottom-6 lg:right-6 z-40 group flex items-center gap-2.5 px-3.5 py-2.5 rounded-full bg-gradient-to-r from-[#0A1833] via-[#0F264D] to-[#0A1833] border border-[#2DD4BF]/70 hover:border-[#F2D785] shadow-[0_8px_28px_rgba(45,212,191,0.32)] transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#2DD4BF]"
        >
          <span className="w-8 h-8 rounded-full bg-gradient-to-br from-[#2DD4BF] to-[#0D9488] text-[#051021] flex items-center justify-center border border-[#F2D785]/80 shrink-0 group-hover:scale-105 transition-transform">
            <Bot className="w-4.5 h-4.5 stroke-[2.2]" />
          </span>
          <span className="text-left leading-tight pr-0.5">
            <span className="block font-display text-xs font-bold tracking-wide text-white">
              CORIS BOT
            </span>
            <span className="hidden sm:block text-[10px] text-[#5EEAD4] font-medium">
              Assistant P2P
            </span>
          </span>
        </button>
      )}

      {/* CORIS BOT Chat Drawer */}
      {isOpen && (
        <section
          aria-label="Assistant CORIS BOT"
          data-testid="coris-bot-drawer"
          className="fixed inset-x-2 bottom-[74px] top-16 sm:inset-auto sm:bottom-6 sm:right-6 sm:w-[430px] sm:h-[640px] sm:max-h-[85vh] z-50 flex flex-col rounded-2xl bg-[#071124] border border-[#2DD4BF]/55 shadow-[0_20px_60px_rgba(0,0,0,0.7)] overflow-hidden"
        >
          {/* Header */}
          <div className="px-4 py-3 bg-gradient-to-r from-[#0B1B38] via-[#0F254B] to-[#0B1B38] border-b border-[#D4AF37]/30 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative w-10 h-10 rounded-full bg-gradient-to-br from-[#2DD4BF] to-[#0D9488] border-2 border-[#D4AF37] text-[#051021] flex items-center justify-center shrink-0 shadow-md">
                <Bot className="w-5 h-5 stroke-[2.2]" />
                <span
                  aria-hidden="true"
                  className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-400 border-2 border-[#071124]"
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h2 className="font-display text-sm font-bold text-white tracking-wide">
                    CORIS BOT
                  </h2>
                  <Sparkles className="w-3.5 h-3.5 text-[#F2D785] shrink-0" />
                </div>
                <p className="text-[11px] text-[#5EEAD4] truncate">
                  Assistant conversationnel & recherche P2P
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleReset}
                aria-label="Nouvelle conversation"
                title="Nouvelle conversation"
                className="w-8 h-8 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Fermer CORIS BOT"
                title="Fermer"
                className="w-8 h-8 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Non-custodial Reminder Strip */}
          <div className="px-3.5 py-2 bg-[#060E1F] border-b border-white/10 flex items-center gap-2 text-[10.5px] text-slate-300 shrink-0">
            <ShieldAlert className="w-3.5 h-3.5 text-[#E6C776] shrink-0" />
            <span>
              Mise en relation P2P uniquement · Échanges réalisés hors plateforme.
            </span>
          </div>

          {/* Messages Stream */}
          <div
            data-testid="coris-bot-messages"
            className="flex-1 overflow-y-auto p-3.5 space-y-3.5 bg-[#060E1F]/60"
          >
            {messages.map((msg) => {
              const isUser = msg.sender === 'user';
              const searchRes = msg.reply?.searchResult;
              const hasMatches =
                Boolean(searchRes) &&
                (searchRes!.exactMatches.length > 0 ||
                  searchRes!.partialMatches.length > 0);
              const noMatchesFound =
                Boolean(searchRes) &&
                searchRes!.exactMatches.length === 0 &&
                searchRes!.partialMatches.length === 0;

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col gap-2 ${
                    isUser ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      isUser
                        ? 'bg-gradient-to-r from-[#2DD4BF] to-[#14B8A6] text-[#051021] font-medium rounded-br-sm'
                        : 'bg-[#0B1830] border border-white/12 text-slate-200 rounded-bl-sm'
                    }`}
                  >
                    {isUser ? msg.text : renderFormattedText(msg.text)}
                  </div>

                  {/* Structured Search Results */}
                  {hasMatches && searchRes && (
                    <div className="w-full space-y-2.5 pt-0.5">
                      {searchRes.exactMatches.length > 0 && (
                        <div className="space-y-2">
                          <div className="text-[11px] font-semibold text-[#5EEAD4] uppercase tracking-wider px-0.5">
                            Correspondances exactes ({searchRes.exactMatches.length})
                          </div>
                          {searchRes.exactMatches.map((match) => (
                            <CorisBotOfferCard
                              key={`exact-${match.offer.id}`}
                              match={match}
                              completedExchangesByMember={completedExchangesByMember}
                              onViewOffer={handleOpenOfferFromBot}
                            />
                          ))}
                        </div>
                      )}

                      {searchRes.partialMatches.length > 0 && (
                        <div className="space-y-2">
                          <div className="text-[11px] font-semibold text-[#F2D785] uppercase tracking-wider px-0.5">
                            Correspondances partielles ({searchRes.partialMatches.length})
                          </div>
                          {searchRes.partialMatches.map((match) => (
                            <CorisBotOfferCard
                              key={`partial-${match.offer.id}`}
                              match={match}
                              completedExchangesByMember={completedExchangesByMember}
                              onViewOffer={handleOpenOfferFromBot}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* No match helpful CTAs */}
                  {noMatchesFound && (
                    <div className="w-full rounded-xl bg-[#0B1830] border border-[#D4AF37]/35 p-3 space-y-2.5">
                      <p className="text-xs text-slate-300 leading-relaxed">
                        Vous pouvez élargir votre recherche sur le Marché P2P ou publier votre propre annonce avec vos conditions.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setIsOpen(false);
                            onNavigate('marketplace');
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#060E1F] border border-[#2DD4BF]/50 hover:border-[#2DD4BF] text-xs font-semibold text-[#5EEAD4] cursor-pointer"
                        >
                          <Store className="w-3.5 h-3.5" />
                          <span>Élargir la recherche</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setIsOpen(false);
                            onNavigate('publish');
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D4AF37] hover:bg-[#F2D785] text-xs font-bold text-[#061022] cursor-pointer"
                        >
                          <PlusCircle className="w-3.5 h-3.5" />
                          <span>Publier une annonce</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Suggested clickable prompts */}
                  {msg.suggestions && msg.suggestions.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 w-full pt-0.5">
                      {msg.suggestions.map((suggestion) => (
                        <button
                          key={suggestion}
                          type="button"
                          onClick={() => void handleSendQuery(suggestion)}
                          className="text-left text-[11px] px-2.5 py-1.5 rounded-lg bg-[#0B1830] hover:bg-[#132952] border border-[#D4AF37]/35 hover:border-[#2DD4BF] text-slate-200 hover:text-white transition-colors cursor-pointer"
                        >
                          {suggestion}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            {isThinking && (
              <div className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[#0B1830] border border-white/10 text-xs text-[#5EEAD4]">
                <span>Analyse des annonces en cours...</span>
              </div>
            )}

            <div ref={scrollEndRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={handleSubmit}
            className="p-3 bg-[#081224] border-t border-white/12 flex items-center gap-2 shrink-0"
          >
            <input
              ref={inputRef}
              type="text"
              aria-label="Message pour CORIS BOT"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Question ou recherche (ex: 100 MLC)..."
              className="flex-1 min-w-0 h-10 px-3 text-xs sm:text-sm bg-[#060E1F] text-white placeholder:text-slate-400 border border-white/15 rounded-xl focus:outline-none focus:border-[#2DD4BF]"
            />
            <button
              type="submit"
              disabled={!input.trim() || isThinking}
              aria-label="Envoyer"
              className="h-10 px-3.5 rounded-xl bg-[#2DD4BF] hover:bg-[#5EEAD4] disabled:opacity-45 disabled:cursor-not-allowed text-[#051021] font-bold text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Envoyer</span>
            </button>
          </form>
        </section>
      )}
    </>
  );
};
