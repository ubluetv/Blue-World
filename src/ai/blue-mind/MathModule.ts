/**
 * MathModule — Módulo matemático do Blue MIND.
 * Aritmética, álgebra, estatística, economia, probabilidade e otimização.
 * Inclui projeções económicas do Blue World (ROI, juros, crescimento).
 */

import type { BlueMindInput, ModuleResult, MathResult } from './types';

function safeEval(expr: string): { result: number; steps: string[] } | null {
  const cleaned = expr
    .replace(/[^0-9\+\-\*\/\.\%\^\(\)\s]/g, '')
    .replace(/\^/g, '**')
    .replace(/,/g, '.');
  if (!/^[\d\+\-\*\/\.\%\*\*\(\)\s]+$/.test(cleaned)) return null;
  try {
    // eslint-disable-next-line no-eval
    const result = eval(cleaned);
    if (typeof result !== 'number' || !Number.isFinite(result)) return null;
    return { result, steps: [`Expressão: ${cleaned}`, `Resultado: ${result}`] };
  } catch {
    return null;
  }
}

function stats(numbers: number[]): MathResult {
  const n = numbers.length;
  if (n === 0) {
    return {
      problemId: `stats-${Date.now()}`,
      expression: 'estatística(vazia)',
      result: 'Não há dados suficientes.',
      steps: ['Insira ao menos um número.'],
      explanation: 'Estatística requer pelo menos um valor.',
      domain: 'estatistica',
      verified: true,
    };
  }
  const sorted = [...numbers].sort((a, b) => a - b);
  const mean = numbers.reduce((a, b) => a + b, 0) / n;
  const median = n % 2 === 1 ? sorted[Math.floor(n / 2)] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
  const variance = numbers.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / n;
  const stdDev = Math.sqrt(variance);
  const min = sorted[0];
  const max = sorted[n - 1];

  return {
    problemId: `stats-${Date.now()}`,
    expression: `estatística([${numbers.join(', ')}])`,
    result: {
      media: Number(mean.toFixed(2)),
      mediana: Number(median.toFixed(2)),
      desvioPadrao: Number(stdDev.toFixed(2)),
      minimo: min,
      maximo: max,
      contagem: n,
    },
    steps: [
      `Valores: ${numbers.join(', ')}`,
      `Média = soma / ${n} = ${mean.toFixed(2)}`,
      `Mediana = valor central ordenado = ${median.toFixed(2)}`,
      `Desvio padrão = √variância = ${stdDev.toFixed(2)}`,
      `Mínimo = ${min} | Máximo = ${max}`,
    ],
    explanation: `Distribuição de ${n} valores. Média ${mean.toFixed(2)}, desvio padrão ${stdDev.toFixed(2)}.`,
    domain: 'estatistica',
    verified: true,
  };
}

function economicProjection(ctx: {
  principal: number;
  rate: number; // taxa por período (ex: 0.05 = 5%)
  periods: number;
  contribution?: number;
}): MathResult {
  let balance = ctx.principal;
  const steps: string[] = [];
  steps.push(`Capital inicial: ${ctx.principal.toLocaleString('pt-PT')} BC`);
  steps.push(`Taxa por período: ${(ctx.rate * 100).toFixed(2)}%`);
  steps.push(`Períodos: ${ctx.periods}`);

  for (let i = 1; i <= ctx.periods; i++) {
    const interest = balance * ctx.rate;
    balance = balance + interest + (ctx.contribution || 0);
    steps.push(`Período ${i}: +${interest.toLocaleString('pt-PT', { maximumFractionDigits: 2 })} BC juros → saldo ${balance.toLocaleString('pt-PT', { maximumFractionDigits: 2 })} BC`);
  }

  const gain = balance - ctx.principal;
  const roi = (gain / ctx.principal) * 100;

  return {
    problemId: `econ-${Date.now()}`,
    expression: `projeção econômica(${ctx.principal}, ${ctx.rate}, ${ctx.periods})`,
    result: {
      saldoFinal: Number(balance.toFixed(2)),
      ganhoLiquido: Number(gain.toFixed(2)),
      roiPercentual: Number(roi.toFixed(2)),
    },
    steps,
    explanation: `Após ${ctx.periods} períodos, o capital de ${ctx.principal.toLocaleString('pt-PT')} BC cresce para ${balance.toLocaleString('pt-PT')} BC (ROI de ${roi.toFixed(2)}%).`,
    domain: 'economia',
    verified: true,
  };
}

function roiCalculation(cost: number, revenue: number): MathResult {
  const profit = revenue - cost;
  const roi = cost > 0 ? (profit / cost) * 100 : 0;
  const paybackMonths = profit > 0 ? cost / profit : Infinity;

  return {
    problemId: `roi-${Date.now()}`,
    expression: `ROI(custo=${cost}, receita=${revenue})`,
    result: {
      lucro: profit,
      roiPercentual: Number(roi.toFixed(2)),
      paybackMeses: profit > 0 ? Number(paybackMonths.toFixed(2)) : 'indefinido',
    },
    steps: [
      `Custo: ${cost.toLocaleString('pt-PT')} BC`,
      `Receita: ${revenue.toLocaleString('pt-PT')} BC`,
      `Lucro = Receita − Custo = ${profit.toLocaleString('pt-PT')} BC`,
      `ROI = (Lucro / Custo) × 100 = ${roi.toFixed(2)}%`,
      profit > 0 ? `Payback ≈ ${paybackMonths.toFixed(2)} meses` : 'Sem payback (prejuízo).',
    ],
    explanation: `O investimento rende ${roi.toFixed(2)}% de ROI. ${profit > 0 ? 'Lucrativo.' : 'Prejuízo.'}`,
    domain: 'economia',
    verified: true,
  };
}

