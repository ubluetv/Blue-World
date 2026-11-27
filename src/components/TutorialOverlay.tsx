/**
 * TutorialOverlay — Tutorial guiado do Blue World.
 *
 * Ensina o jogador a jogar em 7 passos, detetando automaticamente
 * quando a ação foi executada (mover, entrar, ganhar BC, etc.).
 * O progresso é guardado em localStorage e pode ser retomado/reiniciado
 * pelo menu ☰ (opção "Rever Tutorial").
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useGame } from '../context/GameContext';
import { worldBus } from '../game3d/worldBus';

const TUT_KEY = 'bw-tutorial-state';

export type TutorialStep = {
  id: string;
  icon: string;
  title: string;
  body: string;
  hint?: string;
  /** Condição automática de conclusão (devolve true quando o passo foi feito) */
  done?: () => boolean;
};

export function TutorialOverlay({ onClose }: { onClose: () => void }) {
  const { player, blueCoins } = useGame() as any;
  const [step, setStep] = useState(0);
  const [manual, setManual] = useState(false);
  const [tip, setTip] = useState<string | null>(null);
  const startCoins = useRef<number>(player?.blueCoins ?? 0);
  const movedRef = useRef(false);
  const movedTimer = useRef<number | undefined>(undefined);

  // Deteta movimento do jogador (worldBus.playerX/Z mudam)
  useEffect(() => {
    const last = { x: worldBus.playerX, z: worldBus.playerZ };
    const t = setInterval(() => {
      const d = Math.hypot(worldBus.playerX - last.x, worldBus.playerZ - last.z);
      if (d > 1.2) {
        movedRef.current = true;
        last.x = worldBus.playerX;
        last.z = worldBus.playerZ;
      }
    }, 400);
    return () => clearInterval(t);
  }, []);

  const steps: TutorialStep[] = useMemo(
    () => [
      {
        id: 'welcome',
        icon: '🌍',
        title: 'Bem-vindo ao Blue World',
        body: 'Esta é uma cidade viva onde tudo tem valor em Blue Coins (BC). Podes construir impérios, negociar terrenos, entrar na política e jogar com outros cidadãos.',
        hint: 'Tudo o que fazes aqui vale dinheiro real. Começa por explorar.',
      },
      {
        id: 'move',
        icon: '🎮',
        title: 'Move-te pela cidade',
        body: 'W/S ou ↑/↓ andam; A/D ou ←/→ viram o corpo. No telemóvel, usa o D-pad no canto inferior esquerdo. A câmara segue sempre a direção do personagem — arrasta com o dedo para olhar à volta.',
        hint: 'Experimenta andar até à fonte da praça central.',
        done: () => movedRef.current,
      },
      {
        id: 'enter',
        icon: '🚪',
        title: 'Entra num edifício',
        body: 'Aproxima-te de um prédio e clica em "Entrar" (ou tecla E). Dentro podesorman o teu negócio.',
        hint: 'Há prédios com placas de venda — os terrenos ainda estão à venda.',
        done: () => worldBus.interior.inside,
      },
      {
        id: 'earn',
        icon: '💼',
        title: 'Ganha os teus primeiros Blue Coins',
        body: 'Abre "Empregos" no menu da direita e candidatate a uma vaga. Recebes salário a cada hora de jogo, mesmo offline.',
        hint: 'Com 500 BC iniciais podes ir de táxi e experimentar a cidade.',
        done: () => (player?.blueCoins ?? 0) > startCoins.current + 1,
      },
      {
        id: 'build',
        icon: '🏗️',
        title: 'Constrói o teu império',
        body: 'Compra terrenos no mercado e constrói lojas, restaurantes ou factories. Cada edifício gera receita a cada ciclo.',
        hint: 'Precisas de capital: vai ao Câmbio e deposita dinheiro real.',
      },
      {
        id: 'deposit',
        icon: '💱',
        title: 'Deposita dinheiro real',
        body: 'No menu "Câmbio" podes converter Meticais (MT) em Blue Coins via PayPal, Banco ou Blue World Pay (M-Pesa / e-Mola).',
        hint: 'A Blue Coin tem valor real — saca quando quiseres (com taxa de 5%).',
      },
      {
        id: 'mind',
        icon: '🧠',
        title: 'Fala com a Blue MIND IA',
        body: 'A inteligência do mundo responde sobre negócios, matemática, filosofia e estratégia — usando o estado real da tua conta.',
        hint: 'Clica em "Blue MIND IA" no menu da direita para conversar.',
      },
    ],
    [player?.blueCoins]
  );

  // Avanço automático quando a condição é cumprida
  useEffect(() => {
    const s = steps[step];
    if (!s?.done) return;
    const t = setInterval(() => {
      if (s.done!()) {
        setTip('✅ Feito! Avançando…');
        setTimeout(() => {
          setTip(null);
          setStep((v) => Math.min(v + 1, steps.length - 1));
        }, 900);
      }
    }, 600);
    return () => clearInterval(t);
  }, [step, steps]);

  const save = (completed: boolean) => {
    try {
      localStorage.setItem(TUT_KEY, JSON.stringify({ completed, step: 0, ts: Date.now() }));
    } catch {}
  };

  const next = () => {
    if (step >= steps.length - 1) {
      save(true);
      onClose();
      return;
    }
    setStep((v) => v + 1);
  };

  const skip = () => {
    save(false);
    onClose();
  };

  const current = steps[step];
  const progress = ((step + 1) / steps.length) * 100;

  return (
    <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center pointer-events-none p-3 sm:p-6">
      {/* Cartão do tutorial */}
      <div className="pointer-events-auto w-full sm:max-w-md bg-slate-950/95 backdrop-blur-xl border-2 border-cyan-500/50 rounded-3xl shadow-[0_0_50px_rgba(34,211,238,0.25)] overflow-hidden">
        {/* Barra de progresso */}
        <div className="h-1.5 bg-slate-800">
          <div
            className="h-full bg-gradient-to-r from-cyan-400 to-violet-500 transition-all duration-500"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="p-5 sm:p-6">
          <div className="flex items-start gap-4">
            <div className="text-4xl sm:text-5xl shrink-0 animate-bounce" style={{ animationDuration: '2.5s' }}>
              {current.icon}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-black text-cyan-400 uppercase tracking-widest mb-1">
                Tutorial • Passo {step + 1} de {steps.length}
              </div>
              <h3 className="text-base sm:text-lg font-black text-slate-100 leading-tight">
                {current.title}
              </h3>
              <p className="mt-1.5 text-xs sm:text-sm text-slate-300 leading-relaxed">{current.body}</p>
              {current.hint && (
                <p className="mt-2 text-[11px] text-cyan-300/80 bg-cyan-950/40 border border-cyan-500/20 rounded-lg px-2.5 py-1.5">
                  💡 {current.hint}
                </p>
              )}
              {tip && (
                <p className="mt-2 text-[11px] text-emerald-300 bg-emerald-950/40 border border-emerald-500/20 rounded-lg px-2.5 py-1.5 animate-pulse">
                  {tip}
                </p>
              )}
            </div>
          </div>

          {/* Navegação */}
          <div className="mt-5 flex items-center gap-2">
            <button
              onClick={skip}
              className="px-3 py-2 rounded-xl text-[11px] font-bold text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition"
            >
              Saltar
            </button>
            <div className="flex-1" />
            <button
              onClick={() => setStep((v) => Math.max(0, v - 1))}
              disabled={step === 0}
              className="px-3 py-2 rounded-xl text-[11px] font-bold text-slate-300 bg-slate-800 hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed transition"
            >
              ← Anterior
            </button>
            <button
              onClick={next}
              className="px-4 py-2 rounded-xl text-xs font-black bg-cyan-600 hover:bg-cyan-500 text-white shadow-lg shadow-cyan-600/25 transition active:scale-95"
            >
              {step >= steps.length - 1 ? 'Concluir ✓' : 'Próximo →'}
            </button>
          </div>

          {/* Pontos de progresso */}
          <div className="mt-3 flex gap-1 justify-center">
            {steps.map((s, i) => (
              <button
                key={s.id}
                onClick={() => setStep(i)}
                aria-label={`Ir para passo ${i + 1}`}
                className={`w-1.5 h-1.5 rounded-full transition ${
                  i === step ? 'bg-cyan-400 w-5' : i < step ? 'bg-cyan-600' : 'bg-slate-700'
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Deve mostrar o tutorial? (primeira visita ou forçado) */
export function shouldShowTutorial(force = false): boolean {
  if (force) return true;
  try {
    const raw = localStorage.getItem(TUT_KEY);
    if (!raw) return true;
    const st = JSON.parse(raw);
    return !st.completed;
  } catch {
    return true;
  }
}
