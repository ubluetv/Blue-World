/**
 * TouchJoystick — alavanca analógica redonda para telemóvel/tablet.
 *
 * Arrasta para andar. Quanto mais perto da borda, mais depressa o cidadão
 * anda (a zona exterior ativa corrida). O movimento é entregue ao loop 3D
 * sem re-renders: escreve diretamente em inputState.
 */
import React, { useRef } from 'react';
import { resetAnalog, setAnalog } from './inputState';

const DEADZONE = 0.12;

export function TouchJoystick() {
  const base = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLDivElement>(null);
  const active = useRef(false);
  const pointerId = useRef<number | null>(null);

  const paint = (x: number, y: number, on: boolean) => {
    if (knob.current) {
      knob.current.style.transform = `translate(${x * 38}px, ${y * 38}px)`;
      knob.current.style.boxShadow = on
        ? '0 0 0 3px rgba(34,211,238,0.35), 0 0 28px rgba(34,211,238,0.55)'
        : '0 8px 20px rgba(2,6,23,0.55)';
    }
  };

  const update = (clientX: number, clientY: number) => {
    const el = base.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const radius = Math.max(1, rect.width * 0.38);
    let x = (clientX - cx) / radius;
    let y = (clientY - cy) / radius;
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    // cima no ecrã = andar para a frente
    const magnitude = Math.hypot(x, y);
    const smooth = magnitude < DEADZONE ? 0 : (magnitude - DEADZONE) / (1 - DEADZONE);
    const nx = magnitude > 0 ? (x / magnitude) * smooth : 0;
    const ny = magnitude > 0 ? (-y / magnitude) * smooth : 0;
    setAnalog(nx, ny, smooth > 0.02);
    paint(x, y, smooth > 0.02);
  };

  const start = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    active.current = true;
    pointerId.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    update(e.clientX, e.clientY);
  };

  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!active.current) return;
    e.preventDefault();
    e.stopPropagation();
    update(e.clientX, e.clientY);
  };

  const end = (e?: React.PointerEvent<HTMLDivElement>) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    active.current = false;
    pointerId.current = null;
    resetAnalog();
    paint(0, 0, false);
  };

  return (
    <div
      className="pointer-events-auto select-none touch-none"
      data-bw-joystick="true"
      title="Alavanca de movimento — arrasta para andar"
    >
      <div
        ref={base}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
        onLostPointerCapture={end}
        onContextMenu={(e) => e.preventDefault()}
        className="relative w-[124px] h-[124px] md:w-[142px] md:h-[142px] rounded-full border-2 border-cyan-400/50 bg-slate-950/80 backdrop-blur-md shadow-[0_10px_40px_rgba(2,6,23,0.7)] flex items-center justify-center active:border-cyan-300/80"
        style={{
          background:
            'radial-gradient(circle at 50% 50%, rgba(14,116,144,0.32), rgba(2,6,23,0.88) 68%)',
        }}
      >
        {/* marcas direcionais */}
        <span className="absolute top-2 left-1/2 -translate-x-1/2 text-cyan-300/50 text-[10px]">▲</span>
        <span className="absolute bottom-2 left-1/2 -translate-x-1/2 text-cyan-300/50 text-[10px]">▼</span>
        <span className="absolute left-2 top-1/2 -translate-y-1/2 text-cyan-300/50 text-[10px]">◀</span>
        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-cyan-300/50 text-[10px]">▶</span>
        {/* anel exterior = correr */}
        <span className="absolute inset-[10px] rounded-full border border-amber-300/25" />
        <span className="absolute inset-[26px] rounded-full border border-cyan-300/15" />

        <div
          ref={knob}
          className="relative w-[56px] h-[56px] rounded-full bg-gradient-to-br from-cyan-300 via-sky-500 to-blue-700 border-2 border-cyan-100/80 transition-[box-shadow] duration-150"
          style={{ transform: 'translate(0px, 0px)', boxShadow: '0 8px 20px rgba(2,6,23,0.55)' }}
        >
          <span className="absolute inset-2 rounded-full border border-white/25" />
          <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-white/80" />
        </div>
      </div>
      <div className="mt-1 text-center text-[9px] font-mono text-cyan-300/70">
        ANDAR • borda = correr
      </div>
    </div>
  );
}