function probability(successes: number, trials: number): MathResult {
  const p = trials > 0 ? successes / trials : 0;
  return {
    problemId: `prob-${Date.now()}`,
    expression: `probabilidade(${successes}/${trials})`,
    result: {
      probabilidade: Number((p * 100).toFixed(2)),
      sucesso: successes,
      tentativas: trials,
    },
    steps: [
      `Sucessos: ${successes}`,
      `Tentativas: ${trials}`,
      `Probabilidade = ${successes} / ${trials} = ${(p * 100).toFixed(2)}%`,
    ],
    explanation: `Chance de sucesso de ${(p * 100).toFixed(2)}% com base nos dados fornecidos.`,
    domain: 'probabilidade',
    verified: true,
  };
}

export class MathModule {
  id = 'math';

  process(input: BlueMindInput, gameContext?: any): ModuleResult {
    const prompt = (input.prompt || '').trim();
    if (!prompt) return { module: this.id, handled: false, output: '', confidence: 0 };

    const lower = prompt.toLowerCase();

    const isMath =
      /(quanto|quais|calcula|calcule|soma|subtrai|multiplica|divide|porcento|%|juros|roi|lucro|prejuízo|prejuizo|probabilidade|estatística|estatistica|média|mediana)/i.test(lower) ||
      /\d+\s*[\+\-\*\/\^]\s*\d+/.test(lower) ||
      input.type === 'matematica';

    if (!isMath) return { module: this.id, handled: false, output: '', confidence: 0 };

    let result: MathResult | null = null;
    let explanation = '';

    // 1. Expressão aritmética direta
    const exprMatch = prompt.match(/([\d\s\+\-\*\/\.\(\)]+)/);
    if (exprMatch) {
      const evalRes = safeEval(exprMatch[1]);
      if (evalRes) {
        result = {
          problemId: `calc-${Date.now()}`,
          expression: exprMatch[1].trim(),
          result: evalRes.result,
          steps: evalRes.steps,
          explanation: `O resultado de ${exprMatch[1].trim()} é ${evalRes.result.toLocaleString('pt-PT')}.`,
          domain: 'aritmetica',
          verified: true,
        };
        explanation = `🧮 ${result.explanation}`;
      }
    }

    // 2. Estatística: "estatística de 10, 20, 30"
    if (!result) {
      const statsMatch = prompt.match(/estat(?:ística|istica)?\s*(?:de\s*)?([\d\s,]+)/i);
      if (statsMatch) {
        const nums = statsMatch[1]
          .split(',')
          .map((s) => parseFloat(s.trim()))
          .filter((n) => !isNaN(n));
        if (nums.length > 0) {
          result = stats(nums);
          explanation = `📊 ${result.explanation}`;
        }
      }
    }

    // 3. Projeção econômica: "projeção de 10000 a 5% por 12 períodos"
    if (!result) {
      const projMatch = prompt.match(
        /proje[cç][ãa]o\s+(?:de\s*)?([\d.,]+)\s*(?:a\s*)?([\d.,]+)%?\s*(?:por\s*)?(\d+)\s*(períodos|meses|anos)?/i
      );
      if (projMatch) {
        const principal = parseFloat(projMatch[1].replace(',', '.'));
        const rate = parseFloat(projMatch[2].replace(',', '.')) / 100;
        const periods = parseInt(projMatch[3], 10);
        if (!isNaN(principal) && !isNaN(rate) && !isNaN(periods)) {
          result = economicProjection({ principal, rate, periods });
          explanation = `📈 ${result.explanation}`;
        }
      }
    }

    // 4. ROI: "roi de custo 5000 receita 8000"
    if (!result) {
      const roiMatch = prompt.match(/roi.*?(?:custo|de)\s*([\d.,]+).*?(?:receita|de)\s*([\d.,]+)/i);
      if (roiMatch) {
        const cost = parseFloat(roiMatch[1].replace(',', '.'));
        const revenue = parseFloat(roiMatch[2].replace(',', '.'));
        if (!isNaN(cost) && !isNaN(revenue)) {
          result = roiCalculation(cost, revenue);
          explanation = `💰 ${result.explanation}`;
        }
      }
    }

    // 5. Probabilidade: "probabilidade de 3 em 10"
    if (!result) {
      const probMatch = prompt.match(/probabilidade\s+(?:de\s*)?(\d+)\s*(?:em|de)\s*(\d+)/i);
      if (probMatch) {
        const s = parseInt(probMatch[1], 10);
        const t = parseInt(probMatch[2], 10);
        if (!isNaN(s) && !isNaN(t) && t > 0) {
          result = probability(s, t);
          explanation = `🎲 ${result.explanation}`;
        }
      }
    }

    if (!result) {
      return {
        module: this.id,
        handled: false,
        output: '',
        confidence: 0,
      };
    }

    const stepsText = result.steps.map((s) => `• ${s}`).join('\n');
    const output = `${explanation}

${stepsText}

Posso calcular mais: estatísticas, juros compostos, ROI, probabilidades, projeções de crescimento ou equações. Basta dizer os números.`;

    return {
      module: this.id,
      handled: true,
      output,
      confidence: 0.95,
      metadata: { mathResult: result },
    };
  }
}

export const mathModule = new MathModule();
