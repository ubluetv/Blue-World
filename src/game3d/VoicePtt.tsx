/**
 * VoicePtt — botão/tecla de voz de proximidade.
 *
 * Tecla **V** (push-to-talk) ou botão redondo no telemóvel. Quem estiver
 * perto ouve automaticamente, com volume por distância.
 */
import React, { useEffect } from 'react';
import { beginProximityTalk, endProximityTalk, initProximityVoice, useProximityVoice } from '../net/proximityVoice';

export function VoicePtt({ touch }: { touch: boolean }) {
  const voice = useProximityVoice();

  useEffect(() => {
    initProximityVoice();
    const isTyping = () => {
      const tag = document.activeElement?.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || (document.activeElement as HTMLElement)?.isContentEditable;
    };
    const down = (e: KeyboardEvent) => {
      if (e.code !== 'KeyV' || e.repeat || isTyping()) return;
      e.preventDefault();
      void beginProximityTalk();
    };
    const up = (e: KeyboardEvent) => {
      if (e.code !== 'KeyV') return;
      endProximityTalk();
    };
    const blur = () => endProximityTalk();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
    };
  }, []);

  const holdProps = {
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
      void beginProximityTalk();
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      endProximityTalk();
    },
    onPointerCancel: endProximityTalk,
    onPointerLeave: endProximityTalk,
    onLostPointerCapture: endProximityTalk,
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  };

  if (!touch) {
    // No computador a tecla V chega; mostramos só um lembrete discreto.
    return (
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 pointer-events-none hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-950/75 border border-slate-700/70 text-[9px] font-mono text-slate-400">
        <span>🎙️</span>
        <span>Segura <b className="text-cyan-300">V</b> para falar</span>
        {voice.remoteSpeakers > 0 && <span className="text-emerald-300">• {voice.remoteSpeakers} a falar</span>}
      </div>
    );
  }

  return (
    <div className="fixed right-3 bottom-[6.6rem] z-30 pointer-events-auto flex flex-col items-center gap-1">
      {voice.error && (
        <div className="mb-1 max-w-[150px] px-2 py-1 rounded-lg bg-amber-950/90 border border-amber-500/40 text-amber-200 text-[8px] font-bold text-center leading-tight">
          {voice.error}
        </div>
      )}
      <button
        {...holdProps}
        data-bw-voice-ptt="true"
        title="Segura para falar (V) — quem está perto ouve"
        className={`relative w-14 h-14 rounded-full border-2 flex items-center justify-center text-xl shadow-xl transition select-none touch-none active:scale-95 ${
          voice.talking
            ? 'border-rose-300 bg-rose-600 text-white animate-pulse'
            : 'border-cyan-400/60 bg-slate-950/85 text-cyan-300'
        }`}
      >
        🎙️
        {voice.remoteSpeakers > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-500 text-slate-950 text-[9px] font-black flex items-center justify-center border border-slate-950">
            {voice.remoteSpeakers}
          </span>
        )}
      </button>
      <span className={`text-[8px] font-mono ${voice.talking ? 'text-rose-300' : 'text-cyan-300/70'}`}>
        {voice.talking ? 'A FALAR' : 'SEGURA V'}
      </span>
    </div>
  );
}
