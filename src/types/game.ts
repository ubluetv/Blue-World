export type CameraLevel = 'GAME_3D' | 'WORLD' | 'CITY' | 'BUILDING' | 'INTERIOR';

export type BuildingType =
  | 'restaurant'
  | 'market'
  | 'factory'
  | 'bank'
  | 'hotel'
  | 'residence'
  | 'farm'
  | 'nightclub'
  | 'hospital'
  | 'arena'
  | 'church';

export interface EmployeeInfo {
  npcId: string;
  name: string;
  role: string;
  wage: number;
  productivity: number; // 0.8 - 1.5
}

export interface Building {
  id: string;
  name: string;
  type: BuildingType;
  tier: number; // 1 to 4
  employees: EmployeeInfo[];
  maxEmployees: number;
  dailyRevenue: number;
  dailyExpenses: number;
  customerCapacity: number;
  currentCustomers: number;
  productName: string;
  unitPrice: number;
  stock: number;
  maxStock: number;
  supplierCityId: string;
  marketingLevel: number;
  satisfactionRating: number; // 1 to 5 stars
  totalSold: number;
  decorLevel: number;
  interiorType: 'market' | 'restaurant' | 'factory' | 'bank' | 'hotel' | 'church' | 'default';
}

export interface Plot {
  id: string;
  cityId: string;
  name: string;
  gridX: number; // 0 to 4
  gridY: number; // 0 to 4
  district: string;
  size: 'Pequeno' | 'Médio' | 'Grande' | 'Mega';
  price: number; // Blue Coins
  owner: 'player' | 'npc' | 'city' | null;
  building: Building | null;
}

export interface City {
  id: string;
  name: string;
  tagline: string;
  description: string;
  specialization: string;
  islandCoordinates: { x: number; y: number };
  population: number;
  gdp: number; // PIB in Blue Coins
  commercialTaxRate: number; // percentage, e.g. 8%
  propertyTaxRate: number; // percentage, e.g. 4%
  satisfaction: number; // 0 - 100
  treasury: number; // Blue Coins in municipal reserves
  currentLeader: {
    name: string;
    role: string;
    approvalRate: number;
    avatar: string;
    isPlayer: boolean;
  };
  plots: Plot[];
  ambientColor: string;
}

export interface NPCNeeds {
  hunger: number; // 0 - 100
  happiness: number; // 0 - 100
  energy: number; // 0 - 100
  ambition: number; // 0 - 100
}

export type NPCRoutine = 'home' | 'commute' | 'work' | 'shop' | 'leisure';

export interface NPC {
  id: string;
  name: string;
  avatar: string;
  gender: 'M' | 'F';
  profession: string;
  salary: number; // Blue Coins per day
  wallet: number; // Blue Coins
  homeCityId: string;
  residencePlotId: string;
  workplacePlotId?: string;
  needs: NPCNeeds;
  goal: string;
  routine: NPCRoutine;
  currentAction: string;
  opinionOnPlayer: number; // -100 to 100
  dialoguePreview: string;
}

export interface TradeGood {
  id: string;
  name: string;
  icon: string;
  producerCityId: string;
  baseBuyPrice: number;
  baseSellPrice: number;
  unit: string;
}

export interface TradeRoute {
  id: string;
  fromCityId: string;
  toCityId: string;
  goodId: string;
  volumePerCycle: number;
  transportType: 'caminhao' | 'navio' | 'trem_maglev';
  active: boolean;
  profitPerCycle: number;
  /** Quem detém a rota. Só o dono lucra com ela. */
  ownerId?: string;
  /** true = rota da prefeitura/NPCs (o jogador pode comprá-la) */
  forSale?: boolean;
}

export interface Law {
  id: string;
  title: string;
  description: string;
  category: 'Fiscal' | 'Social' | 'Comercial' | 'Infraestrutura';
  active: boolean;
  approvalScore: number;
  effectDescription: string;
}

