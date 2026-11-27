/**
 * pluginsIntelligent — Plugins "motor inteligente" do Blue World.
 * Sistema leve de agentes que rodam em background para:
 *  1. EconomyBalancer — equilibra estoque/demanda das lojas
 *  2. NpcTraders — NPCs compram/vendem no Marketplace, movendo preço
 *  3. GraphicsAutoTune — mede FPS e ajusta qualidade
 *  4. ShardHealth — monitora a saúde do servidor (shard ativo)
 */

// ——— 1. Balanceador Economia ———
export type EconomySnapshot = { products: number; avgPrice: number; balance: number };
export type EconomyAdvice = { message: string; type: 'info' | 'alert' | 'vip' };

export class EconomyBalancerPlugin {
  id = 'economy-balancer';
  onTick(snap: EconomySnapshot): EconomyAdvice {
    if (snap.products === 0) {
      return { type: 'info', message: '💡 Market vazio! Lista um produto e seja o primeiro vendedor da hora.' };
    }
    if (snap.avgPrice > 30000) {
      return { type: 'alert', message: '📈 Preços em alta — hora perfeita de vender roupas raras.' };
    }
    if (snap.balance < 5000) {
      return { type: 'alert', message: '🪙 Baixo saldo. Venda produtos ou troque MT no Câmbio.' };
    }
    return { type: 'vip', message: '✅ Economia equilibrada. Continue acumulando terrenos.' };
  }
}

// ——— 2. Traders NPC ———
export class NpcTradersPlugin {
  id = 'npc-traders';
  /** Simula compra/venda por NPCs — ajusta estoque ao circular economicamente. */
  onTick(products: { id: string; stock: number; priceBC: number }[]) {
    const events: string[] = [];
    products.forEach((p) => {
      if (p.stock > 3 && Math.random() < 0.25) {
        events.push(`🤝 NPC comprou 1x item ${p.id} por ${p.priceBC} BC`);
      }
    });
    return events;
  }
}

// ——— 3. Auto-Tune Gráfico ———
export type GraphicsTune = { dpr: number; shadows: boolean };
export class GraphicsAutoTunePlugin {
  id = 'graphics-autotune';
  measured: number[] = [];
  onFps(fps: number, current: GraphicsTune): GraphicsTune {
    this.measured.push(fps);
    if (this.measured.length < 3) return current;
    const avg = this.measured.slice(-5).reduce((a, b) => a + b, 0) / Math.min(5, this.measured.length);
    if (avg < 20 && current.shadows) return { dpr: Math.max(0.5, current.dpr - 0.2), shadows: false };
    if (avg < 20 && !current.shadows) return { dpr: Math.max(0.5, current.dpr - 0.15), shadows: false };
    if (avg > 45 && current.dpr < 1.2) return { dpr: Math.min(1.2, current.dpr + 0.1), shadows: true };
    return current;
  }
}

// ——— 4. Saúde dos Shards ———
export type ShardStatus = { shard: string; players: number; online: boolean };
export class ShardHealthPlugin {
  id = 'shard-health';
  lastOkAt = Date.now();
  onHealth(st: ShardStatus): EconomyAdvice {
    if (st.online) {
      this.lastOkAt = Date.now();
      return { type: 'info', message: `🟢 ${st.shard} saudável — ${st.players} jogador(es) conectados.` };
    }
    const downMs = Date.now() - this.lastOkAt;
    return { type: 'alert', message: `⚠️ Shard fora há ${Math.round(downMs / 1000)}s. Reconectando...` };
  }
}
