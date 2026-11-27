/**
 * EventsModal — Eventos que acontecem nos venues da cidade.
 * Participe para ganhar Blue Coins, reputação e contactos.
 */
import React, { useState, useEffect } from 'react';
import { useGame } from '../context/GameContext';
import { EVENT_CATEGORY_LABELS, type CityEvent } from '../data/cityEvents';
import { locationById } from '../game3d/worldMap';
import { X, Calendar, MapPin, Users, Ticket } from 'lucide-react';

const CATEGORY_COLORS: Record<string, string> = {
  negocios: '#38bdf8',
  cultura: '#d946ef',
  desporto: '#8b5cf6',
  tecnologia: '#818cf8',
  social: '#a3e635',
};

export function EventsModal({ onClose }: { onClose: () => void }) {
  const { cityEvents, joinedEvents, joinEvent, inGameHour, player }: any = useGame();
  const [tab, setTab] = useState<'now' | 'all'>('now');
  const events: CityEvent[] = cityEvents || [];

  const now = events.filter(
    (e) => inGameHour >= e.hour && inGameHour < e.hour + e.duration
  );
  const list = tab === 'now' ? now : events;

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-slate-950/85 backdrop-blur-sm p-0 sm:p-4 pointer-events-auto">
      <div className="absolute inset-0" onClick={onClose} />
      <div className="relative w-full sm:max-w-2xl bg-slate-900 border border-amber-500/40 rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[92vh] overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="text-base sm:text-lg font-black text-amber-300">Eventos da Cidade</h2>
              <p className="text-[10px] text-slate-400">Hora do jogo: {String(inGameHour).padStart(2, '0')}:00</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex gap-2 px-5 pt-4 shrink-0">
          <button
            onClick={() => setTab('now')}
            className={`flex-1 py-2 rounded-xl text-xs font-bold transition ${tab === 'now' ? 'bg-amber-600 text-white' : 'bg-slate-800 text-slate-300'}`}
          >
            🔥 A decorrer agora ({now.length})
          </button>
          <button
            onClick={() => setTab('all')}
            className={`flex-1 py-2 rounded-xl text-xs font-bold transition ${tab === 'all' ? 'bg-amber-600 text-white' : 'bg-slate-800 text-slate-300'}`}
          >
            📅 Agenda completa ({events.length})
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {list.length === 0 && (
            <div className="text-center py-12 text-slate-500 text-xs">
              Não há eventos a decorrer agora. Consulta a agenda completa para ver os próximos.
            </div>
          )}

          {list.map((e) => {
            const loc = locationById(e.locationId);
            const joined = (joinedEvents || []).includes(e.id);
            const full = e.attendees >= e.maxAttendees;
            const color = CATEGORY_COLORS[e.category] || '#38bdf8';
            const active = inGameHour >= e.hour && inGameHour < e.hour + e.duration;

            return (
              <div
                key={e.id}
                className="p-3 rounded-2xl border bg-slate-950/60 hover:border-cyan-500/40 transition"
                style={{ borderColor: active ? color : undefined, boxShadow: active ? `0 0 20px ${color}22` : undefined }}
              >
                <div className="flex items-start gap-3">
                  <span className="text-2xl">{e.icon}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span
                        className="text-[8px] font-black px-1.5 py-0.5 rounded-md"
                        style={{ background: `${color}22`, color }}
                      >
                        {EVENT_CATEGORY_LABELS[e.category]}
                      </span>
                      {active && (
                        <span className="text-[8px] font-black px-1.5 py-0.5 rounded-md bg-emerald-950 text-emerald-300 border border-emerald-500/30">
                          A DECORRER
                        </span>
                      )}
                      {e.free && (
                        <span className="text-[8px] font-black px-1.5 py-0.5 rounded-md bg-slate-800 text-slate-300">
                          GRÁTIS
                        </span>
                      )}
                    </div>
                    <div className="font-bold text-sm text-slate-100 mt-1">{e.title}</div>
                    <div className="text-[10px] text-slate-500 mt-0.5 flex items-center gap-2 flex-wrap">
                      <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{loc?.name || e.locationId}</span>
                      <span className="flex items-center gap-1">
                        <Users className="w-3 h-3" />{e.attendees}/{e.maxAttendees}
                      </span>
                      <span>🕐 {String(e.hour).padStart(2, '0')}h · {e.duration}h</span>
                    </div>
                  </div>
                </div>

                <p className="text-[11px] text-slate-300 mt-2 leading-relaxed">{e.description}</p>

                <div className="flex items-center justify-between mt-3 pt-2 border-t border-slate-800">
                  <div className="text-[10px] text-slate-400">
                    <span className="text-emerald-300 font-mono">+{e.rewardBC} BC</span>
                    <span className="text-slate-600"> · </span>
                    <span className="text-cyan-300 font-mono">+{e.rewardReputation} rep</span>
                    <div className="text-[9px] text-slate-500 mt-0.5">Organiza: {e.host}</div>
                  </div>
                  <button
                    onClick={() => joinEvent?.(e.id)}
                    disabled={joined || full}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[10px] font-bold transition ${
                      joined
                        ? 'bg-emerald-950 text-emerald-400 border border-emerald-500/30 cursor-default'
                        : full
                        ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        : 'bg-amber-600 hover:bg-amber-500 text-white'
                    }`}
                  >
                    <Ticket className="w-3 h-3" />
                    {joined ? 'Já estás a ir' : full ? 'Esgotado' : e.entryBC > 0 ? `Entrar · ${e.entryBC} BC` : 'Entrar grátis'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
