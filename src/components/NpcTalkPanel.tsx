/**
 * NpcTalkPanel — Conversa com NPCs.
 *
 * Quando o jogador cruza com alguém, aparece um "Olá!" e um convite a conversar.
 * O painel é sobreposto (não bloqueia o jogo): o jogador pode continuar a
 * caminhar enquanto ouve/le a resposta.
 */
import React, { useState, useEffect, useRef } from 'react';
import { useGame } from '../context/GameContext';
import { worldBus } from '../game3d/worldBus';
import { personaById, talkTo, getRelationship, npcGoal, relationshipLabel, relationshipBenefit } from '../game3d/npcSocial';
import { sound } from '../utils/audio';

export function NpcTalkPanel() {
  const { player, spawnFloatingCash }: any = useGame();
  const [npc, setNpc] = useState<any>(null);
  const [open, setOpen] = useState(false);
  const [topicIdx, setTopicIdx] = useState(0);
  const [line, setLine] = useState('');
  const [rel, setRel] = useState(0);
  const timer = useRef<number | undefined>(undefined);

  // vigia o NPC próximo
  useEffect(() => {
    const t = setInterval(() => {
      const near = worldBus.nearbyNpc;
      if (near && (!npc || near.id !== npc.id)) {
        setNpc({ ...near });
        setOpen(true);
        setTopicIdx(0);
        setLine('');
        setRel(getRelationship(near.id.replace('interior-', '')));
        sound.playChime();
      } else if (!near && npc) {
        // afastou-se: fecha suavemente
        const d = Math.hypot(npc.x - worldBus.playerX, npc.z - worldBus.playerZ);
        if (d > 14) {
          setNpc(null);
          setOpen(false);
        }
      }
    }, 250);
    return () => clearInterval(t);
  }, [npc]);

  // efeito de escrita da fala
  const [typed, setTyped] = useState('');
  useEffect(() => {
    if (!line) return;
    setTyped('');
    let i = 0;
    const step = () => {
      i += 2;
      setTyped(line.slice(0, i));
      if (i < line.length) {
        timer.current = window.setTimeout(step, 16);
      }
    };
    timer.current = window.setTimeout(step, 20);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [line]);

  const speak = (text: string) => {
    setLine(text);
    setTopicIdx((i) => i + 1);
  };

  const nextTopic = () => {
    const t = topics[topicIdx % topics.length];
    speak(t);
  };

  /** Falar de verdade: sobe a relação e devolve a reação do NPC */
  const haveRealConversation = () => {
    if (!npc) return;
    const id = npc.id.replace('interior-', '');
    const res = talkTo(id);
    speak(res.message);
    setRel(res.relationship);
    sound?.playChime?.();
  };

  if (!npc) return null;

  const persona = npc ? (personaById(npc.id) || personaById(npc.id.replace('interior-', ''))) : undefined;
  const topics = persona?.topics ?? [
    'Bem-vindo! O serviço aqui é excelente.',
    'Estamos a montar o stock para a próxima semana.',
    'Se precisar de ajuda, é só dizer.',
  ];

  const displayLine = typed;

  return (
    <div className="absolute bottom-24 left-1/2 -translate-x-1/2 md:bottom-6 md:left-auto md:right-[210px] md:translate-x-0 z-40 pointer-events-auto w-[calc(100vw-1.5rem)] md:w-[360px]">
      <div className="bg-slate-950/95 backdrop-blur-md border border-cyan-500/50 rounded-2xl shadow-2xl overflow-hidden">
        {/* Cabeçalho do NPC */}
        <div className="flex items-center gap-2 px-3 py-2 bg-gradient-to-r from-cyan-950/80 to-slate-900/80 border-b border-slate-800">
          <div
            className="w-8 h-8 rounded-xl flex items-center justify-center text-white font-black text-sm"
            style={{ background: npc.color }}
          >
            {npc.name.charAt(0)}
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
          <span className="text-[9px] text-emerald-400 font-mono">{Math.round(npc.dist)} m</span>
          <button
            onClick={() => { setOpen(false); setNpc(null); }}
            className="w-6 h-6 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] flex items-center justify-center"
          >
            ✕
          </button>
        </div>

        {open ? (
          <div className="p-3 space-y-2">
            {/* Saudação */}
            <div className="text-[11px] text-slate-300 leading-relaxed">
              <span className="text-cyan-300 font-bold">Olá!</span> {npc.greeting}
            </div>

            {/* Tópico atual */}
            <div className="text-[11px] text-slate-200 bg-slate-800/60 rounded-xl px-3 py-2 leading-relaxed min-h-[40px]">
              {displayLine || '—'}
            </div>

            <div className="flex gap-1.5">
              <button
                onClick={nextTopic}
                className="flex-1 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-[10px] font-bold transition"
              >
                💬 Falar
              </button>
              <button
                onClick={haveRealConversation}
                className="flex-1 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-[10px] font-bold transition"
              >
                🤝 Conversar
              </button>
              <button
                onClick={() => {
                  //oferta do NPC (terreno / espaço de anúncio)
                  if (persona?.sellsLand) {
                    spawnFloatingCash('🏘️ O NPC tem terrenos à venda — vê o Cartório de Terrenos', 50, 38, '#22c55e');
                  } else if (persona?.sellsSpace) {
                    spawnFloatingCash('📣 O NPC compra espaços de anúncio — vê o Mercado', 50, 38, '#a855f7');
                  } else {
                    spawnFloatingCash('💬 Troca de palavras com o NPC', 50, 38, '#38bdf8');
                  }
                }}
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-bold transition"
              >
                Negócio
              </button>
              <button
                onClick={() => setOpen(false)}
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-bold transition"
              >
                Sair
              </button>
            </div>

            {/* Objetivo de vida do NPC */}
            <div className="text-[9px] text-slate-400 leading-relaxed bg-slate-800/40 rounded-lg px-2 py-1.5">
              <span className="text-amber-300 font-bold">🎯 Objetivo:</span> {npcGoal(npc.id.replace('interior-', ''))}
              <div className="text-violet-300/80 mt-0.5">🔓 {relationshipBenefit(rel)}</div>
            </div>

            {/* Continua a andar — nota */}
            <p className="text-[9px] text-slate-500 text-center">
              Podes continuar a caminhar enquanto falas.
            </p>
          </div>
        ) : (
          <div className="px-3 py-2 text-[11px] text-slate-300">
            <span className="text-cyan-300 font-bold">Olá!</span> {npc.name} quer falar contigo.
          </div>
        )}
      </div>
    </div>
  );
}
