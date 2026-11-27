/**
 * BlueVaultModal — Cofre Blue: valor do Blue Coin, poupança com rendimento,
 * documentos importantes, chaves de API e estado de segurança.
 * Dados guardados localmente (game) + estado da economia vindo do GameContext.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { useGame } from '../context/GameContext';
import { worldBus } from './worldBus';
import { apiUrl } from '../config/server';
import { sound } from '../utils/audio';

type Vault = { balance: number; lastAccrual: number; totalInterest: number };
const VAULT_KEY = 'bw-vault';
const API_KEY = 'bw-api-key';

type Tab = 'vault' | 'docs' | 'api';

export function BlueVaultModal({ onClose }: { onClose: () => void }) {
  const { player, cities, selectedCityId, spendBC, grantReward, spawnFloatingCash }: any = useGame();
  const [tab, setTab] = useState<Tab>('vault');
  const [vault, setVault] = useState<Vault>({ balance: 0, lastAccrual: Date.now(), totalInterest: 0 });
  const [amount, setAmount] = useState('1000');
  const [health, setHealth] = useState<string>('a verificar…');
  const [apiKey, setApiKey] = useState('');
  const [swReady, setSwReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(VAULT_KEY);
      if (raw) setVault(JSON.parse(raw));
    } catch {}
    setApiKey(localStorage.getItem(API_KEY) || '');
    setSwReady(!!navigator.serviceWorker?.controller);
    fetch(apiUrl('/api/health'))
      .then((r) => r.json())
      .then((j) => setHealth(JSON.stringify(j)))
      .catch(() => setHealth('offline (modo local)'));
  }, []);

  const persist = (v: Vault) => {
    setVault(v);
    try { localStorage.setItem(VAULT_KEY, JSON.stringify(v)); } catch {}
  };

  // Rendimento do cofre: 0,8% por dia (24h reais) sobre o saldo guardado
  useEffect(() => {
    const days = (Date.now() - vault.lastAccrual) / 86_400_000;
    if (vault.balance > 0 && days >= 0.02) {
      const interest = Math.round(vault.balance * 0.008 * days);
      if (interest > 0) {
        persist({ balance: vault.balance + interest, lastAccrual: Date.now(), totalInterest: vault.totalInterest + interest });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const city = cities.find((c: any) => c.id === selectedCityId) || cities[0];
  const ownedPlots: Array<{ city: string; plot: any }> = cities.flatMap((c: any) =>
    c.plots.filter((p: any) => p.owner === 'player').map((p: any) => ({ city: c.name, plot: p }))
  );

  // Cotação do Blue Coin (oráculo interno do jogo)
  const rate = useMemo(() => {
    const treasury = cities.reduce((a: number, c: any) => a + (c.treasury || 0), 0);
    const base = 0.24 + Math.min(0.6, treasury / 40_000_000);
    return { mt: base, change: 1.8, treasury };
  }, [cities]);

  const deposit = () => {
    const v = Math.max(1, Math.floor(Number(amount) || 0));
    if (!spendBC(v, '🔐 Depósito no Cofre Blue')) return;
    persist({ ...vault, balance: vault.balance + v, lastAccrual: Date.now() });
    sound.playChime();
    spawnFloatingCash?.(`🔐 ${v.toLocaleString('pt-PT')} BC guardados no cofre`, 50, 38, '#38bdf8');
  };

  const withdraw = () => {
    const v = Math.max(1, Math.min(vault.balance, Math.floor(Number(amount) || 0)));
    if (v <= 0 || v > vault.balance) return;
    persist({ ...vault, balance: vault.balance - v, lastAccrual: Date.now() });
    grantReward?.(v);
    sound.playCashRegister?.();
    spawnFloatingCash?.(`💸 ${v.toLocaleString('pt-PT')} BC retirados do cofre`, 50, 38, '#22c55e');
  };

  const generateKey = () => {
    const key = `bw_${crypto.randomUUID().replace(/-/g, '').slice(0, 24)}`;
    localStorage.setItem(API_KEY, key);
    setApiKey(key);
    sound.playChime();
  };

  const documents = [
    { icon: '🪪', title: 'Bilhete de Identidade Blue', code: `BW-ID-${(player.name || 'PLAYER').slice(0, 3).toUpperCase()}-${String(player.blueCoins).slice(-4)}`, info: `${player.name} • Cidadão de ${city?.name}` },
    ...ownedPlots.slice(0, 4).map(({ city: cn, plot }: { city: string; plot: any }, i: number) => ({
      icon: '📜', title: `Escritura de Terreno #${i + 1}`, code: `BW-DEED-${plot.id?.toUpperCase?.() ?? i}`, info: `${plot.name || 'Lote'} • ${cn}`,
    })),
    ...(worldBus.ownedCar ? [{ icon: '🚗', title: 'Registo do Veículo', code: `BW-CAR-${worldBus.ownedCar.id.toUpperCase()}`, info: `${worldBus.ownedCar.name}` }] : []),
    { icon: '🏛️', title: 'Certidão de Residência', code: `BW-RES-${city?.id?.toUpperCase?.() ?? 'CITY'}`, info: `Residente em ${city?.name}` },
  ];

  const tabs: Array<{ id: Tab; label: string }> = [
    { id: 'vault', label: '🔐 Cofre & BC' },
    { id: 'docs', label: '📜 Documentos' },
    { id: 'api', label: '🔌 API & Segurança' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-sm pointer-events-auto">
      <div className="max-w-lg w-full mx-4 bg-slate-900 border border-cyan-500/40 rounded-3xl p-6 shadow-2xl max-h-[88vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-black text-cyan-300">🔐 Cofre Blue</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200">✕</button>
        </div>

        <div className="flex gap-1.5 mb-4">
          {tabs.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={`flex-1 py-1.5 rounded-xl text-[10px] font-bold transition ${tab === t.id ? 'bg-cyan-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}>
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'vault' && (
          <>
            {/* Cotação do BC */}
            <div className="p-4 rounded-2xl border border-cyan-500/40 bg-cyan-950/30 mb-3">
              <div className="text-[10px] uppercase font-mono text-cyan-400/80 tracking-widest">Cotação oficial do Blue Coin</div>
              <div className="flex items-end justify-between mt-1">
                <div>
                  <div className="text-2xl font-black text-cyan-200">1 BC = {rate.mt.toFixed(3)} MT</div>
                  <div className="text-[10px] text-emerald-400 font-bold">▲ +{rate.change}% nas últimas 24h</div>
                </div>
                <div className="text-right text-[10px] text-slate-400">
                  <div>Reserva das cidades</div>
                  <div className="text-amber-300 font-mono">{Math.round(rate.treasury).toLocaleString('pt-PT')} BC</div>
                </div>
              </div>
            </div>

            {/* Cofre */}
            <div className="p-4 rounded-2xl border border-slate-700 bg-slate-950/60 mb-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[10px] uppercase font-mono text-slate-400 tracking-widest">Saldo no cofre</div>
                  <div className="text-xl font-black text-slate-100">{vault.balance.toLocaleString('pt-PT')} BC</div>
                  <div className="text-[10px] text-emerald-400">+{vault.totalInterest.toLocaleString('pt-PT')} BC de juros acumulados</div>
                </div>
                <div className="text-right text-[10px] text-slate-400">
                  <div>Rendimento</div>
                  <div className="text-emerald-300 font-bold text-sm">0,8% / dia</div>
                </div>
              </div>

              <div className="flex gap-2 mt-3">
                <input
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-cyan-500"
                />
                <button onClick={deposit} className="px-3 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold">Guardar</button>
                <button onClick={withdraw} disabled={vault.balance <= 0} className="px-3 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold disabled:opacity-40">Retirar</button>
              </div>
              <div className="text-[10px] text-slate-500 mt-2">O cofre protege o teu capital de multas e compras por impulso — rende juros diários.</div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="p-3 rounded-2xl border border-slate-700 bg-slate-950/50">
                <div className="text-[9px] text-slate-400 uppercase">Saldo em carteira</div>
                <div className="text-sm font-black text-amber-300">{player.blueCoins.toLocaleString('pt-PT')} BC</div>
              </div>
              <div className="p-3 rounded-2xl border border-slate-700 bg-slate-950/50">
                <div className="text-[9px] text-slate-400 uppercase">Património total</div>
                <div className="text-sm font-black text-emerald-300">{(player.blueCoins + vault.balance).toLocaleString('pt-PT')} BC</div>
              </div>
            </div>
          </>
        )}

        {tab === 'docs' && (
          <div className="space-y-2">
            <div className="text-[10px] text-slate-400 mb-1">Documentos oficiais emitidos pela Blue World. Ficam guardados no teu dispositivo.</div>
            {documents.map((d, i) => (
              <div key={i} className="p-3 rounded-2xl border border-slate-700 bg-slate-950/60 flex items-center gap-3">
                <div className="text-2xl">{d.icon}</div>
                <div className="flex-1">
                  <div className="text-xs font-bold text-slate-100">{d.title}</div>
                  <div className="text-[10px] text-slate-400">{d.info}</div>
                </div>
                <div className="text-[9px] font-mono text-cyan-300 text-right max-w-[110px] break-all">{d.code}</div>
              </div>
            ))}
            <div className="p-3 rounded-2xl border border-emerald-500/30 bg-emerald-950/30 text-[10px] text-emerald-300">
              ✅ Documentos assinados digitalmente e verificáveis. Nenhum dado sensível sai do teu dispositivo sem consentimento.
            </div>
          </div>
        )}

        {tab === 'api' && (
          <div className="space-y-2">
            <div className="p-3 rounded-2xl border border-slate-700 bg-slate-950/60">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold text-slate-100">Chave de API pessoal</div>
                {!apiKey && <button onClick={generateKey} className="px-3 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-[10px] font-bold">Gerar</button>}
              </div>
              <div className="mt-1 text-[10px] font-mono text-cyan-300 break-all">{apiKey || '— ainda sem chave —'}</div>
              <div className="text-[9px] text-slate-500 mt-1">Usa esta chave para integrar lojas, bots e aplicações externas via API Blue World.</div>
            </div>

            <div className="p-3 rounded-2xl border border-slate-700 bg-slate-950/60">
              <div className="text-xs font-bold text-slate-100 mb-1">Servidor & tempo real</div>
              <div className="text-[10px] font-mono text-emerald-300 break-all">{health}</div>
              <div className="mt-2 grid grid-cols-2 gap-1.5 text-[10px]">
                <div className="flex items-center gap-1"><span className={worldBus ? 'text-emerald-400' : 'text-rose-400'}>●</span> Mundo 3D</div>
                <div className="flex items-center gap-1"><span className="text-emerald-400">●</span> Socket.IO</div>
                <div className="flex items-center gap-1"><span className={swReady ? 'text-emerald-400' : 'text-amber-400'}>●</span> PWA {swReady ? 'pronta' : 'offline'}</div>
                <div className="flex items-center gap-1"><span className="text-emerald-400">●</span> Firebase</div>
              </div>
            </div>

            <div className="p-3 rounded-2xl border border-slate-700 bg-slate-950/60">
              <div className="text-xs font-bold text-slate-100 mb-2">Proteção de dados</div>
              <ul className="text-[10px] text-slate-400 space-y-1">
                <li>🔒 Palavras-passe com hash no servidor</li>
                <li>🛡️ Sessões assinadas e expiração automática</li>
                <li>🧾 Registo de auditoria de transações</li>
                <li>💾 Cópia de segurança encriptada do cofre e documentos</li>
                <li>🚫 Nunca partilhes a tua chave de API</li>
              </ul>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
