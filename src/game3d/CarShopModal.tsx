/**
 * CarShopModal â€” Stand de Carros do Blue World.
 * SÃ³ quem COMPRA um carro pode conduzir no mundo (tÃ¡xis sÃ£o serviÃ§o pÃºblico).
 * O carro comprado define a cor e o tipo do veÃ­culo do jogador.
 */
import React, { useEffect, useState } from 'react';
import { useGame } from '../context/GameContext';
import { worldBus } from './worldBus';
import { sound } from '../utils/audio';
import { notifyMissionAction } from './MissionRunner';

type CarModel = {
  id: string;
  name: string;
  kind: 'hatch' | 'sedan' | 'suv' | 'sport' | 'van' | 'taxi';
  color: string;
  price: number;
  top: string;
  desc: string;
};

const CARS: CarModel[] = [
  { id: 'car-hatch', name: 'Citadino Blue', kind: 'hatch', color: '#38bdf8', price: 3500, top: '140 km/h', desc: 'EconÃ³mico, perfeito para comeÃ§ar' },
  { id: 'car-sedan', name: 'Sedan Executivo', kind: 'sedan', color: '#e2e8f0', price: 8000, top: '200 km/h', desc: 'Conforto para negÃ³cios' },
  { id: 'car-suv', name: 'SUV Aventureiro', kind: 'suv', color: '#22c55e', price: 15000, top: '180 km/h', desc: 'EspaÃ§o e presenÃ§a' },
  { id: 'car-sport', name: 'Desportivo V8', kind: 'sport', color: '#ef4444', price: 25000, top: '330 km/h', desc: 'Velocidade e status' },
  { id: 'car-van', name: 'Van de Trabalho', kind: 'van', color: '#f59e0b', price: 12000, top: '120 km/h', desc: 'Para entregas e negÃ³cios' },
  { id: 'car-taxi', name: 'TÃ¡xi Profissional', kind: 'taxi', color: '#facc15', price: 10000, top: '160 km/h', desc: 'LicenÃ§a de tÃ¡xi â€” ganha por viagem' },
];

const OWNED_KEY = 'bw-owned-car';

export function CarShopModal({ onClose }: { onClose: () => void }) {
  const { player, spendBC, grantReward, spawnFloatingCash }: any = useGame();
  const [owned, setOwned] = useState<string | null>(null);

  useEffect(() => {
    const id = localStorage.getItem(OWNED_KEY);
    setOwned(id);
    if (id) {
      const car = CARS.find((c) => c.id === id);
      if (car) worldBus.ownedCar = { id: car.id, name: car.name, color: car.color, kind: car.kind };
    }
  }, []);

  const buy = (car: CarModel) => {
    if (owned) {
      spawnFloatingCash?.('JÃ¡ tens um carro! Vende-o primeiro.', 50, 38, '#f59e0b');
      return;
    }
    if (!spendBC(car.price, `ðŸš— ${car.name}`)) return;
    localStorage.setItem(OWNED_KEY, car.id);
    setOwned(car.id);
    worldBus.ownedCar = { id: car.id, name: car.name, color: car.color, kind: car.kind };
    worldBus.carColor = car.color;
    sound.playChime();
    spawnFloatingCash?.(`ðŸ”‘ ${car.name} Ã© teu! JÃ¡ podes conduzir.`, 50, 38, '#22c55e');
    notifyMissionAction('buy_car');
  };

  const sell = () => {
    if (!owned) return;
    const car = CARS.find((c) => c.id === owned);
    const refund = Math.round((car?.price || 0) * 0.6);
    localStorage.removeItem(OWNED_KEY);
    setOwned(null);
    worldBus.ownedCar = null;
    worldBus.driving = false;
    grantReward?.(refund);
    spawnFloatingCash?.(`ðŸ’¸ Carro vendido por ${refund.toLocaleString('pt-PT')} BC`, 50, 38, '#22d3ee');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm pointer-events-auto">
      <div className="max-w-lg w-full mx-4 bg-slate-900 border border-sky-500/40 rounded-3xl p-6 shadow-2xl max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-black text-sky-300">ðŸš— Stand de Carros</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200">âœ•</button>
        </div>
        <div className="text-xs text-slate-400 mb-3">
          Compra o teu carro para <span className="text-sky-300 font-bold">conduzir no mundo</span>. TÃ¡xis continuam disponÃ­veis como serviÃ§o pÃºblico. Conduzir mal (colisÃµes) dÃ¡ <span className="text-rose-300 font-bold">multas</span>.
        </div>

        <div className="space-y-2">
          {CARS.map((car) => (
            <div key={car.id} className={`p-3 rounded-2xl border flex items-center justify-between ${owned === car.id ? 'border-emerald-500/60 bg-emerald-950/30' : 'border-slate-700 bg-slate-950/60'}`}>
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl border border-slate-600 flex items-center justify-center text-lg" style={{ background: car.color }}>ðŸš—</div>
                <div>
                  <div className="font-bold text-sm text-slate-100">{car.name}</div>
                  <div className="text-[10px] text-slate-400">{car.desc} â€¢ mÃ¡x. {car.top}</div>
                </div>
              </div>
              <div className="text-right">
                <div className="text-amber-300 font-mono font-bold text-sm">{car.price.toLocaleString('pt-PT')} BC</div>
                {owned === car.id ? (
                  <div className="text-[10px] text-emerald-400 font-bold mt-1">âœ“ Teu carro</div>
                ) : (
                  <button onClick={() => buy(car)} disabled={!!owned || player.blueCoins < car.price}
                    className="mt-1 px-3 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition disabled:bg-slate-800 disabled:text-slate-500">
                    Comprar
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {owned && (
          <button onClick={sell} className="w-full mt-4 py-2 rounded-xl bg-rose-900/60 border border-rose-500/40 text-rose-300 text-xs font-bold hover:bg-rose-900 transition">
            Vender meu carro (60% do valor)
          </button>
        )}
      </div>
    </div>
  );
}

