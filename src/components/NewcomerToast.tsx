/**
 * NewcomerToast — notifica TODOS os cidadãos quando alguém novo entra no mundo.
 *
 * O servidor emite `world:newcomer` quando um cidadão nunca visto entra.
 * Esta sobreposição aparece no canto superior direito, com animação, e
 * o telemóvel social também mostra a novidade na lista de eventos.
 */
import { useEffect, useState } from 'react';
import { Sparkles, UserPlus, X } from 'lucide-react';
import { blueWorldSocket } from '../net/socket';

type Newcomer = {
  id: string;
  name: string;
  cityId: string;
  citizenId: string;
  totalCitizens: number;
  firstEver: boolean;
  at: number;
};

export function NewcomerToast() {
  const [queue, setQueue] = useState<Newcomer[]>([]);
  const [current, setCurrent] = useState<Newcomer | null>(null);

  useEffect(() => {
    blueWorldSocket.onNewcomer = (p) => {
      setQueue((prev) => [...prev, p as Newcomer]);
    };
    return () => {
      blueWorldSocket.onNewcomer = () => {};
    };
  }, []);

  useEffect(() => {
    if (current || queue.length === 0) return;
    const next = queue[0];
    setCurrent(next);
    setQueue((prev) => prev.slice(1));
    const timer = setTimeout(() => setCurrent(null), 6500);
    return () => clearTimeout(timer);
  }, [current, queue]);

  if (!current) return null;

  return (
    <div className="absolute top-16 right-3 md:right-4 z-[70] pointer-events-auto max-w-[min(340px,calc(100vw-2rem))]">
      <div className="rounded-2xl bg-gradient-to-r from-violet-950/95 to-slate-950/95 backdrop-blur-md border border-violet-400/60 shadow-2xl overflow-hidden animate-[toastIn_.35s_ease-out]">
        <div className="flex items-center gap-2.5 px-3 py-2.5">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-violet-500 text-white shadow-lg shadow-violet-500/30">
            <UserPlus size={18} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="text-[8px] uppercase tracking-widest text-violet-300 font-black">
                {current.firstEver ? 'Primeiro cidadão do mundo' : 'Novo cidadão'}
              </span>
              <Sparkles size={10} className="text-violet-300" />
            </div>
            <div className="text-[12px] font-bold text-slate-100 truncate">
              {current.name} chegou a {current.cityId === 'blue-city' ? 'Blue City' : current.cityId}
            </div>
            <div className="text-[9px] text-slate-400">
              {current.citizenId} · {current.totalCitizens} cidadãos registados
            </div>
          </div>
          <button
            onClick={() => setCurrent(null)}
            className="w-6 h-6 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center"
          >
            <X size={13} />
          </button>
        </div>
      </div>
      <style>{`@keyframes toastIn { from { opacity:0; transform:translateX(20px) } to { opacity:1; transform:translateX(0) } }`}</style>
    </div>
  );
}
