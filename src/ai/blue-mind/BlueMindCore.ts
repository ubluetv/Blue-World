/**
 * BlueMindCore — Motor completo da IA "Blue MIND".
 * Orquestra todos os módulos:
 *   1. Conversação Humana (empatia, memória, intenção)
 *   2. Matemática (cálculos, estatística, economia, probabilidade)
 *   3. Filosofia & Sabedoria (escolas, máximas, ética)
 *   4. Aprendizado (memória, feedback, evolução)
 *   5. Contexto do Jogo (Blue World: cidades, negócios, política)
 *
 * Produz uma resposta unificada em português, com máxima sabedoria.
 */

import type {
  BlueMindInput,
  BlueMindOutput,
  BlueMindState,
  BlueMindPersonality,
  LearningRecord,
  ConversationEntry,
} from './types';
import { conversationModule } from './ConversationModule';
import { mathModule } from './MathModule';
import { philosophyModule } from './PhilosophyModule';
import { learningModule } from './LearningModule';
import { gameContextModule } from './GameContextModule';

const DEFAULT_PERSONALITY: BlueMindPersonality = {
  name: 'Blue MIND',
  tone: 'sabio',
  empathy: 0.85,
  logic: 0.8,
  creativity: 0.75,
  wisdom: 0.9,
};

export class BlueMindCore {
  private state: BlueMindState = {
    personality: { ...DEFAULT_PERSONALITY },
    memory: [],
    learning: [],
    wisdom: philosophyModule.getAllMaxims(),
    mathCache: new Map(),
    totalInteractions: 0,
    lastUpdated: Date.now(),
  };

  private modules = [
    gameContextModule,    // 1. Contexto do jogo (mais específico primeiro)
    mathModule,           // 2. Matemática
    philosophyModule,     // 3. Filosofia/sabedoria
    conversationModule,   // 4. Conversação humana (fallback geral)
  ];

  /**
   * Processa uma entrada do utilizador e retorna a resposta completa da IA.
   */
  think(input: BlueMindInput): BlueMindOutput {
    const start = Date.now();
    const { prompt, type, context, userId, sessionId, language = 'pt-PT' } = input;

    // Injetar contexto do jogo no input se disponível
    const gameContext = context;

    // Executar módulos em ordem de especificidade
    let handled = false;
    let moduleOutput = '';
    let confidence = 0;
    const sources: string[] = [];
    let mathResult: any = undefined;
    let philosophyInsight: any = undefined;
    let conversationMood: any = undefined;

    for (const mod of this.modules) {
      const res = mod.process(input, gameContext);
      if (res.handled && res.output) {
        handled = true;
        moduleOutput = res.output;
        confidence = Math.max(confidence, res.confidence);
        sources.push(mod.id);
        if (res.metadata?.mathResult) mathResult = res.metadata.mathResult;
        if (res.metadata?.philosophyInsight) philosophyInsight = res.metadata.philosophyInsight;
        if (res.metadata?.mood) conversationMood = res.metadata.mood;
        // Após o primeiro módulo que lida, paramos (exceto learning que registra tudo)
        if (mod.id !== 'learning') break;
      }
    }

    // Se nenhum módulo lidou, resposta de fallback sábia
    let finalText = moduleOutput;
    if (!handled) {
      finalText = this.generateFallback(prompt, gameContext);
      sources.push('fallback');
      confidence = 0.6;
    }

    // Enriquecer com sabedoria ocasional (máxima aleatória)
    const wisdomDrop = Math.random() < 0.25; // 25% chance de adicionar uma máxima
    if (wisdomDrop && !sources.includes('philosophy')) {
      const m = philosophyModule.getAllMaxims()[Math.floor(Math.random() * philosophyModule.getAllMaxims().length)];
      finalText += `\n\n✨ Máxima do Blue MIND: “${m.text}”`;
      sources.push('wisdom');
    }

    // Registrar aprendizado
    const output: BlueMindOutput = {
      text: finalText,
      type: type || (sources.includes('math') ? 'matematica' : sources.includes('philosophy') ? 'filosofia' : sources.includes('game') ? 'jogo' : 'geral'),
      confidence,
      sources,
      metadata: {
        mathResult,
        philosophyInsight,
        conversationMood,
        wisdomScore: this.state.personality.wisdom * 100,
        learned: [],
      },
      fallback: sources.includes('fallback'),
    };

    // Aprendizado
    learningModule.record(input, output);

    // Atualizar estado
    this.state.totalInteractions += 1;
    this.state.lastUpdated = Date.now();
    this.state.memory = conversationModule.getMemory();
    this.state.learning = learningModule.getRecords();
    this.state.wisdom = philosophyModule.getAllMaxims();

    return output;
  }

  /**
   * Resposta de fallback sábia quando nenhum módulo especializado entra.
   */
  private generateFallback(prompt: string, gameContext?: any): string {
    const greetings = [
      'Sou o Blue MIND, a inteligência que governa o Blue World.',
      'Estou aqui para ouvir e ajudar com sabedoria.',
      'Pergunte-me sobre negócios, matemática, filosofia ou sobre o próprio Blue World.',
    ];
    const base = greetings[Math.floor(Math.random() * greetings.length)];
    const ctx = gameContext
      ? `\n\n[Estado atual] Saldo: ${gameContext.playerBlueCoins.toLocaleString('pt-PT')} BC | Reputação: ${gameContext.playerReputation} | Cidade: ${gameContext.currentCity?.name || '—'}\n`
      : '\n';
    return `${base}${ctx}Não entendi bem a sua pergunta. Pode reformular? Falo de:\n• 💬 Conversa e conselhos\n• 🧮 Matemática e economia\n• 🏛️ Filosofia e sabedoria\n• 🎮 Estratégia do Blue World`;
  }

  // ---------- Getters / estado ----------

  getState(): BlueMindState {
    return {
      ...this.state,
      memory: this.state.memory.slice(),
      learning: this.state.learning.slice(),
    };
  }

  setPersonality(p: Partial<BlueMindPersonality>): void {
    this.state.personality = { ...this.state.personality, ...p };
    conversationModule.setPersonality(p);
  }

  getPersonality(): BlueMindPersonality {
    return { ...this.state.personality };
  }

  getMemory(): ConversationEntry[] {
    return conversationModule.getMemory();
  }

  clearMemory(): void {
    conversationModule.clearMemory();
    learningModule.getRecords().length = 0;
    this.state.memory = [];
    this.state.learning = [];
  }

  setFeedback(recordId: string, feedback: 'positivo' | 'negativo' | 'neutro'): void {
    learningModule.setFeedback(recordId, feedback);
  }

  getTopConcepts(limit = 10): string[] {
    return learningModule.getTopConcepts(limit);
  }

  // ---------- Persistência simples (opcional) ----------

  toJSON(): string {
    return JSON.stringify({
      personality: this.state.personality,
      totalInteractions: this.state.totalInteractions,
      lastUpdated: this.state.lastUpdated,
      topConcepts: learningModule.getTopConcepts(20),
    }, null, 2);
  }
}

// Instância singleton do motor
export const blueMindCore = new BlueMindCore();
