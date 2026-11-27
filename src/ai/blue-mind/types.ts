/**
 * Blue MIND — Tipos do motor de IA completo.
 * Módulos: Conversação Humana, Matemática, Filosofia, Sabedoria, Aprendizado.
 */

// ---------- Entrada / saída do motor ----------

export type BlueMindInput = {
  prompt: string;
  type?: 'conversa' | 'matematica' | 'filosofia' | 'sabedoria' | 'jogo' | 'geral';
  context?: BlueMindGameContext;
  userId?: string;
  sessionId?: string;
  language?: 'pt-BR' | 'pt-PT';
};

export type BlueMindOutput = {
  text: string;
  type: 'conversa' | 'matematica' | 'filosofia' | 'sabedoria' | 'jogo' | 'geral';
  confidence: number; // 0 - 1
  sources: string[]; // módulos usados
  metadata?: {
    mathResult?: MathResult;
    philosophyInsight?: PhilosophyInsight;
    conversationMood?: ConversationMood;
    wisdomScore?: number; // 0 - 100
    learned?: string[]; // novos conceitos aprendidos
    gemini?: boolean; // resposta gerada pelo Gemini real (vs motor local)
    model?: string; // modelo Gemini que gerou a resposta
  };
  fallback: boolean;
};

// ---------- Contexto do jogo (Blue World) ----------

export type BlueMindGameContext = {
  playerBlueCoins: number;
  playerRealBalanceMT: number;
  playerReputation: number;
  playerPropertiesCount: number;
  currentCity?: {
    id: string;
    name: string;
    population: number;
    gdp: number;
    commercialTaxRate: number;
    propertyTaxRate: number;
    satisfaction: number;
    treasury: number;
  };
  inGameHour: number;
  inGameDay: number;
  npcs?: Array<{ name: string; profession: string; opinionOnPlayer: number; wallet: number }>;
  virtualProducts?: Array<{ name: string; priceBC: number; stock: number; active: boolean }>;
};

// ---------- Módulo de Conversação Humana ----------

export type ConversationMood = 'neutro' | 'alegre' | 'preocupado' | 'inspirado' | 'refletivo' | 'urgente';

export type ConversationEntry = {
  id: string;
  timestamp: number;
  user: string;
  ai: string;
  mood: ConversationMood;
  intent: ConversationIntent;
};

export type ConversationIntent =
  | 'saudacao'
  | 'pergunta'
  | 'problema'
  | 'emocional'
  | 'filosofico'
  | 'matematico'
  | 'jogo'
  | 'despedida'
  | 'desconhecido';

// ---------- Módulo Matemático ----------

export type MathProblem = {
  id: string;
  expression: string;
  domain: 'aritmetica' | 'algebra' | 'estatistica' | 'economia' | 'probabilidade' | 'otimizacao';
  context?: string;
};

export type MathResult = {
  problemId: string;
  expression: string;
  result: number | string | Record<string, unknown>;
  steps: string[];
  explanation: string;
  domain: MathProblem['domain'];
  verified: boolean;
};

// ---------- Módulo Filosófico / Sabedoria ----------

export type PhilosophySchool =
  | 'estoicismo'
  | 'epicurismo'
  | 'existencialismo'
  | 'utilitarismo'
  | 'socratico'
  | 'taoismo'
  | 'budismo'
  | 'nietzschiano';

export type PhilosophyInsight = {
  school: PhilosophySchool;
  quote: string;
  author: string;
  application: string; // como aplicar ao Blue World / vida
  relevance: number; // 0 - 1
};

export type WisdomMaxim = {
  id: string;
  text: string;
  category: 'lideranca' | 'economia' | 'vida' | 'etica' | 'tempo' | 'risco' | 'comunidade';
  weight: number; // 0 - 1 (importância)
};

// ---------- Módulo de Aprendizado ----------

export type LearningRecord = {
  id: string;
  timestamp: number;
  input: string;
  output: string;
  type: BlueMindOutput['type'];
  userFeedback?: 'positivo' | 'negativo' | 'neutro';
  concepts: string[]; // conceitos extraídos
  confidence: number;
};

// ---------- Estado da mente ----------

export type BlueMindPersonality = {
  name: string;
  tone: 'executivo' | 'sabio' | 'amigavel' | 'filosofico' | 'tecnico';
  empathy: number; // 0 - 1
  logic: number; // 0 - 1
  creativity: number; // 0 - 1
  wisdom: number; // 0 - 1
};

export type BlueMindState = {
  personality: BlueMindPersonality;
  memory: ConversationEntry[];
  learning: LearningRecord[];
  wisdom: WisdomMaxim[];
  mathCache: Map<string, MathResult>;
  totalInteractions: number;
  lastUpdated: number;
};

// ---------- Resultado de processamento por módulo ----------

export type ModuleResult = {
  module: string;
  handled: boolean;
  output?: string;
  confidence: number;
  metadata?: any;
};
