/**
 * NpcTalkPanel — conversa real com NPCs.
 *
 * • O jogador escreve mesmo (ou dita pelo microfone) e o NPC responde.
 * • O NPC para para te cumprimentar; depois podes continuar a andar e falar.
 * • A relação sobe com a conversa e desbloqueia benefícios.
 * • Voz de rua entre jogadores: segura V (ou o 🎙️ do HUD).
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useGame } from '../context/GameContext';
import { worldBus } from '../game3d/worldBus';
import {
  personaById,
  getRelationship,
  npcGoal,
  relationshipLabel,
  relationshipBenefit,
  npcChatReply,
  addRelationship,
} from '../game3d/npcSocial';
import { sound } from '../utils/audio';
import { useDeviceProfile } from '../game3d/deviceProfile';
import { createSpeechToText, speakText, stopSpeaking, type SpeechToText } from '../utils/speech';

type ChatMessage = { id: number; from: 'npc' | 'me'; text: string; at: number };

const GREETING_LOCK_MS = 1700;
const QUICK_CHIPS = ['Olá!', 'Como estás?', 'Tens trabalho?', 'E a cidade?'];

export function NpcTalkPanel() {
  const { spawnFloatingCash }: any = useGame();
  const device = useDeviceProfile();
  const [npc, setNpc] = useState<any>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [rel, setRel] = useState(0);
  const [thinking, setThinking] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const npcRef = useRef<any>(null);
  const dismissedRef = useRef<string | null>(null);
  const msgId = useRef(1);
  const replyTimer = useRef<number | undefined>(undefined);
  const recognitionRef = useRef<SpeechToText | null>(null);
  const sendRef = useRef<(text: string) => void>(() => {});
  const voiceOnRef = useRef(voiceOn);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    voiceOnRef.current = voiceOn;
    try { localStorage.setItem('bw-npc-voice', voiceOn ? '1' : '0'); } catch {}
  }, [voiceOn]);

  useEffect(() => {
    try {
      const stored = localStorage.getItem('bw-npc-voice');
      if (stored === '0') setVoiceOn(false);
    } catch {}
  }, []);

  const scrollDown = useCallback(() => {
    requestAnimationFrame(() => {
      const el = listRef.current;
      if (el) el.scrollTop = el.scrollHeight;
    });
  }, []);

  const push = useCallback((from: 'npc' | 'me', text: string) => {
    setMessages((prev) => [...prev.slice(-60), { id: msgId.current++, from, text, at: Date.now() }]);
    scrollDown();
  }, [scrollDown]);

  const closeConversation = useCallback((dismiss = false) => {
    const current = npcRef.current;
    if (dismiss && current?.id) dismissedRef.current = current.id;
    if (replyTimer.current) window.clearTimeout(replyTimer.current);
    try { recognitionRef.current?.abort(); } catch {}
    recognitionRef.current = null;
    setListening(false);
    stopSpeaking();
    worldBus.conversation.open = false;
    worldBus.conversation.npcId = null;
    worldBus.conversation.name = '';
    npcRef.current = null;
    setNpc(null);
    setMessages([]);
    setInput('');
    setThinking(false);
    setVoiceError(null);
  }, []);

  const openConversation = useCallback((near: any) => {
    const current = npcRef.current;
    if (current?.id === near.id) return;
    if (replyTimer.current) window.clearTimeout(replyTimer.current);
    try { recognitionRef.current?.abort(); } catch {}
    recognitionRef.current = null;
    setListening(false);
    stopSpeaking();

    const id = String(near.id || '').replace('interior-', '');
    const persona = personaById(id);
    const greeting = near.greeting || persona?.greeting || `Olá! Sou ${near.name}.`;
    npcRef.current = { ...near };
    setNpc({ ...near });
    setRel(getRelationship(id));
    setMessages([{ id: msgId.current++, from: 'npc', text: greeting, at: Date.now() }]);
    setInput('');
    setVoiceError(null);
    setThinking(false);
    addRelationship(id, 1);

    // Pausa curta de cumprimento; a conversa mantém o jogador parado.
    worldBus.conversation = {
      open: true,
      npcId: near.id,
      name: near.name,
      x: near.x ?? 0,
      z: near.z ?? 0,
      startedAt: performance.now(),
      lockedUntil: performance.now() + GREETING_LOCK_MS,
    };
    worldBus.lastNpcId = near.id;
    sound.playChime();
    scrollDown();
  }, [scrollDown]);

  // Vigia o NPC mais próximo. A conversa mantém-se enquanto estiveres perto.
  useEffect(() => {
    const timer = setInterval(() => {
      const near = worldBus.nearbyNpc;
      const current = npcRef.current;

      if (near) {
        if (current && current.id === near.id) {
          const updated = { ...current, ...near };
          npcRef.current = updated;
          setNpc(updated);
        } else if (!current && dismissedRef.current !== near.id) {
          openConversation(near);
        }
      } else if (current) {
        const d = Math.hypot(current.x - worldBus.playerX, current.z - worldBus.playerZ);
        if (d > 14) {
          closeConversation(false);
          dismissedRef.current = null;
        }
      } else {
        dismissedRef.current = null;
      }
    }, 260);
    return () => clearInterval(timer);
  }, [closeConversation, openConversation]);

  // Limpeza ao sair da vista de jogo.
  useEffect(() => {
    return () => {
      try { recognitionRef.current?.abort(); } catch {}
      if (replyTimer.current) window.clearTimeout(replyTimer.current);
      stopSpeaking();
      if (worldBus.conversation.npcId) {
        worldBus.conversation.open = false;
        worldBus.conversation.npcId = null;
      }
    };
  }, []);

  const send = useCallback((raw: string) => {
    const current = npcRef.current;
    const text = (raw || '').trim();
    if (!current || !text) return;
    if (thinking) return;

    const id = String(current.id).replace('interior-', '');
    const persona = personaById(id);
    const reply = npcChatReply(id, text, {
      name: current.name,
      profession: current.profession,
      greeting: current.greeting,
      topics: persona?.topics,
    });

    push('me', text);
    setInput('');
    setThinking(true);
    setVoiceError(null);

    // A relação sobe com conversa real; o objetivo de vida fica mais perto.
    const nextRel = addRelationship(id, 2);
    setRel(nextRel);

    const delay = 420 + Math.min(1500, reply.length * 11);
    if (replyTimer.current) window.clearTimeout(replyTimer.current);
    replyTimer.current = window.setTimeout(() => {
      if (npcRef.current?.id !== current.id) return;
      push('npc', reply);
      setThinking(false);
      sound.playChime();
      if (voiceOnRef.current) speakText(reply);
    }, delay);
  }, [push, thinking]);

  useEffect(() => {
    sendRef.current = send;
  }, [send]);

  const ensureRecognition = useCallback(() => {
    if (recognitionRef.current) return recognitionRef.current;
    const controller = createSpeechToText({
      lang: 'pt-PT',
      onInterim: (text) => setInput(text),
      onFinal: (text) => {
        setInput('');
        setListening(false);
        if (text) sendRef.current(text);
      },
      onError: (message) => {
        setVoiceError(message);
        setListening(false);
      },
      onEnd: () => setListening(false),
    });
    recognitionRef.current = controller;
    if (!controller) setVoiceError('Este navegador não suporta ditado. Escreve a mensagem.');
    return controller;
  }, []);

  const startListening = useCallback(() => {
    if (thinking) return;
    stopSpeaking();
    const controller = ensureRecognition();
    if (!controller) return;
    setVoiceError(null);
    setListening(true);
    controller.start();
  }, [ensureRecognition, thinking]);

  const stopListening = useCallback(() => {
    try { recognitionRef.current?.stop(); } catch {}
    setListening(false);
  }, []);

  const speakLast = useCallback(() => {
    const lastNpc = [...messages].reverse().find((m) => m.from === 'npc');
    if (lastNpc) {
      if (voiceOn) speakText(lastNpc.text);
      else speakText(lastNpc.text);
    }
  }, [messages, voiceOn]);

  const quickSend = (text: string) => {
    if (text === 'E a cidade?') {
      send('Como está a cidade hoje?');
    } else {
      send(text);
    }
  };

  if (!npc) return null;

  const id = String(npc.id).replace('interior-', '');
  const persona = personaById(id);
  const mobile = device.kind !== 'desktop';
  const initial = String(npc.name || '?').trim().charAt(0).toUpperCase() || '?';

  return (
    <div
      className={
        mobile
          ? 'absolute left-1/2 -translate-x-1/2 bottom-[calc(9.8rem+env(safe-area-inset-bottom))] z-40 pointer-events-auto w-[min(94vw,430px)] max-h-[54vh]'
          : 'absolute right-[210px] bottom-6 z-40 pointer-events-auto w-[390px] max-h-[70vh]'
      }
    >
      <div className="bg-slate-950/96 backdrop-blur-md border border-cyan-500/50 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Cabeçalho */}
        <div className="flex items-center gap-2 px-3 py-2 bg-gradient-to-r from-cyan-950/85 to-slate-900/85 border-b border-slate-800 shrink-0">
          <div
            className="w-8 h-8 rounded-xl flex items-center justify-center text-white font-black text-sm shrink-0"
            style={{ background: npc.color || '#0ea5e9' }}
          >
            {initial}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-slate-100 truncate">{npc.name}</div>
            <div className="text-[9px] text-cyan-400/80 truncate">{npc.profession}</div>
          </div>
          <div className="text-right shrink-0">
            <div className="text-[9px] font-bold text-violet-300">{relationshipLabel(rel)}</div>
            <div className="h-1 w-12 rounded-full bg-slate-700 overflow-hidden mt-0.5">
              <div className="h-full bg-gradient-to-r from-violet-500 to-fuchsia-400 transition-all" style={{ width: `${rel}%` }} />
            </div>
          </div>
          {npc.dist != null && <span className="text-[9px] text-emerald-400 font-mono shrink-0">{Math.round(npc.dist)} m</span>}
          <button
            onClick={() => closeConversation(true)}
            className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs flex items-center justify-center shrink-0"
            title="Terminar conversa"
          >
            ✕
          </button>
        </div>

        {/* Mensagens */}
        <div ref={listRef} className="px-3 py-2 space-y-1.5 overflow-y-auto no-scrollbar flex-1 min-h-[92px]">
          {messages.map((m) => (
            <div key={m.id} className={`flex ${m.from === 'me' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[86%] px-2.5 py-1.5 rounded-2xl text-[11px] leading-relaxed ${
                  m.from === 'me'
                    ? 'bg-cyan-600 text-white rounded-br-md'
                    : 'bg-slate-800/90 text-slate-100 rounded-bl-md border border-slate-700/60'
                }`}
              >
                {m.text}
              </div>
            </div>
          ))}
          {thinking && (
            <div className="flex justify-start">
              <div className="px-3 py-1.5 rounded-2xl bg-slate-800/80 border border-slate-700/60 text-cyan-300 text-[11px] tracking-[0.2em]">
                •••
              </div>
            </div>
          )}
        </div>

        {/* Sugestões de conversa */}
        <div className="px-2.5 pb-1 flex gap-1.5 overflow-x-auto no-scrollbar shrink-0">
          {QUICK_CHIPS.map((chip) => (
            <button
              key={chip}
              onClick={() => quickSend(chip)}
              className="shrink-0 px-2 py-1 rounded-full bg-slate-900 border border-slate-700 text-slate-300 text-[9px] font-bold hover:border-cyan-500/60"
            >
              {chip}
            </button>
          ))}
        </div>

        {/* Escrever / falar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
          className="p-2 pt-1.5 border-t border-slate-800 flex items-center gap-1.5 shrink-0"
        >
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
              startListening();
            }}
            onPointerUp={(e) => {
              e.preventDefault();
              stopListening();
            }}
            onPointerCancel={stopListening}
            onPointerLeave={stopListening}
            onContextMenu={(e) => e.preventDefault()}
            className={`w-10 h-10 rounded-full flex items-center justify-center text-lg shrink-0 border touch-none transition ${
              listening
                ? 'bg-rose-600 border-rose-300 text-white animate-pulse'
                : 'bg-slate-900 border-slate-700 text-cyan-300 hover:border-cyan-500/70'
            }`}
            title="Segura para falar com o NPC"
          >
            🎤
          </button>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Escreve uma mensagem…"
            className="flex-1 min-w-0 bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
            maxLength={280}
            enterKeyHint="send"
          />
          <button
            type="submit"
            disabled={!input.trim() || thinking}
            className="h-10 px-3 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 text-white text-sm font-black transition shrink-0"
            title="Enviar"
          >
            ➤
          </button>
        </form>

        <div className="px-3 pb-2 flex items-center justify-between gap-2 text-[9px] text-slate-500 shrink-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              onClick={() => setVoiceOn((v) => !v)}
              className={`px-1.5 py-0.5 rounded-md border text-[9px] font-bold ${voiceOn ? 'border-cyan-500/40 text-cyan-300 bg-cyan-950/40' : 'border-slate-700 text-slate-400'}`}
              title={voiceOn ? 'Desligar voz do NPC' : 'Ouvir o NPC'}
            >
              {voiceOn ? '🔊 Voz' : '🔇 Voz'}
            </button>
            <button
              onClick={speakLast}
              className="px-1.5 py-0.5 rounded-md border border-slate-700 text-slate-400 hover:text-cyan-300"
              title="Repetir a última fala"
            >
              ↻ Ouvir
            </button>
            <span className="text-slate-600">•</span>
            <span className="truncate">Segura <b className="text-cyan-400">V</b> p/ voz de rua</span>
          </div>
          <span className="hidden sm:inline text-violet-300/70 truncate">🔓 {relationshipBenefit(rel)}</span>
        </div>

        {voiceError && (
          <div className="px-3 pb-2 text-[9px] text-amber-300 bg-amber-950/30 border-t border-amber-500/20 py-1">
            {voiceError}
          </div>
        )}

        <button
          onClick={() => {
            const name = npc.name;
            if (persona?.sellsLand) {
              spawnFloatingCash(`🏘️ ${name} tem terrenos à venda — vê o Cartório de Terrenos`, 50, 38, '#22c55e');
            } else if (persona?.sellsSpace) {
              spawnFloatingCash(`📣 ${name} compra espaços de anúncio — vê o Mercado`, 50, 38, '#a855f7');
            } else {
              spawnFloatingCash(`💬 ${name}: “${npcGoal(id)}”`, 50, 38, '#38bdf8');
            }
          }}
          className="mx-2 mb-2 px-2 py-1 rounded-lg bg-slate-900/80 border border-slate-700 text-slate-400 text-[9px] text-left truncate shrink-0"
          title="Objetivo de vida do NPC"
        >
          🎯 {npcGoal(id)}
        </button>
      </div>
    </div>
  );
}
