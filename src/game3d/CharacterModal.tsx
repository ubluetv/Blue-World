/**
 * CharacterModal — estúdio de criação de personagem (plugin Blue Character Forge).
 * Muda pele, cabelo, roupa, acessórios e porte físico em tempo real.
 */
import React, { useEffect, useState } from 'react';
import { useGame } from '../context/GameContext';
import { characterPlugin, CharacterStyle } from './characterPlugin';
import { sound } from '../utils/audio';

function Swatch({ color, active, onClick }: { color: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`w-7 h-7 rounded-full border-2 transition ${active ? 'border-cyan-300 scale-110' : 'border-slate-600 hover:border-slate-400'}`}
      style={{ background: color }}
      aria-label={color}
    />
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-3">
      <div className="text-[10px] uppercase tracking-widest font-mono text-slate-400 mb-1.5">{label}</div>
      <div className="flex flex-wrap gap-2 items-center">{children}</div>
    </div>
  );
}

export function CharacterModal({ onClose }: { onClose: () => void }) {
  const { player, spawnFloatingCash }: any = useGame();
  const opts = characterPlugin.options();
  const [c, setC] = useState<CharacterStyle>(
    () => characterPlugin.load() || characterPlugin.generate(player?.id || player?.name || 'player', player?.name)
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const set = <K extends keyof CharacterStyle>(k: K, v: CharacterStyle[K]) => setC((prev) => ({ ...prev, [k]: v }));

  const save = () => {
    characterPlugin.save({ ...c, name: player?.name || c.name });
    sound.playChime();
    spawnFloatingCash?.('✨ Personagem atualizado!', 50, 38, '#22d3ee');
    onClose();
  };

  const randomize = () => {
    const seed = `${player?.name || 'player'}-${Math.random().toString(36).slice(2, 7)}`;
    setC(characterPlugin.generate(seed, player?.name));
    sound.playClick?.();
  };

  // Pré-visualização 2D rápida (mesmas cores do avatar 3D)
  const preview = (
    <div className="flex flex-col items-center">
      <div className="relative w-24 h-28">
        <div className="absolute left-1/2 -translate-x-1/2 top-0 w-12 h-12 rounded-full border-2 border-slate-900" style={{ background: c.skin }} />
        {c.hairStyle !== 'calvo' && (
          <div
            className="absolute left-1/2 -translate-x-1/2 top-0 w-14 h-7 rounded-t-full"
            style={{ background: c.hair, height: c.hairStyle === 'afro' ? 28 : 18 }}
          />
        )}
        {c.hairStyle === 'rabo' && (
          <div className="absolute left-1/2 translate-x-3 top-8 w-3 h-10 rounded-b-full" style={{ background: c.hair }} />
        )}
        {c.accessory === 'oculos' && (
          <div className="absolute left-1/2 -translate-x-1/2 top-5 flex gap-1">
            <span className="w-3.5 h-3.5 rounded-full border-2 border-slate-900 bg-cyan-200/50" />
            <span className="w-3.5 h-3.5 rounded-full border-2 border-slate-900 bg-cyan-200/50" />
          </div>
        )}
        <div className="absolute left-1/2 -translate-x-1/2 top-11 w-14 h-10 rounded-t-xl" style={{ background: c.top }} />
        <div className="absolute left-1/2 -translate-x-1/2 top-20 w-12 h-7 rounded-b-md" style={{ background: c.bottom }} />
        {c.accessory === 'bone' && (
          <div className="absolute left-1/2 -translate-x-1/2 top-0 w-14 h-4 rounded-t-full" style={{ background: c.top }} />
        )}
      </div>
      <div className="text-xs font-bold text-slate-200 mt-1">{player?.name || c.name}</div>
      <div className="text-[9px] text-slate-500">seed: {c.seed.slice(0, 14)}</div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-sm pointer-events-auto">
      <div className="max-w-xl w-full mx-4 bg-slate-900 border border-fuchsia-500/40 rounded-3xl p-6 shadow-2xl max-h-[88vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-lg font-black text-fuchsia-300">👤 Criador de Personagem</h2>
            <div className="text-[9px] text-slate-500 font-mono">plugin: blue-character-forge v1.0.0</div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200">✕</button>
        </div>

        <div className="grid grid-cols-[110px_1fr] gap-4">
          <div className="rounded-2xl border border-slate-700 bg-slate-950/60 p-2 flex flex-col items-center justify-center">{preview}</div>

          <div>
            <Row label="Tom de pele">
              {opts.skins.map((s) => <Swatch key={s} color={s} active={c.skin === s} onClick={() => set('skin', s)} />)}
            </Row>
            <Row label="Cabelo">
              {opts.hairs.map((s) => <Swatch key={s} color={s} active={c.hair === s} onClick={() => set('hair', s)} />)}
            </Row>
            <Row label="Estilo de cabelo">
              {opts.hairStyles.map((h) => (
                <button key={h.id} onClick={() => set('hairStyle', h.id)}
                  className={`px-2 py-1 rounded-lg text-[10px] font-bold border ${c.hairStyle === h.id ? 'bg-fuchsia-600 border-fuchsia-400 text-white' : 'bg-slate-800 border-slate-700 text-slate-300'}`}>
                  {h.label}
                </button>
              ))}
            </Row>
            <Row label="Camisa">
              {opts.tops.map((s) => <Swatch key={s} color={s} active={c.top === s} onClick={() => set('top', s)} />)}
            </Row>
            <Row label="Calças">
              {opts.bottoms.map((s) => <Swatch key={s} color={s} active={c.bottom === s} onClick={() => set('bottom', s)} />)}
            </Row>
            <Row label="Sapatos">
              {opts.shoes.map((s) => <Swatch key={s} color={s} active={c.shoes === s} onClick={() => set('shoes', s)} />)}
            </Row>
            <Row label="Acessório">
              {opts.accessories.map((a) => (
                <button key={a.id} onClick={() => set('accessory', a.id)}
                  className={`px-2 py-1 rounded-lg text-[10px] font-bold border ${c.accessory === a.id ? 'bg-fuchsia-600 border-fuchsia-400 text-white' : 'bg-slate-800 border-slate-700 text-slate-300'}`}>
                  {a.label}
                </button>
              ))}
            </Row>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="text-[10px] uppercase font-mono text-slate-400 mb-1">Altura {Math.round(c.height * 100)}%</div>
                <input type="range" min={0.92} max={1.08} step={0.01} value={c.height}
                  onChange={(e) => set('height', Number(e.target.value))} className="w-full accent-fuchsia-500" />
              </div>
              <div>
                <div className="text-[10px] uppercase font-mono text-slate-400 mb-1">Corpo {Math.round(c.build * 100)}%</div>
                <input type="range" min={0.9} max={1.12} step={0.01} value={c.build}
                  onChange={(e) => set('build', Number(e.target.value))} className="w-full accent-fuchsia-500" />
              </div>
            </div>
          </div>
        </div>

        <div className="flex gap-2 mt-4">
          <button onClick={randomize} className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-600">🎲 Aleatório</button>
          <button onClick={save} className="flex-1 py-2.5 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-500 text-white text-xs font-black">Guardar personagem</button>
        </div>
        <div className="text-[9px] text-slate-500 mt-2 text-center">Todos os personagens do jogo (jogador, NPCs e outros jogadores) usam este plugin.</div>
      </div>
    </div>
  );
}
