/**
 * JobsModal — Mercado de Empregos do Blue World.
 * - Locais/empresas publicam vagas (garçom, vendedor, mecânico, taxista, caixa…)
 * - Qualquer jogador publica vagas e emprega (gera emprego!)
 * - Aceitar vaga: salário por hora de jogo (pago a cada hora jogo quando online)
 */
import React, { useState, useEffect } from 'react';
import { useGame } from '../context/GameContext';
import { sound } from '../utils/audio';
import { notifyMissionAction } from './MissionRunner';
import { worldBus } from './worldBus';

type Job = { id: string; title: string; employer: string; salary: number; place: string; takenBy?: string | null; mine?: boolean; professionId?: 'taxista' | 'estafeta' | 'comerciante' };

const J_KEY = 'bw-jobs';

/** Vagas iniciais — economia viva (empresas oficiais da cidade) */
const SEED_JOBS: Job[] = [
  { id: 'j-seed-1', title: '🧑‍🍳 Garçom(a) — Restaurante Central', employer: 'Restaurante Central (NPC)', salary: 120, place: 'Blue City — plaza' },
  { id: 'j-seed-2', title: '🧑‍💼 Vendedor(a) — Mercado Municipal', employer: 'Mercado Municipal (NPC)', salary: 95, place: 'Blue City — market' },
  { id: 'j-seed-3', title: '🚕 Taxista — Cooperativa de Táxi', employer: 'Coop. Táxi Azul (NPC)', salary: 110, place: 'Toda a cidade', professionId: 'taxista' },
  { id: 'j-seed-4', title: '🔧 Mecânico(a) — Oficina dos Spostos', employer: 'Oficina Blue (NPC)', salary: 130, place: 'Blue City — garagem' },
  { id: 'j-seed-5', title: '🧑‍💻 Caixa(a) — Banco Blue', employer: 'Banco Blue (NPC)', salary: 150, place: 'Blue City — bank' },
  { id: 'j-seed-6', title: '📦 Estafeta — Blue Logistics', employer: 'Blue Logistics (NPC)', salary: 140, place: 'Centro e Districts', professionId: 'estafeta' },
  { id: 'j-seed-7', title: '🛒 Comerciante Ambulante — Feira Livre', employer: 'Feira Livre de Blue City (NPC)', salary: 105, place: 'Avenida Principal', professionId: 'comerciante' },
];

