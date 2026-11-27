/**
 * PhilosophyModule — Módulo de filosofia e sabedoria do Blue MIND.
 * Escolas filosóficas, máximas de sabedoria, ética, liderança e reflexão existencial.
 */

import type { BlueMindInput, ModuleResult, PhilosophyInsight, PhilosophySchool, WisdomMaxim } from './types';

const MAXIMS: WisdomMaxim[] = [
  { id: 'w-1', text: 'O melhor investimento é em si mesmo.', category: 'lideranca', weight: 0.9 },
  { id: 'w-2', text: 'Paciência é estratégia; pressa é desperdício.', category: 'tempo', weight: 0.85 },
  { id: 'w-3', text: 'Risco calculado constrói impérios; risco cego os destrói.', category: 'risco', weight: 0.9 },
  { id: 'w-4', text: 'Liderar não é dar ordens, é servir quem constrói consigo.', category: 'lideranca', weight: 0.88 },
  { id: 'w-5', text: 'A honestidade é o ativo mais valioso de qualquer negócio.', category: 'etica', weight: 0.92 },
  { id: 'w-6', text: 'O tempo gasto a refletir nunca é tempo perdido.', category: 'vida', weight: 0.8 },
  { id: 'w-7', text: 'Uma comunidade próspera eleva todos os seus membros.', category: 'comunidade', weight: 0.85 },
  { id: 'w-8', text: 'Não conte as moedas, conte o impacto que deixa.', category: 'economia', weight: 0.82 },
  { id: 'w-9', text: 'O fracasso é professor; o erro repetido é escolha.', category: 'vida', weight: 0.87 },
  { id: 'w-10', text: 'Sabedoria é saber quando falar e quando ouvir.', category: 'etica', weight: 0.9 },
];

const SCHOOLS: Record<PhilosophySchool, { name: string; quote: string; author: string; core: string }> = {
  estoicismo: {
    name: 'Estoicismo',
    quote: 'Não é o que acontece contigo, mas como reages a isso que importa.',
    author: 'Epicteto',
    core: 'Foco no que podes controlar; aceita o resto com serenidade.',
  },
  epicurismo: {
    name: 'Epicurismo',
    quote: 'Não estragues o que tens desejando o que não tens.',
    author: 'Epicuro',
    core: 'Prazer simples, amizade e ausência de medo como caminho à felicidade.',
  },
  existencialismo: {
    name: 'Existencialismo',
    quote: 'O homem é aquilo que faz de si mesmo.',
    author: 'Jean-Paul Sartre',
    core: 'Liberdade e responsabilidade: tu crias o teu próprio sentido.',
  },
  utilitarismo: {
    name: 'Utilitarismo',
    quote: 'A maior felicidade para o maior número.',
    author: 'Jeremy Bentham / John Stuart Mill',
    core: 'Ações são certas se tendem a promover o bem-estar geral.',
  },
  socratico: {
    name: 'Socrático',
    quote: 'Sei que nada sei.',
    author: 'Sócrates',
    core: 'A sabedoria começa no reconhecimento da própria ignorância.',
  },
  taoismo: {
    name: 'Taoísmo',
    quote: 'A natureza não se apressa, e tudo se realiza.',
    author: 'Lao Tsé',
    core: 'Flui com o curso natural das coisas; não forces o rio.',
  },
  budismo: {
    name: 'Budismo',
    quote: 'A paz vem de dentro. Não a procures fora.',
    author: 'Buda',
    core: 'Desapego, compaixão e atenção plena liberam do sofrimento.',
  },
  nietzschiano: {
    name: 'Nietzschiano',
    quote: 'O que não me mata torna-me mais forte.',
    author: 'Friedrich Nietzsche',
    core: 'Supere adversidades; crie seus próprios valores.',
  },
};

function detectSchool(prompt: string): PhilosophySchool | null {
  const p = prompt.toLowerCase();
  if (/estoic/i.test(p)) return 'estoicismo';
  if (/epicur/i.test(p)) return 'epicurismo';
  if (/existencial/i.test(p)) return 'existencialismo';
  if (/utilit/i.test(p)) return 'utilitarismo';
  if (/socrát|socrat/i.test(p)) return 'socratico';
  if (/tao/i.test(p)) return 'taoismo';
  if (/bud/i.test(p)) return 'budismo';
  if (/nietz/i.test(p)) return 'nietzschiano';
  return null;
}

