/**
 * ReceptionOverlay — atendimento automático ao entrar em qualquer interior.
 *
 * Aparece assim que o jogador entra numa casa, loja, banco, restaurante,
 * hotel, fábrica, etc. É uma sobreposição NÃO bloqueante: o jogador continua
 * a andar enquanto lê a receção e pode abrir serviços contextuais.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, MessageCircle, Phone, Send, Users, X } from 'lucide-react';
import { useGame } from '../context/GameContext';
import { exitInterior, sayToReceptionist, worldBus } from '../game3d/worldBus';
import { sound } from '../utils/audio';

/** Gera uma resposta contextual a partir do que o jogador escreveu. */
function answerFor(theme: string, name: string, question: string): string {
  const q = (question || '').toLowerCase().trim();
  if (!q) return 'Estou aqui. Diz-me o que precisas e ajudo-te.';
  if (/ol[áa]|bom dia|boa tarde|boa noite|oi/.test(q))
    return `Olá! É um prazer receber-te. Aqui estou para o que precisares.`;
  if (/comida|jantar|almo[çc]o|menu|restaurante|fome/.test(q))
    return 'O menu de hoje tem sopa da casa, peixe grelhado e sobremesa. Vou reservar uma mesa para ti.';
  if (/pre[çc]o|quanto custa| valor/.test(q))
    return theme === 'restaurant'
      ? 'O prato do dia custa 180 BC e inclui sobremesa. Queres reservar mesa?'
      : 'Os preços estão no painel de serviços. Posso abrir a lista para veres.';
  if (/trabalho|emprego|vaga|contratar/.test(q))
    return 'Temos vagas disponíveis. Abre o painel de Empregos para ver salários e candidatos.';
  if (/terreno|comprar|terreno|loja|im[óo]vel/.test(q))
    return 'Posso ajudar com terrenos e lojas. Abre o Mercado de Terrenos para veres os lotes livres.';
  if (/banho|quarto|dormir|hotel|reserva/.test(q))
    return 'Temos quartos disponíveis desde 1.200 BC por noite, com pequeno-almoço incluído.';
  if (/comida|jantar|almo[çc]o|menu|restaurante|fome/.test(q))
    return 'O menu de hoje tem sopa da casa, peixe grelhado e sobremesa. Vou reservar uma mesa para ti.';
  if (/deus|orar|ora[çc][aã]o|b[íi]blia|serm[ãa]o|igreja|f[ée]/.test(q))
    return 'A palavra está aberta. Senta-te num banco e deixa o sermão tocar o teu coração.';
  if (/obrigad|valeu|obrigado/.test(q))
    return 'De nada! Estou sempre aqui quando precisares. Volta quando quiseres.';
  return `Entendi o que disseste: "${question}". Vou ver como posso ajudar — abre um dos serviços aqui em baixo.`;
}

function speak(text: string) {
  try {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'pt-PT';
    const voices = window.speechSynthesis.getVoices();
    const pt = voices.find((v) => v.lang.toLowerCase().startsWith('pt'));
    if (pt) u.voice = pt;
    u.rate = 0.98;
    window.speechSynthesis.speak(u);
  } catch {}
}

type Service = {
  icon: string;
  label: string;
  run: () => void;
};

type ReceptionInfo = {
  name: string;
  greeting: string;
  color: string;
};

const RECEPTION: Record<string, ReceptionInfo> = {
  restaurant: {
    name: 'Marta Blue',
    greeting: 'Bem-vindo ao restaurante! Posso reservar mesa, mostrar o menu ou pedir uma entrega.',
    color: '#fb923c',
  },
  bank: {
    name: 'Dr. Nuno Blue',
    greeting: 'Bem-vindo ao banco! Ajudo com câmbio MT→BC, depósitos e contas de cidadão.',
    color: '#eab308',
  },
  factory: {
    name: 'Eng. Carla Blue',
    greeting: 'Bem-vindo à fábrica! Vejo produção, stock e empregos disponíveis.',
    color: '#94a3b8',
  },
  hotel: {
    name: 'Inês Blue',
    greeting: 'Bem-vindo ao hotel! Faço check-in, reservas de quarto e serviços de hóspedes.',
    color: '#a78bfa',
  },
  shop: {
    name: 'Sofia Blue',
    greeting: 'Bem-vindo à loja! Ajudo com produtos, stock, terrenos e anúncios.',
    color: '#22c55e',
  },
  house: {
    name: 'Rui Blue',
    greeting: 'Bem-vindo a esta casa! Se é sua, posso mostrar os serviços e receber visitas.',
    color: '#38bdf8',
  },
  church: {
    name: 'Pastor Elijah Blue',
    greeting: 'A paz do Senhor! A igreja está aberta a todos. Senta-te num banco, respira e ouve a palavra.',
    color: '#facc15',
  },
};

