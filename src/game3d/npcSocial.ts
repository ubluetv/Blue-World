/**
 * npcSocial — Identidade, vida e relações sociais dos NPCs.
 *
 * Cada NPC tem nome, profissão, aparência, saudações, assuntos e um
 * OBJETIVO DE VIDA. A relação com o jogador (0-100) evolui a cada conversa
 * e desbloqueia benefícios: gorjetas, presentes, conselhos e oportunidades.
 */

export type NpcPersona = {
  id: string;
  name: string;
  profession: string;
  greeting: string;
  topics: string[];
  sellsSpace: boolean;
  sellsLand: boolean;
  color: string;
  skin: string;
  hair: string;
  glasses: boolean;
  cap: boolean;
  hasCar: boolean;
  carColor: string;
};

export const NPC_PERSONAS: NpcPersona[] = [
  {
    id: 'p1',
    name: 'Maria Blue',
    profession: 'Comerciante & Gestora',
    greeting: 'Olá! Bem-vindo a Blue City — por aqui toda a gente vive do comércio.',
    topics: [
      'Estou a abrir uma boutique no Centro. Preciso de bons produtos para repor stock.',
      'Se quiseres um negócio, começa pelo terreno. Terreno compra-se melhor do que aluga-se.',
      'Conheço o Mercado do Porto — é lá que se ouvem os rumores que mudam os preços.',
    ],
    sellsSpace: true,
    sellsLand: false,
    color: '#f472b6',
    skin: '#f1c8a5',
    hair: '#3f2d23',
    glasses: false,
    cap: false,
    hasCar: false,
    carColor: '#38bdf8',
  },
  {
    id: 'p2',
    name: 'Carlos Blue',
    profession: 'Operador Fabril',
    greeting: 'Olá, viajante! Do mato até aqui foi um caminho longo, pois não?',
    topics: [
      'A fábrica em Blue Industrial está a contratar. Salário honesto, turno de 8 horas.',
      'Se queres comprar chão, o cartório está a nordeste da praça. Fala com o Silva.',
      'Conheço um contacto que compra peças electricas por bom preço.',
    ],
    sellsSpace: false,
    sellsLand: true,
    color: '#22c55e',
    skin: '#c68642',
    hair: '#111827',
    glasses: true,
    cap: true,
    hasCar: true,
    carColor: '#3b82f6',
  },
  {
    id: 'p3',
    name: 'Dra. Sofia Blue',
    profession: 'Médica & Pesquisadora',
    greeting: 'Olá! Parece-me que chegou à cidade — bom sinal, a saúde é o primeiro capital.',
    topics: [
      'Estou a buscar parceiros para uma clínica no Distrito Financeiro.',
      'A Arena Blue vai receber um torneio este mês. Patrocínio é boa publicidade.',
      'Se pretende candidatar-se à presidência, cuide primeiro da sua reputação.',
    ],
    sellsSpace: true,
    sellsLand: false,
    color: '#38bdf8',
    skin: '#e8beac',
    hair: '#1f2937',
    glasses: true,
    cap: false,
    hasCar: true,
    carColor: '#e2e8f0',
  },
  {
    id: 'p4',
    name: 'Lucas Blue',
    profession: 'Chef Executivo',
    greeting: 'Olá! Chegou a tempo do almoço. Sente-se — a cozinha está aberta.',
    topics: [
      'O meu bistrô precisa de fornecedor de frutos do mar. Pago bem e pago rápido.',
      'Um anúncio no Mercado dos Comerciantes traz clientes ao restaurante.',
      'O Café do Porto é onde se fecha negócio antes do almoço.',
    ],
    sellsSpace: false,
    sellsLand: false,
    color: '#fb923c',
    skin: '#d99a5b',
    hair: '#8d5524',
    glasses: false,
    cap: true,
    hasCar: false,
    carColor: '#facc15',
  },
  {
    id: 'p5',
    name: 'Helena Vance Blue',
    profession: 'Presidente da Prefeitura',
    greeting: 'Olá, cidadão. Blue City prospera com quem se atreve a construir.',
    topics: [
      'Uma empresa criada por si vale mais que um negócio herdado.',
      'Se tem saldo e reputação, o Palácio está aberto à sua candidatura.',
      'Os eventos no Clube Noturno reúnem quem investe na cidade.',
    ],
    sellsSpace: false,
    sellsLand: true,
    color: '#a855f7',
    skin: '#e0ac69',
    hair: '#1f2937',
    glasses: false,
    cap: false,
    hasCar: true,
    carColor: '#0f172a',
  },
  {
    id: 'p6',
    name: 'Thiago Blue',
    profession: 'Engenheiro de Logística',
    greeting: 'Olá! Está a atravessar a cidade ou procura transporte?',
    topics: [
      'Tenho rotas de camião entre as cidades. Se construir negócio, vai precisar delas.',
      'Uma rota comercial bem montada rende mais que um salário.',
      'O Mercado tem anúncios de transporte. Ponha um anúncio e os clientes vêm ter consigo.',
    ],
    sellsSpace: true,
    sellsLand: false,
    color: '#0ea5e9',
    skin: '#8d5524',
    hair: '#111827',
    glasses: true,
    cap: true,
    hasCar: true,
    carColor: '#10b981',
  },
  {
    id: 'p7',
    name: 'Inês Blue',
    profession: 'Jornalista',
    greeting: 'Olá! Uma palavra? Estou a preparar a edição de hoje.',
    topics: [
      'O anúncio mais clicado do Mercado dos Comerciantes vai estar na capa.',
      'Procurei no Palácio — quem chega lá com 250 mil BC tem conversa garantida.',
      'Estou a escrever sobre o novo café do Porto. Queres aparecer?',
    ],
    sellsSpace: false,
    sellsLand: false,
    color: '#fbbf24',
    skin: '#f1c8a5',
    hair: '#a16207',
    glasses: true,
    cap: false,
    hasCar: false,
    carColor: '#e2e8f0',
  },
  {
    id: 'p8',
    name: 'Rui Blue',
    profession: 'Proprietário de Carros',
    greeting: 'Olá! Tens olho para um carro bom? Sei que sim.',
    topics: [
      'Tenho uma carrinha para entrega e um desportivo para os que vivem rápido.',
      'Um carro é o melhor investimento que um novo cidadão faz na cidade.',
      'Se comprares no stand, sai mais barato do que no stand de qualquer outro.',
    ],
    sellsSpace: false,
    sellsLand: false,
    color: '#94a3b8',
    skin: '#c68642',
    hair: '#3f2d23',
    glasses: false,
    cap: true,
    hasCar: true,
    carColor: '#ef4444',
  },
];

