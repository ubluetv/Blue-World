import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import {
  CameraLevel,
  City,
  Plot,
  Building,
  BuildingType,
  NPC,
  TradeGood,
  TradeRoute,
  Law,
  ElectionCandidate,
  NewsArticle,
  PlayerStats,
  OfflineSummary,
  VirtualProduct,
  ClothingItem,
  ExchangeTransaction,
  UserAccount,
  UserLandPlot,
  UserTransactionHistory,
} from '../types/game';
import {
  INITIAL_CITIES,
  INITIAL_NPCS,
  INITIAL_PLAYER,
  INITIAL_LAWS,
  INITIAL_CANDIDATES,
  INITIAL_NEWS,
  TRADE_GOODS,
  INITIAL_TRADE_ROUTES,
} from '../data/initialData';
import { sound } from '../utils/audio';
import { worldApi } from '../utils/worldApi';
import { celebrate, worldBus } from '../game3d/worldBus';
import { OUTFIT_CATALOG, loadEquippedLocal, loadWardrobeLocal, saveEquippedLocal, saveWardrobeLocal } from '../game3d/outfitCatalog';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import {
  auth,
  loginWithGoogle,
  logoutUser,
  syncCitizenData,
  saveTransaction as saveTx,
  loadUserTransactions,
  db,
} from '../firebase';
import { authApi, type AuthUser, AuthApiError } from '../utils/authApi';
import { paymentsApi } from '../utils/paymentsApi';
import { apiUrl } from '../config/server';
import { blueMindCore } from '../ai/blue-mind';
import {
  MISSIONS,
  type Mission,
  type MissionState,
  initialMissionState,
  missionById,
  nextMissionId,
  PRESIDENCY_MIN_BALANCE,
  PRESIDENCY_MIN_REPUTATION,
} from '../game3d/missions';
import { AD_SLOT_CATALOG, INITIAL_CAMPAIGNS, type AdCampaign, type AdSlot } from '../data/adSlots';
import { cityEvents as seedEvents, type CityEvent } from '../data/cityEvents';
import {
  BASE_EXCHANGE_RATE,
  EXCHANGE_FEE,
  MIN_DEPOSIT_MT,
  MIN_WITHDRAW_BC,
  MARKET_FLUCTUATION,
  MARKET_RATE_MIN,
  MARKET_RATE_MAX,
} from '../config/economy';

interface FloatingCoin {
  id: string;
  text: string;
  x: number;
  y: number;
  color: string;
}

export type PhoneTab =
  | 'home'
  | 'messages'
  | 'calls'
  | 'friends'
  | 'profile'
  | 'browser'
  | 'store'
  | 'discover'
  | 'character';

/**
 * ID estável de visitante. Antes todos os visitantes usavam "BW-GUEST" e
 * apareciam como a mesma pessoa no multijogador e no telemóvel social.
 */
function stableGuestCitizenId(): string {
  try {
    const existing = localStorage.getItem('bw-guest-citizen-id');
    if (existing && existing.startsWith('BW-')) return existing;
    const id = `BW-GUEST-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    localStorage.setItem('bw-guest-citizen-id', id);
    return id;
  } catch {
    return `BW-GUEST-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  }
}

interface GameContextType {
  cameraLevel: CameraLevel;
  selectedCityId: string;
  selectedPlotId: string | null;
  activeModal: string;
  cities: City[];
  npcs: NPC[];
  tradeGoods: TradeGood[];
  tradeRoutes: TradeRoute[];
  laws: Law[];
  candidates: ElectionCandidate[];
  news: NewsArticle[];
  player: PlayerStats;
  inGameHour: number;
  inGameDay: number;
  isPaused: boolean;
  gameSpeed: number;
  floatingCoins: FloatingCoin[];
  offlineSummary: OfflineSummary | null;
  soundEnabled: boolean;
  isAiThinking: boolean;

  // Google Unique ID & Firebase Auth State
  currentUser: FirebaseUser | null;
  citizenId: string;
  userEmail: string | null;
  isGoogleAuthenticated: boolean;
  isAdminFounder: boolean;
  signInGoogle: () => Promise<boolean>;
  signOutGoogle: () => Promise<void>;

  // Conta Blue World (email + palavra-passe ou Google)
  authUser: AuthUser | null;
  authToken: string | null;
  authReady: boolean;
  isAuthenticated: boolean;
  authError: string;
  signInEmail: (email: string, password: string) => Promise<boolean>;
  registerEmail: (email: string, password: string, name: string) => Promise<boolean>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<boolean>;
  clearAuthError: () => void;

  // Founder & Admin Powers for Genesis Wine (Bluewhite Corporation)
  grantFounderTreasury: () => void;
  unlockAllPlotsForBluewhite: () => void;
  grantReward: (amount: number, rep?: number) => void;
  setSimulationHour: (hour: number) => void;
  resetPositionTrigger: number;
  triggerPositionReset: () => void;

  // Actions
  setCameraLevel: (level: CameraLevel) => void;
  selectCity: (cityId: string) => void;
  selectPlot: (plotId: string | null) => void;
  setActiveModal: (modal: string) => void;
  togglePause: () => void;
  setGameSpeed: (speed: number) => void;
  toggleSound: () => void;
  triggerCoinSound: () => void;

  // Property & Empire Actions
  buyPlot: (plotId: string) => Promise<boolean>;
  constructBuilding: (plotId: string, type: BuildingType, name: string) => Promise<boolean>;
  upgradeBuilding: (plotId: string) => boolean;
  adjustBuildingSettings: (plotId: string, unitPrice: number, marketingLevel: number) => void;
  hireNpc: (plotId: string, npcId: string, role: string) => boolean;
  fireNpc: (plotId: string, npcId: string) => void;
  restockBuilding: (plotId: string) => boolean;
  collectDirectProfits: (plotId: string) => number;

  // Government & Politics Actions
  registerForElection: (slogan: string, proposals: string[]) => boolean;
  voteInElection: (candidateId: string) => void;
  toggleLaw: (lawId: string) => void;
  updateCityTaxes: (cityId: string, commercialTax: number, propertyTax: number) => void;

  // Trade & Logistics Actions
  createTradeRoute: (fromCityId: string, toCityId: string, goodId: string, volume: number, transportType: 'caminhao' | 'navio' | 'trem_maglev') => boolean;
  removeTradeRoute: (routeId: string) => void;

  // Persistent Offline Simulation
  simulateOfflineProgress: (hours: number) => OfflineSummary;
  clearOfflineSummary: () => void;

  // Blue Mind AI query
  askBlueMind: (prompt: string, type?: string) => Promise<string>;

  // Real-world economy & marketplace
  virtualProducts: VirtualProduct[];
  exchangeTransactions: ExchangeTransaction[];
  exchangeRate: number; // MT per 1 Blue Coin (base)
  marketExchangeRate: number; // Flutuante: MT por BC
  userAccount: UserAccount | null;
  userLands: UserLandPlot[];
  userTransactions: UserTransactionHistory[];
  isUserRegistered: boolean;
  depositMT: (amountMT: number) => boolean;
  withdrawMT: (amountBC: number) => boolean;
  /** Relê a carteira autoritativa do servidor (após depósito/saque). */
  refreshWallet: () => Promise<boolean>;
  listProduct: (name: string, description: string, category: VirtualProduct['category'], priceBC: number, stock: number) => boolean;
  buyProduct: (productId: string, quantity: number) => boolean;
  removeProduct: (productId: string) => void;
  registerUser: (email: string, name: string, phone?: string, city?: string) => Promise<boolean>;
  buyLandWithMT: (cityId: string, plotId: string, sizeMt: number) => boolean;
  buyShopWithMT: (cityId: string, plotId: string, buildingType: BuildingType, shopName: string) => boolean;
  sellLandWithMT: (landId: string) => boolean;
  loadUserData: () => Promise<void>;
  // Loja de roupas / avatar equipável
  buyOutfitItem: (itemId: string) => boolean;
  equipOutfitItem: (itemId: string) => boolean;
  sellOutfitItem: (itemId: string, priceBC: number) => boolean;
  // Gasto genérico (construir, táxi, empregos…)
  spendBC: (amount: number, reason?: string) => boolean;

  // ——— Missões / GPS ———
  missionState: MissionState;
  currentMission: Mission | null;
  currentObjective: Mission['objectives'][number] | null;
  advanceMission: (actionDone?: string) => void;
  /** regista uma ação do jogador para validar objetivos (accept_job, buy_land…) */
  markMissionAction: (action: string) => void;

  // ——— Espaços de anúncio (Google Ads do Blue World) ———
  adCampaigns: AdCampaign[];
  adSlots: AdSlot[];
  addAdCampaign: (campaign: AdCampaign) => boolean;
  toggleCampaign: (campaignId: string) => void;

  // ——— Eventos da cidade ———
  cityEvents: CityEvent[];
  joinedEvents: string[];
  joinEvent: (eventId: string) => boolean;

  // ——— Candidatura à presidência ———
  presidencyEligible: boolean;
  presidencyRequirement: { balance: number; reputation: number };

  // ——— Telemóvel Blue World ———
  phoneOpen: boolean;
  phoneTab: PhoneTab;
  phoneContactId: string | null;
  openPhone: (tab?: PhoneTab, contactId?: string | null) => void;
  closePhone: () => void;
}

const GameContext = createContext<GameContextType | undefined>(undefined);

