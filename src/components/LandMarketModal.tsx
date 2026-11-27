import React, { useState } from 'react';
import { useGame } from '../context/GameContext';
import { X, MapPin, DollarSign, Coins, Building2 } from 'lucide-react';
import { notifyMissionAction } from '../game3d/MissionRunner';

interface LandForSale {
  id: string;
  cityId: string;
  cityName: string;
  plotId: string;
  name: string;
  district: string;
  sizeMt: number;
  priceMT: number;
  priceBC: number;
}

export const LandMarketModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const {
    player,
    buyLandWithMT,
    userLands,
    exchangeRate,
    cities,
  } = useGame();

  const [selectedSize, setSelectedSize] = useState<number>(100);
  const [selectedPlot, setSelectedPlot] = useState<LandForSale | null>(null);
  const [buying, setBuying] = useState<string | null>(null);

  const sizeOptions = [20, 50, 100, 200, 500, 1000];
  const pricePerMt = 5;

  // Build list of available plots
  const availablePlots: LandForSale[] = [];
  cities.forEach((city) => {
    city.plots.forEach((plot) => {
      if (plot.owner === null) {
        availablePlots.push({
          id: plot.id,
          cityId: city.id,
          cityName: city.name,
          plotId: plot.id,
          name: plot.name,
          district: plot.district,
          sizeMt: selectedSize,
          priceMT: selectedSize * pricePerMt,
          priceBC: Math.round(selectedSize * pricePerMt * exchangeRate * 0.95),
        });
      }
    });
  });

  const handleBuy = () => {
    if (!selectedPlot) return;
    const ok = buyLandWithMT(selectedPlot.cityId, selectedPlot.plotId, selectedSize);
    if (ok) {
      setBuying(selectedPlot.plotId);
      setTimeout(() => setBuying(null), 1500);
      notifyMissionAction('buy_land');
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm">
      <div className="max-w-2xl w-full mx-4 bg-slate-900 border border-amber-500/40 rounded-3xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-black text-amber-300">ðŸ˜ï¸ Mercado de Terrenos</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200 text-lg">âœ•</button>
        </div>

        <div className="mb-4 p-3 rounded-xl bg-slate-950/60 border border-slate-800">
          <div className="flex justify-between text-sm mb-2">
            <span className="text-slate-400">Seu saldo MT:</span>
            <span className="text-emerald-300 font-mono">{player.realBalanceMT.toFixed(2)} MT</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-slate-400">Seu saldo BC:</span>
            <span className="text-cyan-300 font-mono">{player.blueCoins.toLocaleString()} BC</span>
          </div>
          <div className="flex justify-between text-xs text-slate-500 mt-1">
            <span>Taxa de cÃ¢mbio: 1 MT = {exchangeRate} BC</span>
            <span>Taxa de cÃ¢mbio: 5%</span>
          </div>
        </div>

        {/* Tamanho do terreno */}
        <div className="mb-4">
          <label className="text-xs text-slate-400 mb-2 block">Tamanho do terreno (mÃ­n. 20mt)</label>
          <div className="flex gap-2 flex-wrap">
            {sizeOptions.map((size) => (
              <button
                key={size}
                onClick={() => setSelectedSize(size)}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition border ${
                  selectedSize === size
                    ? 'bg-amber-600 border-amber-400 text-white'
                    : 'bg-slate-800 border-slate-700 text-slate-300 hover:border-amber-500'
                }`}
              >
                {size}mt
              </button>
            ))}
          </div>
          <div className="mt-2 flex justify-between text-xs text-slate-400">
            <span>PreÃ§o estimado:</span>
            <span className="text-amber-300 font-mono font-bold">{selectedSize * pricePerMt} MT â‰ˆ {Math.round(selectedSize * pricePerMt * exchangeRate * 0.95).toLocaleString()} BC</span>
          </div>
        </div>

        {/* Terrenos disponÃ­veis */}
        <div className="mb-4">
          <div className="flex justify-between items-center mb-2">
            <span className="text-xs font-bold text-slate-300">Terrenos DisponÃ­veis</span>
            <span className="text-xs text-slate-500">{availablePlots.length} lotes</span>
          </div>
          <div className="space-y-2">
            {availablePlots.length === 0 ? (
              <div className="text-slate-500 text-sm text-center py-4">Nenhum terreno disponÃ­vel no momento.</div>
            ) : (
              availablePlots.map((plot) => (
                <div
                  key={plot.id}
                  className="p-3 rounded-xl border border-slate-700 bg-slate-950/60 flex items-center justify-between group hover:border-amber-500/50 transition"
                >
                  <div>
                    <div className="font-bold text-sm text-slate-100">{plot.name}</div>
                    <div className="text-xs text-slate-400">{plot.cityName} â€¢ {plot.district}</div>
                    <div className="text-xs text-slate-500 mt-0.5">{plot.sizeMt}mt â€¢ Lote: {plot.plotId}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-amber-300 font-mono font-bold text-sm">{plot.priceMT} MT</div>
                    <div className="text-xs text-slate-500">â‰ˆ {plot.priceBC.toLocaleString()} BC</div>
                    <button
                      onClick={() => setSelectedPlot(plot)}
                      disabled={buying === plot.plotId}
                      className="mt-2 px-3 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-[10px] font-bold transition disabled:bg-slate-800 disabled:text-slate-500"
                    >
                      Comprar {selectedSize}mt
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Meus terrenos */}
        <div className="mb-4">
          <div className="flex justify-between items-center mb-2">
            <span className="text-xs font-bold text-emerald-300">Meus Terrenos</span>
            <span className="text-xs text-slate-500">{userLands.length}</span>
          </div>
          <div className="space-y-2">
            {userLands.length === 0 ? (
              <div className="text-slate-500 text-sm text-center py-4">VocÃª ainda nÃ£o possui terrenos.</div>
            ) : (
              userLands.map((land) => (
                <div key={land.id} className="p-3 rounded-xl border border-emerald-500/30 bg-emerald-950/10">
                  <div className="flex justify-between">
                    <div className="font-bold text-sm text-slate-100">{land.name}</div>
                    <span className="text-[10px] text-emerald-400 bg-emerald-500/20 px-2 py-0.5 rounded">Propriedade</span>
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">{land.sizeMt}mt â€¢ {land.priceMT} MT</div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="mt-3 text-[10px] text-slate-500 text-center">
          Terrenos a partir de 20mt â€¢ Valor real em Meticais (MT) â€¢ Blue Coin garante o valor
        </div>
      </div>
    </div>
  );
};
