/**
 * economy — Configuração central da economia do Blue World.
 *
 * REGRA DE OURO: tudo dentro do BLUE WORLD tem valor em Blue Coins (BC).
 * A moeda real (MT) só entra pelo exchange/depósito e sai pelo saque.
 */

// ---------- Novos utilizadores ----------
/**
 * Valor inicial para um novo cidadão.
 * Suficiente para passear pela cidade, usar o táxi e comprar o primeiro café.
 * Para construir impérios: depositar MT → BC no menu Câmbio.
 */
export const NEW_CITIZEN_START_BC = 500;

/** Reputação inicial de um novo cidadão */
export const NEW_CITIZEN_START_REPUTATION = 10;

/** Saldo MT inicial (a carteira real do utilizador) */
export const NEW_CITIZEN_START_MT = 0;

// ---------- Câmbio ----------
/** Taxa base: 1 MT = 10 BC */
export const BASE_EXCHANGE_RATE = 10;

/** Taxa de câmbio (fee) — 5% */
export const EXCHANGE_FEE = 0.05;

/** Depósito mínimo em MT */
export const MIN_DEPOSIT_MT = 20;

/** Saque mínimo em BC (equivale a 20 MT) */
export const MIN_WITHDRAW_BC = 20 * BASE_EXCHANGE_RATE;

/** Variação do mercado a cada 30s: ±5% */
export const MARKET_FLUCTUATION = 0.05;

/** Limites da taxa de mercado flutuante (MT por BC) */
export const MARKET_RATE_MIN = 5;
export const MARKET_RATE_MAX = 20;

// ---------- Terrenos ----------
/** Preço base por metro quadrado (em MT) */
export const PRICE_PER_SQM_MT = 5;

/** Multiplicador de preço por dimensão do lote */
export const PLOT_SIZE_MULTIPLIER: Record<string, number> = {
  Pequeno: 0.6,
  Médio: 1,
  Grande: 1.4,
  Mega: 2.2,
};

// ---------- Jobs ----------
/** Salário base por hora de jogo (BC) */
export const JOB_BASE_SALARY = 100;

/** Intervalo de pagamento do salário (horas de jogo) */
export const JOB_PAY_HOURS = 1;

// ---------- Progressão ----------
/**
 * Níveis de :"cidadão" → "empresário" → "magnata" → "lenda".
 * Baseia-se no património total (BC em caixa + valor dos edifícios).
 */
export const RANK_THRESHOLDS: { rank: string; min: number; icon: string }[] = [
  { rank: 'Cidadão', min: 0, icon: '🚶' },
  { rank: 'Trabalhador', min: 1_000, icon: '🧹' },
  { rank: 'Empreendedor', min: 10_000, icon: '🏪' },
  { rank: 'Empresário', min: 100_000, icon: '🏢' },
  { rank: 'Magnata', min: 1_000_000, icon: '🏙️' },
  { rank: 'Titã do Blue World', min: 10_000_000, icon: '👑' },
];

/** Devolve o rank atual conforme o património */
export function rankFor(netWorth: number): { rank: string; min: number; icon: string; next?: { rank: string; min: number } } {
  let current = RANK_THRESHOLDS[0];
  for (const r of RANK_THRESHOLDS) if (netWorth >= r.min) current = r;
  const idx = RANK_THRESHOLDS.findIndex((r) => r.rank === current.rank);
  const next = RANK_THRESHOLDS[idx + 1];
  return { ...current, next };
}
