/**
 * outfitCatalog — catálogo de itens vestíveis vendidos nas lojas do Blue World.
 * Itens oficiais (loja fundadora) + peças que usuários podem revender no Marketplace.
 * O item comprado equipa no avatar 3D em tempo real.
 */
import type { ClothingItem } from '../types/game';

export const OUTFIT_CATALOG: ClothingItem[] = [
  // ——— TOPS ———
  { id: 'top-camisa-cyan', name: 'Camisa Cyan Oficial', slot: 'top', color: '#0ea5e9', priceBC: 500, rarity: 'comum' },
  { id: 'top-blazer-ouro', name: 'Blazer Ouro Executive', slot: 'top', color: '#eab308', emissive: '#fef08a', priceBC: 4200, rarity: 'épico' },
  { id: 'top-style-neon', name: 'Jaqueta Neon Noturna', slot: 'top', color: '#d946ef', emissive: '#f0abfc', priceBC: 2600, rarity: 'raro' },
  // ——— CALÇAS ———
  { id: 'bot-calca-grafite', name: 'Calça Grafite Slim', slot: 'bottom', color: '#334155', priceBC: 350, rarity: 'comum' },
  { id: 'bot-calca-fresh', name: 'Calça Fresca Verde', slot: 'bottom', color: '#84cc16', priceBC: 800, rarity: 'raro' },
  // ——— SAPATOS ———
  { id: 'shoe-sneaker-pink', name: 'Sneakers Rosa Impacto', slot: 'shoes', color: '#f472b6', priceBC: 620, rarity: 'raro' },
  { id: 'shoe-office-black', name: 'Executivos Pretos', slot: 'shoes', color: '#0f172a', priceBC: 480, rarity: 'comum' },
  // ——— CHAPÉUS ———
  { id: 'hat-cap-bluewhite', name: 'Boné Bluewhite Corp', slot: 'hat', color: '#38bdf8', priceBC: 900, rarity: 'raro' },
  { id: 'hat-crown-founder', name: 'Coroa do Fundador', slot: 'hat', color: '#fcd34d', emissive: '#fde68a', priceBC: 15000, rarity: 'lendário' },
  // ——— ÓCULOS ———
  { id: 'glasses-classic', name: 'Óculos Clássicos', slot: 'glasses', color: '#1e293b', priceBC: 280, rarity: 'comum' },
  { id: 'glasses-aviator', name: 'Aviador Dourado', slot: 'glasses', color: '#fbbf24', emissive: '#fef08a', priceBC: 1450, rarity: 'raro' },
  { id: 'glasses-neon', name: 'Visor Neon Cyber', slot: 'glasses', color: '#22d3ee', emissive: '#67e8f9', priceBC: 3200, rarity: 'épico' },
];

export type EquippedOutfit = { top: string | null; bottom: string | null; shoes: string | null; hat: string | null; glasses: string | null };

export const DEFAULT_OUTFIT: EquippedOutfit = {
  top: 'top-camisa-cyan',
  bottom: 'bot-calca-grafite',
  shoes: 'shoe-office-black',
  hat: null,
  glasses: null,
};

/** Guarda itens comprados no localStorage para persistência imediata */
const WARDROBE_KEY = 'bw-wardrobe';
const EQUIPPED_KEY = 'bw-equipped';

export const loadWardrobeLocal = (): string[] => {
  try { return JSON.parse(localStorage.getItem(WARDROBE_KEY) || '[]'); } catch { return []; }
};
export const saveWardrobeLocal = (ids: string[]) => {
  try { localStorage.setItem(WARDROBE_KEY, JSON.stringify(ids)); } catch {}
};
export const loadEquippedLocal = (): EquippedOutfit => {
  try { return { ...DEFAULT_OUTFIT, ...JSON.parse(localStorage.getItem(EQUIPPED_KEY) || '{}') }; } catch { return DEFAULT_OUTFIT; }
};
export const saveEquippedLocal = (eq: EquippedOutfit) => {
  try { localStorage.setItem(EQUIPPED_KEY, JSON.stringify(eq)); } catch {}
};
