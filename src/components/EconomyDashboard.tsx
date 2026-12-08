/**
 * EconomyDashboard — observatório económico do Blue World.
 *
 * Gráficos reais alimentados por /api/economy/overview e /api/economy/history:
 * oferta de Blue Coins, carteiras, Gini, terrenos, PIB, tesouro, receita de
 * anúncios e mercado BC/MT. Nada é calculado com números fictícios no browser.
 */
import React, { useCallback, useEffect, useId, useMemo, useState } from 'react';
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Banknote,
  BarChart3,
  Coins,
  Globe2,
  Landmark,
  Megaphone,
  RefreshCw,
  TrendingUp,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  economyApi,
  formatBC,
  formatCompact,
  formatUSD,
  type EconomyOverview,
  type EconomySnapshot,
} from '../utils/economyApi';
import { AdBanner } from './AdBanner';

type Tab = 'overview' | 'market' | 'ads';

const RANGES = [
  { days: 1, label: '24h' },
  { days: 7, label: '7 dias' },
  { days: 30, label: '30 dias' },
];

function AreaChart({
  values,
  color = '#22d3ee',
  height = 72,
  label,
  format = formatCompact,
}: {
  values: number[];
  color?: string;
  height?: number;
  label: string;
  format?: (n: number) => string;
}) {
  const id = useId().replace(/:/g, '');
  const clean = values.length ? values : [0];
  const max = Math.max(...clean);
  const min = Math.min(...clean);
  const range = max - min || 1;
  const pts = clean.map((v, i) => {
    const x = clean.length === 1 ? 50 : (i / (clean.length - 1)) * 100;
    const y = 94 - ((v - min) / range) * 84;
    return [x, y] as const;
  });
  const line = pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(2)},${y.toFixed(2)}`).join(' ');
  const area = `${line} L100,100 L0,100 Z`;
  const last = clean[clean.length - 1];

  return (
    <div>
      <div className="flex items-baseline justify-between mb-1">
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</span>
        <span className="text-sm font-mono font-bold" style={{ color }}>
          {format(last)}
        </span>
      </div>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full overflow-visible" style={{ height }}>
        <defs>
          <linearGradient id={`grad-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.42" />
            <stop offset="100%" stopColor={color} stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {[25, 50, 75].map((y) => (
          <line key={y} x1="0" y1={y} x2="100" y2={y} stroke="rgba(148,163,184,0.12)" strokeWidth="0.4" />
        ))}
        <path d={area} fill={`url(#grad-${id})`} />
        <path d={line} fill="none" stroke={color} strokeWidth="1.6" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        {pts.length > 0 && (
          <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r="1.7" fill={color} vectorEffect="non-scaling-stroke" />
        )}
      </svg>
      <div className="flex justify-between text-[9px] text-slate-600 font-mono mt-0.5">
        <span>{format(min)}</span>
        <span>{format(max)}</span>
      </div>
    </div>
  );
}

function Kpi({
  icon,
  label,
  value,
  sub,
  accent = 'text-cyan-300',
  trend,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub?: string;
  accent?: string;
  trend?: number;
}) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-3 sm:p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{label}</span>
        <span className={accent}>{icon}</span>
      </div>
      <div className={`mt-1.5 text-lg sm:text-xl font-black font-mono ${accent}`}>{value}</div>
      <div className="mt-1 flex items-center gap-1.5 text-[10px] text-slate-500">
        {typeof trend === 'number' && Number.isFinite(trend) && (
          <span
            className={`inline-flex items-center gap-0.5 font-bold ${
              trend > 0 ? 'text-emerald-400' : trend < 0 ? 'text-rose-400' : 'text-slate-500'
            }`}
          >
            {trend > 0 ? <ArrowUpRight className="w-3 h-3" /> : trend < 0 ? <ArrowDownRight className="w-3 h-3" /> : null}
            {Math.abs(trend).toFixed(2)}%
          </span>
        )}
        {sub && <span className="truncate">{sub}</span>}
      </div>
    </div>
  );
}

