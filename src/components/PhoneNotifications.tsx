/**
 * PhoneNotifications — pequeno aviso quando chega uma mensagem nova com o
 * telemóvel fechado. Clicar abre a conversa.
 */
import { useEffect, useRef, useState } from 'react';
import { MessageCircle, X } from 'lucide-react';
import { useGame } from '../context/GameContext';
import { useSocial } from '../net/socialStore';
import type { SocialMessage } from '../net/socket';
import { sound } from '../utils/audio';

export function PhoneNotifications() {
  const { phoneOpen, phoneContactId, openPhone } = useGame();
  const social = useSocial();
  const [toast, setToast] = useState<SocialMessage | null>(null);
  const seen = useRef<string | null>(null);
  const mountedAt = useRef(Date.now());

  useEffect(() => {
    if (!social.me) return;
    const incoming = social.messages.filter(
      (message) =>
        message.to === social.me!.id &&
        !message.read &&
        message.at > mountedAt.current &&
        message.id !== seen.current
    );
    const latest = incoming[incoming.length - 1];
    if (!latest) return;
    if (phoneOpen && phoneContactId === latest.from) return;
    seen.current = latest.id;
    setToast(latest);
    sound.playChime();
    const timer = setTimeout(() => setToast(null), 6500);
    return () => clearTimeout(timer);
  }, [social.messages, social.me, phoneOpen, phoneContactId]);

  if (!toast) return null;

  const sender =
    social.friends.find((friend) => friend.id === toast.from) ||
    social.online.find((profile) => profile.id === toast.from);
  const senderName = sender?.name || 'Cidadão Blue';

  return (
    <div className="fixed top-4 right-2 md:right-4 z-[85] w-[min(320px,calc(100vw-1rem))] pointer-events-auto">
      <div className="rounded-2xl bg-slate-950/95 backdrop-blur-md border border-cyan-500/50 shadow-2xl p-3 flex items-start gap-2.5">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center text-white font-black shrink-0">
          {senderName.charAt(0).toUpperCase()}
        </div>
        <button
          onClick={() => {
            openPhone('messages', toast.from);
            setToast(null);
          }}
          className="min-w-0 flex-1 text-left"
        >
          <div className="flex items-center gap-1.5">
            <MessageCircle size={11} className="text-cyan-400" />
            <span className="text-[10px] font-bold text-cyan-300 truncate">{senderName}</span>
          </div>
          <div className="text-[11px] text-slate-200 line-clamp-2 mt-0.5">{toast.text}</div>
          <div className="text-[9px] text-slate-500 mt-0.5">Toca para abrir no telemóvel</div>
        </button>
        <button
          onClick={() => setToast(null)}
          className="w-6 h-6 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 flex items-center justify-center shrink-0"
          title="Fechar"
        >
          <X size={12} />
        </button>
      </div>
    </div>
  );
}