export function personaById(id: string): NpcPersona | undefined {
  return NPC_PERSONAS.find((p) => p.id === id);
}

/** Saudação aleatória para NPCs sem persona definida */
export const GENERIC_GREETINGS = [
  'Olá! Bom dia.',
  'Olá, por aqui?',
  'Olá! Tudo bem?',
  'Olá! Bem-vindo a Blue City.',
];

// ————————————————————————————————————————————————————————————
//  VIDA PROFUNDA: objetivo, humor e relação com o jogador
// ————————————————————————————————————————————————————————————

export type NpcLife = {
  /** objetivo de vida */
  goal: string;
  /** o que o NPC precisa para avançar */
  needs: string;
  /** humor conforme a relação */
  moods: { cold: string; neutral: string; warm: string; friend: string };
  /** mensagem/presente quando a relação é máxima */
  gift?: string;
};

export const NPC_LIVES: Record<string, NpcLife> = {
  p1: {
    goal: 'Abrir a minha boutique no Centro — é o meu SONHO. Ando a recolher contactos para isso.',
    needs: 'Precisa de capital e de bons contactos no Centro.',
    moods: {
      cold: 'Olá. Não te conheço bem — tenho pouco tempo.',
      neutral: 'Olá! Tens andado por aqui? A cidade está movimento.',
      warm: 'Ah, és tu! Ainda bem que passaste. A boutique está mais perto.',
      friend: 'Chegaste mesmo na hora boa! Já tenho o nome da loja. Devo-te muito.',
    },
    gift: 'Olha, levei-te uma peça da boutique. É para ti.',
  },
  p2: {
    goal: 'Comprar a minha primeira casa em Blue City para a minha família.',
    needs: 'Quer juntar 50.000 BC para a entrada.',
    moods: {
      cold: 'Bom dia. Diz-me rápido, estou a trabalhar.',
      neutral: 'Olá! Tudo tranquilo? A fábrica não pára.',
      warm: 'E tu por aqui! Sabes, o meu objetivo é uma casa para os miúdos.',
      friend: 'Chega de estar longe! Se precisares de um carregador, eu arranjo-te um.',
    },
  },
  p3: {
    goal: 'Financiar a ala de biotecnologia do hospital municipal.',
    needs: 'Precisa de parceiros e de reputação no Centro Financeiro.',
    moods: {
      cold: 'Diga. Não tenho muito tempo entre consultas.',
      neutral: 'Olá. A saúde da cidade é o meu trabalho.',
      warm: 'Que bom vê-lo! Sabe, a ala de biotecnologia está quase pronta.',
      friend: 'Passe sempre! Guarda um lugar para si na clínica.',
    },
  },
  p4: {
    goal: 'Ganhar o Prémio Garfo Dourado de Gastronomia.',
    needs: 'Precisa de ingrediente de qualidade e de crítica.',
    moods: {
      cold: 'Não posso falar agora, estou a cozinhar.',
      neutral: 'Olá! O aroma aqui é a melhor parte do dia.',
      warm: 'Ah, o meu cliente favorito! Fica para o almoço, é por minha conta.',
      friend: 'Estás a ver? O Garfo Dourado é meu! E a nossa amizade também.',
    },
    gift: 'Trazi-te uma reserva no melhor assento do bistrô.',
  },
  p5: {
    goal: 'Modernizar a malha de trens maglev de Blue City.',
    needs: 'Precisa do apoio das empresas da cidade.',
    moods: {
      cold: 'Diga-me o essencial.',
      neutral: 'Olá, cidadão. A cidade evolui com quem participa.',
      warm: 'Que bom! Sabe, o comboio de amanhã vai mudar a cidade.',
      friend: 'É um prazer falar consigo. Contamos com o seu apoio.',
    },
  },
  p6: {
    goal: 'Fundar a minha transportadora de camiões autónomos.',
    needs: 'Precisa de rotas e de um investidor.',
    moods: {
      cold: 'Ordem? Fale rápido, estou a conduzir.',
      neutral: 'Olá! A logística é o pulmão do arquipélago.',
      warm: 'Bom dia! Sabes, uma rota bem desenhada vale ouro.',
      friend: 'Ah, o meu parceiro! Olha, tenho uma rota nova para si.',
    },
  },
  p7: {
    goal: 'Fazer a manchete do dia sobre o novo Blue World.',
    needs: 'Precisa de uma boa história e de fontes.',
    moods: {
      cold: 'Tenho de correr — a notícia não espera.',
      neutral: 'Olá! Um segundo, estou a terminar a edição.',
      warm: 'Olá! Sabia que a cidade mudou por sua causa? Isso é manchete.',
      friend: 'O meu editor pergunta por si. Quer dar uma declaração?',
    },
  },
  p8: {
    goal: 'Ter a concessionária de carros mais concorrida do arquipélago.',
    needs: 'Precisa de clientes fiéis e de bom stock.',
    moods: {
      cold: 'Se quer um carro, diga o modelo.',
      neutral: 'Olá! Um carro bom muda a vida de uma pessoa.',
      warm: 'Ah, é o meu cliente! Guardei-lhe aquele modelo.',
      friend: 'O meu melhor cliente! A garagem é sua quando quiser.',
    },
    gift: 'Trouxe-lhe as chaves do modelo que perguntou.',
  },
};