export const GameProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [cameraLevel, setCameraLevel] = useState<CameraLevel>('GAME_3D');
  const [selectedCityId, setSelectedCityId] = useState<string>('blue-city');
  const [selectedPlotId, setSelectedPlotId] = useState<string | null>('bc-plot-03');
  const [activeModal, setActiveModal] = useState<string>('none');

  const [cities, setCities] = useState<City[]>(INITIAL_CITIES);
  const [npcs, setNpcs] = useState<NPC[]>(INITIAL_NPCS);
  const [tradeGoods] = useState<TradeGood[]>(TRADE_GOODS);
  const [tradeRoutes, setTradeRoutes] = useState<TradeRoute[]>(INITIAL_TRADE_ROUTES);
  const [laws, setLaws] = useState<Law[]>(INITIAL_LAWS);
  const [candidates, setCandidates] = useState<ElectionCandidate[]>(INITIAL_CANDIDATES);
  const [news, setNews] = useState<NewsArticle[]>(INITIAL_NEWS);
  const [player, setPlayer] = useState<PlayerStats>(INITIAL_PLAYER);
  const [virtualProducts, setVirtualProducts] = useState<VirtualProduct[]>([]);
  const [exchangeTransactions, setExchangeTransactions] = useState<ExchangeTransaction[]>([]);
  const [exchangeRate] = useState<number>(BASE_EXCHANGE_RATE); // 1 MT = 10 Blue Coins
  const [userAccount, setUserAccount] = useState<UserAccount | null>(null);
  const [userLands, setUserLands] = useState<UserLandPlot[]>([]);
  const [userTransactions, setUserTransactions] = useState<UserTransactionHistory[]>([]);
  const [isUserRegistered, setIsUserRegistered] = useState<boolean>(false);
  const [marketExchangeRate, setMarketExchangeRate] = useState<number>(BASE_EXCHANGE_RATE); // Flutuante: MT por BC

  // Firebase Google Auth & Unique cidadão ID State
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [citizenId, setCitizenId] = useState<string>(() => stableGuestCitizenId());
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [resetPositionTrigger, setResetPositionTrigger] = useState<number>(0);

  // Telemóvel Blue World (mensagens, chamadas e amigos)
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [phoneTab, setPhoneTab] = useState<PhoneTab>('home');
  const [phoneContactId, setPhoneContactId] = useState<string | null>(null);

  const openPhone = (tab: PhoneTab = 'home', contactId: string | null = null) => {
    setPhoneTab(tab);
    setPhoneContactId(contactId);
    setPhoneOpen(true);
    sound.playChime();
  };

  const closePhone = () => {
    setPhoneOpen(false);
    setPhoneContactId(null);
  };

  // Conta Blue World (email ou Google) — sessão persistente no servidor
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(() => authApi.getToken());
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState('');
  const googleResolver = useRef<((ok: boolean) => void) | null>(null);

  const isAdminFounder =
    player.isFounder === true ||
    (userEmail ? userEmail.toLowerCase().trim() === 'ocerebro936@gmail.com' : false);

  /** Aplica uma conta autenticada ao estado do jogo. */
  const applyAuthUser = (user: AuthUser, token: string | null) => {
    setAuthUser(user);
    setAuthToken(token);
    authApi.setToken(token);
    setUserEmail(user.email);
    setCitizenId(user.citizenId);
    setIsUserRegistered(true);
    setUserAccount((prev) => ({
      uid: user.id,
      email: user.email,
      name: user.name,
      phone: prev?.phone || '',
      city: prev?.city || 'blue-city',
      citizenId: user.citizenId,
      blueCoins: user.game?.blueCoins ?? prev?.blueCoins ?? player.blueCoins,
      realBalanceMT: prev?.realBalanceMT ?? player.realBalanceMT,
      landsOwned: prev?.landsOwned || [],
      shopsOwned: prev?.shopsOwned || [],
      createdAt: user.createdAt,
      lastLogin: user.lastLoginAt,
      isVerified: true,
    }));
    setPlayer((prev) => ({
      ...prev,
      id: user.id,
      citizenId: user.citizenId,
      email: user.email,
      name: user.name,
      avatar: user.photoURL || prev.avatar,
      blueCoins: user.game?.blueCoins ?? prev.blueCoins,
      reputation: user.game?.reputation ?? prev.reputation,
      totalEarned: user.game?.totalEarned ?? prev.totalEarned,
      totalTaxesPaid: user.game?.totalTaxesPaid ?? prev.totalTaxesPaid,
      productsSold: user.game?.productsSold ?? prev.productsSold,
    }));
  };

  const triggerPositionReset = () => {
    sound.playChime();
    setResetPositionTrigger((prev) => prev + 1);
  };

  const grantFounderTreasury = () => {
    sound.playCoin();
    setPlayer((prev) => ({
      ...prev,
      blueCoins: prev.blueCoins + 1000000,
      totalEarned: prev.totalEarned + 1000000,
    }));
  };

  const grantReward = (amount: number, rep: number = 0) => {
    sound.playCoin();
    setPlayer((prev) => ({
      ...prev,
      blueCoins: prev.blueCoins + amount,
      totalEarned: prev.totalEarned + amount,
      reputation: prev.reputation + rep,
    }));
    spawnFloatingCash(`+${amount.toLocaleString()} BC Recompensa!`, 50, 30, '#f59e0b');
  };

  const unlockAllPlotsForBluewhite = () => {
    sound.playChime();
    setCities((prev) =>
      prev.map((c) => ({
        ...c,
        plots: c.plots.map((p) => {
          if (p.id === 'bc-plot-04') return p; // Keep public palace
          return {
            ...p,
            owner: 'player' as const,
          };
        }),
      }))
    );
  };

  const setSimulationHour = (hour: number) => {
    sound.playClick();
    setInGameHour(hour % 24);
  };

  // Restaura a sessão guardada (email ou Google) ao abrir o jogo
  useEffect(() => {
    let cancelled = false;
    const token = authApi.getToken();
    if (!token) {
      setAuthReady(true);
      return;
    }
    authApi
      .me(token)
      .then(({ user }) => {
        if (!cancelled) applyAuthUser(user, token);
      })
      .catch(() => {
        if (!cancelled) authApi.setToken(null);
      })
      .finally(() => {
        if (!cancelled) setAuthReady(true);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Firebase é usado apenas como identidade Google; a sessão do jogo é nossa.
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setCurrentUser(fbUser);
      if (!fbUser) return;
      // Se já existe uma sessão Blue World (email ou Google), não substituir
      if (authApi.getToken()) return;
      try {
        const idToken = await fbUser.getIdToken();
        const { token, user } = await authApi.google(idToken);
        applyAuthUser(user, token);
        setAuthError('');
        googleResolver.current?.(true);
        googleResolver.current = null;
      } catch (err: any) {
        console.error('Google login no servidor falhou:', err);
        setAuthError(err?.message || 'Não foi possível entrar com Google.');
        googleResolver.current?.(false);
        googleResolver.current = null;
      }
    });
    return () => unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const signInGoogle = async (): Promise<boolean> => {
    if (authUser) return true;
    setAuthError('');
    try {
      sound.playClick();
      const result = new Promise<boolean>((resolve) => {
        googleResolver.current = resolve;
      });
      await loginWithGoogle();
      const ok = await Promise.race([
        result,
        new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 15000)),
      ]);
      if (!ok) {
        googleResolver.current = null;
        setAuthError((prev) => prev || 'Não foi possível concluir a entrada com Google. Tenta novamente.');
      }
      return ok;
    } catch (err: any) {
      console.error('Google Sign-In failed:', err);
      googleResolver.current = null;
      setAuthError(
        err?.code === 'auth/popup-blocked'
          ? 'O navegador bloqueou a janela do Google. Permite pop-ups e tenta novamente.'
          : 'Não foi possível entrar com Google. Tenta novamente ou usa o email.'
      );
      return false;
    }
  };

  const signInEmail = async (email: string, password: string): Promise<boolean> => {
    setAuthError('');
    try {
      const { token, user } = await authApi.login(email.trim(), password);
      applyAuthUser(user, token);
      sound.playChime();
      return true;
    } catch (err: any) {
      setAuthError(
        err instanceof AuthApiError ? err.message : 'Não foi possível entrar. Tenta novamente.'
      );
      return false;
    }
  };

  const registerEmail = async (
    email: string,
    password: string,
    name: string
  ): Promise<boolean> => {
    setAuthError('');
    try {
      const { token, user } = await authApi.register(email.trim(), password, name.trim());
      applyAuthUser(user, token);
      sound.playChime();
      // A conta nova começa com o saldo atual do jogador (500 BC)
      authApi
        .saveState(token, {
          blueCoins: player.blueCoins,
          reputation: player.reputation,
          totalEarned: player.totalEarned,
          totalTaxesPaid: player.totalTaxesPaid,
          productsSold: player.productsSold,
        })
        .catch(() => {});
      return true;
    } catch (err: any) {
      setAuthError(
        err instanceof AuthApiError ? err.message : 'Não foi possível criar a conta. Tenta novamente.'
      );
      return false;
    }
  };

  const changePassword = async (
    currentPassword: string,
    newPassword: string
  ): Promise<boolean> => {
    if (!authToken) {
      setAuthError('Entra na tua conta primeiro.');
      return false;
    }
    setAuthError('');
    try {
      await authApi.changePassword(authToken, currentPassword, newPassword);
      sound.playChime();
      return true;
    } catch (err: any) {
      setAuthError(
        err instanceof AuthApiError ? err.message : 'Não foi possível alterar a palavra-passe.'
      );
      return false;
    }
  };

  const clearAuthError = () => setAuthError('');

  const signOutGoogle = async () => {
    try {
      sound.playClick();
      await authApi.logout(authToken).catch(() => {});
      authApi.setToken(null);
      setAuthUser(null);
      setAuthToken(null);
      setUserEmail(null);
      setCitizenId(stableGuestCitizenId());
      setIsUserRegistered(false);
      setUserAccount(null);
      setAuthError('');
      await logoutUser().catch(() => {});
    } catch (err) {
      console.error('Logout failed:', err);
    }
  };

  // Guarda o progresso essencial na conta (carteira/reputação)
  useEffect(() => {
    if (!authToken || !authUser) return;
    const timer = setTimeout(() => {
      authApi
        .saveState(authToken, {
          blueCoins: player.blueCoins,
          reputation: player.reputation,
          totalEarned: player.totalEarned,
          totalTaxesPaid: player.totalTaxesPaid,
          productsSold: player.productsSold,
        })
        .catch(() => {});
    }, 3500);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    authToken,
    authUser,
    player.blueCoins,
    player.reputation,
    player.totalEarned,
    player.totalTaxesPaid,
    player.productsSold,
  ]);

  // Carrega o estado autoritativo do mundo (carteira + terrenos) ao entrar na conta.
  useEffect(() => {
    if (!authToken || !authUser) return;
    let cancelled = false;
    worldApi
      .me(authToken)
      .then((data) => {
        if (cancelled) return;
        setPlayer((prev) => ({
          ...prev,
          blueCoins: data.wallet.blueCoins,
          reputation: data.wallet.reputation,
        }));
        setCities((prev) =>
          prev.map((city) => {
            const owned = data.plots.filter((p) => p.cityId === city.id);
            if (!owned.length) return city;
            return {
              ...city,
              plots: city.plots.map((p) => {
                const match = owned.find((o) => o.id === p.id);
                if (!match) return p;
                return {
                  ...p,
                  owner: (match.ownerKind === 'player' ? 'player' : p.owner) as typeof p.owner,
                  building: (match.building || p.building) as typeof p.building,
                };
              }),
            };
          })
        );
      })
      .catch(() => {
        // Sem ligação, o estado local continua a funcionar.
      });
    return () => {
      cancelled = true;
    };
  }, [authToken, authUser]);

  /** Relê a carteira do servidor — usada após depósitos/saques confirmados. */
  const refreshWallet = async (): Promise<boolean> => {
    if (!authToken) return false;
    try {
      const data = await worldApi.me(authToken);
      setPlayer((prev) => ({
        ...prev,
        blueCoins: data.wallet.blueCoins,
        reputation: data.wallet.reputation,
      }));
      return true;
    } catch {
      return false;
    }
  };

  // Regresso do PayPal: captura a ordem e atualiza a carteira.
  useEffect(() => {
    if (!authToken) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('paypal') !== 'success') return;
    const reference = params.get('ref');
    if (!reference) return;
    let cancelled = false;
    paymentsApi
      .capture(authToken, reference)
      .then(async (res) => {
        if (cancelled || !res?.order) return;
        await refreshWallet();
        sound.playCoin();
        celebrate('Depósito confirmado', `+${res.order.amountBC.toLocaleString('pt-PT')} BC na tua carteira`);
      })
      .catch(() => {
        // O webhook pode ainda estar a caminho; o polling do modal resolve.
      })
      .finally(() => {
        try {
          const url = new URL(window.location.href);
          url.searchParams.delete('paypal');
          url.searchParams.delete('ref');
          window.history.replaceState({}, '', url.pathname + url.search + url.hash);
        } catch {}
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authToken]);

  // Sync state to cloud when logged in
  useEffect(() => {
    if (currentUser) {
      syncCitizenData(currentUser.uid, {
        blueCoins: player.blueCoins,
        reputation: player.reputation,
        totalEarned: player.totalEarned,
        totalTaxesPaid: player.totalTaxesPaid,
        productsSold: player.productsSold,
      });
    }
  }, [player.blueCoins, player.reputation, currentUser]);

  const [inGameHour, setInGameHour] = useState<number>(10);
  const [inGameDay, setInGameDay] = useState<number>(14);

  // ——— Missões / GPS ———
  const [missionState, setMissionState] = useState<MissionState>(() => {
    try {
      const saved = localStorage.getItem('bw-missions');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.currentId) return parsed as MissionState;
      }
    } catch {}
    return initialMissionState();
  });
  const [missionActions, setMissionActions] = useState<string[]>([]);

  // ——— Espaços de anúncio ———
  const [adCampaigns, setAdCampaigns] = useState<AdCampaign[]>(INITIAL_CAMPAIGNS);

  // ——— Eventos da cidade ———
  const [cityEvents, setCityEvents] = useState<CityEvent[]>(seedEvents);
  const [joinedEvents, setJoinedEvents] = useState<string[]>([]);

  const currentMission = missionById(missionState.currentId) || MISSIONS[0];
  const currentObjective = currentMission?.objectives[missionState.objectiveIndex] || null;
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [gameSpeed, setGameSpeed] = useState<number>(1);
  const [floatingCoins, setFloatingCoins] = useState<FloatingCoin[]>([]);
  const [offlineSummary, setOfflineSummary] = useState<OfflineSummary | null>(null);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [isAiThinking, setIsAiThinking] = useState<boolean>(false);

  const hourRef = useRef(inGameHour);
  hourRef.current = inGameHour;
  const playerNameRef = useRef(player.name);
  playerNameRef.current = player.name;
  const playerIdRef = useRef(player.id);
  playerIdRef.current = player.id;

  const toggleSound = () => {
    sound.enabled = !soundEnabled;
    setSoundEnabled(!soundEnabled);
  };

  const triggerCoinSound = () => {
    sound.playCoin();
  };

  const togglePause = () => {
    sound.playClick();
    setIsPaused((prev) => !prev);
  };

  const selectCity = (cityId: string) => {
    sound.playClick();
    setSelectedCityId(cityId);
    setSelectedPlotId(null);
  };

  const selectPlot = (plotId: string | null) => {
    sound.playClick();
    setSelectedPlotId(plotId);
  };

  const spawnFloatingCash = (text: string, x: number = 50, y: number = 50, color: string = '#38bdf8') => {
    const id = Math.random().toString(36).substring(7);
    setFloatingCoins((prev) => [...prev, { id, text, x, y, color }]);
    // Celebração brilhante em conquistas, dinheiro e compras.
    if (/conclu|ganho|ganh|compr|constru|recorde|missão|missao|recompensa|upgrade|adquir/i.test(text)) {
      celebrate(text.slice(0, 32), color, 2.6);
    }
    setTimeout(() => {
      setFloatingCoins((prev) => prev.filter((item) => item.id !== id));
    }, 1800);
  };

  // Main Persistent World Simulation Loop
  useEffect(() => {
    if (isPaused) return;

    // Ciclo lento: 14 s por hora de jogo em 1x (≈5,6 min por dia).
    // O dia demora a passar e a noite chega gradualmente, sem saltos.
    const intervalTime = Math.max(2500, 14000 / gameSpeed);
    const timer = setInterval(() => {
      // Advance Game Hour
      setInGameHour((prevHour) => {
        const nextHour = (prevHour + 1) % 24;
        if (nextHour === 0) {
          setInGameDay((d) => d + 1);
        }
        return nextHour;
      });

      const currentHour = (hourRef.current + 1) % 24;

      // 1. Simulate NPC Routines & Dynamic Behavior
      setNpcs((prevNpcs) =>
        prevNpcs.map((npc) => {
          let newRoutine = npc.routine;
          let newAction = npc.currentAction;
          let walletDelta = 0;

          if (currentHour >= 6 && currentHour < 8) {
            newRoutine = 'commute';
            newAction = 'Deslocando-se para o trabalho pelo transporte público';
          } else if (currentHour >= 8 && currentHour < 18) {
            newRoutine = 'work';
            newAction = `Trabalhando em sua função de ${npc.profession}`;
            // NPCs earn salary increment per work shift
            walletDelta += Math.round(npc.salary / 24);
          } else if (currentHour >= 18 && currentHour < 22) {
            newRoutine = 'shop';
            newAction = 'Frequentando restaurantes e lojas de conveniência';
            // NPCs spend money on food & goods
            const spend = Math.min(npc.wallet, Math.round(25 + Math.random() * 40));
            walletDelta -= spend;
          } else {
            newRoutine = 'home';
            newAction = 'Descansando em sua residência particular';
          }

          return {
            ...npc,
            routine: newRoutine,
            currentAction: newAction,
            wallet: Math.max(200, npc.wallet + walletDelta),
            needs: {
              hunger: Math.min(100, Math.max(10, npc.needs.hunger + (newRoutine === 'shop' ? -35 : 4))),
              energy: Math.min(100, Math.max(10, npc.needs.energy + (newRoutine === 'home' ? 12 : -3))),
              happiness: Math.min(100, Math.max(10, npc.needs.happiness + (newRoutine === 'shop' ? 5 : -1))),
              ambition: npc.needs.ambition,
            },
          };
        })
      );

      // 2. Simulate Player Businesses Economy, Sales & Taxes
      setCities((prevCities) => {
        let totalCyclePlayerRevenue = 0;
        let totalCyclePlayerExpenses = 0;
        let totalCyclePlayerTax = 0;
        let totalCycleSold = 0;

        const updatedCities = prevCities.map((city) => {
          let cityRevenueCollected = 0;

          const updatedPlots = city.plots.map((plot) => {
            if (!plot.building || plot.owner !== 'player') return plot;

            const b = plot.building;
            // Demand is higher in active daytime & evening hours
            const isPeakHour = currentHour >= 11 && currentHour <= 21;
            const customerBase = isPeakHour ? Math.floor(b.customerCapacity * (0.5 + Math.random() * 0.5)) : Math.floor(b.customerCapacity * 0.2);

            // Customers buy if stock available
            const soldUnits = Math.min(b.stock, Math.floor(customerBase * (0.8 + b.marketingLevel * 0.2)));
            const revenue = soldUnits * b.unitPrice;
            const expenses = Math.round(b.dailyExpenses / 24) + b.employees.reduce((acc, emp) => acc + Math.round(emp.wage / 24), 0);
            const cityTax = Math.round((revenue * city.commercialTaxRate) / 100);

            totalCyclePlayerRevenue += revenue;
            totalCyclePlayerExpenses += expenses;
            totalCyclePlayerTax += cityTax;
            totalCycleSold += soldUnits;
            cityRevenueCollected += cityTax;

            const newStock = Math.max(0, b.stock - soldUnits);

            return {
              ...plot,
              building: {
                ...b,
                dailyRevenue: Math.round(b.dailyRevenue * 0.95 + revenue),
                currentCustomers: customerBase,
                stock: newStock,
                totalSold: b.totalSold + soldUnits,
              },
            };
          });

          return {
            ...city,
            treasury: city.treasury + cityRevenueCollected,
            plots: updatedPlots,
          };
        });

        // 3. Trade Route automated profits (só as rotas do próprio jogador)
        let tradeProfit = 0;
        tradeRoutes.forEach((route) => {
          if (route.active && route.ownerId === playerIdRef.current) {
            tradeProfit += Math.round(route.profitPerCycle / 6);
          }
        });

        // 3.5 Salário do emprego ativo (pago nas horas de trabalho)
        let salaryIncome = 0;
        if (currentHour >= 8 && currentHour < 20) {
          try {
            const savedJobs = JSON.parse(localStorage.getItem('bw-jobs') || '[]');
            const held = savedJobs.find((j: any) => j.takenBy && j.takenBy === playerNameRef.current);
            if (held) salaryIncome = Math.max(0, Math.round(Number(held.salary) || 0));
          } catch {}
        }

        // Update player finances
        const netCycleChange = totalCyclePlayerRevenue - totalCyclePlayerExpenses - totalCyclePlayerTax + tradeProfit + salaryIncome;
        if (netCycleChange !== 0 || totalCycleSold > 0) {
          setPlayer((prevPlayer) => {
            const newCoins = prevPlayer.blueCoins + netCycleChange;
            return {
              ...prevPlayer,
              blueCoins: Math.max(0, newCoins),
              totalEarned: prevPlayer.totalEarned + Math.max(0, totalCyclePlayerRevenue + tradeProfit + salaryIncome),
              totalTaxesPaid: prevPlayer.totalTaxesPaid + totalCyclePlayerTax,
              productsSold: prevPlayer.productsSold + totalCycleSold,
            };
          });

          if (netCycleChange > 0 && Math.random() > 0.4) {
            spawnFloatingCash(`+${netCycleChange.toLocaleString()} BC`);
          }
        }

        return updatedCities;
      });

      // 4. Occasional Dynamic News Trigger
      if (Math.random() < 0.1) {
        const proceduralHeadlines = [
          {
            title: 'Índice de Consumo em Alta em Blue City',
            summary: 'Pesquisa aponta que comerciantes que mantêm estoque elevado registraram crescimento de dois dígitos.',
            category: 'Economia' as const,
            impact: '+10% margem de vendas para restaurantes e mercados',
          },
          {
            title: 'Frota de Logística de Blue Industrial Ganha Autonomia',
            summary: 'Novos caminhões de entrega rápida reduziram o tempo de despacho para os distritos centrais.',
            category: 'Comércio' as const,
            impact: 'Custos de frete intermunicipal reduzidos',
          },
          {
            title: 'Sindicato dos NPCs de Blue City Elogia Empresas Exemplares',
            summary: 'Trabalhadores reportam satisfação recorde em empresas geridas por investidores conscientes.',
            category: 'Sociedade' as const,
            impact: '+5 Pontos de Reputação Geral',
          },
        ];
        const randomNews = proceduralHeadlines[Math.floor(Math.random() * proceduralHeadlines.length)];
        const newArticle: NewsArticle = {
          id: `news-${Date.now()}`,
          ...randomNews,
          timestamp: `Hoje, ${currentHour.toString().padStart(2, '0')}:00`,
        };
        setNews((prev) => [newArticle, ...prev.slice(0, 8)]);
      }
    }, intervalTime);

    return () => clearInterval(timer);
  }, [isPaused, gameSpeed, tradeRoutes]);

  // Actions Implementations

  const buyPlot = async (plotId: string): Promise<boolean> => {
    // Com conta autenticada, a compra é atómica no servidor (fonte de verdade).
    if (authToken && authUser) {
      try {
        const res = await worldApi.buyLand(authToken, plotId);
        if (!res.ok) {
          setAuthError(res.message || 'Não foi possível comprar o terreno.');
          return false;
        }
        const { plot, wallet } = res;
        sound.playCashRegister();
        setPlayer((prev) => ({ ...prev, blueCoins: wallet.blueCoins, reputation: wallet.reputation }));
        setCities((prev) =>
          prev.map((city) =>
            city.id === plot.cityId
              ? { ...city, plots: city.plots.map((p) => (p.id === plot.id ? { ...p, owner: 'player' as const } : p)) }
              : city
          )
        );
        spawnFloatingCash(`Terreno Adquirido! -${plot.price.toLocaleString()} BC`, 50, 45, '#38bdf8');
        return true;
      } catch (err: any) {
        setAuthError(err.message || 'Falha ao comprar terreno.');
        return false;
      }
    }
    // Visitante / sem ligação: estado local imediato.
    let success = false;
    setCities((prevCities) => {
      return prevCities.map((city) => {
        const plot = city.plots.find((p) => p.id === plotId);
        if (plot && plot.owner === null) {
          if (player.blueCoins >= plot.price) {
            sound.playCashRegister();
            setPlayer((prev) => ({
              ...prev,
              blueCoins: prev.blueCoins - plot.price,
              reputation: prev.reputation + 4,
            }));
            spawnFloatingCash(`Terreno Adquirido! -${plot.price.toLocaleString()} BC`, 50, 45, '#38bdf8');
            success = true;
            return {
              ...city,
              plots: city.plots.map((p) => (p.id === plotId ? { ...p, owner: 'player' } : p)),
            };
          }
        }
        return city;
      });
    });
    return success;
  };

  const constructBuilding = async (
    plotId: string,
    type: BuildingType,
    name: string
  ): Promise<boolean> => {
    const buildCosts: Record<BuildingType, number> = {
      restaurant: 35000,
      market: 42000,
      factory: 65000,
      bank: 85000,
      hotel: 75000,
      residence: 48000,
      farm: 32000,
      nightclub: 55000,
      hospital: 90000,
      arena: 110000,
      church: 120000,
    };
    const cost = buildCosts[type] || 40000;

    // Com conta autenticada, a construção é atómica no servidor.
    if (authToken && authUser) {
      try {
        const res = await worldApi.buildOnPlot(authToken, plotId, type, name || '');
        if (!res.ok) {
          setAuthError(res.message || 'Não foi possível construir.');
          return false;
        }
        const { plot, wallet, building } = res;
        sound.playBuild();
        setPlayer((prev) => ({ ...prev, blueCoins: wallet.blueCoins, reputation: wallet.reputation }));
        setCities((prev) =>
          prev.map((city) =>
            city.id === plot.cityId
              ? { ...city, plots: city.plots.map((p) => (p.id === plot.id ? { ...p, building } : p)) }
              : city
          )
        );
        spawnFloatingCash(`Edifício Construído! -${cost.toLocaleString()} BC`, 50, 50, '#10b981');
        return true;
      } catch (err: any) {
        setAuthError(err.message || 'Falha ao construir.');
        return false;
      }
    }

    if (player.blueCoins < cost) return false;

    sound.playBuild();
    setPlayer((prev) => ({
      ...prev,
      blueCoins: prev.blueCoins - cost,
      reputation: prev.reputation + 8,
    }));
    spawnFloatingCash(`Edifício Construído! -${cost.toLocaleString()} BC`, 50, 50, '#10b981');

    const interiorTypeMap: Record<BuildingType, 'market' | 'restaurant' | 'factory' | 'bank' | 'hotel' | 'church' | 'default'> = {
      market: 'market',
      restaurant: 'restaurant',
      factory: 'factory',
      bank: 'bank',
      hotel: 'hotel',
      residence: 'default',
      farm: 'default',
      nightclub: 'restaurant',
      hospital: 'default',
      arena: 'default',
      church: 'church',
    };

    const newBuilding: Building = {
      id: `bld-user-${Date.now()}`,
      name: name || `Empreendimento Blue`,
      type,
      tier: 1,
      employees: [],
      maxEmployees: 4,
      dailyRevenue: 0,
      dailyExpenses: 800,
      customerCapacity: 50,
      currentCustomers: 0,
      productName: type === 'restaurant' ? 'Pratos & Bebidas Gourmet' : type === 'market' ? 'Alimentos & Eletrônicos' : 'Produtos Manufaturados',
      unitPrice: type === 'restaurant' ? 65 : type === 'market' ? 38 : 150,
      stock: 100,
      maxStock: 200,
      supplierCityId: 'blue-city',
      marketingLevel: 1,
      satisfactionRating: 4.5,
      totalSold: 0,
      decorLevel: 1,
      interiorType: interiorTypeMap[type] || 'default',
    };

    setCities((prevCities) =>
      prevCities.map((city) => ({
        ...city,
        plots: city.plots.map((p) => (p.id === plotId ? { ...p, building: newBuilding } : p)),
      }))
    );

    return true;
  };

  const upgradeBuilding = (plotId: string): boolean => {
    let success = false;
    setCities((prevCities) =>
      prevCities.map((city) => ({
        ...city,
        plots: city.plots.map((p) => {
          if (p.id === plotId && p.building && p.owner === 'player') {
            const upgradeCost = p.building.tier * 25000;
            if (player.blueCoins >= upgradeCost && p.building.tier < 4) {
              sound.playBuild();
              setPlayer((prev) => ({
                ...prev,
                blueCoins: prev.blueCoins - upgradeCost,
                reputation: prev.reputation + 6,
              }));
              spawnFloatingCash(`Upgrade Tier ${p.building.tier + 1}! -${upgradeCost.toLocaleString()} BC`, 50, 48, '#a855f7');
              success = true;
              return {
                ...p,
                building: {
                  ...p.building,
                  tier: p.building.tier + 1,
                  customerCapacity: Math.round(p.building.customerCapacity * 1.5),
                  maxEmployees: p.building.maxEmployees + 2,
                  maxStock: Math.round(p.building.maxStock * 1.6),
                  satisfactionRating: Math.min(5, p.building.satisfactionRating + 0.2),
                },
              };
            }
          }
          return p;
        }),
      }))
    );
    return success;
  };

  const adjustBuildingSettings = (plotId: string, unitPrice: number, marketingLevel: number) => {
    sound.playClick();
    setCities((prevCities) =>
      prevCities.map((city) => ({
        ...city,
        plots: city.plots.map((p) => {
          if (p.id === plotId && p.building && p.owner === 'player') {
            return {
              ...p,
              building: {
                ...p.building,
                unitPrice,
                marketingLevel,
                dailyExpenses: Math.round(p.building.dailyExpenses * (1 + marketingLevel * 0.1)),
              },
            };
          }
          return p;
        }),
      }))
    );
  };

  const hireNpc = (plotId: string, npcId: string, role: string): boolean => {
    const candidateNpc = npcs.find((n) => n.id === npcId);
    if (!candidateNpc) return false;

    let success = false;
    setCities((prevCities) =>
      prevCities.map((city) => ({
        ...city,
        plots: city.plots.map((p) => {
          if (p.id === plotId && p.building && p.owner === 'player') {
            if (p.building.employees.length < p.building.maxEmployees) {
              sound.playClick();
              success = true;
              const wage = Math.round(candidateNpc.salary / 24);
              const newEmployees = [
                ...p.building.employees,
                {
                  npcId: candidateNpc.id,
                  name: candidateNpc.name,
                  role,
                  wage,
                  productivity: 1.1 + Math.random() * 0.3,
                },
              ];
              return {
                ...p,
                building: {
                  ...p.building,
                  employees: newEmployees,
                },
              };
            }
          }
          return p;
        }),
      }))
    );

    if (success) {
      setNpcs((prev) =>
        prev.map((n) => (n.id === npcId ? { ...n, workplacePlotId: plotId, opinionOnPlayer: n.opinionOnPlayer + 15 } : n))
      );
      spawnFloatingCash(`${candidateNpc.name} Contratado!`, 50, 40, '#22c55e');
    }

    return success;
  };

  const fireNpc = (plotId: string, npcId: string) => {
    sound.playClick();
    setCities((prevCities) =>
      prevCities.map((city) => ({
        ...city,
        plots: city.plots.map((p) => {
          if (p.id === plotId && p.building && p.owner === 'player') {
            return {
              ...p,
              building: {
                ...p.building,
                employees: p.building.employees.filter((emp) => emp.npcId !== npcId),
              },
            };
          }
          return p;
        }),
      }))
    );
    setNpcs((prev) =>
      prev.map((n) => (n.id === npcId ? { ...n, workplacePlotId: undefined, opinionOnPlayer: n.opinionOnPlayer - 20 } : n))
    );
  };

  const restockBuilding = (plotId: string): boolean => {
    let success = false;
    setCities((prevCities) =>
      prevCities.map((city) => ({
        ...city,
        plots: city.plots.map((p) => {
          if (p.id === plotId && p.building && p.owner === 'player') {
            const unitsToRestock = p.building.maxStock - p.building.stock;
            const cost = unitsToRestock * Math.round(p.building.unitPrice * 0.45);
            if (unitsToRestock > 0 && player.blueCoins >= cost) {
              sound.playCashRegister();
              setPlayer((prev) => ({
                ...prev,
                blueCoins: prev.blueCoins - cost,
              }));
              spawnFloatingCash(`Estoque Renovado! -${cost.toLocaleString()} BC`, 50, 42, '#38bdf8');
              success = true;
              return {
                ...p,
                building: {
                  ...p.building,
                  stock: p.building.maxStock,
                },
              };
            }
          }
          return p;
        }),
      }))
    );
    return success;
  };

  const collectDirectProfits = (plotId: string): number => {
    let collected = 0;
    setCities((prevCities) =>
      prevCities.map((city) => ({
        ...city,
        plots: city.plots.map((p) => {
          if (p.id === plotId && p.building && p.owner === 'player') {
            collected = p.building.dailyRevenue;
            sound.playCoin();
            spawnFloatingCash(`+${collected.toLocaleString()} BC Coletados!`, 50, 40, '#22c55e');
            setPlayer((prev) => ({
              ...prev,
              blueCoins: prev.blueCoins + collected,
            }));
            return {
              ...p,
              building: {
                ...p.building,
                dailyRevenue: 0,
              },
            };
          }
          return p;
        }),
      }))
    );
    return collected;
  };

  // Government & Elections
  const registerForElection = (slogan: string, proposals: string[]): boolean => {
    const fee = 25000;
    if (player.blueCoins < fee) return false;

    sound.playChime();
    setPlayer((prev) => ({
      ...prev,
      blueCoins: prev.blueCoins - fee,
      title: 'Candidato Presidencial',
    }));

    const playerCandidate: ElectionCandidate = {
      id: 'cand-player',
      name: player.name,
      avatar: player.avatar,
      isPlayer: true,
      party: 'Partido Blue Horizon',
      slogan: slogan || 'Prosperidade, Inovação e Liberdade Econômica para Blue City',
      proposals: proposals.length > 0 ? proposals : ['Incentivo fiscal para comércios locais', 'Fomento a salários dignos de NPCs', 'Expansão de trens intermunicipais'],
      pollPercentage: 35,
      campaignFunds: 50000,
    };

    setCandidates((prev) => [playerCandidate, ...prev.filter((c) => !c.isPlayer)]);
    spawnFloatingCash('Candidatura Oficializada!', 50, 35, '#f59e0b');
    return true;
  };

  const voteInElection = (candidateId: string) => {
    sound.playChime();
    setCandidates((prev) =>
      prev.map((c) => (c.id === candidateId ? { ...c, pollPercentage: c.pollPercentage + 3 } : { ...c, pollPercentage: Math.max(5, c.pollPercentage - 1) }))
    );
    spawnFloatingCash('Voto Computado nas Urnas!', 50, 40, '#38bdf8');
  };

  const toggleLaw = (lawId: string) => {
    sound.playClick();
    setLaws((prev) =>
      prev.map((law) => (law.id === lawId ? { ...law, active: !law.active } : law))
    );
  };

  const updateCityTaxes = (cityId: string, commercialTax: number, propertyTax: number) => {
    sound.playClick();
    setCities((prev) =>
      prev.map((city) => (city.id === cityId ? { ...city, commercialTaxRate: commercialTax, propertyTaxRate: propertyTax } : city))
    );
    spawnFloatingCash('Alíquotas Municipais Atualizadas', 50, 45, '#38bdf8');
  };

  // Trade Routes
  const createTradeRoute = (
    fromCityId: string,
    toCityId: string,
    goodId: string,
    volume: number,
    transportType: 'caminhao' | 'navio' | 'trem_maglev'
  ): boolean => {
    const cost = 18000;
    if (player.blueCoins < cost) return false;

    sound.playCashRegister();
    setPlayer((prev) => ({
      ...prev,
      blueCoins: prev.blueCoins - cost,
      reputation: prev.reputation + 5,
    }));

    const good = tradeGoods.find((g) => g.id === goodId);
    const unitMargin = (good ? good.baseSellPrice - good.baseBuyPrice : 30);
    const profitPerCycle = Math.round(volume * unitMargin * 0.85);

    const newRoute: TradeRoute = {
      id: `route-${Date.now()}`,
      fromCityId,
      toCityId,
      goodId,
      volumePerCycle: volume,
      transportType,
      active: true,
      profitPerCycle,
      ownerId: player.id,
      forSale: false,
    };

    setTradeRoutes((prev) => [...prev, newRoute]);
    spawnFloatingCash(`Rota Comercial Aberta! +${profitPerCycle.toLocaleString()} BC/ciclo`, 50, 45, '#22c55e');
    return true;
  };

  const removeTradeRoute = (routeId: string) => {
    sound.playClick();
    setTradeRoutes((prev) => prev.filter((r) => r.id !== routeId));
  };

  // Persistent Offline Simulation: Simulates the world working 24/7!
  const simulateOfflineProgress = (hours: number): OfflineSummary => {
    sound.playChime();

    let totalGross = 0;
    let totalExpenses = 0;
    let totalTaxes = 0;
    let totalCustomers = 0;
    let totalStockSold = 0;

    cities.forEach((city) => {
      city.plots.forEach((plot) => {
        if (plot.owner === 'player' && plot.building) {
          const b = plot.building;
          const customersPerHour = Math.round(b.customerCapacity * 0.7);
          const customersTotal = customersPerHour * hours;
          const soldUnits = Math.min(b.stock, Math.round(customersTotal * 0.8));
          const gross = soldUnits * b.unitPrice;
          const expenses = Math.round((b.dailyExpenses / 24) * hours) + b.employees.reduce((acc, e) => acc + Math.round((e.wage / 24) * hours), 0);
          const tax = Math.round((gross * city.commercialTaxRate) / 100);

          totalGross += gross;
          totalExpenses += expenses;
          totalTaxes += tax;
          totalCustomers += customersTotal;
          totalStockSold += soldUnits;
        }
      });
    });

    // Trade routes profit during offline time
    let tradeOfflineProfit = 0;
    tradeRoutes.forEach((route) => {
      if (route.active) {
        tradeOfflineProfit += Math.round(route.profitPerCycle * hours * 0.8);
      }
    });

    const netProfit = totalGross - totalExpenses - totalTaxes + tradeOfflineProfit;

    // Apply to player
    setPlayer((prev) => ({
      ...prev,
      blueCoins: Math.max(0, prev.blueCoins + netProfit),
      totalEarned: prev.totalEarned + Math.max(0, totalGross + tradeOfflineProfit),
      totalTaxesPaid: prev.totalTaxesPaid + totalTaxes,
      productsSold: prev.productsSold + totalStockSold,
      reputation: prev.reputation + Math.min(10, Math.floor(hours / 2)),
    }));

    // Advance world time
    setInGameHour((h) => (h + hours) % 24);
    setInGameDay((d) => d + Math.floor(hours / 24));

    const events = [
      `Seu império comercial atendeu ${totalCustomers.toLocaleString()} cidadãos enquanto você esteve ausente.`,
      `Foram vendidas ${totalStockSold.toLocaleString()} unidades de produtos virtuais com alta taxa de satisfação.`,
      `O Tesouro Municipal de Blue City arrecadou ${totalTaxes.toLocaleString()} BC em impostos para investir na cidade.`,
      `As rotas de logística intermunicipal operaram pontualmente gerando ${tradeOfflineProfit.toLocaleString()} BC de lucro líquido.`,
      `Os NPCs mantiveram suas rotinas habituais e novos imigrantes chegaram aos bairros residenciais.`,
    ];

    const summary: OfflineSummary = {
      simulatedHours: hours,
      grossRevenue: totalGross + tradeOfflineProfit,
      expensesPaid: totalExpenses,
      netProfit,
      taxesPaid: totalTaxes,
      customersServed: totalCustomers,
      stockSoldUnits: totalStockSold,
      keyEvents: events,
    };

    setOfflineSummary(summary);
    setActiveModal('offlineReport');
    return summary;
  };

  const clearOfflineSummary = () => {
    setOfflineSummary(null);
  };

  // Blue Mind AI Query — motor completo (conversa, matemática, filosofia, sabedoria, aprendizado)
  const askBlueMind = async (prompt: string, type?: string): Promise<string> => {
    setIsAiThinking(true);
    sound.playChime();
    // Timeout no cliente: se o Gemini estiver lento/sobrecarregado, usamos o motor local
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);
    try {
      const response = await fetch(apiUrl('/api/blue-mind'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          prompt,
          type,
          context: {
            playerBlueCoins: player.blueCoins,
            playerRealBalanceMT: player.realBalanceMT,
            playerReputation: player.reputation,
            playerPropertiesCount: cities.flatMap((c) => c.plots).filter((p) => p.owner === 'player').length,
            currentCity: cities.find((c) => c.id === selectedCityId)?.name,
            inGameHour,
            inGameDay,
          },
          userId: player.id,
          sessionId: citizenId,
          language: 'pt-PT',
        }),
      });

      if (!response.ok) throw new Error('Falha de resposta da API');

      const data = await response.json();
      setIsAiThinking(false);
      const engineTag = data.engine === 'gemini' ? '' : '[MODO LOCAL] ';
      return `${engineTag}${data.text as string}` || 'Blue Mind Core: jogo estabilizada.';
    } catch {
      // Fallback: motor local no cliente (sem necessidade de servidor)
      setIsAiThinking(false);
      const localOut = blueMindCore.think({ prompt, type: type as any, language: 'pt-PT' });
      return `[BLUE MIND LOCAL] ${localOut.text}`;
    } finally {
      clearTimeout(timeout);
    }
  };

  // Real-world economy: deposit MT -> Blue Coins
  const depositMT = (amountMT: number): boolean => {
    if (amountMT < MIN_DEPOSIT_MT) return false; // depósito mínimo
    const fee = amountMT * EXCHANGE_FEE;
    const netMT = amountMT - fee;
    const bcReceived = netMT * exchangeRate;
    setPlayer((prev) => ({
      ...prev,
      realBalanceMT: prev.realBalanceMT + amountMT, // record deposit
      blueCoins: prev.blueCoins + bcReceived,
      totalEarned: prev.totalEarned + bcReceived,
    }));
    const tx: ExchangeTransaction = {
      id: `tx-${Date.now()}`,
      type: 'deposit',
      amountMT,
      amountBC: bcReceived,
      fee: fee * exchangeRate,
      status: 'completed',
      createdAt: Date.now(),
    };
    setExchangeTransactions((prev) => [tx, ...prev]);
    saveTx({ ...tx, userId: player.id, paymentMethod: 'mpesa', reference: tx.id, createdAt: new Date(tx.createdAt).toISOString() });
    sound.playCashRegister();
    spawnFloatingCash(`+${bcReceived.toLocaleString()} BC (depósito ${amountMT} MT)`, 50, 35, '#22c55e');
    return true;
  };

  // Withdraw Blue Coins -> MT (sell Blue Coin)
  const withdrawMT = (amountBC: number): boolean => {
    const minBC = MIN_WITHDRAW_BC; // equivalente a 20 MT
    if (amountBC < minBC) return false;
    const mtReceived = (amountBC / exchangeRate) * (1 - EXCHANGE_FEE);
    if (player.blueCoins < amountBC) return false;
    setPlayer((prev) => ({
      ...prev,
      blueCoins: prev.blueCoins - amountBC,
      realBalanceMT: prev.realBalanceMT - mtReceived, // record withdrawal
    }));
    const tx: ExchangeTransaction = {
      id: `tx-${Date.now()}`,
      type: 'withdrawal',
      amountMT: mtReceived,
      amountBC,
      fee: (amountBC / exchangeRate) * EXCHANGE_FEE,
      status: 'completed',
      createdAt: Date.now(),
    };
    setExchangeTransactions((prev) => [tx, ...prev]);
    saveTx({ ...tx, userId: player.id, paymentMethod: 'bluecoin', reference: tx.id, createdAt: new Date(tx.createdAt).toISOString() });
    sound.playCashRegister();
    spawnFloatingCash(`-${amountBC.toLocaleString()} BC → ${mtReceived.toFixed(2)} MT`, 50, 35, '#f59e0b');
    return true;
  };

  // Register a real user account (works with or without Firebase Auth)
  const registerUser = async (email: string, name: string, phone?: string, city?: string): Promise<boolean> => {
    try {
      const now = new Date().toISOString();
      const uid = currentUser?.uid || `local-${Math.random().toString(36).substring(2, 12)}`;
      const account: UserAccount = {
        uid,
        email: email || 'cidadão@blueworld.com',
        name: name || 'Cidadão Blue World',
        phone: phone || '',
        city: city || 'blue-city',
        citizenId: citizenId || `BW-LOCAL-${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
        blueCoins: player.blueCoins,
        realBalanceMT: player.realBalanceMT,
        landsOwned: [],
        shopsOwned: [],
        createdAt: now,
        lastLogin: now,
        isVerified: true,
      };
      // Persist to Firestore if available
      try {
        const { doc: fDoc, setDoc: fSetDoc } = await import('firebase/firestore');
        const userRef = fDoc(db, 'users', uid);
        await fSetDoc(userRef, account, { merge: true });
      } catch (err) {
        console.warn('Firestore save deferred:', err);
      }
      setUserAccount(account);
      setIsUserRegistered(true);
      sound.playChime();
      spawnFloatingCash('Conta registrada com sucesso!', 50, 35, '#22c55e');
      return true;
    } catch (err) {
      console.error('Registro falhou:', err);
      return false;
    }
  };

  // Buy land with MT (real money converted to BC internally)
  const buyLandWithMT = (cityId: string, plotId: string, sizeMt: number): boolean => {
    const minMt = 20;
    if (sizeMt < minMt) return false;
    const pricePerMt = 5; // 5 MT por metro quadrado
    const totalMT = sizeMt * pricePerMt;
    const totalBC = totalMT * exchangeRate * (1 - EXCHANGE_FEE);
    if (player.blueCoins < totalBC) return false;

    // Find the plot in cities (synchronous lookup)
    let foundPlot: Plot | null = null;
    let foundCity: City | null = null;
    for (const city of cities) {
      const plot = city.plots.find((p) => p.id === plotId && p.owner === null);
      if (plot) {
        foundPlot = plot;
        foundCity = city;
        break;
      }
    }

    if (!foundPlot || !foundCity) return false;

    const plotName = foundPlot.name;
    const cityName = foundCity.name;

    // Update ownership in state
    setCities((prevCities) => {
      return prevCities.map((city) => {
        if (city.id === foundCity!.id) {
          return {
            ...city,
            plots: city.plots.map((p) =>
              p.id === plotId ? { ...p, owner: 'player' as const } : p
            ),
          };
        }
        return city;
      });
    });

    // Deduct BC
    setPlayer((prev) => ({
      ...prev,
      blueCoins: prev.blueCoins - totalBC,
      realBalanceMT: prev.realBalanceMT - totalMT,
    }));

    // Record land ownership
    const land: UserLandPlot = {
      id: `land-${Date.now()}`,
      ownerId: player.id,
      cityId,
      plotId,
      name: plotName,
      sizeMt,
      priceMT: totalMT,
      priceBC: totalBC,
      status: 'owned',
      boughtAt: new Date().toISOString(),
      canResell: true,
    };
    setUserLands((prev) => [...prev, land]);

    // Record transaction
    const tx: UserTransactionHistory = {
      id: `tx-${Date.now()}`,
      userId: player.id,
      type: 'buy_land',
      description: `Compra de terreno "${plotName}" em ${cityName}`,
      amountMT: totalMT,
      amountBC: totalBC,
      fee: totalMT * EXCHANGE_FEE,
      status: 'completed',
      createdAt: new Date().toISOString(),
      reference: land.id,
    };
    setUserTransactions((prev) => [tx, ...prev]);
    saveTx({ ...tx as any, userId: player.id, paymentMethod: 'bluecoin', reference: tx.id, createdAt: tx.createdAt });

    sound.playCashRegister();
    spawnFloatingCash(`Terreno adquirido! ${sizeMt}mt -${totalMT.toLocaleString()} MT`, 50, 35, '#22c55e');
    return true;
  };

  // Buy a shop/building with MT
  const buyShopWithMT = (cityId: string, plotId: string, buildingType: BuildingType, shopName: string): boolean => {
    const buildCosts: Record<BuildingType, number> = {
      restaurant: 35000,
      market: 42000,
      factory: 65000,
      bank: 85000,
      hotel: 75000,
      residence: 48000,
      farm: 32000,
      nightclub: 55000,
      hospital: 90000,
      arena: 110000,
      church: 120000,
    };
    const bcCost = buildCosts[buildingType] || 40000;
    const mtCost = bcCost / exchangeRate;
    const totalMT = mtCost * (1 + EXCHANGE_FEE);
    if (player.blueCoins < bcCost) return false;

    // Mark plot owned and construct
    let found = false;
    setCities((prevCities) => {
      return prevCities.map((city) => {
        if (city.id !== cityId) return city;
        return {
          ...city,
          plots: city.plots.map((p) => {
            if (p.id === plotId && p.owner === null) {
              found = true;
              return {
                ...p,
                owner: 'player' as const,
                building: {
                  id: `bld-shop-${Date.now()}`,
                  name: shopName || `Loja Blue`,
                  type: buildingType,
                  tier: 1,
                  employees: [],
                  maxEmployees: 4,
                  dailyRevenue: 0,
                  dailyExpenses: 800,
                  customerCapacity: 50,
                  currentCustomers: 0,
                  productName: buildingType === 'restaurant' ? 'Pratos & Bebidas' : 'Produtos Virtuais',
                  unitPrice: buildingType === 'restaurant' ? 65 : 38,
                  stock: 100,
                  maxStock: 200,
                  supplierCityId: cityId,
                  marketingLevel: 1,
                  satisfactionRating: 4.5,
                  totalSold: 0,
                  decorLevel: 1,
                  interiorType:
                    buildingType === 'restaurant'
                      ? 'restaurant'
                      : buildingType === 'market'
                        ? 'market'
                        : buildingType === 'church'
                          ? 'church'
                          : 'default',
                },
              };
            }
            return p;
          }),
        };
      });
    });

    if (!found) return false;

    setPlayer((prev) => ({
      ...prev,
      blueCoins: prev.blueCoins - bcCost,
      realBalanceMT: prev.realBalanceMT - mtCost,
    }));

    const tx: UserTransactionHistory = {
      id: `tx-${Date.now()}`,
      userId: player.id,
      type: 'buy_shop',
      description: `Compra de loja "${shopName}" em ${cityId}`,
      amountMT: totalMT,
      amountBC: bcCost,
      fee: totalMT * EXCHANGE_FEE,
      status: 'completed',
      createdAt: new Date().toISOString(),
      reference: plotId,
    };
    setUserTransactions((prev) => [tx, ...prev]);
    saveTx({ ...tx as any, userId: player.id, paymentMethod: 'bluecoin', reference: tx.id, createdAt: tx.createdAt });

    sound.playBuild();
    spawnFloatingCash(`Loja construída! -${bcCost.toLocaleString()} BC`, 50, 35, '#10b981');
    return true;
  };

  // Sell land back to the market (revenda de terreno)
  const sellLandWithMT = (landId: string): boolean => {
    const land = userLands.find((l) => l.id === landId && l.ownerId === player.id && l.canResell);
    if (!land) return false;

    // Calculate resale value (70% of purchase price, plus market fluctuation)
    const resaleMT = Math.round(land.priceMT * 0.7 * (marketExchangeRate / exchangeRate));
    const resaleBC = Math.round(resaleMT * marketExchangeRate * 0.95);

    // Remove land from user
    setUserLands((prev) => prev.filter((l) => l.id !== landId));

    // Free the plot in the city
    setCities((prevCities) =>
      prevCities.map((city) =>
        city.id === land.cityId
          ? {
              ...city,
              plots: city.plots.map((p) =>
                p.id === land.plotId ? { ...p, owner: null, building: null } : p
              ),
            }
          : city
      )
    );

    // Add BC to player
    setPlayer((prev) => ({
      ...prev,
      blueCoins: prev.blueCoins + resaleBC,
      realBalanceMT: prev.realBalanceMT + resaleMT,
    }));

    // Record transaction
    const tx: UserTransactionHistory = {
      id: `tx-${Date.now()}`,
      userId: player.id,
      type: 'sell_land',
      description: `Revenda de terreno "${land.name}" em ${land.cityId}`,
      amountMT: resaleMT,
      amountBC: resaleBC,
      fee: resaleMT * EXCHANGE_FEE,
      status: 'completed',
      createdAt: new Date().toISOString(),
      reference: landId,
    };
    setUserTransactions((prev) => [tx, ...prev]);
    saveTx({ ...tx as any, userId: player.id, paymentMethod: 'bluecoin', reference: tx.id, createdAt: tx.createdAt });

    sound.playCashRegister();
    spawnFloatingCash(`Terreno vendido! +${resaleMT.toLocaleString()} MT`, 50, 35, '#22c55e');
    return true;
  };

  // Simulate market exchange rate fluctuation (Blue Coin como criptomoeda)
  useEffect(() => {
    const interval = setInterval(() => {
      setMarketExchangeRate((prev) => {
        const change = (Math.random() - 0.5) * MARKET_FLUCTUATION * 2; // ±5%
        const newRate = prev * (1 + change);
        // Clamp entre 5 e 20 MT por BC
        return Math.max(MARKET_RATE_MIN, Math.min(MARKET_RATE_MAX, newRate));
      });
    }, 30000); // Update every 30 seconds
    return () => clearInterval(interval);
  }, []);

  // Load user data from Firestore
  const loadUserData = async (): Promise<void> => {
    try {
      if (!currentUser) return;
      const { doc: fDoc, getDoc: fGetDoc } = await import('firebase/firestore');
      const userRef = fDoc(db, 'users', currentUser.uid);
      const snap = await fGetDoc(userRef);
      if (snap.exists()) {
        const data = snap.data() as UserAccount;
        setUserAccount(data);
        setIsUserRegistered(true);
        // Sync player data
        setPlayer((prev) => ({
          ...prev,
          blueCoins: data.blueCoins,
          realBalanceMT: data.realBalanceMT,
          name: data.name,
        }));
      }
      // Load transactions
      const txs = await loadUserTransactions(currentUser.uid);
      const mapped: UserTransactionHistory[] = txs.map((t) => ({
        id: t.id,
        userId: t.userId,
        type: t.type as any,
        description: t.type === 'deposit' ? 'Depósito MT → BC' : t.type === 'withdrawal' ? 'Saque BC → MT' : t.type,
        amountMT: t.amountMT || 0,
        amountBC: t.amountBC,
        fee: t.fee,
        status: t.status,
        createdAt: t.createdAt,
        reference: t.reference,
      }));
      setUserTransactions(mapped);
    } catch (err) {
      console.warn('Load user data deferred:', err);
    }
  };

  // Marketplace: list a virtual product
  const listProduct = (
    name: string,
    description: string,
    category: VirtualProduct['category'],
    priceBC: number,
    stock: number
  ): boolean => {
    if (!name.trim() || priceBC <= 0 || stock <= 0) return false;
    const product: VirtualProduct = {
      id: `prod-${Date.now()}`,
      sellerId: player.id,
      sellerName: player.name,
      name: name.trim(),
      description: description.trim(),
      category,
      priceBC,
      stock,
      createdAt: Date.now(),
      active: true,
    };
    setVirtualProducts((prev) => [product, ...prev]);
    sound.playChime();
    spawnFloatingCash(`Produto listado: ${name}`, 50, 35, '#38bdf8');
    return true;
  };

  // Marketplace: buy a product
  const buyProduct = (productId: string, quantity: number): boolean => {
    const product = virtualProducts.find((p) => p.id === productId && p.active);
    if (!product || quantity <= 0 || product.stock < quantity) return false;
    const totalCost = product.priceBC * quantity;
    if (player.blueCoins < totalCost) return false;
    // Transfer coins: buyer -> seller (simulated)
    setPlayer((prev) => ({
      ...prev,
      blueCoins: prev.blueCoins - totalCost,
      productsSold: prev.productsSold + quantity,
    }));
    setVirtualProducts((prev) =>
      prev.map((p) =>
        p.id === productId ? { ...p, stock: p.stock - quantity, active: p.stock - quantity > 0 } : p
      )
    );
    sound.playCashRegister();
    spawnFloatingCash(`Comprou ${quantity}x ${product.name} (-${totalCost.toLocaleString()} BC)`, 50, 35, '#22c55e');
    return true;
  };

  const removeProduct = (productId: string) => {
    setVirtualProducts((prev) => prev.filter((p) => p.id !== productId || p.sellerId !== player.id));
    sound.playClick();
  };

  // ——— LOJA DE ROUPAS / AVATAR EQUIPÁVEL ———
  // Pega a outfit equipada atual para o avatar 3D (com fallback local)
  const getEquippedOutfit = () => {
    const local = loadEquippedLocal();
    return player.equipped && (player.equipped.top || player.equipped.bottom)
      ? player.equipped
      : local;
  };

  // Compra um item do catálogo de roupas (loja oficial)
  const buyOutfitItem = (itemId: string): boolean => {
    const item = OUTFIT_CATALOG.find((i) => i.id === itemId);
    if (!item) return false;
    const owned = new Set([...(player.wardrobe || []), ...loadWardrobeLocal()]);
    if (owned.has(itemId)) {
      spawnFloatingCash('Você já possui este item!', 50, 35, '#f59e0b');
      return false;
    }
    if (player.blueCoins < item.priceBC) {
      spawnFloatingCash(`Saldo insuficiente (${item.priceBC.toLocaleString()} BC)`, 50, 35, '#ef4444');
      return false;
    }
    setPlayer((prev) => {
      const wardrobe = [...(prev.wardrobe || []), itemId];
      saveWardrobeLocal(wardrobe);
      return { ...prev, blueCoins: prev.blueCoins - item.priceBC, wardrobe };
    });
    sound.playCashRegister();
    spawnFloatingCash(`🛍️ ${item.name} comprado! (-${item.priceBC.toLocaleString()} BC)`, 50, 35, '#22c55e');
    return true;
  };

  // Equipa/desequipa um item comprado — vira no avatar 3D na hora
  const equipOutfitItem = (itemId: string): boolean => {
    const item = OUTFIT_CATALOG.find((i) => i.id === itemId);
    const ownedLocally = loadWardrobeLocal().includes(itemId);
    if (!item || !(ownedLocally || (player.wardrobe || []).includes(itemId))) return false;
    setPlayer((prev) => {
      const slot: 'top' | 'bottom' | 'shoes' | 'hat' | 'glasses' = item.slot;
      const isEquipping = (prev.equipped as any)?.[slot] !== itemId;
      const equipped = { ...prev.equipped, [slot]: isEquipping ? itemId : null };
      saveEquippedLocal(equipped);
      return { ...prev, equipped };
    });
    sound.playChime();
    spawnFloatingCash(isSameSlotEquipped(item, player) ? 'Item retirado!' : `✨ ${item.name} equipado!`, 50, 35, '#38bdf8');
    return true;
  };

  const isSameSlotEquipped = (item: ClothingItem, p: PlayerStats) =>
    (p.equipped as any)?.[item.slot] === item.id;

  // Gasto genérico em Blue Coins (construções, táxis, negócios, contratos…)
  const spendBC = (amount: number, reason?: string): boolean => {
    if (!amount || amount <= 0) return false;
    let ok = false;
    setPlayer((prev) => {
      if (prev.blueCoins < amount) { ok = false; return prev; }
      ok = true;
      return { ...prev, blueCoins: prev.blueCoins - amount };
    });
    // ok fica true se o setPlayer conseguiu descontar (run sync acima)
    if (reason) {
      spawnFloatingCash(`${ok ? '💸' : '❌'} ${reason} -${amount.toLocaleString('pt-PT')} BC`, 50, 38, ok ? '#f59e0b' : '#ef4444');
    }
    return ok;
  };

  // ——— MISSÕES ———
  /** Regista que o jogador fez uma ação relevante (aceitou vaga, comprou terreno…) */
  const markMissionAction = (action: string) => {
    setMissionActions((prev) => (prev.includes(action) ? prev : [...prev, action]));
  };

  /**
   * Avança a missão: verifica o objetivo ativo e, se cumprido,
   * passa ao seguinte (ou completa a missão e dá recompensa).
   */
  const advanceMission = (actionDone?: string) => {
    setMissionState((prev) => {
      const mission = missionById(prev.currentId);
      if (!mission) return prev;
      const obj = mission.objectives[prev.objectiveIndex];
      if (!obj) return prev;

      const needsAction = obj.action && obj.action !== 'none';
      const actionOk = needsAction
        ? (actionDone ? actionDone === (obj.action as string) : missionActions.includes(obj.action as string))
        : true;

      if (!actionOk) return prev;

      // Objetivo cumprido → avança
      const nextObjIndex = prev.objectiveIndex + 1;
      if (nextObjIndex < mission.objectives.length) {
        const next = { ...prev, objectiveIndex: nextObjIndex };
        try { localStorage.setItem('bw-missions', JSON.stringify(next)); } catch {}
        return next;
      }

      // Missão completa → recompensa e próxima missão
      const reward = mission.rewardBC || 0;
      const rep = mission.rewardReputation || 0;
      setPlayer((p) => ({
        ...p,
        blueCoins: p.blueCoins + reward,
        totalEarned: p.totalEarned + reward,
        reputation: p.reputation + rep,
      }));
      spawnFloatingCash(`✅ ${mission.title} — +${reward.toLocaleString('pt-PT')} BC`, 50, 30, '#22c55e');
      sound.playChime();

      // 🏘️ Recompensa especial: um terreno livre é atribuído ao cidadão.
      if (mission.rewardLand) {
        if (authToken && authUser) {
          worldApi
            .claimMissionLand(authToken, mission.id, selectedCityId)
            .then((res) => {
              if (res.ok && res.plot) {
                setCities((all) =>
                  all.map((c) =>
                    c.id === res.plot!.cityId
                      ? { ...c, plots: c.plots.map((p) => (p.id === res.plot!.id ? { ...p, owner: 'player' as const } : p)) }
                      : c
                  )
                );
                spawnFloatingCash(`🏘️ Terreno ganho: ${res.plot.name}!`, 50, 26, '#38bdf8');
              }
            })
            .catch(() => {});
        } else {
          // Visitante: atribui localmente o primeiro terreno livre.
          setCities((all) =>
            all.map((c) => {
              const free = c.plots.find((p) => p.owner === null && !p.building);
              if (!free || c.id !== selectedCityId) return c;
              return { ...c, plots: c.plots.map((p) => (p.id === free.id ? { ...p, owner: 'player' as const } : p)) };
            })
          );
          spawnFloatingCash('🏘️ Terreno ganho como recompensa!', 50, 26, '#38bdf8');
        }
      }

      const nextId = nextMissionId(mission.id);
      const next = {
        currentId: nextId || mission.id,
        objectiveIndex: 0,
        completed: [...prev.completed, mission.id],
        claimed: prev.claimed,
      };
      try { localStorage.setItem('bw-missions', JSON.stringify(next)); } catch {}
      return next;
    });
  };

  // ——— ESPAÇOS DE ANÚNCIO ———
  const addAdCampaign = (campaign: AdCampaign): boolean => {
    if (player.blueCoins < campaign.budgetBC) {
      spawnFloatingCash('Saldo insuficiente para o orçamento do anúncio', 50, 38, '#ef4444');
      return false;
    }
    setPlayer((p) => ({ ...p, blueCoins: p.blueCoins - campaign.budgetBC }));
    setAdCampaigns((prev) => [campaign, ...prev]);
    spawnFloatingCash(`📣 Anúncio no ar — ${campaign.title}`, 50, 35, '#a855f7');
    sound.playChime();
    return true;
  };

  const toggleCampaign = (campaignId: string) => {
    setAdCampaigns((prev) =>
      prev.map((c) =>
        c.id === campaignId
          ? { ...c, status: c.status === 'ativa' ? 'pausada' : c.status === 'pausada' ? 'ativa' : c.status }
          : c
      )
    );
    sound.playClick();
  };

  // ——— EVENTOS ———
  const joinEvent = (eventId: string): boolean => {
    const ev = cityEvents.find((e) => e.id === eventId);
    if (!ev) return false;
    if (joinedEvents.includes(eventId)) return false;
    if (ev.entryBC > 0 && !spendBC(ev.entryBC, `🎟️ ${ev.title}`)) return false;
    setJoinedEvents((prev) => [...prev, eventId]);
    setCityEvents((prev) =>
      prev.map((e) => (e.id === eventId ? { ...e, attendees: Math.min(e.maxAttendees, e.attendees + 1) } : e))
    );
    setPlayer((p) => ({
      ...p,
      blueCoins: p.blueCoins + ev.rewardBC,
      totalEarned: p.totalEarned + ev.rewardBC,
      reputation: p.reputation + ev.rewardReputation,
    }));
    spawnFloatingCash(`🎉 ${ev.title} — +${ev.rewardBC} BC`, 50, 32, '#f59e0b');
    sound.playCoin();
    return true;
  };

  // ——— Candidatura à presidência ———
  const presidencyRequirement = { balance: PRESIDENCY_MIN_BALANCE, reputation: PRESIDENCY_MIN_REPUTATION };
  const presidencyEligible =
    player.blueCoins >= presidencyRequirement.balance &&
    player.reputation >= presidencyRequirement.reputation;

  // Revende uma peça comprada no Marketplace (usuários vendem roupas)
  const sellOutfitItem = (itemId: string, priceBC: number): boolean => {
    const item = OUTFIT_CATALOG.find((i) => i.id === itemId);
    if (!item) return false;
    if (!(loadWardrobeLocal().includes(itemId) || (player.wardrobe || []).includes(itemId))) return false;
    if (priceBC < 50 || priceBC > item.priceBC * 1.5) {
      spawnFloatingCash(`Preço precisa estar entre 50 e ${Math.round(item.priceBC * 1.5)} BC`, 50, 35, '#f59e0b');
      return false;
    }
    // Remove do armário e coloca à venda com categoria clothing
    setPlayer((prev) => {
      const wardrobe = (prev.wardrobe || []).filter((id) => id !== itemId);
      saveWardrobeLocal(wardrobe);
      return { ...prev, wardrobe };
    });
    // se estava equipado, retira
    if ((player.equipped as any)?.[item.slot] === itemId) {
      const equipped = { ...player.equipped, [item.slot]: null };
      saveEquippedLocal(equipped);
      setPlayer((prev) => ({ ...prev, equipped }));
    }
    const product: VirtualProduct = {
      id: `outfit-${itemId}-${Date.now()}`,
      sellerId: player.id,
      sellerName: player.name,
      name: item.name,
      description: `${item.name} (${item.rarity}) — peça ${item.slot} revendida por ${player.name}`,
      category: 'clothing',
      priceBC,
      stock: 1,
      createdAt: Date.now(),
      active: true,
    };
    setVirtualProducts((prevProducts) => [product, ...prevProducts.filter((p) => p.id !== product.id)]);
    sound.playChime();
    spawnFloatingCash(`🛒 ${item.name} à venda por ${priceBC} BC`, 50, 35, '#a78bfa');
    return true;
  };

  return (
    <GameContext.Provider
      value={{
        cameraLevel,
        selectedCityId,
        selectedPlotId,
        activeModal,
        cities,
        npcs,
        tradeGoods,
        tradeRoutes,
        laws,
        candidates,
        news,
        player,
        inGameHour,
        inGameDay,
        isPaused,
        gameSpeed,
        floatingCoins,
        offlineSummary,
        soundEnabled,
        isAiThinking,

        setCameraLevel,
        selectCity,
        selectPlot,
        setActiveModal,
        togglePause,
        setGameSpeed,
        toggleSound,
        triggerCoinSound,

        buyPlot,
        constructBuilding,
        upgradeBuilding,
        adjustBuildingSettings,
        hireNpc,
        fireNpc,
        restockBuilding,
        collectDirectProfits,

        registerForElection,
        voteInElection,
        toggleLaw,
        updateCityTaxes,

        createTradeRoute,
        removeTradeRoute,

        simulateOfflineProgress,
        clearOfflineSummary,

        askBlueMind,

        // Real-world economy & marketplace
        virtualProducts,
        exchangeTransactions,
        exchangeRate,
        marketExchangeRate,
        userAccount,
        userLands,
        userTransactions,
        isUserRegistered,
        depositMT,
        withdrawMT,
        refreshWallet,
        listProduct,
        buyProduct,
        removeProduct,
        registerUser,
        buyLandWithMT,
        buyShopWithMT,
        sellLandWithMT,
        loadUserData,

        // Loja de roupas / avatar equipável
        buyOutfitItem,
        equipOutfitItem,
        sellOutfitItem,
        spendBC,

        // Missões / GPS
        missionState,
        currentMission,
        currentObjective,
        advanceMission,
        markMissionAction,

        // Espaços de anúncio
        adCampaigns,
        adSlots: AD_SLOT_CATALOG,
        addAdCampaign,
        toggleCampaign,

        // Eventos da cidade
        cityEvents,
        joinedEvents,
        joinEvent,

        // Candidatura à presidência
        presidencyEligible,
        presidencyRequirement,

        // Telemóvel Blue World
        phoneOpen,
        phoneTab,
        phoneContactId,
        openPhone,
        closePhone,

        // Google Unique ID & Firebase Auth
        currentUser,
        citizenId,
        userEmail,
        isGoogleAuthenticated: !!authUser && authUser.provider === 'google',
        isAdminFounder,
        signInGoogle,
        signOutGoogle,

        // Conta Blue World (email + palavra-passe ou Google)
        authUser,
        authToken,
        authReady,
        isAuthenticated: !!authUser,
        authError,
        signInEmail,
        registerEmail,
        changePassword,
        clearAuthError,

        // Founder & Admin Powers
        grantFounderTreasury,
        unlockAllPlotsForBluewhite,
        grantReward,
        setSimulationHour,
        resetPositionTrigger,
        triggerPositionReset,
      }}
    >
      {children}
    </GameContext.Provider>
  );
};

export const useGame = () => {
  const context = useContext(GameContext);
  if (!context) {
    throw new Error('useGame must be used within a GameProvider');
  }
  return context;
};
