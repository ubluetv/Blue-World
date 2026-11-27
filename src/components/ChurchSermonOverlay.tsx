/**
 * ChurchSermonOverlay — interface do sermão automático da igreja.
 *
 * Entra na igreja → o sermão começa sozinho (voz do sistema + legendas).
 * Sai da igreja → o áudio para. O jogador pode pausar, mudar a voz, avançar
 * ou fechar a interface sem perder a possibilidade de voltar a ouvir.
 */
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Church, Pause, Play, SkipForward, Volume2, VolumeX, X } from 'lucide-react';
import { worldBus } from '../game3d/worldBus';
import { interiorTheme } from '../game3d/interiorLayout';
import { churchSermon } from '../game3d/churchSermon';

function isChurchInterior() {
  return (
    worldBus.interior.inside &&
    interiorTheme(worldBus.interior.name, worldBus.interior.type) === 'church'
  );
}

export function ChurchSermonOverlay() {
  const [inside, setInside] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const state = useSyncExternalStore(churchSermon.subscribe, churchSermon.getSnapshot);

  // Deteta entrada/saída da igreja e liga/desliga o sermão automaticamente.
  useEffect(() => {
    let wasInside = false;
    const tick = () => {
      const church = isChurchInterior();
      if (church && !wasInside) {
        setDismissed(false);
        churchSermon.start();
      } else if (!church && wasInside) {
        churchSermon.stop();
        setDismissed(false);
      }
      wasInside = church;
      setInside(church);
    };
    tick();
    const timer = setInterval(tick, 320);
    return () => {
      clearInterval(timer);
      churchSermon.stop();
    };
  }, []);

  // A receção pode pedir "Ouvir sermão" a qualquer momento.
  useEffect(() => {
    const onStart = () => {
      setDismissed(false);
      churchSermon.start();
    };
    window.addEventListener('bw-church-sermon', onStart);
    return () => window.removeEventListener('bw-church-sermon', onStart);
  }, []);

  if (!inside) return null;

  if (dismissed) {
    return (
      <button
        onClick={() => {
          setDismissed(false);
          churchSermon.start();
        }}
        className="absolute bottom-4 left-3 z-40 pointer-events-auto flex items-center gap-2 px-3 py-2 rounded-2xl bg-amber-950/90 backdrop-blur-md border border-amber-400/60 text-amber-200 text-[11px] font-bold shadow-2xl hover:bg-amber-900/90 transition"
        title="Voltar a ouvir o sermão"
      >
        <Church size={15} /> Ouvir sermão
      </button>
    );
  }

  return (
    <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-40 pointer-events-none w-[calc(100vw-4rem)] md:w-[min(600px,calc(100vw-16rem))]">
      <div className="pointer-events-auto rounded-3xl bg-slate-950/95 backdrop-blur-md border border-amber-400/50 shadow-2xl overflow-hidden">
        {/* Cabeçalho */}
        <div className="flex items-center gap-2 px-3 py-2 bg-gradient-to-r from-amber-950/80 via-slate-900/90 to-slate-950/90 border-b border-amber-500/20">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-amber-400 text-slate-950 shadow-lg shadow-amber-500/30">
            <Church size={18} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="text-[9px] uppercase tracking-widest text-amber-300 font-black">Sermão ao vivo</span>
              {state.speaking && (
                <span className="flex items-end gap-[2px] h-2.5" aria-label="A pregar">
                  {[0, 1, 2, 3].map((i) => (
                    <span
                      key={i}
                      className="w-[3px] rounded-full bg-amber-300 animate-pulse"
                      style={{ height: `${5 + (i % 3) * 3}px`, animationDelay: `${i * 120}ms` }}
                    />
                  ))}
                </span>
              )}
              {!state.playing && state.active && (
                <span className="text-[8px] text-slate-400 font-bold uppercase">Pausado</span>
              )}
            </div>
            <div className="text-[11px] font-bold text-slate-100 truncate">
              Igreja da Luz Divina
            </div>
            <div className="text-[8px] text-amber-200/70 truncate">
              Pastor Elijah Blue · {state.index + 1} de {state.total}
            </div>
          </div>
          <button
            onClick={() => {
              setDismissed(true);
              churchSermon.stop();
            }}
            className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center"
            title="Fechar sermão"
          >
            <X size={14} />
          </button>
        </div>

        {/* Palavra do momento */}
        <div className="px-3 pt-2.5 pb-1">
          <div className="text-[12px] font-black text-amber-200">{state.title || 'A palavra está aberta'}</div>
          <div className="text-[9px] text-amber-400/80 italic mt-0.5">{state.verse}</div>
          <div className="mt-2 text-[11px] text-slate-200 leading-relaxed max-h-20 overflow-y-auto no-scrollbar">
            {state.subtitle || 'Entra e senta-te. O sermão começa em instantes…'}
          </div>
        </div>

        {/* Controlos */}
        <div className="flex items-center gap-1.5 px-3 py-2">
          <button
            onClick={() => churchSermon.toggle()}
            className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-[10px] font-black transition"
            title={state.playing ? 'Pausar sermão' : 'Ouvir sermão'}
          >
            {state.playing ? <Pause size={13} /> : <Play size={13} />}
            {state.playing ? 'Pausar' : 'Ouvir'}
          </button>
          <button
            onClick={() => churchSermon.next()}
            className="flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-bold transition"
            title="Próxima passagem"
          >
            <SkipForward size={13} /> Seguinte
          </button>
          <button
            onClick={() => churchSermon.setMuted(!state.muted)}
            className={`flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl text-[10px] font-bold transition ${
              state.muted
                ? 'bg-rose-950/80 text-rose-200 border border-rose-500/40'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
            }`}
            title={state.muted ? 'Ligar som' : 'Silenciar'}
          >
            {state.muted ? <VolumeX size={13} /> : <Volume2 size={13} />}
            <span className="hidden sm:inline">{state.muted ? 'Sem som' : 'Som'}</span>
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={state.volume}
            onChange={(e) => churchSermon.setVolume(Number(e.target.value))}
            className="flex-1 min-w-12 h-1 accent-amber-400 cursor-pointer"
            title="Volume do sermão"
            aria-label="Volume do sermão"
          />
        </div>

        {!state.supported && (
          <div className="px-3 pb-2 text-[9px] text-slate-400 leading-snug">
            Este navegador não tem voz disponível. O sermão continua em legendas ao vivo.
          </div>
        )}
      </div>
    </div>
  );
}
