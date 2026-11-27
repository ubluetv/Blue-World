import React, { useState } from 'react';
import { useGame } from '../context/GameContext';
import {
  X,
  Sparkles,
  Newspaper,
  Send,
  TrendingUp,
  Brain,
  Lightbulb,
  Building,
  ShieldAlert,
  ArrowRight,
} from 'lucide-react';

export const BlueMindModal: React.FC = () => {
  const { news, askBlueMind, isAiThinking, setActiveModal, player } = useGame();

  const [activeTab, setActiveTab] = useState<'console' | 'news'>('console');
  const [query, setQuery] = useState('');
  const [messages, setMessages] = useState<Array<{ sender: 'user' | 'mind'; text: string }>>([
    {
      sender: 'mind',
      text: `Olá, ${player.name}. Sou BLUE MIND, a inteligência central do Blue World. Estou monitorando os fluxos econômicos de Blue City e as necessidades dos NPCs em tempo real. Em que posso auxiliá-lo a expandir seu império hoje?`,
    },
  ]);

  const quickChips = [
    '💡 Onde devo investir meu capital agora para ter maior retorno?',
    '📈 Quais produtos estão com demanda reprimida no Blue Market?',
    '🗳️ Qual a melhor estratégia para vencer as eleições de Blue City?',
    '🚚 Vale a pena expandir rotas para Blue Industrial agora?',
  ];

  const handleSend = async (customText?: string) => {
    const textToSend = customText || query;
    if (!textToSend.trim() || isAiThinking) return;

    setMessages((prev) => [...prev, { sender: 'user', text: textToSend }]);
    if (!customText) setQuery('');

    const answer = await askBlueMind(textToSend, 'strategic_advice');
    setMessages((prev) => [...prev, { sender: 'mind', text: answer }]);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-cyan-500/40 w-full max-w-4xl max-h-[90vh] rounded-3xl flex flex-col shadow-2xl overflow-hidden shadow-cyan-950/40">
        {/* Header */}
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-cyan-600 to-blue-600 p-[2px] shadow-lg shadow-cyan-500/30">
              <div className="w-full h-full bg-slate-950 rounded-[14px] flex items-center justify-center">
                <Brain className="w-5 h-5 text-cyan-400" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-extrabold text-base text-slate-100">
                  BLUE MIND — Inteligência Central do Mundo
                </h3>
                <span className="text-[10px] px-2 py-0.5 rounded-full font-mono bg-cyan-950 border border-cyan-500/40 text-cyan-300">
                  MOTOR COGNITIVO 24/7
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Supervisão de economia macro, tendências de consumo de NPCs e telemetria política.
              </p>
            </div>
          </div>
          <button
            onClick={() => setActiveModal('none')}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-slate-200 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-800 bg-slate-950/60 px-4">
          <button
            onClick={() => setActiveTab('console')}
            className={`py-3 px-4 text-xs font-bold border-b-2 transition flex items-center gap-2 ${
              activeTab === 'console'
                ? 'border-cyan-400 text-cyan-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Sparkles className="w-4 h-4 text-cyan-400" />
            <span>Terminal Blue Mind</span>
          </button>
          <button
            onClick={() => setActiveTab('news')}
            className={`py-3 px-4 text-xs font-bold border-b-2 transition flex items-center gap-2 ${
              activeTab === 'news'
                ? 'border-cyan-400 text-cyan-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Newspaper className="w-4 h-4 text-sky-400" />
            <span>Blue News ({news.length} Artigos)</span>
          </button>
        </div>

        {/* Tab 1: Terminal Console */}
        {activeTab === 'console' && (
          <div className="p-5 flex-1 flex flex-col justify-between overflow-hidden">
            {/* Conversation Log */}
            <div className="flex-1 overflow-y-auto space-y-3 pr-2 mb-4">
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`flex gap-3 text-xs leading-relaxed ${
                    m.sender === 'user' ? 'justify-end' : 'justify-start'
                  }`}
                >
                  {m.sender === 'mind' && (
                    <div className="w-8 h-8 rounded-xl bg-cyan-950 border border-cyan-500/40 flex items-center justify-center shrink-0 text-cyan-400">
                      <Sparkles className="w-4 h-4" />
                    </div>
                  )}
                  <div
                    className={`p-3.5 rounded-2xl max-w-xl whitespace-pre-line ${
                      m.sender === 'user'
                        ? 'bg-blue-600 text-white shadow-md'
                        : 'bg-slate-950/90 border border-cyan-500/30 text-slate-200 shadow-inner'
                    }`}
                  >
                    {m.text}
                  </div>
                </div>
              ))}
              {isAiThinking && (
                <div className="flex items-center gap-2 text-xs text-cyan-400 animate-pulse py-2">
                  <Sparkles className="w-4 h-4" />
                  <span>Blue Mind processando dados da rede econômica...</span>
                </div>
              )}
            </div>

            {/* Prompt Quick Chips */}
            <div className="mb-3 flex items-center gap-2 overflow-x-auto py-1">
              {quickChips.map((chip, i) => (
                <button
                  key={i}
                  onClick={() => handleSend(chip)}
                  disabled={isAiThinking}
                  className="shrink-0 px-3 py-1.5 rounded-xl bg-slate-950 hover:bg-cyan-950 border border-slate-800 hover:border-cyan-500/40 text-[11px] text-slate-300 hover:text-cyan-200 transition text-left"
                >
                  {chip}
                </button>
              ))}
            </div>

            {/* Input Bar */}
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                placeholder="Consulte o Blue Mind sobre economia, negócios ou política..."
                className="flex-1 px-4 py-3 rounded-2xl bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-cyan-400 shadow-inner"
              />
              <button
                onClick={() => handleSend()}
                disabled={isAiThinking || !query.trim()}
                className="px-5 py-3 rounded-2xl bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white font-bold text-xs shadow-lg shadow-cyan-500/30 transition disabled:opacity-50 flex items-center gap-1.5"
              >
                <span>Enviar</span>
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Tab 2: Blue News */}
        {activeTab === 'news' && (
          <div className="p-6 overflow-y-auto flex-1 space-y-4">
            <div className="text-xs text-slate-400 mb-2">
              Notícias emergentes geradas dinamicamente pelos fatos do mundo virtual:
            </div>

            <div className="space-y-3">
              {news.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-2xl bg-slate-950 border border-slate-800 hover:border-cyan-500/30 transition"
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-cyan-950 border border-cyan-800 text-cyan-300">
                      {item.category}
                    </span>
                    <span className="text-[10px] text-slate-500 font-mono">{item.timestamp}</span>
                  </div>
                  <h4 className="font-extrabold text-sm text-slate-100">{item.title}</h4>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">{item.summary}</p>
                  <div className="mt-3 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px] font-mono">
                    <span className="text-cyan-400">Impacto Econômico: {item.impact}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