function getRandomMaxim(category?: string): WisdomMaxim {
  const list = category ? MAXIMS.filter((m) => m.category === category) : MAXIMS;
  const pool = list.length > 0 ? list : MAXIMS;
  return pool[Math.floor(Math.random() * pool.length)];
}

export class PhilosophyModule {
  id = 'philosophy';

  process(input: BlueMindInput): ModuleResult {
    const prompt = (input.prompt || '').trim();
    if (!prompt) return { module: this.id, handled: false, output: '', confidence: 0 };

    const lower = prompt.toLowerCase();
    const isPhilosophy =
      /(filosof|sabedoria|sábio|sentido|existência|existencial|moral|ética|virtude|bem|mal|felicidade|vida|morte|propósito|justiça|verdade|maxim|máxima|conselho|vida|viver|melhorar|ser)/i.test(lower) ||
      input.type === 'filosofia' ||
      input.type === 'sabedoria';

    if (!isPhilosophy) return { module: this.id, handled: false, output: '', confidence: 0 };

    const school = detectSchool(prompt);
    let response = '';

    if (school) {
      const s = SCHOOLS[school];
      response = `🏛️ **${s.name}** — ${s.author}\n\n“${s.quote}”\n\n_Essência:_ ${s.core}\n\nComo aplicar no Blue World: ${this.applicationForSchool(school)}`;
    } else if (/maxim|máxima|sabedoria|conselho/i.test(lower)) {
      const m = getRandomMaxim();
      response = `✨ **Máxima de sabedoria** — ${m.category}\n\n“${m.text}”\n\nPense nisso antes da sua próxima decisão no Blue World.`;
    } else {
      // Reflexão geral
      const m = getRandomMaxim();
      response = `🤔 **Reflexão do Blue MIND**\n\n“${m.text}”\n\nA sabedoria não está nas respostas prontas, mas nas perguntas que nos fazemos. Qual parte da sua jornada no Blue World gostaria de explorar com mais profundidade: negócios, liderança, ética ou propósito?`;
    }

    const insight: PhilosophyInsight = {
      school: school || 'socratico',
      quote: response.split('\n')[0] || '',
      author: school ? SCHOOLS[school].author : 'Blue MIND',
      application: 'Aplicável à gestão de impérios e à vida cotidiana.',
      relevance: 0.9,
    };

    return {
      module: this.id,
      handled: true,
      output: response,
      confidence: 0.9,
      metadata: { philosophyInsight: insight },
    };
  }

  private applicationForSchool(school: PhilosophySchool): string {
    const apps: Record<PhilosophySchool, string> = {
      estoicismo: 'Nos negócios do Blue World, foque nas decisões que depende de si (preços, estoque, contratação) e aceite a volatilidade do mercado com serenidade.',
      epicurismo: 'Busque lucros sustentáveis e relações duradouras com clientes e NPCs, em vez de ganhos rápidos que esgotam recursos.',
      existencialismo: 'Sua corporação no Blue World é o que você decide construir dela. Nenhum destino está traçado.',
      utilitarismo: 'Ao definir impostos e leis municipais, busque o maior bem para o maior número de cidadãos.',
      socratico: 'Antes de investir ou expandir, pergunte: "O que eu realmente sei sobre este mercado?"',
      taoismo: 'Não force expansões apressadas. Deixe a economia do Blue World fluir no seu ritmo natural.',
      budismo: 'Desapegue-se do resultado imediato e foque no processo honesto de criar valor.',
      nietzschiano: 'Use os desafios e falhas do Blue World como combustível para se tornar um empreendedor mais forte.',
    };
    return apps[school];
  }

  getAllMaxims(): WisdomMaxim[] {
    return [...MAXIMS];
  }

  getSchools() {
    return SCHOOLS;
  }
}

export const philosophyModule = new PhilosophyModule();