export function JobsModal({ onClose }: { onClose: () => void }) {
  const { player, spawnFloatingCash, sound: snd, spendBC }: any = useGame();
  const [tab, setTab] = useState<'find' | 'post'>('find');
  const [jobs, setJobs] = useState<Job[]>([]);
  const [heldJob, setHeldJob] = useState<Job | null>(null);
  const [title, setTitle] = useState('');
  const [salary, setSalary] = useState('100');
  const [place, setPlace] = useState('');

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(J_KEY) || '[]');
      const map = new Map(saved.map((j: Job) => [j.id, j]));
      const all = [...SEED_JOBS.map((s) => map.get(s.id) || s), ...saved.filter((j: Job) => !j.id.startsWith('j-seed-'))];
      setJobs(all);
      setHeldJob(saved.find((j: Job) => j.takenBy === player.name) || null);
    } catch {}
  }, []);

  const persist = (arr: Job[]) => { setJobs(arr); try { localStorage.setItem(J_KEY, JSON.stringify(arr)); } catch {} };

  const takeJob = (job: Job) => {
    if (heldJob) { spawnFloatingCash?.('Deixa a vaga atual primeiro!', 50, 38, '#f59e0b'); return; }
    const next = jobs.map((j) => j.id === job.id ? { ...j, takenBy: player.name } : j);
    persist(next);
    setHeldJob({ ...job, takenBy: player.name });
    spawnFloatingCash?.(`💼 Empregado! ${job.title} — salário ${job.salary} BC/h`, 50, 38, '#22c55e');
    snd?.playChime?.();
    notifyMissionAction('accept_job');
    if (job.professionId) {
      worldBus.profession.id = job.professionId;
      worldBus.profession.passenger = null;
      worldBus.profession.hailing = null;
      worldBus.profession.delivery = null;
      worldBus.profession.stall = null;
      spawnFloatingCash?.(`🚦 Profissão ativa: ${job.title}`, 50, 32, '#facc15');
    }
  };

  const quitJob = () => {
    if (!heldJob) return;
    const next = jobs.map((j) => j.id === heldJob.id ? { ...j, takenBy: null } : j);
    persist(next);
    setHeldJob(null);
    spawnFloatingCash?.('Saiu da vaga', 50, 38, '#94a3b8');
  };

  const postJob = () => {
    const s = parseInt(salary) || 0;
    if (!title.trim() || s < 40 || s > 1000) {
      spawnFloatingCash?.('Salário entre 40 e 1000 BC/h', 50, 38, '#f59e0b');
      return;
    }
    const job: Job = { id: `j-user-${Date.now()}`, title: title.trim(), employer: `${player.name} (tu, contratante)`, salary: s, place: place.trim() || 'Blue City', mine: true };
    persist([job, ...jobs]);
    setTitle(''); setSalary('100'); setPlace('');
    spawnFloatingCash?.('📢 Vaga publicada! Candidatos vão aparecer.', 50, 38, '#a78bfa');
    snd?.playChime?.();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm pointer-events-auto">
      <div className="max-w-lg w-full mx-4 bg-slate-900 border border-sky-500/40 rounded-3xl p-6 shadow-2xl max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-black text-sky-300">💼 Mercado de Empregos</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200">✕</button>
        </div>
        <div className="flex gap-2 mb-4">
          <button onClick={() => setTab('find')} className={`flex-1 py-2 rounded-xl text-xs font-bold ${tab === 'find' ? 'bg-sky-600 text-white' : 'bg-slate-800 text-slate-300'}`}>Procurar vaga ({jobs.length})</button>
          <button onClick={() => setTab('post')} className={`flex-1 py-2 rounded-xl text-xs font-bold ${tab === 'post' ? 'bg-sky-600 text-white' : 'bg-slate-800 text-slate-300'}`}>📢 Empregar (publicar vaga)</button>
        </div>

        {heldJob && (
          <div className="p-3 rounded-2xl border border-emerald-500/40 bg-emerald-950/40 mb-4 flex items-center justify-between">
            <div className="text-xs">
              <div className="font-bold text-emerald-300">✅ {heldJob.title}</div>
              <div className="text-slate-400">{heldJob.salary} BC por hora de jogo • {heldJob.place}</div>
            </div>
            <button onClick={quitJob} className="px-3 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-600 text-white text-[10px] font-bold">Deixar vaga</button>
          </div>
        )}

        {tab === 'find' && (
          <div className="space-y-2">
            {jobs.map((j) => (
              <div key={j.id} className="p-3 rounded-2xl border border-slate-700 bg-slate-950/60 flex items-center justify-between">
                <div>
                  <div className="font-bold text-sm text-slate-100">{j.title}</div>
                  <div className="text-[10px] text-slate-400">{j.employer} • 📍 {j.place}</div>
                </div>
                <div className="text-right">
                  <div className="text-amber-300 font-mono font-bold text-sm">{j.salary} BC/h</div>
                  <button
                    onClick={() => takeJob(j)}
                    disabled={player.blueCoins >= 0 ? !!j.takenBy : true}
                    className="mt-1 px-3 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition disabled:bg-slate-800 disabled:text-slate-500"
                  >
                    {j.takenBy === player.name ? 'Tua vaga ✓' : j.takenBy ? 'Ocupada' : 'Candidatar'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'post' && (
          <div className="space-y-3">
            <div className="text-xs text-slate-400">Gera emprego: publica uma vaga nos teus locais (loja, restaurante, garagem…). Paga salário por hora ao trabalhador.</div>
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Cargo</label>
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex.: Garçom da minha loja" className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-sky-500" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-400 mb-1 block">Salário (BC/h)</label>
                <input type="number" value={salary} onChange={(e) => setSalary(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-sky-500" />
              </div>
              <div>
                <label className="text-xs text-slate-400 mb-1 block">Local</label>
                <input value={place} onChange={(e) => setPlace(e.target.value)} placeholder="Blue City —praça" className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-sky-500" />
              </div>
            </div>
            <button onClick={postJob} className="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-sm transition">Publicar vaga</button>

            <div className="mt-3 text-xs font-bold text-sky-300">Minhas vagas publicadas</div>
            {jobs.filter((j) => j.mine).length === 0 && <div className="text-[10px] text-slate-500">Nenhuma ainda.</div>}
            {jobs.filter((j) => j.mine).map((j) => (
              <div key={j.id} className="p-2 rounded-xl border border-slate-700 bg-slate-950/40 flex items-center justify-between text-[10px]">
                <span className="text-slate-200">{j.takenBy ? `👤 ${j.takenBy} trabaleja aqui` : '(sem candidato)'}</span>
                <span className="text-amber-300">{j.salary} BC/h</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
