/**
 * BluePhone — telemóvel Android do Blue World.
 *
 * • Mensagens diretas com outros cidadãos (online e offline)
 * • Chamadas de voz WebRTC
 * • Lista de amigos e pedidos de amizade
 * • Perfil e número curto de extensão
 *
 * Os dados vêm do servidor através do socialStore; nada é inventado localmente.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BatteryFull,
  Check,
  ChevronRight,
  Download,
  ExternalLink,
  Globe,
  Heart,
  Home,
  MessageCircle,
  Phone,
  PhoneCall,
  PhoneIncoming,
  PhoneMissed,
  PhoneOutgoing,
  RefreshCw,
  Save,
  Search,
  Send,
  ShoppingBag,
  Signal,
  Sparkles,
  UserPlus,
  Users,
  Video,
  Wifi,
  X,
} from 'lucide-react';
import { useGame } from '../context/GameContext';
import {
  acceptFriendRequest,
  conversationWith,
  markConversationRead,
  removeFriend,
  sendDirectMessage,
  sendFriendRequest,
  unreadCount,
  useSocial,
  type SocialSnapshot,
} from '../net/socialStore';
import { callCitizen } from '../net/callManager';
import type { SocialCallLog, SocialMessage, SocialProfile } from '../net/socket';
import { sound } from '../utils/audio';
import {
  characterPlugin,
  SKINS,
  HAIRS,
  TOPS,
  BOTTOMS,
  SHOES,
  type CharacterStyle,
  type HairStyle,
} from '../game3d/characterPlugin';

const AVATAR_COLORS = [
  'from-cyan-500 to-blue-600',
  'from-fuchsia-500 to-purple-600',
  'from-emerald-500 to-teal-600',
  'from-amber-500 to-orange-600',
  'from-rose-500 to-pink-600',
  'from-indigo-500 to-violet-600',
];

function colorFor(id: string) {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

function formatClock(ts: number) {
  if (!ts) return '';
  const d = new Date(ts);
  const today = new Date();
  const sameDay =
    d.getDate() === today.getDate() &&
    d.getMonth() === today.getMonth() &&
    d.getFullYear() === today.getFullYear();
  if (sameDay) {
    return d.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit' });
}

function formatDuration(ms: number) {
  const total = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function profileFor(id: string, social: SocialSnapshot): SocialProfile {
  if (social.me?.id === id) return social.me;
  const friend = social.friends.find((f) => f.id === id);
  if (friend) return friend;
  const online = social.online.find((p) => p.id === id);
  if (online) return online;
  const requested = social.requests
    .map((r) => r.fromProfile)
    .find((p): p is SocialProfile => Boolean(p && p.id === id));
  if (requested) return requested;
  const guest = id.startsWith('BW-GUEST');
  return {
    id,
    name: guest ? 'Visitante Blue' : `Cidadão ${id.slice(-4).toUpperCase()}`,
    citizenId: id,
  };
}

function Avatar({ profile, size = 'md' }: { profile: SocialProfile; size?: 'sm' | 'md' | 'lg' }) {
  const dims =
    size === 'lg' ? 'w-20 h-20 text-2xl' : size === 'sm' ? 'w-8 h-8 text-xs' : 'w-11 h-11 text-sm';
  const initial = (profile.name || '?').trim().charAt(0).toUpperCase() || '?';
  return (
    <div
      className={`${dims} shrink-0 rounded-2xl bg-gradient-to-br ${colorFor(profile.id)} flex items-center justify-center font-black text-white shadow-lg`}
    >
      {initial}
    </div>
  );
}

function EmptyState({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6 gap-3 text-slate-400">
      <div className="w-14 h-14 rounded-3xl bg-slate-800/80 border border-slate-700 flex items-center justify-center text-cyan-400">
        {icon}
      </div>
      <div className="text-sm font-bold text-slate-200">{title}</div>
      <div className="text-[11px] leading-relaxed max-w-[260px]">{text}</div>
    </div>
  );
}

type Thread = {
  id: string;
  profile: SocialProfile;
  last: SocialMessage;
  unread: number;
  online: boolean;
};

type StoreApp = {
  id: string;
  name: string;
  icon: string;
  url: string;
  desc: string;
  gradient: string;
};

const STORE_APPS: StoreApp[] = [
  {
    id: 'blue-pedia',
    name: 'BluePedia',
    icon: '📚',
    url: 'https://pt.wikipedia.org',
    desc: 'Enciclopédia livre para pesquisar enquanto jogas.',
    gradient: 'from-slate-600 to-slate-800',
  },
  {
    id: 'blue-maps',
    name: 'Blue Maps',
    icon: '🗺️',
    url: 'https://www.openstreetmap.org',
    desc: 'Mapas do mundo real e ruas de qualquer cidade.',
    gradient: 'from-emerald-600 to-teal-800',
  },
  {
    id: 'blue-news',
    name: 'Blue News',
    icon: '📰',
    url: 'https://news.google.com',
    desc: 'Notícias do mundo real sem sair do Blue World.',
    gradient: 'from-sky-600 to-blue-800',
  },
  {
    id: 'blue-tube',
    name: 'BlueTube',
    icon: '▶️',
    url: 'https://www.youtube.com',
    desc: 'Vídeos, música e canais que gostas.',
    gradient: 'from-rose-600 to-red-800',
  },
  {
    id: 'blue-shop',
    name: 'BlueShop',
    icon: '🛍️',
    url: 'https://www.amazon.com',
    desc: 'Compras online no navegador do telemóvel.',
    gradient: 'from-amber-500 to-orange-700',
  },
  {
    id: 'blue-music',
    name: 'BlueMusic',
    icon: '🎵',
    url: 'https://soundcloud.com',
    desc: 'Música para acompanhar o teu dia na cidade.',
    gradient: 'from-orange-500 to-rose-700',
  },
  {
    id: 'blue-games',
    name: 'BlueGames',
    icon: '🎮',
    url: 'https://itch.io',
    desc: 'Jogos independentes para jogar no telemóvel.',
    gradient: 'from-fuchsia-600 to-purple-800',
  },
  {
    id: 'blue-weather',
    name: 'BlueWeather',
    icon: '🌤️',
    url: 'https://www.weather.com',
    desc: 'O tempo no mundo real, cidade a cidade.',
    gradient: 'from-cyan-500 to-sky-700',
  },
];

const TAB_TITLES: Record<string, string> = {
  home: 'Início',
  browser: 'Navegador',
  store: 'Blue Store',
  discover: 'Descobrir',
  character: 'Personagem',
  messages: 'Mensagens',
  calls: 'Chamadas',
  friends: 'Amigos',
  profile: 'Perfil',
};

const INSTALL_KEY = 'bw-store-installed';

const HOME_APPS = [
  { tab: 'browser', label: 'Navegador', icon: '🌐', gradient: 'from-sky-500 to-blue-700' },
  { tab: 'store', label: 'Blue Store', icon: '🛍️', gradient: 'from-fuchsia-500 to-purple-700' },
  { tab: 'discover', label: 'Descobrir', icon: '💙', gradient: 'from-rose-500 to-pink-700' },
  { tab: 'character', label: 'Personagem', icon: '🧑‍🎤', gradient: 'from-amber-500 to-orange-700' },
  { tab: 'messages', label: 'Mensagens', icon: '💬', gradient: 'from-cyan-500 to-teal-700' },
  { tab: 'calls', label: 'Chamadas', icon: '📞', gradient: 'from-emerald-500 to-green-700' },
  { tab: 'friends', label: 'Amigos', icon: '👥', gradient: 'from-indigo-500 to-violet-700' },
  { tab: 'profile', label: 'Perfil', icon: '👤', gradient: 'from-slate-500 to-slate-700' },
] as const;

const HAIR_OPTIONS: { id: HairStyle; label: string }[] = [
  { id: 'curto', label: 'Curto' },
  { id: 'longo', label: 'Longo' },
  { id: 'rabo', label: 'Rabo' },
  { id: 'calvo', label: 'Calvo' },
  { id: 'moicano', label: 'Moicano' },
  { id: 'afro', label: 'Afro' },
];

const ACCESSORY_OPTIONS: { id: CharacterStyle['accessory']; label: string }[] = [
  { id: 'none', label: 'Nenhum' },
  { id: 'oculos', label: 'Óculos' },
  { id: 'bone', label: 'Boné' },
  { id: 'mochila', label: 'Mochila' },
  { id: 'brincos', label: 'Brincos' },
];

const BROWSER_SHORTCUTS = [
  { label: 'Exemplo', url: 'https://example.com' },
  { label: 'BluePedia', url: 'https://pt.wikipedia.org' },
  { label: 'Mapas', url: 'https://www.openstreetmap.org' },
  { label: 'Notícias', url: 'https://news.google.com' },
];

function loadInstalledApps(): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(INSTALL_KEY) || '[]');
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

function normalizeUrl(value: string): string {
  let url = value.trim();
  if (!url) return '';
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

export function BluePhone() {
  const { phoneOpen, phoneTab, phoneContactId, openPhone, closePhone, citizenId } = useGame();
  const social = useSocial();
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const [notice, setNotice] = useState<string | null>(null);
  const [address, setAddress] = useState('https://example.com');
  const [browserUrl, setBrowserUrl] = useState('https://example.com');
  const [browserKey, setBrowserKey] = useState(0);
  const [installed, setInstalled] = useState<string[]>(loadInstalledApps);
  const characterSeed = citizenId || 'anon';
  const [character, setCharacter] = useState<CharacterStyle>(() => {
    const saved = characterPlugin.load();
    if (saved && saved.seed === characterSeed) return saved;
    return characterPlugin.generate(characterSeed);
  });
  const messagesEnd = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!phoneOpen) return;
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, [phoneOpen]);

  // Atalhos do PWA: /?phone=home|messages|friends|calls|profile|browser|store|discover|character
  useEffect(() => {
    const tab = new URLSearchParams(window.location.search).get('phone');
    const valid = ['home', 'messages', 'calls', 'friends', 'profile', 'browser', 'store', 'discover', 'character'];
    if (tab && valid.includes(tab)) {
      openPhone(tab as any);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const me = social.me || {
    id: citizenId || 'anon',
    name: 'Cidadão Blue',
    citizenId: citizenId || 'anon',
    extension: '—',
  };
  const totalUnread = unreadCount(social);

  const activeContact = phoneContactId ? profileFor(phoneContactId, social) : null;
  const activeMessages = phoneContactId ? conversationWith(phoneContactId, social) : [];
  const isFriend = phoneContactId ? social.friends.some((f) => f.id === phoneContactId) : false;

  // Marca como lidas as mensagens da conversa aberta.
  useEffect(() => {
    if (phoneOpen && phoneContactId) markConversationRead(phoneContactId);
  }, [phoneOpen, phoneContactId, activeMessages.length]);

  // Auto-scroll para a última mensagem.
  useEffect(() => {
    if (phoneContactId) {
      requestAnimationFrame(() => {
        messagesEnd.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
      });
    }
  }, [phoneContactId, activeMessages.length]);

  const threads = useMemo<Thread[]>(() => {
    const map = new Map<string, SocialMessage[]>();
    for (const message of social.messages) {
      if (!me.id) continue;
      const other = message.from === me.id ? message.to : message.from;
      if (!other || other === me.id) continue;
      const list = map.get(other) || [];
      list.push(message);
      map.set(other, list);
    }
    const result: Thread[] = [];
    for (const [id, messages] of map.entries()) {
      const last = messages[messages.length - 1];
      const profile = profileFor(id, social);
      const online = Boolean(
        social.online.some((p) => p.id === id) || social.friends.find((f) => f.id === id)?.online
      );
      result.push({
        id,
        profile,
        last,
        unread: messages.filter((m) => m.to === me.id && !m.read).length,
        online,
      });
    }
    return result.sort((a, b) => b.last.at - a.last.at);
  }, [social, me.id]);

  const filteredThreads = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return threads;
    return threads.filter(
      (t) =>
        t.profile.name.toLowerCase().includes(q) ||
        t.profile.citizenId.toLowerCase().includes(q) ||
        (t.profile.extension || '').includes(q)
    );
  }, [threads, query]);

  const friendIds = useMemo(() => new Set(social.friends.map((f) => f.id)), [social.friends]);
  const onlineCitizens = useMemo(
    () => social.online.filter((p) => p.id !== me.id && !friendIds.has(p.id)),
    [social.online, friendIds, me.id]
  );
  const sortedCalls = useMemo(
    () => [...social.calls].sort((a, b) => b.at - a.at).slice(0, 40),
    [social.calls]
  );

  const flash = (message: string) => {
    setNotice(message);
    setTimeout(() => setNotice(null), 2600);
  };

  const submitMessage = (event: React.FormEvent) => {
    event.preventDefault();
    if (!phoneContactId || !draft.trim()) return;
    sendDirectMessage(phoneContactId, draft, activeContact?.name);
    setDraft('');
    sound.playClick();
  };

  const startCall = (profile: SocialProfile) => {
    callCitizen(profile);
    sound.playClick();
  };

  const startVideoCall = (profile: SocialProfile) => {
    callCitizen(profile, true);
    sound.playClick();
  };

  const openBrowser = (url: string) => {
    const normalized = normalizeUrl(url);
    if (!normalized) {
      flash('Endereço inválido. Escreve um site como exemplo.com');
      return;
    }
    setBrowserUrl(normalized);
    setAddress(normalized);
    setBrowserKey((value) => value + 1);
    openPhone('browser');
  };

  const submitAddress = (event: React.FormEvent) => {
    event.preventDefault();
    openBrowser(address);
  };

  const toggleInstall = (app: StoreApp) => {
    setInstalled((previous) => {
      const next = previous.includes(app.id)
        ? previous.filter((id) => id !== app.id)
        : [...previous, app.id];
      try {
        localStorage.setItem(INSTALL_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
    flash(installed.includes(app.id) ? `${app.name} removida.` : `${app.name} instalada no telemóvel.`);
    sound.playClick();
  };

  const regenerateFace = () => {
    const seed = `${citizenId || 'anon'}-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6)}`;
    const fresh = characterPlugin.generate(seed, character.name);
    setCharacter((current) => ({
      ...current,
      faceSeed: `${seed}:face`,
      skin: fresh.skin,
      hair: fresh.hair,
      hairStyle: fresh.hairStyle,
      height: fresh.height,
      build: fresh.build,
      accessory: fresh.accessory,
    }));
    sound.playClick();
  };

  const saveCharacter = () => {
    const style: CharacterStyle = {
      ...character,
      seed: characterSeed,
      faceSeed: character.faceSeed || `${characterSeed}:face`,
      name: character.name || me.name,
    };
    setCharacter(style);
    characterPlugin.save(style);
    flash('Visual guardado — o teu avatar mudou no mundo.');
    sound.playChime();
  };

  const installedApps = STORE_APPS.filter((app) => installed.includes(app.id));

  if (!phoneOpen) return null;

  const tabs: { id: typeof phoneTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'home', label: 'Início', icon: <Home size={19} /> },
    { id: 'messages', label: 'Chat', icon: <MessageCircle size={19} />, badge: totalUnread },
    { id: 'store', label: 'Loja', icon: <ShoppingBag size={19} /> },
    { id: 'discover', label: 'Descobrir', icon: <Heart size={19} /> },
    { id: 'profile', label: 'Perfil', icon: <span className="text-base">👤</span> },
  ];

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-2 md:p-4"
      onClick={closePhone}
    >
      <div
        className="relative w-full max-w-[420px] h-[min(92dvh,780px)] rounded-[2.6rem] border-[6px] border-slate-800 bg-slate-950 shadow-[0_0_90px_rgba(56,189,248,0.28)] overflow-hidden flex flex-col"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Notch */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 z-20 w-28 h-5 bg-slate-950 rounded-b-2xl border-x border-b border-slate-800" />

        {/* Barra de estado Android */}
        <div className="shrink-0 flex items-center justify-between px-5 pt-2 pb-1 text-[10px] font-mono text-slate-300 bg-slate-950">
          <span>{formatClock(now)}</span>
          <span className="text-cyan-400/80 font-bold tracking-widest text-[9px]">BLUE WORLD</span>
          <span className="flex items-center gap-1.5">
            <Signal size={11} />
            <Wifi size={11} />
            <BatteryFull size={13} className="text-emerald-400" />
          </span>
        </div>

        {/* Cabeçalho da app */}
        <div className="shrink-0 flex items-center gap-2 px-4 py-2.5 border-b border-slate-800/80 bg-slate-900/60">
          {phoneContactId && phoneTab === 'messages' ? (
            <>
              <button
                onClick={() => openPhone('messages', null)}
                className="w-8 h-8 rounded-xl bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-300 transition"
                title="Voltar"
              >
                <ArrowLeft size={17} />
              </button>
              {activeContact && <Avatar profile={activeContact} size="sm" />}
              <div className="min-w-0 flex-1">
                <div className="text-xs font-black text-slate-100 truncate">{activeContact?.name}</div>
                <div className="text-[9px] text-emerald-400 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  {social.online.some((p) => p.id === phoneContactId) ? 'Online agora' : 'Mensagem offline'}
                </div>
              </div>
              {activeContact && (
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => startCall(activeContact)}
                    className="w-9 h-9 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center transition"
                    title="Chamada de voz"
                  >
                    <PhoneCall size={16} />
                  </button>
                  <button
                    onClick={() => startVideoCall(activeContact)}
                    className="w-9 h-9 rounded-xl bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center transition"
                    title="Videochamada"
                  >
                    <Video size={16} />
                  </button>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center text-white text-sm font-black shadow-lg">
                B
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-black text-slate-100">
                  {TAB_TITLES[phoneTab] || 'Blue World'}
                </div>
                <div className="text-[9px] text-slate-400">
                  {social.connected ? 'Ligado ao mundo' : 'A ligar…'} · {me.extension || '—'}
                </div>
              </div>
              {totalUnread > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white text-[9px] font-black">
                  {totalUnread}
                </span>
              )}
              <button
                onClick={closePhone}
                className="w-8 h-8 rounded-xl bg-slate-800 hover:bg-rose-900/70 text-slate-300 hover:text-rose-300 flex items-center justify-center transition"
                title="Fechar telemóvel"
              >
                <X size={17} />
              </button>
            </>
          )}
        </div>

        {/* Aviso flutuante */}
        {(notice || social.error) && (
          <div className="absolute top-16 left-1/2 -translate-x-1/2 z-30 px-3 py-1.5 rounded-xl bg-slate-900/95 border border-cyan-500/50 text-[10px] text-cyan-200 shadow-xl">
            {notice || social.error}
          </div>
        )}

        {/* Conteúdo */}
        <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar bg-slate-950">
          {/* ——— INÍCIO ——— */}
          {phoneTab === 'home' && (
            <div className="p-3 space-y-3">
              <div className="rounded-3xl bg-gradient-to-br from-cyan-600 via-blue-700 to-indigo-800 p-4 text-white shadow-lg shadow-cyan-950/40">
                <div className="flex items-center gap-3">
                  <Avatar profile={me} size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[9px] uppercase tracking-widest text-cyan-100/80 font-bold">
                      Bem-vindo de volta
                    </div>
                    <div className="text-sm font-black truncate">{me.name}</div>
                    <div className="text-[9px] text-cyan-100/80">
                      Ext. {me.extension || '—'} · {social.connected ? 'online' : 'a ligar…'}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-lg font-black leading-none">{formatClock(now)}</div>
                    <div className="text-[8px] uppercase text-cyan-100/70 mt-1">
                      {totalUnread} não lidas
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => openPhone('browser')}
                  className="mt-3 w-full flex items-center gap-2 p-2.5 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/20 transition text-left"
                >
                  <Globe size={16} />
                  <span className="text-[10px] font-bold flex-1">Navegar na internet</span>
                  <ChevronRight size={14} />
                </button>
              </div>

              <div className="grid grid-cols-4 gap-2">
                {HOME_APPS.map((app) => (
                  <button
                    key={app.tab}
                    onClick={() => openPhone(app.tab as any)}
                    className="flex flex-col items-center gap-1.5 p-1.5 rounded-2xl hover:bg-slate-900 transition active:scale-95"
                  >
                    <span
                      className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${app.gradient} flex items-center justify-center text-xl shadow-lg`}
                    >
                      {app.icon}
                    </span>
                    <span className="text-[9px] text-slate-300 font-bold text-center leading-tight">
                      {app.label}
                    </span>
                  </button>
                ))}
              </div>

              {installedApps.length > 0 && (
                <div>
                  <div className="text-[9px] uppercase tracking-widest text-slate-500 font-bold mb-1.5">
                    Instaladas no telemóvel
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {installedApps.map((app) => (
                      <button
                        key={app.id}
                        onClick={() => openBrowser(app.url)}
                        className="flex flex-col items-center gap-1.5 p-1.5 rounded-2xl hover:bg-slate-900 transition"
                      >
                        <span
                          className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${app.gradient} flex items-center justify-center text-lg shadow-lg`}
                        >
                          {app.icon}
                        </span>
                        <span className="text-[8px] text-slate-300 font-bold text-center leading-tight">
                          {app.name}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => openPhone('calls')}
                  className="flex items-center gap-2 p-3 rounded-2xl bg-slate-900 border border-slate-800 hover:border-emerald-500/50 transition text-left"
                >
                  <PhoneCall size={16} className="text-emerald-400" />
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold text-slate-200">Chamadas</div>
                    <div className="text-[8px] text-slate-500">voz e vídeo</div>
                  </div>
                </button>
                <button
                  onClick={() => openPhone('friends')}
                  className="flex items-center gap-2 p-3 rounded-2xl bg-slate-900 border border-slate-800 hover:border-fuchsia-500/50 transition text-left"
                >
                  <Users size={16} className="text-fuchsia-400" />
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold text-slate-200">Amigos</div>
                    <div className="text-[8px] text-slate-500">{social.friends.length} na lista</div>
                  </div>
                </button>
              </div>

              <div className="text-center text-[9px] text-slate-600 leading-relaxed pt-1">
                Blue World · telemóvel Android
                <br />
                Sites reais, mensagens, chamadas e videochamadas.
              </div>
            </div>
          )}

          {/* ——— NAVEGADOR ——— */}
          {phoneTab === 'browser' && (
            <div className="flex flex-col min-h-full">
              <form
                onSubmit={submitAddress}
                className="shrink-0 p-2.5 border-b border-slate-800 bg-slate-900/70 flex items-center gap-2"
              >
                <div className="flex-1 flex items-center gap-2 bg-slate-950 border border-slate-700 rounded-2xl px-3 py-2">
                  <Globe size={13} className="text-cyan-400 shrink-0" />
                  <input
                    value={address}
                    onChange={(event) => setAddress(event.target.value)}
                    placeholder="exemplo.com"
                    className="flex-1 min-w-0 bg-transparent text-[11px] text-slate-100 placeholder:text-slate-500 focus:outline-none"
                    inputMode="url"
                    autoCapitalize="none"
                    autoCorrect="off"
                  />
                </div>
                <button
                  type="submit"
                  className="w-9 h-9 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 flex items-center justify-center transition"
                  title="Abrir endereço"
                >
                  <ChevronRight size={17} />
                </button>
                <button
                  type="button"
                  onClick={() => setBrowserKey((value) => value + 1)}
                  className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center transition"
                  title="Recarregar"
                >
                  <RefreshCw size={14} />
                </button>
              </form>

              <div className="shrink-0 flex gap-1.5 px-2.5 py-2 overflow-x-auto no-scrollbar border-b border-slate-800/60">
                {BROWSER_SHORTCUTS.map((shortcut) => (
                  <button
                    key={shortcut.url}
                    onClick={() => openBrowser(shortcut.url)}
                    className="shrink-0 px-2.5 py-1 rounded-full bg-slate-900 border border-slate-700 text-[9px] text-slate-300 hover:border-cyan-500/60 hover:text-cyan-300 transition"
                  >
                    {shortcut.label}
                  </button>
                ))}
              </div>

              <div className="relative h-[380px] bg-white">
                <iframe
                  key={browserKey}
                  src={browserUrl}
                  title="Navegador Blue World"
                  className="absolute inset-0 w-full h-full border-0"
                  referrerPolicy="no-referrer"
                  sandbox="allow-forms allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
                />
              </div>

              <div className="shrink-0 p-2.5 border-t border-slate-800 bg-slate-900/80 flex items-center gap-2">
                <span className="text-[8px] text-slate-500 flex-1 leading-snug">
                  Alguns sites bloqueiam a incorporação por segurança. Abre fora se a página ficar em branco.
                </span>
                <a
                  href={browserUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="shrink-0 flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-300 text-[9px] font-bold transition"
                >
                  <ExternalLink size={11} /> Abrir fora
                </a>
              </div>
            </div>
          )}

          {/* ——— BLUE STORE ——— */}
          {phoneTab === 'store' && (
            <div className="p-3 space-y-3">
              <div className="rounded-3xl bg-gradient-to-br from-fuchsia-600 to-indigo-800 p-4 text-white shadow-lg">
                <div className="flex items-center gap-2 text-[9px] uppercase tracking-widest font-bold text-fuchsia-100/90">
                  <ShoppingBag size={12} /> Blue Store
                </div>
                <div className="text-sm font-black mt-1">Apps e sites para o telemóvel</div>
                <div className="text-[10px] text-white/85 mt-1 leading-relaxed">
                  Instala atalhos e abre websites reais sem sair do jogo.
                </div>
                <div className="mt-2 text-[9px] text-white/70">
                  {installedApps.length} de {STORE_APPS.length} instaladas
                </div>
              </div>

              <div className="space-y-2">
                {STORE_APPS.map((app) => {
                  const isInstalled = installed.includes(app.id);
                  return (
                    <div
                      key={app.id}
                      className="flex items-center gap-3 p-2.5 rounded-2xl bg-slate-900 border border-slate-800"
                    >
                      <div
                        className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${app.gradient} flex items-center justify-center text-xl shrink-0 shadow-md`}
                      >
                        {app.icon}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-bold text-slate-100">{app.name}</div>
                        <div className="text-[9px] text-slate-400 leading-snug">{app.desc}</div>
                      </div>
                      <div className="flex flex-col gap-1 shrink-0">
                        <button
                          onClick={() => toggleInstall(app)}
                          className={`px-2 py-1 rounded-lg text-[9px] font-black transition ${
                            isInstalled
                              ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                              : 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                          }`}
                        >
                          {isInstalled ? 'Remover' : 'Instalar'}
                        </button>
                        <button
                          onClick={() => openBrowser(app.url)}
                          className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 text-[9px] font-bold flex items-center justify-center gap-1 transition"
                        >
                          <ExternalLink size={9} /> Abrir
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ——— DESCOBRIR / CONHECER PESSOAS ——— */}
          {phoneTab === 'discover' && (
            <div className="p-3 space-y-3">
              <div className="rounded-3xl bg-gradient-to-br from-rose-600 via-pink-600 to-fuchsia-800 p-4 text-white shadow-lg">
                <div className="flex items-center gap-2 text-[9px] uppercase tracking-widest font-bold text-rose-100/90">
                  <Heart size={12} /> Descobrir pessoas
                </div>
                <div className="text-sm font-black mt-1">Conhece pessoas reais</div>
                <div className="text-[10px] text-white/85 mt-1 leading-relaxed">
                  Fala por mensagem, liga ou inicia uma videochamada com cidadãos online.
                  Cada conta é uma pessoa real do outro lado.
                </div>
                <div className="mt-2 flex items-center gap-1.5 text-[9px] text-white/80">
                  <Video size={11} /> Videochamadas ponto-a-ponto
                </div>
              </div>

              <div className="text-[9px] uppercase tracking-widest text-slate-500 font-bold">
                Online agora ({onlineCitizens.length})
              </div>
              {onlineCitizens.length === 0 ? (
                <EmptyState
                  icon={<Heart size={24} />}
                  title="Ninguém novo online"
                  text="Quando outro cidadão entrar no mundo, aparece aqui para conversarem por mensagem ou videochamada."
                />
              ) : (
                <div className="space-y-2">
                  {onlineCitizens.map((citizen) => (
                    <div
                      key={citizen.id}
                      className="flex items-center gap-2 p-2.5 rounded-2xl bg-slate-900 border border-slate-800"
                    >
                      <Avatar profile={citizen} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-bold text-slate-100 truncate">
                          {citizen.name}
                        </div>
                        <div className="text-[9px] text-emerald-400">
                          Online · Ext. {citizen.extension || '—'}
                        </div>
                      </div>
                      <button
                        onClick={() => startVideoCall(citizen)}
                        className="w-8 h-8 rounded-xl bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center transition"
                        title="Videochamada"
                      >
                        <Video size={14} />
                      </button>
                      <button
                        onClick={() => {
                          sendFriendRequest(citizen.id, citizen.name);
                          flash('Pedido de amizade enviado.');
                        }}
                        className="w-8 h-8 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-500 text-white flex items-center justify-center transition"
                        title="Adicionar amigo"
                      >
                        <UserPlus size={14} />
                      </button>
                      <button
                        onClick={() => openPhone('messages', citizen.id)}
                        className="w-8 h-8 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white flex items-center justify-center transition"
                        title="Mensagem"
                      >
                        <MessageCircle size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <button
                onClick={() => openPhone('calls')}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-2xl border border-dashed border-slate-700 text-[10px] text-slate-400 hover:text-rose-300 hover:border-rose-500/50 transition"
              >
                <PhoneCall size={13} /> Ver chamadas e amigos
              </button>
            </div>
          )}

          {/* ——— PERSONAGEM ——— */}
          {phoneTab === 'character' && (
            <div className="p-3 space-y-3">
              <div className="rounded-3xl bg-gradient-to-br from-amber-500 via-orange-600 to-rose-700 p-4 text-white shadow-lg">
                <div className="flex items-center gap-2 text-[9px] uppercase tracking-widest font-bold text-amber-100/90">
                  <Sparkles size={12} /> Character Forge
                </div>
                <div className="text-sm font-black mt-1">O teu rosto é único</div>
                <div className="text-[10px] text-white/85 mt-1 leading-relaxed">
                  Muda o rosto, cabelo, corpo e cores. O avatar 3D atualiza no mundo.
                </div>
                <button
                  onClick={regenerateFace}
                  className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-[10px] font-black transition"
                >
                  <RefreshCw size={12} /> Gerar novo rosto
                </button>
              </div>

              <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-900 border border-slate-800">
                <div
                  className="w-16 h-16 rounded-2xl border-2 border-white/20 relative overflow-hidden shrink-0"
                  style={{ background: character.skin }}
                >
                  <div className="absolute inset-x-0 top-0 h-5" style={{ background: character.hair }} />
                  <div className="absolute left-3 top-8 w-2.5 h-2.5 rounded-full bg-white">
                    <div className="w-1.5 h-1.5 rounded-full mt-0.5 ml-0.5" style={{ background: '#1e293b' }} />
                  </div>
                  <div className="absolute right-3 top-8 w-2.5 h-2.5 rounded-full bg-white">
                    <div className="w-1.5 h-1.5 rounded-full mt-0.5 ml-0.5" style={{ background: '#1e293b' }} />
                  </div>
                  <div className="absolute left-1/2 -translate-x-1/2 top-12 w-5 h-0.5 rounded bg-rose-900" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-black text-slate-100">{character.name || me.name}</div>
                  <div className="text-[9px] text-slate-400">
                    Rosto {String(character.faceSeed || character.seed).slice(-8)}
                  </div>
                  <div className="text-[9px] text-cyan-300 mt-0.5">
                    {character.hairStyle} · altura {character.height.toFixed(2)} · corpo {character.build.toFixed(2)}
                  </div>
                </div>
              </div>

              <div>
                <div className="text-[9px] uppercase tracking-widest text-slate-500 font-bold mb-1.5">Cabelo</div>
                <div className="flex flex-wrap gap-1.5">
                  {HAIR_OPTIONS.map((option) => (
                    <button
                      key={option.id}
                      onClick={() => setCharacter({ ...character, hairStyle: option.id })}
                      className={`px-2.5 py-1 rounded-xl text-[9px] font-bold border transition ${
                        character.hairStyle === option.id
                          ? 'bg-amber-500 text-slate-950 border-amber-400'
                          : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-amber-500/50'
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[9px] uppercase tracking-widest text-slate-500 font-bold mb-1.5">Tom de pele</div>
                <div className="flex flex-wrap gap-1.5">
                  {SKINS.map((color) => (
                    <button
                      key={color}
                      onClick={() => setCharacter({ ...character, skin: color })}
                      style={{ background: color }}
                      className={`w-8 h-8 rounded-xl border-2 transition ${
                        character.skin === color ? 'border-white scale-110' : 'border-slate-700'
                      }`}
                      title={color}
                    />
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[9px] uppercase tracking-widest text-slate-500 font-bold mb-1.5">Cor do cabelo</div>
                <div className="flex flex-wrap gap-1.5">
                  {HAIRS.map((color) => (
                    <button
                      key={color}
                      onClick={() => setCharacter({ ...character, hair: color })}
                      style={{ background: color }}
                      className={`w-8 h-8 rounded-xl border-2 transition ${
                        character.hair === color ? 'border-white scale-110' : 'border-slate-700'
                      }`}
                      title={color}
                    />
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[9px] uppercase tracking-widest text-slate-500 font-bold mb-1.5">Roupa</div>
                <div className="flex flex-wrap gap-1.5">
                  {TOPS.map((color) => (
                    <button
                      key={color}
                      onClick={() => setCharacter({ ...character, top: color })}
                      style={{ background: color }}
                      className={`w-8 h-8 rounded-xl border-2 transition ${
                        character.top === color ? 'border-white scale-110' : 'border-slate-700'
                      }`}
                      title={color}
                    />
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[9px] uppercase tracking-widest text-slate-500 font-bold mb-1.5">Calças</div>
                <div className="flex flex-wrap gap-1.5">
                  {BOTTOMS.map((color) => (
                    <button
                      key={color}
                      onClick={() => setCharacter({ ...character, bottom: color })}
                      style={{ background: color }}
                      className={`w-8 h-8 rounded-xl border-2 transition ${
                        character.bottom === color ? 'border-white scale-110' : 'border-slate-700'
                      }`}
                      title={color}
                    />
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[9px] uppercase tracking-widest text-slate-500 font-bold mb-1.5">Sapatos</div>
                <div className="flex flex-wrap gap-1.5">
                  {SHOES.map((color) => (
                    <button
                      key={color}
                      onClick={() => setCharacter({ ...character, shoes: color })}
                      style={{ background: color }}
                      className={`w-8 h-8 rounded-xl border-2 transition ${
                        character.shoes === color ? 'border-white scale-110' : 'border-slate-700'
                      }`}
                      title={color}
                    />
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-[9px] uppercase tracking-widest text-slate-500 font-bold">Altura</span>
                  <input
                    type="range"
                    min={0.92}
                    max={1.08}
                    step={0.01}
                    value={character.height}
                    onChange={(event) => setCharacter({ ...character, height: Number(event.target.value) })}
                    className="w-full mt-1 accent-amber-400"
                  />
                </label>
                <label className="block">
                  <span className="text-[9px] uppercase tracking-widest text-slate-500 font-bold">Corpo</span>
                  <input
                    type="range"
                    min={0.9}
                    max={1.12}
                    step={0.01}
                    value={character.build}
                    onChange={(event) => setCharacter({ ...character, build: Number(event.target.value) })}
                    className="w-full mt-1 accent-amber-400"
                  />
                </label>
              </div>

              <div>
                <div className="text-[9px] uppercase tracking-widest text-slate-500 font-bold mb-1.5">Acessório</div>
                <div className="flex flex-wrap gap-1.5">
                  {ACCESSORY_OPTIONS.map((option) => (
                    <button
                      key={option.id}
                      onClick={() => setCharacter({ ...character, accessory: option.id })}
                      className={`px-2.5 py-1 rounded-xl text-[9px] font-bold border transition ${
                        character.accessory === option.id
                          ? 'bg-amber-500 text-slate-950 border-amber-400'
                          : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-amber-500/50'
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              <button
                onClick={saveCharacter}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-black transition active:scale-[0.99]"
              >
                <Save size={14} /> Guardar visual
              </button>
            </div>
          )}

          {/* ——— MENSAGENS ——— */}
          {phoneTab === 'messages' && !phoneContactId && (
            <div className="p-3 space-y-3">
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Procurar cidadão ou extensão…"
                  className="w-full bg-slate-900 border border-slate-800 rounded-2xl pl-9 pr-3 py-2.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500/60"
                />
              </div>

              {social.friends.length > 0 && (
                <div>
                  <div className="text-[9px] uppercase tracking-widest text-slate-500 font-bold mb-1.5">
                    Amigos online
                  </div>
                  <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                    {social.friends.map((friend) => {
                      const online = social.online.some((p) => p.id === friend.id);
                      return (
                        <button
                          key={friend.id}
                          onClick={() => openPhone('messages', friend.id)}
                          className="shrink-0 w-[70px] flex flex-col items-center gap-1 p-1.5 rounded-2xl hover:bg-slate-900 transition"
                        >
                          <div className="relative">
                            <Avatar profile={friend} size="md" />
                            <span
                              className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-slate-950 ${
                                online ? 'bg-emerald-400' : 'bg-slate-600'
                              }`}
                            />
                          </div>
                          <span className="text-[9px] text-slate-300 truncate w-full text-center">
                            {friend.name.split(' ')[0]}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {filteredThreads.length === 0 ? (
                <EmptyState
                  icon={<MessageCircle size={24} />}
                  title="Sem conversas ainda"
                  text="Adiciona amigos e envia a primeira mensagem. As mensagens ficam guardadas e chegam mesmo que o outro cidadão esteja offline."
                />
              ) : (
                <div className="space-y-1">
                  {filteredThreads.map((thread) => (
                    <button
                      key={thread.id}
                      onClick={() => openPhone('messages', thread.id)}
                      className="w-full flex items-center gap-3 p-2.5 rounded-2xl hover:bg-slate-900/80 transition text-left"
                    >
                      <div className="relative">
                        <Avatar profile={thread.profile} />
                        {thread.online && (
                          <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-400 border-2 border-slate-950" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-100 truncate">
                            {thread.profile.name}
                          </span>
                          <span className="text-[9px] text-slate-500 shrink-0">
                            {formatClock(thread.last.at)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 mt-0.5">
                          <span className="text-[10px] text-slate-400 truncate">
                            {thread.last.from === me.id ? 'Tu: ' : ''}
                            {thread.last.text}
                          </span>
                          {thread.unread > 0 && (
                            <span className="shrink-0 min-w-[17px] h-[17px] px-1 rounded-full bg-cyan-500 text-slate-950 text-[9px] font-black flex items-center justify-center">
                              {thread.unread}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              <button
                onClick={() => openPhone('friends')}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-2xl border border-dashed border-slate-700 text-[11px] text-slate-400 hover:text-cyan-300 hover:border-cyan-500/50 transition"
              >
                <UserPlus size={14} /> Encontrar e adicionar amigos
              </button>
            </div>
          )}

          {/* ——— CONVERSA ——— */}
          {phoneTab === 'messages' && phoneContactId && activeContact && (
            <div className="flex flex-col h-full min-h-0">
              <div className="flex-1 overflow-y-auto p-3 space-y-2">
                {!isFriend && (
                  <div className="flex items-center justify-between gap-2 p-2 rounded-xl bg-amber-950/40 border border-amber-500/30 text-[10px] text-amber-200">
                    <span>Ainda não são amigos.</span>
                    <button
                      onClick={() => sendFriendRequest(activeContact.id, activeContact.name)}
                      className="px-2 py-1 rounded-lg bg-amber-500 text-slate-950 font-black"
                    >
                      Adicionar
                    </button>
                  </div>
                )}
                {activeMessages.length === 0 ? (
                  <EmptyState
                    icon={<MessageCircle size={24} />}
                    title={`Diz olá a ${activeContact.name.split(' ')[0]}`}
                    text="As mensagens são entregues na hora se estiver online, ou guardadas para quando voltar."
                  />
                ) : (
                  activeMessages.map((message) => {
                    const mine = message.from === me.id;
                    return (
                      <div key={message.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                        <div
                          className={`max-w-[82%] px-3 py-2 rounded-2xl text-[11px] leading-relaxed shadow-md ${
                            mine
                              ? 'bg-cyan-600 text-white rounded-br-md'
                              : 'bg-slate-800 text-slate-100 rounded-bl-md'
                          }`}
                        >
                          <div className="whitespace-pre-wrap break-words">{message.text}</div>
                          <div
                            className={`mt-1 text-[8px] flex items-center justify-end gap-1 ${
                              mine ? 'text-cyan-100/70' : 'text-slate-400'
                            }`}
                          >
                            {formatClock(message.at)}
                            {mine && <Check size={9} className={message.read ? 'text-emerald-300' : ''} />}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEnd} />
              </div>

              <form
                onSubmit={submitMessage}
                className="shrink-0 flex items-center gap-2 p-2.5 border-t border-slate-800 bg-slate-900/70"
              >
                <input
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder={`Mensagem para ${activeContact.name.split(' ')[0]}…`}
                  className="flex-1 bg-slate-950 border border-slate-700 rounded-2xl px-3 py-2.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500/60"
                />
                <button
                  type="submit"
                  disabled={!draft.trim()}
                  className="w-10 h-10 rounded-2xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 disabled:hover:bg-cyan-500 text-slate-950 flex items-center justify-center transition"
                  title="Enviar"
                >
                  <Send size={17} />
                </button>
              </form>
            </div>
          )}

          {/* ——— CHAMADAS ——— */}
          {phoneTab === 'calls' && (
            <div className="p-3 space-y-3">
              <div className="rounded-2xl bg-gradient-to-br from-emerald-950/80 to-slate-900 border border-emerald-500/30 p-3">
                <div className="text-[9px] uppercase tracking-widest text-emerald-400 font-bold">
                  Chamadas diretas
                </div>
                <div className="text-[11px] text-slate-300 mt-1">
                  Liga para amigos ou cidadãos online. O áudio vai direto entre os dois navegadores.
                </div>
              </div>

              {social.friends.length > 0 && (
                <div>
                  <div className="text-[9px] uppercase tracking-widest text-slate-500 font-bold mb-1.5">
                    Chamar um amigo
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {social.friends.slice(0, 8).map((friend) => (
                      <div
                        key={friend.id}
                        className="flex items-center gap-2 p-2 rounded-2xl bg-slate-900 border border-slate-800"
                      >
                        <Avatar profile={friend} size="sm" />
                        <div className="min-w-0 flex-1">
                          <div className="text-[10px] font-bold text-slate-200 truncate">{friend.name}</div>
                          <div className="text-[8px] text-slate-500">Ext. {friend.extension || '—'}</div>
                        </div>
                        <button
                          onClick={() => startCall(friend)}
                          className="w-7 h-7 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 text-white flex items-center justify-center transition"
                          title={`Chamar ${friend.name}`}
                        >
                          <PhoneCall size={12} />
                        </button>
                        <button
                          onClick={() => startVideoCall(friend)}
                          className="w-7 h-7 rounded-lg bg-rose-600/80 hover:bg-rose-500 text-white flex items-center justify-center transition"
                          title={`Videochamada com ${friend.name}`}
                        >
                          <Video size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="text-[9px] uppercase tracking-widest text-slate-500 font-bold">
                Histórico
              </div>
              {sortedCalls.length === 0 ? (
                <EmptyState
                  icon={<Phone size={24} />}
                  title="Sem chamadas"
                  text="O histórico guarda chamadas atendidas, recusadas e perdidas."
                />
              ) : (
                <div className="space-y-1">
                  {sortedCalls.map((call) => {
                    const outgoing = call.from === me.id;
                    const otherId = outgoing ? call.to : call.from;
                    const profile = profileFor(otherId, social);
                    const missed = call.status === 'missed' || call.status === 'declined';
                    return (
                      <div
                        key={call.id}
                        className="flex items-center gap-3 p-2.5 rounded-2xl hover:bg-slate-900/80 transition"
                      >
                        <Avatar profile={profile} size="sm" />
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-bold text-slate-100 truncate">
                            {profile.name}
                          </div>
                          <div
                            className={`text-[9px] flex items-center gap-1 ${
                              missed ? 'text-rose-400' : 'text-slate-400'
                            }`}
                          >
                            {outgoing ? (
                              <PhoneOutgoing size={10} />
                            ) : missed ? (
                              <PhoneMissed size={10} />
                            ) : (
                              <PhoneIncoming size={10} />
                            )}
                            {formatClock(call.at)}
                            {call.duration > 0 && ` · ${formatDuration(call.duration)}`}
                            {call.status === 'declined' && ' · recusada'}
                            {call.status === 'missed' && ' · perdida'}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            onClick={() => startCall(profile)}
                            className="w-8 h-8 rounded-xl bg-emerald-600/80 hover:bg-emerald-500 text-white flex items-center justify-center transition"
                            title={`Chamar ${profile.name}`}
                          >
                            <PhoneCall size={14} />
                          </button>
                          <button
                            onClick={() => startVideoCall(profile)}
                            className="w-8 h-8 rounded-xl bg-rose-600/80 hover:bg-rose-500 text-white flex items-center justify-center transition"
                            title={`Videochamada com ${profile.name}`}
                          >
                            <Video size={14} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ——— AMIGOS ——— */}
          {phoneTab === 'friends' && (
            <div className="p-3 space-y-4">
              <div className="rounded-2xl bg-gradient-to-br from-cyan-950/80 to-slate-900 border border-cyan-500/30 p-3 flex items-center gap-3">
                <Avatar profile={me} size="md" />
                <div className="min-w-0 flex-1">
                  <div className="text-[9px] uppercase tracking-widest text-cyan-400 font-bold">
                    O meu número Blue
                  </div>
                  <div className="text-sm font-black text-slate-100">
                    Ext. {me.extension || '—'}
                  </div>
                  <div className="text-[9px] text-slate-400 truncate">{me.citizenId}</div>
                </div>
                <div className="text-right">
                  <div className="text-lg font-black text-cyan-300">{social.friends.length}</div>
                  <div className="text-[8px] text-slate-500 uppercase">amigos</div>
                </div>
              </div>

              {social.requests.length > 0 && (
                <div>
                  <div className="text-[9px] uppercase tracking-widest text-amber-400 font-bold mb-1.5">
                    Pedidos de amizade
                  </div>
                  <div className="space-y-1.5">
                    {social.requests.map((request) => {
                      const from = request.fromProfile || profileFor(request.from, social);
                      return (
                        <div
                          key={request.id}
                          className="flex items-center gap-2 p-2.5 rounded-2xl bg-amber-950/30 border border-amber-500/30"
                        >
                          <Avatar profile={from} size="sm" />
                          <div className="min-w-0 flex-1">
                            <div className="text-[11px] font-bold text-slate-100 truncate">{from.name}</div>
                            <div className="text-[9px] text-amber-300">Quer ser teu amigo</div>
                          </div>
                          <button
                            onClick={() => {
                              acceptFriendRequest(request.from);
                              flash('Pedido aceite.');
                            }}
                            className="px-2.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[10px] font-black"
                          >
                            Aceitar
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <div className="text-[9px] uppercase tracking-widest text-slate-500 font-bold mb-1.5">
                  A minha lista ({social.friends.length})
                </div>
                {social.friends.length === 0 ? (
                  <div className="text-[11px] text-slate-400 p-3 rounded-2xl bg-slate-900/60 border border-slate-800">
                    Ainda não tens amigos. Adiciona cidadãos online na lista abaixo.
                  </div>
                ) : (
                  <div className="space-y-1">
                    {social.friends.map((friend) => {
                      const online = social.online.some((p) => p.id === friend.id);
                      return (
                        <div
                          key={friend.id}
                          className="flex items-center gap-2 p-2 rounded-2xl hover:bg-slate-900/80 transition"
                        >
                          <div className="relative">
                            <Avatar profile={friend} size="sm" />
                            <span
                              className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-slate-950 ${
                                online ? 'bg-emerald-400' : 'bg-slate-600'
                              }`}
                            />
                          </div>
                          <button
                            onClick={() => openPhone('messages', friend.id)}
                            className="min-w-0 flex-1 text-left"
                          >
                            <div className="text-[11px] font-bold text-slate-100 truncate">
                              {friend.name}
                            </div>
                            <div className="text-[9px] text-slate-500">
                              Ext. {friend.extension || '—'} · {online ? 'online' : 'offline'}
                            </div>
                          </button>
                          <button
                            onClick={() => openPhone('messages', friend.id)}
                            className="w-7 h-7 rounded-lg bg-cyan-600/80 hover:bg-cyan-500 text-white flex items-center justify-center"
                            title="Mensagem"
                          >
                            <MessageCircle size={13} />
                          </button>
                          <button
                            onClick={() => startCall(friend)}
                            className="w-7 h-7 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 text-white flex items-center justify-center"
                            title="Chamada"
                          >
                            <PhoneCall size={13} />
                          </button>
                          <button
                            onClick={() => startVideoCall(friend)}
                            className="w-7 h-7 rounded-lg bg-rose-600/80 hover:bg-rose-500 text-white flex items-center justify-center"
                            title="Videochamada"
                          >
                            <Video size={13} />
                          </button>
                          <button
                            onClick={() => removeFriend(friend.id)}
                            className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-rose-900/70 text-slate-400 hover:text-rose-300 flex items-center justify-center"
                            title="Remover amigo"
                          >
                            <X size={13} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div>
                <div className="text-[9px] uppercase tracking-widest text-slate-500 font-bold mb-1.5">
                  Cidadãos online ({onlineCitizens.length})
                </div>
                {onlineCitizens.length === 0 ? (
                  <div className="text-[11px] text-slate-400 p-3 rounded-2xl bg-slate-900/60 border border-slate-800">
                    Ninguém novo online agora. Entra noutra cidade para conhecer mais cidadãos.
                  </div>
                ) : (
                  <div className="space-y-1">
                    {onlineCitizens.map((citizen) => (
                      <div
                        key={citizen.id}
                        className="flex items-center gap-2 p-2 rounded-2xl hover:bg-slate-900/80 transition"
                      >
                        <Avatar profile={citizen} size="sm" />
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-bold text-slate-100 truncate">
                            {citizen.name}
                          </div>
                          <div className="text-[9px] text-emerald-400">
                            Online · Ext. {citizen.extension || '—'}
                          </div>
                        </div>
                        <button
                          onClick={() => {
                            sendFriendRequest(citizen.id, citizen.name);
                            flash('Pedido de amizade enviado.');
                          }}
                          className="px-2.5 py-1.5 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-500 text-white text-[10px] font-black flex items-center gap-1"
                        >
                          <UserPlus size={12} /> Adicionar
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ——— PERFIL ——— */}
          {phoneTab === 'profile' && (
            <div className="p-4 space-y-4">
              <div className="flex flex-col items-center text-center gap-2 pt-3">
                <Avatar profile={me} size="lg" />
                <div>
                  <div className="text-base font-black text-slate-100">{me.name}</div>
                  <div className="text-[10px] text-cyan-400 font-mono">{me.citizenId}</div>
                  <div className="text-[10px] text-slate-500">Extensão {me.extension || '—'}</div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-2xl bg-slate-900 border border-slate-800 p-2.5 text-center">
                  <div className="text-lg font-black text-cyan-300">{social.friends.length}</div>
                  <div className="text-[8px] uppercase text-slate-500">Amigos</div>
                </div>
                <div className="rounded-2xl bg-slate-900 border border-slate-800 p-2.5 text-center">
                  <div className="text-lg font-black text-fuchsia-300">{social.messages.length}</div>
                  <div className="text-[8px] uppercase text-slate-500">Mensagens</div>
                </div>
                <div className="rounded-2xl bg-slate-900 border border-slate-800 p-2.5 text-center">
                  <div className="text-lg font-black text-emerald-300">{social.calls.length}</div>
                  <div className="text-[8px] uppercase text-slate-500">Chamadas</div>
                </div>
              </div>

              <div className="space-y-1.5">
                <button
                  onClick={() => openPhone('messages')}
                  className="w-full flex items-center gap-2 p-3 rounded-2xl bg-slate-900 border border-slate-800 hover:border-cyan-500/50 text-left transition"
                >
                  <MessageCircle size={16} className="text-cyan-400" />
                  <span className="text-[11px] font-bold text-slate-200 flex-1">Mensagens</span>
                  <span className="text-[10px] text-slate-500">{totalUnread} não lidas</span>
                </button>
                <button
                  onClick={() => openPhone('friends')}
                  className="w-full flex items-center gap-2 p-3 rounded-2xl bg-slate-900 border border-slate-800 hover:border-fuchsia-500/50 text-left transition"
                >
                  <Users size={16} className="text-fuchsia-400" />
                  <span className="text-[11px] font-bold text-slate-200 flex-1">Amigos</span>
                  <span className="text-[10px] text-slate-500">{social.requests.length} pedidos</span>
                </button>
                <button
                  onClick={() => {
                    window.dispatchEvent(new CustomEvent('bw:install-pwa'));
                    flash('Siga as instruções para instalar o Blue World.');
                  }}
                  className="w-full flex items-center gap-2 p-3 rounded-2xl bg-slate-900 border border-slate-800 hover:border-emerald-500/50 text-left transition"
                >
                  <span className="text-emerald-400 text-base">⬇️</span>
                  <span className="text-[11px] font-bold text-slate-200 flex-1">Instalar no telemóvel</span>
                  <span className="text-[10px] text-slate-500">PWA / APK</span>
                </button>
              </div>

              <div className="text-center text-[9px] text-slate-600 leading-relaxed">
                Blue World · telemóvel social
                <br />
                Mensagens guardadas no servidor. Chamadas de voz e vídeo ponto-a-ponto.
              </div>
            </div>
          )}
        </div>

        {/* Navegação inferior */}
        <div className="shrink-0 grid grid-cols-5 gap-1 px-2 pt-1.5 pb-2 border-t border-slate-800 bg-slate-900/90">
          {tabs.map((tab) => {
            const active = phoneTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => openPhone(tab.id)}
                className={`relative flex flex-col items-center gap-1 py-1.5 rounded-xl transition ${
                  active ? 'text-cyan-300 bg-cyan-500/10' : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                {tab.icon}
                <span className="text-[8px] font-bold">{tab.label}</span>
                {!!tab.badge && (
                  <span className="absolute top-0.5 right-2 min-w-[14px] h-[14px] px-0.5 rounded-full bg-rose-500 text-white text-[8px] font-black flex items-center justify-center">
                    {tab.badge > 9 ? '9+' : tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <div className="shrink-0 flex justify-center pb-1.5 bg-slate-900/90">
          <div className="w-24 h-1 rounded-full bg-slate-600" />
        </div>
      </div>
    </div>
  );
}