function themeKey(type: string) {
  const t = (type || '').toLowerCase();
  if (t.includes('church') || t.includes('igreja') || t.includes('capela') || t.includes('catedral') || t.includes('basílica') || t.includes('basilica')) return 'church';
  if (t.includes('restaurant')) return 'restaurant';
  if (t.includes('bank')) return 'bank';
  if (t.includes('factory')) return 'factory';
  if (t.includes('hotel')) return 'hotel';
  if (t.includes('market') || t.includes('shop')) return 'shop';
  return 'house';
}

export function ReceptionOverlay() {
  const { openPhone } = useGame();
  const [inside, setInside] = useState(false);
  const [visible, setVisible] = useState(false);
  const [building, setBuilding] = useState({ name: '', type: 'residence', owned: false });
  const [line, setLine] = useState('');
  const [entryAt, setEntryAt] = useState<number>(0);
  const [thought, setThought] = useState('');
  const [talkOpen, setTalkOpen] = useState(false);
  const wasInside = useRef(false);

  useEffect(() => {
    const timer = setInterval(() => {
      const current = worldBus.interior;
      if (current.inside && !wasInside.current) {
        setBuilding({ name: current.name, type: current.type || 'residence', owned: !!current.owned });
        setVisible(true);
        setLine('');
        setEntryAt(Date.now());
        sound.playChime();
      } else if (current.inside) {
        setBuilding((prev) =>
          prev.name === current.name && prev.type === current.type && prev.owned === current.owned
            ? prev
            : { name: current.name, type: current.type || 'residence', owned: !!current.owned }
        );
      }
      if (!current.inside) {
        setVisible(false);
        setLine('');
      }
      wasInside.current = current.inside;
    }, 180);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    setInside(worldBus.interior.inside);
    const timer = setInterval(() => setInside(worldBus.interior.inside), 400);
    return () => clearInterval(timer);
  }, []);

  const theme = themeKey(building.type);
  const reception = RECEPTION[theme] || RECEPTION.house;

  const openAction = (id: string) => {
    window.dispatchEvent(new CustomEvent('bw-open-action', { detail: id }));
    sound.playClick();
  };
  const openHud = (id: string) => {
    window.dispatchEvent(new CustomEvent('bw-open-hud-modal', { detail: id }));
    sound.playClick();
  };
  const say = (text: string) => {
    setLine(text);
    speak(text);
    setTimeout(() => setLine(''), 7000);
  };

  const sendThought = () => {
    const question = thought.trim();
    if (!question) return;
    const answer = answerFor(theme, reception.name, question);
    sayToReceptionist(question, answer);
    say(answer);
    setThought('');
  };

  const services = useMemo<Service[]>(() => {
    const common: Service[] = [
      {
        icon: '📱',
        label: 'Telemóvel',
        run: () => {
          openPhone('messages');
          sound.playClick();
        },
      },
      {
        icon: '👥',
        label: 'Amigos',
        run: () => {
          openPhone('friends');
          sound.playClick();
        },
      },
    ];

    if (theme === 'restaurant') {
      return [
        { icon: '📋', label: 'Menu do dia', run: () => say('Menu de hoje: sopa da casa, peixe grelhado e sobremesa — 180 BC.') },
        { icon: '🍽️', label: 'Reservar mesa', run: () => say('Mesa reservada para 2 pessoas. O empregado leva-te ao lugar.') },
        { icon: '🛵', label: 'Pedir entrega', run: () => say('Entrega registada. O estafeta parte em 10 minutos.') },
        ...common,
        { icon: '🚕', label: 'Chamar táxi', run: () => openAction('taxi') },
      ];
    }
    if (theme === 'bank') {
      return [
        { icon: '💱', label: 'Câmbio MT→BC', run: () => openHud('exchange') },
        { icon: '💰', label: 'Depositar', run: () => openHud('deposit') },
        { icon: '📈', label: 'Investimentos', run: () => say('O gestor explica: depósitos em MT entram na carteira e podem converter-se em BC.') },
        ...common,
      ];
    }
    if (theme === 'shop') {
      return [
        { icon: '🛒', label: 'Produtos', run: () => openAction('marketShop') },
        { icon: '🏘️', label: 'Terrenos', run: () => openAction('marketLand') },
        { icon: '📢', label: 'Anunciar', run: () => openAction('ads') },
        ...common,
      ];
    }
    if (theme === 'factory') {
      return [
        { icon: '🏭', label: 'Produção', run: () => say('A linha está a laborar a 82%. Stock pronto para expedição.') },
        { icon: '💼', label: 'Empregos', run: () => openAction('jobs') },
        { icon: '🛒', label: 'Mercado', run: () => openAction('marketShop') },
        ...common,
      ];
    }
    if (theme === 'hotel') {
      return [
        { icon: '🛎️', label: 'Check-in', run: () => say('Check-in confirmado. Quarto 204, pequeno-almoço às 8h.') },
        { icon: '🛏️', label: 'Reservar quarto', run: () => say('Quarto disponível por 1.200 BC a noite. Reserva feita à receção.') },
        { icon: '🎪', label: 'Eventos', run: () => openAction('events') },
        ...common,
      ];
    }
    if (theme === 'church') {
      return [
        {
          icon: '⛪',
          label: 'Ouvir sermão',
          run: () => {
            window.dispatchEvent(new CustomEvent('bw-church-sermon'));
            say('O pastor abre a Bíblia. O sermão começa agora — podes sentar-te e ouvir.');
          },
        },
        {
          icon: '🙏',
          label: 'Pedir oração',
          run: () => say('Pedido de oração registado. O pastor e a comunidade vão lembrar-se de ti esta semana.'),
        },
        {
          icon: '💛',
          label: 'Dízimo / oferta',
          run: () => say('O dízimo é voluntário. A igreja usa as ofertas para apoiar famílias e visitar os doentes.'),
        },
        { icon: '🎪', label: 'Eventos', run: () => openAction('events') },
        ...common,
      ];
    }
    // Casa / residência
    if (building.owned) {
      return [
        { icon: '🏠', label: 'A minha casa', run: () => say('Esta casa é sua. Podes receber visitas e gerir os teus bens.') },
        { icon: '🛋️', label: 'Móveis', run: () => say('O catálogo de mobiliário chega com a próxima atualização da casa.') },
        { icon: '👋', label: 'Convidar amigos', run: () => { openPhone('friends'); sound.playClick(); } },
        ...common,
      ];
    }
    return [
      { icon: '🏘️', label: 'Comprar terreno', run: () => openAction('marketLand') },
      { icon: '🚪', label: 'Visitar', run: () => say('Visita registada. O proprietário foi notificado no telemóvel.') },
      { icon: '💼', label: 'Empregos', run: () => openAction('jobs') },
      ...common,
    ];
  }, [theme, building.owned, openPhone]);

  if (!inside) return null;

  if (!visible) {
    return (
      <button
        onClick={() => {
          setVisible(true);
          sound.playChime();
        }}
        className="absolute top-16 right-2 md:right-4 z-40 pointer-events-auto flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-slate-950/90 backdrop-blur-md border border-cyan-500/50 text-cyan-200 text-[10px] font-bold shadow-xl hover:bg-cyan-950/90 transition"
      >
        <Bell size={13} /> Atendimento
      </button>
    );
  }

  return (
    <div className="absolute top-16 left-1/2 -translate-x-1/2 z-40 pointer-events-none w-[min(430px,calc(100vw-1rem))]">
      <div className="pointer-events-auto rounded-3xl bg-slate-950/95 backdrop-blur-md border border-cyan-500/50 shadow-2xl overflow-hidden">
        {/* Cabeçalho */}
        <div className="flex items-center gap-2 px-3 py-2 bg-gradient-to-r from-cyan-950/90 to-slate-900/90 border-b border-slate-800">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center text-white font-black text-sm shadow-lg"
            style={{ background: reception.color }}
          >
            {reception.name.charAt(0)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="text-[9px] uppercase tracking-widest text-cyan-400 font-black">Atendimento</span>
              <span className="text-[8px] text-slate-500">
                {entryAt ? new Date(entryAt).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' }) : ''}
              </span>
            </div>
            <div className="text-[11px] font-bold text-slate-100 truncate">
              {building.name || 'Edifício Blue World'}
            </div>
            <div className="text-[8px] text-slate-400 truncate">
              {reception.name} · Recepcionista
            </div>
          </div>
          <button
            onClick={() => setVisible(false)}
            className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center"
            title="Fechar atendimento"
          >
            <X size={14} />
          </button>
        </div>

        {/* Fala da receção */}
        <div className="px-3 pt-2.5 pb-1">
          <div className="text-[11px] text-slate-300 leading-relaxed">
            <span className="text-cyan-300 font-bold">Olá!</span> {reception.greeting}
          </div>
          {line && (
            <div className="mt-2 text-[11px] text-cyan-100 bg-cyan-950/50 border border-cyan-500/30 rounded-xl px-2.5 py-2 leading-relaxed">
              {line}
            </div>
          )}
        </div>

        {/* Serviços contextuais */}
        <div className="grid grid-cols-2 gap-1.5 px-3 py-2">
          {services.map((service) => (
            <button
              key={service.label}
              onClick={service.run}
              className="flex items-center gap-1.5 px-2 py-2 rounded-xl bg-slate-900/90 border border-slate-800 hover:border-cyan-500/50 hover:bg-slate-800/90 text-left transition"
            >
              <span className="text-sm">{service.icon}</span>
              <span className="text-[10px] font-bold text-slate-200 leading-tight">{service.label}</span>
            </button>
          ))}
        </div>

        {/* Espaço para escrever o que estás a pensar */}
        {talkOpen && (
          <div className="px-3 pb-2">
            <div className="rounded-2xl bg-slate-900/95 border border-cyan-500/30 p-2">
              <div className="text-[9px] text-cyan-400 font-bold uppercase tracking-wider mb-1.5">
                O que estás a pensar?
              </div>
              <div className="flex gap-1.5">
                <textarea
                  value={thought}
                  onChange={(e) => setThought(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      sendThought();
                    }
                  }}
                  placeholder="Escreve aqui e o atendente vem ter consigo…"
                  rows={2}
                  className="flex-1 resize-none px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-[11px] text-slate-200 focus:outline-none focus:border-cyan-400 placeholder:text-slate-600"
                />
                <button
                  onClick={sendThought}
                  className="px-3 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white flex items-center justify-center transition"
                  title="Enviar pensamento"
                >
                  <Send size={15} />
                </button>
              </div>
              <div className="text-[8px] text-slate-500 mt-1">Enter envia · Shift+Enter quebra linha · o atendente responde em voz alta</div>
            </div>
          </div>
        )}

        {/* Rodapé */}
        <div className="flex items-center gap-1.5 px-3 pb-2.5">
          <button
            onClick={() => setTalkOpen((v) => !v)}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-[10px] font-bold transition ${
              talkOpen ? 'bg-cyan-400 text-slate-950' : 'bg-cyan-700 hover:bg-cyan-600 text-white'
            }`}
          >
            <MessageCircle size={12} /> Falar
          </button>
          <button
            onClick={() => openPhone('calls')}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold transition"
          >
            <Phone size={12} /> Chamar
          </button>
          <button
            onClick={() => openPhone('friends')}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-500 text-white text-[10px] font-bold transition"
          >
            <Users size={12} /> Amigos
          </button>
          <button
            onClick={() => {
              exitInterior();
              sound.playDoor();
            }}
            className="px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-rose-900/70 text-slate-300 hover:text-rose-200 text-[10px] font-bold transition"
            title="Sair do edifício"
          >
            Sair
          </button>
        </div>
      </div>
    </div>
  );
}
