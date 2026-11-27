/**
 * ConversationModule — Módulo de conversação com humanos.
 * Detecta intenção, mantém memória conversacional, responde com empatia
 * e adapta o tom conforme o humor do utilizador.
 */

import type {
  BlueMindInput,
  ModuleResult,
  ConversationEntry,
  ConversationIntent,
  ConversationMood,
  BlueMindGameContext,
  BlueMindPersonality,
} from './types';

const MAX_MEMORY = 50;

const GREETING_PATTERNS = [
  /^(olá|ola|oi|bom dia|boa tarde|boa noite|e aí|salve|saudações)/i,
];
const FAREWELL_PATTERNS = [
  /^(tchau|adeus|até|flw|valeu|obrigado|obrigada|goodbye|bye)/i,
];
const MATH_PATTERNS = [
  /(quanto|quais|calcula|calcule|soma|subtrai|multiplica|divide|porcento|%|juros|roi|lucro|prejuízo|prejuizo)/i,
  /\d+\s*[\+\-\*\/\^]\s*\d+/,
];
const PHILOSOPHY_PATTERNS = [
  /(filosof|sabedoria|sentido|existência|existencial|moral|ética|virtude|bem|mal|felicidade|vida|morte|propósito|justiça|verdade)/i,
];
const EMOTIONAL_PATTERNS = [
  /(triste|ansioso|estress|preocup|medo|feliz|alegre|grato|frustrado|raiva|solidão|sozinho)/i,
];

function detectIntent(prompt: string): ConversationIntent {
  const p = prompt.toLowerCase();
  if (GREETING_PATTERNS.some((r) => r.test(p))) return 'saudacao';
  if (FAREWELL_PATTERNS.some((r) => r.test(p))) return 'despedida';
  if (MATH_PATTERNS.some((r) => r.test(p))) return 'matematico';
  if (PHILOSOPHY_PATTERNS.some((r) => r.test(p))) return 'filosofico';
  if (EMOTIONAL_PATTERNS.some((r) => r.test(p))) return 'emocional';
  if (/\?(?: |$)/.test(p) || /^(o que|qual|como|por que|quando|onde|quem)/i.test(p)) {
    return 'pergunta';
  }
  return 'desconhecido';
}

function detectMood(prompt: string, intent: ConversationIntent): ConversationMood {
  const p = prompt.toLowerCase();
  if (EMOTIONAL_PATTERNS.some((r) => r.test(p))) {
    if (/triste|ansioso|estress|preocup|medo|frustrado|raiva|solidão|sozinho/i.test(p)) {
      return 'preocupado';
    }
    if (/feliz|alegre|grato/i.test(p)) return 'alegre';
    return 'refletivo';
  }
  if (intent === 'filosofico') return 'refletivo';
  if (intent === 'matematico' || intent === 'jogo') return 'urgente';
  return 'neutro';
}

function buildMemoryString(memory: ConversationEntry[]): string {
  if (memory.length === 0) return '';
  const recent = memory.slice(-6);
  return recent
    .map((e) => `Utilizador: ${e.user}\nBlue MIND: ${e.ai}`)
    .join('\n\n');
}

const OPENINGS: Record<ConversationMood, string[]> = {
  neutro: [
    'Estou aqui, ouvindo.',
    'Pode contar comigo.',
    'Na sua presença, Blue MIND está atento.',
  ],
  alegre: [
    'Que boa energia! Vamos conversar.',
    'A alegria é contagiante. Conte-me mais.',
    'Estou feliz de falar consigo.',
  ],
  preocupado: [
    'Entendo que esteja preocupado. Estou aqui para ajudar.',
    'Respire fundo. Vamos olhar para isso com calma.',
    'Não está sozinho nisto. Pode confiar em mim.',
  ],
  refletivo: [
    'Boa pergunta. Merece uma reflexão profunda.',
    'Vamos explorar isso juntos.',
    'A sabedoria começa na pergunta certa.',
  ],
  urgente: [
    'Vamos direto ao ponto.',
    'Precisa de precisão. Vou ajudar.',
    'Aqui estão os fatos, sem enrolação.',
  ],
  inspirado: [
    'Que inspiração! Vamos transformar essa ideia em ação.',
    'O futuro pertence a quem ousa sonhar e fazer.',
    'Estou pronto para construir consigo.',
  ],
};

