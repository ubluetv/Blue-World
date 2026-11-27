/**
 * AdSlotsModal — Espaços de anúncio (o "Google Ads" do Blue World).
 *
 * Empresas e jogadores compram visibilidade nos caminhos da cidade.
 * Pagam um orçamento e um CPC; o ganho vem dos utilizadores que convertem.
 */
import React, { useState } from 'react';
import { useGame } from '../context/GameContext';
import {
  AD_SLOT_CATALOG,
  createCampaign,
  campaignROI,
  formatBC,
  type AdCampaign,
} from '../data/adSlots';
import { locationById } from '../game3d/worldMap';
import { X, Megaphone, TrendingUp, Pause, Play, MousePointerClick, Eye, MapPin } from 'lucide-react';

export function AdSlotsModal({ onClose }: { onClose: () => void }) {
  const { player, spendBC, spawnFloatingCash, sound, adCampaigns, addAdCampaign, toggleCampaign }: any = useGame();
  const [tab, setTab] = useState<'slots' | 'mine'>('slots');
  const [selected, setSelected] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [budget, setBudget] = useState('1000');
  const [cpc, setCpc] = useState('');
  const [error, setError] = useState('');

  const campaigns: AdCampaign[] = adCampaigns || [];
  const myCampaigns = campaigns;

  const totalSpent = myCampaigns.reduce((a, c) => a + c.spentBC, 0);
  const totalClicks = myCampaigns.reduce((a, c) => a + c.clicks, 0);
  const totalImpressions = myCampaigns.reduce((a, c) => a + c.impressions, 0);

  const slot = selected ? AD_SLOT_CATALOG.find((s) => s.id === selected) : null;

  const submit = () => {
    if (!slot) return;
    const { campaign, error: err } = createCampaign({
      slotId: slot.id,
      advertiser: player?.name || 'Anunciante',
      title,
      body,
      budgetBC: Number(budget) || 0,
      cpcBC: cpc ? Number(cpc) : undefined,
    });
    if (!campaign) {
      setError(err || 'Não foi possível criar o anúncio.');
      return;
    }
    if (!spendBC(campaign.budgetBC, `📣 Anúncio — ${slot.title}`)) {
      setError('Saldo insuficiente para o orçamento do anúncio.');
      return;
    }
    if (typeof addAdCampaign === 'function') addAdCampaign(campaign);
    spawnFloatingCash?.(`📣 Anúncio no ar: ${campaign.title}`, 50, 35, '#a855f7');
    sound?.playChime?.();
    setSelected(null);
    setTitle('');
    setBody('');
    setBudget('1000');
    setCpc('');
    setError('');
    setTab('mine');
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-slate-950/85 backdrop-blur-sm p-0 sm:p-4 pointer-events-auto">
      <div className="absolute inset-0" onClick={onClose} />
      <div className="relative w-full sm:max-w-3xl bg-slate-900 border border-cyan-500/40 rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[92vh] overflow-hidden flex flex-col">
        {/* Cabeçalho */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2">
            <Megaphone className="w-5 h-5 text-cyan-400" />
            <div>
              <h2 className="text-base sm:text-lg font-black text-cyan-300">Espaços de Anúncio</h2>
              <p className="text-[10px] text-slate-400">Anuncie os seus produtos nos caminhos da cidade</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Abas */}
        <div className="flex gap-2 px-5 pt-4 shrink-0">
          <button
            onClick={() => setTab('slots')}
            className={`flex-1 py-2 rounded-xl text-xs font-bold transition ${tab === 'slots' ? 'bg-cyan-600 text-white' : 'bg-slate-800 text-slate-300'}`}
          >
            📢 Espaços ({AD_SLOT_CATALOG.length})
          </button>
          <button
            onClick={() => setTab('mine')}
            className={`flex-1 py-2 rounded-xl text-xs font-bold transition ${tab === 'mine' ? 'bg-cyan-600 text-white' : 'bg-slate-800 text-slate-300'}`}
          >
            📊 As minhas campanhas ({myCampaigns.length})
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {tab === 'slots' && (
            <>
              {selected && slot && (
                <div className="p-4 rounded-2xl bg-cyan-950/40 border border-cyan-500/40">
                  <div className="flex items-center gap-2 mb-3">
                    <span className="text-xl">{slot.icon}</span>
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-cyan-200 truncate">{slot.title}</div>
                      <div className="text-[10px] text-slate-400">
                        {slot.company} · {locationById(slot.locationId)?.name}
                      </div>
                    </div>
                    <button onClick={() => { setSelected(null); setError(''); }} className="ml-auto text-slate-400 hover:text-white">✕</button>
                  </div>

                  <div className="space-y-2">
                    <div>
                      <label className="text-[10px] text-slate-400 mb-1 block font-bold">Título do anúncio</label>
                      <input
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="Ex.: Bistrô com menu novo"
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-400 mb-1 block font-bold">Texto do anúncio</label>
                      <textarea
                        value={body}
                        onChange={(e) => setBody(e.target.value)}
                        rows={3}
                        placeholder="Descreva a sua oferta..."
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-cyan-500 resize-none"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] text-slate-400 mb-1 block font-bold">Orçamento (BC)</label>
                        <input
                          type="number"
                          value={budget}
                          onChange={(e) => setBudget(e.target.value)}
                          className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-400 mb-1 block font-bold">
                          CPC (BC) — máx. {slot.cpcBC}
                        </label>
                        <input
                          type="number"
                          value={cpc}
                          onChange={(e) => setCpc(e.target.value)}
                          placeholder={String(slot.cpcBC)}
                          className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
                        />
                      </div>
                    </div>
                  </div>

                  {error && (
                    <div className="mt-2 p-2 rounded-lg bg-rose-950/50 border border-rose-500/40 text-[11px] text-rose-300">{error}</div>
                  )}

                  <button
                    onClick={submit}
                    className="mt-3 w-full py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs transition"
                  >
                    💰 Pagar {formatBC(Number(budget) || 0)} e anunciar
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {AD_SLOT_CATALOG.map((s) => (
                  <div key={s.id} className="p-3 rounded-2xl border border-slate-700 bg-slate-950/60 hover:border-cyan-500/40 transition">
                    <div className="flex items-start gap-2">
                      <span className="text-xl">{s.icon}</span>
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-xs text-slate-100 truncate">{s.title}</div>
                        <div className="text-[9px] text-slate-500 truncate">{s.company}</div>
                      </div>
                    </div>
                    <p className="text-[10px] text-slate-400 mt-2 leading-relaxed">{s.description}</p>
                    <div className="flex items-center gap-3 mt-2 text-[9px] text-slate-500">
                      <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{locationById(s.locationId)?.name}</span>
                      <span className="flex items-center gap-1"><Eye className="w-3 h-3" />{s.impressions.toLocaleString('pt-PT')}</span>
                    </div>
                    <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-800">
                      <div className="text-[10px]">
                        <span className="text-cyan-300 font-mono">{formatBC(s.budgetBC)}</span>
                        <span className="text-slate-500"> / CPC {s.cpcBC}</span>
                      </div>
                      <button
                        onClick={() => { setSelected(s.id); setError(''); }}
                        className="px-3 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-[10px] font-bold transition"
                      >
                        Anunciar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {tab === 'mine' && (
            <>
              {/* Resumo */}
              <div className="grid grid-cols-3 gap-2">
                <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-700 text-center">
                  <div className="text-[9px] text-slate-500 uppercase">Investido</div>
                  <div className="text-sm font-black text-cyan-300 font-mono">{formatBC(totalSpent)}</div>
                </div>
                <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-700 text-center">
                  <div className="text-[9px] text-slate-500 uppercase">Cliques</div>
                  <div className="text-sm font-black text-amber-300 font-mono flex items-center justify-center gap-1">
                    <MousePointerClick className="w-3.5 h-3.5" />{totalClicks}
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-700 text-center">
                  <div className="text-[9px] text-slate-500 uppercase">Impressões</div>
                  <div className="text-sm font-black text-slate-200 font-mono flex items-center justify-center gap-1">
                    <Eye className="w-3.5 h-3.5" />{totalImpressions}
                  </div>
                </div>
              </div>

              {myCampaigns.length === 0 && (
                <div className="text-center py-10 text-slate-500 text-xs">
                  Ainda não tem campanhas. Compre um espaço de anúncio para começar.
                </div>
              )}

              {myCampaigns.map((c) => {
                const s = AD_SLOT_CATALOG.find((x) => x.id === c.slotId);
                const roi = campaignROI(c);
                return (
                  <div key={c.id} className="p-3 rounded-2xl border border-slate-700 bg-slate-950/60">
                    <div className="flex items-start gap-2">
                      <span className="text-xl">{s?.icon || '📢'}</span>
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-xs text-slate-100 truncate">{c.title}</div>
                        <div className="text-[9px] text-slate-500 truncate">
                          {c.advertiser} · {s?.title}
                        </div>
                      </div>
                      <span
                        className={`text-[9px] font-black px-2 py-0.5 rounded-md ${
                          c.status === 'ativa'
                            ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/30'
                            : 'bg-slate-800 text-slate-400 border border-slate-700'
                        }`}
                      >
                        {c.status.toUpperCase()}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-400 mt-2 leading-relaxed">{c.body}</p>
                    <div className="grid grid-cols-4 gap-2 mt-3 text-center">
                      <div>
                        <div className="text-[8px] text-slate-500">Gasto</div>
                        <div className="text-[11px] font-mono text-cyan-300">{formatBC(c.spentBC)}</div>
                      </div>
                      <div>
                        <div className="text-[8px] text-slate-500">Cliques</div>
                        <div className="text-[11px] font-mono text-amber-300">{c.clicks}</div>
                      </div>
                      <div>
                        <div className="text-[8px] text-slate-500">Impressões</div>
                        <div className="text-[11px] font-mono text-slate-300">{c.impressions}</div>
                      </div>
                      <div>
                        <div className="text-[8px] text-slate-500">ROI</div>
                        <div className={`text-[11px] font-mono ${roi >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
                          {roi.toFixed(0)}%
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between mt-3 pt-2 border-t border-slate-800">
                      <div className="text-[9px] text-slate-500">
                        Orçamento: <span className="font-mono text-slate-300">{formatBC(c.budgetBC)}</span>
                      </div>
                      {typeof toggleCampaign === 'function' && c.status !== 'terminada' && (
                        <button
                          onClick={() => toggleCampaign(c.id)}
                          className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-bold transition"
                        >
                          {c.status === 'ativa' ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                          {c.status === 'ativa' ? 'Pausar' : 'Retomar'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
