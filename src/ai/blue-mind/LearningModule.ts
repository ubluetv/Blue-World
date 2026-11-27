/**
 * LearningModule — Módulo de aprendizado e memória do Blue MIND.
 * Armazena interações, extrai conceitos, adapta a personalidade e
 * permite um loop de feedback para evoluir a sabedoria da IA.
 */

import type {
  BlueMindInput,
  BlueMindOutput,
  ModuleResult,
  LearningRecord,
  BlueMindState,
} from './types';

const MAX_LEARNING = 200;

function extractConcepts(text: string): string[] {
  const words = text
    .toLowerCase()
    .replace(/[^\w\sáàâãéêíóôõúç]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 3);
  const stop = new Set([
    'para','porque','quando','onde','qual','quais','quem','como','porque','porquê',
    'mais','muito','bem','mal','pode','deve','quer','saber','fazer','dizer','dizer',
    'blue','world','mind','ia','jogo','cidade','negocio','negócio','dinheiro','moeda',
  ]);
  const freq: Record<string, number> = {};
  for (const w of words) {
    if (stop.has(w)) continue;
    freq[w] = (freq[w] || 0) + 1;
  }
  return Object.entries(freq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([w]) => w);
}

export class LearningModule {
  id = 'learning';
  private records: LearningRecord[] = [];
  private conceptWeights: Map<string, number> = new Map();

  getRecords(): LearningRecord[] {
    return [...this.records];
  }

  getTopConcepts(limit = 10): string[] {
    return [...this.conceptWeights.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([c]) => c);
  }

  record(input: BlueMindInput, output: BlueMindOutput): void {
    const concepts = extractConcepts(input.prompt + ' ' + output.text);
    const record: LearningRecord = {
      id: `learn-${Date.now()}`,
      timestamp: Date.now(),
      input: input.prompt,
      output: output.text,
      type: output.type,
      concepts,
      confidence: output.confidence,
    };
    this.records.push(record);
    if (this.records.length > MAX_LEARNING) this.records = this.records.slice(-MAX_LEARNING);

    for (const c of concepts) {
      this.conceptWeights.set(c, (this.conceptWeights.get(c) || 0) + 1);
    }
  }

  setFeedback(recordId: string, feedback: 'positivo' | 'negativo' | 'neutro'): void {
    const r = this.records.find((x) => x.id === recordId);
    if (r) r.userFeedback = feedback;
    // Ajusta pesos dos conceitos com base no feedback
    if (r && feedback === 'positivo') {
      for (const c of r.concepts) {
        this.conceptWeights.set(c, (this.conceptWeights.get(c) || 0) + 1);
      }
    } else if (r && feedback === 'negativo') {
      for (const c of r.concepts) {
        const cur = this.conceptWeights.get(c) || 1;
        this.conceptWeights.set(c, Math.max(0, cur - 1));
      }
    }
  }

  process(input: BlueMindInput, output: BlueMindOutput): ModuleResult {
    // O learning é um módulo de suporte: sempre registra, nunca responde sozinho
    this.record(input, output);
    return {
      module: this.id,
      handled: false,
      output: '',
      confidence: 0,
      metadata: { learned: output.metadata?.learned },
    };
  }

  exportState(): Partial<BlueMindState>['learning'] {
    return this.records;
  }

  importState(records: LearningRecord[]): void {
    this.records = records.slice(-MAX_LEARNING);
    this.conceptWeights.clear();
    for (const r of this.records) {
      for (const c of r.concepts) {
        this.conceptWeights.set(c, (this.conceptWeights.get(c) || 0) + 1);
      }
    }
  }
}

export const learningModule = new LearningModule();
