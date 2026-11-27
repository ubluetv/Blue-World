/**
 * PresidentModal — O Presidente (Boss) de cada cidade.
 * Requisito: saldo mínimo para concorrer. Quem vencer/tiver o saldo torna-se presidente.
 * O presidente pode criar NOVAS REGRAS para a cidade (guardadas e visíveis).
 */
import React, { useEffect, useState } from 'react';
import { useGame } from '../context/GameContext';
import { sound } from '../utils/audio';
import { PRESIDENCY_MIN_BALANCE, PRESIDENCY_MIN_REPUTATION } from './missions';

const PRES_KEY = 'bw-presidents';
const RULES_KEY = 'bw-city-rules';
const MIN_BALANCE = PRESIDENCY_MIN_BALANCE;  // saldo exigido para concorrer
const MIN_REPUTATION = PRESIDENCY_MIN_REPUTATION; // reputação exigida
const CAMPAIGN_FEE = 25000;    // custo de campanha

type President = { name: string; isPlayer: boolean; since: number; approval: number };
type CityRule = { id: string; text: string; by: string; at: number };

export function PresidentModal({ onClose }: { onClose: () => void }) {
  const { player, cities, selectedCityId, spendBC, grantReward, spawnFloatingCash }: any = useGame();
  const city = cities.find((c: any) => c.id === selectedCityId) || cities[0];
  const [presidents, setPresidents] = useState<Record<string, President>>({});
  const [rules, setRules] = useState<Record<string, CityRule[]>>({});
  const [ruleText, setRuleText] = useState('');

  useEffect(() => {
    try { setPresidents(JSON.parse(localStorage.getItem(PRES_KEY) || '{}')); } catch {}
    try { setRules(JSON.parse(localStorage.getItem(RULES_KEY) || '{}')); } catch {}
  }, []);

  const current: President = presidents[city.id] || {
    name: city.currentLeader?.name || 'Presidente da Cidade',
    isPlayer: false,
    since: Date.now(),
    approval: city.currentLeader?.approvalRate ?? 60,
  };
  const cityRules = rules[city.id] || [];
  const canRun =
    !current.isPlayer &&
    player.blueCoins >= MIN_BALANCE &&
    player.reputation >= MIN_REPUTATION;
  const isPresident = current.isPlayer;

  const run = () => {
    if (!canRun) return;
    if (!spendBC(CAMPAIGN_FEE, `🏛️ Campanha presidencial — ${city.name}`)) return;
    const next = { ...presidents, [city.id]: { name: player.name, isPlayer: true, since: Date.now(), approval: 75 } };
    setPresidents(next);
    localStorage.setItem(PRES_KEY, JSON.stringify(next));
    sound.playChime();
    spawnFloatingCash?.(`🏛️ És o novo PRESIDENTE de ${city.name}!`, 50, 35, '#fbbf24');
  };

  const resign = () => {
    const next = { ...presidents };
    delete next[city.id];
    setPresidents(next);
    localStorage.setItem(PRES_KEY, JSON.stringify(next));
    spawnFloatingCash?.('Deixaste a presidência.', 50, 38, '#94a3b8');
  };

  const addRule = () => {
    if (!ruleText.trim() || !isPresident) return;
    const rule: CityRule = { id: `r-${Date.now()}`, text: ruleText.trim(), by: player.name, at: Date.now() };
    const next = { ...rules, [city.id]: [rule, ...cityRules] };
    setRules(next);
    localStorage.setItem(RULES_KEY, JSON.stringify(next));
    setRuleText('');
    sound.playChime();
    spawnFloatingCash?.('📜 Nova regra publicada na cidade!', 50, 38, '#fbbf24');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm pointer-events-auto">
      <div className="max-w-lg w-full mx-4 bg-slate-900 border border-amber-500/40 rounded-3xl p-6 shadow-2xl max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-black text-amber-300">🏛️ Presidência — {city.name}</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200">✕</button>
        </div>

        {/* Presidente atual */}
        <div className="p-4 rounded-2xl border border-amber-500/40 bg-amber-950/30 mb-4">
          <div className="text-[10px] uppercase font-mono text-amber-400/80 tracking-widest">Presidente / Boss da cidade</div>
          <div className="flex items-center justify-between mt-1">
            <div>
              <div className="font-black text-amber-200">{current.name} {current.isPlayer && <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 ml-1">TU</span>}</div>
              <div className="text-[10px] text-slate-400">Aprovação {current.approval}% • {city.specialization}</div>
            </div>
            {isPresident && (
              <button onClick={resign} className="px-3 py-1.5 rounded-lg bg-rose-900/70 border border-rose-500/40 text-rose-300 text-[10px] font-bold">Renunciar</button>
            )}
          </div>
        </div>

        {!isPresident && (
          <div className="p-4 rounded-2xl border border-slate-700 bg-slate-950/60 mb-4">
            <div className="text-xs font-bold text-slate-200 mb-1">Concorrer à Presidência</div>
            <div className="text-[11px] text-slate-400 space-y-0.5">
              <div>• Saldo mínimo exigido: <span className="text-amber-300 font-mono">{MIN_BALANCE.toLocaleString('pt-PT')} BC</span></div>
              <div>• Reputação mínima exigida: <span className="text-cyan-300 font-mono">{MIN_REPUTATION} pontos</span></div>
              <div>• Taxa de campanha: <span className="text-amber-300 font-mono">{CAMPAIGN_FEE.toLocaleString('pt-PT')} BC</span></div>
              <div>• O teu saldo: <span className={player.blueCoins >= MIN_BALANCE ? 'text-emerald-400 font-mono' : 'text-rose-400 font-mono'}>{player.blueCoins.toLocaleString('pt-PT')} BC</span></div>
              <div>• A tua reputação: <span className={player.reputation >= MIN_REPUTATION ? 'text-emerald-400 font-mono' : 'text-rose-400 font-mono'}>{player.reputation}</span></div>
            </div>
            <button onClick={run} disabled={!canRun}
              className="mt-3 w-full py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-slate-950 font-black text-sm transition disabled:bg-slate-800 disabled:text-slate-500">
              {canRun
                ? '🏛️ Candidatar-me e tomar posse'
                : player.blueCoins < MIN_BALANCE
                ? `Faltam ${(MIN_BALANCE - player.blueCoins).toLocaleString('pt-PT')} BC`
                : `Faltam ${MIN_REPUTATION - player.reputation} pontos de reputação`}
            </button>
          </div>
        )}

        {/* Regras da cidade */}
        <div className="mb-2 text-xs font-bold text-amber-300">📜 Regras da cidade ({cityRules.length})</div>
        <div className="space-y-1.5 mb-4">
          {cityRules.length === 0 && <div className="text-[10px] text-slate-500">Sem regras novas. O presidente pode criar leis!</div>}
          {cityRules.map((r) => (
            <div key={r.id} className="p-2 rounded-xl border border-slate-700 bg-slate-950/50 text-[11px] text-slate-300">
              <span className="text-amber-400">§</span> {r.text}
              <span className="text-[9px] text-slate-500 ml-1">— {r.by}</span>
            </div>
          ))}
        </div>

        {isPresident && (
          <div className="p-3 rounded-2xl border border-amber-500/40 bg-slate-950/60">
            <div className="text-[11px] font-bold text-amber-300 mb-2">Criar nova regra</div>
            <div className="flex gap-2">
              <input value={ruleText} onChange={(e) => setRuleText(e.target.value)} placeholder="Ex.: Taxa turística de 2% nas lojas"
                className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-amber-500" />
              <button onClick={addRule} className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-slate-950 text-sm font-black">Publicar</button>
            </div>
          </div>
        )}

        <div className="text-[10px] text-slate-500 mt-4">💡 Presidência = poder de criar regras e controlar a economia da cidade. Junta Blue Coins e torna-te Boss!</div>
      </div>
    </div>
  );
}
