/**
 * GameContextModule — Módulo de integração com o mundo do Blue World.
 * Fornece contexto estratégico (cidades, economia, negócios, política)
 * para que a IA dê conselhos pertinentes ao estado atual do jogador.
 */

import type {
  BlueMindInput,
  ModuleResult,
  BlueMindGameContext,
} from './types';

function formatNumber(n: number): string {
  return n.toLocaleString('pt-PT', { maximumFractionDigits: 0 });
}

export class GameContextModule {
  id = 'game';

  /**
   * Analisa o contexto do jogo e gera insights estratégicos.
   */
  analyze(context: BlueMindGameContext): string[] {
    const insights: string[] = [];
    const c = context.currentCity;
    const p = context.playerBlueCoins;

    // Economia pessoal
    if (p < 5000) {
      insights.push('🪙 Seu saldo está baixo. Considere trocar MT por BC no Câmbio ou vender produtos no Marketplace.');
    } else if (p > 100000) {
      insights.push('💰 Saldo saudável. Boa hora para investir em terrenos ou construir novos edifícios.');
    }

    // Cidade
    if (c) {
      if (c.satisfaction < 60) {
        insights.push(`⚠️ A satisfação em ${c.name} está baixa (${c.satisfaction}%). Reduza impostos ou invista em infraestrutura.`);
      }
      if (c.commercialTaxRate > 10) {
        insights.push(`📉 O imposto comercial está alto (${c.commercialTaxRate}%). Pode estar inibindo vendas dos seus negócios.`);
      }
      if (c.treasury > 500000) {
        insights.push(`🏛️ O tesouro de ${c.name} está robusto (${formatNumber(c.treasury)} BC). Oportunidade de parcerias municipais.`);
      }
    }

    // Hora do jogo
    const h = context.inGameHour;
    if (h >= 22 || h < 6) {
      insights.push('🌙 É noite no jogo. Lojas podem ter menos clientes; foque em gestão e planejamento.');
    } else if (h >= 11 && h <= 21) {
      insights.push('☀️ Horário comercial de pico. Mantenha estoques cheios para maximizar vendas.');
    }

    // Reputação
    if (context.playerReputation < 30) {
      insights.push('🤝 Reputação baixa. Contrate NPCs, pague salários justos e cumpra leis para melhorar.');
    } else if (context.playerReputation > 80) {
      insights.push('⭐ Reputação elevada. Você tem influência política; considere concorrer a eleições.');
    }

    if (insights.length === 0) {
      insights.push('✅ Tudo está equilibrado. Continue acumulando patrimônio e explorando novas cidades.');
    }

    return insights;
  }

  /**
   * Monta o contexto do jogo a partir do estado do React (GameContext).
   */
  buildFromGameState(game: any): BlueMindGameContext | null {
    if (!game) return null;
    const city = game.cities?.find((c: any) => c.id === game.selectedCityId) || game.cities?.[0];
    return {
      playerBlueCoins: game.player?.blueCoins ?? 0,
      playerRealBalanceMT: game.player?.realBalanceMT ?? 0,
      playerReputation: game.player?.reputation ?? 0,
      playerPropertiesCount: game.cities
        ? game.cities.flatMap((c: any) => c.plots).filter((p: any) => p.owner === 'player').length
        : 0,
      currentCity: city
        ? {
            id: city.id,
            name: city.name,
            population: city.population,
            gdp: city.gdp,
            commercialTaxRate: city.commercialTaxRate,
            propertyTaxRate: city.propertyTaxRate,
            satisfaction: city.satisfaction,
            treasury: city.treasury,
          }
        : undefined,
      inGameHour: game.inGameHour ?? 10,
      inGameDay: game.inGameDay ?? 1,
      npcs: game.npcs?.map((n: any) => ({
        name: n.name,
        profession: n.profession,
        opinionOnPlayer: n.opinionOnPlayer,
        wallet: n.wallet,
      })),
      virtualProducts: game.virtualProducts?.map((p: any) => ({
        name: p.name,
        priceBC: p.priceBC,
        stock: p.stock,
        active: p.active,
      })),
    };
  }

  process(input: BlueMindInput, gameContext?: BlueMindGameContext): ModuleResult {
    const prompt = (input.prompt || '').trim();
    const lower = prompt.toLowerCase();
    const isGame =
      /(saldo|bc|blue coin|dinheiro|empreend|edific|terreno|loja|negócio|negocio|cidade|imposto|taxa|npc|reputaç|reputacao|eleiç|eleicao|govern|presidente|prejuízo|prejuizo|lucro|estoque|stock)/i.test(lower) ||
      input.type === 'jogo';

    if (!isGame || !gameContext) {
      return { module: this.id, handled: false, output: '', confidence: 0 };
    }

    const insights = this.analyze(gameContext);
    const ctxLine = `🏙️ Cidade: ${gameContext.currentCity?.name || '—'} | Saldo: ${formatNumber(gameContext.playerBlueCoins)} BC | Reputação: ${gameContext.playerReputation} | Hora: ${gameContext.inGameHour}:00`;

    let output = `${ctxLine}\n\n`;
    output += insights.map((i) => `• ${i}`).join('\n');

    return {
      module: this.id,
      handled: true,
      output,
      confidence: 0.9,
    };
  }
}

export const gameContextModule = new GameContextModule();