export interface ElectionCandidate {
  id: string;
  name: string;
  avatar: string;
  isPlayer: boolean;
  party: string;
  slogan: string;
  proposals: string[];
  pollPercentage: number;
  campaignFunds: number;
}

export interface NewsArticle {
  id: string;
  title: string;
  summary: string;
  category: 'Economia' | 'Política' | 'Sociedade' | 'Comércio';
  timestamp: string;
  impact: string;
}

export interface PlayerStats {
  id: string;
  citizenId?: string;
  email?: string;
  name: string;
  corporateBrand: string;
  title: string;
  blueCoins: number;
  reputation: number;
  totalEarned: number;
  totalTaxesPaid: number;
  productsSold: number;
  electionsWon: number;
  avatar: string;
  isFounder?: boolean;
  // Real-world economy
  realBalanceMT: number; // Meticais balance (deposits/withdrawals)
  blueCoinRate: number; // MT per 1 Blue Coin (exchange rate)
  // Avatar equipável (vestível no 3D)
  wardrobe: string[]; // ids de itens comprados
  equipped: { top: string | null; bottom: string | null; shoes: string | null; hat: string | null; glasses: string | null };
}

/** Item vestível do catálogo (lojas de usuários) */
export interface ClothingItem {
  id: string;
  name: string;
  slot: 'top' | 'bottom' | 'shoes' | 'hat' | 'glasses';
  color: string;      // cor principal do item no 3D
  emissive?: string;  // brilho opcional
  priceBC: number;
  rarity: 'comum' | 'raro' | 'épico' | 'lendário';
  sellerId?: string;  // se revendido por usuário
}

export interface VirtualProduct {
  id: string;
  sellerId: string;
  sellerName: string;
  name: string;
  description: string;
  category: 'food' | 'electronic' | 'service' | 'digital' | 'real_estate' | 'clothing' | 'other';
  priceBC: number; // price in Blue Coins
  stock: number;
  createdAt: number;
  active: boolean;
}

export interface ExchangeTransaction {
  id: string;
  type: 'deposit' | 'withdrawal';
  amountMT: number;
  amountBC: number;
  fee: number;
  status: 'pending' | 'completed' | 'failed';
  createdAt: number;
}

export interface OfflineSummary {
  simulatedHours: number;
  grossRevenue: number;
  expensesPaid: number;
  netProfit: number;
  taxesPaid: number;
  customersServed: number;
  stockSoldUnits: number;
  keyEvents: string[];
}

// Registro de usuário do Blue World (cadastro real)
export interface UserAccount {
  uid: string;
  email: string;
  name: string;
  phone?: string;
  city: string;
  citizenId: string;
  blueCoins: number;
  realBalanceMT: number;
  landsOwned: string[]; // IDs de terrenos comprados
  shopsOwned: string[]; // IDs de lojas/negócios
  createdAt: string;
  lastLogin: string;
  isVerified: boolean;
}

// Terreno comprado por um usuário no mercado imobiliário virtual
export interface UserLandPlot {
  id: string;
  ownerId: string;
  cityId: string;
  plotId: string;
  name: string;
  sizeMt: number; // tamanho em metros quadrados (20mt min)
  priceMT: number; // preço pago em Meticais
  priceBC: number; // preço em Blue Coins
  status: 'for_sale' | 'owned' | 'sold';
  boughtAt: string;
  canResell: boolean;
}

// Histórico de transações do usuário (câmbio, compra de terreno, marketplace)
export interface UserTransactionHistory {
  id: string;
  userId: string;
  type: 'deposit' | 'withdrawal' | 'buy_land' | 'buy_shop' | 'buy_product' | 'sell_product' | 'sell_land' | 'exchange';
  description: string;
  amountMT: number;
  amountBC: number;
  fee: number;
  status: 'pending' | 'completed' | 'failed';
  createdAt: string;
  reference?: string;
}
