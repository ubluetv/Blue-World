/**
 * CharacterShopModal — Loja de personagem.
 *
 * Roupa, calça, sapatos, chapéus e óculos. O que estiver equipado aparece
 * imediatamente no avatar 3D do jogador.
 */
import React, { useState, useMemo } from 'react';
import { useGame } from '../context/GameContext';
import { OUTFIT_CATALOG, loadWardrobeLocal } from '../game3d/outfitCatalog';
import { sound } from '../utils/audio';
import { X, ShoppingBag, Check, Eye, Footprints, Shirt, Crown, Glasses } from 'lucide-react';

const SLOT_LABELS: Record<string, string> = {
  top: 'Roupa',
  bottom: 'Calças',
  shoes: 'Sapatos',
  hat: 'Chapéu',
  glasses: 'Óculos',
};

const SLOT_ICON: Record<string, any> = {
  top: Shirt,
  bottom: Shirt,
  shoes: Footprints,
  hat: Crown,
  glasses: Glasses,
};

const SLOT_ORDER = ['top', 'bottom', 'shoes', 'hat', 'glasses'];

const RARITY_COLORS: Record<string, string> = {
  comum: '#94a3b8',
  raro: '#38bdf8',
  'épico': '#c084fc',
  lendário: '#fbbf24',
};

export function CharacterShopModal({ onClose }: { onClose: () => void }) {
  const { player, buyOutfitItem, equipOutfitItem }: any = useGame();
  const [slot, setSlot] = useState<string>('top');
  const [msg, setMsg] = useState('');

  const wardrobe: string[] = useMemo(
    () => [...new Set([...(player?.wardrobe || []), ...loadWardrobeLocal()])],
    [player?.wardrobe]
  );

  const equipped = player?.equipped || {};
  const items = OUTFIT_CATALOG.filter((i) => i.slot === slot);

  const handleBuy = (itemId: string) => {
    const res = buyOutfitItem?.(itemId);
    setMsg(res ? '✅ Comprado! Fica no teu armário.' : '❌ Não foi possível comprar (saldo insuficiente).');
    sound?.playClick?.();
    setTimeout(() => setMsg(''), 2200);
  };

  const handleEquip = (itemId: string) => {
    const res = equipOutfitItem?.(itemId);
    setMsg(res ? '✨ Equipado. Vê no avatar!' : '❌ Não foi possível equipar.');
    sound?.playChime?.();
    setTimeout(() => setMsg(''), 1800);
  };

  const isEquipped = (id: string) => equipped[slot] === id;
  const owns = (id: string) => wardrobe.includes(id);

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-slate-950/85 backdrop-blur-sm p-0 sm:p-4 pointer-events-auto">
      <div className="absolute inset-0" onClick={onClose} />
      <div className="relative w-full sm:max-w-2xl bg-slate-900 border border-fuchsia-500/40 rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[92vh] overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-fuchsia-400" />
            <div>
              <h2 className="text-base sm:text-lg font-black text-fuchsia-300">Loja de Personagem</h2>
              <p className="text-[10px] text-slate-400">
                Saldo: <span className="font-mono text-cyan-300">{player?.blueCoins?.toLocaleString('pt-PT')} BC</span>
              </p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Slots */}
        <div className="flex gap-1.5 px-5 pt-4 overflow-x-auto no-scrollbar shrink-0">
          {SLOT_ORDER.map((s) => {
            const Icon = SLOT_ICON[s];
            const count = OUTFIT_CATALOG.filter((i) => i.slot === s).length;
            return (
              <button
                key={s}
                onClick={() => setSlot(s)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] font-bold whitespace-nowrap transition ${
                  slot === s ? 'bg-fuchsia-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {SLOT_LABELS[s]}
                <span className="text-[9px] opacity-70">{count}</span>
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {msg && (
            <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-700 text-[11px] text-slate-200 text-center">
              {msg}
            </div>
          )}

          {items.map((item) => {
            const owned = owns(item.id);
            const equippedNow = isEquipped(item.id);
            const rarityColor = RARITY_COLORS[item.rarity] || '#94a3b8';
            return (
              <div
                key={item.id}
                className={`p-3 rounded-2xl border bg-slate-950/60 transition ${
                  equippedNow ? 'border-emerald-500/50' : 'border-slate-700'
                }`}
              >
                <div className="flex items-center gap-3">
                  {/* Pré-visualização */}
                  <div
                    className="w-11 h-11 rounded-xl shrink-0 flex items-center justify-center border border-slate-700"
                    style={{ background: `${item.color}22`, boxShadow: `inset 0 0 18px ${item.color}33` }}
                  >
                    <span className="w-6 h-6 rounded-full" style={{ background: item.color, boxShadow: item.emissive ? `0 0 10px ${item.emissive}` : undefined }} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-xs text-slate-100 truncate">{item.name}</div>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-[9px] font-black uppercase" style={{ color: rarityColor }}>
                        {item.rarity}
                      </span>
                      <span className="text-[10px] text-cyan-300 font-mono">
                        {item.priceBC.toLocaleString('pt-PT')} BC
                      </span>
                    </div>
                  </div>

                  {owned ? (
                    <button
                      onClick={() => handleEquip(item.id)}
                      className={`px-3 py-1.5 rounded-xl text-[10px] font-bold transition flex items-center gap-1 ${
                        equippedNow
                          ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                      }`}
                    >
                      {equippedNow ? <><Check className="w-3 h-3" />Equipado</> : 'Equipar'}
                    </button>
                  ) : (
                    <button
                      onClick={() => handleBuy(item.id)}
                      className="px-3 py-1.5 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-500 text-white text-[10px] font-bold transition"
                    >
                      Comprar
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {/* Armário */}
          <div className="mt-4 p-3 rounded-2xl border border-slate-700 bg-slate-950/50">
            <div className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-2">
              O teu armário ({wardrobe.length} peças)
            </div>
            {wardrobe.length === 0 ? (
              <div className="text-[11px] text-slate-500">
                Vazio. Compra a primeira peça para personalizares o teu avatar.
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {wardrobe.map((id) => {
                  const it = OUTFIT_CATALOG.find((x) => x.id === id);
                  if (!it) return null;
                  const eq = equipped[it.slot] === id;
                  return (
                    <button
                      key={id}
                      onClick={() => handleEquip(id)}
                      title={it.name}
                      className={`w-7 h-7 rounded-lg border transition ${
                        eq ? 'border-emerald-400 bg-emerald-950/60' : 'border-slate-700 hover:border-slate-500'
                      }`}
                      style={{ background: `${it.color}33` }}
                    >
                      <span className="block w-3 h-3 mx-auto rounded-full" style={{ background: it.color }} />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
