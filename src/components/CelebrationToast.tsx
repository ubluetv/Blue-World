/**
 * CelebrationToast — mensagem brilhante quando o jogador completa algo.
 * Acompanha as partículas do EffectsLayer.
 */
import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { worldBus } from '../game3d/worldBus';

export function CelebrationToast() {
  const [state, setState] = useState({ active: false, color: '#facc15', label: '' });

  useEffect(() => {
    const t = setInterval(() => {
      const c = worldBus.celebration;
      setState({ active: c.active, color: c.color, label: c.label });
    }, 200);
    return () => clearInterval(t);
  }, []);

  if (!state.active) return null;

  return (
    <div className="absolute top-24 left-1/2 -translate-x-1/2 z-[60] pointer-events-none w-[min(420px,calc(100vw-2rem))]">
      <div
        className="flex items-center justify-center gap-2 rounded-2xl px-4 py-2.5 backdrop-blur-md border shadow-2xl animate-[celebrateIn_.4s_ease-out]"
        style={{
          background: 'rgba(2,6,23,0.92)',
          borderColor: state.color,
          boxShadow: `0 0 28px ${state.color}66`,
        }}
      >
        <Sparkles size={16} style={{ color: state.color }} />
        <span className="text-[12px] font-black truncate" style={{ color: state.color }}>
          {state.label}
        </span>
        <Sparkles size={16} style={{ color: state.color }} />
      </div>
      <style>{`@keyframes celebrateIn { from { opacity:0; transform:translateY(-14px) scale(.9) } to { opacity:1; transform:none } }`}</style>
    </div>
  );
}
