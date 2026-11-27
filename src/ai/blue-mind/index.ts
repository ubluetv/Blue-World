/**
 * Blue MIND — Índice de exportações do motor de IA completo.
 * Módulos: Conversação, Matemática, Filosofia/Sabedoria, Aprendizado, Contexto do Jogo, Core.
 */

export type {
  BlueMindInput,
  BlueMindOutput,
  BlueMindGameContext,
  BlueMindState,
  BlueMindPersonality,
  ConversationEntry,
  ConversationIntent,
  ConversationMood,
  MathProblem,
  MathResult,
  PhilosophyInsight,
  PhilosophySchool,
  WisdomMaxim,
  LearningRecord,
} from './types';

// Core (instância singleton + classe)
export { blueMindCore, BlueMindCore } from './BlueMindCore';

// Módulos individuais (uso direto)
export { conversationModule } from './ConversationModule';
export { mathModule } from './MathModule';
export { philosophyModule } from './PhilosophyModule';
export { learningModule } from './LearningModule';
export { gameContextModule } from './GameContextModule';
