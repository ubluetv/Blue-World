/**
 * FitnessHud — mostra a forma física (massa corporal) ganha ao andar/correr.
 * A partir de certos níveis desbloqueia itens, estradas de corrida e mercados.
 */
import { useEffect, useState } from 'react';
import { Dumbbell, Lock, Unlock } from 'lucide-react';
import { worldBus } from '../game3d/worldBus';

const UNLOCKS = [
  { at: 60, label: 'Estrada de Corrida', icon: '🏁' },
  { at: 75, label: 'Mercado dos Empreendedores', icon: '🛍️' },
  { at: 90, label: 'Traje de Atleta', icon: '👕' },
];

export function FitnessHud() {
  const [mass, setMass] = useState(50);

  useEffect(() => {
    const t = setInterval(() => setMass(worldBus.bodyMass), 600);
    return () => clearInterval(t);
  }, []);

  if (mass < 55 && !UNLOCKS.some((u) => mass >= u.at)) return null;

  return (
    <div className="absolute bottom-28 left-3 md:left-4 z-20 pointer-events-auto w-[min(210px,calc(100vw-1.5rem))]">
      <div className="rounded-2xl bg-slate-950/90 backdrop-blur-md border border-emerald-500/40 px-2.5 py-2 shadow-xl">
        <div className="flex items-center gap-1.5 text-emerald-300 text-[9px] font-black uppercase tracking-wider mb-1">
          <Dumbbell size={12} /> Forma física
          <span className="ml-auto font-mono text-emerald-200">{Math.round(mass)}</span>
        </div>
        <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-all"
            style={{ width: `${Math.min(100, mass)}%` }}
          />
        </div>
        <div className="mt-1.5 space-y-0.5">
          {UNLOCKS.map((u) => {
            const unlocked = mass >= u.at;
            return (
              <div key={u.label} className={`flex items-center gap-1 text-[8px] ${unlocked ? 'text-emerald-200' : 'text-slate-500'}`}>
                {unlocked ? <Unlock size={9} /> : <Lock size={9} />}
                <span>{u.icon} {u.label}</span>
                <span className="ml-auto font-mono">{u.at}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