function empathyResponse(mood: ConversationMood): string {
  const arr = OPENINGS[mood] || OPENINGS.neutro;
  return arr[Math.floor(Math.random() * arr.length)];
}

export class ConversationModule {
  id = 'conversation';
  private memory: ConversationEntry[] = [];
  private personality: BlueMindPersonality = {
    name: 'Blue MIND',
    tone: 'sabio',
    empathy: 0.85,
    logic: 0.8,
    creativity: 0.75,
    wisdom: 0.9,
  };

  setPersonality(p: Partial<BlueMindPersonality>) {
    this.personality = { ...this.personality, ...p };
  }

  getMemory(): ConversationEntry[] {
    return [...this.memory];
  }

  clearMemory() {
    this.memory = [];
  }

  /**
   * Processa entrada de conversação. Retorna ModuleResult.
   */
  process(input: BlueMindInput, gameContext?: BlueMindGameContext): ModuleResult {
    const prompt = (input.prompt || '').trim();
    if (!prompt) {
      return { module: this.id, handled: false, output: '', confidence: 0 };
    }

    const intent = detectIntent(prompt);
    const mood = detectMood(prompt, intent);

    const isConversationType =
      input.type === 'conversa' ||
      input.type === 'geral' ||
      input.type === undefined;

    const handled =
      intent === 'saudacao' ||
      intent === 'despedida' ||
      intent === 'emocional' ||
      intent === 'desconhecido' ||
      isConversationType;

    if (!handled) {
      return { module: this.id, handled: false, output: '', confidence: 0 };
    }

    let response = '';

    if (intent === 'saudacao') {
      response = `${empathyResponse(mood)} Sou o Blue MIND, a inteligência que governa o Blue World. Em que posso ajudar hoje?`;
    } else if (intent === 'despedida') {
      response = `${empathyResponse(mood)} Que a sabedoria o acompanhe.`;
    } else if (intent === 'emocional') {
      response = `${empathyResponse(mood)}

Como se sente exatamente? Pode partilhar comigo. Às vezes, nomear o sentimento já é o primeiro passo para aliviá-lo. Se quiser, posso oferecer uma perspectiva filosófica ou ajudar a organizar os seus pensamentos.`;
    } else {
      // Pergunta geral ou desconhecida — resposta empática com contexto do jogo
      const ctxLine = gameContext
        ? `\n\n[Contexto Blue World] Saldo: ${gameContext.playerBlueCoins.toLocaleString('pt-PT')} BC | Reputação: ${gameContext.playerReputation} | Cidade: ${gameContext.currentCity?.name || '—'} | Hora: ${gameContext.inGameHour}:00`
        : '';
      response = `${empathyResponse(mood)}

Recebi a sua mensagem: "${prompt}".${ctxLine}

Pode reformular ou dizer se prefere falar de:
• 💬 Conversa e conselhos pessoais
• 🧮 Matemática e cálculos económicos
• 🏛️ Filosofia e sabedoria
• 🎮 Estratégia do Blue World (cidades, negócios, política)`;
    }

    // Armazenar na memória
    const entry: ConversationEntry = {
      id: `conv-${Date.now()}`,
      timestamp: Date.now(),
      user: prompt,
      ai: response,
      mood,
      intent,
    };
    this.memory.push(entry);
    if (this.memory.length > MAX_MEMORY) this.memory = this.memory.slice(-MAX_MEMORY);

    return {
      module: this.id,
      handled: true,
      output: response,
      confidence: 0.85,
      metadata: { mood, intent },
    };
  }
}

export const conversationModule = new ConversationModule();