function BarRow({ label, value, max, color, right }: { label: string; value: number; max: number; color: string; right: string }) {
  const pct = max > 0 ? Math.max(2, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div>
      <div className="flex items-center justify-between gap-2 text-[11px] mb-1">
        <span className="text-slate-300 truncate">{label}</span>
        <span className="font-mono text-slate-400 shrink-0">{right}</span>
      </div>
      <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}

function rangeLabel(points: EconomySnapshot[]): string {
  if (!points.length) return '—';
  const fmt = (ts: number) => new Date(ts).toLocaleDateString('pt-PT', { day: '2-digit', month: 'short' });
  if (points.length === 1) return `${fmt(points[0].ts)} · primeiro snapshot`;
  return `${fmt(points[0].ts)} — ${fmt(points[points.length - 1].ts)}`;
}

export function EconomyDashboard({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<Tab>('overview');
  const [days, setDays] = useState(7);
  const [data, setData] = useState<EconomyOverview | null>(null);
  const [history, setHistory] = useState<EconomySnapshot[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadOverview = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);
    try {
      const overview = await economyApi.overview();
      setData(overview);
      setError('');
    } catch (err: any) {
      setError(err?.message || 'Não foi possível carregar a economia.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const loadHistory = useCallback(async (span: number) => {
    try {
      const res = await economyApi.history(span);
      setHistory(res.history || []);
    } catch {}
  }, []);

  useEffect(() => {
    void loadOverview();
    const id = window.setInterval(() => void loadOverview(true), 30_000);
    return () => window.clearInterval(id);
  }, [loadOverview]);

  useEffect(() => {
    void loadHistory(days);
  }, [days, loadHistory]);

  const current = data?.current;
  const market = data?.market;
  const ads = data?.ads;
  const series = history.length >= 2 ? history : data?.history || [];
  const topWallets = data?.topWallets || [];

  const supplyTrend = useMemo(() => {
    if (series.length < 2) return 0;
    const first = series[0].supplyBC || 0;
    const last = series[series.length - 1].supplyBC || 0;
    return first > 0 ? ((last - first) / first) * 100 : 0;
  }, [series]);

  const maxWallet = topWallets[0]?.blueCoins || 1;
  const maxPlacement = Math.max(1, ...(ads?.byPlacement || []).map((p) => p.revenueUSD));

  return (
    <div className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center bg-slate-950/85 backdrop-blur-sm p-0 sm:p-4">
      <div className="absolute inset-0" onClick={onClose} />
      <div className="relative w-full sm:max-w-4xl bg-slate-900 border border-cyan-500/40 rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[94vh] overflow-y-auto">
        {/* Cabeçalho */}
        <div className="sticky top-0 z-10 bg-slate-900/95 backdrop-blur border-b border-slate-800 px-4 sm:px-6 py-3.5">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-base sm:text-xl font-black text-cyan-300 flex items-center gap-2">
                <BarChart3 className="w-5 h-5" /> Economia Blue World
              </h2>
              <p className="text-[10px] text-slate-500 mt-0.5 truncate">
                {current ? `${rangeLabel(series)} · ${current.wallets.toLocaleString('pt-PT')} carteiras · atualiza a cada 30s` : 'A carregar dados reais do servidor…'}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() => void loadOverview(true)}
                className={`w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center ${refreshing ? 'animate-spin' : ''}`}
                title="Atualizar"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
              <button onClick={onClose} className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center">
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="mt-3 flex items-center gap-1.5 overflow-x-auto">
            {(
              [
                ['overview', 'Visão geral'],
                ['market', 'Mercado'],
                ['ads', 'Publicidade'],
              ] as Array<[Tab, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap transition ${
                  tab === id ? 'bg-cyan-600 text-white' : 'bg-slate-800/70 text-slate-400 hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
            <div className="ml-auto flex gap-1">
              {RANGES.map((r) => (
                <button
                  key={r.days}
                  onClick={() => setDays(r.days)}
                  className={`px-2 py-1 rounded-lg text-[10px] font-bold transition ${
                    days === r.days ? 'bg-slate-700 text-cyan-300' : 'text-slate-500 hover:text-slate-300'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="p-4 sm:p-6 space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-3 py-2 text-xs text-rose-300">
              {error}
            </div>
          )}

          {loading && !data ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="h-24 rounded-2xl bg-slate-800/50 animate-pulse" />
              ))}
            </div>
          ) : !current ? (
            <div className="py-16 text-center text-sm text-slate-400">
              Sem dados económicos ainda. Explora a cidade e volta mais tarde.
            </div>
          ) : tab === 'overview' ? (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
                <Kpi
                  icon={<Coins className="w-4 h-4" />}
                  label="Blue Coins em circulação"
                  value={formatBC(current.supplyBC)}
                  sub={`${current.avgWallet.toLocaleString('pt-PT')} BC / carteira`}
                  trend={supplyTrend}
                />
                <Kpi
                  icon={<Wallet className="w-4 h-4" />}
                  label="Carteiras ativas"
                  value={current.wallets.toLocaleString('pt-PT')}
                  sub={`${current.activePlayers} jogadores agora`}
                  accent="text-emerald-300"
                />
                <Kpi
                  icon={<Users className="w-4 h-4" />}
                  label="Concentração (Gini)"
                  value={`${(current.gini * 100).toFixed(1)}%`}
                  sub={current.gini < 0.4 ? 'distribuição saudável' : current.gini < 0.6 ? 'moderada' : 'muito concentrada'}
                  accent={current.gini < 0.4 ? 'text-emerald-300' : current.gini < 0.6 ? 'text-amber-300' : 'text-rose-300'}
                />
                <Kpi
                  icon={<Landmark className="w-4 h-4" />}
                  label="PIB das cidades"
                  value={formatCompact(current.gdp)}
                  sub={`tesouro ${formatCompact(current.treasury)}`}
                  accent="text-violet-300"
                />
                <Kpi
                  icon={<Globe2 className="w-4 h-4" />}
                  label="Terrenos vendidos"
                  value={`${current.plotsOwned}/${current.plotsTotal}`}
                  sub={`${current.landTx} transações · ${formatCompact(current.landVolumeBC)} BC`}
                  accent="text-amber-300"
                />
                <Kpi
                  icon={<Megaphone className="w-4 h-4" />}
                  label="Receita de anúncios"
                  value={formatUSD(current.adRevenueUSD)}
                  sub={`${current.adImpressions.toLocaleString('pt-PT')} impressões`}
                  accent="text-pink-300"
                />
                <Kpi
                  icon={<Activity className="w-4 h-4" />}
                  label="População"
                  value={formatCompact(current.population)}
                  sub="crescimento das cidades"
                  accent="text-sky-300"
                />
                <Kpi
                  icon={<Banknote className="w-4 h-4" />}
                  label="Mercado BC/MT"
                  value={`${market?.netBCPerMT?.toFixed(2) || '9.50'} BC`}
                  sub={`1 MT · taxa ${market?.feePct?.toFixed(0) || 5}%`}
                  accent="text-cyan-300"
                />
              </div>

              {series.length < 2 && (
                <p className="text-[10px] text-slate-500">
                  O histórico real começa agora — o servidor grava um snapshot a cada 5 minutos. Os gráficos
                  crescem com a atividade verdadeira do mundo.
                </p>
              )}

              <div className="grid sm:grid-cols-2 gap-3">
                <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-3 sm:p-4">
                  <AreaChart values={series.map((p) => p.supplyBC)} label="Oferta de Blue Coins" color="#22d3ee" />
                </div>
                <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-3 sm:p-4">
                  <AreaChart values={series.map((p) => p.landVolumeBC)} label="Volume de terrenos (BC)" color="#f59e0b" />
                </div>
                <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-3 sm:p-4">
                  <AreaChart values={series.map((p) => p.gdp)} label="PIB das cidades" color="#a78bfa" />
                </div>
                <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-3 sm:p-4">
                  <AreaChart
                    values={series.map((p) => p.adRevenueUSD)}
                    label="Receita de publicidade (USD)"
                    color="#f472b6"
                    format={formatUSD}
                  />
                </div>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-3 sm:p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-300">Maiores carteiras</h3>
                  <span className="text-[10px] text-slate-500">património em BC</span>
                </div>
                {topWallets.length ? (
                  <div className="space-y-2.5">
                    {topWallets.map((w, i) => (
                      <BarRow
                        key={`${w.citizenId}-${i}`}
                        label={`${i + 1}. ${w.citizenId}`}
                        value={w.blueCoins}
                        max={maxWallet}
                        color={i === 0 ? '#fbbf24' : i === 1 ? '#cbd5e1' : i === 2 ? '#f97316' : '#22d3ee'}
                        right={formatBC(w.blueCoins)}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">Ainda não há carteiras registadas.</p>
                )}
              </div>

              <AdBanner placement="economy-banner" variant="banner" />
            </>
          ) : tab === 'market' ? (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
                <Kpi icon={<TrendingUp className="w-4 h-4" />} label="Taxa oficial" value={`${market?.bcPerMT?.toFixed(2)} BC/MT`} sub="1 MT compra 10 BC" />
                <Kpi
                  icon={<Coins className="w-4 h-4" />}
                  label="Market cap"
                  value={`${formatCompact(market?.marketCapMT || 0)} MT`}
                  sub="valor de toda a oferta"
                  accent="text-emerald-300"
                />
                <Kpi
                  icon={<Activity className="w-4 h-4" />}
                  label="Inflação 24h"
                  value={`${(market?.inflation24h || 0).toFixed(2)}%`}
                  sub="variação da oferta"
                  accent={(market?.inflation24h || 0) > 10 ? 'text-rose-300' : 'text-cyan-300'}
                  trend={market?.inflation24h}
                />
                <Kpi
                  icon={<Landmark className="w-4 h-4" />}
                  label="Liquidez de terrenos"
                  value={`${(market?.landLiquidity || 0).toFixed(1)}%`}
                  sub="lotes com dono"
                  accent="text-amber-300"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-300 mb-3">Saúde da moeda</h3>
                  <div className="space-y-3">
                    <BarRow
                      label="Concentração (Gini)"
                      value={current.gini}
                      max={1}
                      color={current.gini < 0.4 ? '#34d399' : current.gini < 0.6 ? '#fbbf24' : '#fb7185'}
                      right={`${(current.gini * 100).toFixed(1)}%`}
                    />
                    <BarRow
                      label="Liquidez de terrenos"
                      value={market?.landLiquidity || 0}
                      max={100}
                      color="#f59e0b"
                      right={`${(market?.landLiquidity || 0).toFixed(1)}%`}
                    />
                    <BarRow
                      label="Velocidade da moeda"
                      value={market?.velocity || 0}
                      max={Math.max(1, market?.velocity || 1)}
                      color="#22d3ee"
                      right={`${(market?.velocity || 0).toFixed(2)}x`}
                    />
                    <BarRow
                      label="Receita publicitária / oferta"
                      value={market?.adRevenueUSD || 0}
                      max={Math.max(1, current.supplyBC)}
                      color="#f472b6"
                      right={formatUSD(market?.adRevenueUSD || 0)}
                    />
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-300 mb-3">Como a Blue Coin cresce</h3>
                  <ul className="space-y-2 text-[11px] text-slate-400 leading-relaxed">
                    <li>• <strong className="text-slate-200">Depósitos reais</strong> entram via PayPal, banco ou Blue World Pay e são creditados só após confirmação.</li>
                    <li>• <strong className="text-slate-200">Terrenos</strong> retiram BC de circulação e criam PIB nas cidades.</li>
                    <li>• <strong className="text-slate-200">Publicidade</strong> gera receita externa (AdSense/house ads) sem emitir moeda.</li>
                    <li>• <strong className="text-slate-200">Gini</strong> mostra se a riqueza está a chegar a novos cidadãos ou só aos maiores.</li>
                    <li>• <strong className="text-slate-200">Tesouro</strong> cresce com a atividade e financia missões e eventos.</li>
                  </ul>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-300 mb-3">Evolução do mercado</h3>
                <div className="grid sm:grid-cols-2 gap-4">
                  <AreaChart values={series.map((p) => p.avgWallet)} label="Saldo médio por carteira" color="#34d399" />
                  <AreaChart values={series.map((p) => p.treasury)} label="Tesouro das cidades" color="#fbbf24" />
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
                <Kpi icon={<Megaphone className="w-4 h-4" />} label="Receita total" value={formatUSD(ads?.revenueUSD || 0)} sub="anúncios externos + house" accent="text-pink-300" />
                <Kpi icon={<Activity className="w-4 h-4" />} label="Impressões" value={formatCompact(ads?.impressions || 0)} sub={`hoje ${formatCompact(ads?.today.impressions || 0)}`} />
                <Kpi icon={<TrendingUp className="w-4 h-4" />} label="Cliques" value={formatCompact(ads?.clicks || 0)} sub={`CTR ${(ads?.ctr || 0).toFixed(2)}%`} accent="text-emerald-300" />
                <Kpi icon={<Banknote className="w-4 h-4" />} label="eCPM" value={formatUSD(ads?.ecpmUSD || 0)} sub="por 1.000 impressões" accent="text-amber-300" />
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-300 mb-3">Receita por espaço</h3>
                {ads?.byPlacement?.length ? (
                  <div className="space-y-3">
                    {ads.byPlacement.map((p) => (
                      <BarRow
                        key={p.placement}
                        label={p.placement}
                        value={p.revenueUSD}
                        max={maxPlacement}
                        color="#f472b6"
                        right={`${formatUSD(p.revenueUSD)} · ${formatCompact(p.impressions)} imp.`}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">
                    Ainda sem impressões registadas. Os espaços de anúncio do HUD, menu e mercado começam a contar assim que são vistos.
                  </p>
                )}
              </div>

              <div className="rounded-2xl border border-cyan-500/30 bg-cyan-950/20 p-4">
                <h3 className="text-xs font-black uppercase tracking-wider text-cyan-300 mb-2">Como monetizar</h3>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Configura <code className="text-cyan-300">ADSENSE_CLIENT</code> e os slots no servidor para ativar anúncios
                  externos. Sem AdSense, o Blue World usa house ads internos. A receita é registada no servidor com
                  <code className="text-cyan-300"> AD_ECPM_USD</code> / <code className="text-cyan-300">AD_CPC_USD</code> e aparece
                  neste painel — nunca é enviada pelo browser.
                </p>
              </div>

              <AdBanner placement="economy-banner" variant="banner" />
            </>
          )}

          <p className="text-[9px] text-slate-600 text-center leading-relaxed">
            Fonte: SQLite do Blue World · snapshots a cada 5 min · mercado oficial 10 BC/MT com taxa de 5% ·
            atualizado {data ? new Date(data.updatedAt).toLocaleTimeString('pt-PT') : '—'}
          </p>
        </div>
      </div>
    </div>
  );
}