const REL_KEY = 'bw-npc-relations';

/** Relações (0-100) com cada NPC */
export function getRelations(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(REL_KEY) || '{}');
  } catch {
    return {};
  }
}

export function getRelationship(npcId: string): number {
  return getRelations()[npcId] ?? 10;
}

export function setRelationship(npcId: string, value: number): void {
  try {
    const rel = getRelations();
    rel[npcId] = Math.max(0, Math.min(100, value));
    localStorage.setItem(REL_KEY, JSON.stringify(rel));
  } catch {}
}

/**
 * Falar com um NPC aumenta a relação e devolve humor + mensagem.
 */
export function talkTo(npcId: string): { relationship: number; message: string; mood: string } {
  const before = getRelationship(npcId);
  const after = Math.min(100, before + 4);
  setRelationship(npcId, after);

  const life = NPC_LIVES[npcId];
  if (!life) {
    return { relationship: after, message: 'Boa conversa. Gosto de falar contigo.', mood: 'neutral' };
  }

  let mood = 'neutral';
  let message = life.moods.neutral;
  if (after >= 90) {
    mood = 'friend';
    message = life.gift || life.moods.friend;
  } else if (after >= 60) {
    mood = 'warm';
    message = life.moods.warm;
  } else if (after < 25) {
    mood = 'cold';
    message = life.moods.cold;
  }

  return { relationship: after, message, mood };
}

/** Objetivo de vida de um NPC */
export function npcGoal(npcId: string): string {
  return NPC_LIVES[npcId]?.goal || 'Viver a sua vida na cidade.';
}

/** Nível de relação em texto */
export function relationshipLabel(v: number): string {
  if (v >= 90) return 'Melhor amigo';
  if (v >= 75) return 'Amigo';
  if (v >= 60) return 'Conhecido';
  if (v >= 40) return 'Trato bem';
  if (v >= 25) return 'Conhecido de vista';
  return 'Desconhecido';
}

/** Benefício desbloqueado pelo nível de relação */
export function relationshipBenefit(v: number): string {
  if (v >= 90) return '🎁 Presente especial em cada conversa';
  if (v >= 75) return '💰 Gorjeta de 15% nos teus serviços';
  if (v >= 60) return '🔓 Partilha contigo oportunidades especiais';
  if (v >= 40) return '💬 Dá-te conselhos de negócio';
  if (v >= 25) return '👋 Cumprimenta-te com o nome';
  return '🔒 Conversa mais difícil';
}
