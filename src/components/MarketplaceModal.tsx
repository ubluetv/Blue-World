import React, { useState } from 'react';
import { useGame } from '../context/GameContext';
import { OUTFIT_CATALOG } from '../game3d/outfitCatalog';
import { VirtualProduct } from '../types/game';
import { X, ShoppingCart, Plus, Package, DollarSign } from 'lucide-react';
import { notifyMissionAction } from '../game3d/MissionRunner';

export const MarketplaceModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { virtualProducts, listProduct, buyProduct, removeProduct, player, buyOutfitItem, equipOutfitItem, sellOutfitItem } = useGame();
  const [tab, setTab] = useState<'browse' | 'sell' | 'outfits'>('browse');
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [category, setCategory] = useState<VirtualProduct['category']>('digital');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('');
  const [resellPayload, setResellPayload] = useState<{ itemId: string; price: string } | null>(null);

  const handleList = () => {
    if (listProduct(name, desc, category, parseFloat(price) || 0, parseInt(stock) || 0)) {
      setName(''); setDesc(''); setPrice(''); setStock('');
      setTab('browse');
      notifyMissionAction('list_product');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm">
      <div className="max-w-2xl w-full mx-4 bg-slate-900 border border-purple-500/40 rounded-3xl p-6 shadow-2xl max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-black text-purple-300">ðŸ›’ Marketplace de Produtos Virtuais</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200 text-lg">âœ•</button>
        </div>

        <div className="flex gap-2 mb-4">
          <button onClick={() => setTab('browse')} className={`flex-1 py-2 rounded-xl text-xs font-bold transition ${tab === 'browse' ? 'bg-purple-600 text-white' : 'bg-slate-800 text-slate-300'}`}>Comprar</button>
          <button onClick={() => setTab('outfits')} className={`flex-1 py-2 rounded-xl text-xs font-bold transition ${tab === 'outfits' ? 'bg-fuchsia-600 text-white' : 'bg-slate-800 text-slate-300'}`}>ðŸ‘• Loja de Roupas</button>
          <button onClick={() => setTab('sell')} className={`flex-1 py-2 rounded-xl text-xs font-bold transition ${tab === 'sell' ? 'bg-purple-600 text-white' : 'bg-slate-800 text-slate-300'}`}>Vender</button>
        </div>

        {tab === 'browse' && (
          <div className="space-y-3">
            {virtualProducts.filter((p) => p.active && p.sellerId !== player.id).length === 0 && (
              <div className="text-slate-400 text-sm text-center py-8">Nenhum produto disponÃ­vel. Seja o primeiro a vender!</div>
            )}
            {virtualProducts.filter((p) => p.active && p.sellerId !== player.id).map((p) => (
              <div key={p.id} className="p-3 rounded-2xl border border-slate-700 bg-slate-950/60">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-bold text-sm text-slate-100">{p.name}</div>
                    <div className="text-[10px] text-slate-400">{p.description}</div>
                    <div className="text-[10px] text-purple-300 mt-0.5">Vendedor: {p.sellerName} â€¢ Estoque: {p.stock}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-amber-300 font-mono font-bold text-sm">{p.priceBC} BC</div>
                    <button
                      onClick={() => buyProduct(p.id, 1)}
                      disabled={player.blueCoins < p.priceBC}
                      className="mt-1 px-3 py-1 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition disabled:bg-slate-800 disabled:text-slate-500"
                    >
                      Comprar
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'outfits' && (
          <div className="space-y-3">
            <div className="text-xs text-slate-400">PeÃ§as que vocÃª compra aqui aparecem <span className="text-fuchsia-300 font-bold">no seu avatar 3D na hora</span>. Revende-as para outros jogadores!</div>

            {/* CatÃ¡logo oficial */}
            <div className="text-xs font-bold text-fuchsia-300">ðŸ·ï¸ CatÃ¡logo Oficial Bluewhite</div>
            <div className="grid grid-cols-1 gap-2">
              {OUTFIT_CATALOG.map((item) => {
                const owned = (player.wardrobe || []).includes(item.id);
                const equippedSlot = (player.equipped as any)?.[item.slot] === item.id;
                return (
                  <div key={item.id} className="p-3 rounded-2xl border border-fuchsia-500/30 bg-slate-950/60 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg border border-slate-600" style={{ background: item.color, boxShadow: item.emissive ? `0 0 10px ${item.emissive}` : undefined }} />
                      <div>
                        <div className="font-bold text-sm text-slate-100">{item.name}</div>
                        <div className="text-[10px] text-slate-400">
                          {item.slot === 'top' ? 'Torso' : item.slot === 'bottom' ? 'Pernas' : item.slot === 'shoes' ? 'PÃ©s' : 'CabeÃ§a'} â€¢ {item.rarity}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-amber-300 font-mono font-bold text-sm">{item.priceBC.toLocaleString('pt-PT')} BC</div>
                      {!owned ? (
                        <button onClick={() => buyOutfitItem(item.id)} disabled={player.blueCoins < item.priceBC} className="mt-1 px-3 py-1 rounded-lg bg-fuchsia-600 hover:bg-fuchsia-500 text-white text-xs font-bold transition disabled:bg-slate-800 disabled:text-slate-500">
                          Comprar
                        </button>
                      ) : (
                        <button onClick={() => equipOutfitItem(item.id)} className={`mt-1 px-3 py-1 rounded-lg text-xs font-bold transition ${equippedSlot ? 'bg-emerald-600 hover:bg-emerald-500 text-white' : 'bg-slate-700 hover:bg-slate-600 text-slate-200'}`}>
                          {equippedSlot ? 'âœ“ Equipado' : 'Equipar'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Meu guarda-roupa + revenda */}
            <div className="text-xs font-bold text-fuchsia-300 mt-2">ðŸŽ’ Meu ArmÃ¡rio â€” revender peÃ§as</div>
            {(player.wardrobe || []).length === 0 && (
              <div className="text-slate-400 text-sm py-4 text-center">Comprou nenhuma peÃ§a ainda. Compre no catÃ¡logo acima!</div>
            )}
            {(player.wardrobe || []).map((id: string) => {
              const item = OUTFIT_CATALOG.find((i) => i.id === id);
              if (!item) return null;
              const equippedSlot = (player.equipped as any)?.[item.slot] === item.id;
              const maxPrice = Math.round(item.priceBC * 1.5);
              return (
                <div key={id} className="p-2 rounded-xl border border-slate-700 bg-slate-950/60">
                  <div className="flex items-center justify-between">
                    <div className="text-xs">
                      <span className="font-bold text-slate-100">{item.name}</span>
                      <span className={equippedSlot ? 'text-emerald-400 ml-2' : 'text-slate-400 ml-2'}>{equippedSlot ? 'no corpo' : 'guardado'}</span>
                    </div>
                    {!resellPayload?.itemId ? (
                      <button onClick={() => setResellPayload({ itemId: id, price: String(item.priceBC) })} className="px-3 py-1 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold">
                        Revender
                      </button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <input value={resellPayload.price} onChange={(e) => setResellPayload({ itemId: id, price: e.target.value })} type="number" className="w-24 bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs" placeholder="PreÃ§o BC" />
                        <button onClick={() => { if (sellOutfitItem(id, parseFloat(resellPayload.price) || 0)) { setResellPayload(null); } }} className="px-3 py-1 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold">
                          Confirmar
                        </button>
                      </div>
                    )}
                  </div>
                  {resellPayload?.itemId === id && (
                    <div className="text-[10px] text-slate-500 mt-1">PreÃ§o sugerido: {item.priceBC} BC â€¢ MÃ¡x. revenda: {maxPrice} BC â€¢ Sai do armÃ¡rio e vai ao Marketplace</div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {tab === 'sell' && (
          <div className="space-y-3">
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Nome do produto</label>
              <input value={name} onChange={(e) => setName(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-purple-500" />
            </div>
            <div>
              <label className="text-xs text-slate-400 mb-1 block">DescriÃ§Ã£o</label>
              <input value={desc} onChange={(e) => setDesc(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-purple-500" />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="text-xs text-slate-400 mb-1 block">Categoria</label>
                <select value={category} onChange={(e) => setCategory(e.target.value as any)} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-purple-500">
                  <option value="digital">Digital</option>
                  <option value="food">Comida</option>
                  <option value="electronic">EletrÃ´nico</option>
                  <option value="service">ServiÃ§o</option>
                  <option value="real_estate">ImÃ³vel</option>
                  <option value="clothing">ðŸ‘• Roupa / Moda</option>
                  <option value="other">Outro</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-slate-400 mb-1 block">PreÃ§o (BC)</label>
                <input type="number" value={price} onChange={(e) => setPrice(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-purple-500" />
              </div>
              <div>
                <label className="text-xs text-slate-400 mb-1 block">Estoque</label>
                <input type="number" value={stock} onChange={(e) => setStock(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-purple-500" />
              </div>
            </div>
            <button onClick={handleList} className="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-sm transition">
              Listar produto
            </button>
            <div className="mt-4 space-y-2">
              <div className="text-xs font-bold text-slate-300">Seus produtos</div>
              {virtualProducts.filter((p) => p.sellerId === player.id).map((p) => (
                <div key={p.id} className="p-2 rounded-xl border border-slate-700 bg-slate-950/60 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-bold text-slate-100">{p.name}</div>
                    <div className="text-slate-400">{p.priceBC} BC â€¢ Estoque: {p.stock} â€¢ {p.active ? 'Ativo' : 'Esgotado'}</div>
                  </div>
                  <button onClick={() => removeProduct(p.id)} className="text-red-400 hover:text-red-300 text-xs">Remover</button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
