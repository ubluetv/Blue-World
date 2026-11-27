/**
 * BlueMindChatModal — Chat do Blue MIND IA integrado ao jogo.
 * Permite conversar com a IA (conversa, matemática, filosofia, sabedoria)
 * usando o endpoint /api/blue-mind com Gemini real.
 */

import React, { useState, useEffect, useRef } from 'react';
import { useGame } from '../context/GameContext';

type Message = {
  id: string;
  text: string;
  sender: 'user' | 'ai';
  type?: string;
  confidence?: number;
  sources?: string[];
  timestamp: number;
};

export function BlueMindChatModal({ onClose }: { onClose: () => void }) {
  const { player, askBlueMind }: any = useGame();
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      text: 'Olá! Sou o Blue MIND, a inteligência do Blue World. Pergunte-me sobre conversa, matemática, filosofia, sabedoria ou estratégia do jogo.',
      sender: 'ai',
      timestamp: Date.now(),
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Auto-scroll para a última mensagem
  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages]);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || sending) return;

    const userMsg: Message = {
      id: `u-${Date.now()}`,
      text: input,
      sender: 'user',
      timestamp: Date.now(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);

    try {
      const reply = await askBlueMind(input, 'geral');
      const aiMsg: Message = {
        id: `a-${Date.now()}`,
        text: reply,
        sender: 'ai',
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (err) {
      const errMsg: Message = {
        id: `e-${Date.now()}`,
        text: 'Desculpe, não consegui processar sua pergunta no momento. Tente novamente.',
        sender: 'ai',
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, errMsg]);
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  };

  const quickAsk = (q: string) => {
    setInput(q);
    sendMessage({ preventDefault: () => {} } as React.FormEvent);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 backdrop-blur-sm pointer-events-auto">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-2xl max-h-[85vh] mx-4 bg-slate-900 border border-cyan-500/30 rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-900/80">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-cyan-600 flex items-center justify-center text-white font-bold text-lg">
              🧠
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-100">Blue MIND IA</h3>
              <p className="text-[10px] text-cyan-400/70 uppercase tracking-wider">
                Gemini • Conversa • Matemática • Filosofia • Sabedoria
              </p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition">
            ✕
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4" ref={scrollRef}>
          {messages.map((m) => (
            <div
              key={m.id}
              className={`max-w-[85%] p-3 rounded-2xl text-sm leading-relaxed ${
                m.sender === 'user'
                  ? 'ml-auto bg-cyan-600 text-white rounded-tr-none shadow-lg'
                  : 'mr-auto bg-slate-800 border border-slate-700 text-slate-200 rounded-tl-none shadow-md'
              }`}
            >
              <div className="flex items-start gap-2">
                {m.sender === 'ai' ? (
                  <span className="text-cyan-400 text-[10px] mt-0.5 font-bold">🧠 MIND</span>
                ) : (
                  <span className="text-cyan-200 text-[10px] mt-0.5 font-bold">👤 Você</span>
                )}
                {m.text}
              </div>
              {m.sender === 'ai' && m.confidence != null && m.sources && m.sources.length > 0 && (
                <div className="mt-2 flex items-center gap-1.5 text-[9px] text-slate-500">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  <span>confiança: {(m.confidence * 100).toFixed(0)}%</span>
                  <span className="w-[1px] h-3 bg-slate-600 mx-1" />
                  <span>{m.sources.join(' › ')}</span>
                </div>
              )}
            </div>
          ))}
          {sending && (
            <div className="ml-auto max-w-[85%] p-3 rounded-2xl bg-cyan-900/30 text-cyan-300 text-sm animate-pulse">
              Blue MIND está pensando…
            </div>
          )}
        </div>

        {/* Quick actions */}
        <div className="px-6 py-3 border-t border-slate-800 bg-slate-900/80">
          <p className="text-[10px] text-slate-500 mb-3 uppercase tracking-wider font-bold">Perguntas rápidas</p>
          <div className="flex flex-wrap gap-2">
            {[
              'Qual o melhor negócio para investir agora?',
              'Explique o estoicismo aplicado aos negócios.',
              'Calcule o ROI de custo 5000 receita 8000.',
              'Dê uma máxima de sabedoria sobre liderança.',
              'Como melhorar a reputação na cidade?',
            ].map((q) => (
              <button
                key={q}
                onClick={() => quickAsk(q)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 hover:border-cyan-500/50 text-[11px] text-slate-300 hover:text-cyan-300 transition"
              >
                {q.length > 28 ? q.slice(0, 28) + '…' : q}
              </button>
            ))}
          </div>
        </div>

        {/* Input */}
        <div className="px-6 py-4 bg-slate-900/95 border-t border-slate-800">
          <form onSubmit={sendMessage} className="flex gap-2">
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Pergunte ao Blue MIND… (ex: filosofia, matemática, negócios)"
              className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500/50 disabled:opacity-60"
              disabled={sending}
            />
            <button
              type="submit"
              disabled={!input.trim() || sending}
              className="px-5 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed text-white text-sm font-bold shadow-[0_0_15px_rgba(34,211,238,0.3)] transition"
            >
              Enviar
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
