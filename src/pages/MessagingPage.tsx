import React, { useEffect, useState } from 'react';
import { ArrowLeft, Send } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import type { Conversation } from '../types/coris';

interface MessagingPageProps {
  conversations: Conversation[];
  activeConversationId: string;
  isAuthenticated?: boolean;
  onSelectConversation: (convId: string) => void;
  onSendMessage: (convId: string, content: string) => void;
  onActivateDemoSession?: () => void;
}

export const MessagingPage: React.FC<MessagingPageProps> = ({
  conversations,
  activeConversationId,
  isAuthenticated = false,
  onSelectConversation,
  onSendMessage,
  onActivateDemoSession,
}) => {
  const [draft, setDraft] = useState('');
  const [mobileShowThread, setMobileShowThread] = useState(false);

  const activeConv =
    conversations.find((c) => c.id === activeConversationId) || conversations[0];

  useEffect(() => {
    if (activeConversationId && conversations.some((conversation) => conversation.id === activeConversationId)) {
      setMobileShowThread(true);
    }
  }, [activeConversationId, conversations]);

  const handleSelect = (id: string) => {
    if (!isAuthenticated) return;
    onSelectConversation(id);
    setMobileShowThread(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated || !activeConv || !draft.trim()) return;
    onSendMessage(activeConv.id, draft.trim());
    setDraft('');
  };

  if (!isAuthenticated) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Messagerie entre membres</h1>
          <p className="text-sm text-slate-300 mt-1">
            Échangez avec les autres membres pour préciser les modalités de votre échange de crédits internes. Tout règlement externe éventuel est convenu séparément entre les participants.
          </p>
        </div>

        <EmptyState
          title="Messagerie réservée aux membres disposant d’une session active"
          description="En mode visiteur non connecté, aucune conversation privée ni messagerie n’est accessible. Connectez-vous à votre compte pour accéder à la messagerie entre membres."
          action={
            onActivateDemoSession ? (
              <Button variant="primary" onClick={onActivateDemoSession}>
                Se connecter
              </Button>
            ) : undefined
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">Messagerie entre membres</h1>
        <p className="text-sm text-slate-300 mt-1">
          Échangez avec les autres membres pour préciser les modalités de votre échange de crédits internes. Tout règlement externe éventuel est convenu séparément entre les participants.
        </p>
      </div>

      <div className="bg-[#0B1830] border border-[#D4AF37]/25 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[540px]">
        {/* Conversation list */}
        <div
          className={`${
            mobileShowThread ? 'hidden lg:block' : 'block'
          } lg:col-span-4 border-b lg:border-b-0 lg:border-r border-white/10 divide-y divide-white/10`}
        >
          {conversations.map((conv) => {
            const isSelected = conv.id === activeConv?.id;
            const lastMsg = conv.messages[conv.messages.length - 1];
            return (
              <button
                key={conv.id}
                type="button"
                onClick={() => handleSelect(conv.id)}
                className={`w-full min-h-[68px] p-4 text-left transition-colors cursor-pointer ${
                  isSelected ? 'bg-[#12264A]' : 'hover:bg-white/4'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm text-white flex items-center gap-1.5">
                    <span>{conv.peerName}</span>
                  </span>
                  <span className="text-[11px] text-slate-400 tabular-nums">
                    {conv.lastMessageAt}
                  </span>
                </div>
                <div className="text-xs text-slate-300 mt-0.5 flex items-center justify-between gap-2">
                  <span>
                    {conv.peerCountry}
                    {conv.relatedReference ? ` · ${conv.relatedReference}` : ''}
                  </span>
                  {conv.unreadCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-[#2DD4BF] text-[#061022] text-[10px] font-bold tabular-nums">
                      {conv.unreadCount}
                    </span>
                  )}
                </div>
                {lastMsg && (
                  <p className="text-xs text-slate-400 mt-2 truncate">{lastMsg.content}</p>
                )}
              </button>
            );
          })}
        </div>

        {/* Thread view */}
        {activeConv && (
          <div
            className={`${
              mobileShowThread ? 'flex' : 'hidden lg:flex'
            } lg:col-span-8 flex-col`}
          >
            <div className="px-4 sm:px-5 py-3.5 border-b border-white/10 flex items-center gap-3 bg-[#081224]">
              <button
                type="button"
                onClick={() => setMobileShowThread(false)}
                className="lg:hidden min-h-[40px] px-2.5 -ml-1 rounded-lg text-xs font-medium text-[#5EEAD4] hover:bg-white/10 inline-flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Conversations</span>
              </button>
              <div className="min-w-0">
                <div className="font-display font-semibold text-white flex items-center gap-1.5 truncate">
                  <span className="truncate">{activeConv.peerName}</span>
                </div>
                <div className="text-xs text-slate-400 truncate">
                  {activeConv.peerCountry}
                  {activeConv.relatedReference
                    ? ` · Opération ${activeConv.relatedReference}`
                    : ''}
                </div>
              </div>
            </div>

            <div className="flex-1 p-4 sm:p-5 space-y-4 overflow-y-auto max-h-[420px] bg-[#060E1F]/50">
              {activeConv.messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.isCurrentUser ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[85%] sm:max-w-[78%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                      msg.isCurrentUser
                        ? 'bg-gradient-to-r from-[#2DD4BF] to-[#22D3EE] text-[#061022] font-medium'
                        : 'bg-[#102344] border border-white/10 text-white'
                    }`}
                  >
                    {msg.content}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
                    {msg.senderName} · {msg.sentAt}
                  </div>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleSubmit}
              className="p-3 sm:p-4 border-t border-white/10 bg-[#081224] flex items-center gap-2.5"
            >
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Rédigez votre message..."
                className="flex-1 h-11 sm:h-10 px-3.5 text-sm bg-[#060E1F] text-white placeholder:text-slate-500 border border-white/15 rounded-xl focus:outline-none focus:border-[#2DD4BF]"
              />
              <Button
                type="submit"
                variant="primary"
                icon={<Send className="w-4 h-4" />}
              >
                <span className="hidden sm:inline">Envoyer</span>
                <span className="sm:hidden">OK</span>
              </Button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
